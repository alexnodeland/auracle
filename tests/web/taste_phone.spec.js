// TASTE and LEARNING under a finger: what they draw is drawn at the size it
// shows (#524), TASTE's track of taste over time has room (#529), and an
// empty panel is only as tall as what it says (#531).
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
// - Before the first fit each of LEARNING's panes holds a panel only as
//   tall as what it says (what it weighs, its one line; its forecasts, its
//   line and the strip), not the pane's whole height, the map filling the
//   room under it, and REPLAY is not there with nothing to replay (#531).
// - On a narrow map (under 520 px: a phone held upright, and a small phone
//   on its side, 640 × 360, its map 494 px wide), TASTE's track takes most
//   of its bar (over 75% of it), its label (*now · before any picks*) whole
//   over it rather than beside it, where it took about 60% of the bar and
//   left the track 72 px at 390 × 844 and 57 px at 375 × 667; the track and
//   its ▶ are a finger's height (44 px). What decides it is the map's width,
//   not which way the phone is held: on a phone on its side with a wider
//   map (844 × 390, 698 px) the label sits beside the track, at its right,
//   as on a touch tablet (820 × 1180), where the track still has most of
//   the bar (over 60%) and the two are a finger's height.
// - On a narrow map TASTE's bar along the foot (the track and its label over
//   it) stands where the map's layout has it, 65 px tall under a finger and
//   57 with a mouse, 12 px in (taste-geom `mapTrackRoom`), and by that
//   layout, with the whole pool on the map, no sound is drawn under it:
//   every mark, its room included (its reach, or the keyboard's ring), ends
//   at least the gap above its top edge, and the lowest just that, so the
//   room above the bar is the sounds'; the sounds are spread to the 78 px
//   margin a narrow map kept before the label moved over the track. At
//   390 × 844, 375 × 667 and 640 × 360 under a finger, and 480 × 800 with a
//   mouse. (That the layout keeps every sound clear however crowded is
//   taste-geom.test.mjs's; this, the bar the layout keeps clear of, and the
//   pointer handed to it.)
// - EVOLVE's small taste map, which taste.js also draws, is drawn at the size
//   it shows too, at 360 × 640 at 3×, where its box is 55.6 px tall: sized
//   from its box in whole pixels it had a bitmap of 168 rows for 166.8.
const { test, expect, goLevel, landed } = require("./fixtures");
const { PAST_ITS_WORDS } = require("./learning_page");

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

test.describe("EVOLVE's small taste map on a phone, 360 × 640 at 3×", () => {
  test.use({ ...PHONE, viewport: { width: 360, height: 640 }, deviceScaleFactor: 3 });

  test("EVOLVE's small taste map is drawn at the size it shows, 3 pixels to the CSS pixel", async ({ page, app }) => {
    await app.boot();
    await goLevel(page, "evolve");
    // Drawn once the engine has a map, with the pair on the table ringed.
    await app.engine((timeout) => expect(page.locator("#choose-a")).toBeEnabled({ timeout }), { ms: 30_000 });
    await expect.poll(() => drawnAt(page, "ev-map-cv"), "EVOLVE's small taste map").toBe("crisp");
  });
});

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

