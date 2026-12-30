import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogHeader, DialogSheet } from '@/components/ui/dialog';
import {
  Field,
  FieldButton,
  FieldContent,
  FieldSegmented,
  FieldSet,
  FieldSwitch,
} from '@/components/ui/field';
import type { Choice } from '@/components/ui/segmented';

import type { Mac, Skills } from '../bridge';
import { connectionOf, usesCommand } from '../connection';
import { usePigeon } from '../context';
import { useFocusBack } from '../focus';
import { ariaKeys } from '../keys';
import {
  choicesOf,
  codexWords,
  connectionWords,
  leftWords,
  skillsWords,
  updateWords,
} from '../settings-copy';
import { QUESTION } from '../state';
import type {
  AcceptWith,
  InboxOrder,
  Settings,
  TextsToChoose,
  Theme,
} from '../types.gen';
import {
  AnsweringIcon,
  AppearanceIcon,
  ClaudeIcon,
  CleanupIcon,
  CodexIcon,
  FeedbackIcon,
  PreferencesIcon,
} from './Icons';
import { Key } from './Key';

const THEMES: Choice<Theme>[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];
const INBOX_ORDER: Choice<InboxOrder>[] = [
  { value: 'blockedFirst', label: 'Blocked first' },
  { value: 'oldestFirst', label: 'Oldest first' },
];
const TEXTS_TO_CHOOSE: Choice<TextsToChoose>[] = [
  { value: 'sideBySide', label: 'Side by side' },
  { value: 'oneAtATime', label: 'One at a time' },
];
const ACCEPT_WITH: Choice<AcceptWith>[] = [
  {
    value: 'commandReturn',
    label: <Key caps={['⌘', '↵']} />,
    spoken: 'Command Return',
  },
  { value: 'return', label: <Key caps={['↵']} />, spoken: 'Return' },
];
const seconds = (value: number): Choice<number> => ({
  value,
  label: `${value} s`,
  spoken: `${value} seconds`,
});
const days = (value: number | null): Choice<number | null> => ({
  value,
  label: value === null ? 'Never' : value === 1 ? '1 day' : `${value} days`,
});

