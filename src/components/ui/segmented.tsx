import { Radio } from '@base-ui/react/radio';
import { RadioGroup } from '@base-ui/react/radio-group';
import { useLayoutEffect, useRef, type ReactNode } from 'react';

import { cn } from '@/lib/utils';
import { lessMotion } from '@/motion';
import { run, softFor, Spring } from '@/spring';

import type { Named } from './named';

export type Choice<Value> = {
  value: Value;
  label: ReactNode;
  /** What a screen reader says, if the label is only signs. */
  spoken?: string;
};

type Props<Value> = Omit<
  RadioGroup.Props,
  'value' | 'onValueChange' | 'onChange' | 'children' | keyof Named
> &
  Named & {
    value: Value;
    choices: Choice<Value>[];
    onChange: (value: Value) => void;
  };

/** All choices side by side. Arrows change it, Tab goes on. */
export function Segmented<Value>({
  value,
  choices,
  onChange,
  className,
  ...props
}: Props<Value>) {
  const pill = usePill(value);
  return (
    <RadioGroup
      data-slot="segmented"
      value={value}
      onValueChange={next => onChange(next as Value)}
      className={cn(
        'relative flex max-w-full flex-wrap rounded-button bg-secondary p-[3px] data-disabled:opacity-45',
        className,
      )}
      {...props}
    >
      <span
        ref={pill}
        aria-hidden
        className="absolute top-0 left-0 rounded-button bg-primary"
      />
      {choices.map(choice => (
        <Radio.Root
          key={String(choice.value)}
          value={choice.value}
          aria-label={choice.spoken}
          className="relative inline-flex min-h-7 items-center rounded-button px-3 font-semibold select-none not-data-checked:not-data-disabled:hover:bg-secondary-hover data-checked:text-primary-foreground data-disabled:cursor-default"
        >
          {choice.label}
        </Radio.Root>
      ))}
    </RadioGroup>
  );
}

/** One soft weight that slides to what is chosen, and gets a bit longer on the way. */
function usePill(value: unknown) {
  const ref = useRef<HTMLSpanElement>(null);
  const springs = useRef<{ x: Spring; y: Spring; width: Spring } | null>(null);

  useLayoutEffect(() => {
    const pill = ref.current!;
    const place = (jump: boolean) => {
      const chosen =
        pill.parentElement!.querySelector<HTMLElement>('[data-checked]');
      if (!chosen) return;
      const {
        offsetLeft: left,
        offsetTop: top,
        offsetWidth,
        offsetHeight,
      } = chosen;
      const at = (springs.current ??= {
        x: new Spring(left, 700),
        y: new Spring(top, 700),
        width: new Spring(offsetWidth, 700),
      });
      at.x.soft = softFor(Math.abs(left - at.x.x));
      Object.assign(at.x, { to: left });
      Object.assign(at.y, { to: top });
      Object.assign(at.width, { to: offsetWidth });
      pill.style.height = `${offsetHeight}px`;
      const draw = () => {
        const longer = Math.min(offsetWidth * 0.12, Math.abs(at.x.v) / 120);
        pill.style.width = `${at.width.x + longer}px`;
        pill.style.transform = `translate(${at.x.x - longer / 2}px, ${at.y.x}px)`;
      };
      if (jump || lessMotion())
        for (const spring of [at.x, at.y, at.width]) spring.jump(spring.to);
      draw();
      run(seconds => {
        const moves = [at.x, at.y, at.width]
          .map(spring => spring.step(seconds))
          .includes(true);
        draw();
        // The next choice brings its own.
        return moves && at.x.to === left && pill.isConnected;
      });
    };
    place(springs.current === null);
    let first = true;
    const observer = new ResizeObserver(() => {
      if (!first) place(true);
      first = false;
    });
    observer.observe(pill.parentElement!);
    return () => observer.disconnect();
  }, [value]);
  return ref;
}
