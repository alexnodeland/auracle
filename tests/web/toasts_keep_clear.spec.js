// A toast keeps clear of every control and every level's heading, at every
// size (#517), but with the keys up on a small phone (below).
// After every pick, the receipt (*Picked … over …*, NOT WHAT I MEANT) stood
// over EVOLVE's foot at 1440 × 900 and 1280 × 720: a press at EVOLVE POOL's
// middle reached the toast, so EVOLVE POOL and *what each generation did*
// could not be pressed until it went. The lane stepped over a list of strips
// written by hand, and EVOLVE's foot was not on it; on PERFORM it stood over
// UNDER THE HOOD and, at 1280 × 720, the rail's bottom stop. On a phone the
// banner stood just under the menu bar, over PERFORM's share button and
// KEEP/BACK, EVOLVE's pips and its small TASTE map, and each level's
// heading.
//
// What this claims, at each level (EVOLVE, PERFORM, PATCH, TASTE, LEARNING),
// while a pick's receipt is on screen (picked in EVOLVE, then carried to the
// level within its seven seconds), with PERFORM's sound (Glass Pad, opened
// from the presets: `moveFromHome` says why not the sound boot deals) moved
// from home so KEEP and BACK are up, at 1440 × 900, 1280 × 720 and 820 ×
// 1180 (a tablet held upright, the desk's layout under a finger), and on a
// phone (390 × 844, 375 × 667, and 844 × 390 on its side):
//
// - A press at the middle of each control of the level's foot and action row
//   named in FOOT (each of which must be on screen) reaches that control.
// - No other control the level shows (every button, slider, tab or field in
//   it, on the rail and in the guide pill) is reached through the toast,
//   and no control's box meets the toast's: the toast stands clear of them,
//   or, where nothing is free (PERFORM at 375 × 667, whose well is too
//   short to hold it, asked here with the XY pad up, opened from the
//   keyboard under the receipt), the guide pill gives way while it stands
//   over it, unseen rather than covered: its × out of reach, its step still
//   a status a screen reader hears.
// - The toast covers none of the level's heading (HEADS: its title, PERFORM's
//   share button and KEEP/BACK, EVOLVE's pips and line and its small map, and
//   the two lines in its foot: how the pair was dealt, and the forecast),
//   each of which must be in the level (a phone hides EVOLVE's title).
// - On a phone held upright at PATCH, with the patch wider than the well,
//   the toast stands clear of the edges (*n ›*, and *‹ n* once a tap on
//   *n ›* brings it up under the toast), which are controls like any other,
//   and on PATCH's first visit the guide pill does not give way to it.
// - On a phone on its side (667 × 331 and 874 × 330, in Safari with its bars,
//   and 844 × 390) the receipt covers nothing of EVOLVE after the first pick,
//   and nothing once the model has fitted and forecasts each pair, the longest
//   forecast it writes included, the forecast's words among what it must not
//   cover. (The forecast widened the box beside the receipt's slot, which was
//   then not offered, and from the seventh pick on the receipt stood over
//   EVOLVE POOL.) The other levels are not claimed at the first two. Where
//   nothing on EVOLVE is free it covers CIRCUIT and PATCH alone: at 568 × 320,
//   and, while a generation breeds, at 667 × 331 and at 812 × 375 with a notch.
// - There, and at 740 × 360 and with a notch at 874 × 330, the receipt keeps
//   its place as the next pair slides in and as its forecast comes, and moves
//   once at most from the pick to the end of a generation begun under it: off
//   EVOLVE POOL's bar and STOP as it begins, and not back as it ends. The bar
//   and STOP keep one size through every word the bar says. The keys brought
//   up under a receipt leave it above their drawer (740 × 360, 390 × 844).
// - On a phone, a swipe up on the banner puts it away: the swipe itself
//   (`.swiped`, which nothing but a swipe adds), not its window running out.
// - The toast covers none of the label of TASTE's track either (in HEADS,
//   beside TASTE's title), which says the moment the map shows: on a phone
//   held upright it is a row of its own over the track, and the banner
//   stood on it, clear of the ▶ and the track under it (#529).
// - A change under the receipt (what each generation did, opened from the
//   keyboard where it stands) does not move it while the pointer rests on
//   it (ADR-025); it moves clear once the pointer leaves.
// - On a phone, the XY pad coming up under the receipt (from the keyboard)
//   moves it clear, after a tap on its words too: a finger that has lifted
//   holds nothing (a tap left `:hover` on the banner, which held it there).
//   Played as a phone is, by finger: a click would leave the mouse's place
//   behind, and the browser moves `:hover` off the banner from there when
//   the page changes, so the hold would not show.
//
// What it does not claim: anything with the keys' drawer up on a phone,
// where on some (on its side, or with larger text) PERFORM keeps no band a
// toast fits and it stands over the knobs (web-runtime.md § Toasts), that a finger held on the banner
// holds it as the pointer does (main.js `laneTouched`), anything of what is drawn on TASTE's
// map or on PATCH's rack, whose sounds and modules reach to every corner (a
// toast on TASTE lets the pointer through: taste_toast.spec.js), or where
// exactly the toast stands (toasts.test.mjs holds `placeLane`'s choices).
const { test, expect, goLevel, landed, setKeys, notch } = require("./fixtures");
const { generation, BAR_WORDS } = require("./evolve_page");

