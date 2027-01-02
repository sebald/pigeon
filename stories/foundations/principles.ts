export type Principle = {
  title: string;
  /** Word for word from DESIGN.md or SPEC.md, only without the bold. tests/unit/foundations.test.ts fails when one is no longer there. */
  from: { file: 'DESIGN.md' | 'SPEC.md'; section: string; quote: string }[];
  /** What it means in the app. */
  means: string[];
};

export const PRINCIPLES = [
  {
    title: 'Modern and friendly',
    from: [
      {
        file: 'DESIGN.md',
        section: 'Character',
        quote:
          'If the two pull apart, the calmer choice wins. Friendly never means childish or loud.',
      },
    ],
    means: [
      'Flat and simple, with lots of space and large clear type.',
      'Round corners, a round typeface and one odd pigeon.',
      'Warm plain words: “Nobody is waiting”, not “0 items”.',
    ],
  },
  {
    title: 'The question comes first',
    from: [
      {
        file: 'DESIGN.md',
        section: 'Character',
        quote: "What's in the question shines, everything else steps back.",
      },
    ],
    means: [
      'Pictures are as large as the window allows, without a frame.',
      'Nothing is said twice.',
      'When in doubt, it is left out.',
    ],
  },
  {
    title: 'One colour, one meaning',
    from: [
      {
        file: 'DESIGN.md',
        section: 'Colours',
        quote: 'A colour never stands alone. There is always a word with it.',
      },
    ],
    means: [
      'Almost everything is black, white and grey.',
      'Violet is before: recommended, ticked, switched on, new, the button that goes ahead. Teal is after: answered, sent, connected. Orange needs you.',
      'At most one violet button per question, dialog or page.',
    ],
  },
  {
    title: 'The keyboard comes first',
    from: [
      {
        file: 'DESIGN.md',
        section: 'Keyboard',
        quote: 'Everything works without the mouse.',
      },
    ],
    means: [
      'Whatever has a key shows it.',
      'The focus is always visible, and after closing something it is back where it was.',
      'Esc always goes one step back.',
    ],
  },
  {
    title: 'No answer by accident',
    from: [
      {
        file: 'DESIGN.md',
        section: 'Keys',
        quote:
          'Outside the note field, Return alone never answers anything, unless the user chose that in the settings.',
      },
      {
        file: 'DESIGN.md',
        section: 'When something arrives',
        quote:
          "When Pigeon itself changes what is open (a question was withdrawn, updated or came back), answers don't count for 0.7 seconds, and the rest of a sentence never becomes keys.",
      },
    ],
    means: [
      'Merging, publishing, deleting and spending money ask once more, with other keys than before.',
      'Every answer can be taken back for about 10 seconds.',
    ],
  },
  {
    title: 'Motion has a reason',
    from: [
      {
        file: 'DESIGN.md',
        section: 'Motion',
        quote:
          'Motion shows where something came from and where it went, and everything has weight.',
      },
    ],
    means: [
      'Nothing moves just to look nice, and nobody waits for it.',
      "What happens very often doesn't move at all.",
      'With “Reduce motion” there are only short fades.',
    ],
  },
  {
    title: 'It works for everyone',
    from: [
      {
        file: 'DESIGN.md',
        section: 'Accessibility',
        quote:
          'The whole app meets WCAG 2.2, level AA. This is a requirement, not a wish.',
      },
    ],
    means: [
      'A screen is finished only after three checks: automatic, by keyboard only and with VoiceOver.',
      'Text can grow to 200 %, and the window can be narrow, without losing anything.',
      'Whatever a swipe or drag does also works with a click.',
    ],
  },
  {
    title: 'It stays small',
    from: [
      {
        file: 'SPEC.md',
        section: 'What it is',
        quote: 'It has to stay small.',
      },
    ],
    means: [
      'Only things that need an answer: no news, no progress updates.',
      'No search, folders or tags. Something like that comes in only after it was missed in real use.',
    ],
  },
] as const satisfies Principle[];
export type PrincipleTitle = (typeof PRINCIPLES)[number]['title'];
