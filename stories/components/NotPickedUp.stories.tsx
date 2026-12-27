import preview from "../../.storybook/preview";
import { NotPickedUp } from "../../src/components/NotPickedUp";
import { Alone, usePigeon } from "../Playground";

const meta = preview.meta({ title: "Question/Not picked up", component: NotPickedUp });

function Play() {
  return <NotPickedUp thread={usePigeon().state.inbox!.notPickedUp[0]!} />;
}
/** Answered, but the session was closed before it got the answer. */
export const Default = meta.story({ render: () => <Alone scene="not-picked-up"><div className="pt-8"><Play /></div></Alone> });
