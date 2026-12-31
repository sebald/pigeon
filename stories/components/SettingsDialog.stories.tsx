import { useEffect } from 'react';

import preview from '../../.storybook/preview';
import { SettingsDialog } from '../../src/components/SettingsDialog';
import type { Demo } from '../../src/demo';
import { Alone, usePigeon } from '../Playground';

const meta = preview.meta({
  title: 'Patterns/Messages and dialogs/Settings',
  component: SettingsDialog,
});

function Play() {
  const { pigeon } = usePigeon();
  useEffect(
    () => pigeon.dispatch({ type: 'show', view: { kind: 'settings' } }),
    [pigeon],
  );
  return <SettingsDialog />;
}
/** Under "Claude sessions": Claude isn't connected, or the command and the skills are old. */
function Claude({
  hooks,
  change,
}: {
  hooks: Demo;
  change: Parameters<Demo['changeMac']>[0];
}) {
  useEffect(() => hooks.changeMac(change), [hooks, change]);
  return <Play />;
}
const MISSING = {
  command: 'missing',
  skills: { state: 'missing' },
  skillLink: 'missing',
} as const;
const OLD = {
  command: 'other',
  skills: {
    state: 'old',
    version: '0.1.1',
    next: '0.2.0',
    id: 'pigeon@pigeon',
  },
} as const;
const ANTIGRAVITY = {
  command: 'linked',
  antigravityLink: 'linked',
  pigeonHome: '/Users/pip/.pigeon',
} as const;

function Antigravity({ hooks }: { hooks: Demo }) {
  const { pigeon } = usePigeon();
  useEffect(() => {
    hooks.changeMac(ANTIGRAVITY);
    pigeon.dispatch({
      type: 'settings',
      settings: { ...pigeon.get().settings, antigravityAsk: true },
    });
  }, [hooks, pigeon]);
  return <Play />;
}

/** Everything applies at once. */
export const Default = meta.story({
  name: 'Settings',
  render: () => (
    <Alone scene="inbox">
      <Play />
    </Alone>
  ),
});
export const AntigravityConnected = meta.story({
  name: 'Antigravity is connected',
  render: () => (
    <Alone scene="inbox">{hooks => <Antigravity hooks={hooks} />}</Alone>
  ),
});
export const NothingForClaude = meta.story({
  name: "Claude isn't connected",
  render: () => (
    <Alone scene="inbox">
      {hooks => <Claude hooks={hooks} change={MISSING} />}
    </Alone>
  ),
});
export const OldForClaude = meta.story({
  name: 'Own command, skills old',
  render: () => (
    <Alone scene="inbox">
      {hooks => <Claude hooks={hooks} change={OLD} />}
    </Alone>
  ),
});
