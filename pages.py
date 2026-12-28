"""Build Cloudflare's public directory from an explicit allowlist."""
from pathlib import Path
from hashlib import sha256
from zipfile import ZipFile
import subprocess
import sys

subprocess.run(["node", "build.cjs"], check=True)
subprocess.run([sys.executable, "-B", "bundle.py"], check=True)
out = Path("dist/pages")
out.mkdir(parents=True, exist_ok=True)
html = Path("index.html").read_bytes()
assert html.count(b"const scanner=null") == 1 and b"const scanner={" not in html
assert b"const privateNarration=null" in html
archive = Path("agent-recap.pyz")
with ZipFile(archive) as z:
    assert z.read("index.html") == html
    assert all(n.endswith(".py") or n in ("index.html","LICENSE","LICENSE-agent-wrapped.txt","LICENSE-icons.txt","OFL-DMSans.txt","OFL-InstrumentSerif.txt") for n in z.namelist())
digest = sha256(archive.read_bytes()).hexdigest()
public = {"index.html": html, archive.name: archive.read_bytes()}
for launch in ("run.sh", "run.ps1"):
    text = Path(launch).read_text(encoding="utf8")
    assert text.count("SCANNER_SHA256") == 1
    public[launch] = text.replace("SCANNER_SHA256", digest).encode()
public["favicon.ico"] = Path("favicon.ico").read_bytes()
public["social.jpg"] = Path("docs/social.jpg").read_bytes()
assert html.count(b"https://agentrecap.pages.dev/social.jpg") == 2
public["_headers"] = b"""/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Cache-Control: no-cache, no-transform
/run.sh
  Content-Type: text/plain; charset=utf-8
/run.ps1
  Content-Type: text/plain; charset=utf-8
/agent-recap.pyz
  Content-Type: application/octet-stream
  Content-Disposition: attachment; filename="agent-recap.pyz"
"""
public["404.html"] = b'<!doctype html><title>Agent Recap</title><a href="/">Open Agent Recap</a>'
for name, body in public.items():
    (out / name).write_bytes(body)
assert set(p.name for p in out.iterdir()) == set(public)
print("Public files:", sorted(public), "Scanner SHA-256:", digest)
