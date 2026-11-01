// The model view's tag covers no control, no heading and nothing the view
// says (#525).
//
// The tag ("what it believes, from 8 picks", "still guessing · 6 more picks
// and it fits") stood centered under the menu bar whatever was there: over
// the top half of KEEP and BACK at 1440 × 900, over PERFORM's CONTROLS
// heading at 1280 × 720, and over each level's title on a phone. It takes no
// pointer, so the buttons still worked, but their words were covered while
// the view was up. It stands now in the free spot nearest the top (main.js
// `placeModelTag`, toasts.js `placeLane`'s `"head"`): in the menu bar's band
// where it has room, else the level's first free strip, which differs level
// to level.
//
// What this claims, at each level, with PERFORM's sound moved from home so
// KEEP and BACK are up and the view held up with ⌥, at 1440 × 900, 1280 ×
// 720, 820 × 1180 (a tablet, by finger), 390 × 844, 375 × 667 and 844 × 390
// (a phone on its side): once its rise has played out, the tag's box meets
// no control the level, the rail, the guide pill and the menu bar show
// (those drawn on TASTE's map and PATCH's rack aside, as the toasts' are),
// no heading (each level's title and the lines read with it, PERFORM's
// share button, KEEP/BACK and CONTROLS, EVOLVE's pips, line and small map,
// the panels' labels), and nothing the view itself draws (PATCH's worth
// chips, EVOLVE's guess on a card, TASTE's legend, PERFORM's leans), and it
// never stands aside unseen. Where no strip is free (PERFORM at 375 × 667,
// whose band under the pads is the first steps' pill's), the pill makes way
// for it, as it does for a toast (the maintainer's call of 2026-11-01): the
// tag stands in the pill's place, the pill unseen while it does, and back
// once the view goes; and, the view tapped on, back once the tag has said
// its words and settled away.
//
// What it does not claim: where exactly it stands (toasts.test.mjs holds
// `placeLane`'s choices), or a toast beside it (the lane keeps clear of the
// tag while it says its words, `laneObstacles`).
const { test, expect, goLevel } = require("./fixtures");

const LEVELS = ["perform", "patch", "evolve", "taste", "learning"];

/** Everything the tag at rest covers; ["stands aside"] when it stands
 *  aside unseen with its words still a status, and ["rising"] while its
 *  rise plays. */
const UNDER_THE_TAG = () => {
  const tag = document.getElementById("model-tag");
  if (!document.body.classList.contains("model-view")) return ["the view is down"];
  if (tag.classList.contains("aside")) {
    const said = tag.getAttribute("role") === "status" && tag.textContent.trim().length > 0;
    return [getComputedStyle(tag).opacity === "0" && said ? "stands aside" : "stands aside, but seen or silent"];
  }
  if (tag.getAnimations().length || getComputedStyle(tag).opacity !== "1") return ["rising"];
  const t = tag.getBoundingClientRect();
  const meets = (r) => r.left < t.right - 0.5 && r.right > t.left + 0.5 && r.top < t.bottom - 0.5 && r.bottom > t.top + 0.5;
  // The part of `e` on screen: its box cut by every pane around it that
  // clips, or null when none of it shows.
  const seen = (e) => {
    const b = e.getBoundingClientRect();
    let r = { left: b.left, top: b.top, right: b.right, bottom: b.bottom };
    for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (cs.overflowX === "visible" && cs.overflowY === "visible") continue;
      const c = p.getBoundingClientRect();
      r = { left: Math.max(r.left, c.left), top: Math.max(r.top, c.top), right: Math.min(r.right, c.right), bottom: Math.min(r.bottom, c.bottom) };
    }
    return r.right - r.left > 1 && r.bottom - r.top > 1 ? r : null;
  };
  const shown = (e) => !!seen(e) && !e.closest(".hidden, [hidden], .view:not(.on)") && getComputedStyle(e).visibility !== "hidden";
  const name = (e) => `${e.id ? "#" + e.id : "." + [...e.classList].join(".")} "${(e.getAttribute("aria-label") || e.textContent || "").trim().replace(/\s+/g, " ").slice(0, 28)}"`;
  const view = document.querySelector("section.view.on");
  const controls = [
    ...view.querySelectorAll("button, a[href], input:not([type=hidden]), select, textarea, [role=slider], [role=tab], [tabindex='0']"),
    ...document.querySelectorAll("#rail button, #guide button, .menubar button, .menubar a[href], .menubar .inhand, #taught, #where, #job-slot:not([data-form='none'])"),
  ].filter((e) => !e.closest("#taste-crt, #rack-svg") && e.id !== "taste-crt");
  const heads = view.querySelectorAll("h1, h2, h3, .panel-label, .lv-title, .lv-sub, .pf-title, .pf-share, .pf-moved, .pf-ctlhead, .pf-status, .ev-title, #teach-pips, #teach-copy, #ev-map, .md-ph, #rack-subject, .pt-sub");
  const values = document.querySelectorAll("#pt-worth, .duel-guess, #taste-legend, .pf-k-leanw");
  return [...controls, ...heads, ...values].filter((e) => shown(e) && meets(seen(e))).map((e) => `the tag covers ${name(e)}`);
};

