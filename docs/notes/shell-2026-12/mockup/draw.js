// A sound as two lines: energy by pitch and loudness over time, on one scale for every sound (ADR-027's measure, as its specimen made it).
import { createLiveMeter, bandEdgesHz } from "./meter.js";
export const FL = -60, SR = 44100, ZERO_BAND = 0, R = 400; const N = 2048, HOP = 1024, mt = createLiveMeter(), e = bandEdgesHz(), c = e.slice(0, 40).map((v, k) => Math.sqrt(v * e[k + 1]));
const edge = (k) => 35 * R ** (k / 40), BIN = SR / N; export const STEPS = [];
for (let j = 2; j <= 6; j++) STEPS.push({ lo: Math.max(35, (j - .5) * BIN), hi: j === 6 ? edge(9) : (j + .5) * BIN, b: [...Array(9).keys()].filter((k) => Math.round(edge(k + .5) / BIN) === j) });
for (let k = 9; k < 40; k++) STEPS.push({ lo: edge(k), hi: edge(k + 1), b: [k] });
/** Raw levels in dB: `bands` (40, over the whole sample) and `lev` (each 10 ms). */
export function measureRaw(x) {
  const all = new Float64Array(40); let n = 0;
  for (let s = 0; s + N <= x.length; s += HOP) { const m = mt.measure(x.subarray(s, s + N), SR); n++; if (Number.isFinite(m.peak)) for (let b = 0; b < 40; b++) all[b] += 10 ** ((m.db[b] + m.peak) / 10) * c[b]; }
  const W = 441, lev = []; for (let t = 0; t < Math.min(505, Math.floor(x.length / W)); t++) { let s = 0; for (let j = 0; j < W; j++) s += x[t * W + j] ** 2; lev.push(10 * Math.log10(s / W + 1e-12)); }
  return { bands: [...all].map((v) => 10 * Math.log10(v / n + 1e-15)), lev };
}
const steps = (a) => STEPS.map((s) => s.b.length === 1 ? a[s.b[0]] : Math.max(FL, 10 * Math.log10(s.b.reduce((t, k) => t + 10 ** (a[k] / 10), 0) / s.b.length)));
/** The two lines of one sample, on the scale every sound shares (0 is the loudest any preset reaches; the offsets are the specimen's). */
export function measure(x) { const r = measureRaw(x), q = (v) => Math.max(FL, Math.min(0, Math.round(v * 4) / 4)); return { bands: steps(r.bands.map((v) => q(v - 66.6))), lev: r.lev.map((v) => q(v + 4.46)) }; }
const X = (f, w) => Math.log(f / 35) / Math.log(R) * w;
/** The pitch line as a path, `w` by `h`; it stops where the measurement does. */
export const pitchPath = (v, w, h) => { let p = "", up = false; const Y = (d) => (h * -d / 60).toFixed(1); v.forEach((d, k) => { const a = X(STEPS[k].lo, w).toFixed(1), b = X(STEPS[k].hi, w).toFixed(1); if (d <= FL) { if (up) p += `V${h}`; up = false; } else { p += up ? `V${Y(d)}H${b}` : `M${a},${k ? h : Y(d)}V${Y(d)}H${b}`; up = true; } }); return p; };
/** Where `u` is louder than `v`, as filled steps. */
export const overPath = (u, v, w, h) => u.map((d, k) => d > v[k] ? `M${X(STEPS[k].lo, w).toFixed(1)},${(h * -d / 60).toFixed(1)}H${X(STEPS[k].hi, w).toFixed(1)}V${(h * -v[k] / 60).toFixed(1)}H${X(STEPS[k].lo, w).toFixed(1)}Z` : "").join("");
/** Loudness over the five-second sample. */
export const levPath = (v, w, h, every = 1) => { let p = "", up = false; for (let i = 0; i < v.length; i += every) { const d = v[i]; if (d <= FL) { up = false; continue; } p += `${up ? "L" : "M"}${(i / 505 * w).toFixed(1)},${(h * -d / 60).toFixed(1)}`; up = true; } return p; };
/** One sound, or two laid over each other: pitch above, loudness below. */
export function lines(a, b, { w = 280, h1 = 64, h2 = 30, live = "" } = {}) {
  a = a.draw; b = b && b.draw;
  const g = 9, both = b ? `<path class="fa" d="${overPath(a.bands, b.bands, w, h1)}"/><path class="fb" d="${overPath(b.bands, a.bands, w, h1)}"/><path class="lb" d="${pitchPath(b.bands, w, h1)}"/>` : "";
  return `<svg viewBox="0 -2 ${w} ${h1 + g + h2 + 4}" preserveAspectRatio="none" aria-hidden="true">${both}${live ? ["w", ""].map((c) => `<path class="glow ${c} g${live}" d="${pitchPath((live === "b" ? b : a).bands, w, h1)}"/>`).join("") : ""}<path class="la" d="${pitchPath(a.bands, w, h1)}"/><g transform="translate(0 ${h1 + g})">${b ? `<path class="lb" d="${levPath(b.lev, w, h2, 3)}"/>` : ""}<path class="la" d="${levPath(a.lev, w, h2, 3)}"/></g></svg>`;
}
