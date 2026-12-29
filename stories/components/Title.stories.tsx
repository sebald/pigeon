import preview from '../../.storybook/preview';
import { Title } from '../../src/components/Title';

const meta = preview.meta({
  title: 'Components/Content/Title',
  component: Title,
  args: { children: 'Which hat should Pip get?' },
});

export const Default = meta.story({
  name: 'Title',
  render: args => (
    <div className="p-8">
      <Title {...args} />
    </div>
  ),
});
