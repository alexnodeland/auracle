// PERFORM's offer and the switch beside it, for the specs: an offer up in a
// moment, without the engine growing one, and what the page then plays of it.
// Not a spec: `playwright.config.js` matches `*.spec.js` only.
const path = require("node:path");
const { expect } = require("@playwright/test");
const WIRINGS = require(path.join(__dirname, "..", "..", "apps", "web", "perform-wirings.json"));

/** Before the app loads: keep offers from the engine (`land` answers them),
 *  and record what the audio is told to play of the offer (`mixes`). */
async function holdOffers(page, app) {
  await page.addInitScript(() => {
    window.__mixes = [];
    const post = MessagePort.prototype.postMessage;
    MessagePort.prototype.postMessage = function (m, ...rest) {
      if (m && m.type === "b_mix") window.__mixes.push(m.mix);
      // An offer put away is faded out, but for one that yours becomes.
      if (m && m.type === "b_clear" && !m.afterSwap) window.__mixes.push(0);
      return post.call(this, m, ...rest);
    };
  });
  await app.holdRequests("perform_offer");
}

/** Every offer asked for and not answered yet lands, as `name`'s own tree. */
async function answerOffers(app, name = "Glass Pad", more = {}) {
  const preset = WIRINGS.presets.find((p) => p.name === name);
  app.__answered ||= new Set();
  const out = (await app.sent({ type: "perform_offer" })).filter((m) => !app.__answered.has(m.rid));
  for (const m of out) {
    app.__answered.add(m.rid);
    await app.inject({ type: "perform_offered", req: m.req, re: m.rid, offer: { tree: JSON.parse(preset.tree), makeup: preset.makeup, taste: false, diff: [], ...more } });
  }
  return out.length;
}

/** An offer asked for with N, and up. */
async function landOffer(page, app, name, more) {
  const ready = page.locator(".pf-offer.ready");
  await page.keyboard.press("n");
  for (let i = 0; i < 40 && !(await ready.count()); i++) {
    await answerOffers(app, name, more);
    await ready.waitFor({ state: "attached", timeout: 250 }).catch(() => {});
  }
  // On the page, not in sight: with a phone's keys up there is no well.
  await ready.waitFor({ state: "attached" });
}

/** What the audio was last told to play of the offer, 0 to 1. */
const lastMix = (page) => page.evaluate(() => window.__mixes.at(-1));

/** The switch, on the page. */
const blendOf = (page) => page.locator("#view-perform .blend");
/** What it says: "Yours", "40%", "Offer". */
const saysOf = (page) => blendOf(page).locator(".thumb");
/** Press an end of it with the mouse: "yours" or "offer". */
async function goTo(page, end) {
  const b = await blendOf(page).boundingBox();
  await page.mouse.click(b.x + b.width * (end === "offer" ? 0.95 : 0.05), b.y + b.height / 2);
  await page.mouse.move(10, 10);
}

/** Hear the offer long enough for the answer to count (a second of it, past
 *  the middle, while a note sounds), then go back to your own sound. */
async function hearOffer(page, app, ms = HEARD_MS) {
  await goTo(page, "offer");
  await expect(saysOf(page)).toHaveText("Offer");
  await app.quiet(ms);
  await goTo(page, "yours");
  await expect(saysOf(page)).toHaveText("Yours");
}
// Over the second the rule asks for, which is counted four times a second.
const HEARD_MS = 1_800;

module.exports = { HEARD_MS, hearOffer, holdOffers, answerOffers, landOffer, lastMix, blendOf, saysOf, goTo };
