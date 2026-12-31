import preview from '../../.storybook/preview';
import { InformationIcon } from '../../src/components/Icons';
import {
  Alert,
  AlertDescription,
  AlertTitle,
  alertVariants,
} from '../../src/components/ui/alert';
import { getSchema } from '../../src/lib/utils';

const meta = preview.meta({
  title: 'Components/Content/Alert',
  component: Alert,
  argTypes: {
    variant: {
      control: 'inline-radio',
      options: [...getSchema(alertVariants).variant.values],
    },
  },
});

export const Variants = meta.story({
  name: 'Alert',
  render: () => (
    <div className="grid max-w-md gap-3 bg-background p-6">
      {getSchema(alertVariants).variant.values.map(variant => (
        <Alert key={variant} variant={variant}>
          <InformationIcon className="size-5" />
          <AlertTitle className="capitalize">{variant}</AlertTitle>
          <AlertDescription>
            Semantic callout surface for {variant}.
          </AlertDescription>
        </Alert>
      ))}
    </div>
  ),
});
