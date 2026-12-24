// PERFORM in what a phone's browser bars leave (#520). Safari's take 90 to
// 130 px: 402 × 725 is a current iPhone held upright and 375 × 547 an iPhone
// SE; on their sides, 874 × 330 and 667 × 331. At each, with the keys up and
// down and the first steps' pill up and gone:
// - every pad (WANDER, OFFER, PEEK, TAKE, PASS) is whole on the screen, and a
//   press at its middle reaches it;
// - the pill stands over no control;
// - every control can be brought whole into sight, dial and name, and a press
//   at its middle reaches it: where they do not all fit, the level scrolls
//   and the pads stay at its foot;
// - nothing runs off sideways;
// - with the keys down, the well holds a face to look at, and with the pill
//   gone too nothing scrolls.
// On its side, the model view's words under the six controls stand clear of
// each other, of the names and of the pads, whichever way each leans. And on
// either, the bar that says the sound moved (KEEP, BACK) is whole on the
// name's line, over neither a long name nor SHARE; a name as long as Glass Pad
// stays whole as it comes up and SHARE stays where it was (a longer name is
// shortened, SHARE beside it).
// And a pick's receipt, carried from EVOLVE, stands over no control while the
// sound's face is up, the pill up or gone (360 × 640, 667 × 375 and
// 844 × 390 too). With the XY pad or the keys up it can: web-runtime.md
// § Toasts says where.
// Glass Pad on the wiring it ships with, whatever the seed deals.
const { test, expect, PERFORM_SEED, goLevel, landed } = require("./fixtures");

test.use({ hasTouch: true, isMobile: true });

/** The part of a box that shows: inside the window and every box that clips
 *  it. Null when none of it does. */
const SHOWN = `window.__shown = (e) => {
  const r = e.getBoundingClientRect();
  if (!r.width || !r.height || !e.checkVisibility({ visibilityProperty: true })) return null;
  const b = { left: Math.max(0, r.left), top: Math.max(0, r.top), right: Math.min(innerWidth, r.right), bottom: Math.min(innerHeight, r.bottom) };
  for (let a = e.parentElement; a; a = a.parentElement) {
    if (getComputedStyle(a).overflow === "visible") continue;
    const q = a.getBoundingClientRect();
    b.left = Math.max(b.left, q.left);
    b.top = Math.max(b.top, q.top);
    b.right = Math.min(b.right, q.right);
    b.bottom = Math.min(b.bottom, q.bottom);
  }
  return b.right - b.left > 1 && b.bottom - b.top > 1 ? b : null;
};
window.__meets = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
window.__hit = (e, r) => { const at = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2); return !!at && (at === e || e.contains(at)); };`;

const WRONG = () => {
  const { __shown: shown, __meets: meets, __hit: hit } = window;
  const says = (e) => e.getAttribute("aria-label") || e.textContent.trim();
  const out = [];
  for (const pad of document.querySelectorAll(".pf-pads > :is(button, [role=slider])")) {
    const r = pad.getBoundingClientRect();
    const b = shown(pad);
    if (!b || b.bottom < r.bottom - 1 || b.top > r.top + 1) out.push(`${says(pad)} is cut: ${b ? Math.round(b.bottom - b.top) : 0} of ${Math.round(r.height)} px`);
    else if (!hit(pad, r)) out.push(`${says(pad)} is under something`);
  }
  const pill = document.querySelector("#guide .next") && shown(document.querySelector("#guide .next"));
  for (const c of document.querySelectorAll("#view-perform :is(button, [role=slider], [role=tab])")) {
    const b = shown(c);
    if (pill && b && meets(pill, b)) out.push(`the pill is over ${says(c)}`);
  }
  if (document.documentElement.scrollWidth > innerWidth) out.push(`${document.documentElement.scrollWidth - innerWidth} px off the side`);
  return out;
};

