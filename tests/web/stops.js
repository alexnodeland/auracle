// Where a level is pressed: the one place outside the specs about moving
// between the levels that knows the page's own control for it. The specs
// (shell.js), the site's screenshots (www/capture-screens.mjs) and the films'
// recorder (www/video/tools/footage.mjs) all go through it, so the control can
// change and they follow. stops.test.mjs holds every other file to it.
//
// No dependency, so a tool outside tests/web can load it.

/** The control that goes to `level` (perform, patch, evolve, taste or
 *  learning), as a selector: for a locator, or for a press inside
 *  `page.evaluate`, handed in as its argument. It is `aria-current="location"`
 *  while you are there. */
const stopOf = (level) => `.rail-stop[data-level="${level}"]`;

/** What holds them: along the foot of a phone held upright, or at the side. */
const STOPS = "#rail";

/** The names written on them, where they are written. */
const STOP_NAMES = "#rail .rl";

/** Something matches while a move between two levels is on its way. */
const MOVING = "#rail.traveling";

/** Press the way to `level` from wherever you are. Waits for nothing: shell.js's
 *  `goLevel` is the one that waits for the move to land. */
async function pressTo(page, level) {
  await page.locator(stopOf(level)).click();
}

module.exports = { stopOf, STOPS, STOP_NAMES, MOVING, pressTo };
