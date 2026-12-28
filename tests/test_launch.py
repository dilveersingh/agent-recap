"""Exercise the published command against an isolated local copy of the build."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import threading
import unittest

PUBLIC = Path(__file__).resolve().parents[1] / "dist/pages"


class LauncherTest(unittest.TestCase):
    @unittest.skipUnless(PUBLIC.exists(), "Run python pages.py for launcher tests")
    def test_pipeline(self):
        windows = os.name == "nt"
        script = "run.ps1" if windows else "run.sh"
        with tempfile.TemporaryDirectory() as folder:
            home = Path(folder)
            sessions = home / ".codex/sessions"
            sessions.mkdir(parents=True)
            record = dict(timestamp="2026-06-02T12:00:00Z", type="response_item",
                          payload=dict(type="message", role="user", content=[
                              dict(type="input_text", text="PRIVATE_LAUNCH_MARKER")]))
            (sessions / "test.jsonl").write_text(json.dumps(record), encoding="utf8")
            public = home / "public"
            public.mkdir()
            archive = public / "agent-recap.pyz"
            archive.write_bytes((PUBLIC / archive.name).read_bytes())
            handler = partial(SimpleHTTPRequestHandler, directory=str(public))
            with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
                url = f"http://127.0.0.1:{server.server_port}"
                body = (PUBLIC / script).read_text("utf8")
                (public / script).write_text(body.replace("https://agentrecap.pages.dev", url),
                                             encoding="utf8", newline="\n")
                thread = threading.Thread(target=server.serve_forever, daemon=True)
                thread.start()
                try:
                    cmd = (["powershell.exe", "-NoProfile", "-NonInteractive", "-Command",
                            f"$ErrorActionPreference='Stop'; irm {url}/{script} | iex"]
                           if windows else ["sh", "-c", f"curl -fsSL {url}/{script} | sh"])
                    env = dict(os.environ, PATH=str(Path(sys.executable).parent)+os.pathsep+os.environ["PATH"],
                               HOME=folder, USERPROFILE=folder, RECAP_NO_OPEN="1",
                               CODEX_HOME=str(sessions.parent), RECAP_OUT_DIR=folder,
                               APPDATA=folder, LOCALAPPDATA=folder, XDG_DATA_HOME=folder)
                    def launch():
                        return subprocess.run(cmd, cwd=home, env=env, capture_output=True, timeout=60)
                    result = launch()
                    self.assertEqual(result.returncode, 0, result.stderr)
                    html = (home / "agent-recap-2026.html").read_text("utf8")
                    self.assertIn('class="brand" href="https://agentrecap.pages.dev/"', html)
                    self.assertNotIn("PRIVATE_LAUNCH_MARKER", html)
                    data = json.loads((home / "recap-2026.json").read_text("utf8"))
                    self.assertEqual(data["totals"]["prompts"], 1)
                    archive.write_bytes(b"bad download")
                    result = launch()
                    self.assertNotEqual(result.returncode, 0)
                    self.assertIn(b"integrity check failed", result.stderr)
                finally:
                    server.shutdown()
                    thread.join()
