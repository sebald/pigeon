import { lessMotion, setting, time } from "./motion";
import { clamp, run, share } from "./spring";

/** Where something is in its part, and how large its letters are. */
type Spot = { x: number; y: number; size: number };
type Seen = {
  kinds: string[];
  heights: number[];
  titles: Spot[];
  /** By their text: an answer has the same words in its row and in its line. */
  words: Map<string, Spot>[];
  /** What each part looked like, to fade it while it folds. */
  copies: HTMLElement[];
};
type Flyer = { copy: HTMLElement; real: HTMLElement; from: Spot; to: Spot };
type Move = { part: HTMLElement; from: number; to: number; old: HTMLElement | null; fresh: HTMLElement[]; flyers: Flyer[] };

/** They would be found instead of the real ones. */
const NAMES = ["id", "tabindex", "data-part-now", "data-option", "data-stop", "data-words", "data-given", "data-title", "data-fresh"];
const WORDS = "[data-words], [data-given]";
const mix = (from: number, to: number, share: number) => from + (to - from) * share;
const mixSpot = (from: Spot, to: Spot, share: number): Spot => ({
  x: mix(from.x, to.x, share), y: mix(from.y, to.y, share), size: mix(from.size, to.size, share),
});
const partsOf = (list: HTMLElement) => [...list.querySelectorAll<HTMLElement>(":scope > [data-part]")];

function spotOf(element: Element, part: HTMLElement): Spot {
  const [at, from] = [element.getBoundingClientRect(), part.getBoundingClientRect()];
  return { x: at.left - from.left, y: at.top - from.top, size: parseFloat(getComputedStyle(element).fontSize) };
}

function look(list: HTMLElement): Seen {
  const parts = partsOf(list);
  return {
    kinds: parts.map((part) => part.dataset.kind!),
    heights: parts.map((part) => part.getBoundingClientRect().height),
    titles: parts.map((part) => spotOf(part.querySelector("[data-title]")!, part)),
    words: parts.map((part) => new Map([...part.querySelectorAll(WORDS)].map((words) => [words.textContent!, spotOf(words, part)]))),
    copies: parts.map((part) => {
      const copy = Object.assign(document.createElement("div"), { className: `fold-old ${part.className}`, inert: true });
      copy.append(...[...part.children].map((child) => child.cloneNode(true)));
      return copy;
    }),
  };
}

/**
 * Parts of a question that belong together: one is open, the others are a line.
 * They fold like heavy paper. Every part has its real height all the time, so
 * they push each other along and never lie on top of each other. Its title and
 * the answer travel between the open part and the line, everything else fades.
 * Opening one again is the same thing backwards.
 */
