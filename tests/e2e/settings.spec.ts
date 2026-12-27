import { expect, test, type Page } from "@playwright/test";
import { arrive, still, capsOf, open, title, sent, toasts } from "./helpers";

const dialog = (page: Page) => page.getByRole("dialog", { name: "Settings" });
const answer = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

test("only with the keyboard: every setting applies at once, Esc goes back to where one was", async ({ page }) => {
  await open(page, "inbox");
  await page.keyboard.press("ArrowRight");
  const before = await page.evaluate(() => document.activeElement?.outerHTML);
  await page.keyboard.press("Meta+,");
  await expect(dialog(page).getByRole("radio", { name: "System" })).toBeFocused();

  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(dialog(page).getByRole("radio", { name: "Dark" })).toBeChecked();
  await expect(page.locator("html")).toHaveClass(/dark/);

  await page.keyboard.press("Tab");
  await expect(dialog(page).getByRole("switch", { name: "The pigeon pops up" })).toBeChecked();
  await page.keyboard.press("Tab");
  await expect(dialog(page).getByRole("switch", { name: "Highlight the recommendation" })).not.toBeChecked();
  await page.keyboard.press("Tab");
  await page.keyboard.press("ArrowRight");
  await expect(dialog(page).getByRole("radio", { name: "Return", exact: true })).toBeChecked();
  await page.keyboard.press("Tab");
  await expect(dialog(page).getByRole("switch", { name: "Answer with single letters" })).toBeChecked();
  await page.keyboard.press("Space");
  await expect(dialog(page).getByRole("switch", { name: "Answer with single letters" })).not.toBeChecked();
  await page.keyboard.press("Tab");
  await page.keyboard.press("ArrowLeft");
  await expect(dialog(page).getByRole("radio", { name: "5 seconds" })).toBeChecked();
  await page.keyboard.press("Tab");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(dialog(page).getByRole("radio", { name: "Never" })).toBeChecked();

  await page.keyboard.press("Escape");
  await expect(dialog(page)).toBeHidden();
  expect(await page.evaluate(() => document.activeElement?.outerHTML)).toBe(before);
  expect(await sent(page)).toEqual([]);
  await page.keyboard.press("a"); // turned off
  expect(await sent(page)).toEqual([]);
});

test("with Return chosen, Return takes the recommendation, but never merges", async ({ page }) => {
  await open(page, "inbox", "&accept=return");
  expect(await capsOf(answer(page, "Use B"))).toEqual(["↵"]);
  await page.keyboard.press("Meta+ArrowLeft");
  expect(await capsOf(answer(page, "Use B"))).toEqual([]);
  await page.keyboard.press("Enter"); // a row: to the question
  expect(await sent(page)).toEqual([]);
  await expect(title(page)).toBeFocused();
  await page.keyboard.press("Enter");
  expect(await sent(page)).toMatchObject([{ number: 42, option: "B" }]);

  await expect(title(page)).toHaveText("Merge the date picker fix?");
  await still(page);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await page.keyboard.press("Enter"); // Cancel has the focus
  await expect(page.getByRole("alertdialog")).toBeHidden();
  expect(await sent(page)).toHaveLength(1);
});

test("the time to undo is the chosen one", async ({ page }) => {
  await page.clock.install();
  await open(page, "inbox");
  await page.keyboard.press("Meta+,");
  await dialog(page).getByRole("radio", { name: "20 seconds" }).click();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Meta+Enter");
  await expect(toasts(page)).toHaveCount(1);
  await page.clock.runFor(18_000);
  await expect(toasts(page)).toHaveCount(1);
  await page.clock.runFor(3_000);
  await expect(toasts(page)).toHaveCount(0);
});

test("the Mac's menu opens it from anywhere, a click beside it closes it", async ({ page }) => {
  await open(page, "wide");
  await page.keyboard.press("Space");
  await page.evaluate(() => (window as unknown as { pigeon: { openSettings(): void } }).pigeon.openSettings());
  await expect(dialog(page)).toBeVisible();
  await page.mouse.click(10, 400);
  await expect(dialog(page)).toBeHidden();
  await expect(title(page)).toBeFocused();
});

test("without the pigeon popping up it is simply there, and simply gone", async ({ page }) => {
  await open(page, "empty");
  await still(page);
  await page.keyboard.press("Meta+,");
  await dialog(page).getByRole("switch", { name: "The pigeon pops up" }).click();
  await page.keyboard.press("Escape");
  await arrive(page);
  await expect(page.locator(".ducks")).toHaveCount(0);
  await still(page);
  await page.waitForTimeout(750);
  await page.keyboard.type("Clear");
  await page.keyboard.press("Meta+Enter");
  await expect(title(page)).toHaveText("Nobody is waiting");
  expect(await page.locator(".neck").evaluate((neck) => neck.style.transform)).toBe("");
});

test("the recommended row looks like the others until one wants it to stand out", async ({ page }) => {
  await open(page, "kinds");
  await still(page);
  const colours = () => page.locator("main li[data-option] > button").evaluateAll((all) => all.map((row) => getComputedStyle(row).backgroundColor));
  const [first, ...others] = await colours();
  expect(new Set([first, ...others]).size).toBe(1);
  await expect(page.locator("main").getByText("Recommended", { exact: true })).toHaveCount(1);
  await page.keyboard.press("Meta+,");
  await dialog(page).getByRole("switch", { name: "Highlight the recommendation" }).click();
  await page.keyboard.press("Escape");
  await still(page);
  expect(new Set(await colours()).size).toBe(2);
  await expect(page.locator("main").getByText("Recommended", { exact: true })).toHaveCount(1);
});
