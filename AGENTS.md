# Pigeon — Agent Instructions

Before modifying code in this repository, read:

1. `CLAUDE.md` — product, design, versioning, and git rules.
2. `SPEC.md` — exact product behavior.
3. `DESIGN.md` — visual design, tokens, keyboard table, motion, and WCAG 2.2 AA requirements.
4. `ARCHITECTURE.md` — system layout, store protocol, IPC, and architectural trade-offs.

## Scoped Engineering Rules

Follow these domain rules whenever working in their matching paths:

- **UI & Frontend Components (`src/components/**`, `src/lib/**`, `src/app.css`, `stories/**`):** `.claude/rules/ui-components.md`
- **Rust Backend, Tauri IPC & Agent Messaging (`src-tauri/**`, `crates/**`, `src/bridge.ts`, `src/pigeon.ts`, `src/use-swipe.ts`):** `.claude/rules/backend-ipc.md`
