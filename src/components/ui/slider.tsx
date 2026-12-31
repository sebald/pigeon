import { Slider as SliderPrimitive } from '@base-ui/react/slider';

import { cn } from '@/lib/utils';

type Props<Value extends number | readonly number[]> =
  SliderPrimitive.Root.Props<Value> & {
    /** What a screen reader calls it. */
    label?: string;
    /** What a screen reader hears instead of the bare number. */
    getAriaValueText?: (value: number) => string;
  };

/** From shadcn, with Pigeon's colors, and a name and words for screen readers. */
function Slider<Value extends number | readonly number[]>({
  className,
  defaultValue,
  value,
  min = 0,
  max = 100,
  label,
  getAriaValueText,
  ...props
}: Props<Value>) {
  const given = value ?? defaultValue ?? min;
  const thumbs = typeof given === 'number' ? 1 : given.length;

  return (
    <SliderPrimitive.Root
      data-slot="slider"
      defaultValue={defaultValue}
      value={value}
      min={min}
      max={max}
      // The knob stays inside the line, also at its ends.
      thumbAlignment="edge"
      // Round for the focus frame, which goes around all of it, see app.css.
      className={cn(
        'rounded-full data-horizontal:w-full data-vertical:h-full',
        className,
      )}
      {...props}
    >
      <SliderPrimitive.Control className="relative flex h-full w-full touch-none items-center select-none data-disabled:opacity-50 data-vertical:min-h-40 data-vertical:w-auto data-vertical:flex-col">
        <SliderPrimitive.Track
          data-slot="slider-track"
          className="relative grow overflow-hidden rounded-full bg-muted-foreground select-none data-horizontal:h-1 data-horizontal:w-full data-vertical:h-full data-vertical:w-1"
        >
          <SliderPrimitive.Indicator
            data-slot="slider-range"
            className="bg-foreground select-none data-horizontal:h-full data-vertical:w-full"
          />
        </SliderPrimitive.Track>
        {Array.from({ length: thumbs }, (_, index) => (
          <SliderPrimitive.Thumb
            data-slot="slider-thumb"
            key={index}
            aria-label={label}
            getAriaValueText={
              getAriaValueText ? (_, at) => getAriaValueText(at) : undefined
            }
            // Without shadcn's bigger area around it: a click right beside the knob has to go there.
            className="relative block size-3.5 shrink-0 rounded-full bg-foreground select-none disabled:pointer-events-none disabled:opacity-50"
          />
        ))}
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  );
}

export { Slider };
