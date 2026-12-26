/** Made-up questions for the browser and the tests. ?scene=inbox, see SCENES. Not part of the built app. */
import hat0 from "../design/examples/hat-today.png";
import hatA from "../design/examples/hat-a.png";
import hatB from "../design/examples/hat-b.png";
import title0 from "../design/examples/harbor-today.png";
import title1 from "../design/examples/harbor-a.png";
import title2 from "../design/examples/harbor-b.png";
import title3 from "../design/examples/harbor-c.png";
import type { Bridge } from "./bridge";
import type { Swipe } from "./swipe";
import type { AnswerError, Inbox, Question, Media, Option, Settings, Thread } from "./types.gen";

export const SCENES = ["inbox", "wide", "pull-request", "thread", "updated", "not-picked-up", "empty", "many"] as const;
export type Scene = (typeof SCENES)[number];

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const picture = (path: string, width: number, height: number, alt: string): Media => ({ path, alt, kind: "image", width, height });
const option = (id: string, button: string, more: Partial<Option> = {}): Option => ({
  id, button, caption: null, media: null, confirm: null, ...more,
});
const question = (more: Partial<Question> & Pick<Question, "session" | "project" | "title" | "context">): Question => ({
  work: more.session.toLowerCase().replaceAll(/\W+/g, "-"),
  options: [], recommend: null, blocked: false, visual: false, media: [], facts: [], pullRequest: null, details: null,
  ...more,
});
const thread = (number: number, minutes: number, content: Question, more: Partial<Thread> = {}): Thread => ({
  number, revision: 1, state: "waiting", question: content, askedAt: ago(minutes), change: null, answer: null, history: [], listening: true,
  ...more,
});

const hats = {
  today: picture(hat0, 78, 118, "Pip the snowman with his small red cap"),
  a: picture(hatA, 78, 119, "Pip with a tall top hat"),
  b: picture(hatB, 78, 118, "Pip with a wide straw hat"),
};
const pip = (more: Partial<Question> = {}): Question =>
  question({
    session: "Pip's hat", project: "Snowfall", blocked: true, visual: true,
    title: "Which hat should Pip get?",
    context: "You wanted Pip to look a bit fancier. I drew two new hats. Everything else about him stays the same, and I can't finish his other poses until this is settled.",
    options: [
      option("today", "Keep today's", { media: hats.today }),
      option("A", "Use A", { caption: "Tall top hat", media: hats.a }),
      option("B", "Use B", { media: hats.b }),
    ],
    recommend: { option: "B", short: "I'd take B.", reason: "He looks happier, and his face still reads well when he's small." },
    ...more,
  });
const pipHistory: Thread["history"] = [
  { from: "user", at: ago(60 * 24), text: "Can I see B a bit wider?", media: [] },
  { from: "session", at: ago(60 * 24 + 5), text: "Which hat should Pip get? I drew two new ones, A and B.", media: [hats.today, hats.a, hats.b] },
];

const datePicker = question({
  session: "Date picker", project: "Tulip", blocked: true,
  title: "Merge the date picker fix?",
  context: "The calendar closed when you clicked the month arrow on a phone. It stays open now. Nothing changes in how it looks.",
  options: [
    option("yes", "Yes, merge it", {
      confirm: { title: "Merge #1234 into main?", text: "The date picker session merges it right away. You can't undo this from here." },
    }),
    option("no", "Not yet"),
    option("comments", "See my comments"),
    option("show", "Show me"),
  ],
  recommend: { option: "yes", short: "I'd merge it.", reason: "It's small, tested, and the next task builds on it." },
  facts: [["Pull request", "#1234, 3 files changed"], ["Checks", "All passed"], ["Visible change", "None"]],
  pullRequest: "https://github.com/example/tulip/pull/1234",
});

