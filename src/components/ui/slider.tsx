import { Slider as SliderPrimitive } from '@base-ui/react/slider';

import { cn } from '@/lib/utils';

type Props = Omit<
  SliderPrimitive.Root.Props<number>,
  'children' | 'onValueChange'
> & {
  onValueChange?: (value: number) => void;
  /** Accessible name applied to the slider thumb's range input. */
  label?: string;
  /** Formats `aria-valuetext` for screen readers. */
  getAriaValueText?: (value: number) => string;
};

/** Horizontal slider built on Base UI Slider with Pigeon's flat track and circular thumb. */
function Slider({
  className,
  label,
  getAriaValueText,
  onValueChange,
  ...props
}: Props) {
  return (
    <SliderPrimitive.Root
      data-slot="slider"
      onValueChange={value => onValueChange?.(value)}
      className={cn(
        'mx-2 flex h-[30px] w-36 touch-none items-center',
        className,
      )}
      {...props}
    >
      <SliderPrimitive.Control className="flex h-full w-full cursor-pointer items-center select-none">
        <SliderPrimitive.Track className="relative h-1 w-full rounded-full bg-muted-foreground">
          <SliderPrimitive.Indicator className="h-full rounded-full bg-foreground" />
          <SliderPrimitive.Thumb
            aria-label={label}
            getAriaValueText={
              getAriaValueText
                ? (_, value) => getAriaValueText(value)
                : undefined
            }
            className="size-3.5 rounded-full bg-foreground outline-none has-[:focus-visible]:outline-4 has-[:focus-visible]:outline-focus"
          />
        </SliderPrimitive.Track>
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  );
}

export { Slider };
