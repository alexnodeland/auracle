// TASTE draws what a pick teaches, and LEARNING says what the engine says
// (Plan-005 task 6).
//
// - A pick draws as an arrow from the sound passed to the sound picked, read
//   from the `status` that answers `record_duel` (its `vote` and `choseA`),
//   and every halo moves to the ratings that reply carries
//   (`WasmEngine::belief`). TASTE drew nothing per pick before: the ratings
//   were stored and the map changed only with a refit.
// - A refit (a views post) settles every halo at once.
// - LEARNING's weights, forecasts and math are the engine's numbers: the
//   math reads `model_facts` and the strip `forecasts`, both posted with the
//   calibration; the weights are the styles' θ.
// - Copy as JSON gives back exactly what the engine posted.
// - A mark (a guess's "?", the chosen style's dot) sits in a slot its row
//   keeps, so the label's x is the same with it and without.
// - The track replays the moments the page kept of what the engine posted,
//   after a reload too; SOUND and TASTE show what the prototype's do;
//   the scale under the weights keeps its two ends and its 0 apart in every
//   window (1000 to 1920 px wide);
//   pointing at a weight (or Tab to it) names its feature on the small
//   map's legend and in what the map says aloud (how the dots are shaded by
//   the posted z is taste-geom.test.mjs's, and no test here reads that
//   shading); the bars move to the styles posted after each pick; REPLAY
//   steps through them.
//
// The engine's replies are read through the fixture's tap (fixtures.js), and a
// reply the engine would post is handed to main.js with `app.inject`.
// Positions on the map are computed with the app's own pure layout
// (taste-geom.js `mapFrame`, `mapLayout`) from the map the worker posted, so
// a check of the canvas looks where the app drew.
const { test, expect, goLevel } = require("./fixtures");

/** Boot, seeded; the warm start's three picks are eighteen, and the fit it
 *  asks for; and the bank whole (`filled`). The fit can land while the pool
 *  is still arriving (on a CI runner, pool 21 of 40 at the fit and 40 ten
 *  seconds later), and each sound that joins it moves the ratings and the
 *  map these tests read twice and compare. */
async function boot(app) {
  await app.boot({ warmed: false, random: 20261001 });
  await app.warmStart([1, 4, 7]);
  await app.filled();
}

/** The `status` replies that carried ratings (a pick's), in order. */
const statusLog = (app) => app.replies("status", { where: { ratings: true } });
/** The first pick main heard the engine take (a duel's `status`). */
const pickTaken = (app) => app.reply("status", { where: { recorded: true, vote: { kind: "duel" } }, timeout: 30_000 });

async function openView(page, view) {
  await goLevel(page, view);
  await expect(page.locator(`#view-${view}`)).toBeVisible();
}

/** Where the map draws each pool sound, by the app's own layout. */
function mapPositions(page, points = null) {
  return page.evaluate(async (given) => {
    const geom = await import("/taste-geom.js");
    const well = document.getElementById("taste-well");
    const W = Math.max(200, well.clientWidth);
    const H = Math.max(160, well.clientHeight);
    const pts = (given || window.__tap.facts.views.map.points).filter((p) => p.id != null);
    // The track's room along the map's foot is kept from the start, and the
    // switch's corner, its box as taste.js measures it.
    const tog = document.getElementById("taste-tog");
    const f = geom.mapFrame(W, H, pts.length, { track: true, coarse: matchMedia("(pointer: coarse)").matches, tog: { right: tog.offsetLeft + tog.offsetWidth, bottom: tog.offsetTop + tog.offsetHeight } });
    const pos = geom.mapLayout(pts, f.box, f.minD);
    return { s0: f.s0, pos: Object.fromEntries([...pos].map(([id, q]) => [id, q])) };
  }, points);
}

/** Opaque amber on the map's canvas at each CSS-px point (within 1 px): the
 *  arrow is drawn at 0.9 alpha; a halo never passes 0.45. */
function amberAt(page, points) {
  return page.evaluate((pts) => {
    const cv = document.getElementById("taste-crt");
    const ctx = cv.getContext("2d");
    const d = window.devicePixelRatio || 1;
    return pts.map(([x, y]) => {
      const px = ctx.getImageData(Math.round(x * d) - 1, Math.round(y * d) - 1, 3, 3).data;
      for (let i = 0; i < px.length; i += 4) {
        if (px[i + 3] > 180 && px[i] > 200 && px[i + 1] > 120 && px[i + 1] < 215 && px[i + 2] < 150) return true;
      }
      return false;
    });
  }, points);
}

/** How many opaque amber pixels the map's canvas holds: an arrow's. */
function arrowPixels(page) {
  return page.evaluate(() => {
    const cv = document.getElementById("taste-crt");
    const px = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data;
    let n = 0;
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 3] > 180 && px[i] > 200 && px[i + 1] > 120 && px[i + 1] < 215 && px[i + 2] < 150) n += 1;
    }
    return n;
  });
}

/** The halo's alpha at a point: amber-only pixels' alpha, 0–255. */
function haloAlpha(page, x, y) {
  return page.evaluate(([x, y]) => {
    const cv = document.getElementById("taste-crt");
    const d = window.devicePixelRatio || 1;
    const px = cv.getContext("2d").getImageData(Math.round(x * d), Math.round(y * d), 1, 1).data;
    return px[0] >= px[1] && px[1] >= px[2] ? px[3] : 0;
  }, [x, y]);
}

/** Hover sound `id` on the map (at `q`) and read its card, once the card
 *  names that sound (#350). Read as soon as a card showed, it could still be
 *  the last sound's: the pointer's move may not have reached the map yet, or
 *  never does, when the last card, beside its own sound, covers this one. So
 *  the pointer leaves the map first, the last card goes, and the read waits
 *  for the card to name this sound. The point must be the map's own, too: a
 *  toast in the lane at the window's bottom right (the warm start's, for its
 *  four seconds) can stand over a sound near the map's corner, and a pointer
 *  moved there reaches the toast, not the map. */
