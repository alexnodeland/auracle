// AUDIO IN: your own input in the patch (Plan-007 task 4, ADR-015).
//
// The browser's inputs are a stub (an init script): `getUserMedia` answers
// with a tone per fake device (Fake Mic A at 440 Hz, Fake Interface B at
// 660 Hz) from an oscillator in the stub's own AudioContext, never from a real
// microphone; `enumerateDevices` lists them; `navigator.permissions` answers
// for the microphone; an unplug ends the device's tracks and fires
// `devicechange`, as a real one does. The browser's grant lasts the tab
// (sessionStorage), as a real grant outlives a reload.
//
// The output is read as patch_audible.spec.js reads it: anything the app
// connects to the destination is also connected to one analyser, and its
// spectrum is read at the tone.
//
// What this claims:
//
// - The browser is asked for an input only when a player adds AUDIO IN: not at
//   boot, not on opening or playing sounds, not on placing another module.
//   While the browser's prompt is up, the app says what the input is for.
// - A refusal keeps AUDIO IN in the patch and plays it silent, says so, and
//   ASK AGAIN asks again.
// - One capture stream per input: a patch with three AUDIO INs on two inputs
//   opens each device once, and every module reading an input shows its
//   level. Picking an input from a module's menu reuses the stream already
//   open.
// - The input reaches the voices: a tone in is heard at the output with no
//   key down once MONITOR is on, and not at all while it is off, even with a
//   key held. Monitoring starts off on every load, and a sound that listens
//   opened after a reload gets its input without a prompt.
// - Each input's first listen captures a clip of that input, and the engine
//   takes it as that input's own (`set_input_clip`, by slot), not every
//   input's; an input waits for its own signal. A module's NEW CLIP captures
//   the input it reads, the keys' or the meter's only. Each input's clip is
//   saved with the session, and after a reload each input hears its own
//   again. A session saved before inputs had clips of their own, its one
//   clip heard on every input, captures each input it reads on its first
//   listen too, the one that clip came from included, and captures none of
//   them again once it has. (What the worker answers, and that the farm is
//   then handed the phrase with the clips, after a capture or a restore, are
//   the engine worker's: tests/worker/clips.test.mjs, farm.test.mjs.)
// - An unplugged input silences its module and says so; plugged back in, it
//   is reopened and heard again.
// - The browser's "default" is numbered as the input it stands for, even when
//   only the list's "Default - X" label names it.
// - The plate's square draws the input's live face (against the bank's
//   faces) while it plays, and nothing, level included, once it is gone.
//
// - In Safari the page says that it records before it asks for an input, and
//   that it only plays once none is open (wake.js `listening`).
//
// What it does not claim: anything about a real microphone, the latency of
// the worklet path, or what the clip does to a sound's ratings (the engine's
// tests hold that).
//
// The engine worker, what main asked of it and heard, and the toasts are the
// fixture's tap; the boot is seeded, the warm start and the tours seen.
const fs = require("fs");
const path = require("path");
const { test, expect, goLevel, bankTab, openCatalog } = require("./fixtures");
const { rackAtRest } = require("./patch_page");

const SHOTS = process.env.AURACLE_SHOTS || null;

const { STUB, SPY, loudest } = require("./audio_in_stub.js");

/** A key held long enough to be played. */
const KEY_HELD_MS = 300;

test.afterEach(async ({ page }) => {
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

async function boot(page, app) {
  await page.addInitScript(STUB);
  await page.addInitScript(SPY);
  await app.boot();
}

async function openPreset(page, app, name) {
  await goLevel(page, "patch");
  await bankTab(page, "presets");
  await page.locator(".bank-item", { hasText: name }).first().click();
  await app.engine((timeout) => expect(page.locator("#rack-subject")).toContainText(name, { timeout }), { ms: 60_000 });
  await expect(page.locator("#rack-svg .knob-hit").first()).toBeVisible();
}

/** Place AUDIO IN from the module rail into the first socket it lights. */
async function placeAudioIn(page) {
  await openCatalog(page);
  const chip = page.locator('.nb-item[data-kind="audio_in"]');
  await chip.scrollIntoViewIfNeeded();
  await chip.click();
  await page.locator("#rack-svg .jack.legal[data-childkey]").first().click();
}

const lane = (page) => page.locator("#rack-svg .ain-lane").first();
/** The lane on the rack drawn, its input open: the placement, or the sound
 *  that listens opened, is the engine's to finish. */
const laneLive = (app, ms = 30_000) =>
  app.engine((timeout) => expect(lane(app.page)).toHaveAttribute("data-state", "live", { timeout }), { ms });
/** The audition clips in the session main stored (IndexedDB `auracle`,
 *  `kv`, `state`, as fixtures.js `savedUi` reads it): the source of the clip
 *  every input hears (`every`, null for none) and of each input's own by
 *  slot (`own`), or null before a session is stored. */
const storedClips = (page) =>
  page.evaluate(() => new Promise((resolve) => {
    let req;
    try {
      req = indexedDB.open("auracle");
    } catch (_) {
      return resolve(null);
    }
    req.onupgradeneeded = () => {
      try { req.transaction.abort(); } catch (_) {}
      resolve(null);
    };
    req.onerror = () => resolve(null);
    req.onsuccess = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("kv")) { db.close(); return resolve(null); }
      const get = db.transaction("kv", "readonly").objectStore("kv").get("state");
      get.onsuccess = () => {
        db.close();
        try {
          if (!get.result) return resolve(null);
          const session = JSON.parse(get.result.session);
          const own = {};
          for (const [slot, c] of Object.entries(session.audition_clips || {})) own[slot] = c.source;
          resolve({ every: session.audition_clip ? session.audition_clip.source : null, own });
        } catch (_) {
          resolve(null);
        }
      };
      get.onerror = () => { db.close(); resolve(null); };
    };
  }));
