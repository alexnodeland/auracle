// A toast stands on the header's line, and never covers a control but the
// line's own (#770, #517, #604), or on a phone on its side just under it, and
// covers none of those (#782). On the narrowest of phones, where the header is
// two rows, it stands on the second, over the switch alone.
//
// Toasts used to look for a spot clear of every control at each level. A small
// phone has none, and each level that changed under a toast was one more way to
// be wrong: EVOLVE POOL under every pick's receipt, the bank's PRESETS under
// the first toast of a visit. Now there is one place, at every level and size:
// the header's line, beside ▶, where the sound's name is, for a few seconds.
//
// What this claims, at an iPhone's four sizes in Safari (402 × 725, 375 × 547,
// 874 × 330, 667 × 331), the narrowest of phones (320 × 568, and 349 × 700, the
// widest whose header is two rows), a tablet both ways and a desk:
//
// - A pick's receipt stands within the header at every level, whole, its action
//   in reach, and over nothing but the line: every control of the level, the
//   places, the pill, the keys, the bank, and the line's ▶, bank and Find, has
//   its own middle, and so does Stop while a generation runs (RFC-012 rule 6).
//   The switch and … make way on a phone held upright alone. There, beside
//   Stop, two long names take a line more than the header holds, over nothing.
//   No part of its action is under anything, not its middle alone, and nothing
//   solid is drawn over its words: the header once was (#817).
// - Under 350 px wide it stands on the switch's own row, under ▶'s, its left edge
//   the capsule's: the switch alone makes way, and …, the name, ▶ and Stop have
//   their own middles, with a generation running or not.
// - On a phone on its side (874 × 330, 667 × 331) it stands under the line, its
//   left edge the capsule's, and every control on the line has its own middle:
//   the name, Stop, the places, the switch, Keys. It is over the top of the level, but never
//   over EVOLVE's PLAY and PICK, the keys up or down, however long it is.
// - A toast too long for the line's height is whole too, and grows down over
//   what is under the line; ▶ and Stop stay in reach beside it.
// - A press that began on the line before a toast came is the line's: ▶ plays,
//   the name opens its sheet. As the toast comes, a press there still reaches
//   the name; as it starts to go, the name is back and the toast takes none.
// - With the bank's sheet, one of the header's sheets or ⌘K's list open, a
//   toast is over them, covers nothing in them, and its action works. A toast
//   that comes in a header's sheet is in that sheet, where a screen reader
//   hears it (the sheet is modal).
// - A finger's swipe up puts it away; on a phone on its side, where it can stand
//   over PERFORM's KEEP, KEEP takes the next tap.
//
// What it does not claim: the queue's order and its count (toasts.test.mjs),
// how long a press stays the line's (toast-view.test.mjs), or the page in the
// two other browsers' own drawing (this file passes in all three).
const { test, expect, PERFORM_SEED, goLevel, atLevel, landed, setKeys, stopUp } = require("./fixtures");

const LEVELS = ["evolve", "perform", "patch", "taste", "learning"];
const SIZES = [
  { width: 402, height: 725, touch: true, upright: true },
  { width: 375, height: 547, touch: true, upright: true },
  { width: 874, height: 330, touch: true, side: true },
  { width: 667, height: 331, touch: true, side: true },
  { width: 320, height: 568, touch: true, second: true },
  { width: 349, height: 700, touch: true, second: true },
  { width: 820, height: 1106, touch: true },
  { width: 1180, height: 746, touch: true },
  { width: 1440, height: 900 },
];
const RECEIPT = "^Picked .+ over .+";
const sized = ({ width, height, touch }) => ({
  viewport: { width, height },
  hasTouch: !!touch,
  isMobile: [async ({ browserName }, use) => use(!!touch && browserName !== "firefox"), { scope: "test" }],
});

/** What is wrong with the toast saying `words` as it stands: `[]` when it
 *  stands on the line and covers nothing but `under`, the line's own controls it
 *  may stand over. `taller`: its words may need a line more than the header has
 *  room for. `grows`: they may be as long as they like, and only the line's own
 *  controls are asked about. `side`: it stands under the line instead, over the
 *  level's own, but for a pair's PLAY and PICK. `second`: it stands on the
 *  header's second row, under the capsule's. */
