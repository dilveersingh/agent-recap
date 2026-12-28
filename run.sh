#!/bin/sh
# Based on Agent Wrapped's MIT-licensed local launcher. See LICENSE-agent-wrapped.txt.
set -eu
main() {
  base='https://agentrecap.pages.dev'
  expected='SCANNER_SHA256'
  python_bin=''
  for candidate in python3 python "$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3"; do
    if "$candidate" -I -c 'import sys, sqlite3; sys.exit(sys.version_info < (3,10))' 2>/dev/null; then
      python_bin=$candidate
      break
    fi
  done
  if [ -z "$python_bin" ]; then
    echo 'Agent Recap requires Python 3.10+ with SQLite. Install Python or use manual import.' >&2
    exit 1
  fi
  umask 077
  tmp=$(mktemp -d)
  file="$tmp/agent-recap.pyz"
  trap 'rm -f "$file"; rmdir "$tmp"' EXIT
  echo 'Downloading the Agent Recap scanner...'
  curl -fsSL "$base/agent-recap.pyz" -o "$file"
  "$python_bin" -I -c 'import hashlib,sys; sys.exit(0 if hashlib.sha256(open(sys.argv[1],"rb").read()).hexdigest()==sys.argv[2] else "Scanner integrity check failed. Nothing was run.")' "$file" "$expected"
  echo 'Scanning local agent histories. Your report stays on this computer.'
  "$python_bin" -I "$file" --year 2026 --out-dir "${RECAP_OUT_DIR:-$HOME/Desktop/agent-recap-2026}" --open
}
main
