// PERFORM keeps its well and holds still at every size (#520, #526).
//
// What this claims, at 375 × 547 and 402 × 725 (an iPhone SE and a current
// iPhone in Safari, its bars up), 375 × 667, 390 × 664 and 390 × 844 (phones
// held upright, touch), 667 × 375 and 844 × 390
// (phones on their side), 1024 × 768 (a touch tablet), 1280 × 800 and
// 1440 × 900:
//
// - The pads (OFFER, PEEK, TAKE, PASS) share one height, their names stand
//   on one baseline (±1 px) and each pad's words are whole in it; WANDER's
//   name stands clear of OFFER (4 px or more where they share a row), and
//   where WANDER takes a row of its own its word stands on its name's line
//   (±1.5 px). OFFER's hint is under the row, as OFFER's description (its
//   description alone at 375 × 547: perform_short.spec.js holds that size's
//   well, pads and reach).
// - On a phone held upright shorter than 760 px (375 × 667, 390 × 664), with
//   the guide pill up, what to do stays on screen: the line over the
//   controls (*… controls reach this patch · turn an amber one to ask for
//   it*, on two lines at most) and OFFER's hint (*then peek, take or
//   pass*), each whole; the well keeps what is left, 80 px or more with a
//   face 48 px or more tall (88 and 54 at 375 × 667 here: it was a 2 px
//   strip before #520) and its XY and stage buttons inside it, whole. At
//   390 × 844, 100 px of well or more and a face 64 px or more.
// - On a phone on its side a one-way control's arrow and its end's word
//   stand whole in the line's room under the control, none taller than it
//   (every word of the palette's ends, on each control; the word was cut,
//   the arrow alone shown, at 667 × 375).
//   The row over the controls shows its names whole there: the two tabs,
//   ARRANGE and HOW IT WORKS (its last letter was cut at 844 × 390, and at
//   667 × 375 it read "HC"). The controls' own names stand 4 px or more
//   apart, inside the column (*SNAP* and *MOTION* overlapped at 667 × 375).
//   And with every control saying *listening…*, as each may while a sound
//   is measured, none stands over the next one's or past the column (six
//   across, each is wider than its cell). At 800 × 360 too, where HOW IT
//   WORKS was 2 px past the column.
// - Nothing in PERFORM moves on its own at boot: from the pads' first
//   frame to the hood filled with the measurement, the status line, the
//   controls, the hood and the pads keep their boxes (±0.5 px), and in
//   Chromium the layout shift of PERFORM's column and well is under 0.01
//   (the toast lane's own moves are not counted: they are the lane's,
//   #517; nor the head's share button, which moves aside for the sound's
//   name as it first lands; Firefox records no layout shift, and the test
//   says so in its annotations).
// - Upright, and on a tablet or a desk, the tick saying velocity plays
//   BRIGHT stands clear of its dial's ring (2 px or more), on Glass Pad,
//   where it plays it: on a sound where BRIGHT turns one way there is none.
// - With B holding an offer (a test of its own, @slow: it waits on the
//   engine growing one): B's label stands under none of the well's
//   controls (XY, stage mode, BLEND), B's words stand clear of BLEND, and
//   the status line, the controls, the hood and the pads keep their boxes
//   from before the press, with the layout shift under 0.01 in Chromium.
//   B's label is one line, clear of those controls and inside the well, in
//   every word an offer can be aimed by (B · MORE RESTLESS took two, over
//   B's face). On a tablet and a desk B says all its words, what changed and
//   then where it grew from and how to hear it, starting under its floor
//   (4 px over it at most): at 1280 × 800 and 1024 × 768 the second line was
//   left out, B's column being under 200 px. A phone shows what changed
//   alone, or with the guide pill up in a short well neither, and at every
//   size a screen reader reads both.
// - On a phone on its side with the guide pill gone (@slow), where the two
//   faces stand under the corner, B's line holds a module and what it became
//   (*chorus → wavefolder*), inside the well and clear of BLEND: it was cut
//   at its first word.
// - On a phone (a test of its own, @slow) the sound in hand's face keeps
//   its top and its height from before OFFER is pressed, as the offer
//   lands, as NEXT passes on it and the next grows and lands, and as TAKE
//   empties B, and B's box has the same top and height: the face makes room
//   beside it and never shrinks (it stood 20 px tall beside B at 375 × 667,
//   against 46 alone).
// - On a phone held upright (@slow too; 360 × 640 as well, where the band
//   between the corner's buttons and BLEND is shorter than a toast and it
//   stands beside those buttons, as it does at 375 × 547), with the guide pill up, NEXT's
//   toast (*Skipped B. …*), with the next offer already in B, covers
//   neither B nor a control; with the pill gone it covers no control, B
//   being the first thing it may stand over. On a tablet held upright
//   (768 × 1024, 810 × 1080) it covers neither, pill or no pill.
// - Under the hood, from 701 × 900 to 2560 × 1300 with a mouse and on five
//   touch tablets, at least as many of Glass Pad's knobs are in sight as
//   before #526, and every name and value is whole. On Two Minds no bar
//   moves while BRIGHT turns, though the cutoff's reading changes length
//   (893 Hz, 1.06 kHz: nine bars moved 6.6 px).
// - In a narrow window with a mouse (600 × 800, a phone's layout) the well's
//   two buttons are whole, the stage's glyph and its key both in it, and the
//   sound's face stands clear of them.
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
// What it does not claim: anything else of the toast lane, which may stand
// over the well (#517), over B on a desk or a tablet on its side, and over
// the controls on a phone on its side, where nothing is free of one
// (web-runtime.md § Toasts); that the sound's face holds still sideways when
// B fills (it makes room), or, on a tablet or a desk, up and down (on a touch screen the two faces step down under
// the corner's row, a layout shift of the well under 0.01, and in a well
// under 486 px wide they stand two lines higher); B's second line on a
// phone's screen (a screen reader reads it); the velocity tick on a phone on its side, where the
// dial (44 px) is as wide as its cell and the tick stands over the ring's
// corner; a one-way control's word on its side when it is wider than its
// cell (*restless*, *thumping*: it runs into the gap beside it, never
// broken); on its side under 660 px, HOW IT WORKS, whose end is still
// cut, and the controls' names, which still meet at 568 × 320; a control's *after you
// let go*, said in place of *listening…* while a control or the XY pad is
// held (106 px), which on a phone on its side runs into the next one on its line
// under 932 px; or the synced
// sequencer's rate (no preset puts one under the hood), whose value the same
// column holds.
const { test, expect, PERFORM_SEED, goLevel, landed } = require("./fixtures");

