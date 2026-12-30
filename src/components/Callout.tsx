import type { ReactNode } from 'react';

import {
  CheckCircleIcon,
  ErrorIcon,
  InformationIcon,
  NoteIcon,
  WarningIcon,
} from './Icons';

const variants = {
  note: { Icon: NoteIcon, colors: 'bg-note text-on-note' },
  info: { Icon: InformationIcon, colors: 'bg-info text-on-info' },
  warning: { Icon: WarningIcon, colors: 'bg-warning text-on-warning' },
  success: { Icon: CheckCircleIcon, colors: 'bg-success text-on-success' },
  error: { Icon: ErrorIcon, colors: 'bg-error text-on-error' },
};

type Props = {
  variant: keyof typeof variants;
  title: string;
  children: ReactNode;
  className?: string;
  'aria-label'?: string;
};

export function Callout({
  variant,
  title,
  children,
  className = '',
  'aria-label': label,
}: Props) {
  const { Icon, colors } = variants[variant];
  return (
    <aside
      aria-label={label ?? title}
      className={`flex gap-2.5 rounded-field px-4 py-[11px] ${colors} ${className}`}
    >
      <Icon className="size-5" />
      <div className="min-w-0">
        <h2 className="font-bold">{title}</h2>
        <div className="text-foreground">{children}</div>
      </div>
    </aside>
  );
}
