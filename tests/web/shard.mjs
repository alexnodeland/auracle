#!/usr/bin/env node
// Split the browser specs across CI's runners by how long each test takes,
// not by where it falls in the list.
//
// Playwright's own `--shard=k/N` cuts the list into N runs of equal count, so
// a runner that draws the long PATCH and audio-in tests takes twice as long as
// one that draws the short ones (measured on main at f6f4612: 18.8 min of test
// time on the fullest of five runners, 9.1 on the emptiest). Here every test is
// weighed by its time on main's last run and the runners are filled longest
// test first, each test to the emptiest runner (LPT), so they finish together.
//
//   node shard.mjs run --shard 3/12 [--timings t.json] [--files "a.spec.js …"] [--repeats-may-be-cut] [-- <playwright options>]
//       list the tests the files and options select, pick shard 3 of 12, run it.
//       `--repeats-may-be-cut`: a run stopped for time (below) is green if
//       every test had passed once and none had failed or hung: the
//       Burn-in's
//   node shard.mjs plan --shards 12 [--timings t.json] [--files "…"] [--listing l.json] [-- <playwright options>]
//       print how the tests would split, and run nothing (`--listing`: from a
//       listing saved from `npx playwright test --list --reporter=json`)
//   node shard.mjs size [--timings t.json]
//       print how many runners the whole tier wants, by the times it took:
//       enough that each is planned at under nine and a half minutes, from 12
//       to 20. CI's full gate asks (ci.yml's What changed), so a tier that
//       grows takes more runners, not longer ones: on a count raised by hand,
//       it grew past its cut and a batch left the queue with no test failed
//       (#738)
//
// Spec files go in --files, not after `--`: Playwright ORs its positional
// filters, so a whole file passed beside a runner's `file:line` selectors
// would run every test in it on every runner. The files narrow the listing;
// the run gets the selectors and the options only.
//   node shard.mjs timings --out timings.json [--by-project] [--failed] report.json [report.json ...]
//       fold Playwright JSON reports into the timings file: a test's time is
//       the median of its runs that passed (one on the gate, three in the
//       nightly Flake hunt); a test the reports did not run, or ran and never
//       passed, keeps the time it had. `--by-project` keeps a time for each
//       project the test ran in (`[firefox] a.spec.js › …`), for a tier that
//       runs in more than one browser and deals each by its own: the nightly
//       Speed budgets job's. `--failed` counts a run that failed or timed out
//       too (not one interrupted): what a deal needs is how long a test holds
//       its runner, and with the budgets judged, a test over one fails having
//       run to its end, every night until it is fixed
//   node shard.mjs budgets [--out over.md] [--failures] report.json [report.json ...]
//       the speed budgets (ADR-022, fixtures.js `budget`) the report's runs
//       recorded over their limit, as a table (the budget, its figure and its
//       limit, the browser, the rates its boot ran at on the profile, the CPU
//       its test ran on, and the test by its titles and its line, linked at
//       the run's commit in Actions), printed and added to the run's
//       summary; `--failures` adds the tests that failed on something other
//       than a budget, or were interrupted, judged as Playwright judges them
//       (a `test.fail()` that fails is no failure, one that passes is);
//       `--out` writes the same to a file too, for an issue's comment, cut
//       to fit one
//   node shard.mjs cut --listing l.json --at <time> report.json
//       what `run --repeats-may-be-cut` says of a run it stopped at that
//       time (as `Date` reads one), from the tests it was dealt (a listing,
//       as `plan` takes) and the run's JSON report: green (exit 0) or red
//       (1), and why
//
// A test is weighed by its file and titles, so it keeps its time when lines
// above it move; a test with no time yet (new, renamed, or no timings file at
// all) weighs the median of the known ones. A tier folded `--by-project`
// weighs a test by its time in the project the run lists it in, and until
// that project has any (its first run) by the tier's plain times. There, a
// test with no time in its project yet (one a runner's cut stopped) weighs
// its time in another project, or else its plain time, scaled by the median
// ratio of the two on the tests both timed, before the median. Tests
// sharing a line (a loop over describe blocks) go to the same runner, because
// a run selects them by line. Without a timings file the split is still
// deterministic, by count.
//
// The deal is a partition only if every runner reads the same timings, so CI
// reads them once per run (ci.yml's What changed, or the Slow suite's and the
// Flake hunt's engine job, uploads them as an artifact every runner
// downloads, a re-run's too), and each runner prints a hash of the
// whole plan: runners of one run that print different hashes dealt from
// different files.
//
// A run that would outlast its job is interrupted, not left to be killed.
// CI's browser jobs set AURACLE_GLOBAL_TIMEOUT_MIN a few minutes under their
// own limit, and the config makes it Playwright's globalTimeout. That alone
// ends a run without ending the test that was running: Playwright 1.63
// reports it as not run, with no error and no trace. So a minute before it
// (half-way, for a limit under two minutes) `run` sends Playwright SIGINT,
// as Ctrl-C would: the running test ends interrupted, naming the wait it was
// in, with its trace, and the blob report is written. The global timeout
// then bounds the teardown.
//
// Cut, a run is red: some of its tests never ran, or, in the nightly Flake
// hunt and Touch in WebKit, were not repeated, which is what those are for.
// The Burn-in repeats its tests too, but it decides whether a PR may queue,
// and the queue's run asks for each test once: there, a cut that only cost
// repeats says nothing against the PR. A slow runner makes a test slower,
// never wrong (ADR-022), and no plan can size a test that is both new and
// slow (burnin.mjs). With `--repeats-may-be-cut` (`cutVerdict`):
//
//   - no test failed, and each this runner was dealt passed at least once:
//     green, with a warning, and the tests not run every time, with how many
//     times each passed, in the run's summary, owed on a workstation;
//   - a test failed or timed out, before the cut or as it came: red;
//   - the page of the test the cut stopped had thrown an uncaught error by
//     then: red, with the error in the summary (a test that throws one on
//     purpose, to take it off its list at the end, is no exception);
//   - that test had already gone on for more than three times its own slowest
//     pass here, and for more than 30 s: red, since it hangs. It is held to
//     its own time on the same runner, so a slow runner is no reason
//     (ADR-022). Short of that it is green, and the summary says how long it
//     had run and what it had passed in;
//   - a test never passed: red, and it says time ran out before every test
//     had run once. A test that skipped itself has not passed. One that did
//     nothing else is no reason for red, since more time would not have run
//     it; one the cut stopped after a skip is;
//   - no report to judge by, or an error outside any test: red.
//
// The test the cut stopped is `interrupted`, and the errors its report shows
// are not read: they were recorded once it was being stopped (an engine
// called as its page went: "unreachable", #681). One that had failed by then,
// its teardown or a soft assertion's rest still running, is `failed`:
// Playwright marks a test interrupted only if it was still passing. A page's
// uncaught error fails a test only at its teardown, which comes too late for
// that, so the fixture also records each as it comes, as the annotation
// `page error` (fixtures.js), and that is read.
//
// Playwright runs the first pass of every test before any second one, so a
// cut costs repeats first. That is its grouping by worker, not a promise of
// `--repeat-each`: a spec with worker options of its own (`test.use` of
// `launchOptions`, say) runs all its passes before or after the others', so
// a cut among the first ones' repeats leaves the rest never run: red, never
// a false green. No spec has any today, and shard.test.mjs holds the order.
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, writeFileSync, appendFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const DEFAULT_WEIGHT_S = 12; // the median test on main before any timings exist
const INTERRUPT_EARLY_MS = 60_000; // how long before the global timeout `run` interrupts
/** A test stopped by a cut hung if it had gone on for more than this many
 *  times its slowest pass on the same runner, and for more than this long. */
