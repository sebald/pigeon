import type { ComponentProps } from 'react';

import { cn, cva, type VariantProps } from '@/lib/utils';

const inputGroupVariants = cva({
  base: '@container min-w-0 rounded-[1.375rem] bg-muted has-[textarea:focus-visible]:outline-4 has-[textarea:focus-visible]:outline-focus',
  variants: {
    layout: {
      inline: 'flex-1',
      stacked: 'w-full',
    },
  },
  defaultVariants: {
    layout: 'inline',
  },
});

const inputGroupInnerVariants = cva({
  base: 'flex px-4.5',
  variants: {
    layout: {
      inline: 'min-h-11 items-center gap-3',
      stacked: 'min-h-32 flex-col items-end gap-0',
    },
  },
  defaultVariants: {
    layout: 'inline',
  },
});

const inputGroupTextareaVariants = cva({
  base: 'my-2.5 field-sizing-content min-w-0 flex-1 resize-none outline-none placeholder:text-muted-foreground placeholder:opacity-100',
  variants: {
    layout: {
      inline: 'max-h-40',
      stacked: 'mb-1 max-h-80 self-stretch',
    },
  },
  defaultVariants: {
    layout: 'inline',
  },
});

const inputGroupAddonVariants = cva({
  base: 'flex shrink-0 items-center',
  variants: {
    align: {
      'inline-start': 'mr-1',
      'inline-end': '',
      'block-start': 'w-full justify-between pt-2',
      'block-end': '-mr-2.5 mb-2',
    },
  },
  defaultVariants: {
    align: 'inline-start',
  },
});

type InputGroupProps = ComponentProps<'div'> &
  VariantProps<typeof inputGroupVariants>;

function InputGroup({
  className,
  layout,
  children,
  ...props
}: InputGroupProps) {
  return (
    <div
      data-slot="input-group"
      className={inputGroupVariants({ layout, className })}
      {...props}
    >
      <div className={inputGroupInnerVariants({ layout })}>{children}</div>
    </div>
  );
}

type InputGroupTextareaProps = ComponentProps<'textarea'> &
  VariantProps<typeof inputGroupTextareaVariants>;

function InputGroupTextarea({
  className,
  layout,
  ...props
}: InputGroupTextareaProps) {
  return (
    <textarea
      data-slot="input-group-control"
      rows={1}
      className={inputGroupTextareaVariants({ layout, className })}
      {...props}
    />
  );
}

type InputGroupAddonProps = ComponentProps<'div'> &
  VariantProps<typeof inputGroupAddonVariants>;

// Without shadcn's role="group": it has no name, so a screen reader would only hear "group".
function InputGroupAddon({
  className,
  align = 'inline-start',
  ...props
}: InputGroupAddonProps) {
  return (
    <div
      data-slot="input-group-addon"
      data-align={align}
      className={inputGroupAddonVariants({ align, className })}
      {...props}
    />
  );
}

function InputGroupText({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      data-slot="input-group-text"
      className={cn('text-small text-muted-foreground', className)}
      {...props}
    />
  );
}

export {
  InputGroup,
  InputGroupAddon,
  inputGroupInnerVariants,
  InputGroupText,
  InputGroupTextarea,
  inputGroupVariants,
};
