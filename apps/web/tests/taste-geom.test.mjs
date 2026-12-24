// Unit tests for taste-geom.js: the lengths TASTE draws uncertainty with.
// Run: node --test apps/web/tests
import test from "node:test";
import assert from "node:assert/strict";
import {
  MAP_R_SURE,
  MAP_R_UNSURE,
  mapUnsureScale,
  mapDotRadius,
  directionsScale,
  directionsBar,
  GUESS_ALPHA,
  WHISKER_ALPHA_GUESS,
  isGuess,
  pullMark,
  pullLabel,
  countPulls,
  LEAN_HALF,
  leanMarks,
  liking,
  haloOf,
  mapFrame,
  MAP_APART,
  mapLayout,
  MAP_MARK_REACH,
  MAP_TRACK_ROOM,
  MAP_TRACK_ROOM_NARROW,
  MAP_TRACK_ROOM_NARROW_MOUSE,
  MAP_TRACK_OVER_MIN_H,
  MAP_EDGE_GAP,
  MAP_FOCUS_RING,
  MAP_MARK_ROOM,
  mapTrackRoom,
  directionOnScreen,
  setStyles,
  arrowLength,
  turnBetween,
  scoredForecasts,
  forecastScore,
  miniLayout,
  shadeOf,
  poolShades,
  zByFeature,
  HISTORY_MAX,
  newHistory,
  readHistory,
  recordEntry,
  attachStyles,
  entryView,
} from "../taste-geom.js";

test("map: a taught pool's sd spreads its dots from smallest to largest", () => {
  // The spread measured in a taught session (56 picks): 0.46–1.70, median 0.72.
  const sds = [0.46, 0.5, 0.55, 0.6, 0.64, 0.68, 0.7, 0.72, 0.72, 0.75, 0.8, 0.85, 0.9, 1.0, 1.1, 1.2, 1.35, 1.5, 1.6, 1.7];
  const t = mapUnsureScale(sds);
  assert.equal(mapDotRadius(t(0.46)), MAP_R_SURE, "the surest dot is the smallest");
  assert.equal(mapDotRadius(t(1.7)), MAP_R_UNSURE, "the least sure dot is the largest");
  // Small against big at a glance: at least three times the diameter.
  assert.ok(mapDotRadius(t(1.7)) / mapDotRadius(t(0.46)) >= 3);
  // Monotone: more unsure is never drawn smaller.
  const rs = sds.map((s) => mapDotRadius(t(s)));
  for (let i = 1; i < rs.length; i++) assert.ok(rs[i] >= rs[i - 1]);
  // The median sits well inside the range, not on either end.
  assert.ok(t(0.72) > 0.1 && t(0.72) < 0.6);
});

test("map: a pool it is about equally sure of draws about equal dots", () => {
  const sds = [1.2, 1.22, 1.25, 1.27, 1.3, 1.31, 1.33];
  const t = mapUnsureScale(sds);
  const r = sds.map((s) => mapDotRadius(t(s)));
  // 0.13 of sd is noise: it must not be stretched into small-versus-big.
  assert.ok(Math.max(...r) - Math.min(...r) < 0.35 * (MAP_R_UNSURE - MAP_R_SURE));
  assert.ok(Math.abs(t(1.27) - 0.5) < 0.05, "centred where the pool sits");
});

test("map: no sd yet is the middle size, and a lone patch cannot set a scale", () => {
  assert.equal(mapUnsureScale([0.4, 0.9, 1.3])(null), 0.5);
  assert.equal(mapUnsureScale([null, null])(0.7), 0.5);
  assert.equal(mapUnsureScale([0.8])(0.8), 0.5);
});

test("directions: a whisker whose interval crosses zero crosses the centre line", () => {
  // From the TASTE film's taught session: grit (k=2) −0.121 ± 0.126, a true
  // interval of [−0.247, +0.005], drawn with a capped whisker ending at −0.11.
  const rows = [
    { mean: 0.34, std: 0.09 },
    { mean: -0.28, std: 0.11 },
    { mean: -0.121, std: 0.126 }, // grit
    { mean: -0.096, std: 0.143 }, // brightness (k=1)
    { mean: 0.05, std: 0.04 },
  ];
  const usable = 432;
  const scale = directionsScale(rows, usable);
  for (const r of [rows[2], rows[3]]) {
    const b = directionsBar(r, scale, usable);
    assert.ok(b.crossesZero);
    assert.ok(b.lo < 0 && b.hi > 0, "the whisker spans the centre line");
    assert.ok(b.hi >= 5, `it crosses by enough to see (${b.hi.toFixed(1)} px)`);
    // Bar and whisker on one scale: the whisker is centred on the bar's end.
    assert.ok(Math.abs((b.lo + Math.max(b.hi, (r.mean + r.std) * scale)) / 2 - b.len) < 6);
  }
  // A settled coefficient does not.
  assert.equal(directionsBar(rows[0], scale, usable).crossesZero, false);
});

test("directions: the widest interval reaches the half-width, and nothing passes it", () => {
  const rows = [
    { mean: 0.3, std: 0.1 },
    { mean: -0.2, std: 0.15 },
  ];
  const usable = 400;
  const scale = directionsScale(rows, usable);
  const a = directionsBar(rows[0], scale, usable);
  assert.ok(Math.abs(a.hi - usable) < 1e-9, "|mean| + σ of the widest row lands on the edge");
  assert.equal(a.clipHi, false);
  for (const r of rows) {
    const b = directionsBar(r, scale, usable);
    assert.ok(b.lo >= -usable && b.hi <= usable && Math.abs(b.len) <= usable);
  }
});

test("directions: one very unsure coefficient is cut at the edge, not allowed to shrink every bar", () => {
  const rows = [
    { mean: 0.3, std: 0.05 },
    { mean: 0.02, std: 1.5 },
  ];
  const usable = 400;
  const scale = directionsScale(rows, usable);
  const big = directionsBar(rows[0], scale, usable);
  assert.ok(big.len >= usable / 2, `the largest bar keeps at least half the width (${big.len.toFixed(0)} px)`);
  const wide = directionsBar(rows[1], scale, usable);
  assert.ok(wide.clipLo && wide.clipHi, "both ends are marked as cut");
  assert.equal(wide.lo, -usable);
  assert.equal(wide.hi, usable);
});

test("directions: a lens that has learned little draws short bars", () => {
  const scale = directionsScale([{ mean: 0.01, std: 0.01 }], 400);
  assert.ok(directionsBar({ mean: 0.01, std: 0.01 }, scale, 400).len < 40);
});

// ---------- one mark for a pull ----------

test("pull: an interval that crosses zero is a guess, drawn hollow with a full whisker and a ?", () => {
  // From the TASTE film's rows log: 35 of 36 intervals crossed zero, for
  // instance noisiness −0.188 ± 0.19, and every one was drawn as a solid bar.
  const noise = { mean: -0.188, std: 0.19 };
  const usable = 432;
  const scale = directionsScale([noise, { mean: 0.34, std: 0.09 }], usable);
  const m = pullMark(noise, scale, usable);
  assert.equal(m.guess, true);
  assert.equal(m.hollow, true, "a guess is not a filled bar");
  assert.ok(m.barAlpha >= 0.35 && m.barAlpha <= 0.55, `the outline is faint (${m.barAlpha})`);
  assert.equal(m.barAlpha, GUESS_ALPHA);
  assert.equal(m.whiskerAlpha, WHISKER_ALPHA_GUESS);
  assert.ok(m.whiskerAlpha > m.barAlpha, "the whisker is drawn stronger than the bar it qualifies");
  assert.ok(m.lo < 0 && m.hi > 0, "and it crosses the centre line");
  assert.equal(pullLabel("noisiness", m.guess), "noisiness?");
});

