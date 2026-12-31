# Release Pigeon

Use a trusted checkout of the current main branch, GitHub CLI with push access to sebald/pigeon, Node 26, the pinned pnpm, Rust and both Mac targets. Run from the repository root. Keep the signing key in `~/.tauri/pigeon.key` or set `PIGEON_KEY` to its absolute path. Its password is in the Keychain of this Mac (once: `security add-generic-password -U -a pigeon -s pigeon-signing-key -w`), so nobody types it. Without it only GitHub can build. Any program that runs as you can read both, so keep this to a Mac you trust. Build scripts run with signing access, so inspect changes to those scripts and dependencies first.

## Review the plan

Fetch main and the tags. Read the history and diff from the last published stable release to origin/main. Use the [version rules](../CLAUDE.md#versions). Check changes to the Claude plugin separately. Skip a release for docs, tests or Storybook alone. Draft user-facing notes in a file outside the checkout. Put migration steps first for breaking changes. Codex can do this review and draft the notes.

```sh
git switch main && git pull --ff-only --tags
.github/release.sh preview v0.7.0 /tmp/pigeon-notes.md
```

Replace the example version and path. Preview reads GitHub and edits a disposable clone. Review the base commit, history, file summary, exact version patch, notes and plan digest. Missing push access (without it GitHub doesn't show drafts), an unresolved tag, a competing Release job, an existing draft, a change to the updater key or release scripts that differ from the ones on main stop it. The first 1.0 release needs a separate decision and is outside this command.

**Decision one.** Approve that exact plan, including the main commit and tag push, triggered tests and costs, the build on GitHub or this Mac, signed draft upload and temporary cleanup. When working with an agent, use Pigeon for this decision. The digest binds the reviewed inputs. It cannot grant permission.

```sh
.github/release.sh prepare v0.7.0 /tmp/pigeon-notes.md DIGEST_FROM_PREVIEW
```

An agent can run it after your yes, nothing in it has to be typed. The notes go into the message of the version commit. The pre-push hook tests the exact commit before the atomic push. The tag starts the [Release run](https://github.com/sebald/pigeon/actions/workflows/release.yml) on GitHub, and the script waits for it. If GitHub has no Mac free within 10 minutes, the script cancels that run and builds here. Before the push it says if this Mac couldn't do that. If a build on GitHub fails for any other reason, it stops and names the run. Both ways check the universal app and CLI, verify the signed version against the previous public key, compare both packaged apps and upload a draft with the approved notes. Then the script downloads its four assets by ID. It prints the verified DMG path. Keep the local record and downloads under the shared Git directory in `pigeon-releases/<tag>/` until publication is verified.

## Try and publish

Use a disposable Mac account or VM. Launch the downloaded app, check the bundled CLI version and try the behavior described in the notes. For packaging changes also use a browser download to exercise the [first launch](../README.md). Test migrations with synthetic previous-version data. Show visible changes to the maintainer.

```sh
.github/release.sh check v0.7.0
```

This rechecks local hashes, the GitHub draft, tag, notes, delivery target and CI. Wait for green Linux Test on the exact commit. The hosted Mac run is a second check. GitHub cancels a waiting run when main moves on, so start a cancelled one again. A failed Mac run blocks this too, also if GitHub just had no Mac: run it again until it is green. Investigate any failures and respect all required checks.

**Decision two.** Show the results, tag, draft ID, hashes and notes. With explicit approval for that tested draft, recheck immediately and publish it manually as Latest in GitHub. Keep other writers idle. Stop on any change. Publication remains manual through the first live trial.

Verify the [public feed](https://github.com/sebald/pigeon/releases/latest/download/latest.json) and versioned downloads against the recorded hashes: `check` printed them, and they are in `pigeon-releases/<tag>/draft.json` under the shared Git directory. `shasum -a 256 FILE` gives the one of a download. Check both Darwin entries. Allow a short propagation delay and investigate persistent mismatches.

## Recover without repeating a release

- **Unknown push or publish outcome.** Inspect remote main, the tag and all releases and drafts first. If only one ref advanced, stop and reconcile manually. Never force a push. If already published, verify delivery only.
- **Interrupted while waiting, uploading or downloading.** Run `.github/release.sh download v0.7.0`. It goes on waiting for GitHub, with the same way out, or takes over the draft that is there. If this Mac had built it, the draft has to have exactly those four files.
- **Interrupted push or build.** The local record is written right before the push. If the version commit and tag are on GitHub, run `.github/release.sh resume v0.7.0` to build on this Mac without waiting for GitHub. It only rebuilds an unpublished tag with no existing draft. If neither arrived, start again with a preview. For a partial upload, first identify the exact draft and obtain separate approval to delete only that draft. Keep the tag. Retest any rebuilt bytes. If the record is missing, investigate before taking further action.
- **Lock left behind.** After Ctrl + C the script pushes, builds and uploads nothing more and cleans up. A killed terminal or a second Ctrl + C can leave the lock, a `pigeon-build-*` checkout (`git worktree list`), temporary clones and a mounted image (`hdiutil info`). Remove a checkout with `git worktree remove --force PATH` and an image with `hdiutil detach PATH`. If Ctrl + C comes while Tauri packs the DMG, its image can stay mounted as `/Volumes/dmg.…`: eject it. Check all worktrees, terminals and hosted runs. Only after confirming the prior process has stopped and getting approval, remove the empty `pigeon-release.lock` directory under `git rev-parse --git-common-dir`. This lock covers one clone and its worktrees. Never start multiple builders.
- **Failed smoke test.** Retry environmental failures on identical bytes. If code must change, keep the tag, record why the number was retired and get permission before removing its draft. Set `PIGEON_RETIRED_TAGS` to the comma-separated list of explicitly abandoned stable tags for both preview and preparation, until a higher version is published. Review changes since the last published stable release and choose a number above all reserved versions.
- **Bad public update.** Pause releases. Verify the previous good release and its compatibility. With separate approval, `gh release edit PREVIOUS_GOOD_TAG --latest -R sebald/pigeon` can redirect future downloads. Confirm the public feed actually changes. A version that is already prepared then stops with "Delivery target changed". Retire its number and prepare a higher one. Never point Latest back to the bad version for that: every Pigeon would be offered it again. This cannot recall downloaded updates or downgrade installations. Ship a higher fixed version. Never replace published files.
- **The build on GitHub failed.** Read the run. If the cause is gone and there is no draft: `gh workflow run release.yml --ref v0.7.0`, then `.github/release.sh download v0.7.0`. Never while this Mac is building.

## Offline checks

Run `node --test .github/*.test.mjs` and `cargo test --locked --offline -p pigeon-store --example verify-update` with dependencies cached. These use disposable Git repositories, simulated packaging and public signature fixtures. The live Mac build and publication require separate release approval.
