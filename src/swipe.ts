/** From src-tauri/src/swipe.rs. `x`: px since the fingers touched, to the right is positive. `speed`: px per ms. */
export type Swipe = { kind: "move"; x: number } | { kind: "end"; x: number; speed: number };

/** Faster than this the direction decides, no matter how short the way was. */
const FLICK = 0.25;
/** How steep the curve in app.css (--ease) begins. */
const STEEP = 0.61 / 0.215;

/** How far the list is open, 0 to 1. */
export const followed = (from: number, x: number, width: number) => Math.min(1, Math.max(0, from + x / width));

/** Where it goes when the fingers lift. */
export const opens = (position: number, speed: number) => (Math.abs(speed) > FLICK ? speed > 0 : position > 0.5);

/** ms for the rest of the way (px), so that it goes on as fast as the fingers were. */
export const settleTime = (rest: number, speed: number) =>
  Math.round(Math.min(260, Math.max(120, (STEEP * rest) / Math.max(Math.abs(speed), 0.01))));
