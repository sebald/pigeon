import { expect, test, type Page } from "@playwright/test";
import { open, still } from "./helpers";

const tab = (page: Page, name: string) => page.getByRole("tab", { name });
const width = async (page: Page, name: string) => (await tab(page, name).boundingBox())!.width;
const middle = async (page: Page, name: string) => {
  const box = (await tab(page, name).boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

/** Moves the pointer in a straight line, `ms` long, and says for each frame what was going on. */
type Point = { x: number; y: number };
type Frame = { ms: number; y: number; near: string | null; under: string | null; width: number };
const glide = (page: Page, from: Point, to: Point, ms: number, watched: string, after = 700) =>
  page.evaluate(({ from, to, ms, watched, after }) => new Promise<Frame[]>((done) => {
    const frames: Frame[] = [];
    const start = performance.now();
    let sent = -1;
    const next = () => {
      const now = performance.now() - start;
      const part = Math.min(1, now / ms);
      const [x, y] = [from.x + (to.x - from.x) * part, from.y + (to.y - from.y) * part];
      const under = document.elementFromPoint(x, y);
      if (part !== sent) under?.dispatchEvent(new PointerEvent("pointermove", { clientX: x, clientY: y, bubbles: true, pointerType: "mouse" }));
      sent = part;
      frames.push({
        ms: now, y,
        near: document.querySelector<HTMLElement>("[data-near]")?.dataset.name ?? null,
        under: under?.closest<HTMLElement>("[role=tab]")?.dataset.name ?? null,
        width: document.querySelector<HTMLElement>(`[data-name="${watched}"]`)!.getBoundingClientRect().width,
      });
      if (now < ms + after) requestAnimationFrame(next);
      else done(frames);
    };
    next();
  }), { from, to, ms, watched, after });

test("a name comes towards a quick pointer, and grows evenly without going too far", async ({ page }) => {
  await open(page, "inbox");
  const goal = await middle(page, "Answered");
  const closed = await width(page, "Answered");
  const frames = await glide(page, { x: goal.x, y: goal.y - 350 }, goal, 250, "Answered");
  const first = frames.find((frame) => frame.near === "Answered")!;
  // Still on its way.
  expect(goal.y - first.y).toBeGreaterThan(50);
  const widths = frames.map((frame) => frame.width);
  for (let i = 1; i < widths.length; i++) expect(widths[i]).toBeGreaterThanOrEqual(widths[i - 1]! - 0.5);
  expect(widths[0]).toBeCloseTo(closed, 0);
  expect(widths.at(-1)).toBeGreaterThan(closed + 50);
});

test("a pointer that passes by, or stops before it is there, leaves them closed", async ({ page }) => {
  await open(page, "inbox");
  const goal = await middle(page, "Answered");
  // Along the list, above them.
  const past = await glide(page, { x: 20, y: goal.y - 150 }, { x: 290, y: goal.y - 150 }, 200, "Answered", 200);
  expect(past.every((frame) => frame.near === null)).toBe(true);
  // Quickly towards them, but only halfway.
  const stopped = await glide(page, { x: goal.x, y: goal.y - 300 }, { x: goal.x, y: goal.y - 90 }, 150, "Answered");
  expect(stopped.some((frame) => frame.near !== null)).toBe(true);
  expect(stopped.at(-1)!.near).toBeNull();
  await still(page);
  expect(await width(page, "Answered")).toBeCloseTo(stopped[0]!.width, 0);
});

test("from one to the next: the pointer stays on what it went to, although the one behind gets narrower", async ({ page }) => {
  await open(page, "inbox");
  const hourglass = await middle(page, "Not picked up");
  await glide(page, { x: hourglass.x, y: hourglass.y - 100 }, hourglass, 100, "Not picked up");
  // The left end of the icon beside it, that is the hard place.
  const box = (await tab(page, "Answered").boundingBox())!;
  const frames = await glide(page, hourglass, { x: box.x + 3, y: hourglass.y }, 200, "Answered");
  expect(frames.at(-1)).toMatchObject({ near: "Answered", under: "Answered" });
  await page.mouse.click(box.x + 3, hourglass.y);
  await expect(tab(page, "Answered")).toHaveAttribute("aria-selected", "true");
});

test("the whole corner can be pressed, down to the edge of the window", async ({ page }) => {
  await open(page, "inbox");
  const { height } = page.viewportSize()!;
  const list = (await page.locator("#list").boundingBox())!;
  await page.mouse.click(list.x + list.width - 2, height - 2);
  await expect(tab(page, "Not picked up")).toHaveAttribute("aria-selected", "true");
  await page.mouse.move(700, 300);
  await still(page);
  const goal = await middle(page, "Answered");
  await page.mouse.click(goal.x, height - 2);
  await expect(tab(page, "Answered")).toHaveAttribute("aria-selected", "true");
});

test("with less motion the names are simply there", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "inbox");
  const goal = await middle(page, "Answered");
  const widths = (await glide(page, { x: goal.x, y: goal.y - 100 }, goal, 100, "Answered", 200)).map((frame) => Math.round(frame.width));
  expect(new Set(widths).size).toBe(2);
});
