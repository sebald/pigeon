import preview from "../../.storybook/preview";
import { Filter, PANEL } from "../../src/components/Filter";
import { useState } from "react";
import { TrayIcon } from "../../src/components/Tray";
import { Alone } from "../Playground";

const meta = preview.meta({ title: "The list/Three lists", component: Filter });

/** The name comes with the pointer and stays with the shown one. ⌘0 goes on, arrows too. */
export const All = meta.story({
  name: "Three lists",
  render: () => (
    <Alone scene="answered">
      <div className="w-(--list-width) bg-muted p-3"><div id={PANEL} role="tabpanel" /><Filter /></div>
    </Alone>
  ),
});

function Trays() {
  const [full, setFull] = useState(false);
  return (
    <div className="grid justify-items-center gap-6 p-10">
      <div className="flex items-end gap-8"><TrayIcon full={full} className="size-32" /><TrayIcon full={full} className="size-[1.1875rem]" /></div>
      <button type="button" className="rounded-button bg-secondary px-4 py-2 font-semibold" onClick={() => setFull(!full)}>
        {full ? "Answer the last question" : "A question arrives"}
      </button>
    </div>
  );
}

/** The inbox's icon: empty, or with paper in it. */
export const Tray = meta.story({ name: "The tray fills", render: () => <Trays /> });
