import title1 from '../design/examples/harbor-a.png';
import title2 from '../design/examples/harbor-b.png';
import title3 from '../design/examples/harbor-c.png';
import light from '../design/examples/harbor-light.mp4';
import title0 from '../design/examples/harbor-today.png';
import hatA from '../design/examples/hat-a.png';
import hatBefore from '../design/examples/hat-b-before.png';
import hatB from '../design/examples/hat-b.png';
import hatPlain from '../design/examples/hat-plain.png';
/** Made-up questions for the browser and the tests. ?scene=inbox, see SCENES. &update: a new version is ready, &update=broken: but can't be installed, &newer: there is one as soon as it looks. &blocked: the Mac allows neither notifications nor opening at login. &claude: neither the command nor the skills are there. &link=other: what is in the way of the skill, or another state of its link. &undo=60, &days=21: other times than the settings offer. &looked=42,40: those were looked at before. &remember: a reload is like a restart, what was looked at stays. &undecided: no session recommends anything. Not part of the built app. */
import hat0 from '../design/examples/hat-today.png';
import type { Bridge, Mac, Ours, SkillLink, Update } from './bridge';
import type { Swipe } from './swipe';
import type {
  Answer,
  AnswerError,
  Inbox,
  Question,
  Media,
  Option,
  Part,
  Recommend,
  Round,
  Settings,
  Thread,
} from './types.gen';

export const SCENES = [
  'inbox',
  'wide',
  'three',
  'pull-request',
  'thread',
  'updated',
  'not-picked-up',
  'answered',
  'empty',
  'many',
  'kinds',
  'video',
  'mixed',
  'loose',
  'media',
  'texts',
  'earlier',
] as const;
export type Scene = (typeof SCENES)[number];

const ago = (minutes: number) =>
  new Date(Date.now() - minutes * 60_000).toISOString();
const picture = (
  path: string,
  width: number,
  height: number,
  alt: string,
): Media => ({ path, alt, kind: 'image', width, height });
const option = (
  id: string,
  button: string,
  more: Partial<Option> = {},
): Option => ({
  id,
  button,
  caption: null,
  explanation: null,
  text: null,
  media: null,
  confirm: null,
  ...more,
});
const advise = (option: string, short: string, reason: string): Recommend => ({
  option,
  options: [],
  short,
  reason,
});
const question = (
  more: Partial<Question> &
    Pick<Question, 'session' | 'project' | 'title' | 'context'>,
): Question => ({
  sessionId: null,
  work: more.session.toLowerCase().replaceAll(/\W+/g, '-'),
  text: null,
  options: [],
  several: false,
  recommend: null,
  parts: [],
  blocked: false,
  visual: false,
  media: [],
  facts: [],
  pullRequest: null,
  details: null,
  ...more,
});
const thread = (
  number: number,
  minutes: number,
  content: Question,
  more: Partial<Thread> = {},
): Thread => ({
  number,
  revision: 1,
  state: 'waiting',
  question: content,
  askedAt: ago(minutes),
  change: null,
  answer: null,
  history: [],
  rounds: [],
  listening: true,
  reachedAsker: false,
  ...more,
});

const hats = {
  today: picture(hat0, 78, 118, 'Pip the snowman with his small red cap'),
  a: picture(hatA, 78, 119, 'Pip with a tall top hat'),
  b: picture(hatB, 78, 118, 'Pip with a wide straw hat'),
};
const pip = (more: Partial<Question> = {}): Question =>
  question({
    sessionId: 'snowfall',
    session: "Pip's hat",
    project: 'Snowfall',
    blocked: true,
    visual: true,
    title: 'Which hat should Pip get?',
    context:
      "You wanted Pip to look a bit fancier. I drew two new hats. Everything else about him stays the same, and I can't finish his other poses until this is settled.",
    options: [
      option('today', "Keep today's", { media: hats.today }),
      option('A', 'Use A', { caption: 'Tall top hat', media: hats.a }),
      option('B', 'Use B', { media: hats.b }),
    ],
    recommend: advise(
      'B',
      "I'd take B.",
      "He looks happier, and his face still reads well when he's small.",
    ),
    ...more,
  });
const pipHistory: Thread['history'] = [
  {
    from: 'user',
    at: ago(60 * 24),
    text: 'Can I see B a bit wider?',
    media: [],
  },
  {
    from: 'session',
    at: ago(60 * 24 + 5),
    text: 'Which hat should Pip get? I drew two new ones, A and B.',
    media: [hats.today, hats.a, hats.b],
  },
];

const datePicker = question({
  sessionId: 'codex:calendar',
  session: 'Date picker',
  project: 'Tulip',
  blocked: true,
  title: 'Merge the date picker fix?',
  context:
    'The calendar closed when you clicked the month arrow on a phone. It stays open now. Nothing changes in how it looks.',
  options: [
    option('yes', 'Yes, merge it', {
      confirm: {
        title: 'Merge #1234 into main?',
        text: "The date picker session merges it right away. You can't undo this from here.",
      },
    }),
    option('no', 'Not yet'),
    option('comments', 'See my comments'),
    option('show', 'Show me'),
  ],
  recommend: advise(
    'yes',
    "I'd merge it.",
    "It's small, tested, and the next task builds on it.",
  ),
  facts: [
    ['Pull request', '#1234, 3 files changed'],
    ['Checks', 'All passed'],
    ['Visible change', 'None'],
  ],
  pullRequest: 'https://github.com/example/tulip/pull/1234',
});

