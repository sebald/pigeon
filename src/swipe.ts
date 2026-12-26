/**
 * Two fingers sideways on the trackpad, told apart from scrolling.
 * The browser only sends single wheel events: no start, no end, and after the
 * fingers are lifted macOS keeps sending ever smaller ones (inertia).
 */
export const SWIPE = {
  /** px sideways within one gesture before it counts */
  distance: 120,
  /** how many times further sideways than up and down */
  sideways: 2,
  /** ms without an event that end a gesture */
  pause: 150,
  /** events in a row that got smaller: from the third on they don't count, from the fifth on it can be inertia */
  slowing: 3,
  fading: 5,
};

export type Wheel = {
  /** Positive: the fingers move left. */
  dx: number;
  dy: number;
  /** ms */
  at: number;
  /** Something else owns this gesture: full size, or an area that scrolls sideways. */
  blocked: boolean;
};

export type Swipe = {
  at: number;
  x: number;
  y: number;
  size: number;
  peak: number;
  smaller: number;
  phase: "moving" | "inertia" | "over";
};

export const noSwipe: Swipe = { at: -Infinity, x: 0, y: 0, size: 0, peak: 0, smaller: 0, phase: "moving" };

export function swipe(before: Swipe, wheel: Wheel): [Swipe, "left" | "right" | null] {
  const size = Math.hypot(wheel.dx, wheel.dy);
  const paused = wheel.at - before.at > SWIPE.pause;
  // Inertia only ever gets smaller. A clear jump up means the fingers are back.
  const pushedAgain = before.smaller >= SWIPE.fading && size > before.size * 1.5 + 4;
  const last = paused || pushedAgain ? noSwipe : before;

  const next: Swipe = {
    at: wheel.at,
    x: last.x,
    y: last.y,
    size,
    peak: Math.max(last.peak, size),
    smaller: size < last.size ? last.smaller + 1 : size > last.size ? 0 : last.smaller,
    phase: wheel.blocked ? "over" : last.phase,
  };
  if (next.phase !== "moving") return [next, null];
  if (next.smaller >= SWIPE.fading && size < next.peak * 0.6) return [{ ...next, phase: "inertia" }, null];
  if (next.smaller >= SWIPE.slowing) return [next, null];

  next.x += wheel.dx;
  next.y += Math.abs(wheel.dy);
  if (Math.abs(next.x) < SWIPE.distance || Math.abs(next.x) < next.y * SWIPE.sideways) return [next, null];
  return [{ ...next, phase: "over" }, next.x > 0 ? "left" : "right"];
}
