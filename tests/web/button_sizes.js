// What a screen's buttons paint and what a finger has of each, read in the
// page, for the specs that hold them (small_buttons, raised_buttons), and of a
// panel's controls whatever they are (keys_touch).
// Not a spec: `playwright.config.js` matches `*.spec.js` only.

/** What is wrong with the buttons on the screen now, which there are, and which
 *  are filled: the words of each, once for the two halves of one. A place in
 *  the bar and a half of the switch are held with them, as tall to look at as
 *  the bar they stand in. For a mouse
 *  only what they paint is held: there a button answers where it is drawn. */
const SMALL = () => {
  const wrong = [];
  const name = (e) => `${e.id ? `#${e.id}` : `.${[...e.classList].join(".")}`} "${(e.getAttribute("aria-label") || e.textContent).trim().slice(0, 24)}"`;
  const middle = (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  /** The panel it is in: what floats over the page, or the page. */
  const panel = (e) => { let p = e.parentElement; while (p && !["fixed", "absolute"].includes(getComputedStyle(p).position)) p = p.parentElement; return p; };
  /** Whether what it stands in is scrolled past part of it, or, in How it works,
   *  part of it is under the head that stays at the top there (as tall as its
   *  `scroll-padding`), or past the edge of its row of names, which slides: it
   *  is to be scrolled to first, and looked at there. */
  const scrolledPast = (e) => {
    const r = e.getBoundingClientRect(), row = e.closest(".pf-how-list")?.getBoundingClientRect();
    if (row && (r.left < row.left - 0.5 || r.right > row.right + 0.5)) return true;
    for (let p = e.parentElement; p; p = p.parentElement) {
      if (p.scrollHeight <= p.clientHeight + 1 || !/auto|scroll/.test(getComputedStyle(p).overflowY)) continue;
      const q = p.getBoundingClientRect();
      const head = p.matches(".pf-why-body") && !e.closest(".pf-how-head") ? parseFloat(getComputedStyle(p).scrollPaddingTop) : 0;
      if (r.bottom > q.bottom + 0.5 || r.top < q.top + head - 0.5) return true;
    }
    return false;
  };
  /** On the screen, whole, and no sheet, nor what each generation did, over
   *  any of what is painted. */
  const shown = (e) => {
    if (scrolledPast(e)) return false;
    if (!e.getClientRects().length || !e.contains(document.elementFromPoint(...middle(e)))) return false;
    const r = e.getBoundingClientRect(), [x, y] = middle(e);
    const sheet = (o) => { while (o && getComputedStyle(o).position !== "fixed" && o.id !== "lineage-pop") o = o.parentElement; return o; };
    return [[r.left + 1, y], [r.right - 1, y], [x, r.top + 1], [x, r.bottom - 1]].every(([px, py]) => {
      const over = sheet(document.elementFromPoint(px, py));
      return !over || over.contains(e);
    });
  };
  const all = [...document.querySelectorAll("button, [role=button], [role=tab], input, select, a[href]")].filter((e) => !e.closest("svg") && shown(e));
  const small = all.filter((e) => e.matches(".btn, .places button, .segment button"));
  /** What a finger can press: its box, and what parts.css adds round it. */
  const room = (e) => {
    const r = e.getBoundingClientRect();
    if (!small.includes(e)) return r;
    const [b, a] = [getComputedStyle(e), getComputedStyle(e, "::after")].map((s) => (side) => parseFloat(s[side]) || 0);
    return { left: r.left + b("borderLeftWidth") + a("left"), right: r.right - b("borderRightWidth") - a("right"), top: r.top + b("borderTopWidth") + a("top"), bottom: r.bottom - b("borderBottomWidth") - a("bottom") };
  };
  /** Whether two that cross here are side by side: nothing between them is a
   *  panel of the upper one's, over the lower one. */
  const beside = (x, y, a, b) => {
    const stack = document.elementsFromPoint(x, y);
    const [i, j] = [a, b].map((e) => stack.findIndex((s) => e.contains(s)));
    return i >= 0 && j >= 0 && stack.slice(Math.min(i, j) + 1, Math.max(i, j)).every((s) => [a, b].some((e) => e.contains(s)) || [a, b].every((e) => s.contains(e)));
  };
  const finger = matchMedia("(pointer: coarse)").matches;
  for (const e of small) {
    const { height } = (e.closest(".places, .segment") || e).getBoundingClientRect();
    if (e.matches(".close") && !e.getAttribute("aria-label")?.trim()) wrong.push(`${name(e)} has no name: its × is drawn, not said`);
    if (height < 27.5 || height > 36.5) wrong.push(`${name(e)} is painted ${height.toFixed(1)} px tall`);
    if (!finger) continue;
    const [x, y] = middle(e);
    const reach = (dx, dy) => { let n = 0; while (n < 44 && e.contains(document.elementFromPoint(x + dx * n, y + dy * n))) n += 0.5; return n; };
    // A press is taken to a whole pixel, so 43 of the 44 is all of it.
    const to = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([dx, dy]) => [dx, dy, reach(dx, dy)]);
    const [across, down] = [to[0][2] + to[1][2], to[2][2] + to[3][2]];
    if (across < 43 || down < 43) {
      const past = to.map(([dx, dy, n]) => { const o = document.elementFromPoint(x + dx * n, y + dy * n); return `${n} px to ${o ? name(o) : "the screen's edge"}`; });
      wrong.push(`${name(e)} answers ${across} × ${down} px: left, right, up and down ${past.join(", ")}`);
    }
    const mine = room(e);
    for (const o of all) {
      if (o === e || o.contains(e) || e.contains(o)) continue;
      const apart = Math.hypot(...middle(o).map((v, i) => v - [x, y][i]));
      if (apart < 43.5 && panel(o) === panel(e)) wrong.push(`${name(e)} is ${apart.toFixed(1)} px from ${name(o)}`);
      const its = room(o);
      const [l, r, t, b] = [Math.max(mine.left, its.left), Math.min(mine.right, its.right), Math.max(mine.top, its.top), Math.min(mine.bottom, its.bottom)];
      if (r - l > 0.75 && b - t > 0.75 && beside((l + r) / 2, (t + b) / 2, e, o)) wrong.push(`${name(e)} and ${name(o)} share ${(r - l).toFixed(1)} × ${(b - t).toFixed(1)} px`);
    }
  }
  const amber = getComputedStyle(document.documentElement).getPropertyValue("--phos-b").trim();
  const filled = small.filter((e) => { const c = document.createElement("canvas").getContext("2d"); c.fillStyle = getComputedStyle(e).backgroundColor; return c.fillStyle === amber; });
  return {
    seen: small.map((e) => e.id || e.dataset.place || e.dataset.level || [...e.classList].filter((c) => !/^(btn|text|caps|fold|close|flat|small|go|is-yours|is-offer)$/.test(c)).join(".")),
    filled: [...new Map(filled.map((e) => [e.closest(".split") || e, e])).keys()].map((e) => (e.matches(".split") ? e.querySelector(".btn") : e).textContent.trim()),
    wrong,
  };
};

/** Which of the controls on the screen that `q` names answer a finger over
 *  less than 44 px, across or down, through their middles, each scrolled to
 *  first: by where a press lands, not by the box, which a small control
 *  answers round (parts.css). A press is taken to a whole pixel, so 43 of the
 *  44 is all of it. */
const UNDER_A_FINGER = (q) => [...document.querySelectorAll(q)].filter((e) => e.getClientRects().length).flatMap((e) => {
  e.scrollIntoView({ block: "nearest" });
  const r = e.getBoundingClientRect(), [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
  const run = (dx, dy) => { let n = 0; while (n < 44 && e.contains(document.elementFromPoint(x + dx * n, y + dy * n))) n += 0.5; return n; };
  const [across, down] = [run(1, 0) + run(-1, 0), run(0, 1) + run(0, -1)];
  return across < 43 || down < 43 ? [`${e.id ? `#${e.id}` : e.className} answers ${across} × ${down} px`] : [];
});

module.exports = { SMALL, UNDER_A_FINGER };
