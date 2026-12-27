// PERFORM keeps its well and holds still at every size (#520, #526).
//
// What this claims, at 375 × 547 and 402 × 725 (an iPhone SE and a current
// iPhone in Safari, its bars up), 375 × 667, 390 × 664 and 390 × 844 (phones
// held upright, touch), 667 × 375 and 844 × 390
// (phones on their side), 1024 × 768 (a touch tablet), 1280 × 800 and
// 1440 × 900:
//
// - The pads (the row's four buttons) share one height, their names stand on
//   one baseline (±1 px) and each pad's words are whole in it. (At 375 × 547
//   perform_short.spec.js holds the well, the pads and their reach.)
// - On a phone on its side the controls' names stand 4 px or more apart,
//   inside the column (*SNAP* and *MOTION* overlapped at 667 × 375). (The word under each control, the longest it can say of every
//   kind, is held at these sizes by perform_deck.spec.js.)
// - Nothing in PERFORM moves on its own at boot: from the pads' first
//   frame to the measurement landed, the line over the dials, the dials and the
//   pads keep their boxes (±0.5 px), and in Chromium the layout shift of
//   PERFORM's column and well is under 0.01 (Firefox records no layout shift,
//   and the test says so in its annotations).
// - With B holding an offer (a test of its own, @slow: it waits on the
//   engine growing one), the line over the dials, the dials and the pads keep
//   their boxes from before the press, with the layout shift under 0.01 in
//   Chromium of all but the two drawings (the sound's glides aside once, as
//   the offer lands), and a screen reader reads what changed, where it grew from and how
//   to hear it, none of which is on the screen (perform_drawing.spec.js).
// - On a phone (a test of its own, @slow) the sound in hand's face keeps
//   its top and its height from before OFFER is pressed, as the offer
//   lands, as N passes on it and the next grows and lands, and as Take it
//   empties B, and B's box has the same top and height: the face makes room
//   beside it and never shrinks (it stood 20 px tall beside B at 375 × 667,
//   against 46 alone).
// - Under the hood, in How it works, from 701 × 900 to 2560 × 1300 with a
//   mouse and on five touch tablets, every one of Glass Pad's knobs can be
//   scrolled to, whole, its name and its value whole. On Two Minds no bar
//   moves while BRIGHT turns, though the cutoff's reading changes length
//   (893 Hz, 1.06 kHz: nine bars moved 6.6 px).
// - Under the hood, on Two Minds (two LFOs) and on Long Way Down with BODY
//   turned down until its balance reads ten characters: every value is whole
//   with its unit and every name is whole (wrapped where it must), the two
//   LFOs read LFO 1 and LFO 2, and a row pressed shows it is.
// - On a phone, a sound none of whose controls turns a knob shows under the
//   hood its heading and says so, where the pane was blank.
//
// How large the sound's drawing is, and what it stands clear of, is
// perform_drawing.spec.js's.
//
// What it does not claim: that the sound's face holds still sideways when
// B fills (it makes room); or the synced
// sequencer's rate (no preset puts one under the hood), whose value the same
// column holds.
const { test, expect, PERFORM_SEED, goLevel, landed, more } = require("./fixtures");
const { pressMain, takeIt } = require("./offer_page");

const PHONE = { hasTouch: true, isMobile: true };
const SIZES = [
  { width: 375, height: 547, touch: PHONE, phone: true },
  { width: 375, height: 667, touch: PHONE, phone: true },
  { width: 390, height: 664, touch: PHONE, phone: true },
  { width: 402, height: 725, touch: PHONE, phone: true },
  { width: 390, height: 844, touch: PHONE, phone: true },
  { width: 667, height: 375, touch: PHONE, phone: true, side: true },
  { width: 844, height: 390, touch: PHONE, phone: true, side: true },
  { width: 1024, height: 768, touch: { hasTouch: true }, phone: false },
  { width: 1280, height: 800, touch: {}, phone: false },
  { width: 1440, height: 900, touch: {}, phone: false },
];

