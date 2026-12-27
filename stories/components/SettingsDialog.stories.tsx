import preview from "../../.storybook/preview";
import { useEffect } from "react";
import { SettingsDialog } from "../../src/components/SettingsDialog";
import { Alone, usePigeon } from "../Playground";

const meta = preview.meta({ title: "Dialogs and toasts/Settings", component: SettingsDialog });

function Play() {
  const { pigeon } = usePigeon();
  useEffect(() => pigeon.dispatch({ type: "show", view: { kind: "settings" } }), [pigeon]);
  return <SettingsDialog />;
}
/** Everything applies at once. */
export const Default = meta.story({ name: "Settings", render: () => <Alone scene="inbox"><Play /></Alone> });
