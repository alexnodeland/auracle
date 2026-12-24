// No words are drawn through other words, and nothing that floats lies over
// words, at the sizes a browser really leaves (screens.js). A phone's bars
// take a sixth of its screen, so a layout that is clear at 390 x 844 (the
// size the other phone specs use) had words over words on a real iPhone.
//
// What this claims, at each of the levels in HELD, for a first visit before
// anything is taught (its first sound, as dealt, the guide's step up) and
// for a player it has learned from (a patch far wider than the well, with a
// guess drawn):
//
// - at rest and under the model view, and on a phone with the keys up in
//   each, no two texts share a place with nothing between that hides the one
//   under, and no text has anything painted over it (words_drawn.js); at
//   PATCH also with a module selected, whose line says more in the model
//   view;
// - on a phone with the keys up the selected module's line still reads along
//   the well's top, at rest and under the model view;
// - PATCH shows modules by name there: the rack keeps at least WELL px, and
//   at least one module's whole name (on a screen so small that the level
//   scrolls, at its top or its end);
// - with the rack moved by the player, a module may pass under what stands
//   over the rack, and is hidden by it: no text shows through another.
//
// The page is turned and resized between the sizes, as a phone is, so each
// is also the layout after a resize. The first visit's sound is another on
// every seed (the nightly hunt's are random), and no level may need a kind
// one.
//
// What it does not claim: anything while a toast is up
// (toasts_keep_clear.spec.js holds where those stand), of a menu, a sheet or
// the catalog while it is open, or that a line is not cut short
// (phone_fits.spec.js and text_fits.spec.js hold that).
const { test, expect, goLevel, modelView } = require("./fixtures");
const { LONG_CHAIN, openPatchFile, rackAtRest, drawnGuess, onTopLine } = require("./patch_page");
const { SCREENS } = require("./screens");
const { wordsDrawn } = require("./words_drawn");

// The levels held, and what each still leaves out, with the issue that takes
// it. A level's row goes in with the change that clears its words.
const HELD = [
  // The model view's tag, which floats over every level's words (#525).
  { level: "patch", except: ["#model-tag"] },
  // On a phone, the part it opens on (where liking rises): no tab is turned.
  { level: "learning", except: ["#model-tag"] },
];

// The least of the rack a screen keeps, in px: a module's name and its knobs
// at the size a fit stops at.
const WELL = 90;
// How far the player moves the rack, in px, across and down: each takes
// other names under what stands at the well's edges.
const PANS = [[90, 40], [60, 45], [90, -10]];

const PHONES = ["a phone held upright", "a phone on its side"];

/** One level at the size the page has: what is wrong in each state it is
 *  looked at in, under the state's name. On a phone, with the keys up too;
 *  the model view is turned with them down, as MODEL is in the menu bar. */
async function looks(page, { level, except }, phone) {
  const seen = {};
  const look = async (state, panned = false) => {
    await rackAtRest(page);
    const reads = [];
    for (const down of await ends(page)) {
      await scrollLevel(page, down);
      reads.push(await wordsDrawn(page, { except, panned }));
    }
    await scrollLevel(page, 0);
    const most = (of) => Math.max(...reads.map(of));
    seen[`${level}, ${state}`] = [
      ...new Set(reads.flatMap((r) => r.said)),
      ...(most((r) => r.lines) < 10 ? ["next to no text on it"] : []),
      ...(level === "patch" && !panned && most((r) => r.well) < WELL ? [`the well keeps ${most((r) => r.well)} px`] : []),
      ...(level === "patch" && !panned && most((r) => r.names) < 1 ? ["no module's whole name is in the well"] : []),
    ];
  };
  const keysUp = async (state, reads = null) => {
    if (!phone) return;
    await page.locator("#keys-toggle").click();
    await expect(page.locator("body")).toHaveClass(/\bkeys-open\b/);
    await look(`${state}, the keys up`);
    const top = `${await onTopLine(page)}`;
    if (reads && top !== reads) seen[`${level}, ${state}, the keys up`].push(`the top line reads ${top || "nothing"}, not ${reads}`);
    await page.locator("#keys-toggle").click();
    await expect(page.locator("body")).not.toHaveClass(/\bkeys-open\b/);
  };
  await goLevel(page, level);
  await look("at rest");
  await keysUp("at rest");
  if (level === "patch") {
    await select(page, 0);
    await look("a module selected");
    await keysUp("a module selected", "the module");
    await letGo(page);
  }
  await modelView(page, true);
  await look("the model view");
  await keysUp("the model view");
  if (level === "patch") {
    await select(page, 1);
    await look("the model view, a module selected");
    await keysUp("the model view, a module selected", "the module");
    await letGo(page);
  }
  for (const [i, [x, y]] of (level === "patch" ? PANS : []).entries()) {
    await moveRack(page, x, y);
    await look(`the model view, moved ${i + 1}`, true);
  }
  if (level === "patch") await page.locator("#pt-fit").click();
  await modelView(page, false);
  return seen;
}

