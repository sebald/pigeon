import { lessMotion } from "./motion";
import { clamp, run, share, Spring } from "./spring";

/** How much of its speed the block takes over when it is hit. */
const KNOCK = 90;

/**
 * From one part of a question to the next. All of them share one room, as high
 * as the longest one needs. The next part takes it over from the last one, so
 * the parts between them slide past like a heavy drawer, and everything around
 * them stays where it is. Texts never lie on each other: what goes is covered,
 * what comes hangs below its own title.
 *
 * Its weight: it needs a moment to get going, is fastest just before the end,
 * and stops there at once. The block it runs into gives way by 2 px. No bounce.
 */
export function createSteps() {
  /** How much of the room each part has: now, and when it set off. Together it is always exactly one room. */
  let shares: number[] = [];
  let before: number[] = [];
  /** It would swing past its goal, but there is a stop. */
  const way = share(1, 200, 0.62);
  const knock = new Spring(0, 1000);
  let root: HTMLElement | null = null;
  let open = -1;
  let direction = 1;
  let room = 0;
  let heads: number[] = [];

  const all = (name: string) => [...root!.querySelectorAll<HTMLElement>(`[${name}]`)];

  function read() {
    room = Math.max(...all("data-panel").map((panel) => (panel.firstElementChild as HTMLElement).offsetHeight));
    heads = all("data-head").map((head) => head.offsetHeight);
    // Where the open one will be when it has arrived, to scroll there: focus.ts
    const goal = root!.querySelector<HTMLElement>("[data-goal]")!;
    Object.assign(goal.style, { top: `${topOf(open)}px`, height: `${heads[open] ?? 0}px` });
  }
  const topOf = (part: number) => heads.slice(0, part).reduce((sum, height) => sum + height, 0);

  function draw() {
    // After the last answer there is nothing left to choose, so the card goes.
    const end = shares[heads.length]!;
    const among = (value: (part: number) => number) => (end < 1 ? heads.reduce((sum, _, i) => sum + shares[i]! * value(i), 0) / (1 - end) : value(heads.length - 1));
    const top = among(topOf);
    const height = among((i) => heads[i]!) + room;
    const card = root!.querySelector<HTMLElement>("[data-card]")!;
    Object.assign(card.style, { transform: `translateY(${top}px)`, height: `${height}px`, opacity: String(1 - end) });

    root!.style.transform = knock.x ? `translateY(${knock.x}px)` : "";

    let bottom = 0;
    all("data-panel").forEach((panel, i) => {
      const x = shares[i]!;
      bottom += (heads[i] ?? 0) + x * room;
      // The card is still on its way down, and nothing sticks out below it.
      const out = i < heads.length ? bottom - top - height : 0;
      Object.assign(panel.style, {
        height: `${x * room}px`,
        visibility: x > 0 ? "" : "hidden",
        overflow: x === 1 ? "" : "clip",
        clipPath: x < 1 && out > 0 ? `inset(0 0 ${out}px)` : "",
        opacity: x === 1 ? "" : String(clamp(x * 1.6 - 0.2)),
      });
    });
  }

  const step = (seconds: number): boolean => {
    if (!root?.isConnected) return false;
    if (way.to !== way.x) {
      way.step(seconds);
      if (way.x >= 1) {
        // On it runs into the block from below, back from above.
        knock.v = -direction * way.v * KNOCK;
        way.jump(1);
      }
      place();
    }
    const gives = knock.step(seconds);
    draw();
    return gives || way.x !== way.to;
  };
  const place = () => (shares = before.map((from, i) => from + ((i === open ? 1 : 0) - from) * way.x));

  return {
    /** After every change, before it is painted. */
    show(next: HTMLElement, part: number) {
      const first = next !== root;
      root = next;
      if (!first && part === open) return;
      direction = part > open ? 1 : -1;
      open = part;
      read();
      before = first ? all("data-panel").map(() => 0) : shares;
      way.jump(first || lessMotion() ? 1 : 0);
      way.to = 1;
      place();
      draw();
      run(step);
    },
    /** The window got narrower, for example. */
    measure() {
      if (!root) return;
      read();
      draw();
    },
  };
}
