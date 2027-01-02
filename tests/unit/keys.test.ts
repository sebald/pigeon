import { describe, expect, test } from 'vitest';

import {
  caps,
  commandFor,
  KEYS,
  optionAriaKeys,
  optionCaps,
  optionWhere,
  saysLetter,
  sheet,
  whereOf,
  type Context,
  type KeySettings,
  type Press,
  type Where,
} from '../../src/keys';
import { option } from './fixtures';

const press = (key: string, more: Partial<Press> = {}): Press => ({
  key,
  code: '',
  metaKey: false,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  repeat: false,
  isComposing: false,
  keyCode: 0,
  ...more,
});
const cmd = (key: string, more: Partial<Press> = {}) =>
  press(key, { metaKey: true, ...more });
const context = (more: Partial<Context> = {}): Context => ({
  where: 'question',
  settings: ON,
  focused: null,
  options: ['today', 'A', 'yes', 'no', 'comments', 'show'].map(id =>
    option(id),
  ),
  ...more,
});
const ON: KeySettings = { letterKeys: true, acceptWith: 'commandReturn' };
const NO_LETTERS: KeySettings = { ...ON, letterKeys: false };
const RETURN: KeySettings = { ...ON, acceptWith: 'return' };
const everywhere: Where[] = [
  'list',
  'question',
  'note',
  'full',
  'confirm',
  'keys',
  'settings',
];

test('every option has its letter, also with caps lock, from the list and the question', () => {
  const letters = {
    t: 'today',
    a: 'A',
    y: 'yes',
    x: 'no',
    c: 'comments',
    s: 'show',
    A: 'A',
  };
  for (const [key, id] of Object.entries(letters)) {
    expect(commandFor(press(key), context())).toEqual({ option: id });
    expect(commandFor(press(key), context({ where: 'list' }))).toEqual({
      option: id,
    });
  }
  expect(commandFor(press('b'), context())).toBeNull();
});

describe('letters do nothing', () => {
  test.each([
    ['while typing', press('a'), context({ where: 'note' })],
    [
      'while typing (?)',
      press('?', { shiftKey: true }),
      context({ where: 'note' }),
    ],
    ['with Cmd', cmd('a'), context()],
    ['with Ctrl', press('n', { ctrlKey: true }), context()],
    ['Z without Cmd', press('z'), context()],
    ['with Shift', press('N', { shiftKey: true }), context()],
    ['when turned off', press('a'), context({ settings: NO_LETTERS })],
    ['when turned off (note)', press('n'), context({ settings: NO_LETTERS })],
    [
      'when turned off (?)',
      press('?', { shiftKey: true }),
      context({ settings: NO_LETTERS }),
    ],
    ['in the confirmation', press('a'), context({ where: 'confirm' })],
    ['on the key sheet', press('a'), context({ where: 'keys' })],
  ])('%s', (_, key, where) => expect(commandFor(key, where)).toBeNull());
});

