// The files index.html asks for as the page opens, held to what the app
// imports: main.js waits for them before it does anything, and once it has
// arrived itself it is too late to ask (#741). The list is read off the page's
// own script, run here as it stands over a page made of fakes, and what it
// must hold is read off the scripts: main.js's top-level awaits, and what
// those files wait for in turn.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse } from "../../../tests/web/source.mjs";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

/** Every import in a script: the file it names, the line, whether the script
 *  waits for it before it is done loading, and whether it is a plain one (a
 *  bare name, which the import map has to stamp). A name that can't be read
 *  off the code is an error, so that none is passed over. */
function importsOf(file, text) {
  const code = parse(text, file);
  const found = [];
  const add = (name, node, waits, plain = false) => {
    const m = /^\.\/([\w-]+\.js)/.exec(name ?? "");
    if (!m) throw new Error(`${file}:${node.loc.start.line} imports a file whose name can't be read here: write it out, or teach importsOf (apps/web/tests/start-files.test.mjs) to read it`);
    found.push({ file: m[1], by: `${file}:${node.loc.start.line}`, waits, plain });
  };
  const visit = (node, above) => {
    if (/^(Import|ExportNamed|ExportAll)Declaration$/.test(node.type) && node.source) add(node.source.value, node, true, true);
    if (node.type === "ImportExpression") {
      const waits = above.some((n) => n.type === "AwaitExpression") && !above.some((n) => /Function/.test(n.type));
      for (const name of namesIn(node.source, above)) add(name, node, waits);
    }
    for (const key of code.visitorKeys[node.type] ?? []) for (const child of [node[key]].flat()) if (child) visit(child, [...above, node]);
  };
  visit(code.ast, []);
  return found;
}

/** What an `import()` names: `"./x.js"`, `` `./x.js?v=${BUILD}` ``, one of
 *  those in a `new URL(…).href`, or a name out of the list a loop goes over. */
function namesIn(source, above) {
  if (source.type === "Literal") return [source.value];
  if (source.type === "MemberExpression") return namesIn(source.object, above);
  if (source.type === "NewExpression") return namesIn(source.arguments[0], above);
  if (source.type !== "TemplateLiteral") return [null];
  const [first, then] = source.quasis.map((q) => q.value.cooked);
  if (first !== "./") return [first];
  const loop = above.findLast((n) => n.type === "ForOfStatement" && n.left.declarations?.[0].id.name === source.expressions[0].name);
  if (loop?.right.type !== "ArrayExpression") return [null];
  return loop.right.elements.map((e) => `./${e.value}${then}`);
}

/** What the start waits for before main.js does anything: each file, and who
 *  imports it. */
function waitedFor(from = "main.js", source = read) {
  const by = new Map();
  const follow = (file) => {
    for (const i of importsOf(file, source(file))) {
      if (!i.waits || by.has(i.file)) continue;
      by.set(i.file, i.by);
      follow(i.file);
    }
  };
  follow(from);
  return by;
}

const STAMP = "0123456789abcdef";
/** The page's start script, run as it stands: what it adds to the head and
 *  what it asks for, in order. */
async function start({ importMaps = true, compiles = true, ok = true, loses = () => false } = {}) {
  const script = read("index.html").match(/<script id="start">([\s\S]*?)<\/script>/)[1];
  const did = [];
  const lost = [];
  const document = {
    createElement: (tag) => ({ tag }), head: { appendChild: (e) => did.push(e) },
    getElementById: () => null, addEventListener() {},
  };
  const HTMLScriptElement = { supports: (what) => importMaps && what === "importmap" };
  const guard = { failed: () => false, lost: (e) => { lost.push(e.message); }, owed: 1, pieces: 0, heard() { this.pieces++; } };
  const window = { HTMLScriptElement, __aurStart: guard, __aurStamp: Promise.resolve({ build: STAMP }) };
  // A reply as a browser has it: read once, and copied only before that.
  const reply = (href) => ({
    ok, status: ok ? 200 : 404, read: false,
    clone() { if (this.read) throw new TypeError("already read"); return reply(href); },
    body: new Blob(["the bytes of ", href]).stream(),
  });
  const fetch = async (href) => { did.push({ tag: "fetch", href }); return reply(href); };
  new Function("window", "document", "HTMLScriptElement", "fetch", "indexedDB", "WebAssembly", "imported", script.replaceAll("import(", "imported("))(
    window, document, HTMLScriptElement, fetch, { open: () => ({}) },
    compiles ? { async compileStreaming(what) { what.read = true; if (!what.ok) throw new TypeError("not ok"); return "compiled"; } } : {},
    (href) => { did.push({ tag: "import", href }); return loses(href) ? Promise.reject(new Error(`${href} is lost`)) : Promise.resolve(); },
  );
  await window.__aurWasmBytes?.catch(() => {}); // read off a stream, in its own time
  await new Promise((resolve) => setImmediate(resolve)); // every promise of the start has settled
  return { did, lost, window, guard };
}
/** The modules it asks for ahead of main.js: every import before the last. */
const early = (did) => did.filter((e) => e.tag === "import").slice(0, -1);
const FILE = new RegExp(`^\\./([\\w-]+\\.js)\\?v=${STAMP}$`);

