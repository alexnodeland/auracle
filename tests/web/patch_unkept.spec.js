// An edit at PATCH that hasn't been kept yet outlives the page (#693).
//
// What this claims:
//
// - The page reloaded the moment an edit lands (inside the autosave's 2.5 s)
//   opens the sound it is an edit of, with the edit on the bench: the same
//   tree, the edit bar up with one change, the menu bar's "(edited)", a lock on
//   a module the edit added, and ↺ going back to the sound as it was opened.
// - Back on the bench it is kept like any edit, and an empty socket it left is
//   empty still. A start on PERFORM opens on it too, and it is what the voices
//   hold.
// - A page out of sight writes the edit with no word from the engine, and one
//   that lands while it is out of sight as it lands; on a phone, and with
//   the page closed after that.
// - An edit kept, taken back or left for another sound does not come back,
//   whenever the page is reloaded.
// - An edit whose sound has left the pool, one the engine refuses, and one it
//   traps on cost that edit alone: the pool, the other settings and the start
//   are as they were, and the start after is clean.
// - A sound the player opens while the start is still opening the edit's
//   stands, and never gets that edit.
// - Booth mode's New visitor leaves no edit behind.
//
// What is saved and what can be read back is apps/web/tests/unkept.test.mjs's.
const { test, expect, openApp, bankTab } = require("./fixtures");
const { openPreset, benchTree, settled } = require("./patch_page");

const bar = (page) => page.locator("#pt-editbar");
const subject = (page) => page.locator("#rack-subject");
const savedEdit = async (app) => (await app.savedUi())?.edit ?? null;

/** PATCH with the preset `name` open, and saved as one of the pool's sounds:
 *  an edit goes back on a sound the session beside it has. */
async function openSaved(app, name, how) {
  await openPreset(app, name, how);
  const id = await onBench(app);
  await expect.poll(() => app.page.evaluate((id) => new Promise((ok) => {
    const req = indexedDB.open("auracle");
    req.onerror = () => ok(false);
    req.onsuccess = () => {
      const get = req.result.transaction("kv").objectStore("kv").get("state");
      get.onsuccess = () => { req.result.close(); ok(!!get.result && JSON.parse(get.result.session).bank.some((e) => Number(e.id) === id)); };
    };
  }), id), `${name} is in the saved session`).toBe(true);
}

/** One change: the first knob in the page's order turned a step by its key.
 *  The engine's reply to it is waited for, unless `landed` is false. */
async function edit(app, { nth = 0, landed = true } = {}) {
  const { page } = app;
  await page.locator('#rack-svg g[data-addr][role="slider"]').nth(nth).focus();
  await page.keyboard.press("ArrowUp");
  if (landed) await settled(app);
}

/** The start is over: a sound is open, and what was owed to the bench has
 *  landed. */
async function opened(app) {
  await app.reply("bench");
  await settled(app);
}

/** The id of the sound on the bench, as the engine last opened one there. */
const onBench = async (app) => (await app.replies("bench")).filter((r) => r.subject != null).pop()?.subject ?? null;

/** The page gone and the app opened again in the same browser, with `set` made
 *  before it starts: a setting made on a live page is not there after a
 *  reload. */
async function nextVisit(app, context, set = async () => {}) {
  await app.page.close();
  const again = await openApp(await context.newPage());
  await set(again);
  await again.boot();
  return again;
}

/** What the browser has saved, its edit rewritten by `change`. */
const rewriteSaved = (page, change) => page.evaluate((change) => new Promise((ok, no) => {
  const req = indexedDB.open("auracle");
  req.onerror = () => no(req.error);
  req.onsuccess = () => {
    const tx = req.result.transaction("kv", "readwrite");
    const kv = tx.objectStore("kv");
    kv.get("state").onsuccess = (e) => {
      const state = e.target.result;
      Object.assign(state.ui.edit, change);
      kv.put(state, "state");
    };
    tx.oncomplete = () => { req.result.close(); ok(); };
    tx.onerror = () => no(tx.error);
  };
}), change);

/** The page as a phone leaves it when another app comes up: out of sight, and
 *  still running. */
const outOfSight = (page) => page.evaluate(() => {
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
  document.dispatchEvent(new Event("visibilitychange"));
});

