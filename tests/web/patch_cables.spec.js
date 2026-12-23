// Each audio cable carries light by the level the engine measured on it
// (Plan-005 task 7, the worker's `cable_levels`, `edit_cable_levels`). The
// levels are read as the worker posts them, and the rack is held to them: a
// cable for every level, keyed as the rack draws it; its light the level on
// the meter's scale; a mark lit by the same number; modulation cables unlit;
// a structure not measured yet drawn unlit, not estimated; and the probe
// asked once an edit settles, not per knob step.
//
// The worker is reached through the fixture's tap (fixtures.js); a probe is
// made slow at the engine with `app.busy`. That a probe goes before a
// measurement nobody is waiting on, which then finishes, is the worker's
// own rule, held in tests/worker/background.test.mjs.
const { test, expect, goLevel, openCatalog, openKeys, PERFORM_SEED } = require("./fixtures");
const { openPreset, tapsHeard, landLevels } = require("./patch_page.js");

/** Each level's light and bars, by the app's own rule (patch.js `cableLight`,
 *  `cableBars`, which apps/web/tests/cables.test.mjs holds to its numbers). */
const lightAndBars = (page, dbs) => page.evaluate((v) => import("/patch.js").then((m) => v.map((db) => [m.cableLight(db), m.cableBars(db)])), dbs);

/** The rack's audio cables and marks, as drawn. */
const drawn = (page) =>
  page.evaluate(() => ({
    wires: [...document.querySelectorAll("#rack-svg path.wire.audio[data-from]")].map((w) => ({
      key: `${w.dataset.from}>${w.dataset.to}`,
      opacity: Number(w.style.strokeOpacity),
    })),
    marks: [...document.querySelectorAll("#rack-svg .cable-mark")].map((m) => ({
      key: `${m.dataset.from}>${m.dataset.to}`,
      unknown: m.classList.contains("unknown"),
      lit: m.querySelectorAll(".lm-bar.on").length,
    })),
    mods: [...document.querySelectorAll("#rack-svg path.wire.mod[data-from]")].map((w) => ({
      key: `${w.dataset.from}>${w.dataset.to}`,
      opacity: w.style.strokeOpacity,
    })),
  }));