const PHONE = { hasTouch: true, isMobile: true };
const SIZES = [
  { width: 375, height: 547, touch: PHONE, phone: true, says: [] },
  { width: 375, height: 667, touch: PHONE, phone: true, says: [] },
  { width: 390, height: 664, touch: PHONE, phone: true, says: [] },
  { width: 402, height: 725, touch: PHONE, phone: true, says: ["what"] },
  { width: 390, height: 844, touch: PHONE, phone: true, says: ["what"] },
  { width: 667, height: 375, touch: PHONE, phone: true, side: true, says: ["what"] },
  { width: 844, height: 390, touch: PHONE, phone: true, side: true, says: ["what"] },
  { width: 1024, height: 768, touch: { hasTouch: true }, phone: false, says: ["what", "how"] },
  { width: 1280, height: 800, touch: {}, phone: false, says: ["what", "how"] },
  { width: 1440, height: 900, touch: {}, phone: false, says: ["what", "how"] },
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
/** The layout shift since `from` where the browser records one (Chromium);
 *  elsewhere 0, and the test's annotations say it was not measured (Firefox
 *  records no layout-shift entries: its boxes, COLUMN, are still held). */
async function shiftIn(page, browserName, from = 0) {
  if (browserName === "chromium") return shifted(page, from);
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
  return { status: box(".pf-status"), deck: box(".pf-deck"), hood: box(".pf-hood"), pads: box(".pf-pads") };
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
  const offer = document.querySelector("[data-pad=offer]");
  const hint = document.getElementById(offer.getAttribute("aria-describedby"));
  if (!hint || !/then peek, take or pass|passes on B/.test(hint.textContent)) out.push("OFFER's hint is not its description");
  // (A short phone's is read by a screen reader only.)
  if (hint && getComputedStyle(hint).clipPath === "none" && rect(hint).top < rect(offer).bottom) out.push("OFFER's hint is not under the pads");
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

/** What is wrong with a phone's well at rest, and, on a short phone, with
 *  the words that say what to do. */
const WELL = ({ minWell, minFace, short }) => {
  const out = [];
  if (short) {
    const said = (q, words) => {
      const e = document.querySelector(q);
      if (!e || !e.getClientRects().length || !e.getBoundingClientRect().height) return out.push(`${q} is not shown`);
      if (!words.test(e.textContent)) out.push(`${q} says "${e.textContent}"`);
      if (e.scrollWidth > e.clientWidth || e.scrollHeight > e.clientHeight + 1) out.push(`${q} is cut: ${e.scrollWidth} × ${e.scrollHeight} in ${e.clientWidth} × ${e.clientHeight}`);
      const lines = Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight));
      if (lines > 2 && e.textContent.trim()) out.push(`${q} takes ${lines} lines`);
    };
    said(".pf-status", /controls reach this patch/);
    said(".pf-pad-hint", /^then peek, take or pass$/);
  }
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

/** The velocity tick against its dial's ring: px clear (negative: over), or
 *  what is missing: the tick is there only where velocity turns something
 *  (BRIGHT both ways on Glass Pad). */
const VEL_CLEAR = () => {
  const vel = document.querySelector(".pf-knob.vel .pf-k-vel");
  if (!vel || !vel.getClientRects().length) return "no velocity tick";
  const s = vel.closest(".pf-knob").querySelector("svg").getBoundingClientRect();
  const v = vel.getBoundingClientRect();
  // The ring's outer edge: the travel's radius and half its stroke, of the
  // dial's 50 (perform.js ARC_R).
  const [cx, cy, r] = [s.left + s.width / 2, s.top + s.height / 2, (s.width / 2) * (45.5 / 50)];
  const nx = Math.min(Math.max(cx, v.left), v.right);
  const ny = Math.min(Math.max(cy, v.top), v.bottom);
  return Math.round((Math.hypot(nx - cx, ny - cy) - r) * 10) / 10;
};

/** Which of the words a one-way control can say behind its arrow, every end
 *  of the palette's, any control's line cuts: the arrow and the word
 *  (`data-short`) taller than the line's room, so cut under the arrow or run
 *  down into the pads. Its width is not read: a word wider than its cell
 *  (*restless*, 53 px in 38 at 667 × 375) runs into the gap beside it, never
 *  broken and never clipped, which the header does not claim. */
const ARROWS_CUT = async () => {
  const { PALETTE } = await import("/words.js");
  const subs = [...document.querySelectorAll(".pf-deck .pf-k-sub")].filter((e) => e.getClientRects().length);
  const own = subs.map((e) => e.dataset.short);
  const out = PALETTE.flatMap((c) => [c.low, c.high]).flatMap((word) => {
    for (const e of subs) e.dataset.short = `→ ${word}`;
    return subs.flatMap((e, i) => (e.scrollHeight > e.clientHeight + 1 ? [`${word} on control ${i}: ${e.scrollHeight} px in ${e.clientHeight}`] : []));
  });
  subs.forEach((e, i) => (own[i] === undefined ? delete e.dataset.short : (e.dataset.short = own[i])));
  return subs.length < 6 ? [`${subs.length} controls`] : out;
};

/** The controls' names in their row: two with under 4 px between them, or
 *  one past the column's edge. */
const NAMES_MEET = () => {
  const col = document.querySelector(".pf-right").getBoundingClientRect();
  const names = [...document.querySelectorAll(".pf-deck .pf-k-name")].map((n) => {
    const range = document.createRange();
    range.selectNodeContents(n);
    const r = range.getBoundingClientRect();
    return { says: n.textContent, left: r.left, right: r.right };
  });
  const out = names.filter((n) => n.left < col.left - 0.5 || n.right > col.right + 0.5).map((n) => `${n.says} past the column's edge`);
  names.slice(1).forEach((n, i) => n.left - names[i].right < 4 && out.push(`${names[i].says} ${(n.left - names[i].right).toFixed(1)} px from ${n.says}`));
  return names.length < 6 ? [`${names.length} controls`] : out;
};

/** Every control saying *listening…*, as each can while a sound is
 *  measured: what stands over the next one's, or past the column's edge.
 *  Written and read in one go, so no repaint comes between. */
const LISTENING_MEETS = () => {
  const col = document.querySelector(".pf-right").getBoundingClientRect();
  const words = [...document.querySelectorAll(".pf-deck .pf-k-wait")];
  const own = words.map((w) => w.textContent);
  for (const w of words) w.textContent = "listening…";
  const boxes = words.map((w) => {
    // As wide as the word, as tall as its line: the glyphs' own box is 16 px
    // in Firefox, which rounds it up, on a line of 14.3.
    const range = document.createRange();
    range.selectNodeContents(w);
    const { left, right } = range.getBoundingClientRect();
    const { top, bottom } = w.getBoundingClientRect();
    return { left, right, top, bottom };
  });
  const meets = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom - 1 && b.top < a.bottom - 1;
  const out = [];
  boxes.forEach((a, i) => {
    if (a.left < col.left - 0.5 || a.right > col.right + 0.5) out.push(`${i} past the column's edge`);
    boxes.slice(i + 1).forEach((b, j) => meets(a, b) && out.push(`${i} over ${i + 1 + j}`));
  });
  words.forEach((w, i) => (w.textContent = own[i]));
  return words.length < 6 ? [`${words.length} controls`] : out;
};

/** The names in the row over PERFORM's controls (its two tabs, ARRANGE and
 *  HOW IT WORKS) that are cut: by their own box, or by the column's edge. The
 *  words are measured, not what scrolls: that counts a small button's touch
 *  area, which is past its box by design (parts.css). A line stands 2 px or more
 *  taller than its capitals. */
const HEAD_CUT = () => {
  const edge = document.querySelector(".pf-right").getBoundingClientRect().right;
  const out = [];
  for (const b of document.querySelectorAll(".pf-ctlhead button")) {
    if (!b.getClientRects().length) continue;
    const box = b.getBoundingClientRect(), words = document.createRange();
    words.selectNodeContents(b);
    const w = words.getBoundingClientRect();
    if (w.left < box.left - 0.5 || w.right > box.right + 0.5 || w.height > box.height + 2 || w.right > edge + 0.5) out.push(`${b.textContent}: ${Math.round(w.width)} × ${Math.round(w.height)} in ${Math.round(box.width)} × ${Math.round(box.height)}, to ${Math.round(w.right)} of ${Math.round(edge)}`);
  }
  return out;
};

/** B's label in each word an offer can be aimed by (B · MORE RESTLESS; the
 *  page's own list): those that take two lines, or stand under one of the
 *  well's controls or past its edge. */
const AIMED_LABELS = async () => {
  const { PALETTE } = await import("/words.js");
  const label = document.querySelector(".pf-offer-label");
  const said = label.textContent;
  const well = document.querySelector(".pf-well").getBoundingClientRect();
  const ctls = [...document.querySelectorAll(".pf-corner button, .pf-blend-slot")].map((e) => e.getBoundingClientRect());
  const out = PALETTE.flatMap((c) => c.aim).flatMap((word) => {
    label.textContent = `B · ${word}`;
    const words = document.createRange();
    words.selectNodeContents(label);
    const r = words.getBoundingClientRect();
    return [
      ...(new Set([...words.getClientRects()].map((l) => Math.round(l.top))).size > 1 ? [`${word}: two lines`] : []),
      ...(ctls.some((c) => r.left < c.right && c.left < r.right && r.top < c.bottom && c.top < r.bottom) ? [`${word}: under a control`] : []),
      ...(r.left < well.left || r.right > well.right ? [`${word}: past the well's edge`] : []),
    ];
  });
  label.textContent = said;
  return out;
};
/** B's words on the screen, in order: `what` changed, and `how` (where it
 *  grew from, how to hear it); and, where they start more than 4 px over B's
 *  floor (82% of its box), by how many. A line kept for a screen reader
 *  alone is clipped to nothing, and is not on the screen. */
const B_WORDS = () => {
  const b = document.querySelector(".pf-offer").getBoundingClientRect();
  const body = document.querySelector(".pf-offer-body");
  const shown = (e) => {
    if (!e || !e.getClientRects().length) return false;
    const r = e.getBoundingClientRect();
    return r.width > 1 && r.height > 1 && getComputedStyle(e).clipPath === "none";
  };
  if (!shown(body)) return [];
  const out = ["what", "how"].filter((k) => shown(body.querySelector(k === "what" ? ".pf-offer-line" : ".pf-offer-how")));
  const over = Math.round(b.top + 0.82 * b.height - body.getBoundingClientRect().top);
  return over > 4 ? [...out, `${over} px over its floor`] : out;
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
  await app.engine((timeout) => expect(page.locator(".pf-name")).toHaveText(name, { timeout }), { ms: 30_000 });
  return app.reached();
}

for (const { width, height, touch, phone, says } of SIZES) {
  test.describe(`${width} × ${height}`, () => {
    test.use({ viewport: { width, height }, ...touch });

    test(`PERFORM's pads share a height and a baseline, and nothing in PERFORM moves on its own at boot, at ${width} × ${height}`, async ({ page, app, browserName }) => {
      await page.addInitScript(SHIFTS);
      await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
      await expect(page.locator(".pf-pads [data-pad]").first()).toBeVisible();
      const first = await page.evaluate(COLUMN);
      // The measurement lands and fills the hood.
      await app.reached();
      await expect.poll(() => page.locator(".pf-hood-row").count()).toBeGreaterThan(0);
      await expect.poll(() => page.evaluate(COLUMN), "PERFORM's column, filled, against its first frame").toEqual(first);
      expect(await shiftIn(page, browserName), "PERFORM's layout shift on boot").toBeLessThan(0.01);
      await expect.poll(() => page.evaluate(PADS), "what is wrong with the pad row").toEqual([]);
    });

    test(`B's label stands under none of the well's controls, B says all its words on a desk, and nothing moves when B fills, at ${width} × ${height}`, { tag: "@slow" }, async ({ page, app, browserName }) => {
      await page.addInitScript(SHIFTS);
      await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
      await openOnPerform(page, app, "Glass Pad", phone);
      const OFFER_MS = await app.offerBudget({ waits: 1 });
      const before = await page.evaluate(COLUMN);
      const t0 = await now(page);
      await page.locator("[data-pad=offer]").dispatchEvent("pointerdown");
      await expect(page.locator(".pf-offer")).toHaveClass(/\bready\b/, { timeout: OFFER_MS });
      await expect.poll(() => page.evaluate(COLUMN), "PERFORM's column with B full, against before the press").toEqual(before);
      expect(await shiftIn(page, browserName, t0), "PERFORM's layout shift on an offer").toBeLessThan(0.01);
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
      // (Asked again until B has come to rest: it slides from the sound's
      // face into its place, its label with it.)
      await expect.poll(() => page.evaluate(AIMED_LABELS), "an aimed offer's label").toEqual([]);
      // On a tablet and a desk B says all of it, under its floor; on a phone
      // what changed alone, and in a well too short for a line (the guide
      // pill up) its face and its label stand alone. Whatever the screen
      // leaves out, a screen reader still reads.
      expect(await page.evaluate(B_WORDS), "B's words on the screen").toEqual(says);
      const read = await page.locator(".pf-offer").ariaSnapshot();
      const { what, how } = await page.evaluate(() => ({ what: document.querySelector(".pf-offer-line").textContent, how: document.querySelector(".pf-offer-how").textContent }));
      expect(what.length * how.length, "B has words to say").toBeGreaterThan(0);
      expect(read, "what changed, for a screen reader").toContain(what);
      expect(read, "where B grew from and how to hear it, for a screen reader").toContain(how);
    });
  });
}

// On its side a phone's dial is as wide as its cell, and the tick stands over
// the ring's corner there (not claimed).
for (const { width, height, touch, phone } of SIZES.filter((s) => !s.side)) {
  test.describe(`${width} × ${height}, the velocity tick`, () => {
    test.use({ viewport: { width, height }, ...touch });

    test(`the tick saying velocity plays BRIGHT stands clear of its dial's ring at ${width} × ${height}`, async ({ page, app }) => {
      await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
      await asShipped(app);
      await openOnPerform(page, app, "Glass Pad", phone);
      await app.engine((timeout) => expect(page.locator(".pf-knob.vel .pf-k-vel"), "velocity plays BRIGHT on Glass Pad").toBeVisible({ timeout }), { ms: 60_000 });
      expect(await page.evaluate(VEL_CLEAR), "px between the velocity tick and BRIGHT's ring").toBeGreaterThanOrEqual(2);
    });
  });
}

/** The hood's rows in sight: those whose middle is, in the hood and in the
 *  controls' column, which scrolls itself on a touch tablet on its side. */
const ROWS_IN_SIGHT = () => {
  const [hood, column] = [".pf-hood-grid", ".pf-right"].map((q) => document.querySelector(q).getBoundingClientRect());
  const [top, foot] = [Math.max(hood.top, column.top), Math.min(hood.bottom, column.bottom)];
  return [...document.querySelectorAll(".pf-hood-row")]
    .map((r) => r.getBoundingClientRect())
    .filter((b) => b.height && (b.top + b.bottom) / 2 >= top && (b.top + b.bottom) / 2 <= foot).length;
};
// How many of Glass Pad's ten knobs were in sight before #526 at each size, at
// rest or with B full, whichever was more: two side by side from 376 px of
// hood, their names cut. (A touch tablet's as measured with its keys on two
// lines, #654: at 1024 × 768 the third is below the column's fold.) Counted in
// Chromium; a fourth number is Firefox's, where it showed fewer: a row is
// 21 px there, not 20. No size shows fewer now, and none is cut.
const ROWS_BEFORE = [
  { of: "a desk", touch: {}, sizes: [[701, 900, 5, 4], [1024, 768, 3], [1180, 700, 2], [1181, 720, 2], [1280, 720, 4], [1280, 800, 6], [1366, 768, 6], [1400, 900, 9], [1440, 900, 9], [1536, 730, 6], [1536, 864, 9], [1600, 900, 9], [1920, 950, 9], [2560, 1300, 9]] },
  { of: "a touch tablet", touch: { hasTouch: true }, sizes: [[1024, 768, 2], [1180, 820, 3], [1366, 1024, 6], [768, 1024, 3], [820, 1180, 3]] },
];
/** What a size showed before, in this browser. */
const rowsBefore = (browserName, [, , chromium, firefox = chromium]) => (browserName === "firefox" ? firefox : chromium);
for (const { of, touch, sizes } of ROWS_BEFORE) {
  test.describe(`under the hood on ${of}`, () => {
    test.use({ viewport: { width: 1024, height: 768 }, ...touch });

    test(`no window of ${of} shows fewer of the knobs under the hood than it did, each value and name whole`, async ({ page, app, browserName }) => {
      await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
      await asShipped(app);
      await app.openOnPerform("Glass Pad");
      await app.engine((timeout) => expect(page.locator(".pf-hood-row").nth(8), "Glass Pad's knobs").toBeAttached({ timeout }), { ms: 60_000 });
      for (const size of sizes) {
        const [width, height] = size;
        await page.setViewportSize({ width, height });
        await expect.poll(() => page.evaluate(ROWS_IN_SIGHT), `rows in sight at ${width} × ${height}`).toBeGreaterThanOrEqual(rowsBefore(browserName, size));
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
/** What a toast on screen stands over: B (its label, its words, and its face
 *  where the picture is painted, not its slot, which can be taller), or a
 *  control of PERFORM's (each by its name); empty when it covers neither,
 *  `["no toast"]` with none up. */
const COVERED = () => {
  const toasts = [...document.querySelectorAll("#toasts .toast")].filter((t) => !t.classList.contains("out") && t.getBoundingClientRect().height).map((t) => t.getBoundingClientRect());
  if (!toasts.length) return ["no toast"];
  const shown = (e) => e.getClientRects().length && e.checkVisibility({ visibilityProperty: true });
  const meets = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
  const over = (q) => [...document.querySelectorAll(q)].filter(shown).filter((e) => toasts.some((t) => meets(t, e.getBoundingClientRect())));
  // Where B's face is painted: the box of its picture's pixels more than half
  // opaque (its glow and its reflection are fainter), placed as
  // `object-fit: contain` places it.
  const painted = () => {
    const img = document.querySelector(".pf-offer img.face");
    if (!img || !shown(img)) return [];
    const [w, h] = [img.naturalWidth, img.naturalHeight];
    if (!w || !h) return ["B's face is not drawn"]; // its next picture is still loading
    const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });
    const g = canvas.getContext("2d");
    g.drawImage(img, 0, 0);
    const px = g.getImageData(0, 0, w, h).data;
    const at = [w, h, -1, -1];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 127) {
      at[0] = Math.min(at[0], x);
      at[1] = Math.min(at[1], y);
      at[2] = Math.max(at[2], x + 1);
      at[3] = Math.max(at[3], y + 1);
    }
    const r = img.getBoundingClientRect();
    const k = Math.min(r.width / w, r.height / h);
    const [left, top] = [r.left + (r.width - w * k) / 2, r.top + (r.height - h * k) / 2];
    return at[2] < 0 ? ["B's face is not drawn"] : toasts.some((t) => meets(t, { left: left + at[0] * k, right: left + at[2] * k, top: top + at[1] * k, bottom: top + at[3] * k })) ? ["B"] : [];
  };
  return [
    ...new Set([...(over(".pf-offer-label, .pf-offer-body").length ? ["B"] : []), ...painted()]),
    ...over("#view-perform :is(button, input, [role=slider], [role=tab])").map((e) => e.getAttribute("aria-label") || e.textContent),
  ];
};

/** What is wrong with B's line when a module, the one it became and the next
 *  change's first word are in it (173 px: B's column is 100 to 140): cut, or
 *  past the well or over BLEND. */
const CHANGE_CUT = () => {
  const line = document.querySelector(".pf-offer-line");
  const was = line.textContent;
  line.textContent = "chorus → wavefolder, mod";
  const range = document.createRange();
  range.selectNodeContents(line);
  const t = range.getBoundingClientRect();
  const well = document.querySelector(".pf-well").getBoundingClientRect();
  const blend = document.querySelector(".pf-blend-slot").getBoundingClientRect();
  const out = [
    ...(line.scrollHeight > line.clientHeight + 1 || line.scrollWidth > line.clientWidth + 1 ? ["cut"] : []),
    ...(t.left < well.left || t.right > well.right ? ["past the well"] : []),
    ...(t.bottom > blend.top + 1 ? ["over BLEND"] : []),
  ];
  line.textContent = was;
  return out;
};

/** Keeps what every ResizeObserver on the page watches, in `__sized`. */
const SIZED = () => {
  const on = new Set();
  window.__sized = on;
  window.ResizeObserver = class extends window.ResizeObserver {
    observe(e, o) {
      on.add(e);
      super.observe(e, o);
    }

    unobserve(e) {
      on.delete(e);
      super.unobserve(e);
    }
  };
};

/** B's pads by their names, pressed as a finger does. */
const pressPad = (page, name) => page.locator("[data-pad]", { hasText: name }).first().dispatchEvent("pointerdown");
/** NEXT, on an offer not heard: B passed on, and its toast (*Skipped B. …*)
 *  on screen. */
async function passOn(page, app) {
  const since = (await app.toasts()).length;
  await pressPad(page, /^Next/);
  await app.toast("Skipped B.", { since });
}
// How long NEXT's toast is given to settle: well inside its seven seconds, so
// a failure names what it covers, not that it went.
const SETTLE_MS = 5_000;
/** The offers the engine has handed the page, but perform_budget.js's probes
 *  (as perform_next.spec.js counts them): with one more than B has held, the
 *  next is grown, and NEXT puts it in B in the press's own task. */
const grown = async (app) => (await app.replies("perform_offered")).filter((r) => r.req < 8_000_000 && r.offer && r.offer.tree).length;

// On a phone the sound in hand's face keeps its height and its floor from
// before OFFER is pressed, through the offer landing, NEXT passing on it
// while the next one grows and lands, to TAKE: it makes room for B beside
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
      await pressPad(page, /^Offer/);
      await expect(offer).toHaveClass(/\bready\b/, { timeout: OFFER_MS });
      await expect.poll(() => page.evaluate(FACES), "the two faces' tops and heights with B full, against the one's before the press").toEqual({ a, b: a });
      await passOn(page, app);
      await expect(offer).toHaveClass(/\bready\b/, { timeout: OFFER_MS });
      await expect.poll(() => page.evaluate(FACES), "the two faces with the next offer in B").toEqual({ a, b: a });
      await pressPad(page, /^Take/);
      await expect(offer).toHaveClass(/\bempty\b/);
      await expect.poll(() => page.evaluate(FACES), "the face with B taken").toEqual({ a, b: null });
    });
  });
}

