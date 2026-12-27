import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { usePigeon } from "../context";
import { focusTab, tabOf } from "../focus";
import { ariaKeys, caps } from "../keys";
import { createReach } from "../reach";
import { FILTER_NAMES, FILTERS, nextFilter } from "../state";
import { Count } from "./Count";
import { FILTER_ICONS } from "./Icons";
import { Key } from "./Key";

export const PANEL = "shown-list";

const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 };

/**
 * Which list is shown. Small, in the corner: an icon each, and the name only of
 * the one that is shown and the one the pointer goes to. How they open, and why
 * they never move away from the pointer: reach.ts. The whole corner of the
 * list belongs to them, so one can't miss.
 */
export function Filter() {
  const { pigeon, state } = usePigeon();
  const { filter, settings } = state;
  const next = nextFilter(state);
  const bar = useRef<HTMLDivElement>(null);
  const [reach] = useState(createReach);

  // Also when a number comes or goes.
  useLayoutEffect(() => reach.show(bar.current!, FILTERS.indexOf(filter)));
  useEffect(() => reach.listen(), [reach]);

  /** Under the pointer is what it went to, also if something else lies there while they still move. */
  function onClick(event: MouseEvent) {
    const near = reach.near();
    const pointed = event.detail > 0 && near !== null ? FILTERS[near] : (event.target as Element).closest<HTMLElement>("[data-name]")?.dataset.filter;
    if (pointed) pigeon.dispatch({ type: "filter", to: pointed as (typeof FILTERS)[number] });
  }

  function onKeyDown(event: KeyboardEvent) {
    const step = STEPS[event.key];
    if (!step || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    const to = FILTERS[(FILTERS.indexOf(filter) + step + FILTERS.length) % FILTERS.length]!;
    pigeon.dispatch({ type: "filter", to });
    focusTab(to);
  }

  return (
    <div
      ref={bar}
      role="tablist"
      aria-label="Show"
      className="-mx-3 -mb-2.5 flex shrink-0 justify-end gap-0.5 px-3 pt-2 pb-2.5"
      onKeyDown={onKeyDown}
      onClick={onClick}
    >
      {FILTERS.map((name) => {
        const Icon = FILTER_ICONS[name];
        const shown = name === filter;
        const count = state.inbox![name].length;
        // How many were answered says nothing. And the few that are stuck are seen once their list is shown.
        const numbered = name === "waiting" || !shown;
        return (
          <button
            key={name}
            id={tabOf(name)}
            type="button"
            role="tab"
            aria-selected={shown}
            aria-controls={PANEL}
            aria-label={`${FILTER_NAMES[name]}, ${count}`}
            aria-keyshortcuts={name === next ? ariaKeys("filter", settings) : undefined}
            data-filter={name}
            data-name={FILTER_NAMES[name]}
            tabIndex={shown ? 0 : -1}
            className={`filter pressable relative flex h-9 shrink-0 items-center rounded-button px-[9px] text-small font-semibold ${shown ? "bg-secondary text-foreground" : "text-muted-foreground"}`}
          >
            <span className={`flex items-center ${name === next ? "not-with-cmd" : ""}`}>
              <Icon className="size-[1.125rem]" />
              <span data-unfolds="name" className="unfolds">
                <span className="pl-1.5">{FILTER_NAMES[name]}</span>
              </span>
              {count > 0 && name !== "answered" && (
                <span data-unfolds="count" data-open={numbered || undefined} className="unfolds">
                  <span>
                    <Count
                      of={count}
                      // An answer that doesn't arrive should be noticed. The other one only says how many.
                      className={`ml-1.5 leading-[1.125rem] ${name === "notPickedUp" ? "min-w-[1.125rem] bg-foreground px-[5px] text-background" : "bg-transparent pr-0.5 text-current"}`}
                    />
                  </span>
                </span>
              )}
            </span>
            {name === next && <Key caps={caps("filter", settings)} className="with-cmd absolute left-1" />}
          </button>
        );
      })}
    </div>
  );
}
