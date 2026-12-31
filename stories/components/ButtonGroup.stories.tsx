import preview from '../../.storybook/preview';
import { Button } from '../../src/components/ui/button';
import { ButtonGroup } from '../../src/components/ui/button-group';

const meta = preview.meta({
  title: 'Components/Actions/ButtonGroup',
  component: ButtonGroup,
});

export const Default = meta.story({
  name: 'ButtonGroup',
  render: () => (
    <div className="p-8">
      <ButtonGroup aria-label="Zoom">
        <Button variant="ghost" size="bar">
          −
        </Button>
        <output className="min-w-[4.5rem] text-center font-semibold">
          100%
        </output>
        <Button variant="ghost" size="bar">
          +
        </Button>
        <Button variant="ghost" size="bar">
          Fit
        </Button>
      </ButtonGroup>
    </div>
  ),
});
