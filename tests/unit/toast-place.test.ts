import { expect, test } from "vitest";
import { liftOf } from "../../src/toast-place";

const window = { width: 1000, height: 800 };
const stack = { width: 300, height: 60, right: 40 };
const box = (left: number, top: number, width: number, height: number) => ({ left, top, right: left + width, bottom: top + height });

test("sits right above the note field, or near the edge if there is none", () => {
  expect(liftOf({ window, stack, footer: 700, focused: null })).toBe(100);
  expect(liftOf({ window, stack, footer: null, focused: null })).toBe(24);
  // The note field is scrolled away.
  expect(liftOf({ window, stack, footer: 1200, focused: null })).toBe(24);
});

test("stays there when the focus is somewhere else", () => {
  expect(liftOf({ window, stack, footer: 700, focused: box(20, 650, 300, 32) })).toBe(100);
  expect(liftOf({ window, stack, footer: 700, focused: box(700, 712, 260, 40) })).toBe(100);
});

test("moves out of the way of what has the focus", () => {
  const covered = box(800, 650, 100, 32);
  const lift = liftOf({ window, stack, footer: 700, focused: covered });
  expect(window.height - lift).toBeLessThan(covered.top);
});

test("goes below a tall picture if there is room", () => {
  const picture = box(600, 100, 380, 500);
  const lift = liftOf({ window, stack: { ...stack, height: 120 }, footer: 700, focused: picture });
  expect(window.height - lift - 120).toBeGreaterThan(picture.bottom);
});

test("if there is no room at all it stays in the window", () => {
  expect(liftOf({ window, stack, footer: 700, focused: box(0, 0, 1000, 800) })).toBe(100);
  expect(liftOf({ window, stack, footer: 20, focused: null })).toBe(24);
});
