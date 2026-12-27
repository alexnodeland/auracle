// The shell's ways in, for the specs (Plan-008): the way to a level (stops.js), KEYS ⋯, the
// bank's tabs, the model view, PATCH's catalog and ⌘K's list, and the header's sheets. They use the
// app's own hooks (`aria-current` on a level's control, KEYS ⋯'s popover, the tabs'
// `aria-selected`, `body.model-view`, the list's options), never a
// test-only attribute.
const { expect } = require("@playwright/test");
const { stopOf, youAreAt, STOPS, STOP_NAMES, MOVING, pressTo } = require("./stops");

/** Go to a level by its own control, as a player does, and wait until the
 *  control says you are there and the move has landed: its level alone on,
 *  nothing scaled or flying (shell.js `settle`), so what a spec reads next
 *  is where it rests. `level` is perform, patch, evolve, taste or
 *  learning. */
async function goLevel(page, level) {
  await pressTo(page, level);
  await atLevel(page, level);
  await landed(page);
}

/** The app says you are at `level`, however you came; `opts` is the
 *  assertion's own (`{ timeout }`). It says nothing about the move having
 *  landed (`landed`). */
async function atLevel(page, level, opts) {
  await expect(page.locator(youAreAt(level)), `at ${level}`).toHaveCount(1, opts);
}

/** The move between the levels in flight has landed (shell.js `settle`):
 *  one level on, nothing still on its way, and no face in flight. */
async function landed(page) {
  await expect(page.locator("section.view.on")).toHaveCount(1);
  await expect(page.locator(MOVING)).toHaveCount(0);
  await expect(page.locator(".zoom-face.on")).toHaveCount(0);
}

/** On a phone, put the keys' drawer up or down as KEYS does, and wait for the
 *  level to stand in the room it leaves; a no-op when it is there already. */
async function setKeys(page, to) {
  const keys = page.locator("#keys-toggle");
  if ((await keys.getAttribute("aria-expanded")) !== String(to === "up")) await keys.tap();
  await expect(keys).toHaveAttribute("aria-expanded", String(to === "up"));
  await landed(page);
}

/** Open KEYS ⋯, where HOLD, UNI, ARP, SYNC, glide, the keybed's size, panic
 *  and the arp's settings live; a no-op when it is open. */
async function openKeys(page) {
  const pop = page.locator("#keys-pop");
  if (await pop.isHidden()) await page.locator("#keys-btn").click();
  await expect(pop).toBeVisible();
}

/** Show a bank by its tab, as a player does, and wait until the tab says it
 *  is shown. `bank` is pool, saved or presets. */
async function bankTab(page, bank) {
  const tab = page.locator(`.bank-tabs [role=tab][data-bank="${bank}"]`);
  await tab.click();
  await expect(tab).toHaveAttribute("aria-selected", "true");
}

/** Press MODEL: the header's own button on a touch screen, and with a mouse the
 *  row in … */
async function pressModel(page) {
  const model = page.locator("#model-btn");
  if (await model.isVisible()) return model.click();
  await openMore(page);
  await page.locator("#more-model").click();
  await expect(page.locator("#more-sheet")).toBeHidden();
}

/** Open the place's … menu, or the sheet of the sound in hand; a no-op when it
 *  is open. */
async function openMore(page) {
  const sheet = page.locator("#more-sheet");
  if (await sheet.isHidden()) await page.locator("#more-btn").click();
  await expect(sheet).toBeVisible();
}
/** Press a row of the place's …, by its name, as a player does: PERFORM's Share,
 *  XY pad, Arrange your controls, How it works and Stage mode. */
async function more(page, row) {
  await openMore(page);
  await page.locator("#more-rows .row").filter({ hasText: new RegExp(`^${row}\\b`) }).click();
  await expect(page.locator("#more-sheet")).toBeHidden();
}
/** Leave PERFORM's XY pad or How it works by the × they share. */
async function leaveWell(page) {
  await page.locator(".pf-leave").click();
  await expect(page.locator(".pf-well")).toHaveAttribute("data-mode", "face");
}
async function openSound(page) {
  const sheet = page.locator("#sound-sheet");
  if (await sheet.isHidden()) await page.locator("#sound-btn").click();
  await expect(sheet).toBeVisible();
}

