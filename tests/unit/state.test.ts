import { describe, expect, test } from 'vitest';

import {
  answerInput,
  looksBack,
  draftOf,
  numbersOf,
  tooSoon,
  lastPart,
  DELIVERED_MS,
  lastSent,
  lostByRestart,
  openThread,
  reduce,
  rowsOf,
  sendRecommended,
  TOO_SOON_MS,
  written,
  type Action,
  type State,
} from '../../src/state';
import type { Thread } from '../../src/types.gen';
import {
  ago,
  inbox,
  NOW,
  opened,
  option,
  settings,
  thread,
  UNDO_MS,
} from './fixtures';

const three = () => opened(inbox([thread(1), thread(2), thread(3)]));

describe('answering', () => {
  test('sends option and note, opens the next question, and can be undone with the note', () => {
    let state = reduce(three(), {
      type: 'select',
      number: 2,
      place: 'question',
    });
    state = reduce(state, { type: 'write', number: 2, note: '  but smaller ' });
    expect(answerInput(state, 'A', NOW)).toEqual({
      number: 2,
      revision: 1,
      option: 'A',
      options: null,
      parts: [],
      note: 'but smaller',
    });

    state = reduce(state, { type: 'answer', option: 'A', now: NOW });
    expect(state.inbox?.waiting.map(t => t.number)).toEqual([1, 3]);
    expect(state.selected).toBe(3);
    expect(state.toasts).toMatchObject([
      { kind: 'sent', text: 'Sent “Use A”' },
    ]);

    const undone = reduce(state, { type: 'undo', number: 2 });
    expect(undone.inbox?.waiting.map(t => t.number)).toEqual([1, 2, 3]);
    expect(undone.selected).toBe(2);
    expect(undone.notes[2]).toBe('but smaller');
  });

  test('undo goes away after its time', () => {
    const state = reduce(three(), { type: 'answer', option: 'A', now: NOW });
    expect(
      reduce(state, { type: 'tick', now: NOW + UNDO_MS - 1 }).toasts,
    ).toHaveLength(1);
    const late = reduce(state, { type: 'tick', now: NOW + UNDO_MS });
    expect(late.toasts).toMatchObject([{ kind: 'delivery', to: null }]);
    expect(lastSent(late)).toBeUndefined();
    expect(reduce(late, { type: 'undo', number: 1 })).toBe(late);
  });

  test('after the last question nothing is open', () => {
    const state = reduce(opened(inbox([thread(1)], [thread(9)])), {
      type: 'answer',
      option: 'A',
      now: NOW,
    });
    expect(state.selected).toBeNull();
  });

  test("only spaces aren't a note", () => {
    const state = opened(inbox([thread(1)]));
    const has = (note: string) =>
      written(reduce(state, { type: 'write', number: 1, note }), thread(1));
    expect([written(state, thread(1)), has(' \n '), has(' hm ')]).toEqual([
      false,
      false,
      true,
    ]);
  });

  test('only spaces are no note', () => {
    const has = (note: string) =>
      written(reduce(three(), { type: 'write', number: 1, note }), thread(1));
    expect([written(three(), thread(1)), has(' \n '), has(' hm ')]).toEqual([
      false,
      false,
      true,
    ]);
  });

  test('nothing is sent without an option or a note, or for a question that is already answered', () => {
    expect(answerInput(three(), null, NOW)).toBeNull();
    const answered = reduce(opened(inbox([], [thread(9)])), {
      type: 'select',
      number: 9,
      place: 'question',
    });
    expect(answerInput(answered, 'A', NOW)).toBeNull();
  });

  test('a refused answer comes back with its note and says so', () => {
    const before = three();
    const sent = reduce(before, { type: 'answer', option: 'A', now: NOW });
    const state = reduce(sent, {
      type: 'refused',
      thread: openThread(before)!,
      note: 'hm',
      error: { kind: 'stale' },
      now: NOW,
    });
    expect(state.selected).toBe(1);
    expect(state.inbox?.waiting.map(t => t.number)).toEqual([1, 2, 3]);
    expect(state.notes[1]).toBe('hm');
    expect(state.said.text).toMatch(/^Not sent/);
    expect(state.toasts).toMatchObject([
      { kind: 'info', tone: 'problem', text: state.said.text },
    ]);
  });
});