/** Rewrite the session main stored as a build from before inputs had clips
 *  of their own saved it: input `slot`'s own clip as the one clip every
 *  input hears (`audition_clip`), and no input's own (`audition_clips`).
 *  Run on a page of the app's origin with no app on it, so no autosave
 *  writes over it. */
const savedAsBefore = (page, slot) =>
  page.evaluate((slot) => new Promise((resolve, reject) => {
    const req = indexedDB.open("auracle");
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction("kv", "readwrite");
      const kv = tx.objectStore("kv");
      const get = kv.get("state");
      get.onsuccess = () => {
        const session = JSON.parse(get.result.session);
        session.audition_clip = session.audition_clips[String(slot)];
        delete session.audition_clips;
        kv.put({ ...get.result, session: JSON.stringify(session) }, "state");
      };
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
    };
  }), slot);
const state = (page) => page.evaluate(() => window.__aur.audioIn());
const calls = (page) => page.evaluate(() => window.__pwMic.calls.length);
/** How many clips main sent the engine (SPY), and which inputs' they were. */
const clips = (page) => page.evaluate(() => window.__pwClips.length);
const clipSlots = (page) => page.evaluate(() => window.__pwClips.map((c) => c.slot));
/** The browser's grant, kept as a real one is: a sound that listens opens
 *  its inputs with no question (the stub's permissions say granted). */
const granted = (page) => page.addInitScript(() => { try { sessionStorage.setItem("__pwMicGranted", "1"); } catch (_) {} });
// AURACLE_SHOTS=dir saves the states a reviewer looks at; the rack is let
// come to rest first (a placement moves the plates).
const shot = async (page, name, el) => {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await rackAtRest(page);
  await (el || page).screenshot({ path: path.join(SHOTS, `${name}.png`) });
};

/** The AUDIO IN module's plate, with a margin, for the record. */
const plateShot = async (page, name) => {
  if (!SHOTS) return;
  await rackAtRest(page);
  const box = await page.locator("#rack-svg g.mod-group[data-kind='audio_in']").first().boundingBox();
  if (!box) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  const m = 24;
  await page.screenshot({
    path: path.join(SHOTS, `${name}.png`),
    clip: { x: Math.max(0, box.x - m), y: Math.max(0, box.y - m), width: box.width + 2 * m, height: box.height + 2 * m },
  });
};

test("the browser is asked for an input only when AUDIO IN is added", async ({ page, app }) => {
  await boot(page, app);
  // Booted, a sound opened and played, another module placed: nothing asked.
  await openPreset(page, app, "Glass Pad");
  await page.keyboard.down("a");
  // eslint-disable-next-line playwright/no-wait-for-timeout -- a key held to be played
  await page.waitForTimeout(KEY_HELD_MS);
  await page.keyboard.up("a");
  await openCatalog(page);
  await page.locator('.nb-item[data-kind="distortion"]').click();
  await page.locator("#rack-svg .jack.legal[data-childkey]").first().click();
  await app.engine((timeout) => expect(page.locator("#rack-svg g.mod-group[data-kind='distortion']").first()).toBeVisible({ timeout }), { ms: 30_000 });
  expect(await calls(page)).toBe(0);
  expect(await page.evaluate(() => window.__pwMic.queries)).toBe(0);

  // AUDIO IN placed: the browser's prompt is up (held open here), and the app
  // says what the input is for.
  await page.evaluate(() => { window.__pwMic.hold = new Promise((r) => (window.__pwRelease = r)); });
  await placeAudioIn(page);
  await expect.poll(() => calls(page), { timeout: 10_000 }).toBe(1);
  // On screen while the question is, not queued behind the sound's news.
  await expect(page.locator(".toast-msg").first()).toContainText("The browser will ask for your microphone", { timeout: 2_000 });
  await app.engine((timeout) => expect(lane(page)).toBeVisible({ timeout }), { ms: 30_000 });
  await expect(lane(page).locator(".ain-dev-text")).toHaveText("asking…");
  await shot(page, "permission-ask");
  await page.evaluate(() => window.__pwRelease());
  await expect(lane(page)).toHaveAttribute("data-state", "live", { timeout: 15_000 });
  await expect(lane(page).locator(".ain-dev-text")).toHaveText("1 · Fake Mic A");
  expect(await calls(page)).toBe(1);
  // The browser opened its pseudo-device "default" (as Chrome and Edge do);
  // input 1 is the real input it stands for, and it stays open past the
  // hold the ask keeps on its stream.
  expect((await state(page)).list[0].id).toBe("mic-a");
  await app.quiet(16_000); // past the 15 s the ask holds its stream (audio-in.js ASK_HOLD_MS)
  await expect(lane(page)).toHaveAttribute("data-state", "live");
  expect(await page.evaluate(() => window.__pwLiveTracks())).toEqual({ "mic-a": 1 });
  expect(await calls(page)).toBe(1);
});

