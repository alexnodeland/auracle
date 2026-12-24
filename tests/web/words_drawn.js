// The words on the screen, as drawn: which are drawn through each other, and
// which something else lies over. For the specs that hold a level's words
// clear (words_clear.spec.js). Not a spec: `playwright.config.js` matches
// `*.spec.js` only.
//
// A word's place is its line's own box (a Range's rects, one per line, an
// SVG name's too), cut to what its scrolling and clipping parents show; what
// is on top of it is what the browser would hit there
// (`elementsFromPoint`), so the page's own stacking decides, never a
// z-index read off the styles.
const { expect } = require("@playwright/test");

/** Run in the page: `{ said, lines, names, well }`.
 *
 *  `said` is what is wrong, one line of text each, sorted:
 *  - `THROUGH a "…" x b "…"`: two texts over the same place with no ground
 *    between them that hides the one under.
 *  - `COVERED a "…" by b`: a text with something painted over it.
 *  `lines` is how many lines of text were read, `names` how many modules'
 *  names stand whole in PATCH's well, and `well` that well's height in px,
 *  so that a screen with nothing on it is not a screen with nothing wrong.
 *
 *  `except`: selectors whose words, and what they lie over, are left out.
 *  `panned`: the player has moved the rack, so a module may lie under what
 *  stands over it (never showing through). */
