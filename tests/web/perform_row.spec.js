// PERFORM's row of buttons (apps/web/row.js, #806): the main one at its right,
// whose words say what a press does now, with Pass beside it while there is an
// offer, and Back and Keep at its left once the sound has moved. Which press is
// taken, and which is not, is apps/web/tests/row.test.mjs's.
//
// What it claims:
// - at every size here, a phone's keys down and up and the first steps' pill up
//   and gone, a press anywhere in a button that shows reaches it: the main one
//   at rest (at 568 × 320 the bar of places stood over it, #802), and all four
//   with an offer up, the sound moved and a message on the screen (#517);
// - the main button stands in one place, one size and its words and key whole, whatever
//   it says and whatever comes beside it, and the well says that an offer is
//   growing inside its edges;
// - with ⇕ TALL keys the same, at each size with room for them, where they are
//   taller; a phone held upright under 640 px tall has none, and says so (#828);
// - on a phone on its side with its keys up, and at 568 × 320 with them down
//   too, the switch stands in the row, between Keep and Pass;
// - Enter held down on the main button asks for one offer and takes none, and a
//   button that goes from under the keyboard leaves it on the row, where a
//   second Enter presses nothing, with nothing scrolled;
// - ⌘Z takes back a cut, a pass or a counted take first, then goes back to the
//   last sound you kept, as Back does; at home, or in a text field, it changes
//   nothing.
const { test, expect, PERFORM_SEED, setKeys, openKeys, bankTab } = require("./fixtures");
const { answerOffers, blendOf, hearOffer, holdOffers, landOffer, mainOf, takeIt } = require("./offer_page");
const { SCREENS, TOUCH } = require("./screens");

test.use({ viewport: { width: 1280, height: 789 }, hasTouch: false, isMobile: false });

/** Each button of the row that shows: "whole", or what is wrong with it. */
const ROW = () => Object.fromEntries([...document.querySelectorAll("#view-perform .pf-pads .btn")].filter((b) => b.checkVisibility({ visibilityProperty: true })).map((b) => {
  const { left, top, right, bottom } = b.getBoundingClientRect(), x = (left + right) / 2, y = (top + bottom) / 2;
  const over = [[x, y], [left + 8, y], [right - 8, y], [x, top + 2], [x, bottom - 2]].map(([px, py]) => document.elementFromPoint(px, py)).filter((e) => !b.contains(e));
  // As wide as its words, its key and the room beside them ask for.
  const set = b.style.width;
  b.style.width = "max-content";
  const asks = Math.floor(b.getBoundingClientRect().width);
  b.style.width = set;
  return [b.textContent, over.length ? `under ${over[0]?.className || over[0]?.id || "the screen's edge"}` : asks > right - left ? `${asks} px of words and key in ${right - left}` : "whole"];
}));
/** How far the well's words run past its foot, in px. */
const PAST = () => {
  const words = document.createRange(), well = document.querySelector(".pf-well");
  words.selectNodeContents(document.querySelector(".pf-offer-body"));
  return well.checkVisibility() ? Math.max(0, Math.round(words.getBoundingClientRect().bottom - well.getBoundingClientRect().bottom)) : 0;
};
/** Where the main button stands. */
const mainAt = (page) => page.locator(".pf-main").boundingBox();
const whole = (...names) => Object.fromEntries(names.map((n) => [n, "whole"]));

async function boot(page, app) {
  await holdOffers(page, app);
  // Its own measurement would change what the controls say as it lands.
  await app.hold("perform_wired");
  await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
  await app.openOnPerform("Glass Pad");
}
/** Bright turned a step, so that the sound has moved. */
async function turn(page) {
  await page.getByRole("slider", { name: "Bright", exact: true }).focus();
  await page.keyboard.press("ArrowUp");
  await expect(page.locator(".pf-moved")).toHaveClass(/\bon\b/);
}
const pillAway = async (page) => {
  await page.locator("#guide").getByRole("button", { name: "Stop showing these" }).click();
  await expect(page.locator("#guide")).toBeHidden();
};

const PILL = [["up", async () => {}], ["gone", pillAway]];

