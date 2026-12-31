import { describe, expect, test } from 'vitest';

import type { Mac } from '../../src/bridge';
import {
  antigravityWords,
  choicesOf,
  codexWords,
  connectionWords,
  leftWords,
  skillsWords,
  updateWords,
} from '../../src/settings-copy';

const baseMac: Mac = {
  openAtLogin: false,
  loginBlocked: false,
  notificationsBlocked: false,
  command: 'missing',
  skillLink: 'missing',
  codexLink: 'missing',
  codexAsk: false,
  antigravityLink: 'missing',
  pigeonHome: '/Users/pip/.pigeon',
  skills: { state: 'missing' },
  ours: { command: false, skill: false, codex: false, antigravity: false },
};

describe('choicesOf', () => {
  test('inserts a custom user value in sorted order with null last', () => {
    const res = choicesOf([7, 14, 30, null], 21, value => ({
      value,
      label: value === null ? 'Never' : `${value} days`,
    }));
    expect(res.map(c => c.value)).toEqual([7, 14, 21, 30, null]);
  });

  test('does not duplicate offered values', () => {
    const res = choicesOf([5, 10, 20, 30], 10, value => ({
      value,
      label: `${value} s`,
    }));
    expect(res.map(c => c.value)).toEqual([5, 10, 20, 30]);
  });
});

describe('updateWords', () => {
  test('describes every updater state', () => {
    expect(updateWords({ version: '0.6.0', state: 'off' })).toContain(
      "can't update",
    );
    expect(updateWords({ version: '0.6.0', state: 'quiet' })).toContain(
      'look right now',
    );
    expect(updateWords({ version: '0.6.0', state: 'looking' })).toContain(
      'Looking',
    );
    expect(updateWords({ version: '0.6.0', state: 'latest' })).toContain(
      'newest',
    );
    expect(
      updateWords({ version: '0.6.0', state: 'ready', next: '0.7.0' }),
    ).toBe('Version 0.7.0 is ready. It comes with a restart');
    expect(
      updateWords({ version: '0.6.0', state: 'failed', problem: 'Offline' }),
    ).toBe('Offline');
  });
});

describe('connectionWords & leftWords', () => {
  test('reports errors first and describes ready/missing/other states', () => {
    expect(connectionWords(baseMac, 'denied')).toBe("That didn't work: denied");
    expect(connectionWords(baseMac, null)).toContain('~/.claude/skills');
    expect(connectionWords({ ...baseMac, command: 'other' }, null)).toContain(
      'pigeon-before',
    );
    expect(
      connectionWords(
        { ...baseMac, command: 'linked', skillLink: 'linked' },
        null,
      ),
    ).toContain('a link in ~/.claude/skills');
    expect(
      connectionWords(
        { ...baseMac, command: 'linked', skillLink: 'installed' },
        null,
      ),
    ).toContain('the plugin in Claude Code');
    expect(connectionWords({ ...baseMac, command: 'linked' }, null)).toBe(
      'The skill in ~/.claude/skills is missing',
    );
    expect(connectionWords({ ...baseMac, skillLink: 'linked' }, null)).toBe(
      'The command in ~/.local/bin is missing',
    );
    expect(
      connectionWords(
        { ...baseMac, command: 'other', skillLink: 'linked' },
        null,
      ),
    ).toBe(
      'The command in ~/.local/bin is missing. Your own pigeon there is kept as pigeon-before',
    );
    expect(connectionWords({ ...baseMac, command: 'homeless' }, null)).toBe(
      'Move Pigeon into your Applications folder first',
    );
    expect(connectionWords({ ...baseMac, command: 'off' }, null)).toContain(
      "can't connect",
    );
    expect(leftWords({ ...baseMac, skillLink: 'linked' })).toContain(
      'still there',
    );
    expect(leftWords({ ...baseMac, skillLink: 'other' })).toContain(
      'still there',
    );
    expect(leftWords(baseMac)).toContain('Disconnected');
  });
});

describe('codexWords & skillsWords', () => {
  test('describes codex conflict, ready, and plugin skill states', () => {
    expect(codexWords(baseMac, 'disk full')).toBe('disk full');
    expect(codexWords({ ...baseMac, codexLink: 'other' }, null)).toContain(
      'already exists',
    );
    expect(
      codexWords({ ...baseMac, command: 'linked', codexLink: 'linked' }, null),
    ).toBe('The command and skill are linked');
    expect(codexWords(baseMac, null)).toBe(
      'Links ~/.local/bin/pigeon and ~/.agents/skills/pigeon',
    );
    // Without a place of its own Pigeon can't link anything, whatever else is in the way.
    expect(
      codexWords({ ...baseMac, command: 'homeless', codexLink: 'other' }, null),
    ).toBe('Move Pigeon into your Applications folder first');
    expect(codexWords({ ...baseMac, command: 'other' }, null)).toContain(
      'pigeon-before',
    );
    expect(skillsWords({ state: 'missing' })).toBe('Not installed');
    expect(skillsWords({ state: 'unknown' })).toContain("Can't tell");
    expect(skillsWords({ state: 'latest', version: '1.0.0' })).toBe(
      'Version 1.0.0, up to date',
    );
    expect(
      skillsWords({ state: 'old', version: '1.0.0', next: '1.1.0', id: 'p' }),
    ).toBe('Version 1.0.0. 1.1.0 is out');
  });

  test('describes antigravity conflict, ready, off, homeless, and default states', () => {
    expect(antigravityWords(baseMac, 'disk full')).toBe('disk full');
    expect(antigravityWords({ ...baseMac, command: 'off' }, null)).toContain(
      "can't connect to Antigravity",
    );
    expect(
      antigravityWords({ ...baseMac, antigravityLink: 'other' }, null),
    ).toContain('~/.gemini/config/plugins/pigeon already exists');
    expect(
      antigravityWords(
        { ...baseMac, command: 'linked', antigravityLink: 'linked' },
        null,
      ),
    ).toBe('The command and plugin are linked');
    expect(antigravityWords(baseMac, null)).toBe(
      'Links ~/.local/bin/pigeon and ~/.gemini/config/plugins/pigeon',
    );
    expect(
      antigravityWords(
        { ...baseMac, command: 'homeless', antigravityLink: 'other' },
        null,
      ),
    ).toBe('Move Pigeon into your Applications folder first');
    expect(antigravityWords({ ...baseMac, command: 'other' }, null)).toContain(
      'pigeon-before',
    );
  });
});
