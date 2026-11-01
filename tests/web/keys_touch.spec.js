// The keys under a finger (#518, #533).
//
// What this claims:
//
// - On a touch tablet (820 × 1180 held upright, 1180 × 820 on its side) the
//   keybed gives a finger its keys: each white key at least 44 px wide and
//   each black one at least 28, with as many octaves as fit at that size
//   (two at 820 px, three at 1180 px), the keybed the screen's width under
//   a line holding the octave and the cluster. The octave's buttons, VOL
//   and KEYS ⋯ are on the screen, each a finger tall. SPAN offers only the
//   spans that fit and reads the one shown. Turned, the keybed is built
//   again for the new width, and turned back, again. (The bar drew 15 keys
//   of 18 px at 820 px, and of 38 at 1180, between the octave and the
//   cluster.) With a span chosen under the most that fits, a turn keeps it
//   and SPAN offers again what fits the new width: three octaves on its
//   side, not on its foot (it kept what it offered at the old width).
// - On a phone held upright (390 × 844, 375 × 667, 360 × 640) the keybed is
//   one octave, eight white keys, each a finger wide (43 px at 360 inside
//   the drawer's margins; the keybed runs edge to edge now), SPAN offers
//   that octave alone once the drawer is up (it offered all four, the
//   drawer's width unknown at boot), and KEYS ⋯ rises from the keys' drawer
//   (an animation, `keys-rise`, as it opens) and stands on it:
//   the drawer's width, its bottom edge on the drawer's top edge (it
//   floated mid-screen over the dials, 225 px wide). HOLD, UNI, ARP and
//   SYNC share one row and fill it (SYNC had a row to itself). MIDI is a
//   button that says its state, drawn as one (it read as a lone word in
//   body text). Every control in it is at least 44 px tall, the arp's
//   settings too (GLIDE's fader was 26 px). With the arp's settings
//   showing, a row more (a control and the gap above it) still fits
//   between the sheet's top and the menu bar.
// - On a phone on its side (844 × 390) the drawer keeps one row of one
//   octave, eight white keys, and a white key is at least 44 px wide, the
//   arp's chip up too (it was 37). SPAN offers that octave alone.
// - ⇕ TALL's toast points to SPAN ("Narrow the keys with the octave
//   selector beside it") where SPAN has a choice, on the tablet, and not on
//   a phone, where it offers one octave alone.
//
// What it does not claim: a white key's 44 px on a phone narrower than an
// octave of them (under 354 px held upright, under 844 px on its side), where
// the keybed's one octave is drawn at the width there is.
const { test, expect, openKeys } = require("./fixtures");

/** The keybed as drawn: how many white keys, the narrowest white and
 *  black key, its box, and the lowest edge of the controls over it. */
const KEYBED = () => {
  const piano = document.getElementById("piano");
  const width = (els) => els.map((e) => e.getBoundingClientRect().width);
  const whites = width([...piano.querySelectorAll(".pkey")]);
  const blacks = width([...piano.querySelectorAll(".bkey")]);
  const box = piano.getBoundingClientRect();
  const over = ["oct-down", "oct-up", "vol", "keys-btn"].map((id) => document.getElementById(id).getBoundingClientRect().bottom);
  return {
    whites: whites.length,
    narrowestWhite: Math.min(...whites),
    narrowestBlack: Math.min(...blacks),
    left: box.left,
    right: box.right,
    top: box.top,
    controlsEnd: Math.max(...over),
    screen: window.innerWidth,
  };
};

/** The keybed once the page has drawn two frames: a keybed built while the
 *  keys' drawer was away (with no width to fit) is built again for its
 *  width in the frame that shows it, before that frame is painted (its
 *  ResizeObserver), which a read in the same task as the press precedes. */
async function keybedDrawn(page) {
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  return page.evaluate(KEYBED);
}

/** KEYS ⋯ as drawn, once it has risen: its box, the drawer's, the menu
 *  bar's foot, HOLD to SYNC, MIDI, and every control shown in it. */
