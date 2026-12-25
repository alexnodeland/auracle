// PERFORM in what a phone's browser bars leave (#520). Safari's take 90 to
// 130 px: 402 × 725 is a current iPhone held upright and 375 × 547 an iPhone
// SE; on their sides, 874 × 330 and 667 × 331. At each, with the keys up and
// down and the first steps' pill up and gone:
// - every pad (WANDER, OFFER, PEEK, TAKE, PASS) is whole on the screen, and a
//   press at its middle reaches it;
// - the pill stands over no control, and the well not over the tabs under it;
// - every control can be brought whole into sight, dial and name, and a press
//   at its middle reaches it: where they do not all fit, the level scrolls
//   and the pads stay at its foot. With the keys up a toast may stand over
//   the names for its moment, never over a dial's middle (web-runtime.md
//   § Toasts), so there a name is asked past a toast, and a dial is not;
// - nothing runs off sideways, nor scrolls the controls' column sideways;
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
// The same at 360 × 612 and 375 × 629, between those and 360 × 640, from which
// PERFORM held upright stands still: nothing in it scrolls, the keys up or
// down, the pill up or gone.
// Under the hood, the other of PERFORM's two tabs, every phone held upright
// shows as many of the rows whole as it did before PERFORM was made to fit
// (three from 600 px tall, 360 × 600 too), the pill up or gone, and nothing
// in it scrolls but the rows.
// On its side with a notch (844 × 390 with 47 px of it a side, 852 × 393 with
// 59, 874 × 330 with 62: Chromium's, by CDP) the same again, though the notch
// leaves PERFORM's columns as narrow as a window 750 px wide does: the names
// over the controls whole in their column and the controls' own apart, Glass
// Pad's name whole beside KEEP and BACK, and SHARE where it was.
// And with the keys up on its side at 874 × 330, where the pill waits off the
// screen, a step that changes is still a status a screen reader hears, and
// its × takes no focus.
// Glass Pad on the wiring it ships with, whatever the seed deals.
const { test, expect, PERFORM_SEED, goLevel, landed, notch } = require("./fixtures");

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
window.__hit = (e, r, { pastToast = false } = {}) => {
  const at = document.elementsFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2).find((x) => !(pastToast && x.closest("#toasts")));
  return !!at && (at === e || e.contains(at));
};`;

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
  const well = shown(document.querySelector(".pf-well"));
  const tabs = document.querySelector(".pf-ctlhead").getBoundingClientRect();
  if (well && meets(well, tabs)) out.push(`the well is over the tabs by ${Math.round(well.bottom - tabs.top)} px`);
  const col = document.querySelector(".pf-right");
  if (col.scrollWidth > col.clientWidth && getComputedStyle(col).overflowX !== "hidden") out.push(`the controls' column scrolls ${col.scrollWidth - col.clientWidth} px sideways`);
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

/** The controls that cannot be brought whole into sight and pressed, dial and
 *  name. With the keys up (`keysUp`) a name is asked past a toast: which
 *  names one stands over turns on how long its words are and on whether it is
 *  coming, standing or going, so on how fast the machine is, and the layout is
 *  what is asked here (#730). Read once, not until it holds: a layout that
 *  came late is a fault, not a wait. */
