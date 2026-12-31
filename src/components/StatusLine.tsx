import { Button } from '@/components/ui/button';

import { useClock, usePigeon } from '../context';
import { draftOf, FILTER_NAMES, FILTERS, looksBack } from '../state';
import { answeredAgo, sender } from '../text';
import type { Thread } from '../types.gen';
import { EarlierButton } from './Earlier';

/** Who is asking. Stays at the top while the question scrolls. In one column only over the earlier answers, because the way back stands in it. */
export function StatusLine({
  thread,
  waiting,
}: {
  thread: Thread | null;
  waiting: boolean;
}) {
  const { pigeon, state } = usePigeon();
  const now = useClock();
  const { sidebarOpen } = state.settings;
  const source =
    sidebarOpen && thread && !looksBack(state)
      ? FILTERS.find(filter => state.inbox?.[filter].includes(thread))
      : undefined;
  return (
    <div
      data-tauri-drag-region
      className={`flex min-h-[46px] shrink-0 items-center px-10 pt-[16px] text-muted-foreground small:min-h-[38px] small:px-5 small:pt-[8px] ${
        sidebarOpen
          ? ''
          : 'pr-[calc(var(--right-of-buttons)+44px)] small:pr-[calc(var(--right-of-buttons)+44px)]'
      } ${looksBack(state) ? 'narrow:sticky narrow:top-0 narrow:z-10 narrow:min-h-[46px]! narrow:bg-background narrow:pb-2' : ''}`}
    >
      {thread && (
        // Without the list it is next to the window's buttons and in line with them, see app.css.
        <div
          data-tauri-drag-region
          data-beside-buttons={!sidebarOpen || undefined}
          className="sender"
        >
          <div
            key={thread.number}
            data-tauri-drag-region
            className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5"
          >
            <span data-tauri-drag-region>{sender(thread.question)}</span>
            <span data-tauri-drag-region className="text-small">
              P{thread.number}
            </span>
            {!waiting && thread.answer && (
              <span data-tauri-drag-region className="text-small">
                {answeredAgo(thread.answer.at, now)}
              </span>
            )}
            {waiting && thread.question.parts.length > 0 && (
              <span data-tauri-drag-region className="text-small font-semibold">
                {draftOf(state, thread).parts.filter(Boolean).length} of{' '}
                {thread.question.parts.length} answered
              </span>
            )}
            {source && source !== state.filter && (
              <Button
                variant="muted"
                size="xs"
                className="-my-1"
                onClick={() =>
                  pigeon.dispatch({
                    type: 'filter',
                    to: source,
                    place: 'question',
                  })
                }
              >
                Show in {FILTER_NAMES[source]}
              </Button>
            )}
            <EarlierButton thread={thread} />
          </div>
        </div>
      )}
    </div>
  );
}
