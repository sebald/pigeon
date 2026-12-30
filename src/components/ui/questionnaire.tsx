import type { ComponentProps } from 'react';

import { cn, cva, type VariantProps } from '@/lib/utils';

const questionnaireChoiceVariants = cva({
  base: 'group/option pressable relative flex w-full items-start gap-3 rounded-field px-4 py-3 text-left',
  variants: {
    surface: {
      muted: 'bg-muted',
      card: 'bg-background',
    },
    highlighted: {
      true: 'bg-recommend-tint hover:bg-recommend-tint-hover',
      // Only here: a highlighted row keeps its tint while pressed.
      false:
        'hover:bg-secondary active:bg-secondary-hover data-down:bg-secondary-hover',
    },
  },
  defaultVariants: {
    surface: 'muted',
    highlighted: false,
  },
});

function Questionnaire({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="questionnaire"
      className={cn('@container relative max-w-[47.5rem]', className)}
      {...props}
    />
  );
}

function QuestionnaireItem({ className, ...props }: ComponentProps<'li'>) {
  return <li data-slot="questionnaire-item" className={className} {...props} />;
}

function QuestionnaireTitle({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      data-slot="questionnaire-title"
      className={cn('font-heading text-dialog font-semibold', className)}
      {...props}
    />
  );
}

function QuestionnaireDescription({
  className,
  ...props
}: ComponentProps<'p'>) {
  return (
    <p
      data-slot="questionnaire-description"
      className={cn('text-pretty text-muted-foreground', className)}
      {...props}
    />
  );
}

function QuestionnaireChoices({ className, ...props }: ComponentProps<'ul'>) {
  return (
    <ul
      data-slot="questionnaire-choices"
      className={cn('my-4 grid max-w-[47.5rem] gap-2.5', className)}
      {...props}
    />
  );
}

type QuestionnaireChoiceProps = ComponentProps<'button'> &
  VariantProps<typeof questionnaireChoiceVariants>;

function QuestionnaireChoice({
  surface,
  highlighted,
  className,
  ...props
}: QuestionnaireChoiceProps) {
  return (
    <button
      type="button"
      data-slot="questionnaire-choice"
      className={questionnaireChoiceVariants({
        surface,
        highlighted,
        className,
      })}
      {...props}
    />
  );
}

function QuestionnaireChoiceLabel({
  className,
  ...props
}: ComponentProps<'b'>) {
  return (
    <b
      data-slot="questionnaire-choice-label"
      className={cn('flex-[1_0_min(100%,6rem)] font-semibold', className)}
      {...props}
    />
  );
}

function QuestionnaireChoiceDescription({
  className,
  ...props
}: ComponentProps<'span'>) {
  // Pressed, the row is too dark for grey words.
  return (
    <span
      data-slot="questionnaire-choice-description"
      className={cn(
        'block text-pretty text-muted-foreground group-active/option:text-foreground group-data-down/option:text-foreground',
        className,
      )}
      {...props}
    />
  );
}

export {
  Questionnaire,
  QuestionnaireChoice,
  QuestionnaireChoiceDescription,
  QuestionnaireChoiceLabel,
  QuestionnaireChoices,
  questionnaireChoiceVariants,
  QuestionnaireDescription,
  QuestionnaireItem,
  QuestionnaireTitle,
};
