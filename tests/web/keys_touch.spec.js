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
//   of 17 px at 820 px, and of 37 at 1180, between the octave and the
//   cluster.) With a span chosen under the most that fits, a turn keeps it
//   and SPAN offers again what fits the new width: three octaves on its
//   side, not on its foot.
// - A finger holding a key while the tablet is turned keeps its keybed: the
//   key it is on stays, down, with every other, and the keybed is built for
//   the new width when the finger lifts. (A held finger is Chromium's, over
//   CDP.)
// - On a phone held upright (390 × 844, 375 × 667, 360 × 640) the keybed is
//   one octave, eight white keys, each a finger wide (42 px at 360 inside
//   the drawer's margins; the keybed runs edge to edge now), SPAN offers
//   that octave alone once the drawer is up (it offered all four, whatever
//   fitted), and KEYS ⋯ rises from the keys' drawer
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
//   octave, eight white keys, and a white key is at least 44 px wide. SPAN
//   offers that octave alone.
// - On a phone on its side what stands beside the keys takes nothing from
//   them, whatever it says: with ARP on at 1/8 and 1/16 and 300 BPM, and
//   with SYNC on alone, the keybed's width, how many keys it draws and the
//   drawer's height are what they were with both off. So at 844 × 390 with
//   a 47 px notch and at 852 × 393 with 59 an octave of 44 px keys, at
//   812 × 375 with 50 C to B at 44, and at 844 × 390 and 740 × 360 with no
//   notch an octave. (The arp's chip stood in the row and took 123 px of the
//   keys at 1/8 and 131 at 1/16. An octave was drawn in what was left: 9, 7
//   and 4 px a key at 1/8 on the three with a notch, 21 at 844 × 390 with
//   none, where it was 36 with ARP off, and no width at all at 667 × 375.)
//   KEYS ⋯, lit, says what the chip says there, a finger's size, and a tap
//   on it opens the settings. The notch is Chromium's (CDP), and the app's
//   padding is read to prove it took.
// - What MIDI says there stays in its button, clear of REC beside it, with
//   one device and with two ("midi ●2").
// - The widths the guide states are where the keybed changes: on its side,
//   an octave at 721 px and C to B at 720, C to B at 44 px a key at 676 and
//   narrower at 675, with two MIDI devices connected.
// - A finger reaches C8 on a phone that shows C to B (320 × 568): the
//   octave's up arrow goes to C8, the lowest key, and a tap on it plays 108.
//   (C7's C to B ends on B7.) Turned to where an octave fits, C7 to C8, and
//   the arrow stops there. Left at C8 on a phone on its side (667 × 375),
//   the keys come back at C8 after a reload, where the drawer is away and
//   the keybed's width not known yet; and opened again with the phone
//   upright (375 × 667), where an octave fits, they are C7 to C8, the label
//   says C7, and one press of the down arrow moves them an octave.
// - In a short window with a mouse (844 × 390) the volume keeps its dB
//   readout, REC its word and the arp its chip, all on the screen: the row
//   is shortened for a finger, and for a mouse only at 700 px and under.
// - ⇕ TALL's toast points to SPAN ("Narrow the keys with the octave
//   selector beside it") where SPAN has a choice, on the tablet, and not on
//   a phone, where it offers one octave alone.
// - ⇕ TALL makes the keybed taller and keeps as many keys, each still a
//   finger wide, where an octave has least room to spare: a phone 360 px
//   wide held upright (8 keys) and a tablet 1024 px wide on its side (three
//   octaves, 22 keys, with 1 px over). (A mouse's tall keybed draws the
//   line between its keys 2 px wide, which the fit does not pay for: the
//   last key would come to 43.25 px at 360 and 43.1 at 1024.)
// - On a phone too narrow for an octave of 44 px keys (under 359 px held
//   upright; on its side under 721 px) the keybed draws C to B: the top C dropped, which is
//   the next octave's C, so every pitch class keeps a key. At 320 × 568 and
//   340 × 720 each of its keys is a finger wide, and an octave would not
//   be. It never draws fewer: where C to B's seven keys don't fit at 44 px
//   (667 × 375 and 568 × 320) they are drawn as wide as the keybed lets
//   them (42.7 and 28.6 px, in Chromium), and every pitch class is still
//   drawn. A black key is 28 px wide or more, but where a white key is
//   under 25.5 px (a window 500 × 320) 110% of a white one, and two black
//   keys side by side never overlap (a 28 px black key over a narrow white
//   one would cover its neighbour, so a tap could play the wrong one). The
//   octave's label names the lowest key,
//   X and Z move it as they move an octave (up, the C it dropped is the
//   lowest key), SPAN's one option reads the notes shown ("C–B"), and the
//   dropped C still plays from the computer's K and from MIDI, and a finger
//   on the B plays B (each note counted by its pitch). (An octave was drawn
//   there at the width there was: 37 px a key at 320, 39 at 340, 14 at 667
//   and 2 at 568.)
// - On a phone on its side (844 × 390) ⇕ TALL changes no height (a taller
//   drawer would cover PERFORM's pads), and its title, its command in ⌘K's
//   list and its toast, turned on and turned off, say why in one line:
//   "Taller keys need a taller screen" (they said "Taller keybed…" and
//   "Tall keybed…"). Its choice is kept: turned upright, the keybed is
//   tall (not in Playwright's WebKit, which keeps a page's layout when it is
//   resized).
// - On a phone on its side (667 × 375), ⌘K's hint for SPAN says nothing
//   while the keys' drawer is away (what it will show is a guess until it
//   has a width), and with the drawer up reads "C–B".
//
// It runs in Chromium and in Firefox (AURACLE_BROWSER=firefox), where a
// touch screen without Playwright's mobile mode, which Firefox refuses, is
// enough for `pointer: coarse`.
const { test, expect, openKeys, commandRow } = require("./fixtures");
const { recordNotes, notesPlayed } = require("./keys_page");

