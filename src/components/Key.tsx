/** The small letters on a button. Screen readers get them from aria-keyshortcuts instead. A small window leaves them out, except in dialogs. */
export function Key({ children, always = false }: { children: string; always?: boolean }) {
  if (!children) return null;
  return (
    <kbd aria-hidden className={`ml-2 font-sans text-small font-semibold opacity-85 ${always ? "" : "small:hidden"}`}>
      {children}
    </kbd>
  );
}
