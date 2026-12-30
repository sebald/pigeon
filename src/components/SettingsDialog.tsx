import {
  useEffect,
  useId,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
  type Ref,
} from 'react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogHeader, DialogSheet } from '@/components/ui/dialog';
import { Segmented, type Choice } from '@/components/ui/segmented';
import { Switch } from '@/components/ui/switch';

import type { Mac, Skills, Update } from '../bridge';
import { connectionOf, usesCommand } from '../connection';
import { usePigeon } from '../context';
import { useFocusBack } from '../focus';
import { ariaKeys } from '../keys';
import { QUESTION } from '../state';
import type {
  AcceptWith,
  InboxOrder,
  Settings,
  TextsToChoose,
  Theme,
} from '../types.gen';
import { Grow } from './Grow';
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

/** One is always chosen: a number that somebody wrote into the settings file is a choice too, at its place. */
function choicesOf<Value extends number | null>(
  offered: Value[],
  now: Value,
  choice: (value: Value) => Choice<Value>,
) {
  const all = offered.includes(now)
    ? offered
    : [...offered, now].sort((a, b) => (a ?? Infinity) - (b ?? Infinity));
  return all.map(choice);
}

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
        className="max-w-[37.5rem] [--side:26px]"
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
          <Group title="Look" icon={AppearanceIcon}>
            <Row name="Appearance" about="System follows your Mac">
              {names => (
                <Segmented
                  value={settings.theme}
                  choices={THEMES}
                  onChange={theme => change({ theme })}
                  {...names}
                />
              )}
            </Row>
            <SwitchRow
              name="Pictures and icons in the list"
              about="Left of each title. Off: more room for the words"
              checked={settings.listPictures}
              onChange={listPictures => change({ listPictures })}
            />
            <Row
              name="Order of the inbox"
              about="Blocked: sessions that can't go on without you"
            >
              {names => (
                <Segmented
                  value={settings.inboxOrder}
                  choices={INBOX_ORDER}
                  onChange={inboxOrder => change({ inboxOrder })}
                  {...names}
                />
              )}
            </Row>
            <SwitchRow
              name="The pigeon pops up"
              about="When the inbox is empty, and blinks. Off: it is simply there"
              checked={settings.pigeonPopsUp}
              onChange={pigeonPopsUp => change({ pigeonPopsUp })}
            />
            <SwitchRow
              name="Highlight the recommendation"
              about="In lists: the whole row is tinted, not only labelled"
              checked={settings.recommendedStandsOut}
              onChange={recommendedStandsOut =>
                change({ recommendedStandsOut })
              }
            />
            <Row
              name="Texts to choose from"
              about="Like three drafts of a post"
            >
              {names => (
                <Segmented
                  value={settings.textsToChoose}
                  choices={TEXTS_TO_CHOOSE}
                  onChange={textsToChoose => change({ textsToChoose })}
                  {...names}
                />
              )}
            </Row>
          </Group>
          <Group title="Answering" icon={AnsweringIcon}>
            <Row
              name="Take the recommendation with"
              about="Merging and deleting always ask again"
            >
              {names => (
                <Segmented
                  value={settings.acceptWith}
                  choices={ACCEPT_WITH}
                  onChange={acceptWith => change({ acceptWith })}
                  {...names}
                />
              )}
            </Row>
            <SwitchRow
              name="Answer with single letters"
              about="A, B, C and the others, without another key"
              checked={settings.letterKeys}
              onChange={letterKeys => change({ letterKeys })}
            />
            <Row
              name="Time to undo"
              about="How long an answer waits before it is sent"
            >
              {names => (
                <Segmented
                  value={settings.undoSeconds}
                  choices={choicesOf(
                    [5, 10, 20, 30],
                    settings.undoSeconds,
                    seconds,
                  )}
                  onChange={undoSeconds => change({ undoSeconds })}
                  {...names}
                />
              )}
            </Row>
            <Row name="Keyboard shortcuts" about="What every key does">
              {names => (
                <Button
                  aria-describedby={names['aria-describedby']}
                  onClick={() =>
                    pigeon.dispatch({ type: 'show', view: { kind: 'keys' } })
                  }
                >
                  Show all keys
                </Button>
              )}
            </Row>
          </Group>
          <Group title="Cleaning up" icon={CleanupIcon}>
            <Row
              name="Delete finished questions after"
              about="Open questions are never deleted"
            >
              {names => (
                <Segmented
                  value={settings.deleteAfterDays}
                  choices={choicesOf(
                    [7, 14, 30, null],
                    settings.deleteAfterDays,
                    days,
                  )}
                  onChange={deleteAfterDays => change({ deleteAfterDays })}
                  {...names}
                />
              )}
            </Row>
          </Group>
          <Group title="Pigeon" icon={PreferencesIcon}>
            <SwitchRow
              name="Open at login"
              about={
                state.loginProblem ??
                (mac?.loginBlocked
                  ? "Turned off in your Mac's own settings"
                  : 'In the background, without its window')
              }
              checked={mac?.openAtLogin ?? false}
              onChange={on => void pigeon.openAtLogin(on)}
              live
              below={mac?.loginBlocked && <MacSettingsButton page="login" />}
            />
            <SwitchRow
              name="Notification"
              about={
                silenced
                  ? "Your Mac doesn't allow Pigeon to send any"
                  : 'When the first question comes into an empty inbox'
              }
              checked={settings.notifications}
              onChange={notifications => change({ notifications })}
              live
              below={silenced && <MacSettingsButton page="notifications" />}
            />
            <SwitchRow
              name="Automatic updates"
              about="Looks once a day and when you open the settings. You decide when to restart"
              checked={settings.automaticUpdates}
              onChange={automaticUpdates => change({ automaticUpdates })}
            />
            {state.update && (
              <Row
                name={`Version ${state.update.version}`}
                about={updateWords(state.update)}
                live
              >
                {names =>
                  state.update?.state !== 'off' && (
                    <UpdateButton about={names['aria-describedby']} />
                  )
                }
              </Row>
            )}
          </Group>
          {mac && (
            <Group title="Claude sessions" icon={ClaudeIcon} resize>
              <ConnectionRow mac={mac} />
              {connectionOf(mac).state === 'ready' ? (
                <SwitchRow
                  name="Send questions to Pigeon automatically"
                  live
                  about={
                    settings.allSessionsAsk
                      ? 'In new chats, Claude asks you in Pigeon instead of in chat'
                      : 'Claude asks in chat unless you type /pigeon. Turn on for new chats'
                  }
                  checked={settings.allSessionsAsk}
                  onChange={allSessionsAsk => change({ allSessionsAsk })}
                />
              ) : (
                <Row
                  name="Send questions to Pigeon automatically"
                  about="Turns on when you connect Claude"
                >
                  {() => null}
                </Row>
              )}
              {mac.skills.state !== 'missing' && (
                <SkillsRow skills={mac.skills} />
              )}
            </Group>
          )}
          {mac && mac.codexLink !== 'off' && (
            <Group title="Codex sessions" icon={CodexIcon} resize>
              <CodexRow mac={mac} />
              {connectionOf(mac, true).state === 'ready' || mac.codexAsk ? (
                <SwitchRow
                  name="Send questions to Pigeon automatically"
                  live
                  about={
                    mac.codexAsk
                      ? 'Trust Pigeon in Codex Settings → Hooks, then start a new chat'
                      : 'Codex asks in chat unless you type $pigeon. Turn on for new chats'
                  }
                  checked={mac.codexAsk}
                  onChange={on => void pigeon.setCodexAsk(on)}
                />
              ) : (
                <Row
                  name="Send questions to Pigeon automatically"
                  about="Connect Codex first"
                >
                  {() => null}
                </Row>
              )}
            </Group>
          )}
          <Group title="Feedback" icon={FeedbackIcon}>
            <Row name="Found a bug?" about="Opens a public issue on GitHub">
              {names => (
                <Button
                  aria-describedby={names['aria-describedby']}
                  onClick={() => pigeon.giveFeedback('bug')}
                >
                  Report a bug
                </Button>
              )}
            </Row>
            <Row name="Have an idea?" about="Opens a public issue on GitHub">
              {names => (
                <Button
                  aria-describedby={names['aria-describedby']}
                  onClick={() => pigeon.giveFeedback('idea')}
                >
                  Share an idea
                </Button>
              )}
            </Row>
          </Group>
        </div>
      </DialogSheet>
    </Dialog>
  );
}

