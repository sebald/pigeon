import { Button } from "@/components/ui/button";
import { usePigeon } from "../context";
import { NOTE } from "../focus";
import { ariaKeys, caps, whereOf, type Command } from "../keys";
import { CHANGE, inPart } from "../state";
import type { Thread } from "../types.gen";
import { Key } from "./Key";

type Props = {
  thread: Thread;
  withPictures: boolean;
  /** The only way to answer this question. */
  big?: boolean;
};

export function NoteField({ thread, withPictures, big = false }: Props) {
  const { pigeon, state } = usePigeon();
  const { settings } = state;
  const note = state.notes[thread.number] ?? "";
  const { options, several, parts } = thread.question;
  const now = inPart(state, thread);
  const together = several || (parts.length > 0 && !now);
  const placeholder = big
    ? "Write your answer"
    : options.some((option) => option.id === CHANGE)
      ? "Add a note, or say what should change"
      : now
        ? "Or write your own answer"
        : together
          ? `Add a note${parts.length > 0 ? " to all of them" : ""}`
          : withPictures
            ? "Add a note before you choose, or write your own answer"
            : "Add a note, or write your own answer";

  return (
    <div
      data-note
      className={`group @container flex gap-3 rounded-field bg-muted px-4 ${big ? "my-[18px] min-h-32 max-w-[47.5rem] items-end" : "min-h-[42px] items-center"} has-[textarea:focus-visible]:outline-4 has-[textarea:focus-visible]:outline-focus`}
    >
      <textarea
        id={NOTE}
        rows={1}
        aria-label={big ? "Your answer" : together ? "Your note" : "Your note or own answer"}
        aria-keyshortcuts={ariaKeys("note", settings)}
        placeholder={placeholder}
        value={note}
        onChange={(event) => {
          // From now on Cmd + Z belongs to the text, see use-keys.ts.
          event.target.dataset.typed = "";
          pigeon.dispatch({ type: "write", number: thread.number, note: event.target.value });
        }}
        className={`my-2.5 field-sizing-content min-w-0 flex-1 ${big ? "max-h-80 self-stretch" : "max-h-40"} resize-none outline-none placeholder:text-muted-foreground placeholder:opacity-100`}
      />
      {note.trim() && !together ? (
        <Button className="my-[5px]" aria-keyshortcuts={ariaKeys("send", settings)} onClick={() => pigeon.sendWritten()}>
          {now ? "Take this" : "Send"}
          <Key caps={caps("send", settings)} className="hidden group-focus-within:inline-flex" />
        </Button>
      ) : (
        <span aria-hidden className={`flex shrink-0 gap-4 text-small text-muted-foreground ${big ? "mb-3 @max-[30rem]:hidden" : "@max-[46rem]:hidden"}`}>
          <Hint of="note" does="note" />
          {withPictures && <Hint of="full" does="full size" />}
          <Hint of="next" does="next question" />
          <Hint of="keys" does="all keys" />
        </span>
      )}
    </div>
  );
}

function Hint({ of, does }: { of: Command; does: string }) {
  const { settings } = usePigeon().state;
  const keys = caps(of, settings);
  if (keys.length === 0) return null;
  return (
    <span data-where={whereOf(of).join(" ")} className="flex items-center gap-1.5">
      <Key caps={keys} /> {does}
    </span>
  );
}
