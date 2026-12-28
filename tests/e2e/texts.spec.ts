/** Questions whose answers are texts: tiles beside each other, like pictures. */
import { expect, test, type Page } from "@playwright/test";
import { oneAtATime, open, sent } from "./helpers";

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

const name = (page: Page, id: string) => tile(page, id).locator("[data-stop]");
const text = (page: Page, id: string) => page.getByRole("region", { name: `Text ${id}` });

test("one at a time: a click shows a text and answers nothing, its button is in sight without scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, "texts");
  await oneAtATime(page);
  await expect(text(page, "A")).toBeVisible();
  for (const id of ["B", "C", "A"]) {
    await name(page, id).click();
    await expect(text(page, id)).toBeVisible();
    await expect(answer(page, id)).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("main").getByRole("button", { name: /^Go on with/ })).toHaveCount(1);
  }
  expect(await sent(page)).toEqual([]);
  await name(page, "C").click();
  await answer(page, "C").click();
  await expect.poll(() => sent(page)).toMatchObject([{ option: "C" }]);
});

test("one at a time: the arrows change the text, Tab goes on to it and its button", async ({ page }) => {
  await open(page, "texts");
  await oneAtATime(page);
  await page.keyboard.press("ArrowDown");
  await expect(name(page, "A")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(text(page, "B")).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(text(page, "B")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(answer(page, "B")).toBeFocused();
  expect(await sent(page)).toEqual([]);
  await page.keyboard.press("Meta+Enter");
  await expect.poll(() => sent(page)).toMatchObject([{ option: "B" }]);
});

test("one at a time: in a text that goes on, up and down scroll it, and the next one starts at its top", async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 620 });
  await open(page, "texts");
  await oneAtATime(page);
  const scrolled = (id: string) => text(page, id).evaluate((element) => element.scrollTop);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Tab");
  await expect(text(page, "A")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => scrolled("A")).toBeGreaterThan(0);
  await expect(text(page, "A")).toBeFocused();
  await name(page, "B").click();
  expect(await scrolled("B")).toBe(0);
});

test("one at a time: an answered one opens with the chosen text", async ({ page }) => {
  await open(page, "texts");
  await oneAtATime(page);
  await page.keyboard.press("Meta+0");
  await page.getByRole("navigation", { name: "Questions" }).getByRole("button", { name: /Which post about Harbor/ }).click();
  await expect(name(page, "B")).toContainText("You chose this");
  await expect(text(page, "B")).toContainText("At four in the morning");
  await expect(answer(page, "B")).toHaveCount(0);
});
