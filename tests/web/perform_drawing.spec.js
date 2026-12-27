// PERFORM's drawing stands free on the page (#806), and what it does not say
// is said once.
//
// What it claims, at every size a browser leaves (screens.js) and the rest of
// the sizes PERFORM was drawn at, the keys up and down, the first steps' pill
// up and gone, and an offer up:
// - the sound's drawing is there, whole, and as large as the room lets it be
//   (`TALL`, with the first steps' pill gone; 30 px at the least): under the
//   header's line, over the line above the dials, the dials and the switch, and
//   beside the offer's, never on it; a press on the switch, on the first dial
//   and on the main button is theirs, not the picture's. Only a phone on its
//   side with its keys up has none;
// - every dial and the row of buttons are whole on the screen, and nothing
//   scrolls (but at 320 × 501 with the keys up, where the second row of dials
//   is scrolled to);
// - what PERFORM is doing with the sound is there for a screen reader, at each
//   of them (it was silent on every phone held upright with its keys up, and
//   on one on its side: #852);
// - nothing but the hand's own dial changes its box as a dial is held and
//   turned, as Back and Keep come up, and as the line above the dials speaks,
//   whose longest words stand on nothing.
//
// Of the words that stood in a line of their own over the dials: which sound
// is opening, that one is being checked again, that it couldn't be, and that a
// measurement waits for the hand, are said on the line above the dials while
// they are true, and a control in the hand says its knobs there instead. How
// many controls reach the sound is said to a screen reader alone: the dials
// show it.
//
// The drawing is measured by its pixels, not by its box: the picture is larger
// than what is drawn in it, with room for its glow and its reflection.
const { test, expect, PERFORM_SEED, bankTab, setKeys, more, leaveWell } = require("./fixtures");
const { holdOffers, landOffer, BOXES, atRest } = require("./offer_page");
const { SCREENS } = require("./screens");

const ALSO = {
  "a phone held upright": [[320, 568], [390, 844], [393, 793], [402, 815]],
  "a phone on its side": [[568, 320], [844, 390]],
  "a laptop": [[1000, 800], [1440, 900]],
};
/** How tall the drawing is at the least with the pill gone, in px, the keys
 *  down or there. (Before it stood free: 152 at 402 × 725, 91 at 375 × 547,
 *  227 at 430 × 873, 121 at 874 × 330, 271 at 1180 × 746.) */
const TALL = {
  "402 × 725": 205, "375 × 547": 88, "360 × 640": 145, "430 × 873": 295, "320 × 568": 68, "390 × 844": 265, "393 × 793": 250, "402 × 815": 270,
  "874 × 330": 160, "667 × 331": 160, "820 × 1106": 360, "1180 × 746": 330, "1000 × 800": 290, "1440 × 900": 440,
};
const leastAt = ({ width, height, keys }, tall) => (keys !== "up" && tall[`${width} × ${height}`]) || 30;
const PLACES = Object.entries(SCREENS).map(([what, { use, sizes }]) => {
  // A phone's keys come up over the level; a wider screen's are always there.
  const keys = /phone/.test(what) ? ["down", "up"] : ["there"];
  return { what, use, at: [...sizes, ...(ALSO[what] || [])].flatMap(([width, height]) => keys.map((k) => ({ width, height, keys: k, here: `${width} × ${height}, the keys ${k}` }))) };
});
/** The shortest screen given the upright layout (a phone at a larger text
 *  size) scrolls to its second row of dials with its keys up. */
const oneScreen = ({ height, keys }) => !(keys === "up" && height > 500 && height < 540);
/** A phone on its side has no drawing over its keys. */
const drawn = ({ width, height, keys }) => !(keys === "up" && width > height);

/** What is wrong with where the drawing stands, or with its height, `least` px.
 *  `whole`: the dials and the buttons have to be on the screen too, and nothing
 *  to scroll. */
