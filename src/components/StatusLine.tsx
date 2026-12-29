import { usePigeon } from '../context';
import { draftOf, looksBack } from '../state';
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
  const { state, now } = usePigeon();
  const { sidebarOpen } = state.settings;
  return (
    <div
      data-tauri-drag-region
      className={`flex min-h-[46px] shrink-0 items-center px-10 pt-[16px] text-muted-foreground small:min-h-[38px] small:px-5 small:pt-[8px] ${
        sidebarOpen ? '' : 'pr-[138px] small:pr-[138px]'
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
            <span data-tauri-drag-region>
              {sender(thread.question)}
              {!waiting &&
                thread.answer &&
                ` · ${answeredAgo(thread.answer.at, now)}`}
            </span>
            <span data-tauri-drag-region className="text-small">
              P{thread.number}
            </span>
            {waiting && thread.question.parts.length > 0 && (
              <span data-tauri-drag-region className="text-small font-semibold">
                {draftOf(state, thread).parts.filter(Boolean).length} of{' '}
                {thread.question.parts.length} answered
              </span>
            )}
            <EarlierButton thread={thread} />
          </div>
        </div>
      )}
    </div>
  );
}