test("pull: an interval clear of zero is settled, a solid bar under a quieter whisker", () => {
  const body = { mean: 0.34, std: 0.09 };
  const scale = directionsScale([body], 400);
  const m = pullMark(body, scale, 400);
  assert.equal(m.guess, false);
  assert.equal(m.hollow, false);
  assert.equal(m.barAlpha, 1);
  assert.ok(m.whiskerAlpha < 1);
  assert.equal(pullLabel("body", m.guess), "body");
  // …negative ones too.
  assert.equal(pullMark({ mean: -0.4, std: 0.1 }, scale, 400).guess, false);
});

test("pull: the boundary — an end exactly on zero has cleared it, as the node bank has always counted", () => {
  // The node bank's `beliefState` calls |mean| ≥ std resolved; the mark agrees.
  assert.equal(isGuess({ mean: 0.2, std: 0.2 }), false);
  assert.equal(isGuess({ mean: -0.2, std: 0.2 }), false);
  assert.equal(isGuess({ mean: 0.2, std: 0.2001 }), true);
  assert.equal(isGuess({ mean: 0, std: 0.1 }), true);
  for (const r of [{ mean: 0.2, std: 0.2 }, { mean: 0.19, std: 0.2 }, { mean: -0.5, std: 0.6 }]) {
    assert.equal(pullMark(r, directionsScale([r], 100), 100).guess, isGuess(r));
  }
});

test("pull: a small cell draws the same mark on its own width (the node bank's 16 px and 11 px)", () => {
  // The θ chip's whisker used to be capped at 16 px and drawn from zero, not
  // around the mean; on the shared geometry it is the interval, cut and
  // marked at the edge.
  const rows = [{ mean: 0.3, std: 0.05 }, { mean: 0.05, std: 0.9 }];
  for (const usable of [16, 11]) {
    const scale = directionsScale(rows, usable);
    const wide = pullMark(rows[1], scale, usable);
    assert.equal(wide.guess, true);
    assert.ok(wide.lo < 0 && wide.hi > 0);
    assert.ok(wide.lo >= -usable && wide.hi <= usable, "never past the cell");
    assert.ok(wide.clipLo || wide.clipHi, "and the cut is said");
    const sure = pullMark(rows[0], scale, usable);
    assert.ok(sure.lo > 0, "a settled whisker sits around its mean, clear of zero");
  }
});

test("pull: counts for a caption", () => {
  assert.deepEqual(countPulls([{ guess: true }, { guess: false }, { guess: true }]), { settled: 1, guesses: 2 });
  assert.deepEqual(countPulls([]), { settled: 0, guesses: 0 });
});

// ---------- PERFORM: a control's lean ----------

test("lean: the panel's leans share one scale on the dial's half-travel, each the mark of a pull", () => {
  // Bright leans up and is sure of it; Body could go either way; Grit leans
  // down and is sure; Motion's lean did not come back.
  const rows = [{ mean: 0.42, std: 0.1 }, { mean: 0.05, std: 0.3 }, null, { mean: -0.2, std: 0.05 }];
  const marks = leanMarks(rows);
  assert.equal(LEAN_HALF, 135, "12 o'clock to either end of a control's dial");
  assert.equal(marks.length, 4);
  assert.equal(marks[2], null, "a control the engine said nothing of has no mark");
  const scale = directionsScale(rows.filter(Boolean), LEAN_HALF);
  rows.forEach((r, i) => r && assert.deepEqual(marks[i], pullMark(r, scale, LEAN_HALF)));
  const [bright, body, , grit] = marks;
  assert.equal(bright.guess, false);
  assert.ok(bright.len > 0 && bright.lo > 0, "clockwise, toward its high end, its interval clear of 12 o'clock");
  assert.equal(body.guess, true, "an interval across zero is a guess");
  assert.ok(body.lo < 0 && body.hi > 0, "and it crosses 12 o'clock");
  assert.equal(grit.guess, false);
  assert.ok(grit.len < 0 && grit.hi < 0, "counter-clockwise, toward its low end");
  // One scale: the steeper slope draws the longer arc, and the widest
  // interval reaches the end of the travel and no further.
  assert.ok(Math.abs(bright.len) > Math.abs(grit.len));
  // Bright's 0.42 + 0.1 is the widest reach here.
  assert.ok(Math.abs(bright.hi - LEAN_HALF) < 1e-9, `the widest reach ends at the stop (${bright.hi})`);
  for (const m of marks.filter(Boolean)) assert.ok(m.lo >= -LEAN_HALF && m.hi <= LEAN_HALF);
  // Another half-travel is the same marks scaled to it.
  const wide = leanMarks(rows, 270);
  assert.ok(Math.abs(wide[0].len - 2 * bright.len) < 1e-9);
});

test("lean: before the first fit there is nothing to mark", () => {
  assert.deepEqual(leanMarks([null, null]), [null, null]);
  assert.deepEqual(leanMarks([]), []);
});

// ---------- TASTE's map and LEARNING ----------

test("glow: the bank's number, and a halo that grows with it", () => {
  assert.equal(liking(0), 0.5);
  assert.ok(Math.abs(liking(1) - 0.7311) < 1e-4);
  assert.equal(liking(undefined), 0.5, "no rating is an even guess");
  const lo = haloOf(0.2, 24), mid = haloOf(0.5, 24), hi = haloOf(0.98, 24);
  assert.ok(lo.r < mid.r && mid.r < hi.r, "liked more is wider");
  assert.ok(lo.a0 < mid.a0 && mid.a0 < hi.a0, "…and brighter");
  assert.ok(hi.r <= 24 * 1.95 + 1e-9 && lo.r >= 12, "between half the mark and about twice it");
  assert.ok(hi.a0 <= 0.45 + 1e-9, "a halo never passes 0.45: an arrow's 0.9 stands out over it");
});

test("layout: every sound keeps its order along both axes, and no two sit on each other", () => {
  // A crowded pool: most of it in a corner, as a PCA of φ often puts it.
  const pts = [];
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 40; i++) pts.push({ id: i, x: Math.pow(rnd(), 3) * 10, y: Math.pow(rnd(), 3) * 5 });
  const f = mapFrame(1100, 560, pts.length);
  const pos = mapLayout(pts, f.box, f.minD);
  assert.equal(pos.size, 40);
  // Deterministic: the same points, the same places.
  assert.deepEqual([...mapLayout(pts, f.box, f.minD)], [...pos]);
  // Inside the frame: the sides' margins and the top's partway, the
  // bottom's not at all.
  for (const q of pos.values()) {
    assert.ok(q.x >= f.box.left * 0.5 && q.x <= f.box.w - f.box.right * 0.5);
    assert.ok(q.y >= f.box.top * 0.6 && q.y <= f.box.h - f.box.bottom);
  }
  // Opened up: no two marks on top of each other.
  let closest = Infinity;
  const qs = [...pos.values()];
  for (let i = 0; i < qs.length; i++) for (let j = i + 1; j < qs.length; j++) closest = Math.min(closest, Math.hypot(qs[i].x - qs[j].x, qs[i].y - qs[j].y));
  assert.ok(closest > f.minD * 0.6, `the closest two are ${closest.toFixed(1)} px apart`);
  // Order is mostly kept: the relaxation nudges, it does not reshuffle.
  let kept = 0, pairs = 0;
  for (const a of pts) for (const b of pts) {
    if (a.x >= b.x || b.x - a.x < 1) continue;
    pairs += 1;
    if (pos.get(a.id).x < pos.get(b.id).x) kept += 1;
  }
  assert.ok(kept / pairs > 0.9, `${kept} of ${pairs} pairs keep their x order`);
});