// The layout shift of PERFORM's column and well: an entry one of whose
// sources is in either and moved (an entry also names what it found still).
// Summed from
// the page's start, or from a time on its clock.
const SHIFTS = `(() => {
  window.__pfShifts = [];
  const moved = (s) => ["x", "y", "width", "height"].some((k) => Math.abs(s.previousRect[k] - s.currentRect[k]) > 0.5);
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) {
        if (e.hadRecentInput) continue;
        const went = (e.sources || []).filter((s) => s.node && s.node.closest && s.node.closest(".pf-right, .pf-well") && moved(s));
        if (!went.length) continue;
        window.__pfShifts.push({ t: e.startTime, v: e.value, drawings: went.every((s) => s.node.closest(".pf-faces")) });
      }
    }).observe({ type: "layout-shift", buffered: true });
  } catch (_) {}
})();`;
const shifted = (page, from, but) => page.evaluate(([t, less]) => (window.__pfShifts || []).filter((e) => e.t >= t && !(less && e.drawings)).reduce((s, e) => s + e.v, 0), [from, but]);
/** The layout shift since `from` where the browser records one (Chromium);
 *  elsewhere 0, and the test's annotations say it was not measured (Firefox
 *  records no layout-shift entries: its boxes, COLUMN, are still held).
 *  `butDrawings`: less what moved the two drawings and nothing else (the
 *  sound's glides aside when an offer lands). */
async function shiftIn(page, browserName, from = 0, { butDrawings = false } = {}) {
  if (browserName === "chromium") return shifted(page, from, butDrawings);
  test.info().annotations.push({ type: "not measured", description: `the layout shift: ${browserName} records no layout-shift entries` });
  return 0;
}
const now = (page) => page.evaluate(() => performance.now());

/** The boxes of what a hand reaches for in PERFORM's column. */
const COLUMN = () => {
  const box = (q) => {
    const e = document.querySelector(q);
    const r = e && e.getBoundingClientRect();
    return r && r.height ? [r.left, r.top, r.width, r.height].map((x) => Math.round(x * 2) / 2) : null;
  };
  return { line: box(".pf-moves"), deck: box(".pf-deck"), pads: box(".pf-pads") };
};

