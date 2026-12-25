// A phone's levels are app views (#134): each fits its screen, what it is
// for is on that screen, everything pressed is a finger's size, and no label
// is stood one word to a line.
//
// What this claims, on a phone held upright (360 × 640; 375 × 667, an
// iPhone SE; 390 × 664, an iPhone 13 in Safari with its bars; 390 × 844;
// 430 × 932) and on its side (844 × 390), with touch, with the keys'
// drawer closed and open:
//
// - At every level the page scrolls neither way, the level does not run
//   past its screen, and nothing in it scrolls (an element that scrolls and
//   has more than it shows): the screen stands still, as an app's does. A
//   list scrolls, as a phone's own do, and is the one exception, named in
//   LISTS (the bank's, the catalog's, the rows under the hood, what
//   LEARNING weighs). A list is as long as what it lists, so its box counts
//   as filled for the band below (UNDER THE HOOD lists up to ten knobs, by
//   the sound: a short list ends where its rows do, and the pane keeps its
//   size, or the tabs above it would move when a measurement lands).
// - What the level is for is on the screen without a scroll, above the bar
//   along the bottom: PERFORM's controls (every one of them clear of a toast;
//   the first in sight), EVOLVE's PLAY and PICK for
//   both sounds, PATCH's ⚡ and ADD, TASTE's map, LEARNING's map.
// - Every button, field and tab a finger can reach there (not covered by
//   anything, on the screen) is at least 44 × 44 px; the same with the bank's
//   sheet and the keys' drawer open. What is drawn on the rack at its zoom
//   is not counted (its sockets, and the ▶ on the face at OUT): a tapped
//   module opens its sheet, whose settings are (patch_touch.spec.js), and
//   the sound in hand plays from the header's ▶.
// - No label with two or more words is set one word to a line, and a label
//   or a line of status (three to twelve words) is on one line or on two of
//   a length (the shorter at least 60% of the longer), never a word or two
//   left alone; each stop's name in the bar along the bottom is whole, and
//   the header holds what it shows. One control says a reading under its
//   name: KEYS ⋯ on a phone on its side, the arp's ("arp 1/8" over "120").
//   At 844 × 390, ARP on and the keys up, every level fits with it so: its
//   name on one line, and each line of the reading.
// - The one label set as a list: a PERFORM control's caption, which names
//   the knobs it turns. It is one line or two, and two break where the list
//   does, between its two knobs (*decay ·* over *chorus rate +2*) or
//   between a knob's module and its own name (*filter* over *resonance
//   +1*), so a short word may have a line there; never a third line, never
//   a knob's name split. Which knobs a control turns is the sound's, so a
//   test of its own gives the six the longest and most uneven captions a
//   sound can have, at 360 × 640, 390 × 664, 430 × 932 and 312 × 675 (a
//   390 px phone with its text at 125%), each character as wide as the
//   widest renderer sets it (CI's Linux: 7 px at 11, where macOS sets 6.6);
//   and at 844 × 390 with the keys up, where none of those captions is
//   drawn, leaves no dead band in their place.
// - The keys' drawer's controls (the octave, the volume, REC, KEYS ⋯) are
//   one row over the keybed at each size; the header's controls share one
//   centre line (±1 px) on a phone, none overlaps another, its two sides' margins
//   match and each square button's glyph is in its middle (±1 px); and no level leaves a
//   band over 48 px tall with nothing in it (the guide pill counts), and
//   no text in a level is cut with an ellipsis; EVOLVE's card holds its
//   corner's two buttons, neither past its edge.
//
// - The same of PERFORM's other pane, under the hood, every value whole,
//   judged on Glass Pad as soon as its rows are drawn (it has rows on
//   every seed, from its shipped wiring at once, where the session's own
//   sound may reach no knob and an empty hood checks no row); of the well
//   in XY; and of LEARNING's other two panes (what it weighs, its
//   forecasts).
// - PATCH at 390 × 844: the face at OUT's ▶ (brought into the well past its
//   right edge, where the patch's fit leaves it, #519) answers a finger 21 px
//   from its middle each way, and goes while sockets are lit. A tap on bare panel
//   beside a lit socket (12 to 18 px, every other lit one over 1.6 times as
//   far: reach.js, whose unit tests hold the rule, the ambiguous point and
//   the drop's shorter reach) places the module in hand there, opening no
//   module's sheet, and a tap elsewhere straight after is that control's; a
//   finger held there opens no module's menu; and a cable being placed
//   (the right edge pressed once, to have a lit socket clear of it)
//   reaches a lit socket the same way, past the rack's pan.
// - A touch tablet (768 × 1024, 1024 × 768): UNDER THE HOOD's rows, on
//   Glass Pad, are 44 px, each on the screen or in the hood's own scroll,
//   and the hood shows its heading and at least two of them.
// - Nothing in a level is out of reach: every control in it is on the
//   screen, or inside something that scrolls to it.
// - On a smaller phone (568 × 320, 667 × 375 on their sides, and 667 × 331,
//   the same phone in Safari with its bars) and on a
//   390 × 844 phone zoomed to 125% for larger text (which lays the page out
//   in 312 × 675 CSS pixels: the type tokens are pixels), a level that cannot fit
//   scrolls instead of cutting: nothing scrolls sideways, nothing is out of
//   reach, and what a finger reaches is still its size.
//
// - A toast covers none of a level's primary controls (it stands on the
//   header's line).
//
// What it does not claim: that a toast covers no other control for the
// seconds it is up (toasts_keep_clear.spec.js holds that, with a pick's
// receipt at each level), or that the guide pill never does (a covered
// control is skipped, as a finger could not press it either), anything of
// the hood pane for a sound whose controls turn no knob (it has no rows
// then), or anything at a tablet's size
// (shell_phone.spec.js and perform_layout.spec.js hold those).
const { test, expect, goLevel, landed, STOPS, STOP_NAMES, openKeys } = require("./fixtures");
const { rackAtRest, walkRightEdge } = require("./patch_page");