const HUNG_TIMES = 3;
const HUNG_MS = 30_000;
/** The most an issue's comment holds of `budgets --out` (GitHub takes 65,536
 *  characters; the rest of the comment, and the step's environment, need
 *  room too). */
const ISSUE_CHARS = 40_000;
/** The options that take no value. */
const FLAGS = new Set(["by-project", "failed", "failures", "repeats-may-be-cut"]);

function parseArgs(argv) {
  const dash = argv.indexOf("--");
  const own = dash < 0 ? argv : argv.slice(0, dash);
  const pass = dash < 0 ? [] : argv.slice(dash + 1);
  const [cmd, ...rest] = own;
  const opts = { _: [] };
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (FLAGS.has(a.slice(2))) opts[a.slice(2)] = true;
    else if (a.startsWith("--")) opts[a.slice(2)] = rest[++i];
    else opts._.push(a);
  }
  return { cmd, opts, pass };
}

const keyOf = (file, titles) => [file, ...titles].join(" › ");
/** A test's key in one project, in a tier folded `--by-project`. */
const projectKey = (project, key) => `[${project}] ${key}`;

/** Every test in a Playwright JSON report (or `--list` output), as
 *  { key, file, line, project, runs }: `project`, the one it is listed or
 *  run in; `runs`, each of its runs as { project, status, expected,
 *  duration, began, pageErrors }: `expected`, the status Playwright takes as
 *  right for it (a `test.skip`'s, a `test.fail`'s); `began`, when, in ms;
 *  `pageErrors`, what its page threw while it was still passing. A test asked
 *  for three times (`--repeat-each`) is three of these with one key, whether
 *  the report holds them as one spec with three tests, as this suite's
 *  listing does, or as three specs with one each, as one made from outside
 *  its config's folder does. */
