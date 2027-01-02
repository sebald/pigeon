import {
  createContext,
  use,
  useId,
  type ComponentProps,
  type MouseEvent,
  type ReactNode,
  type Ref,
} from 'react';

import { Button } from '@/components/ui/button';
import type { Named } from '@/components/ui/named';
import { Segmented } from '@/components/ui/segmented';
import { Switch } from '@/components/ui/switch';

import { Grow } from './Grow';
import type { ClaudeIcon } from './Icons';

export function SettingsGroup({
  title,
  icon: Icon,
  children,
  resize,
}: {
  title: string;
  icon: typeof ClaudeIcon;
  children: ReactNode;
  resize?: boolean;
}) {
  return (
    <section aria-label={title} className="mt-6 first:mt-4">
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

/** The line between two rows, from edge to edge. */
const LINE =
  'relative not-first:before:absolute not-first:before:inset-x-0 not-first:before:top-0 not-first:before:h-px not-first:before:bg-secondary';
const ROW =
  'flex flex-wrap items-center justify-between gap-x-5 gap-y-2 px-4 py-[11px]';

type Names = { 'aria-labelledby': string; 'aria-describedby': string };

/** The row gives its words an id each, and its control takes its name and description from them. */
const RowNames = createContext<Names | null>(null);

function useRowNames(): Names {
  const names = use(RowNames);
  if (!names) throw new Error('This belongs into a <SettingsRow>');
  return names;
}

/** What a click on a control means. The same three as for `.does` in app.css. */
const CONTROL = 'button, [role=switch], [role=radiogroup]';

/** The same as its control: the button is pressed, the switch turned, and of several choices the next one is taken. */
function act(row: HTMLElement) {
  const choices = [...row.querySelectorAll<HTMLElement>('[role=radio]')];
  const now = choices.findIndex(
    choice => choice.getAttribute('aria-checked') === 'true',
  );
  const control =
    choices[(now + 1) % choices.length] ??
    row.querySelector<HTMLElement>(CONTROL);
  control?.focus();
  control?.click();
}

/** A click anywhere on it does what its control does. Only for the pointer: for the keyboard and screen readers the control is the one stop. */
export function SettingsRow({
  ref,
  onlyControl,
  children,
  below,
}: {
  ref?: Ref<HTMLDivElement>;
  /** Then a click beside its control does nothing: for what one doesn't want to do by accident. */
  onlyControl?: boolean;
  /** Its words and its control. Without a control there is nothing to click, and the row doesn't look like it. */
  children: ReactNode;
  /** A button that belongs to it, outside of what can be clicked. */
  below?: ReactNode;
}) {
  const id = useId();
  const names = {
    'aria-labelledby': `${id}-name`,
    'aria-describedby': `${id}-about`,
  };
  const beside = (event: MouseEvent) =>
    !onlyControl && (event.target as Element).closest(CONTROL) === null;
  return (
    <RowNames value={names}>
      <div
        ref={ref}
        tabIndex={ref ? -1 : undefined}
        role={ref ? 'group' : undefined}
        aria-labelledby={ref ? names['aria-labelledby'] : undefined}
        className={LINE}
      >
        {/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- only for the pointer, see above */}
        <div
          className={`${ROW} ${onlyControl ? '' : 'does'}`}
          // Otherwise the focus would leave the dialog's controls before the click.
          onMouseDown={event =>
            beside(event) &&
            event.currentTarget.querySelector(CONTROL) &&
            event.preventDefault()
          }
          onClick={event => beside(event) && act(event.currentTarget)}
        >
          {children}
        </div>
        {below && <div className="px-4 pb-3">{below}</div>}
      </div>
    </RowNames>
  );
}

export function SettingsWords({
  name,
  about,
  live,
}: {
  name: string;
  about: string;
  /** It can change while one looks at it, then it is read out. If it gets longer it takes more lines, and what is in <StaysPut> beside it doesn't move. Two buttons stand below it, they would leave too little room. */
  live?: boolean;
}) {
  const names = useRowNames();
  return (
    <span
      className={
        live
          ? 'min-w-0 flex-1 basis-32 [&:has(+*_button+button)]:basis-full'
          : // Beside a switch they wrap. Several choices need more room, they go below.
            'min-w-0 [&:has(+[role=switch])]:flex-1 [&:has(+[role=switch])]:basis-32'
      }
    >
      <span id={names['aria-labelledby']} className="block font-semibold">
        {name}
      </span>
      <span
        id={names['aria-describedby']}
        role={live ? 'status' : undefined}
        className="block text-small wrap-anywhere text-muted-foreground"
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

/** For a control beside words that change: it stays level with the first two lines, instead of in the middle of all. */
export const StaysPut = ({ children }: { children: ReactNode }) => (
  <span className="flex min-h-10 items-center self-start has-[[role=switch]]:ml-auto">
    {children}
  </span>
);

/** Both come from the row. */
type FromRow = keyof Named | 'aria-describedby';

export function SettingsSwitch(
  props: Omit<ComponentProps<typeof Switch>, FromRow>,
) {
  // At the right edge also where the words are too narrow for it to stand beside them.
  return <Switch {...props} {...useRowNames()} className="ml-auto" />;
}

export function SettingsSegmented<Value>(
  props: Omit<ComponentProps<typeof Segmented<Value>>, FromRow>,
) {
  return <Segmented {...props} {...useRowNames()} />;
}

/** Its own words are its name, so only the description comes from the row. */
export function SettingsButton(props: ComponentProps<typeof Button>) {
  const { 'aria-describedby': about } = useRowNames();
  return <Button {...props} aria-describedby={about} />;
}
