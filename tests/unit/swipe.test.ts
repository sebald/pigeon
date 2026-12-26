import { expect, test } from "vitest";
import { followed, opens, settleTime } from "../../src/swipe";

test("the list follows the fingers and stops at both ends", () => {
  expect(followed(1, -100, 400)).toBe(0.75);
  expect(followed(0, 100, 400)).toBe(0.25);
  expect(followed(1, 100, 400)).toBe(1);
  expect(followed(0, -100, 400)).toBe(0);
});

test("a flick counts however short it is, a slow one goes to the nearer end", () => {
  expect(opens(0.95, -0.6)).toBe(false);
  expect(opens(0.05, 0.6)).toBe(true);
  expect(opens(0.6, -0.1)).toBe(true);
  expect(opens(0.4, 0)).toBe(false);
});

test("the rest goes on as fast as the fingers were, within reason", () => {
  expect(settleTime(300, 5)).toBeLessThan(settleTime(300, 4));
  expect(settleTime(300, 0)).toBe(260);
  expect(settleTime(10, 3)).toBe(120);
});