const LEVELS = ["evolve", "perform", "patch", "taste", "learning"];

// Each level's foot and action row: what the issue named, each of which must
// be on screen for the check to count.
const FOOT = {
  evolve: ["#play-a", "#choose-a", "#play-b", "#choose-b", "#skip-duel", "#evolve-btn", "#lineage-btn"],
  perform: [".pf-pads button", ".pf-pads .pf-wander", ".pf-share", ".pf-moved .pf-keep", ".pf-moved .pf-back"],
  patch: ["#pt-fit", "#pt-zoom-out", "#pt-zoom-in", "#rack-map-btn", "#rack-layout"],
  taste: ["#taste-tog", "#taste-tplay", "#taste-track"],
  learning: ["#md-copy", "#md-math-btn"],
};
// …and what sits beside the foot where the level is one screen (a desk, a
// tablet): UNDER THE HOOD's rows (the rail's stops, at the stage's right
// edge, are among every control). On a phone the hood is a pane of its own.
const DESK_FOOT = { perform: [".pf-hood-row"] };
const HEADS = {
  evolve: [".ev-title", "#teach-pips", "#teach-copy", "#ev-map", "#duel-rule", "#duel-pred"],
  perform: [".pf-title", ".pf-share", ".pf-moved"],
  patch: ["#rack-subject"],
  taste: ["#view-taste .lv-title", "#taste-tlabel"],
  learning: ["#view-learning .lv-title"],
};

/** What the pick's receipt covers at the level shown: each named control
 *  missing or whose middle a press would not reach, each other control
 *  whose middle a press would find the toast at or whose box meets the
 *  toast's, and each part of the heading it overlaps. A control is judged
 *  by the part of it its scrolling panes show (UNDER THE HOOD scrolls: a
 *  row scrolled out of its view is not on screen). Empty when it covers
 *  nothing; `["no receipt"]` with none up. */
const UNDER_THE_TOAST = ({ foot, heads }) => {
  const toast = [...document.querySelectorAll("#toasts .toast")].find((t) => !t.classList.contains("out") && /^Picked .+ over .+/.test(t.textContent));
  if (!toast) return ["no receipt"];
  const t = toast.getBoundingClientRect();
  const meets = (r) => r.left < t.right - 0.5 && r.right > t.left + 0.5 && r.top < t.bottom - 0.5 && r.bottom > t.top + 0.5;
  // The part of `e` on screen: its box cut by every pane around it that
  // clips (a scroller), or null when none of it shows.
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
  const shown = (e) => !!seen(e) && !e.closest(".hidden, [hidden]") && getComputedStyle(e).visibility !== "hidden";
  const name = (e) => `${e.id ? "#" + e.id : "." + [...e.classList].join(".")} "${(e.getAttribute("aria-label") || e.textContent || "").trim().replace(/\s+/g, " ").slice(0, 28)}"`;
  const at = (e) => {
    const r = seen(e);
    return document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
  };
  const view = document.querySelector("section.view.on");
  const out = [];
  for (const sel of foot) {
    const els = [...view.querySelectorAll(sel)].filter(shown);
    if (!els.length) out.push(`${sel} is not on screen`);
    for (const e of els) {
      const hit = at(e);
      if (!hit || !(hit === e || e.contains(hit))) out.push(`a press at the middle of ${name(e)} reaches ${hit ? name(hit) : "nothing"}`);
    }
  }
  // Every control at the level, on the rail and in the guide pill, but those
  // drawn on the map or the rack.
  const controls = [...view.querySelectorAll("button, input:not([type=hidden]), select, textarea, [role=slider], [role=tab], [tabindex='0']"),
    ...document.querySelectorAll("#rail button, #guide button")]
    .filter((e) => shown(e) && !e.closest("#taste-crt, #rack-svg") && e.id !== "taste-crt");
  for (const e of controls) {
    const hit = at(e);
    if (hit && hit.closest("#toasts")) out.push(`a press at the middle of ${name(e)} reaches the toast`);
    else if (meets(seen(e))) out.push(`the toast meets ${name(e)}`);
  }
  for (const sel of heads) {
    const els = [...view.querySelectorAll(sel)];
    if (!els.length) out.push(`${sel} is not in the level`);
    for (const e of els) if (shown(e) && meets(seen(e))) out.push(`the toast covers ${sel}`);
  }
  return out;
};

