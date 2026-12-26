import { Button } from "@/components/ui/button";
import { usePigeon } from "../context";
import { ariaKeys, hint } from "../keys";
import { answeredAgo, sender } from "../text";
import type { Thread } from "../types.gen";
import { Key } from "./Key";

/** Who is asking, and at the right what was just sent. Stays at the top while the mail scrolls. */
export function StatusLine({ thread, waiting }: { thread: Thread | null; waiting: boolean }) {
  const { state, now } = usePigeon();
  return (
    <div
      data-tauri-drag-region
      className={`relative flex min-h-[56px] shrink-0 flex-wrap items-center gap-x-2.5 gap-y-1 px-10 text-muted-foreground small:min-h-[48px] small:px-5 small:pt-[18px] ${
        // Without the list this line is next to the window's buttons and in line with them.
        state.settings.sidebarOpen ? "pt-[26px]" : "pt-[18px] pb-2 pl-[124px] small:pb-0 small:pl-[124px]"
      }`}
    >
      {thread && (
        <span data-tauri-drag-region>
          {sender(thread.mail)}
          {!waiting && thread.answer && ` · ${answeredAgo(thread.answer.at, now)}`}
        </span>
      )}
      {thread && (
        <span data-tauri-drag-region className="text-small">
          P{thread.number}
        </span>
      )}
      <Status />
    </div>
  );
}

function Status() {
  const { pigeon, state } = usePigeon();
  const { status } = state;
  if (!status) return null;
  return (
    <span className="ml-auto flex flex-wrap items-center gap-2.5 text-foreground">
      {status.kind === "sent" && (
        <svg
          aria-hidden
          className="text-answered"
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 8.5l3.2 3.2L13 4.8" />
        </svg>
      )}
      {status.text}
      {status.kind === "sent" && (
        <Button aria-keyshortcuts={ariaKeys("undo", state.settings.letterKeys)} onClick={() => pigeon.undo()}>
          Undo
          <Key>{hint("undo", state.settings.letterKeys)}</Key>
        </Button>
      )}
    </span>
  );
}
