// PATCH's own helpers for the patch_* specs: the rack, the bench lane and the
// model's guess, read through the fixture's tap (fixtures.js). Each takes the
// test's `app`, but `rackAtRest` and `knobInReach`, which read only the page.
// Not a spec: `playwright.config.js` matches `*.spec.js` only.
//
// The rest is the fixture's: the seeded boot (`app.boot`, with `busy` for a
// worker made slow on demand by `app.busy`), the warm start (`app.warmStart`),
// a reply (`app.reply`), what was sent (`app.sent`), a toast (`app.toast`),
// "nothing happens" (`app.quiet`), and a crew's ports held back from the
// engine (`app.holdRequests("farm_ports")`, `app.releaseRequests()`).
const { expect } = require("@playwright/test");
const { goLevel, bankTab } = require("./shell");

/** A patch too big to fit whole at any size a spec opens it at, six deep
 *  (the ceiling), with a HOLD low and to the right: what the seeded boot's
 *  sound was when patch_fit.spec.js was written, which says why it is a file
 *  and not a sound the pool deals. */
const LONG_CHAIN = {
  name: "Long Chain",
  tree: {
    amp: { attack: 0.15, decay: 0.12, sustain: 0.56, release: 0.13 },
    root: { Filter: { kind: "SvfHp", cutoff: 0.36, resonance: 0.36, mod_depth: 0.68, modulation: { Op: { kind: "hold", p0: 0.59, p1: 0, input: { Follow: { sens: 0.71, release: 0.83 } } } },
      input: { Filter: { kind: "Ladder", cutoff: 0.63, resonance: 0.18, mod_depth: 0.82, modulation: { Lfo: { wave: "Saw", rate: 0.92 } },
        input: { Delay: { time: 0.92, feedback: 0.39, mix: 0.38, mod_depth: 0.66, modulation: { Steps: { rate: 0.84, length: 0.39, slew: 0.43, values: [0.35, 0.37, 0.32, 0, 0.52, 0.73, 0.7, 0.32] } },
          input: { RingMod: { mix: 0.7,
            a: { Filter: { kind: "SvfBp", cutoff: 0.13, resonance: 0.47, mod_depth: 0.08, modulation: "None",
              input: { Vco: { wave: "Saw", octave: 0, detune: 0.69, mod_depth: 0.89, modulation: { Rand: { rate: 0.57, glide: 0.85 } } } },
            } },
            b: { Supersaw: { octave: -1, detune: 0.92, mix: 0.89, mod_depth: 0.04, modulation: { Env: { attack: 0.02, decay: 0.78 } } } },
          } },
        } },
      } },
    } },
  },
};

/** PATCH, with the preset `name` opened from PRESETS and its rack drawn and
 *  at rest (`rackAtRest`): the camera travels from the last sound's fit to
 *  this one's, and the seeded boot's sound has fourteen modules, so a press
 *  aimed at a plate, or a size read, mid-way is aimed or read at a zoom
 *  between the two. The open is a render behind whatever the engine is
 *  doing: an engine wait. With `finger`, by taps on a phone, where the bank
 *  is a sheet: BANK opens it, and it goes as the sound is picked. */
async function openPreset(app, name, { finger = false } = {}) {
  const { page } = app;
  await goLevel(page, "patch");
  const row = page.locator(".bank-item", { hasText: name }).first();
  if (finger) {
    await page.locator("#bank-btn").tap();
    await page.locator("#bank-tab-presets").tap();
    await row.locator(".bi-name").tap();
  } else {
    await bankTab(page, "presets");
    await row.click();
  }
  await app.engine((timeout) => expect(page.locator("#rack-subject")).toContainText(name, { timeout }), { ms: 60_000 });
  if (finger) await expect(page.locator("body")).not.toHaveClass(/\bbank-open\b/);
  await drawnAtRest(app);
}

