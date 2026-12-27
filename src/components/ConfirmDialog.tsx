import { useCallback, useLayoutEffect, useRef } from "react";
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
import { Grow } from "./Grow";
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
  const refused = view?.refused;
  const count = refused?.count ?? 0;
  // The shake says no, the sentence says why and stays.
  useLayoutEffect(() => {
    if (count === 0 || lessMotion()) return;
    // One push. A second one adds to the speed it still has.
    push.current.v -= 700;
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
            <Key caps={caps("confirm", settings)} />
          </Button>
        </AlertDialogFooter>
        <Grow className="text-right text-small">
          <div role="alert">
            {missing.length > 0 && (
              <p key={count} className="glides pt-2.5">
                Almost! Hold {missing.map((cap) => HELD[cap]).join(" and ")} as well.
              </p>
            )}
          </div>
        </Grow>
      </AlertDialogContent>
    </AlertDialog>
  );
}