/** A phone's screen: a touch screen, in Chromium's mobile mode too. */
const phone = (width, height) => ({ hasTouch: true, viewport: { width, height }, isMobile: async ({ browserName }, use) => use(browserName !== "firefox") });

/** The keybed as drawn: how many white keys, the narrowest white and
 *  black key, its box, and the lowest edge of the controls over it. */
const KEYBED = () => {
  const piano = document.getElementById("piano");
  const width = (els) => els.map((e) => e.getBoundingClientRect().width);
  const whites = width([...piano.querySelectorAll(".pkey")]);
  const blacks = width([...piano.querySelectorAll(".bkey")]);
  // How far a black key runs over the next one to its right (under 0, the
  // gap between them).
  const bk = [...piano.querySelectorAll(".bkey")].map((e) => e.getBoundingClientRect()).sort((a, b) => a.left - b.left);
  const blackOverlap = Math.max(-Infinity, ...bk.slice(1).map((r, i) => bk[i].right - r.left));
  const box = piano.getBoundingClientRect();
  const over = ["oct-down", "oct-up", "vol", "keys-btn"].map((id) => document.getElementById(id).getBoundingClientRect().bottom);
  return {
    whites: whites.length,
    narrowestWhite: Math.min(...whites),
    narrowestBlack: Math.min(...blacks),
    blackOverlap,
    left: box.left,
    right: box.right,
    top: box.top,
    height: box.height,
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
    // From one octave, so that choosing two is a change: held upright the
    // tablet shows two before anything is chosen.
    await page.locator("#key-span").selectOption("12");
    await expect(page.locator("#piano .pkey")).toHaveCount(8);
    await page.locator("#key-span").selectOption("24");
    await expect(page.locator("#piano .pkey")).toHaveCount(15);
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

test.describe("a key held while a touch tablet is turned", () => {
  test.use({ hasTouch: true, viewport: { width: 1180, height: 820 } });

  test("a key held under a finger while the tablet is turned stays under it, and the keybed is built for the new width when it lifts", async ({ page, app, browserName }) => {
    // eslint-disable-next-line playwright/no-skipped-test -- a browser that cannot make the gesture, not a test turned off
    test.skip(browserName !== "chromium", "a held finger is the browser's own touch (CDP, Chromium)");
    await app.boot();
    const whites = page.locator("#piano .pkey");
    await expect(whites).toHaveCount(22);
    const c4 = await page.locator('#piano [data-note="60"]').elementHandle();
    const box = await c4.boundingBox();
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height * 0.85 }] });
    const held = () => c4.evaluate((el) => ({ there: el.isConnected, down: el.classList.contains("down") }));
    await expect.poll(held, "C4 under the finger").toEqual({ there: true, down: true });
    await page.setViewportSize({ width: 820, height: 1180 });
    // The turn is in (its three octaves squeezed into the new width), and
    // two frames later the keybed is still the one under the finger.
    await expect.poll(() => page.evaluate(KEYBED).then((k) => k.narrowestWhite), "a white key, the tablet turned").toBeLessThan(44);
    await keybedDrawn(page);
    expect(await held(), "C4 still under the finger, the tablet turned").toEqual({ there: true, down: true });
    await expect(whites, "white keys while the finger is down").toHaveCount(22);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect(whites, "white keys once it lifts: two octaves").toHaveCount(15);
    expect((await keybedDrawn(page)).narrowestWhite, "the narrowest white key").toBeGreaterThanOrEqual(44);
    await expect(page.locator("#piano .down"), "keys down once it lifts").toHaveCount(0);
  });
});

