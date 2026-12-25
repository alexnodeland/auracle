// moved.mjs and source.mjs: what counts as a move, and how large a script is
// (`make web-check`).
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { clean, compare, diff, main, report } from "./moved.mjs";
import { size } from "./source.mjs";

const app = (files) => Object.fromEntries(Object.entries(files).map(([f, text]) => [`apps/web/${f}`, Array.isArray(text) ? text.join("\n") : text]));
function run(before, after) {
  const [a, b] = [app(before), app(after)];
  const changed = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((f) => a[f] !== b[f]);
  return compare({ before: (f) => a[f] ?? null, after: (f) => b[f] ?? null, changed });
}
const names = (r) => r.moved.map((m) => m.was.names.join()).sort();
const get = (r, name) => r.moved.find((m) => m.was.names.includes(name));

const MAIN = [
  "// The app.",
  "",
  "const TOKENS = new Map();",
  "// A token's value,",
  "// read once.",
  "function tok(name) {",
  "  /* kept */",
  "  if (!TOKENS.has(name)) TOKENS.set(name, document.title + name); // asked once",
  "  return TOKENS.get(name);",
  "}",
  "let status = { on: false };",
  "function note(text) { status.said = text; }",
  "note(tok(\"--silk\"));",
];
const INK = [
  "// The ink.",
  "",
  "const TOKENS = new Map();",
  "// A token's value, read",
  "// once.",
  "export function tok(name) {",
  "  /* kept */",
  "  if (!TOKENS.has(name)) TOKENS.set(name, document.title + name); // asked once",
  "  return TOKENS.get(name);",
  "}",
];
const LESS = [
  "// The app.",
  "",
  "const [{ tok }] = await Promise.all([import(`./ink.js?v=${1}`)]);",
  ...MAIN.slice(10),
];

test("a move with nothing changed is one: the comments with it, one wrapped again, and `export` added", () => {
  const r = run({ "main.js": MAIN }, { "main.js": LESS, "ink.js": INK });
  assert.equal(clean(r), true, report(r));
  assert.deepEqual(names(r), ["TOKENS", "tok"]);
  assert.deepEqual([...r.imports].map(([f, n]) => [f, [...n]]), [["ink.js", ["tok"]]]);
  // What is not the move is still said: the new file's first comment, and
  // the list main.js asks for it in.
  assert.deepEqual(r.rest.map((x) => [x.file, x.lines]), [["apps/web/ink.js", 0], ["apps/web/main.js", 1]]);
  assert.match(report(r), /2 left main\.js, 5 lines of code; 2 arrived, 2 of them unchanged/);
});

test("a word, a number or a comment changed on the way is a difference, and both texts are given", () => {
  for (const [from, to] of [
    ["TOKENS.has(name)", "TOKENS.has(name, 1)"],
    ["// asked once", "// asked twice"],
    ["/* kept */", ""],
    ["// A token's value, read", "// A value, read"],
    ["const TOKENS", "let TOKENS"],
  ]) {
    const r = run({ "main.js": MAIN }, { "main.js": LESS, "ink.js": INK.map((l) => l.replace(from, to)) });
    assert.equal(clean(r), false, to);
    const differences = r.moved.flatMap((m) => m.differences);
    assert.equal(differences.length, 1, to);
    assert.notEqual(differences[0].was, differences[0].now);
    assert.match(report(r), /NOT THE SAME/);
  }
});

test("of a long comment only the words that differ are given, with a few either side", () => {
  const long = Array.from({ length: 60 }, (_, i) => `w${i}`);
  const at = (list) => [`// ${list.slice(0, 30).join(" ")}`, `// ${list.slice(30).join(" ")}`, "const a = 1;"];
  const r = run({ "main.js": at(long) }, { "main.js": "", "a.js": at(long.toSpliced(40, 1, "x", "y")) });
  assert.deepEqual(get(r, "a").differences.map((d) => [d.was, d.now]), [["… w35 w36 w37 w38 w39 w40 w41 w42 w43 w44 w45 …", "… w35 w36 w37 w38 w39 x y w41 w42 w43 w44 w45 …"]]);
  const two = run({ "main.js": at(long) }, { "main.js": "", "a.js": at(long.with(40, "x").with(43, "y")) });
  assert.deepEqual(get(two, "a").differences.map((d) => d.now), ["… w35 w36 w37 w38 w39 x w41 w42 y w44 w45 w46 w47 w48 …"]);
});

test("a string that runs over lines is not indented without changing it, and a call is", () => {
  const was = ["const a = 1;", "function css() {", "  return `a {", "    b", "  }`;", "}"];
  const put = (body) => ({ "main.js": ["const a = 1;"], "css.js": body });
  assert.equal(clean(run({ "main.js": was }, put(["export function css() {", "      return `a {", "    b", "  }`;", "}"]))), true);
  assert.equal(clean(run({ "main.js": was }, put(["export function css() {", "  return `a {", "      b", "    }`;", "}"]))), false);
});