describe('several answers in a row', () => {
  const numbers = (state: State) => state.inbox?.waiting.map(t => t.number);
  const answer = (state: State, now = NOW) =>
    reduce(state, { type: 'answer', option: 'A', now });
  const undo = (state: State, number: number) =>
    reduce(state, { type: 'undo', number });

  test('each has its own undo, in any order everything is back at its place', () => {
    const all = opened(inbox([thread(1), thread(2), thread(3), thread(4)]));
    const answered = answer(answer(answer(all)));
    expect(numbers(answered)).toEqual([4]);
    expect(
      answered.toasts.map(t => t.kind === 'sent' && t.thread.number),
    ).toEqual([1, 2, 3]);
    for (const order of [
      [1, 2, 3],
      [3, 2, 1],
      [2, 1, 3],
      [2, 3, 1],
    ]) {
      const back = order.reduce(undo, answered);
      expect(numbers(back)).toEqual([1, 2, 3, 4]);
      expect(back.selected).toBe(order[2]);
      expect(back.toasts).toEqual([]);
    }
  });

  test('the place also survives reading the inbox in between, with a new question in it', () => {
    const answered = answer(answer(three()));
    const loaded = reduce(answered, {
      type: 'loaded',
      inbox: inbox([thread(9, ago(5)), thread(3)]),
      now: NOW,
    });
    expect(numbers(undo(loaded, 2))).toEqual([9, 2, 3]);
    expect(numbers(undo(undo(loaded, 2), 1))).toEqual([9, 1, 2, 3]);
  });

  test("each one's time runs on its own", () => {
    const answered = answer(answer(three(), NOW), NOW + 4000);
    const later = reduce(answered, { type: 'tick', now: NOW + UNDO_MS });
    expect(later.toasts).toMatchObject([
      { kind: 'delivery', thread: { number: 1 } },
      { kind: 'sent', thread: { number: 2 } },
    ]);
  });

  test("a short message doesn't push away an undo, and there is only one at a time", () => {
    let state = reduce(answer(three()), {
      type: 'tell',
      tone: 'info',
      text: 'Copied',
      now: NOW,
    });
    state = reduce(state, {
      type: 'tell',
      tone: 'info',
      text: 'Copied again',
      now: NOW,
    });
    expect(state.toasts.map(t => t.text)).toEqual([
      'Sent “Use A”',
      'Copied again',
    ]);
    expect(new Set(state.toasts.map(t => t.id)).size).toBe(2);
  });

  test('a closed one is out of the way but can still be taken back, a message is simply gone', () => {
    let state = reduce(answer(answer(three())), {
      type: 'tell',
      tone: 'info',
      text: 'Copied',
      now: NOW,
    });
    const [, second, message] = state.toasts;
    state = reduce(state, { type: 'closeToast', id: message!.id });
    expect(state.toasts).toHaveLength(2);
    state = reduce(state, { type: 'closeToast', id: second!.id });
    expect(state.toasts).toMatchObject([
      { thread: { number: 1 } },
      { thread: { number: 2 }, closed: true },
    ]);
    // Cmd + Z means the last answer, not the last one that is still shown.
    expect(lastSent(state)?.thread.number).toBe(2);
    expect(numbers(undo(state, 2))).toEqual([2, 3]);
    expect(
      reduce(state, { type: 'tick', now: NOW + UNDO_MS }).toasts,
    ).toMatchObject([{ kind: 'delivery', thread: { number: 1 } }]);
  });

  test('an undo that comes too late says so and takes the question away again', () => {
    const back = undo(answer(three()), 1);
    const state = reduce(back, { type: 'tooLate', number: 1, now: NOW });
    expect(numbers(state)).toEqual([2, 3]);
    expect(state.selected).toBe(2);
    expect(state.toasts).toMatchObject([
      {
        kind: 'info',
        tone: 'problem',
        text: 'Too late to undo, the answer is already on its way',
      },
    ]);
    expect(state.said.text).toMatch(/^Too late to undo/);
  });
});

test('the focus stays in the place where the keys were pressed, and an answer moves it to the question', () => {
  const stepped = reduce(three(), { type: 'step', by: 1, place: 'list' });
  expect(stepped).toMatchObject({ selected: 2, focus: { place: 'list' } });
  const answered = reduce(stepped, { type: 'answer', option: 'A', now: NOW });
  expect(answered.focus).toEqual({
    place: 'question',
    count: stepped.focus.count + 1,
  });
});