test("cables carry light by the levels the engine measured, keyed as the rack draws them, and modulation cables carry none", async ({ page, app }) => {
  await app.boot({ busy: true });
  await openPreset(app, "Reese");
  // The levels measured on the tree the rack is drawing (an earlier reply can
  // be for the sound the boot opened).
  const measuredHere = () =>
    page.evaluate(() => !!window.__tap.last.cable_levels && window.__tap.last.cable_levels.tree === window.__tap.last.bench.treeJson);
  await app.engine((timeout) => expect.poll(measuredHere, { timeout }).toBe(true), { ms: 60_000 });
  // eslint-disable-next-line playwright/no-useless-await -- app.last is the tap's (a promise), not Locator.last()
  const reply = await app.last("cable_levels");
  const levels = reply.levels.cables;
  expect(levels.length).toBeGreaterThan(0);

  await expect.poll(async () => (await drawn(page)).marks.filter((m) => !m.unknown).length, { timeout: 15_000 }).toBe(levels.length);
  const d = await drawn(page);
  // One cable and one mark per measured cable, by the rack's keys.
  expect(d.wires.map((w) => w.key).sort()).toEqual(levels.map((c) => `${c.from}>${c.to}`).sort());
  const want = await lightAndBars(page, levels.map((c) => c.rms_db));
  for (const [i, c] of levels.entries()) {
    const key = `${c.from}>${c.to}`;
    const w = d.wires.find((x) => x.key === key);
    const [lv, bars] = want[i];
    expect(w.opacity, `${key} at ${c.rms_db} dB`).toBeCloseTo(0.2 + 0.62 * lv, 2);
    const m = d.marks.find((x) => x.key === key);
    expect(m.lit, `${key}'s mark`).toBe(bars);
  }
  // Reese's LFO: a modulation cable, not measured, with no mark and no light.
  expect(d.mods.length).toBeGreaterThan(0);
  for (const m of d.mods) {
    expect(d.marks.some((x) => x.key === m.key)).toBe(false);
    expect(m.opacity).toBe("");
  }

  // One probe for the open, not one per knob step: a drag of ten steps asks
  // once, after it settles. While the change is unmeasured the marks are
  // hollow: they go hollow when the edit's answer lands, and are lit again
  // when a probe has measured the tree the edit left. That window can be one
  // render long (a probe already out when the knob turns waits in `later`
  // behind the edit and measures the turned tree; on CI the marks were hollow
  // for 0.6 s, between two polls a second apart, #182, #174), so the marks
  // are read in the very task that hands the edit's answer to the page, not
  // polled for, and by the task's order, not by the clock: the page's own
  // handler is called from a wrapper that takes the rack's mutations just
  // before it and just after it, so the paint read is the one that handler
  // made for this reply. Matching paints to the reply by `performance.now()`
  // could take a paint from the task before, in the same tick of the
  // browser's coarsened clock, for the reply's (#446).
  const asked = () => app.sentCount("cable_levels");
  const before = await asked();
  await page.evaluate(() => {
    const svg = document.getElementById("rack-svg");
    const w = window.__tap.engine;
    const seen = new MutationObserver(() => {});
    seen.observe(svg, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
    const own = w.onmessage;
    w.onmessage = (e) => {
      const d = e.data;
      const edit = d && d.type === "bench" && d.edited !== undefined && !d.more && !window.__pwEdit;
      if (edit) seen.takeRecords();
      const r = own.call(w, e);
      if (edit) {
        const marks = [...svg.querySelectorAll(".cable-mark")];
        window.__pwEdit = {
          painted: seen.takeRecords().length > 0,
          marks: marks.length,
          hollow: marks.length > 0 && marks.every((m) => m.classList.contains("unknown")),
        };
      }
      return r;
    };
  });
  const t0 = await app.now();
  const knob = page.locator("#rack-svg g[data-addr] .knob-hit").first();
  const box = await knob.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 - i * 4);
  await page.mouse.up();
  // The edit's answer waits for the call the engine is in when it arrives (a
  // probe, a measurement's render, a dealt pair's sound rendered in the
  // background): an engine wait.
  await app.reply("bench", { where: { edited: true }, after: t0, timeout: 30_000 });
  const landed = await page.evaluate(() => window.__pwEdit || null);
  expect(landed, "the edit's answer reached the page").not.toBeNull();
  expect(landed.painted, "the rack was drawn for the edit's answer").toBe(true);
  expect(landed.marks, "…with its level marks").toBeGreaterThan(0);
  expect(landed.hollow, "the marks went hollow when the edit's answer landed").toBe(true);
  await app.engine((timeout) => expect.poll(asked, { timeout }).toBeGreaterThan(before), { ms: 30_000 });
  await app.engine((timeout) => expect.poll(async () => (await drawn(page)).marks.every((m) => !m.unknown), { timeout }).toBe(true), { ms: 30_000 });
  // Not one per step. At most one probe at the engine and one owed
  // (patch.js `askProbe`): on a slow runner the drag's last step can land
  // after the first probe went out, and is measured by one more (CI asked 2).
  expect(await asked(), "a ten-step drag asks once, or once more for its last step").toBeLessThanOrEqual(before + 2);

  // Probes are slow from here (4 s each at the engine). A source placed in a
  // new patch while the empty patch's probe is still out: the page holds the
  // next probe back until that one answers (checked at the end), and the
  // probe that answers then measured whatever tree the bench held by then,
  // which can be the one with the source in it: a measurement, so lit.
  await app.busy({ cable_levels: 4000 });
  await page.locator("#patch-new-btn").click();
  // The empty socket is on the rack before a source is put in it.
  await app.engine((timeout) => expect(page.locator('#rack-svg g.mod-group[data-kind="silence"]')).toHaveCount(1, { timeout }), { ms: 30_000 });
  await openCatalog(page); // open already: a new patch opens it
  await page.locator('#nb-groups .nb-item[data-kind="supersaw"]').click();
  await page.keyboard.press("Enter");
  await app.engine((timeout) => expect(page.locator('#rack-svg g.mod-group[data-kind="supersaw"]')).toHaveCount(1, { timeout }), { ms: 30_000 });
  await app.engine((timeout) => expect.poll(measuredHere, { timeout }).toBe(true), { ms: 30_000 });
  await expect.poll(async () => (await drawn(page)).marks.every((m) => !m.unknown), { timeout: 15_000 }).toBe(true);

  // A new structure is unlit until it is measured: no estimate is drawn.
  // Whether its probe lands before a test can look is the app's to win (an
  // owed probe can measure it at once), so the spec does not race it: every
  // paint of the rack is recorded with the tree on the bench at that moment,
  // and every paint of the new tree made before its levels arrived must be
  // unlit, with hollow marks. The rebuild for a reply is painted in that
  // reply's task, before any later message, so there is always one.
  await page.evaluate(() => {
    const paints = (window.__pwPaints = []);
    const svg = document.getElementById("rack-svg");
    new MutationObserver(() => {
      paints.push({
        t: performance.now(),
        tree: window.__tap.last.bench && window.__tap.last.bench.treeJson,
        wires: [...svg.querySelectorAll("path.wire.audio[data-from]")].map((w) => Number(w.style.strokeOpacity)),
        marks: [...svg.querySelectorAll(".cable-mark")].map((m) => m.classList.contains("unknown")),
      });
    }).observe(svg, { subtree: true, childList: true, attributes: true, attributeFilter: ["style", "class"] });
  });
  await openCatalog(page);
  await page.locator('#nb-groups .nb-item[data-kind="filter"]').click();
  await page.locator('#rack-svg .jack[data-childkey="node"]').click();
  await app.engine((timeout) => expect(page.locator('#rack-svg g.mod-group[data-kind="filter"]')).toHaveCount(1, { timeout }), { ms: 30_000 });
  await app.engine((timeout) => expect.poll(measuredHere, { timeout }).toBe(true), { ms: 30_000 });
  const early = await page.evaluate(() => {
    const tree = window.__tap.last.bench.treeJson;
    const landed = window.__tap.replies.find((r) => r.type === "cable_levels" && !r.injected && r.d.tree === tree);
    return window.__pwPaints.filter((p) => p.tree === tree && p.t < landed.at);
  });
  expect(early.length, "the new structure was never painted before its levels").toBeGreaterThan(0);
  for (const p of early) {
    for (const o of p.wires) expect(o, "a cable lit before its level").toBeCloseTo(0.2, 2);
    expect(p.marks.every((u) => u), "a level mark lit before its level").toBe(true);
  }
  await expect.poll(async () => (await drawn(page)).marks.every((m) => !m.unknown), { timeout: 15_000 }).toBe(true);
  await app.busy({});
  // Never more than one probe at the engine: a probe asked while one was
  // out waited for its answer (the slow probe above had edits settle under it).
  const most = await page.evaluate(() => {
    const ev = [
      ...window.__tap.sent.filter((s) => s.type === "cable_levels").map((s) => [s.at, 1]),
      ...window.__tap.replies.filter((r) => r.type === "cable_levels" && !r.injected).map((r) => [r.at, -1]),
    ].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    let out = 0;
    let max = 0;
    for (const [, d] of ev) { out += d; max = Math.max(max, out); }
    return max;
  });
  expect(most, "probes piled up at the engine").toBe(1);
});

