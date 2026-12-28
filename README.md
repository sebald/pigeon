# Pigeon

<img src="brand/icon.png" width="120" alt="Pigeon's icon: a violet pigeon with a long neck and two huge eyes">

An inbox on your Mac for the questions of your Claude sessions. When several sessions work at the same time, each one leaves its question here, mostly with pictures, and you answer them one after the other, mostly by keyboard.

**Early.** It works and is used every day, but until 1.0 things can still change from one version to the next.

- **Local only:** no cloud, no account, nothing is uploaded. Everything is in `~/.pigeon`. The only thing it asks the internet: once a day and when you open the settings, whether there is a new version on GitHub. You can turn that off.
- **Fast:** every question can be answered with a key, and taken back with ⌘ Z.
- **Accessible:** WCAG 2.2 AA is a requirement for every screen.

## Install

It needs macOS 13 or newer.

1. Download the `.dmg` from [Releases](https://github.com/sebald/pigeon/releases), open it and drag Pigeon into your Applications folder. It has to be there, or it can't update itself.
2. Open Pigeon. Your Mac says that it can't check it, because Pigeon has no paid Apple account. Click "Done".
3. Open System Settings, "Privacy & Security", and scroll down to "Security". Click "Open Anyway" next to Pigeon and enter your password. The button is there for about an hour after step 2.

That is only needed once. When a new version is ready, "Restart to update" appears above the list. Pigeon never restarts by itself.

The first time a question arrives in an empty inbox, your Mac asks whether Pigeon may send notifications. To change that later: System Settings, "Notifications". Leave "Badges" on there, that is the number on the icon.

## Try it

You need pnpm, Rust and a Mac.

```sh
pnpm install
pnpm storybook   # the components and their motion
pnpm dev         # the page with made-up questions, http://localhost:1420
npx @tauri-apps/cli@2 build --debug --bundles app --config src-tauri/bundle.conf.json   # the Mac app, with the command in it
```

## For your Claude sessions

Pigeon is a Claude Code plugin too. It brings one skill and one hook:

- `/pigeon`: type it in a session, and from then on that session asks you in Pigeon instead of in the chat.
- The hook tells a session that starts, comes back or was cleared which of its questions are still open. If there are none, it says nothing.

```
/plugin install pigeon --marketplace sebald/pigeon
```

The sessions also need the command `pigeon`. It is inside the app: open the settings (⌘ ,) and click "Connect" under "Claude sessions". That makes `~/.local/bin/pigeon` point to it, so every update of the app brings the new command along. `~/.local/bin` has to be on your `PATH`. If you built the command yourself before, the button says "Keep up to date", and your own is kept as `pigeon-before`.

The settings also say whether the skill is up to date, and hand you the line that updates it.

## Tests

```sh
pnpm test        # rules of the page
pnpm test:e2e    # keyboard, motion and accessibility, in Chrome
pnpm test:rust   # storage and the command `pigeon`
pnpm test:skill  # the skill, with real Claude sessions. Costs usage, about $4 a run
```

## Releases

**Once, before the first one: the signing key.** Every update is signed with it. An installed Pigeon takes nothing else.

```sh
npx @tauri-apps/cli@2 signer generate -w ~/.tauri/pigeon.key   # asks for a password
cat ~/.tauri/pigeon.key.pub                                    # goes into "pubkey" in src-tauri/tauri.conf.json
gh secret set TAURI_SIGNING_PRIVATE_KEY --repo sebald/pigeon < ~/.tauri/pigeon.key
gh secret set TAURI_SIGNING_PRIVATE_KEY_PASSWORD --repo sebald/pigeon   # asks for the same password
```

Put `pigeon.key` and its password into your password manager, and never into this repository. GitHub doesn't show a secret again, so that is the only copy. **Without the key or its password, no installed Pigeon can be updated any more**: everybody would have to download it again by hand. Whoever has both can send any program to everybody who uses Pigeon.

Until the public key is there, Pigeon works as usual but doesn't look for updates.

**Every time:**

1. Choose the number by [Semantic Versioning](https://semver.org) (the rules for Pigeon are in `CLAUDE.md`, "Versions"). Raise the version in `package.json` and `Cargo.toml`, and run `cargo check`, so that `Cargo.lock` follows.
2. Commit, then `git tag v0.4.0` and `git push origin main v0.4.0`.
3. `.github/release.sh v0.4.0` in a terminal of its own. It asks for the password of the key, builds the app from a fresh copy of the tag for Apple silicon and Intel, checks it and uploads a draft. The first time, Intel needs `rustup target add x86_64-apple-darwin`. Download the `.dmg` from the draft and try it.
   Without a Mac of your own: `gh workflow run release.yml --ref v0.4.0` does the same on GitHub, but Macs are often short there.
4. Publish the draft. From then on every Pigeon finds it within a day.

## Feedback

Something is broken, or you miss something? [Open an issue](https://github.com/sebald/pigeon/issues/new/choose). In Pigeon: the settings, "Feedback", or the menu "Help". That only opens the form in your browser, with the versions of Pigeon and macOS filled in.

## Read more

- [SPEC.md](SPEC.md): what it does
- [DESIGN.md](DESIGN.md): how it looks and moves
- [ARCHITECTURE.md](ARCHITECTURE.md): how it is built

The pictures in the example questions are made up, see `design/examples/make.mjs`.

## License

[MIT](LICENSE). What Pigeon is built with, and its licenses: [THIRD-PARTY-LICENSES.txt](THIRD-PARTY-LICENSES.txt). Both are also inside the app. Want to help? See [CONTRIBUTING.md](CONTRIBUTING.md).
