# Pigeon

- Read `SPEC.md` (what it does) and `DESIGN.md` (how it looks) before changing anything.
- Colour values only in `design/colors.css`. Each of the pigeon's colours has one meaning, see `DESIGN.md`.
- The pigeon is never redrawn (its closed eyes for the blink were the one exception). All brand pictures come from `brand/build.mjs`.
- Colours, fonts, pigeon and icon are settled (2026-12-26). The user said go for the build.

## Building

- Read `ARCHITECTURE.md` before changing code.
- Built with pstack (`/pstack:poteto-mode`). Model choices: `~/.claude/rules/pstack-models.md`. The user may want to go down to Opus on medium only, so keep an eye on usage.
- WCAG 2.2 AA is a requirement for every screen, see `DESIGN.md`.
- The repository is public: https://github.com/sebald/pigeon. Push only with the user's okay. No real projects, people or pictures in examples; the made-up ones come from `design/examples/make.mjs`.
- `sketches/` stays on the user's Mac and is not in git.
