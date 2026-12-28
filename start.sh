#!/usr/bin/env bash
set -euo pipefail
PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$PROJECT_DIR"
PORT="${PORT:-3000}"
export PORT
OPENCODE_WEB_DIR="${OPENCODE_WEB_DIR:-/home/runner/work/_temp/omgithub-web}"
export OPENCODE_WEB_DIR

run_timed() {
  /usr/bin/time -p "$@"
}

run_timed test -f "$PROJECT_DIR/index.html"
run_timed mkdir -p "$OPENCODE_WEB_DIR"
# This project is a dependency-free static HTML game: no install or compilation step is needed.
# The runtime serves the project directory and writes deployment-output.json with its absolute path.
run_timed node "${RUNTIME_DIR:?}/scripts/default-start.mjs"