describe('Return', () => {
  test('alone never answers', () => {
    expect(commandFor(press('Enter'), context())).toBeNull();
    expect(commandFor(press('Enter'), context({ where: 'list' }))).toBeNull();
    expect(commandFor(press('Enter'), context({ where: 'full' }))).toBeNull();
  });
  test('with Cmd takes the recommendation, also from a focused button, but not over and over while held', () => {
    for (const where of ['list', 'question', 'full'] as const)
      expect(commandFor(cmd('Enter'), context({ where }))).toBe('take');
    expect(commandFor(cmd('Enter'), context({ focused: 'control' }))).toBe(
      'take',
    );
    expect(commandFor(cmd('Enter', { repeat: true }), context())).toBe(
      'nothing',
    );
  });
  test("held on a button doesn't press it again and again", () => {
    expect(
      commandFor(
        press('Enter', { repeat: true }),
        context({ focused: 'control' }),
      ),
    ).toBe('nothing');
    expect(
      commandFor(
        press('Enter', { repeat: true }),
        context({ where: 'confirm', focused: 'control' }),
      ),
    ).toBe('nothing');
  });
  test('in the note field sends, with or without Cmd and whatever takes the recommendation, but not while held', () => {
    for (const settings of [ON, RETURN]) {
      const note = context({ where: 'note', settings });
      expect(commandFor(press('Enter'), note)).toBe('write');
      expect(commandFor(cmd('Enter'), note)).toBe('send');
      expect(commandFor(press('Enter', { repeat: true }), note)).toBe(
        'nothing',
      );
      expect(caps('write', settings)).toEqual(['↵']);
    }
  });
  test('in the note field makes a new line with Shift or Option, also while held', () => {
    for (const repeat of [false, true]) {
      expect(
        commandFor(
          press('Enter', { shiftKey: true, repeat }),
          context({ where: 'note' }),
        ),
      ).toBe('newLine');
      expect(
        commandFor(
          press('Enter', { altKey: true, repeat }),
          context({ where: 'note' }),
        ),
      ).toBe('insertLine');
    }
  });
  test('that confirms a word of an input method sends nothing, also in WebKit, where only the key code says so', () => {
    for (const more of [{ isComposing: true }, { keyCode: 229 }]) {
      expect(
        commandFor(press('Enter', more), context({ where: 'note' })),
      ).toBeNull();
      expect(
        commandFor(cmd('Enter', more), context({ where: 'note' })),
      ).toBeNull();
    }
  });
  test('answers the confirmation only with Cmd and Shift', () => {
    for (const focused of ['confirm', 'control', null] as const) {
      const asking = context({ where: 'confirm', focused });
      // Says what else has to be held.
      expect(commandFor(cmd('Enter'), asking)).toEqual({ missing: ['⇧'] });
      expect(commandFor(press('Enter', { shiftKey: true }), asking)).toEqual({
        missing: ['⌘'],
      });
      expect(commandFor(cmd('Enter', { repeat: true }), asking)).toBe(
        'nothing',
      );
      expect(commandFor(cmd('Enter', { shiftKey: true }), asking)).toBe(
        'confirm',
      );
      expect(
        commandFor(cmd('Enter', { shiftKey: true, repeat: true }), asking),
      ).toBe('nothing');
    }
    expect(
      commandFor(
        press('Enter'),
        context({ where: 'confirm', focused: 'confirm' }),
      ),
    ).toEqual({ missing: ['⌘', '⇧'] });
    expect(
      commandFor(
        press('Enter'),
        context({ where: 'confirm', focused: 'control' }),
      ),
    ).toBeNull(); // Cancel
  });
});

describe('Cmd and a number', () => {
  test('opens that question from everywhere', () => {
    for (const where of everywhere)
      expect(commandFor(cmd('3'), context({ where }))).toEqual({ go: 3 });
  });
  test('also where the digits need Shift (French), and on the number pad', () => {
    expect(commandFor(cmd('&', { code: 'Digit1' }), context())).toEqual({
      go: 1,
    });
    expect(commandFor(cmd('2', { code: 'Numpad2' }), context())).toEqual({
      go: 2,
    });
  });
  test('leaves ⌘ + and ⌘ − to the menu, also where they are on a digit (Czech, French PC)', () => {
    for (const where of everywhere) {
      for (const [key, code] of [
        ['+', 'Digit1'],
        ['-', 'Digit6'],
      ] as const)
        expect(commandFor(cmd(key, { code }), context({ where }))).toBeNull();
    }
  });
  test('0 goes to the next list, also where the digits need Shift, but not in a dialog', () => {
    expect(commandFor(cmd('0', { code: 'Digit0' }), context())).toBe('filter');
    expect(commandFor(cmd('à', { code: 'Digit0' }), context())).toBe('filter');
    expect(
      commandFor(cmd('0', { code: 'Digit0' }), context({ where: 'confirm' })),
    ).toBeNull();
  });
  test('not without Cmd', () => {
    expect(commandFor(press('1', { code: 'Digit1' }), context())).toBeNull();
  });
});

test("Ctrl works wherever Cmd does, both together don't", () => {
  for (const key of ['Enter', 'b', ',', '4']) {
    const with_ = commandFor(cmd(key), context());
    expect(with_).not.toBeNull();
    expect(commandFor(press(key, { ctrlKey: true }), context())).toEqual(with_);
    expect(commandFor(cmd(key, { ctrlKey: true }), context())).toBeNull();
  }
});

