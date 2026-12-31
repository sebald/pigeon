#!/usr/bin/env bash
# Builds a release and makes the draft on GitHub. Nobody gets it before the draft is published by hand.
#
#   .github/release.sh preview v0.7.0 notes.md    see RELEASING.md for approval and recovery
#
# GitHub's Mac builds it as soon as the tag is pushed: release.yml runs tagged, build, verify, compare and draft one by one.
# If GitHub has no Mac free, ship.mjs builds it on this one. The password of the key then comes from the Keychain.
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

# Before GitHub's Mac starts to build.
tagged() {
  node .github/release.mjs check "$1"
  git merge-base --is-ancestor HEAD origin/main || { echo "$1 isn't on main." >&2; exit 1; }
  [ -n "$(git log -1 --format=%b)" ] || { echo "The commit of $1 has no release notes. Start with a preview, see RELEASING.md." >&2; exit 1; }
}

# The archive, the image and the signature, with the key that the Pigeons out there know.
compare() {
  local key
  key=$(node .github/release.mjs previous-key)
  node .github/verify.mjs "$1" "$bundle" "$key"
}

draft() {
  node .github/release.mjs latest "$1" "$bundle/macos/Pigeon.app.tar.gz"
  # GitHub would make a second draft with the same name.
  if gh release view "$1" >/dev/null 2>&1; then
    echo "There is already a release or draft for $1." >&2
    exit 1
  fi
  # The approved notes are in the message of the commit.
  git log -1 --format=%b | gh release create "$1" --draft --verify-tag --title "Pigeon ${1#v}" --notes-file - \
    "$bundle"/dmg/*.dmg "$bundle/macos/Pigeon.app.tar.gz" "$bundle/macos/Pigeon.app.tar.gz.sig" latest.json
}

# What the build needs on this Mac.
ready() {
  export PATH="$HOME/.cargo/bin:$PATH"
  export TAURI_SIGNING_PRIVATE_KEY=${PIGEON_KEY:-$HOME/.tauri/pigeon.key}
  # The build runs in another folder, where a relative path leads nowhere.
  [[ $TAURI_SIGNING_PRIVATE_KEY = /* ]] || { echo "PIGEON_KEY has to be an absolute path." >&2; exit 1; }
  [ -f "$TAURI_SIGNING_PRIVATE_KEY" ] || { echo "No key at $TAURI_SIGNING_PRIVATE_KEY." >&2; exit 1; }
  local tool target targets
  for tool in pnpm npx cargo rustup lipo codesign plutil hdiutil; do
    command -v "$tool" >/dev/null || { echo "$tool is missing." >&2; exit 1; }
  done
  targets=$(rustup target list --installed)
  for target in aarch64-apple-darwin x86_64-apple-darwin; do
    grep -qx "$target" <<<"$targets" || { echo "Run: rustup target add $target" >&2; exit 1; }
  done
}

password() {
  security find-generic-password -s pigeon-signing-key -w 2>/dev/null
}

# Run only in the isolated checkout made by ship.mjs.
local_build() {
  local tag=$1 previous_key=$2
  export GITHUB_REPOSITORY=sebald/pigeon
  unset TAURI_SIGNING_PRIVATE_KEY_PASSWORD
  local TAURI_SIGNING_PRIVATE_KEY_PASSWORD
  ready
  node .github/release.mjs check "$tag"
  if ! TAURI_SIGNING_PRIVATE_KEY_PASSWORD=$(password); then
    [ -t 0 ] || { echo "The password of the key isn't in the Keychain, see README.md, \"Releases\"." >&2; exit 1; }
    read -rsp "Password of the key: " TAURI_SIGNING_PRIVATE_KEY_PASSWORD
    echo
  fi
  pnpm install --frozen-lockfile
  (export TAURI_SIGNING_PRIVATE_KEY_PASSWORD; build)
  unset TAURI_SIGNING_PRIVATE_KEY_PASSWORD TAURI_SIGNING_PRIVATE_KEY
  verify "$tag"
  node .github/verify.mjs "$tag" "$bundle" "$previous_key"
  node .github/release.mjs latest "$tag" "$bundle/macos/Pigeon.app.tar.gz"
}

case ${1:-} in
  preview|prepare|resume|download|check) exec node .github/ship.mjs "$@" ;;
  ready)
    ready
    password >/dev/null || { echo "The password of the key isn't in the Keychain, see README.md, \"Releases\"." >&2; exit 1; }
    ;;
  local-build) local_build "$2" "$3" ;;
  build) build ;;
  verify) verify "$2" ;;
  tagged) tagged "$2" ;;
  compare) compare "$2" ;;
  draft) draft "$2" ;;
  *) echo "Start with .github/release.sh preview vX.Y.Z notes.md" >&2; exit 1 ;;
esac
