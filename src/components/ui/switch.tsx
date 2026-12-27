import { Switch as SwitchPrimitive } from "@base-ui/react/switch";

type Props = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  "aria-labelledby": string;
  "aria-describedby": string;
};

/** Inside a `group/switch` it already answers when the pointer is anywhere on that, because a click there turns it too. */
export function Switch({ checked, onChange, ...names }: Props) {
  return (
    <SwitchPrimitive.Root
      checked={checked}
      onCheckedChange={onChange}
      className="switch inline-flex h-6 w-10 shrink-0 items-center rounded-full bg-secondary p-[3px] inset-ring-[1.5px] inset-ring-muted-foreground data-checked:bg-primary data-checked:inset-ring-0 not-data-checked:group-hover/switch:bg-secondary-hover data-checked:group-hover/switch:bg-primary-hover not-data-checked:group-active/switch:bg-secondary-press data-checked:group-active/switch:bg-primary-press"
      {...names}
    >
      <SwitchPrimitive.Thumb className="switch-thumb block size-[18px] rounded-full bg-muted-foreground data-checked:translate-x-4 data-checked:bg-primary-foreground group-hover/switch:scale-110" />
    </SwitchPrimitive.Root>
  );
}
