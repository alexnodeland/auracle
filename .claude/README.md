# .claude: the Claude Code setup

The skills, subagents, hooks and plugins this repo gives Claude Code. Every
agent's rules are in the `AGENTS.md` files (the root one is the front door);
this page is the detail behind its *Tooling* section.

## Instructions load by directory

Each area's `CLAUDE.md` imports its `AGENTS.md`, and Claude Code reads it when
you work on files there. Every `CLAUDE.md`, the root one too, is that one
line: the rules are in the `AGENTS.md` files, which other agents read as well.

A session in a worktree (`.claude/worktrees/<topic>`, inside the main
checkout) loads its worktree's files and, from an ancestor directory, the
main checkout's root `CLAUDE.md` (and the `AGENTS.md` it imports). The main
checkout is kept on `main` and current, so the two agree; where they differ,
the worktree's own is the one to follow
([`docs/process.md` § Building](../docs/process.md#building)).

## Worktrees (`.claude/worktrees/`)

Every branch's worktree lives here, inside the main checkout, and git
ignores the directory: `make worktree TOPIC=<topic>` makes one (branch
`claude/<topic>` from `origin/main`, with `tests/web`'s packages) and
`make worktree-rm TOPIC=<topic>` removes it and its branch once merged. Claude
Code puts the worktrees it makes itself here too (a subagent's
`isolation: worktree`, `EnterWorktree`, `claude --worktree`). Each is a
checkout of its own, with its own `target/`, `apps/web/pkg/` and
`node_modules/`; the checks and the hooks below never read from one checkout
into another. The hooks and settings are the session's: an agent that a
session in the main checkout starts in a worktree runs the main checkout's
`settings.json` and hooks (`$CLAUDE_PROJECT_DIR`), so a branch that changes
them is live in its worktree only once it merges and the main checkout is
fast-forwarded. Before that, `make dev-check` tries the branch's own
(`.claude/checks/test_hooks.sh`).

## Skills (`.claude/skills/`)

| Skill | Use it to |
| --- | --- |
| `auracle-strategy` | Background: invariants and where knowledge lives (loads itself) |
| `check` | Pick and run the right gates for what changed |
| `wasm` | Rebuild `apps/web/pkg`, and know when it is needed |
| `browser-test` | Run Playwright specs the right way (own port, the browser queue) |
| `truth-pass` | Find every description of a behaviour you changed and make it true |
| `changelog` | Write a change's entry as `changelog.d/<topic>.md`, in the house voice |
| `film` | Make or change a film: script, voice, shots, rehearsal, recording, publishing |
| `ship` | Take one task from its issue to a merged PR: worktree, brief, build, review, PR, CI, merge, clean up ([`docs/process.md`](../docs/process.md)) |
| `ship-wave` | Run several at once with the saved workflows, and the operator's part around each run: worktrees, launch, the result, voice drafts as a batch, ship, watch, rebase on a conflict ([`docs/process.md` § Waves](../docs/process.md#waves)) |

## Agents (`.claude/agents/`)

| Agent | Give it |
| --- | --- |
| `engine-engineer` | Changes in `crates/`: the grammar, φ, the taste model, the session engine, the bindings |
| `web-engineer` | Changes in `apps/web`: the instrument's views, worker protocol, audio, MIDI |
| `film-producer` | One film end to end, up to a clean rehearsal |
| `docs-writer` | Guide, reference and landing copy that must match the app |
| `truth-auditor` | Read-only: walk a view or feature against its descriptions and report every gap |
| `reviewer` | Read-only: review a diff against this repo's invariants |

Give agents that change code their own worktree, under `.claude/worktrees/`.
They commit there and hand back a report; they never push their branch, open a PR
or merge (`scripts/ops/check_branch.sh` tests a copy of it on GitHub).
The session that coordinates the work (the operator) reviews, pushes and opens
the PR in the merge queue, which merges it once the full gate is green on its
batch ([`docs/process.md`](../docs/process.md)). The one-browser rule applies
to agents too.

### Choosing the model

Each agent definition names Opus as its default (`model: opus` in its
frontmatter). The operator chooses the model for each task, Opus or Sonnet, by
how hard the task looks: how much design, diagnosis or judgment it takes, and
what a wrong answer costs. By hand, that is the Agent tool's `model`. In a
workflow, every `agent()` call passes a `model`, which the script sets from the
stage. The operator changes a stage with `models: {stage: 'opus' | 'sonnet'}`
in the run's args, and in `ship-issues` an item's own `model` sets its build and
fix stages.

`opus` and `sonnet` are the aliases the Agent tool and a workflow's `model`
take. They name the current models: Opus and Sonnet 5.5 as this is written.

| Model | For | For example |
| --- | --- | --- |
| Opus | Work that takes design, diagnosis or judgment, or whose wrong answer is not recovered later | Building a feature or fixing a bug; finding a flake's cause, and proving its fix (a failure on the assertion or a timeout elsewhere); a test that kills a mutant by asserting a behavior; reviewing a branch, and its descriptions against every page that describes it; re-checking a blocking finding, the last gate on it; planning a wave |
| Sonnet | Work with a clear recipe and an easy check, or one that a script checks again | Listing issues; reading one issue; the first count of a crate's mutants; a rebase, the quick gates and the PR checks; a review lens for voice or for CI and process; an item whose issue says exactly what to change and a gate proves it |

When in doubt, use Opus. A wrong answer from the cheaper model costs a review
round, and that costs more than the tokens saved.

Each workflow's defaults, by stage:

| Workflow | Opus | Sonnet |
| --- | --- | --- |
| `ship-issues` | build, review, fix, verify | finalize |
| `fix-flake` | diagnose, fix, prove, review, verify | finalize |
| `mutants-burndown` | kill, remeasure (the run after), review, fix, verify | measure (the run before), finalize |
| `review-pr` | the correctness, descriptions and tests lenses, every refuter | the voice and process lenses |
| `triage-backlog` | plan | list, read |

The advisor is a tool, when the session has one, that gives your work so far to
a stronger model for a second opinion. Every agent definition says to call it
before committing to an approach, when stuck or going in circles, and before
reporting done. So does every workflow prompt for substantive work. Two skip it,
because they only list or count: `triage-backlog`'s list of open issues, and
`mutants-burndown`'s first measure. `make dev-check` holds all of this
(`scripts/ops/check_workflows.mjs` and `scripts/ops/workflows.test.mjs`): a
model on every `agent()` call, `opus` or `sonnet`; each stage's default; a
`models` override or an item's `model` reaching its stage and no other; the
advisor line in every prompt but those two; and `model: opus` and the advisor
line in every agent definition.

## Workflows (`.claude/workflows/`)

Claude Code workflows, saved by name (the Workflow tool runs one by its
file's name): a script that runs agents in stages, each agent's result
checked against a schema. The `ship-wave` skill says when and how to run
each; they spend many tokens, so one runs when the maintainer asks for a
wave or for it by name.

| Workflow | Runs |
| --- | --- |
| `ship-issues` | Build, review, fix, a second look at the blocking fixes, and finalize (rebased onto `origin/main`, the quick gates and the PR checks again), per issue or bundle; one per run, so each completion notifies |
| `fix-flake` | One flaky test: diagnose, fix, prove (repeat runs at throttle 4 and under load, a mutation it must fail on), review, finalize |
| `triage-backlog` | One read-only agent per open issue, then waves, bundles, chains and the maintainer's questions |
| `review-pr` | Five review lenses in parallel, then an agent that tries to refute each finding; the survivors, ranked |
| `mutants-burndown` | One crate's surviving mutants killed file by file, measured again, reviewed and finalized |

A workflow file is a plain script, not a module: `export const meta = {…}`
(a pure literal), then a body that ends in a top-level `return`. `node
--check` passes such a file whatever it holds, so
`scripts/ops/check_workflows.mjs` checks them instead (`make dev-check`,
and the after-edit hook): meta, the phases it names, no `Date.now()`,
`Math.random()` or Node API, and a dry run of the body on stubbed agents
with sample `args` for each, which it keeps. A new workflow adds its sample
there, and every `agent()` call passes `model: 'opus'` or `model: 'sonnet'`
([Choosing the model](#choosing-the-model)). What the workflows promise the
operator is tested on scripted agents in `scripts/ops/workflows.test.mjs`: an
item of `ship-issues`, `fix-flake` or `mutants-burndown` is `ready` only when
every agent it needed came back, and `review-pr` loses no finding. An agent
label is `<stage> <key>` (`build #233`, `fix #233 r2`), which `wf_result.py`
reads a running workflow's journal by.

## The operator's scripts (`scripts/ops/`)

Around a run, for the operator (Python's standard library and bash; the
repository from the `origin` remote, `GH_REPO` to override; their tests in
`make dev-check`):

| Script | Does |
| --- | --- |
| `wf_result.py <run>` | Reads a finished run's output file, or a running run's journal, and writes each branch's PR body and a summary: status, problems, voice drafts, open items by kind, the `ship_pr.sh` command |
| `check_branch.sh <worktree>` | Tests a branch on GitHub before it has a PR: the full gate on a copy of its last commit, two runs at once, then says what failed and deletes the copy. Run it in the background |
| `ship_pr.sh [--full-ci] [--hold] [--priority] <worktree> <branch> <title> <body>` | Checks the title and body as `PR checks` will, pushes, opens the PR with `queue` and queues it (`--full-ci`: opened with `full-ci`, queued once its Slow suite is green; `--hold`: opened with neither the label nor the comment, for `queue_group.sh`); through the REST API when `gh pr create` fails |
| `queue_group.sh [--drop-red] <pr>...` | Waits until each PR's `CI`, `PR checks` and `Mutants in the changed code` (and a `full-ci` PR's Slow suite) are green on its head, then labels all `queue` and comments `@mergifyio queue` on each, within seconds, so a wave's PRs share a batch (it warns of more than three, which fit no batch); stops and names a PR that went red (`--drop-red` leaves it out); run as a background task. Its rule is `queue_state.py --ready` |
| `watch_queue.sh <pr>...` | Polls until a PR merges, closes, leaves the queue, goes red, or (`full-ci`) its Slow suite finishes; run as a background task. Its rule is `queue_state.py` |
| `rows_resolve.py <file>...` | Resolves a diff3 rebase's line-wise conflicts (table rows, a list, words added to one line) and refuses a real overlap |
| `check_workflows.mjs` | Checks the saved workflows, as above |

## Hooks (`.claude/hooks/`, wired in `.claude/settings.json`)

- **Session start** (`session-start.sh`): says when `apps/web/pkg` has no
  built engine, is older than the Rust it is built from (a `.rs` file under
  `crates/`, a crate's `Cargo.toml`, or `Cargo.lock`), or is a quick
  `make wasm-dev` build or an unfinished one (a build that failed or was
  stopped), which the browser specs and the films refuse, in the checkout the
  session's directory is in, a worktree's own when it is in one; and how many
  jobs wait in the browser queue and whether a film's `footage.mjs` is
  running. It never fails the session. On Claude Code on the web
  (`CLAUDE_CODE_REMOTE=true`) it first runs `web-setup.sh`, which sets the
  cloud container up as `make setup` sets up a laptop: binaryen's `wasm-opt`
  at the version `wasm-pack` asks for, on `PATH`
  ([`docs/runbooks/wasm-opt-download.md`](../docs/runbooks/wasm-opt-download.md));
  `scripts/setup.sh --no-engine` (minutes on a cold container, seconds once
  its tools are there); then the engine (`make pkg-reuse`, else
  `make wasm`). All of it runs detached in the background, logged under
  `$TMPDIR/auracle-web-setup/<checkout>`, so the session starts at once and
  the report says the setup is running; a step that failed is reported at
  the next session start. A clear or a compaction sets up nothing.
- **Before an edit** (`guard-generated.sh`, on Edit, Write and MultiEdit):
  refuses a hand edit under any of the five generated paths of the file's
  own checkout (a worktree under `.claude/worktrees/` included), saying what
  writes each: `apps/web/pkg/` (`make wasm`), `site/` (`make site`), `target/`
  (cargo), `www/docs/src/img/` (a copy of the landing page's screenshots) and
  `www/landing/assets/film/` (`publish.py`), and to the presets' two
  generated files, `apps/web/perform-wirings.json` (`make perform-wirings`)
  and `apps/web/preset-faces.json` (`make preset-faces`).
- **After an edit** (`post-edit-check.sh`, on Edit, Write and MultiEdit):
  `rustfmt` on a `.rs` file; `node --check` on `.js`, `.mjs` and `.cjs` (as an
  ES module under `apps/web/`, which also catches a backtick inside
  `live-audio.js`'s `PROCESSOR`, and for any other `.js` with an `import` or
  `export`: a plain `--check` passes such a file whatever it holds); the
  workflow check on a saved workflow (`.claude/workflows/`, not a module);
  ESLint on a spec or helper in `tests/web`,
  as `make spec-lint` runs it, where `tests/web`'s packages are installed
  (`npm ci` there; a few tenths of a second for one file); `py_compile` on
  `.py`; `json.tool` on `.json`; `bash -n` on `.sh`. It skips the file's own
  checkout's `target/` and `apps/web/pkg/`, and `node_modules/`. A failure
  comes back to you at once, not at `make check` time.
- **Before a Bash command** (`guard-bash.sh`): refuses `cargo test` on any
  crate without `--release`, `--profile` or `--doc` (use
  `--profile test-fast`), and `cargo nextest run` or `list` without
  `--release`, `--cargo-profile` or `--archive-file` (use
  `--cargo-profile test-fast`), and refuses `playwright test` outside
  `one_browser.sh` (a `--list` and `make smoke` are let through). Each refusal
  says the right command.

`.claude/checks/test_hooks.sh` runs the hooks against inputs they must block
and pass, in a fake main checkout with a worktree inside it too
(`make dev-check`). A hook that reads a path or a directory finds its
checkout as the nearest directory above it holding a `.git`
(`.claude/hooks/_root.sh`).

## Plugins

The [principled](https://github.com/alexnodeland/principled) marketplace is
enabled for this project: `principled-docs` (proposals → decisions → plans,
ADR immutability), `principled-architecture` (modules mapped to their ADRs,
drift) and `principled-quality` (spec-driven review checklists). `docs/` follows
its layout, so `/new-adr`, `/new-proposal`, `/new-plan`, `/arch-drift` and
`/review-checklist` work here. User-facing decisions still go in the published
reference; see [`docs/README.md`](../docs/README.md) for which record gets what.