async function plateOf(page, q, id) {
  const plate = page.locator("#taste-plate");
  await page.mouse.move(1, 1);
  await expect(plate).not.toHaveClass(/\bon\b/);
  const box = await page.locator("#taste-crt").boundingBox();
  await expect
    .poll(() => page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id || null, [box.x + q.x, box.y + q.y]), {
      message: `sound ${id}'s place on the map is uncovered`,
      timeout: 10_000,
    })
    .toBe("taste-crt");
  await page.mouse.move(box.x + q.x, box.y + q.y);
  await expect(plate).toHaveAttribute("data-id", String(id));
  await expect(plate).toHaveClass(/\bon\b/);
  return {
    name: await page.locator("#taste-plate .ts-pl-name").textContent(),
    like: await page.locator("#taste-plate .ts-pl-like").textContent(),
  };
}

const pct = (mean) => Math.round(100 / (1 + Math.exp(-mean)));

test("a pick draws an arrow from the sound passed to the sound picked, from the engine's reply", async ({ page, app }) => {
  await boot(app);

  // A real pick in EVOLVE: the engine takes it when its undo window closes,
  // and TASTE, opened after, draws it from that reply.
  await app.reply("duel", { where: { pair: true }, timeout: 60_000 });
  await openView(page, "evolve");
  await app.engine((timeout) => expect(page.locator("#choose-a")).toBeEnabled({ timeout }), { ms: 30_000 });
  await page.locator("#choose-a").click();
  const m = await pickTaken(app);
  const real = await page.evaluate((m) => {
    const name = (id) => (window.__tap.facts.views.ranked.find((r) => r.id === id) || {}).name;
    return { picked: name(m.choseA ? m.vote.a : m.vote.b), passed: name(m.choseA ? m.vote.b : m.vote.a) };
  }, m);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openView(page, "taste");
  await expect(page.locator("#taste-live")).toHaveText(`You picked ${real.picked} over ${real.passed}. Every rating moved.`);
  // …and its arrow, drawn on arrival, goes once its hold is over. The pair is
  // the engine's deal, so the two may sit close: any arrow at all is the
  // check here, and the far pair below checks its geometry.
  await expect.poll(() => arrowPixels(page), { timeout: 5_000 }).toBeGreaterThan(0);
  await expect.poll(() => arrowPixels(page), { timeout: 8_000 }).toBe(0);

  // The arrow itself, on a pair far apart, delivered as the worker delivers
  // a pick's reply. Reduced motion draws it whole at once, for its hold.
  const { pos } = await mapPositions(page);
  const ids = Object.keys(pos).map(Number);
  let far = [ids[0], ids[1]];
  for (const a of ids) for (const b of ids) {
    const d = (p, q) => Math.hypot(pos[p].x - pos[q].x, pos[p].y - pos[q].y);
    if (d(a, b) > d(far[0], far[1])) far = [a, b];
  }
  const [passed, picked] = far;
  await page.evaluate(([a, b]) => {
    window.__tap.inject({ type: "status", status: window.__tap.facts.status, recorded: true, choseA: false, vote: { kind: "duel", a, b }, ratings: window.__tap.facts.ratings });
  }, [passed, picked]);
  const f = pos[passed], t = pos[picked];
  const L = Math.hypot(t.x - f.x, t.y - f.y);
  const u = [(t.x - f.x) / L, (t.y - f.y) / L], n = [-u[1], u[0]];
  const at = (s, side = 0) => [f.x + u[0] * s + n[0] * side, f.y + u[1] * s + n[1] * side];
  // Along the shaft, and the head at the picked end: two points 4 px either
  // side of the axis just behind the tip are inside the head, while the same
  // two at the passed end are clear of the shaft.
  await expect.poll(() => amberAt(page, [at(L * 0.3), at(L * 0.5), at(L * 0.7)]), { timeout: 5_000 }).toEqual([true, true, true]);
  expect(await amberAt(page, [at(L - 19, 4), at(L - 19, -4)]), "the head is at the sound picked").toEqual([true, true]);
  expect(await amberAt(page, [at(19, 4), at(19, -4)]), "no head at the sound passed").toEqual([false, false]);
  await expect(page.locator("#taste-live")).toHaveText(/^You picked .+ over .+\. Every rating moved\.$/);
  // It goes when its hold is over: under reduced motion too, every state is shown and then left.
  await expect.poll(() => amberAt(page, [at(L * 0.5)]), { timeout: 6_000 }).toEqual([false]);
});

