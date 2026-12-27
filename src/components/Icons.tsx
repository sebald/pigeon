import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import ArrowDown from "@hugeicons/core-free-icons/ArrowDown02Icon";
import ArrowLeft from "@hugeicons/core-free-icons/ArrowLeft02Icon";
import ArrowRight from "@hugeicons/core-free-icons/ArrowRight02Icon";
import ArrowUp from "@hugeicons/core-free-icons/ArrowUp02Icon";
import Shift from "@hugeicons/core-free-icons/ArrowUpBigIcon";
import Cancel from "@hugeicons/core-free-icons/Cancel01Icon";
import Chevron from "@hugeicons/core-free-icons/ArrowRight01Icon";
import Command from "@hugeicons/core-free-icons/CommandIcon";
import Return from "@hugeicons/core-free-icons/CornerDownLeftIcon";
import Information from "@hugeicons/core-free-icons/InformationCircleIcon";
import Minus from "@hugeicons/core-free-icons/MinusSignIcon";
import Plus from "@hugeicons/core-free-icons/PlusSignIcon";
import SidebarLeft from "@hugeicons/core-free-icons/SidebarLeftIcon";
import Tick from "@hugeicons/core-free-icons/Tick02Icon";

/** All icons of the app: Hugeicons, stroke rounded. One file each, the package has thousands. */
const make = (icon: IconSvgElement, strokeWidth: number) =>
  function Icon({ className = "size-4" }: { className?: string }) {
    return <HugeiconsIcon icon={icon} strokeWidth={strokeWidth} aria-hidden className={`shrink-0 ${className}`} />;
  };

export const CheckIcon = make(Tick, 2.75);
export const CloseIcon = make(Cancel, 2.25);
export const InfoIcon = make(Information, 2);
export const ListIcon = make(SidebarLeft, 1.75);
export const MoreIcon = make(Chevron, 2);
export const MinusIcon = make(Minus, 2.25);
export const PlusIcon = make(Plus, 2.25);

/** On a key of 11 px this is 1.1 px, exactly the lines of Geist Mono 500 beside it. */
const LIKE_LETTERS = 2.42;

/** The signs on keys that are drawn, not written. */
export const SIGNS: Record<string, ReturnType<typeof make>> = {
  "⌘": make(Command, LIKE_LETTERS), "⇧": make(Shift, LIKE_LETTERS), "↵": make(Return, LIKE_LETTERS),
  "↑": make(ArrowUp, LIKE_LETTERS), "↓": make(ArrowDown, LIKE_LETTERS), "←": make(ArrowLeft, LIKE_LETTERS), "→": make(ArrowRight, LIKE_LETTERS),
};
