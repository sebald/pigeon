import type { Option } from "./types.gen";

/** What has the keyboard: the open mail, its note field, full size, or the second question. */
export type Where = "mail" | "note" | "full" | "confirm";

export type Command =
  | "next" | "previous" | "take" | "full" | "note" | "undo" | "sidebar" | "close"
  | "send" | "leave" | "confirm" | "nothing"
  | "right" | "left" | "moveUp" | "moveDown" | "moveLeft" | "moveRight";

type Key = {
  command: Command;
  key: string;
  where: Where[];
  /** How it is printed on buttons. */
  hint?: string;
  /** What screen readers are told, in the notation of aria-keyshortcuts. */
  aria?: string;
  with?: "Meta" | "Shift";
  /** A single letter: can be turned off, never acts while typing (WCAG 2.1.4). */
  letter?: true;
  /** Keeps going while held down. Answers never do. */
  repeats?: true;
  /** Belongs to the focused button or link, if there is one. */
  yields?: true;
};

/** Every key of the app except the options' own letters. The first match wins. */
export const KEYS: Key[] = [
  { command: "next", key: "ArrowDown", where: ["mail"], hint: "↓", repeats: true },
  { command: "previous", key: "ArrowUp", where: ["mail"], hint: "↑", repeats: true },
  { command: "take", key: "Enter", where: ["mail", "full"], hint: "↵", aria: "Enter", yields: true },
  { command: "full", key: " ", where: ["mail"], hint: "Space", aria: "Space", yields: true },
  { command: "note", key: "n", where: ["mail"], hint: "N", aria: "N", letter: true },
  { command: "undo", key: "z", where: ["mail"], hint: "Z", aria: "Z", letter: true },
  { command: "sidebar", key: "b", with: "Meta", where: ["mail", "note"], hint: "⌘B", aria: "Meta+B" },

  { command: "send", key: "Enter", where: ["note"], hint: "↵", aria: "Enter" },
  { command: "leave", key: "Escape", where: ["note"], hint: "Esc", aria: "Escape" },

  { command: "close", key: "Escape", where: ["full", "confirm"], hint: "Esc", aria: "Escape" },
  { command: "close", key: " ", where: ["full"], yields: true },
  { command: "left", key: "ArrowLeft", where: ["full"], hint: "←", repeats: true },
  { command: "right", key: "ArrowRight", where: ["full"], hint: "→", repeats: true },
  { command: "moveUp", key: "ArrowUp", where: ["full"], repeats: true },
  { command: "moveDown", key: "ArrowDown", where: ["full"], repeats: true },
  { command: "moveUp", key: "ArrowUp", with: "Shift", where: ["full"], aria: "Shift+ArrowUp", repeats: true },
  { command: "moveDown", key: "ArrowDown", with: "Shift", where: ["full"], aria: "Shift+ArrowDown", repeats: true },
  { command: "moveLeft", key: "ArrowLeft", with: "Shift", where: ["full"], aria: "Shift+ArrowLeft", repeats: true },
  { command: "moveRight", key: "ArrowRight", with: "Shift", where: ["full"], aria: "Shift+ArrowRight", repeats: true },

  { command: "confirm", key: "Enter", with: "Meta", where: ["confirm"], hint: "⌘↵", aria: "Meta+Enter" },
];

const LETTERS: Record<string, string> = { today: "T", yes: "Y", no: "X", comments: "C", show: "S" };

export const optionLetter = (id: string) => LETTERS[id] ?? id.toUpperCase();

export type Press = {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  repeat: boolean;
  isComposing: boolean;
};

export type Context = {
  where: Where;
  letterKeys: boolean;
  /** A button or link has the focus: "confirm" is the one that merges, publishes and so on. */
  focused: "control" | "confirm" | null;
  options: Option[];
};

export function commandFor(press: Press, context: Context): Command | { option: string } | null {
  const { where } = context;
  if (press.isComposing) return null;
  const pressedWith = [press.metaKey && "Meta", press.ctrlKey && "Control", press.altKey && "Alt", press.shiftKey && "Shift"]
    .filter(Boolean)
    .join("+");
  const key = press.key.length === 1 ? press.key.toLowerCase() : press.key;

  // Return on the focused "Yes, merge it" would click it. Pressing Return twice must never do that.
  if (where === "confirm" && context.focused === "confirm" && key === "Enter" && !press.metaKey) return "nothing";

  const found = KEYS.find((k) => k.key === key && (k.with ?? "") === pressedWith && k.where.includes(where));
  if (found) {
    if (found.letter && !context.letterKeys) return null;
    if (found.yields && context.focused) return null;
    if (press.repeat && !found.repeats) return "nothing";
    return found.command;
  }

  if ((where === "mail" || where === "full") && context.letterKeys && pressedWith === "") {
    const option = context.options.find((o) => optionLetter(o.id).toLowerCase() === key);
    if (option) return press.repeat ? "nothing" : { option: option.id };
  }
  return null;
}

const first = (command: Command) => KEYS.find((k) => k.command === command);

/** The small letters on a button. Empty if the key is turned off. */
export function hint(command: Command, letterKeys: boolean): string {
  const key = first(command);
  return key?.hint && (letterKeys || !key.letter) ? key.hint : "";
}

export function ariaKeys(command: Command, letterKeys: boolean): string | undefined {
  const key = first(command);
  return key && (letterKeys || !key.letter) ? key.aria : undefined;
}

/** The recommended option shows Return, the others their letter. */
export function optionHint(id: string, recommended: boolean, letterKeys: boolean): string {
  if (recommended) return hint("take", letterKeys);
  return letterKeys ? optionLetter(id) : "";
}

export function optionAriaKeys(id: string, recommended: boolean, letterKeys: boolean): string | undefined {
  const keys = [recommended && ariaKeys("take", letterKeys), letterKeys && optionLetter(id)].filter(Boolean);
  return keys.join(" ") || undefined;
}
