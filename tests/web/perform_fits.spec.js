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
// - On a phone held upright shorter than 760 px (375 × 667, 390 × 664), with
//   the guide pill up, what to do stays on screen: the line over the
//   controls (*… controls reach this patch · turn an amber one to ask for
//   it*, on two lines at most), whole; the well keeps what is left, 80 px or more with a
//   face 48 px or more tall (it was a 2 px strip before #520). At
//   390 × 844, 100 px of well or more and a face 64 px or more.
// - On a phone on its side the controls' names stand 4 px or more apart,
//   inside the column (*SNAP* and *MOTION* overlapped at 667 × 375). (The word under each control, the longest it can say of every
//   kind, is held at these sizes by perform_deck.spec.js.)
// - Nothing in PERFORM moves on its own at boot: from the pads' first
//   frame to the measurement landed, the status line, the controls and the
//   pads keep their boxes (±0.5 px), and in Chromium the layout shift of
//   PERFORM's column and well is under 0.01 (Firefox records no layout shift,
//   and the test says so in its annotations).
// - The tick saying velocity plays
//   BRIGHT stands clear of its dial's ring (2 px or more), on Glass Pad,
//   where it plays it: on a sound where BRIGHT turns one way there is none.
// - With B holding an offer (a test of its own, @slow: it waits on the
//   engine growing one): B's label and its words stand clear of the switch, and
//   the status line, the controls and the pads keep their boxes
//   from before the press, with the layout shift under 0.01 in Chromium.
//   B's label is one line, clear of the switch, inside the well and off
//   the sound's own face, in every word an offer can be aimed by (*B · more
//   restless* took two, over B's face; *Offer · more restless* ran 25 px over
//   the sound's at 320 × 568), and in a narrow column the aim's word stands
//   alone, the whole for a screen reader. *Offer* stands over the face it
//   names, its middle within 2 px of the face's and clear above it, at every
//   size, the pill up and gone (at 320 × 568 it stood 20 px to the left,
//   between the two faces). On a tablet and a desk B says all its words, what
//   changed and then where it grew from and how to hear it, starting under its
//   floor (4 px over it at most): at 1280 × 800 and 1024 × 768 the second line
//   was left out, B's column being under 200 px. A phone shows what changed
//   alone, or with the guide pill up in a short well neither, and at every
//   size a screen reader reads both.
// - On a phone on its side with the guide pill gone (@slow) B's line holds a module and what it became
//   (*chorus → wavefolder*), inside the well and clear of the switch: it was cut
//   at its first word.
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
// - The scope's trace is hidden at rest, shows while a note sounds, and
//   goes again when the sound has stopped.
// - Under the hood, on Two Minds (two LFOs) and on Long Way Down with BODY
//   turned down until its balance reads ten characters: every value is whole
//   with its unit and every name is whole (wrapped where it must), the two
//   LFOs read LFO 1 and LFO 2, and a row pressed shows it is.
// - On a phone, a sound none of whose controls turns a knob shows under the
//   hood its heading and says so, where the pane was blank.
//
// What it does not claim: that the sound's face holds still sideways when
// B fills (it makes room), or, on a tablet or a desk, up and down (in a well
// under 486 px wide the two stand two lines higher); B's second line on a
// phone's screen (a screen reader reads it); at 568 × 320 the two longest aims,
// which reach the sound's face by up to 13 px; or the synced
// sequencer's rate (no preset puts one under the hood), whose value the same
// column holds.
const { test, expect, PERFORM_SEED, goLevel, landed, more } = require("./fixtures");
const { holdOffers, landOffer, pressMain, takeIt } = require("./offer_page");
const { SCREENS } = require("./screens");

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
  return { status: box(".pf-status"), deck: box(".pf-deck"), pads: box(".pf-pads") };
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
  }
  const well = document.querySelector(".pf-well").getBoundingClientRect();
  const face = document.querySelector(".pf-faces > .pf-face img.face, .pf-faces > .pf-face canvas");
  const f = face ? face.getBoundingClientRect() : { height: 0 };
  if (well.height < minWell) out.push(`the well is ${Math.round(well.height)} px`);
  if (f.height < minFace) out.push(`the face is ${Math.round(f.height)} px`);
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

