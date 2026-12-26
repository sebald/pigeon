import { describe, expect, test } from "vitest";
import type { Bridge } from "../../src/bridge";
import type { Stage } from "../../src/departure";
import { createPigeon, openPigeon } from "../../src/pigeon";
import { reduce, SETTINGS } from "../../src/state";
import type { AnswerInput, Inbox } from "../../src/types.gen";
import { inbox, NOW, opened, settings, thread } from "./fixtures";

const stage: Stage = { away: () => () => {}, back() {}, covered: () => false };
const settle = () => new Promise((done) => setTimeout(done, 5));

/** A store that remembers what reached it. Tests make single calls slow or fail. */
function store(numbers = [1, 2, 3], more: Partial<Bridge> = {}) {
  const calls: string[] = [];
  const answered = new Set<number>();
  let changed = () => {};
  const bridge: Bridge = {
    inbox: async () => inbox(numbers.filter((n) => !answered.has(n)).map((n) => thread(n))),
    answer: async ({ number, option }: AnswerInput) => {
      calls.push(`answer ${number} ${option}`);
      answered.add(number);
    },
    undo: async (number) => {
      calls.push(`undo ${number}`);
      answered.delete(number);
    },
    settings: async () => settings,
    saveSettings: async () => {},
    picture: (path) => path,
    copy: async () => {},
    onChanged: (run) => void (changed = run),
    onSwipe() {},
    onOpenSettings() {},
    first: null,
    ...more,
  };
  return { bridge, calls, answered, change: () => changed() };
}

const waiting = (pigeon: ReturnType<typeof createPigeon>) => pigeon.get().inbox?.waiting.map((t) => t.number);

describe("the settings can't be read", () => {
  test("the questions are there all the same, and it says so", async () => {
    const { bridge } = store([1], { settings: () => Promise.reject("settings.json can't be understood") });
    const pigeon = await openPigeon(bridge, stage);
    await settle();
    expect(waiting(pigeon)).toEqual([1]);
    expect(pigeon.get().settings).toEqual(SETTINGS);
    expect(pigeon.get().toasts).toMatchObject([{ kind: "info", text: "Can't read the settings: settings.json can't be understood" }]);
  });
});

describe("a slow store", () => {
  test("gets answers and undos in the order they were done", async () => {
    const { bridge, calls } = store();
    const answer = bridge.answer;
    bridge.answer = async (input) => {
      await settle();
      return answer(input);
    };
    const pigeon = createPigeon(bridge, settings, stage);
    await settle();
    pigeon.send("A");
    pigeon.undo();
    pigeon.send("B");
    pigeon.send("A");
    await new Promise((done) => setTimeout(done, 60));
    expect(calls).toEqual(["answer 1 A", "undo 1", "answer 1 B", "answer 2 A"]);
    expect(waiting(pigeon)).toEqual([3]);
  });

  test("an inbox read before an answer doesn't bring the question back", async () => {
    const { bridge, change } = store();
    const pigeon = createPigeon(bridge, settings, stage);
    await settle();
    const read = bridge.inbox;
    let release = () => {};
    bridge.inbox = async () => {
      const old = await read();
      await new Promise<void>((done) => (release = done));
      return old;
    };
    change();
    await settle();
    bridge.inbox = read;
    pigeon.send("A");
    release();
    const seen: (number[] | undefined)[] = [];
    pigeon.subscribe(() => seen.push(waiting(pigeon)));
    await settle();
    expect(seen.every((numbers) => !numbers?.includes(1))).toBe(true);
    expect(waiting(pigeon)).toEqual([2, 3]);
  });
});

test("an answer the store refuses comes back, and the next ones still go out", async () => {
  const { bridge, calls } = store();
  const answer = bridge.answer;
  bridge.answer = async (input) => (input.number === 1 ? Promise.reject({ kind: "io", message: "disk full" }) : answer(input));
  const pigeon = createPigeon(bridge, settings, stage);
  await settle();
  pigeon.send("A");
  pigeon.send("A");
  await settle();
  expect(calls).toEqual(["answer 2 A"]);
  expect(waiting(pigeon)).toEqual([1, 3]);
  expect(pigeon.get().toasts.map((toast) => toast.text)).toContain("Not sent: disk full");
});

test("a question that got damaged is named, not said to be taken back", () => {
  const before = opened(inbox([thread(1), thread(2)]));
  const broken: Inbox = { ...inbox([thread(2)]), damaged: [{ number: 1, problem: "Line 2 is nonsense." }] };
  const state = reduce(before, { type: "loaded", inbox: broken, now: NOW });
  expect(state.selected).toBe(2);
  expect(state.toasts).toMatchObject([{ text: "P1 can't be shown. Line 2 is nonsense." }]);
  const again = reduce({ ...state, toasts: [] }, { type: "loaded", inbox: broken, now: NOW });
  expect(again.toasts).toEqual([]);
});
