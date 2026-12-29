import { usePigeon } from "../context";
import { openThread, written } from "../state";
import { NoteIcon } from "./Icons";

/** Something is written, and an answer to the open question takes it along. */
export function useNoted(): boolean {
  const { state } = usePigeon();
  const thread = openThread(state);
  return thread !== null && written(state, thread);
}

/** What screen readers hear instead of "Use B + note". */
export const spoken = (words: string, noted: boolean) => (noted ? `${words}, with your note` : undefined);

/** "+ note" behind the words of an answer, the words are in app.css. It is always there, so that key-room.ts knows how much room it needs. */
export const PlusNote = () => <span aria-hidden className="plus-note whitespace-nowrap" />;

/** The same as a sign on the corner, where there is no room for the words: app.css */
export const NoteSign = () => (
  <span aria-hidden className="note-sign pointer-events-none absolute grid -top-2 -right-1.5 z-10 size-5 place-items-center rounded-full bg-foreground text-background outline-2 outline-background">
    <NoteIcon className="size-3" />
  </span>
);
