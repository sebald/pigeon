import { useState } from 'react';

import preview from '../../.storybook/preview';
import { AppearanceIcon } from '../../src/components/Icons';
import {
  SettingsButton,
  SettingsGroup,
  SettingsRow,
  SettingsSegmented,
  SettingsSwitch,
  SettingsWords,
} from '../../src/components/SettingsRow';

const meta = preview.meta({
  title: 'Components/Input/SettingsRow',
  component: SettingsRow,
});

function Play() {
  const [theme, setTheme] = useState<'system' | 'light' | 'dark'>('system');
  const [enabled, setEnabled] = useState(true);
  return (
    <div className="max-w-xl bg-background p-6">
      <SettingsGroup title="Look" icon={AppearanceIcon}>
        <SettingsRow>
          <SettingsWords name="Appearance" about="System follows your Mac" />
          <SettingsSegmented
            value={theme}
            choices={[
              { value: 'system', label: 'System' },
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
            onChange={setTheme}
          />
        </SettingsRow>
        <SettingsRow>
          <SettingsWords
            name="Pictures in the list"
            about="A click anywhere on the row turns it"
          />
          <SettingsSwitch checked={enabled} onChange={setEnabled} />
        </SettingsRow>
        <SettingsRow>
          <SettingsWords
            name="Keyboard shortcuts"
            about="What every key does"
          />
          <SettingsButton onClick={() => {}}>Show all keys</SettingsButton>
        </SettingsRow>
        <SettingsRow>
          <SettingsWords
            name="Send questions to Pigeon automatically"
            about="Without a control nothing answers the pointer"
          />
        </SettingsRow>
      </SettingsGroup>
    </div>
  );
}

export const Default = meta.story({
  name: 'SettingsRow',
  render: () => <Play />,
});
