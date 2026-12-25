// The page: an element by its id, text made safe for a template, an SVG
// element made. A helper (ADR-030): it keeps no state of the app's. Asked for
// under the build's stamp, as ink.js is. Unit-tested (tests/dom.test.mjs).

export const $ = (id) => document.getElementById(id);
export const SVG_NS = "http://www.w3.org/2000/svg";

// Names are the one thing on this surface the user (or a *file*) writes, and
// every list on the surface is built by interpolating them into `innerHTML`.
// Raw, that executed: renaming a patch to `<img src=x onerror=…>` ran the
// handler, and because the name persists in `BankEntry.name` it came back on
// every reload. The sink is also fed by imported patch JSON — the app's share
// format — so opening a patch someone sent you was script execution in your
// session, with your whole taste log in reach.
//
// Prefer `textContent` wherever the node allows it. `esc` is for the templates
// that cannot be rewritten that way, and covers `"` and `'` because two of
// them interpolate into *attributes* (the style chip's value/placeholder).
const HTML_ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
}

export function svgEl(tag, attrs, cls) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, v);
  if (cls) el.setAttribute("class", cls);
  return el;
}
