import { describe, expect, test } from "vitest";
import { answerInput, openThread, reduce, rowsOf, TOO_SOON_MS, type State } from "../../src/state";
import { inbox, NOW, opened, thread, UNDO_MS } from "./fixtures";

const three = () => opened(inbox([thread(1), thread(2), thread(3)]));

describe("answering", () => {
  test("sends option and note, opens the next question, and can be undone with the note", () => {
    let state = reduce(three(), { type: "select", number: 2, place: "question" });
    state = reduce(state, { type: "write", number: 2, note: "  but smaller " });
    expect(answerInput(state, "A", NOW)).toEqual({ number: 2, revision: 1, option: "A", note: "but smaller" });

    state = reduce(state, { type: "answer", option: "A", now: NOW });
    expect(state.inbox?.waiting.map((t) => t.number)).toEqual([1, 3]);
    expect(state.selected).toBe(3);
    expect(state.toasts).toMatchObject([{ kind: "sent", text: 'Sent "Use A" to Session 2' }]);
    expect(state.entrance).toBe("after-answer");

    const undone = reduce(state, { type: "undo", number: 2 });
    expect(undone.inbox?.waiting.map((t) => t.number)).toEqual([1, 2, 3]);
    expect(undone.selected).toBe(2);
    expect(undone.notes[2]).toBe("but smaller");
  });

  test("undo goes away after its time", () => {
    const state = reduce(three(), { type: "answer", option: "A", now: NOW });
    expect(reduce(state, { type: "tick", now: NOW + UNDO_MS - 1 }).toasts).toHaveLength(1);
    const late = reduce(state, { type: "tick", now: NOW + UNDO_MS });
    expect(late.toasts).toEqual([]);
    expect(reduce(late, { type: "undo", number: 1 })).toBe(late);
  });

  test("after the last question nothing is open", () => {
    const state = reduce(opened(inbox([thread(1)], [thread(9)])), { type: "answer", option: "A", now: NOW });
    expect(state.selected).toBeNull();
  });

  test("nothing is sent without an option or a note, or for a question that is already answered", () => {
    expect(answerInput(three(), null, NOW)).toBeNull();
    const answered = reduce(opened(inbox([], [thread(9)])), { type: "select", number: 9, place: "question" });
    expect(answerInput(answered, "A", NOW)).toBeNull();
  });

  test("a refused answer comes back with its note and says so", () => {
    const before = three();
    const sent = reduce(before, { type: "answer", option: "A", now: NOW });
    const state = reduce(sent, {
      type: "refused", thread: openThread(before)!, note: "hm", error: { kind: "stale" }, now: NOW,
    });
    expect(state.selected).toBe(1);
    expect(state.inbox?.waiting.map((t) => t.number)).toEqual([1, 2, 3]);
    expect(state.notes[1]).toBe("hm");
    expect(state.said.text).toMatch(/^Not sent/);
    expect(state.toasts).toMatchObject([{ kind: "info", text: state.said.text }]);
  });
});

describe("several answers in a row", () => {
  const numbers = (state: State) => state.inbox?.waiting.map((t) => t.number);
  const answer = (state: State, now = NOW) => reduce(state, { type: "answer", option: "A", now });
  const undo = (state: State, number: number) => reduce(state, { type: "undo", number });

  test("each has its own undo, in any order everything is back at its place", () => {
    const all = opened(inbox([thread(1), thread(2), thread(3), thread(4)]));
    const answered = answer(answer(answer(all)));
    expect(numbers(answered)).toEqual([4]);
    expect(answered.toasts.map((t) => t.kind === "sent" && t.thread.number)).toEqual([1, 2, 3]);
    for (const order of [[1, 2, 3], [3, 2, 1], [2, 1, 3], [2, 3, 1]]) {
      const back = order.reduce(undo, answered);
      expect(numbers(back)).toEqual([1, 2, 3, 4]);
      expect(back.selected).toBe(order[2]);
      expect(back.toasts).toEqual([]);
    }
  });

  test("the place also survives reading the inbox in between, with a new question in it", () => {
    const answered = answer(answer(three()));
    const loaded = reduce(answered, { type: "loaded", inbox: inbox([thread(9), thread(3)]), now: NOW });
    expect(numbers(undo(loaded, 2))).toEqual([9, 2, 3]);
    expect(numbers(undo(undo(loaded, 2), 1))).toEqual([9, 1, 2, 3]);
  });

  test("each one's time runs on its own", () => {
    const answered = answer(answer(three(), NOW), NOW + 4000);
    const later = reduce(answered, { type: "tick", now: NOW + UNDO_MS });
    expect(later.toasts).toMatchObject([{ kind: "sent", thread: { number: 2 } }]);
  });

  test("a short message doesn't push away an undo, and there is only one at a time", () => {
    let state = reduce(answer(three()), { type: "tell", text: "Copied", now: NOW });
    state = reduce(state, { type: "tell", text: "Copied again", now: NOW });
    expect(state.toasts.map((t) => t.text)).toEqual(['Sent "Use A" to Session 1', "Copied again"]);
    expect(new Set(state.toasts.map((t) => t.id)).size).toBe(2);
  });

  test("an undo that comes too late says so and takes the question away again", () => {
    const back = undo(answer(three()), 1);
    const state = reduce(back, { type: "tooLate", number: 1, now: NOW });
    expect(numbers(state)).toEqual([2, 3]);
    expect(state.selected).toBe(2);
    expect(state.toasts).toMatchObject([{ kind: "info", text: "Too late to undo, the answer is already on its way" }]);
    expect(state.said.text).toMatch(/^Too late to undo/);
  });
});