test("every halo moves to the ratings a pick posts, and a refit settles them all at once", async ({ page, app }) => {
  await boot(app);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openView(page, "taste");
  const { s0, pos } = await mapPositions(page);
  const ids = Object.keys(pos).map(Number);
  // Three sounds, and the one with the most room around it for the halo check.
  const room = (id) => Math.min(...ids.filter((j) => j !== id).map((j) => Math.hypot(pos[id].x - pos[j].x, pos[id].y - pos[j].y)));
  const lone = ids.slice().sort((a, b) => room(b) - room(a))[0];
  const dist = (a, b) => Math.hypot(pos[a].x - pos[b].x, pos[a].y - pos[b].y);
  const others = ids.filter((id) => id !== lone).sort((a, b) => dist(b, lone) - dist(a, lone)).slice(0, 2);

  // As fitted: each card says the bank's number for it.
  const fit = await page.evaluate(() => Object.fromEntries((window.__tap.facts.ratings || window.__tap.facts.views.ratings).ranked.map((r) => [r.id, r.mean])));
  for (const id of [lone, ...others]) {
    expect((await plateOf(page, pos[id], id)).like).toMatch(new RegExp(`^would like: ${pct(fit[id])}% · `));
  }

  // A pick's reply that rates the lone sound far up and every other far
  // down: every halo moves to it, from that one reply.
  const ring = [pos[lone].x + s0, pos[lone].y];
  const otherRing = [pos[others[0]].x + s0 * 0.6, pos[others[0]].y];
  await page.mouse.move(1, 1);
  const before = await haloAlpha(page, ...ring);
  const otherBefore = await haloAlpha(page, ...otherRing);
  await page.evaluate((lone) => {
    const r = JSON.parse(JSON.stringify(window.__tap.facts.ratings || window.__tap.facts.views.ratings));
    for (const row of r.ranked) row.mean = row.id === lone ? 4 : -4;
    window.__tap.inject({ type: "status", status: window.__tap.facts.status, recorded: true, vote: { kind: "stars", id: lone, rating: 5, prev: 0 }, ratings: r });
  }, lone);
  expect((await plateOf(page, pos[lone], lone)).like).toMatch(/^would like: 98% · fairly sure$/);
  for (const id of others) expect((await plateOf(page, pos[id], id)).like).toMatch(/^would like: 2% · fairly sure$/);
  await page.mouse.move(1, 1);
  await expect.poll(() => haloAlpha(page, ...ring), { timeout: 5_000 }).toBeGreaterThan(before + 10);
  const otherAfter = await haloAlpha(page, ...otherRing);
  expect(otherAfter, `a sound rated far down glows faintly (it was ${otherBefore})`).toBeLessThan(Math.min(12, otherBefore));

  // A refit's views: every halo settles together, and the map says so.
  await page.evaluate(() => {
    const v = JSON.parse(JSON.stringify(window.__tap.facts.views));
    for (const row of v.ratings.ranked) row.mean = 1;
    for (const p of v.map.points) p.utility = 1;
    window.__tap.inject({ type: "fitted", views: v, status: window.__tap.facts.status });
  });
  await expect(page.locator("#taste-live")).toHaveText("It fitted your taste again. Every rating settled.");
  for (const id of [lone, ...others]) expect((await plateOf(page, pos[id], id)).like).toMatch(/^would like: 73% · fairly sure$/);
});

