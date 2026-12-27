import { usePigeon } from "../context";
import { KeyLists } from "./KeySheet";

/** All keys, as long as Cmd is held. Only for the eye and never in the way: the sheet with "?" is the one for everybody. */
export function KeyPeek() {
  const { state } = usePigeon();
  return (
    <div
      aria-hidden
      data-open={state.peek || undefined}
      className={`peek pointer-events-none fixed inset-0 z-40 grid place-items-center p-4 ${state.settings.sidebarOpen ? "wide:left-(--list-width)" : ""}`}
    >
      <div className="max-h-full w-full max-w-[52rem] overflow-hidden rounded-dialog bg-popover px-[22px] pt-[18px] pb-1 text-popover-foreground shadow-(--shadow-toast)">
        {/* Nobody can scroll in it, so it has to fit. */}
        <KeyLists className="columns-2 text-small narrow:columns-1" />
      </div>
    </div>
  );
}