/** PATCH, with the patch file `data` (`{ name, tree }`) opened as *Open a
 *  patch file…* opens one, its rack drawn and at rest; the id it joined the
 *  pool as. For a claim about a patch no preset has the shape of: the file
 *  is the same sound on every seed, where the one boot deals is another. The
 *  open is waited for by its own id, which the reply to the file names: an
 *  engine wait. */
async function openPatchFile(app, data) {
  const { page } = app;
  await goLevel(page, "patch");
  const t0 = await app.now();
  const asked = async (what) => (await app.sent(what, { after: t0 }))[0];
  await page.locator("#patch-import-input").setInputFiles({ name: `${data.name.replace(/\s/g, "-")}.json`, mimeType: "application/json", buffer: Buffer.from(JSON.stringify(data)) });
  await expect.poll(async () => !!(await asked({ type: "import_patch" })), `${data.name}'s file sent to the engine`).toBe(true);
  const { id } = await app.replyTo(await asked({ type: "import_patch" }), { timeout: 60_000 });
  expect(id, `${data.name} joined the pool`).toBeGreaterThan(0);
  await app.engine((timeout) => expect.poll(async () => !!(await asked({ type: "edit_begin", id })), { message: `${data.name} asked for by its id`, timeout }).toBe(true), { ms: 30_000 });
  await app.replyTo(await asked({ type: "edit_begin", id }), { timeout: 60_000 });
  await expect(page.locator("#rack-subject")).toContainText(data.name);
  await drawnAtRest(app);
  return id;
}

/** The rack an open has just landed on, drawn and at rest. */
async function drawnAtRest(app) {
  const { page } = app;
  await expect(page.locator("#rack-svg g.mod-group").first()).toBeVisible();
  // At rest once the open's arrival (its plates and cables coming in, the
  // camera's fit) has played out, read a frame at a time. Here it rests about
  // a second after the open, at four times slower too, but on a machine
  // loaded far past its cores the frames slowed it past expect's own 10 s
  // (#350): it is bounded as an engine wait, whose time a slow runner's test
  // is given.
  await app.engine((timeout) => rackAtRest(page, { timeout }), { ms: 30_000 });
}

/** The rack at rest: whatever an open or an edit set moving has stopped.
 *  The camera's fit and the plates' moves are tweens drawn a frame at a time,
 *  so the view box and every plate are where they were three frames ago; a
 *  departing patch's plates and cables (`.rack-exit`) are gone; and no
 *  animation that ends (an arrival's fade) is still running. Within
 *  `timeout` (expect's own by default). */
async function rackAtRest(page, { timeout } = {}) {
  await expect.poll(() => page.evaluate(() => new Promise((done) => {
    const svg = document.getElementById("rack-svg");
    const look = () => `${svg.getAttribute("viewBox")}|${[...svg.querySelectorAll(".rack-plates g[data-key]")].map((g) => `${g.getAttribute("transform")};${g.style.transform}`).join(",")}`;
    const a = look();
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => {
      const ending = svg.getAnimations({ subtree: true }).filter((x) => x.playState === "running" && x.effect && x.effect.getComputedTiming().endTime !== Infinity);
      done(a === look() && !svg.querySelector(".rack-exit") && ending.length === 0);
    })));
  })), { timeout, message: "the rack came to rest" }).toBe(true);
}

/** The first knob on the canvas a press reaches, or null: a `.knob-hit`
 *  whose centre is that hit itself by `document.elementFromPoint`, so not
 *  past the well's edges, nor under what lies over the rack there (the
 *  well's edge chips, buttons whose press pans the rack, #590; the foot; a
 *  toast). The fit stops at the readable zoom, so a patch wider than the well
 *  runs past its right edge, and the first knob in the page's order (the
 *  amp's, at the chain's end) is then often out of reach. Its centre (the
 *  viewport's pixels, as `page.mouse` takes them), its address, and `dy`: 30
 *  px toward the room the knob has (down past half way, else up), so a drag
 *  by it always changes the value (one up from 1 would send the value it
 *  has). Read with the rack at rest (`rackAtRest`). */
