import { Switch as SwitchPrimitive } from '@base-ui/react/switch';

import { cn } from '@/lib/utils';

import type { Named } from './named';

type Props = Omit<
  SwitchPrimitive.Root.Props,
  'checked' | 'onCheckedChange' | 'onChange' | keyof Named
> &
  Named & {
    checked: boolean;
    onChange: (checked: boolean) => void;
  };

export function Switch({ checked, onChange, className, ...props }: Props) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      checked={checked}
      onCheckedChange={onChange}
      className={cn(
        'inline-flex h-6 w-10 shrink-0 items-center rounded-full bg-secondary p-[3px] inset-ring-[1.5px] inset-ring-muted-foreground data-checked:bg-primary data-checked:inset-ring-0 data-disabled:cursor-default data-disabled:opacity-45',
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="switch-thumb block size-[18px] rounded-full bg-muted-foreground data-checked:translate-x-4 data-checked:bg-primary-foreground" />
    </SwitchPrimitive.Root>
  );
}
