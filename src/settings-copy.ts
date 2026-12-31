import type { Choice } from '@/components/ui/segmented';

import type { Mac, Skills, Update } from './bridge';
import { connectionOf } from './connection';

/** One is always chosen: a number that somebody wrote into the settings file is a choice too, at its place. */
export function choicesOf<Value extends number | null>(
  offered: Value[],
  now: Value,
  choice: (value: Value) => Choice<Value>,
) {
  const all = offered.includes(now)
    ? offered
    : [...offered, now].sort((a, b) => (a ?? Infinity) - (b ?? Infinity));
  return all.map(choice);
}

export function updateWords(update: Update): string {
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

export function codexWords(mac: Mac, problem: string | null): string {
  if (problem) return problem;
  const status = connectionOf(mac, 'codex').state;
  if (status === 'off')
    return "This copy of Pigeon can't connect to Codex sessions";
  if (status === 'homeless')
    return 'Move Pigeon into your Applications folder first';
  if (mac.codexLink === 'other')
    return '~/.agents/skills/pigeon already exists. Pigeon leaves it alone';
  if (status === 'ready') return 'The command and skill are linked';
  return (
    'Links ~/.local/bin/pigeon and ~/.agents/skills/pigeon' +
    (mac.command === 'other'
      ? '. Your own pigeon is kept as pigeon-before'
      : '')
  );
}

export function antigravityWords(mac: Mac, problem: string | null): string {
  if (problem) return problem;
  const status = connectionOf(mac, 'antigravity').state;
  if (status === 'off')
    return "This copy of Pigeon can't connect to Antigravity sessions";
  if (status === 'homeless')
    return 'Move Pigeon into your Applications folder first';
  if (mac.antigravityLink === 'other')
    return '~/.gemini/config/plugins/pigeon already exists. Pigeon leaves it alone';
  if (status === 'ready') return 'The command and plugin are linked';
  return (
    'Links ~/.local/bin/pigeon and ~/.gemini/config/plugins/pigeon' +
    (mac.command === 'other'
      ? '. Your own pigeon is kept as pigeon-before'
      : '')
  );
}

export function connectionWords(mac: Mac, problem: string | null): string {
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
export const leftWords = ({ skillLink }: Mac) =>
  skillLink === 'linked' || skillLink === 'other'
    ? "~/.claude/skills/pigeon is still there. Pigeon can't tell that it made it. If you don't need it, delete it by hand"
    : 'Disconnected. Sessions that wait for an answer still get it';

export function skillsWords(skills: Skills): string {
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