test("LEARNING's weights, forecasts and math are the engine's numbers, and copy as JSON gives them back", async ({ page, app, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await boot(app);
  // One pick, so there is a forecast to score.
  await app.reply("duel", { where: { pair: true }, timeout: 60_000 });
  await openView(page, "evolve");
  await app.engine((timeout) => expect(page.locator("#choose-a")).toBeEnabled({ timeout }), { ms: 30_000 });
  await page.locator("#choose-a").click();
  await pickTaken(app);
  await app.engine((timeout) => page.waitForFunction(() => {
    const c = window.__tap.last.calibration;
    return c && Array.isArray(c.forecasts) && c.forecasts.length > 0 && c.facts;
  }, null, { timeout }), { ms: 30_000 });
  await openView(page, "learning");

  // The math: every number is the worker's `model_facts`.
  const facts = await page.evaluate(() => window.__tap.last.calibration.facts);
  const theta = await page.evaluate(() => window.__tap.facts.views.styles[0].theta.map((t) => t.name));
  expect(facts.audio, "the audio half is the tagged names").toBe(theta.filter((n) => n.includes(":")).length);
  expect(facts.audio + facts.structural, "φ is every weight").toBe(theta.length);
  expect([facts.audio, facts.structural, facts.draws, facts.styles_max, facts.obs_per_style]).toEqual([18, 26, 500, 5, 20]);
  await page.locator("#md-math-btn").click();
  const math = await page.locator("#md-math-lines").textContent();
  expect(math).toContain(`${facts.audio} audio and ${facts.structural} structural features`);
  expect(math).toContain(`It holds ${facts.draws} draws of w.`);
  expect(math).toContain("every 6 picks it fits them again");
  expect(math).toContain(`one more style for every ${facts.obs_per_style} things it learns from, up to ${facts.styles_max}`);

  // The weights: the chosen style's θ, every one, largest first.
  const shown = await page.evaluate(() => {
    const styles = window.__tap.facts.views.styles.map((s, k) => ({ ...s, k })).filter((s) => s.share >= 0.02);
    const k = Number(document.querySelector('.md-chip-pick[aria-checked="true"]').closest(".md-chip").dataset.k);
    const want = [...styles.find((s) => s.k === k).theta]
      .sort((a, b) => Math.abs(b.mean) - Math.abs(a.mean))
      .map((t) => `${t.mean >= 0 ? "+" : "−"}${Math.abs(t.mean).toFixed(2)}`);
    const got = [...document.querySelectorAll("#md-bars .md-row .md-val")].map((e) => e.textContent);
    return { want, got };
  });
  expect(shown.got.length).toBe(44);
  expect(shown.got).toEqual(shown.want);

  // The forecasts: hits out of the engine's forecasts, scored as it scored them.
  const score = await page.evaluate(() => {
    const fs = window.__tap.last.calibration.forecasts.map((f) => (f.chose_a ? f.p_a : 1 - f.p_a));
    const hits = fs.filter((p) => p > 0.5).length;
    const expected = fs.reduce((s, p) => s + Math.max(p, 1 - p), 0) / fs.length;
    return { hits, n: fs.length, expected: Math.round(expected * 100), was: Math.round((hits / fs.length) * 100) };
  });
  await expect(page.locator("#md-fc .md-big")).toHaveText(`${score.hits} / ${score.n}`);
  await expect(page.locator("#md-fc .md-fcnote")).toHaveText(`expected ${score.expected}% · was ${score.was}%`);

  // Copy as JSON: what the engine posted, back again.
  await page.locator("#md-copy").click();
  await expect(page.locator("#md-copy")).toHaveText(/copied|select and copy/i);
  const text = await page.locator("#md-json").inputValue();
  const back = JSON.parse(text);
  const posted = await page.evaluate(() => ({
    styles: window.__tap.facts.views.styles.map((s) => s.theta.map(({ name, mean, std }) => ({ name, mean, std }))),
    forecasts: window.__tap.last.calibration.forecasts,
    facts: window.__tap.last.calibration.facts,
    ratings: window.__tap.facts.ratings.ranked.map(({ id, mean, std }) => ({ id, mean, std })),
  }));
  expect(back.styles.map((s) => s.weights.map(({ name, mean, std }) => ({ name, mean, std })))).toEqual(posted.styles);
  expect(back.forecasts).toEqual(posted.forecasts);
  expect(back.facts).toEqual(posted.facts);
  expect(back.ratings.map(({ id, mean, std }) => ({ id, mean, std }))).toEqual(posted.ratings);
});

/** The scale under what it weighs, as drawn: each of its words shown (*likes
 *  less*, 0, *likes more*) and the panel, its left and right, and the bars'
 *  zero line. */
const SCALE = () => {
  const words = [...document.querySelectorAll("#md-scale span")].filter((e) => e.getClientRects().length).map((e) => {
    const r = document.createRange();
    r.selectNodeContents(e);
    const b = r.getBoundingClientRect();
    return { word: e.textContent, left: b.left, right: b.right, lines: r.getClientRects().length };
  });
  const p = document.querySelector(".md-weighs").getBoundingClientRect();
  return { words, panel: [p.left, p.right], zero: document.querySelector("#md-bars .md-zero").getBoundingClientRect().left };
};

test("the scale under what it weighs reads likes less, then likes more, none of it over another, in any window", async ({ page, app }) => {
  await app.boot();
  await app.teach(6);
  await openView(page, "learning");
  await expect(page.locator("#md-bars .md-row").first()).toBeVisible();
  // In a window 1280 px wide the bars have 119 px, and the two ends of the
  // scale (72 px each) were drawn over each other and over the 0.
  for (const [width, height] of [[1280, 720], [1180, 746], [1000, 700], [1366, 768], [1440, 900], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => page.evaluate(() => innerWidth)).toBe(width);
    const { words, panel, zero } = await page.evaluate(SCALE);
    const at = `at ${width} × ${height}`;
    expect(words.map((w) => w.word).filter((w) => w !== "0"), at).toEqual(["likes less", "likes more"]);
    expect(words.filter((w) => w.lines !== 1), `on one line, ${at}`).toEqual([]);
    const over = words.slice(1).filter((w, i) => w.left < words[i].right + 4).map((w) => w.word);
    expect(over, `over the word before it, ${at}`).toEqual([]);
    expect(words[0].right, `likes less, left of the zero, ${at}`).toBeLessThanOrEqual(zero);
    expect(words.at(-1).left, `likes more, right of it, ${at}`).toBeGreaterThanOrEqual(zero);
    expect(words[0].left, `in the panel, ${at}`).toBeGreaterThanOrEqual(panel[0]);
    expect(words.at(-1).right, `in the panel, ${at}`).toBeLessThanOrEqual(panel[1]);
  }
});

test("a mark sits left of its label: the label's x is the same with the mark and without", async ({ page, app }) => {
  await boot(app);
  // Two styles; the first leans on two qualities, one settled and one a guess.
  // The engine is still working after boot, and its own refit (or any reply
  // carrying views or styles) would put its styles back over these (#126):
  // those are held from main while these stand, from the same moment.
  const { views, status } = await app.facts();
  const base = views.styles[0];
  views.styles = [
    { ...base, share: 0.6, theta: [{ name: "n_filter", mean: 0.5, std: 0.1 }, { name: "n_vco", mean: 0.4, std: 0.6 }] },
    { ...base, name: "", share: 0.4, theta: [{ name: "n_reverb", mean: 0.3, std: 0.1 }] },
  ];
  await app.hold([{ views: true }, "styles"], { inject: { type: "fitted", views, status } });
  await openView(page, "learning");
  const rows = page.locator("#md-bars .md-row");
  await expect(rows).toHaveCount(2);
  const settled = page.locator("#md-bars .md-row:not(.guess)");
  const guess = page.locator("#md-bars .md-row.guess");
  await expect(guess.locator(".md-mark")).toHaveText("?");
  await expect(settled.locator(".md-mark")).toHaveText("");
  const x = async (row) => (await row.locator(".md-word").boundingBox()).x;
  expect(await x(guess), "a guess's word starts where a settled one does").toBe(await x(settled));
  // A guess is hollow, a settled weight filled (taste-geom `pullMark`).
  const fill = (row) => row.locator(".md-bar").evaluate((e) => getComputedStyle(e).backgroundColor);
  expect(await fill(guess)).toBe("rgba(0, 0, 0, 0)");
  expect(await fill(settled)).not.toBe("rgba(0, 0, 0, 0)");

  // The chosen style's dot: each chip's name sits at the same offset, chosen or not.
  const chips = page.locator(".md-chip");
  await expect(chips).toHaveCount(2);
  const offset = async (chip) => {
    const c = await chip.boundingBox();
    const n = await chip.locator(".md-chip-name").boundingBox();
    return n.x - c.x;
  };
  await expect(chips.nth(0).locator(".md-chip-pick")).toHaveAttribute("aria-checked", "true");
  const chosen = await offset(chips.nth(0));
  const other = await offset(chips.nth(1));
  expect(other).toBe(chosen);
  // Choosing the other moves the dot, not the name.
  await chips.nth(1).locator(".md-chip-pick").click();
  await expect(chips.nth(1).locator(".md-chip-pick")).toHaveAttribute("aria-checked", "true");
  expect(await offset(chips.nth(1))).toBe(chosen);
  await expect(rows).toHaveCount(1);
  console.log(`held from main while the injected styles stood: ${JSON.stringify((await app.held()).map((h) => h.type))}`);
});

test("a style is named on its chip, and the chip's ▶ pressed straight after still plays", async ({ page, app }) => {
  await boot(app);
  await openView(page, "learning");
  const chip = page.locator(".md-chip").first();
  await expect(chip).toBeVisible();
  const k = Number(await chip.getAttribute("data-k"));
  await chip.locator(".md-chip-name").fill("Night Drive");
  // Pressing ▶ blurs the name, which renames the style; the press must
  // still land on the button it began on.
  const play = chip.locator(".md-chip-play");
  await play.click();
  await expect.poll(async () => (await app.sent({ type: "set_style_name", k, name: "Night Drive" })).length).toBeGreaterThan(0);
  await app.engine((timeout) => expect(play, "the same ▶, still in the chip, plays").toHaveClass(/\bplaying\b/, { timeout }), { ms: 30_000 });
  await expect(chip.locator(".md-chip-name")).toHaveValue("Night Drive");
  await expect(chip.locator(".md-chip-pick")).toHaveAttribute("aria-label", /^Night Drive, \d+% of the pool$/);
});

/** Picks in EVOLVE, each taken by the engine (its `status`) and followed by
 *  its styles. */
async function picks(page, app, n) {
  const before = (await statusLog(app)).length;
  await app.reply("duel", { where: { pair: true }, timeout: 60_000 });
  await openView(page, "evolve");
  for (let i = 0; i < n; i++) {
    await app.engine((timeout) => expect(page.locator("#choose-a")).toBeEnabled({ timeout }), { ms: 30_000 });
    const taught = Number(await page.locator("#duel-count").textContent());
    await page.locator(i % 2 ? "#choose-b" : "#choose-a").click();
    // A pick counts the moment it is made: TAUGHT moves at once.
    await expect(page.locator("#duel-count")).toHaveText(String(taught + 1));
  }
  // Every pick taken by the engine, and a styles reply that has seen the last.
  await app.engine((timeout) => expect.poll(async () => {
    const log = await statusLog(app);
    if (log.length < before + 3) return false;
    const obs = log[log.length - 1].status.observations;
    return (await app.replies("styles")).some((x) => x.observations >= obs);
  }, { timeout }).toBe(true), { ms: 60_000 });
}

/** The means a pick's reply posted, by sound. */
const meansOf = (reply) => Object.fromEntries(reply.ratings.ranked.map((r) => [r.id, r.mean]));

/** The track's label, after moving it left until it reads `label`. */
async function scrubTo(page, label) {
  await page.locator("#taste-track").focus();
  for (let i = 0; i < 12; i++) {
    if ((await page.locator("#taste-tlabel").textContent()) === label) return;
    await page.keyboard.press("ArrowLeft");
  }
  await expect(page.locator("#taste-tlabel")).toHaveText(label);
}

/** What the saved session holds of the track. */
const savedMoments = async (app) => (((await app.savedUi()) || {}).taste || { entries: [] }).entries.length;

test("the track replays what the engine posted at each pick, and is still there after a reload", async ({ page, app }) => {
  await boot(app);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await picks(page, app, 3);
  const log = await statusLog(app);
  const second = log[log.length - 2];
  const posted = meansOf(second);
  const n = second.status.picks;
  const points = await page.evaluate(() => window.__tap.facts.views.map.points);
  await openView(page, "taste");
  await expect(page.locator("#taste-time")).toHaveClass(/\bon\b/);
  await expect(page.locator("#taste-tlabel")).toHaveText(`now · after ${n + 1} picks`);

  // One step back: the second pick's moment, the map as that reply had it,
  // and the third pick's arrow, reversed.
  await scrubTo(page, `after ${n} picks`);
  await expect(page.locator("#taste-sub")).toHaveText("Looking back.");
  await expect.poll(() => arrowPixels(page), { timeout: 5_000 }).toBeGreaterThan(0);
  const { pos } = await mapPositions(page, points);
  const ids = Object.keys(pos).map(Number).slice(0, 3);
  const before = [];
  for (const id of ids) {
    const like = (await plateOf(page, pos[id], id)).like;
    expect(like).toMatch(new RegExp(`^would like: ${pct(posted[id])}% · `));
    before.push(like);
  }
  await page.mouse.move(1, 1);

  // Saved with the session, and read back on load.
  const kept = await page.evaluate(() => document.getElementById("taste-track").getAttribute("aria-valuemax"));
  await app.engine((timeout) => expect.poll(() => savedMoments(app), { timeout }).toBeGreaterThanOrEqual(Number(kept) + 1), { ms: 30_000 });
  await app.reload();
  await openView(page, "taste");
  await expect(page.locator("#taste-time")).toHaveClass(/\bon\b/);
  // Its end is now, with the picks the engine has: a load adds no moment
  // that counts them wrong.
  await expect(page.locator("#taste-tlabel")).toHaveText(`now · after ${n + 1} picks`);
  await scrubTo(page, `after ${n} picks`);
  for (let i = 0; i < ids.length; i++) {
    expect((await plateOf(page, pos[ids[i]], ids[i])).like, "the same moment after a reload").toBe(before[i]);
  }
});

test("each sound on the map is drawn as its face: taller than it is wide, in the sound's green", async ({ page, app }) => {
  await boot(app);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openView(page, "taste");
  const { pos } = await mapPositions(page);
  // A face is a vessel, about 0.6 as wide as it is tall; a dot is as wide as
  // it is tall. Measured on the map's own pixels, in the sound's green.
  const extents = (x, y) => page.evaluate(([x, y]) => {
    const cv = document.getElementById("taste-crt");
    const d = window.devicePixelRatio || 1;
    const g = cv.getContext("2d");
    const green = (px, py) => {
      const [r, gg, b, a] = g.getImageData(Math.round(px * d), Math.round(py * d), 1, 1).data;
      return a > 90 && gg > r + 30 && gg > b;
    };
    let up = 0;
    while (up < 30 && green(x, y - up - 1)) up++;
    let down = 0;
    while (down < 30 && green(x, y + down + 1)) down++;
    let left = 0;
    while (left < 30 && green(x - left - 1, y)) left++;
    let right = 0;
    while (right < 30 && green(x + right + 1, y)) right++;
    return { tall: up + down, wide: left + right };
  }, [x, y]);
  await expect.poll(async () => {
    let faces = 0;
    for (const q of Object.values(pos).slice(0, 12)) {
      const e = await extents(q.x, q.y);
      if (e.tall >= e.wide + 4) faces++;
    }
    return faces;
  }, { timeout: 30_000 }).toBeGreaterThanOrEqual(8);
});

/** The map draws each of `ids` as its face, not as a dot. main.js
 *  `drawMapFace` draws a sound's face once main has two things: the face (a
 *  `faces` reply naming its id) and the bank's statistics, which `faceRestat`
 *  takes over the faces of the pool's rows that have landed, and only once
 *  there are FACE_MIN_BANK of them (faces.js `bankStats`). Until then the map
 *  draws a dot. So: an engine wait until the `faces` replies name both ids
 *  and FACE_MIN_BANK of the pool's in all (a face not rendered yet comes
 *  later, from the worker's faces lane, as news with no request number), then
 *  one frame. `faceRestat` runs in a frame `facesChanged` asks for when the
 *  reply is handled, and the tap and main hear a reply in the same task, so
 *  that frame was asked for before this one and runs first. */
async function facesDrawn(page, app, ids) {
  const landed = () => page.evaluate(async (want) => {
    const { FACE_MIN_BANK } = await import("/faces.js");
    const pool = new Set((window.__tap.facts.ranked || []).map((r) => r.id));
    const have = new Set();
    for (const r of window.__tap.replies) {
      if (r.type !== "faces") continue;
      for (const it of r.d.items || []) if (pool.has(it.id)) have.add(it.id);
    }
    return want.every((id) => have.has(id)) && have.size >= FACE_MIN_BANK;
  }, ids);
  await app.engine((timeout) => expect.poll(landed, { timeout, message: `the faces of sounds ${ids.join(", ")}, and the bank's` }).toBe(true));
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => done())));
}

