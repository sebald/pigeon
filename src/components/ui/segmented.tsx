import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import type { ReactNode } from "react";

export type Choice<Value> = {
  value: Value;
  label: ReactNode;
  /** What a screen reader says, if the label is only signs. */
  spoken?: string;
};

type Props<Value> = {
  value: Value;
  choices: Choice<Value>[];
  onChange: (value: Value) => void;
  "aria-labelledby": string;
  "aria-describedby": string;
};

/** All choices side by side. Arrows change it, Tab goes on. */
export function Segmented<Value>({ value, choices, onChange, ...names }: Props<Value>) {
  return (
    <RadioGroup
      value={value}
      onValueChange={onChange}
      className="flex max-w-full flex-wrap rounded-button bg-secondary p-[3px]"
      {...names}
    >
      {choices.map((choice) => (
        <Radio.Root
          key={String(choice.value)}
          value={choice.value}
          aria-label={choice.spoken}
          className="inline-flex min-h-7 cursor-default items-center rounded-[10px] px-3 font-semibold select-none hover:bg-secondary-hover data-checked:bg-primary data-checked:text-primary-foreground"
        >
          {choice.label}
        </Radio.Root>
      ))}
    </RadioGroup>
  );
}