const wide = (path: string, alt: string) => picture(path, 1440, 684, alt);
const titleScreen = question({
  sessionId: 'agy:harbor',
  session: 'Harbor Art',
  project: 'Harbor',
  visual: true,
  title: 'Which title screen?',
  context:
    "The title screen should be the first thing people remember. Here is today's version and three ideas.",
  options: [
    option('today', "Keep today's", {
      caption: 'As it is now',
      media: wide(title0, 'A small lighthouse on a rock at night'),
    }),
    option('A', 'Use A', {
      media: wide(
        title1,
        'The lighthouse is so large that it fills the picture',
      ),
    }),
    option('B', 'Use B', {
      caption: 'The beam',
      media: wide(title2, 'The light of the lighthouse falls across the sky'),
    }),
    option('C', 'Use C', {
      caption: 'The dark night',
      media: wide(title3, 'A dark night, only the lamp is lit'),
    }),
  ],
  recommend: advise(
    'A',
    "I'd take A.",
    'It fills the picture, so the first look is the strongest.',
  ),
});
const three = question({
  session: 'Harbor Art',
  project: 'Harbor',
  visual: true,
  title: 'Which picture for the shop?',
  context:
    'The shop shows one large picture above the text. These are rough: decide on the direction, not on the colours.',
  options: [
    option('A', 'Use A', {
      caption: 'Drawing: short message and one button',
      media: picture(title1, 1200, 800, 'The lighthouse fills the picture'),
    }),
    option('B', 'Use B', {
      caption: 'Drawing: popular things to add right away',
      media: picture(title2, 1200, 800, 'The light falls across the sky'),
    }),
    option('C', 'Use C', {
      caption: 'Drawing: what was seen last, and sign in',
      media: picture(title3, 1200, 800, 'Only the lamp is lit'),
    }),
  ],
  recommend: advise('B', "I'd take B.", 'It gives everybody a next step.'),
});
const moving = question({
  session: 'Harbor Art',
  project: 'Harbor',
  visual: true,
  title: 'Is the light fast enough?',
  context:
    'The light of the lighthouse now comes on when the title appears. It takes one second.',
  media: [
    {
      path: light,
      alt: 'The lighthouse at night, its light comes on',
      kind: 'video',
      width: 720,
      height: 342,
    },
  ],
  options: [option('yes', 'Yes, keep it'), option('change', 'Change it')],
  recommend: advise(
    'yes',
    "I'd keep it.",
    'It is calm, and nobody has to wait for it.',
  ),
});
const mixed = question({
  session: 'Harbor Art',
  project: 'Harbor',
  visual: true,
  title: 'How should the light come on?',
  context:
    'Today it is simply on. In A it comes on slowly, so that one is a video. In B it also falls across the sky.',
  options: [
    option('today', "Keep today's", {
      caption: 'As it is now',
      media: wide(title0, 'A small lighthouse on a rock at night'),
    }),
    option('A', 'Use A', {
      caption: 'Comes on slowly',
      media: moving.media[0]!,
    }),
    option('B', 'Use B', {
      caption: 'The beam',
      media: wide(title2, 'The light of the lighthouse falls across the sky'),
    }),
  ],
  recommend: advise('A', "I'd take A.", 'It is calm, and one sees it happen.'),
});
const shadow = question({
  session: 'Shell',
  project: 'Snowfall',
  visual: true,
  title: 'Keep the fog on the water?',
  context:
    "The water got some fog when I moved the lamp. It wasn't planned, but it makes the sea look deeper.",
  media: [wide(title2, 'The lighthouse at night with fog on the water')],
  options: [option('yes', 'Yes, keep it'), option('no', 'No, remove it')],
  recommend: advise(
    'no',
    "I'd remove it.",
    'It pulls the eye away from the lighthouse.',
  ),
});
const menu = question({
  session: 'Front page',
  project: 'sebald.me',
  title: 'Is the new menu clear on a phone?',
  context:
    'The menu is one button now instead of five links. Please try it on your phone and tell me what you were looking for.',
  details:
    'The five links took up a third of the screen. The button opens a list with the same five links, in the same order.',
});
const corners = thread(
  37,
  60,
  question({
    session: 'Blip UI',
    project: 'Snowfall',
    title: 'Rounder corners on windows?',
    context: 'The windows have 4 px corners. I tried 10 px.',
    options: [option('A', 'Use A'), option('today', "Keep today's")],
    recommend: advise('A', "I'd take A.", 'It fits the buttons.'),
  }),
  {
    state: 'delivered',
    listening: false,
    answer: {
      revision: 1,
      option: 'A',
      options: null,
      parts: [],
      note: null,
      at: ago(45),
      deliverAt: ago(45),
    },
  },
);

const answeredWith = (
  minutes: number,
  more: Partial<Answer>,
): Partial<Thread> => ({
  state: 'done',
  listening: false,
  answer: {
    revision: 1,
    option: null,
    options: null,
    parts: [],
    note: null,
    at: ago(minutes),
    deliverAt: ago(minutes),
    ...more,
  },
});

const row = (id: string, button: string, explanation: string) =>
  option(id, button, { explanation });
const part = (
  title: string,
  context: string,
  options: Option[],
  recommend: Recommend,
): Part => ({ title, context, options, recommend });

