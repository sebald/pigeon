import type { ReactNode } from 'react';

import preview from '../../.storybook/preview';
import { Key } from '../../src/components/Key';
import { Rows } from '../../src/components/Rows';
import { Button } from '../../src/components/ui/button';
import { PigeonContext } from '../../src/context';
import { Alone, usePigeon, useThread } from '../Playground';

const meta = preview.meta({
  title: 'Components/Actions/Button',
  component: Button,
  args: { children: 'Use B', variant: 'secondary' },
  argTypes: {
    variant: {
      control: 'inline-radio',
      options: ['default', 'secondary', 'ghost'],
    },
  },
  decorators: [
    Story => (
      <div className="grid min-h-dvh place-items-center bg-background">
        <Story />
      </div>
    ),
  ],
});

/** For what the session recommends, at most one per question. */
export const Recommended = meta.story({ args: { variant: 'default' } });
export const Plain = meta.story({});
/** Only inside a group, like the zoom in full size. */
export const Ghost = meta.story({
  render: () => (
    <div className="flex rounded-button bg-secondary p-[3px]">
      <Button variant="ghost" aria-pressed>
        A
      </Button>
      <Button variant="ghost" aria-pressed={false}>
        B
      </Button>
      <Button variant="ghost">Fit</Button>
    </div>
  ),
});
export const WithAKey = meta.story({
  name: 'With a key',
  render: args => (
    <Button {...args}>
      Use B <Key caps={['⌘', '↵']} />
    </Button>
  ),
});
export const Disabled = meta.story({
  args: { disabled: true, children: 'Send' },
});

function Options() {
  const thread = useThread(71);
  return (
    thread && (
      <Rows
        label={thread.question.title}
        options={thread.question.options}
        recommended="A"
        meant={null}
      />
    )
  );
}
/** Here they only go down, nothing is sent. */
function Unsent({ children }: { children: ReactNode }) {
  const context = usePigeon();
  return (
    <PigeonContext
      value={{ ...context, pigeon: { ...context.pigeon, choose() {} } }}
    >
      {children}
    </PigeonContext>
  );
}
/** Hold one down. On the keyboard: Tab to it and hold Space. */
export const InMotion = meta.story({
  name: 'In motion',
  render: () => (
    <Alone scene="kinds" open={71}>
      <div className="grid h-dvh content-center justify-items-center gap-8 p-6">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="default">
            Use B <Key caps={['⌘', '↵']} />
          </Button>
          <Button>
            Keep today&apos;s <Key caps={['T']} />
          </Button>
          <Button variant="ghost">Fit</Button>
        </div>
        <Unsent>
          <Options />
        </Unsent>
      </div>
    </Alone>
  ),
});