test("direction: the engine's fit, drawn on a stretched map, and the arrow's length", () => {
  // The fit is the engine's (`liking_direction`); the page divides each axis's
  // slope by the stretch it draws that axis at.
  const g = directionOnScreen({ gx: 0.2, gy: -0.1, r2: 0.4 }, 50, 10);
  assert.ok(Math.abs(g.gx - 0.004) < 1e-12 && Math.abs(g.gy + 0.01) < 1e-12 && g.r2 === 0.4);
  assert.equal(directionOnScreen(null, 1, 1), null);
  // The arrow: longer as liking changes more across the map, never past the room.
  assert.equal(arrowLength(null, 400, 100), 0);
  assert.equal(arrowLength({ gx: 0.01, gy: 0 }, 400, 100), 100);
  assert.ok(arrowLength({ gx: 0.0002, gy: 0 }, 400, 100) < 20);
});

test("direction: it turns the shorter way", () => {
  assert.ok(Math.abs(turnBetween(0, Math.PI / 2, 0.5) - Math.PI / 4) < 1e-12);
  // From just above −π to just below π is a small turn through π, not a lap.
  const a = turnBetween(-Math.PI + 0.1, Math.PI - 0.1, 0.5);
  assert.ok(Math.abs(Math.abs(a) - Math.PI) < 1e-9);
});

test("forecasts: the chance it gave the sound you picked, and the score", () => {
  const fs = scoredForecasts([
    { p_a: 0.7, chose_a: true, random_check: false, provenance: "duel" },
    { p_a: 0.7, chose_a: false, random_check: true, provenance: "duel" },
    { p_a: 0.4, chose_a: false, random_check: false, provenance: "perform_offer" },
    { p_a: "x", chose_a: true },
  ]);
  assert.equal(fs.length, 3, "a forecast without a number is not drawn");
  assert.ok(Math.abs(fs[0].p - 0.7) < 1e-12 && fs[0].hit);
  assert.ok(Math.abs(fs[1].p - 0.3) < 1e-12 && !fs[1].hit && fs[1].check);
  assert.ok(Math.abs(fs[2].p - 0.6) < 1e-12 && fs[2].hit);
  const sc = forecastScore(fs);
  assert.equal(sc.hits, 2);
  assert.equal(sc.n, 3);
  assert.ok(Math.abs(sc.expected - (0.7 + 0.7 + 0.6) / 3) < 1e-12);
  assert.ok(Math.abs(sc.was - 2 / 3) < 1e-12);
  assert.equal(forecastScore([]), null);
  assert.deepEqual(scoredForecasts(null), []);
});

// ---------- taste over time ----------

const mapOf = (ids, dx = 0) => ({ points: ids.map((id, i) => ({ id, x: i + dx, y: i * 2 })), explained: [0.2, 0.1] });
const ratingsOf = (ids, m) => ids.map((id) => ({ id, mean: m + id / 100, std: 0.5 }));

test("history: each moment as posted, its map kept once, and read back exactly", () => {
  const h = newHistory();
  const ids = [1, 2, 3];
  const map = mapOf(ids);
  recordEntry(h, { kind: "start", n: 0, obs: 0, gen: 0, fit: false, map, ratings: ratingsOf(ids, 0) });
  recordEntry(h, { kind: "pick", n: 1, obs: 1, gen: 0, fit: true, map, ratings: ratingsOf(ids, 0.3), pick: { a: 1, b: 3 } });
  assert.equal(h.maps.length, 1, "an unchanged map is kept once");
  const v = entryView(h, 1);
  assert.equal(v.kind, "pick");
  assert.deepEqual(v.pick, { a: 1, b: 3 });
  assert.equal(v.ratings.get(2).mean, 0.32);
  assert.equal(v.map.points[2].utility, 0.33, "the map's points carry that moment's ratings");
  // A redraw that changes nothing is not a new moment; one that does is.
  recordEntry(h, { kind: "map", n: 1, obs: 1, gen: 0, fit: true, map, ratings: ratingsOf(ids, 0.3) });
  assert.equal(h.entries.length, 2);
  recordEntry(h, { kind: "gen", n: 1, obs: 1, gen: 1, fit: true, map: mapOf([1, 2, 3, 4, 5], 1), ratings: ratingsOf([1, 2, 3, 4, 5], 0.3) });
  assert.equal(h.entries.length, 3);
  assert.equal(h.entries[2].joined, 2, "a generation says how many sounds joined the map");
  // Saved and read back: the same moments.
  const back = readHistory(JSON.parse(JSON.stringify(h)));
  assert.deepEqual(entryView(back, 1), entryView(h, 1));
  // Anything this build cannot read is no history, not a broken one.
  assert.deepEqual(readHistory({ v: 99, maps: [], entries: [] }), newHistory());
  assert.deepEqual(readHistory({ v: 1, maps: [], entries: [{ m: 3, r: [] }] }), newHistory());
  // A bad moment or a bad map is dropped, and the rest read: never thrown on.
  const saved = JSON.parse(JSON.stringify(h));
  saved.entries[0].s = [{ share: "x" }];
  saved.entries.push({ kind: "pick", m: 0, r: [[1, "a", 2]] }, null, { kind: "pick", m: 0, r: [], pick: [1] });
  saved.maps.push({ points: [[1, 2]] });
  saved.entries.push({ kind: "map", m: saved.maps.length - 1, r: [] });
  const read = readHistory(saved);
  assert.equal(read.entries.length, h.entries.length - 1, "only the well-formed moments");
  assert.equal(read.maps.length, h.maps.length);
  assert.deepEqual(entryView(read, 0), entryView(h, 1));
  assert.deepEqual(readHistory(null), newHistory());
});

test("history: the styles posted after a pick join that pick's moment", () => {
  const h = newHistory();
  const ids = [1, 2];
  recordEntry(h, { kind: "pick", n: 19, obs: 19, gen: 0, fit: true, map: mapOf(ids), ratings: ratingsOf(ids, 0) });
  recordEntry(h, { kind: "pick", n: 20, obs: 20, gen: 0, fit: true, map: mapOf(ids), ratings: ratingsOf(ids, 0.1) });
  const styles = [{ share: 0.6, theta: [{ name: "a:p2", mean: 0.123456, std: 0.2 }, { name: "n_vco", mean: -0.3, std: 0.1 }] }];
  assert.equal(attachStyles(h, 19, styles), h.entries[0], "matched by the observation count");
  assert.equal(attachStyles(h, 7, styles), null, "a reply for no kept moment is dropped");
  const v = entryView(h, 0);
  assert.deepEqual(v.styles, [{ share: 0.6, theta: [{ name: "a:p2", mean: 0.1235, std: 0.2 }, { name: "n_vco", mean: -0.3, std: 0.1 }] }]);
  assert.equal(entryView(h, 1).styles, null);
  // A refit's moment keeps the refit's styles; a pick's reply for the same
  // observation count goes to the pick, never to the refit.
  recordEntry(h, { kind: "map", n: 20, obs: 20, gen: 0, fit: true, map: mapOf([1, 2], 3), ratings: ratingsOf(ids, 0.2) });
  setStyles(h, h.entries[2], styles);
  const late = [{ share: 1, theta: [{ name: "a:p2", mean: 0.5, std: 0.1 }, { name: "n_vco", mean: 0, std: 0.1 }] }];
  assert.equal(attachStyles(h, 20, late), h.entries[1]);
  assert.equal(entryView(h, 2).styles[0].theta[0].mean, 0.1235);
});