describe('the order of the inbox', () => {
  const shown = (state: State) => rowsOf(state).map(t => t.number);
  const again: Partial<Thread> = {
    revision: 2,
    history: [
      { from: 'session', at: ago(90).askedAt, text: 'Before', media: [] },
    ],
  };
  /** 5 waits longest, 1 was asked again just now, 4 and 2 are blocked, 3 came at the same moment as 2. */
  const mixed = () => [
    thread(4, ago(10), { blocked: true }),
    thread(3, ago(20)),
    thread(2, ago(20), { blocked: true }),
    thread(1, { ...ago(1), ...again }),
    thread(5, ago(60)),
  ];

  test('the longest waiting is on top, blocked or asked again or not, and at the same moment the number decides', () => {
    const state = opened(inbox(mixed()));
    expect(shown(state)).toEqual([5, 2, 3, 4, 1]);
    expect(state.selected).toBe(5);
  });

  test('the time decides, not how it is written', () => {
    const state = opened(
      inbox([
        thread(1, { askedAt: '2026-12-26T11:00:00.5Z' }),
        thread(2, { askedAt: '2026-12-26T11:00:00Z' }),
      ]),
    );
    expect(shown(state)).toEqual([2, 1]);
  });

  test('the next question, the arrows and an undo go by it too', () => {
    const second = reduce(opened(inbox(mixed())), {
      type: 'step',
      by: 1,
      place: 'question',
    });
    expect(second.selected).toBe(2);
    const answered = reduce(second, { type: 'answer', option: 'A', now: NOW });
    expect(answered.selected).toBe(3);
    const loaded = reduce(answered, {
      type: 'loaded',
      inbox: inbox([
        ...mixed().filter(t => t.number !== 2),
        thread(6, {}, { blocked: true }),
      ]),
      now: NOW,
    });
    expect(shown(loaded)).toEqual([5, 3, 4, 1, 6]);
    expect(shown(reduce(loaded, { type: 'undo', number: 2 }))).toEqual([
      5, 2, 3, 4, 1, 6,
    ]);
  });

  test('with blocked first: then asked again, then the longest waiting, also after an undo', () => {
    const blockedFirst: Action = {
      type: 'settings',
      settings: { ...settings, inboxOrder: 'blockedFirst' },
    };
    const before = reduce(
      reduce(opened(inbox(mixed())), {
        type: 'select',
        number: 3,
        place: 'question',
      }),
      { type: 'write', number: 3, note: 'half' },
    );
    const state = reduce(before, blockedFirst);
    expect(shown(state)).toEqual([2, 4, 1, 5, 3]);
    expect(state).toEqual({
      ...before,
      settings: state.settings,
      inbox: { ...before.inbox, waiting: state.inbox!.waiting },
    });
    expect(shown(reduce(state, { type: 'settings', settings }))).toEqual([
      5, 2, 3, 4, 1,
    ]);

    // Changed while an answer can still be taken back.
    const answered = reduce(
      reduce(opened(inbox(mixed())), {
        type: 'select',
        number: 4,
        place: 'question',
      }),
      { type: 'answer', option: 'A', now: NOW },
    );
    expect(answered.selected).toBe(1);
    const changed = reduce(answered, blockedFirst);
    expect(shown(changed)).toEqual([2, 1, 5, 3]);
    expect(changed.selected).toBe(1);
    expect(shown(reduce(changed, { type: 'undo', number: 4 }))).toEqual([
      2, 4, 1, 5, 3,
    ]);
    expect(
      shown(
        reduce(changed, { type: 'loaded', inbox: inbox(mixed()), now: NOW }),
      ),
    ).toEqual([2, 4, 1, 5, 3]);
  });

  test('another setting leaves the list alone', () => {
    const before = opened(inbox(mixed()));
    expect(
      reduce(before, {
        type: 'settings',
        settings: { ...settings, sidebarOpen: false },
      }).inbox,
    ).toBe(before.inbox);
  });
});