// How long the receipt is given to settle clear of the level once it is
// there (a frame, after what moved under it): well inside its seven seconds,
// so a failure names what it covers, not that it went.
const SETTLE_MS = 5_000;

/** The preset `name` in hand, pressed in the bank (its sheet, where a phone
 *  has one) at the level shown, once the press's own open has landed. */
async function openFromBank(page, app, name, press) {
  const sheet = page.locator("#bank-btn");
  if (await sheet.isVisible()) await press(sheet);
  await press(page.locator("#bank-tab-presets"));
  const opened = await app.now();
  await press(page.locator(".bank-item", { hasText: name }).first().locator(".bi-name"));
  // At least once: a row redrawn under the press is pressed again, and the
  // engine answers a second ask with the sound the first one made.
  await expect.poll(async () => (await app.sent({ type: "load_preset", open: true }, { after: opened })).length, `the press asked for ${name}`).toBeGreaterThan(0);
  const [load] = await app.sent({ type: "load_preset", open: true }, { after: opened });
  const loaded = await app.replyTo(load, { timeout: 60_000 });
  expect(loaded.id, `${name} joined the pool`).toBeGreaterThan(0);
  await app.engine((timeout) => expect.poll(async () => (await app.sent({ type: "edit_begin", id: loaded.id }, { after: opened })).length, { timeout }).toBeGreaterThan(0), { ms: 30_000 });
  const [begin] = await app.sent({ type: "edit_begin", id: loaded.id }, { after: opened });
  await app.replyTo(begin, { timeout: 60_000 });
  await expect(page.locator("#rack-subject")).toContainText(name);
  await expect(page.locator("body")).not.toHaveClass(/\bbank-open\b/);
}

/** PERFORM's sound moved from home, so KEEP and BACK are up: Glass Pad in
 *  hand on its shipped wiring, and a control of it turned from the keyboard
 *  the way it opens there. Pointer moves are taps with `touch` (no mouse
 *  left anywhere), clicks without.
 *
 *  Not the sound boot deals: nothing promises it a control that turns up
 *  (#574). When that was found, seed 39 dealt one no control reached (0 of
 *  6) at 375 × 667, and seeds 7, 22, 27 and 40 ones whose controls turned
 *  down only, so the knob this waited for never came, for the whole of the
 *  test's time. The seeds that deal such sounds have changed since
 *  (ADR-028); that some do has not.
 *
 *  Opened at PATCH, through the bank's sheet where a phone has one (as
 *  phone_fits.spec.js `presetByTouch` opens it), Glass Pad plays at once on
 *  the wiring shipped with the app (perform-wirings.json: Bright turns both
 *  ways), the same on every seed, and is measured again in the background
 *  ("re-checking"). That measurement is held from main until the sound has
 *  moved. Landed between the knob being chosen here and the first press (the
 *  presses are a hand, which a wiring waits out), it could close the half
 *  they push toward, or make the control a search one, and nothing would
 *  move. Landed after, it cannot take the move away: the controls are wired
 *  around the sound where the hand left it and home stays home (perform.js
 *  `applyWired`), and a control whose half it closed stops at the centre,
 *  the sound still moved (web-runtime.md § PERFORM on the main thread).
 *  Waiting for it instead cost about 10 s a test here, behind the pool's
 *  fill (perform_instant.spec.js's test that waits for one takes 23 to 88 s
 *  on CI). */
