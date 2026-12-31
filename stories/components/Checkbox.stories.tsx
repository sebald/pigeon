import { useState } from 'react';

import preview from '../../.storybook/preview';
import { Checkbox, CheckboxBox } from '../../src/components/ui/checkbox';

const meta = preview.meta({
  title: 'Components/Input/Checkbox',
  component: Checkbox,
});

function Play() {
  const [checked, setChecked] = useState(true);
  return (
    <div className="flex items-center gap-4 p-8">
      <Checkbox
        checked={checked}
        onCheckedChange={setChecked}
        aria-label="Toggle option"
      />
      <CheckboxBox checked={false} />
      <CheckboxBox checked />
    </div>
  );
}

export const Default = meta.story({ name: 'Checkbox', render: () => <Play /> });