/** What is wrong with the pad row: an empty list when nothing. */
const PADS = () => {
  const out = [];
  const pads = [...document.querySelectorAll(".pf-pads [data-pad]")].filter((p) => p.getClientRects().length);
  const rect = (e) => e.getBoundingClientRect();
  const base = (e) => {
    const t = [...e.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
    const r = document.createRange();
    r.selectNodeContents(t || e);
    const rs = [...r.getClientRects()].filter((x) => x.width > 0);
    return rs.length ? rs[0].bottom : rect(e).bottom;
  };
  const hs = pads.map((p) => rect(p).height);
  if (Math.max(...hs) - Math.min(...hs) > 1) out.push(`pads' heights ${hs.map(Math.round).join(", ")}`);
  const bs = pads.map(base);
  if (Math.max(...bs) - Math.min(...bs) > 1) out.push(`pads' baselines ${bs.map(Math.round).join(", ")}`);
  for (const p of pads) if (p.scrollWidth > p.clientWidth) out.push(`${p.textContent} is ${p.scrollWidth} in ${p.clientWidth}`);
  return out;
};

/** The controls' names in their rows: two side by side with under 4 px
 *  between them, or one past the column's edge. */
const NAMES_MEET = () => {
  const col = document.querySelector(".pf-right").getBoundingClientRect();
  const names = [...document.querySelectorAll(".pf-deck .pf-k-name")].map((n) => {
    const range = document.createRange();
    range.selectNodeContents(n);
    const r = range.getBoundingClientRect();
    return { says: n.textContent, left: r.left, right: r.right, top: r.top };
  });
  const out = names.filter((n) => n.left < col.left - 0.5 || n.right > col.right + 0.5).map((n) => `${n.says} past the column's edge`);
  names.slice(1).forEach((n, i) => Math.abs(n.top - names[i].top) < 4 && n.left - names[i].right < 4 && out.push(`${names[i].says} ${(n.left - names[i].right).toFixed(1)} px from ${n.says}`));
  return names.length < 7 ? [`${names.length} dials`] : out;
};

/** The wiring a preset ships with (perform-wirings.json) stands, whatever
 *  pool the seed deals: its own measurement, asked for behind it, is kept
 *  from landing. A control's reach is measured against the pool, so which of
 *  Glass Pad's controls turn, and which way, is otherwise the deal's (on one
 *  random seed three of six reached it, and SPACE alone turned one way). */
const asShipped = (app) => app.hold("perform_wired");

/** `name`, from the presets, on PERFORM: by the bank's sheet on a phone. */
async function openOnPerform(page, app, name, phone) {
  if (!phone) return app.openOnPerform(name);
  await goLevel(page, "patch");
  await landed(page);
  await page.locator("#bank-btn").tap();
  await page.locator("#bank-tab-presets").tap();
  await page.locator(".bank-item", { hasText: name }).first().locator(".bi-name").tap();
  await app.engine((timeout) => expect(page.locator("#rack-subject")).toContainText(name, { timeout }), { ms: 60_000 });
  await goLevel(page, "perform");
  await landed(page);
  await app.engine((timeout) => expect(page.locator("#live-label")).toHaveText(name, { timeout }), { ms: 30_000 });
  return app.reached();
}

for (const { width, height, touch, phone } of SIZES) {
  test.describe(`${width} × ${height}`, () => {
    test.use({ viewport: { width, height }, ...touch });

    test(`PERFORM's pads share a height and a baseline, and nothing in PERFORM moves on its own at boot, at ${width} × ${height}`, async ({ page, app, browserName }) => {
      await page.addInitScript(SHIFTS);
      await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
      await expect(page.locator("[data-pad=offer]")).toBeVisible();
      const first = await page.evaluate(COLUMN);
      // The measurement lands.
      await app.reached();
      await expect.poll(() => page.evaluate(COLUMN), "PERFORM's column, filled, against its first frame").toEqual(first);
      expect(await shiftIn(page, browserName), "PERFORM's layout shift on boot").toBeLessThan(0.01);
      await expect.poll(() => page.evaluate(PADS), "what is wrong with the pad row").toEqual([]);
    });

    test(`nothing in the column moves when B fills, and a screen reader has all it is, at ${width} × ${height}`, { tag: "@slow" }, async ({ page, app, browserName }) => {
      await page.addInitScript(SHIFTS);
      await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
      await openOnPerform(page, app, "Glass Pad", phone);
      const OFFER_MS = await app.offerBudget({ waits: 1 });
      const before = await page.evaluate(COLUMN);
      const t0 = await now(page);
      await pressMain(page);
      await expect(page.locator(".pf-offer")).toHaveClass(/\bready\b/, { timeout: OFFER_MS });
      await expect.poll(() => page.evaluate(COLUMN), "PERFORM's column with B full, against before the press").toEqual(before);
      expect(await shiftIn(page, browserName, t0, { butDrawings: true }), "PERFORM's layout shift on an offer, less the drawings making room").toBeLessThan(0.01);
      await expect(page.locator(".pf-offer")).toMatchAriaSnapshot("- text: /Offer .*(→|added|removed|no visible change).* grown (toward|before) .*, on offer. switch over/");
    });
  });
}

// Under the hood, in How it works: a list of what the controls turn, in its
// scroll. (With the hood under the controls each of these showed 2 to 9 of
// Glass Pad's ten knobs, #526.)
for (const { of, touch, sizes } of [
  { of: "a desk", touch: {}, sizes: [[701, 900], [1024, 768], [1180, 700], [1280, 720], [1440, 900], [1920, 950], [2560, 1300]] },
  { of: "a touch tablet", touch: { hasTouch: true }, sizes: [[1024, 768], [1180, 820], [1366, 1024], [768, 1024], [820, 1180]] },
]) {
  test.describe(`under the hood on ${of}`, () => {
    test.use({ viewport: { width: 1024, height: 768 }, ...touch });

    test(`in every window of ${of} each knob under the hood can be scrolled to, its value and its name whole`, async ({ page, app }) => {
      await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
      await asShipped(app);
      await app.openOnPerform("Glass Pad");
      await more(page, "How it works");
      const rows = page.locator(".pf-hood-row");
      await app.engine((timeout) => expect(rows, "Glass Pad's knobs").toHaveCount(10, { timeout }), { ms: 60_000 });
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height });
        for (const row of await rows.all()) {
          await row.scrollIntoViewIfNeeded();
          await expect(row, `at ${width} × ${height}`).toBeInViewport({ ratio: 0.98 }); // half a pixel over the scroll's edge is whole
        }
        expect(await page.evaluate(WHOLE), `what is cut under the hood at ${width} × ${height}`).toEqual([]);
      }
    });
  });
}

