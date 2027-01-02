import type { Option, Settings } from './types.gen';

/** What has the keyboard: the list, the open question, its earlier answers, its note field, or something that lies on top. */
export type Where =
  | 'list'
  | 'question'
  | 'earlier'
  | 'note'
  | 'full'
  | 'confirm'
  | 'keys'
  | 'settings'
  | 'restart';

/** What the user decided about the keys. */
export type KeySettings = Pick<Settings, 'letterKeys' | 'acceptWith'>;

export type Command =
  | 'next'
  | 'previous'
  | 'first'
  | 'last'
  | 'toList'
  | 'toQuestion'
  | 'optionLeft'
  | 'optionRight'
  | 'optionUp'
  | 'optionDown'
  | 'take'
  | 'full'
  | 'look'
  | 'note'
  | 'undo'
  | 'filter'
  | 'inbox'
  | 'sidebar'
  | 'keys'
  | 'settings'
  | 'close'
  | 'write'
  | 'newLine'
  | 'insertLine'
  | 'send'
  | 'leave'
  | 'confirm'
  | 'nothing'
  | 'right'
  | 'left'
  | 'play'
  | 'moveUp'
  | 'moveDown'
  | 'moveLeft'
  | 'moveRight';

/** Cmd or Ctrl is "Mod". */
type With = 'Mod' | 'Alt' | 'Shift' | 'Mod+Shift';

type Key = {
  command: Command | 'go';
  key: string | string[];
  where: Where[];
  with?: With;
  /** How it is printed: the keys that are pressed together, on one cap. */
  caps?: string[];
  /** Its line on the key sheet. Keys with the same words share one. */
  does?: string;
  /** What screen readers are told, in the notation of aria-keyshortcuts. */
  aria?: string;
  /** A single character: can be turned off, never acts while typing (WCAG 2.1.4). */
  letter?: true;
  /** Keeps going while held down. Answers never do. */
  repeats?: true;
  /** Belongs to the focused button or link, if there is one. */
  yields?: true;
  /** Return alone takes an option only for those who chose that. */
  chosen?: true;
};

/** Where a question can be answered. */
const PLACES: Where[] = ['list', 'question'];
/** Where one goes through the questions. */
const AROUND: Where[] = [...PLACES, 'earlier'];
const EVERYWHERE: Where[] = [
  ...AROUND,
  'note',
  'full',
  'confirm',
  'keys',
  'settings',
  'restart',
];
export const NUMBERED = 9;

