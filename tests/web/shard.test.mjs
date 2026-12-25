// shard.mjs timings: the times the next run's deal weighs each test by. A
// test's time is the median of its runs that passed, in seconds to a tenth:
// a failed run's time is how long it took to fail (a timeout's is the
// timeout), so it never counts, except in the nightly Speed budgets' own
// timings (`--failed`), kept for each browser (`--by-project`), which its
// deal (`plan`) weighs each browser's tests by. `size`: how many runners the
// full gate takes, by those times. And `budgets`: the table of
// budgets over their limit, and the other failures, that the run's summary
// and that job's issue comment show. And `cut`: what a run stopped for time
// says where its repeats may be cut, the Burn-in's, with the order Playwright
// runs repeats in, which decides what a cut costs. Run as CI runs it, the CLI
// on files, and `run --repeats-may-be-cut` itself on specs that open no page.
// `make web-check` runs it.
import assert from "node:assert/strict";
import { execFile, execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));

const run = (status, duration) => ({ status, duration });
/** A spec at the top of its file: one test per repeat, each with its run. */
const spec = (title, runs) => ({ title, file: "a.spec.js", line: 1, tags: [], tests: runs.map((r) => ({ results: [r] })) });
const report = (specs, suites = []) => ({ suites: [{ title: "a.spec.js", file: "a.spec.js", specs, suites }], errors: [] });

/** `node shard.mjs timings --out <t.json> <reports…>` over these timings and
 *  reports (null for a report path with no file), and what it wrote. */
function fold(timings, reports) {
  const dir = mkdtempSync(join(tmpdir(), "shard-"));
  const out = join(dir, "timings.json");
  if (timings) writeFileSync(out, JSON.stringify(timings));
  const paths = reports.map((r, i) => {
    const path = join(dir, `report-${i}.json`);
    if (r) writeFileSync(path, JSON.stringify(r));
    return path;
  });
  execFileSync(process.execPath, [join(HERE, "shard.mjs"), "timings", "--out", out, ...paths], { stdio: "pipe" });
  return JSON.parse(readFileSync(out, "utf8"));
}

