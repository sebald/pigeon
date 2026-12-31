import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { CheckboxBox, CheckboxCard } from '@/components/ui/checkbox';
import {
  EmptyContent,
  EmptyHeader,
  EmptyMedia,
  Empty as EmptyScreen,
} from '@/components/ui/empty';
import {
  QuestionnaireChoiceDescription,
  QuestionnaireChoiceLabel,
  QuestionnaireChoices,
  questionnaireChoiceVariants,
} from '@/components/ui/questionnaire';

import type { Assistant, Mac, SkillLink } from '../bridge';
import { connectionOf } from '../connection';
import { usePigeon } from '../context';
import { TITLE } from '../focus';
import { caps } from '../keys';
import type { Settings } from '../types.gen';
import { Folded } from './Folded';
import { Grow } from './Grow';
import { AntigravityIcon, CheckIcon, ClaudeIcon, CodexIcon } from './Icons';
import { Key } from './Key';
import { Neck } from './Neck';
import { Title } from './Title';

type Agent = 'Claude' | 'Codex' | 'Antigravity';
const agents: Agent[] = ['Claude', 'Codex', 'Antigravity'];
const assistantOf = (agent: Agent): Assistant =>
  agent === 'Codex'
    ? 'codex'
    : agent === 'Antigravity'
      ? 'antigravity'
      : 'claude';
const status = (mac: Mac, agent: Agent) =>
  connectionOf(mac, assistantOf(agent)).state;

function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

function emptyAbout(
  mac: Mac | null,
  ready: Agent[],
  settings: Settings,
  success: boolean,
): string {
  if (!mac || !ready.length) return 'New questions land here.';
  const claude = ready.includes('Claude');
  const codex = ready.includes('Codex');
  const antigravity = ready.includes('Antigravity');
  if (ready.length === 1) {
    if (codex)
      return mac.codexAsk
        ? 'Once you trust the Pigeon hook, Codex sends questions to Pigeon in new chats.'
        : 'Type $pigeon in a new local Codex chat to get questions in Pigeon.';
    if (antigravity)
      return settings.antigravityAsk
        ? success
          ? 'Antigravity sends questions to Pigeon in new chats.'
          : 'New questions land here.'
        : 'Ask Antigravity to use Pigeon to get questions here.';
    if (!settings.allSessionsAsk)
      return 'Type /pigeon in a Claude chat to get questions in Pigeon.';
    return success
      ? 'Claude sends questions to Pigeon in new chats. In an open chat, type /pigeon.'
      : 'New questions land here.';
  }
  const claudeAuto = claude && settings.allSessionsAsk;
  const antigravityAuto = antigravity && settings.antigravityAsk;
  if (!success && !codex && claudeAuto && antigravityAuto)
    return 'New questions land here.';
  const parts: string[] = [];
  if (claudeAuto && antigravityAuto) {
    parts.push('Claude and Antigravity send questions to Pigeon in new chats.');
  } else {
    if (claude)
      parts.push(
        settings.allSessionsAsk
          ? 'Claude sends questions to Pigeon in new chats.'
          : 'Type /pigeon in Claude.',
      );
    if (antigravity)
      parts.push(
        settings.antigravityAsk
          ? 'Antigravity sends questions to Pigeon in new chats.'
          : 'Ask Antigravity to use Pigeon.',
      );
  }
  if (codex)
    parts.push(
      mac.codexAsk
        ? claudeAuto || antigravityAuto
          ? 'Codex does too once you trust the Pigeon hook.'
          : 'Once you trust the Pigeon hook, Codex sends questions to Pigeon in new chats.'
        : 'In a new Codex chat, type $pigeon.',
    );
  return parts.join(' ');
}

