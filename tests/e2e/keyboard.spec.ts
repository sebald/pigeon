import { expect, test } from "@playwright/test";
import { arrive, list, open, question, sent, status, update } from "./helpers";

test("Return takes the recommendation, the next mail is there, Z brings it back", async ({ page }) => {
  await open(page, "inbox");
  await page.keyboard.press("Enter");
  await expect(question(page)).toHaveText("Merge the date picker fix?");
  await expect(question(page)).toBeFocused();
  await expect(status(page)).toHaveText(`Sent "Use B" to Pip's hat.`);
  expect(await sent(page)).toEqual([{ number: 42, revision: 1, option: "B", note: null }]);

  await page.keyboard.press("z");
  await expect(question(page)).toHaveText("Which hat should Pip get?");
  await expect(page.getByRole("button", { name: "Undo" })).toBeHidden();
  expect(await sent(page)).toEqual([]);
});

test("a note goes along with the letter, and Return in the field sends only the text", async ({ page }) => {
  await open(page, "inbox");
  await page.keyboard.press("n");
  await page.keyboard.type("bitte an der Nase"); // letters are only text here
  await page.keyboard.press("Escape");
  await page.keyboard.press("a");
  await page.keyboard.press("ArrowDown");
  await expect(question(page)).toHaveText("Which title screen?");
  await page.keyboard.press("n");
  await page.keyboard.type("None of them");
  await page.keyboard.press("Enter");
  await expect(question(page)).toHaveText("Keep the fog on the water?");
  expect(await sent(page)).toEqual([
    { number: 42, revision: 1, option: "A", note: "bitte an der Nase" },
    { number: 40, revision: 1, option: null, note: "None of them" },
  ]);
});

test("merging needs Cmd + Return, pressing Return over and over never merges", async ({ page }) => {
  await open(page, "pull-request");
  const dialog = page.getByRole("alertdialog", { name: "Merge #1234 into main?" });
  for (let i = 0; i < 6; i++) await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  expect(await sent(page)).toEqual([]);
  await expect(question(page)).toBeFocused();

  await page.keyboard.press("y");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Tab"); // on "Yes, merge it"
  await page.keyboard.press("Enter");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Meta+Enter");
  await expect(dialog).toBeHidden();
  await expect(question(page)).toHaveText("Which title screen?");
  await expect(question(page)).toBeFocused();
  expect(await sent(page)).toMatchObject([{ option: "yes" }]);
});

test("full size: options keep zoom and place, Return only takes what is recommended", async ({ page }) => {
  await open(page, "wide");
  await page.keyboard.press("Space");
  const full = page.getByRole("dialog", { name: "Which title screen?" });
  const picture = full.getByRole("img");
  await full.getByRole("button", { name: "Zoom in" }).click();
  await full.getByRole("button", { name: "Move right" }).click();
  await expect(full.getByRole("status", { name: "Zoom" })).toHaveText("150%");
  const before = await picture.boundingBox();

  await page.keyboard.press("ArrowRight");
  await expect(full.getByRole("button", { name: "B", exact: true })).toHaveAttribute("aria-pressed", "true");
  expect(await picture.boundingBox()).toEqual(before);
  await page.keyboard.press("Shift+ArrowLeft");
  expect((await picture.boundingBox())!.x).toBeGreaterThan(before!.x);

  await full.getByRole("img").click(); // the focus is off the buttons again
  await page.keyboard.press("Enter");
  expect(await sent(page)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(full).toBeHidden();
  await expect(question(page)).toBeFocused();
});

test("full size, opened from a picture, gives the focus back to it", async ({ page }) => {
  await open(page, "inbox");
  const picture = page.getByRole("button", { name: /tall top hat/ });
  await picture.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog").getByText("700%")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(picture).toBeFocused();
});

test("the list closes with Cmd + B, the button and a swipe, and stays closed", async ({ page }) => {
  await open(page, "inbox");
  await page.keyboard.press("Meta+b");
  await expect(list(page)).toBeHidden();
  await page.reload();
  await expect(question(page)).toBeVisible();
  await expect(list(page)).toBeHidden();
  await page.getByRole("button", { name: "Mail list" }).click();
  await expect(list(page)).toBeVisible();

  await page.mouse.move(900, 400);
  for (let i = 0; i < 6; i++) await page.mouse.wheel(30, 0);
  await expect(list(page)).toBeHidden();
  await page.waitForTimeout(250);
  for (let i = 0; i < 6; i++) await page.mouse.wheel(-30, 0);
  await expect(list(page)).toBeVisible();
});

test("an answer to an old version isn't sent, the new one is shown", async ({ page }) => {
  await open(page, "inbox");
  await update(page, 42, "B is a bit shorter.", true);
  await page.keyboard.press("b");
  await expect(page.getByText("Not sent, the question changed").first()).toBeVisible();
  await expect(page.getByText("Changed just now:")).toBeVisible();
  await expect(question(page)).toHaveText("Which hat should Pip get?");
  expect(await sent(page)).toEqual([]);
  await page.waitForTimeout(800);
  await page.keyboard.press("b");
  await expect.poll(() => sent(page)).toMatchObject([{ number: 42, revision: 2, option: "B" }]);
});

test("a new mail is announced and leaves the focus alone", async ({ page }) => {
  await open(page, "inbox");
  await page.keyboard.press("n");
  await arrive(page);
  await expect(status(page)).toHaveText(/New question from Newcomer/);
  await expect(page.getByRole("textbox")).toBeFocused();
});

test("without letter keys the letters and their hints are gone", async ({ page }) => {
  await open(page, "inbox", "&letters=off");
  await page.keyboard.press("a");
  await expect(question(page)).toHaveText("Which hat should Pip get?");
  await expect(page.getByRole("button", { name: "Use A", exact: true })).toHaveText("Use A");
  await expect(page.getByRole("button", { name: "Use B", exact: true })).toHaveText("Use B↵");
});

test("an answer nobody picked up can be copied with its question", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await open(page, "not-picked-up");
  await page.getByRole("button", { name: "Copy answer" }).click();
  await expect(status(page)).toHaveText("Copied");
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain("P37");
  expect(text).toContain("Question: Rounder corners on windows?");
  expect(text).toContain('My answer: A, "Use A"');
});
