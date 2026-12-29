import { EARLIER, TITLE } from '../focus';

/** `cameBack`: a screen reader says after the title that there are earlier answers. Their button stands before it. */
export function Title({
  children,
  cameBack = false,
}: {
  children: string;
  cameBack?: boolean;
}) {
  return (
    <h1
      id={TITLE}
      tabIndex={-1}
      aria-describedby={cameBack ? EARLIER : undefined}
      className="mt-0.5 mb-1 font-heading text-title font-bold outline-none small:text-title-small"
    >
      {children}
    </h1>
  );
}