describe('the two places', () => {
  test('Cmd and an arrow goes between them and through the questions', () => {
    for (const where of ['list', 'question'] as const) {
      expect(
        commandFor(cmd('ArrowLeft'), context({ where, focused: 'control' })),
      ).toBe('toList');
      expect(
        commandFor(cmd('ArrowRight'), context({ where, focused: 'control' })),
      ).toBe('toQuestion');
      expect(commandFor(cmd('ArrowUp'), context({ where }))).toBe('previous');
      expect(
        commandFor(cmd('ArrowDown', { repeat: true }), context({ where })),
      ).toBe('next');
    }
  });
  test('in the note field Cmd and an arrow belongs to the text', () => {
    for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) {
      expect(commandFor(cmd(key), context({ where: 'note' }))).toBeNull();
      expect(commandFor(press(key), context({ where: 'note' }))).toBeNull();
    }
  });
  test('plain arrows stay inside: the questions in the list, the options in the question', () => {
    const list = context({ where: 'list', focused: 'control' });
    expect(
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'Home', 'End'].map(key =>
        commandFor(press(key), list),
      ),
    ).toEqual(['previous', 'next', null, 'first', 'last']);
    const question = context({ focused: 'control' });
    expect(
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home'].map(key =>
        commandFor(press(key), question),
      ),
    ).toEqual(['optionUp', 'optionDown', 'optionLeft', 'optionRight', null]);
  });
  test('Space looks at the picture, but belongs to a focused button in the question', () => {
    expect(
      commandFor(press(' '), context({ where: 'list', focused: 'control' })),
    ).toBe('full');
    expect(commandFor(press(' '), context())).toBe('full');
    expect(commandFor(press(' '), context({ focused: 'control' }))).toBeNull();
    // Held down since full size closed, it would press what has just got the focus back.
    expect(
      commandFor(press(' ', { repeat: true }), context({ focused: 'control' })),
    ).toBe('nothing');
  });
  test('Cmd + Y looks at the pictures wherever the focus is, and closes them again', () => {
    for (const where of ['list', 'question', 'note'] as const) {
      expect(commandFor(cmd('y'), context({ where }))).toBe('look');
      expect(commandFor(cmd('y'), context({ where, focused: 'option' }))).toBe(
        'look',
      );
    }
    expect(
      commandFor(cmd('y'), context({ where: 'full', focused: 'control' })),
    ).toBe('close');
    expect(commandFor(cmd('y'), context({ where: 'confirm' }))).toBeNull();
    expect(commandFor(press('y'), context())).toEqual({ option: 'yes' });
  });
  test('the timeline of a video keeps up and down, left and right still go to the next one', () => {
    const at = context({ where: 'full', focused: 'time' });
    expect(
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].map(key =>
        commandFor(press(key), at),
      ),
    ).toEqual([null, null, 'left', 'right']);
    expect(commandFor(press('p'), at)).toBe('play');
    expect(
      commandFor(press('p'), context({ where: 'full', settings: NO_LETTERS })),
    ).toBeNull();
  });
});

test('the key sheet opens with ? and closes the same way, Cmd + / is free', () => {
  const key = press('?', { shiftKey: true });
  expect(commandFor(key, context())).toBe('keys');
  expect(commandFor(key, context({ where: 'keys' }))).toBe('close');
  expect(commandFor(cmd('/'), context())).toBeNull();
  expect(commandFor(press('Escape'), context({ where: 'keys' }))).toBe('close');
});

test('Cmd + Z takes back an answer, from the note field too, but not from what lies on top', () => {
  for (const where of ['list', 'question', 'note'] as const)
    expect(commandFor(cmd('z'), context({ where }))).toBe('undo');
  for (const where of ['full', 'confirm', 'settings'] as const)
    expect(commandFor(cmd('z'), context({ where }))).toBeNull();
  expect(commandFor(cmd('z', { shiftKey: true }), context())).toBeNull();
});

test('Cmd + B works while typing', () => {
  expect(commandFor(cmd('b'), context({ where: 'note' }))).toBe('sidebar');
});

describe('what is printed', () => {
  test('letters go away when they are turned off', () => {
    expect(caps('take', NO_LETTERS)).toEqual(['⌘', '↵']);
    expect(caps('confirm', ON)).toEqual(['⌘', '⇧', '↵']);
    expect(caps('note', NO_LETTERS)).toEqual([]);
    expect(caps('undo', NO_LETTERS)).toEqual(['⌘', 'Z']);
    expect(optionCaps('today', false, ON)).toEqual(['T']);
    expect(optionCaps('today', false, NO_LETTERS)).toEqual([]);
    expect(optionCaps('today', true, NO_LETTERS)).toEqual(['⌘', '↵']);
  });
  test('says where a key works, so it is only shown there', () => {
    expect(whereOf('take')).not.toContain('note');
    expect(whereOf('send')).toEqual(['note']);
    expect(whereOf('sidebar')).toContain('note');
  });
  test('the sheet has every key once, without letters only the others', () => {
    const rows = (settings: KeySettings) =>
      sheet(settings).flatMap(part => part.rows);
    const printed = rows(ON).flatMap(row => row.keys.map(key => key.join(' ')));
    for (const { caps: key, chosen } of KEYS)
      if (key && !chosen) expect(printed).toContain(key.join(' '));
    expect(rows(ON).map(row => row.does)).toContain('Into the note field');
    expect(rows(NO_LETTERS).map(row => row.does)).not.toContain(
      'Into the note field',
    );
    expect(rows(NO_LETTERS).flatMap(row => row.keys)).not.toContainEqual(['?']);
    expect(rows(NO_LETTERS).flatMap(row => row.keys)).toContainEqual(['⌘']);
    // The Mac's menu has these, the page doesn't listen for them.
    expect(printed).toEqual(expect.arrayContaining(['⌘ +', '⌘ −']));
  });
});

