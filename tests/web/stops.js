// Where a level is pressed: the one place outside the specs about moving
// between the levels that knows the page's own control for it. The specs
// (shell.js), the site's screenshots (www/capture-screens.mjs) and the films'
// recorder (www/video/tools/footage.mjs) all go through it, so the control can
// change and they follow. stops.test.mjs holds every other file to it.
//
// No dependency, so a tool outside tests/web can load it.

/** The control that goes to `level` (perform, patch, evolve, taste or
 *  learning), as a selector: for a locator, or for a press inside
 *  `page.evaluate`, handed in as its argument. A place's own (perform, evolve
 *  and taste) goes there from any other place, and from its deeper half. The
 *  deeper half's (patch, learning) is there to press at its place alone. */
const stopOf = (level) => (DEEPER[level] ? `#depth [data-level="${level}"]` : `#places [data-place="${level}"]`);
const DEEPER = { patch: "perform", learning: "taste" };

/** Matches while the page says you are at `level`, and no longer. */
const youAreAt = (level) => (level === "evolve" ? `${stopOf(level)}[aria-current="location"]` : `#depth .on [data-level="${level}"][aria-pressed="true"]`);

/** What holds the places: along the foot of a window held upright, or on the
 *  header's line. */
const STOPS = "#places";

/** The names written on them. */
const STOP_NAMES = "#places button";

/** Something matches while a move between two levels is on its way. */
const MOVING = "section.view.leaving";

/** Press the way to `level` from wherever you are: its place, and then, for a
 *  deeper half, the switch. Where you are already it presses nothing, as a
 *  press on your own place opens its other half; but the level has the keyboard
 *  then, as it does after a press. Waits for neither to land: shell.js's
 *  `goLevel` is the one that does. */
async function pressTo(page, level) {
  if (await page.locator(youAreAt(level)).count()) {
    return page.locator("section.view.on").evaluate((v) => {
      v.tabIndex = -1;
      v.focus({ preventScroll: true });
    });
  }
  const place = DEEPER[level] ?? level;
  if (!(await page.locator(`${stopOf(place)}[aria-current="location"]`).count())) await page.locator(stopOf(place)).click();
  if (!(await page.locator(youAreAt(level)).count())) await page.locator(stopOf(level)).click();
}

module.exports = { stopOf, youAreAt, STOPS, STOP_NAMES, MOVING, pressTo };
