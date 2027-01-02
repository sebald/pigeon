/** What the CSS doesn't say. A comment in the CSS comes first. tests/unit/foundations.test.ts fails when something is missing here, or is no longer needed. */
export const PURPOSE: Record<string, string> = {
  'on-recommend': 'Words and signs on violet',
  'on-recommend-shown':
    'Full size: the letter of the recommended picture while it is shown',
  note: 'A neutral note',
  'on-note': 'Heading and icon of a note',
  info: 'Information about a change',
  'on-info': 'Heading and icon of an informational callout',
  warning: 'A warning before a choice',
  'on-warning': 'Heading and icon of a warning',
  success: 'Confirmation that something worked',
  'on-success': 'Heading and icon of a confirmation',
  error: 'An error message',
  'on-error': 'Heading and icon of an error',
  'on-blocked': 'Words and signs on blocked',
  'recommend-tint-hover': 'The same row, under the pointer',
  toast: 'A toast',
  'toast-button': 'The buttons on a toast',

  'primary-hover': 'The violet button, under the pointer',
  'primary-press': 'The violet button, pressed',
  'secondary-hover': 'A plain button, under the pointer',
  'secondary-press': 'A plain button, pressed',
  'group-hover': 'A row in the settings, under the pointer',
  'group-press': 'A row in the settings, pressed',

  'shadow-toast': 'Under a toast',

  ease: 'Nearly everything: fast at once, then it slows down',
  'ease-settle': 'Sizes, dialogs and what slides: it takes its time to settle',

  'time-mark-calm': 'The same with “Reduce motion”',
  'time-list': 'The list opens and closes',
  'time-shrink': 'Full size, back into its place',
  'time-dialog-out': 'A dialog leaves',
  'time-glide-out': 'The way everything small leaves',
  'time-press': 'What was pressed comes up again',
  'time-unfold-out': 'They close again',

  glide: 'How far something small comes from the right when it appears',
  'list-width': 'The list',

  'radius-picture': 'Pictures',
  'radius-field': 'Fields, rows, notices and the groups in the settings',
  'radius-button': 'Buttons, fully round',
  'radius-key': 'Keys',
  'radius-dialog': 'Dialogs, and the parts of a question',
};

/** What each typeface is for, and the weights it is used in. */
export const FONTS: Record<string, { use: string; weights: number[] }> = {
  'font-heading': {
    use: 'Headlines. Nothing smaller than 18 px',
    weights: [600, 700],
  },
  'font-sans': {
    use: 'Everything else: text, buttons, the list',
    weights: [400, 600, 700],
  },
  'font-mono': { use: 'Only on keys', weights: [500] },
};

/** Tailwind's own names, the app has no others. */
export const WEIGHTS: Record<string, { weight: number; use: string }> = {
  'font-normal': {
    weight: 400,
    use: 'Text. It is the default, so no class is needed',
  },
  'font-medium': { weight: 500, use: 'Letters on keys' },
  'font-semibold': {
    weight: 600,
    use: 'Buttons, titles in the list, names of settings',
  },
  'font-bold': {
    weight: 700,
    use: 'The question, names, tags and the recommendation',
  },
};

/** How each size looks where it is used most. */
export const SIZES: Record<
  string,
  { use: string; font: string; weight: number; sample: string }
> = {
  'text-title': {
    use: 'The question',
    font: 'font-heading',
    weight: 700,
    sample: 'Which hat suits Pip?',
  },
  'text-title-small': {
    use: 'The question in a small window',
    font: 'font-heading',
    weight: 700,
    sample: 'Which hat suits Pip?',
  },
  'text-dialog': {
    use: 'Titles of dialogs, and of the parts of a question',
    font: 'font-heading',
    weight: 700,
    sample: 'Settings',
  },
  'text-body': {
    use: 'Text, buttons, the list',
    font: 'font-sans',
    weight: 400,
    sample: 'Nobody is waiting',
  },
  'text-small': {
    use: 'Sender, time, hints',
    font: 'font-sans',
    weight: 400,
    sample: '12 minutes ago',
  },
  'text-tag': {
    use: 'Tags and the count',
    font: 'font-sans',
    weight: 700,
    sample: 'Updated',
  },
  'text-key': {
    use: 'Letters on keys',
    font: 'font-mono',
    weight: 500,
    sample: 'Esc',
  },
};