describe('Return alone, for those who chose it', () => {
  const mine = (more: Partial<Context> = {}) =>
    context({ settings: RETURN, ...more });
  test('takes the recommendation, the focused option, or the picture in full size', () => {
    expect(commandFor(press('Enter'), mine())).toBe('take');
    expect(commandFor(press('Enter'), mine({ focused: 'option' }))).toBe(
      'take',
    );
    expect(commandFor(press('Enter'), mine({ where: 'full' }))).toBe('take');
    expect(commandFor(cmd('Enter'), mine())).toBe('take');
    expect(commandFor(press('Enter', { repeat: true }), mine())).toBe(
      'nothing',
    );
  });
  test('still belongs to other buttons and the list, and never answers a confirmation', () => {
    expect(commandFor(press('Enter'), mine({ focused: 'control' }))).toBeNull();
    expect(
      commandFor(press('Enter'), mine({ where: 'list', focused: 'control' })),
    ).toBeNull();
    expect(
      commandFor(
        press('Enter'),
        mine({ where: 'confirm', focused: 'confirm' }),
      ),
    ).toEqual({ missing: ['⌘', '⇧'] });
  });
  test('is printed, but not while the focus is in the list', () => {
    expect(optionCaps('A', true, RETURN)).toEqual(['↵']);
    expect(optionWhere(true, RETURN)).not.toContain('list');
    expect(optionWhere(true, ON)).toContain('list');
  });
  test('with something written it is Cmd + Return, which works in the note field too', () => {
    for (const settings of [ON, RETURN]) {
      expect(optionCaps('A', true, settings, true)).toEqual(['⌘', '↵']);
      expect(optionWhere(true, settings, true)).toEqual(
        expect.arrayContaining(['list', 'question', 'full', 'note']),
      );
      expect(optionAriaKeys('A', true, settings, true)).toBe('Meta+Enter A');
    }
    expect(optionCaps('A', false, ON, true)).toEqual(['A']);
    expect(optionWhere(false, ON, true)).not.toContain('note');
  });
});

test('the settings open with Cmd + comma, also while typing, and close with Esc', () => {
  for (const where of ['list', 'question', 'note'] as const)
    expect(commandFor(cmd(','), context({ where }))).toBe('settings');
  expect(commandFor(press('Escape'), context({ where: 'settings' }))).toBe(
    'close',
  );
  expect(commandFor(press('a'), context({ where: 'settings' }))).toBeNull();
  expect(
    commandFor(press('ArrowRight'), context({ where: 'settings' })),
  ).toBeNull();
});

test('the words of an answer name its letter only where they mean it', () => {
  for (const [id, words] of [
    ['A', 'Use A'],
    ['A', 'A'],
    ['B', 'B: below the field'],
    ['A', 'Take A, but smaller'],
    ['A', 'Use A instead'],
    ['A', 'Use A (recommended)'],
    ['A', 'Use “A”'],
    ['A', 'Use A?'],
    ['A', 'A – above the field'],
  ] as const)
    expect(saysLetter(id, words), words).toBe(true);
  for (const [id, words] of [
    ['A', 'A line above the field'],
    ['C', 'Vitamin C as a hint'],
    ['A', 'Use B'],
    ['B', 'USB'],
    ['B', 'Plan B'],
    ['B', 'B-side'],
    ['A', 'A-frame layout'],
    ['A', 'A/B test first'],
    ['A', 'A (small) line'],
    ['C', 'C++ version'],
    ['C', 'Use C++'],
    ['C', 'With vitamin C'],
    ['A', 'Use All'],
    ['today', "Keep today's"],
  ] as const)
    expect(saysLetter(id, words), words).toBe(false);
});