/** The patch's first module selected, by the keys, with `notes` notes from
 *  the model in its line; and let go again, with the patch fitted. */
async function select(page, notes) {
  await page.locator("#rack-svg g.mod-group").first().focus();
  await page.keyboard.press("Home");
  await expect(page.locator("#pt-read .pr-name")).toBeAttached();
  await expect(page.locator("#pt-read .pr-model")).toHaveCount(notes);
}
async function letGo(page) {
  await page.keyboard.press("Escape");
  await expect(page.locator("#rack-svg .rack-plates g.selected")).toHaveCount(0);
  await page.keyboard.press("Shift+Home");
}

/** Where a level is looked at: its top, and on a screen too small for it,
 *  where it scrolls, its end too. */
const ends = (page) => page.evaluate(() => {
  const level = document.querySelector(".view.on");
  const down = level.scrollHeight - level.clientHeight;
  return down > 2 && /auto|scroll/.test(getComputedStyle(level).overflowY) ? [0, down] : [0];
});
const scrollLevel = (page, down) => page.evaluate((to) => { document.querySelector(".view.on").scrollTop = to; }, down);

/** The rack moved by the player, by a wheel (a trackpad's two fingers) over
 *  its middle. Made in the page: WebKit's phone has no wheel to turn. */
const moveRack = (page, x, y) => page.evaluate(([dx, dy]) => {
  const rack = document.getElementById("rack-scroll");
  const r = rack.getBoundingClientRect();
  rack.dispatchEvent(new WheelEvent("wheel", { deltaX: dx, deltaY: dy, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, cancelable: true }));
}, [x, y]);

/** Every held level at every one of the sizes: what is wrong, under the size
 *  and the state it is wrong in. */
async function walk(page, sizes, phone) {
  const wrong = {};
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    for (const row of HELD) {
      for (const [state, said] of Object.entries(await looks(page, row, phone))) if (said.length) wrong[`${width}x${height} ${state}`] = said;
    }
  }
  return wrong;
}

for (const [screen, { use, sizes }] of Object.entries(SCREENS)) {
  test.describe(screen, () => {
    test.use({ viewport: { width: sizes[0][0], height: sizes[0][1] }, ...use });

    test(`on ${screen} no words are drawn over others on a first visit, before anything is taught`, async ({ page, app }) => {
      test.setTimeout(180_000);
      await app.boot({ warmed: false, seen: false });
      await page.locator("#warm-skip").click();
      await goLevel(page, "patch");
      await expect(page.locator("#guide")).toBeVisible();
      await expect(page.locator("#rack-svg g.mod-group").first()).toBeVisible();
      expect(await walk(page, sizes, PHONES.includes(screen))).toEqual({});
    });

    test(`on ${screen} no words are drawn over others once it has learned something and drawn its guess`, async ({ page, app }) => {
      test.setTimeout(180_000);
      await app.boot({ warmed: false });
      await app.warmStart();
      await openPatchFile(app, LONG_CHAIN);
      await drawnGuess(app);
      expect(await walk(page, sizes, PHONES.includes(screen))).toEqual({});
    });
  });
}
