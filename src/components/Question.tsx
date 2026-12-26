import { QUESTION } from "../focus";

export function Question({ children }: { children: string }) {
  return (
    <h1
      id={QUESTION}
      tabIndex={-1}
      className="relative mt-0.5 mb-1 font-heading text-question font-bold small:text-question-small"
    >
      {children}
    </h1>
  );
}
