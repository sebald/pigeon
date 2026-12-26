import { useRef, useState } from "react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { usePigeon } from "../context";
import { questionElement } from "../focus";
import { ariaKeys, hint } from "../keys";
import { MAIL } from "../state";
import type { Thread } from "../types.gen";
import { Key } from "./Key";

/** Asks once more before something that can't be taken back. Needs Cmd + Return, see keys.ts. */
export function ConfirmDialog({ thread, option: id }: { thread: Thread; option: string }) {
  const { pigeon, state } = usePigeon();
  const { letterKeys } = state.settings;
  const [opener] = useState(() => document.activeElement);
  const cancel = useRef<HTMLButtonElement>(null);
  const option = thread.mail.options.find((o) => o.id === id);
  if (!option?.confirm) return null;
  const recommended = option.id === thread.mail.recommend?.option;

  return (
    // Without onOpenChange: Esc is in the key table, and nothing else closes it.
    <AlertDialog open>
      <AlertDialogContent
        initialFocus={cancel}
        finalFocus={() => {
          const back = pigeon.get().selected === thread.number && opener !== document.body && opener?.isConnected;
          return back ? (opener as HTMLElement) : questionElement();
        }}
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
            <Key always>{hint("close", letterKeys)}</Key>
          </Button>
          <Button
            data-confirm
            variant={recommended ? "default" : "secondary"}
            aria-keyshortcuts={ariaKeys("confirm", letterKeys)}
            onClick={() => pigeon.send(option.id)}
          >
            {option.button}
            <Key always>{hint("confirm", letterKeys)}</Key>
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
