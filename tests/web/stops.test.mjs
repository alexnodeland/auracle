// A level is pressed through one helper (stops.js), so what takes you there can
// change without every spec, screenshot and film changing with it. No other
// file names the page's own control, but the specs about moving between the
// levels and what draws or measures it.
//
//   node --test tests/web/stops.test.mjs      (part of `make web-check`)
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const require = createRequire(import.meta.url);
const { stopOf, STOPS, STOP_NAMES, MOVING, pressTo } = require("./stops.js");

/** The control's own names, as a selector or a class writes them. */
const NAMED = /(?<![\w-])(?:#rail\b|\.rail\b|rail-(?:stop|keys|puck|line|mid|branch|hint)\b)|getElementById\(["'`]rail["'`]\)/;

/** Who may name it, and why. */
const MAY = {
  "tests/web/stops.js": "the helper",
  "tests/web/stops.test.mjs": "this",
  "tests/web/shell_levels.spec.js": "about moving between the levels",
  "tests/web/shell_zoom.spec.js": "about moving between the levels",
  "tests/web/shell_phone.spec.js": "about where it stands on a phone and a tablet",
  "tests/web/bar_order.spec.js": "about its order",
  "www/video/films/launch/measure_app.mjs": "measures it, to be drawn on the film's stage",
  "www/video/stage/kit.js": "draws it on the film's stage",
};

const files = execFileSync("git", ["ls-files", "-co", "--exclude-standard", "--", "tests", "scripts", "www/*.mjs", "www/video"], { cwd: ROOT, encoding: "utf8" })
  .split("\n")
  .filter((f) => /\.(?:c?js|mjs|py|sh|json)$/.test(f) && !/package-lock\.json$/.test(f));

test("no spec, screenshot or film names the control of a level but those about it", () => {
  assert.ok(files.length > 200, `only ${files.length} files to look in`);
  const named = files.filter((f) => NAMED.test(readFileSync(join(ROOT, f), "utf8")));
  const stray = named.filter((f) => !(f in MAY));
  assert.deepEqual(stray, [], "press a level with `goLevel` or `stopOf` (tests/web/stops.js), and ask where you are with `atLevel`; only a file about the control itself goes in MAY, with why");
  assert.deepEqual(Object.keys(MAY).filter((f) => !named.includes(f)), [], "in MAY, and names it no longer: take it out");
});

test("the helper's own names are the control's", () => {
  for (const s of [stopOf("patch"), STOPS, STOP_NAMES, MOVING]) assert.match(s, NAMED);
  assert.match(stopOf("patch"), /"patch"/);
});

test("pressing the way to a level presses its control once", async () => {
  const pressed = [];
  await pressTo({ locator: (sel) => ({ click: async () => pressed.push(sel) }) }, "taste");
  assert.deepEqual(pressed, [stopOf("taste")]);
});
