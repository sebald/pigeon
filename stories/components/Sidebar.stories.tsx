import { useEffect } from 'react';

import preview from '../../.storybook/preview';
import { Sidebar } from '../../src/components/Sidebar';
import type { Scene } from '../../src/demo';
import type { Filter } from '../../src/state';
import { Actions, Alone, Do, usePigeon } from '../Playground';

const meta = preview.meta({
  title: 'Patterns/The inbox/Whole list',
  component: Sidebar,
});

const List = ({ scene }: { scene: Scene }) => (
  <Alone scene={scene}>
    <div className="h-dvh w-(--list-width) *:h-full">
      <Sidebar />
    </div>
  </Alone>
);

/** Hold ⌘ to see the numbers. */
export const Inbox = meta.story({ render: () => <List scene="inbox" /> });
/** An icon for each kind of question. */
export const EveryKind = meta.story({
  name: 'Every kind',
  render: () => <List scene="kinds" />,
});
function WithoutPictures() {
  const { pigeon } = usePigeon();
  useEffect(
    () => void pigeon.changeSettings({ listPictures: false }),
    [pigeon],
  );
  return (
    <div className="h-dvh w-(--list-width) *:h-full">
      <Sidebar />
    </div>
  );
}
/** Turned off in the settings: the words get the room, the dot stands before the sender. */
export const NoPictures = meta.story({
  name: 'Without pictures and icons',
  render: () => (
    <Alone scene="inbox">
      <WithoutPictures />
    </Alone>
  ),
});
export const ManyQuestions = meta.story({
  name: 'Many questions',
  render: () => <List scene="many" />,
});
/** By day, with what was answered. */
export const Answered = meta.story({ render: () => <List scene="answered" /> });
export const NotPickedUp = meta.story({
  name: 'Unclaimed',
  render: () => <List scene="not-picked-up" />,
});
export const Empty = meta.story({
  name: 'No open questions',
  render: () => <List scene="empty" />,
});

function SomeLookedAt() {
  const { pigeon } = usePigeon();
  useEffect(() => {
    for (const number of [40, 39]) {
      pigeon.dispatch({ type: 'select', number, place: 'list' });
      pigeon.dispatch({ type: 'seen' });
    }
    pigeon.dispatch({ type: 'select', number: 42, place: 'list' });
  }, [pigeon]);
  return (
    <div className="h-dvh w-(--list-width) *:h-full">
      <Sidebar />
    </div>
  );
}
/** The dot goes once the user has looked at a question. Two of them were looked at. */
export const NewAndLookedAt = meta.story({
  name: 'New and looked at',
  render: () => (
    <Alone scene="inbox">
      <SomeLookedAt />
    </Alone>
  ),
});

function EmptyList({ of }: { of: Filter }) {
  const { pigeon } = usePigeon();
  useEffect(() => pigeon.dispatch({ type: 'filter', to: of }), [pigeon, of]);
  return (
    <div className="h-dvh w-(--list-width) *:h-full">
      <Sidebar />
    </div>
  );
}
export const NothingAnswered = meta.story({
  name: 'Nothing answered yet',
  render: () => (
    <Alone scene="empty">
      <EmptyList of="answered" />
    </Alone>
  ),
});
export const AllPickedUp = meta.story({
  name: 'All picked up',
  render: () => (
    <Alone scene="empty">
      <EmptyList of="notPickedUp" />
    </Alone>
  ),
});

function ListPlay({
  arrive,
  withdraw,
}: {
  arrive: (blocked?: boolean) => void;
  withdraw: (number: number) => void;
}) {
  const { state } = usePigeon();
  const waiting = state.inbox!.waiting;
  const newest = waiting
    .map(({ number }) => number)
    .filter(number => number >= 99)
    .sort()
    .at(-1);
  return (
    <div className="flex h-dvh">
      <div className="h-full w-(--list-width) [&>nav]:h-full">
        <Sidebar />
      </div>
      <Actions className="content-center justify-center p-10">
        <Do onClick={() => arrive()}>New at the end</Do>
        <Do onClick={() => arrive(true)}>New and blocked, on top</Do>
        {newest && (
          <Do onClick={() => withdraw(newest)}>Take the newest away</Do>
        )}
        <Do onClick={() => waiting[1] && withdraw(waiting[1].number)}>
          Take the second one away
        </Do>
      </Actions>
    </div>
  );
}
/** Rows glide in from the right, and the gap closes when one leaves. */
export const InMotion = meta.story({
  name: 'In motion',
  render: () => (
    <Alone scene="inbox">
      {hooks => <ListPlay arrive={hooks.arrive} withdraw={hooks.withdraw} />}
    </Alone>
  ),
});