function updateWords(update: Update): string {
  switch (update.state) {
    case 'off':
      return "This copy can't update itself yet";
    case 'quiet':
      return 'You can also look right now';
    case 'looking':
      return 'Looking for a new version…';
    case 'latest':
      return 'This is the newest version';
    case 'ready':
      return `Version ${update.next} is ready. It comes with a restart`;
    case 'failed':
      return update.problem;
  }
}

/** One button for both, so the focus stays on it. */
function UpdateButton({ about }: { about: string }) {
  const { pigeon, state } = usePigeon();
  const ready = state.update?.state === 'ready';
  return (
    <Button
      variant={ready ? 'default' : 'secondary'}
      aria-describedby={about}
      onClick={() => (ready ? pigeon.restart() : pigeon.lookForUpdate())}
    >
      {ready ? 'Restart to update' : 'Look for updates'}
    </Button>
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
  const about =
    state.codexProblem ??
    (status === 'homeless'
      ? 'Move Pigeon into your Applications folder first'
      : blocked
        ? '~/.agents/skills/pigeon already exists. Pigeon leaves it alone'
        : status === 'ready'
          ? 'The command and skill are linked'
          : 'Links ~/.local/bin/pigeon and ~/.agents/skills/pigeon' +
            (mac.command === 'other'
              ? '. Your own pigeon is kept as pigeon-before'
              : ''));
  return (
    <Row ref={row} name="Connection to Codex" about={about} live onlyButton>
      {names => (
        <span className="flex flex-wrap gap-2">
          {blocked ? (
            <Button
              aria-describedby={names['aria-describedby']}
              onClick={() => pigeon.showSkillLink(true)}
            >
              Show in Finder
            </Button>
          ) : (
            (status === 'none' || status === 'half') && (
              <Button
                aria-describedby={names['aria-describedby']}
                onClick={event => event.detail < 2 && void change(true)}
              >
                Connect Codex
              </Button>
            )
          )}
          {mac.ours.codex && (
            <Button
              aria-describedby={names['aria-describedby']}
              onClick={event => event.detail < 2 && void change(false)}
            >
              Disconnect Codex
            </Button>
          )}
        </span>
      )}
    </Row>
  );
}

function connectionWords(mac: Mac, problem: string | null): string {
  if (problem) return `That didn't work: ${problem}`;
  const { state, command } = connectionOf(mac);
  const kept =
    mac.command === 'other'
      ? '. Your own pigeon there is kept as pigeon-before'
      : '';
  switch (state) {
    case 'off':
      return "This copy of Pigeon can't connect to Claude sessions";
    case 'homeless':
      return 'Move Pigeon into your Applications folder first';
    case 'none':
      return `Adds a link in ~/.local/bin and one in ~/.claude/skills${kept}`;
    case 'half':
      return command === 'there'
        ? 'The skill in ~/.claude/skills is missing'
        : `The command in ~/.local/bin is missing${kept}`;
    case 'ready':
      return `A link in ~/.local/bin, and ${mac.skillLink === 'linked' ? 'a link in ~/.claude/skills' : 'the plugin in Claude Code'}`;
  }
}

/** After "Disconnect Claude". What Pigeon can't tell to be its own stays, and then not everything is gone. */
const leftWords = ({ skillLink }: Mac) =>
  skillLink === 'linked' || skillLink === 'other'
    ? "~/.claude/skills/pigeon is still there. Pigeon can't tell that it made it. If you don't need it, delete it by hand"
    : 'Disconnected. Sessions that wait for an answer still get it';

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
    <Row
      ref={row}
      name="Connection to Claude"
      about={
        left && !problem && !added && now !== 'ready'
          ? leftWords(mac)
          : connectionWords(mac, problem)
      }
      live
      // A click beside the button must not take the connection away.
      onlyButton={added}
    >
      {names =>
        buttons.length > 0 && (
          // Each its own button, without the focus of the one before, and a double click counts once: neither must connect and disconnect.
          <span className="flex flex-wrap gap-2">
            {buttons.map(({ words, run }) => (
              <Button
                key={run.name}
                aria-describedby={names['aria-describedby']}
                onClick={event => event.detail < 2 && void then(run)}
              >
                {words}
              </Button>
            ))}
          </span>
        )
      }
    </Row>
  );
}