function testsIn(report) {
  const out = [];
  const walk = (suite, titles) => {
    if (titles.length) out.describes.push({ file: suite.file, line: suite.line, title: titles.join(" › ") });
    for (const spec of suite.specs || []) {
      const key = keyOf(spec.file, [...titles, spec.title]);
      for (const t of spec.tests || []) {
        const runs = (t.results || []).map((r) => ({ project: t.projectName, status: r.status, expected: t.expectedStatus || "passed", duration: r.duration, began: Date.parse(r.startTime), pageErrors: (r.annotations || []).filter((a) => a.type === "page error").map((a) => firstLine(a.description)) }));
        out.push({ key, file: spec.file, line: spec.line, project: t.projectName, runs });
      }
    }
    for (const child of suite.suites || []) walk(child, [...titles, child.title]);
  };
  out.describes = [];
  // A file's own suite is titled by the file; its describes nest below it.
  for (const fileSuite of report.suites || []) walk(fileSuite, []);
  return out;
}

/** The tests the options select, as Playwright lists them, or as a listing
 *  saved from `npx playwright test --list --reporter=json` (`listing`, a
 *  path) says. */
function listTests(pass, listing) {
  let report;
  if (listing) report = JSON.parse(readFileSync(listing, "utf8"));
  else {
    // --pass-with-no-tests: a PR's changed spec may hold only slow tests.
    const r = spawnSync("npx", ["playwright", "test", "--list", "--reporter=json", "--pass-with-no-tests", ...pass], {
      cwd: HERE,
      encoding: "utf8",
      maxBuffer: 64 << 20,
    });
    if (r.status !== 0) {
      process.stderr.write(r.stderr || r.stdout);
      throw new Error(`playwright --list exited ${r.status}`);
    }
    report = JSON.parse(r.stdout);
  }
  if (report.errors?.length) {
    for (const e of report.errors) process.stderr.write(`${e.message}\n`);
    throw new Error("playwright could not load the specs");
  }
  const tests = testsIn(report);
  // `file:line` also selects a describe declared on that line, and with it
  // every test in its body: if one of those tests is on another line, it has
  // a selector of its own too and would run on two runners.
  const clash = [];
  for (const d of tests.describes) {
    const atLine = tests.some((t) => t.file === d.file && t.line === d.line);
    const inside = tests.filter((t) => t.key.startsWith(`${keyOf(d.file, [d.title])} › `));
    if (atLine && inside.some((t) => t.line !== d.line)) clash.push(`  ${d.file}:${d.line} (describe "${d.title}")`);
  }
  if (clash.length) {
    throw new Error(`a test shares its line with a describe whose other tests are on other lines, so a run by line would select them twice; give the test a line of its own:\n${clash.join("\n")}`);
  }
  return tests;
}

function readTimings(path) {
  if (!path || !existsSync(path)) return {};
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    process.stderr.write(`shard: ${path} is not JSON; splitting by count\n`);
    return {};
  }
}

/** What a run selects a test by. Anchored at a path separator, or
 *  `smoke.spec.js` would also select a file whose name ends in it. */
const selOf = (t) => `/${t.file}:${t.line}`;

/** The tests grouped by the line a run selects them by, weighed, and dealt
 *  to `n` runners longest first. Returns the runners as
 *  { load, units: [{ sel, weight, keys }] }. A tier folded `--by-project`
 *  weighs each test by its time in the project it is listed in, once that
 *  project has times of its own (until then, its first run seeded with
 *  another tier's times, by the plain ones). A test with no time in its
 *  project yet (one the night's cut never reached there) weighs its time in
 *  another project, or else its plain time, scaled by how the two compare
 *  (`ratio`), and only then the project's median: the test the cut stopped
 *  is often the longest, and the median would deal it to a runner it fills
 *  again. */
