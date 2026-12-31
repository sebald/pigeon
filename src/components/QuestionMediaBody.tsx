import type { RefObject } from 'react';

import type { Layout, Shot } from '../pictures';
import type { TextOption } from '../texts';
import type { Thread } from '../types.gen';
import type { TextPlan } from '../use-text-plan';
import { OneText } from './OneText';
import { Pictures } from './Pictures';
import { Texts } from './Texts';

type Props = {
  thread: Thread;
  pictures: Shot[];
  texts: TextOption[];
  shown: string | null;
  plan: Layout | undefined;
  textPlan: TextPlan | undefined;
  meant: string | null;
  /** Defined on answered questions to mark what was chosen and disable answering. */
  taken?: string | null;
  listRef: RefObject<HTMLUListElement | null>;
  tilesRef: RefObject<HTMLElement | null>;
};

/** Shared visual/text option media layout used by both QuestionView and Finished. */
export function QuestionMediaBody({
  thread,
  pictures,
  texts,
  shown,
  plan,
  textPlan,
  meant,
  taken,
  listRef,
  tilesRef,
}: Props) {
  const { question } = thread;
  return (
    <>
      {pictures.length > 0 && (
        <Pictures
          ref={listRef}
          question={question}
          shots={pictures}
          plan={plan}
          meant={meant}
          taken={taken}
        />
      )}
      {shown && (
        <OneText
          ref={tilesRef}
          thread={thread}
          shown={shown}
          height={textPlan?.height}
          meant={meant}
          taken={taken}
        />
      )}
      {texts.length > 0 && !shown && (
        <Texts
          ref={tilesRef}
          question={question}
          plan={textPlan}
          meant={meant}
          taken={taken}
        />
      )}
    </>
  );
}
