/** The only file that knows Tauri. */
import { convertFileSrc, invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type { AnswerInput, Inbox, Settings } from "./types.gen";

export type Bridge = {
  inbox(): Promise<Inbox>;
  /** Rejects with an AnswerError. */
  answer(input: AnswerInput): Promise<unknown>;
  undo(number: number): Promise<unknown>;
  settings(): Promise<Settings>;
  setSidebar(open: boolean): Promise<unknown>;
  toggleLetterKeys(): Promise<unknown>;
  /** The address of a picture, from the path in a mail. */
  picture(path: string): string;
  copy(text: string): Promise<void>;
  onChanged(run: () => void): void;
  onSettingsChanged(run: () => void): void;
  /** The mail to open first. Only the made-up mails use it. */
  first: number | null;
};

const app: Bridge = {
  inbox: () => invoke<Inbox>("inbox"),
  answer: (input) => invoke("answer", { input }),
  undo: (number) => invoke("undo", { number }),
  settings: () => invoke<Settings>("settings"),
  setSidebar: (open) => invoke("set_sidebar", { open }),
  toggleLetterKeys: () => invoke("toggle_letter_keys"),
  picture: (path) => convertFileSrc(path),
  copy: (text) => navigator.clipboard.writeText(text),
  onChanged: (run) => void listen("changed", run),
  onSettingsChanged: (run) => void listen("settings-changed", run),
  first: null,
};

export async function connect(): Promise<Bridge> {
  // The made-up mails are left out of the built app: this whole branch goes away there.
  if (import.meta.env.DEV && !isTauri()) return (await import("./demo")).demo(new URLSearchParams(location.search));
  return app;
}