/** How strongly TASTE draws each of `ids`' marks against SOUND, read off the
 *  map's pixels (`alpha`); the alpha taste.js `drawMap` gives it in TASTE
 *  (`drawnAt`: 0.22 + 0.78 × liking, from the rating last posted to main,
 *  through taste-geom's `liking`); and the toggle's `aria-pressed` at each
 *  read.
 *
 *  One task: the toggle is pressed in the page, twice, and its click handler
 *  redraws the map before it returns, so TASTE's read and SOUND's are of one
 *  map, one rating and one face; no reply or frame lands between them.
 *
 *  The measure: the face is copied onto the map in one `drawImage` at that
 *  alpha, over its halo, which both modes draw alike and which changes
 *  slowly across a mark. Between two neighbouring pixels the halo cancels,
 *  and TASTE's difference is SOUND's times the alpha, so the least-squares
 *  ratio of the two over a box the size of the largest face is that alpha. */
function dimming(page, ids) {
  return page.evaluate(async (ids) => {
    const geom = await import("/taste-geom.js");
    // Nothing below awaits.
    const f = window.__tap.facts;
    const well = document.getElementById("taste-well");
    const pts = f.views.map.points.filter((p) => p.id != null);
    const tog = document.getElementById("taste-tog");
    const frame = geom.mapFrame(Math.max(200, well.clientWidth), Math.max(160, well.clientHeight), pts.length, { track: true, coarse: matchMedia("(pointer: coarse)").matches, tog: { right: tog.offsetLeft + tog.offsetWidth, bottom: tog.offsetTop + tog.offsetHeight } });
    const pos = geom.mapLayout(pts, frame.box, frame.minD);
    const mean = new Map(f.ratings.ranked.map((r) => [r.id, r.mean]));
    const ctx = document.getElementById("taste-crt").getContext("2d");
    const d = window.devicePixelRatio || 1;
    // The largest face is 28 × 17 px (main.js `drawMapFace`, at taste-geom's
    // MAP_R_UNSURE), and marks keep about 33 px apart here (`mapFrame`'s
    // `minD`): the box holds the mark's face and none of another's.
    const hw = Math.ceil(8 * d), hh = Math.ceil(14 * d), w = 2 * hw + 1;
    const box = (id) => {
      const q = pos.get(id);
      return q ? ctx.getImageData(Math.round(q.x * d) - hw, Math.round(q.y * d) - hh, w, 2 * hh + 1).data : null;
    };
    tog.click();
    const taste = { pressed: tog.getAttribute("aria-pressed"), px: ids.map(box) };
    tog.click();
    const sound = { pressed: tog.getAttribute("aria-pressed"), px: ids.map(box) };
    const marks = ids.map((id, n) => {
      const s = sound.px[n], t = taste.px[n];
      if (!s) return { id, alpha: null };
      let st = 0, ss = 0;
      for (let y = 0; y <= 2 * hh; y++) for (let x = 0; x <= 2 * hw; x++) {
        const i = (y * w + x) * 4 + 3;
        for (const j of [x < 2 * hw ? i + 4 : -1, y < 2 * hh ? i + 4 * w : -1]) {
          if (j < 0) continue;
          st += (s[i] - s[j]) * (t[i] - t[j]);
          ss += (s[i] - s[j]) ** 2;
        }
      }
      return { id, alpha: ss ? st / ss : null, drawnAt: 0.22 + 0.78 * geom.liking(mean.get(id)) };
    });
    return { taste: taste.pressed, sound: sound.pressed, marks };
  }, ids);
}

