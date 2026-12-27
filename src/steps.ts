import { lessMotion } from "./motion";
import { clamp, run, share, Spring } from "./spring";

/** px. How far the next one comes, and how far the last one goes. */
const COMES = 40;
const GOES = 16;
/** Seconds. The last one is gone before the next one can be read, so two texts never lie on each other. */
const GONE = 0.08;
const FADE = 0.14;

/**
 * From one part of a question to the next. The steps and the room below them
 * never change their size, so only two things move, and both with weight: the
 * marker slides to the next step, and what is asked slides along. On from the
 * right, back from the left. No bounce.
 */
export function createSteps() {
  const y = new Spring(0, 320);
  const height = new Spring(0, 320);
  const there = share(1, 500);
  const x = new Spring(0, 320);
  let root: HTMLElement | null = null;
  let open = -1;
  let way = 1;
  let since = 0;
  let last: { panel: HTMLElement; from: number } | null = null;

  const panels = () => [...root!.querySelectorAll<HTMLElement>("[data-panel]")];
  const seen = () => clamp((since - GONE) / FADE);

  function forget() {
    if (last) Object.assign(last.panel.style, { visibility: "", opacity: "", transform: "" });
    last = null;
  }

  function draw() {
    const marker = root!.querySelector<HTMLElement>("[data-marker]")!;
    Object.assign(marker.style, { transform: `translateY(${y.x}px)`, height: `${height.x}px`, opacity: String(there.x) });
    const now = panels()[open];
    if (now) Object.assign(now.style, { opacity: seen() < 1 ? String(seen()) : "", transform: x.x ? `translateX(${x.x}px)` : "" });
    if (!last) return;
    const gone = clamp(since / GONE);
    if (gone === 1) return forget();
    Object.assign(last.panel.style, { visibility: "visible", opacity: String(last.from * (1 - gone)), transform: `translateX(${-way * GOES * gone}px)` });
  }

  const step = (seconds: number): boolean => {
    if (!root?.isConnected) return false;
    since += seconds;
    const moves = [y, height, there, x].map((spring) => spring.step(seconds)).includes(true);
    draw();
    return moves || seen() < 1;
  };

  /** Where the marker belongs. After the last answer there is no step left to mark. */
  function aim() {
    const row = root!.querySelector<HTMLElement>(`[data-part="${open}"]`);
    if (row) Object.assign(y, { to: row.offsetTop });
    if (row) Object.assign(height, { to: row.offsetHeight });
    there.to = row ? 1 : 0;
  }
  const settle = () => {
    for (const spring of [y, height, there, x]) spring.jump(spring.to);
  };

  return {
    /** After every change, before it is painted. */
    show(next: HTMLElement, part: number) {
      const first = next !== root;
      root = next;
      if (!first && part === open) return;
      const before = first ? null : panels()[open];
      const from = seen();
      forget();
      way = part > open ? 1 : -1;
      open = part;
      aim();
      if (first || lessMotion()) {
        if (before) before.style.opacity = before.style.transform = "";
        since = first ? 1 : GONE;
        x.to = 0;
        settle();
      } else {
        since = 0;
        x.x = way * COMES;
        x.v = x.to = 0;
        if (before) last = { panel: before, from };
      }
      draw();
      run(step);
    },
    /** The window got narrower, for example. */
    measure() {
      if (!root) return;
      aim();
      y.jump(y.to);
      height.jump(height.to);
      draw();
    },
  };
}