const MORE = { "a phone held upright": [[320, 568], [393, 793], [402, 815], [390, 844]], "a phone on its side": [[568, 320]], "a laptop": [[1000, 800], [1440, 900]] };
const GROUPS = Object.entries(SCREENS).map(([what, { use, sizes }]) => {
  const phone = /phone/.test(what), all = [...sizes, ...(MORE[what] || [])];
  // A phone's keys come up over the place; a wider screen's are always there.
  return { what, use, phone, all, places: all.flatMap((size) => (phone ? ["down", "up"] : ["there"]).map((keys) => [...size, keys])) };
});

/** The window this size, its keys so, with the row where it will stand: drawn
 *  once, since the switch goes to its place in the frame (`standSwitch`). */
async function stand(page, [width, height, keys]) {
  await page.setViewportSize({ width, height });
  if (keys !== "there") await setKeys(page, keys);
  await page.evaluate(() => new Promise((drawn) => requestAnimationFrame(() => requestAnimationFrame(drawn))));
}
/** Whether ⇕ TALL has room there: not on a phone's side, nor under 640 px; and
 *  what it says of it. */
const room = ([width, height]) => height >= 640 || (width >= 1000 && height > 500);
const tallSays = (place) => (room(place) ? "Taller keybed, for fingers rather than a mouse" : "Taller keys need a taller screen");
const named = ([width, height, keys]) => `${width} × ${height}, the keys ${keys}`;

/** The row at each place shows `names`, whole, and the main button is where
 *  `at` says it was at rest (noted there, the first time). */
async function holds(page, places, at, when, names, act = async () => {}) {
  for (const place of places) {
    await stand(page, place);
    await act();
    await expect.poll(() => page.evaluate(ROW), `${named(place)}, ${when}`).toEqual(whole(...names));
    at[named(place)] ||= await mainAt(page);
    await expect.poll(() => mainAt(page), `the main button at ${named(place)}, ${when}, against at rest`).toEqual(at[named(place)]);
  }
}
/** …and with all four up, how tall the keys are at each. */
async function heights(page, places) {
  const out = {};
  for (const place of places) {
    await holds(page, [place], {}, "an offer up and the sound moved", ["Back", "Keep", "Pass", "Take it"]);
    out[named(place)] = Math.round((await page.locator(".piano").boundingBox()).height);
  }
  return out;
}

for (const { what, use, phone, all, places } of GROUPS) {
  test.describe(what, () => {
    test.use(use);

    for (const [pill, away] of PILL) {
      test(`on ${what} the main button is whole in one place whatever it says, and so are the three beside it under a message, the first steps' pill ${pill}`, async ({ page, app }) => {
        await boot(page, app);
        await away(page);
        const at = {};
        await holds(page, places, at, "at rest", ["Offer"]);
        await stand(page, [1280, 789, "there"]);
        await turn(page);
        await page.locator("[data-pad=offer]").click();
        await holds(page, places, at, "an offer growing", ["Back", "Keep", "Growing…"], async () => {
          await expect.poll(() => page.evaluate(PAST), "the well's words, past its foot").toBe(0);
        });
        await answerOffers(app);
        await expect(page.locator(".pf-main")).toHaveText("Take it");
        // ⇧⌘Z has nothing to redo here, and says so over whatever is up.
        await holds(page, places, at, "an offer up and a message", ["Back", "Keep", "Pass", "Take it"], async () => {
          await page.keyboard.press("ControlOrMeta+Shift+Z");
          await expect(page.locator("#toasts .toast:not(.out)")).toContainText("Nothing to redo here.");
        });
      });

      test(`on ${what} ⇕ TALL keys leave the row in reach, or say there is no room, the first steps' pill ${pill}`, async ({ page, app }) => {
        await boot(page, app);
        await away(page);
        await turn(page);
        await landOffer(page, app);
        const up = all.map((size) => [...size, phone ? "up" : "there"]);
        const before = await heights(page, up);
        await openKeys(page);
        await page.locator("#bigkeys-btn").click();
        await expect(page.locator(".app")).toHaveClass(/\bbigkeys\b/);
        await page.locator("#keys-btn").click();
        const tall = await heights(page, up);
        test.info().annotations.push({ type: "keys", description: JSON.stringify({ before, tall }) });
        expect(Object.keys(tall).filter((k) => tall[k] > before[k]), "the sizes TALL keys are taller at").toEqual(up.filter(room).map(named));
        for (const place of up) {
          await page.setViewportSize({ width: place[0], height: place[1] });
          await expect(page.locator("#bigkeys-btn"), named(place)).toHaveAttribute("title", tallSays(place));
        }
      });
    }
  });
}