test("a refused input keeps AUDIO IN in the patch, silent, and ASK AGAIN asks again", async ({ page, app }) => {
  await boot(page, app);
  await openPreset(page, app, "Glass Pad");
  await page.evaluate(() => { window.__pwMic.refuse = true; });
  await placeAudioIn(page);
  await app.toast("The microphone was refused. Allow it, then press ASK AGAIN.", { timeout: 15_000 });
  // The module stays, says why it has no input, and offers to ask again.
  await app.engine((timeout) => expect(lane(page)).toHaveAttribute("data-state", "refused", { timeout }), { ms: 30_000 });
  await expect(page.locator("#rack-svg g.mod-group[data-kind='audio_in']")).toHaveCount(1);
  await expect(lane(page).locator(".ain-dev-text")).toHaveText("input refused");
  await expect(lane(page).locator(".ain-ask")).toBeVisible();
  await expect(lane(page).locator(".ain-ask .ain-btn-text")).toHaveText("ask again");
  await expect(lane(page).locator(".ain-monitor")).toBeHidden();
  await shot(page, "refused");
  // Played, it is silent: a key held, nothing of the input at the output.
  await page.keyboard.down("a");
  const held = await loudest(page, 440, 1200);
  await page.keyboard.up("a");
  console.log(`refused, a key held: ${held.toFixed(1)} dB at 440 Hz`);
  expect(held).toBeLessThan(-100);
  // Allowed in the browser this time: ASK AGAIN asks, and the input opens.
  await page.evaluate(() => { window.__pwMic.refuse = false; });
  await lane(page).locator(".ain-ask").click();
  await expect(lane(page)).toHaveAttribute("data-state", "live", { timeout: 15_000 });
  expect(await calls(page)).toBe(2);
});

// Three AUDIO INs: two on input 1, one on input 2.
const amp = { attack: 0.05, decay: 0.3, sustain: 0.95, release: 0.3 };
const ain = (input) => ({ AudioIn: { input, gain: 24 / 36, channel: "Both" } });
const THREE = { name: "Three Ears", tree: { amp, root: { Mix: { balance: 0.5, a: ain(0), b: { Mix: { balance: 0.5, a: ain(0), b: ain(1) } } } } } };