test("a reload right after an edit opens its sound with the edit on the bench: the tree, the edit bar, the locks, and undo to as opened", async ({ page, app }) => {
  await app.boot();
  await openSaved(app, "Reese");
  const asOpened = await benchTree(app);
  await edit(app);
  // …and a module the edit adds, locked: the sound itself has nothing for that
  // lock to be on.
  const filters = page.locator('#rack-svg .rack-controls g.mod-group[data-kind="filter"]');
  const before = await filters.count();
  await filters.first().focus();
  await filters.first().locator(".mod-menu-btn").click();
  await page.locator("#ctx-menu .cm-item").filter({ hasText: /^duplicate/ }).click();
  await expect(page.locator("#pt-ed-n")).toHaveText("2 changes");
  await settled(app);
  await expect(filters).toHaveCount(before + 1);
  for (let i = 0; i <= before; i++) {
    await filters.nth(i).focus();
    await page.keyboard.press("l");
  }
  const locked = page.locator("#rack-svg .rack-plates .mod-plate.locked");
  await expect(locked).toHaveCount(before + 1);
  const said = /\d+ locked/.exec(await page.locator("#rack-meta").textContent())[0];
  const edited = await benchTree(app);
  const id = await onBench(app);

  await app.reload();
  await opened(app);
  expect(await onBench(app)).toBe(id);
  await expect(subject(page)).toHaveText("Reese (edited)");
  expect(await benchTree(app)).toBe(edited);
  await expect(bar(page)).toBeVisible();
  await expect(page.locator("#pt-ed-n")).toHaveText("1 change");
  await expect(page.locator("#rack-commit")).toBeEnabled();
  await expect(page.locator("#live-label")).toHaveText("Reese (edited)");
  await expect(locked).toHaveCount(before + 1);
  await expect(page.locator("#rack-meta")).toContainText(said);

  await page.locator("#pt-revert").click();
  await expect(page.locator("#pt-ed-n")).toHaveText("as opened");
  await settled(app);
  expect(await benchTree(app)).toBe(asOpened);

  // Taken back, it is gone from the next start, however soon that is.
  await app.reload();
  await opened(app);
  await expect(bar(page)).toBeHidden();
  expect(await benchTree(app)).not.toBe(edited);
  expect(await savedEdit(app)).toBeNull();
});

test("an edit that came back is kept like any other, its empty socket still empty", async ({ page, app }) => {
  await app.boot();
  await openSaved(app, "Glass Pad");
  const id = await onBench(app);
  const empty = page.locator('#rack-svg .rack-controls g.mod-group[data-kind="silence"]');
  const source = page.locator('#rack-svg .rack-controls g.mod-group[data-kind="supersaw"]');
  await source.focus();
  await source.locator(".mod-menu-btn").click();
  await page.locator("#ctx-menu .cm-item").filter({ hasText: /^set aside/ }).click();
  await settled(app);
  await expect(empty).toHaveCount(1);
  await app.reload();
  await opened(app);
  await expect(page.locator("#pt-ed-n")).toHaveText("1 change");
  await expect(empty).toHaveCount(1);
  await expect(page.locator("#rack-play")).toBeDisabled();
  await page.locator("#pt-revert").click();
  await settled(app);
  await expect(empty).toHaveCount(0);
  await expect(page.locator("#rack-play")).toBeEnabled();

  await edit(app);
  await app.reload();
  await opened(app);
  const edited = await benchTree(app);
  await page.locator("#improve-check").check();
  await page.locator("#rack-commit").click();
  const kept = await app.reply("committed");
  expect(kept.id).toBeGreaterThan(id);
  await expect(bar(page)).toBeHidden();
  expect(await benchTree(app)).toBe(edited);
  await expect.poll(() => savedEdit(app)).toBeNull();
});

test("a start on PERFORM opens on the edit, and the voices hold it", async ({ page, app }) => {
  // What the voices were last handed (live-audio.js `setPatch`).
  await page.addInitScript(() => {
    const post = MessagePort.prototype.postMessage;
    MessagePort.prototype.postMessage = function (m, ...rest) {
      if (m?.type === "patch") window.__voiced = m.tree;
      return post.call(this, m, ...rest);
    };
  });
  await app.boot();
  await openSaved(app, "Glass Pad");
  await edit(app);
  const edited = await benchTree(app);
  await app.level("perform");
  await app.reload();
  await opened(app);
  await expect(page.locator("#view-perform")).toBeVisible();
  await expect(page.locator("#live-label")).toHaveText("Glass Pad (edited)");
  expect(await benchTree(app)).toBe(edited);
  await expect.poll(() => page.evaluate(() => window.__voiced)).toBe(edited);
});

test("an edit kept, or left for another sound, doesn't come back", async ({ page, app }) => {
  await app.boot();
  await openPreset(app, "Glass Pad");
  await edit(app);
  // In the record first, so what follows has something to clear.
  await expect.poll(() => savedEdit(app)).not.toBeNull();
  await openPreset(app, "Reese");
  await app.reload();
  await opened(app);
  await expect(bar(page)).toBeHidden();
  expect(await savedEdit(app)).toBeNull();

  await openPreset(app, "Glass Pad");
  await edit(app);
  await expect.poll(() => savedEdit(app)).not.toBeNull();
  await page.locator("#improve-check").check();
  const t = await app.now();
  await page.locator("#rack-commit").click();
  await app.reply("committed", { after: t });
  // Kept, then turned and put back: the sound as it was kept, so no edit,
  // though it isn't the one that was opened.
  await edit(app);
  await page.keyboard.press("Control+z");
  await settled(app);
  await app.reload();
  await opened(app);
  await expect(bar(page)).toBeHidden();
  expect(await savedEdit(app)).toBeNull();
});

