import json
import os
from pathlib import Path
import subprocess
import sys
import tarfile
from tempfile import TemporaryDirectory
import unittest
import zipfile

ROOT = Path(__file__).resolve().parents[1]


class RunnerTests(unittest.TestCase):
    def test_bundle_contents(self):
        with tarfile.open(ROOT / "agent-recap.tar.gz") as archive, zipfile.ZipFile(ROOT / "agent-recap.pyz") as app:
            self.assertEqual(set(app.namelist()) - {"__main__.py"},
                             {p.removeprefix("agent-recap/") for p in archive.getnames()})
            self.assertEqual(app.read("index.html"), (ROOT / "index.html").read_bytes().replace(b"\r\n", b"\n"))
            self.assertNotIn(b"const scanner={", app.read("index.html"))
            self.assertFalse(any(p.endswith((".json", ".jsonl", ".wav", ".dat")) for p in app.namelist()))

    def test_private_report(self):
        with TemporaryDirectory() as folder:
            root = Path(folder)
            sessions = root / "sessions"
            sessions.mkdir()
            ts = "2026-05-22T12:34:00Z"
            env = dict(os.environ, CODEX_HOME=folder, CLAUDE_CONFIG_DIR=folder)
            args = [sys.executable, str(ROOT / "agent-recap.pyz"), "--out-dir", folder, "--agent", "codex", "--agent", "claude-code"]
            empty = subprocess.run(args, env=env, capture_output=True)
            self.assertEqual(empty.returncode, 1)
            self.assertIn(b"No matching", empty.stderr)
            rows = [{"type": "session_meta", "payload": {"id": "PRIVATE_ID", "cwd": "/project/PRIVATE_NAME"}}]
            for text in ["<environment_context>workstation</environment_context>",
                         "<send_user_message_question_reply>1</send_user_message_question_reply>",
                         "a PRIVATE_PROMPT </script>"]:
                rows.append(dict(timestamp=ts, type="response_item", payload=dict(type="message",
                            role="user", content=[dict(type="input_text", text=text)])))
            (sessions / "fixture.jsonl").write_text("\n".join(map(json.dumps, rows)), encoding="utf8")
            out = subprocess.run(args, env=env, capture_output=True)
            self.assertEqual(out.returncode, 0, out.stderr)
            report = (root / "agent-recap-2026.html").read_text(encoding="utf8")
            data = (root / "recap-2026.json").read_text(encoding="utf8")
            self.assertIn("const scanner="+data, report)
            self.assertNotIn("PRIVATE_", report)
            self.assertEqual(json.loads(data)["totals"]["prompts"], 1)
            self.assertEqual(json.loads(data)["projects"], [[1]])