describe('the three lists', () => {
  const full = () =>
    opened(inbox([thread(1), thread(2)], [thread(9)], [thread(7), thread(6)]));
  const shown = (state: State) => rowsOf(state).map(t => t.number);
  const show = (state: State, to: State['filter']) =>
    reduce(state, { type: 'filter', to });

  test('numbers and arrows go through the one that is shown', () => {
    const state = full();
    expect(shown(state)).toEqual([1, 2]);
    expect(shown(show(state, 'notPickedUp'))).toEqual([9]);
    let old = show(state, 'answered');
    expect(numbersOf(old)).toEqual([7, 6]);
    for (const expected of [7, 6, 6]) {
      old = reduce(old, { type: 'step', by: 1, place: 'question' });
      expect(old.selected).toBe(expected);
    }
  });

  test('looking around leaves the open question alone, and the inbox comes back with it', () => {
    const second = reduce(full(), {
      type: 'select',
      number: 2,
      place: 'question',
    });
    const looking = show(second, 'answered');
    expect(looking.selected).toBe(2);
    expect(answerInput(looking, 'A', NOW)).toMatchObject({ number: 2 });
    const old = reduce(looking, { type: 'select', number: 6, place: 'list' });
    expect(answerInput(old, 'A', NOW)).toBeNull();
    expect(show(old, 'notPickedUp').selected).toBe(6);
    expect(show(show(old, 'notPickedUp'), 'waiting').selected).toBe(2);
    // It was taken back meanwhile.
    const later = reduce(old, {
      type: 'loaded',
      inbox: inbox([thread(1)], [], [thread(6)]),
      now: NOW,
    });
    expect(later.selected).toBe(6);
    expect(show(later, 'waiting').selected).toBe(1);
  });

  test('an answer that is taken back is only in the inbox again', () => {
    const sent = reduce(full(), { type: 'answer', option: 'A', now: NOW });
    const loaded = reduce(sent, {
      type: 'loaded',
      inbox: inbox(
        [thread(2)],
        [],
        [thread(1, { state: 'answered' }), thread(7)],
      ),
      now: NOW,
    });
    const back = reduce(loaded, { type: 'undo', number: 1 });
    expect(back.inbox?.waiting.map(t => t.number)).toEqual([1, 2]);
    expect(back.inbox?.answered.map(t => t.number)).toEqual([7]);
  });

  test('a question that is asked again is announced as new, not as changed', () => {
    const state = reduce(full(), {
      type: 'loaded',
      inbox: inbox(
        [thread(1), thread(2), thread(7, { revision: 2 })],
        [],
        [thread(6)],
      ),
      now: NOW,
    });
    expect(state.said.text).toContain('New question from Session 7');
    expect(state.changedAt).toEqual({});
  });

  test('an old question that is deleted while one looks at it says so', () => {
    const old = reduce(show(full(), 'answered'), {
      type: 'select',
      number: 6,
      place: 'question',
    });
    const state = reduce(old, {
      type: 'loaded',
      inbox: inbox([thread(1), thread(2)], [thread(9)], [thread(7)]),
      now: NOW,
    });
    expect(state.selected).toBe(1);
    expect(state.toasts).toMatchObject([
      { kind: 'info', tone: 'info', text: 'P6 was old and is deleted now' },
    ]);
    // One that isn't open goes without a word.
    expect(
      reduce(full(), {
        type: 'loaded',
        inbox: inbox([thread(1), thread(2)], [thread(9)], [thread(7)]),
        now: NOW,
      }).toasts,
    ).toEqual([]);
  });

  test.each([true, false])(
    'late pickup stays open and credits only the verified asker (%s)',
    reachedAsker => {
      const stuck = reduce(show(full(), 'notPickedUp'), {
        type: 'select',
        number: 9,
        place: 'question',
      });
      const state = reduce(stuck, {
        type: 'loaded',
        inbox: inbox(
          [thread(1), thread(2)],
          [],
          [thread(9, { state: 'done', reachedAsker }), thread(7)],
        ),
        now: NOW,
      });
      expect(state.selected).toBe(9);
      expect(state.toasts).toMatchObject([
        {
          kind: 'info',
          tone: 'good',
          text: reachedAsker
            ? 'Session 9 picked up your answer'
            : 'Answer picked up',
        },
      ]);
    },
  );
});

