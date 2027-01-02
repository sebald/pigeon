import Alert from '@hugeicons/core-free-icons/Alert02Icon';
import ArrowDown from '@hugeicons/core-free-icons/ArrowDown02Icon';
import Expand from '@hugeicons/core-free-icons/ArrowExpand01Icon';
import ArrowLeft from '@hugeicons/core-free-icons/ArrowLeft02Icon';
import Chevron from '@hugeicons/core-free-icons/ArrowRight01Icon';
import ArrowRight from '@hugeicons/core-free-icons/ArrowRight02Icon';
import ArrowUp from '@hugeicons/core-free-icons/ArrowUp02Icon';
import Shift from '@hugeicons/core-free-icons/ArrowUpBigIcon';
import Cancel from '@hugeicons/core-free-icons/Cancel01Icon';
import CancelCircle from '@hugeicons/core-free-icons/CancelCircleIcon';
import ChatGpt from '@hugeicons/core-free-icons/ChatGptIcon';
import CheckCheck from '@hugeicons/core-free-icons/CheckCheckIcon';
import CheckList from '@hugeicons/core-free-icons/CheckListIcon';
import CheckCircle from '@hugeicons/core-free-icons/CheckmarkCircle02Icon';
import Claude from '@hugeicons/core-free-icons/ClaudeIcon';
import Command from '@hugeicons/core-free-icons/CommandIcon';
import Feedback from '@hugeicons/core-free-icons/Comment01Icon';
import Preferences from '@hugeicons/core-free-icons/ComputerSettingsIcon';
import Return from '@hugeicons/core-free-icons/CornerDownLeftIcon';
import Cleanup from '@hugeicons/core-free-icons/Delete02Icon';
import Exclamation from '@hugeicons/core-free-icons/ExclamationMarkIcon';
import Page from '@hugeicons/core-free-icons/File02Icon';
import PullRequest from '@hugeicons/core-free-icons/GitPullRequestIcon';
import Hand from '@hugeicons/core-free-icons/HandIcon';
import History from '@hugeicons/core-free-icons/HistoryIcon';
import Information from '@hugeicons/core-free-icons/InformationCircleIcon';
import Layers from '@hugeicons/core-free-icons/Layers01Icon';
import Message from '@hugeicons/core-free-icons/MessageQuestionIcon';
import Answering from '@hugeicons/core-free-icons/MessageSquareReplyIcon';
import Minus from '@hugeicons/core-free-icons/MinusSignIcon';
import Note from '@hugeicons/core-free-icons/Note01Icon';
import Option from '@hugeicons/core-free-icons/OptionIcon';
import Appearance from '@hugeicons/core-free-icons/PaintBoardIcon';
import Play from '@hugeicons/core-free-icons/PlayIcon';
import Plus from '@hugeicons/core-free-icons/PlusSignIcon';
import SidebarLeft from '@hugeicons/core-free-icons/SidebarLeftIcon';
import Split from '@hugeicons/core-free-icons/SplitIcon';
import Thumbs from '@hugeicons/core-free-icons/ThumbsUpDownIcon';
import Tick from '@hugeicons/core-free-icons/Tick02Icon';
import Volume from '@hugeicons/core-free-icons/VolumeHighIcon';
import VolumeOff from '@hugeicons/core-free-icons/VolumeOffIcon';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import type { ReactElement } from 'react';

import type { Kind } from '../kinds';
import type { Filter } from '../state';
import { HourglassIcon } from './Hourglass';
import { TrayIcon } from './Tray';

/** All icons of the app: Hugeicons, stroke rounded. One file each, the package has thousands. */
const make = (icon: IconSvgElement, strokeWidth: number, turned = '') =>
  function Icon({ className = 'size-4' }: { className?: string }) {
    return (
      <HugeiconsIcon
        icon={icon}
        strokeWidth={strokeWidth}
        aria-hidden
        className={`shrink-0 ${turned} ${className}`}
      />
    );
  };