/** The controls the pick's receipt stands over, or that it is not up. */
const UNDER_THE_RECEIPT = () => {
  const { __shown: shown, __meets: meets } = window;
  const toast = [...document.querySelectorAll("#toasts .toast:not(.out)")].find((t) => /^Picked .+ over .+/.test(t.textContent));
  if (!toast) return ["no receipt"];
  const t = toast.getBoundingClientRect();
  return [...document.querySelectorAll("#view-perform :is(button, input, [role=slider], [role=tab]), #rail button, #guide:not(.hidden) button")]
    .filter((c) => shown(c) && meets(shown(c), t))
    .map((c) => c.getAttribute("aria-label") || c.textContent.trim());
};

/** The controls that cannot be brought whole into sight. */
const OUT_OF_REACH = () => {
  const { __shown: shown, __hit: hit } = window;
  const out = [];
  for (const knob of document.querySelectorAll(".pf-deck .pf-knob")) {
    knob.scrollIntoView({ block: "nearest" });
    for (const part of [knob.querySelector("svg"), knob.querySelector(".pf-k-name")]) {
      const r = part.getBoundingClientRect();
      const b = shown(part);
      if (!b || b.bottom < r.bottom - 1 || b.top > r.top + 1 || !hit(knob, r)) out.push(`${knob.getAttribute("aria-label")}'s ${part.tagName === "svg" ? "dial" : "name"}`);
    }
  }
  document.querySelector("#view-perform").scrollTo(0, 0);
  document.querySelector(".pf-right").scrollTo(0, 0);
  return out;
};

/** The model view's words under each control, every control leaning the way
 *  `side` says, a guess: what each stands over. */
const LEANS_MEET = async (side) => {
  const { PALETTE, leanWord } = await import("/words.js");
  const { __meets: meets } = window;
  const text = (e) => {
    const range = document.createRange();
    range.selectNodeContents(e);
    const { left, right } = range.getBoundingClientRect();
    const { top, bottom } = e.getBoundingClientRect();
    return { left, right, top, bottom };
  };
  const knobs = [...document.querySelectorAll(".pf-deck .pf-knob")];
  const was = knobs.map((k) => [k.className, k.querySelector(".pf-k-leanw").textContent]);
  document.body.classList.add("model-view");
  for (const k of knobs) {
    k.classList.add("leaning", "lean-guess");
    k.querySelector(".pf-k-leanw").textContent = leanWord(PALETTE[Number(k.dataset.index)].aim, side, true);
  }
  const words = knobs.map((k) => ({ says: k.querySelector(".pf-k-leanw").textContent, box: text(k.querySelector(".pf-k-leanw")) }));
  const others = [...document.querySelectorAll(".pf-deck .pf-k-name, .pf-wander .pf-k-name, .pf-pad")].map((e) => ({ says: e.textContent.trim(), box: e.classList.contains("pf-pad") ? e.getBoundingClientRect() : text(e) }));
  const col = document.querySelector(".pf-right").getBoundingClientRect();
  const out = words.flatMap((w, i) => [
    ...(w.box.left < col.left - 0.5 || w.box.right > col.right + 0.5 ? [`"${w.says}" past the column's edge`] : []),
    ...[...words.slice(i + 1), ...others].filter((o) => meets(w.box, o.box)).map((o) => `"${w.says}" over "${o.says}"`),
  ]);
  document.body.classList.remove("model-view");
  knobs.forEach((k, i) => {
    k.className = was[i][0];
    k.querySelector(".pf-k-leanw").textContent = was[i][1];
  });
  return knobs.length < 6 ? [`${knobs.length} controls`] : out;
};

const FACE = () => ({
  well: document.querySelector(".pf-well").getBoundingClientRect().height,
  face: document.querySelector(".pf-faces > .pf-face img.face").getBoundingClientRect().height,
});

/** Glass Pad on PERFORM, by touch, on its shipped wiring. */
async function open(page, app) {
  await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
  await app.hold("perform_wired");
  await goLevel(page, "patch");
  await landed(page);
  await page.locator("#bank-btn").tap();
  await page.locator("#bank-tab-presets").tap();
  await page.locator(".bank-item", { hasText: "Glass Pad" }).first().locator(".bi-name").tap();
  await app.engine((timeout) => expect(page.locator("#rack-subject")).toContainText("Glass Pad", { timeout }), { ms: 60_000 });
  await goLevel(page, "perform");
  await landed(page);
  await app.reached();
  await page.evaluate(SHOWN);
}

