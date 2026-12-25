// The published copy of the app is the app without its comments, and nothing
// else (www/leanplay.mjs, #763). Run by `make web-check`.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { differs, lean, main } from "./leanplay.mjs";

/** Without its comments, and found to be the same code. */
function published(source, file = "a.js") {
  const out = lean(source, file);
  assert.equal(differs(source, out, file), null);
  return out;
}

test("a script's comments go, and every line stays where it was", () => {
  assert.equal(
    published("// what it does\nconst a = 1; // one\n/** Two\n *  lines. */\nfunction f(/* n */ b) {\n  // inside\n  return b;\n}\n"),
    "\nconst a = 1;\n\n\nfunction f( b) {\n\n  return b;\n}\n",
  );
});

test("what looks like a comment in a string, a template or a regular expression is not one", () => {
  const code = 'const u = "https://a.b/*c*/"; const r = /[/*]\\/\\/ x/g; const q = 4 / 2 / 1;\nconst w = `// kept\n  /* kept */ ${u} // kept`;\n';
  assert.equal(published(code), code);
  assert.equal(published("const w = `// kept ${/* gone */ 1} /* kept */`;\n"), "const w = `// kept ${ 1} /* kept */`;\n");
});

test("a license stays whole, and so does a line that is marked to", () => {
  for (const kept of ["/*! v1 */", "/** @license MIT */", "/* Copyright 2026 A. Person */", "// SPDX-License-Identifier: MIT", "//! where the source is"]) {
    assert.equal(published(`${kept}\n\n// not this\nf();\n`), `${kept}\n\n\nf();\n`);
  }
  const mit = "// Copyright (c) 2026 A. Person\n// Permission is hereby granted, free of charge\n";
  assert.equal(published(`${mit}\n// not this\nf();\n`), `${mit}\n\nf();\n`);
  assert.equal(published("/*! kept */\na { color: red; } /* not this */\n", "a.css"), "/*! kept */\na { color: red; }\n");
});

test("a comment with no space on either side stays, where taking it out would join two names", () => {
  assert.equal(published("a/**/.b { color: red; }\n", "a.css"), "a/**/.b { color: red; }\n");
  assert.equal(published("typeof/**/x;\n"), "typeof/**/x;\n");
});

test("a stylesheet keeps the spaces that mean something, and what is in its strings and addresses", () => {
  const css = '.a /* why */ .b { content: "/* kept */"; }\n/* two\n   lines */\n.c { background: url(https://a.b/*.png); }\n';
  assert.equal(published(css, "a.css"), '.a  .b { content: "/* kept */"; }\n\n\n.c { background: url(https://a.b/*.png); }\n');
  assert.match(differs(".a .b { }", ".a.b { }", "a.css"), /"\." on line 1, after a space/);
});

test("one token that is not the source's stops it, and so does a line that moved", () => {
  const source = "function f(a) {\n  return a + 1.0;\n}\nf('x');\n";
  for (const [was, is, said] of [
    ["a + 1.0", "a - 1.0", /a\.js: the source has "\+" on line 2, and the published copy "-" on line 2/],
    ["1.0", "1", /"1\.0" on line 2.*"1" on line 2/], // the same number, and still not what was written
    ["'x'", '"x"', /"'x'" on line 4/],
    ["f('x');", "f('x')", /";" on line 4, and the published copy nothing more/],
    ["return a", "return\n  a", /"a" on line 2.*"a" on line 3/], // every token the same, and it returns nothing
    ["f('x');\n", "f('x');\ng();\n", /the source has nothing more, and the published copy "g" on line 5/],
  ]) {
    assert.match(differs(source, source.replace(was, is), "a.js"), said);
  }
  assert.match(differs("const w = `a // b`;", "const w = `a`;", "a.js"), /a \/\/ b/);
  assert.match(differs("/*! MIT */\nf();\n", "\nf();\n", "a.js"), /lost a comment that travels with it, "\/\*! MIT \*\/" on line 1/);
  assert.match(differs(".a { margin: 0 1px; }", ".a { margin: 0 2px; }", "a.css"), /"1px" on line 1/);
});

test("the engine's glue keeps each export at the start of its line, where live-audio.js looks for it", () => {
  const glue = "/* @ts-self-types=\"./a.d.ts\" */\n\n/**\n * A voice.\n */\nexport class LivePoly {\n}\n/** @param {number} n */\nexport function f(n) {\n}\nexport { f as default };\n";
  assert.deepEqual(published(glue).match(/^export (class|function|\{)/gm), ["export class", "export function", "export {"]);
});

test("a build goes on only when every file of the copy is the app's", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "leanplay-"));
  t.after(() => rmSync(dir, { recursive: true }));
  const files = { "main.js": "// one\nmain();\n", "style.css": "/* two */\na { top: 0; }\n", "pkg/auracle_wasm.js": "/** three */\nexport function g() {}\n" };
  const copy = (to, over = {}) => {
    mkdirSync(join(dir, to, "pkg"), { recursive: true });
    for (const [name, text] of Object.entries({ ...files, ...over })) writeFileSync(join(dir, to, name), text);
    return join(dir, to);
  };
  const app = copy("app");
  t.mock.method(console, "log", () => {});
  const good = copy("good");
  main(app, good);
  assert.deepEqual(Object.keys(files).map((f) => readFileSync(join(good, f), "utf8")), ["\nmain();\n", "\na { top: 0; }\n", "\nexport function g() {}\n"]);
  assert.equal(readFileSync(join(app, "main.js"), "utf8"), files["main.js"]);
  assert.throws(() => main(app, copy("bad", { "main.js": "// one\nother();\n" })), /main\.js: the source has "main" on line 2/);
  assert.throws(() => main(app, copy("cut", { "style.css": "/* two" })), SyntaxError);
});

test("main.js is published with a first line that says where its comments are", () => {
  const source = readFileSync(new URL("../apps/web/main.js", import.meta.url), "utf8");
  const out = published(source, "main.js");
  assert.match(out, /^\/\/! .*https:\/\/github\.com\/alexnodeland\/auracle\/.*\n/);
  assert.ok(out.length < source.length / 1.5, `${out.length} of ${source.length} characters`);
});