export type Pair = {
  /** The variable of the text, sign or ring. */
  front: string;
  back: string;
  where: string;
  /** Lies on a key, which is filled with 12 % of the colour of its own letter. */
  key?: true;
};
/** Text: 4.5 to 1. */
export const TEXT: { title: string; pairs: Pair[] }[] = [
  {
    title: 'Text',
    pairs: [
      {
        front: 'ink',
        back: 'surface',
        where: 'The question, the numbers on the inbox and the hourglass',
      },
      {
        front: 'ink',
        back: 'surface-side',
        where: 'The list, notices, options made of words',
      },
      {
        front: 'ink',
        back: 'surface-press',
        where: 'The selected row, plain buttons, the count',
      },
      {
        front: 'ink',
        back: 'secondary-hover',
        where:
          'A plain button under the pointer, an option with its explanation while it is pressed',
      },
      {
        front: 'ink',
        back: 'secondary-press',
        where: 'A plain button, pressed',
      },
      { front: 'ink', back: 'popover', where: 'Dialogs' },
      { front: 'ink', back: 'group', where: 'Settings' },
      {
        front: 'ink',
        back: 'group-hover',
        where: 'A row in the settings under the pointer',
      },
      {
        front: 'ink',
        back: 'group-press',
        where: 'A row in the settings, pressed',
      },
      { front: 'ink', back: 'toast', where: 'A toast' },
      { front: 'ink', back: 'toast-button', where: 'Undo' },
    ],
  },
  {
    title: 'Quiet text',
    pairs: [
      { front: 'ink-soft', back: 'surface', where: 'Status line, hints' },
      {
        front: 'ink-soft',
        back: 'surface-side',
        where: 'Sender and time in the list, the note field',
      },
      {
        front: 'ink-soft',
        back: 'surface-press',
        where: 'Sender and time in the selected row',
      },
      { front: 'ink-soft', back: 'popover', where: 'Dialogs' },
      {
        front: 'ink-soft',
        back: 'group',
        where: 'The short line of a setting',
      },
      {
        front: 'ink-soft',
        back: 'group-hover',
        where: 'The same under the pointer',
      },
      { front: 'ink-soft', back: 'group-press', where: 'The same, pressed' },
      { front: 'ink-soft', back: 'toast', where: 'Who gets the answer' },
      {
        front: 'surface',
        back: 'ink',
        where: 'The sign of a note',
      },
    ],
  },
  {
    title: 'Letters on keys',
    pairs: [
      { front: 'ink-key', back: 'surface', key: true, where: 'Beside text' },
      {
        front: 'ink-key',
        back: 'surface-side',
        key: true,
        where: 'In the list and on options',
      },
      {
        front: 'ink-key',
        back: 'surface-press',
        key: true,
        where: 'On a plain button',
      },
      {
        front: 'ink-key',
        back: 'secondary-hover',
        key: true,
        where: 'On a plain button under the pointer',
      },
      {
        front: 'ink-key',
        back: 'secondary-press',
        key: true,
        where: 'On a plain button, pressed',
      },
      {
        front: 'ink-key',
        back: 'recommend-tint',
        key: true,
        where: 'In the highlighted row',
      },
      {
        front: 'ink-key',
        back: 'recommend-tint-hover',
        key: true,
        where: 'In the highlighted row under the pointer',
      },
      { front: 'ink-key', back: 'toast-button', key: true, where: 'On Undo' },
      {
        front: 'on-recommend',
        back: 'recommend',
        key: true,
        where: 'On the violet button',
      },
    ],
  },
  {
    title: 'Recommendation',
    pairs: [
      {
        front: 'on-recommend',
        back: 'recommend',
        where: 'The violet button, a tick, what is chosen in the settings',
      },
      {
        front: 'on-recommend',
        back: 'primary-hover',
        where: 'The violet button under the pointer',
      },
      {
        front: 'on-recommend',
        back: 'primary-press',
        where: 'The violet button, pressed',
      },
      {
        front: 'recommend',
        back: 'surface',
        where: "“I'd take B.”, “Recommended” below a picture",
      },
      {
        front: 'recommend',
        back: 'surface-side',
        where: "“I'd take B.” in a part of a question",
      },
      {
        front: 'recommend',
        back: 'recommend-soft',
        where: 'The pill “Recommended”',
      },
      {
        front: 'on-recommend-shown',
        back: 'recommend-shown',
        where:
          'Full size: the letter of the recommended picture while it is shown',
      },
      {
        front: 'recommend',
        back: 'surface-press',
        where: 'The same letter while another one is shown',
      },
      { front: 'ink', back: 'recommend-tint', where: 'The highlighted row' },
      { front: 'ink-soft', back: 'recommend-tint', where: 'Its explanation' },
      {
        front: 'ink',
        back: 'recommend-tint-hover',
        where: 'The highlighted row under the pointer',
      },
      {
        front: 'ink-soft',
        back: 'recommend-tint-hover',
        where: 'Its explanation',
      },
    ],
  },
  {
    title: 'Callouts',
    pairs: ['note', 'info', 'warning', 'success', 'error']
      .flatMap(back => [
        { front: `on-${back}`, back, where: 'Heading and icon' },
        { front: 'ink', back, where: 'Message' },
      ])
      .concat([
        { front: 'ink-soft', back: 'info', where: 'View my note' },
        { front: 'ink-soft', back: 'note', where: 'View my note' },
      ]),
  },
  {
    title: 'Blocked and answered',
    pairs: [
      {
        front: 'on-blocked',
        back: 'blocked',
        where: 'The tag “Blocked”, the sign of a toast',
      },
      { front: 'answered', back: 'surface', where: '“You chose this”' },
      {
        front: 'surface',
        back: 'answered',
        where: 'The button that was just chosen, the tick in a toast',
      },
    ],
  },
];
/** Signs, rings and the glow: 3 to 1. */
export const SIGNS: Pair[] = [
  {
    front: 'recommend',
    back: 'surface',
    where: 'The ring around the recommended picture',
  },
  {
    front: 'recommend',
    back: 'surface-side',
    where: 'A ticked box, the dot of a new question',
  },
  {
    front: 'recommend',
    back: 'surface-press',
    where: 'The dot of a new question, in the selected row',
  },
  {
    front: 'answered',
    back: 'surface',
    where: 'The ring around the chosen picture',
  },
  {
    front: 'answered',
    back: 'surface-side',
    where: 'The tick beside an answer',
  },
  {
    front: 'answered',
    back: 'surface-press',
    where: 'The tick in the selected row',
  },
  { front: 'surface', back: 'ink-soft', where: 'The i of a toast' },
  { front: 'ink-soft', back: 'surface-press', where: 'A switch that is off' },
  {
    front: 'focus',
    back: 'surface',
    where: 'The glow of the focus, in the question',
  },
  {
    front: 'focus',
    back: 'surface-side',
    where: 'The glow of the focus, in the list',
  },
  {
    front: 'focus',
    back: 'surface-press',
    where: 'The glow of the focus, on the selected row',
  },
];
