#!/usr/bin/env node
// Take the comments out of a built copy of the instrument.
//
//     node www/leanplay.mjs apps/web site/play     (run by `make site-play`)
//
// The app has no build step: what is served is what is written, and more than
// half of what a first visit downloaded in scripts was comments. So the copy
// the site publishes goes out without them, and nothing else in it changes.
// The repo, `make serve`, the specs and the films keep the files as written.
//
// A parser says what is a comment (the specs' lint's own for a script,
// csstools' tokenizer for a stylesheet), never a pattern: `//` is also in
// strings, templates and regular expressions, and the audio thread's code is
// a template. The line breaks inside a comment stay where it was. They
// compress to almost nothing, and an error in a player's console then names
// the source's own line, with no source map.
//
// What stays: a comment that must travel with its file (a license, or one
// opened with `!`, as main.js's first line is), and one with no space on
// either side, where taking it out would make one name of two.
//
// Then the check, whatever the first half did: each published file is read
// back beside the repo's, and the two must have the same tokens, spelled the
// same, in the same order and on the same lines, or the build stops. It is
// the line that says a `return` still ends where it did.
//
// main.js and the stylesheets are stamped after this, with the hash of what
// is published (www/stamppage.py). The modules carry pkg/build.json's stamp,
// which is over the sources: when only this tool changes, their bytes change
// and their addresses don't. A browser may then run an old copy of one beside
// a new copy of another for as long as the host lets it keep a file (ten
// minutes on Pages). By the check they are the same code, so any mix runs.
import { readFileSync, readdirSync, realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";
import { cssTokens, parse } from "../tests/web/source.mjs";

/** What must travel with its file, in the words the minifiers agree on. */
const TRAVELS = /^\/[/*]!|@licen[cs]e|@preserve|copyright|SPDX-/i;

/** A script or a stylesheet as its parser reads it: its comments, each with
 *  its place, and its tokens, each as it is spelled, with its line and, in a
 *  stylesheet, whether a space comes before it (`a .b` is not `a.b`). */
function read(text, file) {
  if (!file.endsWith(".css")) {
    const code = parse(text, file);
    const at = ({ type, range: [from, to], loc }) => ({ type, text: text.slice(from, to), from, to, line: loc.start.line });
    return { comments: code.getAllComments().map(at), tokens: code.ast.tokens.map(at) };
  }
  const comments = [];
  const tokens = [];
  let line = 1;
  let space = false;
  const onParseError = (e) => { throw new SyntaxError(`${file}:${line}: ${e.message}`); };
  for (const [type, spelled, from, last] of cssTokens({ css: text }, { onParseError })) {
    const token = { type, text: spelled, from, to: last + 1, line };
    if (type === "comment") comments.push(token);
    else if (type === "whitespace-token") space = true;
    else {
      tokens.push({ ...token, space });
      space = false;
    }
    line += spelled.split("\n").length - 1;
  }
  return { comments, tokens };
}

/** The comments that travel, and the rest. `//` lines with nothing between
 *  them are one comment: a license is rarely one line long. */
function sorted(text, comments) {
  const runs = [];
  for (const c of comments) {
    const above = runs.at(-1)?.at(-1);
    const goesOn = above?.text.startsWith("//") && c.text.startsWith("//") && /^[ \t]*\n[ \t]*$/.test(text.slice(above.to, c.from));
    if (goesOn) runs.at(-1).push(c);
    else runs.push([c]);
  }
  const travels = (run) => run.some((c) => TRAVELS.test(c.text));
  return { stay: runs.filter(travels).flat(), go: runs.filter((run) => !travels(run)).flat() };
}

/** `text` without its comments, every line where it was. */
export function lean(text, file) {
  let out = "";
  let at = 0;
  for (const c of sorted(text, read(text, file).comments).go) {
    const [before, after] = [text[c.from - 1] ?? "\n", text[c.to] ?? "\n"];
    if (/\S/.test(before) && /\S/.test(after)) continue;
    const breaks = c.text.replace(/[^\n]+/g, "");
    const code = text.slice(at, c.from);
    out += (breaks || after === "\n" ? code.replace(/[ \t]+$/, "") : code) + breaks;
    at = c.to;
  }
  return out + text.slice(at);
}

/** The first thing in which a published file is not its source, or null. */
export function differs(source, published, file) {
  const [was, is] = [read(source, file), read(published, file)];
  const same = (a, b) => a && b && ["type", "text", "line", "space"].every((k) => a[k] === b[k]);
  const say = (t) => (t ? `${JSON.stringify(t.text.slice(0, 60))} on line ${t.line}${t.space ? ", after a space" : ""}` : "nothing more");
  for (let i = 0; i < Math.max(was.tokens.length, is.tokens.length); i++) {
    if (!same(was.tokens[i], is.tokens[i])) return `${file}: the source has ${say(was.tokens[i])}, and the published copy ${say(is.tokens[i])}`;
  }
  const kept = new Set(is.comments.map((c) => c.text));
  const lost = sorted(source, was.comments).stay.find((c) => !kept.has(c.text));
  return lost ? `${file}: the published copy has lost a comment that travels with it, ${say(lost)}` : null;
}

/** The files a player's browser reads as code: the app's own, and the
 *  engine's glue. `tests/` is copied with them, and nobody's page loads it. */
const code = (dir) => [...readdirSync(dir).filter((f) => /\.(js|css)$/.test(f)).sort(), "pkg/auracle_wasm.js"];

export function main(source, built) {
  const files = code(source);
  const sizes = () => files.reduce((sum, f) => sum + gzipSync(readFileSync(join(built, f))).length, 0) / 1000;
  const before = sizes();
  for (const f of files) writeFileSync(join(built, f), lean(readFileSync(join(built, f), "utf8"), f));
  const wrong = files.map((f) => differs(readFileSync(join(source, f), "utf8"), readFileSync(join(built, f), "utf8"), f)).filter(Boolean);
  if (wrong.length) throw new Error(`${built} is not ${source} without its comments:\n  ${wrong.join("\n  ")}`);
  console.log(`  ${built}: ${files.length} scripts and stylesheets without their comments, ${before.toFixed(0)} kB compressed to ${sizes().toFixed(0)}, the same code line for line`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const [source, built] = process.argv.slice(2);
  if (!built) throw new Error("usage: node www/leanplay.mjs <the app> <a copy of it>");
  main(source, built);
}
