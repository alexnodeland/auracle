#!/usr/bin/env node
// Shows that a move is only a move (ADR-030 rule 5, Plan-012): what left
// main.js between two commits, where it arrived, and whether it is the same.
//
//   node moved.mjs [base] [head]     base: where this branch left origin/main;
//                                    head: the files as they are now
//   node moved.mjs --from apps/web/perform.js [base] [head]
//   node moved.mjs --pr [base] [head]   the same report; what a PR took out or
//                                    changed on the way is said, and it exits
//                                    1 only for what can't be right (WRONG)
//
// What left is every statement at main.js's top level that it no longer has:
// a declaration, or one that only does something (a listener, a loop, a
// call). Each is looked for in the app's other scripts, at any depth, since a
// part's code arrives inside its `createX(host)`, but not inside a function
// main.js already had by name: a `sync()` in there was there before. It is
// compared token by token, and its comments word by word (the ones above it,
// in it and after it), so a new indent or a comment wrapped again is no
// difference. `export` is none either. Then every name in it that was
// main.js's is looked up where it now is: declared beside it, having moved
// too; imported, and from which file; or through `host`. These are named and
// are no fault.
//
// WHAT CROSSES `host`. In a part, `host.x` is whatever main.js's
// `createX({ … })` hands over as `x`, so that is what it is compared as: `x`
// handed over as it is, a function that gives it (`x: () => x`, and then only
// `host.x()` is `x`), one that calls it (`x: (a) => x(a)`), or a getter.
// Anything else isn't main.js's `x`. What the part's `return { … }` has is read
// the same way, for what main.js takes back.
//
// WHAT IT PROVES, when it exits 0: everything that left main.js is in another
// script, once, with the same words in the same order, and each name in it is
// the thing it was, as far as the app's own scripts say: what moved beside
// it, or what the file it is taken from exports. It exits 1 when it isn't so,
// and says how:
//   - something arrived nowhere, or arrived changed (both texts are printed);
//   - a name in it now means nothing there, or means something else there: the
//     browser finds out when the line runs, or never does (`status` and `name`
//     are the window's own);
//   - a name is asked of a file that exports no such name. An `import()`
//     gives undefined for it and says nothing;
//   - a variable is taken from an `import()` by a file that then keeps the
//     value it had, while the file that has it now goes on changing it;
//   - a name is there, and is another thing: taken from a file that has its
//     own by that name, or under another's name, here or in main.js's list;
//   - main.js still uses a name that left, and has nothing by it, or gives it
//     a value, which an import can't be given and a part would not hear of; or
//     it still declares a variable that a part now has as well;
//   - a part asks its host for a name main.js doesn't hand it, or is handed
//     another thing by that name, the value it had then of one that goes on
//     changing, a function where the value was read, or a call that drops
//     arguments;
//   - main.js takes from a part a name it doesn't return, another thing by
//     that name, or a copy of a variable the part goes on changing;
//   - two things that run as their file loads arrived in the other order, and
//     one needs what the other does;
//   - a file no longer exports a name another script takes from it.
// What crosses is also printed for each part something moved to, both ways, by
// name, with what is new, what is never used and what is never taken.
//
// WHAT IT DOESN'T:
//   - what a list that isn't written out in the call has, what is asked of a
//     host passed on whole, or what one part takes from another it is handed
//     (`host.perform().x`).
//   - that a name handed over as it is has a value by then: `const x` further
//     down has none, and the start fails.
//   - what now runs earlier or later than the rest of main.js did. The
//     start's specs show that.
//   - whether what moved runs at all: what is new around it is listed, with
//     the rest, and `if (false)` is only a line of that list.
//
// So then, whatever it exits with, it lists all that changed in the app's
// scripts and is not the move, with its lines of code: the statements that
// are new, gone or changed, what is new around what moved, and what runs as
// its file loads and now has another turn. A reviewer reads that list, and what
// crosses. They need not read again what left and arrived.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { codeLines, parse } from "./source.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "..");
const APP = "apps/web/";

// ---------- a source, in units ----------

// A line drawn over a section, or its title: it stays with the section, not
// with the first thing under it.
const HEADING = /^\s*(-{3,} .+ -{3,}|[=-]{20,})\s*$/;
const words = (comments) => comments.map((c) => c.value.split("\n").map((l) => l.replace(/^\s*\*+(?=\s|$)/, "")).join(" ")).join(" ").split(/\s+/).filter(Boolean).join(" ");

/** The names a pattern declares. */
function namesIn(p) {
  if (!p) return [];
  if (p.type === "Identifier") return [p.name];
  if (p.type === "ObjectPattern") return p.properties.flatMap((x) => namesIn(x.type === "RestElement" ? x.argument : x.value));
  if (p.type === "ArrayPattern") return p.elements.flatMap(namesIn);
  if (p.type === "AssignmentPattern") return namesIn(p.left);
  if (p.type === "RestElement") return namesIn(p.argument);
  return [];
}

function* nodes(code, node) {
  yield node;
  for (const key of code.visitorKeys[node.type] || []) {
    for (const child of [node[key]].flat()) if (child) yield* nodes(code, child);
  }
}

// What makes a part (ADR-030): `createX(host)`, at its file's top level.
const PART = /^create[A-Z]/;
const functionOf = (u) => [u.own.declarations?.[0].init ?? u.own].find((n) => /Function/.test(n.type));

/** One script read: its statements at the top level (`top`) and at any depth
 *  (`all`), each a unit; its comments that belong to none; and what each name
 *  in it refers to (`refs`, by where it is written). */
function read(text, file) {
  const code = parse(text, file);
  const refs = new Map();
  for (const s of code.scopeManager.scopes) for (const r of s.references) refs.set(r.identifier.range[0], r);
  // `x`, `x: x` and `x: host.x` are the same property: where its value starts.
  const sameProperty = new Map();
  const lists = [code.ast.body];
  const makes = [];
  for (const n of nodes(code, code.ast)) {
    if (n.type === "BlockStatement" || n.type === "StaticBlock") lists.push(n.body);
    if (n.type === "SwitchCase") lists.push(n.consequent);
    if (n.type === "Property" && !n.shorthand && !n.computed) {
      const value = n.value.type === "CallExpression" ? n.value.callee : n.value;
      if ((value.property ?? value).name === n.key.name) sameProperty.set(n.key.range[0], value.range[0]);
    }
    if (n.type === "CallExpression" && PART.test((n.callee.property ?? n.callee).name)) makes.push(n);
  }
  const src = { file, code, refs, sameProperty, makes, origins: new Map() };
  const unitsOf = (list) => list.map((n) => unit(src, n));
  src.top = unitsOf(code.ast.body);
  src.all = [...src.top, ...lists.slice(1).flatMap(unitsOf)];
  src.parts = new Map(src.top.filter((u) => PART.test(u.names[0]) && functionOf(u)).map((u) => [u.names[0], functionOf(u)]));
  // A part's function is a frame: what stands by itself in it does so there.
  const isPart = (u) => src.parts.has(u.names[0]) && functionOf(u).body.type === "BlockStatement";
  const outer = src.top.flatMap((u) => (isPart(u) ? src.all.filter((x) => functionOf(u).body.body.includes(x.node)) : [u]));
  const taken = new Set([...src.top, ...outer].flatMap((u) => [...u.above, ...u.after]));
  const loose = code.getAllComments().filter((c) => !taken.has(c) && !outer.some((u) => c.range[0] >= u.range[0] && c.range[1] <= u.range[1]));
  src.loose = [];
  for (const c of loose) {
    const last = src.loose.at(-1);
    const heading = HEADING.test(c.value);
    if (last && !heading && !last.heading && last.comments.at(-1).loc.end.line === c.loc.start.line - 1) last.comments.push(c);
    else src.loose.push({ comments: [c], heading, line: c.loc.start.line });
  }
  for (const b of src.loose) b.text = words(b.comments);
  src.scope = code.scopeManager.globalScope.childScopes[0];
  return src;
}

