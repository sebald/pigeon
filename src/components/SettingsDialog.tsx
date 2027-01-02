import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogHeader, DialogSheet } from '@/components/ui/dialog';
import type { Choice } from '@/components/ui/segmented';

import type { Mac, Skills } from '../bridge';
import { connectionOf, usesCommand } from '../connection';
import { usePigeon } from '../context';
import { useFocusBack } from '../focus';
import { ariaKeys } from '../keys';
import {
  antigravityWords,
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
  AntigravityIcon,
  AppearanceIcon,
  ClaudeIcon,
  CleanupIcon,
  CodexIcon,
  FeedbackIcon,
  PreferencesIcon,
} from './Icons';
import { Key } from './Key';
import {
  SettingsButton,
  SettingsGroup,
  SettingsRow,
  SettingsSegmented,
  SettingsSwitch,
  SettingsWords,
  StaysPut,
} from './SettingsRow';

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
  const { view } = state;
  const open = view.kind === 'settings';
  // The keys opened from here lead back, so what had the focus before gets it only after that.
  const away = view.kind === 'keys' && view.settings !== undefined;
  useFocusBack(open || away, opener => opener);
  // In state: the dialog puts it into the page a moment after it is opened.
  const [sheet, setSheet] = useState<HTMLDivElement | null>(null);
  const showKeys = useRef<HTMLButtonElement>(null);
  const before = open ? view.back : undefined;
  // CSS can't: the settings leave the page while the keys are there, and how far they were scrolled goes with them.
  useLayoutEffect(() => {
    if (sheet && before !== undefined) sheet.scrollTop = before;
  }, [sheet, before]);
  const groups = useRef<HTMLDivElement>(null);
  const back = () => pigeon.dispatch({ type: 'show', view: QUESTION });
  const change = (next: Partial<Settings>) => pigeon.changeSettings(next);

  // Whoever opens the settings sees at once whether there is a new version.
  useEffect(() => {
    if (open && pigeon.get().settings.automaticUpdates) pigeon.lookForUpdate();
  }, [open, pigeon]);

  return (
    // onOpenChange is only for a click beside it. Esc is in the key table, and the one that closes the keys would arrive here too.
    <Dialog
      open={open}
      onOpenChange={(next, { reason }) =>
        !next && reason !== 'escape-key' && back()
      }
    >
      <DialogSheet
        ref={setSheet}
        size="md"
        initialFocus={() =>
          (before === undefined ? null : showKeys.current) ??
          groups.current?.querySelector<HTMLElement>(
            '[role=radio][aria-checked=true]',
          ) ??
          true
        }
        finalFocus={false}
      >
        <DialogHeader
          title="Settings"
          onClose={back}
          shortcut={ariaKeys('close', settings)}
        />
        <div ref={groups}>
          <SettingsGroup title="Look" icon={AppearanceIcon}>
            <SettingsRow>
              <SettingsWords
                name="Appearance"
                about="System follows your Mac"
              />
              <SettingsSegmented
                value={settings.theme}
                choices={THEMES}
                onChange={theme => change({ theme })}
              />
            </SettingsRow>
            <SettingsRow>
              <SettingsWords
                name="Pictures and icons in the list"
                about="Left of each title. Off: more room for the words"
              />
              <SettingsSwitch
                checked={settings.listPictures}
                onChange={listPictures => change({ listPictures })}
              />
            </SettingsRow>
            <SettingsRow>
              <SettingsWords
                name="Order of the inbox"
                about="Blocked: sessions that can't go on without you"
              />
              <SettingsSegmented
                value={settings.inboxOrder}
                choices={INBOX_ORDER}
                onChange={inboxOrder => change({ inboxOrder })}
              />
            </SettingsRow>
            <SettingsRow>
              <SettingsWords
                name="The pigeon pops up"
                about="When the inbox is empty, and blinks. Off: it is simply there"
              />
              <SettingsSwitch
                checked={settings.pigeonPopsUp}
                onChange={pigeonPopsUp => change({ pigeonPopsUp })}
              />
            </SettingsRow>
            <SettingsRow>
              <SettingsWords
                name="Highlight the recommendation"
                about="In lists: the whole row is tinted, not only labelled"
              />
              <SettingsSwitch
                checked={settings.recommendedStandsOut}
                onChange={recommendedStandsOut =>
                  change({ recommendedStandsOut })
                }
              />
            </SettingsRow>
            <SettingsRow>
              <SettingsWords
                name="Texts to choose from"
                about="Like three drafts of a post"
              />
              <SettingsSegmented
                value={settings.textsToChoose}
                choices={TEXTS_TO_CHOOSE}
                onChange={textsToChoose => change({ textsToChoose })}
              />
            </SettingsRow>
          </SettingsGroup>

          <SettingsGroup title="Answering" icon={AnsweringIcon}>
            <SettingsRow>
              <SettingsWords
                name="Take the recommendation with"
                about="Merging and deleting always ask again"
              />
              <SettingsSegmented
                value={settings.acceptWith}
                choices={ACCEPT_WITH}
                onChange={acceptWith => change({ acceptWith })}
              />
            </SettingsRow>
            <SettingsRow>
              <SettingsWords
                name="Answer with single letters"
                about="A, B, C and the others, without another key"
              />
              <SettingsSwitch
                checked={settings.letterKeys}
                onChange={letterKeys => change({ letterKeys })}
              />
            </SettingsRow>
            <SettingsRow>
              <SettingsWords
                name="Time to undo"
                about="How long an answer waits before it is sent"
              />
              <SettingsSegmented
                value={settings.undoSeconds}
                choices={choicesOf(
                  [5, 10, 20, 30],
                  settings.undoSeconds,
                  seconds,
                )}
                onChange={undoSeconds => change({ undoSeconds })}
              />
            </SettingsRow>
            <SettingsRow>
              <SettingsWords
                name="Keyboard shortcuts"
                about="What every key does"
              />
              <SettingsButton
                ref={showKeys}
                onClick={() =>
                  pigeon.dispatch({
                    type: 'show',
                    view: { kind: 'keys', settings: sheet?.scrollTop ?? 0 },
                  })
                }
              >
                Show all keys
              </SettingsButton>
            </SettingsRow>
          </SettingsGroup>

          <SettingsGroup title="Cleaning up" icon={CleanupIcon}>
            <SettingsRow>
              <SettingsWords
                name="Delete finished questions after"
                about="Open questions are never deleted"
              />
              <SettingsSegmented
                value={settings.deleteAfterDays}
                choices={choicesOf(
                  [7, 14, 30, null],
                  settings.deleteAfterDays,
                  days,
                )}
                onChange={deleteAfterDays => change({ deleteAfterDays })}
              />
            </SettingsRow>
          </SettingsGroup>

          <SettingsGroup title="Pigeon" icon={PreferencesIcon}>
            <SettingsRow
              below={mac?.loginBlocked && <MacSettingsButton page="login" />}
            >
              <SettingsWords
                name="Open at login"
                about={
                  state.loginProblem ??
                  (mac?.loginBlocked
                    ? "Turned off in your Mac's own settings"
                    : 'In the background, without its window')
                }
                live
              />
              <StaysPut>
                <SettingsSwitch
                  checked={mac?.openAtLogin ?? false}
                  onChange={on => void pigeon.openAtLogin(on)}
                />
              </StaysPut>
            </SettingsRow>
            <SettingsRow
              below={silenced && <MacSettingsButton page="notifications" />}
            >
              <SettingsWords
                name="Notification"
                about={
                  silenced
                    ? "Your Mac doesn't allow Pigeon to send any"
                    : 'When the first question comes into an empty inbox'
                }
                live
              />
              <StaysPut>
                <SettingsSwitch
                  checked={settings.notifications}
                  onChange={notifications => change({ notifications })}
                />
              </StaysPut>
            </SettingsRow>
            <SettingsRow>
              <SettingsWords
                name="Automatic updates"
                about="Looks once a day and when you open the settings. You decide when to restart"
              />
              <SettingsSwitch
                checked={settings.automaticUpdates}
                onChange={automaticUpdates => change({ automaticUpdates })}
              />
            </SettingsRow>
            {state.update && (
              <SettingsRow>
                <SettingsWords
                  name={`Version ${state.update.version}`}
                  about={updateWords(state.update)}
                  live
                />
                {state.update.state !== 'off' && (
                  <StaysPut>
                    <UpdateButton />
                  </StaysPut>
                )}
              </SettingsRow>
            )}
          </SettingsGroup>

          {mac && (
            <SettingsGroup title="Claude sessions" icon={ClaudeIcon} resize>
              <ConnectionRow mac={mac} />
              {/* Two rows with a key each: a line that only turns into a status could be read out. */}
              {connectionOf(mac).state === 'ready' ? (
                <SettingsRow key="switch">
                  <SettingsWords
                    name="Send questions to Pigeon automatically"
                    live
                    about={
                      settings.allSessionsAsk
                        ? 'In new chats, Claude asks you in Pigeon instead of in chat'
                        : 'Claude asks in chat unless you type /pigeon. Turn on for new chats'
                    }
                  />
                  <StaysPut>
                    <SettingsSwitch
                      checked={settings.allSessionsAsk}
                      onChange={allSessionsAsk => change({ allSessionsAsk })}
                    />
                  </StaysPut>
                </SettingsRow>
              ) : (
                <SettingsRow key="words">
                  <SettingsWords
                    name="Send questions to Pigeon automatically"
                    about="Turns on when you connect Claude"
                  />
                </SettingsRow>
              )}
              {mac.skills.state !== 'missing' && (
                <SkillsRow skills={mac.skills} />
              )}
            </SettingsGroup>
          )}

          {mac && mac.codexLink !== 'off' && (
            <SettingsGroup title="Codex sessions" icon={CodexIcon} resize>
              <CodexRow mac={mac} />
              {connectionOf(mac, 'codex').state === 'ready' || mac.codexAsk ? (
                <SettingsRow key="switch">
                  <SettingsWords
                    name="Send questions to Pigeon automatically"
                    live
                    about={
                      mac.codexAsk
                        ? 'Trust Pigeon in Codex Settings → Hooks, then start a new chat'
                        : 'Codex asks in chat unless you type $pigeon. Turn on for new chats'
                    }
                  />
                  <StaysPut>
                    <SettingsSwitch
                      checked={mac.codexAsk}
                      onChange={on => void pigeon.setCodexAsk(on)}
                    />
                  </StaysPut>
                </SettingsRow>
              ) : (
                <SettingsRow key="words">
                  <SettingsWords
                    name="Send questions to Pigeon automatically"
                    about="Connect Codex first"
                  />
                </SettingsRow>
              )}
            </SettingsGroup>
          )}

          {mac && mac.antigravityLink !== 'off' && (
            <SettingsGroup
              title="Antigravity sessions"
              icon={AntigravityIcon}
              resize
            >
              <AntigravityRow mac={mac} />
              {connectionOf(mac, 'antigravity').state === 'ready' ||
              settings.antigravityAsk ? (
                <SettingsRow key="switch">
                  <SettingsWords
                    name="Send questions to Pigeon automatically"
                    live
                    about={
                      settings.antigravityAsk
                        ? 'In new chats, Antigravity asks you in Pigeon instead of in chat'
                        : 'Antigravity asks in chat unless you say “use Pigeon”. Turn on for new chats'
                    }
                  />
                  <StaysPut>
                    <SettingsSwitch
                      checked={settings.antigravityAsk}
                      onChange={antigravityAsk => change({ antigravityAsk })}
                    />
                  </StaysPut>
                </SettingsRow>
              ) : (
                <SettingsRow key="words">
                  <SettingsWords
                    name="Send questions to Pigeon automatically"
                    about="Turns on when you connect Antigravity"
                  />
                </SettingsRow>
              )}
              {connectionOf(mac, 'antigravity').state === 'ready' &&
                mac.pigeonHome && (
                  <AntigravitySandboxRow pigeonHome={mac.pigeonHome} />
                )}
            </SettingsGroup>
          )}

          <SettingsGroup title="Feedback" icon={FeedbackIcon}>
            <SettingsRow>
              <SettingsWords
                name="Found a bug?"
                about="Opens a public issue on GitHub"
              />
              <SettingsButton onClick={() => pigeon.giveFeedback('bug')}>
                Report a bug
              </SettingsButton>
            </SettingsRow>
            <SettingsRow>
              <SettingsWords
                name="Have an idea?"
                about="Opens a public issue on GitHub"
              />
              <SettingsButton onClick={() => pigeon.giveFeedback('idea')}>
                Share an idea
              </SettingsButton>
            </SettingsRow>
          </SettingsGroup>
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
    <SettingsButton
      variant={ready ? 'default' : 'secondary'}
      onClick={() => (ready ? pigeon.restart() : pigeon.lookForUpdate())}
    >
      {ready ? 'Restart to update' : 'Look for updates'}
    </SettingsButton>
  );
}