describe('an answer is delivered', () => {
  const answered = () =>
    reduce(three(), { type: 'answer', option: 'A', now: NOW });
  const late = () => reduce(answered(), { type: 'tick', now: NOW + UNDO_MS });
  const read = (state: State, taken: Thread[], now = NOW + UNDO_MS + 300) =>
    reduce(state, {
      type: 'loaded',
      inbox: inbox([thread(2), thread(3)], [], taken),
      now,
    });
  const done = (more: Partial<Thread> = {}) =>
    thread(1, { state: 'done', reachedAsker: true, ...more });

  test('it says so once the session has it, then goes', () => {
    const state = read(late(), [done()]);
    expect(state.toasts).toMatchObject([
      { id: answered().toasts[0]!.id, kind: 'delivery', to: 'asker' },
    ]);
    expect(state.said.text).toBe('Delivered to Session 1.');
    const at = NOW + UNDO_MS + 300 + DELIVERED_MS;
    expect(reduce(state, { type: 'tick', now: at - 1 }).toasts).toHaveLength(1);
    expect(reduce(state, { type: 'tick', now: at }).toasts).toEqual([]);
    // Reading the inbox again neither says it twice nor keeps it longer.
    const again = read(state, [done()], at - 1);
    expect([again.toasts, again.said]).toEqual([state.toasts, state.said]);
  });

  test('also if Pigeon hears of it before the time for undo is over here', () => {
    expect(read(answered(), [done()]).toasts).toMatchObject([
      { kind: 'delivery', to: 'asker' },
    ]);
  });

  test('a session is only named if it took the answer itself', () => {
    const state = read(late(), [done({ reachedAsker: false })]);
    expect(state.toasts).toMatchObject([{ to: 'other' }]);
    expect(state.said.text).toBe('Delivered.');
  });

  test('keeps the hourglass until pickup or dismissal, even after the answer moves to Unclaimed', () => {
    const state = read(late(), [done({ state: 'delivered' })]);
    expect(state.toasts).toMatchObject([{ to: null }]);
    const overdue = reduce(state, {
      type: 'loaded',
      inbox: inbox([thread(2), thread(3)], [done({ state: 'delivered' })]),
      now: NOW + 60_000,
    });
    expect(
      reduce(overdue, { type: 'tick', now: NOW + 90_000 }).toasts,
    ).toMatchObject([{ to: null }]);
    expect(read(overdue, [done()]).toasts).toMatchObject([{ to: 'asker' }]);
    expect(read(overdue, []).toasts).toEqual([]);
    const closed = reduce(overdue, {
      type: 'closeToast',
      id: overdue.toasts[0]!.id,
    });
    expect(read(closed, [done()]).toasts).toEqual([]);
  });

  test("an earlier answer in the same thread doesn't count", () => {
    expect(read(late(), [done({ revision: 0 })]).toasts).toMatchObject([
      { to: null },
    ]);
  });

  test('one that was closed stays closed', () => {
    const closed = reduce(answered(), {
      type: 'closeToast',
      id: answered().toasts[0]!.id,
    });
    expect(read(closed, [done()]).toasts).toEqual([]);
  });

  test('several at once are said in one sentence, a new question is said instead', () => {
    const two = reduce(
      reduce(answered(), { type: 'answer', option: 'A', now: NOW }),
      { type: 'tick', now: NOW + UNDO_MS },
    );
    const taken = [done(), thread(2, { state: 'done', reachedAsker: true })];
    const load = (waiting: Thread[]) =>
      reduce(two, {
        type: 'loaded',
        inbox: inbox(waiting, [], taken),
        now: NOW + UNDO_MS,
      });
    expect(load([thread(3)]).said.text).toBe('2 answers delivered.');
    expect(load([thread(3), thread(4)]).said.text).toContain('New question');
  });
});

describe('when the inbox changes', () => {
  test('an update of the open question closes the confirmation and holds back a click for a moment', () => {
    const asking = reduce(three(), {
      type: 'show',
      view: { kind: 'confirm', option: 'A' },
    });
    const state = reduce(asking, {
      type: 'loaded',
      inbox: inbox([
        thread(1, { revision: 2, change: 'B is shorter.' }),
        thread(2),
      ]),
      now: NOW,
    });
    expect(state.view.kind).toBe('question');
    expect(state.said.text).toContain('B is shorter.');
    expect(answerInput(state, 'A', NOW + TOO_SOON_MS - 1)).toBeNull();
    expect(answerInput(state, 'A', NOW + TOO_SOON_MS)).toMatchObject({
      revision: 2,
    });
  });

  test('an update of another question leaves the open one alone', () => {
    const full = reduce(three(), {
      type: 'show',
      view: { kind: 'full', shot: 0, from: 'question' },
    });
    const state = reduce(full, {
      type: 'loaded',
      inbox: inbox([
        thread(1),
        thread(2, { revision: 2, change: 'x' }),
        thread(3),
      ]),
      now: NOW,
    });
    expect(state.view.kind).toBe('full');
  });

  test('a withdrawn question gives way to the next one', () => {
    const open = reduce(three(), {
      type: 'select',
      number: 2,
      place: 'question',
    });
    const state = reduce(open, {
      type: 'loaded',
      inbox: inbox([thread(1), thread(3)]),
      now: NOW,
    });
    expect(state.selected).toBe(3);
    expect(state.toasts[0]?.text).toBe('Session 2 took its question back');
  });

  test('a new question is announced without taking the focus or the open question', () => {
    const before = three();
    const state = reduce(before, {
      type: 'loaded',
      inbox: inbox([thread(4), thread(1), thread(2), thread(3)]),
      now: NOW,
    });
    expect(state.selected).toBe(1);
    expect(state.focus).toBe(before.focus);
    expect(state.said.text).toBe(
      'New question from Session 4 · Test: Question 4?',
    );
  });
});

test('the arrows stop at the ends', () => {
  const state = opened(inbox([thread(1)], [thread(9)]));
  expect(reduce(state, { type: 'step', by: -1, place: 'question' })).toBe(
    state,
  );
  expect(reduce(state, { type: 'step', by: 1, place: 'question' })).toBe(state);
});