async function moveFromHome(page, app, { touch = false } = {}) {
  const press = (target) => (touch ? target.tap() : target.click());
  const level = (name) => (touch ? tapLevel(page, name) : goLevel(page, name));
  await level("patch");
  await app.hold("perform_wired");
  await openFromBank(page, app, "Glass Pad", press);
  // Glass Pad's own arrival, not its name over the rack: a dealt sound can
  // be called Glass Pad too (the generator's adjectives hold Glass, its
  // nouns Pad), and once the preset joins it is Glass Pad 2 (a preset's name
  // is claimed first), which reads as Glass Pad to a contains-check before
  // the open and after. The press asked for the preset; its answer put it in
  // the pool (an id of 0 is "the pool is still filling", and no bench open
  // follows); the bench open main then asked for, by that id, has landed.
  // (`openFromBank` waits for all of it.)
  await level("perform");
  await app.engine((timeout) => expect(page.locator(".pf-name")).toHaveText("Glass Pad", { timeout }), { ms: 30_000 });
  // Wired from the file at once, none waiting: a file that came too late to
  // be read would leave the controls listening for the measurement held.
  await app.reached({ wired: true, ms: 30_000 });
  const knob = page.locator(".pf-deck .pf-knob:not(.search):not(.pending)").first();
  const key = /\bhalf-hi\b/.test(await knob.getAttribute("class")) ? "ArrowDown" : "ArrowUp";
  await knob.focus();
  for (let i = 0; i < 8; i++) await page.keyboard.press(key);
  await expect(page.locator(".pf-moved")).toHaveClass(/\bon\b/);
  await app.release();
}

/** Pick A in EVOLVE once its pair is up, and wait for the receipt on screen. */
async function pick(page, app) {
  await goLevel(page, "evolve");
  const choose = page.locator("#choose-a");
  await app.engine((timeout) => expect(choose).toBeEnabled({ timeout }), { ms: 30_000 });
  await choose.click();
  await expect(page.locator("#toasts .toast:not(.out)", { hasText: /^Picked .+ over .+/ })).toBeVisible();
}

/** A pick's receipt on screen at `level`: picked in EVOLVE, and carried
 *  there within its window. */
async function receiptAt(page, app, level) {
  await pick(page, app);
  if (level !== "evolve") await goLevel(page, level);
}

/** What the receipt covers at `level` (UNDER_THE_TOAST), the foot a desk's
 *  or a phone's. */
const covered = (page, level, desk) =>
  page.evaluate(UNDER_THE_TOAST, { foot: [...FOOT[level], ...(desk ? DESK_FOOT[level] || [] : [])], heads: HEADS[level] });

for (const { width, height, touch } of [{ width: 1440, height: 900 }, { width: 1280, height: 720 }, { width: 820, height: 1180, touch: true }]) {
  test.describe(`a desk, ${width} × ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: !!touch });

    test(`a pick's receipt covers no control and no heading at any level at ${width} × ${height}`, async ({ page, app }) => {
      await app.boot();
      await moveFromHome(page, app);
      for (const level of LEVELS) {
        await receiptAt(page, app, level);
        await expect.poll(() => covered(page, level, true), { message: `what a pick's receipt covers at ${level}`, timeout: SETTLE_MS }).toEqual([]);
      }
    });
  });
}

/** Do two of Playwright's boxes overlap? */
const boxesMeet = (a, b) => a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;

/** The pick's receipt on screen, and the wait until it is at rest: its
 *  entry (`toast-in`, 8 px down into place over `--d-state`) played out, so
 *  its box is where the lane put it. */
async function atRest(page) {
  const receipt = page.locator("#toasts .toast:not(.out)", { hasText: /^Picked .+ over .+/ });
  await expect(receipt).toBeVisible();
  await expect.poll(() => receipt.evaluate((el) => el.getAnimations().length), "the receipt's entry played out").toBe(0);
  return receipt;
}

// ADR-025: a change under the receipt never moves it from under the hand.
// What each generation did, opened from the keyboard under EVOLVE's receipt
// at 1440 × 900, would take the receipt's place: while the pointer rests on
// the receipt it stays where it is, and once the pointer leaves it moves
// clear of the strip.
test("a change under a toast waits while the pointer rests on it, and the toast moves clear once it leaves", async ({ page, app }) => {
  await app.boot();
  await pick(page, app);
  await expect.poll(() => covered(page, "evolve", true), { message: "what a pick's receipt covers at evolve", timeout: SETTLE_MS }).toEqual([]);
  const receipt = await atRest(page);
  await receipt.locator(".toast-msg").hover();
  const held = await receipt.boundingBox();
  await page.locator("#lineage-btn").focus();
  await page.keyboard.press("Enter");
  const strip = page.locator("#lineage-pop");
  await expect(strip).toBeVisible();
  const box = await strip.boundingBox();
  expect(boxesMeet(held, box), "the strip opens where the receipt stands").toBe(true);
  await app.quiet();
  expect(await receipt.boundingBox(), "the receipt under the pointer has not moved").toEqual(held);
  await page.mouse.move(box.x + 4, box.y + box.height - 4);
  await expect.poll(async () => boxesMeet(await receipt.boundingBox(), await strip.boundingBox()), "the receipt over the strip once the pointer has left it").toBe(false);
});

