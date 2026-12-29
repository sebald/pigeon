# Contributing

Thank you for wanting to help! Pigeon is small, and it should stay that way.

**Found a bug, or have an idea?** [Open an issue](https://github.com/sebald/pigeon/issues/new/choose). Please leave out names, questions and pictures from your own work: issues are public.

**Found a security problem?** Please report it privately, see [SECURITY.md](SECURITY.md).

**Want to change something?** For anything larger than a small fix, open an issue first, so nobody builds something for nothing.

1. Read `SPEC.md` (what it does), `DESIGN.md` (how it looks and moves) and `ARCHITECTURE.md` (how it is built).
2. Start it as in the [README](README.md#try-it), "Try it".
3. Before you open a pull request:

   ```sh
   pnpm typecheck
   pnpm lint
   pnpm format
   pnpm test
   pnpm test:e2e
   pnpm test:rust
   ```

   GitHub runs the same on your pull request.
   If you push to `main` yourself: `git config core.hooksPath .githooks` once, then the Rust tests run before the push.

What a change needs:

- **A test**, if it fixes something or adds something.
- **WCAG 2.2 AA**, and everything has to work by keyboard.
- **Made-up examples only:** no real projects, people or pictures.
- **After a new or updated dependency:** `node .github/licenses.mjs`, which writes `THIRD-PARTY-LICENSES.txt` again.

What you contribute is under the same [license](LICENSE) as the rest.
