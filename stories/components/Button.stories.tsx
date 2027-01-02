import { useState, type ReactNode } from 'react';

import preview from '../../.storybook/preview';
import { CloseIcon, ExpandIcon, MoreIcon } from '../../src/components/Icons';
import { ChoiceRows } from '../../src/components/Rows';
import { Button, buttonVariants } from '../../src/components/ui/button';
import { PigeonContext } from '../../src/context';
import { getSchema } from '../../src/lib/utils';
import { Actions, Alone, Do, usePigeon, useThread } from '../Playground';

const meta = preview.meta({
  title: 'Components/Actions/Button',
  component: Button,
  args: { children: 'Use B', variant: 'secondary' },
  argTypes: {
    variant: {
      control: 'inline-radio',
      options: [...getSchema(buttonVariants).variant.values],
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

/** What the session recommends, or the button that goes ahead. At most one per question, dialog or page. */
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
      <Button size="compact">Open in full size</Button>
      <Button size="xs">Show in Answered</Button>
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
function Glides() {
  const [on, setOn] = useState(true);
  return (
    <div className="grid justify-items-start gap-3 p-6">
      <div data-note className="rounded-button bg-muted px-4 py-2">
        <input
          aria-label="Your note"
          placeholder="Click here, and away"
          className="outline-none placeholder:text-muted-foreground placeholder:opacity-100"
        />
      </div>
      <Button
        size="compact"
        before={<ExpandIcon />}
        keys={['Space']}
        otherwise={['⌘', 'Y']}
      >
        Open 3 pictures
      </Button>
      <Button keys={['⌘', 'Z']} where={['question']}>
        Undo
      </Button>
      <Button
        size="tight"
        keys={on ? ['⌘', '↵'] : []}
        after={<MoreIcon className="size-4 rotate-90" />}
      >
        All answers
      </Button>
      <Actions>
        <Do onClick={() => setOn(!on)}>
          {on ? 'Take the key of the last one' : 'Give it back'}
        </Do>
      </Actions>
    </div>
  );
}
/** The key comes, goes or becomes another one, and the button glides to its other width: 200 ms wider, 110 ms narrower. With "Reduce motion" at once. */
export const KeyThatComesAndGoes = meta.story({
  name: 'A key that comes and goes',
  render: () => <Glides />,
});
export const Disabled = meta.story({
  args: { disabled: true, children: 'Send' },
});

function Options() {
  const thread = useThread(71);
  return (
    thread && (
      <ChoiceRows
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
