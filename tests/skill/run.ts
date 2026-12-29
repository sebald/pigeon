/**
 * Tries the skill `/pigeon` with real Claude sessions. Costs real usage, so it
 * only runs when somebody asks for it.
 *
 *   pnpm test:skill                  everything
 *   pnpm test:skill merge takeover   only these ("starts": when the skill starts)
 *   pnpm test:skill --runs 3         three times each, sessions are never the same twice
 *   pnpm test:skill --without        the same without the skill, to see what it is good for
 *
 * What the sessions asked and said is in test-results/skill afterwards.
 */
import { execFileSync, spawn } from 'node:child_process';
import {
  appendFileSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

import {
  cases,
  starts,
  type Answer,
  type Case,
  type Line,
  type Seen,
} from './cases.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const RESULTS = join(ROOT, 'test-results/skill');
const COMMAND = join(ROOT, 'target/debug');
/** Sessions at the same time. */
const AT_ONCE = 4;
const LONGEST = 240_000;

const { values: options, positionals: only } = parseArgs({
  allowPositionals: true,
  options: {
    runs: { type: 'string', default: '1' },
    without: { type: 'boolean', default: false },
    model: { type: 'string', default: 'opus' },
  },
});

type Event = {
  type: string;
  result?: string;
  total_cost_usd?: number;
  permission_denials?: { tool_input: Record<string, unknown> }[];
  message?: {
    id?: string;
    content:
      | { type: string; name?: string; input?: Record<string, unknown> }[]
      | string;
  };
};

const wait = (ms: number) => new Promise(done => setTimeout(done, ms));
const environment = (home: string) => {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    PIGEON_HOME: home,
    PATH: `${COMMAND}:${process.env.PATH}`,
  };
  // It must not think that it is the session that started it.
  delete env.CLAUDE_CODE_SESSION_ID;
  // Nor reach the user's terminal.
  delete env.REX_BLOCK;
  delete env.REX_SERVER;
  return env;
};

