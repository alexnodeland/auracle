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
// - On a narrow map that is tall enough (under 520 px wide and 216 px or
//   more tall: a phone held upright, 390 × 844, 375 × 667 and 320 × 568),
//   TASTE's track takes most of its bar (over 70% of it), its label (*now ·
//   before any picks*) whole over it rather than beside it, where it took
//   about 60% of the bar and left the track 72 px at 390 × 844, 57 px at
//   375 × 667 and 1.6 px at 320 × 568; the track and its ▶ are a finger's
//   height (44 px). What decides it is the map's size, not which way the
//   phone is held: on a phone on its side the label sits beside the track,
//   at its right, its bar one row, where the map is wide (844 × 390, 640 ×
//   360, 568 × 320, where it is 520 px), as on a touch tablet (820 × 1180),
//   and where it is narrow but short (a 540 × 400 window); on the tablet the
//   track still has most of the bar (over 60%) and the two are a finger's
//   height.
// - TASTE's bar along the foot of a narrow map stands where the map's
//   layout has it (taste-geom `mapTrackRoom`): two rows, the label over the
//   track, 65 px tall under a finger and 57 with a mouse, at 390 × 844 and
//   375 × 667 under a finger and 480 × 800 with a mouse; one row, 46 px, at
//   540 × 400 under a finger. With the whole pool on the map, the app draws
//   its lowest sound where that layout has it, read from the map itself (a
//   mouse just inside the sound's reach below it finds it, and one a pixel
//   above the bar finds none), so its mark, its room included (its reach,
//   or the keyboard's ring), ends the gap above the bar's top: no sound
//   under the bar, and the room above it the sounds'. The sounds are spread
//   to the 78 px margin a narrow map kept before the label moved over the
//   track, and over a band, not along a line: the app draws the highest
//   where the layout has it too, more than half a mark's spacing above the
//   lowest. Seen failing with taste.js handing the frame no pointer (a
//   mouse's window laid out for a finger's bar), and with the label over
//   the track on a short, narrow map. (That the layout keeps every sound clear
//   however crowded, and how many sounds, is taste-geom.test.mjs's; this,
//   the bar as drawn, and where the app draws by it.)
// - On a small phone with the keys up (568 × 320, 640 × 360, 640 × 384,
//   320 × 568, 360 × 600), or one with Safari's bars showing (874 × 330,
//   667 × 331, 375 × 547), TASTE's map keeps the height its layout needs,
//   its switch, its sounds and its bar clear of one another, and the level
//   scrolls to the note.
// - At 320 × 568 TASTE's map keeps its place and height as the first fit
//   lands.
// - LEARNING on a phone on its side (844 × 390, 667 × 375, 874 × 330,
//   667 × 331, 568 × 320) is the level's width, its tabs' words whole and
//   its map 75 px or more tall with the keys up or down; what it weighs reads *likes less* and *likes
//   more* each on its own side of the bars, on one line, under the rows, and
//   its controls are a finger's size (320 × 568, 375 × 547, 360 × 740,
//   844 × 390, 874 × 330), and with the keys up at 375 × 547 its panel keeps
//   156 px.
//   Before the first fit the map stands under an empty panel only where it
//   can be read (360 × 640 and 320 × 568, the keys up or
//   down).
// - EVOLVE's small taste map, which taste.js also draws, is drawn at the size
//   it shows too, at 360 × 640 at 3×, where its box is 55.6 px tall: sized
//   from its box in whole pixels it had a bitmap of 168 rows for 166.8.
// - LEARNING and TASTE draw nothing while nothing on them moves (390 × 844):
//   a fit or a forecast that lands on LEARNING while the picture it moves is
//   behind another tab ends there, and neither LEARNING nor TASTE after it
//   goes on being redrawn. Frames are counted from the canvases' own draws
//   (`COUNT_DRAWS`), and the same fit with the map on the screen is seen to
//   move it first.
// - What it weighs, where its rows go on past its panel (844 × 390), fades at
//   its foot as a cut menu does, and at its end, or with room for all of it
//   (390 × 844), it does not.
// - The arrow of *where liking rises* is the same length and angle when its
//   tab is shown again as when LEARNING opened on it, away and back between.
const { test, expect, goLevel, landed, setKeys, runCommand } = require("./fixtures");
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