async function knobInReach(page) {
  return page.evaluate(() => {
    for (const hit of document.querySelectorAll("#rack-svg g[data-addr] > .knob-hit")) {
      const r = hit.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      if (document.elementFromPoint(x, y) !== hit) continue;
      const g = hit.parentNode;
      return { addr: g.dataset.addr, x, y, dy: Number(g.getAttribute("aria-valuenow")) > 0.5 ? 30 : -30 };
    }
    return null;
  });
}

/** The well's right edge pressed, by a finger, until nothing lies past it
 *  (the camera at OUT): one press at a time, each waited out (the count it
 *  shows drops, or it goes, and the rack comes to rest) before the next, so
 *  no press is aimed at a chip the last one's tween is about to hide. An
 *  engine wait each, the camera's tweens a frame at a time. */
async function walkRightEdge(app) {
  const { page } = app;
  const edge = page.locator("#pt-edge-r");
  const left = async () => ((await edge.isVisible()) ? Number(await edge.locator("b").textContent()) : 0);
  for (let n = await left(); n > 0; n = await left()) {
    await edge.tap();
    await app.engine((timeout) => expect.poll(left, { timeout, message: `fewer than ${n} past the right edge` }).toBeLessThan(n), { ms: 30_000 });
    await app.engine((timeout) => rackAtRest(page, { timeout }), { ms: 30_000 });
  }
}

/** What reads on the well's top line on a touch screen or in a narrow
 *  window: each of the things that take turns there whose words start on it
 *  with nothing over them. None is a blank line. */
const onTopLine = (page) => page.evaluate(() => {
  const line = document.getElementById("pt-top").getBoundingClientRect();
  return Object.entries({
    "what is in hand": "#pick-chip :is(.pick-armed b, .pick-chip-text)", "a place asked about": "#guess-read.here .gr-line",
    "the module": "#pt-read .pr-name", "the guess": "#guess-read:not(.here) .gr-line",
  }).filter(([, q]) => [...document.querySelectorAll(q)].some((e) => {
    const r = e.getClientRects()[0];
    const y = r && r.top + r.height / 2;
    if (!r?.width || getComputedStyle(e).visibility !== "visible" || y < line.top || y > line.bottom) return false;
    const hit = document.elementFromPoint(r.left + Math.min(12, r.width / 2), y);
    return e.contains(hit);
  })).map(([what]) => what);
});

/** The tree on the bench, as the engine last described it (its `bench`). */
const benchTree = (app) => app.page.evaluate(() => (window.__tap.last.bench ? window.__tap.last.bench.treeJson : null));

// The bench lane's requests: a knob write, an op, a whole tree (fixtures.js
// `LANES.bench`).
const EDITS = ["edit_param", "edit_structure", "edit_set_tree"];

/** The bench lane's edits so far, [sent, answered]: an answer is the last
 *  reply to an edit (the `bench`, or `edit_rejected`), found by the request
 *  it names (`re`). */
const laneCounts = (app) => app.page.evaluate((edits) => {
  const T = window.__tap;
  const sent = T.sent.filter((s) => edits.includes(s.type) && s.m.rid != null);
  return [sent.length, sent.filter((s) => s.m.rid in T.finals).length];
}, EDITS);

/** The bench lane has settled: every edit the page has sent has had its last
 *  reply (`app.unanswered`, by the request each names), and still has two
 *  frames later, so the rack is drawn from it. An edit the lane held back
 *  goes out in the task of the reply ahead of it, and so is seen waiting
 *  here, never missed between the two. A state, not a quiet window: an
 *  engine wait. */