/** B's label in each word an offer can be aimed by (*Offer · more restless*, or
 *  in a narrow column the aim alone; the page's own list): those that take two
 *  lines, or stand under the switch, past the well's edge, or on the
 *  sound in hand's own face as it is drawn. */
const AIMED_LABELS = async () => {
  const { PALETTE } = await import("/words.js");
  const label = document.querySelector(".pf-offer-label");
  const said = [...label.childNodes];
  const lead = Object.assign(document.createElement("span"), { className: "pf-offer-lead", textContent: "Offer · " });
  const face = document.querySelector(".pf-faces > .pf-face :is(canvas, img)");
  // As `object-fit: contain` shows it: whole, and in the middle of its box.
  const box = face.getBoundingClientRect(), [w, h] = [face.naturalWidth || face.width, face.naturalHeight || face.height];
  const k = Math.min(box.width / w, box.height / h);
  const pen = Object.assign(document.createElement("canvas"), { width: Math.round(w * k), height: Math.round(h * k) }).getContext("2d");
  pen.drawImage(face, 0, 0, pen.canvas.width, pen.canvas.height);
  const at = { left: box.left + (box.width - pen.canvas.width) / 2, top: box.top + (box.height - pen.canvas.height) / 2 };
  /** Where the face is drawn as far as, right, between two heights. */
  const faceTo = (top, bottom) => {
    const from = Math.max(0, Math.round(top - at.top)), rows = Math.min(pen.canvas.height, Math.round(bottom - at.top)) - from;
    if (rows <= 0) return -Infinity;
    const { data, width } = pen.getImageData(0, from, pen.canvas.width, rows);
    let far = -Infinity;
    for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 60 && data[i + 1] > 60) far = Math.max(far, (i / 4) % width);
    return at.left + far;
  };
  const well = document.querySelector(".pf-well").getBoundingClientRect();
  const ctls = [...document.querySelectorAll(".pf-blend-slot")].map((e) => e.getBoundingClientRect());
  const out = PALETTE.flatMap((c) => c.aim).flatMap((word) => {
    label.replaceChildren(lead, word);
    const words = document.createRange();
    words.selectNodeContents(label);
    if (getComputedStyle(lead).position === "absolute") words.selectNodeContents(label.lastChild);
    const r = words.getBoundingClientRect();
    return [
      ...(new Set([...words.getClientRects()].map((l) => Math.round(l.top))).size > 1 ? [`${word}: two lines`] : []),
      ...(ctls.some((c) => r.left < c.right && c.left < r.right && r.top < c.bottom && c.top < r.bottom) ? [`${word}: under a control`] : []),
      ...(r.left < well.left || r.right > well.right ? [`${word}: past the well's edge`] : []),
      ...(r.left < faceTo(r.top, r.bottom) ? [`${word}: on the sound's face`] : []),
    ];
  });
  label.replaceChildren(...said);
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
      await expect(page.locator("[data-pad=offer]")).toBeVisible();
      const first = await page.evaluate(COLUMN);
      // The measurement lands.
      await app.reached();
      await expect.poll(() => page.evaluate(COLUMN), "PERFORM's column, filled, against its first frame").toEqual(first);
      expect(await shiftIn(page, browserName), "PERFORM's layout shift on boot").toBeLessThan(0.01);
      await expect.poll(() => page.evaluate(PADS), "what is wrong with the pad row").toEqual([]);
    });

    test(`B's label stands clear of the switch, B says all its words on a desk, and nothing moves when B fills, at ${width} × ${height}`, { tag: "@slow" }, async ({ page, app, browserName }) => {
      await page.addInitScript(SHIFTS);
      await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
      await openOnPerform(page, app, "Glass Pad", phone);
      const OFFER_MS = await app.offerBudget({ waits: 1 });
      const before = await page.evaluate(COLUMN);
      const t0 = await now(page);
      await pressMain(page);
      await expect(page.locator(".pf-offer")).toHaveClass(/\bready\b/, { timeout: OFFER_MS });
      await expect.poll(() => page.evaluate(COLUMN), "PERFORM's column with B full, against before the press").toEqual(before);
      expect(await shiftIn(page, browserName, t0), "PERFORM's layout shift on an offer").toBeLessThan(0.01);
      const over = await page.evaluate(() => {
        const r = (e) => e.getBoundingClientRect();
        const meets = (a, b) => a.width && b.width && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        const label = r(document.querySelector(".pf-offer-label"));
        const words = document.querySelector(".pf-offer-body");
        const ctls = [...document.querySelectorAll(".pf-blend-slot")];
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

for (const { width, height, touch, phone } of SIZES) {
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
          await expect(row, `at ${width} × ${height}`).toBeInViewport({ ratio: 1 });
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
/** What is wrong with B's line when a module, the one it became and the next
 *  change's first word are in it (173 px: B's column is 100 to 140): cut, or
 *  past the well or over the switch. */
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
    ...(t.bottom > blend.top + 1 ? ["over the switch"] : []),
  ];
  line.textContent = was;
  return out;
};

/** N, on an offer not heard: B passed on, and its toast (*Passed on
 *  the offer. Not counted: …*) on screen. */
async function passOn(page, app) {
  const since = (await app.toasts()).length;
  await page.keyboard.press("n");
  await app.toast("Passed on the offer.", { since });
}


/** Where an offer's label stands from the face it names, as that is drawn: how
 *  far its middle is to one side of the face's (px), and how far the foot of its
 *  capitals is over the face's top. */
const LABEL_FROM_FACE = () => {
  const face = document.querySelector(".pf-offer > .pf-face :is(canvas, img)");
  const at = face.getBoundingClientRect();
  // As `object-fit: contain` shows it: whole, and in the middle of its box.
  const [w, h] = [face.naturalWidth || face.width, face.naturalHeight || face.height];
  const k = Math.min(at.width / w, at.height / h);
  const pen = Object.assign(document.createElement("canvas"), { width: Math.round(w * k), height: Math.round(h * k) }).getContext("2d");
  const { width, height } = pen.canvas;
  pen.drawImage(face, 0, 0, width, height);
  const { data } = pen.getImageData(0, 0, width, height);
  const drawn = [];
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 60 && data[i] > 60) drawn.push(i / 4);
  const xs = drawn.map((i) => i % width);
  const words = document.createRange();
  words.selectNodeContents(document.querySelector(".pf-offer-label"));
  const said = words.getBoundingClientRect();
  const middle = at.left + (at.width - width) / 2 + (xs.reduce((a, b) => Math.min(a, b), Infinity) + xs.reduce((a, b) => Math.max(a, b), -Infinity)) / 2;
  const top = at.top + (at.height - height) / 2 + Math.floor(drawn[0] / width);
  // Capitals 11 px high to the line: a third of the type's size is under them.
  const foot = (said.top + said.bottom) / 2 + 4;
  return { aside: Math.round(Math.abs((said.left + said.right) / 2 - middle)), over: Math.round(top - foot) };
};
/** Every size a browser leaves (screens.js), and the smallest phone's. */
const LABELLED = Object.entries(SCREENS).map(([what, { use, sizes }]) => [what, use, sizes.concat({ "a phone held upright": [[320, 568]], "a phone on its side": [[568, 320]] }[what] || [])]);
for (const [what, use, sizes] of LABELLED) {
  test.describe(`${what}, an offer's label`, () => {
    test.use({ viewport: { width: 1280, height: 789 }, ...use });

    test(`Offer stands over the face it names on ${what}, with the first steps' pill up and gone`, async ({ page, app }) => {
      await holdOffers(page, app);
      await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
      await app.openOnPerform("Glass Pad");
      await landOffer(page, app, "Choirboy");
      await app.engine((timeout) => expect(page.locator(".pf-offer > .pf-face :is(canvas, img)").first(), "the offer's face").toBeVisible({ timeout }), { ms: 60_000 });
      for (const [pill, away] of [["up", async () => {}], ["gone", () => page.getByRole("button", { name: "Stop showing these" }).click()]]) {
        await away();
        for (const [width, height] of sizes) {
          await page.setViewportSize({ width, height });
          await expect(async () => {
            const { aside, over } = await page.evaluate(LABEL_FROM_FACE);
            expect(aside, "to one side of its face").toBeLessThanOrEqual(2);
            expect(over, "clear over its face").toBeGreaterThanOrEqual(3);
          }, `${width} × ${height}, the pill ${pill}`).toPass({ timeout: 10_000 });
        }
      }
    });
  });
}

test.describe("an aimed offer's label on a phone", () => {
  test.use({ viewport: { width: 1280, height: 800 }, ...PHONE });

  test("an aimed offer's label is one line, clear of your sound's face, and read whole where a narrow column shows the aim alone", async ({ page, app }) => {
    await holdOffers(page, app);
    await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
    await app.openOnPerform("Glass Pad");
    await landOffer(page, app, "Choirboy", { aim: { k: 4, sign: 1, word: "grittier" }, moved: 1.8 });
    await expect(page.locator(".pf-offer-label")).toHaveText("Offer · grittier");
    for (const [width, height, lead] of [[402, 725, "static"], [375, 547, "static"], [360, 640, "absolute"], [320, 568, "absolute"], [874, 330, "static"], [667, 331, "absolute"]]) {
      await page.setViewportSize({ width, height });
      await expect(page.locator(".pf-offer-lead"), `its first word at ${width} × ${height}`).toHaveCSS("position", lead);
      await expect.poll(() => page.evaluate(AIMED_LABELS), `an aimed offer's label at ${width} × ${height}`).toEqual([]);
    }
  });
});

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

    test(`B says what a module became, not its first word alone, once the guide pill has gone, at ${width} × ${height}`, { tag: "@slow" }, async ({ page, app }) => {
      await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
      await openOnPerform(page, app, "Glass Pad", true);
      const OFFER_MS = await app.offerBudget({ waits: 1 });
      await page.locator("#guide").getByRole("button", { name: "Stop showing these" }).tap();
      await expect(page.locator("#guide")).toBeHidden();
      await pressMain(page);
      await expect(page.locator(".pf-offer")).toHaveClass(/\bready\b/, { timeout: OFFER_MS });
      await expect.poll(() => page.evaluate(CHANGE_CUT), "what is wrong with B's line").toEqual([]);
    });

    test(`the controls' names are whole and apart, at ${width} × ${height}`, async ({ page, app }) => {
      await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
      await asShipped(app);
      await openOnPerform(page, app, "Glass Pad", true);
      expect(await page.evaluate(NAMES_MEET), "the controls' names that touch or leave the column").toEqual([]);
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

    test(`the well keeps a face to read, and a short phone keeps what to do on screen, at ${width} × ${height}`, async ({ page, app }) => {
      await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
      await openOnPerform(page, app, "Glass Pad", true);
      await expect.poll(() => page.evaluate(WELL, at), "what is wrong with the well or the words").toEqual([]);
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

  test("under the hood no bar moves while a control turns, whatever its values say", async ({ page, app }) => {
    await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
    await asShipped(app);
    await app.openOnPerform("Two Minds");
    await more(page, "How it works");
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

  test("under the hood every value and name is whole, and two LFOs say which is which", async ({ page, app }) => {
    await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
    await asShipped(app);
    await app.openOnPerform("Two Minds");
    await more(page, "How it works");
    await expect(page.locator(".pf-hood-name", { hasText: /^lfo 1 rate$/ })).toHaveCount(1);
    await expect(page.locator(".pf-hood-name", { hasText: /^lfo 2 rate$/ })).toHaveCount(1);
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
    await app.engine((timeout) => expect(page.locator(".pf-status")).toContainText("0 of 6 controls reach", { timeout }), { ms: 60_000 });
    await more(page, "How it works");
    await expect(page.locator(".pf-hood-h")).toContainText("under the hood");
    await expect(page.locator(".pf-hood-none")).toHaveText("None of the controls turns a knob on this sound.");
    await expect(page.locator(".pf-hood-row")).toHaveCount(0);
  });
});
