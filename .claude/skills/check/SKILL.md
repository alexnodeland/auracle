---
name: check
description: >
  Pick and run the right verification for what changed in Auracle, from a
  single node --check to the full make check, browser specs and site checks.
  Use before committing, or when asked to verify a change.
---

# Check a change

Run the smallest set of gates that proves the change, then `make check` before
committing anything that touches Rust. The full table of gates and what each
proves is `docs/architecture/testing.md`.

CI is the gate for everything else, in two lanes. A PR's own run, the fast
lane, runs what the change reaches: the Rust jobs when Rust changed, the site,
the browser specs `make browser-changed` would pick before it follows the
views (up to four runners), and the smoke pair when the app, the engine or
what runs the specs changed. The merge queue's run is the full gate:
everything, the browser tier dealt to twelve runners by time, but for a long
job that already passed on the same files. The slow tier runs on a PR only with the `full-ci`
label.
Before a PR, test a branch on GitHub (`scripts/ops/check_branch.sh <worktree>`,
the full gate on its last commit). Locally, run what your change reaches, never
the full browser suite (`docs/process.md` § Building).

## 1. See what changed

```bash
git status --short
git diff --stat HEAD
```

`make check-changed` answers the same question the way CI's fast lane does
(`scripts/changes.py`, since the merge base with `origin/main`, uncommitted
and untracked files included): it runs the parts of `make check` the change
reaches, and names the fast lane's other jobs it reaches with their
commands. The table below is for what it can't pick: a measurement, a
browser spec by name, a film.

## 2. Run the gates for those paths

| Changed | Run |
| --- | --- |
| `crates/<crate>/**` | `make test-crate CRATE=<crate>` (optimized, on the pinned compiler, without building the examples no test runs), then `make lint`; before review, `make coverage`: every crate at its floor and every changed line covered by a test that asserts what it does (`crates/AGENTS.md` § Coverage); and `make mutants DIFF=1` (on a shared machine, `nice -n 19`): every mutant of the changed code caught, each survivor killed or excluded as equivalent in `.cargo/mutants.toml` with its reason, since the PR's *Mutants* check keeps the PR out of the merge queue while one survives (`crates/AGENTS.md` § Mutation testing) |
| Rust used by the app (`auracle-wasm`, or anything it calls) | also `make wasm-check`, then `make wasm` before any browser test (`make wasm-dev` builds in seconds for trying it by hand in `make serve`; the specs and films refuse it) |
| φ: phrase, features, normalization, vetting | `make revalidate` on both sides of the change, and diff the tables; then `make perform-wirings` and `make preset-faces`, and commit the files |
| Search or refinement | `make search-check` (or `make climb` for a quick read) |
| Taste model or MCMC budget | `make fit-bench`, `make closed-loop` |
| `apps/web/*.js`, `style.css`, `index.html` | `make web-check` (the pure modules' unit tests), then the browser specs the change reaches: `make browser-changed` (for `main.js`, the specs of the views its changed sections draw; the `browser-test` skill) |
| `apps/web/worker.js`, `farm.js`, `tests/worker/**` | also `make worker-test` (the worker in Node over `pkg/`, no page; `make wasm` first) |
| `tests/web/**` | `make spec-lint` (the after-edit hook lints each file as you edit it; a fixed violation is recorded with `npx eslint --prune-suppressions` in `tests/web`, `tests/web/AGENTS.md` § The lint), then the specs you changed, through the queue (`make browser-changed`); `REPEAT=3` for one you made less flaky |
| `.github/workflows/**`, `.github/actions/**`, `scripts/changes.py` | `actionlint` if installed (`brew install actionlint`); `python3 scripts/test_changes.py` for the classifier, and `python3 scripts/test_ci_skip.py`, which holds every path of the Slow list to a run of the *Slow suite* on `main` (both in `make dev-check`); the PR's own CI run is the test (a change to either runs everything) |
| `.config/nextest.toml` | `make test` (a filter that names a test matches it: `cargo nextest list --workspace --cargo-profile test-fast --lib --bins --tests -E '<filter>'`); the PR's fast lane runs Coverage on it |
| `www/**` or public API docs | `make site && make site-check`; `make site-boot` too when `www/leanplay.mjs`, `www/stamppage.py` or their parsers changed |
| `www/video/films/<film>/**` | `node www/video/tools/validate.mjs <film>` (its shots, a walkthrough's plan, and the marks an illustrated film's `film.js` reads from its takes; a film with no `shots.json` and no plan passes with nothing to check), then a rehearsal (the `film` skill) |
| `www/video/tools/**` | syntax (`node --check`, `py_compile`, `bash -n`) and a rehearsal of one shot that uses the tool; `validate.mjs`, `framing.mjs`, `plan.mjs` or `reads.mjs`: `python3 www/video/tools/test_validate.py` (in `make dev-check`) |
| `.claude/workflows/*.js`, `scripts/ops/**` | `make dev-ops` (in `make dev-check`): each saved workflow run dry on stubbed agents (`node scripts/ops/check_workflows.mjs`; the after-edit hook runs it on a workflow you edit), the check's own tests, and the ops scripts' tests; a new workflow adds its sample `args` to the check's `SAMPLES`, a table of its stages to `workflows.test.mjs`, and a `model` (`opus` or `sonnet`) to every `agent()` call |
| `scripts/ci_skip.py` (when the *Slow suite* and *Search health* skip a run on `main`) | `python3 scripts/test_ci_skip.py` (in `make dev-check`), and on the live repository `GITHUB_REPOSITORY=alexnodeland/auracle GITHUB_SHA=<sha> python3 scripts/ci_skip.py nightly --workflow search-health.yml` (or `main-push --workflow slow-suite.yml`), which prints what that run would do and why |
| A changelog entry (`changelog.d/*.md`) or `scripts/changelog.py` | `python3 scripts/changelog.py --check`, and `python3 scripts/test_changelog.py` for the script (both in `make dev-check`) |
| `scripts/pr_checks.py`, `.github/PULL_REQUEST_TEMPLATE.md` | `python3 scripts/test_pr_checks.py` (in `make dev-check`; it reads the template too), and `python3 scripts/pr_checks.py check --pr <n>` on a real PR (`merged --pr <n> --dry-run` for the merge job); before a PR is opened, `PR_TITLE="…" PR_BODY="$(cat <body file>)" python3 scripts/pr_checks.py title` (and `links`) |
| Any copy: app strings, the site, the guide, the reference, a film's lines or on-screen text, the README, the changelog and its entries in `changelog.d/` | `python3 www/checkwords.py` (or `make dev-check`); `make web-check` does not run it. A sweep that lowers a count runs `python3 www/checkwords.py --update` in the same change |

## 3. Before committing

- `make check` when Rust changed (`make -j check` runs its parts side by
  side); `make web-check` is enough for JS-only, unless a string changed:
  then `make dev-check` too, for the voice check. `make check-changed` picks
  these the way CI does.
  `make web-check` (and so `make check`) includes the spec lint, which needs
  `npm ci` in `tests/web` once (it says so when that is missing).
- A user-visible change also needs its descriptions updated (`truth-pass`)
  and a changelog entry as `changelog.d/<topic>.md` (`changelog`).
- `apps/web/style.css`, `parts.css` or `main.js` changed: nothing to bump. The
  site and the bundle stamp them with their content hashes
  (`www/stamppage.py`).

## Reporting

Say which gates ran and their results, with the failing output if any. Do not
report a gate as passed if it did not run (a stale `pkg/`, a queued browser
job that never started).
