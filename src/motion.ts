export const lessMotion = () =>
  matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A time or curve from app.css, so they are only written down there. */
export const setting = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();
export function time(name: string): number {
  const value = setting(name);
  // The build turns 280ms into .28s.
  return parseFloat(value) * (value.endsWith('ms') ? 1 : 1000);
}