const WRONG = ({ drawing, whole, least }) => {
  const q = (s) => document.querySelector(`#view-perform ${s}`), box = (e) => e.getBoundingClientRect(), out = [];
  /** A face's own pixels, on the page: the line and the fill, not the glow. */
  const inked = (s, is) => {
    const e = q(`${s} :is(canvas, img)`), b = e && box(e);
    if (!b || !b.width) return null;
    // As `object-fit: contain` shows it: whole, and in the middle of its box.
    const [w, h] = [e.naturalWidth || e.width, e.naturalHeight || e.height], k = Math.min(b.width / w, b.height / h);
    const pen = Object.assign(document.createElement("canvas"), { width: Math.round(w * k), height: Math.round(h * k) }).getContext("2d");
    const { width, height } = pen.canvas;
    pen.drawImage(e, 0, 0, width, height);
    const { data } = pen.getImageData(0, 0, width, height);
    let [l, t, r, f] = [width, height, 0, 0];
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] <= 60 || data[i + is] <= 60) continue;
      const [x, y] = [(i / 4) % width, Math.floor(i / 4 / width)];
      [l, t, r, f] = [Math.min(l, x), Math.min(t, y), Math.max(r, x + 1), Math.max(f, y + 1)];
    }
    const [x, y] = [b.left + (b.width - width) / 2, b.top + (b.height - height) / 2];
    return { left: x + l, top: y + t, right: x + r, bottom: y + f, height: f - t };
  };
  const view = document.querySelector("#view-perform"), v = box(view), bar = box(document.querySelector("#header"));
  const deck = box(q(".pf-deck")), line = box(q(".pf-moves")), blend = q(".blend"), sw = blend && box(blend);
  const yours = inked(".pf-faces > .pf-face", 1), offer = q(".pf-offer.ready") && inked(".pf-offer > .pf-face", 0);
  if (!drawing) {
    if (yours) out.push("a drawing where there is room for none");
  } else if (!yours) out.push("no drawing");
  else {
    const over = (what, top) => yours.bottom > top + 0.5 && out.push(`${Math.round(yours.bottom - top)} px of the drawing over ${what}`);
    if (yours.height < least) out.push(`the drawing is ${Math.round(yours.height)} px tall`);
    if (yours.top < bar.bottom + 2) out.push(`the drawing starts ${Math.round(bar.bottom - yours.top)} px over the header's foot`);
    if (yours.left < 0) out.push("the drawing is past the screen's edge");
    // Beside what you turn, or over it.
    if (deck.left < yours.right) for (const [what, r] of [["the dials", deck], ...(getComputedStyle(q(".pf-moves")).position === "absolute" ? [] : [["the line", line]])]) over(what, r.top);
    if (sw && sw.height && q(".pf-well").contains(blend)) over("the switch", sw.top);
    if (offer) {
      if (offer.left < yours.right + 4) out.push(`the offer's drawing is ${Math.round(offer.left - yours.right)} px from yours`);
      if (Math.abs(offer.bottom - yours.bottom) > 3) out.push(`their floors are ${Math.round(offer.bottom - yours.bottom)} px apart`);
      if (offer.right > innerWidth) out.push("the offer's drawing is past the screen's edge");
      if (offer.top < bar.bottom) out.push("the offer's drawing is on the header");
    }
  }
  const mine = (what, e, x, y) => !e.contains(document.elementFromPoint(x, y)) && out.push(`a press on ${what} is not its own`);
  const main = q(".pf-main"), m = box(main), first = q(".pf-deck .pf-knob"), ring = box(first.querySelector("svg"));
  mine("the main button", main, m.left + m.width / 2, m.top + m.height / 2);
  if (whole) mine("the first dial", first, ring.left + ring.width / 2, ring.top + 3);
  if (sw && sw.height) for (const [end, at] of [["Yours", 0.06], ["the middle of the switch", 0.5], ["Offer", 0.94]]) mine(end, blend, sw.left + sw.width * at, sw.top + 4);
  if (m.bottom > v.bottom + 0.5 || m.top < v.top) out.push("the main button is not whole on the screen");
  if (!whole) return out;
  if (view.scrollHeight > view.clientHeight + 1) out.push(`it scrolls by ${view.scrollHeight - view.clientHeight} px`);
  for (const k of view.querySelectorAll(".pf-deck .pf-knob")) {
    const r = box(k);
    if (r.width && (r.top < v.top - 0.5 || r.bottom > box(q(".pf-pads")).top + 0.5)) out.push(`${k.getAttribute("aria-label")} is not whole`);
  }
  return out;
};