const WIRED = [
  "let held = null;",
  "const wb = { rack: 1 };",
  "const LIMIT = 4;",
  "function note(text) { return text; }",
  "function hold(id) {",
  "  if (wb.rack > LIMIT) note(id);",
  "  return { note, wb };",
  "}",
  "document.addEventListener(\"keydown\", (e) => {",
  "  if (e.key === \"h\") hold(held);",
  "});",
];

test("a part's code arrives inside its createX, and a name that now comes through host is named and is no fault", () => {
  const r = run({ "main.js": WIRED }, {
    "main.js": [...WIRED.slice(0, 4), "const [{ createHold }] = await Promise.all([import(\"./hold.js\")]);", "createHold({ note, LIMIT, wb: () => wb, held: () => held });"],
    "hold.js": [
      "const LIMIT = 4;",
      "export function createHold(host) {",
      "  const spare = 1;",
      "  function hold(id) {",
      "    if (host.wb().rack > host.LIMIT) host.note(id);",
      "    return { note: host.note, wb: host.wb() };",
      "  }",
      "  document.addEventListener(\"keydown\", (e) => {",
      "    if (e.key === \"h\") hold(host.held());",
      "  });",
      "  return { hold, spare };",
      "}",
    ],
  });
  assert.equal(clean(r), true, report(r));
  assert.deepEqual([...get(r, "hold").through].sort(), ["LIMIT", "note", "wb"]);
  // The listener, which has no name, by what it says.
  const listener = r.moved.find((m) => !m.was.names.length);
  assert.deepEqual([...listener.through], ["held"]);
  // Around what moved: the part's frame, what it adds, and nothing of what moved.
  const around = r.rest.filter((x) => x.file.endsWith("hold.js")).map((x) => x.line);
  assert.deepEqual(around, [1, 2, 3, 11]);
});

// main.js with one function to move into `createHold`, one variable it reads
// and one it owns; `hand` is the call's list, `body` what the function says
// there, `take` what main.js does with what comes back.
const HOLDS = [
  "let held = null;",
  "function take(id) { held = id; }",
  "function note(text, more) { return [text, more]; }",
  "let on = 0;",
  "function hold(id) { on += 1; return held ? note(id, on) : { held }; }",
  "document.title = hold(1) + on;",
];
function part({ hand = "note, held: () => held", body = "on += 1; return host.held() ? host.note(id, on) : { held: host.held() };", frame = "", give = "hold, on: () => on", take = "const { hold, on } = ", use = "document.title = hold(1) + on();", head = "createHold(host)", more = "" } = {}) {
  return run({ "main.js": HOLDS }, {
    "main.js": ["const { createHold } = await import(\"./hold.js\");", ...HOLDS.slice(0, 3), `${take}createHold({ ${hand} });`, use, more],
    "hold.js": [`export function ${head} {`, frame, "  let on = 0;", `  function hold(id) { ${body} }`, `  return { ${give} };`, "}"],
  });
}

test("a part is handed each name as what it was, in any of the ways there are, and what it owns is asked for", () => {
  for (const way of [
    {},
    { hand: "note: (text, more) => note(text, more), get held() { return held; }", body: "on += 1; return host.held ? host.note(id, on) : { held: host.held };" },
    { hand: "note: (...a) => { return note(...a); }, held: () => held", head: "createHold(io)", body: "on += 1; return io.held() ? io.note(id, on,) : { held: io.held() };" },
    { head: "createHold({ note, held })", body: "on += 1; return held() ? note(id, on) : { held: held() };" },
    { take: "const keys = ", use: "document.title = keys.hold(1) + keys.on;", give: "hold, get on() { return on; }" },
    { take: "let keys;\nkeys = ", use: "document.title = keys.hold(1) + keys.on();" },
    // Handed on to another part, it goes as the function it is.
    { more: "createHold({ note, held: () => held, on });" },
  ]) {
    const r = part(way);
    assert.deepEqual([r.faults, clean(r)], [[], true], report(r));
    assert.deepEqual([...get(r, "hold").through].sort(), ["held", "note"]);
  }
});