/** Everything applies at once, so there is nothing to save. */
export function SettingsDialog() {
  const { pigeon, state } = usePigeon();
  const { settings, mac } = state;
  const silenced = settings.notifications && mac?.notificationsBlocked;
  const open = state.view.kind === 'settings';
  useFocusBack(open, opener => opener);
  const groups = useRef<HTMLDivElement>(null);
  const back = () => pigeon.dispatch({ type: 'show', view: QUESTION });
  const change = (next: Partial<Settings>) => pigeon.changeSettings(next);

  // Whoever opens the settings sees at once whether there is a new version.
  useEffect(() => {
    if (open && pigeon.get().settings.automaticUpdates) pigeon.lookForUpdate();
  }, [open, pigeon]);

  return (
    // onOpenChange is only for a click beside it. Esc is in the key table.
    <Dialog open={open} onOpenChange={next => !next && back()}>
      <DialogSheet
        size="md"
        initialFocus={() =>
          groups.current?.querySelector<HTMLElement>(
            '[role=radio][aria-checked=true]',
          ) ?? true
        }
        finalFocus={false}
      >
        <DialogHeader
          title="Settings"
          onClose={back}
          shortcut={ariaKeys('close', settings)}
        />
        <div ref={groups}>
          <FieldSet title="Look" icon={AppearanceIcon}>
            <Field>
              <FieldContent name="Appearance" about="System follows your Mac" />
              <FieldSegmented
                value={settings.theme}
                choices={THEMES}
                onChange={theme => change({ theme })}
              />
            </Field>
            <Field>
              <FieldContent
                name="Pictures and icons in the list"
                about="Left of each title. Off: more room for the words"
              />
              <FieldSwitch
                checked={settings.listPictures}
                onChange={listPictures => change({ listPictures })}
              />
            </Field>
            <Field>
              <FieldContent
                name="Order of the inbox"
                about="Blocked: sessions that can't go on without you"
              />
              <FieldSegmented
                value={settings.inboxOrder}
                choices={INBOX_ORDER}
                onChange={inboxOrder => change({ inboxOrder })}
              />
            </Field>
            <Field>
              <FieldContent
                name="The pigeon pops up"
                about="When the inbox is empty, and blinks. Off: it is simply there"
              />
              <FieldSwitch
                checked={settings.pigeonPopsUp}
                onChange={pigeonPopsUp => change({ pigeonPopsUp })}
              />
            </Field>
            <Field>
              <FieldContent
                name="Highlight the recommendation"
                about="In lists: the whole row is tinted, not only labelled"
              />
              <FieldSwitch
                checked={settings.recommendedStandsOut}
                onChange={recommendedStandsOut =>
                  change({ recommendedStandsOut })
                }
              />
            </Field>
            <Field>
              <FieldContent
                name="Texts to choose from"
                about="Like three drafts of a post"
              />
              <FieldSegmented
                value={settings.textsToChoose}
                choices={TEXTS_TO_CHOOSE}
                onChange={textsToChoose => change({ textsToChoose })}
              />
            </Field>
          </FieldSet>

          <FieldSet title="Answering" icon={AnsweringIcon}>
            <Field>
              <FieldContent
                name="Take the recommendation with"
                about="Merging and deleting always ask again"
              />
              <FieldSegmented
                value={settings.acceptWith}
                choices={ACCEPT_WITH}
                onChange={acceptWith => change({ acceptWith })}
              />
            </Field>
            <Field>
              <FieldContent
                name="Answer with single letters"
                about="A, B, C and the others, without another key"
              />
              <FieldSwitch
                checked={settings.letterKeys}
                onChange={letterKeys => change({ letterKeys })}
              />
            </Field>
            <Field>
              <FieldContent
                name="Time to undo"
                about="How long an answer waits before it is sent"
              />
              <FieldSegmented
                value={settings.undoSeconds}
                choices={choicesOf(
                  [5, 10, 20, 30],
                  settings.undoSeconds,
                  seconds,
                )}
                onChange={undoSeconds => change({ undoSeconds })}
              />
            </Field>
            <Field>
              <FieldContent
                name="Keyboard shortcuts"
                about="What every key does"
              />
              <FieldButton
                onClick={() =>
                  pigeon.dispatch({ type: 'show', view: { kind: 'keys' } })
                }
              >
                Show all keys
              </FieldButton>
            </Field>
          </FieldSet>

          <FieldSet title="Cleaning up" icon={CleanupIcon}>
            <Field>
              <FieldContent
                name="Delete finished questions after"
                about="Open questions are never deleted"
              />
              <FieldSegmented
                value={settings.deleteAfterDays}
                choices={choicesOf(
                  [7, 14, 30, null],
                  settings.deleteAfterDays,
                  days,
                )}
                onChange={deleteAfterDays => change({ deleteAfterDays })}
              />
            </Field>
          </FieldSet>

          <FieldSet title="Pigeon" icon={PreferencesIcon}>
            <Field
              footer={mac?.loginBlocked && <MacSettingsButton page="login" />}
            >
              <FieldContent
                name="Open at login"
                about={
                  state.loginProblem ??
                  (mac?.loginBlocked
                    ? "Turned off in your Mac's own settings"
                    : 'In the background, without its window')
                }
                live
              />
              <FieldSwitch
                checked={mac?.openAtLogin ?? false}
                onChange={on => void pigeon.openAtLogin(on)}
              />
            </Field>
            <Field
              footer={silenced && <MacSettingsButton page="notifications" />}
            >
              <FieldContent
                name="Notification"
                about={
                  silenced
                    ? "Your Mac doesn't allow Pigeon to send any"
                    : 'When the first question comes into an empty inbox'
                }
                live
              />
              <FieldSwitch
                checked={settings.notifications}
                onChange={notifications => change({ notifications })}
              />
            </Field>
            <Field>
              <FieldContent
                name="Automatic updates"
                about="Looks once a day and when you open the settings. You decide when to restart"
              />
              <FieldSwitch
                checked={settings.automaticUpdates}
                onChange={automaticUpdates => change({ automaticUpdates })}
              />
            </Field>
            {state.update && (
              <Field>
                <FieldContent
                  name={`Version ${state.update.version}`}
                  about={updateWords(state.update)}
                  live
                />
                {state.update.state !== 'off' && <UpdateButton />}
              </Field>
            )}
          </FieldSet>

          {mac && (
            <FieldSet title="Claude sessions" icon={ClaudeIcon} resize>
              <ConnectionRow mac={mac} />
              {connectionOf(mac).state === 'ready' ? (
                <Field>
                  <FieldContent
                    name="Send questions to Pigeon automatically"
                    live
                    about={
                      settings.allSessionsAsk
                        ? 'In new chats, Claude asks you in Pigeon instead of in chat'
                        : 'Claude asks in chat unless you type /pigeon. Turn on for new chats'
                    }
                  />
                  <FieldSwitch
                    checked={settings.allSessionsAsk}
                    onChange={allSessionsAsk => change({ allSessionsAsk })}
                  />
                </Field>
              ) : (
                <Field>
                  <FieldContent
                    name="Send questions to Pigeon automatically"
                    about="Turns on when you connect Claude"
                  />
                </Field>
              )}
              {mac.skills.state !== 'missing' && (
                <SkillsRow skills={mac.skills} />
              )}
            </FieldSet>
          )}

          {mac && mac.codexLink !== 'off' && (
            <FieldSet title="Codex sessions" icon={CodexIcon} resize>
              <CodexRow mac={mac} />
              {connectionOf(mac, true).state === 'ready' || mac.codexAsk ? (
                <Field>
                  <FieldContent
                    name="Send questions to Pigeon automatically"
                    live
                    about={
                      mac.codexAsk
                        ? 'Trust Pigeon in Codex Settings → Hooks, then start a new chat'
                        : 'Codex asks in chat unless you type $pigeon. Turn on for new chats'
                    }
                  />
                  <FieldSwitch
                    checked={mac.codexAsk}
                    onChange={on => void pigeon.setCodexAsk(on)}
                  />
                </Field>
              ) : (
                <Field>
                  <FieldContent
                    name="Send questions to Pigeon automatically"
                    about="Connect Codex first"
                  />
                </Field>
              )}
            </FieldSet>
          )}

          <FieldSet title="Feedback" icon={FeedbackIcon}>
            <Field>
              <FieldContent
                name="Found a bug?"
                about="Opens a public issue on GitHub"
              />
              <FieldButton onClick={() => pigeon.giveFeedback('bug')}>
                Report a bug
              </FieldButton>
            </Field>
            <Field>
              <FieldContent
                name="Have an idea?"
                about="Opens a public issue on GitHub"
              />
              <FieldButton onClick={() => pigeon.giveFeedback('idea')}>
                Share an idea
              </FieldButton>
            </Field>
          </FieldSet>
        </div>
      </DialogSheet>
    </Dialog>
  );
}

