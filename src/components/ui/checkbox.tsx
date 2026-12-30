import { Checkbox as CheckboxPrimitive } from '@base-ui/react/checkbox';
import type { ComponentProps } from 'react';

import { cva, type VariantProps } from '@/lib/utils';

import { CheckIcon } from '../Icons';

const checkboxBoxVariants = cva({
  base: 'tick-box mt-px grid size-[1.1875rem] shrink-0 place-items-center rounded-[7px] border-[1.5px] text-background',
  variants: {
    checked: {
      true: 'border-answered bg-answered',
      false: 'border-muted-foreground',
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

type CheckboxProps = Omit<
  CheckboxPrimitive.Root.Props,
  'checked' | 'onCheckedChange' | 'onChange'
> & {
  checked: boolean;
  onChange: (checked: boolean) => void;
};

/** Standalone Base UI checkbox with Pigeon's single-stroke tick animation. */
function Checkbox({ checked, onChange, className, ...props }: CheckboxProps) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      checked={checked}
      onCheckedChange={onChange}
      data-on={checked || undefined}
      className={checkboxBoxVariants({
        checked,
        className: ['pressable', className],
      })}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        keepMounted
        className="grid place-items-center"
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
