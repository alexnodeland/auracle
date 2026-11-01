// PERFORM keeps its well and holds still at every size (#520, #526).
//
// What this claims, at 375 × 667 and 390 × 844 (phones, touch), 1024 × 768
// (a touch tablet), 1280 × 800 and 1440 × 900:
//
// - The pads (OFFER, PEEK, TAKE, PASS) share one height, their names stand
//   on one baseline (±1 px) and each pad's words are whole in it; WANDER's
//   name stands clear of OFFER (4 px or more where they share a row), and
//   where WANDER takes a row of its own its word stands on its name's line
//   (±1.5 px). OFFER's hint is under the row, as OFFER's description.
// - On a phone the well keeps a face to read: 100 px or more of well and a
//   face 64 px or more tall at 375 × 667, with the guide pill up (it was a
//   2 px strip), and its XY and stage buttons inside it, whole.
// - Nothing in PERFORM moves on its own at boot: from the pads' first
//   frame to the hood filled with the measurement, the status line, the
//   controls, the hood and the pads keep their boxes (±0.5 px), and in
//   Chromium the layout shift of PERFORM's column and well is under 0.01
//   (the toast lane's own moves are not counted: they are the lane's,
//   #517; nor the head's share button, which moves aside for the sound's
//   name as it first lands).
//   The tick saying velocity plays BRIGHT stands clear of its dial's ring.
// - With B holding an offer (a test of its own, @slow: it waits on the
//   engine growing one): B's label stands under none of the well's
//   controls (XY, stage mode, BLEND), B's words stand clear of BLEND, and
//   the status line, the controls, the hood and the pads keep their boxes
//   from before the press, with the layout shift under 0.01 in Chromium.
// - The scope's trace is hidden at rest, shows while a note sounds, and
//   goes again when the sound has stopped.
// - Under the hood, on Two Minds (two LFOs) and on Long Way Down with BODY
//   turned down until its balance reads ten characters: every value is whole
//   with its unit and every name is whole (wrapped where it must), the two
//   LFOs read LFO 1 and LFO 2, a hood that scrolls says how many of its rows
//   are in sight ("3 of 9") and fades the edge it cuts, at either end, and a
//   row pressed shows it is.
// - On a phone, a sound none of whose controls turns a knob shows under the
//   hood its heading and says so, where the pane was blank.
//
// What it does not claim: anything of the toast lane, which may stand over
// the well (#517); the faces' size while B holds an offer on a short phone
// (they are small: the guide pill's and BLEND's rooms come first); or the
// synced sequencer's rate (no preset puts one under the hood), whose value
// the same column holds.
const { test, expect, PERFORM_SEED, goLevel, landed } = require("./fixtures");

const PHONE = { hasTouch: true, isMobile: true };
const SIZES = [
  { width: 375, height: 667, touch: PHONE, phone: true },
  { width: 390, height: 844, touch: PHONE, phone: true },
  { width: 1024, height: 768, touch: { hasTouch: true }, phone: false },
  { width: 1280, height: 800, touch: {}, phone: false },
  { width: 1440, height: 900, touch: {}, phone: false },
];

// The layout shift of PERFORM's column and well: an entry one of whose
// sources is in either and moved (an entry also names what it found still,
// and the toast lane's own moves come in entries with them). Summed from
// the page's start, or from a time on its clock.
const SHIFTS = `(() => {
  window.__pfShifts = [];
  const moved = (s) => ["x", "y", "width", "height"].some((k) => Math.abs(s.previousRect[k] - s.currentRect[k]) > 0.5);
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) {
        if (e.hadRecentInput) continue;
        if (!(e.sources || []).some((s) => s.node && s.node.closest && s.node.closest(".pf-right, .pf-well") && moved(s))) continue;
        window.__pfShifts.push({ t: e.startTime, v: e.value });
      }
    }).observe({ type: "layout-shift", buffered: true });
  } catch (_) {}
})();`;
const shifted = (page, from = 0) => page.evaluate((t) => (window.__pfShifts || []).filter((e) => e.t >= t).reduce((s, e) => s + e.v, 0), from);
const now = (page) => page.evaluate(() => performance.now());

/** The boxes of what a hand reaches for in PERFORM's column. */
const COLUMN = () => {
  const box = (q) => {
    const e = document.querySelector(q);
    const r = e && e.getBoundingClientRect();
    return r && r.height ? [r.left, r.top, r.width, r.height].map((x) => Math.round(x * 2) / 2) : null;
  };
  return { status: box(".pf-status"), deck: box(".pf-deck"), hood: box(".pf-hood"), pads: box(".pf-pads") };
};

