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
import { backTo, questionElement, useOpener } from "../focus";
import { ariaKeys, caps } from "../keys";
import { MAIL, openThread } from "../state";
import { useLast } from "../use-last";
import { Key } from "./Key";

/** Asks once more before something that can't be taken back. Needs Cmd + Shift + Return, see keys.ts. */
export function ConfirmDialog() {
  const { pigeon, state } = usePigeon();
  const { letterKeys } = state.settings;
  const view = state.view.kind === "confirm" ? state.view : null;
  const opener = useOpener(view !== null);
  const cancel = useRef<HTMLButtonElement>(null);
  const thread = useLast(view && openThread(state));
  const id = useLast(view)?.option;
  const option = thread?.mail.options.find((o) => o.id === id);
  if (!thread || !option?.confirm) return null;
  const recommended = option.id === thread.mail.recommend?.option;

  return (
    // Without onOpenChange: Esc is in the key table, and nothing else closes it.
    <AlertDialog open={view !== null}>
      <AlertDialogContent
        initialFocus={cancel}
        finalFocus={() => (pigeon.get().selected === thread.number ? backTo(opener) : questionElement())}
      >
        <AlertDialogTitle>{option.confirm.title}</AlertDialogTitle>
        <AlertDialogDescription>{option.confirm.text}</AlertDialogDescription>
        <AlertDialogFooter>
          <Button
            ref={cancel}
            aria-keyshortcuts={ariaKeys("close", letterKeys)}
            onClick={() => pigeon.dispatch({ type: "show", view: MAIL })}
          >
            Cancel
            <Key caps={caps("close", letterKeys)} />
          </Button>
          <Button
            data-confirm
            variant={recommended ? "default" : "secondary"}
            aria-keyshortcuts={ariaKeys("confirm", letterKeys)}
            onClick={() => pigeon.send(option.id)}
          >
            {option.button}
            <Key caps={caps("confirm", letterKeys)} />
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
