/** The only file that knows Tauri. */
import { Channel, convertFileSrc, invoke, isTauri } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';

import type {
  Command,
  Feedback,
  Mac,
  MacSettingsPage,
  Ours,
  SkillLink,
  Skills,
  Swipe,
  Update,
} from './app-types.gen';
import type { Looked } from './looked';
import type { AnswerInput, Inbox, Settings } from './types.gen';

export type {
  Command,
  Feedback,
  Mac,
  MacSettingsPage,
  Ours,
  SkillLink,
  Skills,
  Update,
};

export type Unsubscribe = () => void;

export type Bridge = {
  inbox(): Promise<Inbox>;
  /** Rejects with an AnswerError. */
  answer(input: AnswerInput): Promise<unknown>;
  undo(number: number): Promise<unknown>;
  settings(): Promise<Settings>;
  saveSettings(settings: Settings): Promise<unknown>;
  /** Which questions the user has looked at. Only for the app, sessions never learn about it. */
  looked(): Promise<Looked>;
  saveLooked(looked: Looked): Promise<unknown>;
  /** The address of a picture, from the path in a question. */
  picture(path: string): string;
  copy(text: string): Promise<void>;
  /** Calls `run` once listening, and again whenever the store changes. */
  onChanged(run: () => void): Unsubscribe;
  /** Two fingers sideways on the trackpad, from the first movement on. */
  onSwipe(run: (swipe: Swipe) => void): Unsubscribe;
  /** "Settings…" in the Mac's menu. */
  onOpenSettings(run: () => void): Unsubscribe;
  /** A click on the notification about that question, also if it started Pigeon. */
  onOpenQuestion(run: (number: number) => void): Unsubscribe;
  /** Tells how it is now, and again whenever that changes. */
  onUpdate(run: (update: Update) => void): Unsubscribe;
  mac(): Promise<Mac>;
  /** Rejects with the reason, if the Mac doesn't want to. */
  openAtLogin(on: boolean): Promise<unknown>;
  openMacSettings(page: MacSettingsPage): Promise<unknown>;
  /** Opens the form for an issue on GitHub in the browser. */
  giveFeedback(what: Feedback): Promise<unknown>;
  /** Makes the command in the app the one that sessions use. Rejects with the reason. */
  linkCommand(): Promise<unknown>;
  /** Takes it back, and what was there before comes back. */
  unlinkCommand(): Promise<unknown>;
  /** The skill in the app becomes the one of all sessions, by one link in ~/.claude/skills. Reject with the reason. */
  linkSkill(codex?: boolean): Promise<unknown>;
  unlinkSkill(codex?: boolean): Promise<unknown>;
  /** What has that name, in the Finder. */
  setCodexAsk(on: boolean): Promise<unknown>;
  showSkillLink(codex?: boolean): Promise<unknown>;
  /** The window has the keyboard again. */
  onInFront(run: () => void): Unsubscribe;
  lookForUpdate(): Promise<unknown>;
  /** Puts the new version in place and starts it. Rejects if that didn't work. */
  restartToUpdate(): Promise<unknown>;
  /** The question to open first. Only the made-up questions use it. */
  first: number | null;
};

/** Subscribes to a Tauri event with cancellation-safe cleanup even if unsubscribed before `listen()` resolves. */
function subscribe<T>(
  event: string,
  run: (payload: T) => void,
  onReady?: () => void,
): Unsubscribe {
  let active = true;
  let stop: (() => void) | null = null;
  void listen<T>(event, ({ payload }) => {
    if (active) run(payload);
  }).then(unlisten => {
    if (!active) unlisten();
    else {
      stop = unlisten;
      onReady?.();
    }
  });
  return () => {
    active = false;
    stop?.();
    stop = null;
  };
}

const app: Bridge = {
  inbox: () => invoke<Inbox>('inbox'),
  answer: input => invoke('answer', { input }),
  undo: number => invoke('undo', { number }),
  settings: () => invoke<Settings>('settings'),
  saveSettings: settings => invoke('save_settings', { settings }),
  looked: () => invoke<Looked>('looked'),
  saveLooked: looked => invoke('save_looked', { looked }),
  picture: path => convertFileSrc(path),
  copy: text => navigator.clipboard.writeText(text),
  // Once more as soon as it listens: nobody tells what changed before.
  onChanged: run => subscribe('changed', () => run(), run),
  onSwipe(run) {
    let active = true;
    let subscriptionId: number | null = null;
    const channel = new Channel<Swipe>(swipe => {
      if (active) run(swipe);
    });
    void invoke<number>('subscribe_swipe', { channel })
      .then(id => {
        if (!active) void invoke('unsubscribe_swipe', { id }).catch(() => {});
        else subscriptionId = id;
      })
      .catch(() => {});
    return () => {
      active = false;
      channel.onmessage = () => {};
      if (subscriptionId !== null) {
        const id = subscriptionId;
        subscriptionId = null;
        void invoke('unsubscribe_swipe', { id }).catch(() => {});
      }
    };
  },
  onOpenSettings: run => subscribe('open-settings', () => run()),
  onOpenQuestion(run) {
    let alive = true;
    const ask = () =>
      void invoke<number | null>('clicked').then(
        number => alive && number !== null && run(number),
      );
    const stop = subscribe('notification-clicked', ask, ask);
    return () => {
      alive = false;
      stop();
    };
  },
  onUpdate(run) {
    let alive = true;
    const ask = () =>
      void invoke<Update>('update').then(update => alive && run(update));
    const stop = subscribe('update', ask, ask);
    return () => {
      alive = false;
      stop();
    };
  },
  mac: () => invoke<Mac>('mac'),
  openAtLogin: on => invoke('open_at_login', { on }),
  openMacSettings: page => invoke('open_mac_settings', { page }),
  giveFeedback: what => invoke('give_feedback', { what }),
  linkCommand: () => invoke('link_command'),
  unlinkCommand: () => invoke('unlink_command'),
  linkSkill: (codex = false) => invoke('link_skill', { codex }),
  unlinkSkill: (codex = false) => invoke('unlink_skill', { codex }),
  setCodexAsk: on => invoke('set_codex_ask', { on }),
  showSkillLink: (codex = false) => invoke('show_skill_link', { codex }),
  onInFront: run => subscribe('in-front', () => run()),
  lookForUpdate: () => invoke('look_for_update'),
  restartToUpdate: () => invoke('restart_to_update'),
  first: null,
};

export async function connect(): Promise<Bridge> {
  // The made-up questions are left out of the built app: this whole branch goes away there.
  if (import.meta.env.DEV && !isTauri())
    return (await import('./demo')).demo(new URLSearchParams(location.search));
  return app;
}