function plan(tests, timings, n) {
  const isTime = (s) => typeof s === "number" && s > 0;
  const projects = [...new Set(tests.map((t) => t.project).filter(Boolean))];
  // The times by project (`[firefox] key`), and the plain ones.
  const plain = new Map();
  const by = new Map();
  for (const [k, s] of Object.entries(timings)) {
    if (!isTime(s)) continue;
    const m = /^\[([^\]]+)\] (.*)$/.exec(k);
    if (!m) plain.set(k, s);
    else (by.get(m[1]) || by.set(m[1], new Map()).get(m[1])).set(m[2], s);
  }
  const byProject = projects.some((p) => by.has(p));
  const known = (byProject ? projects.flatMap((p) => [...(by.get(p) || new Map()).values()]) : [...plain.values()]).sort((a, b) => a - b);
  const fallback = known.length ? known[known.length >> 1] : DEFAULT_WEIGHT_S;
  const ratios = new Map();
  const ratioOf = (p, q, mine, theirs) => {
    const id = `${p}\n${q}`;
    if (!ratios.has(id)) ratios.set(id, ratio(mine, theirs));
    return ratios.get(id);
  };
  // A test's weight, and whether it was estimated from another's times.
  const timeOf = (t) => {
    if (!byProject) return [timings[t.key], false];
    const mine = by.get(t.project);
    if (!mine) return [undefined, false];
    if (mine.has(t.key)) return [mine.get(t.key), false];
    let scaled = [...by].filter(([q, theirs]) => q !== t.project && theirs.has(t.key)).map(([q, theirs]) => theirs.get(t.key) * ratioOf(t.project, q, mine, theirs));
    if (!scaled.length && plain.has(t.key)) scaled = [plain.get(t.key) * ratioOf(t.project, "", mine, plain)];
    scaled = scaled.filter(isTime);
    if (!scaled.length) return [undefined, false];
    return [Math.round((scaled.reduce((a, b) => a + b, 0) / scaled.length) * 10) / 10, true];
  };
  const units = new Map();
  let timed = 0;
  let estimated = 0;
  for (const t of tests) {
    const sel = selOf(t);
    const u = units.get(sel) || { sel, weight: 0, keys: [] };
    const [time, guessed] = timeOf(t);
    if (guessed) estimated++;
    else if (isTime(time)) timed++;
    u.weight += time ?? fallback;
    u.keys.push(t.key);
    units.set(sel, u);
  }
  // Longest first; ties broken by the selector so every runner computes the
  // same plan from the same list.
  const order = [...units.values()].sort((a, b) => b.weight - a.weight || (a.sel < b.sel ? -1 : 1));
  const runners = Array.from({ length: n }, () => ({ load: 0, units: [] }));
  for (const u of order) {
    let best = 0;
    for (let i = 1; i < n; i++) if (runners[i].load < runners[best].load) best = i;
    runners[best].units.push(u);
    runners[best].load += u.weight;
  }
  const hash = createHash("sha256")
    .update(JSON.stringify(runners.map((r) => r.units.map((u) => u.sel))))
    .digest("hex")
    .slice(0, 12);
  return { runners, fallback, timed, estimated, total: tests.length, hash, from: byProject ? ` in ${projects.join(", ")}` : "" };
}

/** How one project's times compare with another's (or with the plain
 *  ones): the median of a test's time in the first over its time in the
 *  second, across the tests both timed; with none in common, the ratio of
 *  their medians. On 2026-10-31's Speed budgets, Chromium took a median
 *  1.71 times Firefox's time on the 93 tests both ran. */
function ratio(mine, theirs) {
  const med = (xs) => {
    const s = [...xs].sort((a, b) => a - b);
    return s.length ? s[s.length >> 1] : undefined;
  };
  const shared = [...mine].filter(([k]) => theirs.has(k)).map(([k, s]) => s / theirs.get(k));
  if (shared.length) return med(shared);
  const a = med(mine.values());
  const b = med(theirs.values());
  return a && b ? a / b : undefined;
}

const minutes = (s) => `${(s / 60).toFixed(1)} min`;

function describe(p) {
  const lines = [
    `${p.total} tests, ${p.timed} with a time from main${p.from}${p.estimated ? `, ${p.estimated} by their time in another browser or on the gate, scaled` : ""} (others weigh ${p.fallback.toFixed(1)} s); plan ${p.hash}`,
    ...p.runners.map((r, i) => `  runner ${i + 1}: ${r.units.reduce((n, u) => n + u.keys.length, 0)} tests, ~${minutes(r.load)}`),
  ];
  return lines.join("\n");
}

function parseShard(s) {
  const m = /^(\d+)\/(\d+)$/.exec(s || "");
  if (!m || +m[1] < 1 || +m[1] > +m[2]) throw new Error(`--shard wants k/N, got ${s}`);
  return [+m[1], +m[2]];
}

const filesOf = (opts) => (opts.files || "").split(/\s+/).filter(Boolean);

async function cmdRun(opts, pass) {
  const [k, n] = parseShard(opts.shard);
  const tests = listTests([...filesOf(opts), ...pass]);
  const p = plan(tests, readTimings(opts.timings), n);
  const mine = p.runners[k - 1];
  const summary = `${describe(p)}\nthis is runner ${k}`;
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Browser shard ${k}/${n}\n\n\`\`\`\n${summary}\n\`\`\`\n`);
  }
  if (!mine.units.length) {
    console.log("nothing for this runner");
    return 0;
  }
  const args = [...mine.units.map((u) => u.sel), ...pass];
  if (!opts["repeats-may-be-cut"]) return (await runPlaywright(args)).code;
  // The run's own report, as JSON, beside the config's others
  // (playwright.config.js, AURACLE_RUN_REPORT).
  const path = join(mkdtempSync(join(tmpdir(), "run-report-")), "report.json");
  const { code, cut } = await runPlaywright(args, { AURACLE_RUN_REPORT: path });
  if (!cut || code === 0) return code;
  const dealt = new Set(mine.units.map((u) => u.sel));
  return sayCut(cutVerdict(tests.filter((t) => dealt.has(selOf(t))), readReport(path), cut));
}

