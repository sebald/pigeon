import { expect, test, type Page } from "@playwright/test";
import type { Demo } from "../../src/demo";
import { list, open, title, toasts } from "./helpers";

type Hooks = Window & { pigeon: Demo };
const changeMac = (page: Page, change: Parameters<Demo["changeMac"]>[0]) => page.evaluate((c) => (window as unknown as Hooks).pigeon.changeMac(c), change);
const asks = (page: Page) => page.evaluate(() => (window as unknown as Hooks).pigeon.settings().allSessionsAsk);
const main = (page: Page) => page.getByRole("main");

test("a new user connects Claude with one press, right where they are", async ({ page }) => {
  await open(page, "empty", "&claude");
  await expect(title(page)).toHaveText("Let Claude ask you here");
  await expect(list(page)).toContainText("Claude isn't connected yet.");
  // What is written where, before anything is.
  for (const text of ["~/.local/bin", "~/.claude/skills", "turns on “All sessions ask here”", "takes it all back", "without asking you", "except in auto mode"]) await expect(main(page)).toContainText(text);
  expect(await asks(page)).toBe(false);
  await main(page).getByRole("button", { name: "Connect Claude" }).focus();
  await page.keyboard.press("Enter");
  await expect(title(page)).toHaveText("Nobody is waiting");
  await expect(title(page)).toBeFocused();
  await expect(main(page)).toContainText("Start a new Claude session, and it asks you here");
  await expect(list(page)).toContainText("You're all caught up.");
  expect(await asks(page)).toBe(true);
});

test("whoever has one of the two gets only the other", async ({ page }) => {
  await open(page, "empty", "&claude");
  await changeMac(page, { command: "linked" });
  await expect(main(page).getByRole("listitem").filter({ hasText: "~/.local/bin" }).getByText("Already there")).toBeVisible();
  await main(page).getByRole("button", { name: "Add what is missing" }).click();
  await expect(title(page)).toHaveText("Nobody is waiting");
});

test("what is in the way is left alone, and nothing is turned on", async ({ page }) => {
  await open(page, "empty", "&claude&link=other");
  await expect(main(page)).toContainText("Pigeon leaves it alone");
  await expect(main(page).getByRole("button", { name: "Show in Finder" })).toBeVisible();
  await main(page).getByRole("button", { name: "Try again" }).click();
  await expect(main(page).getByRole("listitem").filter({ hasText: "~/.local/bin" }).getByText("Already there")).toBeVisible();
  await expect(main(page).getByRole("button", { name: "Try again" })).toBeFocused();
  expect(await asks(page)).toBe(false);
  // The user moved it away and comes back.
  await changeMac(page, { skillLink: "missing" });
  await main(page).getByRole("button", { name: "Add what is missing" }).click();
  await expect(title(page)).toHaveText("Nobody is waiting");
});

test("a reason is shown where it belongs", async ({ page }) => {
  await open(page, "empty", "&claude");
  await changeMac(page, { refuses: "the folder is locked" });
  await main(page).getByRole("button", { name: "Connect Claude" }).click();
  await expect(main(page).getByText("Didn't work: the folder is locked")).toHaveCount(2);
  expect(await asks(page)).toBe(false);
});

test("from the disk image it first has to be moved", async ({ page }) => {
  await open(page, "empty");
  await changeMac(page, { command: "homeless", skillLink: "homeless" });
  await expect(main(page)).toContainText("First move Pigeon into your Applications folder");
  await expect(main(page).getByRole("button")).toHaveCount(0);
});

test("whoever is connected sees nothing new, and a copy that can't connect offers nothing", async ({ page }) => {
  await open(page, "empty", "&all");
  await expect(main(page)).toContainText("New questions land here.");
  await changeMac(page, { command: "off", skillLink: "off" });
  await expect(title(page)).toHaveText("Nobody is waiting");
});

test("says that the connection is lost, also with questions in the inbox", async ({ page }) => {
  await open(page, "inbox", "&claude&all&link=moved");
  await expect(toasts(page)).toContainText("Claude isn't connected any more");
});

test("on a narrow window everything can be reached", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await open(page, "empty", "&claude&link=other");
  const button = main(page).getByRole("button", { name: "Try again" });
  await button.scrollIntoViewIfNeeded();
  await expect(button).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  await main(page).getByText("except in auto mode").scrollIntoViewIfNeeded();
  await expect(main(page).getByText("except in auto mode")).toBeInViewport({ ratio: 1 });
});

test("the inbox only says connected as long as it is true", async ({ page }) => {
  await open(page, "empty", "&claude");
  await main(page).getByRole("button", { name: "Connect Claude" }).click();
  await page.keyboard.press("Meta+,");
  await page.getByRole("switch", { name: "All sessions ask here" }).click();
  await page.keyboard.press("Escape");
  await expect(main(page)).toContainText("Claude sessions ask you here once you type /pigeon there.");
});

test("a program of the user's called pigeon: says before the click where it goes", async ({ page }) => {
  await open(page, "empty", "&claude");
  await changeMac(page, { command: "other" });
  await expect(main(page)).toContainText("Your own one of that name is kept as pigeon-before, and “Disconnect” brings it back");
  await main(page).getByRole("button", { name: "Connect Claude" }).click();
  await expect(main(page)).toContainText("Connected.");
});
