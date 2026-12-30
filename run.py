#!/usr/bin/env python3
"""Build a private offline Agent Recap from the Agent Wrapped local adapters."""
import argparse
import os
from collections import Counter, defaultdict
import zipfile
import json
from pathlib import Path
import sys
import webbrowser

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "scripts"))
from adapters.common import year_bounds
from extract import ADAPTERS, extract, merge_intervals, IDLE_GAP, TAIL_AGENT


def scan(year, selected=None):
    # Keep only unnamed session numbers, timing, counts and word lengths.
    rows = []
    names = []
    aliases = {}
    projects = []
    end = year_bounds(year)[1]

    def observe(name, events, prompts, turns, tools):
        if not (events or prompts or turns):
            return
        index = len(names)
        names.append(name)
        times = defaultdict(list)
        ids = {}
        grouped = defaultdict(int)

        def add(ts, sid, kind, value, words=0):
            if value:
                key = (round(ts * 1000), ids.setdefault(sid, len(ids)), kind, words)
                grouped[key] += value

        votes = defaultdict(Counter)
        for ts, sid, _, project, _ in events:
            times[sid].append(ts)
            if project:
                votes[sid][project] += 1
        for sid, stamps in times.items():
            for a, b in merge_intervals(stamps, IDLE_GAP, TAIL_AGENT, end):
                # Bursts are dated by their end, which must stay inside the year.
                add(min(b, end - 0.001), sid, 0, round((b-a)*1000))
        for ts, text, _, _, sid, *_ in prompts:
            add(ts, sid, 1, 1, len(text.split()))
        for ts, sid, *rest in turns:
            add(ts, sid, 2, sum(rest[4:8]))
            add(ts, sid, 4, rest[7])  # Cache reads, already part of the total above.
        for ts, sid, *_ in tools:
            add(ts, sid, 3, 1)
        # Keep the dominant project per session as an anonymous orbit number.
        groups = [0] * len(ids)
        for sid, counts in votes.items():
            project = counts.most_common(1)[0][0]
            if project not in ("~", "Scratch", "hs"):
                groups[ids[sid]] = aliases.setdefault(project, len(aliases)+1)
        projects.append(groups)
        rows.extend([index, ts, sid, kind, value, words]
                    for (ts, sid, kind, words), value in grouped.items())

    result = extract(year, observe=observe, selected=selected)
    if not result:
        return None
    keys = ("hours_together", "agent_hours", "peak_parallel_sessions", "sessions",
            "prompts", "tokens_total", "tool_calls", "projects", "leverage")
    totals = {k: result["totals"][k] for k in keys}
    return dict(year=year, names=names, rows=rows, totals=totals, projects=projects)


def main():
    packed = zipfile.is_zipfile(sys.argv[0])
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--year", type=int, default=2026)
    parser.add_argument("--out-dir", type=Path, default=(Path.home() / "Desktop" / "agent-recap-2026" if packed else ROOT / "dist"))
    parser.add_argument("--open", action="store_true")
    parser.add_argument("--agent", choices=[key for key, _, _ in ADAPTERS], action="append")
    args = parser.parse_args()
    data = scan(args.year, args.agent)
    if not data:
        parser.exit(1, "No matching sessions for this year. Check the year and local history.\n")
    folder = args.out_dir.expanduser().resolve()
    folder.mkdir(mode=0o700, parents=True, exist_ok=True)
    payload = json.dumps(data, separators=(",", ":")).replace("<", "\\u003c")
    if packed:
        with zipfile.ZipFile(sys.argv[0]) as archive:
            template = archive.read("index.html").decode("utf-8")
    else:
        template = (ROOT / "index.html").read_text(encoding="utf-8")
    if template.count("const scanner=null") != 1:
        raise ValueError("Run node build.cjs to refresh the public template.")
    html = template.replace("const scanner=null", "const scanner=" + payload)
    report = folder / f"agent-recap-{args.year}.html"
    for dest, content in [(folder / f"recap-{args.year}.json", payload), (report, html)]:
        dest.write_text(content, encoding="utf-8")
    print("Agents:", ", ".join(data["names"]))
    print(data["totals"])
    print("Private report:", report)
    if args.open and os.environ.get("RECAP_NO_OPEN") != "1":
        webbrowser.open(report.as_uri())


if __name__ == "__main__":
    main()
