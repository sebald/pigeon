/** The only file that knows Tauri. */
import { convertFileSrc, invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type { Swipe } from "./swipe";
import type { AnswerInput, Inbox, Settings } from "./types.gen";

export type Bridge = {
  inbox(): Promise<Inbox>;
  /** Rejects with an AnswerError. */
  answer(input: AnswerInput): Promise<unknown>;
  undo(number: number): Promise<unknown>;
  settings(): Promise<Settings>;
  saveSettings(settings: Settings): Promise<unknown>;
  /** The address of a picture, from the path in a question. */
  picture(path: string): string;
  copy(text: string): Promise<void>;
  onChanged(run: () => void): void;
  /** Two fingers sideways on the trackpad, from the first movement on. */
  onSwipe(run: (swipe: Swipe) => void): void;
  /** "Settings…" in the Mac's menu. */
  onOpenSettings(run: () => void): void;
  /** The question to open first. Only the made-up questions use it. */
  first: number | null;
};

const app: Bridge = {
  inbox: () => invoke<Inbox>("inbox"),
  answer: (input) => invoke("answer", { input }),
  undo: (number) => invoke("undo", { number }),
  settings: () => invoke<Settings>("settings"),
  saveSettings: (settings) => invoke("save_settings", { settings }),
  picture: (path) => convertFileSrc(path),
  copy: (text) => navigator.clipboard.writeText(text),
  // Once more as soon as it listens: nobody tells what changed before.
  onChanged: (run) => void listen("changed", run).then(() => run()),
  onSwipe: (run) => void listen<Swipe>("swipe", (event) => run(event.payload)),
  onOpenSettings: (run) => void listen("open-settings", run),
  first: null,
};

export async function connect(): Promise<Bridge> {
  // The made-up questions are left out of the built app: this whole branch goes away there.
  if (import.meta.env.DEV && !isTauri()) return (await import("./demo")).demo(new URLSearchParams(location.search));
  return app;
}