// A phone's home bar takes 34 px of its foot from a page opened from its Home
// Screen, where no browser stands round it.
test.describe("a phone's Home Screen", () => {
  test.use(TOUCH);

  test("over a phone's home bar the row is whole, with ⇕ TALL keys too", async ({ page, app, browserName }) => {
    // eslint-disable-next-line playwright/no-skipped-test -- the room over a phone's home bar is Chromium's safe-area override (CDP), and no other browser has one
    test.skip(browserName !== "chromium", "the room over a phone's home bar is Chromium's safe-area override (CDP)");
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top: 0, left: 0, right: 0, bottom: 34 } });
    await boot(page, app);
    await turn(page);
    await landOffer(page, app);
    const places = [[402, 815], [393, 793], [430, 873], [390, 844], [360, 640]].flatMap((size) => ["down", "up"].map((keys) => [...size, keys]));
    const all = (when) => holds(page, places, {}, when, ["Back", "Keep", "Pass", "Take it"]);
    await all("the pill up");
    await openKeys(page);
    await page.locator("#bigkeys-btn").click();
    await page.locator("#keys-btn").click();
    await all("the pill up, TALL");
    await setKeys(page, "down");
    await pillAway(page);
    await all("the pill gone, TALL");
    await expect(page.locator(".app"), "TALL all along").toHaveClass(/\bbigkeys\b/);
  });
});

test.describe("a phone on its side", () => {
  test.use(TOUCH);

  test("the switch stands in the row, between Keep and Pass, with the keys up, and at 568 × 320 with them down", async ({ page, app }) => {
    await boot(page, app);
    await turn(page);
    await landOffer(page, app);
    for (const place of [[874, 330, "up"], [667, 331, "up"], [568, 320, "up"], [568, 320, "down"]]) {
      await stand(page, place);
      await expect.poll(async () => {
        const [keep, blend, pass] = await Promise.all([page.locator(".pf-keep"), blendOf(page), page.locator(".pf-pass")].map((e) => e.boundingBox()));
        return { after: blend.x >= keep.x + keep.width, before: blend.x + blend.width <= pass.x, level: Math.abs(blend.y + blend.height / 2 - (pass.y + pass.height / 2)) <= 1 };
      }, named(place)).toEqual({ after: true, before: true, level: true });
    }
  });
});

test("Enter held down on the main button asks for one offer and takes none", async ({ page, app }) => {
  await boot(page, app);
  const main = page.locator(".pf-main"), asked = async () => (await app.sent({ type: "perform_offer", bg: false })).length;
  const n0 = await asked();
  await main.focus();
  await page.keyboard.down("Enter");
  await expect(main).toHaveText("Growing…");
  await page.keyboard.down("Enter"); // the key's own repeat
  await expect.poll(asked, "offers asked for").toBe(n0 + 1);
  await answerOffers(app, "First Bass");
  await expect(main).toHaveText("Take it");
  for (let i = 0; i < 12; i++) await page.keyboard.down("Enter");
  await app.quiet(400); // past the third of a second it takes no press for
  for (let i = 0; i < 12; i++) await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  await app.quiet();
  await expect(main, "nothing taken").toHaveText("Take it");
  await expect(page.locator("#live-label")).toHaveText("Glass Pad");
  // A press of its own takes it.
  await (await mainOf(page, "Take it")).press("Enter");
  await expect(main).toHaveText("Offer");
});

test("a button that goes from under the keyboard leaves it on the row, where Enter again presses nothing", async ({ page, app, browserName }) => {
  await boot(page, app);
  const main = page.locator(".pf-main");
  await turn(page);
  // On the shortest phone with its keys up, whose screen scrolls: it stays put.
  await stand(page, [320, 501, "there"]);
  await page.locator("#keys-toggle").click();
  const scrolled = () => page.evaluate(() => { const v = document.querySelector("#view-perform"); return [v.scrollTop, v.scrollHeight > v.clientHeight]; });
  const on = (q) => page.locator(q).evaluate((b) => b.focus({ preventScroll: true }));
  await on(".pf-back");
  await page.keyboard.press("Enter");
  await expect(page.locator(".pf-moved")).not.toHaveClass(/\bon\b/, { timeout: 10_000 });
  const row = page.locator(".pf-pads");
  await expect(row).toBeFocused();
  // Keep, with an offer up: Enter twice took it, unheard.
  await landOffer(page, app);
  await turn(page);
  await on(".pf-keep");
  await page.keyboard.press("Enter");
  await expect(row).toBeFocused();
  await mainOf(page, "Take it");
  await page.keyboard.press("Enter");
  await app.quiet();
  await expect(main).toHaveText("Take it");
  await on(".pf-pass");
  await page.keyboard.press("Enter");
  await expect(main).toHaveText("Offer");
  await expect(row).toBeFocused();
  await expect.poll(scrolled, "how far PERFORM is scrolled, and whether it can be").toEqual([0, true]);
  // Safari's plain Tab passes buttons by.
  await page.keyboard.press(browserName === "webkit" && process.platform === "darwin" ? "Alt+Tab" : "Tab");
  await expect(main, "the next Tab").toBeFocused();
});