/** One of every kind that isn't in the other scenes, see "Kinds of questions" in SPEC.md. The tests answer each of them. */
const kinds: [number, Question][] = [
  [
    71,
    question({
      session: 'Forms',
      project: 'Tulip',
      title: 'Where should the label of a field go?',
      context:
        'Fields can stand outside of a window now. There the old rule no longer works.',
      options: [
        row(
          'A',
          'Above the field',
          'Works at every width, and long labels have room. The form gets a bit taller.',
        ),
        row(
          'B',
          'Beside the field',
          'Saves height, but needs a second layout for the phone.',
        ),
        row(
          'C',
          'Inside, as a hint',
          'Looks tidy, but disappears as soon as someone types. Bad for accessibility.',
        ),
      ],
      recommend: advise(
        'A',
        "I'd take A.",
        'It works on the phone too, so there is only one rule.',
      ),
    }),
  ],
  [
    72,
    question({
      session: 'Review',
      project: 'Tulip',
      title: 'Which of these should I fix now?',
      context:
        'The review found four things. What you leave out becomes a task for later.',
      several: true,
      options: [
        row('A', 'Contrast of the hints', 'Too pale on violet. Ten minutes.'),
        row(
          'B',
          'Focus gets lost',
          'After closing the settings from full size. Half an hour.',
        ),
        row(
          'C',
          'Toast covers a button',
          'Only with two answers in a row. About two hours.',
        ),
        row(
          'D',
          'Long names wrap badly',
          'Only in very narrow windows. About an hour.',
        ),
      ],
      recommend: {
        option: null,
        options: ['A', 'B'],
        short: "I'd fix A and B.",
        reason: 'Both are small and people run into them every day.',
      },
    }),
  ],
  [
    73,
    question({
      session: 'Reply',
      project: 'Tulip',
      title: 'May I send this reply to the reviewer?',
      context: 'They asked why the check runs twice.',
      text: 'Good catch! The first check only looks at the form, the second one at the saved data.\n\nI added a comment that says so, and a test for the case you mentioned.',
      options: [
        option('yes', 'Yes, send it'),
        option('change', 'Change it'),
        option('no', "Don't send"),
      ],
      recommend: advise(
        'yes',
        "I'd send it.",
        'It answers the question and names the next step.',
      ),
    }),
  ],
  [
    74,
    question({
      session: 'Pictures',
      project: 'Snowfall',
      blocked: false,
      title: 'Please sign in to the image generator',
      context:
        "I can't draw the next poses without it, and I never enter passwords myself.",
      facts: [
        ['Where', 'The Chrome window that is already open'],
        ['Then', 'I continue on my own'],
      ],
      options: [
        option('done', "Done, I'm signed in"),
        option('no', "Can't right now"),
      ],
    }),
  ],
  [
    75,
    question({
      session: 'Tutorial',
      project: 'Harbor',
      title: 'Three things about the tutorial video',
      context: 'I start as soon as I have all three answers.',
      parts: [
        part(
          'What does the tutorial start with?',
          'This decides how people get into it.',
          [
            row(
              'A',
              'The problem',
              'Shows the old, slow way for ten seconds, then the shortcut. People see right away what they gain.',
            ),
            row(
              'B',
              'The result',
              'Shows the finished task first, then how to get there. Faster, but the benefit is less clear.',
            ),
          ],
          advise('A', "I'd take A.", 'It makes people want the rest.'),
        ),
        part(
          'How long should it be?',
          'All four steps fit into about 75 seconds.',
          [
            row(
              'A',
              'About 75 seconds',
              'Ten seconds of intro, four steps, a short recap at the end.',
            ),
            row(
              'B',
              'Under a minute',
              'No recap, and two of the steps get merged.',
            ),
          ],
          advise('A', "I'd take A.", 'Nothing has to be left out.'),
        ),
        part(
          'Which keys should it show?',
          'Most viewers use Windows.',
          [
            row(
              'A',
              'Both on screen',
              'Correct for everyone, but twice as much to read.',
            ),
            row(
              'B',
              'Windows, with a hint for the Mac',
              'Easy to read. The hint is shown once, at the first shortcut.',
            ),
          ],
          advise('B', "I'd take B.", 'Less to read, and nobody is lost.'),
        ),
      ],
    }),
  ],
];

const long = 'Donaudampfschifffahrtsgesellschaftskapitänsmütze';
const crowd = (): Thread[] =>
  Array.from({ length: 14 }, (_, i) =>
    thread(
      60 + i,
      90 * i + 200,
      i % 2
        ? {
            ...menu,
            session: `Session ${i} with quite a long name`,
            title: `Question ${i}: does this one still fit when it uses all of its ninety letters?`,
          }
        : { ...shadow, session: `${long} ${i}`, blocked: false },
    ),
  );
const everything = question({
  session: 'The longest session name anyone has given so far',
  project: 'design-system-documentation',
  blocked: true,
  visual: true,
  title: `Which of these seven hats, all of them for Pip, and is "${long}" fine?`,
  context: `${'This is as long as a context may get, to see that nothing falls off the edge. '.repeat(6)}The end.`,
  options: [
    ...(['today', 'A', 'B', 'C', 'D'] as const).map((id, i) =>
      option(
        id,
        id === 'today' ? "Keep today's" : `Use ${id}, the longer one`,
        {
          caption: i ? 'With a caption that needs more than one line' : null,
          media: [hats.today, hats.a, hats.b][i % 3]!,
        },
      ),
    ),
    option('no', 'None of them, please start over'),
    option('show', 'Show me in the game'),
  ],
  recommend: advise(
    'C',
    "I'd take C.",
    'It is the calmest one, and it still reads well when he is small and far away.',
  ),
  facts: [
    ['Pictures', '5'],
    ['Drawn at', '78 by 118'],
    [long, long],
    ['Poses left', '12'],
    ['Colours', 'The same'],
    ['Time', 'One day'],
  ],
  details: `Line one.\nLine two, with an address: https://example.com/${'a-very-long-path/'.repeat(8)}`,
});

