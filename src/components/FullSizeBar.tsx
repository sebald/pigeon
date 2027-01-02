import type { CSSProperties, ReactNode, Ref } from 'react';

import { ButtonGroup } from '@/components/ui/button-group';
import { CloseButton, DialogTitle } from '@/components/ui/dialog';
import { Toggle } from '@/components/ui/toggle';
import { cn } from '@/lib/utils';

import { usePigeon } from '../context';
import { ariaKeys, caps } from '../keys';
import { largeOnes } from '../pictures';
import { isWaiting, QUESTION, type View } from '../state';
import type { Thread } from '../types.gen';
import { FullSizeAnswers } from './FullSizeAnswers';
import { Key } from './Key';

type Props = { thread: Thread; view: Extract<View, { kind: 'full' }> };

/** Below a picture or a text in full size: what belongs to it, the title and the answers. `height`: of what is above. */
export function FullSizeBar({
  thread,
  view,
  height,
  children,
}: Props & { height: number; children: ReactNode }) {
  const { state } = usePigeon();
  const { title } = thread.question;
  return (
    <div
      data-full-bar
      className="relative isolate flex min-h-[58px] flex-wrap items-center gap-x-3.5 gap-y-2 px-4 py-2"
      // The list stays below the x, which grows with the text, unless the window is very low.
      style={
        {
          '--room': `max(${height}px - 3.625rem, ${Math.min(height - 8, 240)}px)`,
        } as CSSProperties
      }
    >
      <div className="fades absolute inset-0 -z-10 bg-background" />
      {children}
      {/* Never takes room from the picture: it is only there where some is left, and two small lines are as high as a button. */}
      <DialogTitle className="sr-only">{title}</DialogTitle>
      <div
        aria-hidden
        data-full-title
        className="fades @container -ml-3.5 flex min-w-0 flex-[1_1_0] justify-end text-small leading-[1.4] text-muted-foreground"
      >
        {/* Not aligned right: Chrome puts the … outside then, where it is cut off. */}
        <span className="ml-3.5 hidden wrap-anywhere @min-[8rem]:line-clamp-2">
          {title}
        </span>
      </div>
      {isWaiting(state, thread.number) && (
        <FullSizeAnswers thread={thread} view={view} />
      )}
    </div>
  );
}

/** The names of everything full size goes through. Not there for a single one. */
export function Picker({ label, thread, view }: Props & { label: string }) {
  const { pigeon, state } = usePigeon();
  const { settings } = state;
  const all = largeOnes(thread.question);
  if (all.length < 2) return null;
  return (
    <Group label={label}>
      <Key caps={caps('left', settings)} className="mx-1.5" />
      {all.map(({ label, option }, i) => {
        // Once it is answered nothing is recommended any more.
        const recommended =
          !thread.answer &&
          option !== null &&
          option.id === thread.question.recommend?.option;
        return (
          <Toggle
            key={i}
            variant={recommended ? 'ghost-recommend' : 'ghost'}
            size="bar"
            pressed={i === view.shot}
            title={recommended ? 'Recommended' : undefined}
            onPressedChange={() =>
              pigeon.dispatch({ type: 'show', view: { ...view, shot: i } })
            }
          >
            {label}
            {recommended && <span className="sr-only">Recommended</span>}
          </Toggle>
        );
      })}
      <Key caps={caps('right', settings)} className="mx-1.5" />
    </Group>
  );
}

export function CloseFullSize() {
  const { pigeon, state } = usePigeon();
  return (
    <CloseButton
      // The focus line stays on the button, because the picture can have any colour.
      // On top: in a very low window, 200 % in a small one, the bar reaches up to it.
      className="fades absolute top-3.5 right-3.5 z-10 -outline-offset-4"
      aria-keyshortcuts={ariaKeys('close', state.settings)}
      onClick={() => pigeon.dispatch({ type: 'show', view: QUESTION })}
    />
  );
}

export function Group({
  label,
  className,
  children,
  ref,
}: {
  label: string;
  className?: string;
  children?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}) {
  return (
    <ButtonGroup
      ref={ref}
      aria-label={label}
      className={cn('fades', className)}
    >
      {children}
    </ButtonGroup>
  );
}