/** Stop, beside what runs, is up and takes a press: one that came up by itself
 *  takes none for 300 ms (parts.js `HOLD_MS`, held by parts.test.mjs), which a
 *  spec is quick enough to be inside. */
async function stopUp(page, opts) {
  await expect(page.locator("#job-stop")).toBeVisible(opts);
  await page.evaluate(() => new Promise((done) => setTimeout(done, 350)));
}

/** Turn the model view on (or off) as a tap keeps it, and wait until the page
 *  says so (`body.model-view`). */
async function modelView(page, on = true) {
  const body = page.locator("body");
  const is = await body.evaluate((b) => b.classList.contains("model-view"));
  if (is !== on) await pressModel(page);
  if (on) await expect(body).toHaveClass(/\bmodel-view\b/);
  else await expect(body).not.toHaveClass(/\bmodel-view\b/);
}

/** Open PATCH's catalog (ADD MODULE), where every module is added from;
 *  a no-op when it is open (a new patch opens it). */
async function openCatalog(page) {
  const cat = page.locator("#nodebank");
  if (await cat.isHidden()) await page.locator("#pt-add").click();
  await expect(cat).toBeVisible();
}

/** The row of ⌘K's list whose label is `label`, exactly. */
function commandRow(page, label) {
  const exact = new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`);
  return page.locator("#cmdk-list .cmdk-it").filter({ has: page.locator(".cmdk-lab", { hasText: exact }) });
}

/** Wait until ⌘K's list is drawn whole: it draws the rows in sight with the
 *  key or the letter and the rest in idle time after (#513), so a spec that
 *  reads every row (not one it finds by its label) waits for them. Each row
 *  says how long the whole list is (`aria-setsize`). */
async function listWhole(page) {
  await expect.poll(() => page.evaluate(() => {
    const rows = document.querySelectorAll("#cmdk-list .cmdk-it");
    return !rows.length || rows.length === Number(rows[0].getAttribute("aria-setsize"));
  }), { message: "⌘K's list drawn whole" }).toBe(true);
}

/** Open ⌘K's list as a player does with the mouse or a finger: by Find in the
 *  header, or on a phone held upright the first row of …; a no-op when it is
 *  open. */
async function openFind(page) {
  const list = page.locator("#cmdk"), find = page.locator("#cmdk-btn");
  if (await list.isHidden()) {
    if (await find.isVisible()) await find.click();
    else {
      await openMore(page);
      await page.locator("#more-find").click();
    }
  }
  await expect(list).toBeVisible();
}

/** Run a command from ⌘K's list as a player does with the mouse: ⌘K's
 *  button, the label typed, its row clicked; and wait for the list to close.
 *  What it opens (a panel, a file's picker) is the caller's to wait for. */
async function runCommand(page, label) {
  const list = page.locator("#cmdk");
  await openFind(page);
  await page.locator("#cmdk-input").fill(label);
  const row = commandRow(page, label);
  await expect(row).toHaveCount(1);
  await row.click();
  await expect(list).toBeHidden();
}

/** A phone's notch: `px` each side of the screen, as it is on its side, and
 *  the home indicator's 21 under it (CDP, so Chromium only). What the app
 *  pads itself by says it took. */
async function notch(page, px) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { left: px, right: px, top: 0, bottom: 21 } });
  await expect(page.locator(".app")).toHaveCSS("padding-left", `${px}px`);
  await expect(page.locator(".app")).toHaveCSS("padding-right", `${px}px`);
}

module.exports = { goLevel, atLevel, landed, stopOf, youAreAt, STOPS, STOP_NAMES, setKeys, openKeys, bankTab, modelView, pressModel, openMore, more, leaveWell, openSound, stopUp, openCatalog, commandRow, openFind, runCommand, listWhole, notch };