/** Every key of the app except the options' own letters. The first match wins. */
export const KEYS: Key[] = [
  // Plain arrows move inside a place, with Cmd between the places and questions.
  {
    command: 'toList',
    key: 'ArrowLeft',
    with: 'Mod',
    where: AROUND,
    caps: ['⌘', '←'],
    does: 'To the list, to the question',
  },
  {
    command: 'toQuestion',
    key: 'ArrowRight',
    with: 'Mod',
    where: PLACES,
    caps: ['⌘', '→'],
    does: 'To the list, to the question',
  },
  {
    command: 'previous',
    key: 'ArrowUp',
    with: 'Mod',
    where: AROUND,
    caps: ['⌘', '↑'],
    does: 'Previous, next question',
    repeats: true,
  },
  {
    command: 'next',
    key: 'ArrowDown',
    with: 'Mod',
    where: AROUND,
    caps: ['⌘', '↓'],
    does: 'Previous, next question',
    repeats: true,
  },
  {
    command: 'go',
    key: [...'123456789'],
    with: 'Mod',
    where: EVERYWHERE,
    caps: ['⌘', '1'],
    does: 'That question in the list, up to 9',
  },
  {
    command: 'previous',
    key: 'ArrowUp',
    where: ['list'],
    caps: ['↑'],
    does: 'In the list: previous, next question',
    repeats: true,
  },
  {
    command: 'next',
    key: 'ArrowDown',
    where: ['list'],
    caps: ['↓'],
    does: 'In the list: previous, next question',
    repeats: true,
  },
  {
    command: 'first',
    key: 'Home',
    where: ['list'],
    caps: ['Home'],
    does: 'In the list: first, last question',
  },
  {
    command: 'last',
    key: 'End',
    where: ['list'],
    caps: ['End'],
    does: 'In the list: first, last question',
  },
  {
    command: 'optionLeft',
    key: 'ArrowLeft',
    where: ['question'],
    caps: ['←'],
    does: 'In the question: through the options',
    repeats: true,
  },
  {
    command: 'optionUp',
    key: 'ArrowUp',
    where: ['question'],
    caps: ['↑'],
    does: 'In the question: through the options',
    repeats: true,
  },
  {
    command: 'optionDown',
    key: 'ArrowDown',
    where: ['question'],
    caps: ['↓'],
    does: 'In the question: through the options',
    repeats: true,
  },
  {
    command: 'optionRight',
    key: 'ArrowRight',
    where: ['question'],
    caps: ['→'],
    does: 'In the question: through the options',
    repeats: true,
  },
  {
    command: 'take',
    key: 'Enter',
    where: ['question', 'full'],
    caps: ['↵'],
    aria: 'Enter',
    does: 'Takes the option with the focus, or else the recommendation',
    chosen: true,
  },
  {
    command: 'take',
    key: 'Enter',
    with: 'Mod',
    where: [...PLACES, 'full'],
    caps: ['⌘', '↵'],
    aria: 'Meta+Enter',
    does: 'Takes the option with the focus, or else the recommendation',
  },
  // In the list it looks at the picture like in the Finder, there Return goes to the question.
  { command: 'full', key: ' ', where: ['list'] },
  {
    command: 'full',
    key: ' ',
    where: ['question'],
    caps: ['Space'],
    aria: 'Space',
    does: 'Full size, and back',
    yields: true,
  },
  // The Mac's other key for looking at something. It works wherever the focus is, also while typing.
  {
    command: 'look',
    key: 'y',
    with: 'Mod',
    where: [...PLACES, 'note'],
    caps: ['⌘', 'Y'],
    aria: 'Meta+Y',
    does: 'Full size, and back',
  },
  {
    command: 'note',
    key: 'n',
    where: PLACES,
    caps: ['N'],
    aria: 'N',
    does: 'Into the note field',
    letter: true,
  },
  // In the note field it belongs to what was typed there, see use-keys.ts.
  {
    command: 'undo',
    key: 'z',
    with: 'Mod',
    where: [...AROUND, 'note'],
    caps: ['⌘', 'Z'],
    aria: 'Meta+Z',
    does: 'Takes back the last answer',
  },
  {
    command: 'sidebar',
    key: 'b',
    with: 'Mod',
    where: [...AROUND, 'note'],
    caps: ['⌘', 'B'],
    aria: 'Meta+B',
    does: 'Closes and opens the list',
  },
  {
    command: 'filter',
    key: '0',
    with: 'Mod',
    where: [...AROUND, 'note'],
    caps: ['⌘', '0'],
    aria: 'Meta+0',
    does: 'Inbox, answered, unclaimed',
  },
  {
    command: 'inbox',
    key: 'Escape',
    where: ['list'],
    caps: ['Esc'],
    does: 'In the list: back to the inbox',
  },
  {
    command: 'keys',
    key: '?',
    where: AROUND,
    caps: ['?'],
    does: 'All keys, until you close them',
    letter: true,
  },
  {
    command: 'settings',
    key: ',',
    with: 'Mod',
    where: [...AROUND, 'note'],
    caps: ['⌘', ','],
    aria: 'Meta+,',
    does: 'Settings',
  },

  // Like in a chat. What can only go along with ticks or parts isn't sent by it, see use-keys.ts.
  {
    command: 'write',
    key: 'Enter',
    where: ['note'],
    caps: ['↵'],
    aria: 'Enter',
    does: 'Sends what is written, on its own',
  },
  {
    command: 'send',
    key: 'Enter',
    with: 'Mod',
    where: ['note'],
    caps: ['⌘', '↵'],
    aria: 'Meta+Enter',
    does: 'Takes the recommendation, with what is written',
  },
  // The browser makes the first one. Not every one makes the second.
  {
    command: 'newLine',
    key: 'Enter',
    with: 'Shift',
    where: ['note'],
    caps: ['⇧', '↵'],
    does: 'New line',
    repeats: true,
  },
  {
    command: 'insertLine',
    key: 'Enter',
    with: 'Alt',
    where: ['note'],
    caps: ['⌥', '↵'],
    does: 'New line',
    repeats: true,
  },
  {
    command: 'leave',
    key: 'Escape',
    where: ['note'],
    caps: ['Esc'],
    does: 'Back to the question',
  },

  {
    command: 'left',
    key: 'ArrowLeft',
    where: ['full'],
    caps: ['←'],
    does: 'Other option, same place',
    repeats: true,
  },
  {
    command: 'right',
    key: 'ArrowRight',
    where: ['full'],
    caps: ['→'],
    does: 'Other option, same place',
    repeats: true,
  },
  {
    command: 'play',
    key: 'p',
    where: ['full'],
    caps: ['P'],
    aria: 'P',
    does: 'Pauses a video, and plays it',
    letter: true,
  },
  {
    command: 'moveUp',
    key: 'ArrowUp',
    where: ['full'],
    caps: ['↑'],
    aria: 'ArrowUp',
    does: 'Move an enlarged picture, scroll a text',
    repeats: true,
  },
  {
    command: 'moveDown',
    key: 'ArrowDown',
    where: ['full'],
    caps: ['↓'],
    aria: 'ArrowDown',
    does: 'Move an enlarged picture, scroll a text',
    repeats: true,
  },
  {
    command: 'moveLeft',
    key: 'ArrowLeft',
    with: 'Shift',
    where: ['full'],
    caps: ['⇧', '←'],
    aria: 'Shift+ArrowLeft',
    does: 'Move an enlarged picture, scroll a text',
    repeats: true,
  },
  {
    command: 'moveRight',
    key: 'ArrowRight',
    with: 'Shift',
    where: ['full'],
    caps: ['⇧', '→'],
    aria: 'Shift+ArrowRight',
    does: 'Move an enlarged picture, scroll a text',
    repeats: true,
  },
  {
    command: 'moveUp',
    key: 'ArrowUp',
    with: 'Shift',
    where: ['full'],
    repeats: true,
  },
  {
    command: 'moveDown',
    key: 'ArrowDown',
    with: 'Shift',
    where: ['full'],
    repeats: true,
  },
  {
    command: 'close',
    key: 'Escape',
    where: ['full', 'earlier', 'confirm', 'keys', 'settings', 'restart'],
    caps: ['Esc'],
    aria: 'Escape',
    does: 'Back to the question',
  },
  { command: 'close', key: ' ', where: ['full'], yields: true },
  { command: 'close', key: 'y', with: 'Mod', where: ['full'] },
  { command: 'close', key: '?', where: ['keys'], letter: true },

  {
    command: 'confirm',
    key: 'Enter',
    with: 'Mod+Shift',
    where: ['confirm'],
    caps: ['⌘', '⇧', '↵'],
    aria: 'Meta+Shift+Enter',
    does: 'Yes, do it',
  },
];