for (const [width, height] of [[390, 844], [375, 667], [320, 568]]) {
  test.describe(`TASTE's track on a phone, ${width} × ${height}`, () => {
    test.use({ ...PHONE, viewport: { width, height } });

    test(`TASTE's track has most of its bar at ${width} × ${height}, its label over it, and its ▶ and track a finger's height`, async ({ page, app }) => {
      await trackUp(page, app);
      const b = await timeBoxes(page);
      // Beside the track, "now · before any picks" took about 60% of the bar
      // and left the track 72 px (390 × 844), 57 px (375 × 667) or 1.6 px
      // (320 × 568) between ▶ and it (#529).
      expect(b.track.width, `the track's share of a ${b.bar.width.toFixed(0)} px bar`).toBeGreaterThan(0.7 * b.bar.width);
      expect(b.label.bottom, "the label over the track, not beside it").toBeLessThanOrEqual(b.track.top + 1);
      expect(b.label.right, "…inside the bar").toBeLessThanOrEqual(b.bar.right);
      expect(b.track.height, "a finger's height of track").toBeGreaterThanOrEqual(44);
      expect(Math.min(b.play.width, b.play.height), "a finger's ▶").toBeGreaterThanOrEqual(44);
      // Whole: the label is not cut.
      await expect.poll(() => page.locator("#taste-tlabel").evaluate((l) => l.scrollWidth <= l.clientWidth)).toBe(true);
    });
  });
}

/** TASTE's map against its track's bar: where the app's own layout
 *  (taste-geom.js, handed the map's size, the switch's box and the screen's
 *  pointer as taste.js hands them) puts the lowest and the highest sound, in page px,
 *  with a mark's reach (how near a mouse finds it, taste.js `hit`) and its
 *  room (its reach, or the keyboard's ring); the bar as drawn (its height,
 *  its top edge, and how far up from the map's foot it stands) and how far
 *  up the layout has it; the gap a mark keeps, the spacing two marks keep,
 *  and the bottom margin the sounds are spread to. Where the app drew them
 *  is read with `soundAt`. */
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
  const marks = [...geom.mapLayout(pts, f.box, f.minD)].map(([id, q]) => ({ id, x: crt.left + q.x, y: crt.top + q.y }));
  return {
    coarse,
    barHeight: bar.height,
    barTop: bar.top,
    barUp: crt.bottom - bar.top,
    laidOut: geom.mapTrackRoom(W, H, coarse),
    lowest: marks.reduce((a, b) => (b.y > a.y ? b : a)),
    highest: marks.reduce((a, b) => (b.y < a.y ? b : a)),
    reach: f.s0 * geom.MAP_MARK_REACH,
    room: geom.MAP_MARK_ROOM,
    gap: geom.MAP_EDGE_GAP,
    minD: f.minD,
    bottom: f.box.bottom,
  };
});

/** The sound whose card a mouse pointing at `at` (on the page) brings up,
 *  or null: where TASTE drew a sound, read from the map itself, as
 *  touch_gestures.spec.js and taste_hold.spec.js read it. The card goes
 *  down before and after, and the mouse leaves the map (the canvas and its
 *  well), so the map's hand is not left held. */
function soundAt(page, at) {
  return page.evaluate((at) => {
    const cv = document.getElementById("taste-crt");
    const plate = document.getElementById("taste-plate");
    const down = () => plate.classList.contains("on") && cv.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    down();
    cv.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, pointerType: "mouse", clientX: at.x, clientY: at.y }));
    const id = plate.classList.contains("on") ? Number(plate.dataset.id) : null;
    down();
    for (const el of [cv, document.getElementById("taste-well")]) el.dispatchEvent(new PointerEvent("pointerleave", { pointerType: "mouse" }));
    return id;
  }, at);
}

