import type { ReactNode } from 'react';

import { Badge } from '@/components/ui/badge';
import { CheckboxBox, CheckboxCard } from '@/components/ui/checkbox';
import {
  QuestionnaireChoice,
  QuestionnaireChoiceDescription,
  QuestionnaireChoiceLabel,
  QuestionnaireChoices,
  questionnaireChoiceVariants,
} from '@/components/ui/questionnaire';

import { usePigeon } from '../context';
import { useRowRoom } from '../key-room';
import { optionAriaKeys, optionCaps, optionLetter, optionWhere } from '../keys';
import { Key } from './Key';
import { NoteSign, PlusNote, useNoted } from './Noted';

type RowOption = {
  id: string;
  button: string;
  explanation?: ReactNode;
};

/** The letter of a row: a key, or only the letter where keys with letters are off. Both are as wide. Screen readers hear it first, see SpokenLetter. */
function Letter({ id }: { id: string }) {
  const { settings } = usePigeon().state;
  if (settings.letterKeys)
    return <Key caps={[optionLetter(id)]} className="mt-px" />;
  // Pressed, the row is too dark for grey words.
  return (
    <span
      aria-hidden
      data-letter
      className="w-[1.171875rem] shrink-0 text-center font-semibold text-muted-foreground group-active/option:text-foreground group-data-down/option:text-foreground"
    >
      {optionLetter(id)}
    </span>
  );
}

/** Not where the words say it themselves: "Use A". */
function SpokenLetter({ id, words }: { id: string; words: string }) {
  const letter = optionLetter(id);
  if (words.split(/[^\p{L}\p{N}]+/u).includes(letter)) return null;
  return <span className="sr-only">{letter}: </span>;
}

type ChoiceRowsProps = {
  options: RowOption[];
  recommended: string | null;
  /** Cmd + Return would take it. */
  meant: string | null;
  label: string;
  className?: string;
  /** `card`: they lie on a grey card, so they are light. */
  surface?: 'muted' | 'card';
  /** Was taken. While its card is put away the others step back. */
  given?: string | null;
  /** Belong to another part than the open one: what is written isn't for them. */
  waits?: boolean;
};

/** Single-choice options made of words, one below the other, with room to say what each one means. */
export function ChoiceRows({
  options,
  recommended,
  meant,
  label,
  className,
  surface = 'muted',
  given,
  waits,
}: ChoiceRowsProps) {
  const { pigeon, state } = usePigeon();
  const { settings } = state;
  const noted = useNoted() && !waits;
  const list = useRowRoom(noted);

  return (
    <QuestionnaireChoices ref={list} aria-label={label} className={className}>
      {options.map(({ id, button, explanation }) => {
        const best = id === recommended;
        const tinted = best && settings.recommendedStandsOut;
        return (
          <li
            key={id}
            data-option={id}
            data-left={(given && given !== id) || undefined}
          >
            <QuestionnaireChoice
              surface={surface}
              highlighted={tinted}
              data-stop={id}
              data-heavy
              data-noted={noted || undefined}
              aria-keyshortcuts={optionAriaKeys(
                id,
                id === meant,
                settings,
                noted,
              )}
              onClick={() => pigeon.choose(id)}
            >
              <SpokenLetter id={id} words={button} />
              <Letter id={id} />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-3">
                  <QuestionnaireChoiceLabel data-words>
                    {button}
                    <PlusNote />
                    {noted && <span className="sr-only">, with your note</span>}
                  </QuestionnaireChoiceLabel>
                  {best && (
                    <Badge
                      variant={tinted ? 'recommend-solid' : 'recommend'}
                      size="md"
                    >
                      Recommended
                    </Badge>
                  )}
                  {id === meant && (
                    <Key
                      caps={optionCaps(id, true, settings, noted)}
                      where={optionWhere(true, settings, noted)}
                    />
                  )}
                </span>
                {explanation && (
                  <QuestionnaireChoiceDescription>
                    {explanation}
                  </QuestionnaireChoiceDescription>
                )}
              </span>
              <NoteSign />
            </QuestionnaireChoice>
          </li>
        );
      })}
    </QuestionnaireChoices>
  );
}

type ChecklistRowsProps = {
  options: RowOption[];
  /** Currently ticked option IDs. */
  ticked: string[];
  /** Stays on its rows, whatever is ticked. */
  recommended: string[];
  label: string;
  className?: string;
  surface?: 'muted' | 'card';
};

/** Any number of them: every row is a checkbox. */
export function ChecklistRows({
  options,
  ticked,
  recommended,
  label,
  className,
  surface = 'muted',
}: ChecklistRowsProps) {
  const { pigeon, state } = usePigeon();
  const { settings } = state;

  // A tick doesn't send anything, so nothing goes along with it: no "+ note" here.
  return (
    <QuestionnaireChoices aria-label={label} className={className}>
      {options.map(({ id, button, explanation }) => {
        const checked = ticked.includes(id);
        return (
          <li key={id} data-option={id}>
            <CheckboxCard
              checked={checked}
              onChange={() => pigeon.choose(id)}
              data-stop={id}
              data-heavy
              aria-keyshortcuts={optionAriaKeys(id, false, settings, false)}
              className={questionnaireChoiceVariants({ surface })}
            >
              <SpokenLetter id={id} words={button} />
              <CheckboxBox checked={checked} />
              <span className="@container min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-3">
                  {/* Only as wide as its words, so the label comes right after them. */}
                  <QuestionnaireChoiceLabel
                    data-words
                    className="flex-initial @max-[8rem]:basis-full"
                  >
                    {button}
                  </QuestionnaireChoiceLabel>
                  {recommended.includes(id) && (
                    // Its one word needs 7.3rem. Where the name has less room, it goes on below the letter, and then below the box too.
                    <Badge
                      variant="recommend"
                      size="md"
                      className="@max-[8rem]:-mr-8 @max-[5.5rem]:-ml-[1.9375rem]"
                    >
                      Recommended
                    </Badge>
                  )}
                </span>
                {explanation && (
                  <QuestionnaireChoiceDescription>
                    {explanation}
                  </QuestionnaireChoiceDescription>
                )}
              </span>
              <Letter id={id} />
            </CheckboxCard>
          </li>
        );
      })}
    </QuestionnaireChoices>
  );
}