test("the tier takes as many runners as keep each under nine and a half planned minutes, from 12 to 20, and says when that is too few", () => {
  const size = (mins) => {
    const out = join(mkdtempSync(join(tmpdir(), "shard-")), "timings.json");
    // Tests of half a minute each, so many minutes in all.
    if (mins != null) writeFileSync(out, JSON.stringify(Object.fromEntries(Array.from({ length: mins * 2 }, (_, i) => [`a.spec.js › ${i}`, 30]))));
    const r = spawnSync(process.execPath, [join(HERE, "shard.mjs"), "size", "--timings", out], { encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
    return [r.stdout, r.stderr];
  };
  assert.deepEqual(size(150), ["16\n", ""]); // the tier on 2026-12-25
  assert.deepEqual(size(152), ["16\n", ""]); // 9.5 each
  assert.deepEqual(size(153), ["17\n", ""]);
  assert.deepEqual(size(75), ["12\n", ""]);
  assert.deepEqual(size(190), ["20\n", ""]);
  const [n, said] = size(191);
  assert.equal(n, "20\n");
  assert.match(said, /^::warning::The browser tier is 191\.0 min of tests, more than 20 runners can hold/);
  assert.deepEqual(size(null), ["16\n", ""]); // no times at all
});

test("a test's time is the median of its runs that passed; a failed run's time does not count", () => {
  const t = fold(null, [report([
    // Two passed, and one failed at its timeout, last: 6 s, not 9 (the
    // failed run counted) nor 60 (the last run taken).
    spec("two passed, one timed out", [run("passed", 3000), run("passed", 9000), run("failed", 60_000)]),
    // Three passed: the middle one, not the mean (12 s).
    spec("three passed", [run("passed", 30_000), run("passed", 2000), run("passed", 4000)]),
    // An interrupted run took as long as it got.
    spec("one passed, one cut short", [run("passed", 1500), run("interrupted", 40_000)]),
  ])]);
  assert.deepEqual(t, {
    "a.spec.js › one passed, one cut short": 1.5,
    "a.spec.js › three passed": 4,
    "a.spec.js › two passed, one timed out": 6,
  });
});

test("a test that never passed, or did not run, keeps the time it had; a test with none yet gets one", () => {
  const t = fold(
    { "a.spec.js › never passed": 7.5, "a.spec.js › not run": 12, "a.spec.js › ran": 99 },
    [report([spec("never passed", [run("failed", 120_000), run("timedOut", 120_000)]), spec("ran", [run("passed", 2000)]), spec("new", [run("passed", 800)])])],
  );
  assert.deepEqual(t, { "a.spec.js › never passed": 7.5, "a.spec.js › new": 0.8, "a.spec.js › not run": 12, "a.spec.js › ran": 2 });
});

test("a test's repeats inside a describe, each a spec of its own, and its runs across runners' reports are one test's runs", () => {
  const inner = (r) => ({ title: "inner", file: "a.spec.js", line: 4, tags: [], tests: [{ results: [r] }] });
  const group = (runs) => [{ title: "group", file: "a.spec.js", line: 3, specs: runs.map(inner) }];
  const t = fold(null, [
    report([], group([run("passed", 1000), run("passed", 5000)])),
    // A runner that stopped before its tests wrote no report: skipped.
    null,
    report([], group([run("passed", 3000), run("failed", 90_000)])),
  ]);
  assert.deepEqual(t, { "a.spec.js › group › inner": 3 });
});

// The nightly Speed budgets job runs the same tests in two browsers and deals
// each browser's runners by that browser's times, from one report that
// merges both.
const projectSpec = (title, runs) => ({ title, file: "a.spec.js", line: 1, tags: [], tests: runs.map(([project, r]) => ({ projectName: project, results: [r] })) });

test("--by-project keeps a time for each project a test ran in; --failed counts a failed or timed-out run, never an interrupted one", () => {
  const dir = mkdtempSync(join(tmpdir(), "shard-"));
  const out = join(dir, "timings.json");
  const path = join(dir, "merged.json");
  writeFileSync(path, JSON.stringify(report([
    projectSpec("both", [["chromium", run("passed", 60_000)], ["firefox", run("passed", 30_000)]]),
    // Over a budget, so failed, having run to its end: its time is how long
    // it holds its runner.
    projectSpec("over a budget", [["chromium", run("failed", 240_000)], ["firefox", run("timedOut", 120_000)]]),
    projectSpec("cut short", [["chromium", run("interrupted", 5_000)]]),
  ])));
  writeFileSync(out, JSON.stringify({ "a.spec.js › both": 9 }));
  execFileSync(process.execPath, [join(HERE, "shard.mjs"), "timings", "--out", out, "--by-project", "--failed", path], { stdio: "pipe" });
  assert.deepEqual(JSON.parse(readFileSync(out, "utf8")), {
    // The plain time it had is kept: a tier seeded from another's.
    "a.spec.js › both": 9,
    "[chromium] a.spec.js › both": 60,
    "[chromium] a.spec.js › over a budget": 240,
    "[firefox] a.spec.js › both": 30,
    "[firefox] a.spec.js › over a budget": 120,
  });
  // Without the two, as the gate folds: the median of the passed runs of
  // every project, under the plain key.
  assert.deepEqual(fold(null, [JSON.parse(readFileSync(path, "utf8"))]), { "a.spec.js › both": 45 });
});

/** A listing as `npx playwright test --list --reporter=json` writes one, of
 *  tests in `project`, each `[title, line]`. */
const listing = (project, tests) => report(tests.map(([title, line]) => ({ title, file: "a.spec.js", line, tags: [], tests: [{ projectName: project }] })));

/** `node shard.mjs plan` over a listing and timings: each runner's load in
 *  minutes, and its first line. */
function planOf(list, timings, shards) {
  const dir = mkdtempSync(join(tmpdir(), "shard-"));
  writeFileSync(join(dir, "list.json"), JSON.stringify(list));
  writeFileSync(join(dir, "t.json"), JSON.stringify(timings));
  const text = execFileSync(process.execPath, [join(HERE, "shard.mjs"), "plan", "--shards", String(shards), "--timings", join(dir, "t.json"), "--listing", join(dir, "list.json")], { encoding: "utf8" });
  return { head: text.split("\n")[0], loads: [...text.matchAll(/~(\d+\.\d) min/g)].map((m) => Number(m[1])) };
}

test("a tier folded by project deals by the listed project's times, and before it has any by its plain ones", () => {
  const tests = [["long", 1], ["short", 2], ["mid", 3]];
  const timings = {
    "a.spec.js › long": 60, "a.spec.js › short": 6, "a.spec.js › mid": 30,
    "[firefox] a.spec.js › long": 120, "[firefox] a.spec.js › short": 600, "[firefox] a.spec.js › mid": 300,
  };
  // Firefox's own times: `short` alone is the heaviest runner's load.
  const firefox = planOf(listing("firefox", tests), timings, 2);
  assert.deepEqual(firefox.loads, [10, 7]);
  assert.match(firefox.head, /^3 tests, 3 with a time from main in firefox /);
  // Chromium has none of its own yet: the plain times, as the gate deals.
  const chromium = planOf(listing("chromium", tests), timings, 2);
  assert.deepEqual(chromium.loads, [1, 0.6]);
  assert.match(chromium.head, /^3 tests, 3 with a time from main \(others/);
});

test("a test with no time in its project weighs its time in another, or its plain one, scaled by how the two compare, and only with neither the median", () => {
  // Chromium takes twice Firefox's time on the tests both timed, and four
  // times the gate's. `short` is the test the cut stopped in Chromium,
  // which Firefox ran; `solo` ran in neither, but has a time on the gate;
  // `new` has none anywhere.
  const timings = {
    "a.spec.js › long": 60, "a.spec.js › mid": 30, "a.spec.js › solo": 10,
    "[firefox] a.spec.js › long": 120, "[firefox] a.spec.js › mid": 60, "[firefox] a.spec.js › short": 300,
    "[chromium] a.spec.js › long": 240, "[chromium] a.spec.js › mid": 120,
  };
  const got = planOf(listing("chromium", [["long", 1], ["mid", 2], ["short", 3], ["solo", 4], ["new", 5]]), timings, 3);
  assert.match(got.head, /^5 tests, 2 with a time from main in chromium, 2 by their time in another browser or on the gate, scaled \(others weigh 240\.0 s\)/);
  // short 300 × 2 = 600 s alone; long 240 and mid 120; new 240 (the
  // median) and solo 10 × 4 = 40. Weighed the median, short would share a
  // runner as the cut test did.
  assert.deepEqual(got.loads, [10, 6, 4.7]);
});

test("a test asked for three times weighs three of its runs, listed as one entry or as three", () => {
  // As `--list --repeat-each=3` writes them: one spec with three tests from
  // the config's own folder, as CI lists the suite, and three specs with one
  // each from another.
  const three = [1, 2, 3].map(() => ({ projectName: "chromium" }));
  const rep = report([{ title: "top", file: "a.spec.js", line: 1, tags: [], tests: three }], [{ title: "group", file: "a.spec.js", line: 3, specs: three.map((t) => ({ title: "in", file: "a.spec.js", line: 4, tags: [], tests: [t] })) }]);
  const got = planOf(rep, { "a.spec.js › top": 60, "a.spec.js › group › in": 60 }, 2);
  assert.match(got.head, /^6 tests, 6 with a time from main /);
  assert.deepEqual(got.loads, [3, 3]);
});

/** A result of a test in `project` that recorded these annotations, ended
 *  `status`, with these errors' messages. */
const result = (status, annotations, errors = []) => ({ status, duration: 1000, annotations, errors: errors.map((message) => ({ message })) });
const budgetSpec = (title, line, project, r, expectedStatus = "passed") => ({ title, file: "b.spec.js", line, tags: [], tests: [{ projectName: project, expectedStatus, results: [r] }] });
const RUNNER = { type: "runner", description: "4 × AMD EPYC 7763 64-Core Processor" };

/** `node shard.mjs budgets [--failures] --out <file> <report>`: what it
 *  printed, and what it wrote. Outside a run of Actions, unless `env` says
 *  otherwise (this suite runs inside one in CI). */
function budgets(rep, flags = [], env = {}) {
  const dir = mkdtempSync(join(tmpdir(), "shard-"));
  writeFileSync(join(dir, "merged.json"), JSON.stringify(rep));
  const out = join(dir, "over.md");
  const outside = { GITHUB_STEP_SUMMARY: "", GITHUB_SERVER_URL: "", GITHUB_REPOSITORY: "", GITHUB_SHA: "" };
  const printed = execFileSync(process.execPath, [join(HERE, "shard.mjs"), "budgets", ...flags, "--out", out, join(dir, "merged.json")], { encoding: "utf8", env: { ...process.env, ...outside, ...env } });
  return { printed, written: readFileSync(out, "utf8") };
}

test("each budget over its limit is a row: its name, figure and limit, the browser, the profile's rates, the runner's CPU and the test", () => {
  const rep = report([
    budgetSpec("a pick", 10, "firefox", result("failed", [
      { type: "budget", description: "pick 12 → the next pair on the table 3404 ms of 100 ms on air in firefox (engine and farm ×8.21, page ×1) (over)" },
      { type: "budget", description: "within: the click → sounding 40 ms of 100 ms on air in firefox (engine and farm ×8.21, page ×1)" },
      RUNNER,
    ], ["Error: budget: pick 12 → the next pair on the table\n\nexpect(received).toBeLessThanOrEqual(expected)"])),
    // A name with its own parentheses and a pipe; on the gate, no profile
    // and no runner (the test passed).
    budgetSpec("a frame", 20, "chromium", result("passed", [{ type: "budget", description: "a frame (median) | loop 5 ms of 2 ms (over)" }])),
  ]);
  const { written } = budgets(rep);
  const rows = written.split("\n").filter((l) => l.startsWith("| ") && !l.startsWith("| Budget") && !l.startsWith("| ---"));
  assert.deepEqual(rows, [
    "| a frame (median) \\| loop | 5 ms | 2 ms | chromium | — | — | a frame (`b.spec.js:20`) |",
    "| pick 12 → the next pair on the table | 3404 ms | 100 ms | firefox | air: engine and farm ×8.21, page ×1 | 4 × AMD EPYC 7763 64-Core Processor | a pick (`b.spec.js:10`) |",
  ]);
  // In a run of Actions, the place links to the test's line at the run's commit.
  const run = { GITHUB_SERVER_URL: "https://github.com", GITHUB_REPOSITORY: "o/r", GITHUB_SHA: "abc123" };
  assert.match(budgets(rep, [], run).written, /\| a pick \(\[`b\.spec\.js:10`\]\(https:\/\/github\.com\/o\/r\/blob\/abc123\/tests\/web\/b\.spec\.js#L10\)\) \|$/m);
  assert.match(written, /^2 over their limit: 1 in chromium, 1 in firefox\./m);
  // A test that failed on its budgets alone is not a failure of another kind.
  assert.doesNotMatch(budgets(rep, ["--failures"]).written, /other than a budget/);
});

test("--failures lists each test that failed on something other than a budget, or was cut short, with its runner", () => {
  const rep = report([
    budgetSpec("stalls", 30, "chromium", result("timedOut", [RUNNER], ["Test timeout of 114878ms exceeded."])),
    budgetSpec("both", 40, "firefox", result("failed", [RUNNER, { type: "budget", description: "x 9 ms of 1 ms (over)" }], ["Error: budget: x", "\u001b[31mError: expect(locator).toHaveText(expected) failed\u001b[39m\n\nLocator: …"])),
    budgetSpec("cut", 50, "chromium", result("interrupted", [], ["Error: page.waitForTimeout: Test ended."])),
    budgetSpec("fine", 60, "chromium", result("passed", [])),
  ]);
  const { written, printed } = budgets(rep, ["--failures"]);
  assert.match(written, /#### Failed on something other than a budget \(3\)/);
  assert.match(written, /^- `b\.spec\.js:30` in chromium on 4 × AMD EPYC 7763 64-Core Processor: stalls: Test timeout of 114878ms exceeded\.$/m);
  assert.match(written, /^- `b\.spec\.js:50` in chromium: cut: interrupted: its runner reached its cut/m);
  assert.match(written, /^- `b\.spec\.js:40` in firefox on .*: both: Error: expect\(locator\)\.toHaveText\(expected\) failed$/m);
  assert.doesNotMatch(written, /fine/);
  assert.equal(printed.trim(), written.trim());
  // Without the flag, as the gate's report asks, only the budgets.
  assert.doesNotMatch(budgets(rep).written, /other than a budget/);
});

test("--failures judges a run against what its test expects: a test.fail() that fails is no failure, and one that passes is", () => {
  const rep = report([
    budgetSpec("judged", 70, "firefox", result("failed", [RUNNER], ["Error: budget: over", "Error: expect(received).toBe(expected)"]), "failed"),
    budgetSpec("not judged", 80, "chromium", result("passed", [RUNNER]), "failed"),
    budgetSpec("stalls", 90, "chromium", result("timedOut", [], ["Test timeout of 1000ms exceeded."]), "failed"),
  ]);
  const { written } = budgets(rep, ["--failures"]);
  assert.match(written, /#### Failed on something other than a budget \(2\)/);
  assert.match(written, /^- `b\.spec\.js:80` in chromium on .*: not judged: passed, where it is marked to end failed \(test\.fail\)$/m);
  assert.match(written, /^- `b\.spec\.js:90` in chromium: stalls: Test timeout of 1000ms exceeded\.$/m);
  assert.doesNotMatch(written, /b\.spec\.js:70/);
});

test("with none over, the file says so; with too many for a comment, it is cut to whole rows and says how many went", () => {
  assert.match(budgets(report([budgetSpec("ok", 1, "chromium", result("passed", [{ type: "budget", description: "a 1 ms of 100 ms" }]))])).written, /^No budget was over its limit\.$/m);
  const many = Array.from({ length: 400 }, (_, i) => budgetSpec(`t${i}`, i + 1, "chromium", result("failed", [RUNNER, { type: "budget", description: `${"a long budget name ".repeat(4)}${i} 900 ms of 100 ms on air in chromium (engine, farm and page ×9) (over)` }], ["Error: budget: …"])));
  const { written, printed } = budgets(report(many));
  assert.ok(written.length <= 40_000, `${written.length} characters`);
  const kept = written.split("\n").filter((l) => /^\| a long/.test(l)).length;
  assert.match(written, new RegExp(`… and ${400 - kept} more: the run's summary lists them all\\.\\n$`));
  assert.ok(kept > 100 && kept < 400, `${kept} rows kept`);
  // The summary keeps them all.
  assert.equal(printed.split("\n").filter((l) => /^\| a long/.test(l)).length, 400);
});

/** When `cutOf`'s run was stopped. */
const STOPPED = Date.parse("2026-12-24T12:00:00Z");
/** A report of `c.spec.js` as a run that was asked for three of each test
 *  writes it: `tests` is title → the status of each run, or its result; a
 *  pass took a second, one the cut stopped had run for one, and a run that
 *  never started has no result. A test is one spec with its three runs; one
 *  in a describe (`in …`) here a spec for each, the other way a report can
 *  hold them. */
function cutReport(tests, { expected = {}, errors = [] } = {}) {
  const file = { title: "c.spec.js", file: "c.spec.js", specs: [], suites: [] };
  Object.entries(tests).forEach(([title, statuses], i) => {
    const runs = statuses.map((status) => ({ projectName: "chromium", expectedStatus: expected[title] || "passed", results: status ? [{ duration: 1000, startTime: new Date(STOPPED - 1000).toISOString(), errors: status === "passed" ? [] : [{ message: "RuntimeError: unreachable" }], ...(status.status ? status : { status }) }] : [] }));
    const spec = (t) => ({ title, file: "c.spec.js", line: 10 + i, tags: [], tests: t });
    if (title.startsWith("in ")) file.suites.push({ title: "group", file: "c.spec.js", line: 9, specs: runs.map((t) => spec([t])) });
    else file.specs.push(spec(runs));
  });
  return { suites: [file], errors };
}

/** `node shard.mjs cut` on that report, of a runner dealt `dealt` (three of
 *  each test in the report, unless it says: by title, or as a listing): its
 *  exit code, what it printed and what it added to the run's summary. */
function cutOf(rep, dealt) {
  const dir = mkdtempSync(join(tmpdir(), "shard-"));
  const titles = Array.isArray(dealt) ? dealt : dealt ? [] : [...new Set([rep.suites[0], ...rep.suites[0].suites].flatMap((s) => s.specs.map((t) => t.title)))];
  writeFileSync(join(dir, "list.json"), JSON.stringify(titles.length ? cutReport(Object.fromEntries(titles.map((t) => [t, [null, null, null]]))) : dealt));
  if (rep) writeFileSync(join(dir, "report.json"), JSON.stringify(rep));
  const summary = join(dir, "summary.md");
  const r = spawnSync(process.execPath, [join(HERE, "shard.mjs"), "cut", "--listing", join(dir, "list.json"), "--at", new Date(STOPPED).toISOString(), join(dir, "report.json")], {
    encoding: "utf8", env: { ...process.env, GITHUB_ACTIONS: "true", GITHUB_STEP_SUMMARY: summary, GITHUB_SERVER_URL: "", GITHUB_REPOSITORY: "", GITHUB_SHA: "" },
  });
  return { code: r.status, printed: r.stdout, summary: existsSync(summary) ? readFileSync(summary, "utf8") : "" };
}

test("a burn-in stopped after its first pass is green: a warning, and the summary names each test not run every time and how often it passed", () => {
  const { code, printed, summary } = cutOf(cutReport({
    "whole": ["passed", "passed", "passed"],
    // The test the cut stopped, with the errors being stopped gave it.
    "stopped": ["passed", "passed", "interrupted"],
    // Never started again: no result, or one Playwright calls skipped.
    "not reached": ["passed", null, "skipped"],
    "in a describe": ["passed", "passed", null],
    // One that skips itself, and one that is to fail, ran as they should.
    "skips itself": ["skipped", "skipped", "skipped"],
    "is to fail": ["failed", null, null],
  }, { expected: { "skips itself": "skipped", "is to fail": "failed" } }));
  assert.equal(code, 0);
  assert.match(printed, /^::warning title=Not run every time::.*every test here had passed at least once, but for any that only skips itself, and none had failed.* 4 tests did not run as often as asked.*make browser-changed REPEAT=3.* on the one that was running was recorded once it was being stopped: a failure before that.* would have made this red\..*$/m);
  assert.doesNotMatch(printed, /::error/);
  assert.deepEqual(summary.split("\n").filter((l) => l.startsWith("- ")), [
    "- `c.spec.js:11` stopped: passed 2 of 3, stopped 1.0 s into the next (it had passed in 1.0 s at the slowest)",
    "- `c.spec.js:12` not reached: passed 1 of 3",
    "- `c.spec.js:14` is to fail: passed 1 of 3",
    "- `c.spec.js:15` group › in a describe: passed 2 of 3",
  ]);
  assert.match(summary, /^### Not run every time$/m);
  // Stopped as the last one ended: nothing is owed, so nothing is said.
  const whole = cutOf(cutReport({ "whole": ["passed", "passed", "passed"] }));
  assert.equal(whole.code, 0);
  assert.doesNotMatch(whole.printed, /::warning/);
});

test("a burn-in stopped inside its first pass is red, and says time ran out before every test had run once", () => {
  const all = { "ran": ["passed", null, null], "stopped": ["interrupted", null, null], "never started": [null, null, null] };
  const { code, printed, summary } = cutOf(cutReport(all));
  assert.equal(code, 1);
  assert.match(printed, /^::error title=Time ran out before every test had run once::.*2 tests here never passed, and none failed/m);
  assert.deepEqual(summary.split("\n").filter((l) => l.startsWith("- ")), ["- `c.spec.js:11` stopped", "- `c.spec.js:12` never started"]);
  // The deal says which tests there were: one the report leaves out never ran.
  const left = cutOf(cutReport({ "ran": ["passed", null, null] }), ["ran", "not in the report"]);
  assert.equal(left.code, 1);
  assert.match(left.summary, /^- `c\.spec\.js:11` not in the report$/m);
  // A browser's pass says nothing for another's.
  const inTwo = (statuses) => {
    const two = cutReport({ "ran in one": statuses });
    two.suites[0].specs[0].tests[1].projectName = "webkit";
    return two;
  };
  assert.equal(cutOf(inTwo(["passed", null]), inTwo([null, null])).code, 1);
  assert.equal(cutOf(inTwo(["passed", "passed"]), inTwo([null, null])).code, 0);
});

test("a burn-in with a test that failed or timed out is red however it was stopped, whatever else had passed", () => {
  for (const status of ["failed", "timedOut"]) {
    // In a repeat, after a pass; and as the cut came, its teardown running.
    const { code, printed, summary } = cutOf(cutReport({ "whole": ["passed", "passed", "passed"], "once in three": ["passed", status, null], "stopped": ["passed", "interrupted", null] }));
    assert.equal(code, 1, status);
    // The comma escaped: GitHub's runner ends a title at one.
    assert.match(printed, /^::error title=Failed%2C and cut short::/m);
    assert.deepEqual(summary.split("\n").filter((l) => l.startsWith("- ")), [`- \`c.spec.js:11\` once in three: ${status}`]);
  }
  // A failure outranks a first pass left unfinished: it is what to fix.
  assert.match(cutOf(cutReport({ "bad": ["failed", null, null], "never started": [null, null, null] })).printed, /title=Failed%2C and cut short/);
  // One marked to fail that passes is a failure, as Playwright judges it.
  assert.equal(cutOf(cutReport({ "is to fail": ["passed", null, null] }, { expected: { "is to fail": "failed" } })).code, 1);
});

test("what a page threw counts in the run the cut stopped, not in one that ended: that one's own verdict has it", () => {
  const threw = (status) => ({ status, annotations: [{ type: "page error", description: "x is undefined" }] });
  assert.equal(cutOf(cutReport({ "throws on purpose": [threw("passed"), "passed", "interrupted"] })).code, 0);
  assert.equal(cutOf(cutReport({ "throws": ["passed", "passed", threw("interrupted")] })).code, 1);
});

test("a test that skipped itself has not passed: red once the cut stopped it, and no reason for red where it does nothing else", () => {
  const skips = { expected: { "skips": "skipped" } };
  // Its first run skipped, and the second was running: it never ran whole.
  const first = cutReport({ "skips": ["skipped", null, null] }, skips);
  first.suites[0].specs[0].tests[1] = cutReport({ "x": ["interrupted"] }).suites[0].specs[0].tests[0];
  const { code, printed } = cutOf(first);
  assert.equal(code, 1);
  assert.match(printed, /title=Time ran out before every test had run once::/);
  // One that does nothing but skip itself: more time would not have run it.
  const only = cutOf(cutReport({ "skips": ["skipped", null, null], "ran": ["passed", "passed", "passed"] }, skips));
  assert.equal(only.code, 0);
  assert.match(only.summary, /^- `c\.spec\.js:10` skips: passed 0 and skipped itself 1 of 3$/m);
});

test("a burn-in's stopped repeat is red as a hang past three times its slowest pass here and 30 s, and green short of either", () => {
  const pass = (s) => ({ status: "passed", duration: s * 1000 });
  /** Stopped `s` seconds in; its teardown after that is no part of it. */
  const stopped = (s) => ({ status: "interrupted", duration: s * 1000 + 60_000, startTime: new Date(STOPPED - s * 1000).toISOString() });
  const of = (...runs) => cutOf(cutReport({ "whole": [pass(90), pass(90), pass(90)], "slow": runs }));
  const hung = of(pass(5), pass(12), stopped(36.1));
  assert.equal(hung.code, 1);
  assert.match(hung.printed, /^::error title=Failed%2C and cut short::.*1 test had failed or hung\./m);
  assert.deepEqual(hung.summary.split("\n").filter((l) => l.startsWith("- ")), ["- `c.spec.js:11` slow: hung: it had run for 36.1 s when it was stopped, and passed here in 12.0 s at the slowest"]);
  // Not past three times its slowest pass; past it, and not past 30 s.
  const slower = of(pass(12), pass(5), stopped(36));
  assert.equal(slower.code, 0);
  assert.match(slower.summary, /slow: passed 2 of 3, stopped 36\.0 s into the next \(it had passed in 12\.0 s at the slowest\)$/m);
  assert.equal(of(pass(1), stopped(30), null).code, 0);
  assert.equal(of(pass(1), stopped(30.1), null).code, 1);
});

test("a stopped burn-in is red where nothing says what passed: no report, an error outside any test, a status not known", () => {
  assert.match(cutOf(null, ["a"]).printed, /^::error title=Cut short%2C with no report::/m);
  assert.equal(cutOf(null, ["a"]).code, 1);
  const outside = cutOf(cutReport({ "ran": ["passed", null, null] }, { errors: [{ message: "Error: the server died" }] }));
  assert.equal(outside.code, 1);
  assert.match(outside.summary, /^- Error: the server died$/m);
  assert.equal(cutOf(cutReport({ "ran": ["passed", "something new", null] })).code, 1);
  assert.equal(cutOf(cutReport({}), { suites: [] }).code, 1, "a deal of no tests");
});

// The rule above costs a PR nothing only while a cut falls among repeats:
// while Playwright runs every test once before any a second time. It is how
// it groups tests by worker, not a promise, so this asks the Playwright the
// lockfile has, with real files and the options CI's burn-in passes. The
// tests open no page, so no browser starts and the browser queue is not
// asked.
test("--repeat-each runs every test of every file once before any a second time", () => {
  // The two settings the order rests on, as the suite has them.
  const config = readFileSync(join(HERE, "playwright.config.js"), "utf8");
  assert.match(config, /^ {2}workers: 1,$/m);
  assert.match(config, /^ {2}fullyParallel: true,$/m);
  const dir = mkdtempSync(join(tmpdir(), "shard-"));
  const order = join(dir, "order.txt");
  symlinkSync(join(HERE, "node_modules"), join(dir, "node_modules"));
  writeFileSync(join(dir, "playwright.config.js"), "module.exports = { testDir: __dirname, outputDir: __dirname + '/results', workers: 1, fullyParallel: true, reporter: 'line' };\n");
  // What the specs do: a loop of describes on one line, each with a screen
  // of its own; a describe with hooks; tests at the top of their file.
  const file = (name) => `
    const { test } = require("@playwright/test");
    const ran = (info) => require("fs").appendFileSync(${JSON.stringify(order)}, info.repeatEachIndex + " " + info.titlePath.join(" › ") + "\\n");
    for (const w of [390, 1440]) test.describe("at " + w, () => { test.use({ viewport: { width: w, height: 700 } }); test("sized", async ({}, info) => ran(info)); });
    test.describe("with hooks", () => { test.beforeAll(() => {}); test("one", async ({}, info) => ran(info)); test("two", async ({}, info) => ran(info)); });
    test("top of ${name}", async ({}, info) => ran(info));
  `;
  for (const name of ["a", "b"]) writeFileSync(join(dir, `${name}.spec.js`), file(name));
  // Outside any run's limit, and not as a test of this one.
  const env = { ...process.env, AURACLE_GLOBAL_TIMEOUT_MIN: "", GITHUB_STEP_SUMMARY: "", CI: "" };
  delete env.NODE_TEST_CONTEXT;
  const r = spawnSync(process.execPath, [join(HERE, "shard.mjs"), "run", "--shard", "1/1", "--files", "/a.spec.js /b.spec.js", "--repeats-may-be-cut", "--", "--config", join(dir, "playwright.config.js"), "--repeat-each=3"], { encoding: "utf8", env });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const lines = readFileSync(order, "utf8").trim().split("\n");
  assert.equal(lines.length, 30);
  assert.deepEqual(lines.map((l) => l[0]).join(""), "0".repeat(10) + "1".repeat(10) + "2".repeat(10), lines.join("\n"));
  assert.equal(new Set(lines.slice(0, 10)).size, 10);
});

// The whole way from the stop to the exit code, on the suite's own config
// (its reporters, its limit), with no server and an output folder of its own
// (Playwright clears the one it is given). The specs open no page, so no
// browser starts. No clock decides them: the timer `run` sets for the stop is
// held until the spec says it is where it is to be stopped (`hang`), since a
// loaded machine can take longer to start Playwright than any wait worth
// having here.
describe("run --repeats-may-be-cut, for real", { concurrency: true }, () => {
  /** `run`, as the Burn-in's job calls it, of a folder of these specs (name →
   *  its code) three times each, with a limit of ten minutes: its exit code,
   *  what it printed, what it added to the run's summary after the plan, and
   *  the time it set for the stop, in minutes. */
  function burnIn(files, { shard = "1/1", may = ["--repeats-may-be-cut"] } = {}) {
    const dir = mkdtempSync(join(tmpdir(), "shard-"));
    symlinkSync(join(HERE, "node_modules"), join(dir, "node_modules"));
    copyFileSync(join(HERE, "playwright.config.js"), join(dir, "suite.config.js"));
    writeFileSync(join(dir, "playwright.config.js"), 'module.exports = { ...require("./suite.config.js"), webServer: undefined, outputDir: __dirname + "/results" };\n');
    // The one timer shard.mjs sets, fired by the spec's file.
    writeFileSync(join(dir, "stop.mjs"), `
      import { existsSync, writeFileSync } from "node:fs";
      globalThis.setTimeout = (stop, ms) => {
        writeFileSync(process.env.STOP_HERE + ".set", String(ms));
        const held = setInterval(() => { if (existsSync(process.env.STOP_HERE)) { clearInterval(held); stop(); } }, 20);
        return held;
      };
    `);
    for (const [name, code] of Object.entries(files)) writeFileSync(join(dir, `${name}.spec.js`), code);
    const summary = join(dir, "summary.md");
    // No links: on GitHub this test's own run would lend the summary its names.
    const env = { ...process.env, STOP_HERE: join(dir, "stop"), AURACLE_GLOBAL_TIMEOUT_MIN: "10", AURACLE_BROWSER: "", AURACLE_RUN_REPORT: "", CI: "", GITHUB_ACTIONS: "true", GITHUB_SERVER_URL: "", GITHUB_REPOSITORY: "", GITHUB_SHA: "", GITHUB_STEP_SUMMARY: summary };
    delete env.NODE_TEST_CONTEXT;
    const args = ["run", "--shard", shard, "--files", Object.keys(files).map((n) => `/${n}.spec.js`).join(" "), ...may, "--", "--config", join(dir, "playwright.config.js"), "--repeat-each=3"];
    return new Promise((resolve) => {
      execFile(process.execPath, ["--import", pathToFileURL(join(dir, "stop.mjs")).href, join(HERE, "shard.mjs"), ...args], { encoding: "utf8", env }, (error, stdout, stderr) => {
        const said = readFileSync(summary, "utf8").split("```").at(-1);
        resolve({ code: error ? error.code : 0, printed: stdout + stderr, stopAt: Number(readFileSync(join(dir, "stop.set"), "utf8")) / 60_000, rows: said.split("\n").filter((l) => l.startsWith("- ")) });
      });
    });
  }
  const hang = 'const hang = () => { require("node:fs").writeFileSync(process.env.STOP_HERE, ""); return new Promise(() => {}); };';
  /** A spec of one test, `title`, whose runs do `body` (`rep`: which run it
   *  is, from 0; `hang()`: be stopped here). */
  const specOf = (title, body) => `
    const { test } = require("@playwright/test");
    ${hang}
    test(${JSON.stringify(title)}, async ({}, info) => { const rep = info.repeatEachIndex; ${body} });
  `;
  /** The same on the suite's own fixtures, its context and browser stood in
   *  for: `page` is a page of the test's own context, `other` one of a
   *  context it made (`newContext`), and `leaving` runs as the test's pages
   *  are closed. */
  const pageSpecOf = (title, body, leaving = "") => `
    const { EventEmitter } = require("node:events");
    const { test: base } = require(${JSON.stringify(join(HERE, "fixtures.js"))});
    const fake = () => Object.assign(new EventEmitter(), { pages: () => [], close: async () => {} });
    const opened = (context) => { const page = new EventEmitter(); context.emit("page", page); return page; };
    const test = base.extend({
      browser: [async ({}, use) => { await use({ newContext: async () => fake() }); }, { scope: "worker" }],
      context: async ({}, use) => { await use(fake()); },
      page: async ({ context, pageErrors }, use, info) => { const page = opened(context); await use(page); ${leaving} },
    });
    ${hang}
    test(${JSON.stringify(title)}, async ({ page, newContext }, info) => { const rep = info.repeatEachIndex; const other = opened(await newContext()); ${body} });
  `;
  const threw = (page, text) => `${page}.emit("pageerror", new Error(${JSON.stringify(text)}));`;
  // Passes once, then is stopped a third of a second into the next, and its
  // page throws as it goes.
  const cutOnly = pageSpecOf("waits", "if (rep) { await new Promise((r) => setTimeout(r, 300)); await hang(); }", `if (info.status === "interrupted") ${threw("page", "unreachable")}`);

  test("stopped with only repeats left it exits 0, and says how far the stopped one had got", async () => {
    // Two specs over two runners: this one answers for its own.
    const { code, printed, rows, stopAt } = await burnIn({ a: cutOnly, b: cutOnly }, { shard: "1/2" });
    assert.equal(code, 0, printed);
    assert.match(printed, /interrupting the run/);
    assert.match(printed, /^::warning title=Not run every time::/m);
    assert.equal(rows.length, 1, rows.join("\n"));
    const [, into] = /waits: passed 1 of 3, stopped (\d+\.\d) s into the next \(it had passed in \d+\.\d s at the slowest\)$/.exec(rows[0]) || [];
    assert.ok(into >= 0.3 && into < 60, rows[0]);
    assert.equal(stopAt, 9, "a minute ahead of the limit");
  });

  test("the same run is red where repeats may not be cut", async () => {
    const { code, printed } = await burnIn({ a: cutOnly }, { may: [] });
    assert.notEqual(code, 0, printed);
    assert.match(printed, /interrupting the run/);
    assert.doesNotMatch(printed, /Time ran out/);
  });

  test("a repeat that failed before the stop makes it exit 1", async () => {
    const { code, printed, rows } = await burnIn({ a: specOf("one time in three", 'if (rep === 1) throw new Error("no"); if (rep === 2) await hang();') });
    assert.equal(code, 1, printed);
    assert.match(printed, /^::error title=Failed%2C and cut short::/m);
    assert.match(rows.join("\n"), /^- `a\.spec\.js:\d+` one time in three: failed$/);
  });

  test("an uncaught error in the page of the test it stopped makes it exit 1, and is in the summary", async () => {
    const { code, printed, rows } = await burnIn({ a: pageSpecOf("throws in the page", `if (rep) { ${threw("page", "x is undefined")} ${threw("other", "y is undefined")} await hang(); }`) });
    assert.equal(code, 1, printed);
    assert.match(printed, /^::error title=Failed%2C and cut short::/m);
    assert.match(rows.join("\n"), /^- `a\.spec\.js:\d+` throws in the page: its page threw before it was stopped: x is undefined; y is undefined$/);
  });

  test("stopped in its first pass it exits 1, and says that is why", async () => {
    const { code, printed, rows } = await burnIn({ a: specOf("slow", "await hang();") });
    assert.equal(code, 1, printed);
    assert.match(printed, /^::error title=Time ran out before every test had run once::/m);
    assert.match(rows.join("\n"), /^- `a\.spec\.js:\d+` slow$/);
  });

  test("a failure in a run that was not stopped is Playwright's own to report: exit 1, and no word of time", async () => {
    const { code, printed } = await burnIn({ a: specOf("one time in three", 'if (rep === 1) throw new Error("no");') });
    assert.equal(code, 1, printed);
    assert.match(printed, /1 failed/);
    assert.doesNotMatch(printed, /Time ran out/);
  });
});
