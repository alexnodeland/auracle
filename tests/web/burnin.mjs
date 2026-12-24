#!/usr/bin/env node
// A PR's burn-in (ci.yml's Burn-in job, #456): which of the spec files it
// adds or edits run three times each, and on how many runners, by main's
// timings (the cache the Browser job deals from).
//
//   node burnin.mjs --timings timings-fast.json --files "a.spec.js b.spec.js" [--listing l.json]
//       prints one line: the runners (0 for none), then the files burned
//       in; on stderr each file's planned load, and the files left out.
//       `--listing`: what `npx playwright test --list --reporter=json` says
//       of those files, with the options the job will run them with
//
// Sized by time, never by count: one heavy spec repeated three times is a
// quarter of an hour on one runner, and the Browser job's limits (a run
// interrupted at fourteen minutes, shard.mjs) are the Burn-in's too. As
// many files as fit MAX_RUNNERS runners of LIMIT_S each are burned in: a
// new spec first (main has never run it), then the lightest. The rest run
// once in the Browser job, and the run's summary names them.
//
// A file's time is the sum of the tests it has *now*, each at its time on
// main (their keys are `file › …`, shard.mjs's keyOf) or, for one main has
// never timed, at the median test's. Which tests those are is Playwright's
// to say (`--listing`): the source does not show how many a loop declares
// (perform_short.spec.js wrote 7 and ran 28), and main's times do not show
// the ones a PR adds (failure_flows.spec.js went from 4 tests to 55 and was
// planned at 1.1 minutes; it ran 15). Both were cut at fourteen minutes with
// no test failing (#678, #681). Without a listing the source is counted,
// which is a guess: low where a loop declares the tests, high where some are
// slow and don't run here.
//
// A test main has never timed weighs the median, so one that is new and slow
// is still planned short. The runner that takes it may be stopped among its
// repeats, and is green all the same if every test had passed once and none
// had failed or hung (shard.mjs `--repeats-may-be-cut`).
import { readFileSync, existsSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));

export const REPEAT = 3;
// A runner's planned share, as the Browser job plans its twelve (about six
// minutes each, against the interrupt at fourteen: the hosted runners
// differ in speed by about a factor of two).
export const TARGET_S = 6 * 60;
// The most one runner may plan before the burn-in is called too heavy.
export const LIMIT_S = 7 * 60;
// The account runs 20 jobs at once, and the queue's run holds 18
// (docs/architecture/testing.md § CI tiers, Runners).
export const MAX_RUNNERS = 3;
const DEFAULT_WEIGHT_S = 12; // shard.mjs's, before any timings exist

/** The median of main's test times, or shard.mjs's default without any. */
export function median(timings) {
  const known = Object.values(timings).filter((s) => typeof s === "number" && s > 0).sort((a, b) => a - b);
  return known.length ? known[known.length >> 1] : DEFAULT_WEIGHT_S;
}

/** How many tests a spec's source declares: `test("…"`, not
 *  `test.describe`, `test.use` or `test.setTimeout`. */