/** A statement and the comments that go with it: those on the lines right
 *  above, up to a blank line or a section's heading, and one after it on its
 *  last line. */
function unit(src, node) {
  const { code } = src;
  const own = /^Export(Named|Default)Declaration$/.test(node.type) && node.declaration ? node.declaration : node;
  const before = code.getTokenBefore(node);
  const above = [];
  let line = node.loc.start.line;
  for (const c of code.getCommentsBefore(node).reverse()) {
    if (c.loc.end.line < line - 1 || HEADING.test(c.value) || (before && before.loc.end.line === c.loc.start.line)) break;
    above.unshift(c);
    line = c.loc.start.line;
  }
  const after = code.getCommentsAfter(node).filter((c) => c.loc.start.line === node.loc.end.line);
  const names = own.type === "VariableDeclaration" ? own.declarations.flatMap((d) => namesIn(d.id)) : own.id ? [own.id.name] : [];
  // `const { a, b } = from`: a list of names, which is one statement still
  // when a name joins or leaves it.
  const list = own.type === "VariableDeclaration" && own.declarations.some((d) => d.id.type !== "Identifier");
  return { src, node, own, names, list, above, after, line: node.loc.start.line, range: node.range };
}

const label = (u) => (u.names.length && !u.list ? u.names.join(", ") : `\`${u.src.code.getText(u.node).split("\n")[0].slice(0, 70)}\``);

// `return` with nothing after it on its line returns nothing, and `++` on a
// line of its own is the next line's: the same tokens, and another meaning.
const ENDS_ITS_LINE = /^(return|throw|break|continue|yield|async)$/;
const STEP = /^(\+\+|--)$/;

/** What a unit says, in order: a token each, and a run of comments as their
 *  words. A name `x` that main.js had (`mains`) and the part asks its host for
 *  is one item with the value `x`, however it is reached: `host.x`, or `x`
 *  taken from the host before, and with its `()` where main.js hands over a
 *  function that gives it (`handed`, by name). */
function items(u, mains = null, handed = null) {
  const { code, sameProperty, refs } = u.src;
  const out = [];
  let run = [];
  const flush = () => {
    if (run.length) out.push({ v: `// ${words(run)}`, comment: true, range: [run[0].range[0], run.at(-1).range[1]] });
    run = [];
  };
  const toks = [...u.above, ...code.getTokens(u.own, { includeComments: true }), ...u.after];
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (t.type === "Line" || t.type === "Block") {
      run.push(t);
      continue;
    }
    flush();
    let j = i;
    if (sameProperty.has(t.range[0]) && sameProperty.get(t.range[0]) === toks[i + 2]?.range[0]) j = i + 2;
    const ask = mains && refs.has(toks[j].range[0]) ? asks(u.src, refs.get(toks[j].range[0]), u) : null;
    if (mains?.has(ask?.key)) {
      const end = j + (ask.apart ? 0 : 2);
      const given = handed?.get(ask.key)?.how === ASKED && toks[end + 1]?.value === "(" && toks[end + 2]?.value === ")";
      i = given ? end + 2 : end;
      out.push({ v: ask.key, host: true, range: [t.range[0], toks[i].range[1]] });
    } else if (j > i) {
      i = j - 1; // the value says it
    } else {
      const beside = (k, by) => (/^(Line|Block)$/.test(toks[k]?.type) ? beside(k + by, by) : toks[k]);
      const [next, last] = [beside(i + 1, 1), beside(i - 1, -1)];
      // A comma after the last of a list, unless it is a hole in an array.
      if (t.value === "," && /^[)\]}]$/.test(next?.value) && !/^[,[]$/.test(last?.value)) continue;
      const parted = (ENDS_ITS_LINE.test(t.value) && next && next.loc.start.line > t.loc.end.line) || (STEP.test(t.value) && last && last.loc.end.line < t.loc.start.line);
      out.push({ v: parted ? `${t.value} (its line ends)` : t.value, range: t.range });
    }
  }
  flush();
  return out;
}

/** The same, kept: what a statement says where nothing reaches it by `host`. */
const plain = (u) => (u.plain ??= items(u));
/** Are two statements near enough in length to be one another? `host.x()` is
 *  five words where `x` is one, so what arrived can be `times` as long. */
const near = (u, v, times = 1.65) => Math.max(plain(u).length / plain(v).length, plain(v).length / plain(u).length) < times;

// ---------- two lists of items ----------

/** Where two lists differ, by Myers' shortest edit, which costs what the
 *  difference does and not what the lists do: `[a from, a to, b from, b to]`,
 *  and the pairs that agree. */
export function diff(a, b, same = (x, y) => x === y) {
  let head = 0;
  while (head < a.length && head < b.length && same(a[head], b[head])) head++;
  let tail = 0;
  while (tail < a.length - head && tail < b.length - head && same(a[a.length - 1 - tail], b[b.length - 1 - tail])) tail++;
  const n = a.length - head - tail;
  const m = b.length - head - tail;
  const pairs = [];
  for (let i = 0; i < head; i++) pairs.push([i, i]);
  if (n && m) {
    const v = new Map([[1, 0]]);
    const trace = [];
    let found = false;
    // Past this many edits it is another thing, and is one difference.
    for (let d = 0; d <= Math.min(n + m, 3000) && !found; d++) {
      trace.push(new Map(v));
      for (let k = -d; k <= d; k += 2) {
        let x = k === -d || (k !== d && v.get(k - 1) < v.get(k + 1)) ? v.get(k + 1) : v.get(k - 1) + 1;
        while (x < n && x - k < m && same(a[head + x], b[head + x - k])) x++;
        v.set(k, x);
        if (x >= n && x - k >= m) {
          found = true;
          break;
        }
      }
    }
    if (found) {
      const mid = [];
      let [x, y] = [n, m];
      for (let d = trace.length - 1; d >= 0 && (x > 0 || y > 0); d--) {
        const was = trace[d];
        const k = x - y;
        const from = k === -d || (k !== d && was.get(k - 1) < was.get(k + 1)) ? k + 1 : k - 1;
        const x0 = d === 0 ? 0 : was.get(from);
        const y0 = d === 0 ? 0 : x0 - from;
        while (x > x0 && y > y0) mid.push([head + --x, head + --y]);
        [x, y] = [x0, y0];
      }
      pairs.push(...mid.reverse());
    }
  }
  for (let i = tail; i > 0; i--) pairs.push([a.length - i, b.length - i]);
  const hunks = [];
  let [x, y] = [0, 0];
  for (const [i, j] of [...pairs, [a.length, b.length]]) {
    if (i > x || j > y) hunks.push([x, i, y, j]);
    [x, y] = [i + 1, j + 1];
  }
  return { hunks, pairs };
}

/** Two comments' differences: the words that differ, a few either side, and
 *  not the page of them a list of modules can be. */
