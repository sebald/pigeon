/** The only file that knows Tauri. */
import { convertFileSrc, invoke, isTauri } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';

import type { Looked } from './looked';
import type { Swipe } from './swipe';
import type { AnswerInput, Inbox, Settings } from './types.gen';

/** How far a new version is. `off`: this copy can't update itself. `quiet`: nothing to say. The same as in src-tauri/src/update.rs. */
export type Update = { version: string } & (
  | { state: 'off' | 'quiet' | 'looking' | 'latest' }
  | { state: 'ready'; next: string }
  | { state: 'failed'; problem: string }
);

/** The command `pigeon` for sessions. `linked`: it is the one inside the app. `other`: something else has that name, it is the user's. `homeless`: the app lies where it won't stay. `off`: this copy doesn't have one. The same as in src-tauri/src/command_link.rs. */
export type Command = 'off' | 'homeless' | 'missing' | 'other' | 'linked';

/** The skills, as Claude Code has them installed. The same as in src-tauri/src/claude.rs. */
export type Skills =
  | { state: 'missing' | 'unknown' }
  | { state: 'latest'; version: string }
  | { state: 'old'; version: string; next: string; id: string };

/** Pigeon's own link in ~/.claude/skills, for those who don't have the plugin from Claude Code. `moved`: it leads to another copy of the app, mostly where it was before. `other`: something Pigeon didn't make has that name. `installed`: Claude Code has the plugin itself, no link is needed. `turnedOff`: it has it, but turned off. `off`, `homeless`: as for the command, `off` also with a `PIGEON_HOME` only, or if Claude Code has its folder somewhere else. The same as in src-tauri/src/skill_link.rs. */
export type SkillLink =
  | 'off'
  | 'homeless'
  | 'missing'
  | 'moved'
  | 'other'
  | 'linked'
  | 'installed'
  | 'turnedOff';

/** Which of the two links Pigeon can take back, however they are now. */
export type Ours = { command: boolean; skill: boolean; codex?: boolean };

/** What only the Mac knows, because the user can change it there. The same as in src-tauri/src/mac.rs. */
export type Mac = {
  openAtLogin: boolean;
  loginBlocked: boolean;
  notificationsBlocked: boolean;
  command: Command;
  skills: Skills;
  skillLink: SkillLink;
  codexLink: SkillLink;
  codexAsk: boolean;
  ours: Ours;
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
  openMacSettings(page: 'login' | 'notifications'): Promise<unknown>;
  /** Opens the form for an issue on GitHub in the browser. */
  giveFeedback(what: 'bug' | 'idea'): Promise<unknown>;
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
  onSwipe: run => subscribe<Swipe>('swipe', run),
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