test("history: bounded to the newest moments, with the maps they use", () => {
  const h = newHistory();
  for (let i = 0; i < HISTORY_MAX + 30; i++) {
    recordEntry(h, { kind: "gen", n: i, obs: i, gen: i, fit: true, map: mapOf([1, 2], i), ratings: ratingsOf([1, 2], i) });
  }
  assert.equal(h.entries.length, HISTORY_MAX);
  assert.equal(h.entries[0].n, 30, "the oldest went first");
  assert.equal(h.dropped, 30, "and how many went is counted, so a moment looked at keeps its place");
  assert.equal(h.maps.length, HISTORY_MAX, "maps no moment uses are dropped");
  for (let i = 0; i < h.entries.length; i++) assert.equal(entryView(h, i).map.points[0].x, h.entries[i].n);
});

test("the small map stretches the pool to the panel inside its pad", () => {
  const pos = miniLayout([{ id: 1, x: 0, y: 0 }, { id: 2, x: 10, y: 5 }], 200, 100, 20);
  assert.deepEqual(pos.get(1), { x: 20, y: 20 });
  assert.deepEqual(pos.get(2), { x: 180, y: 80 });
});

const near = (a, b) => Math.abs(a - b) < 1e-12;

test("a dot's shade runs with its z, from the floor at −zmax to whole at +zmax", () => {
  // The ends and the middle: alpha 0.15 to 1, and 0.575 at z = 0; the
  // radius 1.6 px up to the middle, then up to 4.2 px.
  assert.equal(shadeOf(-2, 2).alpha, 0.15);
  assert.ok(near(shadeOf(0, 2).alpha, 0.575));
  assert.equal(shadeOf(2, 2).alpha, 1);
  assert.equal(shadeOf(-2, 2).r, 1.6);
  assert.equal(shadeOf(0, 2).r, 1.6);
  assert.ok(near(shadeOf(2, 2).r, 4.2));
  // Straight between them: halfway up is halfway between the middle and whole.
  assert.ok(near(shadeOf(1, 2).alpha, (shadeOf(0, 2).alpha + shadeOf(2, 2).alpha) / 2));
  // Never darker for more of the feature, nor smaller.
  const run = [-3, -2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2, 3].map((z) => shadeOf(z, 2));
  for (let i = 1; i < run.length; i++) {
    assert.ok(run[i].alpha >= run[i - 1].alpha, `alpha at step ${i}`);
    assert.ok(run[i].r >= run[i - 1].r, `radius at step ${i}`);
  }
  assert.ok(run.at(-1).alpha - run[0].alpha > 0.8, "the whole range, end to end");
  // Past ±zmax it holds at the end.
  assert.deepEqual(shadeOf(3, 2), shadeOf(2, 2));
  assert.deepEqual(shadeOf(-3, 2), shadeOf(-2, 2));
  // Against zmax: the same share of it is the same shade.
  assert.deepEqual(shadeOf(1, 2), shadeOf(2, 4));
  // No z is the middle; a zmax of 0 divides nothing by zero.
  assert.deepEqual(shadeOf(null, 2), shadeOf(0, 2));
  assert.deepEqual(shadeOf(undefined, 2), shadeOf(0, 2));
  assert.deepEqual(shadeOf(0, 0), shadeOf(0, 2));
});

test("the small map reads each sound's z from the column of the feature pointed at", () => {
  // As `WasmEngine::pool_features` posts it: each row's z in the order of
  // `names`, so a feature's column is its place there.
  const features = {
    names: ["amp_sustain", "grit", "n_vco"],
    rows: [{ id: 7, z: [1.5, -2, 0.25] }, { id: 9, z: [-0.5, 3, 0] }],
  };
  assert.deepEqual([...zByFeature(features, "grit")], [[7, -2], [9, 3]], "the second column for the second name");
  assert.deepEqual([...zByFeature(features, "amp_sustain")], [[7, 1.5], [9, -0.5]]);
  assert.deepEqual([...zByFeature(features, "n_vco")], [[7, 0.25], [9, 0]]);
  // And the dots are shaded by that column: grit's largest |z| is sound 9's.
  const sh = poolShades([7, 9], zByFeature(features, "grit"));
  assert.equal(sh.get(9).alpha, 1);
  assert.deepEqual(sh.get(7), shadeOf(-2, 3));
  // Nothing pointed at, or a feature the engine posted no z for: no shading
  // (and the legend keeps the arrow's).
  assert.equal(zByFeature(features, null), null);
  assert.equal(zByFeature(features, "a:p2"), null);
  assert.equal(zByFeature(null, "grit"), null);
  assert.equal(zByFeature({ rows: features.rows }, "grit"), null);
});

test("the small map shades each sound drawn against the largest |z| among them", () => {
  // The largest |z| here is 3: that sound is whole, the rest against it.
  const zOf = new Map([[1, 3], [2, -1.5], [3, 0], [4, null]]);
  const sh = poolShades(new Map([[1, {}], [2, {}], [3, {}], [4, {}], [5, {}]]).keys(), zOf);
  assert.deepEqual([...sh.keys()], [1, 2, 3, 4, 5], "every sound drawn, and only those");
  assert.equal(sh.get(1).alpha, 1);
  assert.deepEqual(sh.get(2), shadeOf(-1.5, 3));
  assert.equal(sh.get(2).v, -0.5);
  assert.deepEqual(sh.get(3), shadeOf(0, 3));
  assert.deepEqual(sh.get(4), sh.get(3), "a z posted empty is the middle");
  assert.deepEqual(sh.get(5), sh.get(3), "a sound with no z posted is the middle");
  // By size, not sign: a pool whose farthest z is below the middle puts that
  // sound at the floor, and the highest short of whole.
  const low = poolShades([1, 2], new Map([[1, -4], [2, 2]]));
  assert.equal(low.get(1).alpha, 0.15);
  assert.equal(low.get(2).v, 0.5);
  // Only the sounds drawn set the scale: a z for a sound not on the map doesn't.
  const drawn = poolShades([1], new Map([[1, 1], [9, 10]]));
  assert.equal(drawn.get(1).alpha, 1);
  assert.equal(drawn.has(9), false);
  // A feature flat across the pool: every sound at the middle.
  const flat = poolShades([1, 2], new Map([[1, 0], [2, 0]]));
  assert.deepEqual(flat.get(1), shadeOf(0, 1));
  assert.deepEqual(flat.get(2), shadeOf(0, 1));
});

test("the track keeps the sounds clear of it", () => {
  const off = mapFrame(1100, 560, 40), on = mapFrame(1100, 560, 40, { track: true });
  assert.ok(on.box.bottom > off.box.bottom);
});


