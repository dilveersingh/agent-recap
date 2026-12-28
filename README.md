# ✺ Afterglow

**Your year with coding agents, illustrated.** Turn local Codex and Claude Code logs into a short film, private activity review and animated character print.

![Afterglow demo using synthetic data](preview.png)

## Try it

Download [index.html](index.html) using GitHub’s **Download raw file** button. Open it in a recent desktop Chrome or Edge. Try **Play demo**, then **Make my Wrapped**.

Choose a folder below or drop individual JSONL files onto the page. Each import replaces the previous selection. No account or installation is needed. All assets are embedded in one file under 500 KB.

| Agent | Windows | macOS and Linux |
| --- | --- | --- |
| Codex | `%USERPROFILE%\.codex\sessions` | `~/.codex/sessions` |
| Claude Code | `%USERPROFILE%\.claude\projects` | `~/.claude/projects` |

On Windows, paste the path into the folder picker's address bar. On macOS press ⌘⇧G first. On Linux use Ctrl+L.

### Combine both agents

Download and extract the source. From that folder, run the following with Node 22.12 or later.

```sh
node personal.cjs
```

This checks both default directories and saves a private Afterglow HTML report in your home directory. Open the printed path in your browser. The report includes hourly and daily breakdowns, timing and usage totals. It omits prompt text and session identifiers. Keep it private.

## Collect your print

![Four illustrated collectible characters](characters.png)

The first matching rule wins.

| Character | Habit |
| --- | --- |
| Nightwalker | More than 40% of prompts between 10 PM and 5 AM |
| Weekender | More than 40% on Saturdays or Sundays |
| Pathfinder | At least ten consecutive prompt days |
| Explorer | All other patterns |

Use arrow keys to move through the story and Space to pause. Open **Deep dive** to check the numbers. **Share studio** saves PNGs, six-second clips or a full reel with five seconds per available chapter. Use a local track you have rights to share. Exports are silent by default. MP4 or WebM support varies by browser. Keep the tab visible while recording.

## Privacy and accuracy

The browser reads selected files locally, with no analytics, remote fonts or upload endpoint. Direct imports allow you to reveal the longest prompt in Deep dive. Close the page to clear the import. Share exported images or videos only after reviewing them. Never commit real logs or reports.

Recorded turn time includes waits and overlapping agents. A marathon groups main turns separated by at most 30 minutes and includes pauses. Prompt counts exclude recognized Codex child instructions. Tools, tokens and time include delegated sessions. Cached input can dominate token totals. Missing records, agent versions, forked histories and automated messages may affect results.

## Development

```sh
node test.cjs
node build.cjs
```

The build uses only Node built-ins. Optional browser checks require Playwright and installed Chrome. Run `node check.cjs` to refresh the synthetic screenshots. Set TEST_WAV to a local test audio path for a video export beside the fixture. GitHub Pages can serve index.html directly from the repository root.

## Credits

[Agent Wrapped](https://agentwrapped.pages.dev/) inspired the card gallery and collectibles. [Dansenai](https://dansenai.com/) inspired the lighting and typography. Illustration and animation use Canvas. Code is under the [MIT license](LICENSE). DM Sans and Instrument Serif are distributed under their included SIL Open Font Licenses. This is an independent project.