const PHONE = { hasTouch: true, isMobile: true };
// The lists a finger scrolls (a phone's own lists do): nothing else may.
const LISTS = ["#bank-list", ".nb-body", "#nb-groups", ".pf-hood-grid", ".md-weighs", "#cmdk-list"];
const LEVELS = ["perform", "patch", "evolve", "taste", "learning"];
// With the keys up, what a level keeps for the hands (PERFORM's controls,
// EVOLVE's PLAY and PICK, the rack, the maps); what is for looking at gives
// way until they go down.
const PRIMARY_KEYS = {
  perform: [".pf-knob"],
  evolve: ["#play-a", "#choose-a", "#play-b", "#choose-b"],
  patch: ["#rack-evolve"],
  taste: ["#taste-crt"],
  learning: [".md-mapp"],
};
const PRIMARY = {
  perform: [".pf-knob"],
  evolve: ["#play-a", "#choose-a", "#play-b", "#choose-b"],
  patch: ["#rack-evolve", "#pt-add"],
  taste: ["#taste-crt"],
  learning: [".md-mapp"],
};

/** For MISFITS: what goes to a level, and the names on it. */
const ON_THE_WAY = { box: STOPS, names: STOP_NAMES };

/** What on the screen a finger cannot use: a page or a level that scrolls,
 *  a primary control out of sight, a target under 44 px, a label one word
 *  to a line. Empty when nothing. `stops` is where the levels' controls
 *  are, and their names (stops.js). */