// The bar as drawn: two rows, its label over the track, on a narrow map
// tall enough for it (65 px under a finger, 57 with a mouse), and one row,
// 46 px, on a narrow map too short for it (a 540 × 400 window; every phone on
// its side has a wide one).
for (const [width, height, touch, barHeight] of [[390, 844, true, 65], [375, 667, true, 65], [480, 800, false, 57], [540, 400, true, 46]]) {
  const by = touch ? "under a finger" : "with a mouse";

  test.describe(`TASTE's map over its track on a narrow map, ${width} × ${height} ${by}`, () => {
    test.use(touch ? { ...PHONE, viewport: { width, height } } : { viewport: { width, height } });

    test(`on a narrow map TASTE draws its lowest sound just above its track's bar and none under it, and spreads its sounds over a band, at ${width} × ${height} ${by}`, async ({ page, app }) => {
      await trackUp(page, app);
      // The whole pool, 40 sounds.
      await app.filled();
      const m = await mapOverBar(page);
      expect(m.coarse, "the pointer").toBe(touch);
      expect(m.barHeight, "the bar as drawn").toBeCloseTo(barHeight, 0);
      expect(m.barUp, "the bar's top above the map's foot, where the layout has it").toBeCloseTo(m.laidOut, 0);
      // Where the app drew the lowest sound: a mouse just inside its reach,
      // straight below its center, finds it (the places glide to the map
      // posted), so it is no higher than the layout has it; and a mouse a
      // pixel above the bar's top, straight below it, finds no sound, so it
      // is no lower.
      await expect.poll(() => soundAt(page, { x: m.lowest.x, y: m.lowest.y + m.reach - 1 }), "the lowest sound, just inside its reach below its center").toBe(m.lowest.id);
      expect(await soundAt(page, { x: m.lowest.x, y: m.barTop - 1 }), "a sound reaching a pixel above the bar").toBe(null);
      // There, its mark, its room included (its reach, or the keyboard's
      // ring), ends the gap above the bar: never under it (where a press is
      // the track's or reads as its label's) and no further (the room above
      // the bar kept as a band). The layout reads the map's size in whole
      // px, the page to the fraction: the gap is there for that, and the
      // mark may end up to a px nearer than it.
      const left = m.barTop - (m.lowest.y + m.room);
      expect(left, "the lowest mark's room above the bar's top").toBeGreaterThanOrEqual(m.gap - 1);
      expect(left, "…and no band kept over it").toBeLessThanOrEqual(m.gap + 0.5);
      expect(m.bottom, "the margin the sounds are spread to").toBe(78);
      // And the highest where the layout has it, so the sounds are spread
      // up and down, not along one line.
      await expect.poll(() => soundAt(page, { x: m.highest.x, y: m.highest.y - m.reach + 1 }), "the highest sound, just inside its reach above its center").toBe(m.highest.id);
      expect(m.lowest.y - m.highest.y, "the band the sounds are spread over, against half a mark's spacing").toBeGreaterThan(m.minD / 2);
    });
  });
}

// Beside the track: a phone on its side, whose map is wide (520 px and more),
// and a narrow map too short for the label over the track (a 540 × 400 window).
for (const [width, height] of [[844, 390], [640, 360], [568, 320], [540, 400]]) {
  test.describe(`TASTE's track beside its label, ${width} × ${height}`, () => {
    test.use({ ...PHONE, viewport: { width, height } });

    test(`on a map 520 px wide or more, or under 216 px tall, TASTE's track label sits beside the track, at ${width} × ${height}`, async ({ page, app }) => {
      await trackUp(page, app);
      const b = await timeBoxes(page);
      // The layout follows the map's size (a container query on the well):
      // a phone on its side keeps the label at the track's right, level with
      // it, and its bar one row, 46 px.
      expect(b.label.left, "the label beside the track, at its right").toBeGreaterThanOrEqual(b.track.right - 1);
      expect(b.label.top < b.track.bottom && b.label.bottom > b.track.top, "…level with the track").toBe(true);
      expect(b.bar.height, "one row").toBeCloseTo(46, 0);
      expect(b.track.height, "a finger's height of track").toBeGreaterThanOrEqual(44);
      expect(Math.min(b.play.width, b.play.height), "a finger's ▶").toBeGreaterThanOrEqual(44);
    });
  });
}

