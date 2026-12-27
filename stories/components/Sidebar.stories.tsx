import { useEffect } from "react";
import preview from "../../.storybook/preview";
import { Sidebar } from "../../src/components/Sidebar";
import { Actions, Alone, Do, usePigeon } from "../Playground";
import type { Scene } from "../../src/demo";
import type { Filter } from "../../src/state";

const meta = preview.meta({ title: "The list/Whole list", component: Sidebar });

const List = ({ scene }: { scene: Scene }) => <Alone scene={scene}><div className="h-dvh w-(--list-width) *:h-full"><Sidebar /></div></Alone>;

/** Hold ⌘ to see the numbers. */
export const Inbox = meta.story({ render: () => <List scene="inbox" /> });
/** An icon for each kind of question. */
export const EveryKind = meta.story({ name: "Every kind", render: () => <List scene="kinds" /> });
export const ManyQuestions = meta.story({ name: "Many questions", render: () => <List scene="many" /> });
/** By day, with what was answered. */
export const Answered = meta.story({ render: () => <List scene="answered" /> });
export const NotPickedUp = meta.story({ name: "Not picked up", render: () => <List scene="not-picked-up" /> });
/** Blank: the main window says that nobody is waiting. */
export const Empty = meta.story({ render: () => <List scene="empty" /> });

function EmptyList({ of }: { of: Filter }) {
  const { pigeon } = usePigeon();
  useEffect(() => pigeon.dispatch({ type: "filter", to: of }), [pigeon, of]);
  return <div className="h-dvh w-(--list-width) *:h-full"><Sidebar /></div>;
}
export const NothingAnswered = meta.story({ name: "Nothing answered yet", render: () => <Alone scene="empty"><EmptyList of="answered" /></Alone> });
export const AllPickedUp = meta.story({ name: "All picked up", render: () => <Alone scene="empty"><EmptyList of="notPickedUp" /></Alone> });

function ListPlay({ arrive, withdraw }: { arrive: (blocked?: boolean) => void; withdraw: (number: number) => void }) {
  const { state } = usePigeon();
  const waiting = state.inbox!.waiting;
  const newest = waiting.map(({ number }) => number).filter((number) => number >= 99).sort().at(-1);
  return (
    <div className="flex h-dvh">
      <div className="h-full w-(--list-width) [&>nav]:h-full"><Sidebar /></div>
      <Actions className="content-center justify-center p-10">
        <Do onClick={() => arrive()}>New at the end</Do>
        <Do onClick={() => arrive(true)}>New and blocked, on top</Do>
        {newest && <Do onClick={() => withdraw(newest)}>Take the newest away</Do>}
        <Do onClick={() => waiting[1] && withdraw(waiting[1].number)}>Take the second one away</Do>
      </Actions>
    </div>
  );
}
/** Rows glide in from the right, and the gap closes when one leaves. */
export const InMotion = meta.story({ name: "In motion", render: () => <Alone scene="inbox">{(hooks) => <ListPlay arrive={hooks.arrive} withdraw={hooks.withdraw} />}</Alone> });