export function testsDeclared(source) {
  return (source.match(/\btest(?:\.(?:only|fixme|fail|slow))?\(\s*["'`]/g) || []).length;
}

/** The tests in a Playwright `--list --reporter=json` report, as their keys
 *  by file (`file › describe › title`, as main's times are keyed). */
export function testsListed(report) {
  const byFile = {};
  const walk = (suite, titles) => {
    for (const spec of suite.specs || []) (byFile[spec.file] ||= []).push([spec.file, ...titles, spec.title].join(" › "));
    for (const child of suite.suites || []) walk(child, [...titles, child.title]);
  };
  // A file's own suite is titled by the file; its describes nest below it.
  for (const fileSuite of report.suites || []) walk(fileSuite, []);
  return byFile;
}

const isTime = (s) => typeof s === "number" && s > 0;

/** One spec file's time once, in seconds. With `listed` (the keys of the
 *  tests it has now), each at its time on main, or at the median. Without,
 *  main's times for the file, and the median for each test its source
 *  declares past the number main timed. */
export function fileSeconds(file, timings, source, med = median(timings), listed) {
  if (listed) return listed.reduce((s, key) => s + (isTime(timings[key]) ? timings[key] : med), 0);
  const known = Object.entries(timings).filter(([key, t]) => key.startsWith(`${file} › `) && isTime(t)).map(([, t]) => t);
  const added = Math.max(known.length ? 0 : 1, testsDeclared(source) - known.length);
  return known.reduce((s, t) => s + t, 0) + added * med;
}

/** The burn-in's plan: { runners (0 for none), files (burned in), left
 *  (too heavy to fit beside them, run once), load (seconds, repeats
 *  included, of `files`), perFile }. `sources[file]` is each file's text;
 *  `listed[file]`, the keys of its tests, where Playwright listed them (a
 *  listed file with none, all of them slow, has nothing to run here). */
export function plan({ files, timings, sources, listed, repeat = REPEAT, target = TARGET_S, limit = LIMIT_S, max = MAX_RUNNERS }) {
  const med = median(timings);
  const timed = (f) => Object.keys(timings).some((k) => k.startsWith(`${f} › `));
  const perFile = files.map((f) => ({ file: f, seconds: repeat * fileSeconds(f, timings, sources[f] || "", med, listed && (listed[f] || [])), fresh: !timed(f) }));
  // A new spec first, then the lightest, while the whole fits.
  const order = [...perFile].sort((a, b) => b.fresh - a.fresh || a.seconds - b.seconds || (a.file < b.file ? -1 : 1));
  const chosen = [];
  const left = [];
  let load = 0;
  for (const f of order) {
    if (load + f.seconds <= max * limit) {
      chosen.push(f.file);
      load += f.seconds;
    } else left.push(f.file);
  }
  if (!chosen.length) return { runners: 0, files: [], left, load: 0, perFile };
  const runners = Math.min(max, Math.max(1, Math.ceil(load / target)));
  return { runners, files: files.filter((f) => chosen.includes(f)), left: files.filter((f) => left.includes(f)), load, perFile };
}

function main(argv) {
  const opt = (name) => {
    const i = argv.indexOf(`--${name}`);
    return i < 0 ? "" : argv[i + 1] || "";
  };
  const files = opt("files").split(/\s+/).filter(Boolean).map((f) => f.replace(/^\//, ""));
  const tpath = opt("timings");
  let timings = {};
  try {
    if (tpath && existsSync(tpath)) timings = JSON.parse(readFileSync(tpath, "utf8"));
  } catch {
    console.error(`burnin: ${tpath} is not JSON; every test weighs the default`);
  }
  const sources = Object.fromEntries(files.map((f) => [f, existsSync(join(HERE, f)) ? readFileSync(join(HERE, f), "utf8") : ""]));
  const lpath = opt("listing");
  let listed;
  try {
    if (lpath) {
      const report = JSON.parse(readFileSync(lpath, "utf8"));
      if (report.errors?.length) throw new Error(report.errors[0].message);
      listed = testsListed(report);
    }
  } catch (e) {
    console.error(`burnin: no listing (${String(e.message).split("\n")[0]}); the tests are counted from the source, a guess: low where a loop declares them, high where some are slow`);
  }
  const p = plan({ files, timings, sources, listed });
  for (const f of p.perFile) console.error(`burnin: ${f.file}${listed ? ` ${(listed[f.file] || []).length} tests` : ""} ×${REPEAT} ~${(f.seconds / 60).toFixed(1)} min`);
  console.error(`burnin: ${(p.load / 60).toFixed(1)} min on ${p.runners} runner(s)${p.left.length ? `; too heavy to burn in beside them, run once: ${p.left.join(" ")}` : ""}`);
  console.log([p.runners, ...p.files].join(" "));
}

// Run as a script, not imported (burnin.test.mjs), through a link too.
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) main(process.argv.slice(2));
