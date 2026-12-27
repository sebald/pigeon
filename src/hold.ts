/** Holding Cmd (or Ctrl) for a moment shows the numbers on the questions. */
export const HOLD_MS = 350;
/** And this much longer shows all keys. Whoever only wants a number is gone by then. */
export const PEEK_MS = 450;

export type Hold = "off" | "waiting" | "shown";

type Modifiers = { metaKey: boolean; ctrlKey: boolean; altKey: boolean; shiftKey: boolean };

export type HoldEvent =
  /** `ours`: the key does something in Pigeon. */
  | ({ type: "down"; key: string; ours: boolean } & Modifiers)
  | { type: "up"; key: string }
  | { type: "time" }
  /** The window lost the keyboard. macOS never tells about the release then. */
  | { type: "lost" };

const isMod = (key: string) => key === "Meta" || key === "Control";

export function hold(before: Hold, event: HoldEvent): Hold {
  switch (event.type) {
    case "down": {
      const alone = event.metaKey !== event.ctrlKey && !event.altKey && !event.shiftKey;
      if (isMod(event.key)) return alone ? "waiting" : "off";
      return before === "shown" && event.ours && (event.metaKey || event.ctrlKey) ? "shown" : "off";
    }
    case "up":
      return isMod(event.key) ? "off" : before;
    case "time":
      return before === "waiting" ? "shown" : before;
    case "lost":
      return "off";
  }
}
