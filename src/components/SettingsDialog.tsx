import { useId, useRef, type ReactNode } from "react";
import type { Update } from "../bridge";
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
  const { settings, mac } = state;
  const silenced = settings.notifications && mac?.notificationsBlocked;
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
            <SwitchRow
              name="The pigeon pops up"
              about="When the inbox is empty. Off: it is simply there"
              checked={settings.pigeonPopsUp}
              onChange={(pigeonPopsUp) => change({ pigeonPopsUp })}
            />
            <SwitchRow
              name="Highlight the recommendation"
              about="In lists: the whole row is tinted, not only labelled"
              checked={settings.recommendedStandsOut}
              onChange={(recommendedStandsOut) => change({ recommendedStandsOut })}
            />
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
            <SwitchRow
              name="Answer with single letters"
              about="A, B, C and the others, without another key"
              checked={settings.letterKeys}
              onChange={(letterKeys) => change({ letterKeys })}
            />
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
          <Group title="Pigeon">
            <SwitchRow
              name="Open at login"
              about={state.loginProblem ?? (mac?.loginBlocked ? "Turned off in your Mac's own settings" : "In the background, without its window")}
              checked={mac?.openAtLogin ?? false}
              onChange={(on) => void pigeon.openAtLogin(on)}
              live
            >
              {mac?.loginBlocked && <MacSettingsButton page="login" />}
            </SwitchRow>
            <SwitchRow
              name="Notification"
              about={silenced ? "Your Mac doesn't allow Pigeon to send any" : "When the first question comes into an empty inbox"}
              checked={settings.notifications}
              onChange={(notifications) => change({ notifications })}
              live
            >
              {silenced && <MacSettingsButton page="notifications" />}
            </SwitchRow>
            <SwitchRow
              name="Automatic updates"
              about="Looks once a day and loads new versions. You decide when to restart"
              checked={settings.automaticUpdates}
              onChange={(automaticUpdates) => change({ automaticUpdates })}
            />
            {state.update && (
              <Row name={`Version ${state.update.version}`} about={updateWords(state.update)} live>
                {(names) => state.update?.state !== "off" && <UpdateButton about={names["aria-describedby"]} />}
              </Row>
            )}
          </Group>
        </div>
        <Button className="mt-4" onClick={() => pigeon.dispatch({ type: "show", view: { kind: "keys" } })}>
          All keys
        </Button>
      </DialogSheet>
    </Dialog>
  );
}

function updateWords(update: Update): string {
  switch (update.state) {
    case "off":
      return "This copy can't update itself yet";
    case "quiet":
      return "You can also look right now";
    case "looking":
      return "Looking for a new version…";
    case "latest":
      return "This is the newest version";
    case "ready":
      return `Version ${update.next} is ready. It comes with a restart`;
    case "failed":
      return update.problem;
  }
}

/** One button for both, so the focus stays on it. */
function UpdateButton({ about }: { about: string }) {
  const { pigeon, state } = usePigeon();
  const ready = state.update?.state === "ready";
  return (
    <Button aria-describedby={about} onClick={() => (ready ? pigeon.restart() : pigeon.lookForUpdate())}>
      {ready ? "Restart to update" : "Look for updates"}
    </Button>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="mt-4">
      <h3 className="pl-0.5 text-small font-bold text-muted-foreground">{title}</h3>
      <div className="mt-1.5 overflow-clip rounded-field bg-group">{children}</div>
    </section>
  );
}

/** The line between two rows ends before the edges, what lies under the pointer doesn't. */
const LINE = "relative not-first:before:absolute not-first:before:inset-x-4 not-first:before:top-0 not-first:before:h-px not-first:before:bg-secondary";
const ROW = "flex flex-wrap items-center justify-between gap-x-5 gap-y-2 px-4 py-[11px]";

type Names = { "aria-labelledby": string; "aria-describedby": string };

function useNames(): Names {
  const id = useId();
  return { "aria-labelledby": `${id}-name`, "aria-describedby": `${id}-about` };
}

function Words({ name, about, names, live }: { name: string; about: string; names: Names; live?: boolean }) {
  return (
    <span>
      <span id={names["aria-labelledby"]} className="block font-semibold">
        {name}
      </span>
      <span id={names["aria-describedby"]} role={live ? "status" : undefined} className="block text-small text-muted-foreground">
        {about}
      </span>
    </span>
  );
}

function Row({ name, about, live, children }: { name: string; about: string; live?: boolean; children: (names: Names) => ReactNode }) {
  const names = useNames();
  return (
    <div className={`${LINE} ${ROW}`}>
      <Words name={name} about={about} names={names} live={live} />
      {children(names)}
    </div>
  );
}

/** `live`: it can change while one looks at it, then it is read out. */
type SwitchRowProps = { name: string; about: string; checked: boolean; onChange: (checked: boolean) => void; live?: boolean; children?: ReactNode };

/** A click anywhere on it counts, it is the label of its switch. `children` is a button below, outside of that. */
function SwitchRow({ name, about, checked, onChange, live, children }: SwitchRowProps) {
  const names = useNames();
  return (
    <div className={LINE}>
      <label className={`${ROW} cursor-pointer select-none hover:bg-group-hover active:bg-group-press`}>
        <Words name={name} about={about} names={names} live={live} />
        <Switch checked={checked} onChange={onChange} {...names} />
      </label>
      {children && <div className="px-4 pb-3">{children}</div>}
    </div>
  );
}

function MacSettingsButton({ page }: { page: "login" | "notifications" }) {
  const { pigeon } = usePigeon();
  return <Button onClick={() => pigeon.openMacSettings(page)}>Open System Settings</Button>;
}
