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
