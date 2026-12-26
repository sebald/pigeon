import { lessMotion, setting, time } from "./motion";

/** Where everything in the list of parts is, measured from the list, so that scrolling in between doesn't matter. */
function places(list: HTMLElement) {
  const from = list.getBoundingClientRect();
  const all = new Map<string, { left: number; top: number }>();
  const note = (name: string, element: Element) => {
    const { left, top } = element.getBoundingClientRect();
    all.set(name, { left: left - from.left, top: top - from.top });
  };
  for (const part of list.querySelectorAll<HTMLElement>("[data-part]")) note(part.dataset.part!, part);
  for (const words of list.querySelectorAll("[data-words]")) note(words.textContent!, words);
  return all;
}

/**
 * The answer goes from its row into its line, the others make room, the next part appears.
 * Returns where everything belongs, for the next time. Measured before anything moves: after that it would be the old places again.
 */
function move(list: HTMLElement, before: Map<string, { left: number; top: number }> | undefined) {
  // Not still on its way from the last one.
  for (const animation of list.getAnimations({ subtree: true })) if (!(animation instanceof CSSTransition)) animation.cancel();
  const now = places(list);
  if (before) travel(list, before);
  return now;
}

function travel(list: HTMLElement, before: Map<string, { left: number; top: number }>) {
  const fresh = list.querySelector("[data-fresh]");
  if (lessMotion()) {
    fresh?.animate({ opacity: [0, 1] }, time("--time-fade"));
    return;
  }
  const how = { duration: time("--time-fold"), easing: setting("--ease-travel") };
  const from = list.getBoundingClientRect();
  const way = (name: string, element: Element) => {
    const was = before.get(name);
    const is = element.getBoundingClientRect();
    return was ? { x: was.left - (is.left - from.left), y: was.top - (is.top - from.top) } : { x: 0, y: 0 };
  };
  // All ways first, because once something moves it can't be measured any more.
  const ways: [Element, number, number][] = [];
  for (const part of list.querySelectorAll<HTMLElement>("[data-part]")) {
    const own = way(part.dataset.part!, part);
    ways.push([part, own.x, own.y]);
    const given = part.querySelector("[data-given]");
    if (!given || !before.has(given.textContent!)) continue;
    // Stamped on when the line has landed.
    part.querySelector("svg")?.animate(
      { scale: [0.5, 1], opacity: [0, 1] },
      { duration: time("--time-stamp"), delay: how.duration * 0.6, easing: setting("--ease-spring"), fill: "backwards" },
    );
    // It is carried along by its part.
    const { x, y } = way(given.textContent!, given);
    ways.push([given, x - own.x, y - own.y]);
  }
  for (const [element, x, y] of ways) {
    if (x || y) element.animate({ transform: [`translate(${x}px, ${y}px)`, "none"] }, how);
  }
  fresh?.animate({ opacity: [0, 1], transform: ["translateY(8px)", "none"] }, how);
}

export const fold = { move };