/** The guide pill standing aside for the toast (PERFORM at 375 × 667,
 *  where nothing else is free, with the face or the XY pad up): its × out of reach,
 *  and its step still a status in the accessibility tree, heard as each
 *  step comes up (accessibility.md). Hidden whole, it left the tree. */
async function pillAside(page) {
  const pill = page.locator("#guide");
  await expect(pill).toHaveClass(/\bunder-toast\b/);
  await expect(pill.getByRole("status"), "the pill's step, to a screen reader").toHaveCount(1);
  await expect(pill.getByRole("button", { name: "Stop showing these" }), "the pill's ×").toHaveCount(0);
}

/** PERFORM crowded: the pill standing aside for the receipt with the face
 *  up; then the XY pad up under it (from the keyboard), where the well, a
 *  picture the receipt may stand over, was: the receipt covers nothing, the
 *  pill standing aside for it still, and Esc puts the face back. */
async function crowdedPerform(page) {
  await pillAside(page);
  await page.locator(".pf-xy-btn").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".pf-xy")).toBeVisible();
  await expect.poll(() => covered(page, "perform", false), { message: "what a pick's receipt covers at perform, the XY pad up", timeout: SETTLE_MS }).toEqual([]);
  await pillAside(page);
  await page.keyboard.press("Escape");
  await expect(page.locator(".pf-xy")).toBeHidden();
}

for (const [width, height, crowded] of [[390, 844], [375, 667, true], [844, 390]]) {
  test.describe(`a phone, ${width} × ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });
    // What else holds at a level, at this size: the pill standing aside on
    // a crowded PERFORM.
    const alsoAt = Object.fromEntries(LEVELS.map((l) => [l, crowded && l === "perform" ? crowdedPerform : async () => {}]));

    test(`on a phone at ${width} × ${height} a pick's receipt covers no control and no heading at any level, and a swipe up puts it away`, async ({ page, app }) => {
      await app.boot();
      await moveFromHome(page, app);
      for (const level of LEVELS) {
        await receiptAt(page, app, level);
        await expect.poll(() => covered(page, level, false), { message: `what a pick's receipt covers at ${level}`, timeout: SETTLE_MS }).toEqual([]);
        await alsoAt[level](page);
      }
      // A swipe up on the toast puts it away (main.js `note`), wherever it
      // stands now: a finger of the browser's own (CDP, as
      // touch_gestures.spec.js makes one), on its words, 40 px up in four
      // moves. The element itself is held, since a toast whose window ran
      // out also leaves the lane: a swipe marks it `.swiped` and takes it
      // off at once (within two seconds here, well inside what is left of
      // its window), and nothing else marks it so.
      const receipt = await atRest(page);
      const swiped = await receipt.elementHandle();
      const box = await receipt.locator(".toast-msg").boundingBox();
      const x = Math.round(box.x + box.width / 2);
      const y = Math.round(box.y + box.height / 2);
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
      const finger = (type, dy) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: dy == null ? [] : [{ x, y: y - dy, id: 1 }] });
      await finger("touchStart", 0);
      for (const dy of [10, 20, 30, 40]) await finger("touchMove", dy);
      await finger("touchEnd");
      await expect.poll(() => swiped.evaluate((el) => ({ swiped: el.classList.contains("swiped"), onScreen: el.isConnected })), { message: "the receipt, swiped up", timeout: 2_000 }).toEqual({ swiped: true, onScreen: false });
    });
  });
}

/** The next pick forecast as a miss all but certain, whose line is the longest
 *  the page writes: the engine's own probability for A rewritten, the words
 *  the page's. */
const missNext = (app) => app.amend({ type: "duel_pred", choseA: true }, { pred: 0.001 });
const MISS = "it guessed the other · 100% · fairly sure";

/** EVOLVE at its top, as a player finds it: Playwright scrolls a phone's
 *  level to press what a receipt was over, and what the next one covers is
 *  another matter there. */
const atItsTop = (page) => page.locator("#view-evolve").evaluate((el) => { el.scrollTop = 0; });

/** Six more picks, so the model has fitted and forecasts each pair, the lane
 *  empty after them; then a pick it forecast wrong, its receipt and its
 *  forecast on screen. */
async function receiptBesideAForecast(page, app) {
  await app.teach(6);
  await expect(page.locator("#toasts .toast"), "the last receipt gone").toHaveCount(0, { timeout: 30_000 });
  await missNext(app);
  await goLevel(page, "evolve");
  await atItsTop(page);
  await receiptAt(page, app, "evolve");
  await expect(page.locator("#duel-pred")).toHaveText(MISS, { timeout: 15_000 });
}