const MISFITS = ({ primary, fits = true, lists = [], stops }) => {
  const out = [];
  const doc = document.documentElement;
  if (fits && doc.scrollHeight > innerHeight + 1) out.push(`the page scrolls: ${doc.scrollHeight} in ${innerHeight}`);
  if (doc.scrollWidth > innerWidth + 1) out.push(`the page scrolls sideways: ${doc.scrollWidth} in ${innerWidth}`);
  const view = document.querySelector("section.view.on");
  if (fits && view.scrollHeight > view.clientHeight + 1) out.push(`${view.id} scrolls: ${view.scrollHeight} in ${view.clientHeight}`);
  // Nothing on the screen scrolls but a list.
  if (fits) {
    for (const e of document.querySelectorAll("body *")) {
      if (!e.getClientRects().length || lists.some((l) => e.matches(l))) continue;
      const cs = getComputedStyle(e);
      if (/(auto|scroll)/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 1) out.push(`${e.id ? "#" + e.id : "." + [...e.classList].join(".")} scrolls: ${e.scrollHeight} in ${e.clientHeight}`);
    }
  }
  // The bar along the bottom, when the levels are one (upright).
  const foot = document.querySelector(stops.box).getBoundingClientRect();
  const floor = foot.width > innerWidth / 2 ? foot.top : innerHeight;
  // Out of reach: a control in the level off the screen (or under the bar)
  // with nothing between it and the level that scrolls to it.
  const scrolls = (e) => {
    for (let a = e.parentElement; a && a !== view.parentElement; a = a.parentElement) {
      const oy = getComputedStyle(a).overflowY;
      if ((oy === "auto" || oy === "scroll") && a.scrollHeight > a.clientHeight + 1) return true;
    }
    return false;
  };
  for (const e of view.querySelectorAll("button, [role=tab], input:not([type=hidden]), select")) {
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height || e.closest("svg, .hidden, [hidden], #rack-play")) continue;
    const inSight = r.top >= 0 && r.bottom <= floor + 1 && r.left >= 0 && r.right <= innerWidth + 1;
    if (!inSight && !scrolls(e)) out.push(`${e.id ? "#" + e.id : "." + [...e.classList].join(".")} is out of reach at ${Math.round(r.top)}–${Math.round(r.bottom)}`);
  }
  // A toast stands over none of these.
  const toasts = [...document.querySelectorAll("#toasts .toast")].map((t) => t.getBoundingClientRect()).filter((t) => t.width);
  for (const sel of primary) {
    for (const p of view.querySelectorAll(sel)) {
      const r = p.getBoundingClientRect();
      if (toasts.some((t) => t.bottom > r.top && t.top < r.bottom && t.right > r.left && t.left < r.right)) out.push(`a toast covers ${sel}`);
    }
  }
  for (const sel of primary) {
    const e = view.querySelector(sel);
    const r = e && e.getBoundingClientRect();
    if (!r || !r.height) out.push(`${sel} is not shown`);
    else if (r.top < 0 || r.bottom > floor + 1) out.push(`${sel} is out of sight: ${Math.round(r.top)}–${Math.round(r.bottom)} above ${Math.round(floor)}`);
  }
  const name = (e) => `${e.id ? "#" + e.id : e.className && e.className.baseVal === undefined ? "." + [...e.classList].join(".") : e.tagName} "${(e.getAttribute("aria-label") || e.textContent || "").trim().replace(/\s+/g, " ").slice(0, 30)}"`;
  // Reachable: on the screen, and what a finger there would touch.
  const reachable = (e) => {
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    const x = Math.min(Math.max(r.left + r.width / 2, 0), innerWidth - 1);
    const y = r.top + r.height / 2;
    if (y < 0 || y >= innerHeight) return false;
    const t = document.elementFromPoint(x, y);
    return !!t && (t === e || e.contains(t));
  };
  // How far a control answers a finger each way through its middle, with its
  // level scrolled to it and put back: at the foot of one, what is round it
  // can be past the screen's edge. A press is taken to a whole pixel, so 43 of
  // the 44 is all of it.
  const answers = (e) => {
    const was = [];
    for (let p = e.parentElement; p; p = p.parentElement) was.push([p, p.scrollTop, p.scrollLeft]);
    e.scrollIntoView({ block: "center" });
    const r = e.getBoundingClientRect(), [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
    const run = (dx, dy) => { let n = 0; while (n < 44 && e.contains(document.elementFromPoint(x + dx * n, y + dy * n))) n += 0.5; return n; };
    const got = [run(1, 0) + run(-1, 0) + 1, run(0, 1) + run(0, -1) + 1];
    for (const [p, top, left] of was) p.scrollTo({ top, left, behavior: "instant" });
    return got;
  };
  for (const e of document.querySelectorAll("button, [role=button], [role=tab], input:not([type=hidden]), select, summary")) {
    if (e.closest("svg, #piano, #rack-play") || e.matches(".nextstep.inert") || !reachable(e)) continue;
    const r = e.getBoundingClientRect();
    // A small control is painted under 44 px and answers across it (parts.css).
    const [w, h] = e.matches(".btn, .capsule > button, .running > .stop, .segment button, .places button") ? answers(e) : [r.width, r.height];
    if (w < 43.5 || h < 43.5) out.push(`${name(e)} is ${Math.round(w)} × ${Math.round(h)}`);
  }
  // The one control that says a reading under its own name: KEYS ⋯ on a phone
  // on its side, what the arp is set to ("arp 1/8" over "120", `#keys-say`,
  // approved by the maintainer, 2026-12-23). Its name is judged by itself
  // while the reading is shown, and each line of the reading as any label is.
  const reading = document.getElementById("keys-say");
  const nameOf = (e) => (e.id === "keys-btn" && reading.getClientRects().length ? [...e.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim()) : null);
  for (const e of document.querySelectorAll("body *")) {
    if (e.closest("svg, #piano") || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    if (!reachable(e)) continue;
    const label = nameOf(e) || e;
    const words = label.textContent.trim().split(/\s+/).length;
    if (words < 2) continue;
    // A caption's part is judged with its caption, below.
    if (e.matches(".pf-k-part")) continue;
    const range = document.createRange();
    // Each line's width: a line is the words' rects that share a bottom. A sign
    // among them is as tall as it likes, and words only a screen reader has are
    // in a box of a pixel.
    const widths = new Map();
    const texts = document.createTreeWalker(label, NodeFilter.SHOW_TEXT);
    for (let t = label.nodeType === 3 ? label : texts.nextNode(); t; t = texts.nextNode()) {
      if (t.parentElement.closest(".sr-only")) continue;
      range.selectNodeContents(t);
      for (const r of range.getClientRects()) if (r.width > 1) widths.set(Math.round(r.bottom / 4), (widths.get(Math.round(r.bottom / 4)) || 0) + r.width);
    }
    const lines = widths.size;
    if (lines >= words) out.push(`${name(e)} is ${words} words on ${lines} lines`);
    // A label or a line of status (up to twelve words; a paragraph is
    // prose): on one line, or two of a length.
    else if (words >= 3 && words <= 6 && lines > 2) out.push(`${name(e)} is ${words} words on ${lines} lines`);
    else if (words >= 3 && words <= 12 && lines === 2) {
      const [a, b] = [...widths.values()];
      if (Math.min(a, b) < 0.6 * Math.max(a, b) && Math.min(a, b) < e.clientWidth * 0.5) out.push(`${name(e)} is two lines of ${Math.round(a)} and ${Math.round(b)} px`);
    }
  }
  // A PERFORM control's caption, a list of the knobs it turns: each of its
  // parts (a knob, or a knob's module and its own name) whole on a line,
  // and two lines at most (perform.js `paintCaption`).
  for (const c of view.querySelectorAll(".pf-deck .pf-k-sub")) {
    const parts = [...c.querySelectorAll(".pf-k-part")];
    if (!parts.length || !reachable(c)) continue;
    const tops = new Set();
    for (const p of parts) {
      const range = document.createRange();
      range.selectNodeContents(p);
      const mine = new Set([...range.getClientRects()].filter((r) => r.width > 1).map((r) => Math.round(r.bottom / 4)));
      if (mine.size > 1) out.push(`${name(c)} splits "${p.textContent}"`);
      for (const t of mine) tops.add(t);
    }
    if (tops.size > 2) out.push(`${name(c)} takes ${tops.size} lines`);
  }
  // No visible text in the level is cut with an ellipsis: by a pixel is cut
  // (a hood value 56 px in its 55 read "1.78 k…").
  for (const e of view.querySelectorAll("*")) {
    if (!reachable(e) || getComputedStyle(e).textOverflow !== "ellipsis") continue;
    if (e.scrollWidth > e.clientWidth) out.push(`${name(e)} is cut: ${e.scrollWidth} in ${e.clientWidth}`);
  }
  // …nor by its box, where a label is clipped rather than cut (PERFORM's
  // tab's words ran past it unseen, "under the hood" 80 px in 78 at 375 px;
  // EVOLVE's ⇄ CIRCUIT 63 in 62 at 360), nor a value or a name under the
  // hood, each whole in its column (#520, #526).
  for (const e of view.querySelectorAll("#view-perform [role=tab], .duel-corner button, .pf-hood-val, .pf-hood-name")) {
    if (reachable(e) && e.scrollWidth > e.clientWidth) out.push(`${name(e)} runs past its box: ${e.scrollWidth} in ${e.clientWidth}`);
  }
  // …nor out of its card's corner: the two buttons each as wide as their
  // words, ⇄ CIRCUIT ran 21 px out of it at 312 px (26 in Linux's letters),
  // and the card's edge cut it.
  for (const e of view.querySelectorAll(".duel-corner button")) {
    const b = e.getBoundingClientRect();
    const c = e.parentElement.getBoundingClientRect();
    if (b.width && (b.left < c.left - 1 || b.right > c.right + 1)) out.push(`${name(e)} runs ${Math.round(Math.max(c.left - b.left, b.right - c.right))} px out of its corner`);
  }
  // Each stop's name in the bar along the bottom is whole.
  for (const rl of document.querySelectorAll(stops.names)) {
    if (rl.offsetParent && rl.scrollWidth > rl.clientWidth + 1) out.push(`"${rl.textContent}" is cut: ${rl.scrollWidth} in ${rl.clientWidth}`);
  }
  const bar = document.getElementById("header");
  if (bar.scrollWidth > bar.clientWidth + 1) out.push(`the header holds ${bar.scrollWidth} in ${bar.clientWidth}`);
  // The controls of the line at the top, and of the bar at the foot of a phone
  // held upright (style.css `--holds`), share one centre line each (±1 px), none
  // overlaps another, and each line has the same margin at its two sides (±1
  // px). Under 350 px the switch has a line of its own.
  const phone = matchMedia("(max-width: 700px) and (min-height: 501px), (max-height: 500px) and (max-width: 999px)").matches;
  for (const row of phone ? [bar, document.getElementById("foot")] : []) {
    const ctls = [...row.querySelectorAll(`#bank-btn, #inhand, #places, ${innerWidth > 349 ? "#depth, " : ""}#cmdk-btn, #model-btn, #keys-toggle, #more-btn`)]
      .map((e) => [e.id, e.getBoundingClientRect()]).filter(([, r]) => r.width).sort(([, a], [, b]) => a.left - b.left);
    if (!ctls.length) continue;
    const mid = (r) => r.top + r.height / 2, [q0, first] = ctls[0], last = ctls.at(-1)[1], edge = row.getBoundingClientRect();
    for (const [q, r] of ctls) if (Math.abs(mid(r) - mid(first)) > 1) out.push(`${row.id}: ${q} is centred ${Math.round(mid(r) - mid(first))} px off ${q0}'s line`);
    for (const [i, [q, r]] of ctls.slice(1).entries()) if (ctls[i][1].right > r.left + 0.5) out.push(`${row.id}: ${ctls[i][0]} overlaps ${q} by ${Math.round(ctls[i][1].right - r.left)} px`);
    const sides = [first.left - edge.left, edge.right - last.right];
    if (Math.abs(sides[0] - sides[1]) > 1) out.push(`${row.id}: its margins are ${Math.round(sides[0])} and ${Math.round(sides[1])} px`);
  }
  // …and each square button's glyph is in its box's middle (±1 px).
  for (const q of phone ? ["#bank-btn", "#cmdk-btn", "#model-btn", "#keys-toggle", "#more-btn"] : []) {
    const b = document.querySelector(q);
    if (b.offsetWidth > b.offsetHeight + 1) continue; // MODEL with its word
    const g = b.querySelector("svg, .led");
    if (!g || !g.getClientRects().length) continue;
    const r = b.getBoundingClientRect();
    const gr = g.getBoundingClientRect();
    const dx = gr.left + gr.width / 2 - (r.left + r.width / 2);
    const dy = gr.top + gr.height / 2 - (r.top + r.height / 2);
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) out.push(`${q}'s glyph is ${Math.round(dx)}, ${Math.round(dy)} px off its middle`);
  }
  // No dead band: down the level, no stretch over 48 px holds nothing (a
  // leaf, anything drawn with a ground or a border, or a list's own box),
  // the guide pill counting as something. A list is as long as what it
  // lists: below a short one's last row is its length, not the layout's.
  if (fits) {
    const vr = view.getBoundingClientRect();
    const spans = [];
    for (const e of [...view.querySelectorAll("*"), ...document.querySelectorAll("#guide, #guide *")]) {
      if (!e || !e.getClientRects().length || e.closest(".hidden, [hidden]")) continue;
      const cs = getComputedStyle(e);
      if (cs.visibility === "hidden" || cs.display === "contents") continue;
      const drawn = cs.backgroundColor !== "rgba(0, 0, 0, 0)" || cs.backgroundImage !== "none" || parseFloat(cs.borderTopWidth) > 0;
      if (e.children.length && !drawn && !lists.some((l) => e.matches(l))) continue;
      const r = e.getBoundingClientRect();
      if (!r.width || !r.height || r.bottom <= vr.top || r.top >= vr.bottom) continue;
      spans.push([Math.max(r.top, vr.top), Math.min(r.bottom, vr.bottom)]);
    }
    spans.sort((a, b) => a[0] - b[0]);
    let reach = vr.top;
    for (const [t, b] of spans) {
      if (t - reach > 48) out.push(`${view.id} leaves ${Math.round(t - reach)} px empty at ${Math.round(reach)}`);
      reach = Math.max(reach, b);
    }
    if (vr.bottom - reach > 48) out.push(`${view.id} leaves ${Math.round(vr.bottom - reach)} px empty at its foot`);
  }
  return out;
};

