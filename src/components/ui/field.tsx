import {
  createContext,
  use,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ComponentType,
  type MouseEvent,
  type ReactNode,
  type Ref,
} from 'react';

import { Button } from '@/components/ui/button';
import { Segmented, type Choice } from '@/components/ui/segmented';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';

import { Grow } from '../Grow';

type FieldContextValue = {
  labelId: string;
  descriptionId: string;
  /** Registers what clicking anywhere on the row does (for pointer convenience). */
  registerAction: (action: (() => void) | null) => void;
};

const FieldContext = createContext<FieldContextValue | null>(null);

function useFieldContext(): FieldContextValue {
  const ctx = use(FieldContext);
  if (!ctx) throw new Error('Field subcomponents must be used inside <Field>');
  return ctx;
}

/** Semantic group of related settings with a section icon and rounded surface. */
function FieldSet({
  title,
  icon: Icon,
  resize,
  children,
  className,
}: {
  title: string;
  icon: ComponentType<{ className?: string }>;
  resize?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      data-slot="field-set"
      aria-label={title}
      className={cn('mt-6 first:mt-4', className)}
    >
      <h3 className="flex items-center gap-1.5 text-small font-bold text-muted-foreground">
        <Icon className="size-[1.15em]" />
        {title}
      </h3>
      <div className="mt-2 overflow-clip rounded-field bg-group">
        {resize ? <Grow>{children}</Grow> : children}
      </div>
    </section>
  );
}

/** What counts as a direct click on an interactive control inside a row. */
const CONTROL = 'button, [role=switch], [role=radiogroup]';

type FieldProps = {
  ref?: Ref<HTMLDivElement>;
  /** When true, clicking outside the control does nothing (for destructive/connection actions). */
  onlyControl?: boolean;
  /** Optional supplementary content rendered below the main row (outside row click delegation). */
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
};

/**
 * A single setting row sharing ARIA label/description IDs and row-click delegation
 * with its child control via FieldContext (no render props or DOM queries).
 */
function Field({
  ref,
  onlyControl = false,
  footer,
  children,
  className,
}: FieldProps) {
  const id = useId();
  const labelId = `${id}-name`;
  const descriptionId = `${id}-about`;
  const actionRef = useRef<(() => void) | null>(null);
  const [hasAction, setHasAction] = useState(false);

  const registerAction = (action: (() => void) | null) => {
    actionRef.current = action;
    setHasAction(action !== null);
  };

  const wide = hasAction && !onlyControl;
  const onControl = (event: MouseEvent) =>
    (event.target as Element).closest(CONTROL) !== null;

  return (
    <FieldContext value={{ labelId, descriptionId, registerAction }}>
      <div
        ref={ref}
        data-slot="field"
        tabIndex={ref ? -1 : undefined}
        role={ref ? 'group' : undefined}
        aria-labelledby={ref ? labelId : undefined}
        className={cn(
          'relative not-first:before:absolute not-first:before:inset-x-0 not-first:before:top-0 not-first:before:h-px not-first:before:bg-secondary',
          className,
        )}
      >
        {/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- pointer-only convenience; keyboard & screen readers use the focusable control directly */}
        <div
          className={cn(
            'flex flex-wrap items-center justify-between gap-x-5 gap-y-2 px-4 py-[11px]',
            wide && 'does',
          )}
          // Otherwise the focus would leave the dialog's controls before the click.
          onMouseDown={event =>
            wide && !onControl(event) && event.preventDefault()
          }
          onClick={event => wide && !onControl(event) && actionRef.current?.()}
        >
          {children}
        </div>
        {footer && <div className="px-4 pb-3">{footer}</div>}
      </div>
    </FieldContext>
  );
}

/** Label and description block on the left side of a Field row. */
function FieldContent({
  name,
  about,
  live,
}: {
  name: string;
  about: string;
  live?: boolean;
}) {
  const { labelId, descriptionId } = useFieldContext();
  return (
    <span data-slot="field-content">
      <span id={labelId} className="block font-semibold">
        {name}
      </span>
      <span
        id={descriptionId}
        role={live ? 'status' : undefined}
        className="block text-small text-muted-foreground"
      >
        {live ? (
          <span className="glides block" key={about}>
            {about}
          </span>
        ) : (
          about
        )}
      </span>
    </span>
  );
}

/** Registers a row-click delegate cleanly on mount/update and cleans up on unmount. */
function useRowAction(handler: (() => void) | null) {
  const { registerAction } = useFieldContext();
  const latest = useRef(handler);
  useLayoutEffect(() => {
    latest.current = handler;
  });
  const active = handler !== null;
  useLayoutEffect(() => {
    registerAction(active ? () => latest.current?.() : null);
    return () => registerAction(null);
    // registerAction identity is stable per Field mount; active toggles when control appears/disappears.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);
}

function FieldSwitch({
  checked,
  onChange,
  ...props
}: Omit<
  ComponentProps<typeof Switch>,
  'aria-labelledby' | 'aria-describedby'
>) {
  const { labelId, descriptionId } = useFieldContext();
  const ref = useRef<HTMLSpanElement>(null);
  useRowAction(() => {
    ref.current?.focus();
    onChange(!checked);
  });
  return (
    <Switch
      ref={ref}
      checked={checked}
      onChange={onChange}
      aria-labelledby={labelId}
      aria-describedby={descriptionId}
      {...props}
    />
  );
}

function FieldSegmented<Value>({
  value,
  choices,
  onChange,
  ...props
}: Omit<
  ComponentProps<typeof Segmented<Value>>,
  'aria-labelledby' | 'aria-describedby'
>) {
  const { labelId, descriptionId } = useFieldContext();
  const groupRef = useRef<HTMLDivElement>(null);
  useRowAction(() => {
    const index = choices.findIndex(c => c.value === value);
    const nextIndex = (index + 1) % choices.length;
    const next = choices[nextIndex];
    if (!next) return;
    const radios =
      groupRef.current?.querySelectorAll<HTMLElement>('[role=radio]');
    radios?.[nextIndex]?.focus();
    onChange(next.value);
  });
  return (
    <Segmented
      ref={groupRef}
      value={value}
      choices={choices as Choice<Value>[]}
      onChange={onChange}
      aria-labelledby={labelId}
      aria-describedby={descriptionId}
      {...props}
    />
  );
}

function FieldButton({
  onClick,
  delegate = true,
  ...props
}: ComponentProps<typeof Button> & {
  /** Whether clicking the row triggers this button (false for multi-button or guarded rows). */
  delegate?: boolean;
}) {
  const { descriptionId } = useFieldContext();
  const ref = useRef<HTMLButtonElement>(null);
  useRowAction(
    delegate
      ? () => {
          ref.current?.focus();
          ref.current?.click();
        }
      : null,
  );
  return (
    <Button
      ref={ref}
      aria-describedby={descriptionId}
      onClick={onClick}
      {...props}
    />
  );
}

export {
  Field,
  FieldButton,
  FieldContent,
  FieldSegmented,
  FieldSet,
  FieldSwitch,
};