function sayings(a, b) {
  const [x, y] = [a.split(" "), b.split(" ")];
  const near = 5;
  // Two that are close by are one place.
  const hunks = [];
  for (const [i, i2, j, j2] of diff(x, y).hunks) {
    const last = hunks.at(-1);
    if (last && i - last[1] <= 2 * near) [last[1], last[3]] = [i2, j2];
    else hunks.push([i, i2, j, j2]);
  }
  const part = (list, i, j) => `${i > near ? "… " : ""}${list.slice(Math.max(0, i - near), j + near).join(" ")}${j + near < list.length ? " …" : ""}`;
  return [hunks.map(([i, i2]) => part(x, i, i2)).join("\n"), hunks.map(([, , j, j2]) => part(y, j, j2)).join("\n")];
}

/** Two units against each other: the names it reaches through `host`, and
 *  each difference, as both texts and the line it is on. */
function against(was, now, mains, handed = null) {
  const a = plain(was);
  const b = items(now, mains, handed);
  // What a file says first is its own, with no blank line under it too.
  let first = "";
  if (mains && b[0].comment && !now.src.code.getTokenBefore(now.node)) {
    const own = a[0].comment ? a[0].v.slice(2) : "";
    if (b[0].v !== a[0].v && b[0].v.endsWith(own)) {
      first = b[0].v.slice(3, own ? -own.length : undefined);
      b.splice(0, 1, ...(own ? [{ ...b[0], v: a[0].v }] : []));
    }
  }
  const { hunks, pairs } = diff(a, b, (x, y) => x.v === y.v);
  // `host.x` stands for main.js's `x`, never for a property or a name of its
  // own by the same letters.
  const through = new Set();
  const sets = new Set();
  const wrong = [];
  for (const [i, j] of pairs) {
    if (!b[j].host) continue;
    if (!isMains(was.src, a[i].range[0])) wrong.push([i, i + 1, j, j + 1]);
    else (was.src.refs.get(a[i].range[0]).isWrite() ? sets : through).add(b[j].v);
  }
  const text = (u, list, i, j) => (j > i ? u.src.code.text.slice(list[i].range[0], list[j - 1].range[1]) : "");
  const line = (u, list, j) => u.src.code.getLocFromIndex((list[j] || list.at(-1)).range[0]).line;
  const differences = [...hunks, ...wrong].map(([i, i2, j, j2]) => {
    const comments = i2 === i + 1 && j2 === j + 1 && a[i].comment && b[j].comment;
    // Where one has nothing, what is beside it says where that is.
    const beside = (k, l) => a[k] && b[l] && !a[k].comment && !b[l].comment && line(now, b, l) === line(now, b, j);
    const [l, r] = i !== i2 && j !== j2 ? [0, 0] : [beside(i - 1, j - 1) ? 1 : 0, beside(i2, j2) ? 1 : 0];
    const [before, after] = comments ? sayings(a[i].v, b[j].v) : [text(was, a, i - l, i2 + r), text(now, b, j - l, j2 + r)];
    return { was: before, now: after, line: line(now, b, j), on: j2 > j ? [...codeLines(now.src.code, [b[j].range[0], b[j2 - 1].range[1]])] : [] };
  });
  return { through, sets, differences, first, agree: pairs.length / Math.max(a.length, b.length) };
}

// ---------- what a name is ----------

const isMains = (src, at) => {
  const v = src.refs.get(at)?.resolved;
  return !!v && v.scope === src.scope;
};
const appFile = (text) => /\.\/([\w-]+\.js)/.exec(text)?.[1] ?? null;

/** Where a declared name comes from: `{ import: file, key }` (a static
 *  import, or a name taken from an `import()`), `{ host: true, key }`, or
 *  `{ own: definition }`; a `key` of `*` is the whole of it. A static import
 *  is `live`: it follows the variable, where a name taken from an `import()`
 *  keeps the value it was given. */
function origin(src, v) {
  if (!src.origins.has(v)) src.origins.set(v, originOf(src, v));
  return src.origins.get(v);
}
function originOf(src, v) {
  const def = v.defs[0];
  if (def.type === "ImportBinding") return { import: appFile(def.parent.source.value), key: def.node.imported?.name ?? "*", live: true };
  // A part's first parameter, whatever it is called: `createX(host)`, or
  // `createX({ note, send })`, taken apart as it is handed over.
  const host = def.type === "Parameter" && [...src.parts.values()].includes(def.node) && bare(def.node.params[0]);
  if (host && host.name === v.name) return { host: true, key: "*" };
  if (host ? !namesIn(host).includes(v.name) : def.type !== "Variable" || !def.node.init) return { own: def };
  // The way to the name through the pattern: an index, a key, or both.
  let [pattern, value] = host ? [host, null] : [def.node.id, def.node.init];
  const key = [];
  while (pattern.type !== "Identifier") {
    if (pattern.type === "ArrayPattern") {
      const i = pattern.elements.findIndex((e) => namesIn(e).includes(v.name));
      const all = value && [...nodes(src.code, value)].find((n) => n.type === "ArrayExpression");
      if (all && !key.length) value = all.elements[i];
      pattern = pattern.elements[i];
    } else if (pattern.type === "ObjectPattern") {
      const p = pattern.properties.find((x) => namesIn(x.type === "RestElement" ? x.argument : x.value).includes(v.name));
      if (p.type === "RestElement") return { own: def };
      key.push(p.key.name ?? p.key.value);
      pattern = p.value;
    } else pattern = pattern.left ?? pattern.argument;
  }
  if (host) return key.length === 1 ? { host: true, key: key[0] } : { own: def };
  if (!value) return { own: def };
  const asked = [...nodes(src.code, value)].find((n) => n.type === "ImportExpression");
  if (asked) return { import: appFile(src.code.getText(asked)), key: key[0] ?? "*" };
  let root = value;
  while (root.type === "MemberExpression") root = root.object;
  if (root.type !== "Identifier" || (root === value && !key.length)) return { own: def };
  const from = src.refs.get(root.range[0])?.resolved;
  const up = from?.defs[0] ? origin(src, from) : null;
  const straight = value === root || (value.object === root && !key.length);
  // `const EDGE = host.GRID` is a constant of its own, that starts at another.
  if (up?.host && !key.length && value.property.name !== v.name) return { own: def };
  return up?.key === "*" && straight ? { ...up, live: false, key: key[0] ?? value.property.name } : { own: def };
}
const bare = (p) => (p?.type === "AssignmentPattern" ? p.left : p);

/** What a reference asks the host for: `host.x`, or `x` taken from it before
 *  (`apart`: the value it had then), outside the statement `u` it is in. Null
 *  for the host whole, for a statement's own, or for no host's. */
function asks(src, ref, u = null) {
  const o = ref.resolved?.defs[0] ? origin(src, ref.resolved) : {};
  if (!o.host) return null;
  if (o.key !== "*") return u && within(u, ref.resolved.defs[0].name) ? null : { key: o.key, apart: true, node: ref.identifier };
  const at = ref.identifier.parent;
  return at.type === "MemberExpression" && at.object === ref.identifier && !at.computed ? { key: at.property.name, node: at } : null;
}

// ---------- what crosses `host` ----------

// `host.x` in a part is what main.js's `createX({ … })` hands over as `x`, and
// what main.js takes from a part is what its `return { … }` has by that name.
// There are four ways to hand a name over, and `x` means another thing in each.
const AS_IT_IS = "as it is"; //          x             the value it has then
const ASKED = "asked for"; //            x: () => x    `x()` gives the value it has now
const CALLED = "called through"; //      x: (a) => x(a)
const LIVE = "read when it is wanted"; // get x() { return x; }

/** Each entry of an object written out: how it hands over a name, and which
 *  (`is` says what an expression is). Null when it isn't written out. */
