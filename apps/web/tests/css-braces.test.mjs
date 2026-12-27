// Every brace in the app's stylesheets has its other half. A browser says
// nothing of one too many: it drops the rule that follows, whole. One left
// behind by a deleted block turned off Patch's rule for phones under 360 px.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const APP = new URL("../", import.meta.url);

/** The first brace without its other half, as a line number and what it is; or null. */
function odd(css) {
  const bare = css.replace(/\/\*[\s\S]*?\*\/|"[^"\n]*"|'[^'\n]*'/g, (m) => m.replace(/[^\n]/g, " "));
  const open = [];
  let line = 1;
  for (const c of bare) {
    if (c === "\n") line++;
    else if (c === "{") open.push(line);
    else if (c === "}" && !open.length) return `a } too many at line ${line}`;
    else if (c === "}") open.pop();
  }
  return open.length ? `a { never closed at line ${open[0]}` : null;
}

test("every brace in a stylesheet of the app is one of a pair", () => {
  const sheets = readdirSync(APP).filter((f) => f.endsWith(".css"));
  assert.ok(sheets.includes("style.css"));
  for (const f of sheets) assert.equal(odd(readFileSync(new URL(f, APP), "utf8")), null, f);
});

test("a brace too many, or one never closed, is found by its line", () => {
  assert.equal(odd("a { b: c }\n}\n"), "a } too many at line 2");
  assert.equal(odd("@media x {\n a { b: c }\n"), "a { never closed at line 1");
  assert.equal(odd('a::before { content: "}" } /* } */'), null);
});