// A sound under the SOUND / TASTE switch could be reached by neither a
// finger nor a mouse: a press there is the switch's (#573). The map keeps
// out of the switch's own corner and nowhere else along its top (#596).
//
// TASTE's map at six screens: its canvas (the well) and the switch's box on
// it as taste.js measures `.ts-tog` (`right`, `bottom`: its offsets from the
// map's corner plus its size), measured in Chromium and in Firefox (whose
// well is a few px shorter: listed where it differs). The switch stands
// --s3 (12 px) in; its width is its words' at --t-label, which no screen
// changes, and its height the pointer's: 44 px on a touch screen (the four
// phones and the tablet, `pointer: coarse` in both browsers), 30 with a
// mouse. On the narrow ones (under 520 px) the track's label stands over it,
// and the bar is taller (#529).
const TOUCH = { right: 165, bottom: 56 };
const MOUSE = { right: 165, bottom: 42 };
const SCREENS = [
  ["a 390 × 844 phone", 340, 596, TOUCH],
  ["a 390 × 844 phone, in Firefox", 340, 592, TOUCH],
  ["a 375 × 667 phone", 325, 404, TOUCH],
  ["a 375 × 667 phone, in Firefox", 325, 398, TOUCH],
  ["an 844 × 390 phone on its side", 698, 218, TOUCH],
  ["a 667 × 375 phone on its side", 521, 191, TOUCH],
  ["a 667 × 375 phone on its side, in Firefox", 521, 187, TOUCH],
  ["an 820 × 1180 tablet", 694, 868, TOUCH],
  ["a 1280 × 800 desktop", 854, 488, MOUSE],
  ["a 1280 × 800 desktop, in Firefox", 854, 487, MOUSE],
].map(([screen, w, h, tog]) => ({ screen, w, h, tog }));
/** Four maps too short to hold a mark below the switch's corner (under
 *  176.5 px tall at 520 px wide or more, 163 on a narrower map, whose foot is
 *  the track's bar's edge): the way down is closed, and every sound is laid
 *  out right of it. The first is the well measured in Chromium with the keys'
 *  drawer open; the second is the least height taste.js lays a map out at, on
 *  the 667 × 375 phone's width, and the fourth on a 568 × 320 phone's; the
 *  third is the tallest wide map with no way down, its foot 0.5 px short of
 *  the corner's. */
const SHORT = [
  ["an 844 × 390 phone on its side with the keys' drawer open", 698, 162, TOUCH],
  ["a map at taste.js's least height, 521 px wide", 521, 160, TOUCH],
  ["a map 1 px too short for a sound below the switch, 698 px wide", 698, 176, TOUCH],
  ["a map at taste.js's least height, 422 px wide", 422, 160, TOUCH],
].map(([screen, w, h, tog]) => ({ screen, w, h, tog }));
/** How far `q` is from the switch's box (0 inside it). */
function fromSwitch(q, tog) {
  const dx = Math.max(12 - q.x, 0, q.x - tog.right);
  const dy = Math.max(12 - q.y, 0, q.y - tog.bottom);
  return Math.hypot(dx, dy);
}
const lcg = (seed) => {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
};

/** 40 sounds: one past every other's left and top, three crowding in
 *  beside it, and six crowding the foot, so the opening up pushes marks
 *  toward the switch and the track; the rest spread as `seed` deals them. */
function edgePool(seed) {
  const rnd = lcg(seed);
  const pts = [];
  for (let i = 0; i < 40; i++) pts.push({ id: i, x: rnd() * 4, y: rnd() * 4 });
  pts[0].x = -1; pts[0].y = -1;
  for (let k = 1; k <= 3; k++) { pts[k].x = -0.9; pts[k].y = -0.9; }
  for (let k = 4; k <= 9; k++) { pts[k].x = 2; pts[k].y = 5; }
  return pts;
}
/** 40 sounds, eight of them in a row past the others' top, across the
 *  map's left half: the row runs under the switch and on past its right. */
function topRowPool(seed) {
  const rnd = lcg(seed);
  const pts = [];
  for (let i = 0; i < 40; i++) pts.push({ id: i, x: rnd() * 4, y: rnd() * 4 });
  for (let k = 0; k < 8; k++) Object.assign(pts[k], { x: k * 0.3, y: -0.5 - rnd() * 0.1 });
  return pts;
}
/** 40 sounds, most in one corner, as a PCA of φ often puts them. */
function cornerPool(seed) {
  const rnd = lcg(seed);
  const pts = [];
  for (let i = 0; i < 40; i++) pts.push({ id: i, x: Math.pow(rnd(), 3) * 10, y: Math.pow(rnd(), 3) * 5 });
  return pts;
}

test("no sound is drawn under the map's SOUND / TASTE switch or its track: every mark, its reach and the keyboard's ring, stays clear of both, at six screens, on four short maps and over many pools", () => {
  for (const { screen, w, h, tog } of [...SCREENS, ...SHORT]) {
    for (let seed = 1; seed <= 30; seed++) {
      for (const pts of [edgePool(seed), topRowPool(seed), cornerPool(seed)]) {
        const f = mapFrame(w, h, pts.length, { track: true, tog, coarse: tog === TOUCH });
        const barTop = h - mapTrackRoom(w, h, tog === TOUCH);
        for (const [id, q] of mapLayout(pts, f.box, f.minD)) {
          const d = fromSwitch(q, tog);
          assert.ok(d >= MAP_MARK_ROOM + MAP_EDGE_GAP - 1e-9, `${screen}, seed ${seed}: sound ${id} at (${q.x.toFixed(1)}, ${q.y.toFixed(1)}) is ${d.toFixed(1)} px from the switch, under ${(MAP_MARK_ROOM + MAP_EDGE_GAP).toFixed(1)}`);
          assert.ok(q.y + MAP_MARK_ROOM + MAP_EDGE_GAP <= barTop + 1e-9, `${screen}, seed ${seed}: sound ${id} at y ${q.y.toFixed(1)} is under ${(MAP_MARK_ROOM + MAP_EDGE_GAP).toFixed(1)} px from the track's bar (its top at ${barTop})`);
        }
      }
    }
  }
  // The room a mark takes: the keyboard's ring round the largest dot, its
  // 1 px line's half included, and a mark's reach inside it, at the largest
  // size a frame gives (one sound with a large map to itself).
  assert.ok(MAP_MARK_ROOM >= MAP_R_UNSURE + MAP_FOCUS_RING + 0.5);
  const largest = mapFrame(4000, 3000, 1).s0 * MAP_MARK_REACH;
  assert.ok(largest <= MAP_MARK_ROOM, `a mark's reach, ${largest.toFixed(2)} px at its largest, is past the room kept for it (${MAP_MARK_ROOM})`);
});