/** The rate a cable's words say, in Hz. */
const saidHz = (words) => Number((/([\d.]+) Hz/.exec(words) || [])[1]);

/** Whether a cable's pulse is the rate its words say, within what they round
 *  away, or none for one too fast to flash (patch.js `PULSE_MAX_HZ`). */
function pulsesAsSaid({ words, ms }) {
  const said = saidHz(words);
  if (said > 3) return ms === null;
  return ms !== null && Math.abs(1000 / ms - said) <= (said < 1 ? 0.006 : 0.06);
}

/** The same, of a cable whose words say SYNC is playing it. */
const syncedAsSaid = (c) => /sync$/.test(c.words) && pulsesAsSaid(c);

/** The first modulation cable into the audio path: its words, and the pulse
 *  the browser is running on it, its period in ms (null for none). */
const modCable = (page) => page.evaluate(() => {
  const ink = document.querySelector("#rack-svg path.wire.mod[data-from]");
  const pulse = ink.getAnimations().find((a) => a.animationName === "modpulse");
  return {
    words: document.querySelector("#rack-svg .mod-cable-label")?.textContent || "",
    ms: pulse ? pulse.effect.getTiming().duration : null,
  };
});

// A modulation cable pulses at the rate printed beside it, which is the rate
// the engine runs: it used to pulse at one made up from the knob's position
// (#642). Read as the browser runs it, the animation's own period, against the
// words on the cable.
test("a modulation cable pulses at the rate it says, and holds still where it has none", async ({ page, app }) => {
  await app.boot({ busy: true });
  const cable = () => modCable(page);

  // An LFO, slower than three a second: one pulse a turn. The words round the
  // rate to two places.
  await openPreset(app, "Glass Pad");
  const lfo = await cable();
  expect(saidHz(lfo.words)).toBeLessThan(3);
  expect(pulsesAsSaid(lfo), `${lfo.words}, pulsing every ${lfo.ms} ms`).toBe(true);

  // None for a player who asked for less motion: the words still say the rate.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(cable).toEqual({ words: lfo.words, ms: null });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect.poll(cable).toEqual(lfo);

  // One faster than three a second doesn't flash: its words say the rate.
  await openPreset(app, "Wobble Board");
  const fast = await cable();
  expect(saidHz(fast.words)).toBeGreaterThan(3);
  expect(fast.ms).toBeNull();

  // A step sequencer, once a step; and at the rate SYNC plays it while SYNC is
  // on, its words with it. The tempo is one whose divisions its free rate isn't
  // already on.
  await openPreset(app, "Loom");
  const free = await cable();
  expect(pulsesAsSaid(free), `${free.words}, pulsing every ${free.ms} ms`).toBe(true);
  await openKeys(page);
  await page.locator("#sync-btn").click();
  await page.locator("#bpm").fill("97");
  await page.locator("#bpm").press("Enter");
  await expect.poll(async () => saidHz((await cable()).words)).toBeCloseTo(97 / 40, 1);
  const synced = await cable();
  expect(saidHz(synced.words), "the tempo moved it off its free rate").not.toBe(saidHz(free.words));
  expect(syncedAsSaid(synced), `${synced.words}, pulsing every ${synced.ms} ms`).toBe(true);
  await page.locator("#sync-btn").click();
  await expect.poll(cable).toEqual(free);

  // An envelope runs once a note, so its cable never pulses and has no rate.
  await openPreset(app, "First Bass");
  const env = await cable();
  expect(env.ms).toBeNull();
  expect(env.words).toMatch(/^depth \S+$/);
});

