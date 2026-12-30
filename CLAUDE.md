# Pigeon

- Read `SPEC.md` (what it does) and `DESIGN.md` (how it looks) before changing anything.
- Colour values only in `design/colors.css`. Each of the pigeon's colours has one meaning, see `DESIGN.md`.
- The pigeon is never redrawn (its closed eyes for the blink were the one exception). All brand pictures come from `brand/build.mjs`.
- Colours, fonts, pigeon and icon are settled (2026-12-26). The user said go for the build.

## Questions for the user

- They go to Pigeon, from the first one on: load the skill `pigeon:pigeon` before you ask. This line is the user saying to use Pigeon, nobody has to type `/pigeon`. `/pigeon off`, or the user wanting to be asked in the chat, wins for that session.
- No such skill, no command `pigeon`, or it fails because Pigeon is broken or being changed? Then ask the same question in the chat, so that it doesn't get lost.

## Building

- Read `ARCHITECTURE.md` before changing code.
- Follow the scoped engineering rules in `.claude/rules/ui-components.md` (shadcn/Base UI reuse hierarchy, CVA variants, Vercel composition patterns, React 19, state/IPC decoupling) and `.claude/rules/backend-ipc.md` (ts-rs IPC contracts, StrictMode listener cleanup, write-gated sync, non-blocking Rust commands, atomic persistence).
- Built with pstack (`/pstack:poteto-mode`). Model choices: `~/.claude/rules/pstack-models.md`. The user may want to go down to Opus on medium only, so keep an eye on usage.
- WCAG 2.2 AA is a requirement for every screen, see `DESIGN.md`.
- The repository is public: https://github.com/sebald/pigeon. Push only with the user's okay. No real projects, people or pictures in examples; the made-up ones come from `design/examples/make.mjs`.
- `sketches/` stays on the user's Mac and is not in git.

## Versions

Pigeon follows [Semantic Versioning](https://semver.org). What others rely on, so what counts as breaking: the `pigeon` command (its options, output and exit codes), the data in `~/.pigeon`, and the oldest macOS it runs on.

| What is in the release | Before 1.0.0 | From 1.0.0 |
|---|---|---|
| Something breaks: an option is gone, older data can't be read, a newer macOS is needed | minor: 0.1.2 → 0.2.0 | major: 1.4.2 → 2.0.0 |
| Something new, or something looks or works differently | minor: 0.1.2 → 0.2.0 | minor: 1.4.2 → 1.5.0 |
| Only fixes | patch: 0.1.2 → 0.1.3 | patch: 1.4.2 → 1.4.3 |

- The biggest change since the last tag decides: read `git log <last tag>..HEAD` before suggesting a number, and say why it is that one.
- Changes only to docs, tests or Storybook need no release.
- 1.0.0 is the user's decision, never a side effect.
- A published version is never changed or built again. A mistake in it gets a new number.
- Something breaking is named first in the release notes, with what to do about it.
- The app and the command always have the same number. The plugin has its own (`plugin/.claude-plugin/plugin.json`), by the same rules: it goes up with every change to the skill.
- Raising the version and pushing a tag need the user's okay. The steps are in `README.md`, "Releases".