const LETTERS: Record<string, string> = {
  today: 'T',
  yes: 'Y',
  no: 'X',
  comments: 'C',
  change: 'C',
  show: 'S',
  done: 'D',
};
const OPTIONS: Where[] = [...PLACES, 'full'];

export const optionLetter = (id: string) => LETTERS[id] ?? id.toUpperCase();

const TAKE = '(?:[Uu]se|[Tt]ake|[Kk]eep|[Cc]hoose|[Pp]ick|[Gg]o with)';
/** Do the words of an answer name its letter: "Use A instead", "A: above"? Not the "A" of "A line above" or the "B" of "Plan B". In doubt no: a letter that is heard twice does no harm, one that is missing does. */
export const saysLetter = (id: string, words: string) => {
  const letter = `["“‘']?${optionLetter(id)}["”’']?`;
  // "A-frame", "A/B test" and "C++" are words of their own.
  return new RegExp(
    `^(?:${TAKE} ${letter}(?![\\p{L}\\p{N}+#/-])|${letter}(?:$|[:.)]|\\s+[–—-]\\s))`,
    'u',
  ).test(words);
};

export type Press = {
  key: string;
  /** Where it is on the keyboard. */
  code: string;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  repeat: boolean;
  isComposing: boolean;
  /** 229: an input method has it. WebKit says so for the Return that confirms a word, but not isComposing. */
  keyCode: number;
};