// The voices hear a rate at every step of the hand, so its cable says and
// pulses at each, not at the one it is let go on; and the light goes on from
// where it is in its turn, or a turning knob would flash it.
test("a modulation cable follows its rate knob under the hand, without a jump, and back on undo", async ({ page, app }) => {
  await app.boot({ busy: true });
  await openPreset(app, "Glass Pad");
  const was = await modCable(page);
  const levels = async () => (await drawn(page)).wires.map((w) => w.opacity);
  await app.engine((timeout) => expect.poll(async () => (await drawn(page)).marks.every((m) => !m.unknown), { timeout }).toBe(true), { ms: 60_000 });
  const lit = await levels();
  expect(Math.max(...lit), "the cables are lit by their levels").toBeGreaterThan(0.3);

  // Hold every measurement back from here, so what the cables show is the page's
  // own.
  await app.hold(["cable_levels"]);
  const t0 = await app.now();
  const knob = page.locator('#rack-svg g[data-addr$="#rate"]').first();
  await knob.focus();
  const steps = await page.evaluate(() => {
    const ink = document.querySelector("#rack-svg path.wire.mod[data-from]");
    const label = document.querySelector("#rack-svg .mod-cable-label");
    const g = document.activeElement;
    const pulse = () => ink.getAnimations().find((a) => a.animationName === "modpulse");
    const out = [];
    for (let i = 0; i < 6; i++) {
      // Part way through a turn, where a jump would show.
      pulse().currentTime = 0.4 * pulse().effect.getTiming().duration;
      g.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
      out.push({
        words: label.textContent,
        knob: g.querySelector(".knob-value").textContent,
        ms: pulse().effect.getTiming().duration,
        turn: pulse().effect.getComputedTiming().progress,
      });
    }
    return out;
  });
  for (const s of steps) {
    expect(s.words.endsWith(`· ${s.knob}`), `the cable says "${s.words}", its knob ${s.knob}`).toBe(true);
    expect(pulsesAsSaid(s), `${s.words}, pulsing every ${s.ms} ms`).toBe(true);
    expect(s.turn, "the light jumped").toBeCloseTo(0.4, 1);
  }
  expect(steps.at(-1).ms, "slower than it was").toBeGreaterThan(was.ms * 1.5);
  // The edit's answer has redrawn the rack, with nothing measured since: its
  // marks are hollow, and its cables at the levels last measured, not at an
  // estimate.
  await app.reply("bench", { where: { edited: true }, after: t0, timeout: 30_000 });
  await expect.poll(async () => (await drawn(page)).marks.every((m) => m.unknown)).toBe(true);
  expect(await levels()).toEqual(lit);

  await app.release();
  await page.keyboard.press("ControlOrMeta+z");
  await app.engine((timeout) => expect.poll(() => modCable(page), { timeout }).toEqual(was), { ms: 30_000 });
});

