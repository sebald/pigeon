import { lessMotion } from "./motion";
import { clamp, run, share, Spring } from "./spring";

/** Seconds. The names look this far ahead on the way of the pointer, as in ForesightJS (github.com/spaansba/ForesightJS). */
export const AHEAD = 0.12;
/** ms. How far back the speed is measured, one step alone says little. */
const LOOK_BACK = 80;
/** About 0.4 s until it is all there. It gets going softly and never goes too far. */
const PULL = 150;
/** Per second. The most speed it takes over. More, and it would go past its goal. */
const MOST = Math.sqrt(PULL) * 0.9;
/** px. What it stays away from the edge under the pointer. */
const HOLD = 8;

export type Point = { x: number; y: number };
export type Sample = Point & { at: number };
export type Box = { left: number; right: number; top: number; bottom: number };
type Span = { left: number; right: number };

/** px per second, over the last moments. */
export function speedOf(samples: Sample[]): Point {
  const last = samples.at(-1);
  const first = last && samples.find((sample) => last.at - sample.at <= LOOK_BACK);
  if (!last || !first || last.at === first.at) return { x: 0, y: 0 };
  const seconds = (last.at - first.at) / 1000;
  return { x: (last.x - first.x) / seconds, y: (last.y - first.y) / seconds };
}

/** Where the pointer is in the area, or where it will get into it soon. null: it goes somewhere else. */
export function arrival({ x, y }: Point, speed: Point, area: Box): number | null {
  // The part of the way that lies between the two sides of the area, for each direction.
  const within = (from: number, by: number, low: number, high: number): [number, number] => {
    if (by === 0) return from >= low && from <= high ? [0, 1] : [1, 0];
    const [a, b] = [(low - from) / by, (high - from) / by];
    return [Math.min(a, b), Math.max(a, b)];
  };
  const [x0, x1] = within(x, speed.x * AHEAD, area.left, area.right);
  const [y0, y1] = within(y, speed.y * AHEAD, area.top, area.bottom);
  const enter = Math.max(0, x0, y0);
  return enter <= Math.min(1, x1, y1) ? x + speed.x * AHEAD * enter : null;
}

/** The one that is there. Between two of them the nearer one. */
export function nearest(x: number, spans: Span[]): number {
  const away = spans.map(({ left, right }) => Math.max(left - x, x - right, 0));
  return away.indexOf(Math.min(...away));
}

/**
 * They stand at the right, so each one moves when one behind it gets narrower.
 * The one under the pointer must not: `room` is what has to stay free behind it.
 */
export function rest(widths: number[], gap: number, right: number, on: number, x: number): { room: number; span: Span } {
  const behind = widths.slice(on + 1).reduce((sum, width) => sum + width + gap, 0);
  const free = { left: right - behind - widths[on]!, right: right - behind };
  const room = Math.max(0, free.left + HOLD - x);
  return { room, span: { left: free.left - room, right: free.right - room } };
}

/** What unfolds in a tab: its name, its number. */
type Part = { open: Spring; size: number };
type Tab = { name: Part; count: Part; room: Spring };

