import { Checkbox as CheckboxPrimitive } from '@base-ui/react/checkbox';
import type { ComponentProps } from 'react';

import { cn, cva, type VariantProps } from '@/lib/utils';

import { CheckIcon } from '../Icons';

const checkboxBoxVariants = cva({
  base: 'tick-box mt-px grid size-[1.1875rem] shrink-0 place-items-center rounded-[7px] border-[1.5px] text-primary-foreground',
  variants: {
    checked: {
      true: 'border-primary bg-primary',
      false: 'border-muted-foreground',
      /** Not a choice any more: it is connected. */
      done: 'border-answered bg-answered text-background',
    },
  },
  defaultVariants: {
    checked: false,
  },
});

type CheckboxBoxProps = ComponentProps<'span'> &
  VariantProps<typeof checkboxBoxVariants>;

/** Visual tick box shared by standalone Checkbox and full-row CheckboxCard. */
function CheckboxBox({
  checked = false,
  className,
  ...props
}: CheckboxBoxProps) {
  return (
    <span
      aria-hidden
      data-slot="checkbox-box"
      data-on={checked || undefined}
      className={checkboxBoxVariants({ checked, className })}
      {...props}
    >
      <CheckIcon className="draws size-3.5" />
    </span>
  );
}

/** The Checkbox from shadcn, with Pigeon's look and its tick, which is drawn in one stroke. */
function Checkbox({ className, ...props }: CheckboxPrimitive.Root.Props) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        checkboxBoxVariants(),
        // What can be clicked is bigger than what one sees, as in shadcn.
        'peer pressable relative after:absolute after:-inset-x-3 after:-inset-y-2 data-checked:border-primary data-checked:bg-primary data-disabled:cursor-not-allowed data-disabled:opacity-50',
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        // Always there, so that the tick can also be taken away in one stroke.
        keepMounted
        className="grid place-content-center text-current"
      >
        <CheckIcon className="draws size-3.5" />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}

type CheckboxCardProps = Omit<
  ComponentProps<'button'>,
  'type' | 'role' | 'aria-checked' | 'onClick' | 'onChange'
> & {
  checked: boolean;
  onChange: (checked: boolean) => void;
};

/**
 * A whole row one can tick. Not Base UI's Checkbox: that one swallows Return, and its
 * tabindex lets a click give the row the focus in WebKit, where Space then unticks it.
 */
function CheckboxCard({ checked, onChange, ...props }: CheckboxCardProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      data-slot="checkbox-card"
      onClick={() => onChange(!checked)}
      {...props}
    />
  );
}

export { Checkbox, CheckboxBox, checkboxBoxVariants, CheckboxCard };
