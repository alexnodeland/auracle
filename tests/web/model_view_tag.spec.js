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
// chips, EVOLVE's guess on a card, TASTE's legend, PERFORM's leans), nor a
// toast on screen, and it never stands aside unseen but while a toast holds
// the one place left. Where no strip is free (PERFORM at 375 × 667, whose
// band under the pads is the first steps' pill's), the pill makes way for
// it, as it does for a toast (the maintainer's call of 2026-11-01): the tag
// stands in the pill's place, the pill unseen while it does, and back once
// the view goes; and, the view tapped on, back once the tag has said its
// words and settled away. A toast has that place before the tag: with one
// up there as the view comes up, or coming while the tag stands there (the
// boot's own "more sounds are still arriving" is up in a small phone's
// first seconds, where the tag used to stand under it), the tag stands
// aside, unseen and still a status, and nothing of the two meets; once the
// toast has gone the tag takes the place.
//
// What it does not claim: where exactly it stands (toasts.test.mjs holds
// `placeLane`'s choices), or that a toast never meets it where the lane's
// last rung puts one (the keys' drawer up on a small phone) or a hand holds
// one.
const { test, expect, goLevel } = require("./fixtures");

const LEVELS = ["perform", "patch", "evolve", "taste", "learning"];

/** Everything the tag at rest covers, a toast on screen it meets among
 *  them; ["stands aside"] when it stands aside unseen with its words still
 *  a status (["gives way to a toast"] with one on screen), and ["rising"]
 *  while its rise plays. */
const UNDER_THE_TAG = () => {
  const tag = document.getElementById("model-tag");
  if (!document.body.classList.contains("model-view")) return ["the view is down"];
  const toasts = [...document.querySelectorAll("#toasts .toast")];
  if (tag.classList.contains("aside")) {
    const said = tag.getAttribute("role") === "status" && tag.textContent.trim().length > 0;
    if (getComputedStyle(tag).opacity !== "0" || !said) return ["stands aside, but seen or silent"];
    return [toasts.length ? "gives way to a toast" : "stands aside"];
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
  return [...controls, ...heads, ...values, ...toasts].filter((e) => shown(e) && meets(seen(e))).map((e) => `the tag covers ${name(e)}`);
};

/** A toast on screen and the tag: whether one is up, whether it stands
 *  over the first steps' pill's place, where the tag is (in the pill's
 *  place, elsewhere, or aside: unseen and still a status), and whether the
 *  two meet. Any toast will do: `toastFromTheEngine` raises one. */
const TAG_AND_TOAST = () => {
  const pill = document.getElementById("guide").getBoundingClientRect();
  const tag = document.getElementById("model-tag");
  const t = tag.getBoundingClientRect();
  const toast = [...document.querySelectorAll("#toasts .toast")].find((e) => !e.classList.contains("out"));
  const r = toast ? toast.getBoundingClientRect() : null;
  const meets = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
  const aside = tag.classList.contains("aside");
  const where = !document.body.classList.contains("model-view") ? "down"
    : aside ? (getComputedStyle(tag).opacity === "0" && tag.getAttribute("role") === "status" ? "aside" : "aside, but seen or silent")
    : meets(t, pill) ? "in the pill's place" : "elsewhere";
  return { toast: !!toast, overPill: !!r && meets(r, pill), tag: where, meet: !!r && !aside && meets(r, t) };
};

/** A toast, from the engine: ⚡'s answer to a stop, as the worker gives it
 *  ("⚡ stopped. Nothing was added to the pool."). Any toast would do; this
 *  one is short, one row on a phone. */
async function toastFromTheEngine(app) {
  const facts = await app.facts();
  await app.inject({ type: "evolved_from", seedId: 0, childId: 0, reason: "stopped", views: facts.views, status: facts.status });
}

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
        // A toast up (the boot's, in its first seconds) has the one place
        // left on PERFORM at 375 × 667 until its time is out, so the tag
        // may give way to it first.
        await page.keyboard.down("Alt");
        await expect.poll(() => page.evaluate(UNDER_THE_TAG), { message: `what the tag covers at ${level}`, timeout: 20_000 }).toEqual([]);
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
    await expect(page.locator("body")).toHaveClass(/\bmodel-quiet\b/);
    await expect.poll(() => page.evaluate(PILL_AND_TAG), "the pill back, the tag settled").toEqual({ up: true, madeWay: false, tagThere: false });
    await expect(page.locator("body")).toHaveClass(/\bmodel-view\b/);
    await page.locator("#model-btn").click();
    await expect(page.locator("body")).not.toHaveClass(/\bmodel-view\b/);
  });

  test("at 375 × 667 on PERFORM a toast keeps the first steps' pill's place: the model view's tag stands aside while one is up there, and takes the place once it has gone", async ({ page, app }) => {
    await app.boot();
    await goLevel(page, "perform");
    await app.filled();
    await expect(page.locator("#toasts > *"), "the toasts gone").toHaveCount(0, { timeout: 15_000 });

    // The tag in the pill's place, and a toast comes: the toast takes the
    // place, the tag stands aside, and once the toast has gone the tag is
    // back there.
    await page.keyboard.down("Alt");
    await expect.poll(() => page.evaluate(TAG_AND_TOAST), "the tag in the pill's place").toEqual({ toast: false, overPill: false, tag: "in the pill's place", meet: false });
    await toastFromTheEngine(app);
    await expect.poll(() => page.evaluate(TAG_AND_TOAST), "a toast come while the tag stands there").toEqual({ toast: true, overPill: true, tag: "aside", meet: false });
    await expect(page.locator("#guide"), "the pill made way for the toast").toHaveClass(/\bunder-toast\b/);
    await expect(page.locator("#toasts > *"), "the toast gone").toHaveCount(0, { timeout: 15_000 });
    await expect.poll(() => page.evaluate(PILL_AND_TAG), "the tag back in the pill's place").toEqual({ up: true, madeWay: true, tagThere: true });
    await expect.poll(() => page.evaluate(UNDER_THE_TAG), "what the tag covers, back").toEqual([]);
    await page.keyboard.up("Alt");
    await expect(page.locator("body")).not.toHaveClass(/\bmodel-view\b/);

    // A toast up there first, as the boot's is: the view comes up and the
    // tag stands aside, unseen and still a status, under nothing and over
    // nothing; once the toast has gone it takes the place.
    await toastFromTheEngine(app);
    await expect.poll(() => page.evaluate(TAG_AND_TOAST), "a toast in the pill's place").toEqual({ toast: true, overPill: true, tag: "down", meet: false });
    await page.keyboard.down("Alt");
    await expect.poll(() => page.evaluate(TAG_AND_TOAST), "the view come up with the toast there").toEqual({ toast: true, overPill: true, tag: "aside", meet: false });
    await expect(page.locator("#model-tag")).toHaveText(/\S/);
    await expect(page.locator("#toasts > *"), "the toast gone").toHaveCount(0, { timeout: 15_000 });
    await expect.poll(() => page.evaluate(PILL_AND_TAG), "the tag in the pill's place, the toast gone").toEqual({ up: true, madeWay: true, tagThere: true });
    await page.keyboard.up("Alt");
    await expect(page.locator("body")).not.toHaveClass(/\bmodel-view\b/);
    expect(await page.evaluate(PILL_AND_TAG), "the pill back, the view down").toEqual({ up: true, madeWay: false, tagThere: false });
  });
});
