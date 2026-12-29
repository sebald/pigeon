import { describe, expect, test } from 'vitest';

import {
  isUnseen,
  reduce,
  start,
  TOO_SOON_MS,
  type Action,
  type State,
} from '../../src/state';
import type { Inbox } from '../../src/types.gen';
import { inbox, NOW, opened, settings, thread } from './fixtures';

const SEEN: Action = { type: 'seen' };
const TOUCHED: Action = { type: 'touched', now: NOW + TOO_SOON_MS };
const open = (number: number): Action => ({
  type: 'select',
  number,
  place: 'question',
});
const answer: Action = { type: 'answer', option: 'A', now: NOW };
const load = (content: Inbox): Action => ({
  type: 'loaded',
  inbox: content,
  now: NOW,
});
const go = (state: State, ...actions: Action[]) =>
  actions.reduce(reduce, state);
const fresh = (state: State) =>
  state.inbox!.waiting.filter(t => isUnseen(state, t)).map(t => t.number);
const three = () => opened(inbox([thread(1), thread(2), thread(3)]));

describe('a question the user opened', () => {
  test('is looked at after a second, not before', () => {
    const state = go(three(), open(2));
    expect(fresh(state)).toEqual([1, 2, 3]);
    expect(fresh(go(state, SEEN))).toEqual([1, 3]);
  });

  test('stays new if the user only goes past it', () => {
    const next: Action = { type: 'step', by: 1, place: 'list' };
    expect(fresh(go(three(), next, next, SEEN))).toEqual([1, 2]);
  });
});

describe('a question Pigeon opened', () => {
  test('stays new as long as the user does nothing', () => {
    expect(fresh(go(three(), SEEN))).toEqual([1, 2, 3]);
    expect(fresh(go(three(), answer, SEEN))).toEqual([2, 3]);
    expect(
      fresh(go(three(), load(inbox([thread(2), thread(3)])), SEEN)),
    ).toEqual([2, 3]);
  });

  test('is looked at once the user does something with it, before or after the second', () => {
    expect(fresh(go(three(), SEEN, TOUCHED))).toEqual([2, 3]);
    expect(fresh(go(three(), TOUCHED))).toEqual([1, 2, 3]);
    expect(fresh(go(three(), TOUCHED, SEEN))).toEqual([2, 3]);
  });

  test('what comes right after that was meant for the one before: a double click, a key pressed twice', () => {
    const next = go(three(), answer);
    const touch = (after: number): Action => ({
      type: 'touched',
      now: NOW + after,
    });
    expect(fresh(go(next, touch(TOO_SOON_MS - 1), SEEN))).toEqual([2, 3]);
    expect(fresh(go(next, touch(TOO_SOON_MS), SEEN))).toEqual([3]);
    // At the start there was none before.
    expect(fresh(go(three(), touch(1), SEEN))).toEqual([2, 3]);
  });

  test('nor does the rest of a sentence, however long, only what is written after a pause', () => {
    const write = (after: number): Action => ({
      type: 'touched',
      now: NOW + after,
      writes: true,
    });
    const typing = go(
      three(),
      answer,
      write(500),
      write(1000),
      write(1500),
      SEEN,
    );
    expect(fresh(typing)).toEqual([2, 3]);
    expect(fresh(go(typing, write(1500 + TOO_SOON_MS)))).toEqual([3]);
  });

  test('is looked at if the user goes on to another one after a second', () => {
    expect(fresh(go(three(), SEEN, open(3)))).toEqual([2, 3]);
    expect(fresh(go(three(), open(3)))).toEqual([1, 2, 3]);
  });

  test('is looked at if the user opens it again in the list', () => {
    expect(fresh(go(three(), SEEN, open(1)))).toEqual([2, 3]);
  });

  test("a step where there is nothing to go to isn't doing something with it", () => {
    expect(
      fresh(go(three(), SEEN, { type: 'step', by: -1, place: 'question' })),
    ).toEqual([1, 2, 3]);
  });

  test('what the user does in the settings says nothing about the question behind them', () => {
    const settingsOpen: Action = { type: 'show', view: { kind: 'settings' } };
    expect(fresh(go(three(), SEEN, settingsOpen, TOUCHED))).toEqual([1, 2, 3]);
  });
});

describe('new again', () => {
  const looked = () => go(three(), open(2), SEEN, open(1));

  test('after an update or when it is asked again', () => {
    const state = go(
      looked(),
      load(
        inbox([
          thread(1),
          thread(2, { revision: 2, change: 'Shorter.' }),
          thread(3),
        ]),
      ),
    );
    expect(fresh(state)).toEqual([1, 2, 3]);
  });

  test('also if it is open at that moment', () => {
    const open2 = go(three(), open(2), SEEN);
    const updated = go(
      open2,
      load(inbox([thread(1), thread(2, { revision: 2 }), thread(3)])),
      SEEN,
    );
    expect(fresh(updated)).toEqual([1, 2, 3]);
    expect(fresh(go(updated, TOUCHED))).toEqual([1, 3]);
  });

  test('not because it is blocked', () => {
    expect(
      fresh(
        go(
          looked(),
          load(inbox([thread(2, {}, { blocked: true }), thread(1), thread(3)])),
        ),
      ),
    ).toEqual([1, 3]);
  });
});

describe('Pigeon still knows it', () => {
  test('after an undo: what was answered was looked at', () => {
    const state = go(three(), answer, { type: 'undo', number: 1 });
    expect(state.inbox!.waiting.map(t => t.number)).toEqual([1, 2, 3]);
    expect(fresh(state)).toEqual([2, 3]);
  });

  test('after a restart, and it forgets what is gone for good', () => {
    const damaged: Inbox = {
      ...inbox([thread(1), thread(2, { revision: 2 })], [], [thread(8)]),
      damaged: [{ number: 9, problem: '' }],
    };
    const state = go(
      start(settings, null, { 1: 1, 2: 1, 7: 1, 8: 1, 9: 1 }),
      load(damaged),
    );
    expect(fresh(state)).toEqual([2]);
    expect(state.looked).toEqual({ 1: 1, 2: 1, 8: 1, 9: 1 });
  });

  test("while an answer is on its way the question is in no list, but isn't forgotten", () => {
    const sent = go(three(), answer, load(inbox([thread(2), thread(3)])));
    expect(sent.looked).toEqual({ 1: 1 });
  });
});

test('order, lists and the open question stay as they are, and only the inbox has new ones', () => {
  const before = opened(
    inbox([thread(1), thread(2)], [thread(8)], [thread(9)]),
  );
  const after = go(before, SEEN, TOUCHED);
  expect(after.inbox).toBe(before.inbox);
  expect(after).toMatchObject({
    selected: before.selected,
    filter: before.filter,
    said: before.said,
    focus: before.focus,
  });
  for (const to of ['answered', 'notPickedUp'] as const) {
    const state = go(before, { type: 'filter', to });
    expect(state.inbox![to].some(t => isUnseen(state, t))).toBe(false);
  }
});