/** Playwright's test command with these arguments, interrupted (SIGINT)
 *  ahead of AURACLE_GLOBAL_TIMEOUT_MIN when it is set (the header says why).
 *  Run as node and the CLI's own file, not through npx, so the signal
 *  reaches Playwright itself. Resolves to its exit code, and when it was
 *  interrupted here, in ms (`cut`; null for a run that was not). */
function runPlaywright(args, env = {}) {
  const limitMs = Number(process.env.AURACLE_GLOBAL_TIMEOUT_MIN || 0) * 60_000;
  const cli = join(HERE, "node_modules", "@playwright", "test", "cli.js");
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [cli, "test", ...args], { cwd: HERE, stdio: "inherit", env: { ...process.env, ...env } });
    let cut = null;
    const at = limitMs > 0 ? Math.max(limitMs / 2, limitMs - INTERRUPT_EARLY_MS) : 0;
    const timer = at > 0
      ? setTimeout(() => {
          console.log(`shard: ${(at / 60_000).toFixed(1)} min in, ${((limitMs - at) / 60_000).toFixed(1)} before the global timeout: interrupting the run, so the test running now is reported`);
          cut = Date.now();
          child.kill("SIGINT");
        }, at)
      : null;
    child.on("exit", (code) => {
      if (timer) clearTimeout(timer);
      resolve({ code: code ?? 1, cut });
    });
  });
}

/** A JSON report a run wrote, or null for none that can be read. */
function readReport(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
}

/** What a run stopped for time says, where its repeats may be cut (the
 *  header has the rule). `dealt`: the tests the runner was dealt, as
 *  `testsIn` gives them, each once for each time it was to run; the report
 *  is never asked which those were. `report`: the run's JSON report, or null
 *  for none. `at`: when it was stopped, in ms. Returns { ok, why, tests }:
 *  `why`, "repeats" (green: only repeats were cut), "failed", "error"
 *  (outside any test), "never" or "no report"; `tests`, the ones that make it
 *  so, as { key, file, line, asked, passed, slowest, skipped, wrong, ran }:
 *  `slowest`, its longest pass, in ms; `skipped`, how often it skipped
 *  itself; `wrong`, what makes it red; `ran`, how long the run of it that the
 *  cut stopped had gone on by then, in ms (null: none was stopped). */
function cutVerdict(dealt, report, at) {
  if (!report) return { ok: false, why: "no report", tests: [] };
  // A browser's pass says nothing for another's.
  const byKey = new Map();
  const entry = (t) => {
    const id = projectKey(t.project, t.key);
    if (!byKey.has(id)) byKey.set(id, { key: t.key, file: t.file, line: t.line, asked: 0, passed: 0, slowest: 0, skipped: 0, wrong: null, ran: null });
    return byKey.get(id);
  };
  for (const t of dealt) entry(t).asked++;
  // As Playwright judges a run: right if it ended as expected. `skipped`
  // where it was not to be is a run that never started.
  for (const t of testsIn(report)) {
    const of = entry(t);
    for (const r of t.runs) {
      if (r.status === "interrupted") {
        of.ran = at - r.began;
        if (r.pageErrors.length) of.wrong = `its page threw before it was stopped: ${r.pageErrors.join("; ")}`;
      } else if (r.status === "skipped") {
        if (r.expected === "skipped") of.skipped++;
      } else if (r.status === r.expected) {
        of.passed++;
        of.slowest = Math.max(of.slowest, r.duration);
      } else of.wrong = r.status;
    }
  }
  const tests = [...byKey.values()];
  for (const t of tests) {
    if (!t.wrong && t.passed && t.ran > HUNG_MS && t.ran > HUNG_TIMES * t.slowest) t.wrong = `hung: it had run for ${inS(t.ran)} when it was stopped, and passed here in ${inS(t.slowest)} at the slowest`;
  }
  const failed = tests.filter((t) => t.wrong);
  if (failed.length) return { ok: false, why: "failed", tests: failed };
  if (report.errors?.length) return { ok: false, why: "error", tests: [], errors: report.errors.map((e) => firstLine(e.message || e.value)) };
  const never = tests.filter((t) => !t.passed && (!t.skipped || t.ran !== null));
  if (never.length || !tests.length) return { ok: false, why: "never", tests: never };
  return { ok: true, why: "repeats", tests: tests.filter((t) => t.passed + t.skipped < t.asked) };
}

/** A time in ms, as the verdict says it: seconds to a tenth. */
const inS = (ms) => `${(ms / 1000).toFixed(1)} s`;
/** An annotation's text, and its title, which is a property of the workflow
 *  command: GitHub's runner ends one at a comma. */
const escaped = (text) => text.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
const escapedTitle = (text) => escaped(text).replace(/:/g, "%3A").replace(/,/g, "%2C");

/** Say a cut run's verdict: in the log, as an annotation on the run, and in
 *  its summary with each test it is about. Resolves to the exit code. */
