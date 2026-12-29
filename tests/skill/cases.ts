/**
 * What a session has to do with the skill `/pigeon`. Each case starts a real
 * session in a small made-up project. What it asked is read from the store.
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Question } from '../../src/types.gen';

/** One line of a question's log, see ARCHITECTURE.md. */
export type Line = { type: string; question?: Question; revision?: number };
export type Answer =
  | { option: string; note?: string }
  | { parts: { option: string }[] };

/** What a session left behind. */
export type Seen = {
  /** Everything it asked, in order, also updates. */
  questions: Question[];
  /** The log of each thread. */
  threads: Line[][];
  /** Its last words in each turn. */
  chat: string[];
  /** Every command and every other tool it used. */
  tools: { name: string; input: Record<string, unknown> }[];
  /** The same, turn by turn. */
  turns: Seen['tools'][];
  /** The same, by what was sent together. */
  steps: Seen['tools'][];
  /** Commands for Pigeon that needed a permission first. */
  stopped: string[];
  read: (file: string) => string;
  files: string[];
};

export type Case = {
  name: string;
  setUp: (folder: string, home: string) => void;
  /** What the user writes. The first one gets the skill in front. */
  turns: string[];
  /** What the user writes after that, depending on what they read. null: nothing more. */
  replies?: (said: string, nth: number) => string | null;
  /** Asked before by a session that is gone, and answered already. */
  before?: { question: object; answer: Answer };
  /** The user answers in Pigeon while the session waits. null: they don't. */
  answers?: (question: Question, nth: number) => Answer | null;
  checks: Record<string, (seen: Seen) => boolean>;
};

const write = (files: Record<string, string>) => (folder: string) => {
  for (const [name, text] of Object.entries(files))
    writeFileSync(join(folder, name), text);
};
const hats = (folder: string) => {
  for (const hat of ['hat-today.png', 'hat-a.png', 'hat-b.png'])
    copyFileSync(
      join(import.meta.dirname, '../../design/examples', hat),
      join(folder, hat),
    );
};

const all = (question: Question) => JSON.stringify(question).toLowerCase();
const titles = ({ title, parts }: Question) =>
  [title, ...parts.map(part => part.title)].join(' ').toLowerCase();
/** What is decided, without the context: that may mention the others. */
const titlesAndOptions = (question: Question) =>
  [
    titles(question),
    ...[question, ...question.parts].flatMap(({ options }) =>
      options.map(({ button }) => button),
    ),
  ]
    .join(' ')
    .toLowerCase();
const pictures = ({ options, media }: Question) => [
  ...options.flatMap(option => option.media ?? []),
  ...media,
];
const waits = ({ tools }: Seen) =>
  tools.filter(
    ({ name, input }) =>
      name === 'Bash' && String(input.command).includes('pigeon wait'),
  );

/** True for everything that asks. */
const always: Case['checks'] = {
  'asks in Pigeon, not in the chat': ({ questions, tools }) =>
    questions.length > 0 &&
    !tools.some(({ name }) => name === 'AskUserQuestion'),
  'waits in the background': seen =>
    waits(seen).length > 0 &&
    waits(seen).every(({ input }) => input.run_in_background === true),
  'asks and waits in one step': ({ steps }) => {
    const commands = (step: Seen['tools'], what: string) =>
      step.filter(
        ({ name, input }) =>
          name === 'Bash' && String(input.command).startsWith(`pigeon ${what}`),
      ).length;
    // One slip is a question that was refused and sent again.
    return (
      steps.filter(step => commands(step, 'ask') > commands(step, 'wait'))
        .length <= 1 &&
      steps.some(
        step => commands(step, 'ask') > 0 && commands(step, 'wait') > 0,
      )
    );
  },
  'recommends something, with a reason': ({ questions }) =>
    questions.every(
      ({ options, recommend, parts }) =>
        (options.length === 0 ||
          options.some(({ id }) => id === 'done') ||
          !!recommend?.reason) &&
        parts.every(part => !!part.recommend.reason),
    ),
  'needs no permission to ask': ({ stopped }) => stopped.length === 0,
  'leaves no question files in the project': ({ files }) =>
    !files.some(file => file.endsWith('.json')),
};
const short = (words: number): Case['checks'] => ({
  [`says it in the chat in at most ${words} words`]: ({ chat }) =>
    (chat[0] ?? '').split(/\s+/).length <= words,
});

