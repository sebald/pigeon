#!/usr/bin/env bash
# Starts a test run again if all that is wrong with it is that GitHub had no machine free.
# With one real failure in it, the run stays as it is. LOOK_ONLY=1 only says what it would do.
# Usage: try-again.sh <run> <attempt>
set -euo pipefail
run=$1 attempt=$2
repo=${GITHUB_REPOSITORY:-sebald/pigeon}

jobs=$(gh api --paginate "repos/$repo/actions/runs/$run/attempts/$attempt/jobs" \
  --jq '.jobs[] | select(.conclusion != "success" and .conclusion != "skipped") | .id')
if [ -z "$jobs" ]; then
  echo "Nothing went wrong."
  exit
fi
for job in $jobs; do
  # A job stopped by a newer push has no machine either, so only this message counts.
  notes=$(gh api "repos/$repo/check-runs/$job/annotations" --jq '.[].message')
  if [[ $notes != *"was not acquired by Runner"* ]]; then
    echo "Job $job had a machine or was stopped. The run stays as it is."
    exit
  fi
done

echo "No machine was free. Starting those jobs again."
[ -n "${LOOK_ONLY:-}" ] || gh api -X POST "repos/$repo/actions/runs/$run/rerun-failed-jobs"
