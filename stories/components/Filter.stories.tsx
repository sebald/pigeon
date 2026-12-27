import preview from "../../.storybook/preview";
import { Filter, PANEL } from "../../src/components/Filter";
import { Alone } from "../Playground";

const meta = preview.meta({ title: "App/Filter", component: Filter });

/** The name comes with the pointer and stays with the shown one. ⌘0 goes on, arrows too. */
export const All = meta.story({
  render: () => (
    <Alone scene="answered">
      <div className="w-(--list-width) bg-muted p-3"><div id={PANEL} role="tabpanel" /><Filter /></div>
    </Alone>
  ),
});
