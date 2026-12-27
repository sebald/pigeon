import { useId, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogSheet, DialogTitle } from "@/components/ui/dialog";
import { Segmented, type Choice } from "@/components/ui/segmented";
import { Switch } from "@/components/ui/switch";
import { usePigeon } from "../context";
import { useFocusBack } from "../focus";
import { ariaKeys, caps } from "../keys";
import { QUESTION } from "../state";
import type { AcceptWith, Settings, Theme } from "../types.gen";
import { Key } from "./Key";

const THEMES: Choice<Theme>[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];
const ACCEPT_WITH: Choice<AcceptWith>[] = [
  { value: "commandReturn", label: <Key caps={["⌘", "↵"]} />, spoken: "Command Return" },
  { value: "return", label: <Key caps={["↵"]} />, spoken: "Return" },
];
const UNDO_SECONDS: Choice<number>[] = [5, 10, 20, 30].map((value) => ({
  value,
  label: `${value} s`,
  spoken: `${value} seconds`,
}));
const DELETE_AFTER: Choice<number | null>[] = [
  { value: 7, label: "7 days" },
  { value: 14, label: "14 days" },
  { value: 30, label: "30 days" },
  { value: null, label: "Never" },
];

/** Everything applies at once, so there is nothing to save. */
export function SettingsDialog() {
  const { pigeon, state } = usePigeon();
  const { settings } = state;
  const open = state.view.kind === "settings";
  useFocusBack(open, (opener) => opener);
  const groups = useRef<HTMLDivElement>(null);
  const back = () => pigeon.dispatch({ type: "show", view: QUESTION });
  const change = (next: Partial<Settings>) => pigeon.changeSettings(next);

  return (
    // onOpenChange is only for a click beside it. Esc is in the key table.
    <Dialog open={open} onOpenChange={(next) => !next && back()}>
      <DialogSheet
        className="max-w-[37.5rem] px-[26px]"
        initialFocus={() => groups.current?.querySelector<HTMLElement>("[role=radio][aria-checked=true]") ?? true}
        finalFocus={false}
      >
        <div className="flex items-center justify-between gap-3">
          <DialogTitle className="font-heading text-dialog font-bold">Settings</DialogTitle>
          <Button aria-keyshortcuts={ariaKeys("close", settings)} onClick={back}>
            Close
            <Key caps={caps("close", settings)} />
          </Button>
        </div>
        <div ref={groups}>
          <Group title="Look">
            <Row name="Appearance" about="System follows your Mac">
              {(names) => (
                <Segmented value={settings.theme} choices={THEMES} onChange={(theme) => change({ theme })} {...names} />
              )}
            </Row>
            <Row name="The pigeon pops up" about="When the inbox is empty. Off: it is simply there">
              {(names) => (
                <Switch checked={settings.pigeonPopsUp} onChange={(pigeonPopsUp) => change({ pigeonPopsUp })} {...names} />
              )}
            </Row>
            <Row name="Highlight the recommendation" about="In lists: the whole row is tinted, not only labelled">
              {(names) => (
                <Switch
                  checked={settings.recommendedStandsOut}
                  onChange={(recommendedStandsOut) => change({ recommendedStandsOut })}
                  {...names}
                />
              )}
            </Row>
          </Group>
          <Group title="Answering">
            <Row name="Take the recommendation with" about="Merging and deleting always ask again">
              {(names) => (
                <Segmented
                  value={settings.acceptWith}
                  choices={ACCEPT_WITH}
                  onChange={(acceptWith) => change({ acceptWith })}
                  {...names}
                />
              )}
            </Row>
            <Row name="Answer with single letters" about="A, B, C and the others, without another key">
              {(names) => (
                <Switch checked={settings.letterKeys} onChange={(letterKeys) => change({ letterKeys })} {...names} />
              )}
            </Row>
            <Row name="Time to undo" about="How long an answer waits before it is sent">
              {(names) => (
                <Segmented
                  value={settings.undoSeconds}
                  choices={UNDO_SECONDS}
                  onChange={(undoSeconds) => change({ undoSeconds })}
                  {...names}
                />
              )}
            </Row>
          </Group>
          <Group title="Cleaning up">
            <Row name="Delete finished questions after" about="Open questions are never deleted">
              {(names) => (
                <Segmented
                  value={settings.deleteAfterDays}
                  choices={DELETE_AFTER}
                  onChange={(deleteAfterDays) => change({ deleteAfterDays })}
                  {...names}
                />
              )}
            </Row>
          </Group>
        </div>
        <Button className="mt-4" onClick={() => pigeon.dispatch({ type: "show", view: { kind: "keys" } })}>
          All keys
        </Button>
      </DialogSheet>
    </Dialog>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="mt-4">
      <h3 className="pl-0.5 text-small font-bold text-muted-foreground">{title}</h3>
      <div className="mt-1.5 divide-y divide-secondary rounded-field bg-group px-4 py-0.5">{children}</div>
    </section>
  );
}

type Names = { "aria-labelledby": string; "aria-describedby": string };

function Row({ name, about, children }: { name: string; about: string; children: (names: Names) => ReactNode }) {
  const id = useId();
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 py-[11px]">
      <div>
        <p id={`${id}-name`} className="font-semibold">
          {name}
        </p>
        <p id={`${id}-about`} className="text-small text-muted-foreground">
          {about}
        </p>
      </div>
      {children({ "aria-labelledby": `${id}-name`, "aria-describedby": `${id}-about` })}
    </div>
  );
}