// SOUND draws every mark whole; TASTE draws each at 0.22 + 0.78 × liking,
// from the rating the engine posted. Checked on two sounds chosen once, the
// one liked least and the one liked most, by the alpha `dimming` reads off
// the map for each, within DIM_TOLERANCE of the alpha drawn. It read within
// 0.01 of it for every sound but the one in hand on four maps: the pools
// dealt with the page's Math.random seeded 20261001 (this test's `random`),
// 7, 424242 and 99. With no `?seed`, main draws the session's seed from that
// Math.random, so each `random` deals one pool every run. A TASTE drawn
// whole reads 1, a SOUND dimmed as TASTE is reads 1, and one dimming for
// every sound cannot be within the tolerance of both (they are drawn about
// 0.4 apart).
//
// The SOUND it compares with is read in the same task as TASTE (#237): a
// SOUND read once at the start and compared with later ones was of a dot
// drawn while the sound's face was on its way (255), and every later read of
// the face that replaced it (185), "70 against 3". And the read waits until
// the map draws both marks as faces (`facesDrawn`): a dot is a fill and its
// shadow, which do not scale as one image does.
const DIM_TOLERANCE = 0.05;

test("SOUND shows the sounds as they are, and TASTE dims each by how little it is liked", async ({ page, app }) => {
  await boot(app);
  // A new rating is drawn at once, not tweened, so the alpha drawn is the
  // posted rating's.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openView(page, "taste");
  await expect(page.locator("#taste-tog")).toHaveAttribute("aria-pressed", "false");
  // Fitted, SOUND shows the glows (the prototype's `halosOn`).
  await expect(page.locator("#taste-legend")).toHaveClass(/\bon\b/);
  // Not the sound in hand (the warm start's first pick, `warm_done`'s
  // `first`): its green ring is drawn whole in both modes, over its face.
  const inHand = (await app.reply("warm_done")).first;
  const { ratings } = await app.facts();
  const rated = ratings.ranked.filter((r) => r.id !== inHand).sort((a, b) => a.mean - b.mean);
  const ids = [rated[0].id, rated[rated.length - 1].id];
  await facesDrawn(page, app, ids);
  const read = await dimming(page, ids);
  expect([read.taste, read.sound]).toEqual(["true", "false"]);
  const [least, most] = read.marks;
  expect(Math.abs(least.alpha - least.drawnAt), `the sound liked least, ${JSON.stringify(least)}`).toBeLessThanOrEqual(DIM_TOLERANCE);
  expect(Math.abs(most.alpha - most.drawnAt), `the sound liked most, ${JSON.stringify(most)}`).toBeLessThanOrEqual(DIM_TOLERANCE);
});

