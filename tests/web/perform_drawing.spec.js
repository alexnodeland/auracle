// PERFORM's drawing stands free on the page (#806), and what it does not say
// is said once. An offer's drawing has no words beside it: your sound keeps the
// middle while one grows and makes room as it lands, what came of one asked of
// a control is on the line over the dials, and what it changed is under How it
// works.
//
// What it claims, at every size a browser leaves (screens.js) and the rest of
// the sizes PERFORM was drawn at, the keys up and down, the first steps' pill
// up and gone, and an offer up:
// - the sound's drawing is there, whole, and as large as the room lets it be
//   (`TALL`; 30 px at the least): under the
//   header's line, over the line above the dials, the dials and the switch, and
//   beside the offer's, never on it, on one line with it; and no further over
//   the dials, or the well's foot beside them, than the switch and the line
//   need. The main button ends where the header does. A press on the switch, on the first dial
//   and on the main button is theirs, not the picture's. Only a phone on its
//   side with its keys up has none;
// - every dial and the row of buttons are whole on the screen, and nothing
//   scrolls (but at 320 × 501 with the keys up, where the second row of dials
//   is scrolled to);
// - what PERFORM is doing with the sound is there for a screen reader, at each
//   of them (it was silent on every phone held upright with its keys up, and
//   on one on its side: #852);
// - nothing but the hand's own dial changes its box as the first steps' pill
//   goes, as a dial is held and
//   turned, as Back and Keep come up, and as the line above the dials speaks,
//   whose longest words stand on nothing.
//
// Of the words that stood in a line of their own over the dials: which sound
// is opening, that one couldn't be checked again, and that a measurement waits
// for the hand, are said on the line above the dials while they are true, and a
// control in the hand says its knobs there instead. How many controls reach the
// sound is said to a screen reader alone: the dials show it. That a sound is
// being checked again is said to nobody: the dials play meanwhile.
//
// The drawing is measured by its pixels, not by its box: the picture is larger
// than what is drawn in it, with room for its glow.
const { test, expect, PERFORM_SEED, bankTab, setKeys, more, leaveWell } = require("./fixtures");
const { holdOffers, answerOffers, landOffer, BOXES, atRest } = require("./offer_page");
const { SCREENS } = require("./screens");

const ALSO = {
  "a phone held upright": [[320, 568], [390, 844], [393, 793], [402, 815]],
  "a phone on its side": [[568, 320], [844, 390]],
  "a laptop": [[1000, 800], [1440, 900]],
};
/** How tall the drawing is at the least, in px, the keys down or there. (With
 *  room under it nobody used: 226 at 402 × 725, 96 at 375 × 547, 345 at 430 ×
 *  873, 174 at 874 × 330, 360 at 1180 × 746, 479 at 1440 × 900.) */
const TALL = {
  "402 × 725": 290, "375 × 547": 122, "360 × 640": 208, "320 × 501": 65, "430 × 873": 410, "320 × 568": 110, "390 × 844": 370, "393 × 793": 355, "402 × 815": 375,
  "874 × 330": 212, "667 × 331": 212, "568 × 320": 60, "844 × 390": 270, "820 × 1106": 430, "1180 × 746": 420, "1000 × 800": 390, "1280 × 720": 455, "1440 × 789": 520, "1440 × 900": 610,
};
/** The most there is from the drawing's foot to the dials under it: the switch
 *  (36 px) and the line (16) with a gap round each; and to its well's foot
 *  where they are beside it: the switch, with its gap and the view's. */
