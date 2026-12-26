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
const { stopOf, youAreAt, STOPS, STOP_NAMES, pressTo } = require("./stops.js");

/** The bar's own names, as a selector or a script writes them: the places, the
 *  switch between two halves, and what each button in them is known by. */
const NAMED = /#(?:places|depth)\b|getElementById\(["'`](?:places|depth)["'`]\)|\[data-place\b/;

/** Who may name it, and why. */
const MAY = {
  "tests/web/stops.js": "the helper",
  "tests/web/stops.test.mjs": "this",
  "tests/web/shell_levels.spec.js": "about moving between the levels",
  "tests/web/shell_phone.spec.js": "about where it stands on a phone and a tablet",
  "tests/web/bar.spec.js": "about it",
  "tests/web/header.spec.js": "measures the line it stands on",
  "tests/web/phone_fits.spec.js": "measures the lines it stands on",
  "tests/web/toasts_keep_clear.spec.js": "asks that no toast is over it",
  "www/video/films/launch/measure_app.mjs": "measures it, to be drawn on the film's stage",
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
  for (const sel of [stopOf("patch"), stopOf("perform"), youAreAt("evolve"), youAreAt("learning"), STOPS, STOP_NAMES]) assert.match(sel, NAMED);
  assert.match(stopOf("patch"), /"patch"/);
});

/** A page at `level`, with a bar that goes where levels.js says a press does. */
function pageAt(level) {
  const place = (l) => ({ patch: "perform", learning: "taste" })[l] ?? l;
  const pressed = [];
  const here = (sel) => sel === youAreAt(level) || sel === `${stopOf(place(level))}[aria-current="location"]`;
  return {
    pressed,
    get level() { return level; },
    locator: (sel) => ({
      count: async () => (here(sel) ? 1 : 0),
      evaluate: async () => {},
      click: async () => {
        pressed.push(sel);
        const to = /"(\w+)"/.exec(sel)[1];
        if (!sel.includes("data-place") || place(level) !== to) level = to;
        else level = { perform: "patch", patch: "perform", taste: "learning", learning: "taste" }[level] ?? level;
      },
    }),
  };
}

test("the way to every level, from every level: a place, then the switch, and nothing where you are", async () => {
  const LEVELS = ["perform", "patch", "evolve", "taste", "learning"];
  for (const from of LEVELS) for (const to of LEVELS) {
    const page = pageAt(from);
    await pressTo(page, to);
    assert.equal(page.level, to, `${to} from ${from}`);
    assert.ok(page.pressed.length <= 2, `${to} from ${from} in ${page.pressed.length}`);
    if (from === to) assert.deepEqual(page.pressed, []);
  }
  const page = pageAt("evolve");
  await pressTo(page, "learning");
  assert.deepEqual(page.pressed, [stopOf("taste"), stopOf("learning")]);
});
