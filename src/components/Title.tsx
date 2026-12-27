import { TITLE } from "../focus";

export function Title({ children }: { children: string }) {
  return (
    <h1
      id={TITLE}
      tabIndex={-1}
      className="mt-0.5 mb-1 outline-none font-heading text-title font-bold small:text-title-small"
    >
      {children}
    </h1>
  );
}
