import preview from '../../.storybook/preview';
import { Key } from '../../src/components/Key';

const meta = preview.meta({ title: 'Components/Content/Key', component: Key });

/** Always as high as the small text beside it. Keys that are pressed together share one cap. */
export const All = meta.story({
  name: 'Key',
  render: () => (
    <p className="flex flex-wrap items-center gap-2 p-8 text-small text-muted-foreground">
      now
      {[
        ['A'],
        ['T'],
        ['?'],
        ['⌘', '1'],
        ['⌘', '↵'],
        ['⌘', 'Z'],
        ['⌘', '⇧', '↵'],
        ['↑'],
        ['↓'],
        ['←'],
        ['→'],
        ['Esc'],
        ['Space'],
      ].map(caps => (
        <Key key={caps.join()} caps={caps} />
      ))}
      25 min
    </p>
  ),
});
