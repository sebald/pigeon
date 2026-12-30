import preview from '../../.storybook/preview';
import { Badge, badgeVariants } from '../../src/components/ui/badge';
import { getSchema } from '../../src/lib/utils';

const meta = preview.meta({
  title: 'Components/Content/Badge',
  component: Badge,
  argTypes: {
    variant: {
      control: 'inline-radio',
      options: [...getSchema(badgeVariants).variant.values],
    },
    size: {
      control: 'inline-radio',
      options: [...getSchema(badgeVariants).size.values],
    },
  },
});

export const All = meta.story({
  name: 'Badge',
  render: () => (
    <div className="flex flex-wrap items-center gap-2 bg-muted p-8">
      <Badge variant="blocked">Blocked</Badge>
      <Badge variant="neutral">Updated</Badge>
      <Badge variant="surface">Updated</Badge>
      <Badge variant="recommend" size="md">
        Recommended
      </Badge>
      <Badge variant="recommend-solid" size="md">
        Recommended
      </Badge>
    </div>
  ),
});
