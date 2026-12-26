import { describe, expect, test } from "vitest";
import { commandFor, optionHint, type Context, type Press } from "../../src/keys";
import { option } from "./fixtures";

const press = (key: string, more: Partial<Press> = {}): Press => ({
  key, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, repeat: false, isComposing: false, ...more,
});
const context = (more: Partial<Context> = {}): Context => ({
  where: "mail", letterKeys: true, focused: null, options: ["today", "A", "yes", "no", "comments", "show"].map((id) => option(id)), ...more,
});

test("every option has its letter, also with caps lock", () => {
  const letters = { t: "today", a: "A", y: "yes", x: "no", c: "comments", s: "show", A: "A" };
  for (const [key, id] of Object.entries(letters)) expect(commandFor(press(key), context())).toEqual({ option: id });
  expect(commandFor(press("b"), context())).toBeNull();
});

describe("letters do nothing", () => {
  test.each([
    ["while typing", press("a"), context({ where: "note" })],
    ["with Cmd", press("a", { metaKey: true }), context()],
    ["with Ctrl", press("n", { ctrlKey: true }), context()],
    ["with Shift", press("Z", { shiftKey: true }), context()],
    ["when turned off", press("a"), context({ letterKeys: false })],
    ["when turned off (note)", press("n"), context({ letterKeys: false })],
    ["in the second question", press("a"), context({ where: "confirm" })],
  ])("%s", (_, key, where) => expect(commandFor(key, where)).toBeNull());
});

describe("Return", () => {
  test("takes the recommendation, but not over and over while held", () => {
    expect(commandFor(press("Enter"), context())).toBe("take");
    expect(commandFor(press("Enter", { repeat: true }), context())).toBe("nothing");
  });
  test("belongs to a focused button", () => {
    expect(commandFor(press("Enter"), context({ focused: "control" }))).toBeNull();
  });
  test("never answers the second question without Cmd", () => {
    expect(commandFor(press("Enter"), context({ where: "confirm", focused: "confirm" }))).toBe("nothing");
    expect(commandFor(press("Enter", { metaKey: true }), context({ where: "confirm" }))).toBe("confirm");
  });
  test("sends the note, and makes a new line with Shift", () => {
    expect(commandFor(press("Enter"), context({ where: "note" }))).toBe("send");
    expect(commandFor(press("Enter", { shiftKey: true }), context({ where: "note" }))).toBeNull();
    expect(commandFor(press("Enter", { isComposing: true }), context({ where: "note" }))).toBeNull();
  });
});

test("Cmd + B works while typing", () => {
  expect(commandFor(press("b", { metaKey: true }), context({ where: "note" }))).toBe("sidebar");
});

test("hints go away with the letter keys, Return stays", () => {
  expect(optionHint("today", false, true)).toBe("T");
  expect(optionHint("today", false, false)).toBe("");
  expect(optionHint("today", true, false)).toBe("↵");
});
