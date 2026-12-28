# Contributing

Use invented JSONL records only. Include a failing test for parser changes, run `node test.cjs`, regenerate `index.html` with `node build.cjs` and check the demo on a narrow screen. Keep the standalone page below 500 KiB. Avoid network dependencies, analytics and persistent storage of log contents.
