import { useState } from 'react';

import preview from '../../.storybook/preview';
import { Slider } from '../../src/components/ui/slider';

const meta = preview.meta({
  title: 'Components/Input/Slider',
  component: Slider,
});

function Play() {
  const [value, setValue] = useState(3.2);
  return (
    <div className="flex items-center gap-4 p-8">
      <Slider
        label="Time"
        className="h-[30px] data-horizontal:w-36"
        min={0}
        max={10}
        step={0.1}
        largeStep={1}
        value={value}
        getAriaValueText={v => `${v.toFixed(1)} of 10.0 seconds`}
        onValueChange={setValue}
      />
      <output className="text-small text-muted-foreground tabular-nums">
        {value.toFixed(1)} s
      </output>
    </div>
  );
}

export const Default = meta.story({ name: 'Slider', render: () => <Play /> });