/** Each level fits, its primary controls in sight: `MISFITS` empty. */
async function eachLevelFits(page, keys) {
  for (const level of LEVELS) {
    await goLevel(page, level);
    await landed(page);
    await expect.poll(() => page.evaluate(MISFITS, { primary: keys ? PRIMARY_KEYS[level] : PRIMARY[level], lists: LISTS, stops: ON_THE_WAY }), `what does not fit at ${level}${keys ? " with the keys up" : ""}`).toEqual([]);
  }
}

for (const [width, height] of [[360, 640], [375, 667], [390, 664], [390, 844], [430, 932], [844, 390]]) {
  test.describe(`a phone, ${width} × ${height}`, () => {
    test.use({ ...PHONE, viewport: { width, height } });

    test(`each level is one screen at ${width} × ${height} that nothing scrolls, keys up or down, its primary controls in sight and a finger's size`, async ({ page, app }) => {
      await app.boot();
      // The boot's toast (the pool still filling) is up over PERFORM, the
      // level the app opens at, when the first check runs.
      await expect(page.locator("#toasts .toast").first()).toBeVisible();
      await eachLevelFits(page, false);
      // PERFORM's XY pad.
      await goLevel(page, "perform");
      await landed(page);
      await page.locator(".pf-xy-btn").tap();
      await expect(page.locator(".pf-xy")).toBeVisible();
      await expect.poll(() => page.evaluate(MISFITS, { primary: [], lists: LISTS, stops: ON_THE_WAY }), "what does not fit in XY").toEqual([]);
      await page.locator(".pf-xy-btn").tap();
      // LEARNING's other panes.
      await goLevel(page, "learning");
      await landed(page);
      for (const pane of ["weighs", "forecasts"]) {
        await page.locator(`#view-learning .lv-panes [data-pane="${pane}"]`).tap();
        await expect.poll(() => page.evaluate(MISFITS, { primary: [], lists: LISTS, stops: ON_THE_WAY }), `what does not fit at LEARNING's ${pane}`).toEqual([]);
      }
      await page.locator('#view-learning .lv-panes [data-pane="map"]').tap();
      // The keys up: every level again.
      await page.locator("#keys-toggle").tap();
      await expect(page.locator("#keybar")).toBeVisible();
      await eachLevelFits(page, true);
      // The keys down, and PERFORM's other pane, last. UNDER THE HOOD lists
      // the knobs the sound's controls turn, so the session's own sound,
      // which may reach none, can leave it with no rows to judge, or two or
      // three on a guess (#504, #505, #506, when a short list's end was
      // taken for a dead band). Glass Pad's are drawn at once, from its
      // shipped wiring, and judged then: its measurement may land while
      // they are, and the hood fills its pane whichever wiring its rows
      // are from (LISTS), each value a knob's own.
      await page.locator("#keys-toggle").tap();
      await expect(page.locator("#keybar")).toBeHidden();
      await glassPadOnPerform(page, app);
      await page.locator('.lv-panes [data-pane="hood"]').tap();
      await expect(page.locator(".pf-hood-row").first()).toBeVisible();
      await expect.poll(() => page.evaluate(MISFITS, { primary: [], lists: LISTS, stops: ON_THE_WAY }), "what does not fit under the hood").toEqual([]);
    });

    test(`the bank's sheet and the keys' drawer are a finger's size at ${width} × ${height}`, async ({ page, app }) => {
      await app.boot();
      await goLevel(page, "patch");
      await landed(page);
      await page.locator("#bank-btn").tap();
      await expect(page.locator("body")).toHaveClass(/\bbank-open\b/);
      await expect.poll(() => page.evaluate(MISFITS, { primary: [], lists: LISTS, stops: ON_THE_WAY }), "what does not fit with the bank up").toEqual([]);
      // Put away as a finger does: a tap on the scrim beside the sheet.
      await page.locator(".sheet-scrim").tap({ position: { x: 8, y: 8 } });
      await expect(page.locator("body")).not.toHaveClass(/\bbank-open\b/);
      await page.locator("#keys-toggle").tap();
      await expect(page.locator("#keybar")).toBeVisible();
      await expect.poll(() => page.evaluate(MISFITS, { primary: [], lists: LISTS, stops: ON_THE_WAY }), "what does not fit with the keys up").toEqual([]);
      // The drawer's controls are one row: each one's middle on one line.
      const row = await page.evaluate(() => {
        return ["oct-down", "oct-label", "oct-up", "vol", "rec-btn", "keys-btn"].map((id) => {
          const r = document.getElementById(id).getBoundingClientRect();
          return { id, mid: Math.round(r.top + r.height / 2) };
        });
      });
      // (On its side the keybed is in that row too.) A second row would be a
      // control's height, 44 px, below the first.
      expect(row.filter((c) => Math.abs(c.mid - row[0].mid) > 20).map((c) => c.id), `the drawer's controls off the octave's row: ${JSON.stringify(row)}`).toEqual([]);
    });
  });
}

