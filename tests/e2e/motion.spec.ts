/** What moves, and that everything ends where it belongs. How it moves: DESIGN.md, "Motion". */
import { expect, test, type Page } from "@playwright/test";
import { arrive, open, sent, still, title, toasts, update } from "./helpers";

type Frame = { at: number; value: number };

/** Notes something in every frame. Call the result to get what was seen. */
async function watch(page: Page, look: () => number | null) {
  await page.evaluate((source) => {
    const read = new Function(`return (${source})()`) as () => number | null;
    const frames: Frame[] = [];
    Object.assign(window, { frames });
    const from = performance.now();
    const next = () => {
      const value = read();
      if (value !== null) frames.push({ at: performance.now() - from, value });
      requestAnimationFrame(next);
    };
    next();
  }, look.toString());
  return () => page.evaluate(() => (window as unknown as { frames: Frame[] }).frames);
}

const place = async (page: Page) => {
  const box = (await toasts(page).last().boundingBox())!;
  return { right: Math.round(box.x + box.width), bottom: Math.round(box.y + box.height) };
};
const nothingLeft = (page: Page) => expect(page.locator(".card, .ducks, .toast[data-leaving]")).toHaveCount(0);

test("the toast is always at the same place, whatever the next question looks like, and covers nothing", async ({ page }) => {
  for (const scene of ["kinds", "inbox"] as const) {
    await open(page, scene);
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press("Meta+Enter");
      // One that asks again.
      if (await page.getByRole("alertdialog").isVisible()) await page.keyboard.press("Meta+Shift+Enter");
      if (i === 3) break;
      await still(page);
      expect(await place(page)).toEqual({ right: 1400, bottom: 884 });
      const covered = await toasts(page).last().evaluate((toast) => {
        const a = toast.getBoundingClientRect();
        return [...document.querySelectorAll("[data-footer] :is(button, textarea, kbd)")]
          .map((element) => element.getBoundingClientRect())
          .filter((b) => b.width > 0 && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top).length;
      });
      expect(covered).toBe(0);
    }
  }
});

test("the toast flies too high, falls into its place and opens there", async ({ page }) => {
  await open(page, "inbox");
  const seen = await watch(page, () => {
    const toast = document.querySelector(".toast")?.getBoundingClientRect();
    return toast ? toast.bottom : null;
  });
  await page.keyboard.press("b");
  await still(page);
  const bottoms = (await seen()).map((frame) => frame.value);
  expect(bottoms[0]).toBeGreaterThan(900);
  expect(Math.min(...bottoms)).toBeLessThan(884 - 35);
  expect(bottoms.at(-1)).toBeCloseTo(884, 0);
  await expect(toasts(page).getByRole("button", { name: "Undo" })).toHaveCSS("opacity", "1");
});

test("every toast leaves to the right, also from behind another one, and never in front of it", async ({ page }) => {
  await page.clock.install();
  await open(page, "inbox");
  // From here on only runFor moves it, however busy the computer is.
  await page.clock.pauseAt(Date.now() + 2000);
  await page.keyboard.press("b");
  await page.clock.runFor(2000);
  await page.keyboard.press("x");
  await page.clock.runFor(1500);
  await expect(toasts(page)).toHaveCount(2);
  const both = () =>
    page.locator(".toast").evaluateAll((all) =>
      all.map((toast) => ({ left: toast.getBoundingClientRect().left, z: Number(toast.style.zIndex), leaving: toast.hasAttribute("data-leaving") })),
    );
  const front = (await toasts(page).last().boundingBox())!;
  const lefts = [(await both())[0]!.left];
  await page.clock.runFor(6400);
  for (let i = 0; i < 40; i++) {
    await page.clock.runFor(17);
    const [older, newer] = await both();
    if (!newer) break;
    expect(older!.z).toBeLessThan(newer.z);
    if (older!.leaving) lefts.push(older!.left);
  }
  expect(lefts.length).toBeGreaterThan(3);
  // The first frame is still at its place.
  for (let i = 2; i < lefts.length; i++) expect(lefts[i]).toBeGreaterThan(lefts[i - 1]!);
  expect(lefts.at(-1)).toBeGreaterThan(1200);
  await page.clock.runFor(1000);
  await expect(page.locator(".toast")).toHaveCount(1);
  expect(await page.locator(".toast").boundingBox()).toEqual(front);
});

test("taking back the front one brings the older one forward, with its words", async ({ page }) => {
  await open(page, "inbox");
  for (const key of ["b", "x"]) {
    await page.keyboard.press(key);
    await still(page);
  }
  await page.keyboard.press("Meta+z");
  await still(page);
  await expect(toasts(page)).toHaveCount(1);
  await expect(toasts(page).locator("p")).toHaveCSS("opacity", "1");
  expect(await place(page)).toEqual({ right: 1400, bottom: 884 });
  await nothingLeft(page);
});

for (const ms of [0, 40, 90, 130, 200, 350]) {
  test(`taken back ${ms} ms after the answer: everything is as before`, async ({ page }) => {
    await open(page, "inbox");
    await page.keyboard.press("b");
    await page.waitForTimeout(ms);
    await page.keyboard.press("Meta+z");
    await still(page);
    await expect(title(page)).toHaveText("Which hat should Pip get?");
    await expect(page.locator(".toast")).toHaveCount(0);
    await nothingLeft(page);
    expect(await sent(page)).toEqual([]);
    // Nothing of the press stays on the real page.
    expect(await page.locator("main > *").evaluateAll((all) => all.map((e) => e.style.transform + e.style.opacity).join(""))).toBe("");
  });
}

