// burnin.mjs's plan: the Burn-in job's runners by time, and none when too
// heavy (#456).
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { plan, fileSeconds, testsDeclared, testsListed, median, TARGET_S, LIMIT_S, MAX_RUNNERS } from "./burnin.mjs";

const t = (file, ...secs) => Object.fromEntries(secs.map((s, i) => [`${file} › test ${i}`, s]));

test("a file's time is its tests' times on main, by their keys", () => {
  const timings = { ...t("a.spec.js", 10, 20), ...t("ab.spec.js", 99) };
  assert.equal(fileSeconds("a.spec.js", timings, ""), 30);
});

test("a file main never timed weighs its declared tests at the median", () => {
  const src = 'test("one", async () => {});\ntest.describe("g", () => { test(`two`, f); });\ntest.use({});\ntest.setTimeout(1);';
  assert.equal(testsDeclared(src), 2);
  const timings = t("other.spec.js", 5, 10, 40);
  assert.equal(median(timings), 10);
  assert.equal(fileSeconds("new.spec.js", timings, src), 20);
});

test("the tests a PR adds to a file main has timed weigh the median each", () => {
  // failure_flows.spec.js: main timed 4, the PR's file declared 40.
  const timings = { ...t("a.spec.js", 10, 20), ...t("other.spec.js", 8, 8, 8) };
  const src = Array.from({ length: 5 }, (_, i) => `test("t${i}", f);`).join("\n");
  assert.equal(median(timings), 8);
  assert.equal(fileSeconds("a.spec.js", timings, src), 30 + 3 * 8);
  // Fewer than main timed takes nothing off: the source can't say which went.
  assert.equal(fileSeconds("a.spec.js", timings, 'test("t0", f);'), 30);
});

const listing = {
  suites: [
    {
      file: "a.spec.js", title: "a.spec.js",
      specs: [{ file: "a.spec.js", title: "test 0" }],
      suites: [{ file: "a.spec.js", title: "at 375", specs: [{ file: "a.spec.js", title: "fits" }, { file: "a.spec.js", title: "plays" }] }],
    },
    { file: "b.spec.js", title: "b.spec.js", specs: [{ file: "b.spec.js", title: "one" }] },
  ],
};

test("a listing gives each file's tests by the keys main's times have", () => {
  assert.deepEqual(testsListed(listing), {
    "a.spec.js": ["a.spec.js › test 0", "a.spec.js › at 375 › fits", "a.spec.js › at 375 › plays"],
    "b.spec.js": ["b.spec.js › one"],
  });
});

test("listed, a file weighs the tests it has now: a loop's each, and none that is gone", () => {
  const timings = { "a.spec.js › test 0": 10, "a.spec.js › at 375 › fits": 4, "a.spec.js › gone": 99, "o.spec.js › x": 6, "o.spec.js › y": 6, "o.spec.js › z": 6 };
  const listed = testsListed(listing);
  assert.equal(median(timings), 6);
  assert.equal(fileSeconds("a.spec.js", timings, 'test("one line, in a loop", f)', 6, listed["a.spec.js"]), 10 + 4 + 6);
  const p = plan({ files: ["a.spec.js", "slow.spec.js"], timings, sources: {}, listed });
  assert.equal(p.load, 3 * 20);
  // A file whose tests are all slow is listed with none: nothing to run here.
  assert.equal(p.perFile.find((f) => f.file === "slow.spec.js").seconds, 0);
});

test("light files get one runner, three times each", () => {
  const p = plan({ files: ["a.spec.js"], timings: t("a.spec.js", 20, 20), sources: {} });
  assert.equal(p.load, 120);
  assert.equal(p.runners, 1);
});

test("runners follow the load, never the file count, up to the most", () => {
  // One heavy file (four minutes once, twelve repeated) takes two runners.
  const heavy = plan({ files: ["h.spec.js"], timings: t("h.spec.js", ...Array(8).fill(30)), sources: {} });
  assert.equal(heavy.runners, Math.ceil((3 * 240) / TARGET_S));
  // Five light files take one.
  const files = ["a", "b", "c", "d", "e"].map((x) => `${x}.spec.js`);
  const light = plan({ files, timings: Object.assign({}, ...files.map((f) => t(f, 5))), sources: {} });
  assert.equal(light.runners, 1);
  assert.ok(heavy.runners <= MAX_RUNNERS);
});

test("a file too heavy for the job's limits is left out, and run once", () => {
  // Fifteen minutes once is forty-five repeated: past LIMIT_S on each of the most runners.
  const p = plan({ files: ["big.spec.js"], timings: t("big.spec.js", ...Array(30).fill(30)), sources: {} });
  assert.ok(3 * 15 * 60 > MAX_RUNNERS * LIMIT_S);
  assert.deepEqual([p.runners, p.files, p.left], [0, [], ["big.spec.js"]]);
});

test("a heavy edit burns in what fits, a new spec first and then the lightest", () => {
  const timings = { ...t("heavy.spec.js", ...Array(16).fill(30)), ...t("mid.spec.js", ...Array(8).fill(30)), ...t("light.spec.js", 20) };
  const src = { "new.spec.js": 'test("a", f); test("b", f);' };
  const p = plan({ files: ["heavy.spec.js", "light.spec.js", "mid.spec.js", "new.spec.js"], timings, sources: src });
  // The new spec and the lightest go first, then mid; heavy (24 minutes
  // repeated) would take the whole past three runners of seven minutes.
  assert.deepEqual(p.files, ["light.spec.js", "mid.spec.js", "new.spec.js"]);
  assert.deepEqual(p.left, ["heavy.spec.js"]);
  assert.ok(p.load <= MAX_RUNNERS * LIMIT_S);
  assert.ok(p.runners >= 1 && p.runners <= MAX_RUNNERS);
  assert.ok(p.load / p.runners <= LIMIT_S);
});

test("no files, no burn-in", () => {
  assert.equal(plan({ files: [], timings: {}, sources: {} }).runners, 0);
});

test("a listing that failed is never read as no tests: the source is counted, and it says so", () => {
  const dir = mkdtempSync(join(tmpdir(), "burnin-"));
  const run = (name, text) => {
    const path = join(dir, name);
    if (text !== undefined) writeFileSync(path, text);
    const r = spawnSync(process.execPath, [fileURLToPath(new URL("./burnin.mjs", import.meta.url)), "--listing", path, "--files", "failure_flows.spec.js"], { encoding: "utf8" });
    return { status: r.status, out: r.stdout.trim(), said: /no listing \(/.test(r.stderr), load: Number(/~([\d.]+) min/.exec(r.stderr)[1]) };
  };
  try {
    const good = JSON.stringify({ suites: [{ file: "failure_flows.spec.js", specs: [{ file: "failure_flows.spec.js", title: "one" }] }] });
    // One test, with no times: the default weight, three times over.
    assert.deepEqual(run("good.json", good), { status: 0, out: "1 failure_flows.spec.js", said: false, load: 0.6 });
    // What Playwright writes when a spec doesn't load, a file cut short, an
    // empty one, and none at all.
    for (const [name, text] of [["errors.json", '{"suites":[],"errors":[{"message":"SyntaxError: x"}]}'], ["cut.json", good.slice(0, 30)], ["empty.json", ""], ["null.json", "null"], ["missing.json"]]) {
      const r = run(name, text);
      assert.equal(r.status, 0, name);
      assert.ok(r.said, `${name}: says it had no listing`);
      assert.ok(r.load > 0.6, `${name}: the source's tests are counted, not none (${r.load} min)`);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