for (const [width, height] of [[390, 844], [375, 667], [360, 640]]) {
  test.describe(`a phone held upright, ${width} × ${height}`, () => {
    test.use(phone(width, height));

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
  test.use(phone(390, 844));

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

/** The keys in sight: on a phone, brought up from the bar (a drawer); on a
 *  tablet they always are. */
async function keysUp(page, drawer) {
  if (!drawer) return;
  await page.locator("#keys-toggle").tap();
  await expect(page.locator("#keybar")).toBeVisible();
}

for (const [width, height, whites, what, drawer] of [[360, 640, 8, "a phone held upright", true], [1024, 768, 22, "a tablet on its side", false]]) {
  test.describe(`⇕ TALL on ${what}, ${width} × ${height}`, () => {
    test.use(drawer ? phone(width, height) : { hasTouch: true, viewport: { width, height } });

    test(`on ${what} ${width} px wide ⇕ TALL makes the keys taller and keeps as many, each a finger wide`, async ({ page, app }) => {
      await app.boot();
      await keysUp(page, drawer);
      const before = await keybedDrawn(page);
      expect(before.whites, "white keys").toBe(whites);
      expect(before.narrowestWhite, "the narrowest white key").toBeGreaterThanOrEqual(44);
      await openKeys(page);
      await page.locator("#bigkeys-btn").tap();
      await expect(page.locator(".app")).toHaveClass(/\bbigkeys\b/);
      await expect.poll(() => page.evaluate(KEYBED).then((k) => k.height), "the keybed taller").toBeGreaterThan(before.height);
      const tall = await keybedDrawn(page);
      expect(tall.whites, "white keys, tall").toBe(whites);
      expect(tall.narrowestWhite, "the narrowest white key, tall").toBeGreaterThanOrEqual(44);
      expect(tall.narrowestBlack, "the narrowest black key, tall").toBeGreaterThanOrEqual(28);
    });
  });
}

test.describe("a phone on its side, 844 × 390", () => {
  test.use(phone(844, 390));

  test("on its side the keys' drawer keeps one row and a white key is a finger wide, KEYS ⋯ standing under the menu bar with the arp's settings", async ({ page, app }) => {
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
    await expect(page.locator("#arp-ctl")).toBeVisible();
    const s = await sheetUp(page);
    expect(s.pop.top, "KEYS ⋯ under the menu bar").toBeGreaterThanOrEqual(s.menubar);
    expect(s.short, "what in KEYS ⋯ is under 44 px tall").toEqual([]);
  });
});

// MIDI devices, stood in for by replacing navigator.requestMIDIAccess
// before the app runs, the spec playing notes on the first.
const fakeMidi = (devices = 1) => `(() => {
  const all = Array.from({ length: ${devices} }, (_, i) => ({ id: "kt" + i, name: "Test keys " + i, manufacturer: "", state: "connected", onmidimessage: null }));
  const input = all[0];
  const access = { inputs: new Map(all.map((d) => [d.id, d])), outputs: new Map(), onstatechange: null, sysexEnabled: false };
  Object.defineProperty(navigator, "requestMIDIAccess", { configurable: true, value: () => Promise.resolve(access) });
  window.__midiNote = (n) => {
    const send = (data) => input.onmidimessage && input.onmidimessage({ data: new Uint8Array(data), timeStamp: performance.now() });
    send([0x90, n, 100]);
    send([0x80, n, 0]);
  };
})();`;

/** The keybed's notes as drawn, lowest first, and what says where it is:
 *  the octave's label and the lowest key's own. */
const DRAWN = () => {
  const piano = document.getElementById("piano");
  const keys = [...piano.querySelectorAll("[data-note]")];
  return {
    notes: keys.map((k) => Number(k.dataset.note)).sort((a, b) => a - b),
    inside: piano.clientWidth,
    octave: document.getElementById("oct-label").textContent,
    lowest: piano.querySelector(".pkey .hint b")?.textContent ?? null,
  };
};

/** What the keybed shows, by its white keys: the semitones from its C,
 *  and what SPAN reads for it. */
const SHOWS = {
  8: { span: 12, reads: "1 oct" },
  7: { span: 11, reads: "C–B" },
};
const from = (lo, span) => Array.from({ length: span + 1 }, (_, i) => lo + i);

/** The keybed holds `whites` white keys from `lo`, an octave or C to B,
 *  with every pitch class on a key, and SPAN (in KEYS ⋯, open) reads it as
 *  its one option. `finger`: each white key at least 44 px wide, and no
 *  more keys than fit; else C to B where even its seven don't fit at
 *  44 px, each as wide as the keybed lets it. */
async function holds(page, { whites, finger }, lo, what) {
  const name = `C${lo / 12 - 1}`;
  const { span, reads } = SHOWS[whites];
  // The shift landed, and the keybed was built again for it.
  await expect(page.locator("#oct-label"), `the octave's label ${what}`).toHaveText(name);
  await expect.poll(() => page.evaluate(DRAWN).then((d) => d.notes), `the notes drawn ${what}`).toEqual(from(lo, span));
  const k = await keybedDrawn(page);
  const d = await page.evaluate(DRAWN);
  expect(k.whites, `white keys ${what}`).toBe(whites);
  // From its C, never fewer than C to B: every note from the C up to B
  // (and its top C where an octave fits), so a finger has every pitch class.
  expect(d.notes, `the notes drawn ${what}`).toEqual(from(lo, span));
  expect(new Set(d.notes.map((n) => n % 12)).size, `pitch classes with a key ${what}`).toBe(12);
  expect(d.octave, `the octave's label ${what}`).toBe(name);
  expect(d.lowest, `the lowest key's label ${what}`).toBe(name);
  // A black key 28 px wide, or 110% of a white key under 25.5 px, and none
  // running over the next.
  expect(k.narrowestBlack, `the narrowest black key ${what}`).toBeGreaterThanOrEqual(Math.min(28, 1.1 * k.narrowestWhite) - 0.5);
  expect(k.blackOverlap, `a black key over the next ${what}`).toBeLessThanOrEqual(0);
  // A white key's width at an octave and at C to B, the 1 px lines between
  // the keys paid for.
  const octaveKey = (d.inside - 7) / 8;
  const partKey = (d.inside - 6) / 7;
  if (finger) {
    expect(k.narrowestWhite, `the narrowest white key ${what}`).toBeGreaterThanOrEqual(44);
    if (whites === 7) expect(octaveKey, `a key of an octave ${what}`).toBeLessThan(44);
  } else {
    expect(partKey, `a key of C to B ${what}`).toBeLessThan(44);
    expect(k.narrowestWhite, `the narrowest white key ${what}, as wide as the keybed lets it`).toBeGreaterThanOrEqual(partKey - 0.5);
  }
  expect(await page.evaluate(SPAN_OFFERS), `SPAN's offers ${what}`).toEqual(["12", "24 not offered", "36 not offered", "48 not offered"]);
  await expect(page.locator("#key-span"), `SPAN ${what}`).toHaveValue("12");
  expect(await page.locator("#key-span").evaluate((s) => s.selectedOptions[0].textContent), `what SPAN reads ${what}`).toBe(reads);
}

const SEVEN = { whites: 7, finger: true };
const SEVEN_NARROW = { whites: 7, finger: false };
// Each with what says ARP is on there: held upright its chip, over the
// keys; on its side KEYS ⋯ itself, beside them.
for (const [width, height, keys, says] of [
  [320, 568, SEVEN, "#arp-chip"],
  [340, 720, SEVEN, "#arp-chip"],
  [667, 375, SEVEN_NARROW, "#keys-say"],
  [568, 320, SEVEN_NARROW, "#keys-say"],
]) {
  test.describe(`a phone too narrow for an octave of 44 px keys, ${width} × ${height}`, () => {
    test.use(phone(width, height));

    test(`at ${width} × ${height} the keybed draws C to B where an octave of finger-wide keys doesn't fit, never fewer, SPAN and the octave saying so, and the C it drops still plays`, async ({ page, app }) => {
      await page.addInitScript(fakeMidi());
      await app.boot();
      await page.locator("#keys-toggle").tap();
      await expect(page.locator("#keybar")).toBeVisible();
      await openKeys(page);
      await holds(page, keys, 60, "at rest");
      // X and Z move it an octave, as they move a whole one: up, the C it
      // dropped is the lowest key.
      await page.locator("#oct-up").tap();
      await holds(page, keys, 72, "an octave up");
      await page.locator("#oct-down").tap();
      await holds(page, keys, 60, "back down");
      // ARP on, the bar saying so, the keys are as they were.
      const { inside } = await page.evaluate(DRAWN);
      await page.locator("#arp-btn").tap();
      await expect(page.locator(says)).toBeVisible();
      await holds(page, keys, 60, "with ARP on");
      expect((await page.evaluate(DRAWN)).inside, "the keybed's width with ARP on").toBe(inside);
      // The C dropped from the top still plays, from the computer's K and
      // from MIDI, and a finger plays the B.
      await expect(page.locator("#midi-ind")).toContainText("●");
      // The voice itself, not only the audio context: `recordNotes` listens
      // on it, and a note before it is up is played by none.
      await app.liveUp();
      await app.audioState("running");
      await recordNotes(page);
      const played = () => notesPlayed(page);
      await page.keyboard.press("k");
      await expect.poll(played, "K plays the C above the keys").toEqual([72]);
      await page.evaluate(() => window.__midiNote(72));
      await expect.poll(played, "MIDI plays the C above the keys").toEqual([72, 72]);
      const b = page.locator('#piano [data-note="71"]');
      const box = await b.boundingBox();
      await b.tap({ position: { x: box.width / 2, y: box.height * 0.85 } });
      await expect.poll(played, "a finger on the B").toEqual([72, 72, 71]);
    });
  });
}

/** A phone's notch: `px` each side of the screen, as it is on its side, and
 *  the home indicator's 21 under it (CDP, so Chromium only). What the app
 *  pads itself by says it took. */
async function notch(page, px) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { left: px, right: px, top: 0, bottom: 21 } });
  await expect(page.locator(".app")).toHaveCSS("padding-left", `${px}px`);
  await expect(page.locator(".app")).toHaveCSS("padding-right", `${px}px`);
}