/** Where the sound in hand's face stands in the well: its box's top and its
 *  height; and B's, once it holds an offer or grows one. */
const FACES = () => {
  const at = (q) => {
    const r = document.querySelector(q).getBoundingClientRect();
    return r.height ? [r.top, r.height].map((x) => Math.round(x * 2) / 2) : null;
  };
  return { a: at(".pf-faces > .pf-face"), b: at(".pf-offer") };
};
/** N, on an offer not heard: B passed on, and its toast (*Passed on
 *  the offer. Not counted: …*) on screen. */
async function passOn(page, app) {
  const since = (await app.toasts()).length;
  await page.keyboard.press("n");
  await app.toast("Passed on the offer.", { since });
}

// On a phone the sound in hand's face keeps its height and its floor from
// before Offer is pressed, through the offer landing, N passing on it
// while the next one grows and lands, to Take it: it makes room for B beside
// it, and B stands level with it.
for (const { width, height, touch } of SIZES.filter((s) => s.phone)) {
  test.describe(`${width} × ${height}, B`, () => {
    test.use({ viewport: { width, height }, ...touch });

    test(`the sound's face keeps its height and its floor as B fills, empties and is taken, at ${width} × ${height}`, { tag: "@slow" }, async ({ page, app }) => {
      await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
      await openOnPerform(page, app, "Glass Pad", true);
      const OFFER_MS = await app.offerBudget({ waits: 2 });
      const offer = page.locator(".pf-offer");
      const { a } = await page.evaluate(FACES);
      expect(a, "the sound in hand's face").not.toBeNull();
      await pressMain(page);
      await expect(offer).toHaveClass(/\bready\b/, { timeout: OFFER_MS });
      await expect.poll(() => page.evaluate(FACES), "the two faces' tops and heights with B full, against the one's before the press").toEqual({ a, b: a });
      await passOn(page, app);
      await expect(offer).toHaveClass(/\bready\b/, { timeout: OFFER_MS });
      await expect.poll(() => page.evaluate(FACES), "the two faces with the next offer in B").toEqual({ a, b: a });
      await takeIt(page);
      await expect(offer).toHaveClass(/\bempty\b/);
      await expect.poll(() => page.evaluate(FACES), "the face with B taken").toEqual({ a, b: null });
    });
  });
}

for (const { width, height } of [{ width: 667, height: 375 }, { width: 800, height: 360 }, { width: 844, height: 390 }]) {
  test.describe(`a phone on its side, ${width} × ${height}`, () => {
    test.use({ viewport: { width, height }, ...PHONE });

    test(`the controls' names are whole and apart, at ${width} × ${height}`, async ({ page, app }) => {
      await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
      await asShipped(app);
      await openOnPerform(page, app, "Glass Pad", true);
      expect(await page.evaluate(NAMES_MEET), "the controls' names that touch or leave the column").toEqual([]);
    });
  });
}