/** What is wrong with the pad row: an empty list when nothing. */
const PADS = () => {
  const out = [];
  const pads = [...document.querySelectorAll(".pf-pads .pf-pad")].filter((p) => p.getClientRects().length);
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
  const offer = document.querySelector(".pf-pad.primary");
  const hint = document.getElementById(offer.getAttribute("aria-describedby"));
  if (!hint || !/then peek, take or pass|passes on B/.test(hint.textContent)) out.push("OFFER's hint is not its description");
  if (hint && hint.getClientRects().length && rect(hint).top < rect(offer).bottom) out.push("OFFER's hint is not under the pads");
  const wander = document.querySelector(".pf-pads .pf-wander");
  const name = wander.querySelector(".pf-k-name");
  const o = rect(offer);
  const n = rect(name);
  const k = rect(wander);
  // Sharing a row with OFFER: clear of it by 4 px.
  if (k.bottom > o.top && k.top < o.bottom && o.left - Math.max(n.right, k.right) < 4) out.push(`WANDER is ${Math.round(o.left - Math.max(n.right, k.right))} px from OFFER`);
  // Its word beside its name (a row of its own): on its name's line.
  const word = wander.querySelector(".pf-k-sub");
  if (word.getClientRects().length && rect(word).left >= n.right && Math.abs(base(word) - base(name)) > 1.5) out.push(`WANDER's word is ${Math.round(base(word) - base(name))} px off its name's line`);
  return out;
};

/** What is wrong with a phone's well at rest. */
const WELL = ({ minWell, minFace }) => {
  const out = [];
  const well = document.querySelector(".pf-well").getBoundingClientRect();
  const face = document.querySelector(".pf-faces > .pf-face img.face, .pf-faces > .pf-face canvas");
  const f = face ? face.getBoundingClientRect() : { height: 0 };
  if (well.height < minWell) out.push(`the well is ${Math.round(well.height)} px`);
  if (f.height < minFace) out.push(`the face is ${Math.round(f.height)} px`);
  for (const b of document.querySelectorAll(".pf-corner button")) {
    const r = b.getBoundingClientRect();
    if (r.top < well.top || r.bottom > well.bottom || r.left < well.left || r.right > well.right) out.push(`${b.className} is cut by the well`);
  }
  if (!document.querySelector("#guide:not(.hidden)")) out.push("the guide pill is not up");
  return out;
};

/** The velocity tick against its dial's ring: px clear (negative: over). */
const VEL_CLEAR = () => {
  const vel = document.querySelector(".pf-knob.vel .pf-k-vel");
  if (!vel || !vel.getClientRects().length) return null;
  const s = vel.closest(".pf-knob").querySelector("svg").getBoundingClientRect();
  const v = vel.getBoundingClientRect();
  // The ring's outer edge: the travel's radius and half its stroke, of the
  // dial's 50 (perform.js ARC_R).
  const [cx, cy, r] = [s.left + s.width / 2, s.top + s.height / 2, (s.width / 2) * (45.5 / 50)];
  const nx = Math.min(Math.max(cx, v.left), v.right);
  const ny = Math.min(Math.max(cy, v.top), v.bottom);
  return Math.round((Math.hypot(nx - cx, ny - cy) - r) * 10) / 10;
};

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
  await app.engine((timeout) => expect(page.locator(".pf-name")).toHaveText(name, { timeout }), { ms: 30_000 });
  return app.reached();
}

for (const { width, height, touch, phone } of SIZES) {
  test.describe(`${width} × ${height}`, () => {
    test.use({ viewport: { width, height }, ...touch });

    test(`PERFORM's pads share a height and a baseline, and nothing in PERFORM moves on its own at boot, at ${width} × ${height}`, async ({ page, app }) => {
      await page.addInitScript(SHIFTS);
      await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
      await expect(page.locator(".pf-pads .pf-pad").first()).toBeVisible();
      const first = await page.evaluate(COLUMN);
      // The measurement lands and fills the hood.
      await app.reached();
      await expect.poll(() => page.locator(".pf-hood-row").count()).toBeGreaterThan(0);
      await expect.poll(() => page.evaluate(COLUMN), "PERFORM's column, filled, against its first frame").toEqual(first);
      expect(await shifted(page), "PERFORM's layout shift on boot").toBeLessThan(0.01);
      await expect.poll(() => page.evaluate(PADS), "what is wrong with the pad row").toEqual([]);
      expect(await page.evaluate(VEL_CLEAR), "px between the velocity tick and BRIGHT's ring").toBeGreaterThanOrEqual(2);
    });

    test(`B's label stands under none of the well's controls, and nothing moves when B fills, at ${width} × ${height}`, { tag: "@slow" }, async ({ page, app }) => {
      await page.addInitScript(SHIFTS);
      await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
      await openOnPerform(page, app, "Glass Pad", phone);
      const OFFER_MS = await app.offerBudget({ waits: 1 });
      const before = await page.evaluate(COLUMN);
      const t0 = await now(page);
      await page.locator(".pf-pad.primary").dispatchEvent("pointerdown");
      await expect(page.locator(".pf-offer")).toHaveClass(/\bready\b/, { timeout: OFFER_MS });
      await expect.poll(() => page.evaluate(COLUMN), "PERFORM's column with B full, against before the press").toEqual(before);
      expect(await shifted(page, t0), "PERFORM's layout shift on an offer").toBeLessThan(0.01);
      const over = await page.evaluate(() => {
        const r = (e) => e.getBoundingClientRect();
        const meets = (a, b) => a.width && b.width && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        const label = r(document.querySelector(".pf-offer-label"));
        const words = document.querySelector(".pf-offer-body");
        const ctls = [...document.querySelectorAll(".pf-corner button, .pf-blend-slot")];
        return [
          ...ctls.filter((c) => meets(label, r(c))).map((c) => `B's label under ${c.className}`),
          ...(words.getClientRects().length ? ctls.filter((c) => meets(r(words), r(c))).map((c) => `B's words under ${c.className}`) : []),
        ];
      });
      expect(over, "what B's label or words stand under").toEqual([]);
    });
  });
}

