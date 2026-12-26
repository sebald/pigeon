import { Switch as SwitchPrimitive } from "@base-ui/react/switch";

type Props = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  "aria-labelledby": string;
  "aria-describedby": string;
};

export function Switch({ checked, onChange, ...names }: Props) {
  return (
    <SwitchPrimitive.Root
      checked={checked}
      onCheckedChange={onChange}
      className="inline-flex h-6 w-10 shrink-0 cursor-default items-center rounded-full bg-secondary p-[3px] inset-ring-[1.5px] inset-ring-muted-foreground data-checked:bg-primary data-checked:inset-ring-0"
      {...names}
    >
      <SwitchPrimitive.Thumb className="switch-thumb block size-[18px] rounded-full bg-muted-foreground data-checked:translate-x-4 data-checked:bg-primary-foreground" />
    </SwitchPrimitive.Root>
  );
}
