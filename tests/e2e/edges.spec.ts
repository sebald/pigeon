import { expect, test, type Page } from "@playwright/test";
import { open, still } from "./helpers";

/** How much of the fade is there, and whether it lies exactly on the edge. */
const edge = (page: Page, box: string, side: "top" | "bottom") =>
  page.locator(`${box} > .edge[data-edge=${side}]`).evaluate((element) => {
    const [own, around] = [element.getBoundingClientRect(), element.parentElement!.getBoundingClientRect()];
    const layer = getComputedStyle(element, "::after");
    return {
      there: Number(layer.opacity),
      blurred: layer.backdropFilter.startsWith("blur"),
      off: Math.round(element.dataset.edge === "top" ? own.top - around.top : own.bottom - around.bottom),
      wide: Math.round(own.width) === element.parentElement!.clientWidth,
      sideways: element.parentElement!.scrollWidth > element.parentElement!.clientWidth,
    };
  });
const scroll = (page: Page, box: string, to: "start" | "middle" | "end") =>
  page.locator(box).evaluate((element, to) => {
    element.scrollTop = { start: 0, middle: 0.5, end: 1 }[to] * (element.scrollHeight - element.clientHeight);
  }, to);
const all = { there: 1, blurred: true, off: 0, wide: true, sideways: false };

const LIST = "#list .scrolls";

test("the list fades and blurs only where one can scroll on", async ({ page }) => {
  await open(page, "many");
  await expect.poll(() => edge(page, LIST, "top")).toMatchObject({ there: 0 });
  await expect.poll(() => edge(page, LIST, "bottom")).toEqual(all);
  await scroll(page, LIST, "middle");
  await expect.poll(() => edge(page, LIST, "top")).toEqual(all);
  await expect.poll(() => edge(page, LIST, "bottom")).toEqual(all);
  await scroll(page, LIST, "end");
  await expect.poll(() => edge(page, LIST, "bottom")).toMatchObject({ there: 0 });
});

test("a list that fits has no fade", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await open(page, "inbox");
  for (const side of ["top", "bottom"] as const) await expect.poll(() => edge(page, LIST, side)).toMatchObject({ there: 0 });
});

test("the question and a dialog fade the same way", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 480 });
  await open(page, "inbox");
  await scroll(page, "main [data-page]", "middle");
  for (const side of ["top", "bottom"] as const) await expect.poll(() => edge(page, "main [data-page]", side)).toEqual(all);
  await page.keyboard.press("Meta+,");
  await scroll(page, "[role=dialog]", "middle");
  for (const side of ["top", "bottom"] as const) await expect.poll(() => edge(page, "[role=dialog]", side)).toEqual(all);
});

for (const [width, height] of [[1440, 900], [1000, 600], [500, 700]] as const) {
  test(`the empty inbox doesn't scroll, ${width} by ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page, "empty");
    const further = () => page.evaluate(() => [document.querySelector("main")!, document.documentElement].map((box) => box.scrollHeight - box.clientHeight));
    expect(await further()).toEqual([0, 0]);
    // Also while the pigeon comes up.
    await still(page);
    expect(await further()).toEqual([0, 0]);
    await expect.poll(() => edge(page, "main", "bottom")).toMatchObject({ there: 0 });
  });
}

test("in one column the fade is at the edge of the window", async ({ page }) => {
  await page.setViewportSize({ width: 500, height: 600 });
  await open(page, "many");
  await page.evaluate(() => scrollTo(0, 300));
  const top = page.locator(`${LIST} > .edge[data-edge=top]`);
  await expect.poll(() => top.evaluate((element) => [element.getBoundingClientRect().top, getComputedStyle(element, "::after").opacity])).toEqual([0, "1"]);
});

test("what gets the focus by keyboard doesn't stay under the fade", async ({ page }) => {
  await open(page, "many");
  await page.locator("#list [aria-current]").focus();
  for (let i = 0; i < 14; i++) await page.keyboard.press("ArrowDown");
  const free = () => page.locator("#list [aria-current]").evaluate((row) => {
    const [own, box] = [row.getBoundingClientRect(), row.closest(".scrolls")!.getBoundingClientRect()];
    return own.top >= box.top + 39 && own.bottom <= box.bottom - 39;
  });
  await expect.poll(free).toBe(true);
});
