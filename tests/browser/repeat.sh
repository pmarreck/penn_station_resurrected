#!/usr/bin/env bash
# Repeat the browser checks the way the Nix sandbox runs them (software
# rendering, no sandbox, fresh HOME), keeping every run's full output in
# artifacts/flake/, to catch and diagnose intermittent failures.
# Usage: tests/browser/repeat.sh [RUNS] (from the project root, after ./build)
set -u
mkdir -p artifacts/flake
site=$(readlink -f result)
for i in $(seq 1 "${1:-4}"); do
  home=$(mktemp -d)
  HOME="$home" PENN_NO_SANDBOX=1 SITE_DIR="$site" SHOT_DIR="artifacts/flake/shots-$i" \
    nix shell .#test-tools -c node tests/browser/run.mjs > "artifacts/flake/run-$i.log" 2>&1
  status=$?
  rm -r -- "$home"   # a disposable HOME in the system temp directory
  echo "run $i exit $status" | tee -a artifacts/flake/summary.txt
  grep -E "FAIL|Error|passed" "artifacts/flake/run-$i.log" | head -5 | tee -a artifacts/flake/summary.txt
done