async function settled(app, { timeout = 90_000 } = {}) {
  let left = [];
  const waiting = async () => (left = await app.unanswered({ lanes: ["bench"] })).length;
  const frames = () => app.page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  try {
    await app.engine((ms) => expect.poll(async () => {
      if (await waiting()) return false;
      await frames();
      return (await waiting()) === 0;
    }, { timeout: ms, message: "the bench lane settled" }).toBe(true), { ms: timeout });
  } catch (err) {
    // Say which edits were still waiting for their last reply, as
    // `app.answered` does.
    throw new Error(`the bench lane never settled: still waiting for ${left.map((r) => `${r.type} #${r.rid}`).join(", ") || "none at the last look"}\n${err.message}`);
  }
}

/** The newest `guess` reply with a ranking in it for the tree on the bench,
 *  once one has landed after `after` (the page's clock): an earlier request
 *  can answer for a sound the page has since left, and the page drops it; an
 *  empty ranking (its time ran out before any candidate was heard) is asked
 *  again, and a refusal is said. An engine wait. */
async function rankedGuess(app, { after = -Infinity, timeout = 60_000 } = {}) {
  const pick = (t) => {
    const T = window.__tap;
    const bench = T.last.bench && T.last.bench.treeJson;
    const r = T.replies.filter((x) => x.type === "guess" && !x.injected && x.at > t && x.d.data && x.d.data.guesses && x.d.data.guesses.length && x.d.tree === bench).pop();
    return r ? { ...r.d, _at: r.at } : null;
  };
  const t = after === -Infinity ? -1e15 : after;
  let found = null;
  try {
    await app.engine((ms) => expect.poll(async () => (found = await app.page.evaluate(pick, t)) != null, { timeout: ms }).toBe(true), { ms: timeout });
  } catch (err) {
    const seen = await app.page.evaluate((s) => window.__tap.replies
      .filter((r) => r.type === "guess" && r.at > s)
      .map((r) => r.d.error || (r.d.data && (r.d.data.reason || `${(r.d.data.guesses || []).length} of ${r.d.data.rendered}/${r.d.data.planned}/${r.d.data.total}`))), t);
    throw new Error(`no ranking with a guess in it: ${JSON.stringify(seen)}\n${err.message}`);
  }
  return found;
}

/** The ranking for the first guess the page asked for at or after `after` (a
 *  skip's answer, an undo's reply): an answer computed before it may still
 *  land in between, and is not this one. An empty ranking is asked again by
 *  the page: the answer is then the next one with a guess in it. An engine
 *  wait. */
async function guessAfter(app, after, { timeout = 90_000 } = {}) {
  const find = (t) => {
    const T = window.__tap;
    const ask = T.sent.find((s) => s.type === "guess" && s.at >= t);
    if (!ask) return null;
    const r = T.replies.find((x) => x.type === "guess" && !x.injected && x.d.token === ask.m.token && x.d.data);
    if (!r) return null;
    const d = r.d.data;
    if (d.guesses && !d.guesses.length && d.rendered < d.planned) {
      const later = T.replies.find((x) => x.type === "guess" && !x.injected && x.at > r.at && x.d.data && x.d.data.guesses && x.d.data.guesses.length);
      return later ? { ...later.d, _at: later.at } : null;
    }
    return { ...r.d, _at: r.at };
  };
  let found = null;
  try {
    await app.engine((ms) => expect.poll(async () => (found = await app.page.evaluate(find, after)) != null, { timeout: ms }).toBe(true), { ms: timeout });
  } catch (err) {
    // Say what the page asked for and heard since, which is the whole story.
    const seen = await app.page.evaluate((t) => ({
      asked: window.__tap.sent.filter((s) => s.at > t - 2000 && /guess/.test(s.type)).map((s) => `${Math.round(s.at)} ${s.type} ${s.m.token}`),
      heard: window.__tap.replies.filter((r) => r.at > t - 2000 && /guess/.test(r.type)).map((r) => `${Math.round(r.at)} ${r.type} ${r.d.token} ${r.d.error || (r.d.data ? r.d.data.reason || (r.d.data.guesses || []).length : "")}`),
      patch: window.__aur.patch().guess,
    }), after);
    throw new Error(`no guess asked after ${Math.round(after)} was answered: ${JSON.stringify(seen)}\n${err.message}`);
  }
  return found;
}

/** The guess PATCH draws, once it is the top of the newest ranking for the
 *  tree on the bench (a refit can rank it again while the page waits), and
 *  that ranking. `anyTree`: the newest ranking whatever its knob values (a
 *  knob turned since is not asked about again). An engine wait. */
async function drawnGuess(app, { timeout = 90_000, anyTree = false } = {}) {
  const agree = (any) => {
    const T = window.__tap;
    const bench = T.last.bench && T.last.bench.treeJson;
    const r = T.replies.filter((x) => x.type === "guess" && !x.injected && x.d.data && x.d.data.guesses && (any || x.d.tree === bench)).pop();
    const g = document.querySelector("#rack-svg .guess-plate");
    if (!r || !g || !r.d.data.guesses.length) return null;
    const top = r.d.data.guesses[0];
    return g.getAttribute("data-kind") === top.kind && g.getAttribute("data-socket") === top.socket ? { ...r.d, _at: r.at } : null;
  };
  let found = null;
  await app.engine((ms) => expect.poll(async () => (found = await app.page.evaluate(agree, anyTree)) != null, {
    timeout: ms, message: "the guess drawn is the top of the newest ranking",
  }).toBe(true), { ms: timeout });
  return found;
}

/** Hand main.js a fit whose every style carries exactly two coefficients, a
 *  settled one on `sure` (0.5 ± 0.1) and a guess on `unsure` (0.4 ± 0.6, an
 *  interval across zero), as the worker would post it (`fitted`), with the
 *  first style holding the whole pool. Pinned: every engine reply carrying
 *  views has its styles rewritten to these before main reads it (`app.amend`),
 *  so a real refit that lands later keeps them (taste_marks.spec.js's
 *  method). */
async function pinPulls(app, sure, unsure) {
  const f = await app.page.evaluate(() => {
    const fit = window.__tap.last.fitted;
    return { views: fit.views, status: fit.status };
  });
  const theta = [{ name: sure, mean: 0.5, std: 0.1 }, { name: unsure, mean: 0.4, std: 0.6 }];
  const styles = f.views.styles.map((s, k) => ({ ...s, share: k === 0 ? 1 : 0, theta }));
  await app.amend({ views: true }, { "views.styles": styles });
  await app.inject({ type: "fitted", views: { ...f.views, styles }, status: f.status });
}

/** How many taps the next reading of the live meter has with a level on any:
 *  resolves once the audio thread has posted one. */
const tapsHeard = (page) => page.evaluate(() => new Promise((done) => {
  const { port } = window.__aur.getLive().node;
  const hear = (e) => {
    if (e.data.type !== "meter" || !e.data.db.some(Number.isFinite)) return;
    port.removeEventListener("message", hear);
    done(e.data.db.length);
  };
  port.addEventListener("message", hear);
}));

/** Hand the page a reading of the live meter (dB, one per tap), as the audio
 *  thread would, the moment the cables stop flowing: after the page has put
 *  the meter off, and before the audio thread can answer that it is. Resolves
 *  once its handler has run. */
const landLateLevels = (page, db) => page.evaluate((levels) => new Promise((done) => {
  const svg = document.getElementById("rack-svg");
  const watch = new MutationObserver(() => {
    if (svg.classList.contains("flowing")) return;
    watch.disconnect();
    const data = { type: "meter", db: levels };
    window.__aur.getLive().node.port.dispatchEvent(new MessageEvent("message", { data }));
    done();
  });
  watch.observe(svg, { attributes: true, attributeFilter: ["class"] });
}), db);

module.exports = {
  LONG_CHAIN, openPreset, openPatchFile, rackAtRest, knobInReach, walkRightEdge, onTopLine, tapsHeard, landLateLevels, benchTree, laneCounts, settled, rankedGuess, guessAfter, drawnGuess, pinPulls,
};