async function openFile(page, data, dir) {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${data.name.replace(/\s/g, "-")}.json`);
  fs.writeFileSync(file, JSON.stringify(data));
  await page.locator("#patch-import-input").setInputFiles(file);
}

test("each input is opened once and fanned out to every AUDIO IN that reads it", async ({ page, app }, info) => {
  await boot(page, app);
  await openPreset(page, app, "Glass Pad");
  await placeAudioIn(page);
  await laneLive(app);
  expect(await calls(page)).toBe(1);

  await openFile(page, THREE, info.outputDir);
  const lanes = page.locator("#rack-svg .ain-lane");
  await app.engine((timeout) => expect(lanes).toHaveCount(3, { timeout }), { ms: 60_000 });
  // One stream per device: the ask opened Fake Mic A, and Fake Interface B
  // is opened once, for the one module that reads it.
  await expect.poll(() => page.evaluate(() => window.__pwLiveTracks()), { timeout: 15_000 })
    .toEqual({ "mic-a": 1, "mic-b": 1 });
  expect(await calls(page)).toBe(2);
  // Every module shows its input's level; the keys read input 1, so the one
  // on input 2 says it is the meter's only.
  await expect.poll(async () => (await lanes.evaluateAll((ls) => ls.map((l) => l.dataset.state))).sort(), { timeout: 15_000 })
    .toEqual(["live", "live", "meter"]);
  await expect(page.locator("#rack-svg .ain-lane[data-state='meter'] .ain-dev")).toHaveAttribute("aria-label", "Input 2 · Fake Interface B · meter only");
  await expect(page.locator("#rack-svg .ain-lane[data-state='meter'] .ain-dev-text")).toHaveText(/^2 · Fake .*… · meter only$/);
  await expect.poll(() => lanes.evaluateAll((ls) => ls.every((l) => Number(l.dataset.db) > -30)), { timeout: 10_000 })
    .toBe(true);
  const dbs = await lanes.evaluateAll((ls) => ls.map((l) => Number(l.dataset.db)));
  console.log(`meters: ${dbs.map((d) => d.toFixed(1)).join(", ")} dBFS`);

  // The input menu: picking input 2 for a module on input 1 opens nothing new.
  const first = page.locator("#rack-svg .ain-lane[data-state='live']").first();
  await first.locator(".ain-dev").click();
  const menu = page.locator("#ctx-menu");
  await expect(menu).toBeVisible();
  await expect(menu.locator(".cm-item")).toHaveText([/^1 · Fake Mic A/, /^2 · Fake Interface B/]);
  await shot(page, "device-select");
  await menu.locator(".cm-item", { hasText: "2 · Fake Interface B" }).click();
  await app.engine((timeout) => expect.poll(async () => (await lanes.evaluateAll((ls) => ls.map((l) => l.dataset.slot))).sort(), { timeout })
    .toEqual(["0", "1", "1"]), { ms: 30_000 });
  expect(await calls(page)).toBe(2);
  expect(await page.evaluate(() => window.__pwLiveTracks())).toEqual({ "mic-a": 1, "mic-b": 1 });
});

test("the input is heard with no key down once MONITOR is on, and not at all while it is off", async ({ page, app }, info) => {
  await boot(page, app);
  await openPreset(page, app, "Glass Pad");
  await placeAudioIn(page);
  await laneLive(app);
  // Monitoring starts off: the input moves the meter and nothing else, with
  // no key and with one held.
  const mon = lane(page).locator(".ain-monitor");
  await expect(mon).toHaveAttribute("aria-pressed", "false");
  await app.quiet();
  const offIdle = await loudest(page, 440, 1200);
  await page.keyboard.down("a");
  const offHeld = await loudest(page, 440, 1200);
  await page.keyboard.up("a");
  await plateShot(page, "meter");

  // On: the tone comes through the patch with no key down, and the toast
  // says to use headphones.
  await mon.click();
  await expect(mon).toHaveAttribute("aria-pressed", "true");
  await app.toast("Use headphones, or the speakers feed back.", { timeout: 20_000 });
  await expect.poll(() => loudest(page, 440, 600), { timeout: 15_000 }).toBeGreaterThan(-60);
  const on = await loudest(page, 440, 1500);
  await plateShot(page, "monitor-on");

  // Off again: silent again.
  await mon.click();
  await expect(mon).toHaveAttribute("aria-pressed", "false");
  await app.quiet();
  const offAgain = await loudest(page, 440, 1200);
  console.log(`440 Hz at the output: off ${offIdle.toFixed(1)} dB, off with a key ${offHeld.toFixed(1)} dB, on ${on.toFixed(1)} dB, off again ${offAgain.toFixed(1)} dB`);
  expect(offIdle).toBeLessThan(-100);
  expect(offHeld).toBeLessThan(-100);
  expect(on).toBeGreaterThan(-45);
  expect(offAgain).toBeLessThan(-100);

  // Monitoring is not kept: after a reload it is off, and a sound that
  // listens, opened again, gets its input without a prompt (the browser
  // granted it) and stays silent.
  await mon.click();
  await expect(mon).toHaveAttribute("aria-pressed", "true");
  await app.reload();
  await goLevel(page, "patch");
  await openFile(page, { name: "Mic Pad", tree: { amp, root: ain(0) } }, info.outputDir);
  await laneLive(app, 60_000);
  expect((await app.toasts()).some((t) => t.startsWith("AUDIO IN asks"))).toBe(false);
  expect((await state(page)).monitor).toBe(false);
  await expect(lane(page).locator(".ain-monitor")).toHaveAttribute("aria-pressed", "false");
  await app.quiet();
  const afterReload = await loudest(page, 440, 1200);
  console.log(`after a reload: ${afterReload.toFixed(1)} dB at 440 Hz`);
  expect(afterReload).toBeLessThan(-100);
});

test("the first listen captures a clip of that input, and the engine measures it with it", async ({ page, app }) => {
  await boot(page, app);
  expect((await state(page)).clips[0]).toBe("reference");
  await openPreset(page, app, "Glass Pad");
  await placeAudioIn(page);
  await laneLive(app);
  // The input carries a signal, so a capture starts, says so at once (NEW
  // CLIP lit while it rolls), and goes to the engine: six seconds of two
  // channels at the context's rate, as input 1's.
  await expect.poll(async () => (await state(page)).captures, { timeout: 15_000 }).toEqual({ 0: "rolling" });
  await expect(lane(page).locator(".ain-clip")).toHaveClass(/\bon\b/);
  await expect(page.locator(".toast-msg").first())
    .toHaveText("Capturing 6 s from Fake Mic A…", { timeout: 2_000 });
  await expect.poll(() => clips(page), { timeout: 20_000 }).toBe(1);
  const sent = await page.evaluate(() => window.__pwClips[0]);
  const rate = await page.evaluate(() => window.__aur.audioCtx.sampleRate);
  console.log(`clip sent: ${sent.frames} frames × ${sent.channels} at ${sent.sampleRate} Hz, input ${sent.slot + 1}`);
  expect(sent.slot).toBe(0);
  expect(sent.channels).toBe(2);
  expect(sent.sampleRate).toBe(rate);
  expect(sent.frames / rate).toBeGreaterThan(5.5);
  // The engine took it as input 1's clip, and says so; every other input
  // still hears the reference, for its own first listen.
  const reply = await app.reply("audition_clip", { where: { ok: true, slot: 0 }, timeout: 30_000 });
  expect(reply.clip.source).toBe("captured");
  await app.toast("The model hears sounds with an input through the clip captured from it.", { timeout: 20_000 });
  expect((await state(page)).clips.slice(0, 2)).toEqual(["captured", "reference"]);
  // Only the first listen captures by itself; NEW CLIP captures again. A
  // capture is under way from the moment it is armed, six seconds before
  // its clip is sent: none is.
  await app.quiet(2_000);
  expect((await state(page)).captures, "a capture began by itself").toEqual({});
  expect(await clips(page)).toBe(1);
  await lane(page).locator(".ain-clip").click();
  await expect.poll(() => clipSlots(page), { timeout: 20_000 }).toEqual([0, 0]);
  await app.engine((timeout) => expect.poll(() => app.count("audition_clip"), { timeout }).toBeGreaterThanOrEqual(2), { ms: 30_000 });
});

test("each input's first listen captures its own clip, and a module's NEW CLIP captures the input it reads", async ({ page, app }, info) => {
  // Allowed before, so the sound that listens opens both inputs with no
  // question; Fake Interface B is quiet, so it has not been listened to.
  await granted(page);
  await boot(page, app);
  await page.evaluate(() => window.__pwLevel("mic-b", false));
  await goLevel(page, "patch");
  await openFile(page, THREE, info.outputDir);
  const lanes = page.locator("#rack-svg .ain-lane");
  await app.engine((timeout) => expect(lanes).toHaveCount(3, { timeout }), { ms: 60_000 });
  const meterOnly = page.locator("#rack-svg .ain-lane[data-state='meter']");
  await expect(meterOnly).toHaveCount(1, { timeout: 15_000 });
  // Fake Mic A plays: input 1 is captured as its own clip, while input 2
  // waits for its own signal.
  const one = await app.reply("audition_clip", { where: { ok: true, slot: 0 }, timeout: 40_000 });
  expect(await clipSlots(page)).toEqual([0]);
  expect((await state(page)).captures).toEqual({ 1: "armed" });
  expect(one.clips[1].source, "input 2 took input 1's clip").toBe("reference");
  await shot(page, "clip-each-input-armed");

  // Fake Interface B plays: input 2 is captured, as its own clip, and input
  // 1 keeps the one it has.
  await page.evaluate(() => window.__pwLevel("mic-b", true));
  await expect(page.locator(".toast-msg").first())
    .toHaveText("Capturing 6 s from Fake Interface B…", { timeout: 15_000 });
  await expect(meterOnly.locator(".ain-clip")).toHaveClass(/\bon\b/);
  await shot(page, "clip-each-input-rolling");
  const two = await app.reply("audition_clip", { where: { ok: true, slot: 1 }, timeout: 40_000 });
  expect(await clipSlots(page)).toEqual([0, 1]);
  expect(two.clips[1].source).toBe("captured");
  expect(two.clips[1].id, "two inputs, one clip").not.toBe(one.clips[0].id);
  expect(two.clips[0].id, "a capture of input 2 moved input 1's clip").toBe(one.clips[0].id);
  expect((await state(page)).clips.slice(0, 3)).toEqual(["captured", "captured", "reference"]);

  // NEW CLIP on the module whose input the keys don't read captures that
  // input, not the keys'.
  const t0 = await app.now();
  const said = (await app.toasts()).length;
  await expect(meterOnly.locator(".ain-clip")).not.toHaveClass(/\boff\b/);
  await meterOnly.locator(".ain-clip").click();
  await app.toast("The clip starts when Fake Interface B hears you.", { since: said });
  await app.toast("Capturing 6 s from Fake Interface B…", { since: said, timeout: 15_000 });
  const again = await app.reply("audition_clip", { where: { ok: true, slot: 1 }, after: t0, timeout: 40_000 });
  expect(await clipSlots(page)).toEqual([0, 1, 1]);
  expect(again.clips[1].id, "NEW CLIP captured nothing new for input 2").not.toBe(two.clips[1].id);
  expect(again.clips[0].id, "input 2's NEW CLIP moved input 1's clip").toBe(one.clips[0].id);
});

test("each input's clip is saved with the session, and each input hears its own again after a reload", async ({ page, app }, info) => {
  await granted(page);
  await boot(page, app);
  await goLevel(page, "patch");
  await openFile(page, THREE, info.outputDir);
  // Both inputs play, and each is captured as its own.
  const taken = [
    await app.reply("audition_clip", { where: { ok: true, slot: 0 }, timeout: 40_000 }),
    await app.reply("audition_clip", { where: { ok: true, slot: 1 }, timeout: 40_000 }),
  ].sort((a, b) => a._n - b._n);
  const before = taken[1].clips.map((c) => c.id);
  expect(before[0]).not.toBe(before[1]);
  expect(before[2], "fixture: input 3 is heard through the reference").not.toBe(before[0]);
  // Each is saved with the session, and nothing as every input's: reload
  // only once the record main stores (`persistState`, written after the
  // worker's `saved`) holds them, or the reload can cut the write short.
  await app.engine((timeout) => expect.poll(() => storedClips(page), { timeout }).toEqual({ every: null, own: { 0: "captured", 1: "captured" } }), { ms: 30_000 });

  await app.reload();
  // The restore's word on the clips reaches AUDIO IN (main.js `audioIn.clip`):
  // each input hears the clip it was captured with.
  await app.engine((timeout) => expect.poll(async () => (await state(page)).clips.slice(0, 3), { timeout }).toEqual(["captured", "captured", "reference"]), { ms: 30_000 });
  const restored = (await app.replies("audition_clip")).pop();
  expect(restored.clips.map((c) => c.id)).toEqual(before);
  // Heard through their own again, they are not captured again by
  // themselves when a sound reads them.
  await goLevel(page, "patch");
  await openFile(page, THREE, info.outputDir);
  await app.engine((timeout) => expect(page.locator("#rack-svg .ain-lane[data-state='meter']")).toHaveCount(1, { timeout }), { ms: 60_000 });
  await app.quiet(2_000);
  expect((await state(page)).captures, "a restored input was armed for a first listen").toEqual({});
  expect(await clips(page)).toBe(0);
});

test("a session saved before inputs had clips of their own captures each input on its first listen", async ({ page, app }, info) => {
  // A session of today's with input 1 captured (Fake Interface B quiet, so
  // input 2 is not), then saved again as an older build saved it: that clip
  // as the one every input hears, and no input's own.
  await granted(page);
  await boot(page, app);
  await page.evaluate(() => window.__pwLevel("mic-b", false));
  await goLevel(page, "patch");
  await openFile(page, THREE, info.outputDir);
  await app.reply("audition_clip", { where: { ok: true, slot: 0 }, timeout: 40_000 });
  await app.engine((timeout) => expect.poll(() => storedClips(page), { timeout }).toEqual({ every: null, own: { 0: "captured" } }), { ms: 30_000 });
  await page.route("**/__seed", (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html><title>seed</title>" }));
  await page.goto("/__seed");
  await savedAsBefore(page, 0);

  // Restored, every input hears that one clip, the input it came from too
  // (nothing tells which that was).
  await app.visit("/");
  await app.engine((timeout) => expect.poll(async () => (await state(page)).clips, { timeout }).toEqual(Array(8).fill("captured")), { ms: 30_000 });
  const restored = (await app.replies("audition_clip")).pop();
  const old = restored.clip.id;
  expect(restored.clip.source, "the old session's clip is not the one every input hears").toBe("captured");
  expect(restored.clips.map((c) => c.id)).toEqual(Array(8).fill(old));

  // Both inputs play: each is captured on its own first listen, as its own.
  await goLevel(page, "patch");
  await openFile(page, THREE, info.outputDir);
  const taken = [
    await app.reply("audition_clip", { where: { ok: true, slot: 0 }, timeout: 40_000 }),
    await app.reply("audition_clip", { where: { ok: true, slot: 1 }, timeout: 40_000 }),
  ].sort((a, b) => a._n - b._n);
  const now = taken[1].clips.map((c) => c.id);
  expect(now[0], "input 1 kept the old session's clip").not.toBe(old);
  expect(now[1], "input 2 kept the old session's clip").not.toBe(old);
  expect(now[0]).not.toBe(now[1]);
  expect(now[2], "input 3, read by nothing, lost the old session's clip").toBe(old);
  expect((await clipSlots(page)).sort()).toEqual([0, 1]);
  // Captured now, neither is captured again by itself.
  await app.quiet(2_000);
  expect((await state(page)).captures, "an input captured in this session was armed again").toEqual({});
  expect(await clips(page)).toBe(2);
  // Saved: each input's own, and the old clip still as every other input's.
  await app.engine((timeout) => expect.poll(() => storedClips(page), { timeout }).toEqual({ every: "captured", own: { 0: "captured", 1: "captured" } }), { ms: 30_000 });
});

test("an unplugged input silences its module and says so, and plays again when it is back", async ({ page, app }) => {
  await boot(page, app);
  await openPreset(page, app, "Glass Pad");
  await placeAudioIn(page);
  await laneLive(app);
  await lane(page).locator(".ain-monitor").click();
  await expect.poll(() => loudest(page, 440, 600), { timeout: 15_000 }).toBeGreaterThan(-60);

  await page.evaluate(() => window.__pwUnplug("mic-a"));
  await app.toast("Fake Mic A was unplugged, so AUDIO IN is silent.", { timeout: 20_000 });
  await expect(lane(page)).toHaveAttribute("data-state", "unplugged");
  await expect(lane(page).locator(".ain-dev-text")).toHaveText("1 · Fake Mic A · unplugged");
  expect(await page.evaluate(() => window.__pwLiveTracks())).toEqual({});
  await app.quiet();
  const gone = await loudest(page, 440, 1200);

  const asked = await calls(page);
  await page.evaluate(() => window.__pwReplug("mic-a"));
  await app.toast("Fake Mic A is back.", { timeout: 20_000 });
  await expect(lane(page)).toHaveAttribute("data-state", "live", { timeout: 15_000 });
  expect(await calls(page)).toBe(asked + 1);
  await expect.poll(() => loudest(page, 440, 600), { timeout: 15_000 }).toBeGreaterThan(-60);
  console.log(`unplugged: ${gone.toFixed(1)} dB at 440 Hz`);
  expect(gone).toBeLessThan(-100);
});

test("a capture cut short drops its take, and the tap stops", async ({ page, app }) => {
  await boot(page, app);
  await openPreset(page, app, "Glass Pad");
  // Fake Mic A silent: the first listen's capture is armed, and waits for a
  // signal before it rolls.
  await page.evaluate(() => window.__pwLevel("mic-a", false));
  await placeAudioIn(page);
  await laneLive(app);
  await expect.poll(async () => (await state(page)).captures).toEqual({ 0: "armed" });
  // Another sound, with no AUDIO IN: its input closes under the capture when
  // its bench lands. That bench is the engine's to make, which on a slow
  // runner took longer than the capture's 6 s (#350), so it is kept from
  // main until the capture rolls, and then the cut is the page's own work.
  await app.answered({ lanes: ["bench"] });
  await app.hold("bench");
  await page.locator(".bank-item", { hasText: "Glass Pad" }).first().click();
  await app.engine((timeout) => expect.poll(async () => (await app.held()).map((h) => h.type), { timeout }).toContain("bench"), { ms: 30_000 });
  await page.evaluate(() => window.__pwLevel("mic-a", true));
  await expect.poll(async () => (await state(page)).captures, { timeout: 15_000 }).toEqual({ 0: "rolling" });
  await expect(page.locator("#rack-svg .ain-lane")).toHaveCount(1);
  await app.release();
  await expect(page.locator("#rack-svg .ain-lane")).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => window.__pwTapSaid), { timeout: 5_000 }).toContain("drop");
  // Nothing comes of it: no clip goes to the engine, over a window that
  // outlasts the 6 s capture.
  await app.quiet(8_000);
  expect(await clips(page)).toBe(0);
  expect((await state(page)).captures).toEqual({});
});

test("a refused capture is not taken again by itself; NEW CLIP takes another", async ({ page, app }) => {
  await boot(page, app);
  // The engine refusing the next capture it takes, as it refuses a silent
  // one: its reply rewritten before main reads it, input 1 still heard
  // through the reference, so only the refusal keeps it from a capture.
  await app.amend({ type: "audition_clip", ok: true }, {
    ok: false,
    note: "That capture was silent, so nothing changed. Check the input, then capture again.",
    "clip.source": "reference",
    "clips.0.source": "reference",
    views: null,
  });
  await openPreset(page, app, "Glass Pad");
  await placeAudioIn(page);
  await expect.poll(() => clips(page), { timeout: 20_000 }).toBe(1);
  await app.toast("That capture was silent, so nothing changed.", { timeout: 20_000 });
  // That one only.
  await app.unamend();
  // The input still carries a signal, and nothing captures by itself, over a
  // window that outlasts a 6 s capture.
  await app.quiet(10_000);
  expect(await clips(page)).toBe(1);
  expect((await state(page)).captures).toEqual({});
  expect((await state(page)).clips[0], "fixture: input 1 is heard through the reference").toBe("reference");
  await lane(page).locator(".ain-clip").click();
  await expect.poll(() => clips(page), { timeout: 20_000 }).toBe(2);
});

test("MONITOR ends when the last AUDIO IN leaves the sound you're playing", async ({ page, app }, info) => {
  await boot(page, app);
  await openPreset(page, app, "Glass Pad");
  await placeAudioIn(page);
  await laneLive(app);
  await lane(page).locator(".ain-monitor").click();
  expect((await state(page)).monitor).toBe(true);
  // A sound with no AUDIO IN: monitoring ends with it.
  await page.locator(".bank-item", { hasText: "Glass Pad" }).first().click();
  await app.engine((timeout) => expect(page.locator("#rack-svg .ain-lane")).toHaveCount(0, { timeout }), { ms: 30_000 });
  expect((await state(page)).monitor).toBe(false);
  // The next sound that listens comes up unmonitored, and silent.
  await openFile(page, { name: "Mic Pad", tree: { amp, root: ain(0) } }, info.outputDir);
  await laneLive(app, 60_000);
  await expect(lane(page).locator(".ain-monitor")).toHaveAttribute("aria-pressed", "false");
  await app.quiet();
  expect(await loudest(page, 440, 1200)).toBeLessThan(-100);
});

test("in Safari the page says that it records before it asks for an input, and only plays once none is open", async ({ page, app }) => {
  // The session, where the browser has none: an iPhone gives no input to a
  // page that says it only plays (#860).
  await page.addInitScript(() => { if (!navigator.audioSession) Object.defineProperty(navigator, "audioSession", { value: { type: "auto" }, configurable: true }); });
  await boot(page, app);
  const says = () => page.evaluate(() => navigator.audioSession.type);
  await openPreset(page, app, "Glass Pad");
  expect(await says()).toBe("playback");
  await page.evaluate(() => { window.__pwMic.refuse = true; });
  await placeAudioIn(page);
  await app.engine((timeout) => expect(lane(page)).toHaveAttribute("data-state", "refused", { timeout }), { ms: 30_000 });
  await expect.poll(says, "refused, it only plays").toBe("playback");
  await page.evaluate(() => { window.__pwMic.refuse = false; });
  await lane(page).locator(".ain-ask").click();
  await laneLive(app);
  await expect.poll(says, "an input is open").toBe("play-and-record");
  expect(await page.evaluate(() => window.__pwMic.said)).toEqual(["play-and-record", "play-and-record"]);
  await page.locator(".bank-item", { hasText: "Glass Pad" }).first().click();
  await app.engine((timeout) => expect(page.locator("#rack-svg .ain-lane")).toHaveCount(0, { timeout }), { ms: 30_000 });
  await expect.poll(says, { message: "no input open any more", timeout: 20_000 }).toBe("playback");
});

test("a mono input with no channel count in its settings is captured as one channel", async ({ page, app }) => {
  await page.addInitScript(() => { try { sessionStorage.setItem("__pwMonoA", "1"); } catch (_) {} });
  await boot(page, app);
  await openPreset(page, app, "Glass Pad");
  await placeAudioIn(page);
  await expect.poll(() => clips(page), { timeout: 20_000 }).toBe(1);
  const sent = await page.evaluate(() => window.__pwClips[0]);
  console.log(`mono clip sent: ${sent.frames} frames × ${sent.channels}`);
  expect(sent.channels).toBe(1);
});

test("the browser's default input is numbered as the input it stands for when only the list's label names it", async ({ page, app }) => {
  // "default" stands for Fake Interface B, the second input listed, in a group
  // of its own, and its track's label is plain: only the list's "Default -
  // Fake Interface B" says which input it is. Unresolved, input 1 would be
  // the first input listed (Fake Mic A), not the one the browser opened.
  await page.addInitScript(() => { try { sessionStorage.setItem("__pwDefaultOwn", "1"); } catch (_) {} });
  await boot(page, app);
  await openPreset(page, app, "Glass Pad");
  await placeAudioIn(page);
  await laneLive(app);
  await expect(lane(page).locator(".ain-dev-text")).toHaveText("1 · Fake Interface B");
  const st = await state(page);
  expect(st.list.map((e) => e.id)).toEqual(["mic-b", "mic-a"]);
  // The stream the ask opened is kept and filed under the real input: one
  // ask, one track, nothing opened again by id.
  expect(await calls(page)).toBe(1);
  expect(await page.evaluate(() => window.__pwLiveTracks())).toEqual({ "mic-b": 1 });
});

test("the square draws the input's live face while it plays, and nothing once it is unplugged", async ({ page, app }) => {
  await boot(page, app);
  await openPreset(page, app, "Glass Pad");
  await placeAudioIn(page);
  await laneLive(app);
  // A face is drawn against the bank, so it waits for the bank's faces.
  await app.engine((timeout) => expect(lane(page)).toHaveAttribute("data-face", "live", { timeout }), { ms: 120_000 });
  const lit = () => lane(page).locator(".ain-face-live canvas").evaluate((c) => {
    const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
    return { n, of: c.width * c.height };
  });
  const on = await lit();
  console.log(`live face: ${on.n} of ${on.of} px lit, meter ${await lane(page).getAttribute("data-db")} dBFS`);
  expect(on.n).toBeGreaterThan(50);
  await plateShot(page, "live-face");

  await page.evaluate(() => window.__pwUnplug("mic-a"));
  await expect(lane(page)).toHaveAttribute("data-state", "unplugged", { timeout: 20_000 });
  await expect(lane(page)).toHaveAttribute("data-face", "none", { timeout: 5_000 });
  expect((await lit()).n).toBe(0);
  await expect(lane(page).locator(".ain-meter-fill")).toHaveAttribute("height", "0.0");
});