/** The keys' row on a phone on its side, once drawn: the keybed's width,
 *  its keys and the drawer's height, which nothing beside them may
 *  change. */
async function sideRow(page) {
  await keybedDrawn(page);
  return page.evaluate(() => {
    const box = (el) => el.getBoundingClientRect();
    const piano = document.getElementById("piano");
    const keys = [...piano.querySelectorAll(".pkey")];
    return { inside: piano.clientWidth, whites: keys.length, narrowest: Math.min(...keys.map((k) => box(k).width)), drawer: box(document.getElementById("keybar")).height };
  });
}

/** ARP or SYNC on or off (`#arp-btn`, `#sync-btn`), KEYS ⋯ opened for it
 *  and folded again. */
async function turn(page, id, on) {
  await openKeys(page);
  await page.locator(id).tap();
  await expect(page.locator(id)).toHaveAttribute("aria-pressed", String(on));
  await page.locator("#keys-btn").tap();
  await expect(page.locator("#keys-pop")).toBeHidden();
}

/** With ARP on at 1/8, at 1/16 and at 300 BPM, and with SYNC on alone, the
 *  keys' row is as it is with both off; KEYS ⋯, lit, says which and its
 *  tempo at each, a finger's size, and a tap on it opens the settings. */
async function arpTakesNothing(page, { whites }) {
  const rest = await sideRow(page);
  expect(rest.whites, "white keys").toBe(whites);
  expect(rest.narrowest, "the narrowest white key").toBeGreaterThanOrEqual(44);
  const says = page.locator("#keys-say > span");
  const keysBtn = page.locator("#keys-btn");
  await expect(page.locator("#keys-say")).toBeHidden();
  await turn(page, "#arp-btn", true);
  await expect(says).toHaveText(["arp 1/8", "120"]);
  await expect(page.locator("#keys-say")).toBeVisible();
  await expect(keysBtn).toHaveClass(/\blit\b/);
  await expect(keysBtn).toHaveAccessibleName("keys ⋯ arp 1/8 120");
  expect(await sideRow(page), "the keys' row with ARP on").toEqual(rest);
  const box = await keysBtn.boundingBox();
  expect(Math.min(box.width, box.height), `KEYS ⋯'s size, ${JSON.stringify(box)}`).toBeGreaterThanOrEqual(44);
  // Its settings are a tap on it away.
  await keysBtn.tap();
  await page.locator("#arp-div").selectOption({ label: "1/16" });
  await expect(says).toHaveText(["arp 1/16", "120"]);
  expect(await sideRow(page), "the keys' row at 1/16").toEqual(rest);
  await page.locator("#bpm").fill("300");
  await page.locator("#bpm").press("Enter");
  await expect(says).toHaveText(["arp 1/16", "300"]);
  expect(await sideRow(page), "the keys' row at 300 BPM").toEqual(rest);
  await turn(page, "#arp-btn", false);
  await expect(page.locator("#keys-say")).toBeHidden();
  await turn(page, "#sync-btn", true);
  await expect(says).toHaveText(["sync", "300"]);
  expect(await sideRow(page), "the keys' row with SYNC on").toEqual(rest);
}