const wide = (path: string, alt: string) => picture(path, 1440, 684, alt);
const titleScreen = question({
  session: "Harbor Art", project: "Harbor", visual: true,
  title: "Which title screen?",
  context: "The title screen should be the first thing people remember. Here is today's version and three ideas.",
  options: [
    option("today", "Keep today's", { caption: "As it is now", media: wide(title0, "A small lighthouse on a rock at night") }),
    option("A", "Use A", { media: wide(title1, "The lighthouse is so large that it fills the picture") }),
    option("B", "Use B", { caption: "The beam", media: wide(title2, "The light of the lighthouse falls across the sky") }),
    option("C", "Use C", { caption: "The dark night", media: wide(title3, "A dark night, only the lamp is lit") }),
  ],
  recommend: { option: "A", short: "I'd take A.", reason: "It fills the picture, so the first look is the strongest." },
});
const shadow = question({
  session: "Shell", project: "Snowfall", visual: true,
  title: "Keep the fog on the water?",
  context: "The water got some fog when I moved the lamp. It wasn't planned, but it makes the sea look deeper.",
  media: [wide(title2, "The lighthouse at night with fog on the water")],
  options: [option("yes", "Yes, keep it"), option("no", "No, remove it")],
  recommend: { option: "no", short: "I'd remove it.", reason: "It pulls the eye away from the lighthouse." },
});
const menu = question({
  session: "Front page", project: "sebald.me",
  title: "Is the new menu clear on a phone?",
  context: "The menu is one button now instead of five links. Please try it on your phone and tell me what you were looking for.",
  details: "The five links took up a third of the screen. The button opens a list with the same five links, in the same order.",
});
const corners = thread(
  37, 60,
  question({
    session: "Blip UI", project: "Snowfall",
    title: "Rounder corners on windows?",
    context: "The windows have 4 px corners. I tried 10 px.",
    options: [option("A", "Use A"), option("today", "Keep today's")],
    recommend: { option: "A", short: "I'd take A.", reason: "It fits the buttons." },
  }),
  { state: "delivered", listening: false, answer: { revision: 1, option: "A", note: null, at: ago(45), deliverAt: ago(45) } },
);

const long = "Donaudampfschifffahrtsgesellschaftskapitänsmütze";
const crowd = (): Thread[] =>
  Array.from({ length: 14 }, (_, i) =>
    thread(60 + i, 90 * i + 200, i % 2
      ? { ...menu, session: `Session ${i} with quite a long name`, title: `Question ${i}: does this one still fit when it uses all of its ninety letters?` }
      : { ...shadow, session: `${long} ${i}`, blocked: false }),
  );
const everything = question({
  session: "The longest session name anyone has given so far", project: "design-system-documentation", blocked: true, visual: true,
  title: `Which of these seven hats, all of them for Pip, and is "${long}" fine?`,
  context: `${"This is as long as a context may get, to see that nothing falls off the edge. ".repeat(6)}The end.`,
  options: [
    ...(["today", "A", "B", "C", "D"] as const).map((id, i) =>
      option(id, id === "today" ? "Keep today's" : `Use ${id}, the longer one`, {
        caption: i ? "With a caption that needs more than one line" : null,
        media: [hats.today, hats.a, hats.b][i % 3]!,
      }),
    ),
    option("no", "None of them, please start over"),
    option("show", "Show me in the game"),
  ],
  recommend: { option: "C", short: "I'd take C.", reason: "It is the calmest one, and it still reads well when he is small and far away." },
  facts: [["Pictures", "5"], ["Drawn at", "78 by 118"], [long, long], ["Poses left", "12"], ["Colours", "The same"], ["Time", "One day"]],
  details: `Line one.\nLine two, with an address: https://example.com/${"a-very-long-path/".repeat(8)}`,
});

function inboxOf(scene: Scene): { inbox: Inbox; first: number | null } {
  const rest = [thread(41, 12, datePicker), thread(40, 180, titleScreen), thread(39, 120, shadow), thread(43, 25, menu)];
  const hat = (more: Partial<Thread> = {}, content = pip()) => thread(42, 40, content, more);
  const inbox = (waiting: Thread[]): Inbox => ({ waiting, notPickedUp: [corners] });
  switch (scene) {
    case "inbox":
      return { inbox: inbox([hat({ history: pipHistory }), ...rest]), first: null };
    case "wide":
      return { inbox: inbox(rest), first: 40 };
    case "pull-request":
      return { inbox: inbox([hat(), ...rest]), first: 41 };
    case "thread": {
      const content = pip({ context: "Here is B a bit wider, as you asked. The rest of him stays the same." });
      content.options = content.options.map((o) => (o.id === "B" ? { ...o, caption: "wider" } : o));
      return { inbox: inbox([hat({ history: pipHistory }, content), ...rest]), first: null };
    }
    case "updated": {
      const content = pip({ context: "You wanted Pip to look a bit fancier. I drew two new hats. Everything else about him stays the same." });
      return { inbox: inbox([hat({}, content), ...rest]), first: null };
    }
    case "not-picked-up":
      return { inbox: inbox([hat(), ...rest]), first: 37 };
    case "empty":
      return { inbox: { waiting: [], notPickedUp: [] }, first: null };
    case "many":
      return { inbox: inbox([thread(1042, 60 * 24 * 3, everything, { history: pipHistory }), ...rest, ...crowd()]), first: null };
  }
}

