// An edit at PATCH that hasn't been kept yet outlives the page (#693).
//
// What this claims:
//
// - An edit is saved as it lands, on a page still up and with no word from the
//   engine, so the page reloaded there and then (inside the autosave's 2.5 s)
//   opens the sound it is an edit of, with the edit on the bench: the same
//   tree, the edit bar up with one change, the menu bar's "(edited)", a lock on
//   a module the edit added, and ↺ going back to the sound as it was opened.
// - A knob dragged is written once, as it is let go. A lock set on the edit is
//   written as the page goes, a reload included (but in WebKit).
// - Back on the bench it is kept like any edit, and an empty socket it left is
//   empty still. A start on PERFORM opens on it too, and it is what the voices
//   hold.
// - A page going out of sight writes a lock set since the last change, and an
//   edit that lands while it is out of sight as it lands; on a phone, and with
//   the page closed after that.
// - An edit kept, taken back or left for another sound does not come back. One
//   kept is let go only with a session that has the sound it became: until that
//   is on disk the edit is, whatever is turned next and whichever save lands.
// - An edit whose sound has left the pool, one the engine refuses, and one it
//   traps on cost that edit alone: the pool, the other settings and the start
//   are as they were, and the start after is clean.
// - An edit there as the engine crashed, in other work or as its sound was
//   opened, comes back once more, and not after a second crash running.
// - An edit is laid back on the sound it is an edit of, never on another that
//   has its id: two tabs give one id to two sounds, and one of them may be on a
//   build that saves no edit. It goes, the start says so, and that sound opens
//   as it is. An edit saved without its sound's own tree is laid back by its id.
// - A save already due comes while the knobs keep turning.
// - A sound the player opens while the start is still opening the edit's
//   stands, and never gets that edit.
// - A reset that keeps a saved sound keeps no edit of it, and booth mode's New
//   visitor leaves none behind.
//
// What is saved and what can be read back is apps/web/tests/unkept.test.mjs's.
const { test, expect, openApp, bankTab, runCommand } = require("./fixtures");
const { openPreset, benchTree, settled, knobInReach } = require("./patch_page");

// A desktop's window in every browser, WebKit's phone profile (the config's)
// too, but where a test says a phone.
test.use({ viewport: { width: 1440, height: 900 }, hasTouch: false, isMobile: false });

const bar = (page) => page.locator("#pt-editbar");
const subject = (page) => page.locator("#rack-subject");
const SOUND_GONE = /^Your last edit couldn’t come back: its sound is no longer in the pool\.$/;
/** What the browser has saved under `key`, or null. */
const saved = (page, key) => page.evaluate((key) => new Promise((ok, no) => {
  const req = indexedDB.open("auracle", 1);
  req.onupgradeneeded = () => req.result.createObjectStore("kv");
  req.onerror = () => no(req.error);
  req.onsuccess = () => {
    const get = req.result.transaction("kv").objectStore("kv").get(key);
    get.onsuccess = () => { req.result.close(); ok(get.result ?? null); };
    get.onerror = () => no(get.error);
  };
}), key);
/** …the edit not kept, and whether the sound `id` is in the session. */
const savedEdit = (app) => saved(app.page, "state-edit");
const inSession = async (app, id) => JSON.parse((await saved(app.page, "state"))?.session ?? '{"bank":[]}').bank.some((e) => Number(e.id) === id);

/** PATCH with the preset `name` open, and saved as one of the pool's sounds:
 *  an edit goes back on a sound the session beside it has. An edit on disk says
 *  nothing of that session, which on a slow machine is still an earlier one. */