/** One button for both, so the focus stays on it. */
function UpdateButton() {
  const { pigeon, state } = usePigeon();
  const ready = state.update?.state === 'ready';
  return (
    <FieldButton
      variant={ready ? 'default' : 'secondary'}
      onClick={() => (ready ? pigeon.restart() : pigeon.lookForUpdate())}
    >
      {ready ? 'Restart to update' : 'Look for updates'}
    </FieldButton>
  );
}

function CodexRow({ mac }: { mac: Mac }) {
  const { pigeon, state } = usePigeon();
  const row = useRef<HTMLDivElement>(null);
  async function change(on: boolean) {
    await pigeon.setCodex(on);
    if (!row.current?.contains(document.activeElement)) row.current?.focus();
  }
  const status = connectionOf(mac, true).state;
  const blocked = mac.codexLink === 'other';
  return (
    <Field ref={row} onlyControl>
      <FieldContent
        name="Connection to Codex"
        about={codexWords(mac, state.codexProblem)}
        live
      />
      <span className="flex flex-wrap gap-2">
        {blocked ? (
          <FieldButton
            delegate={false}
            onClick={() => pigeon.showSkillLink(true)}
          >
            Show in Finder
          </FieldButton>
        ) : (
          (status === 'none' || status === 'half') && (
            <FieldButton
              delegate={false}
              onClick={event => event.detail < 2 && void change(true)}
            >
              Connect Codex
            </FieldButton>
          )
        )}
        {mac.ours.codex && (
          <FieldButton
            delegate={false}
            onClick={event => event.detail < 2 && void change(false)}
          >
            Disconnect Codex
          </FieldButton>
        )}
      </span>
    </Field>
  );
}