export type Demo = {
  update(number: number, change: string, quiet?: boolean): void;
  arrive(blocked?: boolean): void;
  withdraw(number: number): void;
  /** As if the 10 seconds were over: the answer can't be taken back any more. */
  deliver(number: number): void;
  /** As if chosen in the Mac's menu. */
  openSettings(): void;
  /** As if from the trackpad. */
  swipe(swipe: Swipe): void;
  sent: unknown[];
};

export function demo(query: URLSearchParams): Bridge {
  const wanted = query.get("scene") as Scene | null;
  const scene = wanted && SCENES.includes(wanted) ? wanted : "inbox";
  const { inbox, first } = inboxOf(scene);
  const settings: Settings = {
    theme: "system",
    acceptWith: query.get("accept") === "return" ? "return" : "commandReturn",
    letterKeys: query.get("letters") !== "off",
    undoSeconds: 10,
    deleteAfterDays: 14,
    sidebarOpen: localStorage.getItem("sidebar") !== "closed",
  };
  const answered = new Map<number, Thread>();
  // Like in the store, a question that comes back is where it was.
  const order = inbox.waiting.map((t) => t.number);
  let changed = () => {};
  let openSettings = () => {};
  let swiped: (swipe: Swipe) => void = () => {};

  const hooks: Demo = {
    /** `quiet` keeps it from the page, so that the next answer is too late. */
    update(number, change, quiet = false) {
      inbox.waiting = inbox.waiting.map((t) => (t.number === number ? { ...t, revision: t.revision + 1, change } : t));
      if (!quiet) changed();
    },
    arrive(blocked = false) {
      const next = thread(99, 0, { ...menu, session: "Newcomer", title: "Did this one just arrive?", blocked });
      inbox.waiting = blocked ? [next, ...inbox.waiting] : [...inbox.waiting, next];
      order.splice(blocked ? 0 : order.length, 0, next.number);
      changed();
    },
    withdraw(number) {
      inbox.waiting = inbox.waiting.filter((t) => t.number !== number);
      changed();
    },
    deliver: (number) => void answered.delete(number),
    openSettings: () => openSettings(),
    swipe: (swipe) => swiped(swipe),
    sent: [],
  };
  Object.assign(window, { pigeon: hooks });

  return {
    first,
    inbox: async () => structuredClone(inbox),
    async answer(input) {
      const position = inbox.waiting.findIndex((t) => t.number === input.number);
      const found = inbox.waiting[position];
      if (!found) throw { kind: "notWaiting" } satisfies AnswerError;
      if (found.revision !== input.revision) throw { kind: "stale" } satisfies AnswerError;
      hooks.sent.push(input);
      answered.set(input.number, found);
      inbox.waiting = inbox.waiting.toSpliced(position, 1);
      changed();
    },
    async undo(number) {
      const back = answered.get(number);
      if (!back) throw { kind: "notWaiting" } satisfies AnswerError;
      answered.delete(number);
      hooks.sent.pop();
      inbox.waiting = [...inbox.waiting, back].sort((a, b) => order.indexOf(a.number) - order.indexOf(b.number));
      changed();
    },
    settings: async () => ({ ...settings }),
    async saveSettings(next) {
      Object.assign(settings, next);
      localStorage.setItem("sidebar", next.sidebarOpen ? "open" : "closed");
    },
    picture: (path) => path,
    copy: (text) => navigator.clipboard.writeText(text),
    onChanged(run) {
      changed = run;
      if (scene === "updated") {
        setTimeout(() => hooks.update(42, "B is a bit shorter, because it covered his cup when he drinks."), 60);
      }
    },
    onSwipe(run) {
      swiped = run;
    },
    onOpenSettings(run) {
      openSettings = run;
    },
  };
}