for (const [width, height] of [[667, 331], [874, 330], [844, 390]]) {
  test.describe(`a phone on its side, ${width} × ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });

    test(`on a phone at ${width} × ${height} a pick's receipt covers neither EVOLVE POOL nor the forecast, before the first fit and after it`, async ({ page, app }) => {
      await app.boot();
      await receiptAt(page, app, "evolve");
      await expect.poll(() => covered(page, "evolve", false), { message: "what the first pick's receipt covers", timeout: SETTLE_MS }).toEqual([]);
      await receiptBesideAForecast(page, app);
      await expect.poll(() => covered(page, "evolve", false), { message: "what a pick's receipt covers beside a forecast", timeout: SETTLE_MS }).toEqual([]);
    });
  });
}

/** What the receipt covers on EVOLVE, and what it covers there but the cards'
 *  CIRCUIT and PATCH, over which it stands where nothing is free. */
const coveredAll = (page) => covered(page, "evolve", false);
/** Of those, what is the receipt's doing while a generation breeds: EVOLVE
 *  POOL is then its bar and takes no press, which reaches the box round it. */
const byTheReceipt = async (list) => (await list).filter((said) => !/ reaches #evolve-wrap /.test(said));
const coveredButCircuit = async (page) => (await covered(page, "evolve", false)).filter((said) => !/#(flip|promote)-[ab]\b/.test(said));

/** Every place the receipt stands from now on, a frame at a time, in
 *  `window.__stood`: its right and lower edges, which it is placed by. (Its
 *  left one gives as the lane's counter comes up in it.) */
const watchReceipt = (page) => page.evaluate(() => {
  const stood = (window.__stood = []);
  const look = () => {
    const holder = document.getElementById("toasts");
    if (holder.querySelector(".toast:not(.out)")) {
      const r = holder.getBoundingClientRect();
      const at = `right ${Math.round(r.right)}, foot ${Math.round(r.bottom)}`;
      if (stood.at(-1) !== at) stood.push(at);
    }
    requestAnimationFrame(look);
  };
  look();
});
const stood = (page) => page.evaluate(() => window.__stood);

test.describe("the smallest phone on its side, 568 × 320", () => {
  test.use({ viewport: { width: 568, height: 320 }, hasTouch: true, isMobile: true });

  test("at 568 × 320, with nowhere free on EVOLVE, a pick's receipt covers CIRCUIT and PATCH and nothing else", async ({ page, app }) => {
    await app.boot();
    await receiptBesideAForecast(page, app);
    await expect.poll(() => coveredButCircuit(page), { message: "what a pick's receipt covers but CIRCUIT and PATCH", timeout: SETTLE_MS }).toEqual([]);
  });
});

// A pick's receipt stands seven seconds, and in them the next pair slides in,
// the forecast comes, and a generation can begin and end. It went to a card
// and back as the pair slid in, up 12 to 18 px as the forecast came, and at
// 740 × 360 from the foot to B's card and back as the bar's words grew and
// went, B's PATCH under the finger where NOT WHAT I MEANT had just been.
const BREEDING = [
  { width: 874, height: 330, over: coveredAll },
  { width: 740, height: 360, over: coveredAll },
  { width: 667, height: 331, over: coveredButCircuit },
];
const BREEDING_WITH_A_NOTCH = [
  { width: 874, height: 330, px: 62, over: coveredAll },
  { width: 812, height: 375, px: 50, over: coveredButCircuit },
];

/** A pick, the next pair, its forecast and a whole generation, with what must
 *  hold on the way; the places the receipt stood, from the first. */
async function throughAGeneration(page, app, over) {
  await app.filled();
  await app.teach(6);
  await expect(page.locator("#toasts .toast"), "the last receipt gone").toHaveCount(0, { timeout: 30_000 });
  await expect(page.locator("#duel-pred"), "no forecast yet").toHaveText("");
  await missNext(app);
  await app.stall("refine");
  const facts = await app.facts();
  await atItsTop(page);
  await watchReceipt(page);
  // The forecast kept back until the receipt stands, the pair slid in.
  await app.hold({ type: "duel_pred", choseA: true });
  await pick(page, app);
  await app.quiet(500);
  await app.release();
  await expect(page.locator("#duel-pred")).toHaveText(MISS, { timeout: 15_000 });
  await app.quiet(200);
  expect(await stood(page), "where the receipt stood as the pair slid in and the forecast came").toHaveLength(1);

  await page.locator("#evolve-btn").evaluate((el) => el.click());
  const bar = await generation(page, app, facts);
  expect(await byTheReceipt(over(page)), "what the receipt covers while a generation breeds").toEqual([]);
  bar.push(...(await generation(page, app, facts, { end: true })));
  const rest = bar.pop();
  expect(rest.says, "the generation ended").toBe("evolve pool");
  expect(bar.map((b) => b.says)).toEqual([...BAR_WORDS, BAR_WORDS.at(-1)]);
  expect(new Set(bar.map((b) => b.box)).size, `the bar and STOP keep one size: ${bar.map((b) => b.box).join(", ")}`).toBe(1);
  await expect(page.locator("#toasts .toast:not(.out)", { hasText: /^Picked .+ over .+/ }), "the receipt still up").toBeVisible();
  return stood(page);
}

for (const { width, height, over } of BREEDING) {
  test.describe(`breeding on a phone on its side, ${width} × ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });

    test(`at ${width} × ${height} a pick's receipt moves once at most, off EVOLVE POOL's bar and STOP as a generation begins, and not as it ends`, async ({ page, app }) => {
      await app.boot();
      const places = await throughAGeneration(page, app, over);
      expect(places.length, `where it stood: ${places.join("; ")}`).toBeLessThanOrEqual(2);
    });
  });
}
for (const { width, height, px, over } of BREEDING_WITH_A_NOTCH) {
  test.describe(`breeding on a phone with a notch on its side, ${width} × ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });

    test(`with a ${px} px notch at ${width} × ${height} a pick's receipt moves once at most as a generation begins and ends`, async ({ page, app, browserName }) => {
      // eslint-disable-next-line playwright/no-skipped-test -- a notch is Chromium's safe-area override (CDP), and no other browser has one
      test.skip(browserName !== "chromium", "a notch is Chromium's safe-area override (CDP)");
      await app.boot();
      await notch(page, px);
      const places = await throughAGeneration(page, app, over);
      expect(places.length, `where it stood: ${places.join("; ")}`).toBeLessThanOrEqual(2);
    });
  });
}

