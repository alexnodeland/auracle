// PATCH's locks and ⚡ (#668). LOCK KNOBS locks every module and every knob, and
// leaves free only the empty modulation slots and their depths, so ⚡ keeps the
// sound and adds something that moves it. It used to breed the same sound again.
//
// That the engine keeps what is locked is its own (`walk/tests.rs`) and the
// worker's (tests/worker/locks.test.mjs), and the rule is
// apps/web/tests/locks.test.mjs's; here is the page: what ⚡ and PERFORM are
// told, that it outlives ⌘Z and a reload, and that the whole path ends in the
// same modules, more of them, and another sound.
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
  return { asked, answer, locks: new Set(asked.locks) };
}

/** The bench as the engine last described it: the sound's id, its modules, the
 *  addresses a lock can be on (`every`), a lock on its filter's (L, or its ▢),
 *  and LOCK KNOBS's: all but each empty slot and its depth. */
async function bench(app) {
  // eslint-disable-next-line playwright/no-useless-await -- app.last is the tap's (a promise), not Locator.last()
  const { subject, rack: { modules } } = await app.last("bench");
  const all = (m) => [...m.knobs.map((k) => k.addr), ...m.structural_addrs];
  // An empty slot is its own module's; a filled one, the modulator's in it.
  const free = modules.filter((m) => m.structural_addrs.includes(`${m.key}/m#mod`)).flatMap((m) => [`${m.key}/m#mod`, `${m.key}#mdepth`]);
  expect(free.length, "the sound has an empty slot").toBeGreaterThan(0);
  const every = modules.flatMap(all);
  return { subject, modules, every, filter: all(modules.find((m) => m.kind === "filter")), knobsLocked: every.filter((a) => !free.includes(a)) };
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

test("LOCK KNOBS holds all but the empty slots, and undo, a reload and a lock by hand keep it so", async ({ page, app }) => {
  await app.boot();
  await openPreset(app, "Glass Pad");
  const { subject, every, filter, knobsLocked } = await bench(app);
  const want = new Set(knobsLocked);
  const all = `${want.size} locked`;
  await pick(page, "#lock-knobs");
  await expect(page.locator("#rack-meta")).toContainText(all);
  // Not taught yet, so ⚡ is answered at once and breeds nothing.
  expect((await evolve(page, app)).locks).toEqual(want);

  // A knob turned, every lock cleared, and ⌘Z: back to the step before the
  // turn, with its locks as they were.
  const t0 = await app.now();
  await page.locator(`#rack-svg [data-addr="${filter.find((x) => x.endsWith("#cut"))}"]`).focus();
  await page.keyboard.press("ArrowUp");
  await app.reply("bench", { where: { edited: true }, after: t0 });
  await pick(page, "#lock-clear");
  await expect(page.locator("#rack-meta")).not.toContainText("locked");
  const t1 = await app.now();
  await page.keyboard.press("Control+z");
  await app.reply("bench", { where: { edited: "restore" }, after: t1 });
  await expect(page.locator("#rack-meta")).toContainText(all);
  expect((await evolve(page, app)).locks).toEqual(want);

  // Saved (the autosave, 2.5 s after a change), and back after a reload.
  await app.engine((timeout) => expect.poll(async () => (((await app.savedUi()) || {}).locks || []).some(([id]) => Number(id) === subject), { timeout }).toBe(true), { ms: 30_000 });
  await app.reload();
  await openPreset(app, "Glass Pad");
  await expect(page.locator("#rack-meta")).toContainText(all);
  expect((await evolve(page, app)).locks).toEqual(want);

  // A module let go by hand is let go; CLEAR LOCKS lets go of the rest, and a
  // lock by hand is that module and nothing else.
  const plate = page.locator('#rack-svg .rack-controls g.mod-group[data-kind="filter"]').first();
  await plate.focus();
  await page.keyboard.press("l");
  expect((await evolve(page, app)).locks).toEqual(new Set(knobsLocked.filter((a) => !filter.includes(a))));
  await pick(page, "#lock-clear");
  expect((await evolve(page, app)).locks).toEqual(new Set());
  // With LOCK WIRING after it, nothing is left.
  await pick(page, "#lock-knobs");
  await pick(page, "#lock-structure");
  expect((await evolve(page, app)).locks).toEqual(new Set(every));
  await pick(page, "#lock-clear");
  await plate.focus();
  await page.keyboard.press("l");
  expect((await evolve(page, app)).locks).toEqual(new Set(filter));
});

test("after LOCK KNOBS on a sound with no empty slot, ⚡ says what would help", async ({ page, app }) => {
  await app.boot();
  await openPreset(app, "Flint");
  await pick(page, "#lock-knobs");
  await expect(page.locator("#rack-meta")).toContainText("locked");
  // An untaught engine answers at once, that there is no taste yet: the
  // answer a taught one gives with nothing to move takes its place.
  await app.amend("evolved_from", { reason: "no_move" });
  await evolve(page, app);
  await expect.poll(async () => (await app.toasts()).join("\n")).toContain("No empty modulation slot to add to. Unlock a knob or a module, then try again.");

  // With something let go, going again is worth trying.
  await pick(page, "#lock-clear");
  await evolve(page, app);
  await expect.poll(async () => (await app.toasts()).join("\n")).toContain("⚡ from Flint came back unchanged. Try again, or loosen some locks.");
});

test("PERFORM's offers are told of LOCK KNOBS as ⚡ is", async ({ page, app }) => {
  await app.boot();
  await openPreset(app, "Glass Pad");
  const { knobsLocked } = await bench(app);
  await pick(page, "#lock-knobs");
  // The spare offer PERFORM grows ahead, asked for by itself.
  const t0 = await app.now();
  await app.level("perform");
  const offers = () => app.sent("perform_offer", { after: t0 });
  await app.engine((timeout) => expect.poll(async () => (await offers()).length, { timeout }).toBeGreaterThan(0), { ms: 60_000 });
  expect(new Set((await offers())[0].locks)).toEqual(new Set(knobsLocked));
});

/** Glass Pad on PERFORM until it asks for an offer ahead, with every offer kept
 *  from the engine: what it asked for, and the sound's locks to come. */
async function askedAhead(page, app) {
  await app.holdRequests("perform_offer");
  await app.boot();
  await openPreset(app, "Glass Pad");
  const { knobsLocked } = await bench(app);
  const t0 = await app.now();
  await app.level("perform");
  const offers = () => app.sent("perform_offer", { after: t0 });
  await app.engine((timeout) => expect.poll(async () => (await offers()).length, { timeout }).toBe(1), { ms: 60_000 });
  const [ahead] = await offers();
  expect([ahead.bg, ahead.locks]).toEqual([true, []]);
  return { ahead, knobsLocked };
}

/** LOCK KNOBS at PATCH, then OFFER pressed at PERFORM: every offer asked for
 *  since, once there is one. */
async function lockThenOffer(page, app) {
  const t0 = await app.now();
  await app.level("patch");
  await pick(page, "#lock-knobs");
  await expect(page.locator("#rack-meta")).toContainText("locked");
  await app.level("perform");
  await page.locator("[data-pad=offer]").click();
  const since = () => app.sent("perform_offer", { after: t0 });
  await expect.poll(async () => (await since()).length).toBeGreaterThan(0);
  return since();
}

/** The engine's answer to `asked`: its own sound, as an offer. */
const answerOffer = (app, asked) =>
  app.inject({ type: "perform_offered", req: asked.req, re: asked.rid, offer: { tree: JSON.parse(asked.tree), makeup: 1, taste: false, diff: [] } });

test("an offer ready before LOCK KNOBS is not handed over after it", async ({ page, app }) => {
  const { ahead, knobsLocked } = await askedAhead(page, app);
  await answerOffer(app, ahead);
  const asked = await lockThenOffer(page, app);
  for (const m of asked) expect(new Set(m.locks)).toEqual(new Set(knobsLocked));
  await expect(page.locator(".pf-offer.ready")).toHaveCount(0);
  await answerOffer(app, asked.at(-1));
  await expect(page.locator(".pf-offer.ready")).toBeVisible();
});

test("an offer still growing at LOCK KNOBS is dropped, and OFFER asks again under the locks", async ({ page, app }) => {
  const { ahead, knobsLocked } = await askedAhead(page, app);
  const asked = await lockThenOffer(page, app);
  expect(asked).toHaveLength(1);
  expect(new Set(asked[0].locks)).toEqual(new Set(knobsLocked));
  expect((await app.sent("retire")).flatMap((m) => m.reqs)).toContain(ahead.req);
  // Its answer, on its way all the same, isn't shown; the new one's is.
  await answerOffer(app, ahead);
  await expect(page.locator(".pf-offer.ready")).toHaveCount(0);
  await answerOffer(app, asked[0]);
  await expect(page.locator(".pf-offer.ready")).toBeVisible();
});

test("after LOCK KNOBS, ⚡ breeds the same modules with more among them, and another sound", { tag: "@slow" }, async ({ page, app }) => {
  await app.boot();
  await app.teach(6);
  await openPreset(app, "Glass Pad");
  const { subject, modules, knobsLocked } = await bench(app);
  const was = await soundOf(page, subject);
  await pick(page, "#lock-knobs");

  const child = await breed(page, app, (asked) => {
    expect(asked.id).toBe(subject);
    expect(new Set(asked.locks)).toEqual(new Set(knobsLocked));
  });
  expect(await soundOf(page, child), "the child is the sound ⚡ was pressed on").not.toBe(was);
  const t0 = await app.now();
  await app.post({ type: "describe", id: child });
  const { rack } = await app.reply("described", { where: { id: child }, after: t0 });
  const kinds = new Map(rack.modules.map((m) => [m.key, m.kind]));
  for (const m of modules) expect(kinds.get(m.key), `the ${m.kind} at ${m.key}`).toBe(m.kind);
  expect(rack.modules.length, "something was added").toBeGreaterThan(modules.length);
});
