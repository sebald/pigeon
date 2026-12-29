import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useKeyRoom } from "../key-room";
import type { Where } from "../keys";
import { Key } from "./Key";
import { NoteSign, PlusNote, useNoted, spoken } from "./Noted";

type Props = Omit<ComponentProps<typeof Button>, "children" | "className"> & {
  words: string;
  caps: string[];
  where: Where[];
  /** Its key also works in the note field: once something is written, or always. */
  works?: "noted" | "always";
  /** With something written it is ⌘ ↵ instead of ↵ alone. */
  wider?: boolean;
  /** Of its place, of the button, and of what is in it. */
  className?: string;
  button?: string;
  inner?: string;
};

/** A button that answers. It shows its key where that works, and says when the note goes along: key-room.ts */
export function KeyedButton({ words, caps, where, works, wider, className, button, inner, ...props }: Props) {
  const noted = useNoted();
  const place = useKeyRoom(caps, noted);
  return (
    <div ref={place} data-noted={noted || undefined} data-works={works} data-wider={wider || undefined} className={cn("keyed relative", className)}>
      <Button className={cn("min-w-0 shrink grow overflow-clip", button)} aria-label={spoken(words, noted)} {...props}>
        <span className={cn("inline-flex items-center gap-1.5", inner)}>
          {words}
          <PlusNote />
          <Key caps={caps} where={where} />
        </span>
      </Button>
      <NoteSign />
    </div>
  );
}
