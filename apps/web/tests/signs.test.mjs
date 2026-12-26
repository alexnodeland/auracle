// No sign the app, the landing page or the guide types is one an iPhone draws
// as a colored picture (#790). iOS keeps emoji of its own for some of the signs
// typed here, and where no face in the font list has the plain form it draws
// that: ⚡ was yellow in the middle of green words, and ◼ black on black. The
// two are in a font of ours (www/brand/signs.py), second in every list. What a
// phone really draws is seen in Apple's Safari alone: Playwright's WebKit takes
// this Mac's fonts.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const ROOT = new URL("../../../", import.meta.url);
const read = (f) => readFileSync(new URL(f, ROOT), "utf8");
const SHEETS = ["apps/web/style.css", "www/landing/style.css", "www/theme/fonts/fonts.css"];
/** Signs that have an emoji and are drawn plain all the same, in all three
 *  lists: looked at in Safari on iOS 27.2 (iPhone 14 Pro Max, simulated). */
const PLAIN = "▶★☆✎⚠↗↔☐";
const OURS = [...(/^SIGNS = \{(.*)\}$/m.exec(read("www/brand/signs.py"))?.[1] ?? "").matchAll(/"(\P{ASCII})":/gu)].map((m) => m[1]);

test("every sign typed that has an emoji is in our font, or known to be drawn plain", () => {
  const files = execFileSync("git", ["ls-files", "apps/web", "www/landing", "www/docs/src", "www/reference/src"], { cwd: ROOT, encoding: "utf8" })
    .split("\n").filter((f) => /\.(js|html|md)$/.test(f) && !/\/(tests|AGENTS|README|CLAUDE)\b/.test(f));
  assert.ok(files.length > 60, `${files.length} files read`);
  const ok = new Set([...PLAIN, ...OURS, "©"]); // © is a letter of every face's own
  const typed = files.flatMap((f) => read(f).split("\n").flatMap((line, i) =>
    [...line.matchAll(/\p{Extended_Pictographic}/gu)].filter(([c]) => !ok.has(c)).map(([c]) => `${f}:${i + 1} ${c}`)));
  assert.deepEqual(typed, [], "add it to www/brand/signs.py's font, or look at it on an iPhone and add it to PLAIN");
});

test("the font is asked for its signs and no others, by every stylesheet, and is second in every list", () => {
  assert.deepEqual(OURS, ["⚡", "◼"]);
  const want = OURS.map((c) => `U+${c.codePointAt(0).toString(16).toUpperCase()}`).sort().join(", ");
  for (const sheet of SHEETS) {
    const face = /@font-face\s*\{\s*font-family: "Auracle Signs";[^}]*\}/.exec(read(sheet))?.[0] ?? "";
    assert.equal(/unicode-range: ([^;]+);/.exec(face)?.[1], want, sheet);
  }
  for (const [name, { value }] of Object.entries(JSON.parse(read("www/brand/tokens.json")).fonts)) {
    assert.equal(value.split(", ")[1], '"Auracle Signs"', name);
  }
});