const SHEET = () => {
  const pop = document.getElementById("keys-pop");
  const box = (el) => el.getBoundingClientRect();
  const p = box(pop);
  const bar = box(document.getElementById("keybar"));
  const modes = ["hold-btn", "uni-btn", "arp-btn", "sync-btn"].map((id) => box(document.getElementById(id)));
  const midi = pop.querySelector("#midi-ind");
  const ms = midi ? getComputedStyle(midi) : null;
  const shown = [...pop.querySelectorAll("button, select, input, label.perf-glide")].filter((e) => e.getClientRects().length && !e.closest(".hidden, #arp-ctl:not(.open)"));
  return {
    pop: { left: p.left, right: p.right, top: p.top, bottom: p.bottom },
    bar: { left: bar.left, right: bar.right, top: bar.top },
    menubar: box(document.querySelector(".menubar")).bottom,
    modeTops: modes.map((r) => Math.round(r.top)),
    modesSpan: { left: modes[0].left - p.left, right: p.right - modes[3].right },
    padding: parseFloat(getComputedStyle(pop).paddingLeft),
    midi: midi && { tag: midi.tagName, text: midi.textContent.trim(), border: ms.borderTopColor, background: ms.backgroundImage },
    short: shown.filter((e) => e.getBoundingClientRect().height < 44).map((e) => `${e.id || e.className} ${Math.round(e.getBoundingClientRect().height)} px`),
    arpShown: document.getElementById("arp-ctl").classList.contains("open"),
  };
};

/** What SPAN offers: each span, and "not offered" where it is disabled. */
const SPAN_OFFERS = () => [...document.querySelectorAll("#key-span option")].map((o) => `${o.value}${o.disabled ? " not offered" : ""}`);
const ONE_OCTAVE = ["12", "24 not offered", "36 not offered", "48 not offered"];

/** Open KEYS ⋯ and wait for it to stand still: its rise played out. */
async function sheetUp(page) {
  await openKeys(page);
  await expect.poll(() => page.locator("#keys-pop").evaluate((el) => el.getAnimations().length), "KEYS ⋯ has risen").toBe(0);
  return page.evaluate(SHEET);
}