function CodexRow({ mac }: { mac: Mac }) {
  const { pigeon, state } = usePigeon();
  const row = useRef<HTMLDivElement>(null);
  async function change(on: boolean) {
    await pigeon.setCodex(on);
    if (!row.current?.contains(document.activeElement)) row.current?.focus();
  }
  const status = connectionOf(mac, 'codex').state;
  const blocked =
    (status === 'none' || status === 'half') && mac.codexLink === 'other';
  const connect = !blocked && (status === 'none' || status === 'half');
  const added =
    mac.ours.codex ||
    ((mac.codexLink === 'linked' || mac.codexAsk) &&
      mac.ours.command &&
      !usesCommand(mac, 'codex'));
  return (
    <SettingsRow ref={row} onlyControl>
      <SettingsWords
        name="Connection to Codex"
        about={codexWords(mac, state.codexProblem)}
        live
      />
      {(blocked || connect || added) && (
        <StaysPut>
          <span className="flex flex-wrap gap-2">
            {blocked && (
              <SettingsButton onClick={() => pigeon.showSkillLink('codex')}>
                Show in Finder
              </SettingsButton>
            )}
            {connect && (
              <SettingsButton
                onClick={event => event.detail < 2 && void change(true)}
              >
                Connect Codex
              </SettingsButton>
            )}
            {added && (
              <SettingsButton
                onClick={event => event.detail < 2 && void change(false)}
              >
                Disconnect Codex
              </SettingsButton>
            )}
          </span>
        </StaysPut>
      )}
    </SettingsRow>
  );
}

