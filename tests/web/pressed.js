// How far a control answers a press. A small control is painted 28 to 36 px
// tall and answers a finger across 44 (parts.css), so what a finger can press
// is measured where it lands, not by the control's box.
const { expect } = require("@playwright/test");

/** How far a press reaches the control `q`, in px across and down through its
 *  middle, where it is drawn now: nothing is scrolled to bring it in, as
 *  Playwright's own click would. 0 where something else is there: so it waits
 *  for a message to go, which for its seconds stands over the top of a level (a
 *  phone on its side, #782) or over a line of the header's. */
async function pressed(page, q) {
  await expect(page.locator("#toasts .toast"), "no message is up").toHaveCount(0, { timeout: 20_000 });
  return page.evaluate(REACH, q);
}
const REACH = (sel) => {
  const e = document.querySelector(sel);
  const r = e?.getBoundingClientRect();
  if (!r?.width) return [0, 0];
  const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
  const hit = (dx, dy) => e.contains(document.elementFromPoint(x + dx, y + dy));
  const run = (dx, dy) => { let n = 0; while (n < 100 && hit(dx * n, dy * n)) n += 0.5; return n; };
  return [[1, 0], [0, 1]].map(([dx, dy]) => Math.round(run(dx, dy) + run(-dx, -dy) - 0.5));
};

module.exports = { pressed };