test("the focus stays in the place where the keys were pressed, and an answer moves it to the question", () => {
  const stepped = reduce(three(), { type: "step", by: 1, place: "list" });
  expect(stepped).toMatchObject({ selected: 2, focus: { place: "list" }, entrance: "none" });
  const answered = reduce(stepped, { type: "answer", option: "A", now: NOW });
  expect(answered.focus).toEqual({ place: "question", count: stepped.focus.count + 1 });
  expect(reduce(answered, { type: "step", by: -1, place: "question" }).entrance).toBe("none");
});

test("a number counts the rows as they are shown", () => {
  const state = opened(inbox([thread(1), thread(2)], [thread(9)]));
  expect(rowsOf(state).map((t) => t.number)).toEqual([1, 2, 9]);
});

describe("when the inbox changes", () => {
  test("an update of the open question closes the confirmation and holds back a click for a moment", () => {
    const asking = reduce(three(), { type: "show", view: { kind: "confirm", option: "A" } });
    const state = reduce(asking, {
      type: "loaded", inbox: inbox([thread(1, { revision: 2, change: "B is shorter." }), thread(2)]), now: NOW,
    });
    expect(state.view.kind).toBe("question");
    expect(state.said.text).toContain("B is shorter.");
    expect(answerInput(state, "A", NOW + TOO_SOON_MS - 1)).toBeNull();
    expect(answerInput(state, "A", NOW + TOO_SOON_MS)).toMatchObject({ revision: 2 });
  });

  test("an update of another question leaves the open one alone", () => {
    const full = reduce(three(), { type: "show", view: { kind: "full", shot: 0, from: "question" } });
    const state = reduce(full, {
      type: "loaded", inbox: inbox([thread(1), thread(2, { revision: 2, change: "x" }), thread(3)]), now: NOW,
    });
    expect(state.view.kind).toBe("full");
  });

  test("a withdrawn question gives way to the next one", () => {
    const open = reduce(three(), { type: "select", number: 2, place: "question" });
    const state = reduce(open, { type: "loaded", inbox: inbox([thread(1), thread(3)]), now: NOW });
    expect(state.selected).toBe(3);
    expect(state.toasts[0]?.text).toBe("Session 2 took its question back");
  });

  test("a new question is announced without taking the focus or the open question", () => {
    const before = three();
    const state = reduce(before, { type: "loaded", inbox: inbox([thread(4), thread(1), thread(2), thread(3)]), now: NOW });
    expect(state.selected).toBe(1);
    expect(state.focus).toBe(before.focus);
    expect(state.said.text).toBe("New question from Session 4 · Test: Question 4?");
  });
});

test("the arrows go through both groups and stop at the ends", () => {
  let state = opened(inbox([thread(1)], [thread(9)]));
  expect(reduce(state, { type: "step", by: -1, place: "question" })).toBe(state);
  state = reduce(state, { type: "step", by: 1, place: "question" });
  expect(state.selected).toBe(9);
  expect(reduce(state, { type: "step", by: 1, place: "question" })).toBe(state);
});
