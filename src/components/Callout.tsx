import type { ReactNode } from 'react';

import {
  Alert,
  AlertDescription,
  AlertTitle,
  type alertVariants,
} from '@/components/ui/alert';
import type { VariantProps } from '@/lib/utils';

import {
  CheckCircleIcon,
  ErrorIcon,
  InformationIcon,
  NoteIcon,
  WarningIcon,
} from './Icons';

type Variant = NonNullable<VariantProps<typeof alertVariants>['variant']>;

const icons: Record<Variant, typeof NoteIcon> = {
  note: NoteIcon,
  info: InformationIcon,
  warning: WarningIcon,
  success: CheckCircleIcon,
  error: ErrorIcon,
};

type Props = {
  variant: Variant;
  title: string;
  children: ReactNode;
  className?: string;
  'aria-label'?: string;
};

export function Callout({
  variant,
  title,
  children,
  className,
  'aria-label': label,
}: Props) {
  const Icon = icons[variant];
  return (
    <Alert variant={variant} aria-label={label ?? title} className={className}>
      <Icon className="size-5" />
      <div className="min-w-0">
        <AlertTitle>{title}</AlertTitle>
        <AlertDescription>{children}</AlertDescription>
      </div>
    </Alert>
  );
}