const OUT_OF_REACH = ({ keysUp = false } = {}) => {
  const { __shown: shown, __hit: hit } = window;
  const out = [];
  for (const knob of document.querySelectorAll(".pf-deck .pf-knob")) {
    knob.scrollIntoView({ block: "nearest" });
    for (const [says, part] of [["dial", knob.querySelector("svg")], ["name", knob.querySelector(".pf-k-name")]]) {
      const r = part.getBoundingClientRect();
      const b = shown(part);
      if (!b || b.bottom < r.bottom - 1 || b.top > r.top + 1 || !hit(knob, r, { pastToast: keysUp && says === "name" })) out.push(`${knob.getAttribute("aria-label")}'s ${says}`);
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
  { width: 360, height: 612, minWell: 60, minFace: 25 },
  { width: 375, height: 629, minWell: 60, minFace: 25 },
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
      expect(await page.evaluate(OUT_OF_REACH, { keysUp: true }), "the controls out of reach, the keys up").toEqual([]);
      await keys.tap();
      await expect(pill, "the pill, the keys down again").toBeVisible();
      await pill.getByRole("button", { name: "Stop showing these" }).tap();
      await expect(pill).toBeHidden();
      await expect.poll(() => page.evaluate(WRONG), "the keys down, the pill gone").toEqual([]);
      await keys.tap();
      await expect(page.locator("body")).toHaveClass(/\bkeys-open\b/);
      await expect.poll(() => page.evaluate(WRONG), "the keys up, the pill gone").toEqual([]);
      expect(await page.evaluate(OUT_OF_REACH, { keysUp: true }), "the controls out of reach, the keys up, the pill gone").toEqual([]);
      // With the keys down and the pill gone it is one screen: nothing to scroll.
      await keys.tap();
      await expect(page.locator("body")).not.toHaveClass(/\bkeys-open\b/);
      const past = () => page.evaluate(() => ["#view-perform", ".pf-right"].map((q) => document.querySelector(q)).map((e) => e.scrollHeight - e.clientHeight));
      await expect.poll(async () => Math.max(...(await past())), "how far PERFORM scrolls, the keys down and the pill gone").toBeLessThanOrEqual(1);
    });
  });
}

test.describe("360 × 640", () => {
  test.use({ viewport: { width: 360, height: 640 } });

  test("from 640 px tall PERFORM held upright stands still, the keys up or down, the pill up or gone, at 360 × 640", async ({ page, app }) => {
    await open(page, app);
    const pill = page.locator("#guide");
    const keys = page.locator("#keys-toggle");
    // Each part's px past its room, and whether a finger could scroll it.
    const moves = () => page.evaluate(() => ["#view-perform", ".pf-right"].map((q) => document.querySelector(q)).filter((e) => e.scrollHeight - e.clientHeight > 1 || getComputedStyle(e).overflowY !== "hidden").map((e) => `${e.className}: ${e.scrollHeight} in ${e.clientHeight}`));
    const still = async (when) => {
      await expect.poll(moves, `what scrolls, ${when}`).toEqual([]);
      await expect.poll(() => page.evaluate(WRONG), when).toEqual([]);
    };
    await expect(pill, "the first steps' pill").toBeVisible();
    await still("the keys down, the pill up");
    await keys.tap();
    await expect(page.locator("body")).toHaveClass(/\bkeys-open\b/);
    await still("the keys up, the pill up");
    await pill.getByRole("button", { name: "Stop showing these" }).tap();
    await expect(pill).toBeHidden();
    await still("the keys up, the pill gone");
    await keys.tap();
    await expect(page.locator("body")).not.toHaveClass(/\bkeys-open\b/);
    await still("the keys down, the pill gone");
  });
});

/** Under the hood: how many of the rows are whole on the screen, how tall the
 *  well is, and how far PERFORM itself scrolls. */
const HOOD = () => {
  const { __shown: shown, __hit: hit } = window;
  const whole = [...document.querySelectorAll(".pf-hood-row")].filter((e) => {
    const r = e.getBoundingClientRect();
    const b = shown(e);
    return b && b.top <= r.top + 1 && b.bottom >= r.bottom - 1 && hit(e, r);
  });
  const past = ["#view-perform", ".pf-right"].map((q) => document.querySelector(q)).map((e) => e.scrollHeight - e.clientHeight);
  return { rows: whole.length, well: document.querySelector(".pf-well").getBoundingClientRect().height, scrolls: Math.max(...past) };
};

