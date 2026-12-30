"""OpenAI Codex CLI local log adapter (~/.codex/sessions & archived_sessions)."""
from collections import Counter
import glob
import io
import json
import os
import re
from concurrent.futures import ProcessPoolExecutor

from .storage import ident, number
from .zstd import decompress
from .common import (
    categorize_codex_exec,
    categorize_tool,
    clean_prompt_text,
    estimate_cost_usd,
    is_subagent_tool,
    normalize_model,
    parse_ts,
    project_name,
)

AGENT_ID = "codex"
# The app lists attachments and editor context above what the person typed.
_TYPED_RE = re.compile(r"^## My request[^\n]*?:", re.M)


def _clean_desktop(text):
    # Desktop injects environment details and control replies with the user role.
    if text.lstrip().startswith(("<environment_context>", "<send_user_message_question_reply>", "<turn_aborted>")):
        return None
    if text.lstrip().startswith("# "):
        text = _TYPED_RE.split(text, maxsplit=1)[-1]
        if not text.strip():
            return ""  # Attachments sent alone are still a prompt.
    return clean_prompt_text(text)


def _is_guardian(source):
    # Codex starts these safety reviews by itself for approval requests.
    child = source.get("subagent") if isinstance(source, dict) else None
    return isinstance(child, dict) and child.get("other") == "guardian"


def _extract_codex_user_text(content):
    if isinstance(content, str):
        return _clean_desktop(content)
    if isinstance(content, list):
        parts = []
        for c in content:
            if isinstance(c, dict) and c.get("type") in ("input_text", "text", "output_text"):
                parts.append(ident(c.get("text")))
        return _clean_desktop(" ".join(parts))
    return None


def _open(path):
    if not path.endswith(".zst"):
        return open(path, "r", encoding="utf-8", errors="ignore")
    # Codex compresses sessions after a few days.
    with open(path, "rb") as fh:
        data = fh.read()
    try:
        return io.TextIOWrapper(io.BytesIO(decompress(data, 1 << 30)), encoding="utf-8", errors="ignore")
    except (ValueError, MemoryError) as exc:
        raise OSError("unreadable session") from exc


def _payloads(path):
    """Fingerprint a session's rows. A fork stores copies under new timestamps."""
    found = Counter()
    try:
        with _open(path) as fh:
            for line in fh:
                try:
                    found[_fingerprint(json.loads(line))] += 1
                except (AttributeError, ValueError, RecursionError):
                    continue
    except OSError:
        pass
    return found


def _fingerprint(row):
    return hash((row.get("type"), json.dumps(row.get("payload"), sort_keys=True)))