// A still cable stands at full strength, so a pulse that starts anywhere else
// flashes, each time a rate is turned back past the fastest that pulses.
test("a rate turned down to one that pulses starts its cable's pulse without a flash", async ({ page, app }) => {
  await app.boot({ busy: true });
  await openPreset(app, "Wobble Board");
  expect((await modCable(page)).ms, "too fast to pulse").toBeNull();
  await page.locator('#rack-svg g[data-addr$="#rate"]').first().focus();
  const start = await page.evaluate(() => {
    const ink = document.querySelector("#rack-svg path.wire.mod[data-from]");
    const still = getComputedStyle(ink).strokeOpacity;
    const down = () => document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
    for (let i = 0; i < 100 && !ink.classList.contains("pulse"); i++) down();
    return { still, pulsing: ink.getAnimations().length, opacity: getComputedStyle(ink).strokeOpacity };
  });
  expect(start.pulsing).toBe(1);
  expect(start.opacity).toBe(start.still);
});

// PERFORM's Motion turns Glass Pad's LFO, in the voices and not yet in the
// patch: the knob reads the rate that sounds, and so does its cable.
test("a modulation cable says and pulses at the rate PERFORM is playing", async ({ page, app }) => {
  await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
  await app.openOnPerform("Glass Pad");
  const box = await page.locator('.pf-knob[data-i="2"]').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + i * 9);
  await page.mouse.up();
  await app.level("patch");
  const knob = page.locator('#rack-svg g.performed[data-addr$="/m#rate"]');
  await app.engine((timeout) => expect(knob).toHaveCount(1, { timeout }), { ms: 30_000 });
  // The knob's readout and the cable are painted in one pass, so read in one.
  const read = await page.evaluate(() => ({
    knob: document.querySelector('#rack-svg g.performed[data-addr$="/m#rate"] .knob-value').textContent,
    kept: document.querySelector('#rack-svg g.performed[data-addr$="/m#rate"] .knob-value').dataset.kept,
  }));
  expect(read.knob, "PERFORM moved it").not.toBe(read.kept);
  const c = await modCable(page);
  expect(c.words.endsWith(`· ${read.knob}`), `the cable says "${c.words}", its knob ${read.knob}`).toBe(true);
  expect(pulsesAsSaid(c), `${c.words}, pulsing every ${c.ms} ms`).toBe(true);

  // The same with the modules drawn without their knobs, as they are zoomed
  // out: read on coming back to PATCH, which starts with nothing remembered.
  const detail = page.locator("#rack-lod");
  await detail.dispatchEvent("click"); // automatic, to full
  await detail.dispatchEvent("click"); // to compact
  await expect(page.locator("#rack-svg")).toHaveClass(/\blod-compact\b/);
  await app.level("perform");
  await app.level("patch");
  await expect(page.locator('#rack-svg g[data-addr$="#rate"]')).toHaveCount(0);
  await expect.poll(async () => (await modCable(page)).words).toBe(c.words);
});

// Stopped means nothing is going through: a quiet cable is at the bottom of
// the light's range and still has a sound on it. Inside Out's into the amp
// sounds about 25 dB under 1 V.
test("a quiet cable keeps moving while its note sounds", async ({ page, app }) => {
  await app.boot({ busy: true });
  await openPreset(app, "Inside Out");
  await page.keyboard.down("a");
  await app.engine((timeout) => expect(page.locator("#rack-svg")).toHaveClass(/\bflowing\b/, { timeout }), { ms: 30_000 });
  // Each level the live voice measures, as it is painted, from the first: 40,
  // or as many as come in 20 s.
  const seen = await page.evaluate(() => new Promise((done) => {
    const ink = document.querySelector('#rack-svg path.wire.audio[data-to="amp"]');
    const rest = ink.style.strokeOpacity;
    const out = [];
    const watch = new MutationObserver(() => {
      if (!out.length && ink.style.strokeOpacity === rest) return;
      out.push({ still: ink.classList.contains("still"), opacity: Number(ink.style.strokeOpacity) });
      if (out.length < 40) return;
      watch.disconnect();
      done(out);
    });
    watch.observe(ink, { attributes: true, attributeFilter: ["style", "class"] });
    setTimeout(() => { watch.disconnect(); done(out); }, 20_000);
  }));
  await page.keyboard.up("a");
  expect(seen.length, "levels the live voice measured").toBeGreaterThanOrEqual(10);
  expect(seen.filter((s) => s.still), "readings at which it stood still").toEqual([]);
  expect(Math.min(...seen.map((s) => s.opacity)), "it is a quiet one").toBeLessThan(0.3);
});