test.describe("a laptop, 1280 × 800", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("under the hood no bar moves while a control turns, whatever its values say", async ({ page, app }) => {
    await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
    await asShipped(app);
    await app.openOnPerform("Two Minds");
    await more(page, "How it works");
    const bars = () => page.locator(".pf-hood-track").evaluateAll((ts) => ts.map((t) => [t.getBoundingClientRect().left, t.getBoundingClientRect().width]));
    const cutoff = () => page.locator(".pf-hood-row", { hasText: /^Filter cutoff/ }).locator(".pf-hood-val").textContent();
    await expect(page.locator(".pf-hood-row", { hasText: /^Filter cutoff/ })).toHaveCount(1);
    const before = await bars();
    const said = new Set([(await cutoff()).length]);
    // BRIGHT by a finger's or a mouse's drag, down past where the cutoff is
    // said in Hz and up past where it is in kHz ("893 Hz", "1.06 kHz").
    const ring = await page.locator('.pf-knob[data-index="0"] svg').boundingBox();
    const [x, y] = [ring.x + ring.width / 2, ring.y + ring.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    const moved = [];
    for (const dy of [20, 40, 60, 80, 40, 0, -20, -40, -60, -80]) {
      await page.mouse.move(x, y + dy, { steps: 3 });
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      said.add((await cutoff()).length);
      const now = await bars();
      moved.push(...now.map(([l, w], i) => Math.max(Math.abs(l - before[i][0]), Math.abs(w - before[i][1]))));
    }
    await page.mouse.up();
    expect(said.size, "the cutoff's readings, of more than one length").toBeGreaterThan(1);
    expect(Math.max(...moved), "px the farthest bar moved").toBeLessThanOrEqual(0.1);
  });

  test("under the hood every value and name is whole, and two LFOs say which is which", async ({ page, app }) => {
    await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
    await asShipped(app);
    await app.openOnPerform("Two Minds");
    await more(page, "How it works");
    await expect(page.locator(".pf-hood-name", { hasText: /^LFO 1 rate$/ })).toHaveCount(1);
    await expect(page.locator(".pf-hood-name", { hasText: /^LFO 2 rate$/ })).toHaveCount(1);
    await expect.poll(() => page.evaluate(WHOLE), "what is cut under the hood").toEqual([]);
    // Pressed, a row shows it is, until it is let go.
    const row = page.locator(".pf-hood-row").last();
    await row.dispatchEvent("pointerdown");
    await expect(row).toHaveClass(/\bdown\b/);
    await row.dispatchEvent("pointercancel");
    await expect(row).not.toHaveClass(/\bdown\b/);

    // The balance toward its far ends is ten characters ("a +12.8 dB"),
    // one more than the old column held: BODY turned down takes Long Way
    // Down's toward A.
    await app.openOnPerform("Long Way Down");
    await page.getByRole("slider", { name: "Body", exact: true }).focus();
    await expect(async () => {
      await page.keyboard.press("ArrowDown");
      const long = await page.locator(".pf-hood-val").evaluateAll((vs) => Math.max(...vs.map((v) => v.textContent.length)));
      expect(long).toBeGreaterThanOrEqual(10);
    }).toPass();
    await expect.poll(() => page.evaluate(WHOLE), "what is cut under the hood").toEqual([]);
  });
});

// Every value and name under the hood within its box.
const WHOLE = () => [...document.querySelectorAll(".pf-hood-val, .pf-hood-name")]
  .filter((e) => e.getClientRects().length && e.scrollWidth > e.clientWidth)
  .map((e) => `${e.textContent}: ${e.scrollWidth} in ${e.clientWidth}`);

test.describe("a phone, 390 × 844, its hood", () => {
  test.use({ viewport: { width: 390, height: 844 }, ...PHONE });

  test("a sound none of whose controls turns a knob says so under the hood, under its heading", async ({ page, app }) => {
    // Every control measured as one that can't turn this sound.
    await app.amend({ type: "perform_wired" }, Object.fromEntries([0, 1, 2, 3, 4, 5].map((i) => [`data.wiring.${i}.search`, true])));
    await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
    await app.engine((timeout) => expect(page.locator(".pf-said")).toContainText("0 of 6 controls reach", { timeout }), { ms: 60_000 });
    await more(page, "How it works");
    await expect(page.locator(".pf-hood-h")).toHaveText("Under the hood");
    await expect(page.locator(".pf-hood-none")).toHaveText("None of the controls turns a knob on this sound.");
    await expect(page.locator(".pf-hood-row")).toHaveCount(0);
  });
});
