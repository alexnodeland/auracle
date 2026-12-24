---
name: browser-test
description: >
  Run or write Auracle's Playwright specs (tests/web) correctly: on the suite's
  own port, through the one-browser queue, against a current wasm build. Use
  for any change to app behaviour, or when asked to test in a browser.
---

# Browser tests

Details and conventions are in `tests/web/AGENTS.md`; which spec pins what is
in `docs/architecture/testing.md`.

## Run

```bash
make wasm                  # only if Rust the app calls changed (see the wasm skill);
                           # in a fresh worktree, `make pkg-reuse` may take another checkout's
cd tests/web
AURACLE_TEST_PORT=8690 ../../www/video/tools/one_browser.sh \
  npx playwright test <spec.js ...> --reporter=line > <scratch>/run.log 2>&1
grep -aE "passed|failed|✘|Expected|Received" <scratch>/run.log | tail
```

- **The release engine.** A `make wasm-dev` build is refused (by the
  config, before a browser starts): its times are not the app's.
- **Own port** (`AURACLE_TEST_PORT`), always from a worktree, and whenever
  another server may be on `:8642`. A branch's brief gives it one (8771 and
  up); set in the environment, it reaches `make browser-changed`,
  `browser-fast` and `browser-slow` too.
- **Through the queue** (`one_browser.sh`). Rehearsals and recordings may be
  ahead of you. Run it in the background and wait for it; do not start a
  second browser job.
- **Capture the full output.** Filtering to "passed/failed" hides which
  assertion failed; keep the log.
- A spec's `test-results/` folder is overwritten by the next run: read
  failures before queueing another.
- **On GitHub first** (ADR-029): `scripts/ops/check_branch.sh <worktree>`, in
  the background, runs the whole tier on your last commit. The Mac is for
  looking and for the spec you are writing.
- **Here, run what the change reaches, not the suite:** `make browser-changed`
  (changed specs, the specs of a changed helper, the specs named for a changed
  app module; for `main.js` the specs of the views its changed sections draw,
  and for `worker.js`, the page or the engine each view's sample;
  `BASE=` to diff against something other than `origin/main`), or name them
  (`npx playwright test patch_ perform_layout.spec.js`). `REPEAT=3` runs the
  spec files the branch adds or edits three times each and the rest once,
  as the PR's *Burn-in* does in CI (#456), so it is not owed before a push;
  `--repeat-each=3` by name. The
  full tier is CI's job: about seventy-five minutes in one worker, twelve
  runners wide in the merge queue's run.

## In CI

- The fast tier (every spec not tagged `@slow` or `@quarantine`) is inside the
  required `CI` check. The merge queue's run, the full gate, runs all of it
  (unless these files already passed it), dealt to twelve runners by main's last timings (`tests/web/shard.mjs`). A
  PR's own run, the fast lane, runs only the specs its change reaches
  (`tests/web/changed.mjs`, as `make browser-changed` picks them before it
  follows the views), on up to four runners, and the smoke pair when the app, the engine or what runs the
  specs (a helper, the config, the lockfile) changed; for
  `main.js`, `worker.js` or a crate, the smoke pair alone.
- The *Slow suite* runs `@slow` and `@quarantine` on `main` (a push that
  changes what they cover), nightly (unless the newest run on `main` that
  tested anything, a night's, a push's or one by hand, tested `main`'s head
  green), and on a PR only with the `full-ci`
  label, the quarantined tests in a job of their own whose failures are
  said on each test's issue, never as a red run while that issue is open;
  the nightly *Flake hunt* runs the fast tier three times each, and files each
  test that fails on its own `Flaky:` issue.
- A runner that runs out of time still reports: it is interrupted a minute
  before Playwright's global timeout, and the test it was running is
  reported as interrupted, with its trace. The run is red, but for a
  *Burn-in* stopped among its repeats with every test passed once and none
  failed: that one is green, with a warning, and its summary lists the tests
  *Not run every time*, owed `make browser-changed REPEAT=3`.
- A failed run's summary links one HTML report of every runner, with the
  failed tests' traces: download it, then `npx playwright show-report <dir>`
  in `tests/web`. `gh run view <id> --log-failed` shows the failing assertion.

## Write

- Name the test for the behaviour: "a bank row's cut appears on hover and can
  be pressed".
- Assert what a player sees or hears; a worker message only when the message
  is the behaviour (a request not sent twice, a stale reply refused).
- Start from the shared fixture, `tests/web/fixtures.js`: `app.boot()`
  (seeded by default), typed waits (`app.reply`, `app.toast`, `app.level`),
  `app.quiet()` for "nothing happens", `app.hold()` so an injected reply can't
  be overwritten by the engine's own. It fails a test on any page error, so no
  spec collects `pageerror` itself, and the lint refuses a new spec that takes
  `@playwright/test` or listens for `pageerror` on its own.
- Wait for states, never times: no `waitForTimeout` except a named pacing
  constant inside a gesture, which says so to the lint on its line
  (`tests/web/AGENTS.md` § The lint). Engine work is bounded by `offerBudget`
  (`perform_budget.js`), not a guess. Accept the app being faster than when
  the test was written.
- Time is one of three kinds (ADR-022; `tests/web/AGENTS.md` says how): an
  engine fact is a wait for the reply to your request; a promise about the
  app's own timeline is order (the state in the gesture's own task, the tap's
  log) or the app's marks (`app.marks`); how long something took is
  `app.budget(name, ms, limit)`, recorded and never failed on the gate,
  judged with `AURACLE_PERF=1`. Never `expect(ms).toBeLessThan(…)`.
- No exact count of something a slow runner may legitimately do twice.
- **The lint** (`make spec-lint`, part of `make web-check`; `npm ci` in
  `tests/web` once) holds what a syntax rule can see of these: no fixed wait,
  no missing `await`, web-first assertions, no assertion in a branch, no
  clock on the runner, no `expect(await …)` straight after an action, a
  duration bound only as a budget, `window.__aur` only through named
  helpers. The after-edit hook runs it on each file you edit. Fix what it
  finds rather than suppress it; a fix lowers a count in
  `tests/web/eslint-suppressions.json`, recorded with `npx eslint
  --prune-suppressions` in `tests/web` (the lint fails until it is). A false
  positive is a disable on its line with the reason after `--`.
- A test over about 40 s on CI is tagged `@slow` (`tests/web/AGENTS.md`).

## A failure

Decide whether it is the app, the test, or the machine. "Flaky" is not a
cause: read the error, check the build id, rerun the one spec once through the
queue. A spec that fails only under load needs a state wait, an order on the
app's own clock, or its speed bound made a budget (ADR-022), not a retry:
there are no retries anywhere. A test that fails in CI only sometimes is
fixed, or quarantined while it is fixed: a `flake` issue, the `@quarantine`
tag with the issue named beside it (`{ tag: "@quarantine", annotation: {
type: "issue", description: "#N" } }`, which `make spec-lint` checks), the
issue labelled `quarantined` (`docs/process.md` § Flakes). The fix removes
the tag and its annotation.
