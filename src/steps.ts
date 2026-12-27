import { lessMotion } from "./motion";
import { clamp, run, Spring } from "./spring";

/**
 * From one part of a question to the next. All of them share one room, as high
 * as the longest one needs. The next part takes it over from the last one, so
 * the parts between them slide past like a heavy drawer, and everything around
 * them stays where it is. Texts never lie on each other: what goes is covered,
 * what comes hangs below its own title. No bounce.
 */
export function createSteps() {
  /** How much of the room each part has. They are all moved the same way, so together it is always exactly one room. */
  let shares: Spring[] = [];
  let root: HTMLElement | null = null;
  let open = -1;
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
    const end = clamp(shares[heads.length]!.x);
    const among = (value: (part: number) => number) => (end < 1 ? heads.reduce((sum, _, i) => sum + shares[i]!.x * value(i), 0) / (1 - end) : value(heads.length - 1));
    const top = among(topOf);
    const height = among((i) => heads[i]!) + room;
    const card = root!.querySelector<HTMLElement>("[data-card]")!;
    Object.assign(card.style, { transform: `translateY(${top}px)`, height: `${height}px`, opacity: String(1 - end) });

    let bottom = 0;
    all("data-panel").forEach((panel, i) => {
      const { x } = shares[i]!;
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
    const moves = shares.map((share) => share.step(seconds)).includes(true);
    draw();
    return moves;
  };

  return {
    /** After every change, before it is painted. */
    show(next: HTMLElement, part: number) {
      const first = next !== root;
      root = next;
      if (!first && part === open) return;
      open = part;
      read();
      if (first) shares = all("data-panel").map(() => new Spring(0, 320, 1, 0.0002));
      shares.forEach((share, i) => (share.to = i === part ? 1 : 0));
      if (first || lessMotion()) for (const share of shares) share.jump(share.to);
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