// NEXT's toast keeps off B while there is room free of every control: with
// the guide pill up, in the pill's place. With the pill gone the well is the
// one band free of controls, and the toast stands over B there, never over a
// control (at 360 × 640, beside the corner's buttons: across the screen it
// met them or BLEND; at 375 × 547, whose well is 82 px tall then, there as one
// row). A tablet held upright has room in the well clear of
// both faces, pill or no pill, and it never stands over B (`may`). Each NEXT here has
// the next offer grown and waiting, so B is full while its toast is up,
// whatever the machine.
for (const { width, height, touch, may } of [
  ...[{ width: 360, height: 640, touch: PHONE }, ...SIZES.filter((s) => s.phone && !s.side)].map((s) => ({ ...s, may: ["B"] })),
  { width: 768, height: 1024, touch: { hasTouch: true }, may: [] },
  { width: 810, height: 1080, touch: { hasTouch: true }, may: [] },
]) {
  test.describe(`${width} × ${height}, NEXT's toast`, () => {
    test.use({ viewport: { width, height }, ...touch });

    test(`NEXT's toast stands over neither B nor a control, ${may.length ? "and over B before a control once the guide pill has gone" : "the guide pill up or gone"}, at ${width} × ${height}`, { tag: "@slow" }, async ({ page, app }) => {
      await page.addInitScript(SIZED);
      await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
      await openOnPerform(page, app, "Glass Pad", true);
      const OFFER_MS = await app.offerBudget({ waits: 3 });
      const offer = page.locator(".pf-offer");
      await pressPad(page, /^Offer/);
      await expect(offer).toHaveClass(/\bready\b/, { timeout: OFFER_MS });
      await expect.poll(() => grown(app), { timeout: OFFER_MS }).toBeGreaterThanOrEqual(2);
      await expect(page.locator("#guide")).toBeVisible();
      await passOn(page, app);
      await expect(offer).toHaveClass(/\bready\b/);
      await expect.poll(() => page.evaluate(COVERED), { message: "what NEXT's toast covers, B full", timeout: SETTLE_MS }).toEqual([]);
      // The pill put away once the toast has gone: the well takes its room.
      await expect.poll(() => grown(app), { timeout: OFFER_MS }).toBeGreaterThanOrEqual(3);
      await expect(page.locator("#toasts .toast")).toHaveCount(0, { timeout: 15_000 });
      await page.locator("#guide").getByRole("button", { name: "Stop showing these" }).tap();
      await expect(page.locator("#guide")).toBeHidden();
      await passOn(page, app);
      await expect(offer).toHaveClass(/\bready\b/);
      await expect.poll(async () => (await page.evaluate(COVERED)).filter((c) => !may.includes(c)), { message: "what NEXT's toast covers that it may not, the pill gone and B full", timeout: SETTLE_MS }).toEqual([]);
      // Each offer's words are a new element: the lane watches the one there.
      await expect.poll(() => page.evaluate(() => [...window.__sized].filter((e) => !e.isConnected && e.matches(".pf-offer-body")).length), "past offers' words the lane still watches").toBe(0);
    });
  });
}