test.describe("a phone on its side with ARP on, 844 × 390", () => {
  test.use({ ...PHONE, viewport: { width: 844, height: 390 } });

  test("with ARP on and the keys up each level is one screen at 844 × 390, KEYS ⋯ saying what the arp is set to on two lines under its name", async ({ page, app }) => {
    await app.boot();
    await page.locator("#keys-toggle").tap();
    await openKeys(page);
    await page.locator("#arp-btn").tap();
    await page.locator("#keys-btn").tap();
    await expect(page.locator("#keys-pop")).toBeHidden();
    await expect(page.locator("#keys-say")).toBeVisible();
    await expect(page.locator("#keys-say > span")).toHaveText(["arp 1/8", "120"]);
    await eachLevelFits(page, true);
  });
});

/** Every control's caption set as wide as the widest renderer sets it (the
 *  7.2 px a character of text_fits.spec.js: over CI's 7 in Chromium on
 *  Linux, where macOS sets the same 11 px mono at 6.6), so it takes the
 *  same lines here as there. */
async function captionsAsWideAsLinux(page) {
  const own = await page.evaluate(() => {
    const probe = document.createElement("span");
    probe.className = "mono";
    probe.style.cssText = "position: absolute; visibility: hidden; white-space: pre; font-size: 11px";
    probe.textContent = "01234567890123456789";
    document.body.appendChild(probe);
    const w = probe.getBoundingClientRect().width / 20;
    probe.remove();
    return w;
  });
  await page.addStyleTag({ content: `.pf-deck .pf-k-sub { letter-spacing: ${Math.max(0, 7.2 - own).toFixed(3)}px !important; }` });
}

