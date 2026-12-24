// A boot that fails (#629, docs/architecture/web-runtime.md "A start that
// fails"): `boot_failed` says whether a file it starts from was lost on its
// way (`lost`), because main tells the player two different things. A lost
// file is asked for again and then said, with the connection to check;
// anything else names what went wrong, and no connection comes into it.
//
// worker.js as it is, over the built engine (harness.mjs, `fault`). What the
// player then sees is tests/web/failure_flows.spec.js's.
import test from "node:test";
import assert from "node:assert/strict";
import { startWorker } from "./harness.mjs";

const TIMEOUT = 150_000;
const INIT = { type: "init", seed: 1, poolSize: 8, playableAt: 8, saved: null, farmPorts: [] };

/** What `init` came to on a worker with `fault`: `ready` or `boot_failed`.
 *  `module: null` is main with no compiled engine to share, so the worker
 *  asks for the wasm itself; without it main's is handed over. */
async function boot(t, { fault, init = {}, until = (r) => r.type === "ready" || r.type === "boot_failed" }) {
  const w = await startWorker({ boot: false, errors: true, fault });
  t.after(() => w.stop());
  w.post({ ...INIT, ...init });
  return { w, said: await w.until(until) };
}

for (const [what, fault, file] of [
  ["its glue", { glue: true }, /^auracle_wasm\.js did not load/],
  ["the wasm", { wasm: 9 }, /^auracle_wasm_bg\.wasm did not load/],
  ["the wasm, answered with an error status", { wasm: 9, status: 503 }, /^auracle_wasm_bg\.wasm did not load/],
  ["words.js", { words: true }, /^words\.js did not load/],
]) {
  test(`${what} lost: boot_failed says a file was lost, and which`, { timeout: TIMEOUT }, async (t) => {
    const { said } = await boot(t, { fault, init: { module: null } });
    assert.equal(said.type, "boot_failed");
    assert.equal(said.lost, true);
    assert.match(said.error, file);
    assert.equal(said.re, 1, "it is init's answer");
  });
}

test("the wasm lost once is asked for again, and the engine starts", { timeout: TIMEOUT }, async (t) => {
  const { said } = await boot(t, { fault: { wasm: 1 }, init: { module: null } });
  assert.equal(said.type, "ready");
});

for (const [how, init] of [["compiling its own", { module: null }], ["handed main's", {}]]) {
  test(`an engine the browser will not run (${how}) is no lost file: boot_failed names the cause`, { timeout: TIMEOUT }, async (t) => {
    const { said } = await boot(t, { fault: { refused: true }, init });
    assert.equal(said.type, "boot_failed");
    assert.ok(!said.lost, "nothing was lost");
    assert.equal(said.error, "code generation disallowed");
  });
}

test("a boot that throws once the engine is up is no lost file", { timeout: TIMEOUT }, async (t) => {
  // The fill reads the engine's status first; one that is no JSON (`stub`)
  // throws there.
  const w = await startWorker({ boot: false, errors: true });
  t.after(() => w.stop());
  w.stub("status", "no JSON");
  w.post({ ...INIT });
  const said = await w.until((r) => r.type === "boot_failed");
  assert.equal(w.repliesOf("ready").length, 1);
  assert.ok(!said.lost);
  assert.ok(!said.filling, "with too few sounds to play the app is not up");
  assert.equal(said.re, undefined, "init was answered by ready: this is the worker's own news");
});

// What the engine's status is made to be, once the app is up: the fill reads
// it after every batch, and throws on one that is no JSON. The second is a
// trap's own word, which the parser's message quotes (worker.js `isFatal`).
for (const [what, status, filling] of [
  ["and leaves the engine answering, is `filling`", "no JSON", true],
  ["and takes the engine with it, is not", "unreachable", false],
]) {
  test(`a fill that throws once the app is up, ${what}`, { timeout: TIMEOUT }, async (t) => {
    const w = await startWorker({ boot: false, errors: true });
    t.after(() => w.stop());
    w.post({ ...INIT, poolSize: 40 });
    await w.until((r) => r.type === "playable");
    w.stub("status", status);
    const said = await w.until((r) => r.type === "boot_failed");
    assert.equal(said.filling, filling);
    assert.ok(!said.lost);
  });
}