function AntigravityRow({ mac }: { mac: Mac }) {
  const { pigeon, state } = usePigeon();
  const row = useRef<HTMLDivElement>(null);
  async function change(on: boolean) {
    await pigeon.setAntigravity(on);
    if (!row.current?.contains(document.activeElement)) row.current?.focus();
  }
  const status = connectionOf(mac, 'antigravity').state;
  const blocked =
    (status === 'none' || status === 'half') && mac.antigravityLink === 'other';
  const connect = !blocked && (status === 'none' || status === 'half');
  const added =
    mac.ours.antigravity ||
    ((mac.antigravityLink === 'linked' || state.settings.antigravityAsk) &&
      mac.ours.command &&
      !usesCommand(mac, 'antigravity'));
  return (
    <SettingsRow ref={row} onlyControl>
      <SettingsWords
        name="Connection to Antigravity"
        about={antigravityWords(mac, state.antigravityProblem)}
        live
      />
      {(blocked || connect || added) && (
        <StaysPut>
          <span className="flex flex-wrap gap-2">
            {blocked && (
              <SettingsButton
                onClick={() => pigeon.showSkillLink('antigravity')}
              >
                Show in Finder
              </SettingsButton>
            )}
            {connect && (
              <SettingsButton
                onClick={event => event.detail < 2 && void change(true)}
              >
                Connect Antigravity
              </SettingsButton>
            )}
            {added && (
              <SettingsButton
                onClick={event => event.detail < 2 && void change(false)}
              >
                Disconnect Antigravity
              </SettingsButton>
            )}
          </span>
        </StaysPut>
      )}
    </SettingsRow>
  );
}

