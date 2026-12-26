import { expect, test } from "vitest";
import { noSwipe, swipe, type Wheel } from "../../src/swipe";

type Move = [dx: number, dy?: number];

/** Plays wheel events 16 ms apart, `pause` ms after the ones before. */
function play(...gestures: { moves: Move[]; pause?: number; blocked?: boolean }[]) {
  let state = noSwipe;
  let at = 0;
  const fired: string[] = [];
  for (const { moves, pause = 400, blocked = false } of gestures) {
    at += pause;
    for (const [dx, dy = 0] of moves) {
      const wheel: Wheel = { dx, dy, at: (at += 16), blocked };
      const [next, direction] = swipe(state, wheel);
      state = next;
      if (direction) fired.push(direction);
    }
  }
  return fired;
}
const steady = (dx: number, dy = 0, count = 12): Move[] => Array.from({ length: count }, () => [dx, dy]);
/** What macOS sends after the fingers are lifted. */
const inertia = (from: number): Move[] => Array.from({ length: 40 }, (_, i) => [from * 0.93 ** i]);

test("a long way sideways fires once, inertia included", () => {
  expect(play({ moves: [...steady(20), ...inertia(20)] })).toEqual(["left"]);
  expect(play({ moves: [...steady(-20), ...inertia(-20)] })).toEqual(["right"]);
});

test("a short way doesn't, even if its inertia is long", () => {
  expect(play({ moves: steady(10, 0, 8) })).toEqual([]);
  expect(play({ moves: [[8], [16], [22], ...inertia(20)] })).toEqual([]);
});

test("scrolling up and down doesn't, even if it is a bit slanted", () => {
  expect(play({ moves: steady(10, 40, 40) })).toEqual([]);
  expect(play({ moves: steady(12, 8, 40) })).toEqual([]);
});

test("short ways in separate gestures don't add up", () => {
  expect(play({ moves: steady(10, 0, 8) }, { moves: steady(10, 0, 8) })).toEqual([]);
});

test("a second swipe counts, also while the first one is still fading out", () => {
  const first = [...steady(20), ...inertia(20).slice(0, 25)];
  expect(play({ moves: first }, { moves: steady(-20) })).toEqual(["left", "right"]);
  expect(play({ moves: first }, { moves: steady(-20), pause: 0 })).toEqual(["left", "right"]);
});

test("a gesture that belongs to something else stays its own until it ends", () => {
  expect(play({ moves: steady(20, 0, 3), blocked: true }, { moves: steady(20), pause: 0 })).toEqual([]);
  expect(play({ moves: steady(20), blocked: true }, { moves: steady(20) })).toEqual(["left"]);
});
