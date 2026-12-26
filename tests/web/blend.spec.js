// The switch between your sound and the offer (apps/web/blend.js), on the page
// that shows the parts, with no engine: what a real browser makes of a mouse,
// a finger, two fingers and the keyboard on it.
//
// What it claims:
// - a press on a side goes to that end; a drag takes the thumb with it, to
//   where the hand let go, and says how much of the offer that is;
// - with a finger, a drag along it scrolls nothing, and a swipe up on it
//   scrolls the page and puts it back where it was (Chromium: the only browser
//   Playwright can give a real drag of a finger);
// - it answers a finger while another rests on the screen, once (Chromium);
// - a pointer leaves no focus on it; Tab reaches it, and it says its name and
//   how much to a screen reader, as a browser's own slider;
// - it moves at once where motion is reduced.
//
// What it plays is apps/web/tests/blend.test.mjs's, and PERFORM's use of it is
// perform_switch.spec.js's. Its size, contrast and forced colors are
// parts.spec.js's.
const { test, expect } = require("./fixtures");

test.use({ consoleErrors: true });

/** The page, and its first switch, which stands at Yours. */
async function open(page) {
  await page.goto("/parts.html");
  await page.waitForFunction(() => window.__parts?.ready);
  const blend = page.locator("#states .blend").first();
  await expect(says(blend)).toHaveAttribute("aria-valuetext", "Yours");
  await blend.evaluate((e) => e.scrollIntoView({ block: "center" }));
  return blend;
}
/** What has the keyboard and speaks. */
const says = (blend) => blend.getByRole("slider", { name: "Your sound or the offer" });
/** How far along the thumb is drawn, 0 to 1. */
const drawn = (blend) => blend.evaluate((e) => {
  const b = e.getBoundingClientRect(), t = e.querySelector(".thumb").getBoundingClientRect();
  return Math.round(((t.left - b.left - 3) / (b.width - t.width - 6)) * 100) / 100;
});

test.describe("with a mouse and the keyboard", () => {
  test.use({ viewport: { width: 1180, height: 746 }, hasTouch: false, isMobile: false });

  test("a press on a side goes to that end, and a drag stops where it is let go and says how much", async ({ page }) => {
    const blend = await open(page), box = await blend.boundingBox(), y = box.y + box.height / 2;
    await page.mouse.move(box.x + box.width * 0.9, y);
    await page.mouse.down();
    await expect(says(blend), "as it is pressed").toHaveAttribute("aria-valuetext", "Offer");
    await page.mouse.up();
    await expect.poll(() => drawn(blend)).toBe(1);
    await page.mouse.click(box.x + box.width * 0.1, y);
    await expect(says(blend)).toHaveAttribute("aria-valuetext", "Yours");
    await expect.poll(() => drawn(blend)).toBe(0);
    // The thumb, 84 px wide with 3 px either side of its way, taken 40% along.
    const from = box.x + 40;
    await page.mouse.move(from, y);
    await page.mouse.down();
    await page.mouse.move(from + 10, y);
    await page.mouse.move(from + 4 + 0.4 * (box.width - 90), y + 60, { steps: 6 });
    await expect(says(blend), "off it, still under the hand").toHaveAttribute("aria-valuetext", "40% offer");
    expect(await drawn(blend)).toBeCloseTo(0.4, 1);
    await page.mouse.up();
    await expect(blend.locator(".thumb")).toHaveText("40%");
  });

  test("Tab reaches it and its keys move it, and a press with the mouse leaves the keyboard alone", async ({ page, browserName }) => {
    const blend = await open(page);
    // A press leaves no focus, where Tab had put it there too.
    await says(blend).focus();
    await blend.click({ position: { x: 20, y: 18 } });
    await expect(says(blend)).not.toBeFocused();
    await blend.evaluate((e) => { const b = document.createElement("button"); b.id = "before"; e.before(b); b.focus(); });
    await page.keyboard.press(browserName === "webkit" && process.platform === "darwin" ? "Alt+Tab" : "Tab");
    await expect(says(blend)).toBeFocused();
    await expect(blend).toHaveCSS("outline-style", "solid");
    for (const [key, word] of [["ArrowRight", "5% offer"], ["Shift+ArrowRight", "6% offer"], ["End", "Offer"], ["ArrowLeft", "95% offer"], ["Home", "Yours"]]) {
      await page.keyboard.press(key);
      await expect(says(blend), key).toHaveAttribute("aria-valuetext", word);
    }
  });

  test("where motion is reduced the thumb is there at once", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const blend = await open(page);
    // Read in the press's own task, after the switch has answered it.
    await blend.evaluate((e) => addEventListener("pointerdown", () => { window.left = Math.round(e.getBoundingClientRect().right - e.querySelector(".thumb").getBoundingClientRect().right); }));
    const box = await blend.boundingBox();
    await page.mouse.click(box.x + box.width - 20, box.y + 18);
    await expect.poll(() => page.evaluate(() => window.left), "px from its end").toBe(3);
  });
});

