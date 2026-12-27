import preview from "../../.storybook/preview";
import { Filter, PANEL } from "../../src/components/Filter";
import { useState } from "react";
import { HourglassIcon } from "../../src/components/Hourglass";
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

function Filling({ of: Icon, more, last }: { of: typeof TrayIcon; more: string; last: string }) {
  const [count, setCount] = useState(0);
  const button = "rounded-button bg-secondary px-4 py-2 font-semibold";
  return (
    <div className="grid justify-items-center gap-6 p-10">
      <div className="flex items-end gap-8"><Icon count={count} className="size-32" /><Icon count={count} className="size-[1.1875rem]" /></div>
      <p>{count}</p>
      <div className="flex gap-2">
        <button type="button" className={button} onClick={() => setCount(count + 1)}>{more}</button>
        <button type="button" className={button} onClick={() => setCount(0)}>{last}</button>
      </div>
    </div>
  );
}

/** The inbox's icon: empty, or with paper in it. */
export const Tray = meta.story({ name: "The tray fills", render: () => <Filling of={TrayIcon} more="A question arrives" last="Answer them all" /> });

/** It turns once for every answer that is added, when you point at it, and when you come back to the window (at most every 3 minutes). */
export const Hourglass = meta.story({ name: "The hourglass turns", render: () => <Filling of={HourglassIcon} more="An answer isn't picked up" last="All picked up" /> });
