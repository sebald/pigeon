import type { ReactNode } from 'react';

import type { Theme } from './css';
import { isUsed, variablesOf } from './tokens';

export function Page({
  title,
  about,
  children,
}: {
  title: string;
  about: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto max-w-[72rem] px-10 py-8 text-foreground small:px-5">
      <h1 className="font-heading text-title font-bold small:text-title-small">
        {title}
      </h1>
      <p className="mt-1 max-w-[47.5rem] text-pretty text-muted-foreground">
        {about}
      </p>
      {children}
    </main>
  );
}

export function Part({
  title,
  about,
  children,
}: {
  title: string;
  about?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className="mt-10">
      <h2 className="font-heading text-dialog font-bold">{title}</h2>
      {about && (
        <p className="max-w-[47.5rem] text-pretty text-muted-foreground">
          {about}
        </p>
      )}
      <div className="mt-4">{children}</div>
    </section>
  );
}

const NAMES: Record<Theme, string> = { light: 'Light', dark: 'Dark' };

/** The same thing twice, in the colours of light and of dark, whatever the page itself is in. */
export function Both({
  children,
  className = '',
}: {
  children: (theme: Theme) => ReactNode;
  className?: string;
}) {
  return (['light', 'dark'] as const).map(theme => (
    <div
      key={theme}
      style={variablesOf(theme)}
      className={`min-w-0 rounded-field bg-muted px-3.5 py-3 text-foreground ${className}`}
    >
      <span className="sr-only">{NAMES[theme]}: </span>
      {children(theme)}
    </div>
  ));
}

/** What is above the two columns of `Both`. */
export function BothHead() {
  return (
    <div
      aria-hidden
      className={`${ROW} mb-2 text-small font-bold text-muted-foreground`}
    >
      <span className="narrow:hidden" />
      <span className="px-3.5">Light</span>
      <span className="px-3.5">Dark</span>
    </div>
  );
}

/** Words on the left, light and dark beside them. In a narrow window the words are above. */
export const ROW =
  'grid grid-cols-[minmax(0,5fr)_minmax(0,4fr)_minmax(0,4fr)] items-center gap-x-3 gap-y-2 narrow:grid-cols-2 narrow:items-stretch';

export function Name({ of, children }: { of: string; children?: ReactNode }) {
  return (
    <div className="min-w-0 narrow:col-span-full">
      <h3 className="font-semibold">
        {of}
        {!isUsed(of) && (
          <span className="ml-2 inline-block rounded-full bg-secondary px-[9px] py-px text-tag font-bold">
            Not used
          </span>
        )}
      </h3>
      {children && (
        <p className="text-small text-pretty text-muted-foreground">
          {children}
        </p>
      )}
    </div>
  );
}

/** The fine line keeps a colour visible on its own kind. */
export const EDGE = 'inset-ring inset-ring-foreground/15';
