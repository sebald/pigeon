import { Button } from "@/components/ui/button";
import { usePigeon } from "../context";
import { NOTE } from "../focus";
import { ariaKeys, caps, whereOf, type Command } from "../keys";
import type { Thread } from "../types.gen";
import { Key } from "./Key";

export function NoteField({ thread, withPictures }: { thread: Thread; withPictures: boolean }) {
  const { pigeon, state } = usePigeon();
  const { settings } = state;
  const note = state.notes[thread.number] ?? "";
  const placeholder =
    thread.question.options.length === 0
      ? "Write your answer"
      : withPictures
        ? "Add a note before you choose, or write your own answer"
        : "Add a note, or write your own answer";

  return (
    <div
      data-note
      className="group @container flex min-h-[42px] items-center gap-3 rounded-field bg-muted px-4 has-[textarea:focus-visible]:outline-2 has-[textarea:focus-visible]:outline-foreground"
    >
      <textarea
        id={NOTE}
        rows={1}
        aria-label={thread.question.options.length === 0 ? "Your answer" : "Your note or own answer"}
        aria-keyshortcuts={ariaKeys("note", settings)}
        placeholder={placeholder}
        value={note}
        onChange={(event) => pigeon.dispatch({ type: "write", number: thread.number, note: event.target.value })}
        className="my-2.5 field-sizing-content max-h-40 min-w-0 flex-1 resize-none outline-none placeholder:text-muted-foreground placeholder:opacity-100"
      />
      {note.trim() ? (
        <Button className="my-[5px]" aria-keyshortcuts={ariaKeys("send", settings)} onClick={() => pigeon.send(null)}>
          Send
          <Key caps={caps("send", settings)} className="hidden group-focus-within:inline-flex" />
        </Button>
      ) : (
        <span aria-hidden className="flex shrink-0 gap-4 text-small text-muted-foreground @max-[46rem]:hidden">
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
