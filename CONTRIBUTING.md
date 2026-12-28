# Contributing

Use invented JSONL records only. Include a failing test for parser changes, run `node test.cjs`, regenerate `index.html` with `node build.cjs` and check the demo on a narrow screen. Run python bundle.py and python -m unittest discover -s tests. Keep the standalone page below 1,300,000 bytes. Avoid network dependencies, analytics and persistent storage of log contents.
