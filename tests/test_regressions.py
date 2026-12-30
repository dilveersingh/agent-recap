"""One test per reported miscount, crash or missing session. Synthetic histories only."""
import base64
from contextlib import redirect_stdout
import datetime as dt
import io
import json
import os
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "scripts"), str(ROOT)]
sys.path.insert(0, str(Path(__file__).resolve().parent))
import extract
import run
from adapters import local_history, zstd
from adapters.common import clean_prompt_text, project_name
from test_adapters import ASK, END, MODEL, PROJECT, SCAN, START, AdapterFixtures, epoch, stamp

# A Zed thread with one prompt and 60 terminal calls, written by the reference compressor.
ZED = base64.b64decode(
    "KLUv/WDhExUOAAaWPx9QidMB6TCyoWi1mzBIbDWdE4VjmG2ym2zfd4SYmZkhQAA9AC0ACX9IzafGQRRSj1IqsXD8I1DQgFLP80whEaTUGyzPo6D5AycVpOcfCO8oJCo1pCF90ziP4ROPhYEopRifcJiCAmfpy7h32G3pUTGWZsE4PpVSzyxNIZWkfwQYjnOopND49EAGAAUhUUQQlSItjUJyOA1mUXhFKhwgXhFQSqW47olohmx4h32XeI6Xp6e3e3zsfKltZm69bmdtaeZmembIaHyenW3J7bqqqwERgeu2LiuvsipqpybmqLx+apqoeVrnceImamZmJ2bqpaulbpLGjsuN14y96Ogaf6hBYBlGBalTWcZAIxEpmQcSgDAIHAQ/QsDkmoTgTwjzA15AJS7mJDfkibZBaUCaqCm+JCviSRvSlAxqLpZ8ruOX+nFmYhizGPN3RNqMnoeOPFnoVuT1lET5qLQtyEtoo34MOvvpMdbZn46tujnHoLNvG1/jyO90lu7LLK1U1ky2VVmELK6yqoks2BrLq8RKd4WFU2AlitC8FlLqFnndERodKaaZ/t9eOv9d/Sc1TPkoXseRq8DIKUeDVICZFT/VDw=="
)
NOW = "2026-06-03T09:%02d:00Z"