const pillAway = (page) => page.getByRole("button", { name: "Stop showing these" }).click();
const said = (page) => page.locator("#view-perform").getByRole("status");
const line = (page) => page.locator("#view-perform .pf-moves-w");

/** Glass Pad on PERFORM, on the wiring it ships with: its own measurement is
 *  kept back, so it is being checked again until `app.release()`. */
async function boot(page, app) {
  await app.hold("perform_wired");
  await holdOffers(page, app);
  await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
  await app.openOnPerform("Glass Pad");
}

for (const { what, use, at } of PLACES) {
  const put = /phone/.test(what) ? setKeys : async () => {};

  test.describe(what, () => {
    // Booted with room for the bank beside it, then made each size.
    test.use({ viewport: { width: 1280, height: 789 }, ...use });

    test(`the sound's drawing is whole, and clear of the header, the line, the dials and the switch, at every size of ${what}`, async ({ page, app }) => {
      await boot(page, app);
      const stands = async (more, tall = {}) => {
        for (const place of at) {
          await page.setViewportSize(place);
          await put(page, place.keys);
          await expect.poll(() => page.evaluate(WRONG, { drawing: drawn(place), whole: oneScreen(place), least: leastAt(place, tall) }), `${place.here}, ${more}`).toEqual([]);
          // What PERFORM is doing with the sound, for a screen reader.
          await expect(said(page), `${place.here}, ${more}: read to a screen reader`).toContainText("controls reach this patch");
        }
      };
      await stands("the first steps' pill up");
      await put(page, "down"); // with some phones' keys up the pill waits
      await pillAway(page);
      await stands("the pill gone", TALL);
      await landOffer(page, app, "Choirboy");
      await stands("an offer up", TALL);
    });

    test(`nothing moves as a dial is held, as Back and Keep come up and as the line above the dials speaks, at every size of ${what}`, async ({ page, app }) => {
      await boot(page, app);
      await pillAway(page);
      for (const place of at) {
        await page.setViewportSize(place);
        await put(page, place.keys);
        await expect(line(page)).toHaveText("re-checking");
        const before = await atRest(page);
        const face = page.locator(".pf-faces > .pf-face"), stood = await face.boundingBox();
        // BRIGHT, held and turned: its knobs on the line, Back and Keep up.
        const ring = await page.locator('.pf-knob[data-index="0"] svg').boundingBox();
        await page.mouse.move(ring.x + ring.width / 2, ring.y + ring.height / 2);
        await page.mouse.down();
        await page.mouse.move(ring.x + ring.width / 2, ring.y + ring.height / 2 - 40, { steps: 3 });
        await expect(page.locator(".pf-moved"), place.here).toHaveClass(/\bon\b/);
        await expect(line(page), place.here).toHaveText(/cutoff/);
        // (Only the line's own words come and go.)
        const outside = (boxes) => Object.fromEntries(Object.entries(boxes).filter(([k]) => !/pf-moves-w|pf-k-vel|pf-k-sub|pf-moved|BUTTON/.test(k)));
        await expect.poll(async () => outside(await page.evaluate(BOXES)), `${place.here}: a dial held`).toEqual(outside(before));
        expect(await face.boundingBox(), `${place.here}: the face, a dial held`).toEqual(stood);
        await page.mouse.up();
        // The longest PERFORM ever says there, on two lines where it must; and
        // nothing.
        const on = await page.evaluate(() => {
          const stands = () => [".pf-faces > .pf-face", ".pf-deck", ".pf-pads"].flatMap((q) => { const r = document.querySelector(`#view-perform ${q}`).getBoundingClientRect(); return [r.top, r.bottom]; });
          const e = document.querySelector("#view-perform .pf-moves-w"), was = e.textContent, one = stands();
          e.textContent = "a walk can’t start from this sound: nudge any knob off its stop and try again";
          const words = document.createRange(), out = [];
          words.selectNodeContents(e);
          const deck = document.querySelector("#view-perform .pf-deck").getBoundingClientRect(), bar = document.querySelector("#header").getBoundingClientRect();
          for (const r of words.getClientRects()) {
            if (r.left < 0 || r.right > innerWidth) out.push("past the screen's edge");
            if (r.bottom > deck.top + 2) out.push(`${Math.round(r.bottom - deck.top)} px on the dials`);
            if (r.top < bar.bottom - 1) out.push(`${Math.round(bar.bottom - r.top)} px on the header`);
          }
          const long = stands();
          e.textContent = "";
          const empty = stands();
          e.textContent = was;
          return { out, one, long, empty };
        });
        expect(on.out, `${place.here}: the longest words on the line`).toEqual([]);
        expect(on.long, `${place.here}: the drawing, the dials and the buttons, with the longest words on the line`).toEqual(on.one);
        expect(on.empty, `${place.here}: the drawing, the dials and the buttons, with nothing on the line`).toEqual(on.one);
        await page.keyboard.press("Shift+Backspace"); // Back, for the next size
        await expect(page.locator(".pf-moved")).not.toHaveClass(/\bon\b/);
      }
    });
  });
}