/** Sets up everything a session needs, and takes back what Pigeon added. */
function ConnectionRow({ mac }: { mac: Mac }) {
  const { pigeon, state } = usePigeon();
  const row = useRef<HTMLDivElement>(null);
  const { state: now } = connectionOf(mac);
  const left = state.turned === 'disconnected';
  /** The button may go away or become another one. The focus stays in its row. */
  async function then(what: () => Promise<void>) {
    await what();
    if (!row.current?.contains(document.activeElement)) row.current?.focus();
  }
  const problem =
    state.askProblem ?? state.commandProblem ?? state.skillProblem;
  const added = mac.ours.skill || (mac.ours.command && !usesCommand(mac, true));
  const missing = now === 'none' || now === 'half';
  // "Try again" is what was tried: after a "Disconnect Claude" it must not connect.
  const again = problem !== null && left && added;
  const buttons = [
    missing &&
      !again && {
        words: problem
          ? 'Try again'
          : now === 'none'
            ? 'Connect'
            : 'Add what is missing',
        run: pigeon.connect,
      },
    added && {
      words: again ? 'Try again' : 'Disconnect Claude',
      run: pigeon.disconnect,
    },
  ].filter(button => button !== false);
  return (
    <Field ref={row} onlyControl={added}>
      <FieldContent
        name="Connection to Claude"
        about={
          left && !problem && !added && now !== 'ready'
            ? leftWords(mac)
            : connectionWords(mac, problem)
        }
        live
      />
      {buttons.length > 0 && (
        // Each its own button, without the focus of the one before, and a double click counts once: neither must connect and disconnect.
        <span className="flex flex-wrap gap-2">
          {buttons.map(({ words, run }) => (
            <FieldButton
              key={run.name}
              delegate={!added && buttons.length === 1}
              onClick={event => event.detail < 2 && void then(run)}
            >
              {words}
            </FieldButton>
          ))}
        </span>
      )}
    </Field>
  );
}

/** Claude Code installs them, so all Pigeon does is hand over the line for that. */
function SkillsRow({ skills }: { skills: Skills }) {
  const { pigeon } = usePigeon();
  const line =
    skills.state === 'old' ? `claude plugin update ${skills.id}` : null;
  const [copied, setCopied] = useState<{
    line: string;
    worked: boolean;
  } | null>(null);
  const told = copied !== null && copied.line === line;
  const about = !told
    ? skillsWords(skills)
    : copied.worked
      ? 'Copied. Run it in a terminal, then /reload-plugins in open sessions'
      : `Couldn't copy it. Run: ${line}`;
  return (
    <Field>
      <FieldContent name="Skill /pigeon" about={about} live />
      {line && (
        <FieldButton
          onClick={async () =>
            setCopied({ line, worked: await pigeon.copyLine(line) })
          }
        >
          Copy update command
        </FieldButton>
      )}
    </Field>
  );
}

function MacSettingsButton({ page }: { page: 'login' | 'notifications' }) {
  const { pigeon } = usePigeon();
  return (
    <Button onClick={() => pigeon.openMacSettings(page)}>
      Open System Settings
    </Button>
  );
}
