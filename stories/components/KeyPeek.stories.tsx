import preview from "../../.storybook/preview";
import { useEffect } from "react";
import { KeyPeek } from "../../src/components/KeyPeek";
import { Alone, usePigeon } from "../Playground";

const meta = preview.meta({ title: "Dialogs and toasts/All keys while held", component: KeyPeek });

function Play() {
  const { pigeon } = usePigeon();
  useEffect(() => pigeon.dispatch({ type: "peek", on: true }), [pigeon]);
  return <KeyPeek />;
}
/** In the app: hold ⌘ for a bit less than a second. */
export const Default = meta.story({ name: "All keys while held", render: () => <Alone scene="inbox"><Play /></Alone> });
