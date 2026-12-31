import preview from '../../.storybook/preview';
import { AnsweredOptionList } from '../../src/components/AnsweredOptionList';
import type { Option } from '../../src/types.gen';

const meta = preview.meta({
  title: 'Components/Content/AnsweredOptionList',
  component: AnsweredOptionList,
});

const sample: Option[] = [
  {
    id: 'A',
    button: 'Keep the flat header',
    caption: null,
    explanation: 'Matches the rest of the window.',
    media: null,
    text: null,
    confirm: null,
  },
  {
    id: 'B',
    button: 'Add a subtle border',
    caption: null,
    explanation: 'Separates the bar from the list.',
    media: null,
    text: null,
    confirm: null,
  },
];

export const Default = meta.story({
  name: 'AnsweredOptionList',
  render: () => (
    <div className="grid gap-6 p-8">
      <AnsweredOptionList options={sample} taken={['A']} />
      <AnsweredOptionList options={sample} taken={['B']} density="compact" />
    </div>
  ),
});