export function Empty() {
  const { pigeon, state } = usePigeon();
  const { mac, turned, settings } = state;
  const [selected, select] = useState<Agent[]>([]);
  const [connected, setConnected] = useState<Agent[]>([]);
  const [busy, setBusy] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const available = mac
    ? agents.filter(agent => status(mac, agent) !== 'off')
    : [];
  const ready = mac
    ? agents.filter(agent => status(mac, agent) === 'ready')
    : [];
  const pending = selected.filter(
    agent => available.includes(agent) && !ready.includes(agent),
  );

  // A partial success stays visible until the user retries or continues with one assistant.
  const setup =
    available.length > 0 &&
    (!ready.length || busy || (attempted && pending.length > 0));
  const wasSettingUp = useRef(false);
  useLayoutEffect(() => {
    if (
      wasSettingUp.current &&
      !setup &&
      document.activeElement === document.body
    ) {
      document.getElementById(TITLE)?.focus();
    }
    wasSettingUp.current = setup;
  }, [setup]);

  async function connect() {
    if (busy || !pending.length) return;
    setConnected([]);
    setBusy(true);
    try {
      if (pending.includes('Claude')) await pigeon.connect();
      if (pending.includes('Codex')) await pigeon.setCodex(true);
      if (pending.includes('Antigravity')) await pigeon.setAntigravity(true);
    } finally {
      const current = pigeon.get().mac;
      const incomplete = pending.some(
        agent => !current || status(current, agent) !== 'ready',
      );
      setAttempted(incomplete);
      if (!incomplete && current) {
        setConnected(
          agents.filter(agent => status(current, agent) === 'ready'),
        );
        select([]);
      }
      setBusy(false);
    }
  }

  if (mac && setup) {
    const action = busy
      ? 'Connecting…'
      : attempted && pending.length
        ? 'Try again'
        : pending.length === 3
          ? 'Connect all'
          : pending.length === 2
            ? 'Connect both'
            : pending.length
              ? 'Connect ' + pending[0]
              : 'Connect';
    if (available.some(agent => status(mac, agent) === 'homeless'))
      return (
        <Page
          title="Connect your assistants"
          about="First move Pigeon into your Applications folder, and open it from there."
        />
      );
    const grid =
      available.length >= 3
        ? 'mx-auto max-w-[28rem] @min-[50rem]/setup:max-w-none @min-[50rem]/setup:auto-cols-[29cqw] @min-[50rem]/setup:grid-flow-col @min-[50rem]/setup:justify-center @min-[50rem]/setup:*:grid'
        : 'mx-auto max-w-[28rem] @min-[41rem]/setup:max-w-none @min-[41rem]/setup:auto-cols-[40cqw] @min-[41rem]/setup:grid-flow-col @min-[41rem]/setup:justify-center @min-[41rem]/setup:*:grid';
    return (
      <Page
        title="Connect your assistants"
        about={
          ready.length
            ? `${joinNames(ready)} ${ready.length === 1 ? 'is' : 'are'} connected. You can finish the rest later in Settings.`
            : available.length > 1
              ? 'When they need you, their questions land here instead of in the chat.'
              : 'Choose the assistant that should send questions here.'
        }
        long
      >
        <QuestionnaireChoices aria-label="Assistants" className={grid}>
          {available.map(agent => {
            const assistant = assistantOf(agent);
            const Icon =
              agent === 'Codex'
                ? CodexIcon
                : agent === 'Antigravity'
                  ? AntigravityIcon
                  : ClaudeIcon;
            const link =
              agent === 'Codex'
                ? mac.codexLink
                : agent === 'Antigravity'
                  ? mac.antigravityLink
                  : mac.skillLink;
            const problem =
              agent === 'Codex'
                ? state.codexProblem
                : agent === 'Antigravity'
                  ? state.antigravityProblem
                  : turned === 'disconnected'
                    ? null
                    : state.skillProblem;
            const issue =
              IN_THE_WAY[link] ?? (problem && "Didn't work: " + problem);
            const done = ready.includes(agent);
            const checked = selected.includes(agent);
            const ticked = checked || done;
            const intro =
              agent === 'Codex'
                ? 'New chats ask you here once you type $pigeon.'
                : agent === 'Antigravity'
                  ? 'New chats ask you here.'
                  : 'New chats ask you here. In an open chat, type /pigeon.';
            return (
              <li key={agent}>
                <CheckboxCard
                  checked={ticked}
                  disabled={busy || done}
                  aria-label={agent}
                  aria-describedby={agent + '-about'}
                  data-heavy
                  className={questionnaireChoiceVariants({ surface: 'muted' })}
                  onChange={() =>
                    select(old =>
                      checked
                        ? old.filter(item => item !== agent)
                        : [...old, agent],
                    )
                  }
                >
                  <CheckboxBox checked={ticked} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-3">
                      <QuestionnaireChoiceLabel data-words>
                        <span className="flex items-center gap-1.5">
                          <Icon className="size-[1.15em]" />
                          {agent}
                        </span>
                      </QuestionnaireChoiceLabel>
                    </span>
                    <QuestionnaireChoiceDescription id={agent + '-about'}>
                      {done ? 'Connected' : intro}
                    </QuestionnaireChoiceDescription>
                  </span>
                </CheckboxCard>
                {checked && !done && issue && (
                  <div
                    role="status"
                    className="glides mt-1 text-small wrap-anywhere"
                  >
                    {issue}{' '}
                    {link === 'other' && (
                      <Button onClick={() => pigeon.showSkillLink(assistant)}>
                        Show in Finder
                      </Button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </QuestionnaireChoices>
        <SharedCommand mac={mac} />
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <Button
            variant="strong"
            disabled={!pending.length}
            aria-disabled={busy}
            onClick={() => void connect()}
          >
            <Grow as="span" side="width" className="block">
              <span className="glides inline-block" key={action}>
                {action}
              </span>
            </Grow>
          </Button>
          {!!ready.length && !busy && (
            <Button
              onClick={() => {
                select([]);
                setAttempted(false);
                document.getElementById(TITLE)?.focus();
              }}
            >
              Finish later
            </Button>
          )}
        </div>
        <p className="mt-3 text-small text-balance text-muted-foreground">
          You can change connections in Settings{' '}
          <Key caps={caps('settings', settings)} />
          <span className="sr-only">(Command Comma)</span>
        </p>
      </Page>
    );
  }
  const success = connected.length > 0 && connected.join() === ready.join();
  return (
    <Page
      title={
        success
          ? connected.length === 1
            ? `${connected[0]} is connected`
            : `${joinNames(connected)} are connected`
          : 'Nobody is waiting'
      }
      success={success}
      about={emptyAbout(mac, ready, settings, success)}
    >
      {success && (
        <Button
          className="mt-4"
          variant="strong"
          onClick={() => {
            setConnected([]);
            document.getElementById(TITLE)?.focus();
          }}
        >
          Done
        </Button>
      )}
    </Page>
  );
}

/** `long`: there is more to read, so the pigeon gets less of the room. */
function Page({
  title,
  about,
  long,
  success,
  children,
}: {
  success?: boolean;
  title: string;
  about: string;
  long?: boolean;
  children?: ReactNode;
}) {
  return (
    // The pigeon goes on below the ground. Cut off, not only hidden, otherwise one could scroll there.
    <EmptyScreen className="@container/setup flex-1 overflow-clip">
      <div className={long ? 'min-h-6 flex-1' : 'flex-2'} />
      <div
        className={`relative z-10 mx-auto w-full px-6 pb-6 ${long ? '' : 'max-w-[31rem]'}`}
      >
        <EmptyHeader>
          {success && (
            <EmptyMedia className="mb-2.5">
              <span
                aria-hidden
                className="setup-success grid size-11 place-items-center rounded-full bg-answered text-background"
              >
                <CheckIcon className="draws size-6" />
              </span>
            </EmptyMedia>
          )}
          <Title>{title}</Title>
          <p
            id="setup-about"
            role="status"
            className="text-balance text-muted-foreground"
          >
            {about}
          </p>
        </EmptyHeader>
        {children && <EmptyContent>{children}</EmptyContent>}
      </div>
      {/* As large as the room below the text allows. */}
      <div
        className={`pointer-events-none relative w-full ${long ? 'min-h-32 flex-2' : 'flex-3'}`}
      >
        <Neck />
      </div>
    </EmptyScreen>
  );
}

const IN_THE_WAY: Partial<Record<SkillLink, string>> = {
  other:
    'Something called “pigeon” is already there. Pigeon leaves it alone. Move it away, then try again',
  turnedOff:
    'Claude Code has the plugin pigeon, but it is turned off. Turn it on there with /plugin',
};

function SharedCommand({ mac }: { mac: Mac }) {
  const { state } = usePigeon();
  const problem = state.turned !== 'disconnected' && state.commandProblem;
  return (
    <div className="mt-3 text-small text-muted-foreground">
      <p role="status" className="mx-auto max-w-[28rem] text-balance">
        {problem && "Didn't work: " + problem}
        {mac.command === 'other' &&
          ' Your own one of that name is kept as pigeon-before, and “Disconnect” brings it back.'}
      </p>
      <Folded title="What changes on my Mac?">
        <Changes mac={mac} />
      </Folded>
    </div>
  );
}

const CHANGES: Record<Agent, { path: string; about: string }> = {
  Claude: {
    path: '~/.claude/skills/pigeon',
    about:
      'Turns on “Send questions to Pigeon automatically”, so new chats load the skill without asking you and ask here on their own. Outside auto mode, Claude Code may still want your okay before it sends a question.',
  },
  Codex: {
    path: '~/.agents/skills/pigeon',
    about:
      'Asks here only when you type $pigeon. To have all new chats ask here, turn on “Send questions to Pigeon automatically” in Settings and review the hook in Codex.',
  },
  Antigravity: {
    path: '~/.gemini/config/plugins/pigeon',
    about:
      'Turns on “Send questions to Pigeon automatically”. If its sandbox asks for permission each time, you can copy a rule for that in Settings.',
  },
};

/** To be read, not only looked at: from the left, in short lines, each file on a line of its own. */
function Changes({ mac }: { mac: Mac }) {
  return (
    <div className="mx-auto mb-2 max-w-[28rem] rounded-field bg-muted px-4 py-1.5 text-left text-body text-pretty text-foreground @min-[36rem]/setup:max-w-[38rem]">
      <p className="py-2.5">
        Pigeon adds one command and a link for each assistant you connect.
        “Disconnect” in Settings takes them back.
      </p>
      <dl>
        <Change name="Every assistant" path="~/.local/bin/pigeon">
          The command they all use to ask you.
        </Change>
        {agents
          .filter(agent => status(mac, agent) !== 'off')
          .map(agent => (
            <Change key={agent} name={agent} path={CHANGES[agent].path}>
              {CHANGES[agent].about}
            </Change>
          ))}
      </dl>
    </div>
  );
}

function Change({
  name,
  path,
  children,
}: {
  name: string;
  path: string;
  children: ReactNode;
}) {
  return (
    <div className="py-2.5 @min-[36rem]/setup:grid @min-[36rem]/setup:grid-cols-[8rem_minmax(0,1fr)] @min-[36rem]/setup:gap-x-4">
      <dt className="font-semibold">{name}</dt>
      <dd>
        <code className="font-mono text-small wrap-anywhere text-muted-foreground">
          {path}
        </code>
        <p className="mt-0.5">{children}</p>
      </dd>
    </div>
  );
}