function skillsWords(skills: Skills): string {
  switch (skills.state) {
    case 'missing':
      return 'Not installed';
    case 'unknown':
      return "Can't tell which version Claude Code has";
    case 'latest':
      return `Version ${skills.version}, up to date`;
    case 'old':
      return `Version ${skills.version}. ${skills.next} is out`;
  }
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
    <Row name="Skill /pigeon" about={about} live>
      {names =>
        line && (
          <Button
            aria-describedby={names['aria-describedby']}
            onClick={async () =>
              setCopied({ line, worked: await pigeon.copyLine(line) })
            }
          >
            Copy update command
          </Button>
        )
      }
    </Row>
  );
}

function Group({
  title,
  icon: Icon,
  children,
  resize,
}: {
  title: string;
  icon: typeof ClaudeIcon;
  children: ReactNode;
  resize?: boolean;
}) {
  return (
    <section aria-label={title} className="mt-6 first:mt-4">
      <h3 className="flex items-center gap-1.5 text-small font-bold text-muted-foreground">
        <Icon className="size-[1.15em]" />
        {title}
      </h3>
      <div className="mt-2 overflow-clip rounded-field bg-group">
        {resize ? <Grow>{children}</Grow> : children}
      </div>
    </section>
  );
}

/** The line between two rows, from edge to edge. */
const LINE =
  'relative not-first:before:absolute not-first:before:inset-x-0 not-first:before:top-0 not-first:before:h-px not-first:before:bg-secondary';
