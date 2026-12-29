import {
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type Ref,
} from 'react';

import { usePigeon } from '../context';
import type { View } from '../state';
import { textsOf } from '../texts';
import type { Thread } from '../types.gen';
import { Edge } from './Edge';
import type { FullSizeHandle } from './FullSize';
import { CloseFullSize, FullSizeBar, Picker } from './FullSizeBar';

type Props = {
  ref: Ref<FullSizeHandle>;
  thread: Thread;
  view: Extract<View, { kind: 'full' }>;
};

/** Full size for a text one can choose: all of it, as wide as reads well. Up and down scroll instead of moving a picture. */
export function LargeText({ ref, thread, view }: Props) {
  const { pigeon } = usePigeon();
  const { number, question, answer } = thread;
  const option = textsOf(question)[view.shot];
  const area = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(innerHeight - 58);
  const shown = option?.id;

  useImperativeHandle(ref, () => ({
    move: (_, dy) => area.current?.scrollBy(0, -dy),
    playOrPause: () => false,
  }));

  useLayoutEffect(() => {
    const observer = new ResizeObserver(() =>
      setHeight(area.current!.clientHeight),
    );
    observer.observe(area.current!);
    return () => observer.disconnect();
  }, []);

  // The next one starts at its top, and is the one that stands in the question afterwards.
  useLayoutEffect(() => {
    area.current!.scrollTop = 0;
    if (shown) pigeon.dispatch({ type: 'read', number, option: shown });
  }, [pigeon, number, shown]);

  if (!option) return null;
  const name = option.id === 'today' ? 'Today' : option.id;
  const recommended = !answer && option.id === question.recommend?.option;
  const yours = option.id === answer?.option;

  return (
    <>
      <div className="fades absolute inset-0 bg-background" />
      <div
        ref={area}
        role="region"
        aria-label={`Text ${option.id === 'today' ? 'of today' : name}`}
        tabIndex={0}
        className="fades scrolls relative isolate min-h-0 overflow-y-auto px-10 pt-14 pb-10 -outline-offset-4! small:px-5"
        onClick={() =>
          view.answers &&
          pigeon.dispatch({ type: 'show', view: { ...view, answers: false } })
        }
      >
        <Edge side="top" />
        <div className="mx-auto max-w-[36rem]">
          <p className="flex flex-wrap gap-x-[9px]">
            <b className="font-bold">{name}</b>
            {recommended && (
              <span className="font-bold text-recommend">Recommended</span>
            )}
            {yours && (
              <span className="font-bold text-answered">You chose this</span>
            )}
          </p>
          {option.explanation && (
            <p className="text-pretty wrap-break-word text-muted-foreground">
              {option.explanation}
            </p>
          )}
          <p className="mt-5 text-[1.125rem] leading-[1.6] wrap-break-word whitespace-pre-line [unicode-bidi:plaintext]">
            {option.text}
          </p>
        </div>
        <Edge side="bottom" />
      </div>
      <CloseFullSize />
      <FullSizeBar thread={thread} view={view} height={height}>
        <Picker label="Texts" thread={thread} view={view} />
      </FullSizeBar>
      <p aria-live="polite" className="sr-only">
        {name}
        {recommended && ', recommended'}
      </p>
    </>
  );
}