class RegressionTests(AdapterFixtures):
    def scan(self, aid, root=None):
        return SCAN[aid](START, END, root or self.root)

    def test_unreadable_project_folder(self):
        denied = PermissionError(13, "Permission denied")
        folder = self.root / "code/app"
        folder.mkdir(parents=True)
        (folder / ".aider.chat.history.md").write_text("# aider chat started at 2026-05-01 12:00:00\n")
        with patch.object(Path, "home", return_value=self.root), \
                patch.object(Path, "is_file", side_effect=denied), \
                patch.object(Path, "is_dir", side_effect=denied), \
                patch.object(Path, "exists", side_effect=denied):
            self.assertEqual(len(list(local_history._project_histories())), 1)

    def test_one_failing_agent_does_not_stop_the_scan(self):
        event = (START + 60, "codex:a", "codex", None, None)

        def broken(*_):
            raise PermissionError("PRIVATE_PATH")

        adapters = [("aider", "Aider", broken), ("codex", "Codex", lambda *_: ([event], [], [], []))]
        out = io.StringIO()
        with patch.object(extract, "ADAPTERS", adapters), redirect_stdout(out):
            result = extract.extract(2026)
        self.assertEqual(result["totals"]["sessions"], 1)
        self.assertIn("Skipped Aider", out.getvalue())
        self.assertNotIn("PRIVATE_PATH", out.getvalue())

    def test_new_years_eve_stays_in_its_year(self):
        ts = END - 30
        streams = [(ts, "codex:a", "codex", None, None)], [(ts, ASK, 21, None, "codex:a", "codex", None)], [], []
        with patch.object(extract, "ADAPTERS", [("codex", "Codex", lambda *_: streams)]):
            result = extract.extract(2026)
            data = run.scan(2026)
        self.assertEqual(result["date_range"], {"start": "2026-12-31", "end": "2026-12-31"})
        self.assertEqual({dt.datetime.fromtimestamp(row[1] / 1000).year for row in data["rows"]}, {2026})
        self.assertEqual([row[4] for row in data["rows"] if row[3] == 0], [30000])

    def test_agent_wrappers_around_typed_text(self):
        t3 = "<t3_code_instructions>rules</t3_code_instructions>\n"
        for raw in (
            f"<USER_REQUEST>\n{ASK}\n</USER_REQUEST>\n<ADDITIONAL_METADATA>x</ADDITIONAL_METADATA>",
            f"<USER_REQUEST>{t3}<user_request>\n{ASK}\n</user_request><runtime_info>x</runtime_info></USER_REQUEST>",
            f"<USER_REQUEST><t3_code_instructions>rules<truncated 5215 bytes>{ASK}</user_request>"
            "<runtime_info>x</runtime_info></USER_REQUEST><USER_SETTINGS_CHANGE>x</USER_SETTINGS_CHANGE>",
            f"<timestamp>Monday</timestamp>\n<user_query>\n{ASK}\n</user_query>",
        ):
            self.assertEqual(clean_prompt_text(raw), ASK)
        self.assertIsNone(clean_prompt_text("<command-name>/compact</command-name>"))

    def codex(self, name, sid, *rows, **meta):
        meta = dict(type="session_meta", payload=dict(id=sid, cwd=PROJECT, **meta))
        model = dict(type="turn_context", payload=dict(model="gpt-5"))
        self.jsonl(name, [meta, model, *rows])

    @staticmethod
    def ask(minute, text):
        return dict(type="response_item", timestamp=NOW % minute, payload=dict(
            type="message", role="user", content=[dict(type="input_text", text=text)]))

    @staticmethod
    def used(minute, total, last):
        return dict(type="event_msg", timestamp=NOW % minute, payload=dict(type="token_count", info=dict(
            total_token_usage=dict(total_tokens=total),
            last_token_usage=dict(input_tokens=last, output_tokens=0, total_tokens=last))))

    def test_codex_repeated_token_counts(self):
        self.codex("a.jsonl", "a", self.used(1, 10, 10), self.used(2, 10, 10), self.used(3, 25, 15))
        self.assertEqual([t[6] for t in self.scan("codex")[2]], [10, 15])

    def test_codex_fork_keeps_both_sessions_once(self):
        self.codex("parent.jsonl", "parent", self.ask(1, "one"), self.used(1, 10, 10), self.ask(3, "later"))
        copied = [dict(type="session_meta", payload=dict(id="parent", cwd="/srv/other")),
                  self.ask(2, "one"), self.used(2, 10, 10)]
        self.codex("a-fork.jsonl", "fork", *copied, self.ask(4, "one"), self.used(4, 30, 20))
        events, prompts, turns, _ = self.scan("codex")
        self.assertEqual({e[1] for e in events}, {"codex:parent", "codex:fork"})
        self.assertEqual(sorted((p[4], p[1], p[3]) for p in prompts), [
            ("codex:fork", "one", "atlas"), ("codex:parent", "later", "atlas"), ("codex:parent", "one", "atlas")])
        self.assertEqual(sorted(t[6] for t in turns), [10, 20])
        # Without the original file, the copy is the only record of that history.
        (self.root / "parent.jsonl").unlink()
        self.assertEqual(len(self.scan("codex")[1]), 2)

    def test_codex_compressed_session(self):
        body = json.dumps(self.ask(1, ASK)).encode()
        frame = bytes.fromhex("28b52ffd") + b"\xa0" + len(body).to_bytes(4, "little")
        frame += (len(body) << 3 | 1).to_bytes(3, "little") + body
        (self.root / "old.jsonl.zst").write_bytes(frame)
        (self.root / "bad.jsonl.zst").write_bytes(b"damaged")
        self.assertEqual([p[4] for p in self.scan("codex")[1]], ["codex:old"])

    def claude(self, sid, uid, minute=1, **extra):
        return dict(type="user", uuid=uid, sessionId=sid, timestamp=NOW % minute, cwd=PROJECT,
                    message=dict(content=ASK), **extra)

    def test_claude_resumed_and_forked_sessions(self):
        reply = dict(type="assistant", uuid="r", timestamp=NOW % 2, cwd=PROJECT, message=dict(
            id="m", model=MODEL, usage=dict(input_tokens=5, output_tokens=2),
            content=[dict(type="tool_use", id="t", name="Read")]))
        source = lambda uid: dict(sessionId="one", messageUuid=uid)
        # The fork is listed and saved first, yet copied rows still belong to the original.
        self.jsonl("a.jsonl", [self.claude("fork", "new", forkedFrom=source("u")),
                               dict(reply, uuid="n2", sessionId="fork", forkedFrom=source("r")),
                               self.claude("fork", "f", 5)])
        self.jsonl("b.jsonl", [self.claude("one", "u"), dict(reply, sessionId="one")])
        self.jsonl("c.jsonl", [self.claude("two", "u"), dict(reply, sessionId="two"), self.claude("two", "v", 4)])
        os.utime(self.root / "a.jsonl", (1, 1))
        os.utime(self.root / "b.jsonl", (2, 2))
        events, prompts, turns, tools = self.scan("claude-code")
        self.assertEqual(sorted(p[4].split(":")[1] for p in prompts), ["fork", "one", "two"])
        self.assertEqual((len(events), len(turns), len(tools)), (4, 1, 1))
        self.assertEqual((turns[0][1], tools[0][1]), ("claude-code:one",) * 2)

    def test_claude_folders_without_a_project_name(self):
        rows = [dict(self.claude(str(i), str(i)), cwd=cwd)
                for i, cwd in enumerate(("/", "/home/me/.config", "/tmp/x", "/tmpfiles"))]
        self.jsonl("a.jsonl", rows)
        with patch("adapters.common.HOME", "/home/me"):
            self.assertIsNone(project_name("/home/me/.config"))
            self.assertEqual({p[4][-1] for p in self.scan("claude-code")[1]}, {"0", "1", "3"})

    def test_roo_opening_text_and_subtasks(self):
        ts = epoch(2026) * 1000
        rows = [dict(type="say", say="text", ts=ts, text=ASK), dict(type="say", say="text", ts=ts + 1, text="Reply")]
        for task in ("mine", "child"):
            self.write(f"{task}/ui_messages.json", rows)
        self.write("_index.json", {"entries": [dict(id="mine"), dict(id="child", parentTaskId="mine")]})
        for aid in ("roo-code", "kilo-code"):
            self.assertEqual([(p[1], p[4]) for p in self.scan(aid)[1]], [(ASK, aid + ":mine")])
        self.assertEqual(self.scan("cline")[1], [])

    def test_opencode_subagents_and_forks(self):
        for sid, extra in (("mine", {}), ("child", dict(parentID="mine")),
                           ("fork", dict(parentID="mine", fork=dict(sessionID="mine")))):
            self.write(f"storage/session/p/{sid}.json", dict(id=sid, directory=PROJECT, **extra))
            self.write(f"storage/message/{sid}/{sid}.json", dict(
                id="m" + sid, sessionID=sid, role="user", text=ASK, time=dict(created=epoch(2026) * 1000)))
        db = self.database("opencode.db", "CREATE TABLE session(id,directory,parent_id);"
                           "CREATE TABLE message(id,session_id,data);CREATE TABLE part(id,message_id,data);")
        data = json.dumps(dict(role="user", text=ASK, time=dict(created=epoch(2026) * 1000)))
        for sid, parent in (("db", None), ("dbchild", "db")):
            db.execute("INSERT INTO session VALUES(?,?,?)", (sid, PROJECT, parent))
            db.execute("INSERT INTO message VALUES(?,?,?)", ("m" + sid, sid, data))
        db.commit()
        events, prompts, _, _ = self.scan("opencode")
        self.assertEqual(len(events), 5)
        self.assertEqual({p[4] for p in prompts}, {"opencode:mine", "opencode:fork", "opencode:db"})

    def test_aider_session_after_an_open_fence(self):
        self.write(".aider.chat.history.md", "\n".join([
            "# aider chat started at 2026-05-01 12:00:00", "#### First", "```py", "cut off",
            "# aider chat started at 2026-05-02 12:00:00", "#### Second", ""]))
        events, prompts, _, _ = self.scan("aider")
        self.assertEqual([p[1] for p in prompts], ["First", "Second"])
        self.assertEqual(len({e[1] for e in events}), 2)

    def test_zed_compressed_thread(self):
        db = self.database("threads.db", "CREATE TABLE threads(id,updated_at,data_type,data);")
        db.execute("INSERT INTO threads VALUES('a',?,'zstd',?)", (stamp(2026), ZED))
        db.commit()
        _, prompts, _, tools = self.scan("zed")
        self.assertEqual(([p[1] for p in prompts], len(tools)), ([ASK], 60))

    def test_zstd_rejects_damage(self):
        text = zstd._decompress(ZED, 1 << 20)
        self.assertEqual(len(json.loads(text)["messages"]), 61)
        for bad in (ZED[:-9], b"junk", ZED[:4]):
            with self.assertRaises(ValueError):
                zstd._decompress(bad, 1 << 20)
        with self.assertRaises(ValueError):
            zstd._decompress(ZED, 100)


if __name__ == "__main__":
    unittest.main()