/** A session of its own, without the user's settings, so that it is the same on every Mac. */
function session(folder: string, home: string, more: string[]) {
  const args = [
    '-p',
    '--model',
    options.model,
    '--setting-sources',
    'project',
    '--strict-mcp-config',
    '--no-session-persistence',
    '--input-format',
    'stream-json',
    '--output-format',
    'stream-json',
    '--verbose',
    ...more,
  ];
  if (!options.without) args.push('--plugin-dir', join(ROOT, 'plugin'));
  const child = spawn('claude', args, {
    cwd: folder,
    env: environment(home),
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  const events: Event[] = [];
  let rest = '';
  let trouble = '';
  let over = false;
  child.stdout.on('data', (data: Buffer) => {
    const lines = (rest + data).split('\n');
    rest = lines.pop()!;
    for (const line of lines)
      if (line.startsWith('{')) events.push(JSON.parse(line) as Event);
  });
  child.stderr.on('data', (data: Buffer) => (trouble += data));
  child.on('close', () => (over = true));
  return {
    events,
    say: (text: string) =>
      child.stdin.write(
        `${JSON.stringify({ type: 'user', message: { role: 'user', content: text } })}\n`,
      ),
    turns: () => events.filter(({ type }) => type === 'result').length,
    over: () => over,
    trouble: () => trouble.trim(),
    async end() {
      child.stdin.end();
      for (let i = 0; i < 20 && !over; i++) await wait(200);
      if (!over) child.kill();
    },
  };
}

const uses = (events: Event[]) =>
  events
    .flatMap(({ type, message }) =>
      type === 'assistant' && Array.isArray(message?.content)
        ? message.content
        : [],
    )
    .flatMap(({ type, name, input }) =>
      type === 'tool_use' ? [{ name: name!, input: input ?? {} }] : [],
    );

/** What was sent together: each step reads the whole conversation again. */
function stepsOf(events: Event[]) {
  const steps = new Map<string, Event[]>();
  for (const event of events)
    if (event.type === 'assistant')
      steps.set(event.message!.id!, [
        ...(steps.get(event.message!.id!) ?? []),
        event,
      ]);
  return [...steps.values()].map(uses);
}

/** Commands for Pigeon that Claude Code wouldn't run without asking. The user isn't there to say yes. */
function stopped(events: Event[]) {
  const commands = events
    .flatMap(({ permission_denials }) => permission_denials ?? [])
    .map(({ tool_input }) => String(tool_input.command));
  return commands.filter(command => /^\s*pigeon /.test(command));
}

/** What happened up to each result, the last one may be unfinished. */
function turnsOf(events: Event[]) {
  const turns: Event[][] = [[]];
  for (const event of events) {
    turns.at(-1)!.push(event);
    if (event.type === 'result') turns.push([]);
  }
  return turns;
}

const logOf = (home: string, number: string) =>
  join(home, 'questions', number, 'log.jsonl');
function threadsOf(home: string): { number: string; lines: Line[] }[] {
  const folder = join(home, 'questions');
  if (!existsSync(folder)) return [];
  const numbers = readdirSync(folder)
    .filter(number => existsSync(logOf(home, number)))
    .sort((a, b) => Number(a) - Number(b));
  return numbers.map(number => ({
    number,
    lines: readFileSync(logOf(home, number), 'utf8')
      .trim()
      .split('\n')
      .map(line => JSON.parse(line) as Line),
  }));
}

/** The user in Pigeon. Written like the app does it, with nothing left to undo. */
function answer(home: string, number: string, revision: number, given: Answer) {
  const at = new Date(Date.now() - 1000).toISOString();
  const filled =
    'parts' in given
      ? { parts: given.parts.map(part => ({ ...part, note: null })) }
      : given;
  appendFileSync(
    logOf(home, number),
    `${JSON.stringify({ at, type: 'answered', revision, ...filled, deliverAt: at })}\n`,
  );
}

async function runCase(one: Case, round: number) {
  const place = mkdtempSync(join(tmpdir(), 'pigeon-skill-'));
  const [folder, home] = [join(place, 'project'), join(place, 'home')];
  mkdirSync(folder);
  mkdirSync(home);
  one.setUp(folder, home);
  if (one.before) {
    const file = join(folder, 'before.json');
    writeFileSync(file, JSON.stringify(one.before.question));
    execFileSync(join(COMMAND, 'pigeon'), ['ask', file], {
      env: environment(home),
      cwd: folder,
    });
    rmSync(file);
    answer(home, '1', 1, one.before.answer);
  }
  const start = Date.now();
  const allowed = [
    'Read',
    'Write',
    'Edit',
    'Glob',
    'Grep',
    'Bash(pigeon *)',
    'Bash(ls *)',
    'Bash(sips *)',
    'Bash(node *)',
    'Bash(mkdir *)',
    'Bash(mktemp *)',
    'Bash(git *)',
  ];
  // The user's real sessions are on this Mac too, nothing here may write to them.
  const claude = session(folder, home, [
    '--permission-mode',
    'acceptEdits',
    '--add-dir',
    home,
    '--allowedTools',
    ...allowed,
    '--disallowedTools',
    'SendMessage',
    'ListAgents',
    'Write(~/.pigeon/**)',
    'Edit(~/.pigeon/**)',
  ]);
  const inTime = () => Date.now() - start < LONGEST && !claude.over();

  let answered = 0;
  for (const [i, turn] of one.turns.entries()) {
    const without =
      'Use the command `pigeon` (see `pigeon --help`) to ask me questions, not the chat. ';
    const first = options.without ? without : '/pigeon ';
    claude.say(i === 0 ? first + turn : turn);
    while (claude.turns() <= i && inTime()) await wait(300);
  }
  for (let nth = 0; one.replies && inTime(); nth++) {
    const said =
      claude.events.filter(({ type }) => type === 'result').at(-1)?.result ??
      '';
    const reply = nth < 8 ? one.replies(said, nth) : null;
    if (reply === null) break;
    const before = claude.turns();
    claude.say(reply);
    while (claude.turns() === before && inTime()) await wait(300);
  }
  // As long as it waits for something, the user answers, and it goes on.
  while (one.answers && inTime()) {
    const open = threadsOf(home).find(({ lines }) =>
      ['asked', 'updated'].includes(lines.at(-1)!.type),
    );
    const quiet = claude.turns();
    if (!open) {
      const waiting = threadsOf(home).some(
        ({ lines }) => lines.at(-1)!.type === 'answered',
      );
      if (!waiting && claude.turns() > answered) break;
      await wait(300);
      continue;
    }
    const { question, revision } = open.lines.at(-1)!;
    const given = one.answers(question!, answered);
    if (!given) break;
    answer(home, open.number, revision!, given);
    answered++;
    while (claude.turns() === quiet && inTime()) await wait(300);
  }
  await claude.end();

  const threads = threadsOf(home);
  const seen: Seen = {
    questions: threads.flatMap(({ lines }) =>
      lines.flatMap(({ question }) => question ?? []),
    ),
    threads: threads.map(({ lines }) => lines),
    chat: claude.events.flatMap(({ type, result }) =>
      type === 'result' ? [result ?? ''] : [],
    ),
    tools: uses(claude.events),
    turns: turnsOf(claude.events).map(uses),
    steps: stepsOf(claude.events),
    stopped: stopped(claude.events),
    read: file =>
      existsSync(join(folder, file))
        ? readFileSync(join(folder, file), 'utf8')
        : '',
    files: readdirSync(folder, { recursive: true, encoding: 'utf8' }),
  };
  const missed = Object.entries(one.checks)
    .filter(([, check]) => !check(seen))
    .map(([name]) => name);
  if (claude.trouble() && claude.turns() === 0)
    missed.push(claude.trouble().slice(0, 300));

  const kept = join(
    RESULTS,
    `${one.name}${options.without ? '-without' : ''}-${round}`,
  );
  mkdirSync(kept, { recursive: true });
  writeFileSync(join(kept, 'chat.md'), seen.chat.join('\n\n---\n\n'));
  writeFileSync(
    join(kept, 'session.jsonl'),
    claude.events.map(event => JSON.stringify(event)).join('\n'),
  );
  for (const { number } of threads) {
    writeFileSync(
      join(kept, `P${number}.md`),
      execFileSync(join(COMMAND, 'pigeon'), ['show', `P${number}`], {
        env: environment(home),
      }),
    );
    const media = join(home, 'questions', number, 'media');
    if (existsSync(media))
      for (const file of readdirSync(media))
        copyFileSync(join(media, file), join(kept, `P${number}-${file}`));
  }
  rmSync(place, { recursive: true });
  return {
    name: one.name,
    checks: Object.keys(one.checks).length,
    missed,
    cost: costOf(claude.events),
    seconds: (Date.now() - start) / 1000,
  };
}

async function runStart({ says, starts }: { says: string; starts: boolean }) {
  const folder = mkdtempSync(join(tmpdir(), 'pigeon-skill-'));
  const begin = Date.now();
  const claude = session(folder, join(folder, 'home'), [
    '--max-turns',
    '3',
    '--allowedTools',
    'Read',
  ]);
  claude.say(says);
  const started = () =>
    uses(claude.events).some(
      ({ name, input }) =>
        name === 'Skill' && String(input.skill).includes('pigeon'),
    );
  while (
    claude.turns() === 0 &&
    !started() &&
    !claude.over() &&
    Date.now() - begin < 90_000
  )
    await wait(300);
  const right = started() === starts;
  await claude.end();
  rmSync(folder, { recursive: true });
  return {
    name: `starts: ${says.slice(0, 60)}…`,
    checks: 1,
    missed: right
      ? []
      : [starts ? 'should start' : 'should stay out of the way'],
    cost: costOf(claude.events),
    seconds: (Date.now() - begin) / 1000,
  };
}

/** Each result has the sum so far. */
const costOf = (events: Event[]) =>
  Math.max(0, ...events.map(({ total_cost_usd }) => total_cost_usd ?? 0));

const unknown = only.filter(
  name => name !== 'starts' && !cases.some(one => one.name === name),
);
if (unknown.length > 0)
  throw new Error(
    `No such case: ${unknown.join(', ')}. There are: ${cases.map(({ name }) => name).join(', ')}, starts`,
  );
if (!existsSync(join(COMMAND, 'pigeon')))
  throw new Error('Build the command first: cargo build -p pigeon-cli');
rmSync(RESULTS, { recursive: true, force: true });

const wanted = (name: string) => only.length === 0 || only.includes(name);
const rounds = Array.from({ length: Number(options.runs) }, (_, i) => i + 1);
const jobs = rounds.flatMap(round => [
  ...cases
    .filter(({ name }) => wanted(name))
    .map(one => () => runCase(one, round)),
  // Without the skill there is nothing that could start.
  ...(wanted('starts') && !options.without
    ? starts.map(one => () => runStart(one))
    : []),
]);

let [passed, total, cost] = [0, 0, 0];
await Promise.all(
  Array.from({ length: AT_ONCE }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { name, checks, missed, cost: paid, seconds } = await job();
      [passed, total, cost] = [
        passed + Math.max(0, checks - missed.length),
        total + checks,
        cost + paid,
      ];
      console.log(
        `${missed.length === 0 ? '✓' : '✗'} ${name} (${checks - missed.length}/${checks}, ${Math.round(seconds)} s)${missed.map(name => `\n    ✗ ${name}`).join('')}`,
      );
    }
  }),
);
console.log(
  `\n${passed} of ${total} checks passed. About $${cost.toFixed(2)} of usage. What was asked and said: test-results/skill`,
);
process.exitCode = passed === total ? 0 : 1;
