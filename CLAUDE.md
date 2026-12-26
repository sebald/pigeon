# Pigeon

- Read `SPEC.md` (what it does) and `DESIGN.md` (how it looks) before changing anything.
- Colour values only in `design/colors.css`. Each of the pigeon's colours has one meaning, see `DESIGN.md`.
- The pigeon is never redrawn. All brand pictures come from `brand/build.mjs`.
- Colours, fonts, pigeon and icon are settled (2026-12-26). The user said go for the build.

## Building

- Read `ARCHITECTURE.md` before changing code.
- Built with pstack (`/pstack:poteto-mode`). Model choices: `~/.claude/rules/pstack-models.md`. The user may want to go down to Opus on medium only, so keep an eye on usage.
- WCAG 2.2 AA is a requirement for every screen, see `DESIGN.md`.
- Local git only. No remote, nothing is published without the user's okay.