async function openSaved(app, name, how) {
  await openPreset(app, name, how);
  const id = await onBench(app);
  await app.engine((timeout) => expect.poll(() => inSession(app, id), { timeout, message: `${name} is in the saved session` }).toBe(true));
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

/** The edit on the bench kept as a new sound, whose id comes back. */
async function keep(app) {
  const t = await app.now();
  await app.page.locator("#improve-check").check();
  await app.page.locator("#rack-commit").click();
  return (await app.reply("committed", { after: t })).id;
}

/** The saved edit rewritten by `change`. */
const rewriteSaved = (page, change) => page.evaluate((change) => new Promise((ok, no) => {
  const req = indexedDB.open("auracle");
  req.onerror = () => no(req.error);
  req.onsuccess = () => {
    const tx = req.result.transaction("kv", "readwrite");
    const kv = tx.objectStore("kv");
    kv.get("state-edit").onsuccess = (e) => kv.put({ ...e.target.result, ...change }, "state-edit");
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
  // The engine saves nothing more: what comes back was saved without it.
  await app.holdRequests("save");
  // A module the edit adds, locked: the sound itself has nothing for that
  // lock to be on.
  const filters = page.locator('#rack-svg .rack-controls g.mod-group[data-kind="filter"]');
  const before = await filters.count();
  await filters.first().focus();
  await filters.first().locator(".mod-menu-btn").click();
  await page.locator("#ctx-menu .cm-item").filter({ hasText: /^duplicate/ }).click();
  await settled(app);
  await expect(filters).toHaveCount(before + 1);
  for (let i = 0; i <= before; i++) {
    await filters.nth(i).focus();
    await page.keyboard.press("l");
  }
  const locked = page.locator("#rack-svg .rack-plates .mod-plate.locked");
  await expect(locked).toHaveCount(before + 1);
  const said = /\d+ locked/.exec(await page.locator("#rack-meta").textContent())[0];
  await edit(app);
  await expect(page.locator("#pt-ed-n")).toHaveText("2 changes");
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

test("a knob dragged is saved as it is let go, and only then", async ({ page, app }) => {
  // Each write of the edit, and whether the knob was held as it was made.
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put;
    let held = false;
    window.__edits = [];
    window.addEventListener("pointerdown", () => { held = true; window.__edits = []; }, true);
    window.addEventListener("pointerup", () => { held = false; }, true);
    IDBObjectStore.prototype.put = function (value, key) {
      if (key === "state-edit") window.__edits.push(held ? "held" : "let go");
      return put.call(this, value, key);
    };
  });
  await app.boot();
  await openSaved(app, "Glass Pad");
  await app.holdRequests("save");
  const knob = await knobInReach(page);
  await page.mouse.move(knob.x, knob.y);
  await page.mouse.down();
  await page.mouse.move(knob.x, knob.y - 40, { steps: 30 });
  await page.mouse.move(knob.x, knob.y - 20, { steps: 30 });
  await page.mouse.up();
  await settled(app);
  const turned = await benchTree(app);
  await expect.poll(async () => (await savedEdit(app))?.tree).toBe(turned);
  expect(await page.evaluate(() => window.__edits)).toEqual(["let go"]);
});

test("a lock set on an edit is saved as the page reloads", async ({ page, app, browserName }) => {
  // eslint-disable-next-line playwright/no-skipped-test -- a browser that keeps no such write, not a test turned off
  test.skip(browserName === "webkit", "WebKit drops a write made as the page reloads");
  await app.boot();
  await openSaved(app, "Glass Pad");
  await app.holdRequests("save");
  await edit(app);
  await page.locator('#rack-svg .rack-controls g.mod-group[data-kind="filter"]').first().focus();
  await page.keyboard.press("l");
  const locked = page.locator("#rack-svg .rack-plates .mod-plate.locked");
  await expect(locked).toHaveCount(1);
  await app.reload();
  await opened(app);
  await expect(locked).toHaveCount(1);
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
  expect(await keep(app)).toBeGreaterThan(id);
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
  await openSaved(app, "Glass Pad");
  await edit(app);
  // In the record first, so what follows has something to clear.
  await expect.poll(() => savedEdit(app)).not.toBeNull();
  await openPreset(app, "Reese");
  await app.reload();
  await opened(app);
  await expect(bar(page)).toBeHidden();
  expect(await savedEdit(app)).toBeNull();

  await openSaved(app, "Glass Pad");
  await edit(app);
  await expect.poll(() => savedEdit(app)).not.toBeNull();
  const kept = await keep(app);
  await app.engine((timeout) => expect.poll(() => inSession(app, kept), { timeout }).toBe(true));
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

for (const [then, more] of [["", async () => {}], [", then turned", (app) => edit(app)]]) test(`an edit kept${then} is still there after a reload before the sound it became is saved`, async ({ page, app }) => {
  await app.boot();
  await openSaved(app, "Glass Pad");
  await edit(app);
  await expect.poll(() => savedEdit(app)).not.toBeNull();
  const edited = await benchTree(app);
  // The save that would have the new sound in it never comes.
  await app.holdRequests("save");
  const kept = await keep(app);
  await more(app);
  await app.reload();
  await opened(app);
  expect(await inSession(app, kept)).toBe(false);
  expect(await benchTree(app)).toBe(edited);
  await expect(subject(page)).toHaveText("Glass Pad (edited)");
});

test("a save on its way as an edit is kept lands without the sound it became, and the edit stays", async ({ page, app }) => {
  // The page hears of a write that has landed when the test says so.
  await page.addInitScript(() => {
    const was = Object.getOwnPropertyDescriptor(IDBTransaction.prototype, "oncomplete");
    window.__landed = null;
    Object.defineProperty(IDBTransaction.prototype, "oncomplete", {
      ...was,
      set(f) { was.set.call(this, (e) => (window.__landed ? window.__landed.push(() => f.call(this, e)) : f.call(this, e))); },
    });
  });
  await app.boot();
  await openSaved(app, "Glass Pad");
  await edit(app);
  await expect.poll(() => savedEdit(app)).not.toBeNull();
  const edited = await benchTree(app);
  const t = await app.now();
  await page.evaluate(() => { window.__landed = []; window.dispatchEvent(new Event("pagehide")); });
  await app.reply("saved", { after: t });
  await app.holdRequests("save");
  const kept = await keep(app);
  expect(await page.evaluate(() => { const landed = window.__landed; window.__landed = null; landed.forEach((f) => f()); return landed.length; })).toBeGreaterThan(0);
  await app.reload();
  await opened(app);
  expect(await inSession(app, kept)).toBe(false);
  expect(await benchTree(app)).toBe(edited);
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

/** The name the saved session has for the sound `id`. */
const nameInSession = async (app, id) => JSON.parse((await saved(app.page, "state")).session).bank.find((e) => Number(e.id) === id)?.name;

/** The page as a build from before an edit was saved: its saves leave that key. */
const beforeEdits = (page) => page.addInitScript(() => {
  const put = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = function (value, key) { return key === "state-edit" ? this.get(key) : put.call(this, value, key); };
});

for (const [when, order, set] of [
  ["closed before it", ["theirs", "ours"], async () => {}],
  ["on a build that saves no edit", ["ours", "theirs"], beforeEdits],
]) test(`an edit isn't laid on another tab's sound that has its id, that tab ${when}`, async ({ app, context }) => {
  await app.boot();
  await app.filled();
  await openSaved(app, "Glass Pad");
  // Two tabs on one session, each with a sound of its own under the next id.
  const other = await openApp(await context.newPage());
  await set(other.page);
  await other.boot();
  await opened(other);
  await openPreset(app, "Reese");
  const id = await onBench(app);
  await app.engine((timeout) => expect.poll(() => nameInSession(app, id), { timeout }).toBe("Reese"));
  // This tab goes before its next save, so the session is the other's.
  await app.holdRequests("save");
  const does = {
    theirs: async () => {
      await openPreset(other, "Anvil");
      expect(await onBench(other), "one id, two sounds").toBe(id);
      await other.engine((timeout) => expect.poll(() => nameInSession(other, id), { timeout }).toBe("Anvil"));
      await other.page.close();
    },
    ours: async () => {
      await edit(app);
      const turned = await benchTree(app);
      await expect.poll(async () => (await savedEdit(app))?.tree).toBe(turned);
    },
  };
  for (const who of order) await does[who]();
  expect((await savedEdit(app)).of).toBe(id);
  const again = await nextVisit(app, context);
  await opened(again);
  await expect(subject(again.page)).toHaveText("Anvil");
  await again.toast(SOUND_GONE);
  await expect(bar(again.page)).toBeHidden();
  expect(await again.sentCount("edit_set_tree")).toBe(0);
  await expect.poll(() => savedEdit(again)).toBeNull();
});

test("an edit saved before its sound's own tree was is still laid back, and has it from then on", async ({ page, app }) => {
  await app.boot();
  await openSaved(app, "Glass Pad");
  await edit(app);
  await expect.poll(async () => (await savedEdit(app))?.own).toBeTruthy();
  const edited = await benchTree(app);
  await rewriteSaved(page, { own: undefined });
  await app.reload();
  await opened(app);
  expect(await benchTree(app)).toBe(edited);
  await expect(subject(page)).toHaveText("Glass Pad (edited)");
  await expect.poll(async () => (await savedEdit(app))?.own).toBeTruthy();
});

test("a save already due comes while the knobs keep turning", async ({ page, app }) => {
  await app.boot();
  await app.filled();
  await openSaved(app, "Glass Pad");
  const t = await app.now();
  for (let i = 0; i < 14; i++) {
    await edit(app);
    // eslint-disable-next-line playwright/no-wait-for-timeout -- a hand that turns, and turns again before 2.5 s are up
    await page.waitForTimeout(300);
  }
  const last = (await app.sent("edit_param", { after: t })).pop()._n;
  await expect.poll(async () => (await app.sent("save", { after: t }))[0]?._n ?? Infinity).toBeLessThan(last);
});

/** The sound 99 999 was never asked for, and the start says why the edit is not
 *  there. */
async function soundGone(app) {
  await app.toast(SOUND_GONE);
  expect((await app.sent("edit_begin")).map((m) => m.id)).not.toContain(99_999);
}
for (const [what, change, heard] of [
  ["whose sound has left the pool", { of: 99_999 }, soundGone],
  ["this build's engine refuses", { tree: '{"root":{"NoSuchModule":{}}}' }, (app) => app.toast(/^That edit to Glass Pad didn’t happen: /)],
]) test(`an edit ${what} is lost alone: the start and the session are as they were`, async ({ page, app }) => {
  await app.boot();
  await app.filled();
  await openSaved(app, "Glass Pad");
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

for (const [when, op, laid] of [
  // The cables' levels, measured for a rack on show: other work.
  ["with it on the bench", "cable_levels", 1],
  ["as its sound was opened", "edit_begin", 0],
]) test(`an edit the engine crashed ${when} comes back, and not after a second crash running`, async ({ app, context }) => {
  await app.boot();
  await openSaved(app, "Glass Pad");
  await edit(app);
  await expect.poll(() => savedEdit(app)).not.toBeNull();
  const edited = await benchTree(app);
  const crashes = async (from) => {
    const next = await nextVisit(from, context, (n) => n.fail(op, { fatal: true }));
    await next.engine((timeout) => expect(next.page.locator("#alarm")).toContainText("The engine crashed", { timeout }));
    expect(await next.sentCount("edit_set_tree")).toBe(laid);
    return next;
  };
  let visit = await crashes(app);
  // One crash, and the edit is back: a visit that doesn't crash ends the count.
  visit = await nextVisit(visit, context);
  await opened(visit);
  expect(await benchTree(visit)).toBe(edited);
  await expect.poll(async () => (await savedEdit(visit))?.crashes ?? 0).toBe(0);
  visit = await crashes(await crashes(visit));
  // Two running: the start after goes without it, whole.
  visit = await nextVisit(visit, context);
  await visit.toast(/^Your last edit was dropped: the engine crashed twice with it open\.$/);
  await visit.filled();
  await opened(visit);
  expect(await visit.sentCount("edit_set_tree")).toBe(0);
  await expect(bar(visit.page)).toBeHidden();
  await expect(visit.page.locator("#alarm")).toBeHidden();
  await expect.poll(() => savedEdit(visit)).toBeNull();
});

test("a reset keeps a saved sound, and no edit of it", async ({ page, app }) => {
  await app.boot();
  await openSaved(app, "Glass Pad");
  const id = await onBench(app);
  await bankTab(page, "pool");
  const row = page.locator(`#bank-list .bank-item[data-id="${id}"]`);
  const t = await app.now();
  await row.hover();
  await row.locator(".bi-save").click();
  expect((await app.reply("pinned", { after: t })).pinned).toBe(true);
  await edit(app);
  await expect.poll(() => savedEdit(app)).not.toBeNull();
  await runCommand(page, "Reset your taste…");
  await Promise.all([
    page.waitForEvent("load", { timeout: 60_000 }),
    page.locator("#alarm").getByRole("button", { name: "download & reset" }).click(),
  ]);
  expect(await inSession(app, id)).toBe(true);
  expect(await savedEdit(app)).toBeNull();
});

test("booth mode's New visitor leaves no edit behind", async ({ page, app }) => {
  await app.boot({ query: "?booth=600" });
  await openSaved(app, "Glass Pad");
  await edit(app);
  await Promise.all([page.waitForEvent("load"), page.keyboard.press("Shift+Escape")]);
  expect(await app.savedUi()).toBeNull();
  expect(await savedEdit(app)).toBeNull();
});

test.describe("on a phone", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 402, height: 725 } });

  test("a lock is saved with the edit as the page goes out of sight, and an edit that lands after that as it lands, with nothing asked of the engine", async ({ page, app, context }) => {
    await app.boot();
    await openSaved(app, "Glass Pad", { finger: true });
    // From here the engine saves nothing more, as on a page put to sleep.
    await app.holdRequests("save");
    await edit(app);
    const first = await benchTree(app);
    await expect.poll(async () => (await savedEdit(app))?.tree).toBe(first);
    await page.locator('#rack-svg .rack-controls g.mod-group[data-kind="filter"]').first().focus();
    await page.keyboard.press("l");
    await expect(page.locator("#rack-svg .rack-plates .mod-plate.locked")).toHaveCount(1);
    await outOfSight(page);
    await expect.poll(async () => (await savedEdit(app))?.locks.length).toBeGreaterThan(0);
    // Another edit, with the page out of sight.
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
