# Pigeon

<img src="brand/icon.png" width="120" alt="Pigeon's icon: a violet pigeon with a long neck and two huge eyes">

An inbox on your Mac for the questions of your Claude, Codex and Antigravity sessions. When several sessions work at the same time, each one leaves its question here, mostly with pictures, and you answer them one after the other, mostly by keyboard.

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

## For your Antigravity sessions

Check **Antigravity** in the empty inbox and press **Connect Antigravity** (or open Settings with ⌘ , under **Antigravity sessions**). From then on every new Antigravity chat asks you in Pigeon instead of in chat or `ask_question`, and wakes up automatically when you answer.

Pigeon links its plugin at `~/.gemini/config/plugins/pigeon` and shares `~/.local/bin/pigeon` with Claude and Codex. Your Antigravity settings and `AGENTS.md` / `GEMINI.md` files stay untouched.

- **Fewer permission prompts:** Antigravity's sandbox keeps commands out of `~/.pigeon`, so with it you are asked at least twice per question, for sending it and for waiting. It is on by default in the app, in `agy` with `--sandbox`, `--mode auto` or its setting. **Copy rule** in the settings under **Antigravity sessions** gives you what opens the folder: for `agy` it goes into `permissions.allow` in `~/.gemini/antigravity-cli/settings.json`, in the app you allow the folder under **Settings → Permissions → File access rules**. Without the sandbox `agy` asks before every command, and the rule changes nothing.
- **Not in this one session:** say `pigeon off` or ask to be asked in chat.
- **Only when you ask for it:** turn off **Send questions to Pigeon automatically** under **Antigravity sessions**.
- **Unattended runs and subagents:** `agy -p` (`--print`, `--prompt`), subagents, `CI` and `PIGEON_UNATTENDED=1` are never told to ask, nobody could answer there. An editor that runs `agy acp` counts as a chat.
- **Tried with** `agy` in the terminal. The app and the IDE read the same plugin folder, but nobody has tried them with Pigeon yet.
- **A chat that goes on** (`agy -c`, `--conversation`) isn't reminded of anything: Antigravity runs the hook only for new chats. Tell it to use Pigeon.
- **Disconnect Antigravity** turns off automatic questions, removes Pigeon's plugin link, and keeps `~/.local/bin/pigeon` if Claude or Codex still uses it.

## For your Codex sessions

Check **Codex** in the empty inbox and press **Connect Codex**. To set up more than one assistant at once, check them together. If you already use Pigeon, open Settings (⌘ ,) and find **Codex sessions**. All three assistants share the same inbox.

Start a new local Codex chat and type `$pigeon` with your request. Use `$pigeon off` to return to chat for that conversation. Codex may ask for permission to run the command. Approvals stay in Codex.

While Pigeon is waiting, Codex keeps the turn open. After the undo window it reads your reply and continues without a chat message. If the turn was stopped, ask Codex to resume with the question number. The startup hook cannot restart a finished turn.

Pigeon links the skill at `~/.agents/skills/pigeon` and shares `~/.local/bin/pigeon` with Claude and Antigravity. **Disconnect Codex** removes Pigeon's skill link and keeps the command if Claude or Antigravity uses it. Connecting leaves Codex configuration and AGENTS.md untouched. The Claude “Send questions to Pigeon automatically” switch only controls Claude. This integration needs local shell access on the Mac running Pigeon.

For automatic questions, turn on **Send questions to Pigeon automatically** under **Codex sessions**. Review and trust Pigeon's SessionStart hook in Codex under **Settings → Hooks** or type `/hooks` in the CLI. Then start a new chat. The switch shows whether Pigeon configured the hook. Codex controls whether it is trusted and allowed to run.

The switch adds an entry to `~/.codex/hooks.json` (or `$CODEX_HOME/hooks.json` if set for Pigeon). Existing hooks are kept, though JSON formatting can change. Turning it off or disconnecting removes Pigeon's entry. Use `PIGEON_UNATTENDED=1` for unattended tools. The hook skips detected `codex exec` and review runs and CI environments, but the hook event alone cannot identify every automation.

## For your Claude sessions

Open Pigeon, check **Claude** and press **Connect Claude**. From then on every new Claude session asks you in Pigeon instead of in the chat. Nobody has to type anything. Sessions that are already open go on in the chat, there you type `/pigeon`.

It adds two links and turns on "Send questions to Pigeon automatically":

- `~/.local/bin/pigeon`, the command that sends the questions. If the folder isn't on your `PATH`, sessions find the command all the same. If something of that name is there already, it is kept as `pigeon-before`, and "Disconnect" brings it back.
- `~/.claude/skills/pigeon`, the skill `/pigeon` and two hooks. One tells a session that starts to ask you in Pigeon, and which of its questions are still open. The other lets it load this skill without asking you.

Both lead into the app, so every update brings the new ones along. Your `CLAUDE.md` and `settings.json` stay as they are.

- **Not in this one session:** type `/pigeon off`, or say that you want to be asked in the chat.
- **Only where you type `/pigeon`:** turn off "Send questions to Pigeon automatically" in the settings (⌘ ,), under "Claude sessions".
- **Not at all:** "Disconnect", right above it, removes the Claude link and the command if Codex and Antigravity do not need it and turns that switch off. Sessions that wait for an answer still get it.
- **Scripts** (`claude -p`) are never told to ask, nobody could answer there.
- **Outside auto mode** Claude Code may ask you before a session sends a question.
- **`CLAUDE_CONFIG_DIR`:** Pigeon only uses `~/.claude`. If your Claude Code has its folder somewhere else, install the plugin there.

If you have installed the plugin in Claude Code (`/plugin install pigeon --marketplace sebald/pigeon`), that one is used, and Pigeon only adds the command. Then the settings say whether it is up to date, and hand you the line that updates it.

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