// The keys' drawer takes the foot a receipt stands on, and is not one of the
// level's controls: it is the end of the room.
for (const { width, height } of [{ width: 740, height: 360 }, { width: 390, height: 844 }]) {
  test.describe(`the keys brought up under a receipt, ${width} × ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });

    test(`at ${width} × ${height} the keys brought up as a pick's receipt stands leave it over neither the drawer nor the menu bar`, async ({ page, app }) => {
      await app.boot();
      await app.filled();
      await expect(page.locator("#toasts .toast"), "the last toast gone").toHaveCount(0, { timeout: 30_000 });
      await pick(page, app);
      await setKeys(page, "up");
      const between = () => page.evaluate(() => {
        const box = (s) => document.querySelector(s).getBoundingClientRect();
        const t = box("#toasts");
        return { overTheKeys: box(".keybar").top - t.bottom >= 0, underTheMenuBar: t.top - box(".menubar").bottom >= 0 };
      });
      await expect.poll(between, { timeout: SETTLE_MS }).toEqual({ overTheKeys: true, underTheMenuBar: true });
      await expect(page.locator("#toasts .toast:not(.out)", { hasText: /^Picked .+ over .+/ }), "the receipt still up").toBeVisible();
    });
  });
}

// PATCH's edges (#519) are controls a finger needs, and they run down the
// well's sides: while the patch is wider than the well, *n ›* (and once the
// camera is inside the patch, *‹ n*) stands from 48 px below the well's top
// to 48 px above its foot. A banner across the screen met the right one at
// every height it could stand at, so with nowhere free the lane kept clear
// of the strips alone and stood over *n ›* (at 375 × 667, 438 to 484 px
// down, across the edge's 318 to 362). It now stands narrowed between the
// edges (toasts.js `bannerColumn`), and moves when an edge comes up under
// it: *‹ n*, brought up by a tap on *n ›*.
//
// The patch is Loom, a preset with three modules past the well's right edge
// here, and still some past it once a tap has brought *‹ n* up. A dealt sound
// of two or three modules fits whole and has no edges (#619).
test.describe("a phone, 375 × 667, PATCH's edges", () => {
  test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true });

  /** Loom in hand, opened at EVOLVE, so PATCH is not visited before the test
   *  goes there; and the lane empty after, so the pick's receipt is not kept
   *  waiting behind the open's toast, which its window would run out in. */
  async function loomInHand(page, app) {
    await tapLevel(page, "evolve");
    await openFromBank(page, app, "Loom", (target) => target.tap());
    await expect(page.locator("#toasts .toast"), "the open's toast gone").toHaveCount(0, { timeout: 30_000 });
  }

  test("on a phone a toast over the rack stands between PATCH's edges, and moves clear of one that comes up under it", async ({ page, app }) => {
    await app.boot();
    await loomInHand(page, app);
    await receiptAt(page, app, "patch");
    await expect(page.locator("#pt-edge-r"), "n ›: the patch is wider than the well at its fit").toBeVisible();
    await expect(page.locator("#pt-edge-l")).toBeHidden();
    await expect.poll(() => covered(page, "patch", false), { message: "what a pick's receipt covers at patch, n › up", timeout: SETTLE_MS }).toEqual([]);
    await page.locator("#pt-edge-r").tap();
    await expect(page.locator("#pt-edge-l"), "‹ n: a module past the well's left edge too").toBeVisible();
    await expect(page.locator("#pt-edge-r"), "n ›: still one past its right edge").toBeVisible();
    await expect.poll(() => covered(page, "patch", false), { message: "what a pick's receipt covers at patch, both edges up", timeout: SETTLE_MS }).toEqual([]);
  });

  // On PATCH's first visit its steps are up in the guide pill, under the
  // well. The banner across the screen found no band over the rack, and
  // stood over the pill, which gave way (unseen, its × out of reach) though
  // the rack beside *n ›* had room: the column is tried before the pill
  // gives way.
  test("on a phone, on PATCH's first visit, a toast over the rack stands beside n › and leaves the guide pill in sight", async ({ page, app }) => {
    await app.boot({ seen: false });
    await loomInHand(page, app);
    await receiptAt(page, app, "patch");
    await expect(page.locator("#pt-edge-r"), "n ›: the patch is wider than the well at its fit").toBeVisible();
    await expect(page.locator("#guide"), "PATCH's first steps").toBeVisible();
    await expect.poll(() => covered(page, "patch", false), { message: "what a pick's receipt covers at patch, the guide pill up", timeout: SETTLE_MS }).toEqual([]);
    // Read once, with the receipt still up: a retried assertion would pass
    // once the receipt's window ran out and the pill came back.
    const at = await page.evaluate(() => ({
      receipt: [...document.querySelectorAll("#toasts .toast:not(.out)")].some((t) => /^Picked .+ over .+/.test(t.textContent)),
      pillAside: document.getElementById("guide").classList.contains("under-toast"),
    }));
    expect(at, "the guide pill in sight beside the receipt").toEqual({ receipt: true, pillAside: false });
  });
});

