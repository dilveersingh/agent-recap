"""Aider local-time session headings and Windsurf's optional plaintext transcript hook."""

import os
import re
from pathlib import Path

from .common import parse_ts, project_name
from .storage import Records, lines, obj

HEADER = re.compile(r"^# aider chat started at (\d{4}-\d\d-\d\d \d\d:\d\d:\d\d)\s*$")


def _project_histories():
    # Discover per-repo files below common source checkouts without walking
    # an entire home directory, repository contents, or symlinked trees.
    for name in ("code", "dev", "projects", "repos", "src", "work", "workspace"):
        pending = [(Path.home() / name, 0)]
        while pending:
            folder, depth = pending.pop()
            # os.path answers False for unreadable folders. Path raises before Python 3.14.
            if os.path.islink(folder) or not os.path.isdir(folder):
                continue
            history = folder / ".aider.chat.history.md"
            if os.path.isfile(history):
                yield history
            if depth == 3 or os.path.exists(folder / ".git"):
                continue
            try:
                pending.extend(
                    (p, depth + 1)
                    for p in folder.iterdir()
                    if not p.name.startswith(".") and p.name not in ("node_modules", "vendor", "build")
                )
            except OSError:
                continue


def scan_aider(start, end, root=None):
    rec = Records("aider", start, end)
    if root:
        base = Path(root)
        paths = [base] if os.path.isfile(base) else [base / ".aider.chat.history.md"]
    elif os.getenv("AIDER_CHAT_HISTORY_FILE"):
        paths = [Path(os.environ["AIDER_CHAT_HISTORY_FILE"]).expanduser()]
    else:
        repo = next((p for p in (Path.cwd(), *Path.cwd().parents) if os.path.exists(p / ".git")), Path.cwd())
        paths = {p / ".aider.chat.history.md" for p in (Path.home(), repo, Path.cwd())}
        paths.update(_project_histories())
    for path in paths:
        try:
            stream = path.open(errors="replace")
        except OSError:
            continue
        with stream:
            proj = project_name(str(path.parent))
            sid, ts, fence = "", None, ""
            prompt = []
            for i, line in enumerate(stream):
                if prompt and not line.startswith("#### "):
                    rec.add(ts, sid, proj, prompt="\n".join(prompt))
                    prompt.clear()
                header = HEADER.match(line)
                if header:
                    # A reply cut off inside a code block must not hide the next session.
                    fence = ""
                    sid, ts = f"{path}:{i}", parse_ts(header.group(1))
                    rec.add(ts, sid, proj)
                    continue
                if fence:
                    if line.rstrip().startswith(fence):
                        fence = ""
                    continue
                mark = re.match(r"^(`{3,}|~{3,})", line)
                if mark:
                    fence = mark.group()
                    continue
                if ts and line.startswith("#### "):
                    prompt.append(line[5:].rstrip())
            if prompt:
                rec.add(ts, sid, proj, prompt="\n".join(prompt))
    return rec.streams


def scan_windsurf(start, end, root=None):
    """Hook transcript steps have no clocks. Use their file's last-save time as a single anchor."""
    rec = Records("windsurf", start, end)
    for path in Path(root or "~/.windsurf/transcripts").expanduser().glob("*.jsonl"):
        try:
            when = path.stat().st_mtime
        except OSError:
            continue
        if not start <= when < end:
            continue
        steps = list(lines(path))
        proj = next(
            (
                project_name(obj(s.get("command_execution")).get("cwd"))
                for s in steps
                if obj(s.get("command_execution")).get("cwd")
            ),
            None,
        )
        for s in steps:
            typ = s.get("type")
            if typ in ("user_input", "planner_response", "run_command", "mcp_tool_use"):
                calls = (
                    ["run_command"]
                    if typ == "run_command"
                    else [obj(s.get("mcp_tool_use")).get("mcp_tool_name")]
                )
                rec.add(
                    when,
                    path.stem,
                    proj,
                    prompt=obj(s.get("user_input")).get("user_response"),
                    turn=typ == "planner_response",
                    calls=calls,
                )
    return rec.streams
