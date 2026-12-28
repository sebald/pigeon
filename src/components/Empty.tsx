import type { ReactNode } from "react";
import type { SkillLink } from "../bridge";
import { Button } from "@/components/ui/button";
import { connectionOf, type Need } from "../connection";
import { usePigeon } from "../context";
import { TITLE } from "../focus";
import { CheckIcon, ProblemIcon } from "./Icons";
import { Neck } from "./Neck";
import { Title } from "./Title";

/** Nobody is waiting. Before Claude is connected nobody can, then this is where one starts. */
export function Empty() {
  const { mac, connected } = usePigeon().state;
  const { state } = mac ? connectionOf(mac) : { state: "ready" };
  if (state === "homeless")
    return <Page title="Let Claude ask you here" about="First move Pigeon into your Applications folder, and open it from there." />;
  if (state === "none" || state === "half")
    return (
      <Page title="Let Claude ask you here" about="Then every new Claude session on this Mac leaves its questions here, instead of in the chat." long>
        <Connect />
      </Page>
    );
  return (
    <Page
      title="Nobody is waiting"
      about={connected ? "Connected. Every Claude session you start from now on asks you here. Those that are open now go on asking in the chat." : "New questions land here."}
    />
  );
}

/** `long`: there is more to read, so the pigeon gets less of the room. */
function Page({ title, about, long, children }: { title: string; about: string; long?: boolean; children?: ReactNode }) {
  return (
    // The pigeon goes on below the ground. Cut off, not only hidden, otherwise one could scroll there.
    <div className="flex flex-1 flex-col overflow-clip text-center">
      <div className={long ? "min-h-6 flex-1" : "flex-2"} />
      <div className="relative z-10 mx-auto w-full max-w-[31rem] px-6 pb-6">
        <Title>{title}</Title>
        <p role="status" className="text-balance text-muted-foreground">{about}</p>
        {children}
      </div>
      {/* As large as the room below the text allows. */}
      <div className={`pointer-events-none relative ${long ? "min-h-32 flex-2" : "flex-3"}`}>
        <Neck />
      </div>
    </div>
  );
}

const IN_THE_WAY: Partial<Record<SkillLink, string>> = {
  other: "Something called “pigeon” is already there. Pigeon leaves it alone. Move it away, then try again",
  turnedOff: "Claude Code has the plugin pigeon, but it is turned off. Turn it on there with /plugin",
};

/** Says what is written where before anything is. */
function Connect() {
  const { pigeon, state } = usePigeon();
  const mac = state.mac!;
  const { command, skill, state: now } = connectionOf(mac);
  const { commandProblem, skillProblem } = state;
  const inTheWay = IN_THE_WAY[mac.skillLink];
  const wrong = commandProblem !== null || skillProblem !== null || inTheWay !== undefined;
  /** The button goes away when it worked. */
  async function connect() {
    await pigeon.connect();
    if (document.activeElement === document.body) document.getElementById(TITLE)?.focus();
  }
  return (
    <>
      <ul className="mt-5 overflow-clip rounded-field bg-muted text-left">
        <Line need={commandProblem ? "wrong" : command} name="Adds a link in ~/.local/bin" about={commandProblem ? `Didn't work: ${commandProblem}` : "The command pigeon, with it a session sends its questions"} />
        <Line
          need={skillProblem ? "wrong" : skill}
          name="Adds a link in ~/.claude/skills"
          about={inTheWay ?? (skillProblem ? `Didn't work: ${skillProblem}` : "The skill /pigeon, with it a session knows how to ask")}
        />
      </ul>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Button className="bg-foreground text-background hover:bg-foreground active:bg-foreground" onClick={() => void connect()}>
          {wrong ? "Try again" : now === "half" ? "Add what is missing" : "Connect Claude"}
        </Button>
        {mac.skillLink === "other" && <Button onClick={() => pigeon.showSkillLink()}>Show in Finder</Button>}
      </div>
      <p className="mt-3 text-small text-balance text-muted-foreground">
        Nothing else changes, also not your CLAUDE.md and settings.json. “Disconnect” in the settings takes it all back.
      </p>
      <p className="mt-2 text-small text-balance text-muted-foreground">
        Sessions may then use this skill without asking you. Outside auto mode, Claude Code may still ask before a question is sent.
      </p>
    </>
  );
}

function Line({ need, name, about }: { need: Need; name: string; about: string }) {
  return (
    <li className="relative flex items-start gap-3 px-4 py-[11px] not-first:before:absolute not-first:before:inset-x-0 not-first:before:top-0 not-first:before:h-px not-first:before:bg-secondary">
      {need !== "missing" && (
        <span className={`mt-px grid size-5 shrink-0 place-items-center rounded-full ${need === "there" ? "bg-answered text-background" : "bg-blocked text-on-blocked"}`}>
          {need === "there" ? <CheckIcon className="size-3" /> : <ProblemIcon className="size-3" />}
        </span>
      )}
      <span className="min-w-0 wrap-anywhere">
        <span className="block font-semibold">
          {name}
          {need === "there" && <span className="sr-only">, done</span>}
        </span>
        <span role="status" className="block text-small text-muted-foreground">{about}</span>
      </span>
    </li>
  );
}