def _scan_file(args):
    """Return the session id, its four streams, and the id it was forked from, if any."""
    path, y0, y1, parent_path = args
    inherited = _payloads(parent_path) if parent_path else Counter()
    parent = None
    seen_meta = False
    last_total = None
    events = []
    prompts = []
    turns = {}
    fallback_turns = {}
    tools = {}
    sid_raw = os.path.basename(path).removesuffix(".zst").removesuffix(".jsonl")
    cwd = None
    proj = None
    cur_model = None
    cur_raw_model = None
    is_subagent_session = False

    try:
        fh = _open(path)
    except OSError:
        return None, events, prompts, [], [], None

    with fh:
        for idx, line in enumerate(fh):
            try:
                obj = json.loads(line)
                if not isinstance(obj, dict):
                    continue
            except Exception:
                continue
            typ = obj.get("type")
            p = obj.get("payload")
            if not isinstance(p, dict):
                continue

            if typ == "session_meta":
                found = ident(p.get("id")) or ident(p.get("session_id"))
                if seen_meta:
                    # The first row describes this file. Forks copy their parent's after it.
                    if found and found != sid_raw:
                        parent = parent or found
                    continue
                seen_meta = True
                sid_raw = found or sid_raw
                cwd = p.get("cwd") or cwd
                if cwd:
                    proj = project_name(cwd)
                src = p.get("source")
                if _is_guardian(src):
                    return sid_raw, [], [], [], [], None
                if p.get("parent_thread_id"):
                    is_subagent_session = True
                if isinstance(src, dict) and "subagent" in src:
                    is_subagent_session = True
                elif isinstance(src, str) and "subagent" in src.lower():
                    is_subagent_session = True
                continue

            if typ == "turn_context":
                if p.get("cwd"):
                    cwd = p["cwd"]
                    proj = project_name(cwd)
                if p.get("model"):
                    cur_raw_model = p["model"]
                    cur_model = normalize_model(cur_raw_model) or cur_model
                continue

            repeated = False
            if typ == "event_msg" and p.get("type") == "token_count" and isinstance(p.get("info"), dict):
                # Codex repeats the latest count, for example when only the rate limits change.
                total = p["info"].get("total_token_usage")
                total = total.get("total_tokens") if isinstance(total, dict) else None
                repeated = total is not None and total == last_total
                last_total = total

            if inherited:
                mark = _fingerprint(obj)
                if inherited[mark] > 0:
                    inherited[mark] -= 1
                    continue
            if repeated:
                continue

            ts = parse_ts(obj.get("timestamp"))
            if ts is None or ts < y0 or ts >= y1:
                continue
            sid = f"{AGENT_ID}:{sid_raw}"

            if typ == "response_item":
                rtyp = p.get("type")
                role = p.get("role")
                if rtyp == "message" and role == "user":
                    text = _extract_codex_user_text(p.get("content"))
                    events.append((ts, sid, AGENT_ID, proj, cur_model))
                    if text is not None and not is_subagent_session:
                        prompts.append((ts, text, len(text), proj, sid, AGENT_ID, cur_model))
                elif rtyp == "message" and role == "assistant":
                    events.append((ts, sid, AGENT_ID, proj, cur_model))
                elif rtyp in ("function_call", "custom_tool_call"):
                    tname = ident(p.get("name")) or ""
                    tid = ident(p.get("call_id")) or ident(p.get("id")) or f"{sid}:{idx}:{tname}"
                    events.append((ts, sid, AGENT_ID, proj, cur_model))
                    if tid not in tools:
                        if tname == "exec":
                            raw_in = p.get("arguments") or p.get("input") or ""
                            cat = categorize_codex_exec(raw_in if isinstance(raw_in, str) else json.dumps(raw_in))
                        else:
                            cat = categorize_tool(tname)
                        tools[tid] = (
                            ts,
                            sid,
                            AGENT_ID,
                            cur_model,
                            tname,
                            cat,
                            is_subagent_tool(tname),
                        )

            elif typ == "token_usage_record":
                raw_m = p.get("model") or cur_raw_model
                m = normalize_model(raw_m) or cur_model
                if m:
                    cur_model = m
                    cur_raw_model = raw_m
                u = p.get("usage")
                if isinstance(u, dict) and m:
                    rid = p.get("response_id") or f"{sid}:{p.get('turn_id')}:{idx}"
                    tin_total = number(u.get("input_tokens") or 0)
                    tcr = number(u.get("cached_input_tokens") or 0)
                    tcw = number(u.get("cache_write_input_tokens") or 0)
                    tin = max(0, tin_total - tcr)
                    tout = number(u.get("output_tokens") or 0)
                    cost = estimate_cost_usd(raw_m, tin, tout, tcw, tcr)
                    turns[rid] = (ts, sid, AGENT_ID, proj, m, raw_m, tin, tout, tcw, tcr, cost)
                    events.append((ts, sid, AGENT_ID, proj, m))

            elif typ == "event_msg" and p.get("type") == "token_count":
                info = p.get("info")
                if isinstance(info, dict):
                    lu = info.get("last_token_usage")
                    if isinstance(lu, dict) and cur_model:
                        key = f"{sid}:{ts}:{lu.get('total_tokens')}"
                        tin_total = number(lu.get("input_tokens") or 0)
                        tcr = number(lu.get("cached_input_tokens") or 0)
                        tin = max(0, tin_total - tcr)
                        tout = number(lu.get("output_tokens") or 0)
                        cost = estimate_cost_usd(cur_raw_model, tin, tout, 0, tcr)
                        fallback_turns[key] = (ts, sid, AGENT_ID, proj, cur_model, cur_raw_model, tin, tout, 0, tcr, cost)

    final_turns = list(turns.values()) if turns else list(fallback_turns.values())
    # Backfill model onto prompts that happened before first turn_context
    if cur_model:
        prompts = [
            (p[0], p[1], p[2], p[3], p[4], p[5], p[6] or cur_model)
            for p in prompts
        ]
    return sid_raw, events, prompts, final_turns, list(tools.values()), parent


def scan_codex(year_start, year_end, root=None):
    home = os.path.expanduser(os.environ.get("CODEX_HOME") or "~/.codex")
    roots = [os.path.expanduser(root)] if root else [
        os.path.join(home, "sessions"), os.path.join(home, "archived_sessions"),
    ]
    files = []
    for r in roots:
        if os.path.isdir(r):
            for kind in ("*.jsonl", "*.jsonl.zst"):
                files.extend(glob.glob(os.path.join(r, "**", kind), recursive=True))
    if not files:
        return [], [], [], []

    seen_sids = set()
    all_events, all_prompts, all_turns, all_tools = [], [], [], []
    tasks = [(f, year_start, year_end, None) for f in files]
    workers = min(8, os.cpu_count() or 4)
    if len(tasks) > 20:
        with ProcessPoolExecutor(max_workers=workers) as ex:
            results = list(ex.map(_scan_file, tasks, chunksize=16))
    else:
        results = [_scan_file(t) for t in tasks]

    paths = {}
    for task, result in zip(tasks, results):
        paths.setdefault(result[0], task[0])
    for i, result in enumerate(results):
        if result[5] in paths:
            # Leave the copied history to the original session.
            results[i] = _scan_file((tasks[i][0], year_start, year_end, paths[result[5]]))

    for sid_raw, ev, pr, tr, tl, _ in results:
        if not sid_raw or sid_raw in seen_sids:
            continue
        seen_sids.add(sid_raw)
        all_events.extend(ev)
        all_prompts.extend(pr)
        all_turns.extend(tr)
        all_tools.extend(tl)

    return all_events, all_prompts, all_turns, all_tools
