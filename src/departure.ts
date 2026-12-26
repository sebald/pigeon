import { lessMotion, setting, time } from "./motion";
import type { AnswerInput } from "./types.gen";

/**
 * An answered question gets smaller and becomes its toast, and with an undo it
 * grows back out of it. What moves is only a copy: the next question is already
 * there below it and has the keyboard, so nothing in here can hold up the app.
 */
export type Stage = {
  /** Before the answer goes out. Call the result once the next question is shown. */
  away(input: AnswerInput): () => void;
  back(number: number): () => void;
  /** Right after an answer, while the next question can't be seen yet. A second answer would be blind. */
  covered(): boolean;
};

type Box = { left: number; top: number; width: number; height: number };
type Copy = { card: HTMLElement; crop: HTMLElement; page: HTMLElement; content: HTMLElement; box: Box; show(): void };

/** They would be found instead of the real ones. */
const NAMES = ["id", "data-page", "data-footer", "data-note", "data-stop", "data-shot", "data-part-now", "data-confirm"];

/** The question as it looks right now, without the part outside of the window. */
function copyQuestion(): Copy | null {
  const main = document.querySelector("main");
  if (!main) return null;
  const whole = main.getBoundingClientRect();
  const top = Math.max(0, whole.top);
  const box = { left: whole.left, top, width: whole.width, height: Math.min(innerHeight, whole.bottom) - top };
  const make = (name: string) => Object.assign(document.createElement("div"), { className: name });
  const [card, crop, page, content] = [make("card"), make("card-crop"), make("card-page"), make("card-content")];
  card.append(crop);
  crop.append(page);
  page.append(content);
  card.inert = true;
  card.setAttribute("aria-hidden", "true");
  content.append(...[...main.children].map((child) => child.cloneNode(true)));
  Object.assign(content.style, { width: `${whole.width}px`, height: `${whole.height}px`, top: `${whole.top - top}px` });
  for (const part of [crop, page]) Object.assign(part.style, { width: `${box.width}px`, height: `${box.height}px` });
  card.style.transform = `translate(${box.left}px, ${box.top}px)`;

  const written = main.querySelector("textarea")?.value;
  const field = content.querySelector("textarea");
  if (field && written) field.value = written;
  const scrolled = main.querySelector("[data-page]")?.scrollTop ?? 0;
  const scroller = content.querySelector("[data-page]");
  return {
    card, crop, page, content, box,
    show() {
      for (const name of NAMES) for (const element of content.querySelectorAll(`[${name}]`)) element.removeAttribute(name);
      for (const element of content.querySelectorAll(".comes-up")) element.classList.remove("comes-up");
      document.body.append(card);
      if (scroller) scroller.scrollTop = scrolled;
    },
  };
}

function mark({ content }: Copy, { option, options, parts }: AnswerInput) {
  const chosen = new Set([option, ...(options ?? [])]);
  const all = [...content.querySelectorAll<HTMLElement>("[data-option]")];
  for (const element of all) element.dataset.mark = chosen.has(element.dataset.option!) ? "chosen" : "quiet";
  if (all.some((element) => element.dataset.mark === "chosen")) return;
  for (const element of all) delete element.dataset.mark;
  for (const element of content.querySelectorAll<HTMLElement>(parts.length > 0 ? "[data-part] > button" : "[data-note]")) {
    element.dataset.mark = "chosen";
  }
}

const toastOf = (number: number) => document.querySelector<HTMLElement>(`[data-toast="${number}"]`);
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