const READ = ({ except = [], panned = false }) => {
  // The page's own arrivals are waited out: nothing here is mid-fade.
  const ending = (a) => a.playState === "running" && a.effect && a.effect.getComputedTiming().endTime !== Infinity;
  if (document.getAnimations().some(ending)) return null;
  // Every element answers a hit, or what floats with `pointer-events: none`
  // would never be seen on top. Put back before this returns.
  const all = document.createElement("style");
  all.textContent = "*, *::before, *::after { pointer-events: auto !important; }";
  document.head.append(all);
  try {
    const left = (e) => except.some((q) => e.closest(q));
    /** The least opaque colour a computed background names, 0 to 1. */
    const alphas = (css) => (css.match(/rgba?\([^)]*\)|color\([^)]*\)|transparent/g) || []).map((c) => {
      if (c === "transparent") return 0;
      const slash = c.match(/\/\s*([\d.]+)(%?)\s*\)$/);
      if (slash) return parseFloat(slash[1]) / (slash[2] ? 100 : 1);
      const p = c.slice(c.indexOf("(") + 1, -1).split(/[\s,]+/).filter(Boolean);
      return c.startsWith("rgb") && p.length > 3 ? parseFloat(p[3]) : 1;
    });
    const fades = new Map();
    const opacity = (e) => {
      if (!e) return 1;
      if (!fades.has(e)) fades.set(e, parseFloat(getComputedStyle(e).opacity) * opacity(e.parentElement));
      return fades.get(e);
    };
    /** How much of what is under it an element's own ground hides, 0 to 1:
     *  its background, a shape's fill, a picture. */
    const ground = (e) => {
      const cs = getComputedStyle(e);
      if (/^(IMG|CANVAS|VIDEO)$/.test(e.tagName)) return 0.5 * opacity(e);
      if (e.ownerSVGElement) {
        if (!/^(rect|circle|ellipse|path|polygon)$/.test(e.tagName) || cs.fill === "none") return 0;
        const fill = cs.fill.startsWith("url(") ? 1 : Math.min(1, ...alphas(cs.fill));
        return fill * parseFloat(cs.fillOpacity) * opacity(e);
      }
      const image = cs.backgroundImage.includes("gradient") ? Math.min(1, ...alphas(cs.backgroundImage)) : 0;
      return Math.max(alphas(cs.backgroundColor)[0] ?? 0, image) * opacity(e);
    };
    /** Everything painted at a point, the top first. Inside one drawing what
     *  comes later is painted over what comes before (SVG has no z-index), so
     *  its own order says so: WebKit lists a drawing's words twice, and here
     *  under the plate they are printed on. */
    const paintedAt = (x, y) => {
      const at = [...new Set(document.elementsFromPoint(x, y))];
      const drawings = new Map();
      for (const e of at) {
        const svg = e.ownerSVGElement;
        if (svg) drawings.set(svg, [...(drawings.get(svg) || []), e]);
      }
      for (const es of drawings.values()) es.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? 1 : -1));
      return at.map((e) => (e.ownerSVGElement ? drawings.get(e.ownerSVGElement).shift() : e));
    };
    const nameOf = (e) => {
      const at = e.closest("[id]");
      const own = e.classList.length ? `.${[...e.classList].join(".")}` : e.tagName.toLowerCase();
      return at === e ? `#${e.id}` : `${at ? `#${at.id} ` : ""}${own}`;
    };
    /** The part of `r` its parents show, or null when next to nothing is. */
    const shown = (e, r) => {
      const b = { l: Math.max(0, r.left), t: Math.max(0, r.top), r: Math.min(innerWidth, r.right), b: Math.min(innerHeight, r.bottom) };
      for (let a = e.parentElement; a; a = a.parentElement) {
        const cs = getComputedStyle(a);
        if (cs.overflowX !== "visible" || cs.overflowY !== "visible") {
          const q = a.getBoundingClientRect();
          b.l = Math.max(b.l, q.left); b.t = Math.max(b.t, q.top); b.r = Math.min(b.r, q.right); b.b = Math.min(b.b, q.bottom);
        }
        if (cs.position === "fixed") break;
      }
      return b.r - b.l > 2 && b.b - b.t > 3 ? b : null;
    };
    const words = [];
    const range = document.createRange();
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const e = n.parentElement;
      const text = n.textContent.trim();
      if (!text || /^(script|style|title|desc|noscript)$/i.test(e.tagName) || !e.getClientRects().length) continue;
      if (e.closest(".sr-only") || left(e) || opacity(e) < 0.08) continue;
      if (getComputedStyle(e).visibility !== "visible") continue;
      range.selectNodeContents(n);
      for (const r of range.getClientRects()) {
        const b = shown(e, r);
        // A line's box is taller than its letters: a sixth off each side.
        const trim = b && (b.b - b.t) * 0.17;
        if (b) words.push({ e, text, whole: b.r - b.l > r.width - 1 && b.b - b.t > r.height - 1, l: b.l, r: b.r, t: b.t + trim, b: b.b - trim });
      }
    }
    const quote = (w) => `${nameOf(w.e)} "${w.text.replace(/\s+/g, " ").slice(0, 40)}"`;
    const said = new Set();
    // Two texts at one place, and whether what lies between hides the lower.
    for (let i = 0; i < words.length; i++) {
      for (let j = i + 1; j < words.length; j++) {
        const [p, q] = [words[i], words[j]];
        const [x0, x1, y0, y1] = [Math.max(p.l, q.l), Math.min(p.r, q.r), Math.max(p.t, q.t), Math.min(p.b, q.b)];
        if (p.e === q.e || x1 - x0 < 2 || y1 - y0 < 2) continue;
        const at = paintedAt((x0 + x1) / 2, (y0 + y1) / 2);
        const [ip, iq] = [at.indexOf(p.e), at.indexOf(q.e)];
        // Not hit there: clipped away, or a line of it that is elsewhere.
        if (ip < 0 || iq < 0) continue;
        const [top, low] = [Math.min(ip, iq), Math.max(ip, iq)];
        const hidden = at.slice(top, low).some((e) => !e.contains(at[low]) && ground(e) >= 0.98);
        if (!hidden) said.add(`THROUGH ${[quote(p), quote(q)].sort().join(" x ")}`);
      }
    }
    // A text with something painted over it, looked for along its middle.
    for (const w of words) {
      if (panned && w.e.closest("#rack-svg")) continue;
      for (const k of [0.1, 0.3, 0.5, 0.7, 0.9]) {
        const at = paintedAt(w.l + (w.r - w.l) * k, (w.t + w.b) / 2);
        const i = at.indexOf(w.e);
        const over = at.slice(0, Math.max(0, i)).find((e) => !w.e.contains(e) && !e.contains(w.e) && !left(e) && ground(e) >= 0.4);
        if (over) said.add(`COVERED ${quote(w)} by ${nameOf(over)}`);
      }
    }
    const well = document.getElementById("rack-scroll");
    return {
      said: [...said].sort(),
      lines: words.length,
      names: words.filter((w) => w.whole && w.e.matches("#rack-svg .mod-title")).length,
      well: well ? Math.round(well.getBoundingClientRect().height) : 0,
    };
  } finally {
    all.remove();
  }
};

/** What is wrong with the words on the screen, once it stands still: no
 *  toast up, nothing arriving, and the same reading twice, a tenth of a
 *  second apart. What `READ` returns, with its options. */
async function wordsDrawn(page, options = {}) {
  await expect(page.locator("#toasts .toast"), "no toast is up").toHaveCount(0, { timeout: 20_000 });
  let last = null;
  await expect.poll(async () => {
    const now = await page.evaluate(READ, options);
    const same = now !== null && JSON.stringify(now) === JSON.stringify(last);
    last = now;
    return same;
  }, { intervals: [100], message: "the screen stood still" }).toBe(true);
  return last;
}

module.exports = { wordsDrawn };