function sayCut({ ok, why, tests, errors = [] }) {
  if (ok && !tests.length) {
    console.log("shard: time ran out with every test here run as often as asked, and none failed");
    return 0;
  }
  const n = (count, of) => `${count} ${of}${count === 1 ? "" : "s"}`;
  const row = (t) => `${placeOf(t.file, t.line)} ${t.key.split(" › ").slice(1).join(" › ")}`;
  const says = {
    repeats: {
      title: "Not run every time",
      text: `Time ran out among the repeats: every test here had passed at least once, but for any that only skips itself, and none had failed, so this runner is green. ${n(tests.length, "test")} did not run as often as asked: burn the files in on a workstation (\`make browser-changed REPEAT=3\`), where a failure is this PR's to fix.${tests.some((t) => t.ran !== null) ? " An error shown on the one that was running was recorded once it was being stopped: a failure before that, or an uncaught error in its page, would have made this red." : ""}`,
      rows: tests.map((t) => `${row(t)}: passed ${t.passed}${t.skipped ? ` and skipped itself ${t.skipped}` : ""} of ${t.asked}${t.ran !== null ? `, stopped ${inS(t.ran)} into the next (it had passed in ${inS(t.slowest)} at the slowest)` : ""}`),
    },
    failed: {
      title: "Failed, and cut short",
      text: `Time ran out, and ${n(tests.length, "test")} had failed or hung.`,
      rows: tests.map((t) => `${row(t)}: ${t.wrong}`),
    },
    never: {
      title: "Time ran out before every test had run once",
      text: `Time ran out before every test had run once: ${n(tests.length, "test")} here never passed, and none failed. Split the slow ones, or make them faster.`,
      rows: tests.map(row),
    },
    error: {
      title: "An error outside any test, and cut short",
      text: "Time ran out, and the run reported an error that is no test's.",
      rows: errors,
    },
    "no report": {
      title: "Cut short, with no report",
      text: "Time ran out and the run wrote no report, so nothing says what had passed.",
      rows: [],
    },
  }[why];
  console.log([`shard: ${says.text}`, ...says.rows.map((l) => `  ${l}`)].join("\n"));
  // An annotation is one line.
  if (process.env.GITHUB_ACTIONS) console.log(`::${ok ? "warning" : "error"} title=${escapedTitle(says.title)}::${escaped(says.text)}${says.rows.length ? " The run's summary names them." : ""}`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### ${says.title}\n\n${says.text}\n${says.rows.length ? `\n${says.rows.map((l) => `- ${l}`).join("\n")}\n` : ""}\n`);
  }
  return ok ? 0 : 1;
}

function cmdCut(opts) {
  const at = Date.parse(opts.at);
  if (!opts.listing || Number.isNaN(at) || opts._.length !== 1) throw new Error("cut wants --listing, --at (when it was stopped) and one report");
  return sayCut(cutVerdict(listTests([], opts.listing), readReport(opts._[0]), at));
}

function cmdPlan(opts, pass) {
  const n = Number(opts.shards || 1);
  const p = plan(listTests([...filesOf(opts), ...pass], opts.listing), readTimings(opts.timings), n);
  console.log(describe(p));
  return 0;
}

/** The runners a tier of these times wants (`size`, above). The hosted
 *  machines differ in speed by about half around the times' median, so nine
 *  and a half minutes planned is up to thirteen on a slow one, against the
 *  cut at fourteen. No times (the cache evicted): the count that was enough
 *  when this was written. */
const PLANNED_S = 9.5 * 60;
const [FEWEST, MOST, UNTIMED] = [12, 20, 16];
function cmdSize(opts) {
  const times = Object.values(readTimings(opts.timings));
  const total = times.reduce((a, b) => a + b, 0);
  const n = times.length ? Math.ceil(total / PLANNED_S) : UNTIMED;
  if (n > MOST) console.error(`::warning::The browser tier is ${minutes(total)} of tests, more than ${MOST} runners can hold at ${minutes(PLANNED_S)} each. Raise MOST in tests/web/shard.mjs (docs/architecture/testing.md § CI tiers, Runners, does the sums) or move tests down to Node.`);
  console.log(Math.min(MOST, Math.max(FEWEST, n)));
  return 0;
}