/** The captions under the six controls, as they read. */
const captions = (page) => page.locator(".pf-knob[data-index] .pf-k-sub").allTextContents();

test.describe("a phone's longest captions, from 360 × 640", () => {
  test.use({ ...PHONE, viewport: { width: 360, height: 640 } });

  test("whichever knobs its controls turn, PERFORM fits: a caption takes two lines at most and splits no knob's name", async ({ page, app }) => {
    // Six controls measured as turning both ways, each on knobs of Ask The
    // Dice's own whose names are long, uneven, or two of a name: what the
    // measurement of some sound says (the nights' *rate · resonance +2* and
    // *filter resonance +1*, a line of 6 characters over one of 12).
    const TURNS = [
      ["node#mdepth", "node/0#mdepth"],
      ["amp#attack", "node/m#att", "amp#decay", "amp#sustain"],
      ["node/0/m/0/0#rate", "node#res", "node#cut", "amp#decay"],
      ["amp#decay", "node#mdepth", "node#cut", "node#res"],
      ["node/0#mdepth", "node#mdepth", "node#cut", "node#res"],
      ["amp#release", "node/m#dec", "amp#decay", "node#cut"],
    ];
    const SAID = ["filter mod depth +1", "env / out attack +3", "rate · resonance +2", "decay · mod depth +2", "vco mod depth +3", "release +3"];
    const both = { search: false, pending: false, down: 1, up: 1 };
    await app.boot();
    await captionsAsWideAsLinux(page);
    await app.amend({ type: "perform_wired" }, Object.fromEntries(TURNS.flatMap((addrs, i) => [
      [`data.wiring.${i}.knobs`, addrs.map((a) => [a, 0.5])],
      ...Object.entries(both).map(([k, v]) => [`data.wiring.${i}.${k}`, v]),
    ])));
    const fits = async (what) => {
      for (const [width, height] of [[430, 932], [390, 664], [360, 640]]) {
        await page.setViewportSize({ width, height });
        await expect.poll(() => page.evaluate(MISFITS, { primary: PRIMARY.perform, lists: LISTS, stops: ON_THE_WAY }), `what does not fit at ${width} × ${height}, ${what}`).toEqual([]);
        await page.locator(".pf-xy-btn").tap();
        await expect(page.locator(".pf-xy")).toBeVisible();
        await expect.poll(() => page.evaluate(MISFITS, { primary: [], lists: LISTS, stops: ON_THE_WAY }), `what does not fit in XY at ${width} × ${height}, ${what}`).toEqual([]);
        await page.locator(".pf-xy-btn").tap();
        await expect(page.locator(".pf-xy")).toBeHidden();
      }
      // A 390 px phone with its text at 125%: the level may scroll there, and
      // a caption still splits no name.
      await page.setViewportSize({ width: 312, height: 675 });
      await expect.poll(() => page.evaluate(MISFITS, { primary: [], fits: false, stops: ON_THE_WAY }), `what is lost at 312 × 675, ${what}`).toEqual([]);
    };
    await onPerform(page, app, "Ask The Dice");
    await app.engine((timeout) => expect.poll(() => captions(page), { timeout }).toEqual(SAID), { ms: 60_000 });
    await fits("Ask The Dice");
    // On its side with the keys up, where a control's line shows only a
    // one-way arrow and none of these is one way: six lines' room kept and
    // empty, which with the gaps around it was a band of 49 px (seed 31's
    // sound, at boot).
    await page.setViewportSize({ width: 844, height: 390 });
    await page.locator("#keys-toggle").tap();
    await expect(page.locator("#keybar")).toBeVisible();
    await expect.poll(() => page.evaluate(MISFITS, { primary: PRIMARY_KEYS.perform, lists: LISTS, stops: ON_THE_WAY }), "what does not fit at 844 × 390 with the keys up, no control one way").toEqual([]);
    await page.locator("#keys-toggle").tap();
    await expect(page.locator("#keybar")).toBeHidden();
    // A line filled to its last character, on a sound with a chorus: "chorus
    // rate +2". Set by hand too, not left to the wiring a preset ships with,
    // which a new measurement may give another caption.
    await app.unamend();
    await app.amend({ type: "perform_wired" }, {
      "data.wiring.2.knobs": ["node#cdepth", "node#crate", "node/0/m#rate", "node/0#mdepth"].map((a) => [a, 0.5]),
      ...Object.fromEntries(Object.entries(both).map(([k, v]) => [`data.wiring.2.${k}`, v])),
    });
    await onPerform(page, app, "Solo Flight");
    await app.engine((timeout) => expect.poll(() => captions(page), { timeout }).toContain("depth · chorus rate +2"), { ms: 60_000 });
    await fits("Solo Flight");
  });
});

/** What is lost at a level that cannot fit, once there: nothing out of
 *  reach, and what a finger reaches its size (a scroll is allowed). */