for (const { width, height } of [{ width: 375, height: 667 }, { width: 390, height: 844 }]) {
  test.describe(`a phone, ${width} × ${height}`, () => {
    test.use({ viewport: { width, height }, ...PHONE });

    test(`the well keeps a face to read and its corner whole at ${width} × ${height}`, async ({ page, app }) => {
      await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
      await openOnPerform(page, app, "Glass Pad", true);
      await expect.poll(() => page.evaluate(WELL, { minWell: 100, minFace: 64 }), "what is wrong with the well").toEqual([]);
    });
  });
}

test.describe("a laptop, 1280 × 800", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("the scope's trace shows only while something sounds", async ({ page, app }) => {
    await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
    await app.openOnPerform("Glass Pad");
    const scope = page.locator(".pf-scope");
    await expect(scope).not.toHaveClass(/\bon\b/);
    await expect(scope).toHaveCSS("opacity", "0");
    await page.keyboard.down("a");
    await expect(scope).toHaveClass(/\bon\b/);
    await page.keyboard.up("a");
    await expect(scope).not.toHaveClass(/\bon\b/);
  });

  test("under the hood every value and name is whole, two LFOs say which is which, and a hood that scrolls says so", async ({ page, app }) => {
    await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
    await app.openOnPerform("Two Minds");
    const hood = page.locator(".pf-hood");
    await expect(page.locator(".pf-hood-name", { hasText: /^lfo 1 rate$/ })).toHaveCount(1);
    await expect(page.locator(".pf-hood-name", { hasText: /^lfo 2 rate$/ })).toHaveCount(1);
    await expect.poll(() => page.evaluate(WHOLE), "what is cut under the hood").toEqual([]);
    // It scrolls here: the count is of the rows in sight, and the cut edge fades.
    await expect(hood).toHaveClass(/\bscrolls\b/);
    await expect(hood).toHaveClass(/\bcut-bottom\b/);
    await expect(hood).not.toHaveClass(/\bcut-top\b/);
    await expect.poll(() => page.evaluate(COUNT)).toEqual({ said: true, right: true });
    await page.locator(".pf-hood-grid").evaluate((g) => g.scrollTo(0, g.scrollHeight));
    await expect(hood).toHaveClass(/\bcut-top\b/);
    await expect(hood).not.toHaveClass(/\bcut-bottom\b/);
    await expect.poll(() => page.evaluate(COUNT)).toEqual({ said: true, right: true });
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
// The heading's count: said, and the rows whose middle is in sight of all.
const COUNT = () => {
  const g = document.querySelector(".pf-hood-grid");
  const box = g.getBoundingClientRect();
  const rows = [...g.children];
  const seen = rows.filter((r) => {
    const b = r.getBoundingClientRect();
    return b.top + b.height / 2 >= box.top && b.top + b.height / 2 <= box.bottom;
  }).length;
  const n = document.querySelector(".pf-hood-n");
  return { said: getComputedStyle(n).visibility === "visible", right: n.textContent === `${seen} of ${rows.length}` };
};

test.describe("a phone, 390 × 844, its hood", () => {
  test.use({ viewport: { width: 390, height: 844 }, ...PHONE });

  test("a sound none of whose controls turns a knob says so under the hood, under its heading", async ({ page, app }) => {
    // Every control measured as one that can't turn this sound.
    await app.amend({ type: "perform_wired" }, Object.fromEntries([0, 1, 2, 3, 4, 5].map((i) => [`data.wiring.${i}.search`, true])));
    await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
    await app.engine((timeout) => expect(page.locator(".pf-status")).toContainText("0 of 6 controls reach", { timeout }), { ms: 60_000 });
    await page.locator('.lv-panes [data-pane="hood"]').tap();
    await expect(page.locator(".pf-hood-h")).toContainText("under the hood");
    await expect(page.locator(".pf-hood-none")).toHaveText("None of the controls turns a knob on this sound.");
    await expect(page.locator(".pf-hood-row")).toHaveCount(0);
  });
});