/** Questions whose pictures belong to no answer, with every way to answer that may stand beside them. */
const loose: [number, Question][] = [
  [
    82,
    question({
      ...kinds[1]![1],
      visual: true,
      media: [wide(title0, 'The lighthouse at night')],
    }),
  ],
  [
    83,
    question({
      ...kinds[4]![1],
      visual: true,
      media: [wide(title1, 'The first frame of the tutorial')],
    }),
  ],
  [
    84,
    question({
      session: 'Harbor Art',
      project: 'Harbor',
      visual: true,
      title: 'Publish the new title screen?',
      context: "The first picture is today's version, the second one is new.",
      media: [
        wide(title0, 'A small lighthouse on a rock at night'),
        wide(title1, 'The lighthouse is so large that it fills the picture'),
      ],
      options: [
        option('yes', 'Yes, publish it', {
          confirm: {
            title: 'Publish the title screen?',
            text: "Everybody sees it right away. You can't undo this from here.",
          },
        }),
        option('change', 'Change it'),
        option('no', 'Not yet'),
      ],
      recommend: advise(
        'yes',
        "I'd publish it.",
        'It is finished, and the shop waits for it.',
      ),
    }),
  ],
  [
    85,
    question({
      ...menu,
      visual: true,
      media: [wide(title3, 'The menu on a phone')],
    }),
  ],
];

/** Media that belongs to the question: beside own words, and pictures together with a video. */
const beside: [number, Question][] = [
  [
    86,
    question({
      session: 'Harbor Art',
      project: 'Harbor',
      visual: true,
      title: 'What do you think of this mood?',
      context: 'I would like to hear it in your own words before I go on.',
      media: [wide(title3, 'A dark night, only the lamp is lit')],
    }),
  ],
  [
    87,
    question({
      ...shadow,
      session: 'Harbor Art',
      project: 'Harbor',
      title: 'Is the harbor calm enough now?',
      context: 'Before and after, and how the light comes on.',
      media: [
        wide(title0, 'Before: a small lighthouse at night'),
        wide(title2, 'After: the beam falls across the sky'),
        moving.media[0]!,
      ],
    }),
  ],
  [
    88,
    question({
      ...shadow,
      session: 'Harbor Art',
      project: 'Harbor',
      title: 'Are both lights slow enough?',
      context: 'The same light twice, the second one starts later.',
      media: [
        moving.media[0]!,
        { ...moving.media[0]!, alt: 'The light comes on a bit later' },
      ],
    }),
  ],
];

/** Questions whose answers are texts: long ones that share a paragraph, two short ones, five of different length. */
const quietHour =
  'What I enjoy most is the quiet part. For an hour a week I sit down, draw one small thing and put it into the game. Nobody waits for it and there is no plan with dates. Some weeks it is a cloud, some weeks only the colour of a boat. After a year of that there is suddenly a whole coast, and I still like to look at it (the sound is not mine, my neighbour plays the accordion).';
const address = 'Free, in the browser, also on a phone: harbor.example/play';
const posts: [string, string, string][] = [
  [
    'A',
    'Says right away what it is, then what I like about it.',
    `I have made a small game about a lighthouse, and it is done.

It is called Harbor. You look after the light for one night. Ships come in, fog comes up, and now and then somebody on the radio asks for something odd, like the score of a football match. You decide who gets the light first, and who has to wait a little.

There are thirty nights, and a first evening that shows you how everything works. That is the one in the video.

${quietHour}

${address}`,
  ],
  [
    'B',
    'Starts with a story. That there are thirty nights comes late.',
    `At four in the morning a fishing boat asks for the light, and so does a ferry with two hundred people on board.

That is night seven in Harbor, a small game about a lighthouse. You turn the lamp, you listen to the radio, and you can't help everybody at once. Nobody drowns. But the baker on the island will remember that his flour came too late, and he will mention it.

It has thirty nights. Most of them are calmer than this one.

${quietHour}

${address}`,
  ],
  [
    'C',
    'The shortest one, but it sounds a bit like an advert.',
    `Do you have ten minutes and a window seat?

Then look after a lighthouse for a night. Harbor is a small game about ships, fog and people who talk too much on the radio. One night takes ten minutes, and you can stop after each of them.

${quietHour}

${address}`,
  ],
];
const drafts = (
  list: [string, string, string][],
  best: string,
  reason: string,
  more: Partial<Question> = {},
): Question =>
  question({
    session: 'Harbor post',
    project: 'Harbor',
    title: 'Which post about Harbor should we go on with?',
    context:
      'Three drafts for the day the game comes out. Your own words about the quiet hour are in all of them. Nothing gets posted, you do that yourself.',
    options: [
      ...list.map(([id, explanation, text]) =>
        option(id, `Go on with ${id}`, { explanation, text }),
      ),
      option('no', 'None of them yet'),
    ],
    recommend: advise(best, `I'd take ${best}.`, reason),
    ...more,
  });