for (const { width, height, minWell, minFace } of [
  { width: 402, height: 725, minWell: 140, minFace: 95 },
  { width: 375, height: 547, minWell: 80, minFace: 45 },
  { width: 874, height: 330, minWell: 140, minFace: 95 },
  { width: 667, height: 331, minWell: 140, minFace: 95 },
]) {
  test.describe(`${width} × ${height}, what a browser's bars leave`, () => {
    test.use({ viewport: { width, height } });

    test(`PERFORM's pads are whole on the screen, the pill over no control and every control in reach, the keys up or down, at ${width} × ${height}`, async ({ page, app }) => {
      await open(page, app);
      const pill = page.locator("#guide");
      await expect(pill, "the first steps' pill").toBeVisible();
      await expect.poll(() => page.evaluate(WRONG), "the keys down, the pill up").toEqual([]);
      expect(await page.evaluate(OUT_OF_REACH), "the controls out of reach, the pill up").toEqual([]);
      // Off the screen under 600 px tall, and still said.
      await expect(page.locator(".pf-pads .pf-pad.primary")).toHaveAccessibleDescription(/then peek, take or pass/);
      const { well, face } = await page.evaluate(FACE);
      expect(well, "the well's height, the pill up").toBeGreaterThanOrEqual(minWell);
      expect(face, "the face's height, the pill up").toBeGreaterThanOrEqual(minFace);
      const keys = page.locator("#keys-toggle");
      await keys.tap();
      await expect(page.locator("body")).toHaveClass(/\bkeys-open\b/);
      await expect.poll(() => page.evaluate(WRONG), "the keys up, the pill up").toEqual([]);
      expect(await page.evaluate(OUT_OF_REACH), "the controls out of reach, the keys up").toEqual([]);
      await keys.tap();
      await expect(pill, "the pill, the keys down again").toBeVisible();
      await pill.getByRole("button", { name: "Stop showing these" }).tap();
      await expect(pill).toBeHidden();
      await expect.poll(() => page.evaluate(WRONG), "the keys down, the pill gone").toEqual([]);
      await keys.tap();
      await expect(page.locator("body")).toHaveClass(/\bkeys-open\b/);
      await expect.poll(() => page.evaluate(WRONG), "the keys up, the pill gone").toEqual([]);
      expect(await page.evaluate(OUT_OF_REACH), "the controls out of reach, the keys up, the pill gone").toEqual([]);
      // With the keys down and the pill gone it is one screen: nothing to scroll.
      await keys.tap();
      await expect(page.locator("body")).not.toHaveClass(/\bkeys-open\b/);
      const past = () => page.evaluate(() => ["#view-perform", ".pf-right"].map((q) => document.querySelector(q)).map((e) => e.scrollHeight - e.clientHeight));
      await expect.poll(async () => Math.max(...(await past())), "how far PERFORM scrolls, the keys down and the pill gone").toBeLessThanOrEqual(1);
    });
  });
}

/** A pick in EVOLVE, its receipt carried to PERFORM. */
async function pick(page, app) {
  await goLevel(page, "evolve");
  await landed(page);
  await app.engine((timeout) => expect(page.locator("#choose-a")).toBeEnabled({ timeout }), { ms: 60_000 });
  const since = (await app.toasts()).length;
  // (From the keyboard: at 331 px tall EVOLVE's PICK stands under its card's
  // well, which is EVOLVE's to hold.)
  await page.locator("#choose-a").press("Enter");
  await app.toast("Picked", { since });
  await goLevel(page, "perform");
  await landed(page);
}