test.describe("what the line over the dials says", () => {
  test.use({ viewport: { width: 1280, height: 789 }, hasTouch: false, isMobile: false });

  test("what no dial says is on the line over them while it is true, and gives way to a dial in the hand", async ({ page, app }) => {
    await boot(page, app);
    // Checked again, in the background: seen, and no news to a screen reader.
    await expect(line(page)).toHaveText("re-checking");
    await expect(said(page)).toHaveText(/^\d of 6 controls reach this patch/);
    const ring = await page.locator('.pf-knob[data-index="0"] svg').boundingBox();
    await page.mouse.move(ring.x + ring.width / 2, ring.y + ring.height / 2);
    await page.mouse.down();
    await expect(line(page), "a dial in the hand").toHaveText(/cutoff/);
    await page.mouse.up();
    await expect(line(page), "let go").toHaveText("re-checking");
    // Measured, there is nothing more to say.
    await app.release();
    await app.engine((timeout) => expect(line(page)).toHaveText("", { timeout }), { ms: 60_000 });
  });

  test("a sound that has to be waited for is named on the line and to a screen reader until it is here", async ({ page, app }) => {
    // Without the shipped file the voices have no tree of a preset's to take at
    // the click (#306), so the engine is waited for.
    await page.route("**/perform-wirings.json*", (r) => r.abort());
    await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
    await bankTab(page, "presets");
    await app.holdRequests("load_preset");
    await page.locator(".bank-item", { hasText: "Acid Line" }).first().click();
    await expect(line(page)).toHaveText("opening Acid Line…");
    await expect(said(page)).toHaveText("opening Acid Line…");
    await app.releaseRequests();
    await app.engine((timeout) => expect(page.locator("#live-label")).toHaveText("Acid Line", { timeout }), { ms: 60_000 });
    await expect(line(page), "it is here").not.toHaveText(/opening/);
    await expect(said(page), "it is here").not.toHaveText(/opening/);
  });
});

test.describe("the well with a phone's keys up", () => {
  test.use({ viewport: { width: 1280, height: 789 }, ...SCREENS["a phone held upright"].use });

  test("the XY pad and How it works put a phone's keys down where they would be too short to use, and leave them up where they are not", async ({ page, app }) => {
    await boot(page, app);
    await pillAway(page);
    const up = /\bkeys-open\b/;
    for (const [what, shown, roomAt402] of [["XY pad", ".pf-xy-field", false], ["How it works", ".pf-why-body", true]]) {
      for (const [width, height, stay] of [[402, 725, roomAt402], [375, 547, false], [874, 330, false], [430, 873, true]]) {
        await page.setViewportSize({ width, height });
        await setKeys(page, "up");
        await more(page, what);
        const here = `${what}, ${width} × ${height}`;
        await expect(page.locator(shown), here).toBeFocused();
        expect(await page.evaluate((c) => new RegExp(c).test(document.body.className), up.source), `${here}: the keys stay up`).toBe(stay);
        await expect.poll(() => page.locator(shown).evaluate((e) => e.clientHeight), `${here}: px to use`).toBeGreaterThanOrEqual(110);
        await leaveWell(page);
        await setKeys(page, "down");
      }
    }
  });
});
