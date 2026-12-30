import { cva, type VariantProps } from '@/lib/utils';

const optionStatusHeadingVariants = cva({
  base: 'flex flex-wrap gap-x-[9px]',
  variants: {
    weight: {
      bold: 'font-bold',
      semibold: 'font-semibold',
    },
  },
  defaultVariants: {
    weight: 'bold',
  },
});

type Props = VariantProps<typeof optionStatusHeadingVariants> & {
  label: string;
  recommended?: boolean;
  chosen?: boolean;
  as?: 'p' | 'span';
  className?: string;
};

/** Option heading with optional Recommended or You chose this status text. */
export function OptionStatusHeading({
  label,
  recommended = false,
  chosen = false,
  weight,
  as: Tag = 'p',
  className,
}: Props) {
  return (
    <Tag className={optionStatusHeadingVariants({ weight, className })}>
      <b className="[font-weight:inherit]">{label}</b>
      {recommended && <span className="text-recommend">Recommended</span>}
      {chosen && <span className="text-answered">You chose this</span>}
    </Tag>
  );
}