export type Context = {
  where: Where;
  settings: KeySettings;
  /**
   * What has the focus, if one can press it: "option" is a picture or button that stands for an option,
   * "confirm" the button that merges, publishes and so on, "time" the timeline of a video.
   */
  focused: 'control' | 'option' | 'confirm' | 'time' | null;
  options: Option[];
};

/** `go` counts the rows of the list from 1. `missing`: right idea, but these have to be held too. */
export type Asked =
  | Command
  | { option: string }
  | { go: number }
  | { missing: string[] };

export function commandFor(press: Press, context: Context): Asked | null {
  const { where, focused, settings } = context;
  if (
    press.isComposing ||
    press.keyCode === 229 ||
    (press.metaKey && press.ctrlKey)
  )
    return null;
  const mod = press.metaKey || press.ctrlKey;
  // Some keyboards need Shift for these two. It says nothing there.
  const shift = press.shiftKey && press.key !== '?' && press.key !== '/';
  const pressedWith = [mod && 'Mod', press.altKey && 'Alt', shift && 'Shift']
    .filter(Boolean)
    .join('+');
  const key = keyOf(press, pressedWith);

  if (key === 'Enter') {
    // Held down it would press a focused button over and over.
    if (press.repeat && where !== 'note') return 'nothing';
    // Pressing the same keys twice must never merge anything, not even with the focus on "Yes, merge it".
    if (
      where === 'confirm' &&
      pressedWith !== 'Mod+Shift' &&
      (focused === 'confirm' || pressedWith !== '')
    ) {
      return {
        missing: [!mod && '⌘', !press.shiftKey && '⇧'].filter(
          cap => cap !== false,
        ),
      };
    }
  }
  // Left and right always go to the next one, so only these two are left for it.
  if (
    focused === 'time' &&
    pressedWith === '' &&
    (key === 'ArrowUp' || key === 'ArrowDown')
  )
    return null;

  const found = KEYS.find(
    k =>
      [k.key].flat().includes(key) &&
      (k.with ?? '') === pressedWith &&
      k.where.includes(where),
  );
  if (found) {
    if (!isOn(found, settings)) return null;
    if (found.chosen && focused && focused !== 'option') return null;
    // Held down since full size closed, Space would press what has just got the focus back.
    if (found.yields && focused) return press.repeat ? 'nothing' : null;
    if (press.repeat && !found.repeats) return 'nothing';
    return found.command === 'go' ? { go: Number(key) } : found.command;
  }

  if (OPTIONS.includes(where) && settings.letterKeys && pressedWith === '') {
    const option = context.options.find(
      o => optionLetter(o.id).toLowerCase() === key,
    );
    if (option) return press.repeat ? 'nothing' : { option: option.id };
  }
  return null;
}

function keyOf(press: Press, pressedWith: string): string {
  // On a French keyboard the digits need Shift, so there the place of the key counts.
  // Not for what the Mac's menu has: on a Czech one ⌘ + is where the 1 is elsewhere, on a French PC's ⌘ − the 6.
  const digit =
    pressedWith === 'Mod' &&
    !['/', '+', '-'].includes(press.key) &&
    /^(?:Digit|Numpad)(\d)$/.exec(press.code)?.[1];
  if (digit && !/^\d$/.test(press.key)) return digit;
  return press.key.length === 1 ? press.key.toLowerCase() : press.key;
}

