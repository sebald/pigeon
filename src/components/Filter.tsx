import type { KeyboardEvent } from "react";
import { usePigeon } from "../context";
import { focusTab, tabOf } from "../focus";
import { ariaKeys, caps } from "../keys";
import { FILTER_NAMES, FILTERS, nextFilter } from "../state";
import { Count } from "./Count";
import { FILTER_ICONS } from "./Icons";
import { Key } from "./Key";

export const PANEL = "shown-list";

const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 };

/**
 * Which list is shown. Small, in the corner: an icon each, and the name only of
 * the one that is shown and the one under the pointer or with the focus. They
 * grow to the left, so what the pointer is on never moves away from it.
 */
export function Filter() {
  const { pigeon, state } = usePigeon();
  const { filter, settings } = state;
  const next = nextFilter(state);

  function onKeyDown(event: KeyboardEvent) {
    const step = STEPS[event.key];
    if (!step || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    const to = FILTERS[(FILTERS.indexOf(filter) + step + FILTERS.length) % FILTERS.length]!;
    pigeon.dispatch({ type: "filter", to });
    focusTab(to);
  }

  return (
    <div role="tablist" aria-label="Show" className="mt-2 flex shrink-0 justify-end gap-0.5" onKeyDown={onKeyDown}>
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
            // In a small window there is only room for the name of the shown one.
            title={shown ? undefined : FILTER_NAMES[name]}
            tabIndex={shown ? 0 : -1}
            className={`filter pressable relative flex h-8 shrink-0 items-center rounded-button px-2 text-small font-semibold ${shown ? "bg-secondary text-foreground" : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground"}`}
            onClick={() => pigeon.dispatch({ type: "filter", to: name })}
          >
            <span className={`flex items-center ${name === next ? "not-with-cmd" : ""}`}>
              <Icon className="size-[1.125rem]" />
              <span className="filter-name">
                <span>{FILTER_NAMES[name]}</span>
              </span>
              {count > 0 && name !== "answered" && (
                <span className="filter-count" data-folded={!numbered || undefined}>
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
