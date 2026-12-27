// The model view's tag: what the model believes, in its own voice, while the
// view is up. A part (ADR-030): it finds the tag a place and moves it there.
// Its words are the shell's (`modelTag`).
//
// Where it stands (#525): in the header, between what is in hand (or what
// runs) and Find, where it has the room (a desk at 1440 px, a phone on
// its side); else in the place of the level's own line, the first of
// TAG_LINES showing. The line is unseen while the tag says its words there
// (`.under-tag`: nothing moves, and it is still a screen reader's to read)
// and back once it has: the view down, or a tapped view's words settled
// away. So two texts never share a place. PERFORM's is the line over its
// dials, but not while it says what a dial in the hand moves; then, or where it
// has no room, the first steps' pill makes way (the maintainer's call of
// 2026-11-01).
//
// A message stands on the header's line (toast-view.js), and over the tag
// there: the tag is unseen until the message goes (`.in-bar`, style.css), its
// words still a status.
//
// With no line to take it stands aside (`.aside`): unseen, its words still a
// status, and MODEL's lit LED and what the view draws say the view is up. So
// it does over PATCH, where the belief line, which only this view shows,
// says what the model makes of the sound; over PERFORM, with no line left or
// scrolled until its lines are out of sight, once the pill has gone or while
// it says its closing line; over LEARNING on a small phone on its side, whose
// line beside the tabs is too narrow; and while the focus is in the line
// (EVOLVE's *see what changed ▸*), which must not vanish from under it.
//
// It never stands over a control, a word or a picture (`underTheTag`), but for
// the drawing of PERFORM's sound, which the first steps' pill lies over: it
// used to stand centered under the bar whatever was there, over KEEP and
// BACK at 1440 × 900 and each level's title on a phone. It takes no pointer
// and nothing is under a hand on it, so it is placed again whenever the page
// under it changes: a watched part's size, a scroll, the pill's words, the
// level landing.
const stamp = new URL(import.meta.url).search;
const { $ } = await import(`./dom.js${stamp}`);
const { motionMs } = await import(`./ink.js${stamp}`);

/** How far it keeps from what it stands beside, in px. */
const TAG_GAP = 8;
const TAG_LINES = {
  evolve: ["#view-evolve .teach"],
  taste: ["#taste-sub", "#view-taste .lv-title"],
  learning: ["#md-sub", "#view-learning .lv-title"],
  perform: [".pf-moves", "#guide"],
  patch: ["#rack-subject"],
};
// What it keeps clear of: every control, but those drawn on TASTE's map and
// PATCH's rack, whose own pictures are kept clear of whole; each level's
// pictures; and the panels that open over the stage or beside it.
const TAG_CONTROLS = "button, a[href], input:not([type=hidden]), select, textarea, label, [role=slider], [role=tab], [role=button], [role=switch], [role=checkbox], [role=radio], [role=menuitem], [role=application], [tabindex='0']";
const TAG_SURFACES = "#taste-crt, #rack-svg";
const TAG_PICTURES = [".pf-faces", ".pf-xy", ".pf-why-body", ".duel-well", "#rack-scroll", ".ts-well", ".md-panel", "#ev-map"];
const TAG_PANELS = ["#nodebank", "#nb-tour", "#bank-tour", "#midi-panel", "#keys-pop"];
// What can grow, come or go near its lines with the view up.
const TAG_WATCH = [
  ".pf-moves-w", ".pf-offer", ".pf-well", ".pf-blend-slot", ".pf-xy", ".pf-why-body", ".pf-pads", ".pf-deck", ".guide",
  ".ev-foot", "#evolve-wrap", "#duel-rule", "#duel-pred", ".duel-row", "#play-duel", "#duel-mid", ".duel-controls", ".lineage-strip",
  "#pt-foot", ".pt-edge", "#tray", ".md-foot", "#taste-foot", "#taste-time",
  ...TAG_PANELS, ...Object.values(TAG_LINES).flat(), "#belief", ".stage", "#header > *", "#model-tag",
];