for (const [width, height, px, whites] of [[844, 390, 47, 8], [852, 393, 59, 8], [812, 375, 50, 7]]) {
  test.describe(`a phone with a notch on its side, ${width} × ${height}`, () => {
    test.use(phone(width, height));

    test(`with a ${px} px notch at ${width} × ${height} ARP and SYNC take nothing from the keys, and KEYS ⋯ says what they are set to`, async ({ page, app, browserName }) => {
      // eslint-disable-next-line playwright/no-skipped-test -- a notch is Chromium's safe-area override (CDP), and no other browser has one
      test.skip(browserName !== "chromium", "a notch is Chromium's safe-area override (CDP)");
      await app.boot();
      await notch(page, px);
      await page.locator("#keys-toggle").tap();
      await expect(page.locator("#keybar")).toBeVisible();
      await arpTakesNothing(page, { whites });
    });
  });
}

for (const [width, height] of [[844, 390], [740, 360]]) {
  test.describe(`a phone with no notch on its side, ${width} × ${height}`, () => {
    test.use(phone(width, height));

    test(`at ${width} × ${height} ARP and SYNC take nothing from the keys, 1/16 no more than 1/8, and KEYS ⋯ says what they are set to`, async ({ page, app }) => {
      await app.boot();
      await page.locator("#keys-toggle").tap();
      await expect(page.locator("#keybar")).toBeVisible();
      await arpTakesNothing(page, { whites: 8 });
    });
  });
}