describe('more than one choice', () => {
  const act = (state: State, ...actions: Action[]) =>
    actions.reduce(reduce, state);
  const three = [option('A'), option('B'), option('C')];
  const several = () =>
    opened(
      inbox([
        thread(
          1,
          {},
          {
            several: true,
            options: three,
            recommend: {
              option: null,
              options: ['A', 'B'],
              short: '',
              reason: '',
            },
          },
        ),
        thread(2),
      ]),
    );
  const parts = () =>
    opened(
      inbox([
        thread(
          1,
          {},
          {
            options: [],
            recommend: null,
            parts: ['Start?', 'Length?'].map(title => ({
              title,
              context: null,
              options: three,
              recommend: { option: 'A', options: [], short: '', reason: '' },
            })),
          },
        ),
        thread(2),
      ]),
    );

  test('ticks begin with the recommendation, keep the order of the options, and come back with an undo', () => {
    let state = act(
      several(),
      { type: 'toggle', option: 'C' },
      { type: 'toggle', option: 'A' },
    );
    expect(answerInput(state, null, NOW)).toMatchObject({
      option: null,
      options: ['B', 'C'],
    });
    state = reduce(state, { type: 'answer', option: null, now: NOW });
    expect(state.toasts).toMatchObject([{ text: 'Sent 2 of 3' }]);
    expect(
      answerInput(reduce(state, { type: 'undo', number: 1 }), null, NOW),
    ).toMatchObject({ options: ['B', 'C'] });
  });

  test('ticking none of them is an answer too', () => {
    const state = act(
      several(),
      { type: 'toggle', option: 'A' },
      { type: 'toggle', option: 'B' },
      { type: 'answer', option: null, now: NOW },
    );
    expect(state.toasts).toMatchObject([{ text: 'Sent “None of them”' }]);
  });

  const violet = (state: State) => {
    const open = openThread(state)!;
    return sendRecommended(open.question, draftOf(state, open));
  };
  const advising = (options: string[] | null) =>
    opened(
      inbox([
        thread(
          1,
          {},
          {
            several: true,
            options: three,
            recommend: options && {
              option: null,
              options,
              short: '',
              reason: '',
            },
          },
        ),
      ]),
    );

  test('the button that sends several is violet only while the ticks are the recommended ones', () => {
    const tick: Action = { type: 'toggle', option: 'C' };
    expect(violet(advising(null))).toBe(false);
    expect(violet(act(advising(null), tick))).toBe(false);
    expect(violet(advising(['B', 'A']))).toBe(true);
    expect(violet(act(advising(['A', 'B']), tick))).toBe(false);
    expect(violet(act(advising(['A', 'B']), tick, tick))).toBe(true);
    const less: Action = { type: 'toggle', option: 'A' };
    expect(violet(act(advising(['A', 'B']), less))).toBe(false);
    expect(violet(advising([]))).toBe(true);
    expect(violet(act(advising([]), tick))).toBe(false);
  });

  test('the button that sends all parts is violet only if each has its recommended answer', () => {
    const answer = (option: string): Action => ({ type: 'answerPart', option });
    expect(violet(act(parts(), answer('A'), answer('A')))).toBe(true);
    expect(violet(act(parts(), answer('A'), answer('B')))).toBe(false);
    const own = act(
      parts(),
      answer('A'),
      { type: 'write', number: 1, note: 'half' },
      { type: 'answerPart', option: null },
    );
    expect(violet(own)).toBe(false);
  });

  test('parts go out only when all have an answer, each with an option or own words', () => {
    let state = act(parts(), { type: 'answerPart', option: 'B' });
    expect(answerInput(state, null, NOW)).toBeNull();
    expect(reduce(state, { type: 'answerPart', option: null })).toBe(state);
    state = act(
      state,
      { type: 'write', number: 1, note: ' half ' },
      { type: 'answerPart', option: null },
      { type: 'write', number: 1, note: 'no hurry' },
    );
    expect(answerInput(state, null, NOW)).toEqual({
      number: 1,
      revision: 1,
      option: null,
      options: null,
      note: 'no hurry',
      parts: [
        { option: 'B', note: null },
        { option: null, note: 'half' },
      ],
    });
    state = reduce(state, { type: 'answer', option: null, now: NOW });
    expect(state.toasts).toMatchObject([{ text: 'Sent 2 answers' }]);
    expect(lastPart(reduce(state, { type: 'undo', number: 1 }))).toBe(1);
  });

  test('a part can be taken back or changed, the others stay', () => {
    let state = act(
      parts(),
      { type: 'answerPart', option: 'B' },
      { type: 'answerPart', option: 'C' },
      { type: 'undoPart' },
    );
    expect(draftOf(state, openThread(state)!)).toMatchObject({
      open: 1,
      parts: [{ option: 'B' }, null],
    });
    state = act(
      state,
      { type: 'answerPart', option: 'A' },
      { type: 'openPart', part: 0 },
      { type: 'answerPart', option: 'A' },
    );
    expect(draftOf(state, openThread(state)!)).toMatchObject({
      open: 2,
      parts: [{ option: 'A' }, { option: 'A' }],
    });
  });

  test('revisions keep completed and unfinished comments apart from new answers', () => {
    const state = act(
      parts(),
      { type: 'write', number: 1, note: '明日' },
      { type: 'answerPart', option: 'B' },
      { type: 'write', number: 1, note: 'half' },
    );
    const updated = act(
      state,
      ...[2, 3].map((revision): Action => ({
        type: 'loaded',
        inbox: inbox([thread(1, { revision })]),
        now: NOW,
      })),
    );
    expect(updated.drafts[1]?.previous).toEqual([
      { title: 'Start?', note: '明日' },
      { title: 'Length?', note: 'half' },
    ]);
    expect(answerInput(updated, 'A', NOW + TOO_SOON_MS)).toMatchObject({
      note: null,
      parts: [],
    });
  });

  test('a general note never becomes the first part’s answer after a revision', () => {
    const original = opened(inbox([thread(1)]));
    const updated = { ...openThread(parts())!, revision: 2 };
    const state = act(
      original,
      { type: 'write', number: 1, note: 'Looks good' },
      { type: 'loaded', inbox: inbox([updated]), now: NOW },
    );
    expect(state.notes[1]).toBeUndefined();
    expect(state.drafts[1]?.previous).toEqual([
      { title: 'Question 1?', note: 'Looks good' },
    ]);
  });

  test('an update may bring other options, so what was chosen is gone', () => {
    const state = act(parts(), { type: 'answerPart', option: 'B' });
    const updated = state.inbox!.waiting.map(t =>
      t.number === 1 ? { ...t, revision: 2 } : t,
    );
    expect(
      lastPart(
        reduce(state, { type: 'loaded', inbox: inbox(updated), now: NOW }),
      ),
    ).toBeNull();
  });

  test('changing a text needs words, and words alone mean change it', () => {
    const state = opened(
      inbox([thread(1, {}, { options: [option('yes'), option('change')] })]),
    );
    expect(answerInput(state, 'change', NOW)).toBeNull();
    expect(
      answerInput(
        reduce(state, { type: 'write', number: 1, note: 'nicer' }),
        null,
        NOW,
      ),
    ).toMatchObject({ option: 'change', note: 'nicer' });
  });
});

