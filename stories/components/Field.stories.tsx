import { useState } from 'react';

import preview from '../../.storybook/preview';
import { AppearanceIcon } from '../../src/components/Icons';
import {
  Field,
  FieldButton,
  FieldContent,
  FieldSegmented,
  FieldSet,
  FieldSwitch,
} from '../../src/components/ui/field';

const meta = preview.meta({
  title: 'Components/Input/Field',
  component: Field,
});

function Play() {
  const [theme, setTheme] = useState<'system' | 'light' | 'dark'>('system');
  const [enabled, setEnabled] = useState(true);
  return (
    <div className="max-w-xl bg-background p-6">
      <FieldSet title="Look" icon={AppearanceIcon}>
        <Field>
          <FieldContent name="Appearance" about="System follows your Mac" />
          <FieldSegmented
            value={theme}
            choices={[
              { value: 'system', label: 'System' },
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
            onChange={setTheme}
          />
        </Field>
        <Field>
          <FieldContent
            name="Pictures in the list"
            about="Clicking anywhere on the row toggles the switch"
          />
          <FieldSwitch checked={enabled} onChange={setEnabled} />
        </Field>
        <Field>
          <FieldContent name="Action row" about="Delegates click to button" />
          <FieldButton onClick={() => {}}>Run action</FieldButton>
        </Field>
      </FieldSet>
    </div>
  );
}

export const Default = meta.story({ name: 'Field', render: () => <Play /> });
