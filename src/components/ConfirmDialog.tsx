import { useRef } from "react";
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
import { useLast } from "../use-last";
import { Key } from "./Key";

/** Asks once more before something that can't be taken back. Needs Cmd + Shift + Return, see keys.ts. */
export function ConfirmDialog() {
  const { pigeon, state } = usePigeon();
  const { settings } = state;
  const view = state.view.kind === "confirm" ? state.view : null;
  const cancel = useRef<HTMLButtonElement>(null);
  const thread = useLast(view && openThread(state));
  const id = useLast(view)?.option;
  useFocusBack(view !== null, (opener) => (state.selected === thread?.number ? opener : null));
  const option = thread?.question.options.find((o) => o.id === id);
  if (!thread || !option?.confirm) return null;
  const recommended = option.id === thread.question.recommend?.option;

  return (
    // Without onOpenChange: Esc is in the key table, and nothing else closes it.
    <AlertDialog open={view !== null}>
      <AlertDialogContent initialFocus={cancel} finalFocus={false}>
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
      </AlertDialogContent>
    </AlertDialog>
  );
}
