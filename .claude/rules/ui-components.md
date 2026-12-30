---
paths:
  - src/components/**
  - src/lib/**
  - src/app.css
  - stories/**
---

# UI & Component Architecture Rules

These rules prevent regressions in Pigeon's frontend design system, accessibility, and component composition. They complement `DESIGN.md` (visual rules, motion, WCAG 2.2 AA).

## 1. Primitive Reuse Hierarchy (Strict Order)

Always resolve UI primitives in this order before writing custom markup:

1. **Existing `src/components/ui/` primitives** — reuse or extend via `variant` and `size` props.
2. **`shadcn/ui` Base UI registry** (`https://ui.shadcn.com/docs/components`, style `base-nova`) — e.g., `button`, `dialog`, `alert-dialog`, `collapsible`, `switch`, `badge`, `alert`, `kbd`, `empty`, `tabs`, `checkbox`, `popover`, `slider`, `toggle`, `toggle-group`, `button-group`, `input-group`, `field`, `item`, `questionnaire`.
3. **`@base-ui/react` headless primitives** — when shadcn/ui has no wrapper, build on Base UI for focus management, keyboard semantics, and ARIA state, then style with Pigeon's tokens and `cva`.
4. **Custom from scratch** — only justified for bespoke physics, motion, or domain interactions not covered by Base UI or shadcn/ui.

### Never Hand-Roll
- Do not hand-roll `role="tablist"`/`role="tab"`/`role="tabpanel"`, `role="checkbox"`, floating popover/overlay focus traps, raw `<input type="range">` sliders, or manual `aria-pressed` toggle groups when `@base-ui/react` / shadcn/ui provides them.
- Do not bypass `src/components/ui/button.tsx` (`Button` / `CloseButton`) with raw `<button>` tags for standard action buttons, icon buttons, or pill buttons. Raw `<button>` is acceptable only for full-bleed card/list/media hit targets (`Sidebar` row, `Pictures`/`Texts` tiles, `Earlier` timeline steps).
- Never mix Radix UI into the repo — every primitive wraps `@base-ui/react`.

### Intentionally Custom Components (Accept & Preserve)
These components implement bespoke physics or macOS integration explicitly required by `DESIGN.md` and should remain custom (while reusing `ui/` primitives like `Button`, `CloseButton`, `Badge`, `Tabs`, `Empty` inside them):
- `Toaster.tsx` / `toast-stack.ts` — Newtonian gravity, squash/hop, right-edge `"Delivered"` width shrink, WCAG 2.4.11 focus-avoidance (`useStepAside`).
- `Sidebar.tsx` outer shell — trackpad rubber-band swipe (`useSwipe`), traffic-light clearance, narrow single-column stacking.
- `Parts.tsx` / `steps.ts` — card-pile spring choreography (layer `Questionnaire` semantics underneath where helpful, keep `steps.ts` motion).
- `Grow.tsx`, `Edge.tsx`, `Neck.tsx`, `Hourglass.tsx`, `Tray.tsx` — spring resizing, 4-layer progressive blur scroll fades, brand motion.
- `FullSize.tsx` (`Stage` zoom/pan/flight), `Pictures.tsx`, `Texts.tsx`, `OneText.tsx`, `Video.tsx` (`useVideo` macOS WebKit sleep recovery).

## 2. Variants, Sizes, and Styling Discipline

- **Tokens:** Never write hex codes, RGB values, or Tailwind palette colors (`violet-600`, `gray-200`, etc.) in components. All colors live in `design/colors.css` and are exposed via semantic tokens in `src/app.css`.
- **CVA & `cn()`:** Define reusable visual variants and sizes with `cva` (prefer `src/lib/cva.ts` once upgraded to `cva` v1 beta with `defineConfig({ hooks: { onComplete: twMerge } })`, or `cn()` from `@/lib/utils`). Do not concatenate dynamic `className` props with raw template literals on reusable primitives.
- **Semantic Size Scale:** Prefer consistent semantic sizes (`xs`, `sm`, `md`, `lg`, plus domain-specific `icon`, `icon-sm`, `bar`, `key` where documented). Do not invent ad-hoc boolean size flags (`big`, `small`, `full`) or mismatched scales (`middle`).
- **No Call-Site Overrides:** If a call site needs a different height, padding, or surface tone on a `ui/` primitive (e.g., `DialogSheet` width or `Button` tone), add a `variant` or `size` to the primitive rather than passing one-off `className` overrides.
- **Forward Primitive Props:** Every `src/components/ui/*` wrapper should forward standard Base UI primitive props (`className`, `disabled`, `ref`, `...props`) so callers can compose them cleanly.

## 3. Vercel Composition Patterns & React 19

- **Avoid Boolean Prop Proliferation:** Do not overload one component with multiple boolean mode flags (`big`, `onCard`, `waits`, `onlyButton`) or unrelated escape hatches (`onSelect` inside an inbox answer list). Split into explicit variant components (e.g., `InlineNoteField` vs. `StandaloneAnswerField`) or compound components.
- **Compound Components Over Render Props:** Avoid `children: (ctx) => ReactNode` render props (like passing ARIA IDs via callback). Use compound subcomponents sharing a typed Context (`state`, `actions`, `meta`) read with React 19's `use()`.
- **No Imperative Cross-Tree Portals or DOM Scraping:** Lift shared state to a common parent/provider instead of capturing a sibling DOM ref to `createPortal` controls across the tree or calling `querySelectorAll('[role=...]')` to delegate clicks.
- **React 19 APIs:** Never use `forwardRef` or `useContext`. Accept `ref` as a normal prop, read context with `use()`, and render `<MyContext value={...}>` directly.

## 4. State & IPC Decoupling

- **Strict IPC Boundary:** Never import `@tauri-apps/*` in components or hooks. All Tauri `invoke()`, `listen()`, and `Channel` calls live strictly in `src/bridge.ts`.
- **Container vs. Leaf Split:** Keep `usePigeon()` at top-level feature containers (`QuestionView`, `Finished`, `Sidebar`, `FullSize`, `SettingsDialog`, `Toaster`). Pass explicit data and callbacks to leaf/reusable components (`AnswerButton`, `Opener`, `Hints`, `UpdatePill`, `Pickup`, `Badge`) so they stay decoupled from the global store and render cleanly in Storybook without booting the full app harness.
- **Isolate High-Frequency / Clock State:** Do not bundle coarse wall-clock timers (`now`) or unrelated slices into a monolithic context that re-renders static action consumers.