const UNDER = { dials: 70, well: 50 };
const leastAt = ({ width, height, keys }) => (keys !== "up" && TALL[`${width} × ${height}`]) || 30;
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
const WRONG = ({ drawing, whole, least, under }) => {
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
    const [to, most, foot] = deck.left < yours.right ? ["the dials", under.dials, deck.top] : ["its well's foot", under.well, box(q(".pf-well")).bottom];
    if (foot - yours.bottom > most) out.push(`${Math.round(foot - yours.bottom)} px from the drawing's foot to ${to}`);
    if (q(".pf-offer.ready") && !offer) out.push("no drawing of the offer");
    if (offer) {
      if (offer.left < yours.right + 4) out.push(`the offer's drawing is ${Math.round(offer.left - yours.right)} px from yours`);
      if (Math.abs(offer.bottom - yours.bottom) > 1) out.push(`their feet are ${Math.round(offer.bottom - yours.bottom)} px apart`);
      if (offer.right > innerWidth) out.push("the offer's drawing is past the screen's edge");
      if (offer.top < bar.bottom) out.push("the offer's drawing is on the header");
    }
  }
  // (Words clipped to nothing are there for a screen reader alone.)
  for (const e of q(".pf-faces").querySelectorAll("*")) if (box(e.closest(".sr-only") || e).width > 1 && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) out.push(`"${e.textContent}" beside the drawings`);
  const mine = (what, e, x, y) => !e.contains(document.elementFromPoint(x, y)) && out.push(`a press on ${what} is not its own`);
  const main = q(".pf-main"), m = box(main), first = q(".pf-deck .pf-knob"), ring = box(first.querySelector("svg"));
  mine("the main button", main, m.left + m.width / 2, m.top + m.height / 2);
  if (whole) mine("the first dial", first, ring.left + ring.width / 2, ring.top + 3);
  if (sw && sw.height) for (const [end, at] of [["Yours", 0.06], ["the middle of the switch", 0.5], ["Offer", 0.94]]) mine(end, blend, sw.left + sw.width * at, sw.top + 4);
  if (m.bottom > v.bottom + 0.5 || m.top < v.top) out.push("the main button is not whole on the screen");
  const end = box(document.querySelector("#more-btn")).right;
  if (Math.abs(m.right - end) > 0.5) out.push(`the main button ends ${(end - m.right).toFixed(1)} px from the header's edge`);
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
      const stands = async (more) => {
        for (const place of at) {
          await page.setViewportSize(place);
          await put(page, place.keys);
          await expect.poll(() => page.evaluate(WRONG, { drawing: drawn(place), whole: oneScreen(place), least: leastAt(place), under: UNDER }), `${place.here}, ${more}`).toEqual([]);
          // What PERFORM is doing with the sound, for a screen reader.
          await expect(said(page), `${place.here}, ${more}: read to a screen reader`).toContainText("controls reach this patch");
        }
      };
      await stands("the first steps' pill up");
      await put(page, "down"); // with some phones' keys up the pill waits
      await pillAway(page);
      await stands("the pill gone");
      await landOffer(page, app, "Choirboy");
      // Its picture is drawn after it lands; until then there is none to check.
      await app.engine((timeout) => expect(page.locator(".pf-offer > .pf-face :is(canvas, img)").first()).toBeAttached({ timeout }), { ms: 60_000 });
      await stands("an offer up");
    });

    test(`nothing moves as the first steps' pill goes, as a dial is held, as Back and Keep come up and as the line above the dials speaks, at every size of ${what}`, async ({ page, app }) => {
      await boot(page, app);
      const beside = {}; // where all of it stands with the pill up
      for (const place of at) {
        await page.setViewportSize(place);
        await put(page, place.keys);
        beside[place.here] = await atRest(page);
      }
      await put(page, "down");
      await pillAway(page);
      for (const place of at) {
        await page.setViewportSize(place);
        await put(page, place.keys);
        await expect(line(page)).toHaveText("");
        const before = await atRest(page);
        expect(before, `${place.here}: the pill gone`).toEqual(beside[place.here]);
        const face = page.locator(".pf-faces > .pf-face"), stood = await face.boundingBox();
        // BRIGHT, held and turned: its knobs on the line, Back and Keep up.
        const ring = await page.locator('.pf-knob[data-index="0"] svg').boundingBox();
        await page.mouse.move(ring.x + ring.width / 2, ring.y + ring.height / 2);
        await page.mouse.down();
        await page.mouse.move(ring.x + ring.width / 2, ring.y + ring.height / 2 - 40, { steps: 3 });
        await expect(page.locator(".pf-moved"), place.here).toHaveClass(/\bon\b/);
        await expect(line(page), place.here).toHaveText(/cutoff/);
        // (Only the line's own words come and go.)
        const outside = (boxes) => Object.fromEntries(Object.entries(boxes).filter(([k]) => !/pf-moves-w|pf-k-vel|pf-moved|BUTTON/.test(k)));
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
    // Checked again behind the dials, which play meanwhile: nobody is told.
    await expect(page.locator("#view-perform[data-checking]")).toHaveCount(1);
    await expect(line(page)).toHaveText("");
    await expect(said(page)).toHaveText(/^\d of 6 controls reach this patch/);
    const ring = await page.locator('.pf-knob[data-index="0"] svg').boundingBox();
    await page.mouse.move(ring.x + ring.width / 2, ring.y + ring.height / 2);
    await page.mouse.down();
    await expect(line(page), "a dial in the hand").toHaveText(/cutoff/);
    await page.mouse.up();
    await expect(line(page), "let go").toHaveText("");
    // Measured, there is still nothing to say.
    await app.release();
    await app.engine((timeout) => expect(page.locator("#view-perform[data-checking]")).toHaveCount(0, { timeout }), { ms: 60_000 });
    await expect(line(page)).toHaveText("");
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

test.describe("an offer, and its words", () => {
  test.use({ viewport: { width: 1280, height: 789 }, hasTouch: false, isMobile: false });

  const AIMED = { aim: { k: 4, sign: 1, word: "grittier" }, moved: 1.8, diff: ["rate", "att", "dec", "cut", "res"].map((knob) => ({ addr: `node/m/1#${knob}`, before: "0.58", after: "0.71" })) };
  const REBUILT = [["r#op", "filter", "delay"], ["r/1#mod", "no mod", "lfo"], ["r/2#src", "pluck", null]].map(([addr, before, after]) => ({ addr, before, after }));
  const main = (page) => page.locator("#view-perform .pf-main");
  const face = (page) => page.locator(".pf-faces > .pf-face").boundingBox();

  test("your sound stays where it is while an offer grows, makes room once as it lands, and takes the middle back", async ({ page, app }) => {
    await boot(page, app);
    for (const [width, height] of [[1280, 789], [1440, 900], [1000, 800]]) {
      await page.setViewportSize({ width, height });
      const here = `${width} × ${height}`;
      await atRest(page);
      const alone = await face(page);
      await page.keyboard.press("n");
      await expect(main(page), here).toHaveText("Growing…");
      expect(await face(page), `${here}: an offer growing`).toEqual(alone);
      await expect(page.locator(".pf-offer"), here).toBeHidden();
      await landOffer(page, app, "Choirboy");
      await expect.poll(async () => alone.x - (await face(page)).x, `${here}: room made, in px`).toBeGreaterThan(40);
      const { y, height: tall } = await face(page);
      expect([y, tall], `${here}: where it stands and its height`).toEqual([alone.y, alone.height]);
      // Passed on, with its Undo; the next one, asked for in the same press,
      // finds nothing: it says why, and the sound is where it was.
      await page.locator("#view-perform").getByRole("button", { name: "Pass" }).click();
      await expect.poll(() => face(page), `${here}: passed on`).toEqual(alone);
    }
  });

  test("passed on for the next one, your sound stays where it is until that lands, and takes the middle back when none comes", async ({ page, app }) => {
    await boot(page, app);
    const alone = await face(page);
    await landOffer(page, app, "Choirboy");
    await expect.poll(async () => alone.x - (await face(page)).x, "room made, in px").toBeGreaterThan(40);
    // To the end of its glide, whose last frames move it under a pixel.
    await page.locator(".pf-faces > .pf-face").evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished)).then(() => {}));
    const aside = await face(page);
    await page.keyboard.press("n");
    await expect(main(page)).toHaveText("Growing…");
    await expect(page.locator(".pf-offer")).toBeHidden();
    await app.quiet(400); // longer than the drawing takes to glide
    expect(await face(page), "the next one growing").toEqual(aside);
    await answerOffers(app, "Acid Line");
    await expect(main(page)).toHaveText("Take it");
    expect(await face(page), "the next one here").toEqual(aside);
    // And with nothing found for the one after.
    await page.keyboard.press("n");
    await expect(main(page)).toHaveText("Growing…");
    await answerOffers(app, "Acid Line", null);
    await expect(line(page)).toHaveText("the walk came back unchanged: try again, or loosen a lock");
    await expect.poll(() => face(page), "none came").toEqual(alone);
  });

  test("a walk that finds no offer moves nothing, and says why on the line over the dials", async ({ page, app }) => {
    await boot(page, app);
    const alone = await face(page);
    await page.keyboard.press("n");
    await expect(main(page)).toHaveText("Growing…");
    for (const m of await app.sent({ type: "perform_offer" })) await app.inject({ type: "perform_offered", req: m.req, re: m.rid, offer: null });
    await expect(line(page)).toHaveText("the walk came back unchanged: try again, or loosen a lock");
    await expect(said(page)).toContainText("the walk came back unchanged");
    expect(await face(page)).toEqual(alone);
    // Asked again, that is no longer so.
    await page.keyboard.press("n");
    await expect(line(page)).toHaveText("");
  });

  test("an offer asked of a control says how far it went on the line over the dials, in amber, until it goes", async ({ page, app }) => {
    await boot(page, app);
    await landOffer(page, app, "Choirboy", AIMED);
    await expect(line(page)).toHaveText("grittier by 1.8σ");
    await expect(page.locator("#view-perform .pf-moves")).toHaveCSS("color", "rgb(184, 130, 60)");
    await expect(said(page)).toContainText("grittier by 1.8σ");
    const ring = await page.locator('.pf-knob[data-index="0"] svg').boundingBox();
    await page.mouse.move(ring.x + ring.width / 2, ring.y + ring.height / 2);
    await page.mouse.down();
    await expect(line(page), "a dial in the hand").toHaveText(/cutoff/);
    await expect(page.locator("#view-perform .pf-moves"), "its knobs are not the model's").not.toHaveCSS("color", "rgb(184, 130, 60)");
    await page.mouse.up();
    await expect(line(page), "let go").toHaveText("grittier by 1.8σ");
    // Where the dials are in one row under the drawings, too.
    await page.setViewportSize({ width: 640, height: 360 });
    await expect(line(page), "at 640 × 360").toBeVisible();
    await expect(line(page), "at 640 × 360").toHaveText("grittier by 1.8σ");
    await page.locator("#view-perform").getByRole("button", { name: "Pass" }).click();
    await expect(line(page)).toHaveText("");
  });

  /** What is out of place in How it works: its first row and the × on one line,
   *  everything in it from one left edge, the controls' names on one line clear
   *  of the ×, no drawing behind it, and its foot under its last words, or a gap
   *  over the switch where they are longer. */
  const HOW_LAID = () => {
    const q = (s) => document.querySelector(`#view-perform ${s}`), box = (e) => e.getBoundingClientRect(), wrong = [];
    const words = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
    const middle = (r) => (r.top + r.bottom) / 2;
    const [pane, close, tabs] = [q(".pf-why-body"), q(".pf-leave"), [...document.querySelectorAll("#view-perform .pf-how-tab")]];
    const firsts = [".pf-how-head", ".pf-how-changes span", ".pf-how-tab", ".pf-how-hear", ".pf-how-here", ".pf-hood-h", ".pf-hood-name"].map((s) => [s, words(q(s)).left]);
    if (Math.abs(middle(words(q(".pf-how-head"))) - middle(box(close))) > 1.5) wrong.push("the first row and the × are on two lines");
    for (const [s, left] of firsts) if (Math.abs(left - firsts[1][1]) > 1.5) wrong.push(`${s} starts ${(left - firsts[1][1]).toFixed(1)} px in`);
    if (new Set(tabs.map((t) => Math.round(box(t).top))).size > 1) wrong.push("the names take two lines");
    if (words(tabs.at(-1)).right > box(close).left) wrong.push("the last name is under the ×");
    if (getComputedStyle(q(".pf-faces")).opacity !== "0") wrong.push("the drawing shows through");
    const gap = box(q(".blend")).top - box(pane).bottom, under = box(pane).bottom - box(q(".pf-how-more")).bottom;
    if (gap < 7) wrong.push(`${gap.toFixed(1)} px over the switch`);
    if (gap > 9 && (under > 16 || under < 0)) wrong.push(`${under.toFixed(1)} px under its last words, ${gap.toFixed(1)} over the switch`);
    return wrong;
  };

  test("How it works says first what an offer changed, and one that lands or goes while it is read moves none of it", async ({ page, app }) => {
    await boot(page, app);
    const how = page.locator(".pf-why-body"), offer = how.locator(".pf-how-offer"), tab = how.getByRole("button", { name: "Bright" });
    await landOffer(page, app, "Choirboy", AIMED);
    for (const [width, height] of [[1280, 789], [402, 725]]) {
      await page.setViewportSize({ width, height });
      await more(page, "How it works");
      const here = `${width} × ${height}`;
      await expect(offer.locator(".pf-how-head"), here).toHaveText("On offer");
      await expect(offer.locator("li"), here).toHaveText([/rate \S.* → \S/, /attack \S.* → \S/, /decay \S.* → \S/, /cutoff \S.* → \S/i, /resonance \S.* → \S/i]); // all five, a row each
      await expect(offer.locator("li").first(), `${here}: a name starts its row`).toHaveText(/^[A-Z]/);
      // How far it went is the line's over the dials; that and where it grew
      // from are in the tooltip, and read with the offer.
      await expect(offer, here).not.toContainText(/σ|grown/);
      await expect(offer, here).toHaveAttribute("title", "grittier by 1.8σ\ngrown before it has learned your taste\nswitch over or hold B to play it");
      await expect(page.locator(".pf-offer-label"), here).toHaveText("Offer, grittier");
      await expect(page.locator(".pf-offer-aim"), here).toHaveText("grittier by 1.8σ");
      await expect(page.locator(".pf-offer-how"), here).toHaveText("grown before it has learned your taste, on offer: switch over or hold B to play it");
      await expect(offer, `${here}: on the screen, whole`).toBeInViewport({ ratio: 1 });
      await expect.poll(() => page.evaluate(HOW_LAID), `${here}: how it is laid out`).toEqual([]);
      expect(await offer.locator("ul").evaluate((e) => e.scrollWidth - e.clientWidth), `${here}: px cut`).toBeLessThanOrEqual(0);
      await leaveWell(page);
    }
    await page.setViewportSize({ width: 1280, height: 789 });
    await page.locator("#view-perform").getByRole("button", { name: "Pass" }).click();
    await more(page, "How it works");
    await expect(offer).toBeEmpty();
    const stood = await tab.boundingBox();
    const moved = async () => Math.abs((await tab.boundingBox()).y - stood.y);
    await landOffer(page, app, "Choirboy", { diff: REBUILT });
    await expect(offer.locator("li")).toHaveText(["Filter → Delay", "LFO added", "Pluck removed"]);
    expect(await moved(), "an offer landed over it, px").toBeLessThan(1);
    await page.keyboard.press("n"); // passed on, and the next one growing
    await expect(offer).toBeEmpty();
    expect(await moved(), "it went, px").toBeLessThan(1);
    // Its foot is where the words end, and goes as far as the well's as they grow.
    const edges = () => page.evaluate(() => [".pf-why-body", ".pf-leave", ".pf-well"].map((q) => { const r = document.querySelector(`#view-perform ${q}`).getBoundingClientRect(); return [r.top, r.bottom].map(Math.round); }));
    const [pane, close, well] = await edges();
    expect(well[1] - pane[1], "px of the well under it").toBeGreaterThan(60);
    await how.getByRole("button", { name: "Show more" }).click();
    await expect.poll(edges, "Show more pressed: its top, the × and its foot").toEqual([[pane[0], well[1]], close, well]);
    expect(await moved(), "Show more pressed, px").toBeLessThan(1);
    await how.getByRole("button", { name: "Show less" }).click();
    await expect.poll(edges, "Show less pressed").toEqual([pane, close, well]);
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