test("the button for a key gets smaller with it, and comes back with it", async ({ page }) => {
  await open(page, "kinds");
  await page.keyboard.press("Meta+ArrowDown");
  const button = page.getByRole("checkbox", { name: /Toast covers a button/ });
  await page.keyboard.down("c");
  await expect(button).toHaveAttribute("data-down");
  await expect(button).toHaveCSS("scale", "0.985");
  await expect(button).toBeChecked();
  await page.keyboard.up("c");
  await expect(button).not.toHaveAttribute("data-down");
  await expect(button).toHaveCSS("scale", "none");
});

test("a pressed button gets smaller, and never moves", async ({ page }) => {
  await open(page, "inbox");
  const button = page.getByRole("button", { name: "Use B" }).last();
  await button.hover();
  await page.mouse.down();
  await expect(button).toHaveCSS("scale", "0.97");
  await expect(button).toHaveCSS("translate", "none");
  await page.mouse.move(0, 0);
  await page.mouse.up();
  await expect(button).toHaveCSS("scale", "none");
});

test("the merge dialog shows which keys are held, and a wrong try pushes it", async ({ page }) => {
  await open(page, "pull-request");
  await page.keyboard.press("Meta+Enter");
  await still(page);
  const dialog = page.getByRole("alertdialog");
  const cap = (sign: string) => dialog.locator(".key-cap", { hasText: sign });
  await page.keyboard.down("Meta");
  await expect(cap("⌘")).toHaveAttribute("data-down");
  await expect(cap("⇧")).not.toHaveAttribute("data-down");
  const seen = await watch(page, () => document.querySelector("[role=alertdialog]")?.getBoundingClientRect().left ?? null);
  await page.keyboard.press("Enter");
  await page.keyboard.up("Meta");
  await expect(cap("⌘")).not.toHaveAttribute("data-down");
  await still(page);
  const lefts = (await seen()).map((frame) => frame.value);
  expect(lefts[0]! - Math.min(...lefts)).toBeGreaterThan(4);
  expect(lefts.at(-1)).toBeCloseTo(lefts[0]!, 0);
  expect(await sent(page)).toEqual([]);
});

test("the pigeon looks out after the toast has landed, and ducks when a question comes", async ({ page }) => {
  await open(page, "empty");
  await arrive(page);
  await still(page);
  // The question that just came can't be answered blindly.
  await page.waitForTimeout(750);
  const seen = await watch(page, () => {
    const neck = document.querySelector<HTMLElement>("main .neck");
    return neck ? parseFloat(neck.style.rotate || "0") : null;
  });
  await page.keyboard.press("n");
  await page.keyboard.type("Clear");
  await page.keyboard.press("Meta+Enter");
  await expect(title(page)).toHaveText("Nobody is waiting");
  await still(page);
  const angles = await seen();
  const start = angles[0]!;
  expect(start.value).toBe(-62);
  // Not at once, and a bit too far.
  expect(angles.find((frame) => frame.value > -60)!.at - start.at).toBeGreaterThan(400);
  expect(Math.max(...angles.map((frame) => frame.value))).toBeGreaterThan(3);
  expect(angles.at(-1)!.value).toBeCloseTo(0, 1);

  await arrive(page);
  await expect(page.locator(".ducks")).toHaveCount(1);
  await expect(title(page)).toBeFocused();
  await still(page);
  await nothingLeft(page);
});

test("hidden down there, nothing of the pigeon is seen", async ({ page }) => {
  for (const size of [{ width: 1440, height: 900 }, { width: 700, height: 560 }, { width: 1180, height: 1000 }]) {
    await page.setViewportSize(size);
    await open(page, "empty");
    await still(page);
    const box = page.locator("main :has(> .neck)");
    await page.locator(".neck").evaluate((neck) => (neck.style.visibility = "hidden"));
    const without = await box.screenshot();
    await page.locator(".neck").evaluate((neck) => ((neck.style.visibility = ""), (neck.style.rotate = "-62deg")));
    expect((await box.screenshot()).equals(without)).toBe(true);
  }
});

test("the choice in the settings slides, and lies under what is chosen", async ({ page }) => {
  await open(page, "inbox");
  await page.keyboard.press("Meta+,");
  const group = page.getByRole("radiogroup", { name: "Appearance" });
  for (const name of ["Light", "Dark", "System"]) {
    await group.getByRole("radio", { name }).click();
    await still(page);
    const [pill, radio] = await Promise.all([group.locator("> span").first().boundingBox(), group.getByRole("radio", { name }).boundingBox()]);
    for (const side of ["x", "y", "width", "height"] as const) expect(Math.abs(pill![side] - radio![side])).toBeLessThan(1);
  }
});

test("an update while a toast is there changes nothing about it", async ({ page }) => {
  await open(page, "inbox");
  await page.keyboard.press("b");
  await still(page);
  await update(page, 41, "One more file.");
  await still(page);
  expect(await place(page)).toEqual({ right: 1400, bottom: 884 });
});
