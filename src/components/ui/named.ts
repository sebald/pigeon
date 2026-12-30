/** Every control needs a name for screen readers, so TypeScript asks for one. */
export type Named =
  | { 'aria-labelledby': string; 'aria-label'?: never }
  | { 'aria-label': string; 'aria-labelledby'?: never };