function entries(code, list, is) {
  if (list?.type !== "ObjectExpression" || list.properties.some((p) => p.type !== "Property" || p.computed)) return null;
  return new Map(list.properties.map((p) => {
    const body = p.value.body?.type === "BlockStatement" ? p.value.body.body.length === 1 && p.value.body.body[0].argument : p.value.body;
    const written = (nodes) => nodes.map((n) => code.getText(n)).join();
    let [how, name] = [AS_IT_IS, is(p.value)];
    if (!name && p.value.params && !p.value.async && body) {
      if (body.type === "CallExpression" && written(body.arguments) === written(p.value.params)) [how, name] = [CALLED, is(body.callee)];
      else if (!p.value.params.length) [how, name] = [p.kind === "get" ? LIVE : ASKED, is(body)];
    }
    const takes = p.value.params?.some((x) => x.type === "RestElement") ? Infinity : p.value.params?.length;
    return [p.key.name ?? p.key.value, { how: name ? how : null, ...name, takes, text: code.getText(p).replace(/\s+/g, " ").slice(0, 90) }];
  }));
}

/** Is a variable given another value once what it is declared in has run, or
 *  after a place in it? */
const goesOn = (v, at = Infinity) => !!v?.references.some((r) => r.isWrite() && !r.init && (r.from.variableScope !== v.scope.variableScope || r.identifier.range[0] > at));

/** What a part's function returns, as `entries`; null when it can't be read. */
function returned(src, fn) {
  const is = (n) => (n.type === "Identifier" && src.refs.get(n.range[0])?.resolved?.defs[0] ? { v: src.refs.get(n.range[0]).resolved, name: n.name } : null);
  const out = fn.body.type === "BlockStatement" ? fn.body.body.findLast((n) => n.type === "ReturnStatement")?.argument : fn.body;
  return entries(src.code, (out && is(out)?.v.defs[0].node.init) ?? out, is);
}

/** What a file exports: each name, and its own name for it. */
function exportsOf(src) {
  const out = new Map();
  for (const n of src.code.ast.body) {
    if (n.type === "ExportNamedDeclaration") {
      for (const s of n.specifiers) out.set(s.exported.name, s.local.name);
      if (n.declaration) for (const name of n.declaration.declarations?.flatMap((d) => namesIn(d.id)) ?? [n.declaration.id.name]) out.set(name, name);
    }
    if (n.type === "ExportDefaultDeclaration") out.set("default", null);
  }
  return out;
}

/** Each part main.js makes (`createX({ … })`): the function that makes it,
 *  what it is handed by name, what it returns, and what main.js takes from it,
 *  apart or as `part.x`, with each place that uses it. `find` gives the script
 *  that has a part, from the file main.js has it from, or null. */
function partsMade(main, find) {
  const made = [];
  const holds = new Map(); // main.js's variable → the part it is
  const taken = new Map(); // main.js's variable → what the part returns by it
  const at = (n) => (n.type === "Identifier" ? main.refs.get(n.range[0])?.resolved : null);
  const add = (p, key, name, use, apart) => {
    if (!p.takes.has(name)) p.takes.set(name, { key, name, apart, uses: [] });
    if (use) p.takes.get(name).uses.push(use);
  };
  for (const node of main.makes) {
    const v = at(node.callee.object ?? node.callee);
    if (!v?.defs[0]) continue;
    const o = origin(main, v);
    const name = node.callee.property?.name ?? o.key ?? v.name;
    // `import(…).then((m) => m.createX(…))`: by its name alone.
    const src = o.import || v.defs[0].type === "Parameter" ? find(name, o.import) : null;
    const fn = src?.parts.get(name);
    if (!fn) continue;
    const p = { name, src, fn, node, line: node.loc.start.line, gives: returned(src, fn), takes: new Map() };
    made.push(p);
    const to = node.parent.type === "AwaitExpression" ? node.parent.parent : node.parent;
    const by = to.id ?? (to.type === "AssignmentExpression" ? to.left : null);
    if (by?.type === "Identifier") {
      holds.set(at(by), p);
      for (const r of at(by).references) {
        const m = r.identifier.parent;
        if (m.type === "MemberExpression" && m.object === r.identifier && !m.computed) add(p, m.property.name, m.property.name, m, false);
      }
    }
    for (const x of by?.type === "ObjectPattern" ? by.properties : []) {
      const mine = x.type === "Property" && at(bare(x.value));
      if (!mine) continue;
      add(p, x.key.name, mine.name, null, true);
      taken.set(mine, p.gives?.get(x.key.name));
      for (const r of mine.references) if (!r.init) add(p, x.key.name, mine.name, r.identifier, true);
    }
  }
  const is = (n) => {
    const v = at(n);
    if (v?.scope === main.scope) return { name: v.name, v, back: taken.get(v) };
    const p = n.type === "MemberExpression" && !n.computed && holds.get(at(n.object));
    return p ? { name: n.property.name, back: p.gives?.get(n.property.name) } : null;
  };
  for (const p of made) {
    p.handed = p.node.arguments.length ? entries(main.code, p.node.arguments[0], is) : new Map();
    // What came back as a function that gives `x` hands `x` on as one.
    for (const e of p.handed?.values() ?? []) if (e.back?.how === ASKED) e.how = e.how === AS_IT_IS || (e.how === CALLED && !e.takes) ? ASKED : null;
  }
  return made;
}

/** What a part asks its host for: each name, and whether it does without
 *  (`host.x?.()`, `host.x ?? y`, a default) wherever it asks; and the lines
 *  the host goes on whole from (`helper(host)`), past which nothing is known. */
function asked(p) {
  const out = new Map();
  p.whole = [];
  const add = (key, without) => out.set(key, (out.get(key) ?? true) && without);
  const apart = (pattern) => pattern.properties.forEach((x) => x.type === "Property" && add(x.key.name, x.value.type === "AssignmentPattern"));
  if (bare(p.fn.params[0])?.type === "ObjectPattern") apart(bare(p.fn.params[0]));
  for (const r of p.src.refs.values()) {
    if (!within({ range: p.fn.range }, r.identifier) || !r.resolved?.defs[0]) continue;
    const o = origin(p.src, r.resolved);
    if (!o.host || o.key !== "*") continue;
    const [ask, up] = [asks(p.src, r), r.identifier.parent];
    const by = ask?.node.parent;
    if (ask) add(ask.key, !!by.optional || (by.type === "LogicalExpression" && by.left === ask.node) || by.test === ask.node);
    else if (up.type === "VariableDeclarator" && up.id.type === "ObjectPattern") apart(up.id);
    else p.whole.push(up.loc.start.line);
  }
  return out;
}

/** Does a file give its variable `name` another value once it has loaded? */
const changes = (src, name) => goesOn(src.scope.set.get(name));

/** The statement that declares what a file exports as `key`. */
function exported(src, key) {
  const own = src && exportsOf(src).get(key);
  return own ? src.top.find((u) => u.names.includes(own)) : undefined;
}

/** Is one statement, or name, inside another? */
const within = (u, v) => v.range[0] >= u.range[0] && v.range[1] <= u.range[1];

/** The names a statement at the top level reads or changes as its file loads,
 *  and declares. Not those a function in it will, unless the function is
 *  called there and then, or handed to a call. None for a function. */