/** A string as a pattern's source that matches it and nothing else. */
const literal = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Pointing at a weight (or Tab to it) shades the small map by each sound's z
// on that feature, as the engine posted it (`views.features`,
// `WasmEngine::pool_features`). Which column of z the dots take, and how each
// dot is shaded by it, are taste-geom's `zByFeature`, `poolShades` and
// `shadeOf`, pinned in taste-geom.test.mjs. This test checks only the legend
// and what the map says aloud: the legend turns to *dots: <feature>* only
// while `zByFeature` finds a z for the feature pointed at, and names it. No
// dot is read (#173): the map redraws as the pool and the fit move on, a
// dot's centre pixel can be its edge, and a gap between the brightest dots
// and the dimmest is set by the pool's z, not by the app (CI read 196
// against 136).
test("pointing at a weight, or Tab to it, names its feature on the small map's legend, and leaving puts the arrow's legend back", async ({ page, app }) => {
  await boot(app);
  await openView(page, "learning");
  const legend = page.locator("#md-maplegend");
  const map = page.locator("#md-map-cv");
  // Fitted (the warm start waits for the fit), so the arrow's legend, its
  // share free to move with a views post.
  const arrow = "the arrow: liking rises · explains \\d+%";
  await expect(legend).toHaveText(new RegExp(`^${arrow}$`));
  await expect(map).toHaveAttribute("aria-label", new RegExp(`\\. ${arrow}\\.$`));
  // Two weights, each found by its feature, so a styles post that sorts the
  // rows again moves neither.
  await expect(page.locator("#md-bars .md-row").nth(1)).toBeVisible();
  const [a, b] = (await page.locator("#md-bars .md-row .md-tech").allTextContents()).slice(0, 2);
  const row = (tech) => page.locator("#md-bars .md-row").filter({ has: page.locator(".md-tech", { hasText: new RegExp(`^${literal(tech)}$`) }) });
  const wa = await row(a).locator(".md-word").textContent();
  const wb = await row(b).locator(".md-word").textContent();

  // Pointed at: its feature, on the legend and in what the map says aloud.
  await row(a).hover();
  await expect(legend).toHaveText(`dots: ${wa}`);
  await expect(map).toHaveAttribute("aria-label", new RegExp(`\\. ${literal(`dots: ${wa}`)}\\.$`));
  // Another weight: its feature.
  await row(b).hover();
  await expect(legend).toHaveText(`dots: ${wb}`);
  // Left: the arrow's legend again.
  await page.mouse.move(1, 1);
  await expect(legend).toHaveText(new RegExp(`^${arrow}$`));
  await expect(map).toHaveAttribute("aria-label", new RegExp(`\\. ${arrow}\\.$`));

  // Focused: its feature. Tab from it reaches another weight (each is in the
  // tab order), which names its own; that one found by focus, not by its
  // place, since a styles post can sort the rows again. Left: the arrow's.
  await row(a).focus();
  await expect(legend).toHaveText(`dots: ${wa}`);
  await page.keyboard.press("Tab");
  const tabbed = page.locator("#md-bars .md-row:focus");
  await expect(tabbed).toHaveCount(1);
  await expect(row(a)).not.toBeFocused();
  const wt = await tabbed.locator(".md-word").textContent();
  await expect(legend).toHaveText(`dots: ${wt}`);
  await tabbed.blur();
  await expect(legend).toHaveText(new RegExp(`^${arrow}$`));
});

/** Each bar's weight as LEARNING shows it, by feature (two weights equal at
 *  four places may sort either way, so rows are matched by name). */
