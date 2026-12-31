#!/usr/bin/env bash
# Builds a release and makes the draft on GitHub. Nobody gets it before the draft is published by hand.
#
#   .github/release.sh v0.3.0    on your own Mac, for a tag that is already pushed. Asks for the password of the key
#
# release.yml runs the same steps one by one on GitHub's Mac: build, verify, draft.
set -euo pipefail

bundle=target/universal-apple-darwin/release/bundle

build() {
  # Otherwise the compiler writes the folders of this Mac, so also the name of its user, into the app.
  local cargo=${CARGO_HOME:-$HOME/.cargo}
  export RUSTFLAGS="--remap-path-prefix=$HOME=/home --remap-path-prefix=$cargo=/cargo --remap-path-prefix=$(pwd -P)=/pigeon"
  # One app for Apple silicon and Intel, so nobody has to know which Mac they have.
  npx --yes @tauri-apps/cli@2.13.1 build --ci \
    --target universal-apple-darwin --bundles app,dmg --config src-tauri/bundle.conf.json \
    --config '{"bundle":{"createUpdaterArtifacts":true}}'
}

verify() {
  local app=$bundle/macos/Pigeon.app
  local program
  for program in pigeon pigeon-app; do
    # Not `-verify_arch`: Apple's newer tools take only one kind there.
    case " $(lipo -archs "$app/Contents/MacOS/$program") " in
      " arm64 x86_64 " | " x86_64 arm64 ") ;;
      *) echo "$program isn't built for both kinds of Mac." >&2; exit 1 ;;
    esac
  done
  test "$("$app/Contents/MacOS/pigeon" --version)" = "pigeon ${1#v}"
  test -f "$app/Contents/Resources/plugin/.claude-plugin/plugin.json" || { echo "The skill isn't in the app." >&2; exit 1; }
  for file in codex/SKILL.md codex/text.md codex/parts.md codex/final.md \
    antigravity/plugin.json antigravity/hooks.json \
    antigravity/skills/pigeon/SKILL.md antigravity/skills/pigeon/text.md \
    antigravity/skills/pigeon/parts.md antigravity/skills/pigeon/final.md; do
    test -f "$app/Contents/Resources/$file" || { echo "Missing bundled resource: $file" >&2; exit 1; }
  done
  codesign --verify --deep --strict "$app"
  if grep -rqaF "$HOME/" "$app"; then
    echo "The app contains the path of your home folder. Not published." >&2
    exit 1
  fi
}

draft() {
  node .github/release.mjs latest "$1" "$bundle/macos/Pigeon.app.tar.gz"
  # GitHub would make a second draft with the same name.
  if gh release view "$1" >/dev/null 2>&1; then
    echo "There is already a release or draft for $1." >&2
    exit 1
  fi
  gh release create "$1" --draft --verify-tag --title "Pigeon ${1#v}" --generate-notes \
    "$bundle"/dmg/*.dmg "$bundle/macos/Pigeon.app.tar.gz" "$bundle/macos/Pigeon.app.tar.gz.sig" latest.json
}

on_this_mac() {
  # Not local: cleaning up at the very end still needs them.
  here= folder=
  local tag=$1 commit TAURI_SIGNING_PRIVATE_KEY_PASSWORD
  export GITHUB_REPOSITORY=sebald/pigeon
  export PATH="$HOME/.cargo/bin:$PATH"
  here=$(git rev-parse --show-toplevel)

  commit=$(git ls-remote origin "refs/tags/$tag" | cut -f1)
  if [ -z "$commit" ] || [ "$commit" != "$(git rev-parse -q --verify "refs/tags/$tag" || true)" ]; then
    echo "$tag isn't pushed, or it is another one here than on GitHub." >&2
    exit 1
  fi
  if gh release view "$tag" >/dev/null 2>&1; then
    echo "There is already a release or draft for $tag." >&2
    exit 1
  fi

  export TAURI_SIGNING_PRIVATE_KEY=${PIGEON_KEY:-$HOME/.tauri/pigeon.key} # Tauri takes the path
  [ -f "$TAURI_SIGNING_PRIVATE_KEY" ] || { echo "No key at $TAURI_SIGNING_PRIVATE_KEY." >&2; exit 1; }
  read -rsp "Password of the key: " TAURI_SIGNING_PRIVATE_KEY_PASSWORD
  echo

  # A fresh copy of the tag: nothing that only lies on this Mac gets into the app.
  folder=$(mktemp -d)/pigeon
  trap 'git -C "$here" worktree remove --force "$folder" 2>/dev/null || true; rmdir "$(dirname "$folder")" 2>/dev/null || true' EXIT
  git worktree add -q --detach "$folder" "$commit"
  cd "$folder"

  node .github/release.mjs check "$tag"
  pnpm install --frozen-lockfile
  (export TAURI_SIGNING_PRIVATE_KEY_PASSWORD; build)
  verify "$tag"
  draft "$tag"
  echo "Now try the .dmg from the draft, then publish it."
}

case ${1:-} in
  build) build ;;
  verify) verify "$2" ;;
  draft) draft "$2" ;;
  v*) on_this_mac "$1" ;;
  *) echo "Which tag? For example: .github/release.sh v0.3.0" >&2; exit 1 ;;
esac