for (const { width, height } of [
  { width: 402, height: 725 },
  { width: 375, height: 547 },
  { width: 360, height: 640 },
  { width: 874, height: 330 },
  { width: 667, height: 331 },
  { width: 667, height: 375 },
  { width: 844, height: 390 },
]) {
  test.describe(`${width} × ${height}, a pick's receipt`, () => {
    test.use({ viewport: { width, height } });

    test(`a pick's receipt stands over none of PERFORM's controls, the first steps' pill up or gone, at ${width} × ${height}`, async ({ page, app }) => {
      await open(page, app);
      await pick(page, app);
      await expect.poll(() => page.evaluate(UNDER_THE_RECEIPT), { message: "what the receipt covers, the pill up", timeout: 5_000 }).toEqual([]);
      await expect(page.locator("#toasts .toast")).toHaveCount(0, { timeout: 15_000 });
      await page.locator("#guide").getByRole("button", { name: "Stop showing these" }).tap();
      await expect(page.locator("#guide")).toBeHidden();
      await pick(page, app);
      await expect.poll(() => page.evaluate(UNDER_THE_RECEIPT), { message: "what the receipt covers, the pill gone", timeout: 5_000 }).toEqual([]);
    });
  });
}

for (const { width, height, side } of [
  { width: 874, height: 330, side: true },
  { width: 667, height: 331, side: true },
  { width: 844, height: 390, side: true },
  { width: 667, height: 375, side: true },
  { width: 402, height: 725, side: false },
  { width: 375, height: 547, side: false },
]) {
  test.describe(`${width} × ${height}, a sound that moved`, () => {
    test.use({ viewport: { width, height } });

    test(`KEEP and BACK are whole on the name's line, over neither a long name nor SHARE, and move neither, at ${width} × ${height}`, async ({ page, app }) => {
      await open(page, app);
      // Glass Pad's own name is whole beside them, and SHARE stays put.
      const line = () => page.evaluate(() => {
        const name = document.querySelector(".pf-name");
        return { cut: name.scrollWidth - name.clientWidth, share: document.querySelector(".pf-share").getBoundingClientRect().left };
      });
      const still = await line();
      expect(still.cut, "the name's px cut at rest").toBe(0);
      await page.getByRole("slider", { name: "Bright", exact: true }).focus();
      await page.keyboard.press("ArrowUp");
      await expect(page.locator(".pf-moved")).toHaveClass(/\bon\b/);
      await expect.poll(line, "the name's line once the sound has moved, against before").toEqual(still);
      const wrong = await page.evaluate(() => {
        const { __shown: shown, __meets: meets, __hit: hit } = window;
        const name = document.querySelector(".pf-name");
        const was = name.textContent;
        name.textContent = "Nine Against Four, Once More";
        const r = (e) => e.getBoundingClientRect();
        const share = r(document.querySelector(".pf-share"));
        const line = r(document.querySelector(".pf-left"));
        const out = [...document.querySelectorAll(".pf-moved > *")].filter(shown).flatMap((b) => [
          ...(r(b).right > line.right + 0.5 || (b.matches("button") && !hit(b, r(b))) ? [`${b.textContent.trim()} is not whole`] : []),
          ...(meets(r(b), r(name)) ? [`${b.textContent.trim()} over the name`] : []),
          ...(meets(r(b), share) ? [`${b.textContent.trim()} over SHARE`] : []),
        ]);
        name.textContent = was;
        return [...out, ...(document.querySelectorAll(".pf-moved > button").length === 2 ? [] : ["KEEP and BACK are not both there"])];
      });
      expect(wrong, "what is wrong with the bar").toEqual([]);
    });
  });

  if (!side) continue;

  test.describe(`on its side, ${width} × ${height}`, () => {
    test.use({ viewport: { width, height } });

    test(`what the model view says under six controls runs into nothing, the keys up or down, at ${width} × ${height}`, async ({ page, app }) => {
      await open(page, app);
      for (const lean of [-1, 1]) expect(await page.evaluate(LEANS_MEET, lean), "the model view's words, the keys down").toEqual([]);
      // (The pill put away: the test above holds PERFORM with it up.)
      await page.locator("#guide").getByRole("button", { name: "Stop showing these" }).tap();
      await page.locator("#keys-toggle").tap();
      await expect(page.locator("body")).toHaveClass(/\bkeys-open\b/);
      for (const lean of [-1, 1]) expect(await page.evaluate(LEANS_MEET, lean), "the model view's words, the keys up").toEqual([]);
    });
  });
}