for (const [devices, says] of [[1, "midi ●"], [2, "midi ●2"]]) {
  test.describe(`MIDI on a phone on its side, devices: ${devices}`, () => {
    test.use(phone(844, 390));

    test(`on its side "${says}" stays in its button, clear of REC (devices: ${devices})`, async ({ page, app }) => {
      await page.addInitScript(fakeMidi(devices));
      await app.boot();
      await page.locator("#keys-toggle").tap();
      await expect(page.locator("#keybar")).toBeVisible();
      await expect(page.locator("#midi-ind")).toHaveText(says);
      const drawn = await page.evaluate(() => {
        const ind = document.getElementById("midi-ind");
        const words = document.createRange();
        words.selectNodeContents(ind);
        const ends = (r) => ({ left: r.left, right: r.right });
        return { words: ends(words.getBoundingClientRect()), button: ends(ind.getBoundingClientRect()), rec: ends(document.getElementById("rec-btn").getBoundingClientRect()) };
      });
      expect(drawn.words.left, `its words from its button's start: ${JSON.stringify(drawn)}`).toBeGreaterThanOrEqual(drawn.button.left);
      expect(drawn.words.right, `its words to its button's end: ${JSON.stringify(drawn)}`).toBeLessThanOrEqual(drawn.button.right);
      expect(drawn.button.right, `its button clear of REC: ${JSON.stringify(drawn)}`).toBeLessThan(drawn.rec.left);
    });
  });
}

test.describe("the widths the guide states, on a phone on its side", () => {
  test.use(phone(721, 390));

  test("on its side the keybed shows an octave from 721 px and C to B under it, a finger wide a key from 676 px", async ({ page, app }) => {
    await page.addInitScript(fakeMidi(2));
    await app.boot();
    await page.locator("#keys-toggle").tap();
    await expect(page.locator("#keybar")).toBeVisible();
    // Two MIDI devices, whose words are longer than one's: they take no key.
    await expect(page.locator("#midi-ind")).toHaveText("midi ●2");
    const at = async (width) => {
      await page.setViewportSize({ width, height: 390 });
      const { whites, narrowest } = await sideRow(page);
      return { whites, finger: narrowest >= 44 };
    };
    expect(await at(721), "at 721 px").toEqual({ whites: 8, finger: true });
    expect(await at(720), "at 720 px").toEqual({ whites: 7, finger: true });
    expect(await at(676), "at 676 px").toEqual({ whites: 7, finger: true });
    expect(await at(675), "at 675 px").toEqual({ whites: 7, finger: false });
    // Where a white key is under 25.5 px a black one is 110% of it, and none
    // runs over the next.
    await page.setViewportSize({ width: 500, height: 320 });
    const narrow = await keybedDrawn(page);
    expect(narrow.narrowestWhite, "a white key at 500 px").toBeLessThan(25.5);
    expect(narrow.narrowestBlack, "a black key at 500 px").toBeGreaterThanOrEqual(1.1 * narrow.narrowestWhite - 0.5);
    expect(narrow.blackOverlap, "a black key over the next at 500 px").toBeLessThanOrEqual(0);
  });
});