test("⌘Z takes back a cut first, then goes back to the last sound kept, and at home or in a text field changes nothing", async ({ page, app }) => {
  await boot(page, app);
  const moved = page.locator(".pf-moved"), undo = () => page.keyboard.press("ControlOrMeta+z");
  await turn(page);
  // In a field: the sound stays where it was turned to.
  await page.locator("#bank-find").focus();
  await undo();
  await expect(page.locator("#toasts")).toContainText("Nothing to undo here.");
  await expect(moved).toHaveClass(/\bon\b/);
  // A cut, still in its seven seconds, comes back first.
  await bankTab(page, "pool");
  const id = await page.locator("#bank-list .bank-item:not(.saved):not(.live)").first().getAttribute("data-id");
  const row = page.locator(`#bank-list .bank-item[data-id="${id}"]`);
  await row.hover();
  await row.locator(".bi-kill").click();
  await expect(row).toHaveCount(0);
  await undo();
  await expect(row).toBeVisible();
  await expect(moved, "the sound still moved").toHaveClass(/\bon\b/);
  // Then what Back does.
  await undo();
  await expect(moved).not.toHaveClass(/\bon\b/, { timeout: 10_000 });
  await expect(page.getByRole("slider", { name: "Bright", exact: true })).toHaveAttribute("aria-valuenow", "0.00");
  // And at home, what Back says there.
  await undo();
  await app.toast("Nothing to go back to: this sound is home.");
});

test("⌘Z takes back a pass or a counted take before it goes back", async ({ page, app }) => {
  await boot(page, app);
  const main = page.locator(".pf-main"), moved = page.locator(".pf-moved"), toasts = page.locator("#toasts");
  const undo = () => page.keyboard.press("ControlOrMeta+z");
  const bright = page.getByRole("slider", { name: "Bright", exact: true });
  await turn(page);
  const turned = await bright.getAttribute("aria-valuenow");
  await landOffer(page, app, "First Bass");
  await page.keyboard.down("a"); // an offer is heard while a note sounds
  // Unheard, then heard: the offer comes back, and the sound stays as turned.
  for (const [hear, said] of [[async () => {}, "Passed on the offer. Not counted"], [() => hearOffer(page, app), "Passed on the offer. That counts as a pick."]]) {
    await hear();
    await page.locator(".pf-pass").click();
    await expect(main).toHaveText("Offer");
    await expect(toasts).toContainText(said);
    await undo();
    await expect(main).toHaveText("Take it");
    await expect(toasts).not.toContainText("Passed on the offer");
    await expect(moved).toHaveClass(/\bon\b/);
    await expect(bright).toHaveAttribute("aria-valuenow", turned);
  }
  // A refusal covers the pass's message, which comes back with its undo.
  await page.locator(".pf-pass").click();
  await expect(toasts).toContainText("That counts as a pick.");
  await page.keyboard.press("b");
  await expect(toasts).toContainText("Nothing offered yet");
  await expect(toasts).toContainText("That counts as a pick.", { timeout: 12_000 });
  await undo();
  await expect(main).toHaveText("Take it");
  await expect(bright, "the dial as it was turned").toHaveAttribute("aria-valuenow", turned);
  // Taken: it isn't counted, and stays your sound. The next ⌘Z is Back's.
  await takeIt(page);
  await expect(toasts).toContainText("That counts as a pick over what you had.");
  await undo();
  await expect(toasts).not.toContainText("That counts as a pick");
  await expect(toasts).not.toContainText("Nothing to go back to");
  await expect(page.locator("#live-label"), "the taken sound in hand").toContainText("taken offer");
  await undo();
  await app.toast("Nothing to go back to: this sound is home.");
});
