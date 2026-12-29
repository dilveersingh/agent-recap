"""The scanner and the browser importer must agree on these histories.

test.cjs reads the same tests/shared-history.json.
"""
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from adapters import ADAPTERS
from adapters.common import year_bounds

CASES = json.loads(Path(__file__).with_name("shared-history.json").read_text(encoding="utf8"))
SCAN = {key: fn for key, _, fn in ADAPTERS}


class SharedHistoryTests(unittest.TestCase):
    def test_scanner_totals(self):
        for case in CASES:
            with self.subTest(case["name"]), TemporaryDirectory() as folder:
                for i, rows in enumerate(case["files"]):
                    Path(folder, f"{i}.jsonl").write_text("\n".join(map(json.dumps, rows)), encoding="utf8")
                events, prompts, turns, tools = SCAN[case["agent"]](*year_bounds(2026), folder)
                self.assertEqual(case["expect"], dict(
                    prompts=len(prompts), words=sum(len(p[1].split()) for p in prompts), tools=len(tools),
                    tokens=sum(sum(t[6:10]) for t in turns), cached=sum(t[9] for t in turns),
                    sessions=len({e[1] for e in events})))