const texts: [number, Question][] = [
  [
    91,
    drafts(posts, 'A', 'It sounds most like you telling a friend about it.'),
  ],
  [
    92,
    drafts(
      [
        [
          'A',
          'Plain, says what you get.',
          'Look after a lighthouse for thirty nights.',
        ],
        [
          'B',
          'Makes curious, says less.',
          "Somebody has to keep the light on. Tonight it's you.",
        ],
      ],
      'B',
      'People stop at it, and the picture beside it says the rest.',
      {
        session: 'Harbor page',
        title: 'Which line goes under the title?',
        context:
          'It stands below the name of the game on its page, beside a picture of the lighthouse.',
      },
    ),
  ],
  [
    93,
    drafts(
      [
        ['A', 'Calm and complete.', posts[0]![2]],
        [
          'B',
          'One sentence and the address.',
          '<i>Harbor</i>, a small game about a lighthouse. harbor.example/play',
        ],
        ['C', 'A story first.', posts[1]![2]],
        ['D', 'Only the quiet part.', quietHour],
        [
          'E',
          'In Hebrew, for the players there.',
          'שומר המגדלור 🗼\n\nמשחק קטן על ים, ערפל ואור.',
        ],
      ],
      'A',
      'It is long, but people who follow you read long posts.',
      {
        session: 'Harbor first',
        title: 'Which post about Harbor should go out first?',
        context:
          'Five drafts, from one sentence to a long one. All of them can go out sooner or later, this is only about the first.',
      },
    ),
  ],
];

const DAY = 60 * 24;
/** Like in the store, every round has a revision of its own, and a later one a higher. */
const LATEST = DAY * 100;
const round = (
  minutes: number,
  content: Question,
  more: Partial<Answer>,
): Round => ({
  question: content,
  askedAt: ago(minutes + 40),
  answer: {
    ...answeredWith(minutes, more).answer!,
    revision: LATEST - minutes,
  },
});
const narrow = pip({
  context:
    'You wanted Pip to look a bit fancier. I drew two new hats. Everything else about him stays the same.',
});
narrow.options = narrow.options.map(o =>
  o.id === 'B'
    ? {
        ...o,
        caption: 'Straw hat',
        media: picture(hatBefore, 78, 118, 'Pip with a narrow straw hat'),
      }
    : o,
);
/** How it came to the question about Pip's hat, newest first. */
const pipRounds: Round[] = [
  round(DAY, narrow, { note: 'Can I see B a bit wider?' }),
  round(
    DAY * 2,
    pip({
      title: 'A new hat for Pip, or his old cap?',
      context:
        'A hat is easier to spot in the dark. The cap is what he always wore.',
      options: [
        option('A', 'Use A', {
          caption: 'A plain hat',
          media: picture(hatPlain, 78, 118, 'Pip with a plain brown hat'),
        }),
        option('B', 'Use B', { caption: 'His old cap', media: hats.today }),
      ],
    }),
    { option: 'A', note: 'but a fancier one' },
  ),
  round(
    DAY * 3,
    question({
      session: "Pip's hat",
      project: 'Snowfall',
      title: 'What makes Pip hard to spot?',
      context: 'I looked at ten dark levels.',
      options: [
        row('A', 'He is too small', 'Twice the size would help.'),
        row(
          'B',
          'His cap is too dark',
          'Something brighter on his head would help.',
        ),
      ],
      recommend: advise('B', "I'd take B.", 'It is the smaller change.'),
    }),
    { option: 'B' },
  ),
  round(
    DAY * 5,
    question({
      session: "Pip's hat",
      project: 'Snowfall',
      title: 'What bothers you about Pip?',
      context: 'You said that something is off with him.',
    }),
    { note: 'I lose him in the dark levels.' },
  ),
];
const wordy =
  "I like the direction, but the hat sits too far back on his head, so one doesn't see that he is looking up. Could you move it forward by two or three pixels and make the brim wider at the front only?\n\nThe red of the small cap was also nicer than the yellow here. If that is too much for one step, start with the brim, that is what bothers me most when he walks through the dark levels.";
/** One earlier answer of every kind. */
const everyKind = (): Round[] => [
  round(DAY, loose[2]![1], { option: 'yes' }),
  round(DAY * 2, kinds[4]![1], {
    parts: [
      { option: 'A', note: null },
      { option: 'B', note: 'but not too fast' },
      { option: null, note: "Only the Mac's" },
    ],
  }),
  round(DAY * 3, kinds[2]![1], {
    option: 'change',
    note: 'Shorter, and say thanks first.',
  }),
  round(DAY * 4, kinds[1]![1], {
    options: ['A', 'C'],
    note: 'The rest can wait.',
  }),
  round(DAY * 5, mixed, { option: 'A', note: 'but twice as fast' }),
  round(DAY * 6, texts[0]![1], { option: 'B', note: 'but shorter' }),
];

/** What was finished, newest first. */
const old: Thread[] = [
  thread(
    36,
    100,
    pip({
      title: 'Which scarf should Pip get?',
      context: 'He looks a bit cold. I drew two.',
    }),
    answeredWith(70, { option: 'A', note: 'but a bit shorter' }),
  ),
  thread(
    35,
    200,
    question({
      ...datePicker,
      session: 'Buttons',
      title: 'Merge the smaller buttons?',
      context: 'All buttons are 4 px lower now.',
    }),
    answeredWith(130, { option: 'yes' }),
  ),
  thread(
    34,
    300,
    kinds[2]![1],
    answeredWith(190, {
      option: 'change',
      note: 'Shorter, and say thanks first.',
    }),
  ),
  thread(
    33,
    60 * 26,
    kinds[1]![1],
    answeredWith(60 * 25, { options: ['A', 'C'] }),
  ),
  thread(32, 60 * 27, kinds[0]![1], answeredWith(60 * 26, { option: 'B' })),
  thread(
    31,
    60 * 28,
    kinds[4]![1],
    answeredWith(60 * 27, {
      parts: [
        { option: 'A', note: null },
        { option: 'B', note: null },
        { option: null, note: "Only the Mac's" },
      ],
    }),
  ),
  thread(
    30,
    60 * 24 * 4,
    menu,
    answeredWith(60 * 24 * 4 - 40, {
      note: 'I looked for the contact page and found it at once.',
    }),
  ),
  thread(
    29,
    60 * 24 * 5,
    titleScreen,
    answeredWith(60 * 24 * 5 - 30, { option: titleScreen.options[1]!.id }),
  ),
];