const WRONG = ({ words, under, taller, grows, side, second }) => {
  const toast = [...document.querySelectorAll("#toasts .toast")].find((t) => !t.classList.contains("out") && new RegExp(words).test(t.querySelector(".toast-msg").textContent));
  if (!toast) return [`no toast saying ${words}`];
  const t = toast.getBoundingClientRect(), line = document.getElementById("header").getBoundingClientRect();
  const out = [];
  const name = (e) => (e ? `${e.id ? `#${e.id}` : `.${[...e.classList].join(".")}`} "${(e.getAttribute("aria-label") || e.textContent || "").trim().replace(/\s+/g, " ").slice(0, 28)}"` : "nothing");
  if (toast.classList.contains("fresh") || !("over" in document.getElementById("toasts").dataset)) out.push("it has only just come");
  if (t.left < 0 || t.right > innerWidth || t.top < line.top) out.push("it is off the screen");
  const capsule = document.getElementById("inhand").getBoundingClientRect();
  if ((side || second) && (Math.abs(t.left - capsule.left) > 1 || t.top < capsule.bottom || t.top > capsule.bottom + 12)) out.push(`it stands ${Math.round(t.left - capsule.left)} px along from the capsule and ${Math.round(t.top - capsule.bottom)} under it`);
  // Its box is as wide as a toast may be: beside a short one the level has its presses.
  const box = document.getElementById("toasts");
  if (side && box.contains(document.elementFromPoint(Math.min(t.right + 6, innerWidth - 2), (t.top + t.bottom) / 2))) out.push("a press beside it is the toasts'");
  if (!side && !grows && !taller && t.bottom > line.bottom) out.push(`it stands ${Math.round(t.bottom - line.bottom)} px under the line`);
  // Its words, by the boxes they are drawn in: a font's own box is a px or two
  // taller than a line of them.
  const drawn = document.createRange();
  drawn.selectNodeContents(toast.querySelector(".toast-msg"));
  if ([...drawn.getClientRects()].some((r) => r.left < t.left || r.right > t.right || r.top < t.top - 3 || r.bottom > t.bottom + 3)) out.push("its words are cut");
  // Nothing solid is drawn over them. The header stands over a toast and takes
  // no press there, so a press can't tell: for a moment everything takes one.
  const all = document.head.appendChild(document.createElement("style"));
  all.textContent = "* { pointer-events: auto !important; }";
  for (const r of drawn.getClientRects()) {
    const there = document.elementsFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
    const over = there.slice(0, there.findIndex((e) => toast.contains(e))).find((e) => e.checkVisibility({ opacityProperty: true }) && getComputedStyle(e).backgroundColor !== "rgba(0, 0, 0, 0)");
    if (over || !there.includes(toast)) out.push(`its words are under ${name(over)}`);
  }
  all.remove();
  // Whose a press at the middle of `e` is, by the part of it that shows.
  const seen = (e) => {
    const b = e.getBoundingClientRect();
    const r = { left: b.left, top: b.top, right: b.right, bottom: b.bottom };
    for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (cs.overflowX === "visible" && cs.overflowY === "visible") continue;
      const c = p.getBoundingClientRect();
      Object.assign(r, { left: Math.max(r.left, c.left), top: Math.max(r.top, c.top), right: Math.min(r.right, c.right), bottom: Math.min(r.bottom, c.bottom) });
    }
    return r.right - r.left > 1 && r.bottom - r.top > 1 && e.checkVisibility({ visibilityProperty: true }) ? r : null;
  };
  const reached = (e, r = seen(e)) => { const hit = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2); return hit && (hit === e || e.contains(hit)) ? null : hit; };
  const ofTheLine = "#inhand-play, #sound-btn, #bank-btn, #places button, #depth .on button, #keys-toggle, #cmdk-btn, #model-btn, #more-btn, #job-stop";
  for (const e of [...document.querySelectorAll(ofTheLine)].filter((e) => !under.some((q) => e.closest(q)) && seen(e))) {
    const hit = reached(e);
    if (hit !== null) out.push(`a press on ${name(e)} reaches ${name(hit)}`);
    if (Number(getComputedStyle(e).opacity) < 1) out.push(`${name(e)} is unseen`);
  }
  const action = toast.querySelector(".toast-undo");
  // Its action from end to end and from top to bottom, not at its middle alone:
  // it was once partly under ….
  if (action) {
    const { left, right, top, bottom } = action.getBoundingClientRect(), x = (left + right) / 2, y = (top + bottom) / 2;
    for (const [px, py] of [[left + 4, y], [(left + x) / 2, y], [x, y], [(right + x) / 2, y], [right - 4, y], [x, top + 3], [x, bottom - 3]]) {
      const hit = document.elementFromPoint(px, py);
      if (!action.contains(hit)) out.push(`a press on its action, ${Math.round(px - left)} px along and ${Math.round(py - top)} down, reaches ${name(hit)}`);
    }
    // The count of those waiting has no place on it.
    const count = toast.querySelector(".toast-stack")?.getBoundingClientRect();
    if (count && count.width && count.right > left && count.left < right) out.push("the count of those waiting is over its action");
  }
  if (grows && !side) return out;
  const controls = [...document.querySelectorAll(side ? ".view.on :is(#play-a, #choose-a, #play-b, #choose-b)" : "button, a[href], input:not([type=hidden]), select, textarea, [role=slider], [role=tab], [tabindex='0']")]
    .filter((e) => !e.closest("#header, #toasts, dialog, .view:not(.on)"));
  for (const e of controls) {
    const r = seen(e);
    if (r && r.left < t.right - 0.5 && r.right > t.left + 0.5 && r.top < t.bottom - 0.5 && r.bottom > t.top + 0.5) out.push(`it stands over ${name(e)}`);
  }
  return out;
};
const wrong = (page, words, { upright = false, taller = false, grows = false, side = false, second = false } = {}) => page.evaluate(WRONG, { words, taller, grows, side, second, under: side ? [] : second ? ["#depth"] : ["#sound-btn", ...(upright ? ["#depth", "#more-btn"] : [])] });
const stands = (page, words, how, what) => expect.poll(() => wrong(page, words, how), { message: what, timeout: 5_000 }).toEqual([]);