for (const { width, height } of [{ width: 667, height: 375 }, { width: 800, height: 360 }, { width: 844, height: 390 }]) {
  test.describe(`a phone on its side, ${width} × ${height}`, () => {
    test.use({ viewport: { width, height }, ...PHONE });

    test(`B says what a module became, not its first word alone, once the guide pill has gone, at ${width} × ${height}`, { tag: "@slow" }, async ({ page, app }) => {
      await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
      await openOnPerform(page, app, "Glass Pad", true);
      const OFFER_MS = await app.offerBudget({ waits: 1 });
      await page.locator("#guide").getByRole("button", { name: "Stop showing these" }).tap();
      await expect(page.locator("#guide")).toBeHidden();
      await pressPad(page, /^Offer/);
      await expect(page.locator(".pf-offer")).toHaveClass(/\bready\b/, { timeout: OFFER_MS });
      await expect.poll(() => page.evaluate(CHANGE_CUT), "what is wrong with B's line").toEqual([]);
    });

    test(`a one-way control's arrow and its end's word are whole, and so are the names over and under the controls and each one's listening…, at ${width} × ${height}`, async ({ page, app }) => {
      await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
      await asShipped(app);
      await openOnPerform(page, app, "Glass Pad", true);
      await expect(page.locator(".pf-deck .pf-k-sub[data-short]").first(), "a control of Glass Pad's that turns one way").toBeVisible();
      expect(await page.evaluate(ARROWS_CUT), "the words a one-way control's line cuts").toEqual([]);
      expect(await page.evaluate(HEAD_CUT), "the names over the controls that are cut").toEqual([]);
      expect(await page.evaluate(NAMES_MEET), "the controls' names that touch or leave the column").toEqual([]);
      expect(await page.evaluate(LISTENING_MEETS), "what the controls' listening… stand over").toEqual([]);
    });
  });
}

