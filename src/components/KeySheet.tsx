import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogSheet, DialogTitle } from "@/components/ui/dialog";
import { usePigeon } from "../context";
import { backTo, useOpener } from "../focus";
import { ariaKeys, caps, sheet } from "../keys";
import { MAIL } from "../state";
import { Key } from "./Key";

/** What a screen reader says for the signs. */
const SPOKEN: Record<string, string> = {
  "⌘": "Command", "⇧": "Shift", "↵": "Return", "↑": "Up", "↓": "Down", "←": "Left", "→": "Right",
  Esc: "Escape", "?": "Question mark", "/": "Slash",
};
const spoken = (keys: string[][]) => keys.map((key) => key.map((cap) => SPOKEN[cap] ?? cap).join(" ")).join(", ");

export function KeySheet() {
  const { pigeon, state } = usePigeon();
  const open = state.view.kind === "keys";
  const opener = useOpener(open);
  const close = useRef<HTMLButtonElement>(null);
  const { letterKeys } = state.settings;
  const back = () => pigeon.dispatch({ type: "show", view: MAIL });

  return (
    // onOpenChange is only for a click beside it. Esc is in the key table.
    <Dialog open={open} onOpenChange={(next) => !next && back()}>
      <DialogSheet initialFocus={close} finalFocus={() => backTo(opener)}>
        <div className="mb-3 flex items-center justify-between gap-3">
          <DialogTitle className="font-heading text-dialog font-bold">Keys</DialogTitle>
          <Button ref={close} aria-keyshortcuts={ariaKeys("close", letterKeys)} onClick={back}>
            Close
            <Key caps={caps("close", letterKeys)} />
          </Button>
        </div>
        <div className="columns-2 gap-x-9 small:columns-1">
          {sheet(letterKeys).map(({ title, rows }) => (
            <section key={title} aria-label={title} className="mb-4">
              <h3 className="text-small font-bold text-muted-foreground">{title}</h3>
              <dl>
                {rows.map(({ keys, does }) => (
                  <div
                    key={does}
                    className="grid break-inside-avoid grid-cols-[8.5rem_minmax(0,1fr)] items-start gap-x-3 py-1 narrow:grid-cols-1"
                  >
                    <dt className="flex flex-wrap gap-1.5 pt-px">
                      <span className="sr-only">{spoken(keys)}</span>
                      {keys.map((key) => (
                        <Key key={key.join()} caps={key} />
                      ))}
                    </dt>
                    <dd>{does}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
        {letterKeys && (
          <p className="text-small text-muted-foreground">Letters can be turned off in the menu, under View.</p>
        )}
      </DialogSheet>
    </Dialog>
  );
}