function atLoad(u) {
  if (/^(Function|Class)Declaration$/.test(u.own.type)) return new Set();
  const runs = (scope) => scope === u.src.scope || (/^(CallExpression|NewExpression)$/.test(scope.block.parent?.type) && runs(scope.upper.variableScope));
  const out = new Set(u.names);
  for (const r of u.src.refs.values()) {
    if (r.identifier.range[0] >= u.range[0] && r.identifier.range[1] <= u.range[1] && runs(r.from.variableScope)) out.add(r.identifier.name);
  }
  return out;
}

// ---------- the comparison ----------

/** What left `from` between two states of the app's scripts. `before` and
 *  `after` give a file's text (null for none), and `changed` lists the files
 *  that differ. Returns `moved` (each with where it is now, the names it
 *  reaches another way and its differences), `lost` (arrived nowhere),
 *  `faults` (sentences), `imports` (what `from` now takes from elsewhere:
 *  file to names) and `rest` (everything else that changed, to be read). */
export function compare({ before, after, changed, scripts = changed, from = `${APP}main.js` }) {
  const cache = new Map();
  const at = (side, file) => {
    const key = `${side === before ? "was" : "now"} ${file}`;
    if (!cache.has(key)) {
      const text = side(file);
      cache.set(key, text == null ? null : read(text, file));
    }
    return cache.get(key);
  };
  const none = { top: [], all: [], loose: [] };
  const was = at(before, from);
  const now = at(after, from);
  if (!was || !now) throw new Error(`${from} is not in both`);
  // main.js's own names, and whether each is a function (`host.x()` then
  // calls it, and otherwise asks for its value).
  const mains = new Map(was.top.flatMap((u) => u.names.map((name) => {
    const init = u.own.type === "VariableDeclaration" ? u.own.declarations.find((d) => d.id.name === name)?.init : u.own;
    return [name, { callable: /Function|Class/.test(init?.type ?? "") }];
  })));
  const rest = [];
  const faults = [];
  // In what arrived changed (`m`), a name may be another by intent.
  const meant = new Set();
  const fault = (text, m) => {
    if (m?.differences.length) meant.add(text);
    return faults.includes(text) || faults.push(text);
  };
  const say = (u) => (u.says ??= plain(u).map((x) => x.v).join(" "));
  const wasAs = new Map(); // a statement there is now → the one it was

  /** Pairs what a file had with what it has: the same as it was, then by
   *  name, then a list of names by the names, then a statement by likeness.
   *  Returns what is in one alone. */
  function pairUp(a, b, file) {
    const byText = new Map();
    for (const u of b) byText.set(say(u), [...(byText.get(say(u)) ?? []), u]);
    let gone = a.filter((u) => {
      const v = byText.get(say(u))?.shift();
      if (v) wasAs.set(v, u);
      return !v;
    });
    let fresh = [...byText.values()].flat();
    const pair = (match) => {
      for (const u of [...gone]) {
        const v = fresh.find((x) => match(u, x));
        if (!v) continue;
        gone = gone.filter((x) => x !== u);
        fresh = fresh.filter((x) => x !== v);
        wasAs.set(v, u);
        const { differences } = against(u, v, null);
        if (differences.length) rest.push({ file, line: differences[0].line, what: `${label(v)}, changed`, differences, lines: new Set(differences.flatMap((d) => d.on)).size });
      }
    };
    pair((u, v) => u.names.length > 0 && u.list === v.list && u.names.join() === v.names.join());
    pair((u, v) => u.list && v.list && u.names.some((x) => v.names.includes(x)));
    // The most alike first: two listeners can differ in a word.
    const nameless = (u, v) => !u.names.length && !v.names.length && u.own.type === v.own.type && near(u, v);
    const alike = gone.flatMap((u) => fresh.filter((v) => nameless(u, v)).map((v) => ({ u, v, agree: against(u, v, null).agree })));
    for (const { u, v } of alike.filter((x) => x.agree > 0.6).sort((x, y) => y.agree - x.agree)) pair((x, y) => x === u && y === v);
    return { gone, fresh };
  }

  const here = pairUp(was.top, now.top, from);
  const others = changed.filter((f) => f !== from && f.startsWith(APP) && /^[^/]+\.js$/.test(f.slice(APP.length)));
  const places = [];
  for (const file of others) {
    const [a, b] = [at(before, file) ?? none, at(after, file) ?? none];
    const had = new Set(a.all.map(say));
    // What main.js had by name it has, or it arrives as that: nothing in it
    // is an arrival of its own.
    const whole = b.all.filter((u) => u.names.some((name) => mains.get(name)?.callable));
    places.push({ file, a, b, open: b.all.filter((u) => !had.has(say(u)) && !whole.some((x) => x !== u && within(x, u))) });
  }

  const maker = at(after, `${APP}main.js`) ?? now;
  const made = partsMade(maker, (name, file) => (file ? at(after, `${APP}${file}`) : places.find((p) => p.b.parts?.has(name))?.b));
  /** The part a statement is in, if it is in one, as main.js makes it. */
  const partOf = (u) => {
    const [name, fn] = [...u.src.parts].find(([, f]) => f !== functionOf(u) && within({ range: f.range }, u)) ?? [];
    return fn && { name, src: u.src, made: made.filter((p) => p.fn === fn) };
  };

  // Where each thing that left has arrived: under its name, else as it was
  // word for word, else a statement most like it. The ones with a name first,
  // then the longest: what is inside one that arrived came with it, and is no
  // arrival of its own.
  const moved = [];
  const lost = [];
  const arrived = new Set();
  const long = (u) => (u.names.length ? Infinity : u.range[1] - u.range[0]);
  for (const u of here.gone.toSorted((x, y) => (long(x) === long(y) ? 0 : long(y) - long(x)))) {
    const open = places.flatMap((p) => p.open).filter((v) => v.own.type === u.own.type && ![...arrived].some((x) => x.src === v.src && within(x, v)));
    const found = (u.names.length ? open.filter((v) => v.names.join() === u.names.join()) : open.filter((v) => near(u, v, 6)))
      .map((v) => ({ v, ...against(u, v, mains, partOf(v)?.made[0]?.handed) }))
      .filter((m) => u.names.length || m.agree > 0.6)
      .sort((x, y) => x.differences.length - y.differences.length || y.agree - x.agree)[0];
    if (!found) {
      lost.push(u);
      continue;
    }
    arrived.add(found.v);
    wasAs.set(found.v, u);
    if (found.first) rest.push({ file: found.v.src.file, line: found.v.above[0].loc.start.line, what: `a comment, new: ${found.first.slice(0, 60)}`, lines: 0 });
    moved.push({ was: u, now: found.v, through: found.through, sets: found.sets, differences: found.differences, imports: new Map() });
  }

  moved.sort((x, y) => x.was.range[0] - y.was.range[0]);
  lost.sort((x, y) => x.range[0] - y.range[0]);

  // What each name main.js had is, where the code that uses it now is.
  const isExported = ({ import: file, key, live }, who, m) => {
    const src = file && at(after, `${APP}${file}`);
    if (!src) return fault(`${who} asks for ${file ?? "a file"} that is not there`, m);
    if (key === "*") return undefined;
    const names = exportsOf(src);
    if (!names.has(key)) return fault(`${who} takes \`${key}\` from ${file}, which exports no such name`, m);
    if (!live && changes(src, names.get(key))) fault(`${who} takes \`${key}\` from ${file} once, and ${file} goes on changing it`, m);
    return undefined;
  };
  // Is what a name now comes from what main.js had by it? What left is where
  // it arrived; what main.js had from a file is that file's, or was moved on
  // from it as it was.
  const isSame = ({ import: file, key }, name, who, m) => {
    const src = file && at(after, `${APP}${file}`);
    if (!src || key === "*" || !exportsOf(src).has(key)) return undefined; // said already, or a whole module
    const is = exported(src, key);
    const left = moved.find((m) => m.was.names.includes(name) && !m.was.list);
    if (left) return is === left.now || fault(`${who}: \`${name}\` is \`${key}\` of ${file}, and what left ${short(from)} is in ${short(left.now.src.file)}`, m);
    const { o, had } = hadFrom(name);
    if (!o || (o.import === file && o.key === key)) return undefined;
    return (had && is && say(had) === say(is)) || fault(`${who}: \`${name}\` is \`${key}\` of ${file}, and was \`${o.key}\` of ${o.import}`, m);
  };
  /** What main.js had a name from, where that was another file: which, and the
   *  statement there that declares it. */
  const hadFrom = (name) => {
    const v = was.scope.set.get(name);
    const o = v ? origin(was, v) : {};
    return o.import === undefined || o.key === "*" ? {} : { o, had: exported(at(before, `${APP}${o.import}`), o.key) };
  };
  for (const m of moved) {
    const [a, b] = [m.was, m.now];
    const who = `${label(b)} (${b.src.file}:${b.line})`;
    for (const name of m.sets) fault(`${who} sets \`host.${name}\`: what it changes has an owner, who is told what happened (ADR-030 rule 3)`, m);
    const used = new Map(); // a name in it that was main.js's → was it given a value there?
    for (const r of a.src.refs.values()) {
      if (!within(a, r.identifier) || !isMains(a.src, r.identifier.range[0]) || a.names.includes(r.identifier.name)) continue;
      used.set(r.identifier.name, used.get(r.identifier.name) || r.isWrite());
    }
    const seen = new Set();
    for (const r of b.src.refs.values()) {
      const name = r.identifier.name;
      if (!within(b, r.identifier) || seen.has(name)) continue;
      const v = r.resolved;
      if (v?.defs[0] && !used.has(name) && origin(b.src, v).host && origin(b.src, v).key === "*") continue;
      if (v?.defs[0] && within(b, v.defs[0].name)) continue; // its own
      seen.add(name);
      if (!used.has(name)) {
        // It was the page's (`document`), or it is new here: only the first
        // can have changed its meaning without a word changing.
        const wasPages = [...a.src.refs.values()].some((x) => x.identifier.name === name && within(a, x.identifier) && !x.resolved?.defs[0]);
        if (wasPages && v?.defs[0]) fault(`${who}: \`${name}\` was the page's, and is ${b.src.file}'s own there`, m);
        continue;
      }
      if (!v?.defs[0]) {
        fault(`${who}: \`${name}\` was ${short(from)}'s, and nothing there has that name`, m);
        continue;
      }
      const o = origin(b.src, v);
      if (o.import !== undefined) {
        m.imports.set(name, o.import);
        isExported(o, who, m);
        isSame(o, name, who, m);
        if (used.get(name)) fault(`${who} gives \`${name}\` a value, and it is imported`, m);
      } else if (o.host) {
        m.through.add(name);
        if (used.get(name)) fault(`${who} gives \`${name}\` a value, and it is its own copy of the host's`, m);
      } else if (![...arrived].some((x) => x.src === b.src && x.names.includes(name) && within(x, v.defs[0].name))) {
        // Beside it is what main.js had from a file: this one, or as it was.
        const { had } = hadFrom(name);
        const is = b.src.top.find((x) => within(x, v.defs[0].name));
        if (had && is && say(had) === say(is)) continue;
        fault(`${who}: \`${name}\` was ${short(from)}'s, and is another one there (${b.src.file}:${v.defs[0].name.loc.start.line})`, m);
      }
    }
  }

  // What crosses `host`, both ways, for each part main.js makes.
  const crossings = [];
  const away = new Map(moved.filter((m) => !m.was.list).flatMap((m) => m.was.names.map((name) => [name, m.now])));
  const called = (n) => n.parent.type === "CallExpression" && n.parent.callee === n && n.parent;
  const main = short(maker.file);
  for (const m of moved) {
    const part = partOf(m.now);
    if (part && !part.made.length) fault(`${short(part.src.file)}: ${part.name} is where ${label(m.now)} arrived, and ${main} never makes it`);
  }
  for (const p of made) {
    const [file, call] = [short(p.src.file), `${main}:${p.line}`];
    const arrivals = moved.filter((m) => partOf(m.now)?.made.includes(p));
    const wants = asked(p);
    if (!p.handed && arrivals.length) fault(`${call} hands ${p.name} something that isn't written out there, so what it is can't be read`);
    if (!p.gives && [...p.takes.values()].some((t) => away.get(t.name)?.src === p.src)) fault(`${file}: what ${p.name} returns isn't written out, so what ${main} takes from it can't be read`);
    for (const [x, without] of p.handed ? wants : []) {
      if (!p.handed.has(x) && (!without || arrivals.some((m) => m.through.has(x)))) fault(`${call} doesn't hand ${p.name} \`${x}\`, which ${file} asks for`);
    }
    // One variable in both is two, and each goes its own way.
    const lets = (v) => v?.defs[0]?.parent?.kind === "let" && v.defs[0].node.id.type === "Identifier";
    for (const v of arrivals.length ? p.src.code.scopeManager.acquire(p.fn).variables : []) {
      if (lets(v) && lets(maker.scope.set.get(v.name))) fault(`${main} still declares \`${v.name}\`, and ${p.name} (${file}) has one of its own`);
    }
    // In what moved, `x` asked of the host has to be main.js's `x`, and as it
    // is when it is asked for.
    for (const m of arrivals) {
      for (const r of p.src.refs.values()) {
        const ask = within(m.now, r.identifier) && asks(p.src, r, m.now);
        const e = ask && mains.has(ask.key) && p.handed?.get(ask.key);
        if (!e) continue;
        const [x, on, { callable }] = [ask.key, called(ask.node), mains.get(ask.key)];
        const who = `${label(m.now)} (${file}:${r.identifier.loc.start.line})`;
        const says = p.src.code.getText(ask.node);
        if (!e.how || e.name !== x) fault(`${call} hands ${p.name}, as \`${x}\`, what isn't its \`${x}\`: ${e.text}`, m);
        else if (e.how === AS_IT_IS && (goesOn(e.v, p.node.range[0]) || e.back?.how === LIVE)) fault(`${call} hands ${p.name} the value \`${x}\` has then, and it goes on changing: hand over \`${x}: () => ${x}\`, and ask \`host.${x}()\``, m);
        else if (e.how === LIVE && ask.apart && goesOn(e.v)) fault(`${who} has \`${x}\` from the host as it was once, and it goes on changing`, m);
        else if (e.how === ASKED && callable) fault(`${call} hands ${p.name} a function that gives \`${x}\`, where ${who} calls \`${x}\` itself`, m);
        else if ((e.how === ASKED && !(on && !on.arguments.length)) || (e.how === CALLED && !on && goesOn(e.v))) fault(`${who} reads \`${says}\`, which is a function whatever \`${x}\` is: \`${says}()\` asks for it`, m);
        else if (e.how === CALLED && on && on.arguments.length > e.takes && on.arguments.every((a) => a.type !== "SpreadElement")) fault(`${who} gives \`${says}\` ${on.arguments.length} arguments, and ${call} passes on ${e.takes}`, m);
      }
    }
    for (const t of p.gives ? p.takes.values() : []) {
      const e = p.gives.get(t.key);
      const line = `${main}:${(t.uses[0]?.loc ?? p.node.loc).start.line}`;
      const [x, gone] = [t.name, away.get(t.name)];
      if (!e) {
        fault(`${line} takes \`${t.key}\` from ${p.name}, which returns no such name`);
        continue;
      }
      const set = t.uses.find((n) => (n.parent.type === "AssignmentExpression" && n.parent.left === n) || n.parent.type === "UpdateExpression");
      if (set) fault(`${main}:${set.loc.start.line} gives \`${maker.code.getText(set)}\` a value, and it is ${p.name}'s (${file})`);
      if (goesOn(e.v) && (e.how === AS_IT_IS || (e.how === LIVE && t.apart))) fault(`${line} has \`${x}\` from ${p.name} as it was once, and ${file} goes on changing it: return \`${t.key}: () => ${e.name}\`, and ask \`${x}()\``);
      if (!gone || (gone.src !== p.src && !t.apart)) continue;
      if (!e.how || gone.src !== p.src || !within(gone, e.v.defs[0].name)) fault(`${line} takes from ${p.name}, as \`${x}\`, what isn't the \`${x}\` that left: ${e.text}`);
      else if (e.how === ASKED) {
        // Handed on to a part, it goes as the function it is.
        const read = mains.get(x)?.callable ? t.uses[0] : t.uses.find((n) => !called(n) && !(n.parent.type === "Property" && maker.makes.includes(n.parent.parent.parent)));
        if (read) fault(`${main}:${read.loc.start.line} reads \`${maker.code.getText(read)}\`, which ${p.name} returns as a function that gives it`);
      }
    }
    if (arrivals.length) crossings.push({ ...p, file, unused: [...p.handed?.keys() ?? []].filter((x) => !wants.has(x)), untaken: [...p.gives?.keys() ?? []].filter((x) => ![...p.takes.values()].some((t) => t.key === x)) });
  }

  // A name a file exported and doesn't now, and a script that still takes it.
  for (const file of changed) {
    const had = file.endsWith(".js") && at(before, file);
    const has = had && exportsOf(at(after, file) ?? { code: { ast: { body: [] } } });
    const dropped = had ? [...exportsOf(had).keys()].filter((key) => !has.has(key)) : [];
    for (const f of dropped.length ? scripts.filter((x) => after(x)?.includes(`./${short(file)}`)) : []) {
      for (const v of at(after, f).code.scopeManager.scopes.flatMap((x) => x.variables)) {
        const o = v.defs[0] ? origin(at(after, f), v) : {};
        const keys = o.import !== short(file) ? [] : o.key === "*" ? v.references.map((r) => r.identifier.parent.property?.name) : [o.key];
        for (const key of keys) if (dropped.includes(key)) fault(`${short(f)} takes \`${key}\` from ${short(file)}, which no longer exports it`);
      }
    }
  }

  // Two that run as their file loads, now the other way about: a declaration
  // the other needs, or a statement that shares a name with it.
  const order = moved.map((m) => ({ m, names: atLoad(m.was) })).filter((x) => x.names.size).sort((x, y) => x.m.was.range[0] - y.m.was.range[0]);
  order.forEach(({ m: a, names: x }, i) => {
    for (const { m: b, names: y } of order.slice(i + 1)) {
      if (a.now.src !== b.now.src || a.now.range[0] < b.now.range[0]) continue;
      const shared = [...x].filter((name) => y.has(name) && mains.has(name));
      const needs = shared.some((name) => a.was.names.includes(name) || b.was.names.includes(name)) || (shared.length && !(a.was.names.length && b.was.names.length));
      if (needs) fault(`${short(a.now.src.file)}: ${label(a.now)} ran before ${label(b.now)} as ${short(from)} loaded, and runs after it (both have \`${shared[0]}\`)`, [a, b].find((x) => x.differences.length));
    }
  });

  // main.js without what left.
  const imports = new Map();
  const missing = new Map();
  const again = new Set(); // a name main.js had from a file, and still has
  for (const r of now.refs.values()) {
    const name = r.identifier.name;
    if (!mains.has(name)) continue;
    if (!r.resolved?.defs[0]) missing.set(name, missing.get(name) ?? r.identifier.loc.start.line);
    else if (r.resolved.scope === now.scope) {
      const o = origin(now, r.resolved);
      if (o.import === undefined) continue;
      if (!here.gone.some((u) => u.names.includes(name))) {
        if (!again.has(name)) isSame(o, name, from);
        again.add(name);
        continue;
      }
      if (r.isWrite() && !r.init) fault(`${from}:${r.identifier.loc.start.line} gives \`${name}\` a value, and it is imported`);
      if (imports.get(o.import)?.has(name)) continue;
      imports.set(o.import, (imports.get(o.import) ?? new Set()).add(name));
      isExported(o, from);
      isSame(o, name, from);
    }
  }
  for (const [name, line] of missing) fault(`${from}:${line} still uses \`${name}\`, and nothing there has that name`);

  // Everything else that changed.
  const add = (file, u, what) => rest.push({ file, line: u.line, what, lines: codeLines(u.src.code, u.range).size });
  const read1 = (file, u) => {
    // What is around the things that arrived inside it: a part's own frame.
    const inside = u.src.all.filter((x) => x !== u && within(u, x));
    if (!inside.some((x) => arrived.has(x))) return add(file, u, `${label(u)}, new`);
    const holds = (x) => inside.some((y) => y !== x && within(x, y) && arrived.has(y));
    const kept = inside.filter((x) => !arrived.has(x) && !holds(x) && !inside.some((y) => y !== x && within(y, x) && !holds(y)));
    rest.push({ file, line: u.line, what: `${label(u)}, new, around what moved`, lines: 1 });
    for (const x of kept) add(file, x, `in ${label(u)}: ${label(x)}, new`);
    for (const x of inside.filter(holds)) rest.push({ file, line: x.line, what: `in ${label(u)}: ${label(x)}, new, around what moved`, lines: 1 });
    return undefined;
  };
  for (const u of here.fresh) add(from, u, `${label(u)}, new`);
  for (const { file, a, b } of places) {
    const { gone, fresh } = pairUp(a.top, b.top.filter((u) => !arrived.has(u)), file);
    for (const u of gone) rest.push({ file, line: 0, what: `${label(u)}, gone`, lines: 0 });
    for (const u of fresh) read1(file, u);
  }
  // What runs as its file loads (or as the part it is in is made), and had
  // another turn among those that came from the same file.
  for (const src of [now, ...places.map((p) => p.b)]) {
    const runs = src.all.filter((u) => wasAs.has(u) && !/^(Import|Function|Class)Declaration$/.test(u.own.type)).sort((x, y) => x.range[0] - y.range[0]);
    for (const old of new Set(runs.map((u) => wasAs.get(u).src))) {
      const is = runs.filter((u) => wasAs.get(u).src === old);
      const had = is.toSorted((x, y) => wasAs.get(x).range[0] - wasAs.get(y).range[0]);
      for (const [, , j, j2] of diff(had, is).hunks) {
        for (const u of is.slice(j, j2)) rest.push({ file: src.file, line: u.line, what: `${label(u)}, the same, and runs at another turn (it was ${short(old.file)}:${wasAs.get(u).line})`, lines: 1 });
      }
    }
  }
  // Comments that belong to no statement: a file's first, a section's. One
  // that a blank line has joined to a statement, or parted from it, is there.
  const loose = (src) => (src?.loose ?? []).map((c) => ({ ...c, file: src.file }));
  const left = [was, ...places.map((p) => p.a)].flatMap(loose);
  const come = [now, ...places.map((p) => p.b)].flatMap(loose);
  const joined = (srcs) => new Set(srcs.flatMap((s) => s?.all ?? []).map((u) => words(u.above)));
  const [wasJoined, isJoined] = [joined([was, ...places.map((p) => p.a)]), joined([now, ...places.map((p) => p.b)])];
  const wereSaid = left.map((c) => c.text);
  for (const c of come) {
    const i = wereSaid.indexOf(c.text);
    if (i >= 0) wereSaid.splice(i, 1);
    else if (!wasJoined.has(c.text)) rest.push({ file: c.file, line: c.line, what: `a comment, new: ${c.text.slice(0, 60)}`, lines: 0 });
  }
  for (const text of wereSaid.filter((x) => !isJoined.has(x))) {
    const c = left.find((x) => x.text === text);
    rest.push({ file: c.file, line: 0, what: `a comment, gone: ${c.text.slice(0, 60)}`, lines: 0 });
  }
  rest.sort((x, y) => x.file.localeCompare(y.file) || x.line - y.line);
  return { from, moved, lost, faults, sure: faults.filter((x) => !meant.has(x)), crossings, imports, rest };
}

