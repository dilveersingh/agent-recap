"""Claude Code local log adapter (~/.claude/projects/**/*.jsonl)."""
import glob
import json
import os
from concurrent.futures import ProcessPoolExecutor

from .storage import ident, number
from .common import (
    categorize_tool,
    clean_prompt_text,
    estimate_cost_usd,
    is_temp_dir,
    is_subagent_tool,
    normalize_model,
    parse_ts,
    project_name,
)

AGENT_ID = "claude-code"


def _extract_user_text(content):
    if isinstance(content, str):
        return clean_prompt_text(content)
    if isinstance(content, list):
        if any(isinstance(c, dict) and c.get("type") == "tool_result" for c in content):
            return None
        parts = [ident(c.get("text")) for c in content if isinstance(c, dict) and c.get("type") == "text"]
        return clean_prompt_text(" ".join(parts))
    return None


def _is_automated(row):
    """True for prompts written by a program instead of typed by a person.

    Desktop clients such as T3 Code drive Claude through the SDK, so an "sdk"
    source only means automation when no interactive client is named.
    """
    entry = ident(row.get("entrypoint"))
    source, origin = row.get("promptSource"), row.get("turnOrigin")
    if row.get("isSidechain") or row.get("isMeta") or entry.startswith("sdk"):
        return True
    if source == "system" or origin in ("system", "task_notification"):
        return True
    return not entry and "sdk" in (source, origin)


def _scan_file(args):
    path, y0, y1 = args
    events = {}
    forked = False
    prompts = {}
    turns = {}
    tools = {}
    last_model = None
    fallback_sid = os.path.splitext(os.path.basename(path))[0]

    try:
        fh = open(path, "r", encoding="utf-8", errors="ignore")
    except OSError:
        return forked, events, prompts, turns, tools

    with fh:
        for row, line in enumerate(fh):
            if '"user"' not in line and '"assistant"' not in line:
                continue
            try:
                obj = json.loads(line)
                if not isinstance(obj, dict):
                    continue
            except Exception:
                continue
            typ = obj.get("type")
            if typ not in ("user", "assistant"):
                continue
            ts = parse_ts(obj.get("timestamp"))
            if ts is None or ts < y0 or ts >= y1:
                continue
            cwd = obj.get("cwd")
            if isinstance(cwd, str) and is_temp_dir(cwd.strip()):
                continue
            proj = project_name(cwd) if cwd else None
            sid = f"{AGENT_ID}:{obj.get('sessionId') or fallback_sid}"
            msg = obj.get("message") or {}
            if not isinstance(msg, dict):
                continue

            # Resumed and forked sessions copy earlier rows. Some forks rename them.
            origin = obj.get("forkedFrom")
            origin = ident(origin.get("messageUuid")) if isinstance(origin, dict) else ""
            forked = forked or bool(origin)
            uid = origin or ident(obj.get("uuid"))
            key = uid or f"{path}:{row}"

            if typ == "user":
                text = _extract_user_text(msg.get("content"))
                events.setdefault(key, (ts, sid, AGENT_ID, proj, last_model))
                if text and not _is_automated(obj):
                    uid = uid or f"{sid}:{ts}:{len(text)}"
                    if uid not in prompts:
                        prompts[uid] = (ts, text, len(text), proj, sid, AGENT_ID, last_model)
            else:
                raw_model = msg.get("model") or obj.get("requestedModel")
                model = normalize_model(raw_model)
                if model:
                    last_model = model
                events.setdefault(key, (ts, sid, AGENT_ID, proj, model or last_model))

                u = msg.get("usage")
                if isinstance(u, dict) and model:
                    mid = ident(msg.get("id")) or ident(obj.get("requestId")) or ident(obj.get("uuid")) or f"{sid}:{ts}"
                    tin = number(u.get("input_tokens") or 0)
                    tout = number(u.get("output_tokens") or 0)
                    tcw = number(u.get("cache_creation_input_tokens") or 0)
                    tcr = number(u.get("cache_read_input_tokens") or 0)
                    prev = turns.get(mid)
                    if prev is None or (tin + tout + tcw + tcr) >= (prev[6] + prev[7] + prev[8] + prev[9]):
                        cost = estimate_cost_usd(raw_model, tin, tout, tcw, tcr)
                        turns[mid] = (ts, sid, AGENT_ID, proj, model, raw_model, tin, tout, tcw, tcr, cost)

                content = msg.get("content")
                if isinstance(content, list):
                    for blk in content:
                        if isinstance(blk, dict) and blk.get("type") == "tool_use":
                            tname = ident(blk.get("name")) or ""
                            tid = ident(blk.get("id")) or f"{sid}:{ts}:{tname}:{len(tools)}"
                            if tid not in tools:
                                tools[tid] = (
                                    ts,
                                    sid,
                                    AGENT_ID,
                                    model or last_model,
                                    tname,
                                    categorize_tool(tname),
                                    is_subagent_tool(tname),
                                )

    return forked, events, prompts, turns, tools


def scan_claude_code(year_start, year_end, root=None):
    base = os.path.expanduser(root or os.path.join(os.environ.get("CLAUDE_CONFIG_DIR") or "~/.claude", "projects"))
    if not os.path.isdir(base):
        return [], [], [], []
    files = glob.glob(os.path.join(base, "**", "*.jsonl"), recursive=True)
    if not files:
        return [], [], [], []

    def saved(path):
        try:
            return os.path.getmtime(path)
        except OSError:
            return 0

    files.sort(key=lambda path: (saved(path), path))
    tasks = [(f, year_start, year_end) for f in files]
    workers = min(8, os.cpu_count() or 4)
    if len(tasks) > 20:
        with ProcessPoolExecutor(max_workers=workers) as ex:
            results = list(ex.map(_scan_file, tasks, chunksize=16))
    else:
        results = [_scan_file(t) for t in tasks]

    # Copied rows belong to the original session, so read forks last.
    results.sort(key=lambda result: result[0])
    all_events, all_prompts, all_turns, all_tools = {}, {}, {}, {}
    for _, events, prompts, turns, tools in results:
        for merged, found in ((all_events, events), (all_prompts, prompts), (all_tools, tools)):
            for key, item in found.items():
                merged.setdefault(key, item)
        for key, item in turns.items():
            if key not in all_turns or sum(item[6:10]) > sum(all_turns[key][6:10]):
                all_turns[key] = item

    return tuple(list(found.values()) for found in (all_events, all_prompts, all_turns, all_tools))
