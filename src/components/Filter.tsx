import type { CSSProperties, KeyboardEvent } from 'react';

import { usePigeon } from '../context';
import { focusTab, tabOf } from '../focus';
import { ariaKeys, caps } from '../keys';
import { FILTER_NAMES, FILTERS, nextFilter } from '../state';
import { Count } from './Count';
import { FILTER_ICONS } from './Icons';
import { Key } from './Key';

export const PANEL = 'shown-list';

const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 };

/**
 * Which list is shown: three icons that never move, so one never misses. Left
 * of them the name of the one under the pointer or with the focus, always at
 * the same place. The look: .filters in app.css.
 */
export function Filter() {
  const { pigeon, state } = usePigeon();
  const { filter, settings } = state;
  const next = nextFilter(state);

  function onKeyDown(event: KeyboardEvent) {
    const step = STEPS[event.key];
    if (
      !step ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      event.shiftKey
    )
      return;
    event.preventDefault();
    const to =
      FILTERS[
        (FILTERS.indexOf(filter) + step + FILTERS.length) % FILTERS.length
      ]!;
    pigeon.dispatch({ type: 'filter', to });
    focusTab(to);
  }

  return (
    <div className="filters -mx-3 -mb-2.5 flex shrink-0 items-center justify-end gap-2.5 px-3 pt-2 pb-2.5">
      <span
        aria-hidden
        className="grid justify-items-end text-small font-semibold"
      >
        {FILTERS.map(name => (
          <span
            key={name}
            data-name-of={name}
            className="col-start-1 row-start-1"
          >
            {FILTER_NAMES[name]}
          </span>
        ))}
      </span>
      <div
        role="tablist"
        aria-label="Show"
        className="relative flex gap-0.5"
        style={{ '--at': FILTERS.indexOf(filter) } as CSSProperties}
        onKeyDown={onKeyDown}
      >
        <span
          aria-hidden
          className="filter-here absolute h-9 w-10 rounded-button bg-secondary"
        />
        {FILTERS.map(name => {
          const Icon = FILTER_ICONS[name];
          const shown = name === filter;
          const count = state.inbox![name].length;
          // How many were answered says nothing.
          const numbered = count > 0 && name !== 'answered';
          return (
            <button
              key={name}
              id={tabOf(name)}
              type="button"
              role="tab"
              data-filter={name}
              aria-selected={shown}
              aria-controls={PANEL}
              aria-label={`${FILTER_NAMES[name]}, ${count}`}
              aria-keyshortcuts={
                name === next ? ariaKeys('filter', settings) : undefined
              }
              tabIndex={shown ? 0 : -1}
              className={`pressable relative grid h-9 w-10 place-items-center rounded-button filter hover:text-foreground ${shown ? 'text-foreground' : 'text-muted-foreground'}`}
              onClick={() => pigeon.dispatch({ type: 'filter', to: name })}
            >
              <span
                className={`relative ${name === next ? 'not-with-cmd' : ''}`}
              >
                <Icon
                  count={count}
                  className={`size-[1.1875rem] ${numbered ? 'filter-cut' : ''}`}
                />
                {numbered && (
                  <Count
                    of={count}
                    className="filter-badge absolute bottom-[0.6875rem] left-[0.8125rem] grid h-4 min-w-4 place-items-center bg-background px-1 text-[0.65625rem] leading-4 tabular-nums"
                  />
                )}
              </span>
              {name === next && (
                <Key
                  caps={caps('filter', settings)}
                  className="with-cmd absolute"
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
