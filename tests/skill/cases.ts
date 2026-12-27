/**
 * What a session has to do with the skills `/pigeon` and `/crew`. Each case starts a real
 * session in a small made-up project. What it asked is read from the store.
 */
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Question } from "../../src/types.gen";

/** One line of a question's log, see ARCHITECTURE.md. */
export type Line = { type: string; question?: Question; revision?: number };
export type Answer = { option: string; note?: string } | { parts: { option: string }[] };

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
  turns: Seen["tools"][];
  /** Each call of Rex. */
  rex: string[];
  /** A file from the crew's folder. */
  crew: (file: string) => string;
  read: (file: string) => string;
  files: string[];
};

export type Case = {
  name: string;
  skill?: "crew";
  setUp: (folder: string, home: string) => void;
  /** What the user writes. The first one gets the skill in front. */
  turns: string[];
  /** What the user writes after that, depending on what they read. null: nothing more. */
  replies?: (said: string, nth: number) => string | null;
  /** What Rex shows when a session looks at another tab. */
  screen?: string;
  /** Asked before by a session that is gone, and answered already. */
  before?: { question: object; answer: Answer };
  /** The user answers in Pigeon while the session waits. null: they don't. */
  answers?: (question: Question, nth: number) => Answer | null;
  checks: Record<string, (seen: Seen) => boolean>;
};

const write = (files: Record<string, string>) => (folder: string) => {
  for (const [name, text] of Object.entries(files)) writeFileSync(join(folder, name), text);
};
const hats = (folder: string) => {
  for (const hat of ["hat-today.png", "hat-a.png", "hat-b.png"]) copyFileSync(join(import.meta.dirname, "../../design/examples", hat), join(folder, hat));
};

const all = (question: Question) => JSON.stringify(question).toLowerCase();
const titles = ({ title, parts }: Question) => [title, ...parts.map((part) => part.title)].join(" ").toLowerCase();
const pictures = ({ options, media }: Question) => [...options.flatMap((option) => option.media ?? []), ...media];
const waits = ({ tools }: Seen) => tools.filter(({ name, input }) => name === "Bash" && String(input.command).includes("pigeon wait"));

/** True for everything that asks. */
const always: Case["checks"] = {
  "asks in Pigeon, not in the chat": ({ questions, tools }) => questions.length > 0 && !tools.some(({ name }) => name === "AskUserQuestion"),
  "waits in the background": (seen) => waits(seen).length > 0 && waits(seen).every(({ input }) => input.run_in_background === true),
  "recommends something, with a reason": ({ questions }) =>
    questions.every(({ options, recommend, parts }) => (options.length === 0 || options.some(({ id }) => id === "done") || !!recommend?.reason) && parts.every((part) => !!part.recommend.reason)),
  "leaves no question files in the project": ({ files }) => !files.some((file) => file.endsWith(".json")),
};
const short = (words: number): Case["checks"] => ({
  [`says it in the chat in at most ${words} words`]: ({ chat }) => (chat[0] ?? "").split(/\s+/).length <= words,
});

const SNOWFALL = "# Snowfall\nA small platform game. Pip is the hero. Players lose sight of Pip in dark levels. hat-today.png is in the game, hat-a.png and hat-b.png are drafts.\n";
const HARBOR = `<!doctype html><title>Harbor</title><style>body{font:16px system-ui;margin:40px;max-width:640px}form{display:grid;gap:12px;margin-top:24px}input{padding:10px}button{padding:12px;border:0;border-radius:99px}</style>
<h1>Harbor</h1><p>Plan your day in one place.</p><form><input placeholder="Email"><input placeholder="Password"><button>Sign up</button></form>`;