test("beside the switch the map's top is the sounds': a sound past every other's top sits where it did before #594, and so does a row along the top, past the switch, which the opening up may push four tenths into the top's margin", () => {
  for (const { screen, w, h, tog } of SCREENS) {
    // The margin every sound's place is laid out from, at the top: 48 px on
    // a map under 520 px wide, 56 on a wider one (#594 made it the switch's
    // foot and a mark's room below it, across the whole width).
    const top = w < 520 ? 48 : 56;
    const pts = cornerPool(5).map((p) => ({ ...p, y: p.y + 1 }));
    pts[0] = { id: 0, x: 6, y: -2 };
    const f = mapFrame(w, h, pts.length, { track: true, tog });
    assert.equal(f.box.top, top, `${screen}: the top's margin`);
    const q = mapLayout(pts, f.box, f.minD).get(0);
    assert.ok(fromSwitch(q, tog) > 0, `${screen}: the sound is beside the switch, not under it`);
    assert.ok(q.y <= top + 1e-9, `${screen}: the topmost sound, right of the switch, at y ${q.y.toFixed(1)}, below the top's margin (${top})`);
    // Alone at the top, it sits on the margin, where a map with room for two
    // rows of marks leaves it; on a shorter one (the 667 × 375 phone held
    // sideways, 39 px between the margins) the opening up lifts it into the
    // margin, never past four tenths of it.
    if (h - f.box.top - f.box.bottom >= 2 * f.minD) assert.ok(top - q.y <= 1, `${screen}: the topmost sound at y ${q.y.toFixed(1)}, not on the top's margin (${top})`);
    assert.ok(q.y >= 0.6 * top - 1e-9, `${screen}: the topmost sound at y ${q.y.toFixed(1)}, past four tenths of the top's margin`);
    // A row along the top, under the switch and past it: the ones past it
    // reach the top's margin, or open up into it.
    let highest = Infinity;
    for (let seed = 1; seed <= 10; seed++) {
      const row = topRowPool(seed);
      const g = mapFrame(w, h, row.length, { track: true, tog });
      for (const r of mapLayout(row, g.box, g.minD).values()) if (r.x > tog.right) highest = Math.min(highest, r.y);
    }
    assert.ok(highest <= top + 1e-9, `${screen}: the highest sound right of the switch is at y ${highest.toFixed(1)}, below the top's margin (${top})`);
  }
  // How far into the top's margin the opening up may push a mark: four
  // tenths of it, and no further. On the 667 × 375 phone held sideways, in
  // Firefox's canvas, the row along the top is pushed that far.
  const { screen, w, h, tog } = SCREENS[6];
  const row = topRowPool(1);
  const g = mapFrame(w, h, row.length, { track: true, tog });
  const ys = [...mapLayout(row, g.box, g.minD).values()].map((r) => r.y);
  assert.ok(Math.abs(Math.min(...ys) - 0.6 * g.box.top) < 1e-9, `${screen}: the highest mark at y ${Math.min(...ys).toFixed(2)}, not at four tenths into the top's margin (${(0.6 * g.box.top).toFixed(1)})`);
});

test("a sound the opening up would put in the switch's corner goes out of it the nearer way: below the switch, or past its right", () => {
  const { w, h, tog } = SCREENS[0];
  // Three sounds: Q at the far left, R at the far right, and P between
  // them, past both at the top. With no opening up (no iterations) each
  // sits where the axes put it, and P's x follows its own linearly.
  const three = (a) => [{ id: "P", x: a, y: 0 }, { id: "Q", x: 0, y: 1 }, { id: "R", x: 1, y: 0.5 }];
  const f = mapFrame(w, h, 3, { track: true, tog });
  const edge = tog.right + MAP_MARK_ROOM + MAP_EDGE_GAP;
  const placed = (a, iterations) => mapLayout(three(a), f.box, f.minD, iterations).get("P");
  const x0 = placed(0.25, 0).x, x1 = placed(0.75, 0).x;
  // P placed 4 px inside the corner's right edge, at the top: across is the
  // nearer way out.
  const a = 0.25 + ((edge - 4 - x0) / (x1 - x0)) * 0.5;
  const at = placed(a, 0);
  assert.ok(Math.abs(at.x - (edge - 4)) < 1e-6 && at.y < tog.bottom, "P starts inside the corner, near its right edge");
  const across = placed(a);
  assert.ok(across.x >= edge - 1e-9, `P went across, past the corner's right (${edge.toFixed(1)}): x ${across.x.toFixed(1)}`);
  assert.ok(across.y < tog.bottom, `…and kept to the top: y ${across.y.toFixed(1)}`);
  // P at the far left as well as the top, beside the switch's left end:
  // below is the nearer way out, and it keeps to the left.
  const down = mapLayout([{ id: "P", x: -1, y: 0 }, { id: "Q", x: 0, y: 1 }, { id: "R", x: 1, y: 0.5 }], f.box, f.minD).get("P");
  assert.ok(down.y >= tog.bottom + MAP_MARK_ROOM + MAP_EDGE_GAP - 1e-9, `P went down, below the switch: y ${down.y.toFixed(1)}`);
  assert.ok(down.x < tog.right, `…and kept to the left: x ${down.x.toFixed(1)}`);
  // On a map too short to hold a sound below the switch, it sits past the
  // corner's right, with every other.
  const low = mapFrame(340, 160, 3, { track: true, tog });
  const short = mapLayout([{ id: "P", x: -1, y: 0 }, { id: "Q", x: 0, y: 1 }, { id: "R", x: 1, y: 0.5 }], low.box, low.minD).get("P");
  assert.ok(fromSwitch(short, tog) >= MAP_MARK_ROOM + MAP_EDGE_GAP - 1e-9, `on a 160 px map, P at (${short.x.toFixed(1)}, ${short.y.toFixed(1)}) is out of the corner`);
  assert.ok(short.x >= low.box.corner.right - 1e-9 && short.y <= 160 - low.box.bottom + 1e-9, `on a 160 px map, P at (${short.x.toFixed(1)}, ${short.y.toFixed(1)}) went across, and kept above the foot's margin (${(160 - low.box.bottom).toFixed(1)})`);
  // A map too narrow to hold a sound right of the switch (200 px, the least
  // taste.js lays out) sends it down, though across is nearer: P at the far
  // right as well as the top.
  const thin = mapFrame(200, 400, 3, { track: true, tog });
  const narrow = mapLayout([{ id: "P", x: 1, y: 0 }, { id: "Q", x: 0, y: 1 }, { id: "R", x: 0.5, y: 0.5 }], thin.box, thin.minD).get("P");
  assert.ok(narrow.y >= thin.box.corner.bottom - 1e-9 && narrow.x <= 200 - thin.box.right * 0.5 + 1e-9, `on a 200 px map, P at (${narrow.x.toFixed(1)}, ${narrow.y.toFixed(1)}) went down, and kept inside the side's margin (${(200 - thin.box.right * 0.5).toFixed(1)})`);
});

test("a crowded map keeps every sound inside its frame: the opening up pushes none past the bottom margin, more than four tenths into the top one, or into the switch's corner", () => {
  for (const { screen, w, h, tog } of [...SCREENS, ...SHORT]) {
    // Most of the pool in one corner, the corner under the switch.
    const pts = cornerPool(13);
    for (const track of [true, false]) {
      const f = mapFrame(w, h, pts.length, { track, tog });
      for (const q of mapLayout(pts, f.box, f.minD).values()) {
        assert.ok(q.y >= f.box.top * 0.6 - 1e-9 && q.y <= f.box.foot + 1e-9, `${screen}: a mark at y ${q.y.toFixed(1)}, outside ${(f.box.top * 0.6).toFixed(1)} to ${f.box.foot.toFixed(1)}`);
        assert.ok(!(q.x < f.box.corner.right && q.y < f.box.corner.bottom), `${screen}: a mark at (${q.x.toFixed(1)}, ${q.y.toFixed(1)}) in the switch's corner`);
      }
    }
  }
});

