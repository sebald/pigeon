import { Checkbox as CheckboxPrimitive } from '@base-ui/react/checkbox';
import type { ComponentProps, ReactNode } from 'react';

import { cn, cva, type VariantProps } from '@/lib/utils';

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
  CheckboxPrimitive.Root.Props,
  'checked' | 'onCheckedChange' | 'onChange' | 'render' | 'children'
> & {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
};

/** Full-row clickable checkbox backed by Base UI Checkbox with native button semantics. */
function CheckboxCard({
  checked,
  onChange,
  className,
  children,
  ...props
}: CheckboxCardProps) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox-card"
      render={<button type="button" />}
      nativeButton
      checked={checked}
      onCheckedChange={onChange}
      className={cn(className)}
      {...props}
    >
      {children}
    </CheckboxPrimitive.Root>
  );
}

export { Checkbox, CheckboxBox, checkboxBoxVariants, CheckboxCard };