const isOn = (key: Key, { letterKeys, acceptWith }: KeySettings) =>
  (letterKeys || !key.letter) && (acceptWith === 'return' || !key.chosen);

const first = (command: Command, settings: KeySettings) =>
  KEYS.find(k => k.command === command && k.caps && isOn(k, settings));

/** What is printed for it, on one cap. Empty if the key is turned off. */
export const caps = (command: Command, settings: KeySettings): string[] =>
  first(command, settings)?.caps ?? [];

/** Where it works. A key is only shown there. */
export const whereOf = (command: Command): Where[] => [
  ...new Set(KEYS.filter(k => k.command === command).flatMap(k => k.where)),
];

/** Where the printed one works, if there are several keys for it. */
export const printedWhere = (
  command: Command,
  settings: KeySettings,
): Where[] => first(command, settings)?.where ?? [];

export const ariaKeys = (
  command: Command,
  settings: KeySettings,
): string | undefined => first(command, settings)?.aria;

export const goCaps = (position: number) => ['⌘', String(position)];
export const goAriaKeys = (position: number) => `Meta+${position}`;

/** The option that Cmd + Return would take shows that, the others their letter. `noted`: something is written, then it works in the note field too. */
export function optionCaps(
  id: string,
  meant: boolean,
  settings: KeySettings,
  noted = false,
): string[] {
  if (meant) return caps(noted ? 'send' : 'take', settings);
  return settings.letterKeys ? [optionLetter(id)] : [];
}

/** Where the printed one works: in the list, Return alone goes to the question. */
export const optionWhere = (
  meant: boolean,
  settings: KeySettings,
  noted = false,
): Where[] =>
  meant && noted
    ? [...whereOf('take'), ...whereOf('send')]
    : (meant && first('take', settings)?.where) || OPTIONS;

export function optionAriaKeys(
  id: string,
  meant: boolean,
  settings: KeySettings,
  noted = false,
): string | undefined {
  const keys = [
    meant && ariaKeys(noted ? 'send' : 'take', settings),
    settings.letterKeys && optionLetter(id),
  ].filter(Boolean);
  return keys.join(' ') || undefined;
}

export type SheetPart = {
  title: string;
  rows: { keys: string[][]; does: string }[];
};

/** Everything for the key sheet, sorted by where it works. */
export function sheet(settings: KeySettings): SheetPart[] {
  const parts: [string, Where[]][] = [
    ['List and question', PLACES],
    ['Note field', ['note']],
    ['Full size', ['full']],
    ['Confirmation', ['confirm']],
  ];
  return parts.map(([title, places]) => {
    const rows: SheetPart['rows'] = [];
    for (const key of KEYS) {
      const { caps, does, where } = key;
      if (!caps || !does || !places.includes(where[0]!) || !isOn(key, settings))
        continue;
      const row = rows.find(r => r.does === does);
      if (row) row.keys.push(caps);
      else rows.push({ keys: [caps], does });
    }
    if (places === PLACES)
      rows.push(
        // Keys of the Mac's menu "View", see src-tauri/src/zoom.rs.
        {
          keys: [
            ['⌘', '+'],
            ['⌘', '−'],
          ],
          does: 'Larger, smaller',
        },
        {
          keys: [['⌘']],
          does: 'Held down: the numbers of the questions',
        },
      );
    if (places === PLACES && settings.letterKeys) {
      const after =
        rows.findIndex(r => r.does.startsWith('Takes the option')) + 1;
      rows.splice(
        after,
        0,
        { keys: [['A'], ['B'], ['C']], does: 'Takes that option' },
        {
          keys: [...new Set(Object.values(LETTERS))].map(letter => [letter]),
          does: "Today's version, yes, no, my comments or a change, show me, done",
        },
      );
    }
    return { title, rows };
  });
}
