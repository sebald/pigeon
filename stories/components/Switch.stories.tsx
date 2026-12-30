import { useState } from 'react';

import preview from '../../.storybook/preview';
import { Switch } from '../../src/components/ui/switch';

const meta = preview.meta({
  title: 'Components/Input/Switch',
  component: Switch,
});

function Play({ on, disabled }: { on: boolean; disabled?: boolean }) {
  const [checked, setChecked] = useState(on);
  return (
    <div className="grid min-h-dvh place-items-center">
      <p id="name" className="sr-only">
        Letters
      </p>
      <Switch
        checked={checked}
        onChange={setChecked}
        disabled={disabled}
        aria-labelledby="name"
        aria-describedby="name"
      />
    </div>
  );
}
export const On = meta.story({ render: () => <Play on /> });
export const Off = meta.story({ render: () => <Play on={false} /> });
export const Disabled = meta.story({ render: () => <Play on disabled /> });