/** Is it only a move? */
export const clean = (r) => !r.lost.length && !r.faults.length && r.moved.every((m) => !m.differences.length);

const short = (file) => file.replace(APP, "");
/** Differences in words, each said once with how often it is there. */
function said(differences) {
  const times = new Map();
  for (const d of differences) times.set(`${quote(d.was, "-")}\n${quote(d.now, "+")}`, (times.get(`${quote(d.was, "-")}\n${quote(d.now, "+")}`) ?? 0) + 1);
  return [...times].map(([text, n]) => (n > 1 ? `${text} (${n} times)` : text));
}
const quote = (text, mark) => (text ? text.split("\n").map((l) => `        ${mark} ${l.trim()}`).join("\n") : `        ${mark} (nothing)`);

/** The comparison in words. */
export function report(r) {
  const out = [];
  const lines = (us) => us.reduce((n, u) => n + codeLines(u.src.code, u.range).size, 0);
  const all = [...r.moved.map((m) => m.was), ...r.lost];
  out.push(`${all.length} left ${short(r.from)}, ${lines(all)} lines of code; ${r.moved.length} arrived, ${r.moved.filter((m) => !m.differences.length).length} of them unchanged.`);
  const files = [...new Set(r.moved.map((m) => m.now.src.file))].sort();
  for (const file of files) {
    out.push("", `${short(file)}:`);
    for (const m of r.moved.filter((x) => x.now.src.file === file)) {
      const ways = [];
      if (m.through.size) ways.push(`through host: ${[...m.through].join(", ")}`);
      for (const f of new Set(m.imports.values())) ways.push(`from ${f}: ${[...m.imports].filter(([, x]) => x === f).map(([n]) => n).join(", ")}`);
      const how = m.differences.length ? "NOT THE SAME" : "unchanged";
      out.push(`  ${label(m.now)} (${m.was.line} to ${m.now.line}), ${how}${ways.length ? `; ${ways.join("; ")}` : ""}`);
      out.push(...said(m.differences));
    }
  }
  // What crosses, by name, and how: to be checked at a glance.
  const listed = (es) => [AS_IT_IS, ASKED, CALLED, LIVE].flatMap((how) => {
    const names = es.filter(([, e]) => e.how === how).map(([x, e]) => (e.name === x ? x : `${x} (${e.name})`));
    return names.length ? [`    ${how}: ${names.join(", ")}`] : [];
  });
  for (const c of r.crossings) {
    const [handed, given] = [[...c.handed ?? []], [...c.gives ?? []]];
    out.push("", `main.js:${c.line} hands ${c.name} (${c.file}):`, ...listed(handed));
    out.push(...handed.filter(([, e]) => !e.how).map(([, e]) => `    of its own: ${e.text}`));
    if (c.whole.length) out.push(`    passed on whole, and not followed there: ${c.file}:${c.whole.join(", ")}`);
    if (c.unused.length) out.push(`    never used there: ${c.unused.join(", ")}`);
    out.push("  and takes back:", ...listed(given.filter(([x]) => !c.untaken.includes(x))));
    out.push(...given.filter(([x, e]) => !e.how && !c.untaken.includes(x)).map(([, e]) => `    of its own: ${e.text}`));
    if (c.untaken.length) out.push(`    returned, and never taken: ${c.untaken.join(", ")}`);
  }
  if (r.lost.length) out.push("", "Left and arrived nowhere:", ...r.lost.map((u) => `  ${label(u)} (${short(r.from)}:${u.line})`));
  if (r.imports.size) out.push("", `${short(r.from)} now has from elsewhere:`, ...[...r.imports].map(([f, names]) => `  ${f}: ${[...names].join(", ")}`));
  if (r.faults.length) out.push("", "WRONG:", ...r.faults.map((f) => `  ${f}`));
  const toRead = r.rest.reduce((n, x) => n + x.lines, 0);
  out.push("", r.rest.length ? `Not the move, to be read (${toRead} lines of code):` : "Nothing else changed.");
  for (const x of r.rest) {
    out.push(`  ${short(x.file)}${x.line ? `:${x.line}` : ""} ${x.what}`);
    out.push(...said(x.differences ?? []));
  }
  return out.join("\n");
}

