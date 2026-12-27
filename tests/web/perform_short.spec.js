// PERFORM in what a phone's browser bars leave (#520). Safari's take 90 to
// 130 px: 402 × 725 is a current iPhone held upright and 375 × 547 an iPhone
// SE; on their sides, 874 × 330 and 667 × 331. At each, with the keys up and
// down and the first steps' pill up and gone:
// - every pad that shows is whole on the screen, and a press at its middle
//   reaches it (perform_row.spec.js has the four of them up, at every size);
// - the pill stands over no control, and the well not over the controls;
// - every control, WANDER with them, can be brought whole into sight, dial and
//   name, and a press
//   at its middle reaches it: where they do not all fit, the level scrolls
//   and the pads stay at its foot;
// - nothing runs off sideways, nor scrolls the controls' column sideways;
// - with the keys down, the well holds a face to look at, and with the pill
//   gone too nothing scrolls.
// On its side, the model view's words under the six controls stand clear of
// each other, of the names and of the pads, whichever way each leans. A name as
// long as Glass Pad is whole there.
// The same at 360 × 612 and 375 × 629, between those and 360 × 640, from which
// PERFORM held upright stands still: nothing in it scrolls, the keys up or
// down, the pill up or gone.
// How it works, on every phone held upright, is read to its last line in the
// well, a row under the hood whole in it, and once the pill has gone nothing
// else in PERFORM scrolls.
// On its side with a notch (844 × 390 with 47 px of it a side, 852 × 393 with
// 59, 874 × 330 with 62: Chromium's, by CDP) the same again, though the notch
// leaves PERFORM's columns as narrow as a window 750 px wide does: the
// controls' names apart, and Glass Pad's name whole.
// And with the keys up on its side at 874 × 330, where the pill waits off the
// screen, a step that changes is still a status a screen reader hears, and
// its × takes no focus.
// Glass Pad on the wiring it ships with, whatever the seed deals.
const { test, expect, PERFORM_SEED, goLevel, landed, notch, more } = require("./fixtures");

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
window.__hit = (e, r) => {
  const at = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
  return !!at && (at === e || e.contains(at));
};`;

const WRONG = () => {
  const { __shown: shown, __meets: meets, __hit: hit } = window;
  const says = (e) => e.getAttribute("aria-label") || e.textContent.trim();
  const out = [];
  for (const pad of document.querySelectorAll(".pf-pads [data-pad]")) {
    if (!pad.checkVisibility({ visibilityProperty: true })) continue;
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
  const deck = shown(document.querySelector(".pf-deck"));
  if (well && deck && meets(well, deck)) out.push(`the well is over the controls by ${Math.round(well.bottom - deck.top)} px`);
  const col = document.querySelector(".pf-right");
  if (col.scrollWidth > col.clientWidth && getComputedStyle(col).overflowX !== "hidden") out.push(`the controls' column scrolls ${col.scrollWidth - col.clientWidth} px sideways`);
  if (document.documentElement.scrollWidth > innerWidth) out.push(`${document.documentElement.scrollWidth - innerWidth} px off the side`);
  return out;
};

/** The controls, and Wander, that cannot be brought whole into sight and pressed, dial and
 *  name. Read once, not until it holds: a layout that
 *  came late is a fault, not a wait. */