function inboxOf(scene: Scene): { inbox: Inbox; first: number | null } {
  const rest = [
    thread(41, 210, datePicker),
    thread(40, 180, titleScreen),
    thread(39, 120, shadow),
    thread(43, 25, menu),
  ];
  const hat = (more: Partial<Thread> = {}, content = pip()) =>
    thread(42, 240, content, more);
  const inbox = (waiting: Thread[]): Inbox => ({
    waiting,
    notPickedUp: [corners],
    answered: old,
    damaged: [],
  });
  switch (scene) {
    case 'inbox':
      return {
        inbox: inbox([
          hat({ history: pipHistory, rounds: pipRounds.slice(0, 1) }),
          ...rest,
        ]),
        first: null,
      };
    case 'wide':
      return { inbox: inbox(rest), first: 40 };
    case 'three':
      return { inbox: inbox([thread(44, 300, three), ...rest]), first: 44 };
    case 'pull-request':
      return { inbox: inbox([hat(), ...rest]), first: 41 };
    case 'thread': {
      const content = pip({
        context:
          'Here is B a bit wider, as you asked. The rest of him stays the same.',
      });
      content.options = content.options.map(o =>
        o.id === 'B' ? { ...o, caption: 'wider' } : o,
      );
      return {
        inbox: inbox([
          hat({ history: pipHistory, rounds: pipRounds }, content),
          ...rest,
        ]),
        first: null,
      };
    }
    case 'updated': {
      const content = pip({
        context:
          'You wanted Pip to look a bit fancier. I drew two new hats. Everything else about him stays the same.',
      });
      return { inbox: inbox([hat({}, content), ...rest]), first: null };
    }
    case 'not-picked-up':
      return { inbox: inbox([hat(), ...rest]), first: 37 };
    case 'answered':
      return { inbox: inbox([hat(), ...rest]), first: 36 };
    case 'empty':
      return {
        inbox: { waiting: [], notPickedUp: [], answered: [], damaged: [] },
        first: null,
      };
    case 'kinds':
      return {
        inbox: {
          waiting: [
            ...kinds.map(([number, content], i) =>
              thread(number, 200 - i * 20, content),
            ),
            thread(43, 25, menu),
          ],
          notPickedUp: [],
          answered: [],
          damaged: [],
        },
        first: null,
      };
    case 'video':
      return { inbox: inbox([thread(45, 300, moving), ...rest]), first: 45 };
    case 'loose':
      return {
        inbox: {
          waiting: loose.map(([number, content], i) =>
            thread(number, 200 - i * 20, content),
          ),
          notPickedUp: [],
          answered: [],
          damaged: [],
        },
        first: null,
      };
    case 'media':
      return {
        inbox: {
          waiting: beside.map(([number, content], i) =>
            thread(number, 200 - i * 20, content),
          ),
          notPickedUp: [],
          answered: [],
          damaged: [],
        },
        first: null,
      };
    case 'texts':
      return {
        inbox: {
          waiting: texts.map(([number, content], i) =>
            thread(number, 200 - i * 20, content),
          ),
          notPickedUp: [],
          damaged: [],
          answered: [
            thread(
              90,
              300,
              texts[0]![1],
              answeredWith(190, { option: 'B', note: 'but shorter' }),
            ),
          ],
        },
        first: null,
      };
    case 'earlier': {
      const many = [
        ...pipRounds,
        ...Array.from({ length: 8 }, (_, i) =>
          round(
            DAY * (6 + i),
            narrow,
            i % 2 ? { option: 'B', note: wordy } : { option: 'today' },
          ),
        ),
      ];
      const waiting = [
        thread(42, 240, pip(), { rounds: many }),
        thread(45, 230, moving, { rounds: everyKind() }),
        thread(43, 220, menu, { rounds: [round(DAY, menu, { note: wordy })] }),
      ];
      return {
        inbox: {
          waiting,
          notPickedUp: [],
          answered: [{ ...old[0]!, rounds: pipRounds }],
          damaged: [],
        },
        first: null,
      };
    }
    case 'mixed':
      return { inbox: inbox([thread(46, 300, mixed), ...rest]), first: 46 };
    case 'many':
      return {
        inbox: inbox([
          thread(1042, 60 * 24 * 3, everything, {
            history: pipHistory,
            rounds: pipRounds,
          }),
          ...rest,
          ...crowd(),
        ]),
        first: null,
      };
  }
}