// ---------- from git ----------

// Without a GIT_* variable from whoever called it (a hook's), as changed.mjs.
function git(cwd, args) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_")));
  return execFileSync("git", ["-c", "core.fsmonitor=false", ...args], { cwd, encoding: "utf8", env, maxBuffer: 64 << 20, stdio: ["ignore", "pipe", "pipe"] });
}

export function main(argv, { root = ROOT, print = console.log } = {}) {
  const rest = [...argv];
  let from;
  const pr = rest.includes("--pr") && rest.splice(rest.indexOf("--pr"), 1);
  const i = rest.indexOf("--from");
  if (i >= 0) [, from] = rest.splice(i, 2);
  const base = rest[0] ?? git(root, ["merge-base", "origin/main", "HEAD"]).trim();
  const head = rest[1];
  for (const c of [base, head].filter(Boolean)) git(root, ["rev-parse", "--verify", "--quiet", `${c}^{commit}`]);
  const has = (commit) => new Set(git(root, ["ls-tree", "--name-only", commit, APP]).split("\n"));
  const inCommit = (commit, files = has(commit)) => (f) => (files.has(f) ? git(root, ["show", `${commit}:${f}`]) : null);
  const changed = git(root, ["diff", "--name-only", "--no-renames", base, ...(head ? [head] : []), "--", APP]).split("\n").filter(Boolean);
  if (!head) changed.push(...git(root, ["ls-files", "--others", "--exclude-standard", "--", APP]).split("\n").filter(Boolean));
  const after = head ? inCommit(head) : (f) => (existsSync(join(root, f)) ? readFileSync(join(root, f), "utf8") : null);
  const scripts = (head ? [...has(head)] : readdirSync(join(root, APP)).map((f) => APP + f)).filter((f) => f.endsWith(".js"));
  const r = compare({ before: inCommit(base), after, changed, scripts, from });
  print(`${short(r.from)}, ${base.slice(0, 8)} to ${head ? head.slice(0, 8) : "the files as they are"}`);
  print(report(r));
  return (pr ? !r.sure.length : clean(r)) ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (e) {
    console.error(`moved.mjs: ${String(e.stderr || e.message).trim()}`);
    process.exitCode = 2;
  }
}