describe('Pigeon opens another question by itself', () => {
  const early = NOW + TOO_SOON_MS - 1;
  const load = (state: State, ...numbers: number[]) =>
    reduce(state, {
      type: 'loaded',
      inbox: inbox(numbers.map(n => thread(n))),
      now: NOW,
    });

  test("a key for the one before doesn't answer it", () => {
    const state = load(three(), 2, 3);
    expect(state.selected).toBe(2);
    expect(answerInput(state, 'A', early)).toBeNull();
    expect(answerInput(state, 'A', NOW + TOO_SOON_MS)).toMatchObject({
      number: 2,
    });
  });

  test('the same when one arrives in the empty inbox, comes back refused, or an undo was too late', () => {
    const answered = reduce(three(), { type: 'answer', option: 'A', now: NOW });
    const refused = reduce(answered, {
      type: 'refused',
      thread: thread(1),
      note: '',
      error: { kind: 'io', message: '' },
      now: NOW,
    });
    const late = reduce(reduce(answered, { type: 'undo', number: 1 }), {
      type: 'tooLate',
      number: 1,
      now: NOW,
    });
    for (const state of [load(opened(inbox([])), 1), refused, late])
      expect(tooSoon(state, early)).toBe(true);
  });

  test("after one's own answer, undo or step every key counts at once", () => {
    const answered = reduce(three(), { type: 'answer', option: 'A', now: NOW });
    const undone = reduce(answered, { type: 'undo', number: 1 });
    const stepped = reduce(load(three(), 2, 3), {
      type: 'step',
      by: 1,
      place: 'question',
    });
    for (const state of [
      answered,
      load(answered, 2, 3),
      undone,
      stepped,
      three(),
    ])
      expect(tooSoon(state, NOW)).toBe(false);
  });
});

