import { describe, expect, test } from "vitest";
import { arrival, nearest, rest, speedOf } from "../../src/reach";

test("the speed is that of the last moments, not of the whole way", () => {
  expect(speedOf([{ x: 0, y: 0, at: 0 }])).toEqual({ x: 0, y: 0 });
  expect(speedOf([{ x: 0, y: 0, at: 0 }, { x: 500, y: 0, at: 400 }, { x: 510, y: 20, at: 450 }])).toEqual({ x: 200, y: 400 });
});

describe("where the pointer goes", () => {
  const area = { left: 100, right: 300, top: 500, bottom: 560 };
  const still = { x: 0, y: 0 };
  test("in the area it is where it is", () => {
    expect(arrival({ x: 150, y: 520 }, still, area)).toBe(150);
    expect(arrival({ x: 150, y: 520 }, { x: 900, y: 0 }, area)).toBe(150);
  });
  test("on its way there, where it will cross the edge", () => {
    expect(arrival({ x: 200, y: 440 }, { x: 0, y: 1000 }, area)).toBe(200);
    expect(arrival({ x: 200, y: 440 }, { x: 500, y: 1000 }, area)).toBeCloseTo(230);
    expect(arrival({ x: 380, y: 530 }, { x: -1000, y: 0 }, area)).toBeCloseTo(300);
  });
  test("too slow, away from it, or past it: nowhere", () => {
    expect(arrival({ x: 200, y: 440 }, still, area)).toBeNull();
    expect(arrival({ x: 200, y: 440 }, { x: 0, y: 300 }, area)).toBeNull();
    expect(arrival({ x: 200, y: 440 }, { x: 0, y: -1000 }, area)).toBeNull();
    expect(arrival({ x: 200, y: 440 }, { x: 2000, y: 1000 }, area)).toBeNull();
  });
});

test("between two the nearer one", () => {
  const spans = [{ left: 0, right: 10 }, { left: 20, right: 30 }];
  expect([-5, 14, 16, 99].map((x) => nearest(x, spans))).toEqual([0, 0, 1, 1]);
});

test("what the pointer is on stays under it when the one behind gets narrower", () => {
  // The last one had its name (146 px), and the pointer was on the icon beside it.
  const [widths, gap, right] = [[51, 99, 58], 2, 300];
  for (let x = right - 146 - gap - 36; x < right - 146 - gap; x++) {
    const { span } = rest(widths, gap, right, 1, x);
    expect(span.left).toBeLessThan(x);
    expect(span.right).toBeGreaterThan(x);
    expect(span.right).toBeLessThanOrEqual(right - 58 - gap);
  }
  expect(rest(widths, gap, right, 2, 290).room).toBe(0);
});
