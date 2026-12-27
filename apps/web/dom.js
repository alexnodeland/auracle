// The page: an element by its id, one made, text made safe for a template, an
// SVG element made, and the focus a press takes. A helper (ADR-030): it keeps
// no state of the app's. Asked for under the build's stamp, as ink.js is.
// Unit-tested (tests/dom.test.mjs).

export const $ = (id) => document.getElementById(id);
export const SVG_NS = "http://www.w3.org/2000/svg";
export const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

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

// Focus taken by a press (a dial's, the XY pad's), so the keys go to it
// while it is held: a pointer's, never the keyboard's, so it draws no
// ring. The press's own default is prevented (no text selected, no
// scroll), so the browser does not focus it, and a focus a script gives
// is shown as the keyboard's once a key has been pressed anywhere (any key
// in Chromium, Tab in Firefox): the ring came up under the mouse.
// `focusVisible: false` says it is not; a control the keyboard had already
// focused is let go first, so its ring goes for the drag too. The ring
// stays `:focus-visible`'s, for Tab and the arrows.
export function pointerFocus(node) {
  if (document.activeElement === node) node.blur();
  node.focus({ preventScroll: true, focusVisible: false });
}

// The keyboard, on a panel that has just come up: on its first setting, or,
// on a touch screen, on the panel itself, since iOS opens a list that is given
// the keyboard, over the panel it is in.
export function focusPanel(panel, first) {
  if (!matchMedia("(pointer: coarse)").matches) return first.focus();
  panel.tabIndex = -1;
  pointerFocus(panel);
}