async function lostAt(page, level) {
  await goLevel(page, level);
  await landed(page);
  return () => page.evaluate(MISFITS, { primary: [], fits: false, stops: ON_THE_WAY });
}

for (const [width, height] of [[568, 320], [667, 375], [667, 331]]) {
  test.describe(`a smaller phone on its side, ${width} × ${height}`, () => {
    test.use({ ...PHONE, viewport: { width, height } });

    test(`a level that cannot fit ${width} × ${height} scrolls, and nothing in it is out of reach`, async ({ page, app }) => {
      await app.boot();
      for (const level of LEVELS) await expect.poll(await lostAt(page, level), `what is lost at ${level}`).toEqual([]);
    });
  });
}

test.describe("a phone with larger text, 390 × 844 at 125% (312 × 675)", () => {
  test.use({ ...PHONE, viewport: { width: 312, height: 675 } });

  test("with the text at 125% a level scrolls, and nothing in it is out of reach", async ({ page, app }) => {
    await app.boot();
    for (const level of LEVELS) await expect.poll(await lostAt(page, level), `what is lost at ${level}`).toEqual([]);
  });
});

/** A point of bare panel 12 to 20 px from a lit socket's middle (one of
 *  `which`), every other lit socket over 1.6 times as far: a point the
 *  finger unambiguously means that socket from (reach.js). */
