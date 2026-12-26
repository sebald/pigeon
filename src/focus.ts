import { useState } from "react";
import { neighbour, type Direction } from "./grid";

export const QUESTION = "question";
export const NOTE = "note";
export const LIST = "list";

export const questionElement = () => document.getElementById(QUESTION);

/** The row of the open mail. If none is open, the first one. */
export const rowElement = () =>
  document.querySelector<HTMLElement>(`#${LIST} [aria-current]`) ?? document.querySelector<HTMLElement>(`#${LIST} li button`);

export function focusQuestion() {
  questionElement()?.focus();
}

export function focusNote(): boolean {
  const note = document.getElementById(NOTE);
  note?.focus();
  return note !== null;
}

/** The option that has the focus: its picture, or its button. */
export const optionAt = (target: Element | null): string | null =>
  target?.closest<HTMLElement>("[data-option]")?.dataset.option ?? null;

/** Goes on to the next option. false: there is nothing, the arrow may scroll. */
export function moveToOption(direction: Direction, target: Element | null, recommended: string | undefined): boolean {
  // One per option: its picture if there is one, otherwise its button.
  const stops = [...document.querySelectorAll<HTMLElement>("main [data-stop]")];
  const from = stops.findIndex((stop) => stop.dataset.stop === optionAt(target));
  if (from < 0) {
    const first = stops.find((stop) => stop.dataset.stop === recommended) ?? stops[0];
    first?.focus();
    return first !== undefined;
  }
  const next = neighbour(stops.map((stop) => stop.getBoundingClientRect()), from, direction);
  if (next !== null) {
    stops[next]?.focus();
    return true;
  }
  if (direction === "down") return focusNote();
  if (direction === "up") focusQuestion();
  return direction === "up";
}

/** What had the focus when something was opened on top. */
export function useOpener(open: boolean): Element | null {
  const [now, setNow] = useState<{ open: boolean; opener: Element | null }>({ open: false, opener: null });
  if (now.open !== open) setNow({ open, opener: open ? document.activeElement : now.opener });
  return now.opener;
}

/** Where the focus goes after closing it: back, if that is still there. */
export function backTo(opener: Element | null): HTMLElement | null {
  const there = opener instanceof HTMLElement && opener !== document.body && opener.isConnected;
  return there ? opener : questionElement();
}
