/** Questions whose answers are texts: tiles beside each other, like pictures. */
import { expect, test, type Page } from "@playwright/test";
import { open, sent } from "./helpers";

const tile = (page: Page, id: string) => page.locator(`main [data-option="${id}"]`);
const more = (page: Page, id: string) => page.getByRole("button", { name: `Read all of ${id}` });
const answer = (page: Page, id: string) => page.getByRole("main").getByRole("button", { name: `Go on with ${id}` });

test("each text is an answer of its own, with its button right below it", async ({ page }) => {
  await open(page, "texts");
  const tops = [];
  for (const id of ["A", "B", "C"]) {
    const text = (await tile(page, id).locator("[data-text]").boundingBox())!;
    const button = (await answer(page, id).boundingBox())!;
    expect(button.x).toBeCloseTo(text.x, -1);
    expect(button.y).toBeGreaterThan(text.y + text.height);
    await expect(answer(page, id)).toBeInViewport({ ratio: 1 });
    tops.push([text.y, button.y]);
  }
  expect(tops[1]).toEqual(tops[0]);
  expect(tops[2]).toEqual(tops[0]);
  await expect(page.getByRole("button", { name: "None of them yet" })).toBeVisible();
});

test("a text that goes on says so, a whole one doesn't", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, "texts");
  for (const id of ["A", "B", "C"]) await expect(more(page, id)).toBeVisible();
  await expect(tile(page, "A").getByText(`Read all of A`)).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Meta+ArrowDown");
  await expect(page.getByText("Look after a lighthouse for thirty nights.")).toBeVisible();
  await expect(page.locator("[data-goes-on]")).toHaveCount(0);
});

test("the arrows go through the texts, and Cmd + Return takes the one with the focus", async ({ page }) => {
  await open(page, "texts");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(tile(page, "C").locator(":focus")).toHaveCount(1);
  await page.keyboard.press("Meta+Enter");
  await expect.poll(() => sent(page)).toMatchObject([{ option: "C" }]);
});

test("a text is never read as HTML, and one from right to left starts at the right", async ({ page }) => {
  await open(page, "texts");
  await page.keyboard.press("Meta+ArrowDown");
  await page.keyboard.press("Meta+ArrowDown");
  await expect(tile(page, "B").locator("[data-text] p")).toHaveText("<i>Harbor</i>, a small game about a lighthouse. harbor.example/play");
  const sides = await tile(page, "E").locator("[data-text] p").evaluate((p) => {
    const range = document.createRange();
    range.setStart(p.firstChild!, 0);
    range.setEnd(p.firstChild!, 3);
    const [box, letters] = [p.getBoundingClientRect(), range.getBoundingClientRect()];
    return { left: letters.left - box.left, right: box.right - letters.right };
  });
  expect(sides.right).toBeLessThan(sides.left);
});

test("an answered one shows all texts and marks the chosen one", async ({ page }) => {
  await open(page, "texts");
  await page.keyboard.press("Meta+0");
  await page.getByRole("navigation", { name: "Questions" }).getByRole("button", { name: /Which post about Harbor/ }).click();
  await expect(tile(page, "B")).toContainText("You chose this");
  await expect(tile(page, "A")).not.toContainText("Recommended");
  await expect(tile(page, "C")).toContainText("Do you have ten minutes");
  await expect(answer(page, "B")).toHaveCount(0);
});