export function createStage(): Stage {
  /** Ends what is still moving, everything is where it belongs then. */
  let finish = () => {};
  let covered = false;

  /** Between the size of the question and its toast. `back` is the same way in the other direction. */
  function travel({ card, crop, page, content, box }: Copy, to: Box, words: HTMLElement, back: boolean, done: () => void) {
    const duration = time("--time-travel") * (back ? 0.8 : 1);
    const scale = to.width / box.width;
    const cut = box.height - to.height / scale;
    const round = parseFloat(setting("--radius-field")) / scale;
    const scrim = Object.assign(document.createElement("div"), { className: "card-scrim" });
    Object.assign(scrim.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
    document.body.append(scrim, words);
    Object.assign(words.style, { left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px` });

    const all: Animation[] = [];
    const play = (element: Element, frames: Keyframe[], from: number, till: number, easing = "linear") =>
      all.push(
        element.animate(frames, {
          duration: duration * (till - from),
          delay: duration * (back ? 1 - till : from),
          direction: back ? "reverse" : "normal",
          fill: "both",
          easing,
        }),
      );
    // Played backwards a curve starts hard, so there it is mirrored.
    const way = setting(back ? "--ease-travel-back" : "--ease-travel");
    play(card, [
      { transform: `translate(${box.left}px, ${box.top}px)` },
      { transform: `translate(${to.left}px, ${to.top}px) scale(${scale})` },
    ], 0, 1, way);
    // The frame goes up while its content goes down by the same amount: the lower part disappears, nothing is stretched.
    play(crop, [
      { transform: "none", borderRadius: "0 0 14px 14px" },
      { transform: `translateY(${-cut}px)`, borderRadius: `0 0 ${round}px ${round}px` },
    ], 0, 1, way);
    play(page, [
      { transform: "none", borderRadius: "14px 14px 0 0" },
      { transform: `translateY(${cut}px)`, borderRadius: `${round}px ${round}px 0 0` },
    ], 0, 1, way);
    play(page, [{ backgroundColor: "var(--surface)" }, { backgroundColor: "var(--toast)" }], 0.55, 0.9);
    // The question can be seen nearly all the way. An empty area that gets smaller is only a block.
    // It is small when the words of the toast take over, they ride along at the top left.
    play(content, [{ opacity: 1 }, { opacity: 0 }], 0.58, 0.82);
    play(words, [{ opacity: 0 }, { opacity: 1 }], back ? 0.86 : 0.7, back ? 1 : 0.95);
    play(words, [{ transform: `translate(${box.left - to.left}px, ${box.top - to.top}px)` }, { transform: "none" }], 0, 1, way);
    play(scrim, [{ opacity: 1 }, { opacity: 0 }], 0, 0.75, back ? "ease-in" : "ease-out");

    const end = () => {
      if (finish !== end) return;
      finish = () => {};
      for (const element of [card, scrim, words]) element.remove();
      for (const animation of all) animation.cancel();
      done();
    };
    finish = end;
    void Promise.all(all.map((animation) => animation.finished)).then(end, () => {});
  }

  const copyWords = (toast: HTMLElement) => {
    const words = toast.cloneNode(true) as HTMLElement;
    for (const name of ["data-toast", "data-coming", "style"]) words.removeAttribute(name);
    words.className = "card-words";
    words.inert = true;
    words.setAttribute("aria-hidden", "true");
    return words;
  };

  return {
    covered: () => covered,

    away(input) {
      finish();
      const copy = copyQuestion();
      if (!copy) return () => {};
      mark(copy, input);
      copy.show();
      covered = true;
      const drop = () => {
        if (finish !== drop) return;
        finish = () => {};
        covered = false;
        copy.card.remove();
        toastOf(input.number)?.removeAttribute("data-coming");
      };
      finish = drop;

      return () =>
        // The next question is there by then, but nothing is painted yet.
        requestAnimationFrame(async () => {
          if (finish !== drop) return;
          const calm = lessMotion();
          const toast = toastOf(input.number);
          if (!calm) toast?.toggleAttribute("data-coming", true);
          await wait(time(calm ? "--time-mark-calm" : "--time-mark"));
          if (finish !== drop) return;
          covered = false;
          if (calm || !toast?.isConnected) {
            await copy.card.animate({ opacity: [1, 0] }, { duration: time("--time-fade"), fill: "both" }).finished;
            return drop();
          }
          for (const moving of toast.parentElement!.getAnimations()) moving.finish();
          travel(copy, toast.getBoundingClientRect(), copyWords(toast), false, () => toast.removeAttribute("data-coming"));
        });
    },

    back(number) {
      finish();
      const toast = toastOf(number);
      const below = lessMotion() || !toast ? null : copyQuestion();
      if (!below || !toast) return () => {};
      const from = toast.getBoundingClientRect();
      const words = copyWords(toast);
      toast.toggleAttribute("data-coming", true);
      below.card.classList.add("card-below");
      below.show();
      const drop = () => {
        if (finish === drop) finish = () => {};
        below.card.remove();
      };
      finish = drop;
      return () =>
        requestAnimationFrame(() => {
          const copy = finish === drop ? copyQuestion() : null;
          if (!copy) return drop();
          copy.show();
          travel(copy, from, words, true, drop);
        });
    },
  };
}
