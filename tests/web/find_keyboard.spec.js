// What a finger searches in while a phone's keyboard is up: ⌘K's list (Find or
// do anything) and the bank's.
//
// Safari lays a page out as if its keyboard were not there, and scrolls the
// page under it when a swipe finds nothing else to scroll. Find's list ran on
// under the keys, a swipe on it moved the whole page, and what was typed then
// found its rows off the top of the screen (#835). What this claims:
//
// - Find ends above the keyboard, upright and on its side, with its field and
//   its first row whole.
// - Nothing of it but a list with more to show takes a swipe, and that swipe
//   stays the list's.
// - It appears with no entrance: after one, Safari gave the list's swipes to
//   the page (seen on iOS 27.2, every time with one and never without).
// - The bank's last sound comes out over the keyboard.
//
// No browser here has such a keyboard: the page is told less of it is seen, by
// what an iPhone 14 Pro Max showed (458 px of 873, 138 of 430). What a swipe
// then does was looked at in Apple's simulator, from the Home Screen.
const { test, expect } = require("./fixtures");
const { TOUCH } = require("./screens");

/** A keyboard that leaves `px` of the page in sight; none with no `px`. */
const keyboard = (page, px) => page.evaluate((h) => {
  if (h) Object.defineProperty(visualViewport, "height", { value: h, configurable: true });
  else delete visualViewport.height;
  visualViewport.dispatchEvent(new Event("resize"));
}, px);

/** Where Find's box and its list end, and its field and first row stand. */
const FIND = () => {
  const at = (q) => document.querySelector(q).getBoundingClientRect();
  const [box, list, field, row] = ["#cmdk", "#cmdk-list", "#cmdk-input", ".cmdk-it"].map(at);
  return {
    over: box.bottom, top: box.top >= 0, field: field.top >= box.top && field.bottom <= list.top,
    row: row.top >= list.top && row.bottom <= list.bottom + 1, scrolls: document.getElementById("cmdk-list").scrollHeight > list.height + 1,
  };
};
const swipe = (page) => page.evaluate(() => ["cmdk-scrim", "cmdk", "cmdk-list"].map((id) => getComputedStyle(document.getElementById(id)).touchAction));

for (const [how, width, height, seen] of [["upright", 430, 873, 458], ["on its side", 932, 430, 138], ["upright, the smallest", 375, 547, 260]]) {
  test.describe(`a phone ${how}`, () => {
    test.use({ ...TOUCH, viewport: { width, height } });

    test(`Find on a phone ${how} ends above the keyboard, its field and first row whole, and only its list takes a swipe`, async ({ page, app }) => {
      await app.boot();
      await page.keyboard.press("ControlOrMeta+k");
      await expect(page.locator("#cmdk")).toBeVisible();
      expect(await page.evaluate(() => document.getElementById("cmdk").getAnimations().length), "an entrance").toBe(0);
      await keyboard(page, seen);
      const whole = { over: expect.any(Number), top: true, field: true, row: true, scrolls: true };
      await expect.poll(() => page.evaluate(FIND), "the keyboard up").toEqual(whole);
      expect((await page.evaluate(FIND)).over, "the box's foot").toBeLessThanOrEqual(seen);
      await expect.poll(() => swipe(page), "a list with more to show").toEqual(["none", "none", "auto"]);
      expect(await page.evaluate(() => getComputedStyle(document.getElementById("cmdk-list")).overscrollBehaviorY)).toBe("contain");
      await page.locator("#cmdk-input").fill("stage mode");
      await expect.poll(async () => (await page.evaluate(FIND)).row, "the first row found").toBe(true);
      await page.locator("#cmdk-input").fill("zqxj");
      await expect(page.locator(".cmdk-it")).toHaveCount(0);
      await page.locator("#cmdk-input").fill("");
      await keyboard(page, 0);
      await expect.poll(async () => (await page.evaluate(FIND)).over, "the keyboard gone").toBeGreaterThan(seen);
    });
  });
}

test.describe("lists on a phone", () => {
  test.use({ ...TOUCH, viewport: { width: 430, height: 873 } });

  test("a list Find shows whole takes no swipe, and one that grows past its box does again", async ({ page, app }) => {
    await app.boot();
    await page.keyboard.press("ControlOrMeta+k");
    await keyboard(page, 458);
    await page.locator("#cmdk-input").fill("silence");
    await expect.poll(async () => (await page.evaluate(FIND)).scrolls).toBe(false);
    await expect.poll(() => swipe(page)).toEqual(["none", "none", "none"]);
    await page.locator("#cmdk-input").fill("");
    await expect.poll(() => swipe(page)).toEqual(["none", "none", "auto"]);
  });

  test("the bank's last sound comes out over the keyboard", async ({ page, app }) => {
    await app.boot();
    await page.locator("#bank-btn").tap();
    await expect(page.locator("body")).toHaveClass(/\bbank-open\b/);
    await page.locator("#bank-find").focus();
    await keyboard(page, 458);
    const last = () => page.evaluate(() => {
      const list = document.getElementById("bank-list");
      list.scrollTop = list.scrollHeight;
      return [...list.querySelectorAll(".bank-item")].at(-1).getBoundingClientRect().bottom;
    });
    await expect.poll(last).toBeLessThanOrEqual(458);
    await keyboard(page, 0);
    await expect.poll(last, "no room kept once the keyboard has gone").toBeGreaterThan(700);
  });
});