test("a sound opened while the start is still opening the edit's stands, and never gets that edit", async ({ page, app, context }) => {
  await app.boot();
  await openSaved(app, "Glass Pad");
  await edit(app);
  await expect.poll(() => savedEdit(app)).not.toBeNull();
  const edited = await onBench(app);
  const again = await nextVisit(app, context, (next) => next.holdRequests("edit_begin"));
  const asked = async () => (await again.sent("edit_begin")).map((m) => m.id);
  await expect.poll(asked).toEqual([edited]);
  await bankTab(again.page, "pool");
  const other = again.page.locator(`#bank-list .bank-item[data-id]:not([data-id="${edited}"])`).first();
  const id = Number(await other.getAttribute("data-id"));
  await other.locator(".bi-name").click();
  await expect.poll(asked).toEqual([edited, id]);
  await again.releaseRequests();
  await again.engine((timeout) => expect.poll(() => onBench(again), { timeout }).toBe(id), { ms: 60_000 });
  await settled(again);
  expect(await again.sentCount("edit_set_tree")).toBe(0);
  await expect(bar(again.page)).toBeHidden();
  await expect.poll(() => savedEdit(again)).toBeNull();
});

for (const [what, change, heard] of [
  // Said by nothing: the app has no words for it yet that are always true.
  ["whose sound has left the pool", { of: 99_999 }, async (app) => expect((await app.toasts()).filter((t) => /edit/.test(t))).toEqual([])],
  ["this build's engine refuses", { tree: '{"root":{"NoSuchModule":{}}}' }, (app) => app.toast(/^That edit to Glass Pad didn’t happen: /)],
]) test(`an edit ${what} is lost alone: the start and the session are as they were`, async ({ page, app }) => {
  await app.boot();
  await app.filled();
  await openPreset(app, "Glass Pad");
  await edit(app);
  await expect.poll(() => savedEdit(app)).not.toBeNull();
  const pool = (await app.facts()).ranked.length;
  await rewriteSaved(page, change);
  await app.reload();
  await opened(app);
  await expect(bar(page)).toBeHidden();
  await heard(app);
  expect((await app.reply("playable")).restored).toBe(pool);
  await expect.poll(() => savedEdit(app)).toBeNull();
  // The bench is free: another edit lands on it, and ⇧⌘Z has nothing left of
  // the one that was lost.
  await page.keyboard.press("Alt+Digit2");
  await edit(app);
  await expect(page.locator("#pt-ed-n")).toHaveText("1 change");
});

test("an edit the engine traps on stops one start, not every one", async ({ page, app, context }) => {
  await app.boot();
  await openSaved(app, "Glass Pad");
  await edit(app);
  await expect.poll(() => savedEdit(app)).not.toBeNull();
  const again = await nextVisit(app, context, (next) => next.fail("edit_set_tree", { fatal: true }));
  await again.engine((timeout) => expect(again.page.locator("#alarm")).toContainText("The engine crashed", { timeout }));
  expect(await again.sentCount("edit_set_tree")).toBe(1);
  await expect.poll(() => savedEdit(again)).toBeNull();
  expect(await again.savedUi(), "the session is still there").not.toBeNull();
});

test("booth mode's New visitor leaves no edit behind", async ({ page, app }) => {
  await app.boot({ query: "?booth=600" });
  await openSaved(app, "Glass Pad");
  await edit(app);
  await Promise.all([page.waitForEvent("load"), page.keyboard.press("Shift+Escape")]);
  expect(await app.savedUi()).toBeNull();
});

test.describe("on a phone", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 402, height: 725 } });

  test("an edit is saved as the page goes out of sight, and one that lands after that as it lands, with nothing asked of the engine", async ({ page, app, context }) => {
    await app.boot();
    await openSaved(app, "Glass Pad", { finger: true });
    // From here the engine saves nothing more, as on a page put to sleep.
    await app.holdRequests("save");
    await edit(app);
    await outOfSight(page);
    const first = await benchTree(app);
    await expect.poll(async () => (await savedEdit(app))?.tree).toBe(first);
    // Another, still at the engine as the page goes out of sight.
    await edit(app);
    const second = await benchTree(app);
    expect(second).not.toBe(first);
    await expect.poll(async () => (await savedEdit(app))?.tree).toBe(second);

    // The page is gone, and the app is opened again.
    const again = await nextVisit(app, context);
    await opened(again);
    expect(await benchTree(again)).toBe(second);
    await expect(subject(again.page)).toHaveText("Glass Pad (edited)");
  });
});