// A short phone's well keeps what the words leave it; a tall one's keeps a
// face to read.
const SHORT_WELL = { minWell: 80, minFace: 48, short: true };
const TALL_WELL = { minWell: 100, minFace: 64, short: false };
for (const { width, height, at } of [{ width: 375, height: 667, at: SHORT_WELL }, { width: 390, height: 664, at: SHORT_WELL }, { width: 390, height: 844, at: TALL_WELL }]) {
  test.describe(`a phone, ${width} × ${height}`, () => {
    test.use({ viewport: { width, height }, ...PHONE });

    test(`the well keeps a face to read and its corner whole, and a short phone keeps what to do on screen, at ${width} × ${height}`, async ({ page, app }) => {
      await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
      await openOnPerform(page, app, "Glass Pad", true);
      await expect.poll(() => page.evaluate(WELL, at), "what is wrong with the well or the words").toEqual([]);
    });
  });
}

test.describe("a narrow window with a mouse, 600 × 800", () => {
  test.use({ viewport: { width: 600, height: 800 } });

  // Stage mode's button carries its key, written for the platform: "Shift F"
  // is 33 px wider than the Mac's, and at a width reserved for the Mac's the
  // face ran under XY everywhere else. (The platform is set as in
  // keys_for_the_platform.spec.js, so any machine holds both.)
  for (const [where, platform, uaPlatform, key] of [["a Mac's keys", "MacIntel", "macOS", "⇧F"], ["another computer's", "Win32", "Windows", "Shift F"]]) test(`the well's two buttons are whole, and the sound's face stands clear of them, with ${where}`, async ({ page, app }) => {
    await page.addInitScript(([p, ua]) => {
      Object.defineProperty(Navigator.prototype, "platform", { configurable: true, get: () => p });
      Object.defineProperty(Navigator.prototype, "userAgentData", { configurable: true, get: () => ({ platform: ua, mobile: false, brands: [] }) });
    }, [platform, uaPlatform]);
    await app.boot();
    await expect(page.locator(".pf-corner")).toBeVisible();
    await expect(page.locator(".pf-stage-btn kbd")).toHaveText(key);
    await expect(page.locator(".pf-faces > .pf-face")).toBeVisible();
    const wrong = await page.evaluate(() => {
      const r = (e) => e.getBoundingClientRect();
      const btns = [...document.querySelectorAll(".pf-corner button")];
      const parts = (b) => [...b.children].filter((e) => e.getClientRects().length).map(r);
      const face = r(document.querySelector(".pf-faces > .pf-face"));
      return [
        ...btns.filter((b) => b.scrollWidth > b.clientWidth || parts(b).some((p) => !p.width || p.left < r(b).left || p.right > r(b).right)).map((b) => `${b.className} is cut`),
        ...btns.filter((b) => face.right > r(b).left && face.bottom > r(b).top && face.top < r(b).bottom).map((b) => `the face under ${b.className}`),
      ];
    });
    expect(wrong, "what is wrong with the well's corner").toEqual([]);
  });
});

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

  test("under the hood no bar moves while a control turns, whatever its values say", async ({ page, app }) => {
    await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
    await asShipped(app);
    await app.openOnPerform("Two Minds");
    const bars = () => page.locator(".pf-hood-track").evaluateAll((ts) => ts.map((t) => [t.getBoundingClientRect().left, t.getBoundingClientRect().width]));
    const cutoff = () => page.locator(".pf-hood-row", { hasText: /^filter cutoff/ }).locator(".pf-hood-val").textContent();
    await expect(page.locator(".pf-hood-row", { hasText: /^filter cutoff/ })).toHaveCount(1);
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

  test("under the hood every value and name is whole, two LFOs say which is which, and a hood that scrolls says so", async ({ page, app }) => {
    await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
    await asShipped(app);
    await app.openOnPerform("Two Minds");
    const hood = page.locator(".pf-hood");
    await expect(page.locator(".pf-hood-name", { hasText: /^lfo 1 rate$/ })).toHaveCount(1);
    await expect(page.locator(".pf-hood-name", { hasText: /^lfo 2 rate$/ })).toHaveCount(1);
    await expect.poll(() => page.evaluate(WHOLE), "what is cut under the hood").toEqual([]);
    // Every knob is in sight here. In a shorter window it scrolls: the count
    // is of the rows in sight, and the cut edge fades.
    await page.setViewportSize({ width: 1280, height: 720 });
    await expect.poll(() => page.evaluate(WHOLE), "what is cut under the hood at 1280 × 720").toEqual([]);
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
    await page.setViewportSize({ width: 1280, height: 800 });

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
