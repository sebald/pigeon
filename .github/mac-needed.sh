#!/usr/bin/env bash
# Says whether the tests need a Mac: "mac=true" or "mac=false". GitHub is often short of Macs.
# Compares with a commit whose tests are known to be fine, not with the last push:
# otherwise a push of only texts would hide that the Rust code of the push before failed.
# When in doubt, the answer is true.
#   mac-needed.sh                    on GitHub
#   mac-needed.sh <before> <now>     before a push, see .githooks/pre-push
set -uo pipefail

now=${2:-HEAD}
if [ -n "${1:-}" ]; then
  base=$1
elif [ "${GITHUB_REF:-}" = refs/heads/main ]; then
  base=$(gh run list --workflow mac.yml --branch main --event push --status success --limit 1 --json headSha --jq '.[0].headSha // empty')
else
  base=$(git merge-base origin/main HEAD)
fi

if [ -z "$base" ] || ! changed=$(git diff --name-only --no-renames "$base" "$now"); then
  echo "Nothing to compare with." >&2
  echo "mac=true"
  exit
fi

# Everything the Rust code and its tests read. A new include_str! or path in them belongs here too.
needs='^(crates/|src-tauri/|plugin/|antigravity/|design/examples/|Cargo\.(toml|lock)$|package\.json$|src/(app-)?types\.gen\.ts$|LICENSE$|THIRD-PARTY-LICENSES\.txt$|\.github/(ISSUE_TEMPLATE/|workflows/mac\.yml$|mac-needed\.sh$))'
if found=$(grep -E "$needs" <<<"$changed"); then
  printf 'Changed since %s:\n%s\n' "$base" "$found" >&2
  echo "mac=true"
else
  echo "Nothing for the Mac changed since $base." >&2
  echo "mac=false"
fi
