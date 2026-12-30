import preview from '../../.storybook/preview';
import { FieldHints, Hints } from '../../src/components/Hints';
import { SETTINGS } from '../../src/state';

const meta = preview.meta({
  title: 'Components/Content/Hints',
  component: Hints,
});

/** The keys one needs most, at the bottom of a question. */
export const All = meta.story({
  name: 'Hints',
  render: () => (
    <div className="grid gap-4 p-8">
      <Hints settings={SETTINGS} />
      <FieldHints empty />
    </div>
  ),
});
