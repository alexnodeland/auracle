---
title: "Testing: every gate, what it proves, when to run it"
last_updated: 2026-12-24
related_adrs: [3, 5, 22, 23]
---

# Testing: every gate, what it proves, when to run it

## Purpose

To pick the right checks for a change without running everything, and to
know what a green result does and does not claim. The `check` skill applies
this table.

## The gates

<!-- Rows in alphabetical order of the gate's name (case and backticks
ignored; φ last). Add a row in its place, not at the end: two PRs that each
add one then conflict only when no row sorts between theirs. -->
| Gate | Command | Proves | Run when |
| --- | --- | --- | --- |
| All tests | `make test` (needs `cargo-nextest`: `make setup`) | The workspace, optimized, on nextest, every test in its own process ([The local loop](#the-local-loop)), and then the doctests (the examples are not built: `make lint` compiles them); includes `shipped_preset_wirings_are_current` (the shipped preset wirings match today's presets and named inputs) and `shipped_preset_wirings_measure_the_same_today` (a sample of them re-measures the same: standardizer, φ, wiring) | Before a commit that touches Rust or a preset |
| Browser smoke | `make smoke` | Boots clean, worklet registers, failure flows contained | After `make wasm` |
| Browser suite | `make browser-fast`, `make browser-slow` (see `tests/web/AGENTS.md`) | Every behaviour a spec names | Any app behaviour change; in CI the fast tier is part of the required `CI` check and the `@slow` and `@quarantine` specs run in the *Slow suite* ([CI tiers](#ci-tiers), [Flakes](#flakes)) |
| Browser, what a change reaches | `make browser-changed` (`REPEAT=3` runs the spec files the branch adds or edits three times each, and the rest once; [The two lanes](#ci-tiers), below) | The specs CI's fast lane picks, and for `main.js` the specs of the views its changed sections draw; for `worker.js`, the page or the engine, each view's sample | When a change's reach is worth seeing before the queue; not owed before a push: the PR's *Burn-in* repeats its own specs, and the queue runs the rest (#456) |
| Changelog | `python3 scripts/changelog.py --check` and `python3 scripts/test_changelog.py` (in `make dev-check`, and both in CI's *What changed* job, on every PR) | Every entry waiting in `changelog.d/` is one or more `### Kind: title` sections with no heading that would cut a release's notes short, and `CHANGELOG.md` has the one `## [Unreleased]` a release closes, with its note and nothing else before its first `###`; the assembler's tests cover the parse, the note, the merge order, the release and folding into an untagged one (`changelog.d/README.md`) | A changelog entry, `scripts/changelog.py` |
| CI's Rust tiers | `make test-fast-tier`, `make test-slow-tier` | The workspace split the way CI splits it (needs `cargo-nextest`) | To reproduce a CI leg by name |
| Coverage | `make coverage` (needs cargo-llvm-cov and the `llvm-tools` component: `make setup`) | Each crate's line and function coverage from the fast tier is at its floor (`crates/coverage-baseline.json`), and every line changed in `crates/` since `origin/main` (`BASE=` for another) is covered; the HTML report is `target/llvm-cov/html/index.html` ([Coverage](#coverage)) | Any Rust change, before review; `make coverage-floors` in a PR that raises a crate's coverage |
| Crate tests | `make test-crate CRATE=<crate>` (`cargo test -p <crate> --profile test-fast --lib --bins --tests` with the pinned compiler; a bare `cargo` with Homebrew's first on PATH is not it) | That crate's gates | The crate you changed |
| Everything CI runs | `make check`; `make -j check` runs its parts side by side ([The local loop](#the-local-loop)) | fmt, lint, js, the spec lint, wasm32, tests | Before every commit |
| Film tools | `make dev-check` (its `dev-film-tests` part) | The films' sound stays one source (`www/brand/sound.py --check`), and the film tools' own tests pass: the timeline's grammar, the film's bed and marks, the mix to the ladder (`www/video/tools/test_*.py`). The mix's tests need numpy and scipy: locally from `.venv-voice`, in CI's Web job pinned from `www/video/requirements-tools.txt` | Any change under `www/video/tools/`, `www/video/sound/` or `www/brand/sound.*` |
| Format | `make fmt-check` | rustfmt is clean | Any Rust (a hook formats on edit) |
| JS syntax | `make js-check` | Every app script parses, including the worklet literal | Any JS (a hook checks on edit) |
| Lint | `make lint` | clippy with `-D warnings` | Any Rust |
| Model | `make fit-bench`, `make closed-loop` | The posterior still recovers a synthetic user | Model or budget changes |
| Mutants | `make mutants DIFF=1` (the code changed since `origin/main`, `BASE=` for another), `make mutants CRATE=<crate>` (needs cargo-mutants at the `Makefile`'s `MUTANTS_VERSION`: `make setup`) | A test notices when the code is wrong: every mutant cargo-mutants makes of the code (a function returning a default, a `<` made `<=`) fails a test of its crate's fast tier. Each survivor is named by file, line, function and change in `mutants.out/missed.txt` ([`crates/AGENTS.md` § Mutation testing](../../crates/AGENTS.md#mutation-testing)) | Any Rust change, before review; a survivor there keeps the PR out of the merge queue (its *Mutants* check is required: [CI tiers](#ci-tiers)) |
| Native and wasm agree | `make test-crate CRATE=auracle-wasm TEST_TARGETS="--test boot_agrees"`; the wasm half is `tests/web/boot_agrees.spec.js` (after `make wasm`, no page opened) | The shipped seed deals the same trees, vetting and standardizer natively and in the built wasm, and from that pool the same PERFORM offer, taste fit and ⚡ walk, all pinned to `crates/auracle-wasm/tests/boot_probe.json`; and every preset's face rendered in the built wasm is the one `apps/web/preset-faces.json` ships, which `tests/shipped_faces.rs` holds to the native render | A draw from an RNG, the prior, vetting, the standardizer fit, the taste model, a walk's kernel (a `fugue-ppl` or `fugue-evo` bump); regenerate with `UPDATE_BOOT_PROBE=1` and owe what a moved pool or a moved search owes. A preset whose face the wasm renders otherwise than the native build is drawn in the page from a face its engine does not make: the spec names it. No Rust test fails without the `gen_index` fix, or `fugue-ppl` 0.2.3's, on a target CI runs (CI's hosts are 64-bit, where it changes nothing), so the spec is the only regression guard against a width-dependent draw |
| Off-gate skips | `python3 scripts/test_ci_skip.py` (in `make dev-check`, its `dev-ci-skip` part); against the live repository, `GITHUB_REPOSITORY=alexnodeland/auracle GITHUB_SHA=<sha> python3 scripts/ci_skip.py nightly --workflow search-health.yml` (or `main-push --workflow slow-suite.yml`) prints what that run would do, and why | When *Search health*'s and the *Slow suite*'s nightly runs skip: `main`'s head is the commit the newest run of theirs on `main` that tested anything tested green, a night's, a push's or one by hand (a `cold` one too), never a PR's, a red one never looked past and one that skipped never counted; when the *Slow suite* skips a push to `main` that changes nothing its tests cover since the newest commit a run of it on `main` tested green (by `scripts/changes.py`'s `rust`, `reach` and `full`, every path of [When the slow tier runs](#ci-tiers)); that a superseded or skipped run is never that base, nor a PR's run; that a push that cancelled the waiting nightly run runs in its place until a run on `main` has tested green since; and that any error (the API, an answer it can't read, a compare it can't trust, the time) is a run, never a skip or a red step. Beside them, that the *Flake hunt* never asks, and holds at most three runners at once: the most its jobs can hold side by side, from their `needs` and `max-parallel` (it was nine) | `scripts/ci_skip.py`, the *Asked for* jobs that call it, `scripts/changes.py`'s classes, or `flake-hunt.yml`'s jobs |
| The queue's reuse | `python3 scripts/test_ci_reuse.py` (in `make dev-check`, its `dev-ci-reuse` part) | The steps of `ci.yml` that look records up and write them, `main`'s `reuse` step among them, run as they are written on a stand-in for GitHub (not the jobs' `if`s, which only GitHub reads): only the browser tier and Coverage are skipped, only on a record that counts, an error means they run, a class is recorded only when all of it passed, and main is told where Coverage's report is | `ci.yml`'s `reuse`, `lookup` or `CI` steps |
| CI costs nothing | `python3 scripts/ci_spend.py`, and its tests `python3 scripts/test_ci_spend.py` (in `make dev-check`, its `dev-ci-spend` part) | Every job asks for the free runner by its plain name, and every file a run stores says how long it is kept, 14 days at most |
| PR checks | `python3 scripts/pr_checks.py check --pr <n>` (reads the PR with `gh`); before a PR is opened, `PR_TITLE="…" PR_BODY="$(cat <body file>)" python3 scripts/pr_checks.py title` (and `links`); its tests, `python3 scripts/test_pr_checks.py`, are in `make dev-check` | A PR's title is a conventional subject; its body names each issue it finishes with a closing keyword of its own (`Closes #a, #b` fails: GitHub would close #a only), each it advances with `Refs`, or says why on a `No issue:` line; every issue named exists and is an issue, and none named with `Closes` is closed; a warning when `apps/web/`, `www/docs/src/` or `www/landing/` changed with no `changelog.d/` entry. `merged --pr <n> --dry-run` says what the merge job would do. The tests cover the parse, the title, the warning and the merge job on a fake API, with no network: the boxes it ticks among them (one issue; two, one still open; in a code block, a comment or a quote; a `<!--` in code, mid-line or never closed; ticked already; naming a PR; naming an issue closed as not planned; a run again, and one after a red run; a line changed between the read and the write; a read or a write that failed; another run's write putting a box back) | A PR's title or body before it is opened or edited; `scripts/pr_checks.py` |
| Preset faces | `make preset-faces` | Regenerates `apps/web/preset-faces.json`, every preset's face (one render each, natively: about 14 s of one core's time) | A preset, the phrase, the render namespace (`RENDER_EPOCH`, the quiver version), the reference clip, the face's encoding, or anything that moves a render (`make test` says so: `tests/shipped_faces.rs`) |
| Preset wirings | `make perform-wirings` | Regenerates `apps/web/perform-wirings.json` (minutes, natively) | A preset, the phrase, φ (features, normalization, vetting, DSP), the grammar prior or PERFORM changed (`make test` says so) |
| Release | `python3 scripts/test_release.py` (in `make dev-check`); `python3 scripts/release.py plan --notes` gives the plan and the list, and changes nothing (it reads the PRs' authors with `gh`); the workflow's `dry_run` shows what its PR would hold | The version the PR titles since the last tag call for (a `feat` the minor, a `fix` or `perf` the patch, a `!` the major, or the minor while the major is 0), and a release prepared and not tagged folded into; the bump in every place the workspace writes its version and nowhere else, on a copy of the real workspace too; what a tag owes (`verify`, which release.yml and the workflow's tag job run: the workspace at the tag's version, its `CHANGELOG.md` section, `changelog.d/` empty); the list of what merged, by type, under a release's notes, and its link to the whole diff; the release PR's title and body passing `PR checks`, and its body and commit message claiming no bump for a fold; a malformed `CHANGELOG.md` or crate manifest refused in one line. On scratch repositories and a fake API, with no network | `scripts/release.py`, `.github/workflows/prepare-release.yml` or `release.yml` |
| Search health | `make search-check`, `make climb`, `make islands` | The search still improves the pool | Engine search changes |
| Site | `make site && make site-check` | The site builds; every link, asset and anchor resolves; and the app's scripts, stylesheets and engine glue, published without their comments, have the tokens of the repo's, spelled the same, in the same order and on the same lines, with every license line still there (`www/leanplay.mjs` reads both back after its own work, and stops the build; its tests, `www/leanplay.test.mjs`, are in `make web-check`) | Any `www/` change, public API docs |
| Site, the published instrument | `make site-boot` (after `make site-play`; `make smoke-tools` once) | `smoke.spec.js` and `boot_modules.spec.js` pass on `site/play`, the copy a player gets, where every other browser test runs `apps/web` as it is written: a clean console, the worklet registered from the engine's glue as published, playable, and each file asked for once under its stamp. CI's Site runs it, in the runner's Chrome, on the build the deploy publishes | `www/leanplay.mjs`, `www/stamppage.py`, or a new version of ESLint or the CSS tokenizer |
| App lint | `make app-lint` (in `make web-check`; needs `npm ci` in `tests/web`) | ESLint over `apps/web`'s own scripts (`tests/web/eslint.app.config.mjs`), for the faults nothing else finds until the line runs: a name that means nothing where it is used (a script that lost an import), or that is the window's own by accident (`status`, `name`), a const given a value, code after a return | Any app script |
| Spec lint | `make spec-lint` (in `make web-check`; needs `npm ci` in `tests/web`) | ESLint over `tests/web` (`eslint.config.mjs`): the Playwright plugin's recommended rules (no fixed wait, no missing `await`, web-first assertions, no assertion in a branch) and the house rules (the fixture, not `@playwright/test`; no `pageerror` listener of a spec's own; no clock on the runner; no `expect(await …)` straight after an action; a duration bound only as a budget, [ADR-022](../decisions/022-a-slow-runner-makes-a-test-slower-never-wrong.md); `window.__aur` only through named helpers). No file's count of a rule moves from `tests/web/eslint-suppressions.json` unrecorded: a rise fails, a fall is recorded with `--prune-suppressions`; against the merge base with `BASE` the file itself gains nothing (no count up, no new entry, no key for a file that is gone: `suppressions.mjs`); the lint's own tests pass (`eslint.test.mjs`); every test tagged `@quarantine` names its issue (`flakes.mjs check`, [Flakes](#flakes)) ([`tests/web/AGENTS.md` § The lint](../../tests/web/AGENTS.md#the-lint)) | Any change in `tests/web` (the after-edit hook lints a file there as it is edited) |
| Tokens | `python3 www/brand/tokens.py --check` (in `make dev-check`) | Every generated block is current; no color is written outside the tokens, in any styled page; a live figure reads only tokens, and aliases of them, that every page loading it defines; no token is redefined after its block; no file's count of literal font sizes, spacings, radii and durations (in its CSS, its scripts' styles, canvas fonts and animations, and the custom properties those use) has moved from `www/brand/sizes-baseline.json`, which is empty: every file is at zero, and what has no step says why (`www/brand/README.md` § The tokens) | Any stylesheet, a page's styles, a script that draws or styles |
| Voice | `python3 www/checkwords.py` (in `make dev-check`) | No file's count of banned words, em dashes, British spellings or places' names in capitals has moved from `www/brand/voice-baseline.json` (`www/brand/voice.md` § How this is kept) | Any copy: app strings, the site, the guide, the reference, the films, the README, the changelog and its entries in `changelog.d/` |
| wasm32 | `make wasm-check` | The engine compiles for the browser target, with no warnings (CI's engine build has `-Dwarnings`) | Rust in session or wasm |
| Web units | `make web-check` (`COVERAGE=1` also writes what the unit tests ran of `apps/web` as an lcov, for Codecov: [Coverage](#coverage)) | Syntax, plus the pure modules' unit tests (`apps/web/tests/`), plus the spec lint (the *Spec lint* row), plus the tests of CI's flake routing: which issue a failed test is said on (`tests/web/flakes.test.mjs`) and how (`.github/actions/file-issue/file-issue.test.mjs`); plus the timings the browser runners are dealt by, each test's median over its runs that passed (`tests/web/shard.test.mjs`); plus the tests of the specs a change selects (`tests/web/changed.test.mjs`: CI's selection names no spec for `main.js`, `worker.js` or the engine; `make browser-changed`'s follows the views, and tells the specs a branch edits, which `REPEAT` repeats, from those it reaches; every spec has a view, and every rule for `main.js`'s headings wins one); plus the reference profile's arithmetic (`tests/web/profile.test.mjs`: Chromium's page at the render's rate up to the profile's cap, and the calibration line that says so); plus the files `index.html` asks for early held to what `main.js` and its modules wait for as they load (`apps/web/tests/start-files.test.mjs`, which names a missing one and who imports it); plus `main.js` held at its size (`apps/web/tests/main-size.test.mjs`: its lines of code and its top-level `let`s at the numbers written there or a little under, [ADR-030](../decisions/030-a-module-owns-its-state.md) rule 6), and the proof that code moved out of it only moved, and that a part is handed and hands back what it was (`tests/web/moved.test.mjs`, for `node tests/web/moved.mjs`, which CI's Web job runs on a PR that changes `main.js`, for its reader: the report is in the run's summary, a warning says when its list *WRONG* has something, and it never fails the job); plus the one way a spec, a screenshot or a film goes to a level: `tests/web/stops.js` alone names the control, and any other file that does fails but the few about the control itself (`tests/web/stops.test.mjs`) | Any JS, the Slow suite's or the Flake hunt's filing, the browser runners' deal, the reference profile's page cap |
| What a change reaches | `make check-changed` (since `origin/main`, `BASE=` for another; uncommitted and untracked files count); `-j` side by side | The parts of `make check` the change reaches, by the classifier CI's fast lane uses (`scripts/changes.py`), and the fast lane's jobs beyond `make check` it reaches, each with its command | Between edits; a change to Rust or to CI reaches all of `make check` |
| Worker protocol | `make worker-test` (after `make wasm`; `COVERAGE=1` as for the web units) | `apps/web/worker.js`, unchanged, in a Node worker thread over the built engine with no page: what it answers and in what order, its lanes and scheduling, and what reaches the farm's ports ([The levels](#the-levels)) | `worker.js`, `farm.js`'s messages, or Rust the worker calls (after `make wasm`) |
| Workflows and ops scripts | `make dev-check` (its `dev-ops` part): `node scripts/ops/check_workflows.mjs`, its tests (`scripts/ops/check_workflows.test.mjs`), the workflows' own tests (`scripts/ops/workflows.test.mjs`), and `scripts/ops/test_*.py`; the after-edit hook runs the check on a workflow as it is edited | Each saved Claude Code workflow (`.claude/workflows/`) parses; its `meta` is a pure literal the Workflow tool can read, with the file's name; every phase it names is declared and every declared one named; it calls no `Date.now()`, `Math.random()`, argless `new Date()` or Node API; and it runs to its end on stubbed agents for each sample of `args`, four ways (agents answering with the most data their schema allows, the least, none, and all but one, each in turn), with no stage throwing on valid data or on one agent's null, a stage's null ending its item as in the tool, every agent call labelled with the tool's options, a schema it accepts and no `undefined` in its prompt, and args passed as a string refused before any agent is spent. Every agent call also passes a `model`, `opus` or `sonnet` and nothing else, as a key of its own options object (a schema property named `model` does not count; the shorthand does), found in the source, so a call no sample reaches too, and again at run time. The check's own tests show it refusing each. The workflows' own tests run the real files on scripted agents: in `ship-issues`, `fix-flake` and `mutants-burndown` an item is `ready` only when every agent it needed came back (each agent killed in turn; a fix, a second round or a re-check that did not return leaves its blocking findings unresolved, and a fix that did not return leaves the should-fix ones undone), and `review-pr` puts each finding to a refuter of its own, two at one place too. Each workflow also has a table of its stages in `scripts/ops/workflows.test.mjs`, and its tests check that every stage runs on the model the table gives (opus for building, fixing, reviewing and the last gate on a finding, sonnet for finalizing and for what only lists or counts); that `models` changes its stage and no other, and a `ship-issues` item's `model` changes that item's build and fix and no other stage; that a bad `models` or `model`, or a stage the workflow has not, is refused before any agent is spent; that every prompt carries the advisor line except `triage-backlog`'s list of issues and `mutants-burndown`'s first measure, which only list or count; that every saved workflow has a table, and no table is left for one that is gone; and, for the six agent definitions in `.claude/agents/`, `model: opus` in the frontmatter and the advisor line, once, in the body. The operator's scripts: `rows_resolve.py`'s resolutions (a row edited on one side and one added on the other, rows added at one place, words added to one line, repeated lines) and refusals (a real overlap, no base); `queue_state.py`'s rule (each check by its latest run, a stale `dequeued` label, a `full-ci` PR's Slow suite once its run is complete) and its `ready` rule for when a PR may be queued (the three gates green on their latest runs, a skipped or cancelled check not a success, a `full-ci` PR's Slow suite green too; red, closed, merged, a Slow suite red or cancelled, or one that never ran, each told; the run looked up for a `full-ci` PR whether it is queued or not); `ship_pr.sh` on a scratch repository and a fake `gh` (a PR opened by `gh pr create`, or through the REST API when that fails, or found by its branch when the REST create answers nothing; labelled, queued unless `--full-ci` or `--hold`, and nothing labelled when no PR is found; `--hold` opening it with no `queue` label and no comment, through `gh` and through REST, `--hold --priority` keeping `priority`, `--hold --full-ci` keeping `full-ci` and never `queue`); `queue_group.sh` the same way (`scripts/ops/test_queue_group.py`, the real script against a fake `gh` first on `PATH`, no clock in a case but the ones that time out: a group is labelled and commented together, and only on a poll in which every PR is ready, each polled again until then; one repeated or written with a `#` is one; stopping, with nothing queued and the PR named, on a red check, a closed or merged PR, and a `full-ci` PR whose Slow suite failed, was cancelled on two polls running, or never ran, a cancelled one forgotten when the next poll shows it running, and one the run of which is not complete waited for; `--drop-red` leaving such a PR out, saying so and queueing the rest, or failing when none is left; the REST fallback for a label and a comment, a label that fails both ways named without its comment, a comment that fails both ways named; a PR gh cannot read once read again, one it cannot read on ten polls in a row stopping the group with each PR's own error, and unreadable polls not in a row never; `--for` ending a wait with exit 2; a group larger than the queue's `batch_size` warned of and queued; the usage errors); `wf_result.py` on an output file and a running run's journal (an agent that failed is said and does not read as running; blocking findings no re-check confirmed are a problem) ([`docs/process.md` § Waves](../process.md#waves)) | A workflow, a script in `scripts/ops/` |
| φ | `make revalidate` (both sides, diff), then `make perform-wirings` and `make preset-faces`, then `cargo run -p auracle-features --example file_phi --release` | What the model can hear did not silently change; the shipped preset wirings are measured in the new φ, and the presets' faces rendered by it; `FILE_MASKED` still names what a recording cannot measure (the mask gate test fails until it does) | Any φ, phrase, vetting or normalization change |

## The levels

A behaviour is tested once, at the lowest level that can prove it (#178):

| Level | Proves | Where |
| --- | --- | --- |
| Rust unit | One module's logic | The module's crate (`make test-crate`) |
| Rust engine | Engine behaviour through the crates' public API: the pool, duels, fits, walks, offers, names, persistence | The crates (`make test`) |
| Wasm binding | Only what the binding adds: shapes, errors, `u64` at the boundary | `crates/auracle-wasm` |
| Worker protocol | A message to `worker.js` and its reply, its lanes and its scheduling, with no page | `tests/worker/` (`make worker-test`) |
| JS unit | Pure logic in an `apps/web` module | `apps/web/tests/` (`make web-check`) |
| Browser | The wiring from a gesture to the engine and back, and what a player sees and hears: one spec for each wiring, not one for each engine case | `tests/web/` |

**The worker-protocol level.** `tests/worker/harness.mjs` runs
`apps/web/worker.js`, unchanged, as the module worker `main.js` starts, in a
Node `worker_threads` thread over the built engine in `apps/web/pkg`. It
gives the worker what a Web Worker has and Node does not (`self` with
`postMessage`, `onmessage` and `location`, the `unhandledrejection` event, a
`fetch` of the app's own files), compiles the wasm in the thread and hands
it to `init` as main does, and answers `farm_want` with no crew, as
`?farm=0` does. A test boots it (`workerFor`: seeded, with a pool of 12
where main asks for 40, so a boot is a few seconds and the pool's ids and
trees follow from the seed), sends what main sends (`send`
returns the replies that answer a request; `post`, `reply`, `until`) and
reads the thread's timeline (`trace`): every call the worker makes into
`WasmEngine`, in order with the messages it took and posted, noted from
outside on the glue's class, with the featurizations each rendered (`misses`,
the memo's misses during the call: 0 for an insert served from the memo). A request can be posted while a given engine
call runs (`post`'s `during`), as one of main's arrives mid-render, so a
lane rule is an order of events on one thread, and a slow machine makes it
slower, never wrong. A farm is ports the test holds (`fakeCrew`): what
reaches a farm worker, and in what order, is what its port heard. Its
workers render nothing unless the test hands them a render (`render`, the
glue's own `farm_render`): each render is answered as a draw that did not vet
(`ok: false`), so a restore on that crew takes the worker's own
`bank_render` path for every entry, never `bank_absorb`. A crew made with
`ready: false` stays quiet until `crew.ready()`, as workers still starting
are on a slow machine. A request goes
out numbered (`rid`), as main's `send` numbers it, and `send` and `answers`
take the replies that name it (`re`) up to the one without `more`
([The worker's replies](web-runtime.md#the-workers-replies)).

It has no page, no Web Audio or AudioWorklet, no media stream and no
`farm.js`, and no IndexedDB unless the test gives it a stand-in (`idb`:
`apps/web/tests/fake-idb.mjs`, the render store and the face store in memory,
read back with `w.idb()` and handed to the next thread as a browser keeps
it between visits; without it the stores are off): what needs the rest stays
in the browser. A behaviour that moves here leaves its spec a check of the
page's wiring, or nothing where another spec already holds that.
`tests/worker/engine.mjs` is the engine alone, with no worker around it, for
the tests that hold a rule the page keeps (`modules.js`, `knobs.js`) to the
engine it describes.
`apps/web/tests/worker-lanes.test.mjs` and `worker-perform-replies.test.mjs`
still lift the worker's functions over a stub engine: milliseconds, and an
engine that traps on demand.

| File | Pins |
| --- | --- |
| `tests/worker/lanes.test.mjs` | A request posted during PERFORM's measurement, during the guess's renders, or during a spare offer's steps (a pick) is handed to the worker when the call in progress ends, before any other engine call, and answered before the job's next one; leaving the patch (`retire`) drops the spare at that breath, with no further step; with no crew the guess ranks the likeliest eight; PERFORM's lean (`perform_lean`) is null before a fit and after it each control asked for by its palette index, answered during the measurement by its one engine call |
| `tests/worker/background.test.mjs` | A measurement nobody waits on (`bg`) gives way to a cable probe asked for during it and finishes after it, where PERFORM's own keeps the floor; a measurement `retire` demoted is the player's again after `promote`, landing before a drift asked for after it, and without `promote` the drift lands first; an Offer asked for while the guess waits for its crew begins before the guess renders anything |
| `tests/worker/room.test.mjs` | While room is made for the audio (`make_room`), a cable probe (`later`) and a dealt pair's sound (a background render) wait while a gesture and `soon` work are answered, and start only after the word ends or past the cap (the trace's `t`); with room made for good, the probe goes through past the cap (8 s) and not before; room asked for under the boot veil holds no batch of the fill, and after the veil the fill waits between its batches and fills once room is no longer needed ([Making room for the audio](web-runtime.md#making-room-for-the-audio); the hold's clock, `veilDown`, `runnable`, `nextLong`, `breathe` and `serveNow` over a clock the test moves are `apps/web/tests/worker-lanes.test.mjs`'s, and when the audio is struggling `apps/web/tests/strain.test.mjs`'s) |
| `tests/worker/farm.test.mjs` | A capture of an input hands every farm worker standing the phrase with the clip, and `farmResent` counts them; a restore of a session saved with a captured clip hands boot's crew that phrase before the first of the bank's renders |
| `tests/worker/clips.test.mjs` | Each input's clip (#147): `ready` names every input's clip, the reference on each; a capture of one input (`set_input_clip`) is answered by `audition_clip` with its slot, the engine's sentence, its own status and every input's (`clips`), and moves no other input's clip; a silent one is refused and moves nothing; one without samples gives the input back the clip every input hears; a save holds the captured input's clip under its slot and no clip for every input; a sound on input 2 is measured again by input 2's clip and not input 1's, with the ratings in the reply; a restore says which clip each input hears, as saved; a session saved before inputs had clips of their own restores its one clip as the clip every input hears and on every input, so the page's rule (clips.js `firstListen`, handed the replies) captures each input on its first listen, and an input captured since keeps its own clip, and is left alone, across a save and a restore; in the built engine, a sound reading two inputs renders (▶'s render) through each input's own clip: its mirror (the inputs swapped) is the same sound bit for bit while both inputs hear the reference, differs once they hear clips of their own, and with the clips swapped is the sound as it was (natively, `two_inputs_hear_their_own_clips` in auracle-features) |
| `tests/worker/deal.test.mjs` | In a session opened with a seed in the address (`init`'s `seeded`), a deal asked for while the pool fills waits for the sounds the fill's schedule names (the k-th deal step·(k+1), the step being `playableAt`, every later one the whole pool): four deals asked for as the app is handed over are each answered only once theirs have joined (the first at once), with a request asked for behind them answered first, and are the same pairs the same seed deals from a full pool; in a session with no seed in the address the same four are answered at once, before the sounds a schedule would name have joined, each over the sounds that had (and the worker never asks `deal_need`); a seeded bank that comes back whole deals from the whole pool from its first pair (no schedule), and one that comes back short of a larger pool keeps to the schedule (#211). Its pools are 12 sounds with a step of 4 (the app's is 8), so each test renders a few dozen sounds |
| `tests/worker/bank.test.mjs` | A patch file opened twice lands once, and the second `import_patch` answers 0 with the sound it landed as (`duplicate`), though the import put the file in normal form (a quantizer over nothing folded away), so main opens that sound rather than call the file refused |
| `tests/worker/table.test.mjs` | The sounds on EVOLVE's table (#452): `on_table` holds the ids it names that the pool holds (one it does not passed over) and answers with them and the ratings; a preset load with the pick's pair held replaces the next sound in pool order instead of the pair's first, and the pick's `record_duel` is recorded; the table put away (`on_table` with none), the next load replaces that sound and a vote on it is refused (no fit, so a load takes the first in pool order it may); a real generation (the warm start's picks, a fit, walked here with no crew) ended by STOP once its first child has landed, with the two sounds its end would take first held: both stay marked *may be replaced*, neither is on its `retiring` while it runs nor replaced at its end (which replaced another), and the pick on them is recorded |
| `tests/worker/generation_end.test.mjs` | A generation saved mid-walk comes back over size, and the `pool_trimmed` that ends it carries the lineage with that generation's children under the status's own number: the count "While you were away: 3 new sounds, 3 replaced." is read from it (#786) |
| `tests/worker/boot_failed.test.mjs` | A boot that fails (#629): the engine's glue, its wasm (no reply, or an error status) or the worker's `words.js` lost is `boot_failed` marked `lost`, naming the file, as `init`'s answer; the wasm lost once is asked for again and the engine starts; an engine the browser will not run, whether the worker compiles it or is handed main's, and a boot that throws after `ready`, are not `lost` and name the cause; a fill that throws once the app is up is `filling` when the engine still answers, and not when it was a trap (#661) |
| `tests/worker/restore.test.mjs` | A restore with no farm comes back sound by sound: each sound's `fill_progress` ("recalling n of m sounds…") posted as it lands, before the restore ends, a request posted during the third answered before the fourth is folded in, and no one call (`import_session`); on a first visit every sound is rendered here and its row kept in the render store, and on the next every sound is read from it with nothing rendered; farm workers that report ready after the handshake's window take the rest of a restore (from the entry after the ones done here) and the rest of a fill; whichever ran, the bank is what `import_state` builds from the same save, in its order, and the pool the one the seed fills with no farm |
| `tests/worker/fit.test.mjs` | A refit goes to a crew worker (`fit`, fitted as farm.js fits it), and a pick and a sound asked for while it is out are answered before it lands; a second refit waits for the first; the engine never calls `fit` on its thread; the farm's fit is the one the engine makes with no crew; a crew that declines it leaves it to the engine, in its lane; a restore of a session saved with its fit fits nothing, and one saved without fits once after `filled`, on the farm, to the model the save was fitted to; a refit with nothing to fit answers at once; one whose crew worker dies, or whose export does not parse (an engine call the harness answers, `stub`), is fitted here; one asked while the bank arrives on boot's crew is fitted here and the crew is handed none; a generation asked while a refit is out walks only after it lands ([The refit runs on the farm](web-runtime.md#the-refit-runs-on-the-farm)) |
| `tests/worker/warm_start.test.mjs` | The warm start's cards are measured while the player chooses, a pick's card next; *teach it* is handed to the worker when the card being measured ends, inserts its first pick and the other cards measured with no render (the rest rendered once each), and measures no card after; with every card measured ahead, *teach it*'s replies, the saved session and the first fit are the ones a worker that measured nothing makes |
| `tests/worker/faces.test.mjs` | A pool member's face asked for during PERFORM's measurement is answered from the engine's memo, with nothing left pending, before the measurement's next render |
| `tests/worker/locks.test.mjs` | ⚡ under PATCH's locks (#668), from a picked sound on a taught session: after LOCK KNOBS (the page's own rule, `lockKnobsAddrs`) a child comes back with every module and every locked knob as they were, something added, and other samples; with every address locked it answers `no_move`; with every knob locked and no module, as a session saved before #668 asks, a child is never the seed's own sound |
| `tests/worker/rack.test.mjs` | The patch's tree and the rack's layout as the page has them (`apps/web/tree.js`, `apps/web/layout.js`) against the engine, on eight sounds it deals and a patch with every kind of branch: the walk gives each module the key the engine does; what each rewrite of the tree leaves opens as the page left it; a patch at each ceiling opens and one past it is refused, at the ceiling and with the counts the page works out; no plate covers another in any layout |
| `tests/worker/modules.test.mjs` | The page's module table (`apps/web/modules.js`) against the engine: every module a structural edit may place, and none it may not; each one's fragment opens as the module the table says it is, with nothing the page wrote dropped; its inputs in the table's order; and a mod slot where the table names one, and nowhere else |
| `tests/worker/knobs.test.mjs` | What a knob reads as (`apps/web/knobs.js`) against the knobs the engine says each module has: every one reads as something all along its travel, the ones with a unit have it at the engine's address, and the ones that read as a count (EUCLID's steps, the sequencer's length, the vocoder's bands) count what the voices are heard to play, at both ends of every count |

## The local loop

What a workstation runs between edits, and what keeps it short (#177 § 6).
The times are from the maintainer's 16-core Mac, which other work shares:
each comparison was taken back to back, with the load average beside it.

- **`make test` runs nextest**, every test in the workspace in one pool,
  each in a process of its own, then the doctests with `cargo test --doc`
  (nextest runs none; there are none today). `cargo test` ran the
  workspace's test binaries one after another, each waiting on its slowest
  test before the next began: 204 s against nextest's 158 s on a quiet machine (#177). At a
  load average of 46 to 143, three runs of each could not tell them apart
  (`cargo test` 390, 504 and 512 s; nextest 346, 487 and 609 s), and
  nextest used no more CPU (2,096 and 2,113 s against 2,139 and 2,145 s).
  It stops starting tests at the first failure, where `cargo test`
  finished the failing binary: `NEXTEST_ARGS=--no-fail-fast` runs them all.
- **`.config/nextest.toml` says what a test needs from that pool.** A test
  whose work runs in threads of its own for the whole test, one per seed,
  preset or core, declares how many (`threads-required`), so it doesn't
  slow every test beside it, and its time says what it costs: beside
  fifteen other tests the search floor took 422 s (at a load average of 90
  to 150), and declared, it ran alone in 112 and 164 s (46 to 98). Those
  tests run first (`priority`), while the pool is empty: nextest starts
  nothing new while a test waits for its slots. A test past a minute is
  reported slow, and one past twenty minutes is stopped, so a hung test
  ends with its name in the report. CI selects the file's `ci` profile
  (`NEXTEST_PROFILE=ci`): stopped at ten minutes, inside a job's limit, and
  a JUnit file with every test's time. cargo-mutants keeps the default
  profile, where its own time limit comes first. Which tier a test is in is
  still the `Makefile`'s (`SEARCH_FLOOR`, `SLOW_TESTS`).
- **Test builds are incremental** (`incremental = true` in
  `[profile.test-fast]`). The workspace's crates build in 256 codegen units
  (cargo's own number for an incremental build; the dependencies keep 16):
  an edit dirties a 256th of a crate where it dirtied a sixteenth. After a
  one-statement edit to the body of a plain function, the test binaries
  rebuilt in 9 to 13 CPU seconds, against 31 to 41 at 16 units (seven runs
  each, at a load average of 100 to 190: 16 to 33 s of wall against 29 to
  54), and the tests ran as long (the fast tier took 1,069 and 1,105 CPU
  seconds against 1,078 and 1,083). An edit to an `#[inline]` function that
  the crates call costs more, since every caller compiles it again (87 to
  102 CPU seconds at 16 units). At 16 units, the first measurement of the
  loop (#294) took a different edit, at a load average of 77 to 136: the test
  binaries rebuilt in 10 s instead of 61 (an edit to the grammar, which
  three other crates build on) and in 11 s instead of 41 (the session
  crate), medians of six each, with the tests as fast as built whole (six of
  the heaviest used 83 and 86 s of CPU built incremental, 84 and 82 s built
  whole). It costs disk: 0.9 GB of the 1.3 GB under `target/test-fast`.
  CI sets `CARGO_INCREMENTAL=0`, which overrides it, since every build
  there starts from a cache that the incremental state would only bloat;
  `make coverage` sets it too, since each of its runs starts clean.
- **`make -j check` runs its parts side by side.** Cargo locks each
  profile's directory on its own, so `lint` (debug), `wasm-check` (the
  wasm32 release build) and `test` (`test-fast`) build at once, beside
  `web-check` and `dev-check`, and no cargo waits on another's directory.
  What that saves is small now: with incremental builds the rebuild after
  an edit takes seconds, and the test run is most of `make check`. After
  an edit to the session crate, at load averages of 32 to 122, `make check`
  took 559 and 575 s and `make -j check` 538 and 704 s; in the first pair
  the test run was 464 and 517 s of it. Plain `-j`: macOS ships GNU Make
  3.81, which has no `-O`; on GNU Make 4, `-j -O` keeps each part's output
  together. The pre-commit hook runs `dev-check` with `-j8`.
- **`make check-changed` runs the parts of `make check` your change
  reaches**, since the merge base with `origin/main` (`BASE=` for another),
  uncommitted and untracked files included, by the classifier CI's fast lane
  uses (`scripts/changes.py`, [The two lanes](#ci-tiers)). Rust or CI
  reaches all of it; the app, the docs, the specs or a script, `web-check`
  and `dev-check`; anything else (a changelog entry, the worker-protocol
  tests) the voice and the changelog's checks that CI runs on every PR. It
  also names the fast lane's jobs beyond `make check` that the change
  reaches (Site, Worker protocol, Browser smoke, the specs it reaches), each
  with its local command. `make -j check-changed` runs the parts side by
  side.
- **sccache, on whenever it is installed** (`make setup` installs it;
  `AURACLE_SCCACHE=0` in the environment turns it off). Every cargo call
  `make` makes compiles through it, with one cache on the disk for every
  worktree, capped at 2 GB (`SCCACHE_CACHE_SIZE`; the dependencies take 0.3
  GB, and each worktree's own crates about 0.05 GB more). Each worktree
  keeps its own `target/`: one target directory shared between worktrees is
  not safe here, since cargo judges freshness by file times and bakes
  `CARGO_MANIFEST_DIR` into test binaries (the main checkout once ran a
  test binary built from a copy of the workspace, which read the copy's
  fixture). sccache keys each compile by its inputs, among them every
  `CARGO_*` variable and the compile's working directory, so a workspace
  crate (its `CARGO_MANIFEST_DIR` and directory differ in each worktree)
  never comes back from another worktree's compile; nor does a dependency
  that reads its build script's `OUT_DIR` (a variable the crate's dep-info
  lists, which sccache hashes too, and a path inside the worktree). What
  comes back is crates.io's other dependencies; the rest, and what sccache
  never caches (build scripts, procedural macros, binaries, and an
  incremental compile: the workspace's crates under `test-fast`,
  clippy's), is compiled again. In a second worktree 49 of the 65 compiles
  the test build asks for were taken from the cache. Only a goal that
  compiles Rust (the Makefile's `RUST_GOALS`; `make` alone is `make all`)
  looks for the server: `make serve` or `make dev-check` don't. The server
  runs the compiles, for every checkout, until it has been idle for ten
  minutes, so `make` starts it at a priority of 10 (`nice` 10, whatever
  make's own; its own when that is 10 or more), and when the server does
  not answer on its port within ten seconds it says so and builds without
  it. A server that is already running keeps the priority and the cache
  size it was started with: `sccache --stop-server` stops it, and the next
  `make` starts it again. [`docs/notes/rust-build-2026-10/`](../notes/rust-build-2026-10/README.md)
  has the method and every figure; in CPU seconds (user and system, the
  server's included; the wall time was swamped by a load average of 45 to
  140), the three builds `make check` makes from a clean `target/`
  (the tests, clippy, the wasm32 check) took 367 to 400 without it; 427 the
  first time with an empty cache; 344 in a second worktree with a warm one;
  and 301 and 304 where the worktree's `target/` was cleaned and built
  again. `make wasm` took 124 to 135, 112 in a second worktree and 72 again
  in the same one: the dependencies come back, the fat-LTO link of the
  engine does not. The engine it builds is the same file, byte for byte.

- **A new worktree's engine is copied, not built.** `make worktree` ends
  with `make pkg-reuse`, which copies into the worktree the release build
  of any other checkout of the repository (`git worktree list`: the main
  checkout, then the most recently built) that was made from the same Rust
  and build command, instead of the `make wasm` it would owe (124 to 135
  CPU seconds, 330 to 530 s of wall at a load average of 100 to 130, for
  fat LTO and one codegen unit). Files are copied, never linked, so a build
  in another checkout later can't change this one, and written anew, so they
  are newer than the sources the worktree was just checked out with (the
  session-start hook calls an engine older than them stale). An engine that
  no longer hashes to its stamp's `engine` (rebuilt since by a plain
  `wasm-pack build`, which leaves `pkg/build.json` alone) is passed over,
  and so is a stamp from before the field. When no checkout has one it says
  so, and why each was passed over: `make wasm` is owed before a browser
  run.

## CI tiers

CI runs in two tiers, and the PR checks and the PR's *Mutants* job run
beside them. A PR may merge on the fast tier, the PR checks and its
*Mutants* job alone.

<!-- A new tier's row goes at the end. With so few rows no order keeps two
added rows apart, so two PRs that each add one conflict here:
scripts/ops/rows_resolve.py keeps both. -->
| Tier | Where | Runs | Gates merging |
| --- | --- | --- | --- |
| Fast | `.github/workflows/ci.yml`, the `CI` check, in two lanes ([ADR-023](../decisions/023-the-gate-runs-in-the-queue.md)) | The voice check and the changelog's (`scripts/changelog.py --check` and its tests), in *What changed*, on every run; Lint; Web (`make web-check`, then `make -j4 -O dev-check`, its parts side by side); the engine for the browser, once per run, in *What changed*'s last steps (a wasm32 build under `-Dwarnings` when a crate, the Cargo files or the Makefile changed, main's cached build otherwise); Site (built with that engine); the worker-protocol tests (`make worker-test`, against the same engine); the Rust tests not named slow, instrumented for coverage (built, run and reported on one runner: [Coverage](#coverage)); the doctests; every browser spec not tagged `@slow` or `@quarantine` (sixteen runners or so, counted and dealt by time). That is the full gate, the merge queue's run. A PR's own run is the fast lane, the part of it the change reaches, with Browser smoke (`make smoke`'s two specs) in place of the browser specs it can't pick (*The two lanes*, below) | Yes. The branch ruleset requires `CI` on a PR's head (the fast lane); the queue merges on the full gate's `Full gate` |
| PR checks | `.github/workflows/pr-checks.yml`, the `PR checks` check, on every change to a PR's title, body or commits (not the queue's draft PRs) | The PR checks gate above on the PR's own title, body and files. On merge, its *Issues on merge* job comments on each `Refs` issue, closes each `Closes` issue GitHub didn't, tells each closed issue's parent its count of sub-issues closed, and ticks each box in another open issue that names an issue that closed, once every issue the box names is closed as completed | Yes. Mergify's queue conditions require it (`.mergify.yml`), so a PR enters the queue only once it is green; not the ruleset, and not the queue's merge conditions |
| Slow | `.github/workflows/slow-suite.yml`, *Slow suite* | The search floor (`make test-search-floor`); the other slow Rust tests (`make test-slow-rest`), each leg building the tests (`make test-build`) in a step of its own before it runs them ([The Rust legs](#ci-tiers)); every `@slow` browser spec (six runners, three at a time, dealt by time); then the `@quarantine` ones on a runner of their own, whose failures are said on each test's issue and never turn the run red ([Flakes](#flakes)). On `main`, a push that changes what they cover, and nightly unless the newest run on `main` that tested anything (a night's, a push's or one by hand) tested `main`'s head green ([When the slow tier runs](#ci-tiers)); on a PR only with the `full-ci` label; by hand, always | No |
| Flake hunt | `.github/workflows/flake-hunt.yml`, nightly, even when `main` has not moved (it boots unseeded, so the same commit can show a new flake) | The fast tier's browser specs three times each, against main, on twelve runners three at a time, the workflow's whole share ([Runners](#ci-tiers)); each test that fails is filed on its own `Flaky:` issue, and the runs that pass refresh the fast tier's timings ([Flakes](#flakes)) | No |
| Speed budgets | `.github/workflows/flake-hunt.yml`, nightly, after the hunt and what it files | Every spec file that records a budget, each test once (`@slow` ones too), against main, with `AURACLE_PERF=1` on the reference profile (`AURACLE_PROFILE=air`, [ADR-025](../decisions/025-every-interaction-answers-at-once.md): a render as long as on the reference machine, `?farm=2`, the page throttled in Chromium by the same rate up to the profile's cap, `pageRateMax`), in Chromium and in Firefox (each a project of its name, Firefox with PulseAudio started for it), every test given its verdict: eight runners for Chromium and five for Firefox, three at a time, each dealt about 28 minutes of its browser's tests by the job's own timings (each test's last time in each browser), so each ends about ten minutes inside its 40-minute cut and the job takes about two and three quarter hours (figures from the nights on the 1,100 ms profile, before #509 lowered the estimate: each test is shorter on the new one, and on 2026-11-01, its first night, each runner took 11 to 19 minutes with its setup and the job about 70 minutes; as the job's timings refresh, each runner's share follows). Each budget names the profile beside its figure, and one over its limit comments on *Speed budgets over their limit* with a table of each (its figure and limit, the browser, the rates its boot ran at on the profile, the CPU it ran on, the test) and each test that failed on something else. Beside them, on a runner of its own, the audio thread's budget: `live_cost.mjs --sweep-only --gate` times every preset's live voices in node at four voices and at eight (A, and B holding the same preset, a proxy for an offer bred from it) against ADR-025's half a quantum divided by the runner's rate on the profile (its calibration render, in node, against the reference's time, `referenceMs`, an estimate until the Air measures it: [The reference profile](#rules)), and the run's summary names each preset over the limit with the issue it waits on (#320); a budget, red only when it could not measure ([Rules](#rules)) | No |
| Mutants | `.github/workflows/mutants.yml`, *Mutants*, on a PR; `.github/workflows/mutants-weekly.yml`, *Mutants weekly*, weekly and by hand | On every PR, the mutants in the changed code (`make mutants DIFF=1`'s; none when no Rust changed) on one runner for at most 25 minutes, red when one survived; weekly and by hand, one part of the workspace (four shards, two runners at a time; a fifteen-week cycle aims to cover it all), or by hand every shard of the crates named, a survivor on `main` filing *Mutants that survive* ([Mutants](#mutants)) | Yes, on a PR. Mergify's queue conditions require its `Mutants in the changed code` (`.mergify.yml`, #181), so a PR enters the queue only once it is green: red on a survivor in the changed code or a broken run, never on time alone. Not the ruleset, and not the queue's merge conditions (on the draft PR it passes at once). *Mutants weekly* gates nothing |
| Codecov | Steps in `ci.yml`'s Coverage, Web and Worker protocol jobs (`.github/actions/codecov`), set up by `codecov.yml`; on `main`, when it reuses the queue's verdict, a job of its own (*Codecov from the queue's run*) that nothing waits for | Uploads three lcovs, one flag each (`rust`, `web`, `worker`), from a PR's own run and from `main`, not from the queue's run. Codecov comments on a PR whose run uploaded one, condensed, and keeps the trend on `main` ([Coverage](#coverage)) | No: its statuses are informational, an upload never fails a job, and the gate is `scripts/coverage_gate.py` |

**The two lanes.** One workflow, and its *What changed* job picks the lane. A PR's paths are classified by `scripts/changes.py`, which `make check-changed` runs on a workstation too, so the two agree on what a change reaches:

| Change | A PR's own run (the fast lane) |
| --- | --- |
| Docs, the site, `.claude/` or an `AGENTS.md` | Web, the engine (restored), Site |
| Spec files only | Web, the engine, Site, and those specs three times each (*Burn-in*, up to three runners sized by `main`'s times, as many as fit); the rest once each (one runner per file, up to four); more than twenty, Browser smoke instead |
| The specs' lint (`eslint.config.mjs`, `eslint-suppressions.json`, its tests) | Web, the engine, Site; beside spec files, those specs as above. No browser reads the lint |
| `main.js`, `worker.js`, `index.html`, `style.css` | Web, the engine, Site, then Browser smoke; Worker protocol; no other spec |
| An app module `changed.mjs` maps (`patch.js`, `perform.js`, `faces.js` …) | Web, the engine, Site, then Browser smoke, Worker protocol, and that module's specs on up to four runners |
| A helper every view is made with (`dom.js`, `ink.js`, `num.js`: `changed.mjs`'s `APP_HELPERS`) | The same, with each view's sample and `boot_modules.spec.js` for its specs |
| A test helper (`fixtures.js`, `shell.js`), the Playwright config, the lockfile | Web, the engine, Site, then Browser smoke; the specs a helper reaches when they are twenty files or fewer |
| A crate, `Cargo.*`, `rust-toolchain.toml`, the `Makefile` | Lint, Coverage, the Doctests, Web, the engine (built), Site, then Browser smoke; Worker protocol |
| The coverage gate's scripts, `scripts/setup.sh`, nextest's config (`.config/nextest.toml`) | Lint, Coverage, the Doctests, Web, the engine, Site. Not Worker protocol: the engine isn't built from them |
| A file outside `crates/` that the crates' Rust reads (`RUST_READS` in `scripts/changes.py`: `apps/web/words.js`, the presets' wirings and faces, two fixtures in `apps/web/tests/fixtures/`, `www/brand/sound.json`) | Lint, Coverage and the Doctests, beside what its own place reaches (an app module's row, or the site's) |
| The worker-protocol tests (`tests/worker/`) | The engine (restored), Worker protocol |
| Another script (`scripts/*.py`: the changelog's assembler, the PR checks, and their tests; anything in `scripts/ops/`: the operator's scripts and the workflows' check) | Web, whose `dev-check` runs the scripts' tests |
| A changelog entry (`changelog.d/`) | Nothing more: *What changed* checks the entries and the voice on every run, and the site doesn't read them |
| A workflow or an action (`.github/`), or the classifier (`scripts/changes.py`) | The full gate, as the queue runs it |

- **The fast lane** narrows by the paths the PR changed. Its browser specs
  are the ones `tests/web/changed.mjs` picks: a changed spec, the specs that
  require a changed helper (or data a helper requires, such as the reference
  profile's `profiles.json`), the specs named for a changed app module, one
  runner per file up to four, dealt by time. A change that reaches every
  level (`main.js`, `worker.js`, the engine) picks none, and gets the smoke
  only (with Worker protocol, which is the fast lane's real check of
  `worker.js`); so does a change that reaches more than twenty spec files (a
  helper nearly every spec requires, or that many specs changed at once). A
  green fast lane, with the PR checks and the *Mutants* job green beside it,
  puts the PR in the queue. It is not the gate: a `main.js` change has run
  two specs in CI when it enters the queue, and its own.
- **The burn-in** (*Burn-in*, #456): the spec files the PR adds or edits
  (`changed.mjs --touched`) run three times each, beside the rest of the
  fast lane, and not also once in its *Browser* job. Its runners are sized
  by `main`'s times, not by count (`tests/web/burnin.mjs`, from the cache
  the *Browser* job deals by): each test Playwright lists in the files as
  the PR has them, at its time on `main`, or at the median test's for one
  `main` has never run. If they can't be listed, *What changed* warns and
  counts the tests in the source, which can be far off. A runner is planned
  about six minutes, and there are up to three, with as many of the files as
  fit seven minutes a runner, repeats included: a new spec first, then the
  lightest. The rest run once in the *Browser* job, and the run's summary
  lists them *Not burned in*, owed `make browser-changed REPEAT=3` on a
  workstation; more than twenty edited files get none, and the selection's
  own rule applies (more than twenty reached files run Browser smoke
  instead).
  A runner stopped for time (*One report*, below) once every test it was
  dealt has passed, with none failed or hung, is green: the run warns, and its
  summary lists the tests *Not run every time* with how often each passed,
  their files owed the same as those *Not burned in*
  (`shard.mjs --repeats-may-be-cut`). How slow a runner is says nothing
  about the PR
  ([ADR-022](../decisions/022-a-slow-runner-makes-a-test-slower-never-wrong.md)),
  and a test that is both new and slow has no time to be planned by. A test
  that failed is red whenever it failed. So is the test the stop caught, if
  its page had thrown an uncaught error by then (one thrown on purpose
  included), or if it hung: it had gone on for more than three times its own
  slowest pass on that runner, and for more than 30 s. Short of that the
  summary says how long it had run and what it had passed in. A runner
  stopped before every test had passed once is red too, and says that time
  ran out; a test that skipped itself has not passed, and one that only ever
  does is not waited for. Playwright runs
  every test once before any a second time, so a stop costs repeats first;
  `shard.test.mjs` holds that. (A spec with worker options of its own,
  `launchOptions` say, would run all its passes before or after the others',
  and a stop could then leave tests that never ran: red. None has any.)
  It is in the required `CI`, so a new spec that fails one
  run in three keeps its own PR out of the queue, where it would turn a
  batch red and hold up the PRs beside it. The queue's run and `main`'s have
  no burn-in.
- **On the builder's machine, when a change's reach is worth seeing before
  the queue** (a `main.js` change across views), `make browser-changed` runs
  the same selection and follows the views too (`changed.mjs --views`):
  for `main.js`, the specs of each view (PERFORM, PATCH, EVOLVE, TASTE, the
  bank, the shell) its changed lines are drawn in, told by their section
  headings, and each view's sample for a section no view names; for
  `worker.js` and the engine, each view's sample (a spec or three per view,
  end to end), `boot_agrees.spec.js` and `reference_profile.spec.js`; for
  the page, the samples. `REPEAT=3` runs the spec files the branch adds
  or edits three times each, and the rest once, as the PR's *Burn-in* will;
  neither is owed before a push (#456). It runs on the release engine (`make wasm`, or `make pkg-reuse` in a worktree that changed no
  Rust; a `make wasm-dev` build, or one a build left unfinished, is
  refused).
- **The full gate** is the merge queue's run: CI on the draft PR Mergify
  opens for a batch of up to three PRs (a release PR alone), from a branch
  under `mergify/merge-queue/`. Everything runs, on the tree that
  lands, but the browser tier and Coverage where those files already passed
  them (*What passed on the same files is not run again*, below). There is no Browser smoke job there, since the browser tier runs its
  two specs itself. The `Full gate` job is the check the queue merges on:
  beside `CI`, it waits for the same jobs and is green when they passed, and
  Mergify waits for `CI` there as well, since `main`'s ruleset requires it.
  It is a check of its own because Mergify merges a one-step queue's PRs
  without a draft PR when they are on `main`'s tip.
- **A queue run waits for at most three runners in a row** (#580): *What
  changed*, which restores or builds the engine in its last steps; then the
  jobs that test (the browser runners, Coverage, Site, Worker protocol,
  Lint, Web, the Doctests), all at once; then `CI` and `Full gate`, side by
  side, `CI` merging the browser runners' reports in a step of its own.
  Every job waits for a runner, and on an account whose other repositories
  hold most of its 20, a wait can be many minutes: on 2026-11-01 four
  batches left the queue on its 45-minute `checks_timeout` with nothing red,
  each run still waiting for runners. Until #580 the browser path held five
  waits in a row (*What changed*, the engine's job, the browser runners, the
  *Browser report* and `CI`, then `Full gate`) and Coverage's six (its
  build, three runners and its report between *What changed* and `CI`). On
  the sixteen queue runs that took over twenty minutes, from the queue's
  first on 30 October to 15:00 UTC on 1 November, the waits the chain no
  longer has were a median of 3.0 minutes for the engine's job, 1.0 for the
  *Browser report*, 4.9 and 3.6 for Coverage's build and report, and 0.6
  for `Full gate` after `CI`.
- **The queue's runs share one concurrency group** (`ci-merge-queue`,
  cancelling the run in progress). The queue checks one batch at a time, so
  a new queue run means the draft PR before it was closed (its batch was
  reset: a PR in it was pushed or dequeued, or something merged from outside
  the queue; or it went red), and its run stops then, rather than holding
  its runners beside the new one's. A PR's runs and `main`'s keep their
  groups.
  - A cancelled run holds the group until the jobs it still runs end, and
    the next run waits. So `CI` and `Full gate` don't run in a run
    cancelled before every job they read had ended: a reset batch's run
    ends when it is cancelled. (Until #580 `CI` ran there too, runner wait
    and all, and the next run waited for it. On a PR, run 41217848348's
    first job was created 93 seconds after the run, the second the run it
    replaced ended: that run was cancelled 29 seconds after this one was
    created, and its `CI`, created then, waited 51 seconds for a runner and
    ran for 13.)
  - A red batch's tests have all ended when the next batch's run cancels
    it, so its `CI` runs to its end: the merged browser report, the budgets
    and the records are kept. The next batch's run starts once it has.
    `CI` and `Full gate` are queued for runners at the same moment, and in
    the four red queue runs to 1 November with a batch behind them, Mergify
    opened the next draft PR 15 to 90 seconds after the first red check, so
    that wait is usually what is left of the report's half minute, if
    anything; longer only when `CI` waits for a runner longer than `Full
    gate` did. The records and the report carry on through a cancel that
    comes while they run: they are `always()` steps, and the report's
    action is called with `through-cancel`. Without it the action's own
    steps would stop at the cancel whatever the step that calls it says: a
    composite action's steps are judged by the action's status, which the
    cancel sets to cancelled.
  - A job cut off by its own limit reads as cancelled, like one the run's
    cancel stopped, and nothing in `needs` tells the two apart. So a red
    batch with such a job loses what `CI` keeps once the next batch's run
    cancels it: `CI` is skipped, or cancelled if it had started, and with it
    the records, the reuse table and the merged report (the runners' blob
    reports stay; *One report*, below). Running `CI` for it would run it in
    every reset batch's run too. In a run that was not cancelled `CI` reads
    the job as red, as before. Coverage's tests stop a hung test at ten
    minutes (nextest's `ci` profile), and the browser runners and Browser
    smoke end themselves before their limits, so what is left is a hang in a
    compile, a download, a doctest, the node tests or the site's build. No
    job reached its limit in the 300 runs from 6 October to 1 November.
- A push to `main` and a run by hand are the full gate too.

**How long.** The fast tier's browser tests are about 150 minutes
of test time in one worker (895 tests on 2026-12-25, each a fresh boot), so
they set the full gate's length: about fourteen minutes, *What changed* with
the engine and the runners planned at 9.5 minutes at most (the hosted
runners differ in speed by about two times, and each shard's log and the
run's summary name its CPU). Coverage takes about seven, on one runner
([Coverage](#coverage)), and starts with the browser runners; the Doctests
about one, Web about two, Site about one, 20 seconds of it the code sent without
its comments and its boot (#763). So a PR's fast lane is about five minutes for docs,
and up to about ten when Rust changed (Coverage sets the length), an app
module's specs run (`patch.js` reaches about 23 test-minutes, on four
runners) or specs are burned in (*Burn-in*'s runners are planned at about
six minutes each, seven at most, by `tests/web/burnin.mjs`).

**Where the time goes.** `tests/web/split.mjs`, a reporter, splits each
test's time into its setup, its boots (a navigation to the veil lifting),
its waits for the whole pool, its own work and its teardown, on a run here or
over a CI run's blob reports. On the full gate of run 37554756597 (307
tests, 84.1 test-minutes) the boots were 29.5% (a median of 4.7 s each),
setup and teardown 0.5%, and waiting for the pool to fill after the veil
13.8 minutes in 43 tests
([`docs/notes/spec-time-2026-10.md`](../notes/spec-time-2026-10.md)).

**Dealt by time.** Playwright's `--shard=k/N` cuts the list into runs of
equal count, which left one of five runners with twice another's work.
`tests/web/shard.mjs` weighs each test by its time on main's last run and
deals the longest first, each to the emptiest runner, so the runners finish
together. How many there are is by the same times (`shard.mjs size`, which
*What changed* asks): as many as keep each under nine and a half planned
minutes, from twelve to twenty, sixteen on 2026-12-25. The run warns when
twenty are too few. The deal is a partition only if every runner reads the same
timings, so *What changed* reads them once per run (from the Actions cache)
and uploads them as an artifact every runner downloads, a re-run's included;
each runner prints the plan's hash, the same on every runner of a run. A
test with no time yet weighs the median; with no timings the split is by
count. `node shard.mjs plan --shards 16 -- --grep-invert "@slow|@quarantine"`
in `tests/web` prints a split without running it.

**One report.** Each runner keeps a blob report, uploaded whatever its
end, a failed or cancelled job's included; a step of the `CI` job merges a
run's into one HTML report, every test with the traces of what failed,
uploaded when a runner failed and linked from the run's summary
(`npx playwright show-report <dir>` opens it). The summary also lists every
speed budget a test recorded over its limit (`shard.mjs budgets`), which the
gate records and never fails on. In the merge queue's run and on main it
also folds the run's times into the timings the next run deals by, each
test's time from its runs that passed (*The timings come from the queue's
run*, below). The step reports on `CI`'s answer and is not part of it: it
carries on past an error (npm's registry slow, a download failed), inside
five minutes of its own, and it runs to its end in a red batch's run that
the next batch's cancelled, but for a batch with a job cut off by its own
limit (*The queue's runs share one concurrency group*, above). A run with
no merged report (the step ran out of time, or never ran) still has each
runner's blob report, the `blob-fast-*` artifacts, kept two days:
`gh run download <run> -p 'blob-fast-*' -D <dir>`, their zips copied into
one directory, then `npx playwright merge-reports --reporter html <that
directory>` in `tests/web`. A runner that would
outlast its job ends first: Playwright's global timeout
(`AURACLE_GLOBAL_TIMEOUT_MIN`) sits five minutes under the job's limit, and
a minute before it `shard.mjs` interrupts the run, so the test that was
running is reported as interrupted, with its trace. Such a run is red, but
for a burn-in's that had only repeats left (*The burn-in*, above).

**In Playwright's image.** Every job that runs a browser (the fast tier's
runners, Browser smoke, the *Slow suite*'s, the flake hunt's and the speed
budgets' runners) runs in `mcr.microsoft.com/playwright:v<version>-noble`, with
`--ipc=host --init`. It has Chromium and its system libraries, so no job
installs them: they were apt packages fetched from Ubuntu's mirror on every
run, and a slow mirror twice took a shard past its job limit (#162). The
version is the `@playwright/test` that `tests/web/package-lock.json` locks,
read once per run (ci.yml's *What changed*, the other workflows' engine
job), so a bump of it moves the image in the
same PR and the image's browser is always the one that Playwright looks for.
Its `npm ci`, the one network step left in the setup, is cut at three
minutes with a message naming the registry; the image's pull, which
happens before any step, is bounded by the job's limit.

**A stalled checkout starts again.** Git waits forever on a connection gone
quiet: on 2026-12-26 one fetch took nine minutes in place of about five
seconds, its job ran out of time with no test failed, and the merge queue put
the PR out. Every workflow that checks out the code sets
`GIT_HTTP_LOW_SPEED_LIMIT` and `GIT_HTTP_LOW_SPEED_TIME`, so git gives up
after 30 seconds under 1,000 bytes a second and `actions/checkout`, which tries
a fetch three times, runs it again (`scripts/test_ci_fetch.py`, in
`make dev-check`).
`.github/actions/playwright` says why the image and why those options.

**On main, what the queue already passed is not run again.** A push to main
is a squash merge by the merge queue
([ADR-023](../decisions/023-the-gate-runs-in-the-queue.md)), which merges
each PR of a batch on its own once the batch's full gate is green. After the
batch's last merge, main's files are exactly the files that run tested (a
pull_request run tests the draft PR merged into main). The queue's run
leaves a record (its `CI` job writes the artifact `verified-tree-<git
tree>`, kept 14 days) of the jobs that passed on those files, and main's
*What changed* job reads it: Lint, Web, the Doctests, Coverage, Worker
protocol and the browser tier are skipped there when the record says they
passed, and the
run's summary says so, with a link. Only a queue run's record of the tree
counts: a PR's fast lane runs part of the gate and leaves none. Everything
runs on main when no record matches (a merge by hand, outside the queue), on
a manual run, and for a PR from a fork. The Site job always runs on main: its
build is what deploys. The *Slow suite* and the nightly flake hunt reuse no
record of the queue's: the *Slow suite* runs in full on a push that changes
what its tests cover, and runs nothing on one that doesn't
([When the slow tier runs](#ci-tiers)).

**What passed on the same files is not run again (#581).** Of 44 queue runs
(30 October to 1 November), 24 tested a tree byte-identical to the PR's last
green fast lane (the same head on the same `main`), and in 39 the Rust's
inputs were those of a run that had passed it: the queue ran those jobs
again on the same files. So
`CI`, in a PR's own run and in the queue's, keeps a record of each class of
job that passed in full: `rust` (Lint, the Doctests and Coverage), `browser`
(the whole tier, all its runners, never a fast lane's few specs),
`worker`, `web`, `site`, and `tree` (all of them). Each is an artifact,
`ci-record-<class>-<key>`, kept 14 days, its key a hash of the files the
class reads (`python3 scripts/changes.py keys`): their git blob ids in the
commit under test and, where a gate reads the `main` it was merged onto
(Coverage's floors and changed lines, the specs' lint's suppressions), there
too, beside CI's own files and `rust-toolchain.toml` in every key. The
queue's *What changed* looks up a record for each class of its own inputs,
from this repository's runs of `ci.yml` only. The two long classes are then
not run again: the browser tier, and Coverage out of `rust`. The others
always run: they go side by side and took from 27 seconds (Site) to 108
(Web) in #686's batch, where the two long classes took 7 to 9 minutes. Lint
is among them because it says which compiler ran. `CI`'s summary sets each record against what its
jobs did there (`reused`, or their answer), and keeps the table as the
artifact `reuse-dry-run`, a red batch's included (its `CI` runs to its end
when the next batch's run cancels it).

Before skipping turned on, eleven batches (23 and 24 December 2026) looked
the records up and ran everything anyway. `rust` had a record ten times and
the browser tier three, and every time the jobs passed again. One of the
three was the docs-only #686, which ran all twelve browser runners. What
reuse gives up is a second sample of a flake; the nightly *Flake hunt* runs
the tier three times over. A reused class writes no new record, so it runs
again once the first has expired. What main then reads says a reused class
passed, and which run holds Coverage's report. A record that cannot be read
is no reuse, never a red run (`scripts/test_ci_reuse.py`).

**Latest only.** A batch lands as two or three merges seconds apart, and
only the last one's files are the files the queue tested. So main keeps its
latest run only (`queue: single`): a run in progress is not cancelled, the
newest waiting run replaces any older one, and a run whose commit main has
already moved past runs nothing and says so in its summary, its `CI` green
with every job skipped. The newest push's run covers it. A run that reads
main's tip before the batch's next merge has landed finds nothing newer, and
runs in full. The *Slow suite* on main does the same, and then also runs
nothing for a push that changes nothing its tests cover.

**The site deploys from CI.** On main, the Site job keeps the site it built,
checked and booted, and the *Deploy to Pages* job publishes it once `CI` is green;
a red run deploys nothing and the last green build stays live. Lint, the
Doctests and Coverage are reused only while `rust-toolchain.toml` still
pins the release they ran on (the record keeps `rustc --version`). After a
batch that changed `rust-toolchain.toml` or `Cargo.lock`, Lint and Coverage
run on main anyway: their caches are saved from main only, under a key that
holds the compiler's release and the lockfile, so reused they would never be
saved for a new compiler or a bumped dependency.

**The timings come from the queue's run, and from the nightly hunt.** Main
no longer runs the browser tier when it reuses the queue's verdict, so the
queue run's `CI` job folds its times into main's timings (when it ran the
tier itself) and keeps the file as an artifact, and main's *What changed* job saves it to the cache
the next run deals from (a cache saved by a pull_request run is restored by
that PR's runs only). The nightly *Flake hunt* runs the whole tier on main
three times, and its report folds in each test's median of the runs that
passed, so the timings stay current when main's pushes skip the tier
(reused, or superseded by a newer push). A test that never passed keeps the
time it had. Its *Speed budgets* keep timings of their own (`perf`, in the
same cache): each test's time in each browser on the reference profile
(`shard.mjs timings --by-project`), a run that failed counted too, since a
test over a budget fails having run to its end, folded on main each night.
On the 1,100 ms profile (until #509) a test took about seven times its gate
time in Chromium and three and a half in Firefox, so the gate's timings
dealt three runners a browser that were each cut at 40 minutes
(2026-10-31, #508); on today's lower estimate the ratios are smaller, and
the job's own timings follow them night by night. A first night with none is
seeded from the fast and slow tiers' times, which misweigh some tests badly
(one took 49 s on the gate and 7.2 minutes in Firefox), so it may still cut
a Chromium runner. A test a cut stopped, which has no time in its browser,
then weighs its time in the other, or its gate time, scaled by the median
ratio of the two on the tests both timed (Chromium about 1.7 times Firefox),
not the median test, so the next night's deal does not cut it again.

**The workflows themselves.** Each workflow's token is read-only unless a
job needs more (filing an issue, deploying Pages, a release's branch, PR,
tag and GitHub Release). Every job runs on
`ubuntu-24.04`, not `ubuntu-latest`, so a new runner image arrives in a PR of
its own, and every Rust job builds with the compiler `rust-toolchain.toml`
pins (`rustup toolchain install`), as `make` does locally, so a new Rust
release does too. Every action is pinned to
a commit SHA with its version in a comment; Dependabot
(`.github/dependabot.yml`) opens one grouped PR a week for the actions and
one for `tests/web`'s npm packages (whose `@playwright/test` is also the
tag of the browser jobs' image, so its bump is one PR).

**When the slow tier runs.** On `main`, in full: the newest push that
changes what the slow tests cover (its run covers the pushes before it;
[Latest only](#ci-tiers)) or that took a waiting nightly run's place, and
nightly ([What `main` skips](#ci-tiers), below). A failure there opens an
issue titled *Slow suite failing on main*, or comments on the open one. A quarantined test's failure is not one: it is
said on that test's own issue, and the run stays green, so the issue means a
new regression, or a quarantined test whose issue was closed
([Flakes](#flakes)). On demand from the Actions tab, always. On a PR, only
when the PR carries the `full-ci` label: adding it starts a run, and every
push to the labelled PR runs it again; a PR without it runs nothing there.
Add it to a PR that changes what the slow tests cover, the paths the
workflow used to run a PR for: any crate, `Cargo.toml` or `Cargo.lock`,
`rust-toolchain.toml`, the `Makefile`, `.config/nextest.toml`, `slow-suite.yml`
or `.github/actions/`;
`apps/web/`'s `worker.js`, `farm.js`, `perform.js`, `patch.js`,
`live-audio.js`, `audio-in.js`, `explain.js`, `faces.js` or `vessel.js`;
`tests/web/`'s `fixtures.js`, `playwright.config.js`, `package.json` or
`package-lock.json`; or a spec file that holds an `@slow` or `@quarantine`
test. Also a `main.js` change that reaches EVOLVE's generations or PERFORM's
offers. Otherwise the push to `main` is where a slow test catches it.

**What `main` skips** (#582). Work off the gate runs beside the merge
queue's batches, and each runner it holds is one a batch can wait for, so a
run that would only repeat an answer runs nothing (its *Asked for* job
alone, for a few seconds) and says why in its summary, with the run whose
answer stands:

- **A push to `main` that changes nothing the slow tests cover** since the
  newest commit a run of the *Slow suite* on `main` tested green. What they
  cover is read through `scripts/changes.py`'s classes: `rust` (the crates
  and how they build and test), `reach` (what the browser reads: the app,
  its specs and what runs them) and `full` (a workflow, an action or the
  classifier), which between them hold every path the list above names,
  and more (any module of the app, any spec). A docs, site or Claude Code
  push so leaves the next batch its runners, where its run would start just
  as that batch does. The base is that commit, not the push's parent, so a
  superseded push's changes are counted by the next run that runs. But
  on `main` only the newest waiting run is kept, so a push that lands
  while the nightly run waits cancels it; that push's run then tests
  `main` in the night's place, whatever the push changed, and so does each
  push after it until a run on `main` has tested green since that night.
  Without it, a docs push could cancel the night and skip, and `main`
  would move with no slow test run on it that night (the nightly run of
  Oct 6, #325, was cancelled so, with no job run). Over Oct 18 to Nov 1,
  3 of the 33 pushes whose run tested anything would have skipped (about
  130 runner-minutes); no nightly run was cancelled in those days.
- **A nightly run of the *Slow suite* or of *Search health* when `main`'s
  head is the commit** the newest run of it on `main` that tested anything
  tested green, whatever that run was: a night's, a push's (the *Slow
  suite*'s, in full or in a cancelled night's place) or one by hand, a
  `cold` one too (not *Search health*'s by hand, which measures the seeds
  it was asked for, and the API does not say which). Both are seeded,
  so the same commit gives the same answer whatever started the run that
  gave it. A red run is that answer too, and the night runs again; a run
  that skipped, a night's or a push's, tested nothing and is looked past,
  so a night after a push that skipped stands on an older commit, and
  runs. Over Oct 18 to 29, when `main` did not move, each would have run
  on none of the 12 nights, since both had tested that commit green on
  Oct 17 (about 2,100 runner-minutes saved between them). On Oct 30 and
  31 and Nov 1, when it moved, a push's run of the *Slow suite* had tested
  the new head green one to two hours before each night, so its nightly
  run would have skipped those three too (about 134 runner-minutes more);
  *Search health*, which no push runs, ran on them.
- **Never the *Flake hunt*:** it boots unseeded, so the same commit can show
  a new flake.

A run by hand always runs. Anything that keeps the *Asked for* job from
deciding (the checkout, the API, an answer it can't read, the time) is a
run, never a skip and never red (`scripts/ci_skip.py`; the *Off-gate skips*
gate above).

**Runners.** The account runs at most 40 jobs at once (GitHub Pro's; 36 ran
side by side on 2026-12-24).
- **The queue's run** at its widest holds 22 (26 with the most browser
  runners it may take), for its first minute or two: sixteen browser runners, Coverage, Site, Worker protocol, Lint, Web and the
  Doctests. Then 17, the browser runners and Coverage, until they end. One
  batch is tested at a time.
- **A PR's fast lane** holds at most thirteen: four browser runners and
  three *Burn-in* runners, Coverage, Site (then Browser smoke, which waits
  for Site and takes its place), Worker protocol, and Lint, Web and the
  Doctests while they last. Only a PR that changes Rust, an app module with
  specs of its own, and specs of its own reaches that. A docs PR holds two
  (Web and Site, once *What changed* has restored the engine), an app PR
  without Rust six or seven, a Rust PR six.
- **The *Slow suite*** holds at most four (`max-parallel`: one Rust leg and
  three browser runners; the quarantined tests' runner starts once all six
  browser runners are done), on `main`, latest only, and only for a push
  that changes what its tests cover (one runner for a few seconds
  otherwise).
- **After a merge**, main's `CI` reuses the queue's verdict and runs Site
  for the deploy (*What changed* restores its engine), and beside it the
  upload of the queue run's coverage to Codecov ([Coverage](#coverage)):
  two.
- ***Mutants*** ([Mutants](#mutants)) holds one runner a PR for up to forty
  minutes (the job's limit; the run inside stops at 25), well after a crate
  PR's fast lane is done, and for about a minute on a PR that changes no
  Rust. A PR enters the queue only once it ends. *Mutants weekly* holds two
  on Saturdays, for about eleven hours from 09:17 UTC.

So the queue's run, the *Slow suite* that a merge starts beside it and
main's own `CI` are 28 together, and one branch tested before its PR
(`scripts/ops/check_branch.sh`, a full gate's 22 at its widest) makes them
50 for the first minute or two, 40 after: a few jobs wait until others end.
On 2026-12-24 a browser runner waited 0.1 minutes in the median, 5.5 at the
90th percentile and 17.2 at most, with up to two branches tested at once.
At night the *Flake hunt* workflow
holds at most three for about four hours (#582): GitHub starts
its cron (05:41 UTC) 4 to 6.5 hours late, from about 09:45 to 12:00 UTC,
when PRs are being queued, so its jobs run in stages one after another:
the hunt's twelve runners three at a time, its report and filing, the
*Speed budgets*' thirteen three at a time, then their report beside
*Touch in WebKit* and the audio thread's budget. Beside its first hour, on a night `main` moved,
*Search health*'s three long jobs: six in all, where it was ten.

**The Rust legs.** Each of the *Slow suite*'s two Rust legs builds the tests
in one step (`make test-build`, 10 minutes) and runs its target in the next
(22 minutes), inside a job limit of 35: the two limits, and three minutes for
the checkout, the toolchain, the cache and nextest. The split buys three
things. The step that runs out of time is the one that fails, so the job's
record says whether the build or the tests were slow. The build, which has no
reason to crawl, is ended at its own limit. And the two steps' times in the
job's record are a build's and a run's, apart, which a cold run needs.

It does not protect against a lost runner, which is what PR #344's search
floor leg was (run 37586801423, job 112678728066). Its record reads as a
runner that took the job and reported nothing: no step at all, not even the
setup, a log that is gone, and an end 35 minutes after it began, five past
its 30-minute limit. A job cut off at its own limit on a live runner keeps its
steps and its log (a *Search health* job cut at its two hours kept all nine
steps), so this was not a slow build or a hung test, which would have left
them. The run's other leg, which started 35 minutes later, restored `main`'s
cache by an exact match, built in 1 min 29 s and passed its nine tests, so
the PR's run did restore the cache. Neither a step's limit nor the leg's
summary line (below) reaches a lost runner: only the job's limit ends it, and
until then it holds its leg, and the other behind it (`max-parallel: 1`). The
job's 35 minutes are sized against the two steps, not against any run seen (a
warm leg takes 3 to 4 minutes; a cold build is a few minutes, so the build's
10 is about double it), and the price of that headroom is 35 minutes of a
lost runner, where it was 30: the limits are kept tight so that cost stays
near what it was.

nextest ends a hung test before the run step does, at ten minutes (the `ci`
profile) and the search floor at twenty (`.config/nextest.toml`), and its
report names the test. One hung test is named well inside the step. Tests
that take most of the pool run one after another, so if several of them hang
(`named_controls_move_the_sound_they_name`,
`closed_loop_learns_synthetic_taste` and `closed_loop_learns_motion_rate`, on
four cores), the third's ten minutes end after the step's 22, and the log
still names the first two. 22 minutes is the backstop above the longest, two
past the search floor's twenty, so nextest's report comes first.

With the cache, a leg's build is the workspace's own crates, which the cache
leaves out: 90 and 110 s in `main`'s run of Oct 31, then the search floor in
101 s and the other nine tests in 125 s. A cold build adds the dependencies:
69 of a cold test build's 285 CPU seconds, so a third more than the crates
alone ([the build notes](../notes/rust-build-2026-10/README.md)). From
nothing it took 4 min 43 s on a shared four-core workstation. No runner has
been timed cold yet: run the workflow by hand (Actions → Slow suite → Run
workflow) with *cold* ticked, which skips the Rust cache's restore and its
save, and the two steps' times are the answer.

The cache is `test`, which `ci.yml`'s *Doctests* job restores too. `main`
saves it from one leg (*the rest*), only when that leg passed and its key was
new, and a PR restores `main`'s and saves nothing. A run restores nothing
when no cache has its key's prefix and Rust-environment hash (the lockfile's
hash comes last, so a `Cargo.lock` edit still restores the older cache). The
hash covers the toolchains on the runner, the pinned one and the image's
own, and the values of `RUSTFLAGS`, `CARGO_INCREMENTAL`, `CARGO_NET_RETRY`
and `CARGO_TERM_COLOR`: a new runner image with a new Rust, a toolchain bump
or an edit to one of those starts every run cold, until a run on `main` has
passed the leg and saved the new key. A run the `scope` job skips saves
none: a push superseded or one that changes nothing the slow tests cover,
and a night at a commit a run has already tested green ([What `main`
skips](#ci-tiers)). So after a new runner image with a new Rust,
`ci.yml`'s *Doctests* job and a `full-ci` PR's legs start cold until a run
that tests saves the new key: a push that changes Rust or the app, or a
nightly run at a commit no run has tested green. Each leg's run summary says which cache it had, so a run that finds
no exact match says so on its page.

**What is slow.** Rust: the tests that took over a minute on a runner, and one
of about 10 s that only repeats at length what fast tests hold, named in the
`Makefile` as `SEARCH_FLOOR` (`refinement_improves_pool`, about 100 s in
`main`'s run of Oct 31, 330 s when it was named; a runner of its own) and
`SLOW_TESTS`. Browser: a test
over about 40 s on CI is tagged `@slow` in its declaration
(`tests/web/AGENTS.md` says how); `npx playwright test --list --grep @slow`
lists them. The tag and the `Makefile` are the lists; this page does not
repeat them, so they cannot disagree.

**Exactly one tier each.** The fast tier is defined as the complement of the
slow one: `not (SEARCH_FLOOR | SLOW_TESTS)` for nextest, `--grep-invert
"@slow|@quarantine"` for Playwright. A new test is fast until someone names
or tags it; a renamed slow Rust test falls into the fast tier rather than out
of both; a slow list that matches nothing fails its leg (`--no-tests=fail`).
`make test` and `make check` still run every Rust test locally.

## Coverage

The fast tier's Rust tests, instrumented by
[cargo-llvm-cov](https://github.com/taiki-e/cargo-llvm-cov) with the pinned
compiler's `llvm-tools`. What the gate holds, how to read it and what is
measured are the crates' rules, in
[`crates/AGENTS.md` § Coverage](../../crates/AGENTS.md#coverage).

**In CI**, in a PR's fast lane when it changes Rust, in the merge queue's
run, and on `main` unless the queue's run passed them on the same files,
inside the required `CI` check: one job, *Coverage*, which runs what
`make coverage` runs, in two steps. It is the Rust tests' gate as well: a
failing test fails it, and there is no uninstrumented run beside it.
`make test-fast-tier` runs the same tier uninstrumented, locally.

1. `make coverage-run` builds the instrumented tests and runs them, keeping
   their profiles.
2. `make coverage-report` reads the profiles: each crate against its floor,
   the floors against their copy at the merge base, and the changed lines.
   The run's summary has the table and every uncovered changed line,
   linked; the HTML report is the `coverage-report` artifact.

Until #580 these were five jobs: a build into a nextest archive, three
runners that each ran a slice of it, and a report that read their profiles.
Each waited for a runner of its own, one after another, and on a busy
account the waits, not the tests, set the merge queue's length (*A queue run
waits for at most three runners in a row*, above).

**How long.** About seven minutes on one runner. On the merge queue's 45
runs to 1 November (its first was on 30 October), the old build job's setup
took 0.4 minutes and its build 1.8 (medians), and the three slices' tests
4.4 between them (3.6 to 5.4): about 7.1 minutes in all (7.6 at the 90th
percentile, 8.2 at most), against 7.4 and 7.8 for the browser tier's
slowest runner, which starts when it does. So the job ends beside it, and
after it in 8 of the 37 runs that ran all twelve, by 0.6 minutes at most. A
figure from the old jobs' steps until a run of the new one measures it.
Instrumented, the tier takes about 1.2 times its plain time (1,257
test-seconds against 1,029, measured on a 16-core Mac on Oct 5). #181's
first measurement, twenty minutes, was cargo-llvm-cov 0.6, which
instrumented every dependency, quiver's DSP loops included; 0.7 and later
instrument the workspace's crates alone, and the Makefile and CI ask for
0.9.1.

**Instead of Test.** The two plain Test runners ran the same tests
uninstrumented, beside Coverage. They are folded in: the tests run once, and
two runners come back ([Runners](#ci-tiers)). The doctests, which nextest
doesn't run, have a *Doctests* job of their own.

**Locally.** `make coverage` (about two minutes on a 16-core Mac) runs the
whole tier, writes `target/llvm-cov/html/index.html`, `lcov.info` and
`summary.json`, and runs the same gate against `origin/main` (`BASE=` for
another). `make coverage-report` runs the gate again without the tests, and
`make coverage-floors` raises the floors to the last run's values.
`make setup` installs cargo-llvm-cov and the `llvm-tools` component.

**Codecov, a view.** The gate is `scripts/coverage_gate.py`, above, and
nothing else. Codecov (`codecov.yml`) shows coverage on a PR and over time
on `main`, and never holds up a merge: its project and patch statuses are
informational, and no upload can fail a job: each calls
`.github/actions/codecov` in a step with `continue-on-error` and a
three-minute limit, which its job's own limit has room for (a job that
reaches its limit is cancelled whatever its steps say). Three lcovs go up,
one flag each:

| Flag | From | Measures |
| --- | --- | --- |
| `rust` | *Coverage*: the lcov the gate reads (`target/llvm-cov/lcov.info`) | The fast tier's Rust tests over `crates/` |
| `web` | *Web*: `make web-check COVERAGE=1` (`target/js-cov/web.lcov`) | What the unit tests in `apps/web/tests/` run of `apps/web` |
| `worker` | *Worker protocol*: `make worker-test COVERAGE=1` (`target/js-cov/worker.lcov`) | What `tests/worker/` runs of `worker.js` and what it loads (`render-store.js`), in its thread |

The two JavaScript lcovs are Node's own coverage (`--experimental-test-coverage`),
with the tests and the generated `pkg/` left out. They count what the Node
tests reach, not what is tested: the browser specs run most of `apps/web`
and are not measured. A line of `perform.js` that only a spec runs reads
as uncovered, and a file no Node test loads (`main.js`) is not in the
report at all. That is why Codecov's annotations on the diff are off.

The uploads go from a PR's own run and from `main`, never from the merge
queue's run, whose draft PR's commit never lands on `main`. `main` usually
reuses the queue's verdict and runs none of the three jobs, so a job of its
own, *Codecov from the queue's run*, uploads the queue run's reports as
`main`'s, measured on the same files (the `coverage-report`, `coverage-web`
and `coverage-worker` artifacts). Neither `CI` nor the deploy waits for it,
so a stalled upload can't hold up either: it holds `main`'s run open for up
to the job's fifteen minutes (a push meanwhile waits, as `main` runs one at
a time), and with `continue-on-error` on the job, a failure there leaves the
run green. Elsewhere each upload is a step in a job already counted under
[Runners](#ci-tiers). A PR's fast lane runs only the jobs its change
reaches; a flag a commit didn't upload is carried forward from its parent,
so it doesn't read as a drop, and a PR whose run reaches none of the three
jobs gets no comment. A PR from a fork gets no secrets, so its upload goes
without the token, as Codecov allows from forks of a public repository.

Locally, `make web-check COVERAGE=1` and `make worker-test COVERAGE=1`
write the two JavaScript lcovs (Node 22.5 or later); without `COVERAGE`
the gates run as before, with no coverage.

## Mutants

[cargo-mutants](https://mutants.rs) over the fast tier: each mutant, a small
change to the code, is built and its crate's fast tier run on it, and a
mutant no test fails on survives. What it runs, how to read a survivor and
what review does with one are the crates' rules, in
[`crates/AGENTS.md` § Mutation testing](../../crates/AGENTS.md#mutation-testing).
Two workflows run it, each part of neither `CI` lane: *Mutants*
(`mutants.yml`) on every PR, and *Mutants weekly* (`mutants-weekly.yml`)
over the workspace, weekly and by hand. The PR's check,
`Mutants in the changed code`, is required by Mergify's queue conditions
(`.mergify.yml`, #181), beside `CI` and `PR checks`: a PR enters the merge
queue only once it is green. Not by `main`'s ruleset, and not by the
queue's merge conditions: on the queue's draft PRs (branches under
`mergify/merge-queue/`) the job passes at once, about a runner-minute a
batch, since each PR's own run has judged its code. It still runs there, so
its check shows green rather than skipped.

They are two workflows so that only a PR's run posts that check. As one,
a run by hand from a PR's branch put the PR job's check on the PR's head
commit too, skipped by the job's condition (it put one on #265's). If
Mergify reads a check by its latest run, as its open-source engine did, a
skipped one that ended after the PR's own run would keep the PR out of the
queue.

**On every PR**, one runner tests the mutants in the changed code
(`make mutants DIFF=1`'s command against the merge base, in place, one at a
time) for at most 25 minutes, the unmutated build and tests included, then
stops and reports what it judged. It runs `make -s mutants-command`'s
command itself rather than `make mutants`, whose exit code is make's 2 for
any failure, so it reads cargo-mutants' own: a survivor, a timeout, the
unmutated tests failing, a diff that doesn't match the tree, or the run
breaking. A PR that changes no Rust in `crates/` passes at once; the
workflow has no `paths:` filter, which would leave the required check
waiting, never run, on such a PR. The run's summary has the table and
every survivor and timeout, linked.

**What a red job means for a PR.** The job is red when a mutant of the
changed code survived, or when the run broke (the unmutated tests failed,
or cargo-mutants did), and red keeps the PR out of the merge queue. A
survivor is killed on the branch with a test that asserts what the code
does, or, when no behavior can show it (an equivalent mutant), excluded
narrowly in `.cargo/mutants.toml`'s `exclude_re`, by file,
function and change, with its reason
([`crates/AGENTS.md` § Mutation testing](../../crates/AGENTS.md#mutation-testing));
the push runs the job again. A timeout is reported and passes. A run the
cap stops before the unmutated tests are done judges nothing and passes,
with a warning on the PR's checks; one it stops later passes unless a
mutant it judged survived. So no PR is held by time alone, and a PR that
touches no Rust passes at once. A crate PR's job ends up to 40 minutes
after it starts, often after its fast lane, and the PR enters the queue
then.

**Weekly** (Saturdays, 09:17 UTC) **and by hand**, *Mutants weekly* runs
one part of the workspace: each crate's mutants are cut into shards (`PLAN` in the `plan`
job: taste 1, grammar 4, features 16, session 26, wasm 11), and each week
runs the next four, two runners at a time, each stopped at five and a half
hours. Fifty-eight shards make fifteen parts, so a fifteen-week cycle aims
to cover the workspace. The cover is approximate: a shard is a slice of
its crate's mutants in source order on the day it runs, so code that
changes between weeks moves the slices' edges, and a mutant near one can be
tested twice in a cycle or not at all. Weeks run Monday to Sunday, so a
run by hand takes the part of its week's Saturday (on a Sunday, the day
before's), unless its `part` input names another (its summary lists them
all). A week whose run is dropped
leaves its part to the next cycle. A run on `main` that finds a survivor,
or a shard that left no outcomes, files or comments on *Mutants that
survive*, naming its part.

**A burn-down, by hand:** the `crates` input runs every shard of the crates
it names instead of a part, and `parallel` sets how many at once (two by
default, at most twelve). Each shard uploads its own outcomes as it ends, so
its survivors can be killed while the others still run. Twelve runners leave
the queue's full gate its 22 and little more, so a branch's own runs wait
while a wide burn-down does. Run from a branch, it files nothing, and it puts no
`Mutants in the changed code` on the branch's PR; the burn-down's PRs carry
the survivors (#181), each judged by its own run.

**How long.** Measured on Oct 6 on a 16-core Mac shared with other work,
two mutants at a time. The runs at `db2103f` were at `nice -n 19`, under a
load of 17 to 76, with the timeout at 3 times the unmutated time (it is 5
now: `.cargo/mutants.toml` says why); the run at `cf61f48`, after taste's
PR (#198), was at 5, as were the runs at `47a0d4f`, before #207's changes
and with them. The last ran under a load of 22 to 181, beside other
builds, so its times are three to five times the others'; the share of
the suite a mutant's tests took compares across loads.

| Run | Mutants | Wall time | Caught | Survived | Timed out | Unviable | A mutant, on average |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| `auracle-taste` at `47a0d4f` with #207's changes, whole | 601 | 70 min | 575 | 0 | 0 | 26 | 13 s to build, 0.7 s of tests (of a 21 s suite) |
| `auracle-taste` at `47a0d4f`, whole | 631 | 23 min | 520 | 85 | 0 | 26 | 3.0 s to build, 1.3 s of tests (of a 4.3 s suite) |
| `auracle-taste` at `cf61f48`, whole | 619 | 18 min | 506 | 87 | 0 | 26 | 2.3 s to build, 1.1 s of tests (of a 4.7 s suite) |
| `auracle-taste` at `db2103f`, whole | 622 | 29.4 min | 428 | 166 | 2 | 26 | 3.1 s to build, 2.5 s of tests (of a 4.7 s suite) |
| `auracle-session` at `db2103f`, 1 in 100 (round robin) | 21 | 10.3 min | 11 | 7 | 0 | 3 | 13 s to build, 37 s of tests (of a 46 s suite) |

Taste's survivors at `cf61f48`, by file: `model.rs` 53, `synthetic.rs` 21,
`standardize.rs` 8, `observe.rs` 5; at `47a0d4f`, after #231, 51, 21, 8 and
5; with #207's changes, none. Each was killed by a test or went with code
that couldn't matter, except one equivalent mutant in `model.rs`, which
`.cargo/mutants.toml` excludes with its reason (and so the run lists 601).
A caught mutant costs little: nextest stops at the first failing test
(`--max-fail=1:immediate`), so at `db2103f` taste's took 1.1 s of their
4.7 s suite and session's 16 s of 46. A survivor runs every test (taste's
6.3 s, session's 86 s), so the cost falls as survivors are killed: a
taste mutant's tests took 53% of the suite's time at `db2103f`, 23% at
`cf61f48`, with half as many survivors, and 3% with none. Each crate's
fast tier alone, on the same machine under like load, took: taste 9 s,
grammar 1 s, features 38 s, wasm 40 s, session 64 s;
rebuilding a crate's tests after a change, 3 to 11 s. Two of taste's
mutants timed out at `db2103f` (`synthetic.rs:54` and `:55`, in
`SyntheticUser::stars`), at the 20 s floor over a 4.7 s suite; why is not
known. At `cf61f48`, with #198's tests and a 24 s limit, both finished in
4 s and survived; #207's tests catch both.

**On a runner**, estimated, not yet measured. CI's Test job, before
Coverage took its place (ADR-023), spent about eleven minutes of a runner's
time on the fast tier (two runners, five and a half each), which this Mac
ran in about a minute and a half unloaded: about eight times slower. A
build is taken to be about four times slower. A mutant then costs about
15 s in taste, 25 s in grammar, two minutes in features and wasm, and three
to four in session; over the workspace's 8,307 mutants at `0f7a85d`, about
235 to 265 runner-hours. Four runners for six hours a week are 24, hence
the parts. `PLAN`'s counts are sized from these estimates to keep each shard
near four and a half hours, under its cap of five and a half (session's
2,001 mutants in 26 shards are 77 each: four and a half hours at three and
a half minutes a mutant, five at four). A weekly shard that stops at its
cap is a measurement that says its crate needs more.

## Flakes

The gate runs every test once, with no retries, in CI as locally. A test
that passes only sometimes is a finding about the app or the test, and a
retry would hide it while charging every run its timeouts (a browser spec's
waits run to two minutes). That holds for correctness: a race the app loses,
a state it never reaches. It does not hold for speed. A slow runner may make
a test slower, never wrong
([ADR-022](../decisions/022-a-slow-runner-makes-a-test-slower-never-wrong.md)):
how long something took is a budget, recorded on the gate and judged apart
from it ([Rules](#rules)).

- **On the PR** the spec files a branch adds or edits run three times each,
  in its fast lane's *Burn-in* (#456), so a new spec that fails often shows
  there, before the queue runs it once. The nightly hunt finds
  the rarer ones, and the flakes in specs the branch didn't write.
- **The flake hunt** (`flake-hunt.yml`) runs nightly: the fast tier's
  browser tests three times each, against main, where nothing changed but
  the machine. The specs on the fixture that name no seed of their own boot
  unseeded there (`AURACLE_SEED=random`); on the gate they boot seeded
  (`tests/web/fixtures.js` `SEED`, the same pool and sides every run;
  PERFORM's specs `PERFORM_SEED`, whose first offer was a typical one when
  it was chosen, under the uniform octave draw #62 replaced), so a
  spec that only holds for one pool shows up here. A spec that names its own
  `random:` seed keeps it in both. Each test that fails gets its own issue,
  `Flaky: <file> '<test title>'`, or a comment on the one open for it
  (`tests/web/flakes.mjs` finds it: the issue the test's annotation names,
  or an open issue under that title, cut short with … as a hand-written one
  may be). The comment names the test, how many of its three runs failed,
  what the first line of each failure said and the machine it failed on (the
  fixture's `runner` annotation), and the run, whose summary links one report
  with the traces. Every test there passed the gate on that commit, so one
  that failed all three runs is filed the same way: the hunt's seed differs
  from the gate's. What no one test accounts for (the engine's build, a
  runner cut short or lost, an error outside any test, or more than five
  tests failing in one night) files *Flake hunt failing on main*, beside
  the flakes the other runners found. A runner lost leaves no report, so
  the report job lists the tests the hunt was dealt and counts any that no
  runner reported.
- **Fix it.** Most flakes here have been a wait on a time rather than a
  state, an exact count of something a slow machine may do twice, or a
  speed bound asserted where a budget belongs ([Rules](#rules)).
- **Or quarantine it** while it is fixed: add `@quarantine` to the test's
  tags (`{ tag: ["@quarantine"] }`, or beside `@slow`) and name its issue
  beside the tag, `annotation: { type: "issue", description: "#N" }`
  (`make spec-lint` fails a quarantined test that names none). It leaves the
  gate and runs in the *Slow suite*'s job for quarantined tests, so it is
  still run and still seen. A failure there is a comment on that issue (the
  test, its runs, the run), and the job stays green: only a failure no issue
  owns (a test cut short, an error outside the tests, a test whose issue is
  closed) turns the run red. So *Slow suite failing on main* means a new
  regression, or a quarantine left behind when its issue closed.
  Remove the tag and its annotation in the PR that fixes it.

## What each browser spec pins

| Spec | Pins |
| --- | --- |
| `smoke.spec.js` | Clean boot, worklet registered, engine playable; the binary exports the walk surface, the `belief` call and the face calls `worker.js` calls, and the live voice's input surface and its rest (`rest`, `resting`) the worklet calls |
| `boot_modules.spec.js` | The page asks for every module `main.js` waits for, and for the engine, while `main.js` is still on its way; each script under the build's stamp, and each of those modules once by the page (`faces.js` and `vessel.js` were fetched a second time by their bare names). What a worker asks for is its own copy and isn't counted. What the first screen can do without (`explain.js`, `booth.js`, `midi.js`, the presets' faces) is asked for only once the engine's binary is in, and PERFORM and the presets' wirings, which the first sound's controls need, ahead of it. That binary is downloaded once, and the voices are ready from the same download's bytes, on a server that lets the browser keep nothing. Which files the page must ask for is `apps/web/tests/start-files.test.mjs`'s |
| `restore.spec.js` | A returning visit with no farm (`?farm=0`) and the engine slowed fourfold says each sound on the veil as it comes back ("recalling n of m sounds…", every n from 1, before the veil lifts), the bar moving with each; after a visit whose farm filled the pool, every sound is read from the render store and none rendered (the farm keeps the rows of the sounds it rendered with their audio too); with nothing in the store (`@slow`), every sound is rendered and still said. The seconds from boot to the veil, and the longest step between two sounds, are budgets |
| `farm_close.spec.js` | A farm worker closes only once every row it wrote to the render store has committed: each write made to commit half a second late, each of boot's two workers reports at its close that none was cut off (#360) |
| `patch_unkept.spec.js` | An edit at PATCH not kept yet outlives the page (#693): with every `save` held from the engine, a reload the moment it lands opens its sound with the same tree, the edit bar at its one change, the locks (one on a module the edit added among them) and *undo to as opened* going back to the sound as it was opened. A knob dragged is written once, as it is let go, and a lock set on the edit as the page reloads. Back on the bench it is kept like any edit, a socket it emptied is empty still, and a start on PERFORM opens on it with the voices holding its tree. On a phone (402 × 725) a page going out of sight writes a lock set since, an edit that lands while out of sight is written as it lands, and a second page opens on it. Taken back, kept, or left for another sound, it doesn't come back; kept, it stays until a session with the new sound is on disk, through a turn after the keep and a save already on its way. One is never laid on another tab's sound that has its id, that tab closed or on a build that saves no edit, and the start says that its sound is gone; one saved without its sound's own tree is laid back by its id; how two trees are found to be one sound is `tests/worker/bank.test.mjs`'s. A save already due comes while the knobs keep turning. One whose sound is gone (never asked for, and said), or that the engine refuses, is lost alone, with every sound restored and the bench free; one that traps the engine as it is taken is gone before the next start, and one there as the engine crashes, in other work or as its sound is opened, comes back once more, not after two crashes running, which the start says. A sound opened while the start is still opening the edit's stands and never gets that edit, a reset that keeps a saved sound keeps no edit of it, and booth mode's New visitor leaves none behind. What is saved and read back is `apps/web/tests/unkept.test.mjs`'s. It runs in WebKit too (`AURACLE_BROWSER=webkit`), where a write made as the page reloads is lost, so its lock test is skipped |
| `session_seed.spec.js` | `?seed=N`: a fresh session with the same seed fills the same pool under the same names (each boot a browser context of its own), and another seed another |
| `boot_agrees.spec.js` | The built wasm's `boot_probe` (the shipped seed's first 400 trees, a small pool and its first duels, then an offer from that pool, the taste fitted to the duels' picks and a ⚡ walk) equals what native `shipped::boot_probe` pins in `boot_probe.json`; every preset's face, rendered in the built wasm as the worker renders a preset's (`preset_tree_json`, `face_of_tree`, an engine of its own each), is the shipped file's byte for byte, under the key the worker files it by (`farm_key`), a test per family, and the file lists the library in its order; opens no page, about twenty renders and a 500-step fit for the probe (25 to 32 s measured on a 16-core machine at a load near 150) and 20 s of CPU for the faces under Node |
| `reference_profile.spec.js` | The reference profile (`tests/web/profile.js`, ADR-025) the nightly judges the budgets on: on it the engine worker and a farm worker the page spawns each render through the profile's slowdown, at the engine's rate and the calibration's, by the worker's own record of the calls it slowed (served at ×1 too, on a machine as slow as the reference), read at the engine's `ready`; the farm has two renderers and every farm worker was served the profile's `farm.js`; in Chromium the page is throttled at the render's rate up to the profile's cap (`pageRateMax`, the Air's CPU against an M-series one), with the engine still at the render's rate, and in Firefox not (how much slower a fixed piece of work ran on the page is an annotation, printed, not a check). `@slow`: with the pool whole, a render of the calibration's preset in the engine worker and on the farm each take about the reference machine's time (how far over it, a budget), and where the rate is ×2 or more each is at least half the rate times the same render unslowed, measured then |
| `fixture_tap.spec.js` | The fixture's tap (`fixtures.js`), on an echo worker with no app booted: a hold armed with `from` begins at the request it names and is spent once it has; `app.fail` answers a request as the worker answers one it could not run (an `engine_error` naming it, injected), the request still in `sent` and never at the engine, once or for every match, fatal or not; a speed budget is the test's annotation, and one over its limit fails the test only under `AURACLE_PERF=1`; on a worker that answers as `worker.js` does, a request's last reply (`app.replyTo`) is the one carrying its number without `more`, not the first of its type nor the engine's own news, `app.answered` waits while a request it covers has none and names it when it gives up, by type or lane, never for a request the worker never answers or one main did not number, and a reply `app.answer` or `app.fail` gives for a request carries its number; `app.visit` is a new load of the seeded address with a level's hash, even when only the hash changed; a page error in a context `newContext` made fails the test, and the context has the project's `use`; a file a test serves, still on its way as the test ends, fails nothing, on the test's own page or on another context's |
| `fixture_renders.spec.js` | The fixture's reused renders (`app.boot({ reuseRenders: true })`): a boot of a seed with nothing kept is cold (no rows in the render cache as its page starts, none served) and keeps its rows once its pool is whole; a boot of that seed in another context then has them in the store before the app's first script, the engine serves its fill from them (its `render_cache` tally, which only the farm keeps: a fill that fell back to serial fails it, by name), and its pool is the cold boot's, sound for sound (id, name and patch); a boot of the same seed that does not ask starts with no rows. A store that cannot be read fails it rather than counting as empty |
| `failure_flows.spec.js` | Bad save, engine error, refused vote (and no ratings posted for it), profile import are contained. A start with a file lost (`main.js`, the stylesheet, a module, the engine's worker, the engine, `words.js` on its way to that worker alone, PERFORM) loads the page once more and no more, then says so once on the veil, read out, with RELOAD focused and pressed from the keyboard, nothing painted over either (⌘K's list open as the start fails among them), and the saved session as it was; with the stylesheet lost the message is all there is on the page; a file lost once is asked for again by itself, and so is a module or the engine when only the page's early request for it is lost (where a test counts that reload, whether the server still answers is answered in the page, so a slow runner cannot turn it into the message); with the server gone it says so without leaving the page, and no key opens anything behind the message; a page left while the server is being asked for it goes where the player asked; `main.js` stopping part way says so too, and the engine coming up behind it neither lifts the veil nor, on a first visit, opens the warm start over it; explain, MIDI and booth mode lost fail no start, and PERFORM asks for its controls' measurement; the voices lost after the veil put the strip up and reload nothing. An engine the browser will not run and a worker that throws are named in the strip, with no word of the connection. A restore that throws part way, on the farm or off it, leaves the saved session whole. A fill that throws once the app is up says that the pool stopped filling and what still works, with the error in the console, every sound that joined listed, none said to be on its way, and saving on; it doesn't say that a save works where none can land (saving off, storage blocked in either of the ways browsers do it, a save failing), and one that takes the engine with it is a crash, on the farm or off it (#661). While saving is off the strip says so whatever else it says: after a restore that failed, under a muted runaway and once it or Reset's question is cleared; after a save that could not be read, once the fill throws or PERFORM is lost; and under a page cached from before the start was watched. Reset after a failed restore asks about the saved session, downloads its taste and keeps its saved sounds, and so it does after one that trapped, on the farm or off it, and from ⌘K while the session is still on its way back; pressed once it is back, it keeps a sound saved since. A save that can't be read whose copy the browser refuses (every write of a `state-quarantine-` key throws) is not said to be kept, offers no **start fresh**, and is still there after *try again*, Reset (after a crash as well) and booth mode's New visitor; with room again the copy lands and **start fresh** works. A session that came back is saved though its `state-prev` is refused, with nothing in the strip; with the save refused too the strip says so, and says it again of the next refusal once Reset's question or a muted runaway has come and gone in its place; and a record that did not come back is not written over until its copy lands. A save under an older name is taken up where there is none, and not over one whose read failed. A first visit whose fill fails speaks of no session, and saves. Saved settings of the wrong shape are passed over one by one, and with the browser's storage blocked the app starts and the warm start opens (#629; when the page reloads itself is `apps/web/tests/start-guard.test.mjs`'s, and what the worker calls lost `tests/worker/boot_failed.test.mjs`'s) |
| `start_says.spec.js` | A start that loses a file never waits for good with nothing said (#789). Every file a start asks for, read off one that loses none (the page's, the engine worker's and the renderers' own copies apart), is lost by itself, reset and then never answered, on the page a failed start has loaded once more: the start says so, on the loading screen or in the strip, or comes up without it, its voices ready and PERFORM's controls there (not in Firefox, whose audio can lock up as pages close beside others that start). The page's own reload never answered (and reset, in WebKit, where the page stays) says so on the page still there, and RELOAD starts the app; the stylesheet, a module and the engine never answered once each load the page again by themselves. The guard's seconds are counted out by the test, so a minute takes a moment. When a start is told, and that a slow one never is, are `apps/web/tests/start-guard.test.mjs`'s |
| `first_run.spec.js` | The warm start keeps all 18 preferences; PERFORM's first steps tick off in the guide pill; skipping the warm start names the keys to press with a mouse, and on a touch screen, which has none, shows no toast; a session that opens while its pool fills says *Start picking.* on EVOLVE, and nothing on PERFORM |
| `warm_start.spec.js` | The warm start run again from ⌘K deals nine cards with none picked, one pick reads *2 more*, three reach *teach it* (filled), and *teach it* sends those three and teaches 18 more picks; on a 390 × 844, a 375 × 667 and a 667 × 375 phone, *skip* and the button stay on the screen while the nine cards scroll above them, no ▶ covers its card's words, the first ▶ takes the focus with no ring, and Tab and Shift+Tab bring each card and ▶ into sight above the foot, ring and all (#527); on a first visit *teach it* points PERFORM's well and the header's chip at the first pick's shipped face in the press's own task, each then shows a new picture of it, decoded, and neither draws an empty frame (none, or a picture not decoded) until the pick is on the bench (#522) |
| `guide_pill.spec.js` | The guide pill (Plan-008 C1) shows one step at a time, at the top left of PERFORM's drawing (out of sight, still a status, while the XY pad or How it works is open, the strip that says what is wrong is up, or, on a phone on its side, a toast stands there) and at the bottom left of PATCH, ticks each off as it happens (a note, a turn, an offer, TASTE reached, the model view up: PERFORM's five, C3), says what the loop was and goes; on a sound none of the controls reach it leaves the turn out, pip and all, says the closing line once the other four are done, and asks for the turn again on a sound one turns, where doing it says no second closing line and `auracle-guide` keeps `ended` (#480); with TASTE the last step, reached by way of EVOLVE, the closing line is not marked as said until it is on the screen, back on PERFORM after a reload, and PATCH a moment later shows its own step; × stops it across a reload (`auracle-guide`); the first steps' old ticks (`auracle-perform-steps`) carry over and the old key goes; on a phone a step names what the screen has for it (Keys by its sign until the keys are up; … and *The model view* held upright, MODEL's dot on its side) and changes as the window turns |
| `perform_drawing.spec.js` | PERFORM's drawing, free on the page (#806): at every size of `screens.js` and eight more, a phone's keys down and up, the first steps' pill up and gone and an offer up, the sound's drawing (its own pixels, not its picture's box) whole and as tall as the room lets it be, under the header's line, over the line above the dials, the dials and the switch, and beside the offer's, on one line with it, its foot no further over the dials (or over its well's foot, beside them) than the switch and the line need, and the main button ending where the header does; a press on the switch, the first dial and the main button theirs and not the picture's; every dial and the row whole and nothing scrolling (at 320 × 501 with the keys up the second row of dials is scrolled to); none over a phone's keys on its side; what PERFORM is doing with the sound there for a screen reader at each of them (#852); nothing but the hand's own dial moved by the pill's going, by a dial held, by Back and Keep or by the line, whose longest words stand on nothing; what no dial says on that line while it is true (*opening …*), and a dial in the hand speaking over it, while a sound measured again says nothing; no words beside the drawings at any of those sizes; your sound where it is while an offer grows, with room made once as it lands, and why a walk found none and how far an aimed one went on the line; what an offer changed first under How it works, a row each and whole, with where it grew from and how far it went in the tooltip and for a screen reader, everything there from one left edge, its first row on a line with the ×, no drawing behind it and its foot under its last words, or a gap over the switch where they are longer (Show more moves that foot and nothing else), one that lands or goes there moving nothing being read; and XY and How it works putting a phone's keys down where those leave them under 150 px |
| `perform_layout.spec.js` | PERFORM as a drawing and a panel at 1000, 1280 and 1440 px: the sound left of what you turn, the dials, Wander the last of them, over the row of buttons, above the keybed with nothing cut; the dials and their names at their size for the window, and the buttons level with the drawing’s foot; XY is a mode of the well (its × or Esc puts the face back) and How it works the other, each taking the other's place; Freeze is a tap or Enter on Wander, two bars where its pointer was, and said in its value and tooltip; Back and Keep show only when the sound has left home, and settle it; the switch shows only while B holds an offer (that the worklet renders an offer always with headroom, a held B heard at the next quantum, and while the audio struggles rests it with the switch at Yours, the switch and a held B bringing it in the quanta after with no jump and A not turned down while it wakes, is `apps/web/tests/worklet-blend.test.mjs`'s, over a stand-in for the live voice; that the woken notes are where rendered ones would be, every preset's within eight quanta and any wake within its bound, at about a render's cost a quantum, is `crates/auracle-wasm/src/live/tests.rs`'s), and Pass passes without growing another, recorded as N's pass after its window, its UNDO bringing B back (`@slow`) |
| `perform_menu.spec.js` | PERFORM's rows in the header's … (#806), on a phone (402 × 725) by touch and a desk (1440 × 900) with a mouse: *Share*, *XY pad*, *Arrange your controls*, *How it works* and *Stage mode*, in that order between Find and the model view, a finger tall on the phone, stage mode's key beside it on the desk, and none of them at PATCH, EVOLVE, TASTE or LEARNING; each does what it says, stays up pressed again, and is left by its × with the face back and Space playing (the picture panel's too, which left the keyboard on Find); from the keyboard Esc gives it back to …; Arrange goes as … opens; at 320 × 568 and 568 × 320 every row can be brought whole into the sheet, and with the keys up XY pad and How it works put them down and come into sight; under the hood follows a dial two frames after it turns, with the dial held, keeps its place as another control's words take theirs, and opens a knob in PATCH; a dial held as … opens by its key is still held and turns; booth mode takes over with none of it up; a double tap on a row does what one does, wherever along it, with the dials under it turned and left so, while a press on a dial right after one outside … turns it; by touch Share gives the keyboard to its panel and none of its lists; How it works opens short and at its top, and leaves ↵ to Keep; Show more opens the rest under itself and Show less puts it away, the one button keeping its place, scrolled further or not; ⇧F puts … away. The rows alone are `header.test.mjs`'s, what the hood says with no rows `how.test.mjs`'s |
| `perform_deck.spec.js` | PERFORM's dials (#806): four across with Wander the last of them, five with eight controls on the panel, one row on a phone on its side with the keys up; at every size of `screens.js`, at 320 × 568, 390 × 844, 402 × 815, 568 × 320, 667 × 375, 800 × 360, 844 × 390, 1000 × 800 and 1280 × 800, a phone's keys down and up, on a panel of six and of eight, each dial with its name alone under it and no room kept for more, the names apart, and its lean each way as the model view says it: whole, clear of the next one's, of its own name, of the next row's rings and of the pads, and moving no dial; with eight, nothing scrolling on a phone with the first steps' pill up, nor at 320 × 568 and 375 × 547 once it has gone, the keys down or up; nothing moved by a dial held, turned and let go nor by an offer (`@slow`), a phone's keys down, up and TALL; the line over them naming a held dial's knobs in its tooltip's order, whole, on one line, with *vel* where velocity plays it, for a mouse, the arrow keys, a MIDI knob and a finger (Chromium), of two fingers' dials the last one taken however the other turns (Chromium), what Wander is doing while it is held, as its tooltip says it, and an amber dial's what letting go asks for, and naming none at rest, a press taken away by the page included; Wander turned and frozen by a finger and left alone by a wheel (Chromium). How many names fit a line is `apps/web/tests/words.test.mjs`'s |
| `perform_dials.spec.js` | A control's knobs named in the rack's words from the moment a sound opens (#532), every tooltip read by an observer from boot, a pool sound's and a preset's, and the same as PERFORM drawn afresh; two modules of one kind numbered in the tooltip, the line over the dials, the hood, B's words and PATCH (#526); a dial or the XY pad pressed with the mouse draws no focus ring and one reached with Tab does; B held or TAKE pressed while an offer grows says so (#523) |
| `perform_fits.spec.js` | PERFORM holds still (#520, #526), at 375 × 547, 375 × 667, 390 × 664, 402 × 725 and 390 × 844 (phones, two of them as Safari's bars leave them), 667 × 375 and 844 × 390 (phones on their side), 1024 × 768 (a touch tablet), 1280 × 800 and 1440 × 900: the pads one height, their names on one baseline and their words whole; from the pads' first frame to the measurement landed, the line over the dials, the dials and the pads keep their boxes, with the layout shift of PERFORM's column and well under 0.01 in Chromium (Firefox records none, and says so in the run's annotations); on its side each control's name clear of the next one's; with B full (`@slow`) nothing in the column moved by the offer, and what changed, where it grew from and how to hear it in the accessibility tree; on a phone (`@slow`) the sound in hand's face at one top and one height, B's box level with it, from before an offer through the next to Take it; under the hood, in How it works, each of Glass Pad's ten knobs brought whole into sight by its scroll in seven windows with a mouse and on five touch tablets, no bar moved while BRIGHT turns on Two Minds, every value and name whole (Long Way Down's balance at ten characters), two LFOs read LFO 1 and LFO 2, a pressed row lit; and on a phone a sound none of whose controls turns a knob says so under the hood's heading |
| `perform_short.spec.js` | PERFORM in what a phone's browser bars leave (#520), at 402 × 725, 375 × 547, 360 × 612, 375 × 629, 874 × 330 and 667 × 331, with the keys up and down and the first steps' pill up and gone: every pad that shows whole on the screen and reached by a press at its middle, the pill over no control and the well not over the dials under it, every control's and Wander's dial and name brought whole into sight by a scroll and reached by a press at its middle, nothing off the side, the controls' column never scrolling sideways, nothing to scroll with the keys down and the pill gone, and a well and a face of a least height; at 360 × 640 nothing scrolls, the keys up or down, the pill up or gone; How it works, at 375 × 547, 360 × 600, 360 × 612, 375 × 629, 360 × 640 and 402 × 725, is read to its end in the well, short and with Show more pressed, and nothing else scrolls; on its side (844 × 390 and 667 × 375 too) the model view's words under six controls clear of each other, of the names and of the pads, whichever way each leans; on its side with a notch (Chromium only: 844 × 390 with 47 px a side, 852 × 393 with 59, 874 × 330 with 62) all of that with the pill up, a control turned or not, and the controls' names 4 px apart; at 874 × 330 with the keys up, where the pill is off the screen, a step that changes is still a status and its × is out of reach |
| `perform_touch.spec.js` | On a tablet (a coarse pointer and touch) no pad shows a printed key, and every PERFORM function the layout moved is a tap away: Wander's freeze, XY in the well and its field, the row's Keep, How it works, Arrange's velocity row (the four from the header's …), stage mode's tap and ×; a tap at the switch's Offer end plays B, and a pass then counts (`@slow`); EVOLVE's ⇄ circuit and what each generation did |
| `pad_keys.spec.js` | ADR-018's keys: N offers and with B full passes and offers again, B held goes to the offer and comes back to where the switch was, ⇧↵ takes (`@slow`); ↵ keeps only with no control focused, ⇧⌫ goes back, and at home each says there is nothing to do; the keys yield to a text field and a modal, the note keys still play, and N in EVOLVE deals another pair |
| `evolve_cards.spec.js` | EVOLVE's cards (Plan-008 C1): each sound's face large in its card's well, ⇄ circuit swapping it for the patch and back, ↓ patch opening it in PATCH; the relabelled buttons keep their ids; the small map goes to TASTE; EVOLVE POOL is dashed and pressable before the first fit; what each generation did opens over the foot of the cards and Esc folds it |
| `evolve_says_once.spec.js` | Before the first pick EVOLVE's headline asks the question and the line under it counts to the redraw (on a phone, where the headline is not drawn, the line asks it, once); its six unlit pips have at least 3:1 contrast against the stage |
| `bank_row.spec.js` | A bank row's controls appear on approach and work; m in the list saves the sound under the cursor once a press, however long it is held; a preset row's IN POOL and its ▶ both read whole at 1000 and 1440 px at rest, under the pointer, with the focus on the ▶, while it plays and under the keyboard's cursor, its name at every preset name's x |
| `bank_names_uncovered.spec.js` | A bank row's actions and stars never cover its name (#534), with a short name, a long one and a bred sound's, at five sizes: a mouse at 1440 × 900 and 1040 × 700 (hovering, and ★'s five stars), a tablet at 1024 × 768 (the actions at rest, the stars tapped), a phone at 390 × 844 and on its side at 844 × 390 (swiped out, the stars tapped). No visible button or the strip's box meets the name's box (`elementFromPoint` answers with the name across it, but the strip takes no pointer between its buttons, so the boxes are the proof), the name's box is as wide as at rest on a mouse's and a tablet's screen and keeps 48 px on a phone's, the full name is in its tooltip, every action is inside the list, and no row is taller or has moved with the actions or the stars out; a preset's IN POOL stands clear of its name's column and its ▶ at each size (at rest, under a mouse's pointer, in the model view: a mouse holds ⌥, a tablet and a phone tap MODEL, a phone's through its sheet's scrim and BANK), where hearing the preset puts it in the pool. The seed and may-be-replaced words and the model view's percentage stand over the end of the name's line, and the spec does not claim them. Firefox runs it all, its touch screen without `isMobile` (Playwright refuses it there) |
| `evolve_feedback.spec.js` | Taught counts at once, pick toasts replace, the dealing rule (the default's line through picks and a skip, a choosing rule's, and a check's mark under it; each rule's words, and a check under the default read as the default, are `apps/web/tests/words.test.mjs`'s), the sixth-pick redraw, every pick's reply carrying ratings that move per pick (ten seeds; ten may-replace and the table's four, `ON_TABLE_MAX`, past them), bank ▶ |
| `patch_editing.spec.js` | The bench lane: edits in order, no lost edit, knobs survive redraws, receipts; KEEP AS NEW's blind card (Esc cancels), the one-shot *pick the edit*, a commit retiring the edits' receipts |
| `taste_marks.spec.js` | A guess drawn hollow with a ? in LEARNING's weights and the module rail; the module rail's spec card says a settled lean in sentences; TASTE's and LEARNING's early states count what is left; before the first fit TASTE's line says it has learned nothing yet, under *What it has learned*, an empty LEARNING panel is only as tall as what it says, and REPLAY is not there |
| `taste_phone.spec.js` | On a phone (390 × 844 at 3×, 375 × 667 at 2×) every canvas LEARNING and TASTE draw has a bitmap of its box times the pixel ratio once its pane shows it, and EVOLVE's small taste map too (at 360 × 640 at 3×, where its box is a fraction of a pixel); TASTE's track has over 70% of its bar there and at 320 × 568, its map narrow and tall enough (under 520 px wide, 216 px or more tall), its label over it, the track and ▶ 44 px tall; on a phone on its side the label sits beside the track, at its right, its bar one row, where the map is wide (844 × 390) (640 × 360 and 568 × 320 too) and where it is narrow but short (a 540 × 400 window) (on an 820 × 1180 tablet the track has over 60% of the bar, as tall); on a narrow map (390 × 844, 375 × 667 and 540 × 400 under a finger, 480 × 800 with a mouse) the bar stands where TASTE's layout has it (`mapTrackRoom`: two rows, 65 px tall under a finger and 57 with a mouse, or one row, 46 px, on the short map), and with the whole pool the app draws its lowest and highest sounds where that layout has them, read from the map (a mouse just inside a sound's reach finds it, one a pixel above the bar finds none): the lowest mark, its room included, ends the gap above the bar's top, the sounds spread to a 78 px margin and over a band, not a line (that no sound comes under the bar however crowded, the room above it used, and the band the two-row bar leaves, at each narrow size, both pointers and any number of sounds, is `apps/web/tests/taste-geom.test.mjs`'s); before the first fit each of LEARNING's panes holds a panel only as tall as what it says, the map filling the room under it, and no REPLAY; on a small phone with the keys up (568 × 320, 640 × 360, 640 × 384, 320 × 568, 360 × 600), or one with Safari's bars showing (874 × 330, 667 × 331, 375 × 547), TASTE's map keeps the height its layout needs, its switch, sounds and bar clear of one another, and a finger can scroll the level to the note; on a phone on its side (844 × 390, 667 × 375, 874 × 330, 667 × 331, 568 × 320) LEARNING's panel is the level's width, its tabs whole and its map 75 px or more tall, the keys up or down, *COPY AS JSON* giving up its row to the keys and back in sight when ⌘K copies or opens the math; before the first fit the map stands under an empty panel only where it can be read (360 × 640, 320 × 568), and *COPY AS JSON* can be reached with the keys up; what it weighs (320 × 568, 375 × 547, 360 × 740, 844 × 390, 874 × 330) reads *likes less* and *likes more* each on its own side of the bars, on one line, its rows never under what stands below them, its controls 44 px, and its foot fades while there is more below (844 × 390) and not at its end; a fit and a forecast that land behind another of LEARNING's tabs leave neither LEARNING nor TASTE redrawing (each canvas's own draws, counted over 30 frames at rest), and the arrow of *where liking rises* is the same when its tab is shown again as when LEARNING opened on it; at 320 × 568 TASTE's map keeps its place and height as the first fit lands (that no two sounds share a point is `taste-geom.test.mjs`'s) |
| `taste_learning.spec.js` | A pick draws an arrow from the sound passed to the sound picked, from the engine's reply (and on arrival for a pick made elsewhere), held and then gone under reduced motion; every halo moves to the ratings a pick posts, and a refit settles them all at once; LEARNING's weights, forecasts and math are the worker's numbers (`model_facts`, `forecasts`); copy as JSON gives them back; the scale under the weights keeps *likes less*, 0 and *likes more* apart, in windows 1000 to 1920 px wide; a mark's slot keeps its label's x; a style renamed on its chip, its ▶ pressed straight after still plays; the track replays the posted history, after a reload too; SOUND and TASTE; pointing at a weight, or Tab to it, names its feature on the small map's legend and in what the map says aloud, and leaving puts the arrow's legend back (which feature's z shades the dots, and how, is `apps/web/tests/taste-geom.test.mjs`'s; no spec reads that shading); the bars equal the styles posted after each pick; REPLAY steps through θ as posted, in order; a REPLAY step across a refit is the refit's, with no pick's ghost or light |
| `taste_hold.spec.js` | On a slow engine (`slowEngine: 4`, `?farm=2`), nothing on TASTE or LEARNING moves under the hand (#315); where a sound is, is read by pointing at a place with its card down and seeing which card comes up: with the pointer over the map an import's views (`taste_views`) move the card's number (the halos) at once and no place, through a glide's length, read in the page's own task, and the places settle, and the new map is said, when the pointer leaves; with a sound's card up from the keyboard a refit's do the same (the card, which follows its sound while places glide, stays put), and its places settle, and the refit is said, a second after it landed, or a second after the last arrow step; under reduced motion the card goes with its sound as they settle, and closes when the new map drops it (the hold's mouse, touch, card and release paths, and the rule's clock, are `apps/web/tests/hand.test.mjs`'s; no spec holds main's own hand over the map or the weights); the track's room is kept from the start, so its first appearance moves no sound; a ▶ pressed on a sound's card through a pick's ratings (its focus taken off, as Safari leaves it), or on a style's chip through a styles reply, still plays; with the pointer over the weights a styles reply moves only their lengths, the row under the pointer and the small map's legend stay, and the rows re-sort, sliding, when it leaves, or a second after it last moved while it rests there |
| `taste_profile.spec.js` | Reset asks with this session's counts (its sentence for any counts is `apps/web/tests/words.test.mjs`'s), downloads first and keeps saved patches; Save says what it downloaded |
| `shell_phone.spec.js` | A phone (390 × 844, 360 × 640) boots with no gate, the places stand along its foot, between the bank's button and Keys, and each level fits the screen (no sideways page, no level wider than itself, nothing cut in the header, the foot or a place's name); the bank is a sheet (BANK, the scrim, Esc, a sound chosen; a preset tapped twice puts it away too, and a pool sound tapped twice is renamed in it); the keys a drawer over the foot, one octave a finger wide; a tapped module opens its sheet and the tap presses nothing in it; a tablet held upright gets the keys bar with the places over it, and the bank as a sheet from the left; a phone on its side opens the keys from its line at the top and reaches EVOLVE's PICK; on a touch tablet (820 × 1180, 1024 × 1366, 1180 × 820) nothing of a level is under the bar (what a clipping frame hides is not under it); EVOLVE, TASTE and LEARNING print no key on one (820 × 1106), where a keyboard's N, ← and ⌥3 still work, and print every one with a mouse; after a pick on a phone on its side (667 × 331, 874 × 330, 844 × 390, 568 × 320) what the model guessed is whole on the screen with no scroll and moves neither ANOTHER PAIR nor PICK; while a generation breeds EVOLVE POOL's bar says every outcome of a walk whole, and it and STOP keep one size (402 × 725, 375 × 547, 320 × 568, 667 × 331); with type a quarter larger EVOLVE's foot stays inside the level at 568 × 320; with the keys up on a small phone on its side (667 × 375, 640 × 360, 874 × 330, 667 × 331, 568 × 320) every place, half and Keys answers a finger over 44 px with nothing of a level under one, and Keys still puts the keys away, and EVOLVE's PLAY and PICK are never under their wells (those sizes and 640 × 384); every field a finger types in is 16 px, so that Safari does not zoom the page into it |
| `keys_touch.spec.js` | The keys under a finger (#518, #533): on a touch tablet (820 × 1180, 1180 × 820) each white key at least 44 px wide and each black one 28, as many octaves as fit (two, three), the keybed the screen's width under the octave and the cluster, which are on the screen and a finger tall; SPAN offers only what fits; turned, the keybed is built again; with two octaves chosen (from one) a turn keeps them and SPAN offers what the new width fits (three octaves on its side, two on its foot); a key held under a finger while the tablet is turned stays under it, and the keybed is built for the new width when it lifts (a held finger is Chromium's, over CDP). On a phone held upright (390 × 844, 375 × 667, 360 × 640) one octave, its keys a finger wide, SPAN offering that octave alone once the drawer is up, and KEYS ⋯ rises (`keys-rise`) from the drawer and stands on it at its width, HOLD to SYNC one full row, MIDI a button saying its state, every control answering a finger over 44 px (`button_sizes.js`) with the arp's settings showing, and a row more fits under the header. On a phone on its side (844 × 390) the drawer one row of one octave, each white key 44 px wide, and SPAN offering that octave alone; with ARP on at 1/8, at 1/16 and at 300 BPM, and with SYNC alone, the keybed's width, its keys and the drawer's height what they are with both off (844 × 390 with a 47 px notch and 852 × 393 with 59, an octave; 812 × 375 with 50, C to B; 844 × 390 and 740 × 360 with none, an octave), KEYS ⋯ lit, saying what they are set to (*arp 1/16*, *300*), a finger's size and opening the settings (the notch is Chromium's safe-area override, over CDP, so those three run there only, and each reads the app's padding to prove it took); and MIDI's words stay in their button, clear of REC, with one device and with two (*midi ●2*). On its side the keybed changes where the guide says: an octave at 721 px and C to B at 720, 44 px a key at 676 and narrower at 675, two MIDI devices connected; at 500 × 320, a white key under 25.5 px, a black one 110% of it. At 320 × 568 the octave's up arrow goes to C8, a finger on it plays 108, and at 844 × 390 the keys are C7 to C8 and the arrow stops at C7; left at C8 at 667 × 375 the keys come back at C8 after a reload, and opened again upright (375 × 667) as C7 to C8, the label C7 and the down arrow moving them. In a short window with a mouse (844 × 390) VOL keeps its dB, REC its word and the arp its chip, on the screen, and at 500 × 400 nothing in the row leaves it. ⇕ TALL's toast points to SPAN on the tablet and not on a phone, where SPAN has no choice; with TALL on, the keybed is taller and keeps as many keys, each still 44 px wide, at 360 × 640 and 1024 × 768 (a mouse's 2 px line between tall keys would leave the last 43.25 and 43.1 px); on a phone on its side (844 × 390) TALL changes no height, and its title, its toasts, on and off, and its command in ⌘K's list say *Taller keys need a taller screen*; turned upright with it on, the keybed is tall. On a phone too narrow for an octave of 44 px keys, C to B and never fewer, every pitch class drawn (320 × 568 and 340 × 720: each key 44 px wide and an octave not fitting; 667 × 375 and 568 × 320: the seven keys narrower, filling the keybed; each the same with ARP on): the octave's label and the lowest key naming the C, X and Z moving it, SPAN's one option reading *C–B*, a black key 28 px wide and none running over the next, and the dropped C played from the computer's K and from MIDI, and the B by a finger, each counted by its pitch (`keys_page.js`; how many keys fit a width, and that every note from C0 to C8 has a key at some shift, are `apps/web/tests/keybed.test.mjs`'s). At 667 × 375 ⌘K's hint for SPAN says nothing while the keys are put away and *C–B* with them up. The file runs in Firefox too (`AURACLE_BROWSER=firefox`), its phones touch screens without Playwright's mobile mode |
| `second_finger.spec.js` | A button answers a finger while another holds a key (#726), with two real touches (Chromium's, over CDP) on a tablet (820 × 1106) and a phone (402 × 725): on PERFORM, PATCH and EVOLVE, the octave and one of the level's own (at PERFORM the header's …, and its ×) press once each and the held note is heard throughout, its level read at the page's output every 20 ms, until its finger lifts; so with OFFER and TAKE; two buttons at once both answer; the octave redraws the keys under the held finger, whose note goes on, strikes nothing on a wobble and ends with the finger; a finger that slid off, or rests while the other scrolls, presses nothing; a long press on a card is still the model view's; with MODEL held down on the tablet a card answers; a finger that rests more than a second on a level presses nothing as it lifts; on EVOLVE's cards and PATCH's strip, both PICKs at once, a thumb left on one, a double tap (beside a held key too) and a card held swiped up while the keyboard picks are one vote each, for the pair that was up; a tap by itself is the browser's one click. Every other pair of fingers is `apps/web/tests/taps.test.mjs`'s |
| `keys_wake_audio.spec.js` | A key tapped on a phone sounds (#134, #860): with the audio interrupted the press and the lift ask for it, and the note goes once; the tap that wakes the audio is heard, however short (the voices' own peak), and so is one whose press and lift reach the page together (#863); an iPhone's audio, stopped while still called "running" (a state and a clock the spec writes), is started again on the way back and by the next press, and stops as the app is left; the page says that it plays. That iOS itself starts it, and the silent switch, need a phone |
| `keys_are_not_notes.spec.js` | A letter or digit a list, the rack or a dialog handles is not also a note or a rating |
| `evolve_truth.spec.js` | ⌘Z outside PATCH changes nothing unseen, pressed once or twice, and a second press's refusal takes the first's place (what waits behind it, the toast's +N, does not grow; the lane's rule is `apps/web/tests/toasts.test.mjs`'s); the sixth pick is undoable; "it just learned" follows `fitted`; with no pair waiting, a skip or a slow deal is inert (the picks, ▶, ↻ and the cards' corners) and says why; a deal that comes back empty leaves them off and the cards saying *Nothing to pair*, and a cut taken back deals again; a cut patch is not dealt (every deal asked for after the cut excludes it and no pair put up after it holds it; the answers a cut keeps from going up wherever they land, a deal asked for while the cut was taken back or the fourth try of a waiting table, are `apps/web/tests/deal.test.mjs`'s); opens are quiet unless slow (the app's own `patch-opened` mark says how long each waited), and a slow one is said in a sentence; tab click then → picks; keys a list uses are not notes; with no farm (`?farm=0`) a deal during a generation names the seed it waits on; a mouse held on PICK while the keyboard picks, a double click, and Enter held down on it are one vote each, for the pair that was up as the press began (#726) |
| `evolve_refit.spec.js` | A mature session (60 picks, saved with its fitted draws, at most 500) restored on the reference profile fits nothing at boot (no `fit` asked, no `fitted`, the engine never `busy`), and its first ▶ and a bank open are budgets (100 ms); through three refits (`@slow`), each lands from the farm, no request sent before a refit is answered only after it lands, and picks 6, 12 and 18 (and the pick after each, which sends its refit) put the next pair up and sound their ▶ within the budgets (100 ms), with each refit's install on the engine's thread a budget of one render; a refit's views that land while the pointer moves over the bank wait for it to leave |
| `evolve_seeded_deals.spec.js` | Two boots of seed 20260928 in one page (the session never saved), one dealing from a full pool and one with no farm and its fill held at eight sounds by a gate on the worker, show the same four pairs through ANOTHER PAIR, the second boot's second deal answered only after 16 sounds have joined (while the gate is shut no request of the player's is served, since it holds every yield of the worker's), the cards meanwhile saying *dealing: the engine is filling the pool (8/40)* (`@slow`; the worker's half is `tests/worker/deal.test.mjs`, the schedule `auracle-session`'s `engine/deal/tests.rs`); a deal the engine could not run leaves the picks, ▶ and the cards' corners off and both cards saying *Couldn’t deal a pair. ANOTHER PAIR tries again.*, nothing deals by itself when the pool fills, and N deals again |
| `evolve_ahead.spec.js` | A pick or ↻ puts the pair dealt ahead up at once, sounds and all (in the click's own task, with no deal for the table asked for and no render for its ▶; the milliseconds a budget); a taken-back pick restores its pair and keeps the pair that replaced it as the next, or, when the table was still waiting on a deal, that deal; #211's probe (seed 20260928, the pool filled; pick, ⌘Z, pick, pick) shows the first pair dealt behind Q after Q whether that deal landed before ⌘Z, was still out at ⌘Z (its answer held) or was not asked for before ⌘Z (Q's render replies held), as `apps/web/tests/deal.test.mjs` holds of every request and pair in each order; a patch cut while its pair waits ahead is never put up; pairs go up in the order they were dealt when a pick lands while the next deal is out |
| `evolve_holds_still.spec.js` | ⚡'s child opens itself only with nothing in the hand (no note held, nothing opened since the press), and else waits at the top of the pool with OPEN IT, which opens it (#312); a pick in its undo window on a pair the test deals (the table's first deal stalled and answered with the two sounds a preset load replaces first, no fit yet) is held with the pair up (`on_table`), a preset opened from the bank in the window replaces another sound, and the vote is sent once, recorded and counted (TAUGHT stays 1, no toast says it went nowhere), its pair let go only after it; ⌘Z holds the taken-back pair again as the pair up and ↻ lets it go (#452); a side of the pair on the table gone before the engine held it (a generation's end posted by the spec) leaves the pair up, that side *Replaced in the pool.* with its ▶, ⇄ and ↓ PATCH off, and the next pick commits the pick in its window once, teaches nothing and deals the next pair |
| `evolve_breeds_beside_you.spec.js` | EVOLVE POOL completes on the farm with children landing in job order at the top of the bank; a pick mid-generation is dealt its next pair while the generation runs (each deal's time a 1 s budget); GENERATIONS and the next-step chip count a generation once a child has landed, not on a pick's status; PERFORM measures and a pressed Offer starts during a generation; stop ends with what's bred, retiring only at the finish, and terminates the walk crew at once rather than once its walk in hand ends; ⚡ leaves the engine free and its stop drops it; ⚡ and EVOLVE POOL take turns, each disabled with its reason while the other runs; the E and the job slot agree |
| `evolve_from_new.spec.js` | A ⚡ child joins the bank's New group (*new · generation N*, tagged NEW) as a generation's children do, the next-step chip counts it, and its toast names the sound; a ⚡ that bred nothing never says "its parent" |
| `bank_open_in_hand.spec.js` | With the engine's bench opens held: a bank row clicked and then the sound in hand's row puts the keys and PERFORM back on the sound in hand in the second click's task, and nothing else is named under the keys while both bench replies land; a second `]` before the first step's bench lands asks for the sound after the first step's, and the keys play it (#306) |
| `bank_kept.spec.js` | A sound kept as new that rates lowest of everything a preset could replace (from the engine's own ratings, its original saved) stays when a preset opens on a full pool; the one replaced in its place is what the toast names; pointing at EVOLVE POOL never marks it *may be replaced*. Fails against an engine without the protection (`Candidate::unjudged`) |
| `bank_lineage.spec.js` | Pointing at EVOLVE POOL marks the seeds and what may be replaced from the engine's `ratings`, and during a generation its own seeds (posted with its progress) and `retiring` as *will be replaced*; no mark (the unheard dot, NEW, seed, may be replaced) moves or narrows a row's name, measured; the unheard dot survives a reload and clears when heard; Compare shows a child beside its seed, the diff and both ratings, and plays both while both exist; a refused child buds beside its seed and is gone, and EVOLVE POOL names each walk's outcome; a generation's children land in New with their seed and what changed, each budding from its seed's row (none with motion reduced), and Replaced and the end's toast name only what its end replaced (the generation's `refine` stalled and its replies injected, so every branch runs); Compare lists every change and scrolls, and opens with c from the bank; while ⚡ walks, its seed and the sound its child would replace are marked, and that is what it replaces (which of the engine's lists each mark is read from, while ⚡ walks or a generation runs or at rest, is `apps/web/tests/marks.test.mjs`'s); a ⚡ child that replaced nothing leaves Replaced as it was; the name's place and each mark word's fit are measured at 1440 and 1080 px; GENERATIONS counts a generation from its first child with no pick since it opened; a sound saved mid-run loses *will be replaced* and the one that will go instead gains it |
| `bank_what_happened.spec.js` | A generation's message counts what it did (*Generation 3: 4 new sounds, 4 replaced.*, stopped, and the one that ended while the page was away), and its WHAT HAPPENED? opens POOL's REPLACED fold with each name in view and the focus on it, on a desk and a 402 × 725 touch phone, keeping the focus through a redraw; the first generation's press starts the walkthrough with the fold open behind it; a later generation's fold shows under its own number; the button is a receipt's (⌘Z leaves it); the message with its button is two lines at 375 px (#786) |
| `faces.spec.js` | A face lands on every row, EVOLVE card, PATCH's header and teach strip, and PERFORM's sound in hand and its offer (the offer's its own; the warm start's cards are `faces_presets.spec.js`'s); a cut redraws the bank's faces against the bank as it is now; a row's name has the same x and width with and without its face, uncut, on a desktop and a phone; the sound's card downloads at 1200 × 630 with its face, its name and its patch inside (PNG and SVG); after a reload every row draws the same face |
| `faces_presets.spec.js` | On an engine slowed four times, the warm start's cards are drawn from the app's own file of the presets' faces (`preset-faces.json`), each card under its preset's key, while PERFORM's first measurement is still out and with no preset's face asked of the engine (the milliseconds from the card shown a budget); every PRESETS row is drawn from the file, those out of view while the page is idle, before any is scrolled to, and the rows at the list's head and foot each from its own preset's face, with none asked; a preset row's face is the worker's own face for that preset (the key its slot is drawn from) and the file's bytes are the ones the worker renders in the page's wasm; with another build's file (its namespace not the session's) scrolling PRESETS asks for the rows that come into view, none with a face before, and draws each; a preset opened while preset faces wait is answered with at most the face render already running ahead of each of its two requests (a face counted as it reaches main, so the open's window allows one more still on its way when the open was sent), and the faces were still waiting when it was answered and go on landing after it (an order through the tap) |
| `budgets.spec.js` | The response-time budget: the timing marks exist; a preset's controls, and a warm-start pick's, are live in the task PERFORM names it, wired from the shipped file (the app's `perform-wired` mark); the engine is asked to measure the warm start's nine cards as they are dealt, the picks first in the order made after each pick, and none once *teach it* closes the card; a pick puts the next pair up in its click's own task with no deal for the table asked for, and the duel's ▶ sounds in its own with no render asked for, in a seeded session and in one with no seed in the address (whose deals never wait for more sounds, #211); on the reference profile (`@slow`), *teach it*'s first pick, a bank row, a preset never played, a duel card's body and a map dot each reach the voices in their click's own task (the app's `voiced` mark, and the sound's name or id), and for the dot TASTE's card has it in hand in that task (#306). The seconds are budgets, recorded and judged nightly: ≤ 100 ms from the click or *teach it* to the controls live, and from each click to its sound under the keys; 0.3 s, 0.15 s |
| `perform_controls.spec.js` | Half-closed controls stop at centre, XY axes (in the well's XY mode), and that it is measuring is said |
| `perform_open_early.spec.js` | With the engine's messages held: a Keep while a patch is still opening is refused and says why; the preset clicked last is the one opened; an open that cannot complete puts the voices back on the rack |
| `perform_struggling_audio.spec.js` | On an audio clock the spec writes: one that falls behind puts the protections on past the audio's warm-up (`strain` to the worklet, once), and a key held makes room (`make_room` to the engine worker), once each way through a second key over the first; HOLD keeps room made until it is switched off; a clock that keeps time says neither, with the note sounding (the worklet's half is `apps/web/tests/worklet-blend.test.mjs`, the worker's `tests/worker/room.test.mjs`) |
| `perform_instant.spec.js` | With the shipped file blocked, the player's cache: a revisit wired from it, after a reload too (the app's `perform-wired` mark says *cached*, not measured again; 0.5 s and 1.5 s are budgets), and a preset opened before wired from the click with every message to the engine held; a preset opened, or a patch measured, just before a reload is remembered after it (both caches are written as the page is left); a spare offer lands at once (B holds it by the end of the press's own task, and the press asks the engine for none); a kept wiring stamped by a build before the render namespace (a new quiver) plays at once, is re-measured, and is replaced |
| `perform_next.spec.js` | A spare grows while B holds an offer, so N's next is as fast as Offer (B holds it by the end of the press's own task, and the press asks the engine for none); a heard pass has UNDO (B back, nothing recorded) and counts after its window; an unheard pass says it was not counted |
| `perform_wander.spec.js` | Wander's first move ~1.5 s after it is let go in a new zone; its own drag is not a touch; zone ticks; the *ideas* zone; its value's words and its tooltip carry its zone and what it is doing there and count down, and so does the line over the dials while it is held; what PERFORM says of the sound to a screen reader keeps to the sound; its tooltip and how it works say a tap freezes it; that tap stops a glide where it is, and a walk still out when Wander comes off the panel moves nothing |
| `perform_recentre.spec.js` | A re-centre glides home with a fading ghost; a background re-check with the same knobs leaves a turned control where it is; a MIDI pot on Blend is let go when an offer goes, and takes the next one's switch again from Yours; a control or the XY pad held still through a background re-check, or a Take's measurement, is not moved and writes nothing to the voices, and the wiring lands on it no sooner than 1.5 s after the release, on the page's clock (#304); a control sweeping by ear (↵) through Glass Pad's background re-check ends where it began, every knob where a sweep leaves it, and the re-check lands only 1.5 s after the sweep's end, on the page's clock, stopped (#481); ↵ again mid-sweep starts it over and it ends where the first began, a press mid-sweep takes the control back there, the clock stopped, no sweep is logged as a turn, and a turn made with the arrow keys before a ↵ is logged once; a pad pressed a moment before a sound opens, or the page's first moment after a reload, does not hold back its kept wiring |
| `perform_wire_time.spec.js` | A pool sound taken into PERFORM plays its guess within the 100 ms budget, and its measurement lands on it (#290); a control held through the switch from guess to measurement is not moved; a graft is judged on its own tree; a control or the XY pad held through a sound's first measurement says it turns after you let go, then once let go that the controls turn in a moment, and is wired no sooner than 1.5 s after the release (#304) |
| `perform_teaches.spec.js` | An offer heard and answered is a pick; unheard, it is not |
| `perform_offer_latency.spec.js` | With the page's own `later` work done (the shipped wiring's re-check, the page's spare) and then a very long spare offer growing, a Keep on the panel says so within max(4 s, six measured steps), the spare still growing before and after it (the page's CPU is throttled 4x, which need not reach the engine worker, so the bound rests on the measured step). A pick and a `retire` during a spare, and an Offer while the guess waits for its crew, are the worker's (`tests/worker/`) |
| `perform_palette.spec.js` | The palette places, hides and orders up to eight controls, and the panel comes back after a reload; a placed control is measured with the panel's set (asked in palette order), keyed by that set, and is `waiting` and says so in its tooltip while it is; each knob wears its own control's wiring and an aimed offer names its control by palette index on a panel in another order; How it works lists every placed control and opens on the one last touched, its name whole in a row too short for all eight; a row's mark never moves its name; Wander comes off the panel, still, stays off through a reload and goes back on |
| `perform_offer_moments.spec.js` | B grows from the sound's face in the well, a taken B fills and goes into the face, a passed B folds back into it (each motion's keyframes against the page); an offer taken unheard becomes the sound and records no pick (no `perform_record`), and taken heard records one; a heard Take kept as new inside its eight-second window is recorded after the keep with an `asOf` below the kept id, so it does not judge the kept sound |
| `perform_stage.spec.js` | ⇧F enters stage mode and ⇧F or Esc leaves; Space plays in it and it draws only while sound plays; F alone is still a note; ⇧F is stage mode in PERFORM only and the accented F in PATCH; Tab stays inside it and focus comes back on leave; a refusal said in it is in sight, clear of the wordmark, its lamp and the × at 375 px too; ⇧F to leave and ⇧F straight back, while the browser is still taking the screen back, leaves the new stage on once that exit lands, and on the whole screen again, and stage mode left before the screen has filled hands it back (each says in its annotation `race` whether its second ⇧F came in time to race; which stage each grant and exit belongs to, in the orders Chromium was measured answering in, is `apps/web/tests/perform.test.mjs`'s, #575) |
| `live_faces.spec.js` | A held key lights the face of the sound you're playing (its `.face-live` layer) at PERFORM and at PATCH's OUT, and once the key is up it is cleared; an EVOLVE card's ▶ lights that card's face and never the other's; the sound's mark on TASTE's map lights while its phrase plays; the face in flight between the levels draws the live outline (in silk) while it flies; under reduced motion no layer is made while a key sounds and no face painter is started (no idle probe either, which in Firefox would start one); a page whose paint of a face measures over budget while it is idle (its glow's strokes off the page and its strokes on a live layer slowed 3 ms each) starts one face painter before the first key, and the layer is born showing its pictures, lit, with nothing handed over and no stroke on a live layer on the page; at the Air's Retina scale (×2), a loop whose page paint gets over budget as it is played, handed to the face painter (`live-paint.js`, a worker) mid-sound at the first frame after the painter is up, the painter started by the last of a window of timed frames, and a loop whose idle probe was over budget, painted by the painter from the first frame, each show the same pixels, frame by frame, through the hand-over, a resize, the sound's fade and the trail cleared, as the same frames painted on the page throughout; on the reference profile at that scale the loop's own time a frame (median; a call that finds the painter busy only waits, and is not one), the live faces' share of the main thread (the loop's every call and showing the painter's pictures) and the longest task while a key sounds are budgets, with the frames painted on the page and sent to the painter, the frames before the hand-over, the painter's own time a frame, the frames it paints a second, how many of the page's frames after its reading a frame is shown, the frames painted on the page since boot before the first went to a painter (their time) and where the painter was started (in a frame or at the idle probe) recorded beside them; and there, the key held until three windows of frames are read, in both browsers, a live layer is stroked only in the loop's call that read the signals and a painter started in a frame is started only once a window of frames was painted on the page, where the faces are painted (Chromium on the page, Firefox in the painter from idle) being a speed, recorded and not asserted (that each signal is read once a frame and each sound measured once, the loop idling in silence and never running under reduced motion, stage mode's drawing at full size, the switch between the page and the painter (the idle probe over budget before the first frame, its second timing in an idle callback of its own, asked for only when the first was over, nothing moving in between and a sound played meanwhile handed over as it stands, and no probe under reduced motion or with no painter; then over budget for the median of a window, never on the fade alone, never back), and the painter taking up each layer as the page left it, or painting it from the first frame after the probe, and making the page's calls in the page's order with one frame in it at a time, its faces handed back to the page when it fails or a hand-over cannot be sent, and every picture no layer will show let go, are `apps/web/tests/live-face.test.mjs`'s) |
| `explain.spec.js` | Each control on the panel opens its figure (by ?, by its chip, from the switcher and the arrow keys), asked of the engine for that control on the sound in hand, and a view change puts it away; every one of the palette's eighteen opens its figure (`@slow`); a control asked about before it is measured answers once it is, a search control too; a turn with an answer open asks at most twice; Space plays with an answer open and in the lesson, after a click on their buttons too, and NEXT takes Enter only; the lesson says why a render failed (injected), draws and plays nothing for it, says when the filter goes after a sound with no room, and asks nothing more after the sound itself fails; ? opens ⌘K's list once the pointer has left a control a mouse turned, and never opens it over an answer; a long press on a touch screen opens the answer and a moving finger does not (CDP touch); with a bank of faces, BRIGHT's figure and the lesson draw the sound's face from the portrait's own; with no answer or lesson open, a pressed Offer grows with no explain request sent, and an answer put away cancels its waiting request (answered as `cancelled`); `AURACLE_CPU_THROTTLE=4` runs them at a quarter speed, the engine worker too (the fixture's boot); a figure's sentence is built from the worker's reply (BRIGHT's center, made and turned) and follows its control when turned; the lesson on filters renders the sound in hand, its cutoff's readout is the reply's and the filtered top sits lower, and another sound gives another lesson; on the reference profile the lesson's cutoff is heard as it moves: every drag move sets the browser's lowpass in its own task at the handle's Hz (a budget from the move reaching the page; the time from the event's own stamp recorded beside it), 3 dB down at its cutoff, its curve dashed amber with no measured curve while the filtered renders are held (`app.hold`), and once released the render for the cutoff held takes over, the measured render's gain at 1 and the live path's at 0, the measured curve in the guess's place; no guess is drawn at a refused cutoff or for a sound that never rendered; under reduced motion a step's shape is drawn in the click's own task while the lesson plays, and the cutoff's mark is on the shape before its render lands; under reduced motion a figure is drawn whole and holds, and with motion MOTION's runs; asking moves no control's or bank row's label |
| `perform_aimed.spec.js` | A search control's offer is asked for aimed (control and way), and the line over the dials says how far it moved, in amber; the Offer pad's offer is not aimed |
| `perform_lean.spec.js` | PERFORM under the model view (#140): before the first fit the view asks for each control's lean (`perform_lean`, the panel's set, no overrides) and draws none; after the warm start's fit each control carries its lean, a settled one solid toward the end it names (*it leans brighter*, the dot on that side) and a guess dashed with a "?" (pinned with `app.amend`), the engine's own leans drawn as their intervals say; nothing is asked again while nothing changes, a rating asks again and its answer is drawn, and at rest the arcs and words go and the dials' own words come back; a taste file with nothing taught in it, opened over PERFORM, asks again and the engine's `null` takes every lean away, and the view toggled brings none back and asks nothing; a capture's new audition clip of the input it reads asks again for the lean of a sound in hand that listens (the microphone stubbed, `audio_in_stub.js`); the sound in hand changing under the view asks again, of the new tree: a drift's glide landing (the walk answered by the spec, `app.stall`) and PATCH's knob write landing after PERFORM is back in sight (`app.hold`) |
| `perform_circuit.spec.js` | A knob turned in PERFORM is drawn performed in PATCH |
| `perform_truth.spec.js` | Half-closed rings on the open side, said in each one's tooltip; a control being measured is dim, never the search look, and never grafts, and is `waiting` only while the measurement runs, not while it waits for the hand (another sound opened with Motion held) or for the engine's turn (the request stalled); first steps name a control that turns; choosing an XY axis gives the keys back; search controls spring back; the offer after a pass comes at Yours; a drift's re-check is background; a stalled shipped-wirings fetch still lets a preset be measured; a re-check or a first measurement the engine never answers (an injected `engine_error` naming its `req`, the engine slowed fourfold so it is still out) is let go, the line over the dials and the live region saying it couldn't re-check or measure the patch, and so is a measurement asked for before the engine has booted (its `init` stalled by the tap, a patch handed to PERFORM as `tree_json`, the worker answering `not_ready` with the request's `req`); after a crash (the engine poisoned, every request answered with a fatal `engine_error`) no spare is asked for by itself and a pressed Offer is not sent, the line over the dials saying the engine crashed; an offer whose walk crashed the engine says so there even when its own empty reply came before the crash (a worker from before the worker answered a trap with the crash alone, which `apps/web/tests/worker-perform-replies.test.mjs` pins); a module the engine fails to add (an injected non-fatal `engine_error` for `perform_graft`) is said to have failed and grows no offer in its place |
| `patch_truth.spec.js` | An unplugged socket goes quiet and reads EMPTY; a knob turned in PATCH keeps its value with no ghost, and PERFORM plays from it |
| `patch_audible.spec.js` | Measured at the output: a VCO's wave cycled in PATCH has each wave's harmonics under a held note and on ▶ and Space; a selector changed under a held note keeps its level while the engine renders it (nothing reaches the voices before the reply) and plays at its measured makeup once it lands; a knob whose check finds a runaway is muted, as the alarm says, until a check passes; a selector whose check fails is not applied and the alarm says so, and a knob turned after it is not muted for it; an edit's reply leaves alone the makeup of a preset opened from memory while the edit rendered; an undo and a redo of a selector reach the voices at their measured makeup, so a held note's level holds while they render; a cutoff turned down lowers the centroid live and on ▶; ▶ or Space pressed while the edit is still at the engine plays the edit, not the sound before it; Space in PERFORM and EVOLVE plays the edited sound, waiting for an edit the same way, and the sound in hand in the header says it waits from before the edit lands; that waiting ▶ is lit before the edit lands (100 ms after the press is a budget for each), and a second press, Space, another ▶ or leaving PATCH takes it back; Space with ▶ disabled says why and plays nothing |
| `audio_in.spec.js` | AUDIO IN, with the browser's inputs stubbed (tones per fake device, never a microphone): the browser is asked only when AUDIO IN is added, and says what for while it asks; a refusal keeps the module, silent, with ASK AGAIN; each device opens once and fans out to every module reading it (and the input menu reuses it); a tone in is heard at the output with no key down once MONITOR is on and not at all while it is off (a key held or not), monitoring is off after a reload and a sound that listens opens its input without a prompt; the first listen captures a clip of that input the engine takes as input 1's own (every other input still on the reference), NEW CLIP another; with two inputs each is captured on its own first listen (input 2 waits, armed, for its own signal) as a clip of its own, and NEW CLIP on the module the keys don't read captures that input; each input's clip is saved with the session (none as every input's) and after a reload each input hears its own again, and is not captured again by itself; a session saved before inputs had clips of their own (its one clip as every input's) captures each input it reads on its first listen, the one the clip came from too, and none again once captured, and saves each input's own beside the old clip (what the worker answers, and the farm handed the phrase with the clips, after a capture or a restore, are the worker's, `tests/worker/clips.test.mjs`, `farm.test.mjs`); a refused capture is not taken again by itself while its input is still on the reference, and NEW CLIP takes another; an unplug silences the module and says so, a replug plays again; the browser's `default` is numbered as the input it stands for when only the list's "Default - X" names it; the square draws the input's live face while it plays and nothing, level included, once it is unplugged; an iPhone is told that the page records before it asks for an input, and that it only plays once none is open |
| `audio_in_takes.spec.js` | TRACK and CAPTURE, on the same stub (`audio_in_stub.js`): both in the module rail, and placing TRACK asks for an input; a tracked sound monitored plays from the input with one voice, and keys over it sound as voices of the tracked note (held, the output's RMS sits within −3 to +11 dB of the tracked voice's: four voices at one pitch sum by phase, so the 440 Hz bin can't carry a band) and stop with their keys (the level after they are let go is the tracked voice's alone); CAPTURE's RECORD puts a take of its input in the sound as an edit, the module says its length, and a key plays it; a STOP the worklet answers with no frames sends no take and says nothing was recorded (the worklet's own half, exactly, in `apps/web/tests/worklet-take.test.mjs`); moving to another sound while RECORD is lit stops it, and the take lands on neither sound, while a keep as new is the same sound and the take lands on it; a sound whose take couldn't be read is kept safe under *kept safe* and RECORD AGAIN brings it back into the pool, waiting for its input to open (held open by the stub) and recording that input while the bench reads another; a refused input says so and records nothing; the bank's cursor reaches a sound kept safe past the pool's last row, and Enter presses RECORD AGAIN; AUDIO IN's and CAPTURE's buttons are on the rack's keyboard walk (the arrows reach them after the knobs, a hidden one is passed by, Enter or Space presses them, Escape backs out to the plate, and the focus stays on RECORD through the redraw its take makes) |
| `patch_guess.spec.js` | The model's guess for the next module, read as the worker posts it: the top guess drawn at its socket with GUESS · ‹module›, its reason and forecast in the model's italic (and *it may not help* when its lower bound is under zero), the rail's mark beside its name without moving the name; a skip shows the next guess, not that family at that socket; adding it sends the guess with the edit; ⌘Z of an added guess counts as a skip; nothing before the warm start (`no_taste`), with no render crew raised for it; every candidate ranked on a crew; a skip made after KEEP AS NEW still holds when the kept sound is opened again; a new patch's skips are not the sound's it was started from; a guess added after its socket was filled is refused with the engine's reason; a guess asked while boot's crew is still filling the pool waits for it and is then ranked on a crew, every candidate |
| `patch_cables.spec.js` | Each audio cable's light and level mark follow the levels `cable_levels` posts, one per cable, keyed `from>to` as the rack draws them; modulation cables carry neither; never more than one probe at the engine; a knob drag asks for one probe after it settles, its marks hollow until then; every paint of a new structure before its levels arrive is unlit, with hollow marks; with two sounds opened right after arriving in PATCH, every probe and guess goes out with no open on its way and at least the quiet window (`ARRIVE_MS`, 1.2 s) after arriving and after the last open landed; an edit's redraw keeps the levels last measured, with hollow marks, until a probe lands. A modulation cable says and pulses at its modulator's rate, read from the browser's own animation: an LFO's, a sequencer's step, SYNC's at its tempo, PERFORM's while it plays the knob (with the modules drawn without knobs too), at every step of a turning knob with no jump in its turn, and back on undo; none past three a second, for an envelope, or under reduced motion, and one that starts again starts from the still cable's strength. While a note sounds a quiet cable keeps moving, and a level that lands after the note ended is not drawn. The rules (light, bars, what a reading of the meter says, one rate or none) are `apps/web/tests/cables.test.mjs`'s, and that the audio thread names its taps again for a new patch `worklet-meter.test.mjs`'s |
| `patch_motion.spec.js` | The rack's motion, read on every frame of it, from the frame its build lands to the first frame at rest: a sound opened over one it shares no module with fades up where it lands, with nothing of the last one left to fade out and its amp in its own place (the cable into it a curve on every frame); within one sound an insert still slides the amp from where it was, NEW PATCH fades out what it took as the amp slides along, and the two ways back, ⌘Z past NEW PATCH and BACK TO ‹name› (the sound on the bench opened again), each slide it back as the empty socket fades out; through every one of those slides the cable into the amp is the curve it rests in on every frame, though the insert, ⌘Z and BACK TO slide the amp past the module newly plugged into it; and a cable already on the rack is never a curve drawn backwards: switching a layout by hand to chain, with the amp put behind every module, the cable into it keeps its right-angle run below the plates while the amp is behind its source, and is a curve at rest; and what sits on a cable moves with it: through an insert and a switch from chain to compact each audio cable's level mark is on its cable's middle on every frame, and a modulation cable's words beside its middle, as they are under a module held mid-drag by hand |
| `patch_from_nothing.spec.js` | NEW PATCH leaves one empty socket and the amp, named *New patch* and counted in its caption; modules added from the rail; a processor deleted and put back with the toast's undo; a source deleted leaves its socket empty; CLEAR and its undo; BACK TO ‹name› reopens the sound, and NEW PATCH brings the new patch back; ⌘Z past its start ends it; Esc on a plate button (CAPTURE's RECORD) backs out to its plate and keeps the new patch |
| `patch_sheet.spec.js` | On a coarse pointer, a tapped module opens a sheet with a row for every knob the engine describes (a slider with − and + of at least 44 px, or the setting's choices); + edits the knob through the lane, a choice sets a named setting and the arrows move between choices, focus goes into the sheet and leaves it with ×, a tap on another module opens that one; an AUDIO IN in the patch is drawn with its three settings, and its sheet has them; a tap on a plate button (CAPTURE's RECORD) presses it and opens no sheet; on a phone a finger on NOISE's or LFO's name (the narrowest plates) opens its sheet and locks nothing, at 1440 px a click there locks nothing, and the lock dot beside each one's setting still locks it, by finger, by mouse and by <kbd>L</kbd> |
| `patch_model_view.spec.js` | PATCH's model view (Plan-008 C2b), with a pinned fit: nothing of it at rest; held ⌥ and a tapped MODEL show the belief line in place of the subtitle, a lean edge only on the settled family's plate, one worth chip per family (two VCOs, one chip, *shared by 2*, a guess dashed), the ranking's runners-up with their lower bounds, the patch's parts in the readout and a selected module's lean in its line; letting go rebuilds no plate; no "lens" in what it shows (`@slow`); under the view a new patch's subtitle and sound A's in TEACH keep their states after the belief line, after a "·"; with the bank's largest style and the bench's apart, the leans, the worth chips and a module's note read the bench's (`@slow`) |
| `patch_facts.spec.js` | PATCH's four engine facts: the face without the selected module is the worker's face for the patch with it bypassed, and the only source says *silent without it*; What goes here? sends `at` from the ⋯ and from Q, draws the ghost at that place with its place words, Esc returns to the output's guess, the line's × sits outside its live region and takes a press the answer lands under, and Enter takes exactly the ranked edit (`@slow`); a ⚡ child shows *from Reese · N changes*, its ticked modules and seed pointers as its `LineageEvent` says, gone after an edit and back after undo to as opened (`@slow`); the readout names the PERFORM controls PERFORM's measurement says turn a knob, and a module's, every word of it drawn at a laptop's size |
| `patch_locks.spec.js` | What ⚡ is told of PATCH's locks (#668): after LOCK KNOBS every address but each empty modulation slot and its depth, the same after a turn, CLEAR LOCKS and ⌘Z, and after a reload; L lets a module go, and locks that module alone; PERFORM's spare offer is told the same, and one ready, or still growing, when the knobs are locked is dropped and asked for again under the locks; on Flint, which has no empty slot, ⚡ after LOCK KNOBS says to unlock something, and after CLEAR LOCKS to try again; and on a taught session, after LOCK KNOBS on Glass Pad, ⚡ breeds a child with the same modules, more of them, and a render that differs (`@slow`) |
| `patch_keys.spec.js` | PATCH's keys (Plan-008 C2a): ←/→ walk the modules in signal order and Home/End reach the first and the amp, from a module or with nothing in focus; ↓ goes into a filter's LFO and ↑ back out; Enter goes into a module's knobs, ↑/↓ turn one, the arrows stay inside the module, Esc goes back to it and again leaves it, and ⇧Home fits what ⌘= zoomed into; F2 opens the structure menu, and Esc closes it with the focus back on the module, still selected, until the next press; Delete on a two-input module asks which input survives and deletes nothing yet; Esc walks out of a new patch one thing a press (the module, the catalog, then back to the sound), and the scope panel or KEYS ⋯ open over it goes first, that press sending no `edit_begin`; a module in hand takes the arrows to choose a socket and Enter places it; the keys yield to the catalog's search, and the note keys still play on a module; Home and End stay VOL's slider's, and under KEEP AS NEW's comparison Home and Delete reach nothing behind it; the layout menu takes the first Esc, the selection the next and the catalog the last; the selection follows the module when an insert before it moves its key |
| `words_clear.spec.js` | No words are drawn through or over others at PATCH and LEARNING (on a phone, the part LEARNING opens on), at the sizes a browser leaves (`screens.js`: five phones held upright, two on their side, two tablets, two laptops), at rest and under the model view, and on a phone with the keys up; at PATCH also with a module selected in each, whose line still reads along the well's top with the keys up, and with the player's hand moving the rack; once on a first visit, before anything is taught, and once with a long patch and the model's guess drawn. The words are measured as drawn (`words_drawn.js`), any sound will do, and the rack keeps at least 90 px and a module's whole name at every size. The other levels are rows its table gains as their words are cleared |
| `patch_little_room.spec.js` | PATCH's lines where the screen is a phone's or a tablet's (`screens.js`), after a warm start and with the model's guess drawn: what to do next is 44 px or more each way for a finger, a selected module's line reads whole and fades where it goes on, and turning the model view on moves neither the rack nor what it shows, its worth chips all in reach of the row's scrolling; the well's top line says one thing at a time there and in a narrow window (what is in hand, a place asked about, the selected module, the guess), with 44 px each way around both × and ▶ where they are drawn (hit-tested, nothing scrolled in), the price beside them whole, and the guess a live region throughout; the first edit on a phone on its side moves neither the rack nor what it shows, and with the edit bar up the rack is back in its place after the keys come and go and after PERFORM; the line under the name swipes clear of its fade; a module reached with Tab or the arrows is brought into the well by the camera, a tall one by its name; with the keys up on a phone on its side the level ends on the screen; on a laptop the wheel and the arrow keys scroll the row, a module's line under the model view reads to its end by the wheel and by PageDown and keeps its place as a fit lands, and the guess, its two faces and its runners-up lie over no module wherever the rack is moved |
| `space_after_a_click.spec.js` | A click leaves no focus on the wave or filter-mode chip, and Space then plays and leaves the chip alone (the second Space stops it: the app stops the phrase's source, and the output goes quiet); a chip reached with the keyboard cycles on Space and Enter and back with Shift, its name carrying its value and each cycle read out; in PERFORM, Space plays after a drag on a control, a click on the XY pad, and a tap on Wander (which stays frozen) |
| `midi_announced.spec.js` | A MIDI knob that claims or learns a control is announced in a sentence (*CC 74 now moves Bright, the first free control.*), the later replacing the earlier |
| `keys_for_the_platform.spec.js` | ⌘K's button and the keys its list prints (⌘Z, the levels' ⌥ digits, TAKE, PATCH's camera keys and redo, booth mode's New visitor), and the tooltips of the minimap and the levels' stops, print ⌘, ⌥ and ⇧ on an Apple platform and Ctrl, Alt and Shift elsewhere |
| `responsive.spec.js` | Warm-start ▶; teach it opens PERFORM named at once; Take keeps its controls, and once the engine answers the taken offer's measurement (waited for within `offerBudget`) PERFORM stops checking (`@slow`: up to minutes on CI with a heavy offer); a Take's measurement, kept from the engine so it is still out, is retired to the background when PERFORM goes to PATCH and promoted when it comes back (`@slow`, for the offer). The player answered first while PERFORM measures, and what `retire` and `promote` do, are the worker's (`tests/worker/`) |
| `booth.spec.js` | Attract plays in PERFORM, hands over on a key, and teaches nothing; with seven controls on the panel the hand-over leaves the seventh alone; a first visit’s steps wait while its band is up |
| `model_view_esc.spec.js` | Esc closes the nearest thing first and a tapped model view last, outside PATCH too: PERFORM's XY and How it works, ⌘K's list (opened by ?), the scope and picture panels opened from ⌘K (pressed from their ×, not a drop-down, which keeps the view up by itself, and the focus back on ⌘K's button) and a sound's card on TASTE's map each take one press and leave the view up, and the press after ends it; KEYS ⋯ or a bank row's ★ over XY goes first and XY stays; either panel over PATCH's selected module goes first and the module stays selected for the next press; XY goes from an axis's drop-down too |
| `model_view_tag.spec.js` | The model view's tag (#525), held up with ⌥ over PERFORM with the sound boot deals, then at each level with Glass Pad moved from home (KEEP and BACK up), at 1440 × 900, 1280 × 720, 820 × 1180, 402 × 725, 390 × 844, 375 × 667, 320 × 568, 874 × 330, 844 × 390 and 667 × 331 (there with its words 6 px wider, as another platform's text is), the phones with the keys up too: no word on the page, no control and no picture (EVOLVE's cards and small map, TASTE's map, LEARNING's panels, PERFORM's faces, PATCH's rack) is under it, every one the page shows measured rather than a list of those the app keeps clear of; where it stands (the header or one of the level's own lines; on PERFORM with the keys up the first steps' pill or aside, and the pill at 320 × 568 and 667 × 331 with the keys down; aside over PATCH where the belief line shows); its words whole, its LED beside them at 1440 × 900; and a line it takes keeps its box while unseen and is back once the view goes. On a phone: MODEL tapped on, EVOLVE's line back once the tag has settled, and a pick made after does not hide it again; the same once the model has fitted; the focus on EVOLVE's *see what changed ▸* keeps the line, the tag aside; at 320 × 568 the stars and the cuts left out of a long count, no word cut short and all of them in the status; and on PERFORM at 375 × 667 with the keys up, the pill makes way and is back, but not while it says the first steps' closing line, whether the view is their last step or a note played under it is. With the view held up at 402 × 725, a press on a place, or on the switch, gives the level left its line back in the click's own task, and the tag takes the line of the level reached in the task the move lands in (EVOLVE, TASTE, LEARNING); and at 1000 × 400, PERFORM scrolled past its lines, it takes the pill's place, or stands aside once the first steps are done, and is back on a line scrolled back; at 1440 × 900 a toast on the header's line hides the tag there until it goes, its words still a status. CI runs it in Chromium |
| `header.spec.js` | The header (#770), at 1440 × 900, 1280 × 720, 1180 × 746, 820 × 1106, 874 × 330, 667 × 331, 402 × 725 and 375 × 547, off Apple platforms: with main.js held until the first frame is read, every control of the line, and of the foot of a window held upright, and the bank's tab words stand where they stand once the pool is whole and while POOL's *+N* is up, and no part of either is reported moved (`layout-shift`; none in Firefox or Safari), with every font the page does not preload held until those boxes are read and a stand-in half Plex Mono's width until then (#521); with a long name and ⚡ held from the engine, no control moves, the places and the switch among them, but the end of the name on a phone held upright (on a small one the name gives way to the face alone), nothing overlaps or runs past the window, no word is cut but the name, each control paints 28 to 36 px and answers a finger over 44, the Stop is there and sends one stop, and the sound's sheet says the job in full; a refit on a phone is the lamp, and the sheet its words; what has no Stop on a phone shows ⚡ in its place, and nothing moves as the Stop comes or goes (four sizes). At a desk: Tab in the order drawn; both sheets within 100 ms (a budget), the arrows through …, one Esc for the sheet alone and the focus back only to a button it came from; stars and Save by press and by key, for the sound in hand; a job's words at every frame of a move and through a generation; *Plain controls* kept across a reload; the level's film in … and in ⌘K once a list is served, and none under `?film` or with no list |
| `home_screen.spec.js` | Opened from an iPhone's Home Screen (#817), at 430 × 873, 402 × 725 and 375 × 547: at every level, with a message up and in stage mode, what the top of the page is drawn on is pinned there, as wide as the page, over 10 px tall and as solid as the page's ground, which keeps some versions of iOS from blurring it; and a page scrolled by the clock's height, as iOS 27.2 does to a turned phone, is back at its top two frames later, or, while ⌘K's field is in use, once it is left. A zoomed page and one under a keyboard are `apps/web/tests/hold-page.test.mjs`'s; the blur and the turn themselves only an iPhone shows |
| `find_keyboard.spec.js` | A phone's keyboard up over what a finger searches in (#835), upright and on its side: ⌘K's list ends above the keys with its field and first row whole, appears with no entrance, and takes a swipe only while it has more to show, which stays its own; the bank's last sound comes out over the keys. The keyboard is only said to be there (`visualViewport`), at the heights an iPhone 14 Pro Max showed; what Safari does with a swipe was looked at in Apple's simulator |
| `toasts_keep_clear.spec.js` | A toast on the header's line (#770, #517, #604), at 402 × 725, 375 × 547, 874 × 330, 667 × 331, 320 × 568, 349 × 700, 820 × 1106, 1180 × 746 and 1440 × 900: a pick's receipt at every level within the header, its words whole with nothing solid drawn over them (#817) and its action reached from end to end, over no control but the sound's name (and the switch and … on a phone held upright), every other control of the line reached and seen; on a phone on its side just under the line instead, its left edge the capsule's, over nothing on the line and never over EVOLVE's PLAY and PICK, the keys up or down, and gone at the end of its time; under 350 px wide on the switch's row, over it alone; the same while a generation runs, with Stop reached, and Stop's press sent under the longest refusal; a press that began on the name or on ▶ before a toast came opens the sheet or plays, the name has the presses there as the toast comes and is back, seen, in the task it starts to go; the bank's sheet opened under a receipt has every control clear and the receipt's action works over it (six phones); its action works over the sound's sheet and ⌘K's list, and a toast said in the sheet is in it; a finger's swipe up puts it away, on a phone on its side off PATCH's ⚡, which takes the next tap (Chromium). The queue is `toasts.test.mjs`'s, the places and the moments `toast-view.test.mjs`'s |
| `shell_levels.spec.js` | The levels (Plan-008, ADR-017): the app opens at PERFORM; the three places (from another, the first half; where you are, the other half), the switch, ⌥1–3 as the places, ⌥↑/⌥↓, ⌥←/⌥→ and the arrows, Home and End on a focused place or half move between them, one section `.on` once each move has landed, its place alone `aria-current`, its half alone pressed, `#where` saying both; ⌥4 and ⌥5 do nothing; a text field and a modal (⌘K's list) keep ⌥ and the arrows, and ⌥ alone is taken; each place says its name, and its key in its tooltip and `aria-keyshortcuts`, and each half its name and what it is; Space plays the sound in hand at every level and the header's ▶ lights; a reload, a level's hash and a saved `"play"` open the right level; KEYS ⋯ reaches every control that left the bar, is lit while one plays differently, and folds on Esc or a press outside the dock; the places and the switch cover no control at any level at 820 × 1106 and at 1000, 1080 and 1440 px |
| `bar.spec.js` | The bar (RFC-012, #782), at 402 × 725, 375 × 547, 874 × 330, 667 × 331, 820 × 1106 and 1440 × 900: Perform, Evolve, Taste in that order, neither the places nor the switch moving a pixel from level to level; a press lights its place and half by the next frame (a budget, 100 ms), and one that slides off goes nowhere; the one you are at has a line under its word, and an edge in forced colors (Chromium and Firefox); with the places at the foot, every control of every level given the keyboard and none then under the foot, the first-steps pill over it, and the bank's sheet and stage mode over it; on a phone held upright the keys open over the foot, nothing in it moves by a pixel, one spot opens and closes them, there are 8 px or more between a key and what answers for a place, and a finger that strikes a low key and slides down onto a place plays its one note and goes nowhere (Chromium's touches). Where a press leads is `shell_levels.spec.js`'s, a finger's room `small_buttons.spec.js`'s, a press beside a held key `second_finger.spec.js`'s; the part alone is `apps/web/tests/bar.test.mjs`'s |
| `shell_zoom.spec.js` | The zoom (Plan-008 C3): however soon a second move follows (0, 40, 120, 300 ms), once landed one level is `.on` with nothing left on any section, both moves say they landed and the last whole, and with no gap the first says it was cut; the face's flight ends within 2 px of PERFORM's well face and PATCH's face at OUT as drawn; under reduced motion a move is instant in the click's task and no `.zoom-face` is made; with the engine's faces held the levels move and nothing flies; ctrl and the wheel over the rack zoom its camera and leave the level, ⌥ and the wheel move a level over the rack too, one a turn, and ctrl and the wheel elsewhere move one; at 1000×600, ⌥ and the wheel scroll PERFORM where it can scroll that way, under the model view, which stays, and move a level where it can't; two touch fingers spread zoom in and closed zoom out, and over the rack move nothing; at the end of the axis a level key nods the bar; a pool row clicked at PERFORM or at LEARNING opens its sound there with no move, and its face flies from the row to that level (to PERFORM's well face within 2 px); an open from the bank at PERFORM, sampled every animation frame (#522): the face is flying in the click's own task while the header's name already names the sound, the well and the header's chip keep their face until it lands and show the new one, decoded, the frame it is gone, and no frame shows either empty, two faces in the well, or the new face at rest in the hand while it flies; a sound picked in ⌘K's list flies the same way from its bank row, which the bank shows whole; a preset the pool doesn't hold, opened from PRESETS, flies the same way into the well while the engine loads it; an EVOLVE card opened by its body flies its face from the card into the chip the same way, and so does ↓ patch as the levels move to PATCH; a second row opened 40 or 120 ms after the first, while its face flies, flies alone: one face lands, and the well and the chip show only the picture they had and then the second's, never the first's; one clicked at PATCH, with every faces request 4 s late (`app.delay`), flies in the click's task to the header's chip, no frame shows the rack's head naming the new sound over OUT's old face, and OUT ends showing a new picture, decoded, of the chip's face; under reduced motion nothing flies and the well and the chip are never empty, the new face in place of the old |
| `cmdk.spec.js` | ⌘K, the one list (Plan-008 §2.4): ⌘K and Ctrl K open it at any level, the focus in its combobox, This level (the level's own commands), Anywhere and Sounds in that order, the first row chosen and named by `aria-activedescendant`, and ⌘K again closes it; opening and filtering are budgets (100 ms, ADR-025), read inside one `page.evaluate` from the key or the letter to the task after the frame that shows it (the slower of two letters typed in turn); the key draws the rows in sight in its own task (the first chosen, each row's `aria-posinset` of `aria-setsize`, the foot inside the dialog) and the rest after, the list's box and scroll the same while it fills as whole, ↑ from the first row choosing the last and a wheel drawing the rest at once; at TASTE, a letter typed in the same task as twenty ↓ puts the list back at its top, its first row chosen and in sight, and the next frame holds only the rows in sight; typing ranks a label's start first (*patch* puts PATCH's level ahead of *Download this patch*, the letters marked), ↓ and ↵ run the row chosen, and with nothing found ↵ runs nothing and leaves the list open with the query; at PATCH, *undo* finds *Undo an edit* first with its ⌘Z, and ↵ on it takes back the last of two knob edits and not the first; Esc closes it, gives the focus back (to MODEL) and leaves a tapped model view up, Tab walks the field and the foot's two links and stays in the list, and opened with a click it leaves no focus; a file's command opens its picker on ↵ and on a click; while it is open a note key plays nothing, ⌥↑ moves no level and ⌘Z says nothing, and closed the keys play again; every item ⋯ held and every KEYS ⋯ setting is a command, *Show measurements* and *Booth mode* carry the ⋯ items' tooltips, a setting says *on* and runs, a panel a command opens (the scope's, the picture's) takes the focus whole under the header (the point at its centre its own, the bar unscrolled), and ⌘K over it puts it under the list's scrim, Esc giving the focus back into it; *Freeze Wander* freezes WANDER and then says *frozen*, and at PATCH *How the catalog works* opens the catalog's walkthrough; with no query five sounds, each with its face's slot, and a sound picked is in hand at the level it was picked at; a preset the pool lacks is listed with the face the app ships for it, and none is asked of the engine; ? over a PERFORM control opens its answer and elsewhere the list, ? typed in the field is a letter, and *What does BRIGHT do?*, which prints no key, opens BRIGHT's answer |
| `raised_buttons.spec.js` | The buttons that were raised or boxed, on ten screens (three sounds to pick, PERFORM with and without an offer up, how the keys play, PATCH edited, an edit beside its original, EVOLVE at rest, playing and breeding), on a phone at Safari's four sizes, a tablet and a desk: every button there paints 28 to 36 px tall and, under a finger, answers over 44 px each way with none of its room over another's (`button_sizes.js`, as `small_buttons.spec.js`); one at most is filled, the one named here, and none in the comparison; the two PICKs, the two answers and the two PLAYs are each painted alike; what plays or is on has a line under it, KEYS ⋯ too while HOLD is on and the panel shut; Pass is there only while an offer is |
| `small_buttons.spec.js` | The app's text buttons and every Close, each opened and pressed in turn on a phone at Safari's four sizes (PERFORM, PATCH, EVOLVE, LEARNING and the panels over them), with the bar's places and halves: each paints 28 to 36 px tall, answers a finger over 44 px each way (what lies in the way is named when it does not), stands with its middle 44 px or more from its neighbors', and no finger's room lies over another control; each Close closes its panel (the comparison's in `bank_lineage.spec.js`); a ring (focused or refused) is clear of the next button's and of the edit bar's edge, with ⚡'s words on one line in a new patch,  *What each generation did* is read with EVOLVE scrolled to its foot: on a phone on its side 37 of its 44 px are on the screen before that |
| `blend.spec.js` | The switch between your sound and the offer (`apps/web/blend.js`, on `parts.html`, no engine booted): with a mouse a press on a side goes to that end as it is pressed, and a drag stops where it is let go and says how much; a tap of a finger does too, up to 4 px above it; a finger's drag along it scrolls nothing, and a swipe up on it scrolls the page and puts it back where it was (Chromium's own touches); it answers beside another finger, with no click made; Tab reaches it, its arrows, Home and End move it, and a pointer leaves the keyboard's focus alone; and where motion is reduced the thumb is there at once. What it plays is `apps/web/tests/blend.test.mjs`'s |
| `perform_row.spec.js` | PERFORM's row of buttons (`row.js`, #806), offers put in at the tap: at every size of `screens.js` and seven more, a phone's keys down and up and the first steps' pill up and gone, a press in the middle of each button that shows and near its four edges reaches it and its words and its key are whole, the main one at rest (#802) and all four with an offer up, the sound moved and a message on the screen (#517), the main one in one place and one size through *Offer*, *Growing…* and *Take it*; the same with ⇕ TALL keys, taller at each size with room for them, and a phone held upright under 640 px tall saying it has none (#828); the same over a phone's home bar (Chromium's safe-area override); the switch between Keep and Pass on a phone on its side with its keys up, and at 568 × 320 with them down; Enter held down on the main button asks for one offer and takes none; the keyboard is on the main button once the one it was on has gone, with nothing scrolled; ⌘Z takes back a cut first, then goes back as Back does, and changes nothing at home or in a text field. Which press is taken (a double tap as a spare lands, a held key, one begun before an offer landed) is `apps/web/tests/row.test.mjs`'s, on a clock of its own |
| `perform_switch.spec.js` | The same switch on PERFORM, offers put in at the tap (`offer_page.js`): it is there while an offer is, from Yours, each face as bright as its share, all of the offer played at its end and B held over wherever it stands; a second past the middle while a note sounds makes a pass a pick, the same second at 40% doesn't; a dial, the XY pad or a dial's sweep turned at Offer brings it back to Yours, the thumb seen to go, and short of the end it stays; it stays in the XY pad and How it works; with a key held, passing at Offer or opening another sound there clicks nothing at the page's output (the largest step from sample to sample under twice either sound's own) and leaves no note; a MIDI knob on Blend never pours an offer in nor takes one from a held B; one finger turning a dial and one on the switch are no pinch, two that come down together on the dials are one, both ways, and one drawn along it opens no sheet (Chromium's own touches); and at every size of `screens.js` and four more, the keys up and down, nothing outside the two faces moves as an offer comes or goes, and it is whole, clear, answers a finger over 40 px and stands on neither face, on the tallest phones with the home bar's room taken too, a control turned or not, where the XY pad stays put as a finger lands on it |
| `parts.spec.js` | The parts the screens' controls are to be made of (`apps/web/parts.html`, no engine booted): each paints 28 to 36 px, a switch in a row 24, and under a mouse answers only where it is painted; under a finger, at Safari's four sizes, neighbors' centers are at least 44 px apart and each control answers across 44 px of its own, a menu's row and a field that tall themselves, all but a sheet's handle, held to its 24 px; read off the painted pixels over the background and solid green, amber and white, in plain and in glass, every word holds 4.5:1 and every mark of state 3:1, a refused part's dashed edge among them (in glass over the background, and over the white keys as a phone's sheet dims them, the brightest thing that passes behind one); the keyboard's ring shows over white; each state has a shape and not only a color, and forced colors keep it; glass moves and resizes nothing, and with forced colors or more contrast every part is painted as plain, to its edge and shadow. That is glass asked for and legible; that its blur is painted is held in Chromium only (a hard edge behind a button comes through soft), since Playwright's WebKit and headless Firefox paint no backdrop blur on any page, whatever `getComputedStyle` says, and Safari's is looked at in the iOS Simulator; text 25% larger, alone or by the page's zoom, is not cut; Tab reaches every part, shows where it is and never lands under the page's header; a menu's arrows walk every row, a switch's too, and Esc, its Close, a tap outside and a pull down put it away; closed and opened again in one go it works as it did, it takes the keyboard back only when nothing else has it, opened from another's row it stands where that one stood, and with its button gone it stays where it is, and either way the keyboard comes back to a control that is there; a press on the main action means what the button said as it began, by a mouse, a finger, Enter and Space, and a button that changed by itself takes no new press for 300 ms (the slot's clock is the spec's); let go off the button it means nothing, then or later, and let go where the button was before it shrank it still counts; it acts once though the action holds the page up, a key is held, or its click lands on the menu it opened; the page hears each press as one click on the button, so the app's own rule takes the keyboard off it; a second finger presses it while the first holds a key (two real touches, Chromium), where the browser sends no click, and once with `taps.js`'s rule at work too, which does send one while the first finger slides; that rule presses a switch's half, a menu's button, a row's switch and a Close as well; and the page's timing prints no row for glass when there is none to time. `apps/web/tests/parts.test.mjs` runs `wireSlot` through every order of five events (a finger, a pen, a mouse, an end that never comes, keys, a screen reader, the button changing or shrinking, the 300 ms passing) against the same rule reckoned apart |
| `type_scale.spec.js` | The type scale in the browser: no text in the page under 11 px on any view or ⌘K's list, pseudo-elements and the minimap's bookmark numbers included (the rack's SVG and a lone glyph aside); no canvas font under 12 px on the scopes and on LEARNING's forecast strip, whose labels keep their descenders inside it; the header one row, as tall as `--header-h`, at 1440, 1000, 860 and 390 px, … on screen in it; and `--d-press`, `--d-state`, `--d-move` and `--d-zoom` all 0 under reduced motion |
| `text_fits.spec.js` | Text the type scale enlarged still fits: the warm start's cards inside a 390 and a 360 px phone's screen, and their words inside the cards; at 1000 and 1080 px PATCH's callout whole in each of its short states |

## Probes

`tests/web/probes/` holds scripts that measure and print, and gate nothing:
they say what a change does to the machine, with the load average beside
every run, where a test can only say whether a claim holds. They are not
specs (the suite matches `*.spec.js`), nothing in CI runs them, and like
every browser job they run through `one_browser.sh`, against a server of
their own on the run's port (`AURACLE_TEST_PORT`;
[`tests/web/AGENTS.md` § Probes](../../tests/web/AGENTS.md#probes)).

| Probe | Measures |
| --- | --- |
| `play_fast.mjs` | A fast run of keys in Chromium or Firefox (#288): key to note, long tasks and frames, each worker's time in wasm, the audio clock against the page's, Chromium's underruns, and when the protections for a struggling audio thread came on; on the Air's four threads, with the audio thread made k times slower in the real worklet (`--audio-slowdown`), an offer in B (`--offer`, `--blend`), and the app as it was before #288 (`--b-always`, `--no-pause`) |
| `wasm_speed.mjs` (with `wasm_speed_bench.mjs`) | The live voice's quanta in a worker of each browser and in node, side by side |
| `wasm_tierup.mjs` | A fresh wasm instance's first seconds, as the worklet's own instance starts on each engine's baseline tier |

A probe's finding that a test can hold belongs in a test; what it measures
of a machine's speed is a budget at most (ADR-022). The engine's own cost
examples, in node with no page (`crates/auracle-wasm/examples/*.mjs`, such as
`live_cost.mjs`), are the same kind of tool. One is a budget the nightly
judges: `live_cost.mjs --sweep-only --gate`, the audio thread's
([CI tiers](#ci-tiers)), which never fails for a preset over its limit.

## Rules

- **Optimized profile for Rust tests**
  ([ADR-005](../decisions/005-tests-run-optimized.md)).
- **Browser jobs take a ticket (tests two at a time), own port for a worktree**
  ([ADR-010](../decisions/010-tests-share-the-browser-recordings-do-not.md)).
- **Gate tests over mocks.** Extend the gate that covers a behaviour.
- **Logic is unit-tested; a browser spec proves the wiring.** New logic lands
  in a pure module under `apps/web/` with a `node:test` in `apps/web/tests/`,
  which `make web-check` runs in milliseconds. A browser spec proves that the
  module is wired in and what a player sees and hears, not its arithmetic: a
  boot costs seconds, here and on a CI runner (a median of 4.7 s there,
  about 30% of the fast tier's test time:
  [`spec-time-2026-10.md`](../notes/spec-time-2026-10.md)). What the engine worker answers,
  and in what order, is a worker-protocol test (`tests/worker/`,
  [The levels](#the-levels)), not a spec that boots the app to read
  `app.reply`.
- **One fixture layer for the browser specs** (`tests/web/fixtures.js`):
  page errors fail every test by themselves; `app` boots seeded (`?seed=`)
  through one tap on the engine worker, waits on the engine through named
  bounds that add their time to the test's timeout (`app.engine`,
  `app.reply`, `ENGINE_MS`; 450 s in all at most, `ENGINE_CAP_MS`), finds a
  request's own reply by the number it carries back (`app.replyTo`,
  `app.answered`; `web-runtime.md` § The worker's replies), and holds the
  engine's own replies while an injected one stands (`app.hold`). UI state waits the config's 10 s; a test
  has 90 s of its own; "nothing happens" is `app.quiet()` (`QUIET_MS`,
  1.5 s), the one fixed wait. Every boot is a first visit's, cold, except
  where a spec that waits for the whole pool before it does anything, and
  then reads only the pool, asks to reuse renders (`app.boot({ reuseRenders:
  true })`): the render cache as an earlier boot of the same seed left it,
  so the fill after the veil is served rather than rendered, and the pool is
  the same (`fixture_renders.spec.js`). The boot is not: it is playable with
  the whole pool, so EVOLVE's first pair is dealt from all of it, and a spec
  that reads or hears EVOLVE's table does not ask. `tests/web/AGENTS.md` §
  Writing a spec.
- **A script's git runs without the file-system monitor, and its tests'
  scratch repositories read no user config.** A user's `core.fsmonitor=true`
  makes every git command that reads the index (`diff`, `ls-files --others`,
  `status`) ask a daemon, and start one for a repository that has none. In a
  scratch repository that is a daemon to outlive the test, and one run of
  `scripts/test_coverage_gate.py` inside the pre-commit hook waited minutes
  on a daemon's socket with hundreds running (#328). On a loaded machine a
  daemon that has fallen behind also calls an edited file unchanged. So
  `changes.py`, `coverage_gate.py`, `wasm_pkg.py` and `www/checkwords.py`
  pass `-c core.fsmonitor=false`, as `tests/web/changed.mjs` and
  `scripts/ops/ship_pr.sh` do, and the scripts' tests run their scratch
  repositories with `GIT_CONFIG_GLOBAL=/dev/null` and
  `GIT_CONFIG_NOSYSTEM=1` (or a `HOME` of their own). `changes.py` and
  `coverage_gate.py` drop the caller's other `GIT_*` variables but keep
  those (`CONFIG_VARS`), so a test's "no config" reaches their git;
  `wasm_pkg.py` drops them too and keeps the monitor out with its `-c`
  alone. A command that reads only refs and objects (`log`, `tag`, `show`,
  `rev-parse`, `merge-base`) never asks, so a script that runs only those
  needs no `-c`; its tests still build their repositories with `add` and
  `commit`, which do ask, so they still read no user config.
- **A green browser test against a stale `pkg/` proves nothing** about Rust
  changes. Check the session-start hook's warning, or `make wasm` first.
- **Time in a test is one of three kinds**
  ([ADR-022](../decisions/022-a-slow-runner-makes-a-test-slower-never-wrong.md)):
  an engine fact is a wait for the reply that answers the request; a promise
  about the app's own timeline is asserted on its clock (the state in the
  gesture's own task, order through the tap, the app's marks, `page.clock`,
  `AudioContext` time); a measurement of the machine's speed is a budget
  (`tests/web/fixtures.js` `budget`, `app.budget`). A budget is recorded as
  the test's annotation (`budget: <name> <ms> ms of <limit> ms`, then the
  profile the test booted on, if any) and never fails the gate; with
  `AURACLE_PERF=1` it is judged, as the nightly *Speed budgets* job does, on
  the reference profile, in Chromium and in Firefox. A wait that remains
  keeps 1.5 s or more of slack, and a spec accepts the app being faster than
  when it was written.
- **The reference profile** ([ADR-025](../decisions/025-every-interaction-answers-at-once.md),
  `tests/web/profile.js`) is the reference machine, a 2018 or 2019 MacBook
  Air (an Intel 1.6 GHz dual-core i5) in Firefox, as near as the machine
  under the run can make it. `app.boot({ profile: "air" })`, or every boot
  with `AURACLE_PROFILE=air`, slows the wasm in the engine worker and in
  every farm worker until a render takes the reference's time, boots with
  `?farm=2` (unless the spec's own address names a width), and in Chromium
  throttles the page by the same rate up to the page's cap (CDP, below);
  Firefox has no throttle for a page. The rate is measured once a run, on
  its first boot that asks: one preset's render here, unslowed, against its
  time on the reference, and 1 on a machine as slow as the reference or
  slower. The
  preset, the reference's time, the page's cap and the farm's width are
  data, `tests/web/profiles.json`, which the audio thread's budget
  (`live_cost.mjs --gate`) calibrates from too, in node, so a figure
  measured on the Air moves both. What is measured and what is estimated,
  as of 2026-10-31 (the two *Estimated* bullets are the one description of
  today's figures: every other names the field, and the lines print it):
  - *Measured, every run:* the render here, and so the rate. Each runner's
    calibration line, and each test's `profile` annotation, say it (`one
    render of Solo Flight 121 ms here (measured)`).
  - *Estimated, until the Air is measured:* the render's time there, 356 ms
    (`referenceMs`). ADR-025 put it at about 1 to 1.2 s (1,100 ms) on
    2026-10-06, when a render took about 240 ms on an M3 Max, and three
    changes have made a render cheaper since, each measured before and
    after on the render bench's 18 trees
    ([`docs/notes/render-cost-2026-10/`](../notes/render-cost-2026-10/README.md)):
    folding the knobs (#353, 0.804 of the time in Firefox's worker),
    quiver-dsp 0.4.1 with `norm_sqr` (#393, 0.606 in wasm) and the block
    walk (#406, 0.665), so 1,100 × 0.804 × 0.606 × 0.665 = 356 ms
    (`referenceMethod` keeps the sum beside it). Solo Flight's own
    calibration lines bracket it: in Firefox, #393 and #406 took it from
    383 to 133 ms on an AMD EPYC 7763 runner (0.35) and from 282 to 130 ms
    on an EPYC 9V74 (0.46), against the bench's 0.40 (the nights of
    2026-10-08, before #393, and of 10-10 to 10-31), which gives 307 to
    408 ms. On the nights since #406 (2026-10-10 to 10-31) the runners
    rendered it in 64 to 227 ms in Chromium (most 94 to 127) and 70 to 146
    ms in Firefox (most 128 to 135). Until #509 the profile held ADR-025's
    1,100 ms, so they ran at ×4.8 to ×17 (most ×8.7 to ×11.7 in Chromium
    and ×8.1 to ×8.6 in Firefox), and the page in Chromium took the same
    rate; 356 ms gives ×1.6 to ×5.6 (most ×2.8 to ×3.8 and ×2.6 to ×2.8),
    and the page at most ×4.5, which a render under 79 ms reaches. A
    workstation agrees: on an M3 Max on 2026-10-31, under a load of 13 to
    26, Playwright's Firefox 157 rendered it in 69 ms and its Chromium in
    67 to 68 ms, which at the page's ×4.2 to ×5 below is 290 to 345 ms on
    the Air.
  - *Estimated too:* the page's cap, ×4.5 (`pageRateMax`): how much slower
    the Air's CPU is than an M-series one, ADR-025's 1 to 1.2 s against
    about 240 ms (×4.2 to ×5), as `live_cost.mjs --slowdown` takes it. The
    page has no calibration of its own, and no machine the specs run on is
    faster than an M-series, so above the cap a render's rate says more
    about the wasm (the run's browser against the reference's Firefox)
    than about the page's own work.
  - *Measuring them on the Air*, in Firefox (`npx playwright install
    firefox` once), quiet and on power, from `tests/web`:
    `AURACLE_PROFILE=air AURACLE_BROWSER=firefox AURACLE_TEST_PORT=8690
    ../../www/video/tools/one_browser.sh npx playwright test
    reference_profile.spec.js --grep-invert @slow --reporter=line`. It
    prints the calibration there, unslowed (`profile air in firefox: one
    render of Solo Flight … ms here`): that figure is `referenceMs`, and
    `referenceIs` says where and when it was measured (`referenceMethod`
    goes). The page test prints its reading too (`page throttle: … ms on a
    page with no profile`): that figure on the Air, against the same
    test's on an M-series machine in Firefox, is `pageRateMax`, and
    `pageRateMaxIs` says so. Then the two *Estimated* bullets above become
    what was measured, with the runners' rates against it.

  `AURACLE_BROWSER=firefox` runs the specs in
  Firefox; on Linux its AudioContext starts only with an audio server
  running (PulseAudio), which Playwright's image lacks and the nightly job
  starts. `AURACLE_BROWSER=webkit` runs them in WebKit on an iPhone 13's
  profile, nearer iOS Safari; the nightly *Touch in WebKit* job
  (`flake-hunt.yml`) runs the touch specs there, three times each. WebKit
  has no CDP, so `touch_gestures.spec.js` makes its finger in the page
  (pointer and touch events at the point): it proves the gestures' handling
  in WebKit's engine, not what only the browser decides (its own scroll,
  `touch-action`, a click after a long press), and its one test that needs
  the column's own scroll runs in Chromium only.
- **A wait on PERFORM's engine growth uses `offerBudget`**
  (`tests/web/perform_budget.js`): an offer, a drift, or work queued ahead of
  one is renders, about a quarter of a second each on a 16-core M3 Max and 1.5 to
  2 s on a CI runner. The budget is the longer of a floor (240 s on CI, 90 s
  elsewhere) and 120 steps measured on the machine at the start of the test,
  and it grows the test's timeout by one budget per wait. What must not wait
  for an offer (a pick, a Keep, a Pass) keeps its own bound from a measured step.
  The fixture's `app.boot` also applies `AURACLE_CPU_THROTTLE` to the page
  (CDP, in Chromium) and to the engine worker's wasm calls (`perform_budget.js`
  `SLOW_ENGINE`), which CDP's throttling does not reach: with
  `AURACLE_CPU_THROTTLE=4` a step measures 1.8 to 2.4 s on a 16-core M3 Max,
  about a CI runner's, against 0.3 s without it. It leaves the farm's
  workers at full speed; the reference profile (above) slows them too.

## Budgets

How long each tier may take, so a slow run is seen rather than felt. Each
budget is a figure plus a fifth, rounded up to a whole minute. Where the
shape of a run is what it was before the two lanes, the figure is the p90
that `scripts/ci_stats.py` measured on green runs since #177's wave 0 merged
(2026-10-06 02:31 to 09:00 UTC, every one of them finished). The two lanes'
answers have no runs to measure yet, so their figure is the design's
([*How long*](#ci-tiers) above), until the nightly *CI health* run measures
them.

| Tier | Budget | From | Of |
| --- | --- | --- | --- |
| The fast lane's `CI` answer, a docs or other PR: the run created to `CI` done | 6 min | the design: about 5 | not measured yet |
| The fast lane's `CI` answer, a web PR (the app or its specs) | 12 min | the design: up to about 10 | not measured yet |
| The fast lane's `CI` answer, a Rust PR (with the Makefile, setup.sh) | 12 min | the design: up to about 10 | not measured yet |
| The fast lane's `CI` answer, a CI PR (a workflow or an action) | 15 min | the design: about 12 | not measured yet |
| The queue's run: created to `Full gate` and `CI` done | 18 min | the design: about 14 | not measured yet on sixteen runners |
| Coverage: the *Coverage* job, start to end (before #580, *Coverage build*'s start to the report's end) | 9 min | the design: about 7 (its build's and its tests' times on three runners, the queue's 45 runs to Nov 1) | not measured yet |
| The browser fast tier, a shard: each `Browser (k/N)` runner | 13 min | the design: 9.5 min of tests at most and 1 of setup, against a cut at 14 min of tests | not measured yet; on twelve runners 10.2 to 15.2 min (2026-12-24, four runs) |
| The browser fast tier in total: the first shard's start to the last one's end | 19 min | measured: 12.4 / 15.7 / 19.0 min | 19 runs |
| The browser fast tier in total: runner-minutes a run | 185 | the design: about 160 | not measured yet; on twelve runners 142 to 152 (2026-12-24, four runs) |
| The *Slow suite*: a green run, created to its last job done | 67 min | measured: 33.2 / 55.2 / 77.8 min | 7 runs |
| The nightly *Flake hunt* workflow, its *Speed budgets* with it: created to its last job done | 280 min | the design: about 250 min, the hunt on 2026-12-25's tests and the rest on 2026-11-01's job times, its stages one after another three runners at a time: the hunt's twelve runners (about 150 min), its report and filing (about 2), the budgets' thirteen (about 70), then *Touch in WebKit* beside their report (about 25) | not run yet |
| The nightly *Speed budgets*, a runner: each `Speed budgets (<browser> k/N)` | 38 min | the design: about 28 min of tests and 3 of setup, against a cut at 39 min of tests | not run yet |

Measured figures are median / p90 / max. The kinds of PR are ci.yml's
lanes: a CI PR changes a workflow or an action, and its fast lane is the
full gate; a Rust PR changes what builds (a crate, the Cargo files, the
toolchain, the Makefile, the coverage gate's scripts, setup.sh); a web PR
the app or its specs; and a docs or other PR anything else (the docs, the
site, `.claude/`, another script, a changelog entry). The design's figures
leave out the wait for a runner: under wave 0, when every PR's own run was
the full gate, a Rust, web or CI PR's took a median of 19.9 minutes (p90
23.3, 19 runs) against a plan of about twelve, and its longest wait for a
required job's runner was a median of 6.6 minutes. The *Flake hunt*'s
twelve shards run three times over, three at a time: four rounds. Its
*Speed budgets* follow, thirteen runners three at a time, and the two set
the workflow's length together (#582). On 2026-10-31, in the shape before
#508 (six runners two at a time, each cut at 40 minutes, beside the hunt),
it took 2 h 23 min; on 2026-11-01, with the budgets' thirteen beside the
hunt (its jobs allowed nine runners at once, and eight were ever running
together), 2 h 33 min, about half of it waiting for runners. Both are the
budget's span, the run's creation to its last job; `flake-hunt.yml`'s
header reads Nov 1 from the engine's start too (2 h 19 min: the engine
waited 13 minutes for a runner).

A budget is where a run starts to be slow, not the goal: #177's targets are a
PR's `CI` answer in a median of 11 minutes (p90 13) and a required job
waiting a median of 30 s for a runner. The budgets come down as that work
lands, each from a new measurement.

**Reading it.** `python3 scripts/ci_stats.py` measures the last 7 days
(`--since` and `--until` take dates): `CI`'s wall time, the required jobs'
runner waits, red runs and the job that failed, and runs per PR, by kind of
PR for the fast lane, and the same for the queue's runs (*Queue batch*);
open to merge, PRs merged a day, open to the first red, the time from
entering Mergify's queue to the merge (Mergify's own figure, from its status
comment on a PR it merged; n/a for a PR merged by hand) and how many times
each PR entered, and how long `main` stayed red; each browser shard's time and their spread; and each
job's time on green runs. `--format json` keeps a run, and `--compare` sets
each headline against one: the week before wave 0 is
[`docs/notes/ci-baseline-2026-10-05.json`](../notes/ci-baseline-2026-10-05.json).
The nightly *CI health* workflow (`ci-health.yml`, after the *Flake hunt*)
writes the last 7 days against it to its run's summary; a run that stops at
the API's rate limit writes what it read, says so, and goes red.

### The render benchmark

Almost every wait in the app is a number of phrase renders, so what one render
costs is tracked as a number: `make bench-render` renders a fixed set of 18
trees (PERFORM's six presets and twelve prior draws, frozen in
`crates/auracle-features/examples/bench_render.json`, so a change to a preset
or to the prior does not move it) as a farm worker does, natively
(`auracle-features`' `examples/bench_render.rs`) and in wasm on the built
engine under node (`auracle-wasm`'s `examples/bench_render.mjs`), each tree
the least of `REPS` repeats in thread CPU ms per render, with the load
average. It is a measurement, not a gate: nothing in CI runs it. The nightly
*Speed budgets* job (#299) judges what a player waits on, with each runner
slowed until a calibration render takes the reference machine's time
(an estimate of it until the Air is measured, `tests/web/profiles.json`)
(`tests/web/profile.js`), not what a render costs on its own; and
time is never an `expect` ([ADR-022](../decisions/022-a-slow-runner-makes-a-test-slower-never-wrong.md)).
To compare two builds, run them alternately on the same machine:
`docs/notes/render-cost-2026-10/ab_native.py` for two native binaries, and
`bench_render.mjs` with two packages; that note has the method, the profile
and the figures (#298).
