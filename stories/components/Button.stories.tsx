import type { ReactNode } from 'react';

import preview from '../../.storybook/preview';
import { CloseIcon, ExpandIcon, MoreIcon } from '../../src/components/Icons';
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
      <Button variant="ghost" size="bar" aria-pressed>
        A
      </Button>
      <Button variant="ghost" size="bar" aria-pressed={false}>
        B
      </Button>
      <Button variant="ghost" size="bar">
        Fit
      </Button>
    </div>
  ),
});
export const WithAKey = meta.story({
  name: 'With a key',
  args: { keys: ['⌘', '↵'] },
});

const LONG = 'None of them, please start over with something quieter';
/** Every size, with and without a key. The room left and right of what one sees is always the same, also where the words wrap. */
export const Sizes = meta.story({
  render: () => (
    <div className="grid w-[22rem] max-w-full justify-items-start gap-3 p-6">
      <Button>Not yet</Button>
      <Button keys={['X']}>Not yet</Button>
      <Button variant="default" keys={['⌘', '↵']}>
        Use B
      </Button>
      <Button
        before={<MoreIcon className="size-3.5 rotate-180" />}
        keys={['Esc']}
      >
        Back to the open question
      </Button>
      <Button>{LONG}</Button>
      <Button keys={['X']}>{LONG}</Button>
      <Button variant="default" keys={['⌘', '↵']}>
        {LONG}
      </Button>
      <Button size="compact">Restart to update</Button>
      <Button size="compact" before={<ExpandIcon />} keys={['Space']}>
        Open picture
      </Button>
      <Button size="icon" aria-label="Close">
        <CloseIcon className="size-5" />
      </Button>
      <div className="flex rounded-button bg-secondary p-[3px]">
        <Button variant="ghost" size="bar">
          Fit
        </Button>
        <Button variant="ghost" size="bar" keys={['P']}>
          Pause
        </Button>
        <Button variant="ghost" size="key" keys={['↑']} aria-label="Move up" />
      </div>
    </div>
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
          <Button variant="default" keys={['⌘', '↵']}>
            Use B
          </Button>
          <Button keys={['T']}>Keep today&apos;s</Button>
          <Button variant="ghost" size="bar">
            Fit
          </Button>
        </div>
        <Unsent>
          <Options />
        </Unsent>
      </div>
    </Alone>
  ),
});
