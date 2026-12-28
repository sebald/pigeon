import type { Mac } from "./bridge";

/** The two things a Claude session needs: the command and the skill. `wrong`: only the user can make room for it. */
export type Need = "there" | "missing" | "wrong";
export type Connection = {
  /** `off`: this copy can't, then nothing is offered. `homeless`: the app has to be moved first. */
  state: "off" | "homeless" | "none" | "half" | "ready";
  command: Need;
  skill: Need;
};

export function connectionOf({ command, skillLink }: Mac): Connection {
  const needs: Pick<Connection, "command" | "skill"> = {
    // One of the user's with that name is put aside, what it does nobody knows.
    command: command === "linked" ? "there" : "missing",
    skill: skillLink === "linked" || skillLink === "installed" ? "there" : skillLink === "other" || skillLink === "turnedOff" ? "wrong" : "missing",
  };
  const there = [needs.command, needs.skill].filter((need) => need === "there").length;
  if (there === 2) return { ...needs, state: "ready" };
  if (command === "off" || skillLink === "off") return { ...needs, state: "off" };
  if (command === "homeless" || skillLink === "homeless") return { ...needs, state: "homeless" };
  return { ...needs, state: there === 1 ? "half" : "none" };
}

export const isReady = (mac: Mac | null) => mac !== null && connectionOf(mac).state === "ready";
