import preview from '../../.storybook/preview';
import { FieldHints, Hints } from '../../src/components/Hints';
import { Alone } from '../Playground';

const meta = preview.meta({
  title: 'Components/Content/Hints',
  component: Hints,
});

/** The keys one needs most, at the bottom of a question. */
export const All = meta.story({
  name: 'Hints',
  render: () => (
    <Alone scene="inbox">
      <div className="grid gap-4 p-8">
        <Hints />
        <FieldHints empty />
      </div>
    </Alone>
  ),
});
