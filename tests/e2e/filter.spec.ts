import { expect, test, type Page } from "@playwright/test";
import { capsOf, field, list, open, pickUp, row, rows, sent, still, title, toasts } from "./helpers";

const tab = (page: Page, name: string) => page.getByRole("tab", { name });
/** How wide its name is right now. */
const nameOf = (page: Page, name: string) => tab(page, name).locator("[data-unfolds=name]").evaluate((element) => Math.round(element.getBoundingClientRect().width));

test("the three lists: the inbox first, answered ones by day, and the ones nobody picked up", async ({ page }) => {
  await open(page, "inbox");
  await expect(tab(page, "Inbox, 5")).toHaveAttribute("aria-selected", "true");
  await expect(rows(page)).toHaveCount(5);
  await expect(row(page, "Rounder corners")).toBeHidden();

  await tab(page, "Answered").click();
  await expect(rows(page)).toHaveCount(8);
  await expect(list(page).getByRole("heading").first()).toHaveText(/today|yesterday/i);
  await expect(row(page, "Which scarf")).toContainText('You: Use A, "but a bit shorter"');
  // Only looked around.
  await expect(title(page)).toHaveText("Which hat should Pip get?");

  await tab(page, "Not picked up").click();
  await expect(rows(page)).toHaveCount(1);
  await row(page, "Rounder corners").click();
  await expect(page.getByRole("button", { name: "Copy answer" })).toBeVisible();
  await pickUp(page, 37);
  await expect(toasts(page)).toContainText("Blip UI picked up your answer");
  await expect(title(page)).toHaveText("Rounder corners on windows?");
  await expect(page.getByRole("button", { name: "Copy answer" })).toBeHidden();
  await expect(list(page)).toContainText("Every answer was picked up.");
});

test("an old question shows what was chosen and can't be answered again", async ({ page }) => {
  await open(page, "answered");
  await expect(page.locator("main li[data-option=A]")).toContainText("You chose this");
  await expect(page.locator("main")).not.toContainText("Recommended");
  await expect(page.locator("main").getByRole("button", { name: /^Use/ })).toHaveCount(0);
  for (const key of ["b", "Meta+Enter", "t", "n"]) await page.keyboard.press(key);
  await page.keyboard.press("Space");
  const full = page.getByRole("dialog");
  await expect(full).toBeVisible();
  await expect(full.getByRole("button", { name: /^Use/ })).toHaveCount(0);
  await page.keyboard.press("b");
  await page.keyboard.press("Escape");
  await expect(full).toBeHidden();
  expect(await sent(page)).toEqual([]);
  await expect(title(page)).toHaveText("Which scarf should Pip get?");
});

test("an answer is in Answered at once, and gone from there when it is taken back", async ({ page }) => {
  await open(page, "inbox");
  await page.keyboard.press("a");
  await tab(page, "Answered").click();
  await expect(rows(page).first()).toContainText("Which hat should Pip get?");
  await page.keyboard.press("Meta+z");
  await expect(rows(page).first()).toContainText("Which scarf");
  await expect(title(page)).toHaveText("Which hat should Pip get?");
  await expect(tab(page, "Inbox, 5")).toBeVisible();
});

test("by keyboard: Cmd + 0 goes on, arrows between the names, Esc back to the inbox", async ({ page }) => {
  await open(page, "inbox");
  await page.keyboard.down("Meta");
  await expect.poll(() => capsOf(tab(page, "Answered"))).toEqual(["⌘0"]);
  await page.keyboard.press("0");
  await page.keyboard.up("Meta");
  await expect(tab(page, "Answered")).toHaveAttribute("aria-selected", "true");
  // It didn't take the focus from the question.
  await expect(title(page)).toBeFocused();

  await page.keyboard.press("Meta+ArrowLeft");
  await expect(row(page, "Which scarf")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(row(page, "Merge the smaller")).toBeFocused();
  await expect(title(page)).toHaveText("Merge the smaller buttons?");
  await page.keyboard.press("Meta+0");
  await expect(row(page, "Rounder corners")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(row(page, "Which hat")).toBeFocused();
  await expect(title(page)).toHaveText("Which hat should Pip get?");

  await page.keyboard.press("Tab");
  await expect(tab(page, "Inbox")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(tab(page, "Answered")).toBeFocused();
  await page.keyboard.press("Space");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(tab(page, "Not picked up")).toBeFocused();
  await expect(tab(page, "Not picked up")).toHaveAttribute("aria-selected", "true");
});

test("Cmd + 0 in an empty list keeps the focus in there, and opens a closed list", async ({ page }) => {
  await open(page, "empty");
  await page.keyboard.press("Meta+b");
  await page.keyboard.press("Meta+0");
  await expect(list(page)).toBeVisible();
  await expect(list(page)).toContainText("Nothing answered yet.");
  await tab(page, "Answered").focus();
  await page.keyboard.press("Escape");
  await expect(tab(page, "Inbox")).toBeFocused();
});

test("what is written stays while one looks something up", async ({ page }) => {
  await open(page, "inbox");
  await page.keyboard.press("Meta+5");
  await field(page).fill("The contact page");
  await page.keyboard.press("Meta+0");
  await row(page, "Which scarf").click();
  await tab(page, "Inbox").click();
  await expect(field(page)).toHaveValue("The contact page");
});

test("the name grows out of its icon to the left, under a pointer that stays on it", async ({ page }) => {
  await open(page, "inbox");
  expect(await nameOf(page, "Inbox")).toBeGreaterThan(20);
  expect(await nameOf(page, "Answered")).toBe(0);
  const before = (await tab(page, "Answered").boundingBox())!;
  await tab(page, "Answered").hover();
  await still(page);
  expect(await nameOf(page, "Answered")).toBeGreaterThan(40);
  const after = (await tab(page, "Answered").boundingBox())!;
  expect(after.x + after.width).toBeCloseTo(before.x + before.width, 0);
  expect(after.x).toBeLessThan(before.x - 40);

  // The two longest at once: nothing is cut off.
  await tab(page, "Not picked up").click();
  await tab(page, "Answered").hover();
  await still(page);
  const bar = await page.getByRole("tablist").evaluate((element) => {
    const [first, box] = [element.firstElementChild!.getBoundingClientRect(), element.getBoundingClientRect()];
    return first.left >= box.left && [...element.querySelectorAll("[data-unfolds=name] > span")].every((name) => name.parentElement!.clientWidth === 0 || name.clientWidth <= name.parentElement!.clientWidth + 1);
  });
  expect(bar).toBe(true);
});

test("in a small window only the shown one has its name", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 700 });
  await open(page, "inbox");
  await tab(page, "Not picked up").hover();
  await still(page);
  expect(await nameOf(page, "Not picked up")).toBe(0);
  await expect(tab(page, "Not picked up")).toHaveAttribute("title", "Not picked up");
});