test.describe("C8 on a phone that shows C to B, 320 × 568", () => {
  test.use(phone(320, 568));

  test("the octave's up arrow brings C8 under a finger where the keybed shows C to B, and turned to an octave C8 keeps its key", async ({ page, app }) => {
    await app.boot();
    await page.locator("#keys-toggle").tap();
    await expect(page.locator("#keybar")).toBeVisible();
    const label = page.locator("#oct-label");
    for (const c of ["C5", "C6", "C7", "C8"]) {
      await page.locator("#oct-up").tap();
      await expect(label).toHaveText(c);
    }
    await expect.poll(() => page.evaluate(DRAWN).then((d) => d.notes), "the keys at the top").toEqual(from(108, 11));
    // As far as it goes.
    await page.locator("#oct-up").tap();
    await expect(label).toHaveText("C8");
    await app.liveUp();
    await app.audioState("running");
    await recordNotes(page);
    const c8 = page.locator('#piano [data-note="108"]');
    const box = await c8.boundingBox();
    await c8.tap({ position: { x: box.width / 2, y: box.height * 0.85 } });
    await expect.poll(() => notesPlayed(page), "a finger on C8").toEqual([108]);
    // Where an octave fits, C8 is C7's octave's top key, and the label and
    // the arrow stop at C7, as they do there. (A screen on its side:
    // Playwright's WebKit keeps a page's old width when one held upright is
    // widened, any page's.)
    await page.setViewportSize({ width: 844, height: 390 });
    await expect.poll(() => page.evaluate(DRAWN).then((d) => d.notes), "the keys at 844 px").toEqual(from(96, 12));
    await expect(label).toHaveText("C7");
    await page.locator("#oct-up").tap();
    await expect(label).toHaveText("C7");
  });
});

/** The octave shift the saved session holds, or null with none saved. */
function savedShift(page) {
  return page.evaluate(() => new Promise((done, fail) => {
    const req = indexedDB.open("auracle");
    req.onerror = () => fail(req.error);
    req.onsuccess = () => {
      const db = req.result;
      const get = db.transaction("kv").objectStore("kv").get("state");
      get.onsuccess = () => (db.close(), done(get.result?.ui?.oct ?? null));
      get.onerror = () => (db.close(), fail(get.error));
    };
  }));
}

test.describe("C8 after a reload, left on a phone on its side, 667 × 375", () => {
  test.use(phone(667, 375));

  /** The keys taken up to C8, and saved there. */
  async function leftAtC8(page, app) {
    await app.boot();
    await page.locator("#keys-toggle").tap();
    await expect(page.locator("#keybar")).toBeVisible();
    for (const c of ["C5", "C6", "C7", "C8"]) {
      await page.locator("#oct-up").tap();
      await expect(page.locator("#oct-label")).toHaveText(c);
    }
    await app.engine((timeout) => expect.poll(() => savedShift(page), { timeout, message: "the shift saved" }).toBe(4), { ms: 30_000 });
  }

  /** The page loaded again, and the keys brought up. */
  async function reopened(page, app) {
    await app.visit("/");
    await page.locator("#keys-toggle").tap();
    await expect(page.locator("#keybar")).toBeVisible();
  }

  test("keys left at C8 on a phone on its side come back at C8 after a reload", async ({ page, app }) => {
    await leftAtC8(page, app);
    await reopened(page, app);
    await expect(page.locator("#oct-label")).toHaveText("C8");
    await expect.poll(() => page.evaluate(DRAWN).then((d) => d.notes), "the keys after the reload").toEqual(from(108, 11));
  });

  test("keys left at C8 on its side and opened again upright are C7 to C8, the label says C7, and one press of the down arrow moves them", async ({ page, app }) => {
    await leftAtC8(page, app);
    await page.setViewportSize({ width: 375, height: 667 });
    await reopened(page, app);
    await expect(page.locator("#oct-label")).toHaveText("C7");
    await expect.poll(() => page.evaluate(DRAWN).then((d) => d.notes), "the keys after the reload").toEqual(from(96, 12));
    await page.locator("#oct-down").tap();
    await expect(page.locator("#oct-label")).toHaveText("C6");
    await expect.poll(() => page.evaluate(DRAWN).then((d) => d.notes), "the keys an octave down").toEqual(from(84, 12));
  });
});

test.describe("a short window with a mouse, 844 × 390", () => {
  // (No touch, said outright: the WebKit project wears a phone's.)
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: false, isMobile: false });

  test("in a short window with a mouse the volume keeps its dB, REC its word and the arp its chip, all on the screen", async ({ page, app }) => {
    await app.boot();
    await page.locator("#keys-toggle").click();
    await openKeys(page);
    await page.locator("#arp-btn").click();
    await page.locator("#keys-btn").click();
    for (const id of ["#vol-val", "#rec-btn .rec-w", "#arp-chip", "#midi-ind", "#keys-btn"]) await expect(page.locator(id), id).toBeInViewport({ ratio: 1 });
    await expect(page.locator("#vol-val")).toHaveText(/dB$/);
    await expect(page.locator("#keys-say"), "said once, on the chip").toBeHidden();
    // Down to the narrowest a window goes, nothing in the row leaves it.
    await page.setViewportSize({ width: 500, height: 400 });
    for (const id of ["#vol", "#rec-btn", "#midi-ind", "#keys-btn"]) await expect(page.locator(id), `${id} at 500 px`).toBeInViewport({ ratio: 1 });
    await expect(page.locator("#keys-say")).toContainText("arp 1/8");
  });
});

