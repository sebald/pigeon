import { useState } from 'react';

import preview from '../../.storybook/preview';
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FieldTitle,
} from '../../src/components/ui/field';
import { Switch } from '../../src/components/ui/switch';

const meta = preview.meta({
  title: 'Components/Input/Field',
  component: Field,
});

const INPUT = 'min-h-9 rounded-field bg-muted px-3 text-foreground';

function Play() {
  const [on, setOn] = useState(true);
  return (
    <div className="max-w-xl bg-background p-6">
      <FieldSet>
        <FieldLegend>A new picture book</FieldLegend>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="book-title">Title</FieldLabel>
            <input
              id="book-title"
              className={INPUT}
              aria-describedby="book-title-about"
              defaultValue="Pip and the snow"
            />
            <FieldDescription id="book-title-about">
              It stands on the cover
            </FieldDescription>
          </Field>
          <Field data-invalid>
            <FieldLabel htmlFor="pages">Pages</FieldLabel>
            <input
              id="pages"
              className={INPUT}
              aria-invalid
              aria-describedby="pages-error"
              defaultValue="0"
            />
            <FieldError
              id="pages-error"
              errors={[{ message: 'A book needs at least one page' }]}
            />
          </Field>
          <FieldSeparator>Later</FieldSeparator>
          <Field orientation="horizontal">
            <FieldContent>
              <FieldTitle id="print">Print it</FieldTitle>
              <FieldDescription id="print-about">
                As soon as all pictures are there
              </FieldDescription>
            </FieldContent>
            <Switch
              checked={on}
              onChange={setOn}
              aria-labelledby="print"
              aria-describedby="print-about"
            />
          </Field>
        </FieldGroup>
      </FieldSet>
    </div>
  );
}

export const Default = meta.story({ name: 'Field', render: () => <Play /> });
