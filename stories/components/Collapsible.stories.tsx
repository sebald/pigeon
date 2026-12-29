import preview from '../../.storybook/preview';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '../../src/components/ui/collapsible';

const meta = preview.meta({
  title: 'Components/Containers/Collapsible',
  component: Collapsible,
});

export const Default = meta.story({
  name: 'Collapsible',
  render: () => (
    <Collapsible className="p-8">
      <CollapsibleTrigger>More</CollapsibleTrigger>
      <CollapsibleContent>
        <p className="px-2.5 pt-1">What most people don&apos;t need to read.</p>
      </CollapsibleContent>
    </Collapsible>
  ),
});