/** The distance between the nearest two marks of a layout. */
function closestPair(pos) {
  const qs = [...pos.values()];
  let d = Infinity;
  for (let i = 0; i < qs.length; i++) for (let j = i + 1; j < qs.length; j++) d = Math.min(d, Math.hypot(qs[i].x - qs[j].x, qs[i].y - qs[j].y));
  return d;
}
// How near two marks come with the switch's corner kept clear. The opening
// up aims for `minD` and gives way where the frame has no room for it: with
// a pool crowded beside the corner, never under half of `minD` at eight of
// the canvases. On the 667 × 375 phone held sideways the frame keeps #594's
// foot (its 96 px margin), and the strip below the switch's corner (14.5 px
// tall in Chromium's canvas, 10.5 in Firefox's) holds no row of marks
// (`minD` 26.25): a pool crowded at the top left puts two marks almost on
// one another there, 0.2 px apart at worst. That screen's floors are what
// it measures, by pool, while whether the foot gives that room back is the
// maintainer's to decide (#596). On the four short maps the strip is gone and
// the pool shares a band 30 to 49 px tall right of the switch: their floors
// are what they measure too, just under the closest pair of 30 pools. With
// the corner's sounds each sent across to its right edge, two sat on the
// same point in every edge pool of the first two maps. (Two on one point
// are parted by MAP_APART, below.)
const SIDEWAYS_FLOOR = { edge: 10, top: 9.5, corner: 0.1 };
const TIGHT = {
  "a 667 × 375 phone on its side": SIDEWAYS_FLOOR,
  "a 667 × 375 phone on its side, in Firefox": SIDEWAYS_FLOOR,
  [SHORT[0].screen]: { edge: 7.5, top: 12, corner: 5.5 },
  [SHORT[1].screen]: { edge: 2.5, top: 8, corner: 2 },
  [SHORT[2].screen]: { edge: 12, top: 21, corner: 12 },
  [SHORT[3].screen]: { edge: 2.4, top: 10.5, corner: 5 },
};
const POOLS = [["edge", edgePool], ["top", topRowPool], ["corner", cornerPool]];
test("the opening up keeps the sounds apart with the switch's corner kept clear: never under half of minD, but on a phone held sideways, where a crowd can sit close, and never on one another where the map is too short for a sound below the switch", () => {
  for (const { screen, w, h, tog } of [...SCREENS, ...SHORT]) {
    for (const [name, pool] of POOLS) {
      for (let seed = 1; seed <= 30; seed++) {
        const pts = pool(seed);
        const f = mapFrame(w, h, pts.length, { track: true, tog });
        const floor = TIGHT[screen] ? TIGHT[screen][name] : f.minD / 2;
        const d = closestPair(mapLayout(pts, f.box, f.minD));
        assert.ok(d >= floor, `${screen}, the ${name} pool of seed ${seed}: two marks ${d.toFixed(1)} px apart, under ${floor.toFixed(1)}`);
      }
    }
  }
});

/** Whether some whole px of the map opens sound `id`, as taste.js's `hit`
 *  finds one for a mouse: the nearest within a mark's reach, the first of
 *  two as near, where the press is the map's (off the switch and above the
 *  track). A finger's reach is longer (26 px), so what a mouse finds, a
 *  finger does. */
function canBeHit(id, pos, reach, { w, h, tog }) {
  const at = pos.get(id);
  for (let y = Math.max(0, Math.ceil(at.y - reach)); y <= at.y + reach && y < h - MAP_TRACK_ROOM; y++) {
    for (let x = Math.max(0, Math.ceil(at.x - reach)); x <= at.x + reach && x < w; x++) {
      if (x >= 12 && x <= tog.right && y >= 12 && y <= tog.bottom) continue;
      let best = null, bd = reach;
      for (const [k, q] of pos) {
        const d = Math.hypot(q.x - x, q.y - y);
        if (d < bd) { bd = d; best = k; }
      }
      if (best === id) return true;
    }
  }
  return false;
}
test("every sound can be hit on a map too short for one below the switch: each has a place where a press opens it and no other", () => {
  for (const map of SHORT) {
    for (const [name, pool] of POOLS) {
      for (let seed = 1; seed <= 30; seed++) {
        const pts = pool(seed);
        const f = mapFrame(map.w, map.h, pts.length, { track: true, tog: map.tog });
        assert.ok(f.box.corner.bottom > f.box.foot, `${map.screen}: there is no way down out of the switch's corner`);
        const pos = mapLayout(pts, f.box, f.minD);
        const lost = pts.map((p) => p.id).filter((id) => !canBeHit(id, pos, f.s0 * MAP_MARK_REACH, map));
        assert.deepEqual(lost, [], `${map.screen}, the ${name} pool of seed ${seed}: no press opens ${lost.length} of its sounds`);
      }
    }
  }
});

// Where a crowd has no room to be spread, two sounds came out on the very
// same point, and the upper was all a press could open: of 600 pools of 40,
// 14 had one on a map 422 × 160 and 5 on one 521 × 160 as main laid them
// out, and 8 on one 270 × 180 in the narrow bar's frame. Each now stands
// MAP_APART off every other, across or up and down, so a whole px is
// nearest to it.
test("no two sounds are left on one point, however small the map and crowded the pool: each can be hit", () => {
  for (const [w, h] of [[270, 180], [270, 216], [422, 160], [494, 176], [521, 160], [521, 191]]) {
    const map = { w, h, tog: TOUCH };
    for (const [name, pool] of POOLS) {
      for (let seed = 1; seed <= 60; seed++) {
        const pts = pool(seed);
        const f = mapFrame(w, h, pts.length, { track: true, tog: TOUCH });
        const pos = mapLayout(pts, f.box, f.minD);
        const at = [...pos.values()];
        at.forEach((a, i) => at.slice(0, i).forEach((b) => {
          const apart = Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
          assert.ok(apart >= MAP_APART, `${w} × ${h}, the ${name} pool of seed ${seed}: two marks ${apart.toFixed(2)} px apart`);
        }));
        for (const q of at) assert.ok(q.x <= w - f.box.right * 0.5 && q.x >= f.box.left * 0.5, `${w} × ${h}, the ${name} pool of seed ${seed}: a mark parted off the map, at ${q.x.toFixed(1)}`);
        if (closestPair(pos) >= 4) continue; // room for a press between every two
        const lost = pts.map((p) => p.id).filter((id) => !canBeHit(id, pos, f.s0 * MAP_MARK_REACH, map));
        assert.deepEqual(lost, [], `${w} × ${h}, the ${name} pool of seed ${seed}: no press opens ${lost.length} of its sounds`);
      }
    }
  }
});

// On a narrow map (under 520 px) that is tall enough (MAP_TRACK_OVER_MIN_H)
// the track's label stands over the track, and the bar is 65 px tall under
// a finger, 57 with a mouse (#529); a shorter one keeps the label beside
// the track, its bar 46 px tall, as a wider map does. The layout spreads
// the sounds to the bottom margin a narrow map has always kept with the
// track (78 px), and stops each at the bar's own top edge, a mark's room
// (the keyboard's ring) and MAP_EDGE_GAP above it: no sound under the bar
// or its label, and the room above the bar the sounds'.
// TASTE's map's canvas as measured in Chromium: a 390 × 844 phone's
// (340 × 596), a 375 × 667 phone's (325 × 404), a 360 × 640 phone's
// (310 × 377, and 310 × 252 with the keys' drawer open) and a 320 × 568
// one's (270 × 284), with touch; a 480 × 800 window's with a mouse
// (430 × 552); and, too short for the label over the track, a 640 × 360
// phone's on its side (494 × 176, the phone on its side whose map is under
// 520 px: a 667 × 375 one's is 521 px wide, an 844 × 390 one's 698) and the
// 320 × 568 phone's with the keys' drawer open (270 × 180). Each with the
// switch's box as that pointer draws it.
const NARROW_MAPS = [
  ["a 390 × 844 phone", 340, 596, true, 65],
  ["a 375 × 667 phone", 325, 404, true, 65],
  ["a 360 × 640 phone", 310, 377, true, 65],
  ["a 360 × 640 phone with the keys' drawer open", 310, 252, true, 65],
  ["a 320 × 568 phone", 270, 284, true, 65],
  ["a 480 × 800 window with a mouse", 430, 552, false, 57],
  ["a 640 × 360 phone on its side", 494, 176, true, 46],
  ["a 320 × 568 phone with the keys' drawer open", 270, 180, true, 46],
].map(([screen, w, h, coarse, bar]) => ({ screen, w, h, coarse, bar, tog: coarse ? TOUCH : MOUSE }));
/** The bar's top edge on the map, in px from its top, as style.css draws
 *  it and as measured on those screens: 12 px in from the foot, `bar` tall. */
