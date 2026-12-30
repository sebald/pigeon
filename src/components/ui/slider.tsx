import { Slider as SliderPrimitive } from '@base-ui/react/slider';

import { cn } from '@/lib/utils';

type Props = Omit<SliderPrimitive.Root.Props<number>, 'children'> & {
  /** Accessible name applied to the slider thumb's range input. */
  label?: string;
  /** Formats `aria-valuetext` for screen readers. */
  getAriaValueText?: (value: number) => string;
};

/** Horizontal slider built on Base UI Slider with Pigeon's flat track and circular thumb. */
function Slider({ className, label, getAriaValueText, ...props }: Props) {
  return (
    <SliderPrimitive.Root
      data-slot="slider"
      // The knob stays inside the line, also at its ends.
      thumbAlignment="edge"
      // Round for the focus frame, which goes around all of it, see app.css.
      className={cn('w-full rounded-full', className)}
      {...props}
    >
      <SliderPrimitive.Control className="relative flex h-full w-full touch-none items-center select-none">
        <SliderPrimitive.Track
          data-slot="slider-track"
          className="relative h-1 w-full rounded-full bg-muted-foreground"
        >
          <SliderPrimitive.Indicator
            data-slot="slider-range"
            className="h-full rounded-full bg-foreground"
          />
        </SliderPrimitive.Track>
        <SliderPrimitive.Thumb
          data-slot="slider-thumb"
          aria-label={label}
          getAriaValueText={
            getAriaValueText ? (_, value) => getAriaValueText(value) : undefined
          }
          className="size-3.5 rounded-full bg-foreground"
        />
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  );
}

export { Slider };
