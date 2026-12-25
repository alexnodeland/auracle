# Auracle: context for coding agents

Auracle is a synthesizer that learns your taste. It breeds real modular patches
(a typed grammar over [quiver](https://github.com/alexnodeland/quiver) modules),
plays you two at a time, and fits a Bayesian model of what you prefer from your
picks, stars and edits. The engine is Rust, compiled to wasm; the instrument is
a vanilla-JS web app with no build step; the site (landing page, guide,
technical reference, API docs and films) lives in `www/`.

This file is the front door. It holds only what every task needs. Each area has
its own `AGENTS.md` with the rules for working there, and `docs/` holds the
deeper material. Read those when a task takes you into their area, not before.

## Map

| Path | What it is | Read next |
| --- | --- | --- |
| `crates/auracle-grammar` | The genome: typed PCFG terms, compiler to quiver, edit ops, rack description, presets | [`crates/AGENTS.md`](crates/AGENTS.md) |
| `crates/auracle-features` | Render every patch on one phrase, vet, normalize loudness, extract φ | same |
| `crates/auracle-taste` | The taste model: max-of-experts utility, MCMC posterior, standardizer | same |
| `crates/auracle-session` | The two-loop engine: pool, duels, refits, refinement, PERFORM, persistence | same |
| `crates/auracle-wasm` | `WasmEngine` for the worker, `LivePoly` for the AudioWorklet | same |
| `apps/web` | The instrument: `main.js`, `worker.js`, `farm.js`, `perform.js`, `taste.js`, `live-audio.js`, `midi.js`, `booth.js` | [`apps/web/AGENTS.md`](apps/web/AGENTS.md) |
| `tests/web` | Playwright specs against the real app and the built wasm | [`tests/web/AGENTS.md`](tests/web/AGENTS.md) |
| `tests/worker` | `worker.js` as it is, in Node over the built wasm with no page: what it answers and in what order | same, and [`docs/architecture/testing.md`](docs/architecture/testing.md#the-levels) |
| `www` | The site: landing, guide (`www/docs`), reference (`www/reference`), theme, figures | [`www/AGENTS.md`](www/AGENTS.md) |
| `www/video` | The films: scripts, shots, stage, voice, score, mix, publish | [`www/video/AGENTS.md`](www/video/AGENTS.md) |
| `docs` | For contributors and agents: architecture, decisions (ADRs), proposals, plans, runbooks | [`docs/README.md`](docs/README.md) |

`CHANGELOG.md` is user-facing release notes, and `changelog.d/` holds the
entries waiting for the next release. `CONTRIBUTING.md` is the human
contributor guide; this file does not repeat it.

## Rules that hold everywhere

1. **Descriptions stay true.** The guide, the reference, the landing page, the
   films, the in-app copy and `CHANGELOG.md` all describe the app. Change
   behaviour and you update what describes it in the same change. When a
   description and the app disagree, prefer fixing the app to weakening the
   words ([ADR-004](docs/decisions/004-descriptions-stay-true.md)). The
   `truth-pass` skill finds what describes a behaviour.
2. **φ is a measurement contract.** The audition phrase, the feature list and
   loudness normalization define what the model can hear. Changing any of them
   owes `make revalidate` on both sides of the change and a diff of the tables,
   then `make perform-wirings` and `make preset-faces` for the preset wirings
   and faces the app ships
   ([`crates/auracle-features/AGENTS.md`](crates/auracle-features/AGENTS.md)).
3. **Rust tests run optimized.** Use `--profile test-fast` (nextest's
   `--cargo-profile test-fast`), or `make test`.
   The grammar, features and session suites render audio sample by sample, and
   a debug build is about 20 times slower and overflows the stack in the
   grammar suite. A hook enforces this.
4. **Rebuild the wasm after Rust changes the app uses.** `apps/web/pkg` is
   generated and ignored by git: `make wasm`, then reload. A session-start hook
   warns when it is older than the Rust sources, or a quick `make wasm-dev`
   build or an unfinished one, which the browser specs and the films refuse.
5. **Browser jobs take a ticket.** Run every browser job through
   `www/video/tools/one_browser.sh` (a first-come, first-served line):
   rehearsals and recordings get the machine to themselves, browser tests run
   two at a time. Run a suite on its own port with `AURACLE_TEST_PORT`
   ([ADR-010](docs/decisions/010-tests-share-the-browser-recordings-do-not.md)).
6. **Seeded means reproducible.** Every consumer of randomness in the engine
   draws from its own stream, so timing cannot change what a seed deals
   ([ADR-001](docs/decisions/001-one-random-stream-per-consumer.md)). Do not
   share a generator across consumers again. Draw an index with
   `auracle_grammar::rng::gen_index`, never `gen_range(0..len)` over a `usize`,
   which reads the stream differently in wasm32; `fugue-ppl` draws its own
   indices (the site each Metropolis step moves) the same way since 0.2.3.
   That makes a seed deal the same on every target: the pool, the duels,
   taste fits, walks and PERFORM's offers make the same choices, their
   numbers equal but for the last digit a native `libm` and wasm's can part
   by (`crates/auracle-wasm/tests/boot_agrees.rs` pins one of each; see
   `crates/auracle-grammar/src/rng.rs`).
7. **Generated files are not hand-edited.** `apps/web/pkg/`, `site/`,
   `www/docs/src/img/`, `www/landing/assets/film/` (written by
   `www/video/tools/publish.py`) and the `<!-- film:NAME -->` blocks it fills,
   the presets' wirings and faces the app ships
   (`apps/web/perform-wirings.json` and `apps/web/preset-faces.json`, written
   natively by `make perform-wirings` and `make preset-faces`; `make test`
   fails when one is stale), the `tokens:begin` … `tokens:end` blocks in six
   stylesheets (written by
   `make tokens` from `www/brand/tokens.json`; `make dev-check` fails when one
   is stale), and the films' generated scores (`www/video/sound/bloom.json`,
   `reach.json`, `n3.json`) and `www/video/tools/sound_defaults.py` (written
   by `make sound` from `www/brand/sound.json`; the same check). A hook blocks
   edits to the four directories and the presets' two files.
8. **Commits explain why.** Loose conventional prefixes (`feat:`, `fix(web):`,
   `docs:` …), an imperative subject, a body that says what was wrong and why
   this is the fix. A PR's title is its squash commit's subject, so it
   carries a prefix too, its type from a fixed list (a topic such as
   `tokens` is a scope: `feat(tokens): …`), and its body names each issue it finishes as
   `Closes #n`, one keyword per issue, and each it advances as `Refs #n` (or
   says why on a `No issue:` line); the `PR checks` workflow checks both
   ([`docs/process.md` § Pull requests](docs/process.md#pull-requests)).
   A user-visible change writes its changelog entry as
   `changelog.d/<topic>.md`, not under `CHANGELOG.md`'s `[Unreleased]` (a
   release moves it there; [`changelog.d/README.md`](changelog.d/README.md)),
   written for someone who has never seen the repo.
9. **Work flows through issues and reviewed PRs.** Outstanding work is a
   GitHub issue. A change is built on its own `claude/<topic>` branch in its
   own worktree, at `.claude/worktrees/<topic>` inside the main checkout,
   which git ignores (`make worktree TOPIC=<topic>`). An agent there also
   loads the main checkout's root `AGENTS.md`, from an ancestor directory;
   where the two differ, its worktree's own is the one to follow. An agent
   commits in its worktree and never pushes its branch, opens a PR or merges
   (it may test it on GitHub: `scripts/ops/check_branch.sh`); the
   operator pushes it and opens the PR in the merge queue (a
   human contributor pushes their own branch). Every branch an agent builds
   is reviewed before its PR, where only a real fault holds it and the rest
   become issues ([ADR-029](docs/decisions/029-only-a-real-fault-holds-a-branch.md)),
   and a PR merges through Mergify's queue: its
   own `CI` is a fast lane that, with `PR checks` and
   `Mutants in the changed code` (no surviving mutant in the Rust it
   changed), puts it in the queue, and
   the queue merges it once the full gate is green on its batch, on top of
   `main` (`main` requires `CI` of everyone;
   [ADR-021](docs/decisions/021-merges-go-through-mergifys-queue.md),
   [ADR-023](docs/decisions/023-the-gate-runs-in-the-queue.md)). A flaky test is fixed or
   quarantined with an issue, never retried. A new term, label or phrase that
   `www/brand/voice.md`'s word table governs waits for the maintainer's
   approval. The whole flow is [`docs/process.md`](docs/process.md); the
   `ship` skill walks one task through it, and `ship-wave` several.
10. **Every interaction answers at once, on the reference machine** (a 2018 or
    2019 Intel MacBook Air in Firefox). Direct manipulation is heard at the
    next audio quantum and seen in the next frame; any other input shows what
    it asked for within 100 ms, except work the player asked to take time (a
    generation, ⚡, a recording, a clip). A wait on a render, a measurement, a
    fit, or a round trip behind one is a bug: answer from a precompute, cache,
    shipped data or prediction (a guess, marked so, until measured), and
    refine in the background. A background result never moves what is under
    the hand. Budgets are `app.budget`s
    ([ADR-025](docs/decisions/025-every-interaction-answers-at-once.md)).

## Commands

| When | Run |
| --- | --- |
| A new machine (idempotent) | `make setup`; for the films `make film-setup` (`scripts/setup.sh --help`) |
| A branch's worktree | `make worktree TOPIC=<topic>` (at `.claude/worktrees/<topic>`); once merged, `make worktree-rm TOPIC=<topic>` |
| Before any commit | `make check` (fmt, clippy `-D warnings`, `node --check`, the specs' lint, dev-check, wasm32 check, all Rust tests on nextest); `make -j check` runs the parts side by side |
| Between edits | `make check-changed`: the parts of `make check` the change reaches, by CI's own classifier (`scripts/changes.py`), and what else CI runs for it |
| After changing Rust the app calls | `make wasm` (`make wasm-dev` to try it by hand in seconds; the specs and films refuse that build) |
| An engine for a worktree that changed no Rust | `make pkg-reuse` (`make worktree` runs it: a release build from any checkout of this repository, the main one first, that was made from the same Rust; else it says `make wasm` is owed) |
| Only JS changed | `make web-check` |
| `worker.js`'s replies or lanes | `make worker-test` (after `make wasm`) |
| One crate's tests | `make test-crate CRATE=auracle-<crate>` (`FILTER=` a test name) |
| A branch, tested on GitHub before its PR | `scripts/ops/check_branch.sh <worktree>` in the background: the full gate on its last commit, two such runs at once |
| Browser tests | `cd tests/web && AURACLE_TEST_PORT=8690 ../../www/video/tools/one_browser.sh npx playwright test [spec]` |
| One CI tier, locally | `make test-fast-tier` / `make test-slow-tier` (Rust), `make browser-fast` / `make browser-slow` (specs tagged `@slow` or `@quarantine`) |
| Rust coverage, as CI holds it | `make coverage` (each crate at its floor, every changed line covered; `make coverage-floors` in a PR that raises one; [`crates/AGENTS.md` § Coverage](crates/AGENTS.md#coverage)) |
| The specs a change reaches | `make browser-changed` (against `origin/main`, `BASE=` for another; for `main.js` the specs of the views it changed; `REPEAT=3` repeats the specs it adds or edits). What a branch owes before its PR is ADR-029's rule 2; the PR's CI burns in its new and edited specs (*Burn-in*, as many as fit), and the queue runs the rest; `REPEAT=3` for the files its summary lists *Not burned in*, and those of the tests it lists *Not run every time* |
| The instrument, locally | `make serve`, then <http://localhost:8642> |
| The site | `make site && make site-check` (needs `make site-tools` once); `make site-boot` boots the instrument in it, whose scripts are published without their comments |
| A φ-touching change | `make revalidate` before and after, then diff; then `make perform-wirings` and `make preset-faces` |
| A PR's CI, until it finishes | `gh run list --workflow ci.yml --branch <branch>`, then `gh run view <id> --json jobs` (wait on the state, never a fixed time) |
| A merge | Open the PR with `--label queue`, which queues it (`@mergifyio queue` puts back a PR that left the queue); it enters the merge queue once its own `CI` (the fast lane), `PR checks` and `Mutants in the changed code` are green, and the queue merges it once the full gate is green on its batch, on top of `main` ([`docs/process.md`](docs/process.md#ci-and-merging)) |

The `check` skill picks the right subset for what changed.

## Tooling (`.claude/`)

Claude Code loads these files through one-line `CLAUDE.md` shims (`@AGENTS.md`)
beside each `AGENTS.md`; the rules live here, never in a `CLAUDE.md`. The setup
in `.claude/` is detailed in [`.claude/README.md`](.claude/README.md):

- **Skills:** `auracle-strategy` (background), `check`, `wasm`, `browser-test`,
  `truth-pass`, `changelog`, `film`, `ship` (an issue to a merged PR), and
  `ship-wave` (several at once, with the saved workflows).
- **Workflows** (`.claude/workflows/`, run by name when the maintainer asks:
  they spend many tokens): `triage-backlog`, `ship-issues`, `fix-flake`,
  `review-pr`, `mutants-burndown`. The operator's scripts around a run are
  in `scripts/ops/` ([`docs/process.md` § Waves](docs/process.md#waves)).
- **Agents:** `engine-engineer`, `web-engineer`, `docs-writer`,
  `film-producer` build in their own worktree and commit only;
  `truth-auditor` and `reviewer` are read-only. The operator pushes and opens
  the PR in the merge queue, which merges it once the full gate is green on
  its batch ([`docs/process.md`](docs/process.md)).
- **Models are chosen per task.** Opus is each agent definition's default
  (`model: opus`). The operator picks Opus or Sonnet for a task by how hard it
  looks and what a wrong answer costs: the Agent tool's `model` by hand, a
  workflow's `model` and `models` in a wave. The values are the aliases `opus`
  and `sonnet`, which name the current models (Opus and Sonnet 5.5 as this is
  written). Agents call the advisor tool when there is one: before committing
  to an approach, when stuck, and before reporting done
  ([`.claude/README.md`](.claude/README.md#choosing-the-model)).
- **Hooks:** at session start, on Claude Code on the web, the container's
  setup (`make setup`'s tools, `wasm-opt`, then the engine), detached in
  the background so the session starts at once, and then a report of a missing or stale
  `apps/web/pkg` (the session's own checkout's) and of the browser queue; no
  hand edits under the five generated paths of a file's own checkout, a
  worktree included (`apps/web/pkg/`, `site/`, `target/`, `www/docs/src/img/`,
  `www/landing/assets/film/`), or to the presets' two generated files
  (`apps/web/perform-wirings.json`, `apps/web/preset-faces.json`); after an edit, `rustfmt`, `node --check`
  (as a module for an ES module), the workflow check on a saved workflow,
  `py_compile`, `json.tool` or `bash -n` by file type; before a Bash command,
  `cargo test` without `--release`, `--profile` or `--doc`, or
  `cargo nextest run` or `list` without `--cargo-profile`, `--release` or
  `--archive-file`, refused on any crate, and `playwright test` refused
  outside `one_browser.sh`.

## Where to go deeper

- How the engine works: [`docs/architecture/system.md`](docs/architecture/system.md)
- The web runtime (threads, lanes, the bench, PERFORM): [`docs/architecture/web-runtime.md`](docs/architecture/web-runtime.md)
- Which test proves what: [`docs/architecture/testing.md`](docs/architecture/testing.md)
- How the films are made: [`docs/architecture/films.md`](docs/architecture/films.md)
- Why things are the way they are: [`docs/decisions/`](docs/decisions/) and the
  published [design decisions](https://auracle.alexnodeland.com/reference/design/decisions.html)
- When something breaks: [`docs/runbooks/`](docs/runbooks/)
- How a change gets from an issue to `main`: [`docs/process.md`](docs/process.md)