test.describe("under the hood in what a browser's bars leave", () => {
  test.use({ viewport: { width: 360, height: 640 } });

  test("under the hood a short phone held upright shows its rows whole, as many as a taller one, and only they scroll", async ({ page, app }) => {
    await open(page, app);
    const holds = async (pill, sizes) => {
      for (const [width, height, rows] of sizes) {
        await page.setViewportSize({ width, height });
        const at = `at ${width} × ${height}, the pill ${pill}`;
        await expect.poll(async () => (await page.evaluate(HOOD)).rows, `the rows whole ${at}`).toBeGreaterThanOrEqual(rows);
        const { well, scrolls } = await page.evaluate(HOOD);
        expect(well, `the well's height ${at}`).toBeGreaterThanOrEqual(60);
        expect(scrolls, `how far PERFORM scrolls ${at}`).toBeLessThanOrEqual(1);
      }
    };
    await page.getByRole("tab", { name: "under the hood" }).tap();
    const tall = [[360, 600, 3], [360, 612, 3], [375, 629, 3], [360, 640, 3], [402, 725, 4]];
    await holds("up", [[375, 547, 2], ...tall]);
    await page.locator("#guide").getByRole("button", { name: "Stop showing these" }).tap();
    await expect(page.locator("#guide")).toBeHidden();
    await holds("gone", [[375, 547, 3], ...tall]);
  });
});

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

/** Glass Pad's name and SHARE on the head's line: the px of the name cut, and
 *  where SHARE starts. */
const LINE = () => {
  const name = document.querySelector(".pf-name");
  return { cut: name.scrollWidth - name.clientWidth, share: document.querySelector(".pf-share").getBoundingClientRect().left };
};

/** What is wrong with KEEP and BACK beside a long name. */
const BAR_WRONG = () => {
  const { __shown: shown, __meets: meets, __hit: hit } = window;
  const name = document.querySelector(".pf-name");
  const was = name.textContent;
  name.textContent = "Nine Against Four, Once More";
  const r = (e) => e.getBoundingClientRect();
  const share = r(document.querySelector(".pf-share"));
  const line = r(document.querySelector(".pf-left"));
  const bar = [...document.querySelectorAll(".pf-moved > *")].filter(shown);
  const out = bar.flatMap((b) => [
    ...(r(b).right > line.right + 0.5 || (b.matches("button") && !hit(b, r(b))) ? [`${b.textContent.trim()} is not whole`] : []),
    ...(meets(r(b), r(name)) ? [`${b.textContent.trim()} over the name`] : []),
    ...(meets(r(b), share) ? [`${b.textContent.trim()} over SHARE`] : []),
  ]);
  name.textContent = was;
  const there = bar.filter((b) => b.matches("button")).length;
  return there === 2 ? out : [...out, `${there} of KEEP and BACK on the screen`];
};

/** The names over the controls (the tabs, ARRANGE, HOW IT WORKS) past their
 *  column or cut, and the controls' own names closer than 4 px. */
const NAMES_WRONG = () => {
  const text = (e) => {
    const range = document.createRange();
    range.selectNodeContents(e);
    return range.getBoundingClientRect();
  };
  const col = document.querySelector(".pf-right").getBoundingClientRect();
  const heads = [...document.querySelectorAll(".pf-ctlhead [role=tab], .pf-actions .pf-disclose")].filter((e) => e.getClientRects().length);
  const names = [...document.querySelectorAll(".pf-deck .pf-k-name")].map((e) => ({ says: e.textContent, box: text(e) }));
  return [
    ...(heads.length === 4 ? [] : [`${heads.length} names over the controls`]),
    ...heads.filter((e) => text(e).right > col.right + 0.5 || e.scrollWidth > e.clientWidth + 1).map((e) => `${e.textContent.trim()} is cut, ${Math.round(text(e).right - col.right)} px past the column`),
    ...names.slice(1).filter((n, i) => n.box.top < names[i].box.bottom && n.box.left - names[i].box.right < 4).map((n) => `${n.says} is under 4 px from the name before it`),
  ];
};