export function createFold() {
  /** 0: as it was, 1: as it will be. Stops without going too far. */
  const spring = share(1, 240);
  let seen: Seen | null = null;
  let moves: Move[] = [];
  let list: HTMLElement | null = null;

  /** Also in the middle of a movement. */
  function current(): Seen | null {
    if (!seen || moves.length === 0) return seen;
    const now = { ...seen, heights: [...seen.heights], titles: [...seen.titles], words: seen.words.map((words) => new Map(words)) };
    for (const { part, from, to, flyers } of moves) {
      const i = Number(part.dataset.part);
      now.heights[i] = mix(from, to, spring.x);
      for (const flyer of flyers) {
        const spot = mixSpot(flyer.from, flyer.to, spring.x);
        if (flyer.real.matches("[data-title]")) now.titles[i] = spot;
        else now.words[i]!.set(flyer.real.textContent!, spot);
      }
    }
    return now;
  }

  function clear() {
    for (const { part, old, fresh, flyers } of moves) {
      part.style.height = part.style.clipPath = "";
      old?.remove();
      for (const element of fresh) element.style.opacity = "";
      for (const { copy, real } of flyers) {
        copy.remove();
        real.style.opacity = "";
      }
    }
    moves = [];
  }

  function fly(part: HTMLElement, real: HTMLElement, from: Spot, to: Spot): Flyer {
    const copy = real.cloneNode(true) as HTMLElement;
    for (const name of NAMES) copy.removeAttribute(name);
    copy.setAttribute("aria-hidden", "true");
    copy.classList.add("fold-flyer");
    Object.assign(copy.style, { color: getComputedStyle(real).color, left: `${to.x}px`, top: `${to.y}px`, width: `${real.getBoundingClientRect().width + 1}px` });
    // Not hidden: the title has the focus.
    real.style.opacity = "0";
    part.append(copy);
    return { copy, real, from, to };
  }

  function draw() {
    const at = spring.x;
    for (const { part, from, to, old, fresh, flyers } of moves) {
      part.style.height = `${mix(from, to, at)}px`;
      if (old) old.style.opacity = String(clamp(1 - at / 0.5));
      // Both at once: in every part one of the two is only a line, so they aren't in each other's way.
      for (const element of fresh) element.style.opacity = String(clamp((at - 0.2) / 0.55));
      for (const { copy, from, to } of flyers) {
        const spot = mixSpot(from, to, at);
        copy.style.transform = `translate(${spot.x - to.x}px, ${spot.y - to.y}px) scale(${spot.size / to.size})`;
      }
    }
  }

  const step = (seconds: number): boolean => {
    if (!list?.isConnected) return false;
    const goesOn = spring.step(seconds);
    if (goesOn) draw();
    else clear();
    // It may grow out of the window.
    list.querySelector('[data-kind="open"]')?.scrollIntoView({ block: "nearest" });
    return goesOn;
  };

  /** After every change, before it is painted. */
  return function update(next: HTMLElement) {
    const before = next === list ? current() : null;
    list = next;
    clear();
    const now = (seen = look(next));
    if (!before || before.kinds.join() === now.kinds.join()) return;
    if (lessMotion()) {
      for (const element of next.querySelectorAll('[data-kind="open"] [data-fresh]')) element.animate({ opacity: [0, 1] }, time("--time-fade"));
      return;
    }
    moves = partsOf(next).flatMap((part, i): Move[] => {
      if (before.kinds[i] === now.kinds[i] && before.heights[i] === now.heights[i]) return [];
      const changed = before.kinds[i] !== now.kinds[i];
      const [from, to] = [before.heights[i]!, now.heights[i]!];
      // Rings and the focus may stand out at the sides.
      part.style.clipPath = "inset(0 -1rem)";
      const fresh = changed ? [...part.querySelectorAll<HTMLElement>("[data-fresh]")] : [];
      const old = changed ? before.copies[i]! : null;
      const flyers = [fly(part, part.querySelector<HTMLElement>("[data-title]")!, before.titles[i]!, now.titles[i]!)];
      const gone = old ? [old.querySelector<HTMLElement>("[data-title]")!] : [];
      for (const words of part.querySelectorAll<HTMLElement>(WORDS)) {
        if (words.closest(".fold-flyer")) continue;
        const was = before.words[i]!.get(words.textContent!);
        // Of all rows only the one with the answer travels.
        const line = part.dataset.kind === "line" || before.kinds[i] === "line";
        if (was && line) {
          flyers.push(fly(part, words, was, now.words[i]!.get(words.textContent!)!));
          gone.push(...[...(old?.querySelectorAll<HTMLElement>(WORDS) ?? [])].filter((element) => element.textContent === words.textContent));
        } else if (words.matches("[data-given]")) fresh.push(words);
      }
      if (old) {
        for (const element of gone) element.style.visibility = "hidden";
        for (const name of NAMES) for (const element of old.querySelectorAll(`[${name}]`)) element.removeAttribute(name);
        part.append(old);
      }
      // Drawn when the line is nearly there.
      if (changed && now.kinds[i] === "line") {
        part.querySelector(":scope > button .draws path")?.animate(
          { strokeDashoffset: [24, 0] },
          { duration: time("--time-draw"), delay: 220, easing: setting("--ease"), fill: "backwards" },
        );
      }
      return [{ part, from, to, old, fresh, flyers }];
    });
    spring.x = spring.v = 0;
    spring.to = 1;
    draw();
    run(step);
  };
}
