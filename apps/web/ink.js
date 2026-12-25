// The ink: the design tokens as a script reads them, for what the stylesheet
// can't paint (a canvas, an SVG's attributes) and for a script's own motion.
// A helper (ADR-030): it reads the page, and keeps no state of the app's.
//
// `INK` and the canvas's size are read off the stylesheet as this loads, so
// the stylesheet comes first: index.html starts main.js after it.
//
// A module that wants these asks for them as it does for any other, under the
// stamp it was loaded with (`./ink.js${new URL(import.meta.url).search}`):
// under any other address it is a second copy.

// Canvas and SVG attributes have no access to CSS custom properties, so the
// painted surfaces (scopes, taste map, lineage, the rack's defs) read the token
// layer through `tok`, once per name. Every colour comes from
// www/brand/tokens.json by way of style.css, or the painted surfaces drift
// away from the styled ones every time the palette moves; `make dev-check`
// fails on a colour written here.
const TOKENS = new Map();
export function tok(name) {
  let v = TOKENS.get(name);
  if (v === undefined) {
    v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    if (v) TOKENS.set(name, v);
  }
  return v;
}
export const INK = {
  silk: tok("--silk"),
  silkDim: tok("--silk-dim"),
  green: tok("--phos-a"),
  greenDim: tok("--phos-a-dim"),
  amber: tok("--phos-b"),
  amberDim: tok("--phos-b-dim"),
  amberDeep: tok("--phos-b-deep"),
};
// Canvas text is set at the canvas floor, `--t-canvas` (12 px; TA20 found the
// 10 px it had too small), in the mono family, scaled by the pixel ratio. A
// canvas cannot read a custom property, and `make dev-check` counts a size
// written into a `.font` string here.
const CANVAS_PX = parseFloat(tok("--t-canvas"));
export const canvasFont = (dpr) => `${CANVAS_PX * dpr}px ${tok("--font-mono")}`;
// A motion token's length in ms (`--d-press`, `--d-state`, `--d-move`,
// `--d-zoom`), read when a motion starts rather than once: the reduced-motion
// rule sets them to 0, and the setting can change with the app open. A
// script's tween takes its length here, so it keeps the same four speeds, and
// the same rule, as a CSS transition; `make dev-check` counts an animation's
// literal `duration:`.
export const motionMs = (name) => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 0;
// Two phosphors and silk, and nothing else: every other colour the canvases
// and the inline styles use is made *from* these tokens, so no third hue can
// creep in as a literal and the whole instrument moves when the palette does.
const inkRgb = (hex) => {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(hex).trim());
  return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : null;
};
// A token at an opacity (`inkAlpha(INK.amber, 0.05)`), for washes and trails.
export function inkAlpha(hex, a) {
  const c = inkRgb(hex);
  return c ? `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})` : hex;
}
// A token `t` of the way toward another, as hex: shades between two inks.
export function inkMix(a, b, t) {
  const x = inkRgb(a);
  const y = inkRgb(b);
  if (!x || !y) return a;
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
}
// A token as [hue°, saturation %, lightness %], for ramps that turn around it.
export function inkHsl(hex) {
  const c = inkRgb(hex) || [0, 0, 0];
  const [r, g, b] = c.map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return [0, 0, l * 100];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s * 100, l * 100];
}
