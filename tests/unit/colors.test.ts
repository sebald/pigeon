import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";

test("no colour value outside design/colors.css", () => {
  const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((name) => /\.(tsx?|css)$/.test(name));
  const value = /#[0-9a-f]{3,8}\b(?!\d* )|\b(rgba?|hsla?|oklch|oklab|lab|lch)\(|-(black|white|(gray|zinc|slate|neutral|red|green|blue|violet|orange|teal)-\d+)\b/i;
  const found = files.flatMap((name) =>
    readFileSync(`src/${name}`, "utf8")
      .split("\n")
      .filter((line) => value.test(line))
      .map((line) => `${name}: ${line.trim()}`),
  );
  // Made-up questions talk about pull request #1234.
  expect(found.filter((line) => !line.startsWith("demo.ts"))).toEqual([]);
});

test("the glow of the focus keeps 3 to 1 against every surface, in light and dark", () => {
  const css = readFileSync("design/colors.css", "utf8");
  const [, light = "", dark = ""] = css.split(/--ink: /);
  const valueOf = (name: string, part: string): string => {
    const value = new RegExp(`--${name}: ([^;]+);`).exec(part)?.[1] ?? "";
    const step = /^var\(--(.+)\)$/.exec(value)?.[1];
    return step ? valueOf(step, css) : value;
  };
  const channels = (hex: string) => [1, 3, 5, 7].map((i) => parseInt(hex.slice(i, i + 2) || "ff", 16) / 255);
  const brightness = (rgb: number[]) =>
    rgb
      .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
      .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i]!, 0);
  for (const part of [light, dark]) {
    const [r, g, b, alpha] = channels(valueOf("focus", part)) as [number, number, number, number];
    for (const surface of ["surface", "surface-side", "surface-press"]) {
      const below = channels(valueOf(surface, part)).slice(0, 3);
      const glow = brightness([r, g, b].map((c, i) => c * alpha + below[i]! * (1 - alpha)));
      const [high, low] = [glow, brightness(below)].sort((x, y) => y - x) as [number, number];
      expect((high + 0.05) / (low + 0.05), surface).toBeGreaterThanOrEqual(3);
    }
  }
});