/** Which names are open. They come towards the pointer before it is there, with its speed. */
export function createReach() {
  let bar: HTMLElement | null = null;
  let shown = 0;
  /** The one the pointer is on or goes to. */
  let near: number | null = null;
  /** Where the pointer came to it, and where it will lie in the end. */
  let pointer = 0;
  let goal: Span | null = null;
  let samples: Sample[] = [];
  let waiting = 0;
  const tabs: Tab[] = [];

  const buttons = () => [...bar!.children] as HTMLElement[];
  const partOf = (button: HTMLElement, name: string) => button.querySelector<HTMLElement>(`[data-unfolds=${name}]`);
  const each = (run: (element: HTMLElement, part: Part) => void) =>
    buttons().forEach((button, i) => {
      for (const name of ["name", "count"] as const) {
        const element = partOf(button, name);
        if (element) run(element, tabs[i]![name]);
      }
    });
  /** In the list of a small window there is only room for one name. */
  const roomy = () => matchMedia("(hover: hover) and ((width < 40em) or (width >= 68.75em))").matches;

  function draw() {
    each((element, { open, size }) => {
      const still = open.x === open.to;
      element.style.width = still && open.x === 1 ? "" : `${open.x * size}px`;
      element.style.opacity = open.x === 1 ? "" : String(clamp(open.x * 1.5 - 0.5));
    });
    buttons().forEach((button, i) => (button.style.marginRight = tabs[i]!.room.x ? `${tabs[i]!.room.x}px` : ""));
  }

  const step = (seconds: number): boolean => {
    if (!bar?.isConnected) return false;
    let moves = false;
    for (const { name, count, room } of tabs) {
      for (const spring of [name.open, count.open, room]) if (spring.step(seconds)) moves = true;
    }
    draw();
    return moves;
  };

  /** Where everything goes from here. `speed`: px per second. */
  function aim(speed = 0) {
    const all = buttons();
    all.forEach((_, i) => {
      tabs[i] ??= { name: { open: share(0, PULL), size: 0 }, count: { open: share(1, PULL), size: 0 }, room: new Spring(0, PULL) };
    });
    each((element, part) => (part.size = (element.firstElementChild as HTMLElement).offsetWidth));
    const wide = roomy();
    const widths = all.map((button, i) => {
      const { name, count } = tabs[i]!;
      const counted = partOf(button, "count");
      const [on, numbered] = [Number(i === shown || (i === near && wide)), Number(counted?.dataset.open !== undefined)];
      const bare = button.offsetWidth - (partOf(button, "name")?.offsetWidth ?? 0) - (counted?.offsetWidth ?? 0);
      if (on > name.open.to && i === near) name.open.v = Math.max(name.open.v, Math.min(MOST, speed / Math.max(1, name.size)));
      name.open.to = on;
      count.open.to = numbered;
      button.toggleAttribute("data-near", i === near);
      if (wide || i === shown) button.removeAttribute("title");
      else button.title = button.dataset.name!;
      return bare + on * name.size + (counted ? numbered * count.size : 0);
    });
    const { columnGap, paddingRight } = getComputedStyle(bar!);
    const end = bar!.getBoundingClientRect().right - parseFloat(paddingRight);
    const at = near !== null && wide ? rest(widths, parseFloat(columnGap) || 0, end, near, pointer) : null;
    goal = at?.span ?? null;
    tabs.forEach(({ room }, i) => (room.to = i === near ? (at?.room ?? 0) : 0));
    if (lessMotion()) for (const { name, count, room } of tabs) for (const spring of [name.open, count.open, room]) spring.jump(spring.to);
    draw();
    run(step);
  }

  function goTo(next: number | null, x = 0, speed = 0) {
    if (next === near) return;
    near = next;
    pointer = x;
    aim(speed);
  }

  function onMove(event: PointerEvent) {
    if (!bar || event.pointerType === "touch") return;
    const { clientX: x, clientY: y, timeStamp: at } = event;
    samples = [...samples.filter((sample) => at - sample.at <= LOOK_BACK), { x, y, at }];
    clearTimeout(waiting);
    // Something lies on top.
    if (bar.closest("[aria-hidden=true], [inert]")) return goTo(null);
    const around = bar.getBoundingClientRect();
    const boxes = buttons().map((button) => button.getBoundingClientRect());
    // All of the corner belongs to them, there is nothing else.
    const area = { left: boxes[0]!.left - 12, right: around.right, top: around.top, bottom: around.bottom };
    const speed = speedOf(samples);
    const there = arrival({ x, y }, speed, area);
    if (there === null) return goTo(null);
    // It is on its way. If it stops there, it wasn't meant.
    if (y < area.top || y > area.bottom || x < area.left || x > area.right) waiting = window.setTimeout(() => goTo(null), LOOK_BACK + 40);
    // One that still moves stays the one, as long as the pointer is where it is or where it will be.
    const spans = near === null ? [] : [boxes[near]!, ...(goal ? [goal] : [])];
    if (spans.some(({ left, right }) => there >= left - 1 && there <= right + 1)) {
      pointer = there;
      // They made room for where it was before.
      if (goal && (there < goal.left || there > goal.right)) aim();
      return;
    }
    goTo(nearest(there, boxes), there, Math.hypot(speed.x, speed.y));
  }

  return {
    /** After every change, before it is painted. */
    show(next: HTMLElement, tab: number) {
      const first = next !== bar;
      bar = next;
      shown = tab;
      aim();
      if (!first) return;
      for (const { name, count, room } of tabs) for (const spring of [name.open, count.open, room]) spring.jump(spring.to);
      draw();
    },
    /** What a click means. While they move, something else may lie under the pointer for a moment. */
    near: () => near,
    listen() {
      const stop = new AbortController();
      const options = { passive: true, signal: stop.signal };
      window.addEventListener("pointermove", onMove, options);
      document.documentElement.addEventListener("pointerleave", () => goTo(null), options);
      window.addEventListener("resize", () => bar && aim(), options);
      return () => {
        clearTimeout(waiting);
        stop.abort();
      };
    },
  };
}