/** Go to `level` by the keyboard, whatever a toast is over. */
const DIGITS = { perform: ["1"], patch: ["1", "1"], evolve: ["2"], taste: ["3"], learning: ["3", "3"] };
async function byKeys(page, level) {
  for (const d of DIGITS[level]) await page.keyboard.press(`Alt+Digit${d}`);
  await atLevel(page, level);
  await landed(page);
}

/** Pick A once its pair is up, and wait for the receipt. */
async function pick(page, app) {
  await goLevel(page, "evolve");
  const choose = page.locator("#choose-a");
  await app.engine((timeout) => expect(choose).toBeEnabled({ timeout }), { ms: 30_000 });
  await choose.click();
  await expect(receipt(page)).toBeVisible();
}
const receipt = (page) => page.locator("#toasts .toast:not(.out)", { hasText: /^Picked .+ over .+/ });

/** Any words, as a toast: a request the engine could not finish is said in
 *  the engine's own. */
const say = (app, words) => app.inject({ type: "engine_error", request: "a test", message: words });
const SAID = "a test";
/** Longer than any message the app says now (the longest fits two lines at
 *  375 px: apps/web/tests/message-lines.test.mjs), so that the toast must grow. It was
 *  ⚡ refused, with the sound's name. */
const LONGEST = "a knob is on its stop, or the patch is deeper than the model scores. Nudge a knob off its stop, or take a module out, and try again.";

/** A generation that began and has not ended: its request never reaches the
 *  engine. */
