# docs: for people and agents working on Auracle

This directory is for working **on** Auracle. What the instrument does and how
it works, for players and curious readers, is the site in `www/` (the guide and
the technical reference). Nothing here is published.

It follows the [principled](https://github.com/alexnodeland/principled)
documentation layout, so the `principled-docs` and `principled-architecture`
plugins work on it.

How a change moves from an issue to `main` (issues, branches, review, PRs,
CI, merging, flakes, approvals) is [`process.md`](process.md).

| Directory | Holds | Changes |
| --- | --- | --- |
| [`architecture/`](architecture/) | How the system fits together, as it is now | Living: kept current with the code |
| [`decisions/`](decisions/) | ADRs: an engineering decision, its context and its consequences | Immutable once accepted; superseded, never edited |
| [`proposals/`](proposals/) | RFCs: a change worth deciding before building | `draft → in-review → accepted / rejected / superseded` |
| [`plans/`](plans/) | How an accepted proposal gets built, decomposed into tasks | `active → complete / abandoned` |
| [`runbooks/`](runbooks/) | What to do when a known thing breaks | Living |
| [`notes/`](notes/) | Design reviews, working specs and measurements that informed decisions | A record: dated, not kept current |

## Which record gets what

- **A user-facing design choice** (why duels and not ratings, why the phrase
  is five seconds): the published
  [design decisions](../www/reference/src/design/decisions.md) in the
  reference, where players and reviewers read it.
- **An engineering rule contributors must keep** (every consumer has its own
  random stream, trees serialize in declaration order): an ADR here, and a
  one-line rule in the `AGENTS.md` of the area it governs, linking to the ADR.
- **A change big enough to argue about first** (parallel evolution walks,
  directed search): a proposal here. When it is accepted, the ADR records the
  decision and a plan breaks it down.
- **Something that went wrong and will again** (the disk filled mid-render,
  the wasm engine panicked): a runbook.
- **Work still to do** (a plan task, a bug, a flaky test, a follow-up a review
  raised): a GitHub issue ([`process.md` § Issues](process.md#issues)).

## Architecture

- [`system.md`](architecture/system.md): the engine, from a patch drawn to a
  pick learned to a generation bred, and adding a module
- [`web-runtime.md`](architecture/web-runtime.md): the app's threads, the
  worker's lanes, the bench lane, PERFORM, audio
- [`testing.md`](architecture/testing.md): every gate, what it proves and when
  to run it
- [`films.md`](architecture/films.md): how a film goes from script to the site

## Decisions

| ADR | Decision |
| --- | --- |
| [001](decisions/001-one-random-stream-per-consumer.md) | Every consumer of randomness has its own stream |
| [002](decisions/002-trees-serialize-in-declaration-order.md) | Patch trees serialize from their types, in declaration order |
| [003](decisions/003-one-browser-at-a-time.md) | One browser job at a time, first come first served (superseded by 010) |
| [004](decisions/004-descriptions-stay-true.md) | Descriptions stay true, and the app is fixed first |
| [005](decisions/005-tests-run-optimized.md) | Rust tests run in an optimized profile |
| [006](decisions/006-layered-agent-context.md) | Agent context is layered: AGENTS.md per area, deeper docs here |
| [007](decisions/007-generations-breed-in-parallel.md) | A generation breeds its walks in parallel, absorbed in job order |
| [008](decisions/008-search-offers-are-aimed.md) | A search control's offer is aimed along the control's direction |
| [009](decisions/009-one-instrument-contracts.md) | One vocabulary, one colour contract, one undo, one keymap across the instrument |
| [010](decisions/010-tests-share-the-browser-recordings-do-not.md) | Browser tests share the machine, two at a time; rehearsals and recordings do not |
| [011](decisions/011-one-design-system.md) | One design system: one source, shared components, a text budget, and films that explain |
| [012](decisions/012-motion-shows-what-the-engine-does.md) | Motion shows what the engine does: no animation draws a fact the engine doesn't produce |
| [013](decisions/013-one-voice.md) | One voice: the line, the words and the spoken voice in `www/brand/voice.md` (supersedes ADR-011's tagline and spelling) |
| [014](decisions/014-the-films-sound.md) | The films' sound: one key, one room, the instrument on top, no cues |
| [015](decisions/015-audio-in.md) | Audio in: one source node, its uses by patching, measured with an audition clip |
| [016](decisions/016-space-plays-everywhere.md) | Space plays the sound you're playing, in every view (supersedes ADR-009's Space for PERFORM's pads) |
| [017](decisions/017-the-levels-keys.md) | The levels' keys: ⌥ and an arrow, ⌥1–5, hold ⌥, ⌘K (amends ADR-009's ⌥1–4 for views) |
| [018](decisions/018-the-pad-keys.md) | The pad keys: N, hold B, ⇧↵, ↵ and ⇧⌫ (supersedes ADR-009's pad row) |
| [019](decisions/019-work-flows-through-issues-and-prs.md) | Work flows through issues and reviewed PRs, merged on a green check |
| [020](decisions/020-merge-at-green-one-pr-in-ci.md) | Merge at green, one PR in CI at a time, quarantine an unrelated failure on sight (amends ADR-019's rule 5) |
| [021](decisions/021-merges-go-through-mergifys-queue.md) | Merges go through Mergify's queue (amends ADR-020's rules 3 and 4) |
| [022](decisions/022-a-slow-runner-makes-a-test-slower-never-wrong.md) | Time in a test: wait for the engine's reply, assert the app's own order, record the machine's speed as a budget; a slow runner may make a test slower, never wrong |
| [023](decisions/023-the-gate-runs-in-the-queue.md) | The gate runs in the queue: a fast lane on the PR, the full gate on the batch that lands (amends ADR-021) |
| [024](decisions/024-in-area-findings-are-fixed-in-the-pr-and-waves-run-wider.md) | A review's in-area findings are fixed in the PR, and a wave runs more than two streams (superseded by 029) |
| [025](decisions/025-every-interaction-answers-at-once.md) | Every interaction answers at once, on the reference machine: direct manipulation at the next audio quantum and frame, anything else within 100 ms, budgets on a reference profile (amends ADR-022; applies ADR-012 to predictions) |
| [026](decisions/026-the-sonic-floor.md) | The sonic floor: a verdict beside φ (noise, roughness and the high band), applied at the fill and nowhere else, and the films cast by it |
| [027](decisions/027-a-sound-is-two-lines.md) | A sound is drawn as two lines, pitch and loudness over time, at three depths (replaces the vessel of RFC-006 §2) |
| [028](decisions/028-the-grammar-draws-near-the-note.md) | The grammar draws most sounds near the note and quick, by shaping the draw and not the knobs, and keeps every range |
| [029](decisions/029-only-a-real-fault-holds-a-branch.md) | Only a real fault holds a branch, checks match the risk, a branch is tested on GitHub from its first commit, and at most two are in progress (supersedes ADR-024) |
| [030](decisions/030-a-module-owns-its-state.md) | In the web app a module owns its state and is handed what it reads, imports point one way, and `main.js` only gets smaller |

## Proposals

| RFC | Status | Proposal |
| --- | --- | --- |
| [001](proposals/001-evolve-pool-parallel-walks.md) | accepted | Breed a generation in seconds: walks in parallel on the render farm |
| [002](proposals/002-directed-search-offers.md) | accepted | Aim PERFORM's search-control offers along the control's direction |
| [003](proposals/003-one-instrument-contracts.md) | accepted | One instrument: shared words, colours, states, undo, messages and keys |
| [004](proposals/004-design-direction.md) | accepted | Design direction: one system for words, marks, picture, interaction, sound and explanation |
| [005](proposals/005-the-sonic-floor.md) | accepted | The sonic floor: where the measurement lives, what it costs, and the first deals |
| [006](proposals/006-the-sound-at-the-centre.md) | accepted | The sound at the centre: one space, shown as it works |
| [007](proposals/007-the-sound-of-the-films.md) | accepted | The sound of the films: one key, one room, the instrument on top |
| [008](proposals/008-audio-in.md) | accepted | Audio in: your own signal in the patch, measured and bred like any other |
| [009](proposals/009-how-work-flows.md) | accepted | How work flows: from an issue to main, written down once |
| [010](proposals/010-auracle-in-a-song.md) | accepted | Auracle in a song: a plugin for the Mac's music programs, whose window is the app |
| [012](proposals/012-three-places.md) | accepted | Three places: small controls, one floating bar, and what each screen is for |

## Plans

| Plan | Status | Implements |
| --- | --- | --- |
| [001](plans/001-evolve-pool-parallel-walks.md) | active | RFC-001, ADR-007 |
| [002](plans/002-directed-search-offers.md) | active | RFC-002, ADR-008 |
| [003](plans/003-one-instrument-contracts.md) | active | RFC-003, ADR-009 (Wave 2: words, undo, keys, stability) |
| [004](plans/004-one-design-system.md) | active | RFC-004, ADR-011 (the design system and the views rebuilt to it) |
| [005](plans/005-the-sound-at-the-centre.md) | active | RFC-006, ADR-012 (the views rebuilt as one space around the sound in hand) |
| [006](plans/006-the-sound-of-the-films.md) | active | RFC-007, ADR-014 (the film tools, the cast and the re-mix) |
| [007](plans/007-audio-in.md) | active | RFC-008, ADR-015 (audio in, from quiver to the plate) |
| [008](plans/008-the-shell.md) | accepted | RFC-006, ADR-017 (Plan-005 task 2: the shell, the levels and ⌘K, in four PRs) |
| [009](plans/009-the-sonic-floor.md) | active | RFC-005, ADR-026 (the floor's reading, the floored fill and its revalidation, and the films cast by it) |
| [010](plans/010-two-lines.md) | active | ADR-027 (the face measured on one scale, the two lines in every view, and looking closer) |
| [011](plans/011-three-places.md) | active | RFC-012 (the shared controls, the bar, then each screen) |
| [012](plans/012-main-js-taken-apart.md) | active | ADR-030: `main.js` taken apart into helpers, rules, parts and stores (#690) |

## Notes

- [`musical-instrument-review.md`](notes/musical-instrument-review.md): the
  design review that set the direction for PERFORM and the four views
- [`ui-hierarchy.md`](notes/ui-hierarchy.md): the working spec for the layout
  pass that added PERFORM
- [`interaction-2026-09/`](notes/interaction-2026-09/README.md): six
  interaction reviews (119 findings, measured) and the spec that combines them:
  rules, time budget, contracts for words, colour, undo, messages and keys
- [`text-2026-09/`](notes/text-2026-09/README.md): how much the app says,
  view by view, at rest and on request (measured; informed RFC-004)
- [`plugin-lab/`](notes/plugin-lab/README.md): named controls measured on a
  third-party synth, a feasibility study for a plugin
- [`sound-2026-09/`](notes/sound-2026-09/README.md): the films' sound audited
  and auditioned over six rounds; the spec, the scores, the two marks and the
  final reel (informed RFC-007)
- [`vision-2026-09/`](notes/vision-2026-09/README.md): prototype v2 (the
  sound at the centre), the maintainer's decisions round by round, and the
  review of it on desktop and phones (informed RFC-006)
- [`suggest-2026-10/`](notes/suggest-2026-10/README.md): how the model could
  suggest the next module in PATCH; four designs measured for cost and against
  synthetic listeners, and a recommendation (RFC-006 Open 2, Plan-005 task 9d)
- [`spec-time-2026-10.md`](notes/spec-time-2026-10.md): where a browser
  spec's time goes (its boot, its waits for the pool, its own work), here and
  over a CI run's blob reports, and what a cache takes away: not the engine's
  compile, not the veil, but the fill a test waits for (#323)
- [`rust-build-2026-10/`](notes/rust-build-2026-10/README.md): what a faster
  Rust toolchain would save on this repository, measured on a loaded
  machine: sccache across worktrees, the `test-fast` profile, the linker
  (mold on CI), the parallel front end and Cranelift (#321)
- [`render-cost-2026-10/`](notes/render-cost-2026-10/README.md): what one
  render of the audition phrase costs, natively and in wasm: its stages, the
  graph walk against the modules, one voice of each module kind, the changes
  that leave φ the same (built) and the ones that would move it, measured for
  the maintainer (#298); the ladder's one-pass change (L1) is closed there
  (#403)
- [`walk-length-2026-10.md`](notes/walk-length-2026-10.md): two studies of a
  refinement walk's length, closed unfinished on 2026-10-31: fugue-ppl 0.2.3
  and the weighted octaves, each against the 40-step walk, with the builds and
  seeds, the rows never finished and the baselines they leave (#355, #357)
- [`steering-2026-12.md`](notes/steering-2026-12.md): whether the player can
  direct the search: locks as observations in the grammar program (#668), how
  far a suggestion goes and toward which sound, what it may change, curiosity,
  two tastes at once, and what a stored taste costs, each measured on
  synthetic listeners
- [`ci-baseline-2026-10-05.json`](notes/ci-baseline-2026-10-05.json): CI's
  health in the week before #177's wave 0 (Sep 28 to Oct 5, UTC), taken from
  the Actions API on 2026-10-06 with `scripts/ci_stats.py --format json`; the
  base its `--compare` reads #177's targets against. Its kinds of PR are
  ci.yml's lanes as of ADR-023: a PR that changes a workflow or an action is
  a CI PR, even beside docs or the app; the Makefile and the coverage gate's
  scripts are Rust; other scripts are docs and other. #177's own table
  counted a CI PR as Rust. 1,900 of its 2,470 minutes of `main` red are one
  weekend: two reds re-run green by hand (a re-run is not believed), then
  about 30 hours with no push
- [`shell-2026-12/`](notes/shell-2026-12/README.md): every control in the app
  before the new shell, and the source of the mock-up the maintainer approved
  (informed RFC-012)

## Runbooks

- [`wasm-engine-poisoned.md`](runbooks/wasm-engine-poisoned.md): "recursive use of an object", "memory access out of bounds"
- [`stale-wasm.md`](runbooks/stale-wasm.md): the app runs old engine code
- [`wasm-opt-download.md`](runbooks/wasm-opt-download.md): `make wasm` cannot download wasm-opt behind a proxy
- [`disk-full.md`](runbooks/disk-full.md): no space left, mid-build or mid-render
- [`film-shot-fails.md`](runbooks/film-shot-fails.md): a rehearsal shot errors or runs late
- [`browser-queue.md`](runbooks/browser-queue.md): a browser job waits forever
- [`finish-the-view-films.md`](runbooks/finish-the-view-films.md): make a round of the view films, from a fresh machine to published files (the first round is recorded and held)