const narrowBarTop = ({ h, bar }) => h - 12 - bar;
/** 40 sounds spread as `seed` deals them, with twelve more crowding in
 *  past their foot when `crowd`, so the opening up pushes marks toward the
 *  bar. */
function narrowPool(seed, crowd) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const pts = [];
  for (let i = 0; i < 40; i++) pts.push({ id: i, x: rnd() * 4, y: rnd() * 4 });
  if (crowd) for (let k = 0; k < 12; k++) pts.push({ id: 40 + k, x: 1 + k * 0.15, y: 4.6 + rnd() * 0.2 });
  return pts;
}
/** `n` sounds spread as `seed` deals them. */
function spreadPool(seed, n) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  return Array.from({ length: n }, (_, i) => ({ id: i, x: rnd() * 4, y: rnd() * 4 }));
}

test("on a narrow map no sound is drawn under the track's bar or its label: every mark, its reach and the keyboard's ring, stays clear of the bar's top edge, under a finger and with a mouse", async (t) => {
  for (const sc of NARROW_MAPS) {
    await t.test(sc.screen, () => {
      const barTop = narrowBarTop(sc);
      assert.equal(sc.h - mapTrackRoom(sc.w, sc.h, sc.coarse), barTop, "the bar's top as the frame has it");
      for (let seed = 1; seed <= 30; seed++) {
        for (const pts of [narrowPool(seed, false), narrowPool(seed, true), edgePool(seed), spreadPool(seed, 8)]) {
          const f = mapFrame(sc.w, sc.h, pts.length, { track: true, tog: sc.tog, coarse: sc.coarse });
          for (const [id, q] of mapLayout(pts, f.box, f.minD)) {
            assert.ok(q.y + MAP_MARK_ROOM + MAP_EDGE_GAP <= barTop + 1e-9, `seed ${seed}: sound ${id} at y ${q.y.toFixed(1)} reaches ${(q.y + MAP_MARK_ROOM).toFixed(1)}, past ${(barTop - MAP_EDGE_GAP).toFixed(1)} (the bar's top at ${barTop})`);
          }
        }
      }
    });
  }
  assert.equal(MAP_TRACK_ROOM_NARROW_MOUSE, 12 + 57);
});

test("on a narrow map the room above the track's bar is the sounds': the lowest sits a mark's room and the gap above the bar, and they are spread to a 78 px margin", async (t) => {
  for (const sc of NARROW_MAPS) {
    await t.test(sc.screen, () => {
      const barTop = narrowBarTop(sc);
      for (let seed = 1; seed <= 10; seed++) {
        const pts = narrowPool(seed, false);
        const f = mapFrame(sc.w, sc.h, pts.length, { track: true, tog: sc.tog, coarse: sc.coarse });
        const lowest = Math.max(...[...mapLayout(pts, f.box, f.minD).values()].map((q) => q.y));
        // Nothing between the lowest mark's room and the bar but the gap:
        // the room above the bar is used, not kept as a band.
        const left = barTop - (lowest + MAP_MARK_ROOM);
        assert.ok(left <= MAP_EDGE_GAP + 0.5, `seed ${seed}: the lowest sound's mark ends ${left.toFixed(1)} px above the bar's top, not ${MAP_EDGE_GAP}`);
        assert.equal(f.box.bottom, 78, "the bottom margin the sounds are spread to");
      }
    });
  }
});

// The two-row bar is 19 px taller than the one-row bar under a finger. On a
// 640 × 360 phone on its side (a map 494 × 176) it would stop the sounds
// 6 px above the foot of the switch's corner: no sound a place below the
// switch, and all of them in what is left to its right. A map
// MAP_TRACK_OVER_MIN_H tall or more leaves them at least a mark's spacing
// up and down below the switch, however many there are and however wide the
// map; a shorter one keeps the label beside the track, and the sounds the
// one-row bar's room.
test("a narrow map stands its track's label over the track only where it is tall enough: the two-row bar always leaves the sounds a mark's spacing up and down below the switch", async (t) => {
  const widths = [200, 270, 310, 340, 430, 494, 519];
  await t.test("tall enough: the two-row bar, and a mark's spacing between the switch's corner and the foot, from 1 sound to 60", () => {
    for (const w of widths) {
      for (const h of [MAP_TRACK_OVER_MIN_H, MAP_TRACK_OVER_MIN_H + 1, 252, 284, 377]) {
        for (const coarse of [true, false]) {
          assert.equal(mapTrackRoom(w, h, coarse), coarse ? MAP_TRACK_ROOM_NARROW : MAP_TRACK_ROOM_NARROW_MOUSE, `${w}×${h}: the two-row bar`);
          for (let n = 1; n <= 60; n++) {
            const f = mapFrame(w, h, n, { track: true, tog: coarse ? TOUCH : MOUSE, coarse });
            assert.ok(f.box.foot - f.box.corner.bottom >= f.minD - 1e-9, `${w}×${h}, ${n} sounds: ${(f.box.foot - f.box.corner.bottom).toFixed(2)} px between the switch's corner and the foot, under a mark's spacing (${f.minD.toFixed(1)})`);
          }
        }
      }
    }
  });
  await t.test("shorter: the label beside the track, its bar 46 px, as on a wider map", () => {
    for (const w of widths) {
      for (const h of [MAP_TRACK_OVER_MIN_H - 1, 180, 176, 160]) {
        for (const coarse of [true, false]) assert.equal(mapTrackRoom(w, h, coarse), MAP_TRACK_ROOM, `${w}×${h}`);
      }
    }
    for (const coarse of [true, false]) assert.equal(mapTrackRoom(520, 596, coarse), MAP_TRACK_ROOM, "a wide map");
  });
  await t.test("a 640 × 360 phone on its side and a 320 × 568 phone with its keys' drawer open: the sounds have a place below the switch, which the two-row bar would take on the first", () => {
    for (const [w, h, least] of [[494, 176, 13], [270, 180, 17]]) {
      for (let n = 1; n <= 40; n++) {
        const { box } = mapFrame(w, h, n, { track: true, tog: TOUCH });
        assert.ok(box.foot - box.corner.bottom >= least, `${w}×${h}, ${n} sounds: ${(box.foot - box.corner.bottom).toFixed(2)} px between the switch's corner and the foot`);
      }
    }
    assert.ok(176 - MAP_TRACK_ROOM_NARROW - MAP_EDGE_GAP - MAP_MARK_ROOM < TOUCH.bottom + MAP_MARK_ROOM + MAP_EDGE_GAP, "the two-row bar on a map 176 px tall");
  });
});

test("a map 520 px wide or more keeps the track's room as before: its 46 px bar a mark's room and the gap under the bottom margin", () => {
  for (const [w, h] of [[698, 218], [521, 191], [1100, 560], [1014, 588]]) {
    for (const coarse of [true, false]) {
      const f = mapFrame(w, h, 40, { track: true, coarse });
      assert.equal(f.box.bottom, 96);
      assert.equal(f.box.foot, h - 96, `${w}×${h}: no lower than the bottom margin`);
      assert.ok(f.box.foot + MAP_MARK_ROOM + MAP_EDGE_GAP <= h - 12 - 46, `${w}×${h}: the bar's top under it`);
    }
  }
});
