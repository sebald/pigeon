import { expect, test } from "vitest";
import { columnsFor } from "../../src/texts";

const at = (count: number, width: number, em = 16) => columnsFor(count, width, em);

test("texts stand side by side as long as each is wide enough to be read", () => {
  expect(at(3, 884)).toBe(3);
  expect(at(2, 884)).toBe(2);
  expect(at(3, 710)).toBe(2);
  expect(at(3, 360)).toBe(1);
});

test("as few rows as fit, and those equally full", () => {
  expect(at(5, 884)).toBe(3);
  expect(at(4, 884)).toBe(2);
  expect(at(4, 1300)).toBe(4);
});

test("with larger letters fewer fit beside each other", () => {
  expect(at(3, 884, 32)).toBe(1);
});
