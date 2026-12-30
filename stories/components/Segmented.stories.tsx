import { useState } from 'react';

import preview from '../../.storybook/preview';
import { Key } from '../../src/components/Key';
import { Segmented } from '../../src/components/ui/segmented';

const meta = preview.meta({
  title: 'Components/Input/Segmented',
  component: Segmented,
});

function Play({ keys = false, disabled = false }) {
  const [value, setValue] = useState('a');
  const choices = keys
    ? [
        {
          value: 'a',
          label: <Key caps={['⌘', '↵']} />,
          spoken: 'Command Return',
        },
        { value: 'b', label: <Key caps={['↵']} />, spoken: 'Return' },
      ]
    : [
        { value: 'a', label: 'System' },
        { value: 'b', label: 'Light' },
        { value: 'c', label: 'Dark' },
      ];
  return (
    <div className="grid min-h-dvh place-items-center">
      <p id="name" className="sr-only">
        Appearance
      </p>
      <Segmented
        value={value}
        onChange={setValue}
        disabled={disabled}
        choices={choices}
        aria-labelledby="name"
        aria-describedby="name"
      />
    </div>
  );
}
/** All choices side by side. The arrows change it. */
export const Words = meta.story({ render: () => <Play /> });
export const Keys = meta.story({ render: () => <Play keys /> });
export const Disabled = meta.story({ render: () => <Play disabled /> });
