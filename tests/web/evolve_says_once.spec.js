// EVOLVE says its question once (#531).
//
// What this claims, before the first pick:
//
// - On a desktop (1440 × 900) the headline asks the question, *Pick the one
//   you’d reach for.*, and the line under it counts to the redraw (*6 more
//   picks and it redraws your taste map.*), as it does after a pick. It
//   used to say *Play both. Pick the one you’d reach for.*, the headline's
//   sentence twice.
// - On a phone (390 × 844), where the headline is not drawn (the bar along
//   the bottom names the level), the line asks it, once.
// - The six pips are drawn before any is lit: an unlit pip's ring has at
//   least 3:1 contrast against what it stands on (WCAG's for a part of a
//   control). Filled with the unlit amber cell they were near-black on
//   black, about 1.1:1, and unseen until a pick lit one.
const { test, expect, goLevel, landed } = require("./fixtures");

const QUESTION = "Pick the one you’d reach for.";

/** EVOLVE's teaching line drawn by the app (main.js `renderTeach`, which
 *  draws the six pips and writes the line), not as index.html ships it:
 *  the page arrives with the desktop's first-pick line already in it, so a
 *  read before the app has drawn it would pass on the markup alone. */
async function teachDrawn(page) {
  await expect(page.locator("#teach-pips i"), "the six pips, drawn").toHaveCount(6);
}

/** What EVOLVE's head says, as drawn: the headline (empty where it is not
 *  drawn) and the teaching line, each as the eye reads it (innerText). */
const headSays = (page) => page.evaluate(() => {
  const said = (el) => (el.getClientRects().length ? el.innerText.trim() : "");
  return { headline: said(document.querySelector("#view-evolve .ev-title")), line: said(document.getElementById("teach-copy")) };
});

/** The contrast of an unlit pip against the ground it stands on: its most
 *  visible paint (its ring, or its fill) against the first ground behind
 *  it, as WCAG's relative luminance ratio. */
const PIP_CONTRAST = () => {
  const rgb = (s) => (s.match(/rgba?\(([^)]+)\)/) || [null, "0,0,0,0"])[1].split(",").map(Number);
  const lum = ([r, g, b]) => {
    const c = [r, g, b].map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
  const pips = [...document.querySelectorAll("#teach-pips i:not(.lit)")];
  let ground = null;
  for (let el = pips[0].parentElement; el && !ground; el = el.parentElement) {
    const c = rgb(getComputedStyle(el).backgroundColor);
    if (c[3] !== 0) ground = c;
  }
  ground = ground || rgb(getComputedStyle(document.body).backgroundColor);
  const cs = getComputedStyle(pips[0]);
  const paints = [rgb(cs.backgroundColor), rgb(cs.boxShadow)].filter((c) => c[3] !== 0);
  return { unlit: pips.length, contrast: Math.max(1, ...paints.map((c) => ratio(c, ground))) };
};

test.describe("a desktop, 1440 × 900", () => {
  test("before the first pick EVOLVE's headline asks the question and the line under it counts to the redraw, its six pips drawn empty", async ({ page, app }) => {
    await app.boot();
    await goLevel(page, "evolve");
    await landed(page);
    await teachDrawn(page);
    await expect.poll(() => headSays(page)).toEqual({ headline: QUESTION, line: "6 more picks and it redraws your taste map." });
    const pips = await page.evaluate(PIP_CONTRAST);
    expect(pips.unlit, "six pips, none lit").toBe(6);
    expect(pips.contrast, "an unlit pip against the stage").toBeGreaterThanOrEqual(3);
  });
});

test.describe("a phone, 390 × 844", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("before the first pick on a phone, where EVOLVE's headline is not drawn, the line asks the question once", async ({ page, app }) => {
    await app.boot();
    await goLevel(page, "evolve");
    await landed(page);
    await expect(page.locator("#view-evolve .ev-title")).toBeHidden();
    await teachDrawn(page);
    await expect.poll(() => headSays(page)).toEqual({ headline: "", line: `Play both. ${QUESTION}` });
  });
});
