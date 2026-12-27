import preview from "../../.storybook/preview";
import { useEffect } from "react";
import { FullSize } from "../../src/components/FullSize";
import { Alone, usePigeon } from "../Playground";

const meta = preview.meta({ title: "Dialogs and toasts/Full size", component: FullSize });

function Play() {
  const { pigeon } = usePigeon();
  useEffect(() => pigeon.dispatch({ type: "show", view: { kind: "full", shot: 1, from: "question" } }), [pigeon]);
  return <FullSize ref={null} />;
}
/** Arrows change the picture and keep the zoom. */
export const Default = meta.story({ name: "Full size", render: () => <Alone scene="wide" open={40}><Play /></Alone> });