function cmdTimings(opts) {
  if (!opts.out) throw new Error("timings wants --out");
  const timings = readTimings(opts.out);
  // A test's runs that passed, from every report (`--repeat-each` gives
  // several). A failed run's time is how long it took to fail, not how long
  // the test takes: a timeout's is the timeout. With `--failed` it counts
  // all the same (the header says why); an interrupted run's never does,
  // since it took as long as it got.
  const counted = new Set(opts.failed ? ["passed", "failed", "timedOut"] : ["passed"]);
  const runs = new Map();
  for (const path of opts._) {
    // A runner that stopped before its tests wrote no report.
    if (!existsSync(path)) {
      console.log(`timings: no report at ${path}, skipped`);
      continue;
    }
    for (const t of testsIn(JSON.parse(readFileSync(path, "utf8")))) {
      for (const r of t.runs) {
        const key = opts["by-project"] && r.project ? projectKey(r.project, t.key) : t.key;
        const ds = runs.get(key) || [];
        if (counted.has(r.status) && typeof r.duration === "number" && r.duration > 0) ds.push(r.duration);
        runs.set(key, ds);
      }
    }
  }
  let folded = 0;
  for (const [key, ds] of runs) {
    if (!ds.length) continue;
    const sorted = [...ds].sort((a, b) => a - b);
    const mid = sorted.length >> 1;
    const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    timings[key] = Math.round(median / 100) / 10;
    folded++;
  }
  const sorted = Object.fromEntries(Object.entries(timings).sort(([a], [b]) => (a < b ? -1 : 1)));
  writeFileSync(opts.out, `${JSON.stringify(sorted, null, 1)}\n`);
  console.log(`timings: ${folded} tests folded from ${opts._.length} report(s); ${Object.keys(sorted).length} in ${opts.out}`);
  return 0;
}

/** A budget's annotation as fixtures.js `budget` writes it: "<name>
 *  <figure> ms of <limit> ms", then " on <profile> in <browser> (<rates>)"
 *  where the test booted on a profile, then " (over)" where it is over. */
const BUDGET = /^(.*) (\S+) ms of (\d+(?:\.\d+)?) ms(?: on (\S+) in (\S+) \(([^()]*)\))?( \(over\))?$/;
const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, "g");
/** An error's first line, without the terminal's colours. */
const firstLine = (text) => String(text || "").replace(ANSI, "").split("\n").find((l) => l.trim()) || "";

/** What a report's runs say about speed: every budget recorded over its
 *  limit, and every run that failed on something else (an error that is not
 *  a budget's soft assertion, a timeout) or was interrupted. Each with the
 *  test (`file`, `line`, `title`), its project (`browser`) and the CPU it
 *  ran on (`runner`, the annotation fixtures.js gives a test that failed;
 *  null where there is none). */
function budgetsIn(report) {
  const over = [];
  const failures = [];
  const walk = (suite, titles) => {
    for (const spec of suite.specs || []) {
      const title = [...titles, spec.title].join(" › ");
      for (const t of spec.tests || []) {
        for (const r of t.results || []) {
          const annotations = r.annotations || [];
          const runner = (annotations.find((a) => a.type === "runner") || {}).description || null;
          const at = { file: spec.file, line: spec.line, title, browser: t.projectName || null, runner };
          for (const a of annotations) {
            if (a.type !== "budget") continue;
            const text = a.description || "";
            const m = BUDGET.exec(text);
            if (m && m[7]) over.push({ ...at, name: m[1], figure: m[2], limit: m[3], profile: m[4] || null, browser: at.browser || m[5] || null, rates: m[6] || null });
            // One the pattern does not read (a fixture that writes it
            // otherwise) is still listed, whole.
            else if (!m && / \(over\)$/.test(text)) over.push({ ...at, name: text, figure: null, limit: null, profile: null, rates: null });
          }
          const errors = (r.errors && r.errors.length ? r.errors : r.error ? [r.error] : []).map((e) => firstLine(e.message || e.value));
          const other = errors.filter((e) => !/^(Error: )?budget: /.test(e));
          // Judged against what the test expects, as Playwright judges it:
          // a `test.fail()` that fails is as expected, and one that passes
          // is a failure.
          const expected = t.expectedStatus || "passed";
          if (r.status === "interrupted") failures.push({ ...at, why: "interrupted: its runner reached its cut, and the tests after it there did not run" });
          else if (r.status === "skipped" || r.status === expected) continue;
          else if (r.status === "passed") failures.push({ ...at, why: `passed, where it is marked to end ${expected} (test.fail)` });
          else if (other.length || !errors.length) failures.push({ ...at, why: other[0] || r.status });
        }
      }
    }
    for (const child of suite.suites || []) walk(child, [...titles, child.title]);
  };
  for (const s of report.suites || []) walk(s, []);
  const order = (a, b) => (a.browser || "").localeCompare(b.browser || "") || a.file.localeCompare(b.file) || a.line - b.line;
  return { over: over.sort(order), failures: failures.sort(order) };
}

/** A table cell: no pipe or line break of its own. */
const cell = (s) => (s == null || s === "" ? "—" : String(s).replace(/\|/g, "\\|").replace(/\s*\n\s*/g, " "));

/** A test's place as markdown: `file:line`, linked to that line at the
 *  run's commit where the run says which (GITHUB_SERVER_URL,
 *  GITHUB_REPOSITORY and GITHUB_SHA, which Actions sets in every step). */