// The smallest phones, with the keys' drawer up: the level's words, its map
// and the note under it are taller than what is left. The map keeps the
// least height taste.js lays its sounds out in (160 px on a phone on its
// side, one row of bar; 216 upright, with the label over the track), and the
// level scrolls to the note. Squeezed to what was left, the map stood 79 px
// tall at 568 × 320 with its track's bar over the switch and all 40 sounds
// under the bar, 119 px at 640 × 360 with 25 of them there, and at
// 320 × 568 (180 px) the label left the track 1.6 px.
for (const [width, height, least] of [[568, 320, 160], [640, 360, 160], [640, 384, 160], [874, 330, 160], [667, 331, 160], [320, 568, 216], [360, 600, 216], [375, 547, 216]]) {
  test.describe(`TASTE's map on a small phone with the keys up, ${width} × ${height}`, () => {
    test.use({ ...PHONE, viewport: { width, height } });

    test(`with the keys up on a ${width} × ${height} phone TASTE's map keeps its switch, its sounds and its track clear of each other, and the level scrolls to the note`, async ({ page, app }) => {
      await trackUp(page, app);
      await app.filled();
      await setKeys(page, "up");
      const m = await mapOverBar(page);
      const b = await timeBoxes(page);
      const at = await page.evaluate(() => {
        const box = (id) => document.getElementById(id).getBoundingClientRect();
        const view = document.getElementById("view-taste");
        const past = view.scrollHeight - view.clientHeight;
        view.scrollTop = view.scrollHeight;
        const note = box("taste-foot").bottom;
        const seen = view.getBoundingClientRect().bottom;
        view.scrollTop = 0;
        return { past, stuck: past > 1 && !["auto", "scroll"].includes(getComputedStyle(view).overflowY), well: document.getElementById("taste-well").clientHeight, switchFoot: box("taste-tog").bottom, noteFoot: note, viewFoot: seen };
      });
      expect(at.well, "the map's height").toBeGreaterThanOrEqual(least - 2);
      expect(b.bar.top, "the track's bar under the switch").toBeGreaterThan(at.switchFoot);
      expect(m.lowest.y + m.reach, "the lowest sound's mark, over the bar").toBeLessThanOrEqual(b.bar.top);
      expect(b.track.width, "a track long enough to set a moment on").toBeGreaterThan(140);
      expect(at.stuck, `the level holds ${at.past} px more than it shows, and a finger can't scroll it`).toBe(false);
      expect(at.noteFoot, "the note, scrolled to, ends on the screen").toBeLessThanOrEqual(at.viewFoot + 0.5);
      // On its TASTE side the map says what the glow means, at its top right:
      // beside the switch, or not at all where there is no room beside it.
      await page.locator("#taste-tog").tap();
      await expect(page.locator("#taste-legend")).toHaveClass(/\bon\b/);
      const clear = await page.evaluate(() => {
        const l = document.getElementById("taste-legend");
        return l.getClientRects().length ? l.getBoundingClientRect().left - document.getElementById("taste-tog").getBoundingClientRect().right : null;
      });
      expect(clear ?? Infinity, "the glow's key, clear of the switch").toBeGreaterThanOrEqual(0);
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

// On a small phone the map under an empty panel had no room: 2 px at
// 320 × 568, and with the keys up it pushed COPY AS JSON off a level that
// does not scroll. There the panel stands alone.
for (const [width, height] of [[360, 640], [320, 568]]) test.describe(`LEARNING's empty panels on a small phone, ${width} × ${height}`, () => {
  test.use({ ...PHONE, viewport: { width, height } });

  test(`before the first fit a ${width} × ${height} phone shows the map under an empty panel only where it can be read, and COPY AS JSON can be reached with the keys up`, async ({ page, app }) => {
    await app.boot();
    await goLevel(page, "learning");
    await landed(page);
    for (const keys of ["down", "up"]) {
      await setKeys(page, keys);
      for (const pane of ["forecasts", "weighs", "map"]) {
        await page.locator(`#view-learning .lv-panes [data-pane="${pane}"]`).tap();
        await expect(page.locator("#view-learning")).toHaveAttribute("data-pane", pane);
        const at = await page.evaluate(() => {
          // A level that can't fit scrolls to its foot; one that hides what
          // it can't show has no such place to go.
          const md = document.querySelector("#view-learning .md");
          if (getComputedStyle(md).overflowY === "auto") md.scrollTop = md.scrollHeight;
          return {
            map: document.querySelector(".md-mapp").getClientRects().length ? document.querySelector(".md-map").clientHeight : null,
            foot: document.getElementById("md-copy").getBoundingClientRect().bottom,
            seen: document.getElementById("view-learning").getBoundingClientRect().bottom,
          };
        });
        expect(at.map ?? Infinity, `the map under ${pane}, the keys ${keys}, where it shows`).toBeGreaterThanOrEqual(54);
        expect(at.foot, `COPY AS JSON under ${pane}, the keys ${keys}`).toBeLessThanOrEqual(at.seen);
      }
    }
  });
});

/** LEARNING's *what it weighs* as drawn: its scale's two ends (each its
 *  words' box and how many lines they take), the bars' zero line and the
 *  panel; how far the last row shown runs under what stands below the rows; and each control in it under a finger's 44 px, as `name w × h` (`#md-more`, painted 28 tall, by what parts.css adds round it). */
const WEIGHS = () => {
  const words = (el) => {
    const r = document.createRange();
    r.selectNodeContents(el);
    const b = r.getBoundingClientRect();
    return { left: b.left, right: b.right, lines: new Set([...r.getClientRects()].map((q) => Math.round(q.top))).size };
  };
  const [less, , more] = document.querySelectorAll("#md-scale span");
  const panel = document.querySelector(".md-weighs").getBoundingClientRect();
  const small = [];
  for (const [sel, w] of [[".md-chip-pick", 44], [".md-chip-name", 44], [".md-chip-play", 44], ["#md-more", 44], ["#md-replay", 44]]) {
    for (const el of document.querySelectorAll(sel)) {
      const b = el.getBoundingClientRect(), a = getComputedStyle(el, "::after"), room = el.matches(".btn") ? -(parseFloat(a.top) + parseFloat(a.bottom)) - 2 : 0;
      if (b.width < w || b.height + room < 44) small.push(`${sel} ${b.width.toFixed(0)} × ${(b.height + room).toFixed(0)}`);
    }
  }
  const last = [...document.querySelectorAll("#md-bars .md-row")].filter((r) => r.getClientRects().length).pop().getBoundingClientRect().bottom;
  const under = Math.min(document.getElementById("md-more").getBoundingClientRect().top || Infinity, less.getBoundingClientRect().top);
  const chip = Math.max(...[...document.querySelectorAll(".md-chip")].map((c) => c.getBoundingClientRect().right));
  const cut = [...document.querySelectorAll("#view-learning .lv-panes [role=tab]")].filter((t) => t.scrollWidth > t.clientWidth).map((t) => t.textContent);
  const bars = document.querySelector("#md-bars .md-track").getBoundingClientRect().width;
  return { bars, cut, chip, rowsOver: last - under, less: words(less), more: words(more), zero: document.querySelector("#md-bars .md-zero").getBoundingClientRect().left, panel: { left: panel.left, right: panel.right }, small };
};

for (const [width, height] of [[320, 568], [375, 547], [360, 740], [844, 390], [874, 330]]) {
  test.describe(`what LEARNING weighs, on a phone, ${width} × ${height}`, () => {
    test.use({ ...PHONE, viewport: { width, height } });

    test(`what it weighs says likes less and likes more each on its own side of the bars, and a finger can press each of its controls, at ${width} × ${height}`, async ({ page, app }) => {
      await app.boot();
      await app.teach(6);
      await goLevel(page, "learning");
      await landed(page);
      await page.locator('#view-learning .lv-panes [data-pane="weighs"]').tap();
      await expect(page.locator("#md-bars .md-row").first()).toBeVisible();
      const w = await page.evaluate(WEIGHS);
      // On a phone the bars' column was 63 px at 390 px wide, 33 at 360 and
      // none at 320, and the scale's two ends stood in it, two lines each,
      // one over the other.
      expect(w.less.lines, "likes less, on one line").toBe(1);
      expect(w.more.lines, "likes more, on one line").toBe(1);
      expect(w.less.right, "likes less ends before the bars' zero").toBeLessThanOrEqual(w.zero);
      expect(w.more.left, "likes more starts after it").toBeGreaterThanOrEqual(w.zero);
      expect(w.less.left, "…both in the panel").toBeGreaterThanOrEqual(w.panel.left);
      expect(w.more.right).toBeLessThanOrEqual(w.panel.right);
      // The panel is short on its side, and the rows ran on under what stands
      // below them.
      expect(w.rowsOver, "the rows end above the line under them").toBeLessThanOrEqual(1);
      expect(w.small, "what a finger can't press").toEqual([]);
      expect(w.bars, "the bars' own width").toBeGreaterThanOrEqual(45);
      expect(w.cut, "tabs whose words are cut").toEqual([]);
      expect(w.chip, "a style's chip ends inside the panel").toBeLessThanOrEqual(w.panel.right);
    });
  });
}

test.describe("what LEARNING weighs, on a small phone in Safari with its bars, 375 × 547", () => {
  test.use({ ...PHONE, viewport: { width: 375, height: 547 } });

  test("with the keys up at 375 × 547 what it weighs keeps the room the map keeps, and the level scrolls", async ({ page, app }) => {
    await app.boot();
    await app.teach(6);
    await goLevel(page, "learning");
    await landed(page);
    await setKeys(page, "up");
    await page.locator('#view-learning .lv-panes [data-pane="weighs"]').tap();
    await expect(page.locator("#md-bars .md-row").first()).toBeVisible();
    // Squeezed into what the keys left, the panel was 96 px: its title and
    // half a chip.
    await expect.poll(async () => Math.round((await page.locator(".md-weighs").boundingBox()).height), "the panel's height").toBe(156);
  });
});

test.describe("TASTE on the narrowest phone, 320 × 568", () => {
  test.use({ ...PHONE, viewport: { width: 320, height: 568 } });

  test("TASTE's map keeps its height as the first fit lands on the narrowest phone", async ({ page, app }) => {
    await app.boot();
    await goLevel(page, "taste");
    await landed(page);
    // Its line before the fit takes two lines at 320 px, and after it one.
    await expect(page.locator("#taste-sub")).toHaveText("Nothing yet: 6 more picks and it fits your taste.");
    const before = await page.locator("#taste-well").boundingBox();
    await app.teach(6);
    await goLevel(page, "taste");
    await landed(page);
    await expect(page.locator("#taste-sub")).toHaveText("From 6 picks.");
    const after = await page.locator("#taste-well").boundingBox();
    expect([after.y, after.height], "the map's top and height").toEqual([before.y, before.height]);
  });
});

/** Whether what it weighs fades at its foot, and whether it has more below. */
const FOOT_FADE = () => {
  const p = document.querySelector("#view-learning .md-weighs");
  return { fades: getComputedStyle(p).maskImage !== "none", more: p.scrollTop + p.clientHeight < p.scrollHeight - 1 };
};

test.describe("what LEARNING weighs, longer than its panel, 844 × 390", () => {
  test.use({ ...PHONE, viewport: { width: 844, height: 390 } });

  test("what it weighs fades at its foot while there is more below, and not at its end or where all of it shows", async ({ page, app }) => {
    await app.boot();
    await app.teach(6);
    await goLevel(page, "learning");
    await landed(page);
    await page.locator('#view-learning .lv-panes [data-pane="weighs"]').tap();
    await expect(page.locator("#md-bars .md-row").first()).toBeVisible();
    // The rows ended cleanly at the panel's edge, as if that were all.
    await expect.poll(() => page.evaluate(FOOT_FADE), "opened at its top").toEqual({ fades: true, more: true });
    await page.evaluate(() => { const p = document.querySelector("#view-learning .md-weighs"); p.scrollTop = p.scrollHeight; });
    await expect.poll(() => page.evaluate(FOOT_FADE), "at its end").toEqual({ fades: false, more: false });
    await page.setViewportSize({ width: 390, height: 844 });
    await landed(page);
    await expect.poll(() => page.evaluate(FOOT_FADE), "on a phone tall enough for all of it").toEqual({ fades: false, more: false });
  });
});

/** LEARNING as laid out: its panel's width against its room's, its map's
 *  height, the tabs whose words are cut, whether the room holds more than
 *  it shows, and whether its foot (or, with the keys up, its panel) can be
 *  brought onto the screen. */
const LEARNING_ROOM = () => {
  const md = document.querySelector("#view-learning .md");
  const cut = [...document.querySelectorAll("#view-learning .lv-panes [role=tab]")].filter((t) => t.scrollWidth > t.clientWidth).map((t) => t.textContent);
  const cs = getComputedStyle(md);
  const room = md.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const out = { cut, panel: document.querySelector(".md-mapp").getBoundingClientRect().width, room, map: document.querySelector(".md-map").clientHeight, over: md.scrollHeight - md.clientHeight };
  md.scrollTop = md.scrollHeight;
  const copy = document.getElementById("md-copy");
  out.foot = (copy.getClientRects().length ? copy : document.querySelector(".md-mapp")).getBoundingClientRect().bottom;
  out.copy = copy.getClientRects().length > 0;
  out.seen = document.getElementById("view-learning").getBoundingClientRect().bottom;
  md.scrollTop = 0;
  return out;
};

// On its side LEARNING was laid out for two columns it no longer draws: its
// panel was as wide as its heading (306 of 700 px at 844 × 390), its map about
// 70 px tall there and 13 with the keys up.
// Under 600 px wide the places have a line of their own at the foot, which with
// the keys up is 36 px more to scroll.
for (const [width, height, scrolls, up = scrolls] of [[844, 390, 0], [667, 375, 0], [874, 330, 45], [667, 331, 45], [568, 320, 60, 96]]) {
  test.describe(`LEARNING on a phone on its side, ${width} × ${height}`, () => {
    test.use({ ...PHONE, viewport: { width, height } });

    test(`on a phone on its side LEARNING's panel is as wide as the level and its map tall enough to read, the keys up or down, at ${width} × ${height}`, async ({ page, app }) => {
      await app.boot();
      await goLevel(page, "learning");
      await landed(page);
      for (const [keys, most] of [["down", scrolls], ["up", up]]) {
        await setKeys(page, keys);
        const r = await page.evaluate(LEARNING_ROOM);
        expect(r.cut, `tabs cut, the keys ${keys}`).toEqual([]);
        expect(r.panel, `the panel's width of ${r.room} px, the keys ${keys}`).toBeGreaterThanOrEqual(r.room - 1);
        expect(r.map, `the map's height, the keys ${keys}`).toBeGreaterThanOrEqual(75);
        expect(r.copy, `COPY AS JSON is there with the keys down, and gives its row up with them ${keys}`).toBe(keys === "down");
        expect(r.foot, `the level's last row can be brought onto the screen, the keys ${keys}`).toBeLessThanOrEqual(r.seen + 0.5);
        expect(r.over, `how far the level scrolls, the keys ${keys}`).toBeLessThanOrEqual(most + 1);
      }
      // A copy asked for from ⌘K with the keys up is answered on the screen:
      // the row comes back with the JSON open in it.
      await runCommand(page, "Copy as JSON");
      await expect(page.locator("#md-copy")).toBeVisible();
      await expect(page.locator("#md-json")).toBeVisible();
      await runCommand(page, "The math");
      await expect(page.locator("#md-math")).toBeVisible();
    });
  });
}

/** The box round the arrow on LEARNING's small map, in CSS px: where the
 *  canvas is the amber's own color, opaque (a halo is never more than half
 *  so). */
const ARROW_BOX = () => {
  const cv = document.getElementById("md-map-cv");
  const { width, height } = cv;
  const d = cv.getContext("2d").getImageData(0, 0, width, height).data;
  const at = [];
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 240 && d[i] > 200 && d[i + 2] < 120) at.push([(i / 4) % width, Math.floor(i / 4 / width)]);
  if (!at.length) return { w: 0, h: 0 };
  const span = (k) => Math.round((Math.max(...at.map((q) => q[k])) - Math.min(...at.map((q) => q[k])) + 1) / window.devicePixelRatio);
  return { w: span(0), h: span(1) };
};

/** Counts how often each canvas is cleared to be drawn again, by its id
 *  (`window.__draws`). Installed before the page's own scripts. */
const COUNT_DRAWS = () => {
  const draws = (window.__draws = {});
  const { clearRect } = CanvasRenderingContext2D.prototype;
  CanvasRenderingContext2D.prototype.clearRect = function (...box) {
    draws[this.canvas.id] = (draws[this.canvas.id] || 0) + 1;
    return clearRect.apply(this, box);
  };
};

/** How often LEARNING's and TASTE's canvases have been drawn so far. */
const draws = (page) => page.evaluate(() => ["md-map-cv", "md-strip-cv", "taste-crt", "taste-track-cv"].reduce((n, id) => n + (window.__draws[id] || 0), 0));

/** How often they are drawn over the next 30 frames. */
const drawsIn30Frames = async (page) => {
  const before = await draws(page);
  await page.evaluate(async () => { for (let i = 0; i < 30; i++) await new Promise(requestAnimationFrame); });
  return (await draws(page)) - before;
};

/** What a pick answers with, landing while LEARNING, on its tab `pane`, is
 *  showing and still: the ratings it leaves, with where liking rises turned a
 *  quarter, `way` round (so the arrow has somewhere to go, whatever the pick
 *  was), and the forecast it scored, one more than there were. Returns how
 *  often the canvases had been drawn before it. */
async function landOnLearning(page, app, pane, way) {
  await goLevel(page, "learning");
  await landed(page);
  await page.locator(`#view-learning .lv-panes [data-pane="${pane}"]`).tap();
  await expect.poll(() => drawsIn30Frames(page), "LEARNING before it lands").toBe(0);
  const before = await draws(page);
  const { status, ratings } = await app.facts();
  const [{ calib, forecasts }] = (await app.replies("calibration")).slice(-1);
  const { gx, gy, r2 } = ratings.direction;
  await app.inject({ type: "calibration", calib, forecasts: [...forecasts, forecasts[0]] });
  await app.inject({ type: "status", status, ratings: { ...ratings, direction: { gx: -way * gy, gy: way * gx, r2 } } });
  return before;
}

test.describe("LEARNING on a phone while a pick's answers land, 390 × 844", () => {
  test.use({ ...PHONE, viewport: { width: 390, height: 844 } });

  test("a fit or a forecast that lands behind another of LEARNING's tabs leaves neither LEARNING nor TASTE redrawing", async ({ page, app }) => {
    await page.addInitScript(COUNT_DRAWS);
    await app.boot();
    // The seventh pick is the first the model forecasts, and a forecast
    // drops into the strip once there was one before it.
    await app.teach(7);
    await expect.poll(async () => (await app.replies("calibration")).slice(-1)[0]?.forecasts?.length ?? 0, { timeout: 30_000 }).toBeGreaterThan(0);
    // On the tab LEARNING opens on: the arrow turns, and is seen to, and the
    // forecast drops into a strip no one can see.
    const before = await landOnLearning(page, app, "map", 1);
    await expect.poll(() => draws(page), "the arrow turns as the pick lands").toBeGreaterThan(before + 5);
    await expect.poll(() => drawsIn30Frames(page), "LEARNING once the arrow has turned").toBe(0);
    await goLevel(page, "taste");
    await landed(page);
    await expect.poll(() => drawsIn30Frames(page), "TASTE after it").toBe(0);
    // On what it weighs both pictures are hidden: the arrow has nothing to
    // turn on.
    await landOnLearning(page, app, "weighs", -1);
    await expect.poll(() => drawsIn30Frames(page), "LEARNING on what it weighs").toBe(0);
    await goLevel(page, "taste");
    await landed(page);
    await expect.poll(() => drawsIn30Frames(page), "TASTE after what it weighs").toBe(0);
  });

  test("the arrow where liking rises is the same when its tab is shown again as when LEARNING opened on it", async ({ page, app }) => {
    await page.addInitScript(COUNT_DRAWS);
    await app.boot();
    await app.filled();
    await app.teach(6);
    await app.answered({ types: ["calibration", "styles"] });
    await goLevel(page, "learning");
    await landed(page);
    await expect.poll(async () => (await page.evaluate(ARROW_BOX)).w, "an arrow is drawn").toBeGreaterThan(0);
    const opened = await page.evaluate(ARROW_BOX);
    await page.locator('#view-learning .lv-panes [data-pane="weighs"]').tap();
    await goLevel(page, "taste");
    await landed(page);
    await goLevel(page, "learning");
    await landed(page);
    await page.locator('#view-learning .lv-panes [data-pane="map"]').tap();
    // Read once it is still: the canvas shows its last drawing until its
    // first frame here.
    await expect.poll(() => drawsIn30Frames(page), "LEARNING on its map again").toBe(0);
    expect(await page.evaluate(ARROW_BOX), "the arrow's box, in CSS px").toEqual(opened);
  });
});