const besideALitSocket = (page, which) => page.evaluate((which) => {
  const lit = [...document.querySelectorAll("#rack-svg .jack.legal")].map((j) => {
    const r = j.querySelector(".j-nut").getBoundingClientRect();
    return { j, x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  for (const s of lit.filter((l) => l.j.matches(which))) {
    for (let a = 0; a < 2 * Math.PI; a += Math.PI / 8) {
      for (const d of [12, 15, 18]) {
        const x = s.x + d * Math.cos(a);
        const y = s.y + d * Math.sin(a);
        const t = document.elementFromPoint(x, y);
        if (!t || !t.closest("#rack-svg") || t.closest("[data-addr], .jack, .mod-menu-btn, .mod-lock, .rack-guess, .ain-ctl")) continue;
        if (lit.every((o) => o === s || Math.hypot(o.x - x, o.y - y) > 1.6 * d)) return { x, y };
      }
    }
  }
  return null;
}, which);

/** The preset `name` opened in PATCH as a finger does it, the bank put away.
 *  Where the bank is a sheet (a phone, a tablet upright) `openPreset`
 *  reaches the presets through the rail, under the sheet's scrim, so BANK
 *  opens it first; beside the stage (a tablet on its side) it is there. */
async function presetByTouch(page, app, name) {
  await goLevel(page, "patch");
  await landed(page);
  const sheet = await page.locator("#bank-btn").isVisible();
  if (sheet) await page.locator("#bank-btn").tap();
  await page.locator("#bank-tab-presets").tap();
  await page.locator(".bank-item", { hasText: name }).first().locator(".bi-name").tap();
  await app.engine((timeout) => expect(page.locator("#rack-subject")).toContainText(name, { timeout }), { ms: 60_000 });
  await expect(page.locator("body")).not.toHaveClass(/\bbank-open\b/);
}

/** The preset `name` on PERFORM, opened by touch: drawn at once from its
 *  shipped wiring while the session measures it again ("re-checking"),
 *  which is not waited for. */
async function onPerform(page, app, name) {
  await presetByTouch(page, app, name);
  await goLevel(page, "perform");
  await landed(page);
  await app.engine((timeout) => expect(page.locator(".pf-name")).toHaveText(name, { timeout }), { ms: 30_000 });
}

/** PERFORM on Glass Pad: a sound with rows under the hood on every seed. */
const glassPadOnPerform = (page, app) => onPerform(page, app, "Glass Pad");

/** PATCH on a phone with Glass Pad open, its bank put away. */
async function patchOnAPhone(page, app) {
  await app.boot();
  await presetByTouch(page, app, "Glass Pad");
  await app.engine((timeout) => rackAtRest(page, { timeout }), { ms: 30_000 });
}

/** A module from the catalog in hand: the catalog folds, the sockets light. */
async function moduleInHand(page) {
  await page.locator("#pt-add").tap();
  await page.locator('#nb-groups .nb-item[data-kind="distortion"]').tap();
  await expect(page.locator("#rack-svg .jack.legal[data-childkey]").first()).toBeVisible();
}

const HELD_MS = 700; // a finger held past the rack's 500 ms long press

test.describe("PATCH under a finger, 390 × 844", () => {
  test.use({ ...PHONE, viewport: { width: 390, height: 844 } });

  test("the face at OUT answers a finger 44 px across, and a tap beside a lit socket places the module in hand there", async ({ page, app }) => {
    await patchOnAPhone(page, app);
    // The fit shows where the patch starts: the well's right edge carries the
    // camera to OUT, a module a press.
    await walkRightEdge(app);
    await expect(page.locator("#pt-edge-r")).toBeHidden();
    // The ▶ at OUT: 21 px from its middle each way is still its.
    const ring = await page.locator("#rack-play").evaluate((b) => {
      const r = b.getBoundingClientRect();
      const [cx, cy] = [r.left + r.width / 2, r.top + r.height / 2];
      return [[cx - 21, cy], [cx + 21, cy], [cx, cy - 21], [cx, cy + 21]]
        .filter(([x, y]) => !document.elementFromPoint(x, y)?.closest("#rack-play"))
        .map(([x, y]) => `${Math.round(x)},${Math.round(y)}`);
    });
    expect(ring, "points 21 px from the ▶'s middle that are not its").toEqual([]);
    await moduleInHand(page);
    // With sockets lit the ring is gone: it never stands over one.
    await expect.poll(() => page.locator("#rack-play").evaluate((b) => getComputedStyle(b, "::before").display)).toBe("none");
    const before = await page.locator('#rack-svg g.mod-group[data-kind="distortion"]').count();
    const at = await besideALitSocket(page, "[data-childkey]");
    expect(at, "a point of bare panel beside a lit socket").not.toBeNull();
    await page.touchscreen.tap(at.x, at.y);
    await app.engine((timeout) => expect(page.locator('#rack-svg g.mod-group[data-kind="distortion"]')).toHaveCount(before + 1, { timeout }), { ms: 30_000 });
    await expect(page.locator("#module-sheet.on")).toHaveCount(0);
    // A tap elsewhere straight after is that control's: HOW TO READ THIS opens.
    await page.locator("#pt-how").tap();
    await expect(page.locator("#pt-how")).toHaveAttribute("aria-expanded", "true");
  });

  test("a finger held beside a lit socket places the module there and opens no module's menu", async ({ page, app, browserName }) => {
    // eslint-disable-next-line playwright/no-skipped-test -- a browser that cannot make the gesture, not a test turned off
    test.skip(browserName !== "chromium", "a held finger is the browser's own touch (CDP, Chromium)");
    await patchOnAPhone(page, app);
    await moduleInHand(page);
    const before = await page.locator('#rack-svg g.mod-group[data-kind="distortion"]').count();
    const at = await besideALitSocket(page, "[data-childkey]");
    expect(at).not.toBeNull();
    const cdp = await page.context().newCDPSession(page);
    const point = [{ x: at.x, y: at.y }];
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: point });
    // eslint-disable-next-line playwright/no-wait-for-timeout -- the gesture: a finger held past the long press
    await page.waitForTimeout(HELD_MS);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await app.engine((timeout) => expect(page.locator('#rack-svg g.mod-group[data-kind="distortion"]')).toHaveCount(before + 1, { timeout }), { ms: 30_000 });
    await expect(page.locator(".ctx-menu:not(.hidden)")).toHaveCount(0);
  });

  test("a cable being placed reaches a lit socket from a tap beside it, past the rack's pan", async ({ page, app }) => {
    await patchOnAPhone(page, app);
    // The fit shows where the patch starts (#519), the rest past the right
    // edge: the one socket the first output's cable could move to there,
    // CHORUS's input, is under that edge. A press on the edge brings CHORUS
    // to the middle, and FILTER's output and the amp's input with it. (Not
    // the whole patch with −: Glass Pad's amp and OUT stay past the edge at
    // its floor, 0.3×, zoomed about the well's middle.)
    await page.locator("#pt-edge-r").tap();
    await expect(page.locator("#pt-edge-r b")).toHaveText("1");
    await app.engine((timeout) => rackAtRest(page, { timeout }), { ms: 30_000 });
    // Tap an output with somewhere to go (the first on the screen): the cable
    // is picked up, and the sockets it fits light.
    const out = await page.evaluate(() => {
      const outs = [...document.querySelectorAll("#rack-svg .jack[data-outkey]:not(.modjack)")].map((j) => {
        const r = j.querySelector(".j-nut").getBoundingClientRect();
        return { j, x: r.left + r.width / 2, y: r.top + r.height / 2 };
      }).filter((o) => o.j.contains(document.elementFromPoint(o.x, o.y))).sort((a, b) => a.x - b.x);
      return outs.length ? { x: outs[0].x, y: outs[0].y } : null;
    });
    expect(out, "an output on the screen").not.toBeNull();
    await page.touchscreen.tap(out.x, out.y);
    await expect(page.locator("#rack-svg")).toHaveClass(/\bwiring\b/);
    const at = await besideALitSocket(page, "*");
    expect(at, "a point of bare panel beside a lit socket").not.toBeNull();
    await page.touchscreen.tap(at.x, at.y);
    // The socket took it: the cable is no longer being placed.
    await expect(page.locator("#rack-svg")).not.toHaveClass(/\bwiring\b/);
  });
});

for (const [width, height] of [[768, 1024], [1024, 768]]) {
  test.describe(`a touch tablet, ${width} × ${height}`, () => {
    test.use({ hasTouch: true, viewport: { width, height } });

    test(`UNDER THE HOOD's rows are a finger's size at ${width} × ${height}, every one in reach`, async ({ page, app }) => {
      await app.boot();
      // On a sound with rows: the session's own may reach no knob, and then
      // the hood has none. What is held here (each row's height and reach,
      // the hood's own) is the same whichever wiring Glass Pad's rows are
      // from.
      await glassPadOnPerform(page, app);
      await expect(page.locator(".pf-hood-row").first()).toBeVisible();
      await expect.poll(() => page.evaluate(MISFITS, { primary: [], fits: false, stops: ON_THE_WAY })).toEqual([]);
      const rows = await page.locator(".pf-hood-row").evaluateAll((rs) => rs.map((r) => Math.round(r.getBoundingClientRect().height)));
      expect(rows.filter((h) => h < 44), "rows under 44 px").toEqual([]);
      // The hood shows its heading and at least two rows, never squeezed to
      // one by the column (1024 × 768's short-screen floor once did).
      const hood = await page.locator(".pf-hood").evaluate((h) => ({ shown: h.clientHeight, head: h.querySelector(".pf-hood-h")?.getBoundingClientRect().height || 0 }));
      expect(hood.shown, "the hood's height in sight").toBeGreaterThanOrEqual(hood.head + 2 * 44);
    });
  });
}