test("the page asks for every file main.js waits for, and for no other, under the build's stamp", async () => {
  const asked = early((await start()).did).map(({ href }) => {
    assert.match(href, FILE);
    return FILE.exec(href)[1];
  });
  const by = waitedFor();
  assert.ok(by.has("levels.js") && by.has("num.js"), "a file another one waits for counts too");
  const missing = [...by].filter(([file]) => !asked.includes(file)).map(([file, who]) => `${file} (${who})`);
  assert.deepEqual(missing, [], "add each to `files` in apps/web/index.html: the start waits for it, and the page doesn't ask for it early");
  const spare = asked.filter((file) => !by.has(file));
  assert.deepEqual(spare, [], "take each out of `files` in apps/web/index.html: nothing waits for it at the start, and it would hold up what is");
  assert.equal(new Set(asked).size, asked.length, "each is asked for once");
});

test("the import map comes before the first file asked for; then the modules, main.js and the engine", async () => {
  // A module asked for first turns the map off in some browsers.
  const { did } = await start();
  const tags = did.map((e) => e.tag);
  assert.deepEqual([tags[0], tags.at(-1)], ["script", "fetch"]);
  assert.ok(tags.length > 3 && tags.slice(1, -1).every((t) => t === "import"));
  assert.deepEqual(did.slice(-2).map((e) => e.href), ["./main.js", `./pkg/auracle_wasm_bg.wasm?v=${STAMP}`]);
  // Without import maps they are asked for all the same.
  assert.deepEqual((await start({ importMaps: false })).did.map((e) => e.tag), tags.slice(1));
});

test("a module lost early is not what the start reports: main.js asks again, and says so", async () => {
  const { did, lost } = await start({ loses: (href) => href !== "./main.js" });
  assert.ok(early(did).length > 0);
  assert.deepEqual(lost, []);
  const without = await start({ loses: (href) => href === "./main.js" });
  assert.deepEqual([without.lost, without.guard.owed], [["./main.js is lost"], 1]);
  assert.equal((await start()).guard.owed, 0, "main.js has run");
});

test("main.js finds the engine compiled, or why it is not, and a browser that can't compile it as it comes still starts", async () => {
  assert.equal(await (await start()).window.__aurWasm, "compiled");
  const { did, window } = await start({ compiles: false });
  assert.ok(did.some((e) => e.tag === "import"));
  await assert.rejects(window.__aurWasm, TypeError);
});

test("the voices have the engine's bytes from the same download, or hear that it did not come", async () => {
  const engine = `./pkg/auracle_wasm_bg.wasm?v=${STAMP}`;
  for (const compiles of [true, false]) {
    const { did, window, guard } = await start({ compiles });
    assert.equal(new TextDecoder().decode(await window.__aurWasmBytes), `the bytes of ${engine}`);
    assert.ok(guard.pieces > 0, "each piece says that the engine is still coming");
    assert.equal(did.filter((e) => e.href === engine).length, 1);
  }
  // A page that says the file isn't there has a body too, and it is no engine.
  const { window } = await start({ ok: false });
  await assert.rejects(window.__aurWasmBytes, /HTTP 404/);
  await assert.rejects(window.__aurWasm, TypeError);
});

test("a file imported by its bare name is on the import map, under the stamp", async () => {
  const map = JSON.parse((await start()).did[0].textContent).imports;
  for (const [file, to] of Object.entries(map)) assert.equal(to, `${file}?v=${STAMP}`);
  const plain = new Set([...waitedFor().keys()].flatMap((file) => importsOf(file, read(file))).filter((i) => i.plain).map((i) => i.file));
  assert.deepEqual([...plain].filter((file) => !(`./${file}` in map)), [], "add each to the import map in apps/web/index.html, or the page loads a second copy, with no stamp");
});

test("what is waited for is told from what comes later, and a name that can't be read is an error", () => {
  const files = {
    "a.js": 'import { x } from "./b.js";\nconst [c] = await Promise.all([import(`./c.js?v=${V}`)]);\nfor (const m of ["d", "e"]) import(`./${m}.js`);\nconst f = async () => (await import("./f.js")).f;',
    "b.js": "const W = await import(new URL(`./g.js${V}`, import.meta.url).href);",
    "c.js": "", "g.js": 'export { y } from "./b.js";',
  };
  assert.deepEqual([...waitedFor("a.js", (file) => files[file])], [["b.js", "a.js:1"], ["g.js", "b.js:1"], ["c.js", "a.js:2"]]);
  assert.deepEqual(importsOf("a.js", files["a.js"]).filter((i) => !i.waits).map((i) => i.file), ["d.js", "e.js", "f.js"]);
  assert.throws(() => importsOf("a.js", "\nawait Promise.all(names.map((n) => import(`./${n}.js`)));"), /a\.js:2 imports a file whose name can't be read/);
});