for (const [width, height] of [[390, 844], [375, 667], [640, 360]]) {
  test.describe(`TASTE's track on a phone, ${width} × ${height}`, () => {
    test.use({ ...PHONE, viewport: { width, height } });

    test(`TASTE's track has most of its bar at ${width} × ${height}, its label over it, and its ▶ and track a finger's height`, async ({ page, app }) => {
      await trackUp(page, app);
      const b = await timeBoxes(page);
      // Beside the track, "now · before any picks" took about 60% of the bar
      // and left the track 72 px (390 × 844) or 57 px (375 × 667) between ▶
      // and it (#529).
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

/** TASTE's map against its track's bar, by the app's own layout
 *  (taste-geom.js, handed the screen's pointer as taste.js hands it), each
 *  in px up from the map's foot: the bar's top edge as laid out and where
 *  the layout has it, and the lowest mark's room (its reach, or the
 *  keyboard's ring); the gap a mark keeps, and the bottom margin the sounds
 *  are spread to. The layout reads the map's size in whole px, which may
 *  differ from the page's by a fraction: the gap is there for that too. */
const mapOverBar = (page) => page.evaluate(async () => {
  const geom = await import("/taste-geom.js");
  const well = document.getElementById("taste-well");
  const W = Math.max(200, well.clientWidth);
  const H = Math.max(160, well.clientHeight);
  const coarse = matchMedia("(pointer: coarse)").matches;
  const crt = document.getElementById("taste-crt").getBoundingClientRect();
  const bar = document.getElementById("taste-time").getBoundingClientRect();
  const pts = window.__tap.facts.views.map.points.filter((p) => p.id != null);
  const tog = document.getElementById("taste-tog");
  const f = geom.mapFrame(W, H, pts.length, { track: true, coarse, tog: { right: tog.offsetLeft + tog.offsetWidth, bottom: tog.offsetTop + tog.offsetHeight } });
  const ys = [...geom.mapLayout(pts, f.box, f.minD).values()].map((q) => q.y);
  return {
    coarse,
    barHeight: bar.height,
    bar: crt.bottom - bar.top,
    laidOut: geom.mapTrackRoom(W, coarse),
    lowest: H - (Math.max(...ys) + geom.MAP_MARK_ROOM),
    gap: geom.MAP_EDGE_GAP,
    bottom: f.box.bottom,
  };
});

for (const [width, height, touch] of [[390, 844, true], [375, 667, true], [640, 360, true], [480, 800, false]]) {
  const by = touch ? "under a finger" : "with a mouse";

  test.describe(`TASTE's map over its track on a narrow map, ${width} × ${height} ${by}`, () => {
    test.use(touch ? { ...PHONE, viewport: { width, height } } : { viewport: { width, height } });

    test(`on a narrow map TASTE draws no sound under its track's bar, and the lowest just above it, at ${width} × ${height} ${by}`, async ({ page, app }) => {
      await trackUp(page, app);
      // The whole pool, 40 sounds: on a phone on its side, a map 176 px
      // tall, fewer leave its sounds no band between the bar and the
      // switch's full-width margin along the top (#596 keeps only the
      // switch's corner).
      await app.filled();
      const m = await mapOverBar(page);
      expect(m.coarse, "the pointer").toBe(touch);
      expect(m.barHeight, "the bar, the label over the track").toBeCloseTo(touch ? 65 : 57, 0);
      expect(m.bar, "the bar's top above the map's foot, where the layout has it").toBeCloseTo(m.laidOut, 0);
      // The lowest sound's mark, its room included: the gap above the bar,
      // never less (under it, where a press is the track's or reads as its
      // label's), and no more (the room above the bar kept as a band).
      expect(m.lowest - m.bar, "the lowest mark's room above the bar's top").toBeGreaterThanOrEqual(m.gap - 0.01);
      expect(m.lowest - m.bar, "…and no band kept over it").toBeLessThanOrEqual(m.gap + 0.5);
      expect(m.bottom, "the margin the sounds are spread to").toBe(78);
    });
  });
}

test.describe("TASTE's track on a phone on its side, 844 × 390", () => {
  test.use({ ...PHONE, viewport: { width: 844, height: 390 } });

  test("on a map 520 px wide or more, a phone on its side, TASTE's track label sits beside the track", async ({ page, app }) => {
    await trackUp(page, app);
    const b = await timeBoxes(page);
    // The layout follows the map's width (a container query on the well),
    // so a phone on its side with a wide map keeps the label at the track's
    // right, level with it; a small one on its side has it over the track.
    expect(b.label.left, "the label beside the track, at its right").toBeGreaterThanOrEqual(b.track.right - 1);
    expect(b.label.top < b.track.bottom && b.label.bottom > b.track.top, "…level with the track").toBe(true);
    expect(b.track.height, "a finger's height of track").toBeGreaterThanOrEqual(44);
    expect(Math.min(b.play.width, b.play.height), "a finger's ▶").toBeGreaterThanOrEqual(44);
  });
});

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

test.describe("LEARNING's empty panels on a phone, 390 × 844", () => {
  test.use({ ...PHONE, viewport: { width: 390, height: 844 } });

  test("before the first fit each of LEARNING's panes holds a panel only as tall as what it says, the map under it, and no REPLAY", async ({ page, app }) => {
    await app.boot();
    await goLevel(page, "learning");
    await landed(page);
    // What it weighs stood the pane's whole height (about 520 px here)
    // round its one line, with REPLAY drawn disabled (#531).
    await page.locator('#view-learning .lv-panes [data-pane="weighs"]').tap();
    await expect(page.locator("#md-weights-none")).toHaveText("none yet: it weighs nothing until it first fits");
    await expect.poll(() => page.evaluate(PAST_ITS_WORDS, "md-weighs-h"), "what it weighs past what it says").toBeLessThanOrEqual(0);
    await expect(page.locator("#md-replay")).toBeHidden();
    // The room under it is the map's (phone_fits.spec.js holds the screen
    // to no empty band), drawn at its size there.
    await expect.poll(() => drawnAt(page, "md-map-cv"), "the map under what it weighs").toBe("crisp");
    // Its forecasts: the line and the strip, then the panel ends, and the
    // map under it.
    await page.locator('#view-learning .lv-panes [data-pane="forecasts"]').tap();
    await expect(page.locator("#md-fc .md-fcnote")).toHaveText("none yet: it starts guessing when it first fits");
    await expect.poll(() => page.evaluate(PAST_ITS_WORDS, "md-fc-h"), "its forecasts past what they say").toBeLessThanOrEqual(0);
    await expect.poll(() => drawnAt(page, "md-map-cv"), "the map under its forecasts").toBe("crisp");
  });
});