/** Antigravity's sandbox keeps commands out of ~/.pigeon. Its rules need the whole path. */
function AntigravitySandboxRow({ pigeonHome }: { pigeonHome: string }) {
  const { pigeon } = usePigeon();
  // Whoever may write there may read there too.
  const rule = JSON.stringify(`write_file(${pigeonHome})`);
  const [copied, setCopied] = useState<{
    rule: string;
    worked: boolean;
  } | null>(null);
  const told = copied !== null && copied.rule === rule;
  const about = !told
    ? "Opens Pigeon's folder to Antigravity's sandbox"
    : copied.worked
      ? 'Copied. For agy, add it to permissions.allow in ~/.gemini/antigravity-cli/settings.json. In the app, allow the folder under Settings, Permissions'
      : `Couldn't copy it. The rule is ${rule}`;
  return (
    <SettingsRow onlyControl={told && !copied.worked}>
      <SettingsWords name="Fewer permission prompts" about={about} live />
      <StaysPut>
        <SettingsButton
          onClick={async () =>
            setCopied({ rule, worked: await pigeon.copyLine(rule) })
          }
        >
          Copy rule
        </SettingsButton>
      </StaysPut>
    </SettingsRow>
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
  const added =
    mac.ours.skill || (mac.ours.command && !usesCommand(mac, 'claude'));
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
    <SettingsRow
      ref={row}
      // A click beside the button must not take the connection away.
      onlyControl={added}
    >
      <SettingsWords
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
        <StaysPut>
          <span className="flex flex-wrap gap-2">
            {buttons.map(({ words, run }) => (
              <SettingsButton
                key={run.name}
                onClick={event => event.detail < 2 && void then(run)}
              >
                {words}
              </SettingsButton>
            ))}
          </span>
        </StaysPut>
      )}
    </SettingsRow>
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
    <SettingsRow>
      <SettingsWords name="Skill /pigeon" about={about} live />
      {line && (
        <StaysPut>
          <SettingsButton
            onClick={async () =>
              setCopied({ line, worked: await pigeon.copyLine(line) })
            }
          >
            Copy update command
          </SettingsButton>
        </StaysPut>
      )}
    </SettingsRow>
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
