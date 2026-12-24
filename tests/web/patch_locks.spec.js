// PATCH's locks and ⚡ (#668). A lock makes one of two promises
// (apps/web/locks.js): a hand's, on a knob or a module, that it stays; and
// LOCK KNOBS's, that each knob keeps its value while its module is there. The
// second lets a walk change the modules, so ⚡ with every knob locked breeds a
// sound you can hear the difference in. It used to breed the same one again.
//
// What each promise holds is the engine's (`walk/tests.rs`) and the worker's
// (tests/worker/locks.test.mjs); here is the page: which promise each control
// makes, that both outlive a reload, and that the whole path ends in another
// sound.
const { test, expect } = require("./fixtures");
const { openPreset } = require("./patch_page");

/** ⚡'s ▾, and one of its rows. */
async function pick(page, row) {
  await page.locator("#pt-evolve-more").click();
  await page.locator(`#pt-evmenu ${row}`).click();
}

/** ⚡ pressed: what the page asked the engine, and its answer. */
async function evolve(page, app) {
  await app.engine((timeout) => expect(page.locator("#rack-evolve")).toBeEnabled({ timeout }), { ms: 60_000 });
  const t0 = await app.now();
  await page.locator("#rack-evolve").click();
  await expect.poll(async () => (await app.sent("refine_from", { after: t0 })).length).toBe(1);
  const [asked] = await app.sent("refine_from", { after: t0 });
  const answer = await app.replyTo(asked, { timeout: 300_000 });
  return { asked, answer, lists: [new Set(asked.locks), new Set(asked.kept)] };
}

/** The bench as the engine last described it: the sound's id, its knobs, and
 *  the addresses a lock on its filter (L, or its ▢) is on. */
async function bench(app) {
  // eslint-disable-next-line playwright/no-useless-await -- app.last is the tap's (a promise), not Locator.last()
  const { subject, rack: { modules } } = await app.last("bench");
  const f = modules.find((m) => m.kind === "filter");
  return { subject, knobs: modules.flatMap((m) => m.knobs.map((k) => k.addr)), filter: [...f.knobs.map((k) => k.addr), ...f.structural_addrs] };
}

/** ⚡ until it breeds a child: a walk can come back with nothing the bank has
 *  room for, so four tries. Every try's request is `check`ed. */
async function breed(page, app, check) {
  const refused = [];
  while (refused.length < 4) {
    const { asked, answer } = await evolve(page, app);
    check(asked);
    if (answer.childId > 0) return answer.childId;
    refused.push(answer.reason);
  }
  throw new Error(`no ⚡ bred a child in four tries: ${refused}`);
}

/** A sound's phrase as the engine renders it, digested. */
const soundOf = (page, id) =>
  page.evaluate((want) => new Promise((resolve, reject) => {
    const w = window.__tap.engine;
    const on = async ({ data }) => {
      if (data.type !== "render" || data.id !== want) return;
      w.removeEventListener("message", on);
      if (data.failed) return reject(new Error(`no render of ${want}`));
      const sum = await crypto.subtle.digest("SHA-256", data.buffer.slice().buffer);
      resolve([...new Uint8Array(sum)].map((b) => b.toString(16).padStart(2, "0")).join(""));
    };
    w.addEventListener("message", on);
    window.__tap.post({ type: "render", id: want });
  }), id);

test("LOCK KNOBS lets modules change and a hand's lock does not, and a reload keeps which is which", async ({ page, app }) => {
  await app.boot();
  await openPreset(app, "Glass Pad");
  const { subject, knobs, filter } = await bench(app);

  // The filter by hand, then every knob: the filter's keep the promise the
  // hand made.
  await page.locator('#rack-svg .rack-controls g.mod-group[data-kind="filter"]').first().focus();
  await page.keyboard.press("l");
  await pick(page, "#lock-knobs");
  const want = [new Set(filter), new Set(knobs.filter((a) => !filter.includes(a)))];
  const all = `${want[0].size + want[1].size} locked`;
  await expect(page.locator("#rack-meta")).toContainText(all);
  // Not taught yet, so ⚡ is answered at once and breeds nothing.
  expect((await evolve(page, app)).lists).toEqual(want);

  // Saved (the autosave, 2.5 s after a change), and back after a reload.
  await app.engine((timeout) => expect.poll(async () => (((await app.savedUi()) || {}).locks || []).some(([id]) => Number(id) === subject), { timeout }).toBe(true), { ms: 30_000 });
  await app.reload();
  await openPreset(app, "Glass Pad");
  await expect(page.locator("#rack-meta")).toContainText(all);
  expect((await evolve(page, app)).lists).toEqual(want);

  // The filter let go by hand is let go; CLEAR LOCKS lets go of the rest.
  await page.locator('#rack-svg .rack-controls g.mod-group[data-kind="filter"]').first().focus();
  await page.keyboard.press("l");
  expect((await evolve(page, app)).lists).toEqual([new Set(), want[1]]);
  await pick(page, "#lock-clear");
  expect((await evolve(page, app)).lists).toEqual([new Set(), new Set()]);
});

test("with every knob locked, ⚡ breeds another sound", { tag: "@slow" }, async ({ page, app }) => {
  await app.boot();
  await app.teach(6);
  await openPreset(app, "Glass Pad");
  const { subject, knobs } = await bench(app);
  const was = await soundOf(page, subject);
  await pick(page, "#lock-knobs");
  await expect(page.locator("#rack-meta")).toContainText(`${knobs.length} locked`);

  const child = await breed(page, app, (asked) => {
    expect(asked.id).toBe(subject);
    expect(asked.locks).toEqual([]);
    expect(new Set(asked.kept)).toEqual(new Set(knobs));
  });
  expect(await soundOf(page, child), "the child is the sound ⚡ was pressed on").not.toBe(was);
});