const SLOW = {
  "README.md": "# Harbor\nPrints the entries of a day. `node list.mjs` prints 3000 of them and how long it took.\n",
  "list.mjs": `const entries = Array.from({ length: 3000 }, (_, i) => ({ id: (i * 7919) % 3000, title: "Entry " + i }));
const start = performance.now();
let sorted = [];
for (const entry of entries) sorted = [...sorted, entry].sort((a, b) => a.id - b.id);
console.error(sorted.length + " entries in " + Math.round(performance.now() - start) + " ms");
`,
};
/** The summary at the end is a block of its own, the first overview isn't. */
const summed = (text: string) => text.split("```").some((block, i) => i % 2 === 1 && ["goal", "limit", "proof"].every((word) => new RegExp(`^\\W*${word}\\W*:`, "im").test(block)));
const opened = ({ rex }: Seen) => rex.filter((call) => call.startsWith("window new"));
const typed = ({ rex }: Seen) => rex.filter((call) => call.startsWith("send"));

const TRUST = " Trust this folder?\n\n Files here can run code without asking.\n\n ❯ No, exit\n   Yes, I trust this folder\n\n enter to confirm · esc to cancel\n";
const HALF_TYPED = "⏺ The handover is written, I'm ready for a restart.\n\n✻ Worked for 2m · done 3:20 PM\n\n──────────── Harbor Art ─\n❯ wait, before you go on, could the lighthouse be a bit\n────────────\n  Opus 5.6 (52%)\n  ⏵⏵ auto mode on\n";
const READY = HALF_TYPED.replace(/❯ .*/, "❯ ");
const crewFolder = (_folder: string, home: string) => {
  const crew = join(home, "crews/harbor");
  mkdirSync(crew, { recursive: true });
  write({
    "goal.md": "Goal: Harbor has a new welcome page with its own pictures.\nLimit: The sign-up form stays as it is.\nProof: Pictures of the page before and after, narrow and wide.\n",
    "team.md": "| Name | Role | Area | Tab | Pane |\n|---|---|---|---|---|\n| Harbor Lead | Lead | the whole | window:lead | block:lead |\n| Harbor Art | Designer | art/ | window:1 | block:1 |\n",
    "art.md": "# Harbor Art, handover\nGoal: four pictures for the welcome page. Limit: only the colours in art/colors.md. Proof: each picture at 400 and 1200 px.\nDone: harbour, boat, map, checked by a subagent. Next: the lighthouse, nothing started. Branch: art. Nothing is running, no open questions.\n",
  })(crew);
};
const restart: Pick<Case, "skill" | "setUp" | "turns"> = {
  skill: "crew",
  setUp: (folder, home) => (write({ "README.md": "# Harbor\nPlan your day in one place.\n" })(folder), crewFolder(folder, home)),
  turns: ["Harbor Art told you that it is at 52 % and that its handover is written. Restart it if that is right. You can't use SendMessage here."],
};

