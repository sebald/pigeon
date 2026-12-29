/** Reads the names, values and comments out of design/colors.css and src/app.css, so the pages under "Foundations" and "Motion" never say anything else than the app does. */
export type Token = {
  /** Without the two dashes. */
  name: string;
  value: string;
  /** The comment behind it, on the same line. */
  note?: string;
  /** The comment on the line above it. */
  above?: string;
};
export type Theme = 'light' | 'dark';

/** Everything in the blocks that start with this at the beginning of a line. Blocks inside of a media query are indented, so they don't count. */
export function block(css: string, selector: string): Token[] {
  const start = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return [
    ...css.matchAll(new RegExp(`^${start} \\{\\n([\\s\\S]*?)^\\}`, 'gm')),
  ].flatMap(([, body = '']) => {
    const tokens: Token[] = [];
    let above: string | undefined;
    for (const [, before = '', comment, name, value = ''] of body.matchAll(
      /(\s*)(?:\/\*([\s\S]*?)\*\/|--([\w-]+):([^;]*);|[^;{}]+;)/g,
    )) {
      const last = tokens.at(-1);
      if (comment === undefined) {
        if (name)
          tokens.push({
            name,
            value: value.replace(/\s+/g, ' ').trim(),
            ...(above && { above }),
          });
        above = undefined;
      } else if (last && !before.includes('\n')) last.note = comment.trim();
      else above = comment.replace(/\s+/g, ' ').trim();
    }
    return tokens;
  });
}

/** Everything the two files define, sorted by what it is. Whatever fits nowhere ends up in `rest`, and a test fails. */
export function read(colors: string, app: string) {
  const all = [...block(colors, ':root'), ...block(app, ':root')];
  const dark = [...block(colors, ':root.dark'), ...block(app, ':root.dark')];
  const theme = block(app, '@theme inline').filter(
    ({ name }) => name !== 'color-*',
  );

  const steps: (Token & { hue: string; step: string })[] = [];
  const roles: Token[] = [];
  const aliases: Token[] = [];
  const shadows: Token[] = [];
  const times: Token[] = [];
  const curves: Token[] = [];
  const lengths: Token[] = [];
  const rest: Token[] = [];
  const own = new Set(block(colors, ':root').map(({ name }) => name));
  for (const token of all) {
    const [, hue, step] = /^([a-z]+)-(\d+)$/.exec(token.name) ?? [];
    if (hue && step) steps.push({ ...token, hue, step });
    else if (token.name.startsWith('shadow-')) shadows.push(token);
    else if (token.name.startsWith('time-')) times.push(token);
    else if (/^ease\b/.test(token.name)) curves.push(token);
    else if (/^[\d.]+(rem|px)$/.test(token.value)) lengths.push(token);
    else if (/^(#|var\(|color-mix\()/.test(token.value))
      (own.has(token.name) ? roles : aliases).push(token);
    else rest.push(token);
  }

  const fonts: Token[] = [];
  const sizes: (Token & { line: string })[] = [];
  const radii: Token[] = [];
  const utilities: Token[] = [];
  for (const token of theme) {
    if (token.name.endsWith('--line-height')) continue;
    if (token.name.startsWith('color-')) utilities.push(token);
    else if (token.name.startsWith('font-')) fonts.push(token);
    else if (token.name.startsWith('radius-')) radii.push(token);
    else if (token.name.startsWith('text-'))
      sizes.push({
        ...token,
        line:
          theme.find(({ name }) => name === `${token.name}--line-height`)
            ?.value ?? '',
      });
    else rest.push(token);
  }

  const values = (tokens: Token[]) =>
    Object.fromEntries(tokens.map(({ name, value }) => [name, value]));
  const valuesIn: Record<Theme, Record<string, string>> = {
    light: values(all),
    dark: { ...values(all), ...values(dark) },
  };
  return {
    steps,
    roles,
    aliases,
    shadows,
    times,
    curves,
    lengths,
    fonts,
    sizes,
    radii,
    utilities,
    rest,
    valuesIn,
  };
}
export type Tokens = ReturnType<typeof read>;

/** `var(--ink)` and nothing else: the name it points to. */
export const pointsTo = (value: string) =>
  /^var\(--([\w-]+)\)$/.exec(value)?.[1];

/** Follows a name until it is one of ours from design/colors.css: `muted-foreground` is `ink-soft`. */
export function roleOf(
  { roles, valuesIn }: Tokens,
  name: string,
  theme: Theme,
): string {
  const next = roles.some(role => role.name === name)
    ? undefined
    : pointsTo(valuesIn[theme][name] ?? '');
  return next ? roleOf({ roles, valuesIn } as Tokens, next, theme) : name;
}

const brightness = (rgb: number[]) =>
  rgb
    .map(channel => channel / 255)
    .map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i]!, 0);

/** The contrast of two colours as WCAG 2.2 counts it, from 1 to 21. */
export function contrast(one: number[], other: number[]): number {
  const [low, high] = [brightness(one), brightness(other)].sort(
    (a, b) => a - b,
  ) as [number, number];
  return (high + 0.05) / (low + 0.05);
}