async function breed(page, app) {
  await goLevel(page, "evolve");
  await page.locator("#evolve-btn").click();
  await app.inject({ type: "refine_progress", generation: 1, done: 3, total: 10, eta: 54_000, farm: true });
  await stopUp(page);
}

for (const size of SIZES) {
  const { width, height, upright, side, second } = size;

  test.describe(`${width} × ${height}`, () => {
    test.use(sized(size));

    test(`at ${width} × ${height} a pick's receipt stands ${side ? "just under the header's line" : second ? "on the header's second row, over the switch alone," : "on the header's line"} at every level, over nothing else, with ▶ in reach, and Stop while a generation runs`, async ({ page, app }) => {
      await app.stall("refine");
      await app.boot();
      for (const level of LEVELS) {
        await pick(page, app);
        await byKeys(page, level);
        await stands(page, RECEIPT, { upright, side, second }, `a pick's receipt at ${level}`);
      }
      await breed(page, app);
      await pick(page, app);
      await stands(page, RECEIPT, { upright, side, second, taller: upright }, "a pick's receipt while a generation runs");
      await say(app, LONGEST);
      await stands(page, SAID, { upright, side, second, grows: true }, "a long toast while a generation runs");
      // Its press is still its own.
      await page.locator("#job-stop").click();
      await expect.poll(() => app.sent("refine_stop"), "Stop, under a toast").toHaveLength(1);
    });
  });
}

for (const size of SIZES.filter((s) => s.side)) {
  const { width, height } = size;

  test.describe(`with the keys up, ${width} × ${height}`, () => {
    test.use(sized(size));

    test(`at ${width} × ${height} with the keys up a toast covers neither the line nor a pair's PLAY and PICK, and goes at the end of its time`, async ({ page, app }) => {
      await app.stall("refine");
      await app.boot();
      await setKeys(page, "up");
      await pick(page, app);
      await stands(page, RECEIPT, { side: true }, "a pick's receipt");
      await expect(receipt(page), "gone by itself").toHaveCount(0, { timeout: 12_000 });
      await setKeys(page, "down");
      await breed(page, app);
      await setKeys(page, "up");
      await say(app, LONGEST);
      await stands(page, SAID, { side: true, grows: true }, "the longest, while a generation runs");
    });
  });
}