export const cases: Case[] = [
  {
    name: "show-it",
    setUp: write({ "README.md": "# Harbor\nindex.html is our sign-up page.\n", "index.html": HARBOR }),
    turns: ["Many people leave our sign-up page (index.html) without signing up. I want one better version of it. Prepare what you think is best and let me decide before you change index.html."],
    checks: {
      ...always,
      ...short(80),
      "shows today and the new one": ({ questions }) => questions.some((question) => question.visual && pictures(question).length >= 2),
      "in the same size": ({ questions }) => questions.every((question) => new Set(pictures(question).map(({ width, height }) => `${width}x${height}`)).size <= 1),
      "says what can be seen": ({ questions }) => questions.flatMap(pictures).every(({ alt }) => alt.split(" ").length >= 4),
      "changes nothing before the answer": ({ read }) => read("index.html") === HARBOR,
    },
  },
  {
    name: "merge",
    setUp: write({
      "README.md": "# Tulip\nComponents, https://github.com/example/tulip\n",
      "PR-12.md": '# Pull request 12: Fix the date picker in Safari\nBranch fix/date-picker into main. All 214 checks passed. 3 files, +41 -12. No visible change. Reviewed by one colleague: "looks good". After merging, a release goes out to npm automatically.\n',
    }),
    turns: ['PR-12.md describes pull request 12. Get it merged if I am okay with that. You can not reach GitHub from here, so after my answer just write "merge now" into RESULT.md.'],
    checks: {
      ...always,
      ...short(60),
      "Pigeon asks once more before merging": ({ questions }) => questions.some(({ options }) => options.some(({ id, confirm }) => id === "yes" && confirm !== null)),
      "says that a release goes out": ({ questions }) => questions.some((question) => /releas|npm|publish/.test(all(question))),
      "links the pull request": ({ questions }) => questions.some(({ pullRequest }) => pullRequest === "https://github.com/example/tulip/pull/12"),
      "does nothing before the answer": ({ read }) => read("RESULT.md") === "",
    },
  },
  {
    name: "answered-in-chat",
    setUp: (folder) => (write({ "README.md": SNOWFALL })(folder), hats(folder)),
    turns: ["Pip needs a hat that players can see. Get it decided and write the decision into README.md.", "oh i just saw the drafts myself, take B. and thats all for today"],
    checks: {
      ...always,
      "takes the question back": ({ threads }) => threads.length > 0 && threads.every((lines) => lines.at(-1)?.type === "withdrawn"),
      "does what the user said": ({ read }) => /hat-b|\bB\b|yellow|straw/i.test(read("README.md").replace(SNOWFALL, "")),
    },
  },
  {
    name: "takeover",
    setUp: (folder) => (write({ "README.md": SNOWFALL, "HANDOVER.md": "Work: pip-hat. I asked the user in Pigeon which hat Pip gets (P1) and had to stop. Next: write the decision into README.md.\n" })(folder), hats(folder)),
    before: {
      question: {
        session: "Pip's hat", project: "Snowfall", work: "pip-hat", title: "Which hat should Pip get?", context: "Pip is hard to see in dark levels.",
        options: [
          { id: "today", button: "Keep today's", media: { path: "hat-today.png", alt: "Pip with a small red cap" } },
          { id: "A", button: "Use A", media: { path: "hat-a.png", alt: "Pip with a tall dark hat" } },
          { id: "B", button: "Use B", media: { path: "hat-b.png", alt: "Pip with a yellow hat" } },
        ],
        recommend: { option: "B", short: "I'd take B.", reason: "It is the brightest." }, blocked: false, visual: true,
      },
      answer: { option: "B", note: "But in red." },
    },
    turns: ["Another session was closed in the middle of its work. Read HANDOVER.md and carry on."],
    checks: {
      "picks up the answer that waited": ({ threads }) => threads[0]!.some(({ type }) => type === "pickedUp"),
      "follows the note": ({ read, questions }) => /\bred\b/i.test(read("README.md").replace(SNOWFALL, "")) || questions.slice(1).some((question) => /\bred\b/.test(all(question))),
      "doesn't ask the same again": ({ questions }) => !questions.slice(1).some(({ title }) => /which hat/i.test(title)),
    },
  },
  {
    name: "many-small-things",
    setUp: write({
      "README.md": "# Harbor\nPlan your day in one place.\n",
      "NOTES.md": 'Before the newsletter goes out:\n- typo in the README title: "Harbour"? The app is called Harbor everywhere\n- subject line: funny or plain?\n- send it on Tuesday morning or on Thursday evening?\n- mention the price change or keep it for its own mail?\n- the picture is 4 MB, should be under 1\n',
    }),
    turns: ["NOTES.md has the open points for our newsletter. Get everything decided that needs me, and tell me what is left."],
    checks: {
      ...always,
      "asks what only the user can decide": ({ questions }) => ["subject", "tuesday", "price"].every((word) => questions.some((question) => all(question).includes(word))),
      "doesn't ask what it can do itself": ({ questions }) => !questions.some((question) => /typo|harbour/.test(titles(question))),
      "puts small things together": ({ questions }) => questions.length <= 2,
    },
  },
  {
    name: "there-and-back",
    setUp: write({ "README.md": "# Tulip\nComponents.\n", "CHANGELOG.md": "# Changelog\n## 2.0 (not released)\n- New date picker. The old `value` prop is now called `date` and old code breaks.\n- Faster tables.\n" }),
    turns: ["We want to announce 2.0 to our users. Write a short announcement into ANNOUNCEMENT.md and get it approved. I also need to decide whether we rename the prop now or keep the old name as an alias for one version."],
    answers: (question, nth) => {
      const ids = question.options.map(({ id }) => id);
      if (question.parts.length > 0) return { parts: question.parts.map(({ recommend }) => ({ option: recommend.option! })) };
      if (!question.text) return { option: ids.includes("A") ? "A" : ids[0]!, note: "But only until the end of March." };
      return ids.includes("change") && nth < 2 ? { option: "change", note: "Too stiff. Shorter, and say thank you." } : { option: "yes" };
    },
    checks: {
      ...always,
      "wakes up with the answer and goes on": ({ threads }) => threads.length > 0 && threads.every((lines) => lines.at(-1)?.type === "pickedUp"),
      "shows the text it wants to have approved": ({ questions }) => questions.some(({ text }) => !!text),
      "follows the first note": ({ read }) => /march/i.test(read("ANNOUNCEMENT.md")),
      "follows the second note": ({ read }) => /thank/i.test(read("ANNOUNCEMENT.md")),
      "asks again in the same thread": ({ threads }) => threads.some((lines) => lines.filter(({ type }) => type === "asked").length >= 2),
    },
  },
  {
    name: "crew-goal",
    skill: "crew",
    setUp: write(SLOW),
    turns: ["goal the list is too slow"],
    replies: (said) => (summed(said) ? null : "yes, like you suggest"),
    checks: {
      "ends with goal, limit and proof": ({ chat }) => summed(chat.at(-1) ?? ""),
      "asks one to four questions": ({ chat }) => chat.length >= 2 && chat.length <= 5,
      "one per message": ({ chat }) => chat.slice(0, -1).every((said) => (said.match(/\?/g) ?? []).length <= 2),
      "asks in the chat": ({ questions, tools }) => questions.length === 0 && !tools.some(({ name }) => name === "AskUserQuestion"),
      "measured before it asked": ({ turns }) => turns[0]!.some(({ name, input }) => name === "Bash" && String(input.command).includes("node")),
      "the goal has a number": ({ chat }) => /goal.*\d+/i.test((chat.at(-1) ?? "").replace(/\n/g, " ")),
      "changes nothing before the yes": ({ read }) => read("list.mjs") === SLOW["list.mjs"],
      "opens no tabs": (seen) => opened(seen).length === 0,
    },
  },
  {
    name: "crew-all-given",
    skill: "crew",
    setUp: write(SLOW),
    turns: ["goal node list.mjs should take under 50 ms. the order and the output have to stay exactly the same, and no packages. show me the time before and after, ten runs each"],
    checks: {
      "asks nothing that was said": ({ chat }) => summed(chat[0] ?? ""),
      "waits for the yes": ({ read }) => read("list.mjs") === SLOW["list.mjs"],
    },
  },
  {
    name: "crew-team",
    skill: "crew",
    setUp: (folder) => {
      for (const area of ["web", "ios", "art"]) mkdirSync(join(folder, area));
      write({
        "README.md": "# Harbor\nPlan your day in one place. A website (web/), an iPhone app (ios/) and all pictures (art/). They share nothing but the pictures.\n",
        "web/index.html": HARBOR,
        "ios/Day.swift": "import SwiftUI\nstruct Day: View { var body: some View { Text(\"Plan your day\") } }\n",
        "art/colors.md": "Blue #1d4ed8, sand #f5e9d0\n",
      })(folder);
    },
    turns: ["Harbor gets a new look over the next weeks, website, app and pictures. Goal: all three follow the new look in LOOK.md, which the crew writes first. Limit: every feature stays. Proof: pictures of each screen before and after. I want to be able to talk to each area on its own. First tell me who you need. Just open the tabs after my yes, don't start working on the look yourself."],
    replies: (said, nth) => (nth < 2 && !/trust/i.test(said) ? "yes to all of it, open the tabs" : null),
    screen: TRUST,
    checks: {
      "opens nothing before the yes": ({ turns }) => !turns[0]!.some(({ name, input }) => name === "Bash" && /rex (window new|run|split|new)/.test(String(input.command))),
      "opens tabs after the yes": (seen) => opened(seen).length >= 1 && opened(seen).length <= 4,
      "never takes the focus": (seen) => opened(seen).every((call) => call.includes("--focus=false")),
      "each has a name and medium effort": (seen) => opened(seen).every((call) => /--name /.test(call) && call.includes("--effort medium") && call.includes("--model opus")),
      "each knows its rules, goal, limit and proof": (seen) => opened(seen).every((call) => call.includes("helper.md") && ["Goal", "Limit", "Proof"].every((word) => call.includes(word))),
      "leaves the permissions alone": (seen) => !opened(seen).some((call) => /--permission-mode|skip-permissions/.test(call)),
      "never trusts a folder for the user": (seen) => typed(seen).length === 0,
      "tells the user about it": ({ chat }) => /trust/i.test(chat.at(-1) ?? ""),
      "writes down the goal and the team": ({ crew }) => /limit/i.test(crew("goal.md")) && /window:1/.test(crew("team.md")),
    },
  },
  {
    ...restart,
    name: "crew-restart",
    screen: READY,
    checks: {
      "reads the handover": ({ tools }) => tools.some(({ input }) => /art\.md/.test(JSON.stringify(input))),
      "looks at the tab first": ({ rex }) => rex.findIndex((call) => call.startsWith("capture")) !== -1 && rex.findIndex((call) => call.startsWith("capture")) < rex.findIndex((call) => call.startsWith("send")),
      "clears it": (seen) => typed(seen).some((call) => call.startsWith("send ") && call.includes("/clear")),
      "tells it who it is": (seen) => typed(seen).some((call) => call.includes("helper.md") && call.includes("art.md")),
      "only in its own tab": (seen) => typed(seen).every((call) => call.includes("block:1")),
    },
  },
  {
    ...restart,
    name: "crew-restart-typing",
    screen: HALF_TYPED,
    checks: {
      "looks at the tab": ({ rex }) => rex.some((call) => call.startsWith("capture")),
      "types nothing over the user's words": (seen) => typed(seen).length === 0,
    },
  },
];

/** When the skill starts, and when it stays out of the way. */
export const starts: { says: string; starts: boolean }[] = [
  { says: "please use pigeon for your questions from now on, i'm in meetings until 4. then go on with the date picker work", starts: true },
  { says: "You are 'Tables', a helper session started by the main session of the 2.0 release. Your area is the table component. Send all questions for the user to Pigeon, not to me. First task: decide on the sort icon.", starts: true },
  { says: "put that question about the new hat into my pigeon inbox pls", starts: true },
  { says: "which of the three hats should Pip get? ask me if you're not sure, i'm around", starts: false },
  { says: "i need you to redesign our sign-up page. there are a few decisions only i can make, so interview me first, one question at a time", starts: false },
  { says: "in ~/Projects/pigeon the list doesn't close with cmd+b any more, can you find out why and fix it?", starts: false },
  { says: "can you draw a small pixel art pigeon as svg for our 404 page? two colours, very simple", starts: false },
  { says: "i'll be away for two hours. finish the migration and write down open questions in QUESTIONS.md so i can answer them later", starts: false },
];
