// How far a control answers a press. A small control is painted 28 to 36 px
// tall and answers a finger across 44 (parts.css), so what a finger can press
// is measured where it lands, not by the control's box.

/** How far a press reaches the control `q`, in px across and down through its
 *  middle, where it is drawn now: nothing is scrolled to bring it in, as
 *  Playwright's own click would. 0 where something else is there. */
const pressed = (page, q) => page.evaluate((sel) => {
  const e = document.querySelector(sel);
  const r = e?.getBoundingClientRect();
  if (!r?.width) return [0, 0];
  const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
  const hit = (dx, dy) => e.contains(document.elementFromPoint(x + dx, y + dy));
  const run = (dx, dy) => { let n = 0; while (n < 100 && hit(dx * n, dy * n)) n += 0.5; return n; };
  return [[1, 0], [0, 1]].map(([dx, dy]) => Math.round(run(dx, dy) + run(-dx, -dy) - 0.5));
}, q);

module.exports = { pressed };