const barsShown = (page) => page.evaluate(() => Object.fromEntries([...document.querySelectorAll("#md-bars .md-row")].map((r) => [
  r.querySelector(".md-tech").textContent, Number(r.querySelector(".md-val").textContent.replace("−", "-")),
])));
/** The worker's θ for one style, by the same names. */
const byName = (theta) => Object.fromEntries(theta.map((t) => [String(t.name).split(":")[0], t.mean]));
function expectBars(shown, theta, tol, what) {
  const want = byName(theta);
  expect(Object.keys(shown).sort(), what).toEqual(Object.keys(want).sort());
  for (const [name, g] of Object.entries(shown)) expect(Math.abs(g - want[name]), `${what}: ${name}`).toBeLessThan(tol);
}
const shownK = (page) => page.evaluate(() => Number(document.querySelector('.md-chip-pick[aria-checked="true"]').closest(".md-chip").dataset.k));

/** Every θ the engine worker posts, as it came (`window.__thetas`, in
 *  order: a views post's styles, or a styles reply's), copied before main.js
 *  reads the message. The tap keeps each reply's own object, and main moves
 *  each styles reply's θ into the views it holds (`views.styles =
 *  m.styles`), the last views post's: read from the tap later, a refit's
 *  views carry the last pick's θ, not the refit's. An init script added
 *  before boot, so it wraps outside the tap and listens ahead of main. */
function keepPostedThetas(page) {
  return page.addInitScript(() => {
    const Tapped = window.Worker;
    window.__thetas = [];
    function Kept(url, opts) {
      const w = new Tapped(url, opts);
      if (!/worker\.js/.test(String(url))) return w;
      w.addEventListener("message", (e) => {
        const d = e.data;
        if (!d || typeof d.type !== "string" || e.__tapInjected) return;
        if (d.views && d.views.styles) window.__thetas.push(JSON.parse(JSON.stringify(d.views.styles)));
        if (d.type === "styles" && d.styles) window.__thetas.push(JSON.parse(JSON.stringify(d.styles)));
      });
      return w;
    }
    Kept.prototype = Tapped.prototype;
    window.Worker = Kept;
  });
}

test("the weights move to the styles posted after each pick, and REPLAY steps through them", async ({ page, app }) => {
  await keepPostedThetas(page);
  await boot(app);
  await picks(page, app, 3);
  await openView(page, "learning");
  // Now: the styles the last pick's reply brought, not the fit's.
  const k = await shownK(page);
  const last = (await app.replies("styles", { where: { styles: true } })).pop().styles[k].theta;
  const now = await barsShown(page);
  expect(Object.keys(now).length).toBe(44);
  expectBars(now, last, 0.006, "now");

  // REPLAY (R): each step shows θ as the worker posted it at a kept moment,
  // in the order it was posted. The label and the bars are read together.
  // Every θ the worker posted, in order, as it came (`keepPostedThetas`).
  const posted = await page.evaluate((k) => window.__thetas.map((st) => (st[k] ? st[k].theta : null)), k);
  await page.keyboard.press("r");
  await expect(page.locator("#md-replay")).toHaveClass(/\bon\b/);
  let lastAt = -1, steps = 0, label = null;
  while (true) {
    const step = await page.evaluate((prev) => new Promise((done) => {
      const read = () => ({
        on: document.getElementById("md-replay").classList.contains("on"),
        label: document.getElementById("md-replay-at").textContent,
        bars: Object.fromEntries([...document.querySelectorAll("#md-bars .md-row")].map((r) => [
          r.querySelector(".md-tech").textContent, Number(r.querySelector(".md-val").textContent.replace("−", "-")),
        ])),
      });
      const t0 = performance.now();
      const tick = () => {
        const r = read();
        if (!r.on || (r.label && r.label !== prev) || performance.now() - t0 > 5000) done(r);
        else requestAnimationFrame(tick);
      };
      tick();
    }), label);
    if (!step.on) break;
    label = step.label;
    // Which posted θ this step is: the first, after the last step's, within
    // the display's rounding.
    const at = posted.findIndex((th, j) => j > lastAt && th &&
      Object.entries(byName(th)).every(([name, v]) => Math.abs(step.bars[name] - v) < 0.011));
    expect(at, `${label}: the bars are a θ the worker posted, after the last step's`).toBeGreaterThan(lastAt);
    lastAt = at;
    steps += 1;
  }
  expect(steps, "REPLAY showed more than one moment").toBeGreaterThan(1);
  // It ends on now.
  await expect(page.locator("#md-replay")).not.toHaveClass(/\bon\b/, { timeout: 10_000 });
  await expect(page.locator("#md-replay-at")).toHaveText("");
  expectBars(await barsShown(page), last, 0.006, "back to now");
});

test("a REPLAY step across a refit is the refit's, with no pick's ghost or light", async ({ page, app }) => {
  await boot(app);
  const fits = await app.count("fitted");
  // Six picks: the sixth refits.
  await picks(page, app, 6);
  await app.engine((timeout) => expect.poll(() => app.count("fitted"), { timeout }).toBeGreaterThan(fits));
  await openView(page, "learning");
  // The refit may have grown a second style, which no earlier moment had:
  // replay the first, which every refit keeps at its index.
  await page.locator('.md-chip[data-k="0"] .md-chip-pick').click();
  await expect(page.locator("#md-replay")).toBeEnabled();
  await page.keyboard.press("r");
  await expect(page.locator("#md-replay")).toHaveClass(/\bon\b/);
  // Caught on the refit's step: its label names it, and nothing credits a pick.
  const step = await page.evaluate(() => new Promise((done) => {
    const t0 = performance.now();
    const tick = () => {
      const label = document.getElementById("md-replay-at").textContent;
      if (label.startsWith("refit · ")) {
        done({
          label,
          ghosts: document.querySelectorAll("#md-bars .md-ghost.on").length,
          lit: document.querySelectorAll("#md-bars .md-row.moved").length,
        });
      } else if (performance.now() - t0 > 15000) done(null);
      else requestAnimationFrame(tick);
    };
    tick();
  }));
  expect(step, "REPLAY reached the refit's moment").not.toBeNull();
  expect(step.label).toMatch(/^refit · after \d+ picks$/);
  expect(step.ghosts, "no pick's ghost on a refit's step").toBe(0);
  expect(step.lit, "no weight lit as a pick's on a refit's step").toBe(0);
});