// The audio thread posts its levels, so one can still be on its way when the
// note ends. It was drawn when it landed, and stayed: on the cables of
// whatever sound was opened next, too.
test("a level that lands after its note ended is not drawn", async ({ page, app }) => {
  await app.boot({ busy: true });
  await openPreset(app, "Reese");
  await app.engine((timeout) => expect.poll(async () => (await drawn(page)).marks.every((m) => !m.unknown), { timeout }).toBe(true), { ms: 60_000 });
  const rest = (await drawn(page)).wires;
  const taps = tapsHeard(page);
  await page.keyboard.down("a");
  const n = await taps;
  await page.keyboard.up("a");
  await expect(page.locator("#rack-svg")).not.toHaveClass(/\bflowing\b/);
  // The late one, at a level no cable of this sound rests at.
  await landLevels(page, Array(n).fill(-40));
  expect((await drawn(page)).wires).toEqual(rest);
});

/** How long the bench is quiet, after PATCH comes into view or a sound lands,
 *  before the probe and the guess are asked: patch.js `ARRIVE_MS`, read from
 *  the app, so the spec cannot drift from the window the page keeps. */
const arriveMs = (app) => app.page.evaluate(() => import("/patch.js").then((m) => m.ARRIVE_MS));

/** Mark, in the page, when the next press on PATCH's stop on the rail lands,
 *  before the app's own handler sees it: the arrival, or a moment before. */
const markArrival = (page) => page.evaluate(() => {
  window.__pwArrived = null;
  const mark = (e) => {
    if (window.__pwArrived == null && e.target.closest && e.target.closest('.rail-stop[data-level="patch"]')) window.__pwArrived = performance.now();
  };
  document.addEventListener("pointerdown", mark, true);
  document.addEventListener("click", mark, true);
});

/** Every cable probe and guess the page sent since `arrived` kept the quiet
 *  window: none went out with an open on its way (asked and not landed), and
 *  each went out at least `ARRIVE_MS` (less 5 ms for the grain of the page's
 *  clock) after the later of arriving and the last open to land before it.
 *  The window's promise, which holds at any pace the opens are made at. */
async function keptQuiet(app, arrived) {
  const quiet = await arriveMs(app);
  expect(quiet, "patch.js's ARRIVE_MS, the quiet window").toBeGreaterThan(0);
  const log = await app.log({ after: arrived });
  const opens = log.filter((e) => e.type === "sent:edit_begin");
  const landings = log.filter((e) => e.type === "bench" && e.subject != null);
  const asks = log.filter((e) => e.type === "sent:cable_levels" || e.type === "sent:guess");
  for (const p of asks) {
    const what = `the ${p.type.slice(5)} asked ${Math.round(p.at - arrived)} ms after arriving`;
    const onItsWay = opens.filter((o) => o.at < p.at && !landings.some((l) => l.subject === o.id && l.at > o.at && l.at < p.at));
    expect(onItsWay.map((o) => o.id), `${what}, with an open on its way`).toEqual([]);
    const from = Math.max(arrived, ...landings.filter((l) => l.at < p.at).map((l) => l.at));
    expect(p.at - from, `${what}, ${Math.round(p.at - from)} ms after it arrived or the last open landed`).toBeGreaterThanOrEqual(quiet - 5);
  }
  return asks;
}

