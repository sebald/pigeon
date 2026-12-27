/**
 * Every kind of question in SPEC.md, answered by keyboard only and taken back.
 * How they look in light, dark, narrow and with large text: wcag.spec.ts.
 */
import { expect, test, type Page } from "@playwright/test";
import type { Scene } from "../../src/demo";
import { open, sent, still, title, toasts } from "./helpers";

type Kind = {
  name: string;
  scene: Scene;
  /** How often Cmd + down from the first question. */
  at?: number;
  title: string;
  keys: string[];
  sends: object;
  says: string;
};

const kinds: Kind[] = [
  { name: "pictures", scene: "inbox", title: "Which hat should Pip get?", keys: ["a"], sends: { option: "A" }, says: `Sent "Use A" to Pip's hat` },
  { name: "words with an explanation", scene: "kinds", title: "Where should the label", keys: ["b"], sends: { option: "B", options: null }, says: `Sent "Beside the field" to Forms` },
  { name: "several at once", scene: "kinds", at: 1, title: "Which of these should I fix", keys: ["c", "a", "Meta+Enter"], sends: { option: null, options: ["B", "C"] }, says: "Sent 2 of 4 to Review" },
  { name: "yes or no about a picture", scene: "wide", at: 1, title: "Keep the fog", keys: ["Meta+Enter"], sends: { option: "no" }, says: `Sent "No, remove it" to Shell` },
  { name: "may I do this", scene: "pull-request", title: "Merge the date picker fix?", keys: ["y", "Meta+Shift+Enter"], sends: { option: "yes" }, says: `Sent "Yes, merge it" to Date picker` },
  { name: "is this text okay", scene: "kinds", at: 2, title: "May I send this reply", keys: ["Meta+Enter"], sends: { option: "yes" }, says: `Sent "Yes, send it" to Reply` },
  { name: "your own words", scene: "kinds", at: 5, title: "Is the new menu clear", keys: ["Y", "e", "s", "Meta+Enter"], sends: { option: null, note: "Yes" }, says: "Sent your answer to Front page" },
  { name: "something only you can do", scene: "kinds", at: 3, title: "Please sign in", keys: ["d"], sends: { option: "done" }, says: `Sent "Done, I'm signed in" to Pictures` },
  {
    name: "a few that belong together", scene: "kinds", at: 4, title: "Three things about", keys: ["a", "b", "Meta+Enter", "Meta+Enter"],
    sends: { option: null, parts: [{ option: "A", note: null }, { option: "B", note: null }, { option: "B", note: null }] }, says: "Sent 3 answers to Tutorial",
  },
];

const goTo = async (page: Page, scene: Scene, at = 0) => {
  await open(page, scene);
  for (let i = 0; i < at; i++) await page.keyboard.press("Meta+ArrowDown");
};

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  for (const kind of kinds) {
    test(`${kind.name}${reducedMotion === "reduce" ? ", with less motion" : ""}: answered by keyboard and taken back`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion });
      await goTo(page, kind.scene, kind.at);
      await expect(title(page)).toContainText(kind.title);
      for (const key of kind.keys) await page.keyboard.press(key);
      await expect(toasts(page)).toContainText(kind.says);
      await expect.poll(() => sent(page)).toMatchObject([kind.sends]);
      await still(page);
      await expect(title(page)).not.toContainText(kind.title);

      await page.keyboard.press("Meta+z");
      await expect(title(page)).toContainText(kind.title);
      await expect(toasts(page)).toHaveCount(0);
      await expect.poll(() => sent(page)).toEqual([]);
      await still(page);
    });
  }
}

test("several: the recommendation is ticked, Space on a row changes it, none is an answer too", async ({ page }) => {
  await goTo(page, "kinds", 1);
  const box = (name: string) => page.getByRole("checkbox", { name });
  await expect(box("Contrast of the hints")).toBeChecked();
  await expect(box("Toast covers a button")).not.toBeChecked();
  await page.keyboard.press("ArrowDown");
  await expect(box("Contrast of the hints")).toBeFocused();
  await page.keyboard.press("Space");
  await expect(box("Contrast of the hints")).not.toBeChecked();
  await page.keyboard.press("b");
  await expect(page.getByRole("button", { name: "None of them" })).toBeVisible();
  await page.keyboard.press("Meta+Enter");
  await expect.poll(() => sent(page)).toMatchObject([{ options: [] }]);
});

test("a text: Change it goes to the note, and what is written there is sent as the change", async ({ page }) => {
  await goTo(page, "kinds", 2);
  await page.keyboard.press("c");
  await expect(page.getByRole("textbox")).toBeFocused();
  expect(await sent(page)).toEqual([]);
  await page.keyboard.type("Friendlier");
  await page.keyboard.press("Meta+Enter");
  await expect.poll(() => sent(page)).toMatchObject([{ option: "change", note: "Friendlier" }]);
});

test("parts: one after the other, back and forth, own words too, and nothing is sent before the end", async ({ page }) => {
  await goTo(page, "kinds", 4);
  const part = (name: string) => page.getByRole("heading", { name });
  await page.keyboard.press("a");
  await expect(part("How long should it be?")).toBeFocused();
  await expect(page.getByText("1 of 3 answered")).toBeVisible();
  await page.keyboard.press("Meta+z");
  await expect(part("What does the tutorial start with?")).toBeFocused();
  await page.keyboard.press("b");
  await page.keyboard.press("n");
  await page.keyboard.type("90 seconds");
  await page.keyboard.press("Meta+Enter");
  await expect(part("Which keys should it show?")).toBeFocused();
  await page.keyboard.press("Meta+Enter");
  await expect(page.getByRole("button", { name: "Send all 3 answers" })).toBeFocused();
  expect(await sent(page)).toEqual([]);

  // Changing the first one leads back to the end.
  await page.getByRole("button", { name: /What does the tutorial start with.*Change/ }).click();
  await page.keyboard.press("a");
  await page.keyboard.press("Meta+Enter");
  await expect.poll(() => sent(page)).toMatchObject([
    { parts: [{ option: "A" }, { option: null, note: "90 seconds" }, { option: "B" }] },
  ]);
});

