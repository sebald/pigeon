import type { CSSProperties } from 'react';

import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

import { usePigeon } from '../context';
import { tabOf } from '../focus';
import { ariaKeys, caps } from '../keys';
import {
  FILTER_NAMES,
  FILTERS,
  nextFilter,
  type Filter as FilterKind,
} from '../state';
import { Count } from './Count';
import { FILTER_ICONS } from './Icons';
import { Key } from './Key';

export const PANEL = 'shown-list';

/**
 * Which list is shown: three icons that never move, so one never misses. Left
 * of them the name of the one under the pointer or with the focus, always at
 * the same place. The look: .filters in app.css.
 */
export function Filter() {
  const { pigeon, state } = usePigeon();
  const { filter, settings } = state;
  const next = nextFilter(state);

  return (
    <Tabs
      value={filter}
      onValueChange={to =>
        pigeon.dispatch({ type: 'filter', to: to as FilterKind })
      }
      className="filters -mx-3 -mb-2.5 flex shrink-0 items-center justify-end gap-2.5 px-3 pt-2 pb-2.5"
    >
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
      <TabsList
        aria-label="Show"
        activateOnFocus
        // Home and End are the list's: its first and last question, see keys.ts.
        onKeyDown={event => {
          if (event.key === 'Home' || event.key === 'End')
            event.preventBaseUIHandler();
        }}
        style={{ '--at': FILTERS.indexOf(filter) } as CSSProperties}
      >
        <span
          aria-hidden
          className="filter-here absolute bottom-[0.1875rem] left-2.5 h-[0.15625rem] w-5 rounded-full bg-muted-foreground"
        />
        {FILTERS.map(name => {
          const Icon = FILTER_ICONS[name];
          const count = state.inbox![name].length;
          // How many were answered says nothing.
          const numbered = count > 0 && name !== 'answered';
          return (
            <TabsTrigger
              key={name}
              id={tabOf(name)}
              value={name}
              // Focus only switches when the arrow keys bring it from another filter. Not from a press, one can
              // still drag away, and not when it comes back, from a dialog or with the window.
              onFocus={event => {
                const { currentTarget, relatedTarget } = event;
                if (
                  currentTarget.matches(':active') ||
                  !currentTarget.parentElement!.contains(relatedTarget)
                )
                  event.preventBaseUIHandler();
              }}
              // Tab leads to the shown list, also after a press that switched nothing.
              tabIndex={name === filter ? 0 : -1}
              data-filter={name}
              aria-controls={PANEL}
              aria-label={`${FILTER_NAMES[name]}, ${count}`}
              aria-keyshortcuts={
                name === next ? ariaKeys('filter', settings) : undefined
              }
              className="h-9 w-10 filter"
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
            </TabsTrigger>
          );
        })}
      </TabsList>
    </Tabs>
  );
}