test("while Cmd is held the numbers stay with their questions, only one's own answer moves them", () => {
  const held = reduce(three(), { type: 'hold', on: true });
  const loaded = reduce(held, {
    type: 'loaded',
    inbox: inbox([thread(9, ago(5)), thread(1), thread(3)]),
    now: NOW,
  });
  expect(numbersOf(loaded)).toEqual([1, 2, 3]);
  expect(numbersOf(reduce(loaded, { type: 'hold', on: false }))).toEqual([
    9, 1, 3,
  ]);
  expect(
    numbersOf(reduce(held, { type: 'answer', option: 'A', now: NOW })),
  ).toEqual([2, 3]);
});

describe('what a restart would take away', () => {
  test('nothing, if nothing was begun', () => {
    expect(lostByRestart(three())).toEqual([]);
    expect(
      lostByRestart(reduce(three(), { type: 'write', number: 1, note: '  ' })),
    ).toEqual([]);
  });

  test('what is written or chosen but not sent, in any question', () => {
    const one = reduce(three(), {
      type: 'write',
      number: 2,
      note: 'but smaller',
    });
    expect(lostByRestart(one)).toEqual([
      "What you wrote or chose for “Question 2?” isn't sent yet and will be lost.",
    ]);
    expect(
      lostByRestart(reduce(one, { type: 'write', number: 3, note: 'no' }))[0],
    ).toContain('for 2 questions');

    const several = opened(
      inbox([
        thread(
          1,
          {},
          {
            several: true,
            recommend: { option: null, options: ['A'], short: '', reason: '' },
          },
        ),
      ]),
    );
    expect(lostByRestart(several)).toEqual([]);
    expect(
      lostByRestart(reduce(several, { type: 'toggle', option: 'B' })),
    ).toHaveLength(1);
  });

  test('the chance to undo, as long as there is one', () => {
    const sent = reduce(three(), { type: 'answer', option: 'A', now: NOW });
    expect(lostByRestart(sent)).toEqual([
      "Your last answer goes out as usual, but you can't take it back any more.",
    ]);
    expect(
      lostByRestart(reduce(sent, { type: 'tick', now: NOW + UNDO_MS })),
    ).toEqual([]);
  });
});

describe('looking back', () => {
  const before = {
    question: thread(1).question,
    askedAt: ago(90).askedAt,
    answer: {
      revision: 1,
      option: 'A',
      options: null,
      parts: [],
      note: null,
      at: ago(80).askedAt,
      deliverAt: ago(80).askedAt,
    },
  };
  const back = (question: Partial<Thread['question']> = {}) =>
    reduce(
      opened(
        inbox([
          thread(1, { revision: 2, rounds: [before] }, question),
          thread(2),
        ]),
      ),
      { type: 'lookBack', on: true },
    );

  test('nothing can be answered, opened or confirmed until one is back', () => {
    const actions: Action[] = [
      { type: 'answer', option: 'A', now: NOW },
      { type: 'show', view: { kind: 'full', shot: 0, from: 'question' } },
      { type: 'show', view: { kind: 'confirm', option: 'A' } },
    ];
    const state = back();
    for (const action of actions) expect(reduce(state, action)).toBe(state);
    expect(answerInput(state, 'A', NOW)).toBeNull();
    expect(
      answerInput(reduce(state, { type: 'lookBack', on: false }), 'A', NOW),
    ).not.toBeNull();
  });

  test('no tick and no part either', () => {
    const several = back({ several: true });
    expect(reduce(several, { type: 'toggle', option: 'A' })).toBe(several);
    const parts = back({
      options: [],
      parts: [
        {
          title: 'One?',
          context: null,
          options: [option('A')],
          recommend: { option: 'A', options: [], short: '', reason: '' },
        },
      ],
    });
    expect(reduce(parts, { type: 'answerPart', option: 'A' })).toBe(parts);
    const half = reduce(
      reduce(reduce(parts, { type: 'lookBack', on: false }), {
        type: 'answerPart',
        option: 'A',
      }),
      { type: 'lookBack', on: true },
    );
    expect(reduce(half, { type: 'undoPart' })).toBe(half);
  });

  test('it ends when another question opens, and a question asked once has nothing to look back at', () => {
    const state = back();
    expect(looksBack(state)).toBe(true);
    const other = reduce(state, {
      type: 'select',
      number: 2,
      place: 'question',
    });
    expect(looksBack(other)).toBe(false);
    expect(looksBack(reduce(other, { type: 'lookBack', on: true }))).toBe(
      false,
    );
    expect(
      looksBack(
        reduce(other, { type: 'select', number: 1, place: 'question' }),
      ),
    ).toBe(false);
  });
});