const OUT_OF_REACH = () => {
  const { __shown: shown, __hit: hit } = window;
  const out = [];
  for (const knob of document.querySelectorAll(".pf-deck .pf-knob")) {
    knob.scrollIntoView({ block: "nearest" });
    for (const [says, part] of [["dial", knob.querySelector("svg")], ["name", knob.querySelector(".pf-k-name")]]) {
      const r = part.getBoundingClientRect();
      const b = shown(part);
      if (!b || b.bottom < r.bottom - 1 || b.top > r.top + 1 || !hit(knob, r)) out.push(`${knob.getAttribute("aria-label")}'s ${says}`);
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
  const knobs = [...document.querySelectorAll(".pf-deck .pf-knob[data-index]")];
  const was = knobs.map((k) => [k.className, k.querySelector(".pf-k-leanw").textContent]);
  document.body.classList.add("model-view");
  for (const k of knobs) {
    k.classList.add("leaning", "lean-guess");
    k.querySelector(".pf-k-leanw").textContent = leanWord(PALETTE[Number(k.dataset.index)].aim, side, true);
  }
  const words = knobs.map((k) => ({ says: k.querySelector(".pf-k-leanw").textContent, box: text(k.querySelector(".pf-k-leanw")) }));
  const others = [...document.querySelectorAll(".pf-deck .pf-k-name, .pf-wander .pf-k-sub, [data-pad]")].map((e) => ({ says: e.textContent.trim(), box: e.matches("[data-pad]") ? e.getBoundingClientRect() : text(e) }));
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

test.describe("360 × 640", () => {
  test.use({ viewport: { width: 360, height: 640 } });

  test("from 640 px tall PERFORM held upright stands still, the keys up or down, the pill up or gone, at 360 × 640", async ({ page, app }) => {
    await open(page, app);
    const pill = page.locator("#guide");
    const keys = page.locator("#keys-toggle");
    // Each part's px past its room, and whether a finger could scroll PERFORM
    // (its column may where a home bar takes its 34 px: perform_row.spec.js).
    const moves = () => page.evaluate(() => ["#view-perform", ".pf-right"].map((q) => document.querySelector(q)).filter((e) => e.scrollHeight - e.clientHeight > 1 || (e.id && getComputedStyle(e).overflowY !== "hidden")).map((e) => `${e.className}: ${e.scrollHeight} in ${e.clientHeight}`));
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

test.describe("How it works in what a browser's bars leave", () => {
  test.use({ viewport: { width: 360, height: 640 } });

  test("on a short phone held upright How it works is read to its end in the well, a row under the hood whole in it, and with the pill gone nothing else scrolls", async ({ page, app }) => {
    await open(page, app);
    await more(page, "How it works");
    const row = page.locator(".pf-hood-row").last(), end = page.locator(".pf-how-all p").last();
    // With the pill up the well is given a height to read in, and PERFORM
    // scrolls by what that takes.
    const holds = async (pill, most) => {
      for (const [width, height] of [[375, 547], [360, 600], [360, 612], [375, 629], [360, 640], [402, 725]]) {
        await page.setViewportSize({ width, height });
        const at = `at ${width} × ${height}, the pill ${pill}`;
        await row.scrollIntoViewIfNeeded();
        await expect(row, `the last row ${at}`).toBeInViewport({ ratio: 1 });
        const past = await page.locator(".pf-why-body").evaluate((b) => {
          b.scrollTo(0, b.scrollHeight);
          return ["#view-perform", ".pf-right"].map((q) => document.querySelector(q)).map((e) => e.scrollHeight - e.clientHeight);
        });
        await expect(end, `its last words ${at}`).toBeInViewport();
        expect(Math.max(...past), `how far PERFORM scrolls ${at}`).toBeLessThanOrEqual(most);
      }
    };
    await holds("up", 24);
    await page.locator("#guide").getByRole("button", { name: "Stop showing these" }).tap();
    await expect(page.locator("#guide")).toBeHidden();
    await holds("gone", 1);
  });
});

/** The sound's name cut, and the controls' names closer than 4 px. */
const NAMES_WRONG = () => {
  const text = (e) => {
    const range = document.createRange();
    range.selectNodeContents(e);
    return range.getBoundingClientRect();
  };
  const names = [...document.querySelectorAll(".pf-deck .pf-k-name")].map((e) => ({ says: e.textContent, box: text(e) }));
  const name = document.querySelector(".pf-name");
  return [
    ...(name.scrollWidth > name.clientWidth ? [`${name.textContent} is cut`] : []),
    ...names.slice(1).filter((n, i) => n.box.top < names[i].box.bottom && n.box.left - names[i].box.right < 4).map((n) => `${n.says} is under 4 px from the name before it`),
  ];
};

/** BRIGHT turned a step: the sound has moved, so Back and Keep are up. */
async function turned(page) {
  await page.getByRole("slider", { name: "Bright", exact: true }).focus();
  await page.keyboard.press("ArrowUp");
  await expect(page.locator(".pf-moved")).toHaveClass(/\bon\b/);
}

for (const [width, height] of [[874, 330], [667, 331], [844, 390], [667, 375]]) {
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

    test(`with a ${px} px notch at ${width} × ${height} PERFORM's names and pads are whole, a control turned or not`, async ({ page, app, browserName }) => {
      // eslint-disable-next-line playwright/no-skipped-test -- a notch is Chromium's safe-area override (CDP), and no other browser has one
      test.skip(browserName !== "chromium", "a notch is Chromium's safe-area override (CDP)");
      await open(page, app);
      await notch(page, px);
      await expect.poll(() => page.evaluate(WRONG), "the keys down, the pill up").toEqual([]);
      expect(await page.evaluate(OUT_OF_REACH), "the controls out of reach").toEqual([]);
      expect(await page.evaluate(NAMES_WRONG), "the names, the keys down").toEqual([]);
      for (const lean of [-1, 1]) expect(await page.evaluate(LEANS_MEET, lean), "the model view's words, the keys down").toEqual([]);
      await turned(page);
      await expect.poll(() => page.evaluate(WRONG), "the keys down, Back and Keep up").toEqual([]);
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
