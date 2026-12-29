import { expect, test } from 'vitest';

import { openThread, reduce, shownText, type State } from '../../src/state';
import { columnsFor } from '../../src/texts';
import type { Thread } from '../../src/types.gen';
import { inbox, NOW, opened, option, settings, thread } from './fixtures';

const at = (count: number, width: number, em = 16) =>
  columnsFor(count, width, em);

test('texts stand side by side as long as each is wide enough to be read', () => {
  expect(at(3, 884)).toBe(3);
  expect(at(2, 884)).toBe(2);
  expect(at(3, 710)).toBe(2);
  expect(at(3, 360)).toBe(1);
});

test('as few rows as fit, and those equally full', () => {
  expect(at(5, 884)).toBe(3);
  expect(at(4, 884)).toBe(2);
  expect(at(4, 1300)).toBe(4);
});

test('with larger letters fewer fit beside each other', () => {
  expect(at(3, 884, 32)).toBe(1);
});

test('one at a time: asked again after its answer, it starts with the new recommendation', () => {
  const drafts = {
    options: ['A', 'B', 'C'].map(id => option(id, { text: `Text ${id}` })),
  };
  const asked = (more: Partial<Thread> = {}) => thread(1, more, drafts);
  let state: State = {
    ...opened(inbox([asked(), thread(2)])),
    settings: { ...settings, textsToChoose: 'oneAtATime' },
  };
  state = reduce(state, { type: 'read', number: 1, option: 'B' });
  // An update doesn't take away what one is reading.
  state = reduce(state, {
    type: 'loaded',
    inbox: inbox([asked({ revision: 2 }), thread(2)]),
    now: NOW,
  });
  expect(shownText(state, openThread(state)!)).toBe('B');

  state = reduce(state, { type: 'answer', option: 'C', now: NOW + 5000 });
  const answered = asked({ revision: 2, state: 'answered' });
  state = reduce(state, {
    type: 'loaded',
    inbox: inbox([thread(2)], [], [answered]),
    now: NOW,
  });
  expect(shownText(state, answered)).toBe('C');

  const again = asked({ revision: 3 });
  state = reduce(state, {
    type: 'loaded',
    inbox: inbox([again, thread(2)]),
    now: NOW,
  });
  expect(shownText(state, again)).toBe('A');
});