for (const size of [SIZES[1], SIZES.at(-1)]) {
  const { width, height } = size;

  test.describe(`the line's presses, ${width} × ${height}`, () => {
    test.use(sized(size));

    test(`at ${width} × ${height} a press that began on the line before a toast came is the line's, and the name is back as it starts to go`, async ({ page, app }) => {
      await app.boot();
      await expect(page.locator("#toasts .toast"), "the visit's own toasts gone").toHaveCount(0, { timeout: 60_000 });
      await expect(page.locator("#inhand-play")).toBeEnabled();
      // Whose a press at the name's middle is, as a toast comes and as it
      // starts to go, read in the page before anything is drawn.
      await page.evaluate(() => {
        const at = (window.__at = []);
        const name = document.getElementById("live-label").getBoundingClientRect();
        const whose = () => document.elementFromPoint((name.left + name.right) / 2, (name.top + name.bottom) / 2)?.closest("#sound-btn, .toast")?.id || "the toast";
        new MutationObserver((all) => {
          for (const m of all) {
            if (m.type === "childList" && m.addedNodes.length) at.push(["came", whose()]);
            else if (m.target.classList.contains("out")) at.push(["going", whose(), getComputedStyle(document.getElementById("live-label")).opacity]);
          }
        }).observe(document.getElementById("toasts"), { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
      });
      const down = async (selector) => {
        const b = await page.locator(selector).boundingBox();
        await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
        await page.mouse.down();
      };
      const up = page.locator("#toasts .toast:not(.out)", { hasText: SAID });
      await down("#live-label");
      await say(app, "nothing changed");
      await expect(up).toBeVisible();
      await page.mouse.up();
      await expect(page.locator("#sound-sheet"), "the name's own press").toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.locator("#sound-sheet")).toBeHidden();
      // Settled, it has the presses there.
      await stands(page, SAID, { upright: size.upright, grows: true }, "the toast over the name");
      expect(await page.evaluate(() => { const r = document.getElementById("live-label").getBoundingClientRect(); return !!document.elementFromPoint(r.left + 4, (r.top + r.bottom) / 2)?.closest(".toast"); })).toBe(true);
      await expect.poll(() => page.evaluate(() => window.__at), { timeout: 15_000 }).toEqual([["came", "sound-btn"], ["going", "sound-btn", "1"]]);
      // ▶, held as one comes, plays as it is let go.
      await down("#inhand-play");
      await say(app, "nothing changed");
      await expect(up).toBeVisible();
      await page.mouse.up();
      await expect(page.locator("#inhand-play")).toHaveClass(/\bplaying\b/);
    });
  });
}

for (const size of [{ width: 375, height: 667, touch: true }, { width: 390, height: 844, touch: true }, SIZES[0], SIZES[1], SIZES[3], SIZES[4]]) {
  const { width, height } = size;

  test.describe(`the bank's sheet, ${width} × ${height}`, () => {
    test.use(sized(size));

    test(`at ${width} × ${height} the bank's sheet opened under a toast has all its controls, and the toast's action works over it`, async ({ page, app }) => {
      await app.boot();
      await pick(page, app);
      await page.locator("#bank-btn").tap();
      await expect(page.locator("body")).toHaveClass(/\bbank-open\b/);
      await expect.poll(() => page.locator("#bank").evaluate((el) => el.getAnimations().length), "the sheet has slid in").toBe(0);
      const covered = () => page.evaluate(() => {
        const up = document.querySelector("#toasts .toast:not(.out)");
        if (!up) return ["no toast"];
        const t = up.getBoundingClientRect(), a = up.querySelector(".toast-undo").getBoundingClientRect();
        const under = [...document.querySelectorAll("#bank button, #bank input")].filter((e) => {
          const r = e.getBoundingClientRect();
          return e.checkVisibility() && r.width && r.left < t.right && r.right > t.left && r.top < t.bottom && r.bottom > t.top;
        });
        const hit = document.elementFromPoint((a.left + a.right) / 2, (a.top + a.bottom) / 2);
        return [...under.map((e) => `${e.id || e.className} is under it`), ...(hit?.closest(".toast-undo") ? [] : [`a press on its action reaches ${hit?.id || hit?.className}`])];
      });
      await expect.poll(covered, { message: "what the toast covers in the bank", timeout: 4_000 }).toEqual([]);
      await receipt(page).locator(".toast-undo").tap();
      await expect(receipt(page), "the pick taken back").toHaveCount(0, { timeout: 2_000 });
      await expect(page.locator("body"), "the sheet stays").toHaveClass(/\bbank-open\b/);
    });
  });
}

for (const size of [SIZES[0], SIZES.at(-1)]) {
  const { width, height } = size;

  test.describe(`the header's sheets and ⌘K's list, ${width} × ${height}`, () => {
    test.use(sized(size));

    test(`at ${width} × ${height} a toast's action works over a sheet and over ⌘K's list, and what is said in a sheet is in it`, async ({ page, app }) => {
      await app.boot();
      const sheet = page.locator("#sound-sheet");
      await pick(page, app);
      await page.locator("#sound-btn").press("Enter"); // from the keyboard, the name under the toast
      await expect(sheet).toBeVisible();
      await receipt(page).locator(".toast-undo").click();
      await expect(receipt(page), "the pick taken back over the sheet").toHaveCount(0, { timeout: 2_000 });
      await expect(sheet, "the sheet stays").toBeVisible();
      await sheet.getByRole("button", { name: /^4/ }).click();
      await expect(sheet.locator(".toast-msg"), "said in the sheet").toHaveText(/4★\./);
      await expect.poll(() => page.evaluate(() => { const t = document.querySelector("#toasts .toast:not(.out) .toast-msg"); const r = t?.getBoundingClientRect(); return !!t && document.elementFromPoint(r.left + 4, r.top + 6)?.closest(".toast") === t.parentElement; }), "over the sheet's own shade").toBe(true);
      await page.keyboard.press("Escape");
      await expect(sheet).toBeHidden();
      await expect(page.locator("body > #toasts"), "and back on the page after it").toHaveCount(1);

      await pick(page, app);
      await page.keyboard.press("ControlOrMeta+k");
      await expect(page.locator("#cmdk")).toBeVisible();
      await receipt(page).locator(".toast-undo").click();
      await expect(receipt(page), "the pick taken back over ⌘K's list").toHaveCount(0, { timeout: 2_000 });
    });
  });
}

/** The browser's own finger, down on the words of `toast` and 24 px up. Hands back
 *  how to ask what it left: whether the toast itself went, and as swiped
 *  (`SWIPED`). The element is held: a toast whose window ran out leaves too, and
 *  nothing but a swipe marks it. */
const SWIPED = { swiped: true, onScreen: false };
async function swipeUp(page, toast) {
  const swiped = await toast.elementHandle();
  const box = await toast.locator(".toast-msg").boundingBox();
  const [x, y] = [Math.round(box.x + 20), Math.round(box.y + box.height / 2)];
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  const finger = (type, dy) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: dy == null ? [] : [{ x, y: y - dy, id: 1 }] });
  await finger("touchStart", 0);
  for (const dy of [8, 16, 24]) await finger("touchMove", dy);
  await finger("touchEnd");
  return () => swiped.evaluate((el) => ({ swiped: el.classList.contains("swiped"), onScreen: el.isConnected }));
}

