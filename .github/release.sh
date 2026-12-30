#!/usr/bin/env bash
# Builds a release and makes the draft on GitHub. Nobody gets it before the draft is published by hand.
#
#   .github/release.sh preview v0.7.0 notes.md    see README for approval and recovery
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

# Run only in the isolated checkout made by ship.mjs.
local_build() {
  local tag=$1 previous_key=$2
  export GITHUB_REPOSITORY=sebald/pigeon
  export PATH="$HOME/.cargo/bin:$PATH"
  unset TAURI_SIGNING_PRIVATE_KEY_PASSWORD
  local TAURI_SIGNING_PRIVATE_KEY_PASSWORD
  export TAURI_SIGNING_PRIVATE_KEY=${PIGEON_KEY:-$HOME/.tauri/pigeon.key}
  [ -f "$TAURI_SIGNING_PRIVATE_KEY" ] || { echo "Missing signing key." >&2; exit 1; }
  node .github/release.mjs check "$tag"
  read -rsp "Password of the key: " TAURI_SIGNING_PRIVATE_KEY_PASSWORD
  echo
  pnpm install --frozen-lockfile
  (export TAURI_SIGNING_PRIVATE_KEY_PASSWORD; build)
  unset TAURI_SIGNING_PRIVATE_KEY_PASSWORD TAURI_SIGNING_PRIVATE_KEY
  verify "$tag"
  node .github/verify.mjs "$tag" "$bundle" "$previous_key"
  node .github/release.mjs latest "$tag" "$bundle/macos/Pigeon.app.tar.gz"
}

case ${1:-} in
  preview|prepare|resume|download|check) exec node .github/ship.mjs "$@" ;;
  local-build) local_build "$2" "$3" ;;
  build) build ;;
  verify) verify "$2" ;;
  draft) draft "$2" ;;
  *) echo "Start with .github/release.sh preview vX.Y.Z notes.md" >&2; exit 1 ;;
esac
