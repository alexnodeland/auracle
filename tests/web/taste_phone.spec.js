// TASTE and LEARNING on a phone: what they draw is drawn at the size it
// shows (#524).
//
// What this claims, on a phone held upright at its own pixel ratio (390 ×
// 844 at 3, 375 × 667 at 2), with touch:
//
// - Every canvas LEARNING and TASTE draw (LEARNING's small map and its
//   forecasts' strip, TASTE's map and its track of taste over time) has a
//   bitmap the size of its box times the pixel ratio, once the pane or the
//   level showing it is on the screen, so its text and lines are crisp. A
//   phone shows one of LEARNING's panels at a time behind its tabs, and the
//   strip, hidden at first, was sized then: 120 px at a floor, stretched to
//   its pane's 293 px when its tab showed it, "0% 50% 100%" blurred and about
//   2.4 times wide.
const { test, expect, goLevel, landed } = require("./fixtures");

const PHONE = { hasTouch: true, isMobile: true };

/** How a canvas is drawn against its box: "crisp" when its bitmap is its
 *  box times the pixel ratio (to the device pixel the bitmap rounds to),
 *  else the two sizes, in device pixels. */
const drawnAt = (page, id) => page.evaluate((id) => {
  const cv = document.getElementById(id);
  const r = cv.getBoundingClientRect();
  const dpr = window.devicePixelRatio;
  const box = [r.width * dpr, r.height * dpr];
  const crisp = box[0] > 0 && box[1] > 0 && Math.abs(cv.width - box[0]) < 1 && Math.abs(cv.height - box[1]) < 1;
  return crisp ? "crisp" : `a ${cv.width} × ${cv.height} bitmap in a box of ${box[0].toFixed(1)} × ${box[1].toFixed(1)}`;
}, id);

for (const [width, height, dpr] of [[390, 844, 3], [375, 667, 2]]) {
  test.describe(`a phone, ${width} × ${height} at ${dpr}×`, () => {
    test.use({ ...PHONE, viewport: { width, height }, deviceScaleFactor: dpr });

    test(`each canvas LEARNING and TASTE draw is drawn at the size it shows, ${dpr} pixels to the CSS pixel`, async ({ page, app }) => {
      await app.boot();
      await goLevel(page, "learning");
      await landed(page);
      // Each pane in turn, from its tab: the forecasts' strip first, which
      // was hidden when the level was shown, then the small map (the pane
      // the level opens on, away and back), then the strip again.
      for (const [pane, id] of [["forecasts", "md-strip-cv"], ["map", "md-map-cv"], ["forecasts", "md-strip-cv"]]) {
        await page.locator(`#view-learning .lv-panes [data-pane="${pane}"]`).tap();
        await expect(page.locator("#view-learning")).toHaveAttribute("data-pane", pane);
        await expect.poll(() => drawnAt(page, id), `#${id} on the ${pane} pane`).toBe("crisp");
      }

      await goLevel(page, "taste");
      await landed(page);
      await expect.poll(() => drawnAt(page, "taste-crt"), "TASTE's map").toBe("crisp");
      // The track shows once there are two moments to move between.
      await app.engine((timeout) => expect(page.locator("#taste-time")).toBeVisible({ timeout }), { ms: 60_000 });
      await expect.poll(() => drawnAt(page, "taste-track-cv"), "the track of taste over time").toBe("crisp");
    });
  });
}