test("a name handed over as another thing than main.js read is a fault", () => {
  const asks = "on += 1; return host.held ? host.note(id, on) : { held: host.held };";
  for (const [way, says] of [
    [{ hand: "note, held", body: asks }, /hands createHold the value `held` has then, and it goes on changing/],
    [{ hand: "note, held: () => held", body: asks }, /hold \(hold\.js:4\) reads `host\.held`, which is a function whatever `held` is/],
    [{ hand: "held: () => held" }, /main\.js:5 doesn't hand createHold `note`, which hold\.js asks for/],
    [{ hand: "note" }, /doesn't hand createHold `held`/],
    [{ hand: "note: take, held: () => held" }, /hands createHold, as `note`, what isn't its `note`: note: take/],
    [{ hand: "note, held: () => held ?? 1" }, /as `held`, what isn't its `held`/],
    [{ hand: "note: () => note, held: () => held" }, /a function that gives `note`, where hold \(hold\.js:4\) calls `note` itself/],
    [{ hand: "note: (text) => note(text), held: () => held" }, /gives `host\.note` 2 arguments, and main\.js:5 passes on 1/],
    [{ frame: "const held = host.held();", body: asks.replaceAll("host.held", "held") }, /`held` was main\.js's, and is another one there/],
    [{ hand: "note, get held() { return held; }", frame: "const { held } = host;", body: asks.replaceAll("host.held", "held") }, /has `held` from the host as it was once/],
    [{ hand: "...all" }, /something that isn't written out there/],
    [{ take: "const { hold, on } = other.", more: "const other = { createHold() { return {}; } };" }, /createHold is where hold arrived, and main\.js never makes it/],
  ]) {
    const r = part(way);
    assert.match(r.faults.join("\n"), says, report(r));
    assert.equal(clean(r), false);
  }
  // What main.js never had there is new, whatever main.js has by that name.
  assert.deepEqual(part({ hand: "note, held: () => held, take: () => 1", body: "on += host.take(); return host.held() ? host.note(id, on) : { held: host.held() };" }).faults, []);
  // A name it does without is no fault, unless main.js had it there.
  assert.deepEqual(part({ frame: "const now = host.now ?? Date.now; host.ready?.();" }).faults, []);
  assert.match(part({ hand: "note", body: asks.replaceAll("host.held", "host.held?.()") }).faults.join("\n"), /doesn't hand createHold `held`/);
});

test("what main.js takes from a part is returned, is what left, and is no copy of what the part goes on changing", () => {
  const still = "document.title = hold(1) + on;";
  for (const [way, says] of [
    [{ give: "hold, on", use: still }, /main\.js:6 has `on` from createHold as it was once, and hold\.js goes on changing it/],
    [{ give: "hold, get on() { return on; }", use: still }, /has `on` from createHold as it was once/],
    [{ use: still }, /main\.js:6 reads `on`, which createHold returns as a function that gives it/],
    [{ take: "const keys = ", use: "document.title = keys.hold(1) + keys.on;" }, /main\.js:6 reads `keys\.on`, which/],
    [{ give: "on: () => on" }, /main\.js:6 takes `hold` from createHold, which returns no such name/],
    [{ give: "hold: take, on: () => on", frame: "function take() {}" }, /as `hold`, what isn't the `hold` that left: hold: take/],
    [{ give: "hold: () => hold, on: () => on" }, /reads `hold`, which createHold returns as a function that gives it/],
    [{ take: "let { hold, on } = ", more: "function off() { on = 0; }" }, /main\.js:7 gives `on` a value, and it is createHold's/],
    [{ take: "const keys = ", use: "document.title = keys.hold(1) + keys.on();", more: "keys.on = 0;" }, /gives `keys\.on` a value/],
    [{ take: "let on = 0;\nconst { hold } = ", use: still }, /`on` was main\.js's, and is another one there/],
    [{ give: "..." + "all" }, /what createHold returns isn't written out/],
  ]) assert.match(part(way).faults.join("\n"), says, report(part(way)));
});

test("what crosses is said by name, both ways, with what is new, what is never used and what is never taken", () => {
  const r = part({ hand: "note, held: () => held, spare: 1, beep: () => note(\"beep\")", frame: "host.beep(); help(host);", give: "hold, on: () => on, off() { on = 0; }" });
  assert.match(report(r), new RegExp(`main\\.js:5 hands createHold \\(hold\\.js\\):
    as it is: note
    asked for: held
    of its own: spare: 1
    of its own: beep: \\(\\) => note\\("beep"\\)
    passed on whole, and not followed there: hold\\.js:2
    never used there: spare
  and takes back:
    as it is: hold
    asked for: on
    returned, and never taken: off
`));
  // What main.js says now where it said `on`, with enough to tell which.
  assert.match(report(r), /- on;\n +\+ on\(\);/);
  assert.deepEqual(part({ frame: "const extra = 1;" }).crossings.map((c) => c.name), ["createHold"]);
});

test("the host taken apart, as it is handed over or inside, is the host", () => {
  for (const open of [
    ["export function createHold({ note, wb, LIMIT }) {"],
    ["export function createHold(host) {", "  const { note, wb, LIMIT } = host;"],
  ]) {
    const r = run({ "main.js": WIRED }, {
      "main.js": [...WIRED.slice(0, 4), "import(\"./hold.js\").then((m) => m.createHold({ note, wb, LIMIT }));"],
      "hold.js": [...open, ...WIRED.slice(4, 8), ...WIRED.slice(8), "}"].map((l) => l.replace("held", "0")),
    });
    assert.deepEqual([...get(r, "hold").through].sort(), ["LIMIT", "note", "wb"], report(r));
    assert.deepEqual(r.faults, []);
  }
});

test("a constant that starts at one of the host's is its own, and a parameter called host is no host", () => {
  const was = ["const GRID = 4;", "const EDGE = GRID;", "function put(host) { return host.x + EDGE; }", "document.title = put({ x: GRID });"];
  const now = (body) => run({ "main.js": was }, { "main.js": [was[0], "import { createPut } from \"./put.js\";", "const { put } = createPut({ GRID });", was[3]], "put.js": ["export function createPut(host) {", "  const EDGE = host.GRID;", `  function put(host) { return ${body}; }`, "  return { put };", "}"] });
  assert.equal(clean(now("host.x + EDGE")), true, report(now("host.x + EDGE")));
  assert.equal(clean(now("host.x + host.EDGE")), false);
});

test("a name that means nothing where the code now is, or something else, is a fault", () => {
  const without = (file, ...first) => run({ "main.js": MAIN }, {
    "main.js": ["const [{ tok }, { note }] = await Promise.all([import(\"./ink.js\"), import(\"./say.js\")]);", ...(first.includes(MAIN[10]) ? [] : [MAIN[10]]), "note(tok(\"--silk\"));"],
    "ink.js": INK, "say.js": [...first, "export function note(text) { status.said = text; }"],
  });
  // The window has a `status` of its own, so the browser would say nothing.
  assert.match(without("say.js").faults.join("\n"), /note \(apps\/web\/say\.js:1\): `status` was main\.js's, and nothing there has that name/);
  assert.match(without("say.js", "const status = {};").faults.join("\n"), /`status` was main\.js's, and is another one there/);
  assert.deepEqual(without("say.js", "let status = { on: false };").faults, []);
  // The page's own name, taken by something of the file's.
  const r = run({ "main.js": MAIN }, { "main.js": LESS, "ink.js": ["// The ink.", "", "const document = {};", ...INK.slice(2)] });
  assert.match(r.faults.join("\n"), /`document` was the page's, and is apps\/web\/ink\.js's own there/);
});

test("a name asked of a file that does not export it is a fault, by either kind of import", () => {
  const hidden = INK.map((l) => l.replace("export ", ""));
  assert.match(run({ "main.js": MAIN }, { "main.js": LESS, "ink.js": hidden }).faults.join("\n"), /takes `tok` from ink\.js, which exports no such name/);
  const spell = (say) => run({ "main.js": MAIN }, {
    "main.js": [...LESS.slice(0, 3), "const { note } = await import(\"./say.js\");", ...MAIN.slice(12)],
    "ink.js": INK, "status.js": "export let status = { on: false };", "say.js": [say, "export function note(text) { status.said = text; }"],
  });
  assert.deepEqual(spell("import { status } from \"./status.js\";").faults, []);
  assert.deepEqual([...get(spell("const { status } = await import(\"./status.js\");"), "note").imports], [["status", "status.js"]]);
  assert.match(spell("import { statsu as status } from \"./status.js\";").faults.join("\n"), /takes `statsu` from status\.js/);
  assert.match(spell("import { status } from \"./gone.js\";").faults.join("\n"), /asks for gone\.js that is not there/);
  // Through the module whole, as main.js takes words.js apart.
  assert.deepEqual([...get(spell("const S = await import(\"./status.js\");\nconst { status } = S;"), "note").imports], [["status", "status.js"]]);
});

test("a variable taken from an import() once, and changed where it now is, is a fault; a static import follows it", () => {
  const was = ["let held = null;", "function hold(id) { held = id; }", "hold(1);", "document.title = held;"];
  const now = (take, keys = "export let held = null;\nexport function hold(id) { held = id; }") => run({ "main.js": was }, { "main.js": [take, ...was.slice(2)], "keys.js": keys }).faults.join("\n");
  assert.match(now("const { held, hold } = await import(\"./keys.js\");"), /takes `held` from keys\.js once, and keys\.js goes on changing it/);
  assert.match(now("const [{ held, hold }] = await Promise.all([import(\"./keys.js\")]);"), /takes `held`/);
  assert.equal(now("import { held, hold } from \"./keys.js\";"), "");
  // Given its value as the file loads, it has it by the time it is taken.
  assert.doesNotMatch(now("const { held, hold } = await import(\"./keys.js\");", "export let held = null;\nheld = 2;\nexport function hold(id) { return id; }"), /goes on changing/);
});

test("a name that is there and is another thing is a fault: a file's own by that name, or one under another's name", () => {
  const num = "export const clamp = (v) => v;\nexport const near = (v) => clamp(v) + 1;";
  const odd = "export const clamp = (v) => -v;";
  const main = ["import { clamp } from \"./num.js\";", "const PLATE = 4;", "const FOOT = 2;", "function box(v) { return clamp(v) * PLATE; }", "document.title = box(1) + PLATE - FOOT;"];
  const now = (use, plates, more = {}) => run({ "main.js": main, "num.js": num, "odd.js": odd }, { "main.js": [...use, main[4]], "plates.js": plates, "num.js": num, "odd.js": odd, ...more }).faults.join("\n");
  const plates = (from) => [`import { clamp } from "./${from}";`, "export const PLATE = 4;", "export const FOOT = 2;", "export function box(v) { return clamp(v) * PLATE; }"];
  const use = ["import { box, PLATE, FOOT } from \"./plates.js\";"];
  assert.equal(now(use, plates("num.js")), "");
  assert.match(now(use, plates("odd.js")), /`clamp` is `clamp` of odd\.js, and was `clamp` of num\.js/);
  assert.match(now(use, plates("num.js").with(0, "import { near as clamp } from \"./num.js\";")), /`clamp` is `near` of num\.js, and was `clamp` of num\.js/);
  assert.match(now(["import { box, PLATE as FOOT, FOOT as PLATE } from \"./plates.js\";"], plates("num.js")), /`FOOT` is `PLATE` of plates\.js/);
  assert.match(now(["const { box, PLATE } = await import(\"./plates.js\");", "const { FOOT } = await import(\"./old.js\");"], plates("num.js"), { "old.js": "export const FOOT = 3;" }), /`FOOT` is `FOOT` of old\.js, and what left main\.js is in plates\.js/);
  // main.js's own list too: a name it had from a file before, and has still.
  const both = (list) => run({ "main.js": ["const [{ clamp, near }] = await Promise.all([import(\"./num.js\")]);", "document.title = clamp(near(1));"], "num.js": num, "odd.js": odd }, { "main.js": [list, "document.title = clamp(near(1));"], "num.js": num, "odd.js": odd }).faults.join("\n");
  assert.equal(both("import { near, clamp } from \"./num.js\";"), "");
  assert.match(both("const [{ clamp: near, near: clamp }] = await Promise.all([import(\"./num.js\")]);"), /`clamp` is `near` of num\.js, and was `clamp` of num\.js/);
  assert.match(both("const [{ near }, { clamp }] = await Promise.all([import(\"./num.js\"), import(\"./odd.js\")]);"), /`clamp` is `clamp` of odd\.js, and was `clamp` of num\.js/);
  // Moved on from the file main.js had it from, as it was, it is the same.
  const here = plates("num.js").with(0, "export const clamp = (v) => v;");
  assert.equal(now(["import { box, PLATE, FOOT, clamp } from \"./plates.js\";"], here), "");
});

test("what main.js had from a third file is the same beside what moved, with other words above it, and not with another value", () => {
  const was = { "main.js": ["import { H } from \"./lane.js\";", "export function box(n) { return n * H; }", "document.title = box(2);"], "lane.js": ["/** The lane. */", "export const H = 66;"] };
  const beside = (...h) => run(was, { "main.js": ["import { box } from \"./layout.js\";", "document.title = box(2);"], "lane.js": ["export const K = 1;"], "layout.js": [...h, "export function box(n) { return n * H; }"] });
  assert.deepEqual(beside("/** The lane. */", "export const H = 66;").faults, []);
  assert.deepEqual(beside("/** Another file's lane. */", "export const H = 66;").faults, []);
  assert.match(beside("/** The lane. */", "export const H = 60;").faults.join(), /`H` was main\.js's, and is another one there/);
});

test("a name main.js still gives a value after it left is a fault: an import can't be given one", () => {
  const was = ["let room = 1;", "function grow(n) { room = n; }", "grow(2);", "document.title = room;"];
  const now = (take) => run({ "main.js": was }, { "main.js": [take, ...was.slice(1)], "budget.js": "export let room = 1;" }).faults.join("\n");
  assert.match(now("const { room } = await import(\"./budget.js\");"), /main\.js:2 gives `room` a value, and it is imported/);
  assert.match(now("import { room } from \"./budget.js\";"), /main\.js:2 gives `room` a value/);
});

test("the same words on other lines can mean something else, and are not the same then", () => {
  const same = (a, b) => clean(run({ "main.js": `${a}\nf(1);` }, { "main.js": "import { f } from \"./f.js\";\nf(1);", "f.js": `export ${b}` }));
  assert.ok(same("function f(x) { return x + 1; }", "function f(x) {\n  return x\n    + 1;\n}"));
  assert.ok(!same("function f(x) { return x + 1; }", "function f(x) {\n  return\n  x + 1;\n}"));
  assert.ok(!same("function f(x, y) { x\ny++; return x; }", "function f(x, y) { x\ny\n++; return x; }".replace("y\n++;", "\n++\ny;")));
});

test("a call that main.js made as it loaded has not moved because something that did makes it too", () => {
  const was = ["let on = false;", "function sync() { document.title = on; }", "function flip() {", "  on = !on;", "  sync();", "}", "document.addEventListener(\"click\", () => {", "  flip();", "  sync();", "});", "sync();"];
  const now = (...more) => run({ "main.js": was }, { "main.js": "import \"./flip.js\";", "flip.js": [...was.slice(0, 10), ...more] });
  assert.equal(clean(now("sync();")), true);
  const r = now();
  assert.deepEqual(r.lost.map((u) => u.line), [11], report(r));
  // One left behind counts as well: `sync` alone is in the listener.
  const kept = run({ "main.js": was }, { "main.js": was.slice(0, 6), "flip.js": ["export function createFlip(host) {", ...was.slice(6, 10), "}"] });
  assert.deepEqual(kept.lost.map((u) => u.line), [11], report(kept));
  // Made before the listener is given, it is still the call and not the listener's.
  const first = run({ "main.js": [was[10], ...was.slice(0, 10)] }, { "main.js": was.slice(0, 6), "flip.js": ["export function createFlip(host) {", ...was.slice(6, 10), "}"] });
  assert.deepEqual(first.lost.map((u) => u.line), [1], report(first));
  // And a copy of what main.js keeps is new, whatever it calls.
  const copy = run({ "main.js": was }, { "main.js": was.slice(0, 10), "flip.js": ["export function createFlip(host) {", ...was.slice(2, 6), "}"] });
  assert.deepEqual(copy.lost.map((u) => u.line), [11], report(copy));
  // Two calls that left are two arrivals.
  assert.deepEqual(run({ "main.js": [...was, "sync();"] }, { "main.js": "", "flip.js": was }).lost.length, 1);
});

test("what is new around what moved is listed, wherever it is", () => {
  const listener = WIRED.slice(8);
  const now = (...lines) => run({ "main.js": WIRED }, { "main.js": WIRED.slice(0, 8), "keys.js": ["export function createKeys(host) {", ...lines, "}"].map((l) => l.replace("hold(held)", "host.hold(host.held())")) });
  const around = (r) => r.rest.filter((x) => x.file.endsWith("keys.js")).map((x) => [x.line, x.what]);
  assert.deepEqual(around(now(...listener)), [[1, "createKeys, new, around what moved"]]);
  for (const [open, close] of [["if (false) {", "}"], ["setTimeout(() => {", "});"], ["for (const x of []) {", "}"], ["function start() {", "}"], ["try {", "} catch (_) { /* no keys */ }"]]) {
    const r = now(open, ...listener, close);
    assert.equal(r.moved.length, 1, open);
    const said = around(r).slice(1);
    assert.deepEqual(said.map(([line]) => line), [2], open);
    assert.match(said[0][1], /^in createKeys: .+, new, around what moved$/, open);
  }
  assert.deepEqual(around(now("if (host.ready) {", "  setTimeout(() => {", ...listener, "  });", "}")).map(([l]) => l), [1, 2, 3]);
});

test("what runs as its file loads and has another turn is listed, in any file, and a function is not", () => {
  const main = ["import { a } from \"./a.js\";", "function sync() { a(); }", "document.addEventListener(\"keydown\", sync);", "document.addEventListener(\"keyup\", a);", "const N = 3;", "sync();"];
  const a = ["export function a() {}", "document.title = 1;", "document.title = 2;"];
  const turns = (files) => run({ "main.js": main, "a.js": a }, { "main.js": main, "a.js": a, ...files }).rest.map((x) => `${x.file.slice(9)}:${x.line} ${x.what}`);
  assert.deepEqual(turns({}), []);
  assert.deepEqual(turns({ "main.js": [main[0], ...main.slice(2), main[1]] }), [], "a function is there from the start");
  assert.deepEqual(turns({ "main.js": [0, 1, 3, 2, 4, 5].map((i) => main[i]) }), ["main.js:4 `document.addEventListener(\"keydown\", sync);`, the same, and runs at another turn (it was main.js:3)"]);
  assert.deepEqual(turns({ "a.js": [1, 0, 2].map((i) => a[i]) }), [], "nor is one in another file");
  assert.deepEqual(turns({ "a.js": [a[0], a[2], a[1]] }).length, 1);
  // Moved, they are held to main.js's order, with nothing they share.
  const split = (...lines) => run({ "main.js": main, "a.js": a }, { "main.js": [...main.slice(0, 2), main[4], main[5]], "a.js": a, "b.js": ["export function createB(host) {", ...lines.map((l) => l.replace("sync", "host.sync").replace("a)", "host.a)")), "}"] });
  const again = (r) => r.rest.filter((x) => /another turn/.test(x.what)).map((x) => x.line);
  assert.deepEqual(again(split(main[2], main[3])), []);
  assert.deepEqual(again(split(main[3], main[2])), [3]);
});

test("a name a file no longer exports, and another still takes, is a fault, whoever takes it", () => {
  const num = ["export const clamp = (v) => v;", "export const near = 1;"];
  const now = (user, files = { "num.js": num[1], "edge.js": num[0] }) => compare({
    before: (f) => app({ "main.js": "", "num.js": num, "user.js": user })[f] ?? null,
    after: (f) => app({ "main.js": "", "user.js": user, ...files })[f] ?? null,
    changed: ["apps/web/num.js", "apps/web/edge.js"], scripts: ["main.js", "user.js", "num.js"].map((f) => `apps/web/${f}`), from: "apps/web/num.js",
  }).faults;
  const gone = ["user.js takes `clamp` from num.js, which no longer exports it"];
  assert.deepEqual(now("import { clamp } from \"./num.js\";"), gone);
  assert.deepEqual(now("async function f() { const { clamp } = await import(\"./num.js\"); }"), gone);
  assert.deepEqual(now("import * as N from \"./num.js\";\nN.clamp(N.near);"), gone);
  assert.deepEqual(now("import { near } from \"./num.js\";"), []);
});

test("what an honest hand writes on the way is no difference: a comma, a file's first comment, a property in full", () => {
  const was = ["const EDGE = 2;", "function at(x) { return [x, { EDGE }, Math.max(x, 1)]; }"];
  const now = (lines) => run({ "main.js": was }, { "main.js": "", "at.js": lines });
  const r = now(["// Where it is.", "export const EDGE = 2;", "export function at(x) { return [x, { EDGE: EDGE }, Math.max(", "  x,", "  1,", "),]; }"]);
  assert.equal(clean(r), true, report(r));
  assert.deepEqual(r.rest.map((x) => x.what), ["a comment, new: Where it is."]);
  assert.equal(clean(now([was[0], was[1].replace("[x,", "[x,,")])), false, "a hole in an array is not one");
  const said = run({ "main.js": ["// Its reason.", ...was] }, { "main.js": "", "at.js": ["// Where it is.", "// Its reason.", ...was] });
  assert.equal(clean(said), true, report(said));
  assert.equal(clean(run({ "main.js": ["// Its reason.", ...was] }, { "main.js": "", "at.js": ["// Where it is.", ...was] })), false, "its own is gone");
});

test("two that run as their file loads keep their order, where one needs the other", () => {
  const was = ["const T = { a: 1 };", "T.b = T.a;", "const U = [1].map(() => T.b);", "const GAP = 3;", "function read() { return T.b; }", "document.title = U + GAP + read();"];
  const now = (...lines) => run({ "main.js": was }, { "main.js": ["import { U, GAP, read } from \"./t.js\";", was[5]], "t.js": lines }).faults.join("\n");
  const [T, b, U, GAP, read] = [was[0], was[1], `export ${was[2]}`, `export ${was[3]}`, `export ${was[4]}`];
  assert.equal(now(T, b, U, GAP, read), "");
  assert.equal(now(GAP, read, T, b, U), "", "one that needs neither may be anywhere, and so may a function");
  assert.match(now(T, U, b, GAP, read), /t\.js: `T\.b = T\.a;` ran before U as main\.js loaded, and runs after it \(both have `T`\)/);
  assert.match(now(b, T, U, GAP, read), /T ran before `T\.b = T\.a;`/);
});

test("a name main.js still uses after it left is a fault", () => {
  const r = run({ "main.js": MAIN }, { "main.js": LESS.map((l) => l.replace("{ tok }", "{ }")), "ink.js": INK });
  assert.match(r.faults.join("\n"), /apps\/web\/main\.js:6 still uses `tok`, and nothing there has that name/);
});

test("a variable that stayed behind and is given a value: a verb is a difference to read, a field is a fault", () => {
  const was = ["let held = null;", "function drop() { held = null; }"];
  const made = "import(\"./hold.js\").then((m) => m.createHold({ letGo: () => { held = null; } }));";
  const now = (body) => run({ "main.js": was }, { "main.js": [was[0], made], "hold.js": [`export function createHold(host) { function drop() { ${body} } }`] });
  const verb = now("host.letGo();");
  assert.deepEqual(verb.faults, []);
  assert.deepEqual(get(verb, "drop").differences.map((d) => [d.was, d.now]), [["held = null", "host.letGo()"]]);
  assert.match(now("host.held = null;").faults.join("\n"), /sets `host\.held`/);
  const imported = run({ "main.js": was }, { "main.js": "", "a.js": "export let held = null;", "b.js": "import { held } from \"./a.js\";\nexport function drop() { held = null; }" });
  assert.match(imported.faults.join("\n"), /gives `held` a value, and it is imported/);
});

test("a property by the same letters is not main.js's name", () => {
  const was = ["const rack = 1;", "function f(o) { return o.rack; }"];
  const r = run({ "main.js": was }, { "main.js": was.slice(0, 1), "f.js": "export const createF = (host) => { function f(o) { return o.host.rack; } };" });
  assert.equal(get(r, "f").differences.length, 1);
});

test("what arrived nowhere is said, a statement with no name too, and a copy a module already had is no arrival", () => {
  const own = "const TOKENS = new Map();\nexport function tok(name) { return name; }";
  const r = run({ "main.js": MAIN, "patch.js": own }, { "main.js": MAIN.slice(10, 12), "patch.js": `${own}\n// later` });
  assert.deepEqual(r.lost.map((u) => u.names.join()), ["TOKENS", "tok", ""]);
  assert.equal(clean(r), false);
  assert.match(report(r), /Left and arrived nowhere:\n {2}TOKENS \(main\.js:3\)\n {2}tok \(main\.js:6\)\n {2}`note\(tok/);
});

test("all else that changed is listed, with its lines of code", () => {
  const r = run({ "main.js": MAIN, "patch.js": "const a = 1;\nconst b = 2;" }, {
    "main.js": [...LESS.map((l) => l.replace("status.said = text", "status.said = `${text}.`")), "function more() {", "", "  return 1; // one", "}"],
    "ink.js": INK, "patch.js": "const b = 3;\nconst c = 4;",
  });
  assert.equal(clean(r), true, "the move itself is one");
  const rest = r.rest.map((x) => `${x.file.slice(9)} ${x.what} ${x.lines}`);
  assert.deepEqual(rest.filter((x) => !x.startsWith("ink.js")), [
    "main.js `const [{ tok }] = await Promise.all([import(`./ink.js?v=${1}`)]);`, new 1",
    "main.js note, changed 1",
    "main.js more, new 3",
    "patch.js a, gone 0",
    "patch.js b, changed 1",
    "patch.js c, new 1",
  ]);
  assert.match(report(r), /to be read \(7 lines of code\)/);
});

test("a section's heading stays with the section, and a comment by itself is followed", () => {
  const was = ["// ---------- small things ----------", "// Its reason.", "const a = 1;", "", "// A note", "// of two lines.", "", "const b = 2;"];
  const r = run({ "main.js": was }, { "main.js": was.filter((l) => !/reason|a = 1/.test(l)), "a.js": "// Its reason.\nexport const a = 1;" });
  assert.equal(clean(r), true, report(r));
  assert.deepEqual(r.rest, []);
  const gone = run({ "main.js": was }, { "main.js": was.filter((l) => !/A note|two lines/.test(l)), "a.js": "" });
  assert.deepEqual(gone.rest.map((x) => x.what), ["a comment, gone: A note of two lines."]);
  // Joined to the statement under it, it is still there.
  const said = (r) => r.rest.filter((x) => x.what.startsWith("a comment"));
  const apart = ["// The file.", "", "const a = 1;"];
  assert.deepEqual(said(run({ "main.js": "", "b.js": apart }, { "main.js": "", "b.js": ["// The file.", "import \"./c.js\";", "", "const a = 1;"] })), []);
  assert.deepEqual(said(run({ "main.js": "", "b.js": ["// The file.", "const a = 1;"] }, { "main.js": "", "b.js": apart })), []);
});

test("the difference between two lists is the shortest, and nothing is out of place", () => {
  assert.deepEqual(diff([..."abcabba"], [..."cbabac"]).pairs.length, 4);
  assert.deepEqual(diff([], []).hunks, []);
  let seed = 7;
  const next = (n) => (seed = (seed * 48271) % 2147483647) % n;
  for (let t = 0; t < 300; t++) {
    const [a, b] = [0, 0].map(() => Array.from({ length: next(12) }, () => next(3)));
    const { hunks, pairs } = diff(a, b);
    for (const [i, j] of pairs) assert.equal(a[i], b[j]);
    // The lists again, from what agrees and what doesn't.
    const whole = [...pairs.map(([i, j]) => [i, i + 1, j, j + 1]), ...hunks].sort((x, y) => x[0] - y[0] || x[2] - y[2]);
    assert.deepEqual([whole.flatMap(([i, i2]) => a.slice(i, i2)), whole.flatMap(([, , j, j2]) => b.slice(j, j2))], [a, b]);
    const longest = a.reduce((row, x) => b.reduce((out, y, j) => [...out, x === y ? row[j] + 1 : Math.max(row[j + 1], out[j])], [0]), Array(b.length + 1).fill(0)).at(-1);
    assert.equal(pairs.length, longest, JSON.stringify([a, b]));
  }
});

test("the size of a script leaves out its comments and its blank lines, and counts the lets at its top level", () => {
  assert.deepEqual(size(["// one", "", "let a = 1, b;", "/* two", "   three */ const c = `x", "", "  y`; // four", "function f() {", "  let d;", "}"].join("\n")), { lines: 6, lets: 2 });
  assert.deepEqual(size(""), { lines: 0, lets: 0 });
  assert.throws(() => size("let a = ;", "a.js"), /a\.js:1/);
});

test("from git: two commits, or the files as they are; 0 for a move, 1 for more, 2 for a commit it can't read", () => {
  const root = mkdtempSync(join(tmpdir(), "moved-"));
  try {
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_")));
    const git = (...args) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", ...args], { cwd: root, env, encoding: "utf8" }).trim();
    const put = (files) => {
      for (const [f, text] of Object.entries(app(files))) {
        mkdirSync(dirname(join(root, f)), { recursive: true });
        writeFileSync(join(root, f), text);
      }
    };
    git("init", "-q");
    put({ "main.js": MAIN, "tests/a.js": "not a module of the app's (" });
    git("add", ".");
    git("commit", "-qm", "before");
    const base = git("rev-parse", "HEAD");
    const said = [];
    const go = (...argv) => main(argv, { root, print: (s) => said.push(s) });
    put({ "main.js": LESS, "ink.js": INK });
    assert.equal(go(base), 0, said.join("\n")); // a file git does not know yet, too
    git("add", ".");
    git("commit", "-qm", "after");
    assert.equal(go(base, "HEAD"), 0);
    assert.match(said.at(-1), /2 arrived, 2 of them unchanged/);
    put({ "ink.js": INK.map((l) => l.replace("+ name", "+ 1")) });
    assert.equal(go(base), 1);
    assert.equal(go(base, "HEAD"), 0, "a commit is read, not the files");
    assert.equal(go("--from", "apps/web/ink.js", "HEAD"), 0, "and any script can be the one things leave");
    assert.throws(() => go("nosuch"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
