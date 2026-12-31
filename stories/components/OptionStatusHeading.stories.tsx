import preview from '../../.storybook/preview';
import { OptionStatusHeading } from '../../src/components/OptionStatusHeading';

const meta = preview.meta({
  title: 'Components/Content/OptionStatusHeading',
  component: OptionStatusHeading,
});

export const States = meta.story({
  name: 'OptionStatusHeading',
  render: () => (
    <div className="grid gap-2 p-8">
      <OptionStatusHeading label="A" />
      <OptionStatusHeading label="B" recommended />
      <OptionStatusHeading label="C" chosen />
      <OptionStatusHeading label="As it was" chosen weight="semibold" />
    </div>
  ),
});