test("Cmd + Z in the note field: takes back the answer, but belongs to the text once something was typed", async ({ page }) => {
  await open(page, "inbox");
  await page.keyboard.press("b");
  await still(page);
  await page.keyboard.press("n");
  await page.keyboard.type("hm");
  await page.keyboard.press("Meta+z");
  await expect(toasts(page)).toHaveCount(1);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Meta+ArrowDown");
  await page.keyboard.press("n");
  await page.keyboard.press("Meta+z");
  await expect(title(page)).toHaveText("Which hat should Pip get?");
});

test("toasts lie behind each other and fan out for the focus and the pointer", async ({ page }) => {
  await open(page, "inbox");
  for (const key of ["b", "x", "a"]) {
    await page.keyboard.press(key);
    await still(page);
  }
  const tops = async () => {
    await still(page);
    return toasts(page).evaluateAll((all) => all.map((toast) => Math.round(toast.getBoundingClientRect().top)));
  };
  const apart = (list: number[]) => list.slice(1).map((top, i) => top - list[i]!);
  for (const gap of apart(await tops())) expect(gap).toBeLessThan(20);
  await toasts(page).first().getByRole("button", { name: "Undo" }).focus();
  for (const gap of apart(await tops())) expect(gap).toBeGreaterThan(50);
  await page.keyboard.press("Escape");
  await title(page).focus();
  for (const gap of apart(await tops())) expect(gap).toBeLessThan(20);
  await toasts(page).last().hover();
  for (const gap of apart(await tops())) expect(gap).toBeGreaterThan(50);
});

test("from part to part nothing changes its size or place, only the marker and what is asked move", async ({ page }) => {
  await page.clock.install();
  await goTo(page, "kinds", 4);
  await page.clock.pauseAt(Date.now() + 2000);
  await page.clock.runFor(1000);
  const look = () =>
    page.evaluate(() => {
      const box = (element: Element) => {
        const { left, top, width, height } = element.getBoundingClientRect();
        return [left, top, width, height].map(Math.round).join();
      };
      const panels = [...document.querySelectorAll<HTMLElement>("[data-panel]")];
      return {
        steps: [...document.querySelectorAll("[data-part]")].map(box).join(" "),
        titles: [...document.querySelectorAll("[data-part] [data-title]")].map(box).join(" "),
        room: panels[0]!.parentElement!.offsetHeight,
        // How many can be read at the same time.
        read: panels.filter((panel) => getComputedStyle(panel).visibility === "visible" && Number(getComputedStyle(panel).opacity) > 0.02).length,
        marker: document.querySelector("[data-marker]")!.getBoundingClientRect().top,
        slid: Number(/translateX\((-?[\d.]+)/.exec(document.querySelector<HTMLElement>("[data-panel][data-now]")!.style.transform)?.[1] ?? 0),
      };
    });
  const { steps, titles, room, marker } = await look();
  for (const [key, way, frames] of [["a", 1, 45], ["b", 1, 45], ["b", 1, 45], ["Meta+z", -1, 45], ["Meta+z", -1, 5], ["Meta+z", -1, 45]] as const) {
    await page.keyboard.press(key);
    let last = await look();
    expect(last.slid * way).toBeGreaterThan(0);
    for (let i = 0; i < frames; i++) {
      await page.clock.runFor(17);
      const now = await look();
      expect(now).toMatchObject({ steps, titles, room });
      expect(now.read).toBeLessThanOrEqual(1);
      // Heavy, and without going too far.
      expect(now.slid * way).toBeGreaterThanOrEqual(-0.5);
      expect(now.slid * way).toBeLessThanOrEqual(last.slid * way);
      last = now;
    }
  }
  expect((await look()).marker).toBeCloseTo(marker, 0);
});

test("a question that needs words has its field ready, and says what it asks", async ({ page }) => {
  await open(page, "inbox");
  await page.keyboard.press("Meta+5");
  const field = page.getByRole("textbox", { name: "Is the new menu clear on a phone? Your answer" });
  await expect(field).toBeFocused();
  await expect(field).toHaveAccessibleDescription(/one button now instead of five links/);
  await expect(page.getByRole("button", { name: "Send" })).toBeDisabled();
  // Nothing is written yet, so the keys still go through the questions.
  await page.keyboard.press("Meta+ArrowUp");
  await expect(title(page)).toHaveText("Keep the fog on the water?");
  await page.keyboard.press("Meta+ArrowDown");
  await page.keyboard.type("I looked for");
  await page.keyboard.press("Meta+ArrowUp");
  await expect(field).toBeFocused();
  await expect(page.getByRole("button", { name: "Send" })).toBeEnabled();
});

test("a tick is drawn, and wiped away", async ({ page }) => {
  await goTo(page, "kinds", 1);
  const tick = page.getByRole("checkbox", { name: /Toast covers a button/ }).locator("svg path");
  await expect(tick).toHaveCSS("stroke-dashoffset", "28px");
  await page.keyboard.press("c");
  await expect(tick).toHaveCSS("stroke-dashoffset", "0px");
  await page.keyboard.press("c");
  await expect(tick).toHaveCSS("stroke-dashoffset", "28px");
});
