import type { Assistant, Mac, SkillLink } from './bridge';

/** The two things a session needs: the command and the skill. `wrong`: only the user can make room for it. */
export type Need = 'there' | 'missing' | 'wrong';
export type Connection = {
  /** `off`: this copy can't, then nothing is offered. `homeless`: the app has to be moved first. */
  state: 'off' | 'homeless' | 'none' | 'half' | 'ready';
  command: Need;
  skill: Need;
};

const ASSISTANTS: Assistant[] = ['claude', 'codex', 'antigravity'];

export function skillLinkOf(mac: Mac, assistant: Assistant): SkillLink {
  if (assistant === 'codex') return mac.codexLink;
  if (assistant === 'antigravity') return mac.antigravityLink;
  return mac.skillLink;
}

export function connectionOf(
  mac: Mac,
  assistant: Assistant = 'claude',
): Connection {
  const { command } = mac;
  const skillLink = skillLinkOf(mac, assistant);
  const needs: Pick<Connection, 'command' | 'skill'> = {
    // One of the user's with that name is put aside, what it does nobody knows.
    command: command === 'linked' ? 'there' : 'missing',
    skill:
      skillLink === 'linked' || skillLink === 'installed'
        ? 'there'
        : skillLink === 'other' || skillLink === 'turnedOff'
          ? 'wrong'
          : 'missing',
  };
  const there = [needs.command, needs.skill].filter(
    need => need === 'there',
  ).length;
  if (there === 2) return { ...needs, state: 'ready' };
  if (command === 'off' || skillLink === 'off')
    return { ...needs, state: 'off' };
  if (command === 'homeless' || skillLink === 'homeless')
    return { ...needs, state: 'homeless' };
  return { ...needs, state: there === 1 ? 'half' : 'none' };
}

export const isReady = (mac: Mac | null, assistant: Assistant = 'claude') =>
  mac !== null && connectionOf(mac, assistant).state === 'ready';

export const codexReady = (mac: Mac) => isReady(mac, 'codex');

export const antigravityReady = (mac: Mac) => isReady(mac, 'antigravity');

export const anyReady = (mac: Mac | null) =>
  mac !== null && ASSISTANTS.some(assistant => isReady(mac, assistant));

export const anyAvailable = (mac: Mac | null) =>
  mac !== null &&
  ASSISTANTS.some(assistant => connectionOf(mac, assistant).state !== 'off');

/** Whether another assistant besides `except` still relies on `~/.local/bin/pigeon`. */
export const usesCommand = (mac: Mac, except: Assistant) =>
  ASSISTANTS.some(
    assistant =>
      assistant !== except &&
      ['linked', 'installed', 'moved'].includes(skillLinkOf(mac, assistant)),
  );
