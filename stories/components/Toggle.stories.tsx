import { useState } from 'react';

import preview from '../../.storybook/preview';
import { SoundIcon, SoundOffIcon } from '../../src/components/Icons';
import { ButtonGroup } from '../../src/components/ui/button-group';
import { Toggle } from '../../src/components/ui/toggle';

const meta = preview.meta({
  title: 'Components/Actions/Toggle',
  component: Toggle,
});

function Play() {
  const [shot, setShot] = useState(0);
  const [sound, setSound] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-4 p-8">
      <ButtonGroup aria-label="Pictures">
        <Toggle
          variant="ghost-recommend"
          pressed={shot === 0}
          onPressedChange={() => setShot(0)}
        >
          A
        </Toggle>
        <Toggle pressed={shot === 1} onPressedChange={() => setShot(1)}>
          B
        </Toggle>
      </ButtonGroup>
      <ButtonGroup aria-label="Video">
        <Toggle
          before={sound ? <SoundIcon /> : <SoundOffIcon />}
          pressed={sound}
          onPressedChange={setSound}
        >
          Sound
        </Toggle>
      </ButtonGroup>
    </div>
  );
}

export const Default = meta.story({ name: 'Toggle', render: () => <Play /> });