function placeOf(file, line, env = process.env) {
  const at = `\`${file}:${line}\``;
  const { GITHUB_SERVER_URL: server, GITHUB_REPOSITORY: repo, GITHUB_SHA: sha } = env;
  return server && repo && sha ? `[${at}](${server}/${repo}/blob/${sha}/tests/web/${file}#L${line})` : at;
}

/** The budgets over their limit and, asked, the other failures, as
 *  markdown: { lines (each a line of the text), rows (the index of each
 *  line that is one budget or failure, which a cut may drop) }. Each names
 *  its test by its titles and its place. */
function budgetsMarkdown({ over, failures }, withFailures) {
  const lines = ["### Speed budgets over their limit (ADR-022)", ""];
  const rows = [];
  if (over.length) {
    const by = {};
    for (const o of over) by[o.browser || "no project"] = (by[o.browser || "no project"] || 0) + 1;
    const where = Object.entries(by).map(([b, n]) => `${n} in ${b}`).join(", ");
    lines.push(`${over.length} over their limit: ${where}. The rates are what each test's boot slowed the engine, the farm and the page by on the profile, from its runner's calibration; the runner is the CPU it ran on.`, "");
    lines.push("| Budget | Figure | Limit | Browser | Rates on the profile | Runner | Test |", "| --- | ---: | ---: | --- | --- | --- | --- |");
    for (const o of over) {
      rows.push(lines.length);
      const ms = (x) => (x == null ? "—" : `${cell(x)} ms`);
      lines.push(`| ${cell(o.name)} | ${ms(o.figure)} | ${ms(o.limit)} | ${cell(o.browser)} | ${o.rates ? cell(`${o.profile}: ${o.rates}`) : "—"} | ${cell(o.runner)} | ${cell(o.title)} (${placeOf(o.file, o.line)}) |`);
    }
  } else {
    lines.push("No budget was over its limit.");
  }
  if (withFailures && failures.length) {
    lines.push("", `#### Failed on something other than a budget (${failures.length})`, "");
    for (const f of failures) {
      rows.push(lines.length);
      lines.push(`- ${placeOf(f.file, f.line)} in ${f.browser || "no project"}${f.runner ? ` on ${f.runner}` : ""}: ${f.title}: ${f.why}`);
    }
  }
  return { lines, rows };
}

/** The markdown as one text of at most about `limit` characters: whole
 *  rows dropped from the end until it fits, and a line that says how many
 *  went. */
function cut({ lines, rows }, limit) {
  const all = `${lines.join("\n")}\n`;
  if (all.length <= limit) return all;
  const drop = new Set();
  const note = (n) => `\n… and ${n} more: the run's summary lists them all.\n`;
  let length = all.length + note(rows.length).length;
  for (let i = rows.length - 1; i >= 0 && length > limit; i--) {
    drop.add(rows[i]);
    length -= lines[rows[i]].length + 1;
  }
  return `${lines.filter((_, i) => !drop.has(i)).join("\n")}\n${note(drop.size)}`;
}

/** Every budget a run recorded over its limit (its annotation ends
 *  "(over)"), each run of a test its own row: on the gate a budget is
 *  recorded, not judged, so this is where a slow app or runner shows; on
 *  the nightly Speed budgets job, judged, it is what made the job red, with
 *  the other failures beside it (`--failures`). */
function cmdBudgets(opts) {
  const found = { over: [], failures: [] };
  for (const path of opts._) {
    if (!existsSync(path)) continue;
    const { over, failures } = budgetsIn(JSON.parse(readFileSync(path, "utf8")));
    found.over.push(...over);
    found.failures.push(...failures);
  }
  const md = budgetsMarkdown(found, !!opts.failures);
  if (opts.out) writeFileSync(opts.out, cut(md, ISSUE_CHARS));
  if (!found.over.length && !(opts.failures && found.failures.length)) {
    console.log("budgets: none over its limit");
    return 0;
  }
  const text = `${md.lines.join("\n")}\n`;
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
  return 0;
}

const { cmd, opts, pass } = parseArgs(process.argv.slice(2));
const commands = { run: cmdRun, plan: cmdPlan, size: cmdSize, timings: cmdTimings, budgets: cmdBudgets, cut: cmdCut };
if (!commands[cmd]) {
  console.error("usage: node shard.mjs run|plan|size|timings|budgets|cut … (see the header)");
  process.exit(2);
}
try {
  const code = await commands[cmd](opts, pass);
  // Off Linux a pipe's stdout is written asynchronously, and exiting with a
  // write still queued cuts what it printed at the pipe's buffer (64 KiB on a
  // Mac): the budgets summary lost its last rows to a reader that was slower
  // than the child. An empty write's callback comes after every earlier one.
  await new Promise((drained) => process.stdout.write("", drained));
  process.exit(code);
} catch (e) {
  console.error(`shard: ${e.message}`);
  process.exit(2);
}