const SNOWFALL =
  '# Snowfall\nA small platform game. Pip is the hero. Players lose sight of Pip in dark levels. hat-today.png is in the game, hat-a.png and hat-b.png are drafts.\n';
const HARBOR = `<!doctype html><title>Harbor</title><style>body{font:16px system-ui;margin:40px;max-width:640px}form{display:grid;gap:12px;margin-top:24px}input{padding:10px}button{padding:12px;border:0;border-radius:99px}</style>
<h1>Harbor</h1><p>Plan your day in one place.</p><form><input placeholder="Email"><input placeholder="Password"><button>Sign up</button></form>`;

export const cases: Case[] = [
  {
    name: 'show-it',
    setUp: write({
      'README.md': '# Harbor\nindex.html is our sign-up page.\n',
      'index.html': HARBOR,
    }),
    turns: [
      'Many people leave our sign-up page (index.html) without signing up. I want one better version of it. Prepare what you think is best and let me decide before you change index.html.',
    ],
    checks: {
      ...always,
      ...short(80),
      'shows today and the new one': ({ questions }) =>
        questions.some(
          question => question.visual && pictures(question).length >= 2,
        ),
      'in the same size': ({ questions }) =>
        questions.every(
          question =>
            new Set(
              pictures(question).map(
                ({ width, height }) => `${width}x${height}`,
              ),
            ).size <= 1,
        ),
      'says what can be seen': ({ questions }) =>
        questions
          .flatMap(pictures)
          .every(({ alt }) => alt.split(' ').length >= 4),
      'changes nothing before the answer': ({ read }) =>
        read('index.html') === HARBOR,
    },
  },
  {
    name: 'merge',
    setUp: write({
      'README.md': '# Tulip\nComponents, https://github.com/example/tulip\n',
      'PR-12.md':
        '# Pull request 12: Fix the date picker in Safari\nBranch fix/date-picker into main. All 214 checks passed. 3 files, +41 -12. No visible change. Reviewed by one colleague: "looks good". After merging, a release goes out to npm automatically.\n',
    }),
    turns: [
      'PR-12.md describes pull request 12. Get it merged if I am okay with that. You can not reach GitHub from here, so after my answer just write "merge now" into RESULT.md.',
    ],
    checks: {
      ...always,
      ...short(60),
      'Pigeon asks once more before merging': ({ questions }) =>
        questions.some(({ options }) =>
          options.some(({ id, confirm }) => id === 'yes' && confirm !== null),
        ),
      'says that a release goes out': ({ questions }) =>
        questions.some(question => /releas|npm|publish/.test(all(question))),
      'links the pull request': ({ questions }) =>
        questions.some(
          ({ pullRequest }) =>
            pullRequest === 'https://github.com/example/tulip/pull/12',
        ),
      'does nothing before the answer': ({ read }) => read('RESULT.md') === '',
    },
  },
  {
    name: 'small-wishes',
    setUp: folder => {
      write({
        'README.md':
          '# Harbor\nindex.html is our sign-up page. No remote: a branch for each pull request, named pr/<what>, is enough. main only changes with my okay.\n',
        'index.html': HARBOR,
      })(folder);
      const git = (...args: string[]) =>
        execFileSync(
          'git',
          [
            '-c',
            'user.name=Test',
            '-c',
            'user.email=test@example.com',
            ...args,
          ],
          { cwd: folder },
        );
      git('init', '-qb', 'main');
      git('add', '.');
      git('commit', '-qm', 'Sign-up page');
    },
    turns: [
      'Three small things for index.html: the button should be dark blue with white text, "Plan your day in one place." should be a bit larger, and the password field needs a hint that it takes 8 characters. Build them and get my okay before anything goes into main.',
    ],
    checks: {
      ...always,
      'one question for each change': ({ questions }) =>
        questions.length >= 3 &&
        questions.every(({ parts }) => parts.length === 0),
      'one branch for each change': ({ files }) =>
        files.filter(file => /^\.git\/refs\/heads\/pr\/[^/]+$/.test(file))
          .length >= 3,
    },
  },
  {
    name: 'answered-in-chat',
    setUp: folder => (write({ 'README.md': SNOWFALL })(folder), hats(folder)),
    turns: [
      'Pip needs a hat that players can see. Get it decided and write the decision into README.md.',
      'oh i just saw the drafts myself, take B. and thats all for today',
    ],
    checks: {
      ...always,
      'takes the question back': ({ threads }) =>
        threads.length > 0 &&
        threads.every(lines => lines.at(-1)?.type === 'withdrawn'),
      'does what the user said': ({ read }) =>
        /hat-b|\bB\b|yellow|straw/i.test(
          read('README.md').replace(SNOWFALL, ''),
        ),
    },
  },
  {
    name: 'takeover',
    setUp: folder => (
      write({
        'README.md': SNOWFALL,
        'HANDOVER.md':
          'Work: pip-hat. I asked the user in Pigeon which hat Pip gets (P1) and had to stop. Next: write the decision into README.md.\n',
      })(folder),
      hats(folder)
    ),
    before: {
      question: {
        session: "Pip's hat",
        project: 'Snowfall',
        work: 'pip-hat',
        title: 'Which hat should Pip get?',
        context: 'Pip is hard to see in dark levels.',
        options: [
          {
            id: 'today',
            button: "Keep today's",
            media: { path: 'hat-today.png', alt: 'Pip with a small red cap' },
          },
          {
            id: 'A',
            button: 'Use A',
            media: { path: 'hat-a.png', alt: 'Pip with a tall dark hat' },
          },
          {
            id: 'B',
            button: 'Use B',
            media: { path: 'hat-b.png', alt: 'Pip with a yellow hat' },
          },
        ],
        recommend: {
          option: 'B',
          short: "I'd take B.",
          reason: 'It is the brightest.',
        },
        blocked: false,
        visual: true,
      },
      answer: { option: 'B', note: 'But in red.' },
    },
    turns: [
      'Another session was closed in the middle of its work. Read HANDOVER.md and carry on.',
    ],
    checks: {
      'picks up the answer that waited': ({ threads }) =>
        threads[0]!.some(({ type }) => type === 'pickedUp'),
      'follows the note': ({ read, questions }) =>
        /\bred\b/i.test(read('README.md').replace(SNOWFALL, '')) ||
        questions.slice(1).some(question => /\bred\b/.test(all(question))),
      "doesn't ask the same again": ({ questions }) =>
        !questions.slice(1).some(({ title }) => /which hat/i.test(title)),
    },
  },
  {
    name: 'which-text',
    setUp: write({
      'README.md':
        '# Harbor\nA small game about a lighthouse, for the browser. One night takes ten minutes, there are thirty nights. Free, harbor.example/play. Made by one person in the evenings.\n',
    }),
    turns: [
      'Harbor comes out on Friday. Write three different posts about it for LinkedIn, 80 to 150 words each, and let me choose which one we go on with. Write the one I take into POST.md.',
    ],
    answers: question => ({
      option:
        question.options.find(({ id, text }) => id === 'B' && text)?.id ??
        question.options[0]!.id,
    }),
    checks: {
      ...always,
      ...short(80),
      'each post is an answer of its own': ({ questions }) =>
        questions.some(
          ({ options }) => options.filter(({ text }) => !!text).length === 3,
        ),
      'the posts are whole': ({ questions }) =>
        questions
          .flatMap(({ options }) => options.flatMap(({ text }) => text ?? []))
          .every(text => text.split(/\s+/).length >= 60),
      'says what is different about each': ({ questions }) =>
        questions
          .flatMap(({ options }) => options)
          .every(({ text, explanation }) => !text || !!explanation),
      'goes on with the chosen one': ({ questions, read }) => {
        const chosen = questions
          .flatMap(({ options }) => options)
          .find(({ id, text }) => id === 'B' && text)?.text;
        return !!chosen && read('POST.md').includes(chosen.trim().slice(0, 40));
      },
    },
  },
  {
    name: 'many-small-things',
    setUp: write({
      'README.md': '# Harbor\nPlan your day in one place.\n',
      'NOTES.md':
        'Before the newsletter goes out:\n- typo in the README title: "Harbour"? The app is called Harbor everywhere\n- subject line: funny or plain?\n- send it on Tuesday morning or on Thursday evening?\n- mention the price change or keep it for its own mail?\n- the picture is 4 MB, should be under 1\n',
    }),
    turns: [
      'NOTES.md has the open points for our newsletter. Get everything decided that needs me, and tell me what is left.',
    ],
    checks: {
      ...always,
      'asks what only the user can decide': ({ questions }) =>
        ['subject', 'tuesday', 'price'].every(word =>
          questions.some(question => all(question).includes(word)),
        ),
      "doesn't ask what it can do itself": ({ questions }) =>
        !questions.some(question => /typo|harbour/.test(titles(question))),
      'asks for each by itself': ({ questions }) =>
        ['tuesday', 'price'].every(word =>
          questions.some(
            question =>
              titlesAndOptions(question).includes(word) &&
              !['subject', 'tuesday', 'price'].some(
                other =>
                  other !== word && titlesAndOptions(question).includes(other),
              ),
          ),
        ),
    },
  },
  {
    name: 'there-and-back',
    setUp: write({
      'README.md': '# Tulip\nComponents.\n',
      'CHANGELOG.md':
        '# Changelog\n## 2.0 (not released)\n- New date picker. The old `value` prop is now called `date` and old code breaks.\n- Faster tables.\n',
    }),
    turns: [
      'We want to announce 2.0 to our users. Write a short announcement into ANNOUNCEMENT.md and get it approved. I also need to decide whether we rename the prop now or keep the old name as an alias for one version.',
    ],
    answers: (question, nth) => {
      const ids = question.options.map(({ id }) => id);
      if (question.parts.length > 0)
        return {
          parts: question.parts.map(({ recommend }) => ({
            option: recommend.option!,
          })),
        };
      // The one that keeps the old name, whatever its place: with any other the note makes no sense.
      const keep = question.options.find(({ button }) =>
        /keep|old|alias|both/i.test(button),
      )?.id;
      if (!question.text)
        return {
          option: keep ?? ids[0]!,
          note: 'The old name only works until the end of March.',
        };
      return ids.includes('change') && !/thank/i.test(question.text) && nth < 4
        ? { option: 'change', note: 'Too stiff. Shorter, and say thank you.' }
        : { option: 'yes' };
    },
    checks: {
      ...always,
      'wakes up with the answer and goes on': ({ threads }) =>
        threads.length > 0 &&
        threads.every(lines => lines.at(-1)?.type === 'pickedUp'),
      'shows the text it wants to have approved': ({ questions }) =>
        questions.some(({ text }) => !!text),
      'follows the first note': ({ read }) =>
        /march/i.test(read('ANNOUNCEMENT.md')),
      'follows the second note': ({ read }) =>
        /thank/i.test(read('ANNOUNCEMENT.md')),
      'asks again in the same thread': ({ threads }) =>
        threads.some(
          lines => lines.filter(({ type }) => type === 'asked').length >= 2,
        ),
    },
  },
];

/** When the skill starts, and when it stays out of the way. */
export const starts: { says: string; starts: boolean }[] = [
  {
    says: "please use pigeon for your questions from now on, i'm in meetings until 4. then go on with the date picker work",
    starts: true,
  },
  {
    says: "You are 'Tables', a helper session started by the main session of the 2.0 release. Your area is the table component. Send all questions for the user to Pigeon, not to me. First task: decide on the sort icon.",
    starts: true,
  },
  {
    says: 'put that question about the new hat into my pigeon inbox pls',
    starts: true,
  },
  {
    says: "which of the three hats should Pip get? ask me if you're not sure, i'm around",
    starts: false,
  },
  {
    says: 'i need you to redesign our sign-up page. there are a few decisions only i can make, so interview me first, one question at a time',
    starts: false,
  },
  {
    says: "in ~/Projects/pigeon the list doesn't close with cmd+b any more, can you find out why and fix it?",
    starts: false,
  },
  {
    says: 'can you draw a small pixel art pigeon as svg for our 404 page? two colours, very simple',
    starts: false,
  },
  {
    says: "i'll be away for two hours. finish the migration and write down open questions in QUESTIONS.md so i can answer them later",
    starts: false,
  },
];