test.describe("under a finger", () => {
  test.use({ viewport: { width: 402, height: 725 }, hasTouch: true, isMobile: async ({ browserName }, use) => use(browserName !== "firefox") });

  test("a tap goes to the end on its side, and one 4 px above it does too", async ({ page }) => {
    const blend = await open(page), box = await blend.boundingBox();
    await page.touchscreen.tap(box.x + box.width - 30, box.y + 18);
    await expect(says(blend)).toHaveAttribute("aria-valuetext", "Offer");
    await page.touchscreen.tap(box.x + 30, box.y - 3);
    await expect(says(blend)).toHaveAttribute("aria-valuetext", "Yours");
  });

  test.describe("with a browser's own touches", () => {
    // eslint-disable-next-line playwright/no-skipped-test -- a browser that cannot make the gesture, not a test turned off
    test.skip(({ browserName }) => browserName !== "chromium", "a finger's drag and two fingers are the browser's own touches (CDP, Chromium)");

    async function fingers(page) {
      const cdp = await page.context().newCDPSession(page), on = new Map();
      const send = (type, points = [...on.values()]) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points });
      return {
        async down(id, x, y) { on.set(id, { id, x, y }); await send("touchStart"); },
        async move(id, dx, dy, steps = 8) {
          const from = on.get(id);
          for (let i = 1; i <= steps; i++) {
            on.set(id, { id, x: from.x + (dx * i) / steps, y: from.y + (dy * i) / steps });
            await send("touchMove");
          }
        },
        // The one that lifts while others stay, or none: what CDP asks for.
        async up(id) { const p = on.get(id); on.delete(id); await send("touchEnd", on.size ? [p] : []); },
      };
    }

    test("a drag along it moves the thumb and scrolls nothing, and a swipe up on it scrolls the page and moves nothing", async ({ page }) => {
      const blend = await open(page), box = await blend.boundingBox(), y = box.y + 18, finger = await fingers(page);
      const scrolled = () => page.evaluate(() => scrollY), before = await scrolled();
      await finger.down(1, box.x + 40, y);
      await finger.move(1, 150, 12);
      await finger.up(1);
      await expect(blend).not.toHaveClass(/sliding/);
      let left;
      await expect.poll(async () => (left = await blend.locator(".thumb").textContent())).toMatch(/^[3-9]\d%$/);
      expect(await scrolled()).toBe(before);
      await finger.down(1, box.x + box.width - 40, y);
      await finger.move(1, 4, -160);
      await finger.up(1);
      await expect.poll(scrolled).toBeGreaterThan(before + 60);
      await expect(says(blend)).toHaveAttribute("aria-valuetext", `${left} offer`);
    });

    test("it answers a tap and a drag while another finger rests on the page, each once", async ({ page }) => {
      const blend = await open(page), box = await blend.boundingBox(), y = box.y + 18, finger = await fingers(page);
      await page.evaluate(() => { window.clicks = 0; addEventListener("click", () => { window.clicks += 1; }, true); });
      await finger.down(1, 40, 120);
      await finger.down(2, box.x + box.width - 30, y);
      await finger.up(2);
      await expect(says(blend)).toHaveAttribute("aria-valuetext", "Offer");
      await finger.down(2, box.x + box.width - 30, y);
      await finger.move(2, -120, 0);
      await finger.up(2);
      await expect(says(blend)).toHaveAttribute("aria-valuetext", /^\d+% offer$/);
      await finger.up(1);
      await expect.poll(() => page.evaluate(() => window.clicks), "no click made of any of it").toBe(0);
    });
  });
});