/** Go to a level by a tap on its stop, as a finger does. */
async function tapLevel(page, level) {
  const stop = page.locator(`.rail-stop[data-level="${level}"]`);
  await stop.tap();
  await expect(stop).toHaveAttribute("aria-current", "location");
  await landed(page);
}

// A finger that has lifted holds nothing (ADR-025 holds the lane under a
// resting pointer or a finger on the banner). A tap on the banner's words
// left `:hover` on it, and the lane read that as a hand on it: the XY pad
// coming up under the banner then left it there, over the pad (it stood
// there 1.5 s later in three runs of three), until something else moved it.
// Everything is tapped, as on a phone, but the knob and the XY pad, turned
// and opened from the keyboard, which moves no pointer.
test.describe("a phone, 390 × 844, the XY pad", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("on a phone a toast moves clear of the XY pad coming up under it, after a tap on its words too", async ({ page, app }) => {
    await app.boot();
    await moveFromHome(page, app, { touch: true });
    await tapLevel(page, "evolve");
    const choose = page.locator("#choose-a");
    await app.engine((timeout) => expect(choose).toBeEnabled({ timeout }), { ms: 30_000 });
    await choose.tap();
    await tapLevel(page, "perform");
    await expect.poll(() => covered(page, "perform", false), { message: "what a pick's receipt covers at perform", timeout: SETTLE_MS }).toEqual([]);
    const receipt = await atRest(page);
    await receipt.locator(".toast-msg").tap();
    await page.locator(".pf-xy-btn").focus();
    await page.keyboard.press("Enter");
    const pad = page.locator("#pf-xy");
    await expect(pad).toBeVisible();
    await expect.poll(async () => boxesMeet(await receipt.boundingBox(), await pad.boundingBox()), { message: "the receipt over the XY pad", timeout: SETTLE_MS }).toBe(false);
    await expect.poll(() => covered(page, "perform", false), { message: "what a pick's receipt covers at perform with the XY pad up", timeout: SETTLE_MS }).toEqual([]);
  });
});
