// TASTE and LEARNING under a finger: what they draw is drawn at the size it
// shows (#524), and TASTE's track of taste over time has room (#529).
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
// - TASTE's track takes most of its bar (over 75% of it), its label (*now ·
//   before any picks*) whole over it rather than beside it, where it took
//   about 60% of the bar and left the track 40 to 50 px; the track and its ▶
//   are a finger's height (44 px). On a touch tablet (820 × 1180), where the
//   label stays beside it, the track still has most of the bar (over 60%)
//   and the two are a finger's height.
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

/** TASTE's bar of taste over time, as laid out: the bar, its ▶, its track
 *  and its label, each `{left, top, right, bottom, width, height}`. */
const timeBoxes = (page) => page.evaluate(() => Object.fromEntries(
  [["bar", "taste-time"], ["play", "taste-tplay"], ["track", "taste-track"], ["label", "taste-tlabel"]].map(([k, id]) => {
    const b = document.getElementById(id).getBoundingClientRect();
    return [k, { left: b.left, top: b.top, right: b.right, bottom: b.bottom, width: b.width, height: b.height }];
  })));

/** Open TASTE and wait for its track, which shows once there are two
 *  moments to move between. */
async function trackUp(page, app) {
  await app.boot();
  await goLevel(page, "taste");
  await landed(page);
  await app.engine((timeout) => expect(page.locator("#taste-time")).toBeVisible({ timeout }), { ms: 60_000 });
  await expect(page.locator("#taste-tlabel")).toHaveText(/^now · /);
}

for (const [width, height] of [[390, 844], [375, 667]]) {
  test.describe(`TASTE's track on a phone, ${width} × ${height}`, () => {
    test.use({ ...PHONE, viewport: { width, height } });

    test(`TASTE's track has most of its bar at ${width} × ${height}, its label over it, and its ▶ and track a finger's height`, async ({ page, app }) => {
      await trackUp(page, app);
      const b = await timeBoxes(page);
      // Beside the track, "now · before any picks" took about 60% of the bar
      // and left the track 40 to 50 px between ▶ and it (#529).
      expect(b.track.width, `the track's share of a ${b.bar.width.toFixed(0)} px bar`).toBeGreaterThan(0.75 * b.bar.width);
      expect(b.label.bottom, "the label over the track, not beside it").toBeLessThanOrEqual(b.track.top + 1);
      expect(b.label.right, "…inside the bar").toBeLessThanOrEqual(b.bar.right);
      expect(b.track.height, "a finger's height of track").toBeGreaterThanOrEqual(44);
      expect(Math.min(b.play.width, b.play.height), "a finger's ▶").toBeGreaterThanOrEqual(44);
      // Whole: the label is not cut.
      await expect.poll(() => page.locator("#taste-tlabel").evaluate((l) => l.scrollWidth <= l.clientWidth)).toBe(true);
    });
  });
}

test.describe("TASTE's track on a touch tablet, 820 × 1180", () => {
  test.use({ hasTouch: true, viewport: { width: 820, height: 1180 } });

  test("TASTE's track has most of its bar on a tablet, and its ▶ and track a finger's height", async ({ page, app }) => {
    await trackUp(page, app);
    const b = await timeBoxes(page);
    expect(b.track.width, `the track's share of a ${b.bar.width.toFixed(0)} px bar`).toBeGreaterThan(0.6 * b.bar.width);
    expect(b.track.height, "a finger's height of track").toBeGreaterThanOrEqual(44);
    expect(Math.min(b.play.width, b.play.height), "a finger's ▶").toBeGreaterThanOrEqual(44);
  });
});
