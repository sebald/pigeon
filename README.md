# Pigeon

<img src="brand/icon.png" width="120" alt="Pigeon's icon: a violet pigeon with a long neck and two huge eyes">

An inbox on your Mac for the questions of your Claude sessions. When several sessions work at the same time, each one leaves its question here, mostly with pictures, and you answer them one after the other, mostly by keyboard.

**Early and unfinished.** It runs, but nothing is packaged yet.

- **Local only:** no cloud, no account, nothing is uploaded. Everything is in `~/.pigeon`.
- **Fast:** every question can be answered with a key, and taken back with ⌘ Z.
- **Accessible:** WCAG 2.2 AA is a requirement for every screen.

## Try it

You need pnpm, Rust and a Mac.

```sh
pnpm install
pnpm storybook   # the components and their motion
pnpm dev         # the page with made-up questions, http://localhost:1420
npx @tauri-apps/cli@2 build --debug --bundles app   # the Mac app
```

## For your Claude sessions

Pigeon is a Claude Code plugin too. It brings the skill `/pigeon`: type it in a session, and from then on that session asks you in Pigeon instead of in the chat.

```
/plugin install pigeon --marketplace sebald/pigeon
```

The sessions also need the command `pigeon`. Until there is a release, build it with `cargo build --release -p pigeon-cli` and put `target/release/pigeon` into a folder on your `PATH`.

## Tests

```sh
pnpm test        # rules of the page
pnpm test:e2e    # keyboard, motion and accessibility, in Chrome
pnpm test:rust   # storage and the command `pigeon`
pnpm test:skill  # the skill, with real Claude sessions. Costs usage, about $2 a run
```

## Read more

- [SPEC.md](SPEC.md): what it does
- [DESIGN.md](DESIGN.md): how it looks and moves
- [ARCHITECTURE.md](ARCHITECTURE.md): how it is built

The pictures in the example questions are made up, see `design/examples/make.mjs`.