// The probe is a render on the engine's one thread, so one started the moment
// PATCH comes into view is one the player's next click waits behind. It is
// asked only once the bench has been quiet for `ARRIVE_MS` after an arrival or
// an open landing, with nothing on its way, so sounds opened right after
// arriving find no probe at the engine, nor the model's guess, asked with
// it. Both are made as slow as a CI runner's render here, so either, gone
// out early, would hold an open up.
//
// What is checked is that promise, for every probe and guess the page sends
// (`keptQuiet`), whatever pace the test opens its two sounds at (each as soon
// as it can: the second when the first has landed), and at least one probe
// after the last open landed. Not "Opened …": the page says that of any open
// slower than a second, and on a loaded machine an open takes that long by
// itself (with AURACLE_CPU_THROTTLE=4 the first open took 1.1 to 1.2 s, with
// the probe going out 1.3 s after the second landed; #120).
test("sounds opened right after arriving in PATCH are not kept waiting behind a cable probe", async ({ page, app }) => {
  await app.boot({ busy: true });
  await app.level("evolve");
  await expect(page.locator("#view-evolve")).toBeVisible();
  await app.busy({ cable_levels: 900, guess: 900 });
  await markArrival(page);
  await app.level("patch");
  const arrived = await page.evaluate(() => window.__pwArrived);
  expect(arrived, "the press on PATCH's stop was seen").not.toBeNull();
  const rows = page.locator("#bank-list .bank-item");
  const ids = [];
  for (const i of [1, 2]) {
    const id = Number(await rows.nth(i).getAttribute("data-id"));
    ids.push(id);
    await rows.nth(i).locator(".bi-name").click();
    await app.engine((timeout) => page.waitForFunction((x) => window.__aur.wb.subjectId === x, id, { timeout }), { ms: 30_000 });
  }
  // The window after the last open closes, and a probe goes out.
  const landed = (await app.log({ after: arrived })).filter((e) => e.type === "bench" && e.subject === ids[1]).pop().at;
  const probe = { type: ["cable_levels", "guess"] };
  await app.engine((timeout) => expect.poll(async () => (await app.sent(probe, { after: landed })).length, { timeout }).toBeGreaterThan(0), { ms: 30_000 });
  const asks = await keptQuiet(app, arrived);
  // For the record: how soon after the window opened the harness asked.
  const log = await app.log({ after: arrived });
  const asked = ids.map((id) => log.find((e) => e.type === "sent:edit_begin" && e.id === id).at);
  const first = log.find((e) => e.type === "bench" && e.subject === ids[0]).at;
  console.log(`[patch_cables] opens asked ${Math.round(asked[0] - arrived)} ms after arriving and ${Math.round(asked[1] - first)} ms after the first landed; ${asks.length} probes and guesses, the first ${Math.round(asks[0].at - arrived)} ms after arriving`);
  await app.busy({});
});

// The quiet window is kept by when it ends, not by its timer (#167). The
// probe asked on arriving, and the guess with it, are answered while the
// player's next open is on its way, and their answers reach the page only
// once it has landed: an answer for the sound before asks again (the tree it
// measured is gone), and a settle sooner than the window's (450 ms) used to
// replace the window's timer, so the probe went out about 0.5 s after the
// open landed. The answers are handed over in the page, the moment the open
// lands, so no harness pace sits between the two.
test("a probe answered after an open has landed waits out the open's quiet window", async ({ page, app }) => {
  await app.boot();
  await app.level("evolve");
  await expect(page.locator("#view-evolve")).toBeVisible();
  await app.hold(["cable_levels", "guess"]);
  await markArrival(page);
  await app.level("patch");
  const arrived = await page.evaluate(() => window.__pwArrived);
  expect(arrived, "the press on PATCH's stop was seen").not.toBeNull();
  // The probe asked on arriving has been answered, and the answer is held.
  await app.engine((timeout) => expect.poll(async () => (await app.held()).map((h) => h.type), { timeout }).toContain("cable_levels"), { ms: 60_000 });
  const rows = page.locator("#bank-list .bank-item");
  const id = Number(await rows.nth(1).getAttribute("data-id"));
  const handed = page.evaluate((x) => new Promise((done) => {
    const until = performance.now() + 30_000;
    const tick = () => {
      if (window.__aur.wb.subjectId === x) done(window.__tap.release());
      else if (performance.now() > until) done(-1);
      else setTimeout(tick, 5);
    };
    tick();
  }), id);
  await rows.nth(1).locator(".bi-name").click();
  expect(await handed, "the held answers were handed over once the open landed").toBeGreaterThan(0);
  const landed = (await app.log({ after: arrived })).filter((e) => e.type === "bench" && e.subject === id).pop().at;
  await app.engine((timeout) => expect.poll(async () => (await app.sent({ type: ["cable_levels", "guess"] }, { after: landed })).length, { timeout }).toBeGreaterThan(0), { ms: 30_000 });
  await keptQuiet(app, arrived);
});