/** The first steps' pill and the tag: whether the pill is up at this
 *  level, whether it has made way (unseen, `under-toast`), and whether the
 *  tag, saying its words, stands over the pill's place. */
const PILL_AND_TAG = () => {
  const pill = document.getElementById("guide");
  const tag = document.getElementById("model-tag");
  const p = pill.getBoundingClientRect();
  const t = tag.getBoundingClientRect();
  const saying = document.body.classList.contains("model-view") && !document.body.classList.contains("model-quiet") && !tag.classList.contains("aside");
  return {
    up: !pill.classList.contains("hidden") && p.width > 0,
    madeWay: pill.classList.contains("under-toast") && getComputedStyle(pill).opacity === "0",
    tagThere: saying && t.left < p.right && t.right > p.left && t.top < p.bottom && t.bottom > p.top,
  };
};

/** PERFORM's sound moved from home, so KEEP and BACK are up (a knob turned
 *  up from the keyboard, as toasts_keep_clear.spec.js turns one). */
async function moveFromHome(page) {
  await goLevel(page, "perform");
  const knob = page.locator(".pf-deck .pf-knob:not(.search):not(.pending):not(.half-hi)").first();
  await knob.focus();
  for (let i = 0; i < 8; i++) await page.keyboard.press("ArrowUp");
  await expect(page.locator(".pf-moved")).toHaveClass(/\bon\b/);
}

for (const { width, height, touch, phone } of [
  { width: 1440, height: 900 },
  { width: 1280, height: 720 },
  { width: 820, height: 1180, touch: true },
  { width: 390, height: 844, touch: true, phone: true },
  { width: 375, height: 667, touch: true, phone: true },
  { width: 844, height: 390, touch: true, phone: true },
]) {
  test.describe(`${width} × ${height}`, () => {
    // Firefox has no mobile mode (Playwright refuses it there); a touch
    // screen is enough for its `pointer: coarse`.
    test.use({ viewport: { width, height }, hasTouch: !!touch, isMobile: async ({ browserName }, use) => use(!!phone && browserName !== "firefox") });

    test(`at ${width} × ${height} the model view's tag covers no control, heading or word of the view at any level`, async ({ page, app }) => {
      await app.boot();
      await moveFromHome(page);
      for (const level of LEVELS) {
        await goLevel(page, level);
        // Held up with ⌥, as a glance is: a tapped view's words settle away.
        await page.keyboard.down("Alt");
        await expect.poll(() => page.evaluate(UNDER_THE_TAG), { message: `what the tag covers at ${level}` }).toEqual([]);
        await page.keyboard.up("Alt");
        await expect(page.locator("body")).not.toHaveClass(/\bmodel-view\b/);
      }
    });
  });
}

// PERFORM at 375 × 667 has no free strip for the tag: the band under its
// pads is the first steps' pill's, and the pill makes way.
test.describe("375 × 667, PERFORM", () => {
  test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: async ({ browserName }, use) => use(browserName !== "firefox") });

  test("at 375 × 667 on PERFORM the first steps' pill makes way for the model view's tag, and is back once the view goes or the tag has said its words", async ({ page, app }) => {
    await app.boot();
    await goLevel(page, "perform");
    // The pill's making way is the tag's alone: no toast over it. The pool
    // whole first (its "more sounds are still arriving" stays till then),
    // then the last toast's time.
    await app.filled();
    await expect(page.locator("#toasts > *"), "the toasts gone").toHaveCount(0, { timeout: 15_000 });
    expect(await page.evaluate(PILL_AND_TAG), "the pill before the view").toEqual({ up: true, madeWay: false, tagThere: false });
    // Held up with ⌥: the tag in the pill's place, covering nothing else.
    await page.keyboard.down("Alt");
    await expect.poll(() => page.evaluate(PILL_AND_TAG), "the tag in the pill's place").toEqual({ up: true, madeWay: true, tagThere: true });
    await expect.poll(() => page.evaluate(UNDER_THE_TAG), "what the tag covers").toEqual([]);
    await page.keyboard.up("Alt");
    await expect(page.locator("body")).not.toHaveClass(/\bmodel-view\b/);
    expect(await page.evaluate(PILL_AND_TAG), "the pill back, the view down").toEqual({ up: true, madeWay: false, tagThere: false });
    // Tapped on, the tag says its words in the pill's place, and once it
    // has settled away the pill is back, the view still up.
    await page.locator("#model-btn").click();
    await expect(page.locator("#model-btn")).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => page.evaluate(PILL_AND_TAG), "the tapped view's tag in the pill's place").toEqual({ up: true, madeWay: true, tagThere: true });
    await expect(page.locator("body")).toHaveClass(/\bmodel-quiet\b/, { timeout: 6_000 });
    await expect.poll(() => page.evaluate(PILL_AND_TAG), "the pill back, the tag settled").toEqual({ up: true, madeWay: false, tagThere: false });
    await expect(page.locator("body")).toHaveClass(/\bmodel-view\b/);
    await page.locator("#model-btn").click();
    await expect(page.locator("body")).not.toHaveClass(/\bmodel-view\b/);
  });
});
