<div align="center">

# ✺ Agent Recap

**Your year with AI coding agents, in motion.**

[Open the demo](https://agentrecap.pages.dev/) · [Make a recap](#make-a-recap) · [Supported agents](#scanner-coverage) · [Privacy](#privacy-and-estimates) · [Contribute](CONTRIBUTING.md)

[![Platform checks](https://github.com/dilveersingh/agent-recap/actions/workflows/check.yml/badge.svg)](https://github.com/dilveersingh/agent-recap/actions/workflows/check.yml)
[![MIT license](https://img.shields.io/badge/license-MIT-d7ff70)](LICENSE)
![Python 3.10+](https://img.shields.io/badge/Python-3.10%2B-ff688b)

[![Four scenes from a sample coding year](docs/story.gif)](https://agentrecap.pages.dev/)

*Both animations use fictional activity. Your history stays on your computer.*

</div>

When did you do your best work? Which agent took over in September? Did that late-night sprint actually last six hours? Agent Recap turns your local coding history into a short film, then lets you check the numbers behind each scene.

| Watch your story | Follow the data | Share a highlight |
| --- | --- | --- |
| Up to 12 animated chapters with an original score | Explore overlapping sessions, daily rhythms and changes in agent use | Export a collectible, trade a Twin code or challenge a friend to a Duel |

## Make a recap

1. Pick your platform below. The scanner needs **Python 3.10+ with SQLite** and uses only the standard library.
2. Run one command. The report opens in your browser. Choose a year or month and play the story.
3. Keep the HTML and JSON private. Use **Share studio** to export just the image or video you want to share.

> [!IMPORTANT]
> These commands run downloaded code. Review the [PowerShell launcher](https://agentrecap.pages.dev/run.ps1) or [shell launcher](https://agentrecap.pages.dev/run.sh) first. You can also [build from source](#development) or use manual import without a terminal.

**Windows PowerShell**

```powershell
irm https://agentrecap.pages.dev/run.ps1 | iex
```

**macOS and Linux**

```sh
curl -fsSL https://agentrecap.pages.dev/run.sh | sh
```

Both launchers check the scanner's SHA-256 against the digest in the downloaded script and remove the temporary scanner afterward. The script itself must be trusted. Set `RECAP_OUT_DIR` to change the destination or `RECAP_NO_OPEN=1` for a headless run.

**Local scanner.** Download [agent-recap.pyz](https://agentrecap.pages.dev/agent-recap.pyz). Run `py -3 agent-recap.pyz --open` on Windows or `python3 agent-recap.pyz --open` on macOS or Linux from the download folder. Python 3.10+ with SQLite is required. No pip dependencies. The archive contains Python source and the offline report template. Inspect downloaded code before running it.

The archive writes a private JSON file and HTML report in Desktop/agent-recap-2026. Repeat runs replace the same year's files. Set `--out-dir` to choose a different location and `--year` for another year. Use `--agent codex` for only Codex. Repeat the flag to include more agents. For a source checkout use `python3 run.py --year 2026 --open` (output defaults to dist). On a deployed HTTPS site, the Unix installer downloads the Python archive and runs the same Python scanner from a temporary directory.

**Browser alternative.** Open [Find your story](https://agentrecap.pages.dev/#guide) and expand **Manual import**. Choose JSON or JSONL histories from Claude Code, Codex, Antigravity, Cursor, Gemini CLI, OpenCode, Copilot CLI or Pi. No Python required. Choose the whole storage folder for OpenCode message parts. Use the scanner for SQLite. Cursor records without timestamps use the file modification date. Each import replaces the last. Select individual files or a specific agent history folder. Avoid selecting a whole home directory. Browser imports limit individual JSON documents to 64 MB.

## Scanner coverage

Claude Code, Codex, Antigravity, Cursor, Gemini CLI, OpenCode, Cline, Roo Code, Kilo Code, GitHub Copilot, Amp, Factory Droid, Aider, Pi, Crush, Goose, Qwen Code, Kimi CLI / Code, Windsurf, Zed, Grok Build and Kiro CLI.

Codex guardian reviews are skipped because Codex starts them itself. Prompts typed in desktop clients that drive Claude Code through its SDK are counted. SDK scripts are not.

Coverage depends on local versions, storage paths, retained history and permissions. Windsurf requires plaintext transcript logs. Aider looks in the current repo, common project folders and configured history. Locked or unrecognized files may be skipped. See [the adapter implementations](scripts/adapters) for supported schemas. Only Codex was validated with the developer's real history. Other sources used synthetic fixtures.

## Privacy and estimates

The Python scanner reads local logs, including read-only SQLite queries, and calculates totals locally. It retains event timing, numeric session groupings, agent names, word lengths and activity counts in the report. No raw prompts, original session IDs, paths or project names are embedded. Never post the report or its JSON. Manual imports permit a private on-screen reveal of the longest prompt. No telemetry.

Scanner activity groups session events separated by at most 20 minutes and adds a two-minute tail. Parallel activity adds up. Fresh tokens are new input and output. Cached tokens are earlier context read again, shown separately when an agent reports them. Time together groups prompts within 30 minutes plus five minutes, falling back to event activity. The browser-only importer instead uses recorded turn durations where available. A marathon joins intervals up to 30 minutes apart. Missing logs, versions, cache reuse and automated messages affect counts.

**Coding Twin** in Deep dive compares two voluntarily exchanged AR1 codes locally. Each exposes six time-of-day percentages, weekend share, primary and occasional agent IDs. No names or absolute totals. The comparison is illustrative. Treat the codes as personal data.

## Explore

Open **Explore** in the player. The seven views use the selected year or month.

- **Fingerprint** draws the hourly prompt distribution with streak and tool-call variations. Freeze and save as a 1200-pixel square PNG.
- **Characters** recomputes the character for each active month or day.
- **Agent evolution** replays stacked monthly totals for prompts, tokens or tool requests. Single-month histories switch to days.
- **Chaos replay** replays timed intervals by local day. The playhead counts each session once, including overlapping turns in one session. Peak simultaneous activity can differ from distinct sessions in a ten-minute bucket.
- **Universe** maps each scanner session to its most frequent project using an anonymous number. Manual imports and legacy scans lack these groupings.
- **Duel** compares two ARD1 codes. Choose a window, copy your code and paste a friend's code. Each code includes prompt count, prompt days, longest streak, tool calls, tokens and a character index. Codes are self-reported. One point per higher count, no points for ties. The built-in replay compares the first and last equal halves of your observed prompt date range and skips the middle date for odd spans.
- **Trailer** uses the selected stats, the original score and local English speech synthesis where available. Otherwise it shows captions. The Share studio reel is a separate export with music.

## Characters and exports

[![Meet all eight collectible characters](docs/prints.gif)](https://agentrecap.pages.dev/#collection)

Flip each card to see the rule. First match wins. The story adapts to recorded metrics. Share studio exports an image, a six-second clip or the complete recap with five seconds per available chapter. Mute for silent video. Original music is embedded. Export support depends on the browser. Keep the tab visible while recording.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| No matching sessions | The launcher selects 2026. Try the local scanner with `--year 2025` for earlier logs. Check that history is stored on this machine. |
| Report did not open | Open `agent-recap-2026.html` directly from the output directory. On a remote machine, transfer it privately. |
| Scanner integrity check failed | Stop and review a fresh copy of the launcher. Never skip the digest check. |
| Two totals differ | Check the date window, time zone and available log sources. Manual import can miss database records. |

## Development

Run these from the repository root with Node 22+ and Python 3.10+.

```sh
python3 pages.py
python3 -m unittest discover -s tests
node test.cjs
node check.cjs
node check-widths.cjs
node check-explore.cjs
```

The last three checks require Chrome and Playwright (`npm install --no-save playwright`). On Windows use `py -3` in place of `python3`.

[GitHub Actions](.github/workflows/check.yml) rebuilds the site on Linux, macOS and Windows. Each runner exercises its native launcher against a loopback server, checks a synthetic report for leaked prompt text and rejects a deliberately corrupted download.

**Build workflow** — Edit `template.html`, CSS and JavaScript, then run `python3 pages.py`. It builds `index.html`, packages the scanner with its licenses and embeds its digest in both launcher templates. Deploy only `dist/pages` to Cloudflare Pages. The repository launchers contain a placeholder until this step.  Publish only public files from a clean checkout. Never deploy a working directory with personal reports.

## Credits

The [Agent Wrapped](https://github.com/HyunSeob/agent-wrapped/tree/89982123c5d10f6fb34c5b25cf8f5f8293599c2b) Python adapters, extraction, tests and card motion informed this release. Adapted under the [upstream MIT license](LICENSE-agent-wrapped.txt). Changes include Windows paths, desktop metadata filtering, report serialization, launch packaging and a custom renderer. The six third-party marks come from [LobeHub Icons](https://github.com/lobehub/lobe-icons) 1.107.0 under its [MIT license](LICENSE-icons.txt). Marks belong to their owners. DM Sans and Instrument Serif use their included SIL Open Font Licenses. This is an independent project.
