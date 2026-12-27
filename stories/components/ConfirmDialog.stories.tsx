import preview from "../../.storybook/preview";
import { useEffect } from "react";
import { ConfirmDialog } from "../../src/components/ConfirmDialog";
import { Alone, usePigeon } from "../Playground";

const meta = preview.meta({ title: "App/Confirmation", component: ConfirmDialog });

function Play() {
  const { pigeon } = usePigeon();
  useEffect(() => pigeon.dispatch({ type: "show", view: { kind: "confirm", option: "yes" } }), [pigeon]);
  return <ConfirmDialog />;
}
/** Press ⌘ Return without ⇧ to see what it says. */
export const Default = meta.story({ render: () => <Alone scene="pull-request" open={41}><Play /></Alone> });