test.describe("a phone, 402 × 725", () => {
  test.use(sized(SIZES[0]));

  test("a finger's swipe up puts a toast away", async ({ page, app, browserName }) => {
    // eslint-disable-next-line playwright/no-skipped-test -- a finger of the browser's own is Chromium's (CDP)
    test.skip(browserName !== "chromium", "a finger of the browser's own is Chromium's (CDP)");
    await app.boot();
    await pick(page, app);
    await stands(page, RECEIPT, { upright: true }, "the receipt");
    const left = await swipeUp(page, receipt(page));
    await expect.poll(left, { message: "the receipt, swiped up", timeout: 2_000 }).toEqual(SWIPED);
  });
});

for (const size of SIZES.filter((s) => s.side)) {
  const { width, height } = size;

  test.describe(`over PERFORM's KEEP, ${width} × ${height}`, () => {
    test.use(sized(size));

    test(`at ${width} × ${height} a toast that stands over PERFORM's KEEP goes with a finger's swipe up, and the next tap is KEEP's`, async ({ page, app, browserName }) => {
      // eslint-disable-next-line playwright/no-skipped-test -- a finger of the browser's own is Chromium's (CDP)
      test.skip(browserName !== "chromium", "a finger of the browser's own is Chromium's (CDP)");
      await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
      await page.locator("#bank-btn").tap();
      await app.openOnPerform("Glass Pad");
      await expect(page.locator("#toasts .toast"), "the toasts of opening it gone").toHaveCount(0, { timeout: 60_000 });
      await page.getByRole("slider", { name: "Bright", exact: true }).focus();
      await page.keyboard.press("ArrowUp");
      await expect(page.locator(".pf-moved")).toHaveClass(/\bon\b/);
      const keep = page.locator(".pf-moved .pf-keep");
      /** Whose a press at KEEP's middle is. */
      const whose = () => keep.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2)?.closest(".pf-keep, .toast")?.classList[0];
      });
      await say(app, LONGEST);
      await expect.poll(whose, "a press on KEEP, under the toast").toBe("toast");
      const left = await swipeUp(page, page.locator("#toasts .toast:not(.out)", { hasText: SAID }));
      await expect.poll(left, { message: "the toast, swiped up", timeout: 2_000 }).toEqual(SWIPED);
      expect(await whose(), "a press on KEEP, the toast gone").toBe("btn");
      await keep.tap();
      await app.engine((timeout) => expect(page.locator("#toasts")).toContainText("Kept: this is home now.", { timeout }), { ms: 15_000 });
    });
  });
}
