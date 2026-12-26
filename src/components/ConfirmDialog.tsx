import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { usePigeon } from "../context";
import { useFocusBack } from "../focus";
import { ariaKeys, caps } from "../keys";
import { QUESTION, openThread } from "../state";
import { lessMotion } from "../motion";
import { run, Spring } from "../spring";
import { useLast } from "../use-last";
import { Key } from "./Key";

const HELD: Record<string, string> = { "⌘": "Command ⌘", "⇧": "Shift ⇧" };

/** Asks once more before something that can't be taken back. Needs Cmd + Shift + Return, see keys.ts. */
export function ConfirmDialog() {
  const { pigeon, state } = usePigeon();
  const { settings } = state;
  const view = state.view.kind === "confirm" ? state.view : null;
  const cancel = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const push = useRef(new Spring(0, 900, 0.3));
  const shake = useCallback((seconds: number) => {
    const moves = push.current.step(seconds);
    if (popup.current) popup.current.style.transform = moves ? `translateX(${push.current.x}px)` : "";
    return moves;
  }, []);
  const held = useHeld(view !== null);
  const refused = view?.refused;
  const count = refused?.count ?? 0;
  // The shake says no, the lit key and the sentence say why. Those two stay.
  useLayoutEffect(() => {
    if (count === 0 || lessMotion()) return;
    // One push. A second one adds to the speed it still has.
    push.current.v -= 420;
    run(shake);
  }, [count, shake]);
  const thread = useLast(view && openThread(state));
  const id = useLast(view)?.option;
  useFocusBack(view !== null, (opener) => (state.selected === thread?.number ? opener : null));
  const option = thread?.question.options.find((o) => o.id === id);
  if (!thread || !option?.confirm) return null;
  const recommended = option.id === thread.question.recommend?.option;
  const missing = refused?.missing ?? [];

  return (
    // Without onOpenChange: Esc is in the key table, and nothing else closes it.
    <AlertDialog open={view !== null}>
      <AlertDialogContent ref={popup} initialFocus={cancel} finalFocus={false}>
        <AlertDialogTitle>{option.confirm.title}</AlertDialogTitle>
        <AlertDialogDescription>{option.confirm.text}</AlertDialogDescription>
        <AlertDialogFooter>
          <Button
            ref={cancel}
            aria-keyshortcuts={ariaKeys("close", settings)}
            onClick={() => pigeon.dispatch({ type: "show", view: QUESTION })}
          >
            Cancel
            <Key caps={caps("close", settings)} />
          </Button>
          <Button
            data-confirm
            variant={recommended ? "default" : "secondary"}
            aria-keyshortcuts={ariaKeys("confirm", settings)}
            onClick={() => pigeon.send(option.id)}
          >
            {option.button}
            <Key caps={caps("confirm", settings)} lit={missing} held={held} />
          </Button>
        </AlertDialogFooter>
        <div role="alert" className="text-right text-small">
          {missing.length > 0 && (
            <p key={count} className="mt-2">
              Almost! Hold {missing.map((cap) => HELD[cap]).join(" and ")} as well.
            </p>
          )}
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** The keys of the lock go down one by one, so one sees what is still missing before anything goes wrong. */
function useHeld(open: boolean): string[] {
  const [held, setHeld] = useState<string[]>([]);
  useEffect(() => {
    if (!open) return;
    const stop = new AbortController();
    const look = (event: KeyboardEvent) => setHeld([event.metaKey && "⌘", event.shiftKey && "⇧"].filter((cap) => cap !== false));
    for (const type of ["keydown", "keyup"] as const) window.addEventListener(type, look, { capture: true, signal: stop.signal });
    window.addEventListener("blur", () => setHeld([]), { signal: stop.signal });
    return () => {
      stop.abort();
      setHeld([]);
    };
  }, [open]);
  return held;
}