test.describe("a touch tablet", () => {
  test.use({ hasTouch: true, viewport: { width: 820, height: 1180 } });

  test("a tablet's keybed gives a finger keys at least 44 px wide, as many octaves as fit, the screen's width under the octave and the cluster", async ({ page, app }) => {
    await app.boot();
    const k = await page.evaluate(KEYBED);
    // Two octaves (15 keys); three would be 22 keys, 968 px at 44.
    expect(k.whites, "white keys: two octaves").toBe(15);
    expect(k.narrowestWhite, "the narrowest white key").toBeGreaterThanOrEqual(44);
    expect(k.narrowestBlack, "the narrowest black key").toBeGreaterThanOrEqual(28);
    // The screen's width, but for the bar's margins, under the controls.
    expect(k.right - k.left, "the keybed's width").toBeGreaterThan(k.screen - 2 * 24);
    expect(k.top, "the keybed under the octave and the cluster").toBeGreaterThanOrEqual(k.controlsEnd);
    // The octave, VOL and KEYS ⋯ in reach, each a finger tall.
    for (const id of ["oct-down", "oct-up", "vol", "keys-btn"]) {
      const c = page.locator(`#${id}`);
      await expect(c, `${id} on the screen`).toBeInViewport({ ratio: 1 });
      expect((await c.boundingBox()).height, `${id}'s height`).toBeGreaterThanOrEqual(44);
    }
    // SPAN offers what fits and says what is shown.
    await openKeys(page);
    await expect(page.locator("#key-span")).toHaveValue("24");
    expect(await page.evaluate(SPAN_OFFERS)).toEqual(["12", "24", "36 not offered", "48 not offered"]);
    // ⇕ TALL points to SPAN, which has a choice here. (Its toast waits its
    // turn behind boot's, which stay 4.2 s each.)
    const since = await app.toastMark();
    await page.locator("#bigkeys-btn").tap();
    await app.toast(/^Tall keybed\. Narrow the keys with the octave selector beside it\.$/, { since, timeout: 20_000 });
  });

  test("turned on its side the tablet's keybed shows three octaves, and turned back two, each key a finger wide", async ({ page, app }) => {
    await app.boot();
    await expect.poll(() => page.evaluate(KEYBED).then((k) => k.whites)).toBe(15);
    await page.setViewportSize({ width: 1180, height: 820 });
    await expect.poll(() => page.evaluate(KEYBED).then((k) => k.whites), "white keys at 1180 px: three octaves").toBe(22);
    const wide = await page.evaluate(KEYBED);
    expect(wide.narrowestWhite).toBeGreaterThanOrEqual(44);
    expect(wide.narrowestBlack).toBeGreaterThanOrEqual(28);
    await page.setViewportSize({ width: 820, height: 1180 });
    await expect.poll(() => page.evaluate(KEYBED).then((k) => k.whites), "white keys at 820 px again").toBe(15);
    expect((await page.evaluate(KEYBED)).narrowestWhite).toBeGreaterThanOrEqual(44);
  });

  test("with two octaves chosen, a turn keeps them and SPAN offers what fits the new width, three octaves on its side and two on its foot", async ({ page, app }) => {
    await app.boot();
    await openKeys(page);
    await page.locator("#key-span").selectOption("24");
    await expect(page.locator("#key-span")).toHaveValue("24");
    // Two octaves fit either way up, so neither turn builds the keybed
    // again: SPAN is said anew for the width all the same.
    await page.setViewportSize({ width: 1180, height: 820 });
    await expect.poll(() => page.evaluate(SPAN_OFFERS), "SPAN's offers on its side").toEqual(["12", "24", "36", "48 not offered"]);
    await expect(page.locator("#key-span")).toHaveValue("24");
    expect((await keybedDrawn(page)).whites, "two octaves kept on its side").toBe(15);
    await page.setViewportSize({ width: 820, height: 1180 });
    await expect.poll(() => page.evaluate(SPAN_OFFERS), "SPAN's offers on its foot").toEqual(["12", "24", "36 not offered", "48 not offered"]);
    await expect(page.locator("#key-span")).toHaveValue("24");
    expect((await keybedDrawn(page)).whites, "two octaves on its foot").toBe(15);
  });
});