/** BRIGHT turned: KEEP and BACK come up on the name's line and move neither
 *  the name nor SHARE. What is wrong with the two (`BAR_WRONG`). */
async function movedBar(page) {
  const still = await page.evaluate(LINE);
  expect(still.cut, "the name's px cut at rest").toBe(0);
  await page.getByRole("slider", { name: "Bright", exact: true }).focus();
  await page.keyboard.press("ArrowUp");
  await expect(page.locator(".pf-moved")).toHaveClass(/\bon\b/);
  await expect.poll(() => page.evaluate(LINE), "the name's line once the sound has moved, against before").toEqual(still);
  return page.evaluate(BAR_WRONG);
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
      expect(await movedBar(page), "what is wrong with KEEP and BACK").toEqual([]);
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

for (const [width, height, px] of [[844, 390, 47], [852, 393, 59], [874, 330, 62]]) {
  test.describe(`on its side with a notch, ${width} × ${height}`, () => {
    test.use({ viewport: { width, height } });

    test(`with a ${px} px notch at ${width} × ${height} PERFORM's names and pads are whole, and KEEP and BACK move neither the name nor SHARE`, async ({ page, app, browserName }) => {
      // eslint-disable-next-line playwright/no-skipped-test -- a notch is Chromium's safe-area override (CDP), and no other browser has one
      test.skip(browserName !== "chromium", "a notch is Chromium's safe-area override (CDP)");
      await open(page, app);
      await notch(page, px);
      await expect.poll(() => page.evaluate(WRONG), "the keys down, the pill up").toEqual([]);
      expect(await page.evaluate(OUT_OF_REACH), "the controls out of reach").toEqual([]);
      expect(await page.evaluate(NAMES_WRONG), "the names, the keys down").toEqual([]);
      for (const lean of [-1, 1]) expect(await page.evaluate(LEANS_MEET, lean), "the model view's words, the keys down").toEqual([]);
      expect(await movedBar(page), "what is wrong with KEEP and BACK").toEqual([]);
      await page.locator("#keys-toggle").tap();
      await expect(page.locator("body")).toHaveClass(/\bkeys-open\b/);
      await expect.poll(() => page.evaluate(WRONG), "the keys up, the pill up").toEqual([]);
      expect(await page.evaluate(NAMES_WRONG), "the names, the keys up").toEqual([]);
      for (const lean of [-1, 1]) expect(await page.evaluate(LEANS_MEET, lean), "the model view's words, the keys up").toEqual([]);
    });
  });
}

test.describe("874 × 330, the keys up", () => {
  test.use({ viewport: { width: 874, height: 330 } });

  test("a first step that changes while the keys have the pill off the screen is still a status, its × out of reach", async ({ page, app }) => {
    await open(page, app);
    const pill = page.locator("#guide");
    const x = pill.getByRole("button", { name: "Stop showing these" });
    await expect(x).toBeVisible();
    await expect(pill.locator(".pf-step")).toHaveAttribute("data-step", "play");
    await page.locator("#keys-toggle").tap();
    await expect(page.locator("body")).toHaveClass(/\bkeys-open\b/);
    await expect.poll(() => page.evaluate(() => window.__shown(document.querySelector("#guide .next"))), "the pill on the screen").toBeNull();
    await expect(x, "its ×, to a screen reader or a Tab").toHaveCount(0);
    await page.locator('#piano [data-note="60"]').tap();
    await expect(pill.locator(".pf-step")).not.toHaveAttribute("data-step", "play");
    // By role: what is out of the accessibility tree is not found.
    await expect(pill.getByRole("status")).toContainText(/\S/);
    await page.locator("#keys-toggle").tap();
    await expect(x, "the pill, the keys down again").toBeVisible();
  });
});
