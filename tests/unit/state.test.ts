import { describe, expect, test } from "vitest";
import { answerInput, openThread, reduce, TOO_SOON_MS, UNDO_MS } from "../../src/state";
import { inbox, NOW, opened, thread } from "./fixtures";

const three = () => opened(inbox([thread(1), thread(2), thread(3)]));

describe("answering", () => {
  test("sends option and note, opens the next mail, and can be undone with the note", () => {
    let state = reduce(three(), { type: "select", number: 2 });
    state = reduce(state, { type: "write", number: 2, note: "  but smaller " });
    expect(answerInput(state, "A", NOW)).toEqual({ number: 2, revision: 1, option: "A", note: "but smaller" });

    state = reduce(state, { type: "answer", option: "A", now: NOW });
    expect(state.inbox?.waiting.map((t) => t.number)).toEqual([1, 3]);
    expect(state.selected).toBe(3);
    expect(state.status).toMatchObject({ kind: "sent", text: 'Sent "Use A" to Session 2' });

    const undone = reduce(state, { type: "undo" });
    expect(undone.inbox?.waiting.map((t) => t.number)).toEqual([1, 2, 3]);
    expect(undone.selected).toBe(2);
    expect(undone.notes[2]).toBe("but smaller");
  });

  test("undo goes away after its time", () => {
    const state = reduce(three(), { type: "answer", option: "A", now: NOW });
    expect(reduce(state, { type: "tick", now: NOW + UNDO_MS - 1 }).status).not.toBeNull();
    const late = reduce(state, { type: "tick", now: NOW + UNDO_MS });
    expect(late.status).toBeNull();
    expect(reduce(late, { type: "undo" })).toBe(late);
  });

  test("after the last mail nothing is open", () => {
    const state = reduce(opened(inbox([thread(1)], [thread(9)])), { type: "answer", option: "A", now: NOW });
    expect(state.selected).toBeNull();
  });

  test("nothing is sent without an option or a note, or for a mail that is already answered", () => {
    expect(answerInput(three(), null, NOW)).toBeNull();
    const answered = reduce(opened(inbox([], [thread(9)])), { type: "select", number: 9 });
    expect(answerInput(answered, "A", NOW)).toBeNull();
  });

  test("a refused answer comes back with its note and says so", () => {
    const before = three();
    const sent = reduce(before, { type: "answer", option: "A", now: NOW });
    const state = reduce(sent, {
      type: "refused", thread: openThread(before)!, position: 0, option: "A", note: "hm", error: { kind: "stale" }, now: NOW,
    });
    expect(state.selected).toBe(1);
    expect(state.inbox?.waiting.map((t) => t.number)).toEqual([1, 2, 3]);
    expect(state.notes[1]).toBe("hm");
    expect(state.said.text).toMatch(/^Not sent/);
  });
});

describe("when the inbox changes", () => {
  test("an update of the open mail closes the second question and holds back a click for a moment", () => {
    const asking = reduce(three(), { type: "show", view: { kind: "confirm", option: "A" } });
    const state = reduce(asking, {
      type: "loaded", inbox: inbox([thread(1, { revision: 2, change: "B is shorter." }), thread(2)]), now: NOW,
    });
    expect(state.view.kind).toBe("mail");
    expect(state.said.text).toContain("B is shorter.");
    expect(answerInput(state, "A", NOW + TOO_SOON_MS - 1)).toBeNull();
    expect(answerInput(state, "A", NOW + TOO_SOON_MS)).toMatchObject({ revision: 2 });
  });

  test("an update of another mail leaves the open one alone", () => {
    const full = reduce(three(), { type: "show", view: { kind: "full", shot: 0, from: "mail" } });
    const state = reduce(full, {
      type: "loaded", inbox: inbox([thread(1), thread(2, { revision: 2, change: "x" }), thread(3)]), now: NOW,
    });
    expect(state.view.kind).toBe("full");
  });

  test("a withdrawn mail gives way to the next one", () => {
    const open = reduce(three(), { type: "select", number: 2 });
    const state = reduce(open, { type: "loaded", inbox: inbox([thread(1), thread(3)]), now: NOW });
    expect(state.selected).toBe(3);
    expect(state.status?.text).toBe("Session 2 took its question back");
  });

  test("a new mail is announced without taking the focus or the open mail", () => {
    const before = three();
    const state = reduce(before, { type: "loaded", inbox: inbox([thread(4), thread(1), thread(2), thread(3)]), now: NOW });
    expect(state.selected).toBe(1);
    expect(state.focus).toBe(before.focus);
    expect(state.said.text).toBe("New question from Session 4 · Test: Question 4?");
  });
});

test("the arrows go through both groups and stop at the ends", () => {
  let state = opened(inbox([thread(1)], [thread(9)]));
  expect(reduce(state, { type: "step", by: -1 })).toBe(state);
  state = reduce(state, { type: "step", by: 1 });
  expect(state.selected).toBe(9);
  expect(reduce(state, { type: "step", by: 1 })).toBe(state);
});