for (const [width, height] of [[390, 844], [375, 667], [360, 640]]) {
  test.describe(`a phone held upright, ${width} × ${height}`, () => {
    test.use({ hasTouch: true, isMobile: true, viewport: { width, height } });

    test(`KEYS ⋯ rises from the keys' drawer at ${width} × ${height}, its rows full, MIDI a button, every control a finger tall`, async ({ page, app }) => {
      await app.boot();
      await page.locator("#keys-toggle").tap();
      await expect(page.locator("#keybar")).toBeVisible();
      const k = await keybedDrawn(page);
      expect(k.whites, "white keys: one octave").toBe(8);
      expect(k.narrowestWhite, "the narrowest white key").toBeGreaterThanOrEqual(44);
      // It rises as it opens: the press, and its animation read in its task.
      const rising = await page.evaluate(() => {
        document.getElementById("keys-btn").click();
        return document.getElementById("keys-pop").getAnimations().map((a) => a.animationName);
      });
      expect(rising, "KEYS ⋯ rises as it opens").toEqual(["keys-rise"]);
      const s = await sheetUp(page);
      // It stands on the drawer, the drawer's width.
      expect(Math.abs(s.pop.left - s.bar.left), "its left edge on the drawer's").toBeLessThanOrEqual(1);
      expect(Math.abs(s.pop.right - s.bar.right), "its right edge on the drawer's").toBeLessThanOrEqual(1);
      expect(Math.abs(s.pop.bottom - s.bar.top), "its foot on the drawer's top edge").toBeLessThanOrEqual(1);
      // HOLD, UNI, ARP and SYNC: one row, filling it.
      expect(new Set(s.modeTops).size, `HOLD to SYNC on one row: ${s.modeTops}`).toBe(1);
      expect(s.modesSpan.left, "HOLD at the row's start").toBeLessThanOrEqual(s.padding + 1);
      expect(s.modesSpan.right, "SYNC at the row's end").toBeLessThanOrEqual(s.padding + 1);
      // MIDI: a button saying its state, drawn as one.
      expect(s.midi?.tag).toBe("BUTTON");
      expect(s.midi.text).toMatch(/^midi [?·●○]/);
      expect(s.midi.border, "MIDI's border is drawn").not.toBe("rgba(0, 0, 0, 0)");
      expect(s.midi.background, "MIDI wears a button's plate").not.toBe("none");
      expect(s.short, "what in KEYS ⋯ is under 44 px tall").toEqual([]);
      // SPAN offers what fits the drawer's width, one octave, and says it.
      expect(await page.evaluate(SPAN_OFFERS), "SPAN's offers").toEqual(ONE_OCTAVE);
      await expect(page.locator("#key-span")).toHaveValue("12");
      // With the arp's settings showing, every one a finger tall, and a row
      // more fits between the sheet and the menu bar.
      await page.locator("#arp-btn").tap();
      await expect(page.locator("#arp-ctl")).toBeVisible();
      const arp = await page.evaluate(SHEET);
      expect(arp.arpShown).toBe(true);
      expect(arp.short, "what in KEYS ⋯ is under 44 px tall, the arp's settings showing").toEqual([]);
      expect(arp.pop.top - arp.menubar, "room over KEYS ⋯ for a row more").toBeGreaterThanOrEqual(44 + 8);
    });
  });
}

test.describe("⇕ TALL on a phone held upright, 390 × 844", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("on a phone ⇕ TALL's toast says the keybed is tall and points to no octave selector, SPAN offering one octave alone", async ({ page, app }) => {
    await app.boot();
    await page.locator("#keys-toggle").tap();
    await openKeys(page);
    expect(await page.evaluate(SPAN_OFFERS), "SPAN's offers").toEqual(ONE_OCTAVE);
    const since = await app.toastMark();
    await page.locator("#bigkeys-btn").tap();
    // Its toast waits its turn behind boot's, which stay 4.2 s each.
    await app.toast(/^Tall keybed\.$/, { since, timeout: 20_000 });
  });
});

test.describe("a phone on its side, 844 × 390", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 844, height: 390 } });

  test("on its side the keys' drawer keeps one row and a white key is a finger wide, the arp's chip up too", async ({ page, app }) => {
    await app.boot();
    await page.locator("#keys-toggle").tap();
    await expect(page.locator("#keybar")).toBeVisible();
    const k = await keybedDrawn(page);
    expect(k.whites, "white keys: one octave").toBe(8);
    expect(k.narrowestWhite, "the narrowest white key").toBeGreaterThanOrEqual(44);
    expect(k.narrowestBlack, "the narrowest black key").toBeGreaterThanOrEqual(28);
    // One row: the keybed beside the octave, not under it.
    expect(k.top, "the keybed beside the controls").toBeLessThan(k.controlsEnd);
    await openKeys(page);
    expect(await page.evaluate(SPAN_OFFERS), "SPAN's offers").toEqual(ONE_OCTAVE);
    await expect(page.locator("#key-span")).toHaveValue("12");
    await page.locator("#arp-btn").tap();
    await expect(page.locator("#arp-chip")).toBeVisible();
    const chip = await keybedDrawn(page);
    expect(chip.whites, "white keys, the arp's chip up").toBe(8);
    expect(chip.narrowestWhite, "the narrowest white key, the arp's chip up").toBeGreaterThanOrEqual(44);
    const s = await sheetUp(page);
    expect(s.pop.top, "KEYS ⋯ under the menu bar").toBeGreaterThanOrEqual(s.menubar);
    expect(s.short, "what in KEYS ⋯ is under 44 px tall").toEqual([]);
  });
});