/** ⇕ TALL where a phone on its side has no room for it: its title, its
 *  command in ⌘K's list and, as a sentence, its toasts. */
const TALL_NO_ROOM = "Taller keys need a taller screen";

test.describe("⇕ TALL on a phone on its side, 844 × 390", () => {
  test.use(phone(844, 390));

  test("on a phone on its side ⇕ TALL changes no height and says taller keys need a taller screen, on and off, its title and ⌘K too", async ({ page, app }) => {
    await app.boot();
    await page.locator("#keys-toggle").tap();
    await expect(page.locator("#keybar")).toBeVisible();
    const before = await keybedDrawn(page);
    await openKeys(page);
    const tall = page.locator("#bigkeys-btn");
    await expect(tall).toHaveAttribute("title", TALL_NO_ROOM);
    let since = await app.toastMark();
    await tall.tap();
    await expect(tall).toHaveAttribute("aria-pressed", "true");
    // Its toast waits its turn behind boot's, which stay 4.2 s each.
    await app.toast(/^Taller keys need a taller screen\.$/, { since, timeout: 20_000 });
    expect((await keybedDrawn(page)).height, "the keybed's height, TALL on").toBe(before.height);
    since = await app.toastMark();
    await tall.tap();
    await expect(tall).toHaveAttribute("aria-pressed", "false");
    await app.toast(/^Taller keys need a taller screen\.$/, { since, timeout: 20_000 });
    // ⌘K's list names it by the same words, and not as it does elsewhere.
    await page.locator("#cmdk-btn").tap();
    await page.locator("#cmdk-input").fill("Taller key");
    await expect(commandRow(page, TALL_NO_ROOM)).toHaveCount(1);
    await expect(commandRow(page, "Taller keybed, for fingers rather than a mouse")).toHaveCount(0);
  });

  test("⇕ TALL turned on from ⌘K on a phone on its side is kept: turned upright, the keybed is tall", async ({ page, app, browserName }) => {
    // eslint-disable-next-line playwright/no-skipped-test -- a browser that cannot be turned, not a test turned off
    test.skip(browserName === "webkit", "Playwright's WebKit keeps a page's layout when it is resized, a bare page's too");
    await app.boot();
    await page.locator("#keys-toggle").tap();
    await expect(page.locator("#keybar")).toBeVisible();
    const before = await keybedDrawn(page);
    await page.locator("#cmdk-btn").tap();
    await page.locator("#cmdk-input").fill("Taller key");
    await commandRow(page, TALL_NO_ROOM).tap();
    const tall = page.locator("#bigkeys-btn");
    await expect(tall).toHaveAttribute("aria-pressed", "true");
    expect((await keybedDrawn(page)).height, "the keybed's height on its side").toBe(before.height);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect.poll(() => page.evaluate(KEYBED).then((k) => k.height), "the keybed's height, turned upright").toBeGreaterThan(before.height * 2);
    await expect(tall).toHaveAttribute("title", "Taller keybed, for fingers rather than a mouse");
  });
});

test.describe("⌘K's SPAN on a phone on its side, 667 × 375", () => {
  test.use(phone(667, 375));

  test("before the keys' drawer is up ⌘K's hint for SPAN says no span, and with it up the notes the keybed shows", async ({ page, app }) => {
    await app.boot();
    const label = "How much of the keybed to show: fewer octaves, wider keys";
    const hint = async () => {
      await page.locator("#cmdk-btn").tap();
      await expect(page.locator("#cmdk")).toBeVisible();
      await page.locator("#cmdk-input").fill(label);
      const row = commandRow(page, label);
      await expect(row).toHaveCount(1);
      const text = (await row.locator(".cmdk-hint").textContent()) ?? "";
      await page.keyboard.press("Escape");
      await expect(page.locator("#cmdk")).toBeHidden();
      return text;
    };
    // The drawer away, the keybed has no width: its guess (one octave) is
    // not said as what it shows.
    expect(await hint(), "SPAN's hint, the keys put away").toBe("");
    await page.locator("#keys-toggle").tap();
    await expect(page.locator("#keybar")).toBeVisible();
    await expect.poll(() => page.evaluate(DRAWN).then((d) => d.notes), "C to B drawn").toEqual(from(60, 11));
    expect(await hint(), "SPAN's hint, the keys up").toBe("C–B");
  });
});