/** `host.level()`: the level shown. */
export function createModelTag(host) {
  let tagLine = null;

  /** Give the tag `line`'s place, or (null) its line back, once the tag has
   *  faded (`.tag-line`'s delay, taken off then: the line's own again). */
  function tagTakes(line) {
    if (line === tagLine) return;
    const was = tagLine;
    tagLine = line;
    if (was) {
      was.classList.remove("under-tag");
      setTimeout(() => { if (was !== tagLine) was.classList.remove("tag-line"); }, motionMs("--d-state"));
    }
    line?.classList.add("tag-line", "under-tag");
  }

  function placeModelTag() {
    const tag = $("model-tag");
    const body = document.body.classList;
    if (!tag) return;
    // Down, or a tapped view's words said: the line is back.
    if (!body.contains("model-view") || body.contains("model-quiet")) {
      tagTakes(null);
      return;
    }
    watchModelTag();
    // Between two levels it is unseen: it is placed as the level lands.
    const at = document.querySelector(".view.leaving") ? null : tagPlace(tag);
    tag.classList.toggle("aside", !at);
    tag.classList.toggle("in-bar", !!at && !at.line);
    tagTakes(at?.line || null);
    if (!at) return;
    // Whole pixels, a half always down: a middle at half a pixel would come out
    // either side of it from one placing to the next (Safari).
    const px = (v) => `${Math.floor(v + 0.49)}px`;
    tag.style.left = px(at.left + at.w / 2);
    tag.style.top = px(at.top);
  }

  /** The tag's place (`{left, top, w, line}`; `line`: what makes way), or null
   *  where it has none. Its words whole wherever there is room for them, if
   *  need be without its LED and some of its padding (`.snug`: a font a few
   *  pixels wider than here would else leave it no line at all); else without
   *  the stars and the cuts (`.brief`, words.js `modelTagParts`). */
  function tagPlace(tag) {
    const voice = tag.querySelector(".mt-voice");
    const lines = tagLines();
    let under = null;
    const forms = ["", "snug", ...(voice.querySelector(".mt-more") ? ["brief", "brief snug"] : [])];
    for (const form of forms) {
      const brief = form.startsWith("brief");
      tag.classList.toggle("brief", brief);
      tag.classList.toggle("snug", form.endsWith("snug"));
      const { width: w, height: h } = tag.getBoundingClientRect();
      if (!brief && voice.scrollWidth > voice.clientWidth + 1) continue;
      const bar = tagInBar(w, h);
      if (bar) return bar;
      if (!lines.length) continue;
      under ||= underTheTag();
      const at = lines.map((line) => tagOnLine(line, w, h, under)).find(Boolean);
      if (at) return at;
    }
    return null;
  }

  /** The lines the tag may take now, the one the player needs least first:
   *  none where PATCH's belief line speaks, not PERFORM's while a dial is in
   *  the hand, and not the first steps' pill
   *  while it says its closing line, which is said once ever and is up seven
   *  seconds: holding MODEL, the last step, brings it up with the view. */
  function tagLines() {
    const shown = (el) => !!el && el.getClientRects().length > 0;
    if (host.level() === "patch" && shown($("belief")) && $("belief").textContent.trim()) return [];
    return (TAG_LINES[host.level()] || [])
      .map((s) => document.querySelector(s))
      .filter((el) => shown(el) && !el.contains(document.activeElement) && !el.classList.contains("in-hand") && !(el.id === "guide" && el.querySelector(".pf-step.all")));
  }

  /** In the header, in the gap between two of its parts nearest its middle, the
   *  line's own gap beside each. */
  function tagInBar(w, h) {
    const bar = $("header");
    const b = bar.getBoundingClientRect();
    const gap = Math.max(TAG_GAP, parseFloat(getComputedStyle(bar).columnGap) || 0);
    const parts = [...bar.children].map((el) => el.getBoundingClientRect()).filter((r) => r.width > 1 && r.height > 1).sort((x, y) => x.left - y.left);
    const mid = (b.left + b.right - w) / 2;
    let best = null;
    for (let i = 1; i < parts.length; i++) {
      const [lo, hi] = [parts[i - 1].right + gap, parts[i].left - gap - w];
      if (hi < lo) continue;
      const left = Math.min(Math.max(mid, lo), hi);
      if (!best || Math.abs(left - mid) < Math.abs(best.left - mid)) best = { left, top: b.top + (b.height - h) / 2, w };
    }
    return best;
  }

  /** On `line`, from its left edge and on its middle, or as near it as the room
   *  between what is above and below allows (it is the taller), inside the
   *  window; or null where that room is too small. */
  function tagOnLine(line, w, h, under) {
    const r = line.getBoundingClientRect();
    const left = Math.max(TAG_GAP, Math.min(r.left, window.innerWidth - TAG_GAP - w));
    const mid = (r.top + r.bottom) / 2;
    let above = $("header").getBoundingClientRect().bottom;
    let below = window.innerHeight;
    for (const { el, r: q } of under) {
      // The pill lies over the sound's drawing, and so does the tag in its place.
      if (line.contains(el) || (line.id === "guide" && el.closest(".pf-faces")) || q.left >= left + w - 0.5 || q.right <= left + 0.5) continue;
      if ((q.top + q.bottom) / 2 < mid) above = Math.max(above, q.bottom);
      else below = Math.min(below, q.top);
    }
    // Half a pixel over is let by, and a hair more: room of just that much (the
    // name's row at 874 × 330 in WebKit) had it at one placing and not the next.
    if (left + w > window.innerWidth || below - above < h - 0.51) return null;
    return { left, top: Math.max(above, Math.min(mid - h / 2, below - h)), w, line };
  }

  /** What the tag may not stand over, each with its box: the level's controls,
   *  pictures and words, the panels over it, the pill, and the keys' and the
   *  levels' bars. */
  function underTheTag() {
    const under = [];
    const add = (el, r) => { if (r.width > 1 && r.height > 1) under.push({ el, r }); };
    // What the tag itself is hiding counts as shown: its place must come out
    // the same measured before it takes a line and after.
    const visible = (el) => !el.checkVisibility || el.checkVisibility({ visibilityProperty: true }) || !!el.closest(".under-tag")?.checkVisibility();
    const parts = [TAG_CONTROLS, ...TAG_PICTURES, ...TAG_PANELS, "#guide", ".keybar", "#foot"].join(", ");
    for (const el of document.querySelectorAll(parts)) {
      if (!el.closest(`#header, #bank, .view:not(.on), ${TAG_SURFACES}`) && visible(el)) add(el, el.getBoundingClientRect());
    }
    const level = document.querySelector(".view.on");
    if (!level) return under;
    // The words drawn on a picture are the picture's.
    const skip = `.sr-only, .hidden, ${TAG_PICTURES.join(", ")}`;
    const walk = document.createTreeWalker(level, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, (n) =>
      n.nodeType === Node.TEXT_NODE ? (n.data.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP)
        : n.matches(skip) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP);
    const range = document.createRange();
    while (walk.nextNode()) {
      const el = walk.currentNode.parentElement;
      if (!visible(el)) continue;
      // A word's box is its font's, taller than its letters where the line is
      // set tight (TASTE's title: 10 px over and under): no taller than its
      // element's.
      const own = el.getBoundingClientRect();
      range.selectNodeContents(walk.currentNode);
      for (const r of range.getClientRects()) {
        const top = Math.max(r.top, own.top);
        add(el, new DOMRect(r.left, top, r.width, Math.min(r.bottom, own.bottom) - top));
      }
    }
    return under;
  }

  let tagFrame = 0;
  function tagLater() {
    const body = document.body.classList;
    if (tagFrame || !body.contains("model-view") || body.contains("model-quiet")) return;
    tagFrame = requestAnimationFrame(() => {
      tagFrame = 0;
      placeModelTag();
    });
  }
  const tagSized = typeof ResizeObserver === "function" ? new ResizeObserver(tagLater) : null;
  const tagWatched = new WeakSet();
  function watchModelTag() {
    if (!tagSized) return;
    for (const el of TAG_WATCH.flatMap((s) => [...document.querySelectorAll(s)])) {
      if (tagWatched.has(el)) continue;
      tagWatched.add(el);
      tagSized.observe(el);
    }
  }
  window.addEventListener("resize", () => placeModelTag());
  document.querySelector(".stage")?.addEventListener("scroll", tagLater, { capture: true, passive: true });
  // Before the next frame, so the pill's closing line is never kept unseen under
  // the tag.
  if ($("guide")) new MutationObserver(() => placeModelTag()).observe($("guide"), { childList: true });

  return { placeModelTag };
}