const ROW =
  'flex flex-wrap items-center justify-between gap-x-5 gap-y-2 px-4 py-[11px]';

type Names = { 'aria-labelledby': string; 'aria-describedby': string };

function useNames(): Names {
  const id = useId();
  return { 'aria-labelledby': `${id}-name`, 'aria-describedby': `${id}-about` };
}

function Words({
  name,
  about,
  names,
  live,
}: {
  name: string;
  about: string;
  names: Names;
  live?: boolean;
}) {
  return (
    <span>
      <span id={names['aria-labelledby']} className="block font-semibold">
        {name}
      </span>
      <span
        id={names['aria-describedby']}
        role={live ? 'status' : undefined}
        className="block text-small text-muted-foreground"
      >
        {live ? (
          <span className="glides block" key={about}>
            {about}
          </span>
        ) : (
          about
        )}
      </span>
    </span>
  );
}

/** What a click on a control means. */
const CONTROL = 'button, [role=switch], [role=radiogroup]';

/** The same as its control: the button is pressed, the switch turned, and of several choices the next one is taken. */
function act(row: HTMLElement) {
  const choices = [...row.querySelectorAll<HTMLElement>('[role=radio]')];
  const now = choices.findIndex(
    choice => choice.getAttribute('aria-checked') === 'true',
  );
  const control =
    choices[(now + 1) % choices.length] ??
    row.querySelector<HTMLElement>(CONTROL);
  control?.focus();
  control?.click();
}

type RowProps = {
  ref?: Ref<HTMLDivElement>;
  name: string;
  about: string;
  /** It can change while one looks at it, then it is read out. */
  live?: boolean;
  /** Its control. Without one there is nothing to click, and the row doesn't look like it. */
  children: (names: Names) => ReactNode;
  /** Then a click beside its button does nothing: for what one doesn't want to do by accident. */
  onlyButton?: boolean;
  /** A button that belongs to it, outside of what can be clicked. */
  below?: ReactNode;
};

/** A click anywhere on it does what its control does. Only for the pointer: for the keyboard and screen readers the control is the one stop. */
function Row({
  ref,
  name,
  about,
  live,
  onlyButton,
  children,
  below,
}: RowProps) {
  const names = useNames();
  const control = children(names);
  const wide = control && !onlyButton;
  const onControl = (event: MouseEvent) =>
    (event.target as Element).closest(CONTROL) !== null;
  return (
    <div
      ref={ref}
      tabIndex={ref ? -1 : undefined}
      role={ref ? 'group' : undefined}
      aria-labelledby={ref ? names['aria-labelledby'] : undefined}
      className={LINE}
    >
      <div
        className={`${ROW} ${wide ? 'does' : ''}`}
        // Otherwise the focus would leave the dialog's controls before the click.
        onMouseDown={event =>
          wide && !onControl(event) && event.preventDefault()
        }
        onClick={event => wide && !onControl(event) && act(event.currentTarget)}
      >
        <Words name={name} about={about} names={names} live={live} />
        {control}
      </div>
      {below && <div className="px-4 pb-3">{below}</div>}
    </div>
  );
}

type SwitchRowProps = Omit<RowProps, 'ref' | 'children'> & {
  checked: boolean;
  onChange: (checked: boolean) => void;
};

function SwitchRow({ checked, onChange, ...row }: SwitchRowProps) {
  return (
    <Row {...row}>
      {names => <Switch checked={checked} onChange={onChange} {...names} />}
    </Row>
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