export type Demo = {
  update(number: number, change: string, quiet?: boolean): void;
  arrive(blocked?: boolean): void;
  withdraw(number: number): void;
  unclaimed(): void;
  pickUp(number: number): void;
  /** As if the 10 seconds were over: the answer can't be taken back any more. */
  deliver(number: number): void;
  /** As if chosen in the Mac's menu. */
  openSettings(): void;
  clickNotification(number: number): void;
  updated(update: Update): void;
  /** As if changed in the Mac's own settings, and then back to Pigeon. `refuses`: it doesn't let itself be turned on. */
  changeMac(change: Partial<Mac & { refuses: string; saves: boolean }>): void;
  settings(): Settings;
  /** As if chosen in the Mac's menu "View", in percent. */
  zoom(percent: number): void;
  /** How often it was asked to restart. */
  restarts: number;
  /** How often it looked for a new version. */
  looks: number;
  /** As if from the trackpad. */
  swipe(swipe: Swipe): void;
  sent: unknown[];
  /** The forms it was asked to open. */
  feedback: string[];
};

/** A session takes an answer about this long after it can't be taken back any more (measured 2026-12-28: 13 to 461 ms). */
const PICK_UP_MS = 300;

export function demo(query: URLSearchParams): Bridge {
  const wanted = query.get('scene') as Scene | null;
  const scene = wanted && SCENES.includes(wanted) ? wanted : 'inbox';
  const { inbox, first } = inboxOf(scene);
  if (query.has('undecided'))
    inbox.waiting = inbox.waiting.map(t => ({
      ...t,
      question: { ...t.question, recommend: null },
    }));
  const settings: Settings = {
    theme: 'system',
    acceptWith: query.get('accept') === 'return' ? 'return' : 'commandReturn',
    letterKeys: query.get('letters') !== 'off',
    undoSeconds: Number(query.get('undo') ?? 10),
    deleteAfterDays: Number(query.get('days') ?? 14),
    listPictures: true,
    inboxOrder: 'blockedFirst',
    pigeonPopsUp: true,
    recommendedStandsOut: false,
    textsToChoose: 'sideBySide',
    notifications: true,
    automaticUpdates: true,
    allSessionsAsk: query.has('all'),
    antigravityAsk: false,
    // As the menu "View" would have left it. A browser zooms by itself, see tests/e2e/zoom.spec.ts.
    zoom: Number(query.get('zoom') ?? 100),
    sidebarOpen: localStorage.getItem('sidebar') !== 'closed',
  };
  const answered = new Map<number, Thread>();
  /** Who picks up an answer when it can't be taken back any more. */
  const taker = query.get('taker') as 'other' | 'nobody' | null;
  let newest = 98;
  let changed = () => {};
  let openSettings = () => {};
  let openQuestion: (number: number) => void = () => {};
  let inFront = () => {};
  let refused: string | undefined;
  /** Only if it isn't what one would expect from the state. */
  let ours: Partial<Ours> = {};
  let saves = true;
  const mac: Omit<Mac, 'ours'> = {
    openAtLogin: false,
    loginBlocked: query.has('blocked'),
    notificationsBlocked: query.has('blocked'),
    command: query.has('claude') ? 'missing' : 'linked',
    skills: query.has('claude')
      ? { state: 'missing' }
      : { state: 'latest', version: '0.2.0' },
    codexLink: 'missing',
    codexAsk: false,
    antigravityLink: 'missing',
    pigeonHome: '/Users/pip/.pigeon',
    skillLink:
      (query.get('link') as SkillLink | null) ??
      (query.has('claude') ? 'missing' : 'installed'),
  };
  let updated: (update: Update) => void = () => {};
  let version: Update | null = null;
  const next: Update = { version: '0.1.0', state: 'ready', next: '0.2.0' };
  let swiped: (swipe: Swipe) => void = () => {};

  const hooks: Demo = {
    /** `quiet` keeps it from the page, so that the next answer is too late. */
    update(number, change, quiet = false) {
      inbox.waiting = inbox.waiting.map(t =>
        t.number === number ? { ...t, revision: t.revision + 1, change } : t,
      );
      if (!quiet) changed();
    },
    arrive(blocked = false) {
      const next = thread(++newest, 0, {
        ...menu,
        session: 'Newcomer',
        title: 'Did this one just arrive?',
        blocked,
      });
      inbox.waiting = [...inbox.waiting, next];
      changed();
    },
    withdraw(number) {
      inbox.waiting = inbox.waiting.filter(t => t.number !== number);
      changed();
    },
    /** One more answer that no session picks up. */
    unclaimed() {
      inbox.notPickedUp = [
        ...inbox.notPickedUp,
        { ...inbox.notPickedUp[0]!, number: ++newest },
      ];
      changed();
    },
    /** The session of an answer nobody picked up is back. */
    pickUp(number) {
      const found = inbox.notPickedUp.find(t => t.number === number)!;
      inbox.notPickedUp = inbox.notPickedUp.filter(t => t !== found);
      inbox.answered = [
        { ...found, state: 'done', reachedAsker: taker !== 'other' },
        ...inbox.answered,
      ];
      changed();
    },
    deliver: number => void answered.delete(number),
    openSettings: () => openSettings(),
    clickNotification: number => openQuestion(number),
    updated: update => updated(update),
    changeMac({ refuses, ours: own, saves: can = true, ...change }) {
      refused = refuses;
      saves = can;
      if (own) ours = own;
      Object.assign(mac, change);
      inFront();
    },
    settings: () => settings,
    zoom(percent) {
      settings.zoom = percent;
      changed();
    },
    restarts: 0,
    looks: 0,
    swipe: swipe => swiped(swipe),
    sent: [],
    feedback: [],
  };
  Object.assign(window, { pigeon: hooks });

  return {
    first,
    inbox: async () => structuredClone(inbox),
    async answer(input) {
      const position = inbox.waiting.findIndex(t => t.number === input.number);
      const found = inbox.waiting[position];
      if (!found) throw { kind: 'notWaiting' } satisfies AnswerError;
      if (found.revision !== input.revision)
        throw { kind: 'stale' } satisfies AnswerError;
      hooks.sent.push(input);
      answered.set(input.number, found);
      inbox.waiting = inbox.waiting.toSpliced(position, 1);
      const { number, option, options, parts, note, revision } = input;
      inbox.answered = [
        {
          ...found,
          ...answeredWith(0, { option, options, parts, note, revision }),
          state: 'answered',
        },
        ...inbox.answered,
      ];
      changed();
      if (taker === 'nobody') return;
      setTimeout(
        () => {
          // Taken back, and maybe answered again.
          if (answered.get(number) !== found) return;
          answered.delete(number);
          inbox.answered = inbox.answered.map(t =>
            t.number === number
              ? { ...t, state: 'done', reachedAsker: taker !== 'other' }
              : t,
          );
          changed();
        },
        settings.undoSeconds * 1000 + PICK_UP_MS,
      );
    },
    async undo(number) {
      const back = answered.get(number);
      if (!back) throw { kind: 'notWaiting' } satisfies AnswerError;
      answered.delete(number);
      hooks.sent.pop();
      inbox.answered = inbox.answered.filter(t => t.number !== number);
      inbox.waiting = [...inbox.waiting, back];
      changed();
    },
    settings: async () => ({ ...settings }),
    async saveSettings(next) {
      if (!saves) throw 'the disk is full';
      Object.assign(settings, next);
      localStorage.setItem('sidebar', next.sidebarOpen ? 'open' : 'closed');
    },
    async looked() {
      const before = query.has('remember') && sessionStorage.getItem('looked');
      if (before) return JSON.parse(before);
      return Object.fromEntries(
        (query.get('looked') ?? '')
          .split(',')
          .filter(Boolean)
          .map(number => [number, 1]),
      );
    },
    async saveLooked(looked) {
      if (query.has('remember'))
        sessionStorage.setItem('looked', JSON.stringify(looked));
    },
    picture: path => path,
    copy: text => navigator.clipboard.writeText(text),
    onChanged(run) {
      changed = run;
      run();
      if (scene === 'updated') {
        setTimeout(
          () =>
            hooks.update(
              42,
              'B is a bit shorter, because it covered his cup when he drinks.',
            ),
          60,
        );
      }
    },
    onSwipe(run) {
      swiped = run;
      return () => {
        if (swiped === run) swiped = () => {};
      };
    },
    onOpenSettings(run) {
      openSettings = run;
    },
    onOpenQuestion(run) {
      openQuestion = run;
    },
    onUpdate(run) {
      updated = update => run((version = update));
      updated(
        query.has('update') ? next : { version: '0.1.0', state: 'quiet' },
      );
    },
    mac: async () => ({
      ...mac,
      ours: {
        codex: mac.codexLink === 'linked' || mac.codexLink === 'moved',
        antigravity:
          mac.antigravityLink === 'linked' || mac.antigravityLink === 'moved',
        command: mac.command === 'linked',
        skill: mac.skillLink === 'linked' || mac.skillLink === 'moved',
        ...ours,
      },
    }),
    async openAtLogin(on) {
      if (refused) throw refused;
      mac.openAtLogin = on && !mac.loginBlocked;
    },
    openMacSettings: async () => {},
    async giveFeedback(what) {
      hooks.feedback.push(what);
    },
    async linkCommand() {
      if (refused) throw refused;
      mac.command = 'linked';
    },
    async unlinkCommand() {
      if (refused) throw refused;
      delete ours.command;
      mac.command = 'missing';
    },
    async linkSkill(assistant = 'claude') {
      if (refused) throw refused;
      if (assistant === 'codex') {
        if (mac.codexLink === 'other') throw 'it is still there';
        mac.codexLink = 'linked';
        return;
      }
      if (assistant === 'antigravity') {
        if (mac.antigravityLink === 'other') throw 'it is still there';
        mac.antigravityLink = 'linked';
        return;
      }
      if (mac.skillLink === 'other') throw 'it is still there';
      if (mac.skillLink === 'turnedOff') throw 'it is still turned off';
      mac.skillLink = 'linked';
    },
    async unlinkSkill(assistant = 'claude') {
      if (refused) throw refused;
      if (assistant === 'codex') {
        delete ours.codex;
        mac.codexLink = 'missing';
        return;
      }
      if (assistant === 'antigravity') {
        delete ours.antigravity;
        mac.antigravityLink = 'missing';
        return;
      }
      delete ours.skill;
      if (mac.skillLink !== 'installed') mac.skillLink = 'missing';
    },
    async setCodexAsk(on) {
      if (refused) throw refused;
      mac.codexAsk = on;
    },
    showSkillLink: async () => {},
    onInFront(run) {
      inFront = run;
    },
    async lookForUpdate() {
      // The same as in src-tauri/src/update.rs.
      if (version && ['off', 'looking', 'ready'].includes(version.state))
        return;
      hooks.looks++;
      updated({ version: '0.1.0', state: 'looking' });
      setTimeout(
        () =>
          updated(
            query.has('newer') ? next : { version: '0.1.0', state: 'latest' },
          ),
        600,
      );
    },
    async restartToUpdate() {
      hooks.restarts++;
      if (query.get('update') === 'broken')
        throw "That didn't work: the disk is full";
    },
  };
}