export const InformationIcon = make(Information, 2);
export const WarningIcon = make(Alert, 2);
export const ErrorIcon = make(CancelCircle, 2);
export const CheckCircleIcon = make(CheckCircle, 2);
export const AppearanceIcon = make(Appearance, 2);
export const AnsweringIcon = make(Answering, 2);
export const CleanupIcon = make(Cleanup, 2);
export const PreferencesIcon = make(Preferences, 2);
export const FeedbackIcon = make(Feedback, 2);
export const ClaudeIcon = make(Claude, 2.25);
export const CodexIcon = make(ChatGpt, 1.85);
/** Google's own, from https://antigravity.google/press. The margin makes it as wide as the other two. */
export const AntigravityIcon = ({
  className = 'size-4',
}: {
  className?: string;
}) => (
  <svg viewBox="-3 -3 213 213" aria-hidden className={`shrink-0 ${className}`}>
    <path
      fill="currentColor"
      d="M175.277 181.636C185.19 189.071 200.06 184.115 186.429 170.484C145.536 130.83 154.211 21.7824 103.404 21.7824C52.598 21.7824 61.2722 130.83 20.3793 170.484C5.50921 185.354 21.6185 189.071 31.532 181.636C69.9465 155.614 67.4681 109.764 103.404 109.764C139.34 109.764 136.862 155.614 175.277 181.636Z"
    />
  </svg>
);
export const agentIcons = {
  Claude: ClaudeIcon,
  Codex: CodexIcon,
  Antigravity: AntigravityIcon,
};

export const CheckCheckIcon = make(CheckCheck, 2.5);
export const CheckIcon = make(Tick, 2.75);
export const CloseIcon = make(Cancel, 2.25);
/** An exclamation mark upside down: the set has no "i" without a circle. */
export const InfoIcon = make(Exclamation, 2.25, 'rotate-180');
export const ProblemIcon = make(Exclamation, 2.25);
export const ListIcon = make(SidebarLeft, 1.75);
export const MoreIcon = make(Chevron, 2);
export const MinusIcon = make(Minus, 2.25);
export const PlusIcon = make(Plus, 2.25);
export const HistoryIcon = make(History, 2);
export const ExpandIcon = make(Expand, 2);
/** What is written goes along, where there is no room to say so. */
export const NoteIcon = make(Note, 2.25);
export const PlayIcon = make(Play, 2);
export const SoundIcon = make(Volume, 2);
export const SoundOffIcon = make(VolumeOff, 2);

/** What a question without a picture asks for, in the list. */
export const KINDS: Record<Kind, ReturnType<typeof make>> = {
  pullRequest: make(PullRequest, 1.75),
  final: make(Alert, 1.75),
  text: make(Page, 1.75),
  onlyYou: make(Hand, 1.75),
  ownWords: make(Message, 1.75),
  several: make(CheckList, 1.75),
  /** A pile, like the cards in the open question. */
  parts: make(Layers, 1.75),
  yesNo: make(Thumbs, 1.75),
  /** From left to right. Upright it looks like a pull request. */
  choice: make(Split, 1.75, 'rotate-90'),
};

/** The three lists. Two of them look different with something in them. */
export const FILTER_ICONS: Record<
  Filter,
  (props: { className?: string; count?: number }) => ReactElement
> = {
  waiting: TrayIcon,
  answered: make(CheckCircle, 1.75),
  notPickedUp: HourglassIcon,
};

/** On a key of 11 px this is 1.1 px, exactly the lines of Geist Mono 500 beside it. */
const LIKE_LETTERS = 2.42;

/** The signs on keys that are drawn, not written. */
export const SIGNS: Record<string, ReturnType<typeof make>> = {
  '⌘': make(Command, LIKE_LETTERS),
  '⇧': make(Shift, LIKE_LETTERS),
  '⌥': make(Option, LIKE_LETTERS),
  '↵': make(Return, LIKE_LETTERS),
  '↑': make(ArrowUp, LIKE_LETTERS),
  '↓': make(ArrowDown, LIKE_LETTERS),
  '←': make(ArrowLeft, LIKE_LETTERS),
  '→': make(ArrowRight, LIKE_LETTERS),
};
