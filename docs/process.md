# How work flows

How a change gets from an idea to `main` and the live site. This is the
canonical description: when practice changes, this page changes in the same PR.
It was settled by [RFC-009](proposals/009-how-work-flows.md) and is recorded as
[ADR-019](decisions/019-work-flows-through-issues-and-prs.md), as
[ADR-020](decisions/020-merge-at-green-one-pr-in-ci.md),
[ADR-021](decisions/021-merges-go-through-mergifys-queue.md),
[ADR-023](decisions/023-the-gate-runs-in-the-queue.md) and
[ADR-029](decisions/029-only-a-real-fault-holds-a-branch.md)
amend it. The `ship` skill (`.claude/skills/ship/`) walks one task through it
with the exact commands; the `ship-wave` skill runs several at once with the
saved workflows ([Waves](#waves)).

## The lifecycle

| Stage | What it produces | Where it lives | Who |
| --- | --- | --- | --- |
| 1. Something worth doing | An issue | GitHub issues | Anyone |
| 2. Worth arguing first? | A proposal (RFC) | [`proposals/`](proposals/) | The maintainer decides |
| 3. Accepted | An ADR for each decision the RFC makes, and a plan when the work spans more than one PR | [`decisions/`](decisions/), [`plans/`](plans/) | |
| 4. Planned | One issue per plan task, in the plan's milestone | GitHub issues | The operator |
| 5. Briefed | What the builder needs: scope, decisions, tests, docs, report | The issue body, or a brief it links | The operator |
| 6. Built | Commits on `claude/<topic>`, in a worktree of its own (`.claude/worktrees/<topic>`) | A branch | An agent on the model the operator chose, or a person |
| 7. Reviewed | Ranked findings, fixed; the fixes re-reviewed | The review's report | The `reviewer` agent |
| 8. Proposed | A pull request that names its issues (`Closes #N`, `Refs #N`), labelled `queue` (a wave's PRs are labelled together, once all are green) | GitHub PRs | The operator, or a contributor for their own branch |
| 9. Checked | Green `CI` (the fast lane), `PR checks` and `Mutants in the changed code` on the PR, then the full gate green on the queue's batch | GitHub Actions | CI |
| 10. Merged | One squash commit on `main`, once the full gate is green on top of `main` | `main` | The merge queue (Mergify) |
| 11. Shipped | `main` verified (reused or run), the site deployed from CI's build | GitHub Actions, Pages | CI |
| 12. Closed | The issues it finishes closed, the ones it advances and their parents told, the boxes naming them in other issues ticked; the plan's progress updated, the worktree removed | GitHub issues | `PR checks` on merge; the operator |

Small fixes skip stages 2–4: an issue (or a failing test) is enough. Stages 2
and 3 are for changes big enough to argue about first, as
[`README.md`](README.md#which-record-gets-what) says.

**The operator** is whoever coordinates the work: the maintainer, or a lead
session acting for them. Agents commit on their branch; the operator pushes
it, opens the PR with the `queue` label, and cleans up once the merge queue
has merged it. A human contributor pushes their own branch (or fork) and
opens their own PR; the maintainer reviews it and puts it in the queue.
Either way there is one merge queue and one place where "is this ready?" is
decided.

## Issues

Every piece of outstanding work is an issue: a plan task, a bug, a flaky test,
a follow-up a review raised, a dependency bump. Nothing outstanding lives only
in a plan's prose, a session's notes or a conversation.

- **Types** (one label each): `task` (planned work, usually a plan task),
  `bug`, `flake` (a test that passes only sometimes), `enhancement`,
  `documentation`, `dependencies`.
- **Areas** (as many as apply): `area:engine`, `area:web`, `area:tests`,
  `area:ci`, `area:site`, `area:films`.
- **Plans:** `plan-005`, `plan-008`, and one per plan that gets tasks.
- **State:** `quarantined` (a test tagged `@quarantine` for this issue),
  `blocked` (waiting on another issue or on the maintainer; the body says
  which).
- **CI:** `full-ci` on a PR asks the *Slow suite* to run on it in full
  (adding the label starts a run, and every push to the PR runs it again).
  Without it the *Slow suite* does not run on a PR at all.
- **Merging:** `queue` on a PR puts it in the merge queue
  ([CI and merging](#ci-and-merging)). `priority` on a PR that fixes CI or a
  flaky test puts it at the front of the queue. `dequeued` is Mergify's, on
  a PR that left the queue without merging.
- **Milestones:** one per plan ("Plan-008: the shell", "Plan-005: the sound at
  the centre"), and one per standing stream of work ("Testing and CI",
  "Films: Wave 3", "fugue 0.2.3"). An issue with no milestone is the backlog:
  real, not yet scheduled.
- **Titles** say the outcome, not the activity: "Faces on the PRESETS rows",
  not "Work on preset faces". A flake's title is `Flaky: <file> '<test title>'`
  (the file without `.spec.js`; the title may be cut short with … and a note
  may follow it): the nightly *Flake hunt* finds an open flake's issue by it.
- **Bodies** follow the templates in `.github/ISSUE_TEMPLATE/`: a task names
  its plan, its brief and what done means; a flake names the test, the run
  that caught it, why it fails, the fix, and whether it is quarantined. A
  flake's issue the *Flake hunt* opens begins as its first report instead
  (the run, the test, how many of its runs failed, the first error line, the
  CPU); whoever takes it adds the template's sections.
- **Plans link their issues.** A plan's progress table has an issue column,
  and each task row links its issue and, once merged, its PR. The plan stays
  the design; the issue tracks the work.

## Building

- **One worktree per branch**, inside the main checkout at
  `.claude/worktrees/<topic>`, which git ignores: `make worktree TOPIC=<topic>`,
  from any checkout, fetches, makes `claude/<topic>` from `origin/main` there,
  installs `tests/web`'s packages in it and copies in the release engine of
  another checkout built from the same Rust, if there is one (`make
  pkg-reuse`; if not it says `make wasm` is owed). By hand, from the main checkout:
  `git worktree add -b claude/<topic> .claude/worktrees/<topic> origin/main`.
  Claude Code puts the worktrees it makes itself there too (a subagent's
  `isolation: worktree`, `EnterWorktree`, `claude --worktree`). A worktree
  made beside the main checkout before this (`../auracle-wt-<topic>`) is
  finished where it is. An agent's branch is `claude/<topic>`; a contributor
  names theirs as [`CONTRIBUTING.md` § Workflow](../CONTRIBUTING.md#workflow)
  says (`BRANCH=`). Never build in the main checkout while other work is in
  flight there.
- **The main checkout stays on `main`, clean and current:**
  `git -C <main checkout> merge --ff-only origin/main` after each fetch. A
  session or an agent in a worktree inside it also loads the main checkout's
  root `CLAUDE.md` (and the `AGENTS.md` it imports), from an ancestor
  directory, beside its worktree's own files; kept current, they say the
  same. Where they differ, the worktree's own `AGENTS.md` is the one to
  follow: it is the branch's. The hooks and settings are the session's: an
  agent that a session in the main checkout starts in a worktree runs the
  main checkout's `.claude/settings.json` and the hooks it names
  (`$CLAUDE_PROJECT_DIR/.claude/hooks/`). A branch that changes them is live
  in its own worktree only once it merges and the main checkout is
  fast-forwarded; until then `make dev-check` tries the branch's own hooks
  (`.claude/checks/test_hooks.sh`).
- **Each worktree is a checkout of its own.** Its build output (`target/`,
  `apps/web/pkg/`, `tests/web/node_modules/`) is its own: cargo, rustup, Node
  and the specs' server find its files before the main checkout's. The
  repo's checks and hooks never read from one checkout into another: the
  checks read their own directories, the one that walks the tree (the agent
  docs') leaves out `.claude/worktrees/` and any directory holding a `.git`
  (a worktree's is a file), `make mutants` copies into each job's tree only
  what git tracks or does not ignore (`.cargo/mutants.toml`), and the hooks
  judge a path from the root of the checkout it is in. `rg` and `git grep`
  skip the worktrees too, since git ignores them; a `grep -r` or `find` from
  the main checkout's root does not.
  `git clean -fdx` in the main checkout leaves a worktree alone, but `-ffdx`
  deletes it, work and all.
- **Builders commit only.** An agent never pushes its branch, opens a PR or
  merges. Its commits are small, one area each, each leaving the app working.
  It may test its branch on GitHub with `scripts/ops/check_branch.sh`, which
  pushes a copy under `check/` and deletes it.
- **The model is chosen per task.** The operator picks Opus or Sonnet for each
  agent it starts, by how hard the task looks and what a wrong answer costs:
  Opus for design, diagnosis and judgment, Sonnet for work with a clear recipe
  and an easy check, and Opus when in doubt
  ([`.claude/README.md`](../.claude/README.md#choosing-the-model) has examples
  and the aliases, `opus` and `sonnet`, which name the current models). The
  agent definitions default to Opus. An agent calls the advisor tool, when the
  session has one, before it commits to an approach, when it is stuck, and
  before it reports done.
- **Commit messages** explain why (root `AGENTS.md` rule 8). They carry
  `Refs #N` when an issue exists. No hand-written attribution trailers: no
  `Co-Authored-By`, no "generated with" line, no model name or version. When
  the session asks for a session link line, it is the message's last line and
  nothing follows it.
- **The gates a builder runs** match what the branch can break
  ([ADR-029](decisions/029-only-a-real-fault-holds-a-branch.md) rule 2). Always
  the fast ones for what changed (the `check` skill). Words alone owe nothing
  more. A change to how something looks owes the specs of the views it
  changes, and a look in Chrome's and Safari's engines at the sizes a phone's
  browser leaves (402 × 725, 375 × 547, 874 × 330, 667 × 331); a change to what a control
  does, the full gate once as well; sound, learning or saved data, everything.
- **Browser tests run on GitHub, from the first commit.**
  `scripts/ops/check_branch.sh <worktree>`, as a background task, runs the full
  gate on the branch's last commit, on sixteen runners or so, and says what
  failed. Two such runs go at once; a third waits its turn. The Mac is for
  looking, and for the spec being written, through the browser queue on the
  branch's own port. No repeated run is owed before the push: the PR's own
  CI burns in the spec files it adds or
  edits, three times each (*Burn-in*, #456), as many as fit its runners,
  and the queue's run has the rest. Files its summary lists *Not burned in*
  (an edit too heavy for its runners) are burned in on a workstation
  (`make browser-changed REPEAT=3`), and so are those of the tests it lists
  *Not run every time* (their runner ran out of time among the repeats).
- **Small.** A branch is about 400 changed lines without its tests, and merges
  within a day of its first commit. A brief that will not fit is split before
  the builder starts: two PRs that each merge on their first green run land
  sooner than one that goes round three times. It is reviewed as soon as its
  main path works.
- **Rebasing while building or in review** is only to resolve a conflict,
  or to move a branch built on the one ahead onto `main` once that one has
  merged ([CI and merging](#ci-and-merging)). The merge queue tests a PR on
  top of `main` itself, without touching its branch.
- **Descriptions stay true in the same change**
  ([ADR-004](decisions/004-descriptions-stay-true.md)): the guide, the
  reference, in-app copy, the changelog entry (`changelog.d/<topic>.md`,
  which a release moves into `CHANGELOG.md`), and the plan's as-built
  section.
- **Drop no functionality.** When something moves or is retired, every
  capability keeps a home by mouse, keyboard and touch, and the builder's
  report has the before → after table that shows it. Where a capability has
  no home, the builder stops and asks.
- **New words:** a new term, label or phrase that `www/brand/voice.md`'s word
  table governs gets a row there before it ships, and the maintainer approves
  every change to that guide ([ADR-013](decisions/013-one-voice.md),
  [`voice.md` § How this is kept](../www/brand/voice.md#how-this-is-kept)).
  The builder drafts the rows in its report; the operator batches them into
  one question; the approved rows are committed. A sentence written in the
  existing words (most toasts and status lines) needs no row, only the voice
  check.
- **Cache-busters:** none to bump. `index.html` names its stylesheets and
  `main.js` plainly, `parts.html` all it loads, and the copies the site and
  the bundle ship get each file's content hash (`www/stamppage.py`, run by
  `make site` and `make bundle`; a file a page newly asks for is added to its
  list). The modules, the worker and the engine are stamped from
  `pkg/build.json` (`make wasm-stamp`). The dev server sends `no-store`.

## Review

Every branch is reviewed before its PR, by the `reviewer` agent (read-only)
or a person, against:

- **Correctness**, with a concrete scenario for each finding (inputs, state,
  wrong result), verified by running something where it can be.
- **Drop nothing:** everything the change moved is still reachable by mouse,
  keyboard and touch.
- **Truth:** ADR-004 (every description of the changed behaviour) and
  [ADR-012](decisions/012-motion-shows-what-the-engine-does.md) (every mark
  and motion an engine fact).
- **Spec robustness** under the no-retry policy: waits on states, never on
  times; no exact count of something a slow runner may do twice; no speed
  bound but a budget
  ([ADR-022](decisions/022-a-slow-runner-makes-a-test-slower-never-wrong.md));
  no assertion that can pass vacuously.
- **Latency** ([ADR-025](decisions/025-every-interaction-answers-at-once.md)):
  a change that adds, between a gesture and its answer, a wait on a render, a
  measurement, a fit, or a round trip behind one is a finding, and a new
  interaction lands with its `app.budget`.
- **Tests that notice:** in Rust, every mutant of the changed code is
  caught (the builder's `make mutants DIFF=1`, or the PR's *Mutants*
  summary), or excluded as equivalent in `.cargo/mutants.toml` with its
  reason ([`crates/AGENTS.md` § Mutation testing](../crates/AGENTS.md#mutation-testing)).
- **The area's invariants** (its `AGENTS.md` and ADRs).

Findings come back ranked, and review is **one round**:

- **Blocking findings** are fixed on the branch before the PR, and the
  fixes, not the whole branch, get a second look:
  - a wrong result;
  - a dropped capability;
  - an untrue description;
  - a spec that can pass vacuously or that a slow runner can fail;
  - a mutant of the changed code that survives: the PR's *Mutants* check
    keeps the PR out of the queue until it is killed with a test, or
    excluded as equivalent in `.cargo/mutants.toml` with its reason. Saying
    why in the PR body is not enough on its own.
- **Every other finding becomes an issue,** and the branch ships
  ([ADR-029](decisions/029-only-a-real-fault-holds-a-branch.md)): one issue per
  area, not one per finding, named in the PR body. So does small work the
  builder lists as left open, and a choice for the maintainer. A real fault the
  builder left open is fixed, like a blocking finding.
- A finding the operator declines is said in the PR body with the reason.
- Nothing is added once the PR is open ([Merge at green](#ci-and-merging)):
  a branch that grows in CI runs CI again, and every run is another roll of
  the flaky dice.

## Pull requests

- The operator pushes an agent's branch and opens the PR, in the merge queue:
  `gh pr create --base main --head claude/<topic> --title "<type>(<scope>): <what is true now>" --body-file <file> --label queue`,
  and the label queues it ([CI and merging](#ci-and-merging)). A wave's PRs
  are opened held, without the label, and queued together
  ([Waves](#waves)).
  A contributor opens theirs from their own branch or fork, and the
  maintainer adds the label once it is reviewed.
- **The title** is the squash commit's subject on `main`, so it starts as a
  commit's does (root `AGENTS.md` rule 8): a type (`feat`, `fix`, `docs`,
  `tests`, `test`, `ci`, `build`, `refactor`, `perf`, `chore`, `revert`,
  `style`, or `release` for a release PR), an optional `(scope)`, then
  `: ` and what is true now: `fix(web): a toast that names a replaced sound
  is never dropped`. A topic that isn't a type is a scope:
  `feat(tokens): …`. A revert's title is `revert: <the title it reverts>`;
  GitHub's Revert button writes `Revert "<title>"` instead, so retitle the
  PR it opens, and give its body a `Refs #N` or a `No issue:` line, since
  the `Reverts <owner>/<repo>#N` it writes names a PR, not an issue.
- **The body** says what changed for a player or a contributor, why, how
  (the decisions a reviewer should look at), and what was checked (gates,
  specs and their counts, the review and what it found). It names its
  issues, one per line: `Closes #N` for each issue it finishes, one keyword
  per issue, since GitHub reads one issue per keyword (`Closes #a, #b`
  closes #a only); `Refs #N` for each it advances. Most PRs have one; a
  small fix seen in passing may stand alone, and its body says why on a
  line that starts `No issue:`. A Dependabot bump stands alone as it is.
  When an agent session
  made the PR, the body ends with the session's link line. The body stays on
  the PR: the squash commit on `main` is `<title> (#<n>)` with the PR's
  commit messages as its body (the repository's squash setting), so each
  commit's why reaches `main`.
- **`PR checks`** (`.github/workflows/pr-checks.yml`, its logic in
  `scripts/pr_checks.py`) runs whenever a PR's title, body or commits
  change, so a fixed body passes without a push. It fails a title with no
  type, a closing keyword followed by a list, a body that names no issue
  and has no `No issue:` line, an issue that doesn't exist or is a PR, and
  a closed issue named with `Closes`; each failure says what to write. It
  warns, and never fails, when `apps/web/`, `www/docs/src/` or
  `www/landing/` changed with no entry in `changelog.d/`. A Dependabot PR's
  title is checked and its links are not: its body is the upstream release
  notes. `python3 scripts/pr_checks.py check --pr <n>` runs it by hand.
- **On merge** into `main`, the same workflow's *Issues on merge* job
  comments on each `Refs` issue with the PR that advanced it; closes each
  `Closes` issue GitHub didn't close (it reads the issue again for up to a
  minute first, since GitHub closes them a moment after the merge), with a
  comment saying why; and tells the parent of each issue that closed
  (GitHub's sub-issues) which closed, with which PR, and how many of its
  sub-issues are closed. In the other open issues (an umbrella's
  checklist), it ticks each box that names an issue that closed, once
  every issue the box names is closed as completed: a box naming
  `#130 + #153` waits for both. So a box names only the issues whose
  closing finishes it; a step beyond them (a setting, a rule) gets a box
  of its own. A PR a box names is not an issue to wait for. A box in code,
  in an HTML comment or in a quote is left, and so is one that names
  another repository's issue, or an issue closed as not planned or as a
  duplicate. It changes only the `[ ]`, and only on a line still as it was
  read: it reads the body again just before the write, and again a few
  seconds after it, to tick again a box another merge's run put back (a
  queue batch merges its PRs seconds apart). A merge into another branch
  (a PR stacked on another) closes nothing, as GitHub's own closing
  keywords don't. It writes one comment per issue, each line in it marked
  (each box it ticked is a line of its own, quoted in code so no one is
  notified again): run again (a red run is a read or a write that failed),
  it posts only the lines missing, and nothing twice. A PR from a fork gets
  a read-only token there, so its issues are updated by hand.
  `python3 scripts/pr_checks.py merged --pr <n> --dry-run` says what it
  would do.
- `.github/PULL_REQUEST_TEMPLATE.md` is the checklist.

## CI and merging

**CI costs nothing, and stays that way** (the maintainer, 2026-12-24). The
repository is public, so GitHub's standard runners are free. Its larger runners
are billed even here, and its pages don't say whether the files a run stores are
free. So every job runs on `ubuntu-24.04`, and every stored file says how long it
is kept: a browser runner's results 2 days, a failed run's report 3, nothing over
14. `scripts/ci_spend.py` refuses anything else in `make dev-check`. Making the
repository private, or adding a paid service, is the maintainer's decision.

CI is the gate ([`architecture/testing.md` § CI tiers](architecture/testing.md#ci-tiers)),
in two lanes ([ADR-023](decisions/023-the-gate-runs-in-the-queue.md)):

- **A PR's own run is the fast lane.** Its `CI` check holds Lint, Coverage
  (the Rust tests) and the Doctests when Rust changed; Web and Site when the
  site, the docs or the app changed (Web alone for a script's own tests, and
  nothing more for a changelog entry, which *What changed* checks on every
  run); Browser smoke when the app, the engine or what runs the specs changed
  (not the specs' lint or CI's flake routing, which no browser reads);
  Worker protocol (`make worker-test`) when the app, the engine or
  `tests/worker/` changed; and the browser specs the change reaches
  (`tests/web/changed.mjs`, as `make browser-changed` picks them before it
  follows the views), on up to
  four runners; and Burn-in, the spec files it adds or edits three times
  each, on up to three runners of its own sized by `main`'s times (#456),
  and no longer once beside the rest. About five minutes for docs; up to
  about ten when Rust changed (Coverage sets the length), an app module's
  specs run (`patch.js` reaches about 23 test-minutes, on four runners) or
  specs are burned in (planned at about six minutes a runner, seven at
  most; files too heavy to fit run once, and the summary names them, as it
  does the tests a runner had no time to repeat).
  - A change whose specs can't be told (`main.js`, `worker.js`, `index.html`,
    `style.css`, a crate) runs the smoke and no other spec. So does a helper
    that more than twenty spec files require, or a change to more than
    twenty spec files. For `worker.js`, Worker protocol is the check.
  - A change to CI itself (`.github/workflows/`, `.github/actions/`) runs the
    full gate in its own lane.
  - **A green PR is fit to queue, not proven.** The fast lane is quick word on
    what the PR changed. The full gate is the merge queue's run.
- **The merge queue's run is the full gate.** Everything, but for a long job
  that already passed on the same files (below):
  Lint, Web, Site, Coverage, the Doctests, Worker protocol and the browser
  tier on sixteen runners or so, about fourteen minutes, on the tree the batch makes on top of
  `main`. It is CI on a draft PR the queue opens from a branch under
  `mergify/merge-queue/`.
  - It waits for at most three runners in a row: *What changed* (which
    restores or builds the engine), then every job that tests at once, then
    `CI` and `Full gate` side by side. The queue merges on both. On a busy
    account each wait can take minutes, and the queue gives a batch's checks
    45 minutes, so no chain is longer
    ([`architecture/testing.md` § CI tiers](architecture/testing.md#ci-tiers)).
  - The queue's runs share one concurrency group. A draft PR the queue
    closed (its batch was reset) has its run stopped when the next batch's
    starts, `CI` and `Full gate` with it, so it doesn't hold runners the new
    one needs. A batch that went red is the exception: its tests had all
    ended, so its `CI` runs to its end (the merged browser report, the
    records), and the next batch's run starts once it has, usually within
    the minute. Not when a job of it was cut off by its own limit, which
    reads as cancelled: that batch's `CI` stops with its run, and its
    records and merged report are lost (the runners' blob reports stay)
    ([`architecture/testing.md` § CI tiers](architecture/testing.md#ci-tiers)).
  - Each class of job that passes in full, in a PR's own run or the
    queue's, leaves a record keyed by the files it reads. The queue's run
    doesn't run the browser tier or Coverage again on files a record says
    passed (#581), so a batch of docs alone waits about two minutes for its tests,
    not nine.
    `CI`'s summary there says what was reused, and from which run
    ([`architecture/testing.md` § CI tiers](architecture/testing.md#ci-tiers)).
- **The required check is `CI`,** in both lanes. `main`'s ruleset requires
  it on a PR's head commit, from GitHub Actions, with no bypass for anyone,
  admins and the queue included; the fast lane's `CI` is what meets it when
  the queue merges the PR. It does not require the branch to be up to date
  with `main`: the queue tests on top of `main` itself. To merge anything
  else, the maintainer edits the ruleset.
- **Every PR also runs *Mutants*,** a workflow of its own, part of neither
  lane's `CI`. Its check, `Mutants in the changed code`, is required by
  Mergify's queue conditions (not by the ruleset): a PR enters the queue
  only once it is green. On a PR that changes a crate it tests the changed
  code, for at most 25 minutes; its summary lists the mutants of it that no
  test noticed, and it is red when one survived or the run broke (the
  unmutated tests failed, or cargo-mutants did). A survivor is killed with a
  test that asserts what the code does, or, when no behavior can show it,
  excluded narrowly in `.cargo/mutants.toml` with its reason
  ([`crates/AGENTS.md` § Mutation testing](../crates/AGENTS.md#mutation-testing));
  the push runs the job again. A timeout is reported and passes, and a run
  the cap stopped passes unless a mutant it judged survived, so no PR is
  held by time alone. A PR that changes no Rust in `crates/` passes at once.
  The builder runs `make mutants DIFF=1` before review, so survivors are
  killed or excluded before the PR. On the queue's draft PRs it passes at
  once, since each PR's own run has judged their code.
- **Codecov comments on the PR** when the PR's own run uploads coverage
  (the Rust's, or the web units' or the worker-protocol tests'), each flag
  the run didn't reach carried forward from `main`. It is a view,
  not a gate: its statuses are informational and never block the queue,
  and Coverage's own gate (`scripts/coverage_gate.py`) is what holds a
  Rust change. Read its JavaScript numbers knowing that the browser specs
  aren't measured
  ([`architecture/testing.md` § Coverage](architecture/testing.md#coverage)).
- **The *Slow suite* runs on a PR only with `full-ci`.** Add the label to a
  PR that changes what the slow tests cover: any crate, `Cargo.toml` or
  `Cargo.lock`, `rust-toolchain.toml`, the `Makefile`,
  `.config/nextest.toml`, `slow-suite.yml` or `.github/actions/`; `apps/web/`'s `worker.js`, `farm.js`, `perform.js`,
  `patch.js`, `live-audio.js`, `audio-in.js`, `explain.js`, `faces.js` or
  `vessel.js`; `tests/web/`'s `fixtures.js`, `playwright.config.js`,
  `package.json` or `package-lock.json`; a spec file that holds an `@slow` or
  `@quarantine` test; or a `main.js` change that reaches EVOLVE's
  generations or PERFORM's offers. It is none of the queue's conditions;
  without the label, the push to `main` is where a slow test catches the
  change (a push to `main` that changes nothing those tests cover runs
  none of them, unless it cancelled a waiting nightly run, which it then
  stands in for). By hand, a `full-ci` PR is queued at once. A wave holds
  it out of
  the queue until its Slow suite is green (`scripts/ops/ship_pr.sh --full-ci`,
  then `scripts/ops/queue_group.sh`, which waits for the suite;
  [Waves](#waves)): a wave's PRs land minutes apart, and a slow test one of
  them broke would turn up on `main` with several to suspect.
- **Wait on the state, never a fixed time:** poll until the run completes,
  or the PR merges or leaves the queue, then read what happened.
- **The merge queue merges**
  ([ADR-021](decisions/021-merges-go-through-mergifys-queue.md),
  [ADR-023](decisions/023-the-gate-runs-in-the-queue.md)). Mergify's queue,
  set up in `.mergify.yml`, is how a PR reaches `main`:
  - A reviewed PR is opened with the `queue` label, and the label queues
    it, through Mergify's auto-merge conditions. They act while Merge
    Protections is active for the repository in Mergify's dashboard, which
    the maintainer switched on on 2026-10-08 (not enforced). A
    `@mergifyio queue` comment is for putting a PR back that left the
    queue, or the box Mergify's comment offers. A wave's PRs are the
    exception: they are opened without the label and labelled together
    ([Waves](#waves)).
  - It enters the queue once its fast lane's `CI`, its `PR checks` and its
    `Mutants in the changed code` are green. All three are
    required of every PR, in either of `.mergify.yml`'s queues. A crate
    PR's *Mutants* run takes up to 40 minutes, so it often enters well
    after its fast lane is green.
  - The queue tests up to three queued PRs together, a batch, on a draft PR
    of its own, on top of `main`: one full gate for the batch. A batch waits
    at most six minutes for company, counted from its first PR's entry. A
    wave's PRs are queued together, in groups of up to three, so they share
    a batch ([Waves](#waves)). One batch is tested at a time.
  - Green, the queue squash-merges each PR of the batch on its own, the head
    that was tested, so nothing pushed after the check merges unchecked. Each
    commit is `<title> (#<n>)` with the PR's commit messages. The queue never pushes to
    a PR's branch.
  - A PR labelled `priority`, a fix to CI or to a flaky test, goes into the
    next batch ahead of everything else queued. The batch being tested goes
    on.
  - A release PR (labelled `release`: `CONTRIBUTING.md` § Cutting a release)
    is queued on its own, tested alone and merged alone, also ahead of the
    rest, so its merge commit's tree is exactly the tree the full gate
    tested.
- **A PR can be green on its own run and red in the queue.** Then its batch
  is split: Mergify tests the parts, the first part first, merges a part that
  passes and splits a part that fails again. A PR that fails on its own is
  the one at fault. The others go on, and nothing is retried: Mergify's
  automatic retries are off, and a red check is never re-run until it
  passes.
  - The PR at fault gets the `dequeued` label; its *Mergify Merge Queue*
    check and the queue's comment say why it left and which check failed.
    The red run is the draft PR's, on its `mergify/merge-queue/` branch.
  - The red run is read, then fixed or quarantined on the branch
    ([Flakes](#flakes)).
  - It goes back in with `@mergifyio queue` (the `queue` label stays on).
    A run that was cancelled rather than failed goes back in as it is.
  - A flake in the queue lands on someone: Mergify doesn't run the red batch
    again, so the PR it was last narrowed to is dequeued, though it changed
    nothing the failed test covers. A dequeued PR whose red run failed a
    test it doesn't touch, for a cause outside it, is a flake case
    ([Flakes](#flakes), step 4): the test is quarantined with one commit on
    that PR, and the PR goes back in.
  - A PR whose own fast lane, `PR checks` or `Mutants in the changed code`
    is red never entered the queue: it enters once a fix makes them green.
- **Merge at green.** A PR whose `CI`, `PR checks` and
  `Mutants in the changed code` are green and that has no blocking finding
  is in the queue then. Nothing is added to
  a green PR. A finding raised after it, or an improvement seen in passing,
  becomes an issue or the next PR
  ([ADR-020](decisions/020-merge-at-green-one-pr-in-ci.md)).
- **A line of PRs.** The next PR in a line may be built on the branch of the
  one ahead. It is pushed only once that one has merged, moved onto `main`
  first: `git rebase --onto origin/main <the one ahead's last head>`. Don't
  push it stacked on the one ahead: a squash merge gives `main` one new
  commit, and the branch behind, still carrying the old ones, conflicts
  wherever both PRs changed the same lines.
- **A conflict takes a PR out of the queue.** Two PRs that both edit the same
  lines can't go in one batch. The second is held, keeping its place, while
  the one ahead is in the queue; once that one merges, the second conflicts
  with `main` and leaves the queue. A conflict with `main` itself takes a PR
  out at once. Changelog entries never conflict, since each is a file of its
  own in `changelog.d/`. Rebase it on `main` by hand, push with
  `--force-with-lease=<branch>:<the head on GitHub>`, and queue it again.
- **By hand, only when Mergify is down:** on a PR up to date with `main`
  (rebased if `main` moved), run CI by hand on its branch (Actions → CI → Run
  workflow: a run by hand is the full gate), and once that run and the PR's
  `CI`, `PR checks` and `Mutants in the changed code` are green,
  `gh pr merge <n> --squash --match-head-commit <sha> --subject "<title> (#<n>)"`.
  Nothing enforces the full run first: the ruleset requires only `CI` on
  the PR's head, the fast lane, so a merge by hand without it lands code
  that only the fast lane has seen. A merge from outside the queue makes
  the queue start over on the new `main`.
- **Linear:** one merge queue, and never two streams in flight touching
  the same files or the same screen. At most two streams, a wave's included,
  unless the maintainer asks for more
  ([ADR-029](decisions/029-only-a-real-fault-holds-a-branch.md)), and every
  browser job on the Mac still goes through the one queue.
- **On `main`**, a job the queue's run already passed is not run again when
  `main`'s files are exactly the files that run tested (the same git tree):
  the last merge of every batch. The site deploys from CI's own build once
  `CI` is green. `main`'s runs keep the latest only: a batch lands as two or
  three merges seconds apart, a run in progress finishes, the newest waiting
  run replaces any older one, and a run whose commit `main` has already moved
  past runs nothing, since the newest run covers it. The *Slow suite* runs on
  `main` the same way, and nightly; the *Flake hunt* nightly, three runners
  at most. A failure there files an issue. Work off the gate leaves the
  queue its runners: a push to `main` that changes nothing the slow tests
  cover runs none of them (unless it cancelled a waiting nightly run: then
  it runs in the night's place), and the *Slow suite*'s and *Search health*'s
  nightly runs run nothing on a night `main`'s head is the commit their
  newest run on `main` that tested anything tested green, a night's, a
  push's or one by hand, each saying so in its summary; a run by hand
  always runs
  ([`architecture/testing.md` § CI tiers](architecture/testing.md#ci-tiers)).
  *Mutants weekly* runs on Saturdays over a part of the workspace (a
  fifteen-week cycle aims to cover it all), and a surviving mutant files
  one too
  ([`crates/AGENTS.md` § Mutation testing](../crates/AGENTS.md#mutation-testing)).
- **CI's health is measured:** `python3 scripts/ci_stats.py` reports the
  last 7 days of CI, by lane and kind of PR, and `--compare` sets each
  headline against the week before #177's wave 0; the nightly *CI health*
  workflow writes it to its summary. The budgets are in
  [`architecture/testing.md` § Budgets](architecture/testing.md#budgets).

After the merge: the issues it finishes close (GitHub reads `Closes #N`, and
`PR checks` closes any it missed), the ones it advances and their parents get a
comment, the boxes in other open issues that name what closed are ticked once
every issue each names is closed as completed, the plan's progress table gets
the PR, and the PR's branch deletes itself on GitHub (the repository deletes
merged branches). Tick by hand only a box the job leaves, since no later merge
comes back for it: one that names no issue (only PRs, or nothing); one that
names another repository's issue, or an issue closed as not planned or as a
duplicate; one whose issue closed without a merge; one the search missed
(added in the minute before the merge, so the run's log says nothing of it);
and one the run's log says changed as it was read. Remove the worktree and
the local branch: `make worktree-rm TOPIC=<topic>` removes
`.claude/worktrees/<topic>` and deletes the branch it is on, read from the
worktree (`git branch -D`, since a squash merge leaves the branch unmerged
to git). It refuses a worktree holding work not committed, one on no
branch, and a branch whose commits no remote branch holds; `FORCE=1`
deletes that branch anyway, for a merged one whose remote branch was
pruned.

## Waves

Several tasks at once, when the maintainer asks for a wave: Claude Code
workflows saved in `.claude/workflows/` run the agents, and the `ship-wave`
skill (`.claude/skills/ship-wave/`) is the operator's procedure around them.
A workflow spends many tokens, so one runs when the maintainer asks for a
wave or for it by name.

| Workflow | What it runs |
| --- | --- |
| `triage-backlog` | One read-only agent per open issue, then a plan: waves of items that share no file, bundles of issues that do, the chains that go in order, and the maintainer's questions as one batch |
| `ship-issues` | Per item: build, review (the `reviewer`), fix (every blocking finding; the rest come back as open items to file), a second look at the fixes, and finalize: rebased onto `origin/main`, the quick gates again, `PR checks` run on the title and body |
| `fix-flake` | One flaky test: diagnosed from its run's log and trace and reproduced at `AURACLE_CPU_THROTTLE=4` and under load, its cause named ([ADR-022](decisions/022-a-slow-runner-makes-a-test-slower-never-wrong.md)); fixed; proved by `--repeat-each=5` and a mutation it must fail on; reviewed and finalized |
| `review-pr` | Five reviewers in parallel, one lens each (correctness and dropped capability, descriptions, tests, voice, CI and process); each finding put to an agent that tries to refute it; the survivors, ranked |
| `mutants-burndown` | One crate's surviving mutants, killed file by file with tests of behavior or shown equivalent ([`crates/AGENTS.md` § Mutation testing](../crates/AGENTS.md#mutation-testing)), measured again, reviewed and finalized |

Every agent in a workflow runs on a model the script chooses by how hard its
stage is and what a wrong answer costs. Opus: `ship-issues`' build, review, fix
and verify; `fix-flake`'s diagnose, fix, prove, review and verify;
`mutants-burndown`'s kill, the run after (`remeasure`), review, fix and verify;
`review-pr`'s correctness, descriptions and tests lenses and its refuters;
`triage-backlog`'s plan. Sonnet: the finalize of the three that build,
`mutants-burndown`'s first measure, `review-pr`'s voice and process lenses, and
`triage-backlog`'s list and its read of each issue. The operator changes a
stage with `models: {stage: 'opus' | 'sonnet'}` in the run's args, and
`ship-issues` takes an item's own `model` for its build and fix stages.
`make dev-check` fails on an `agent()` call with no `model`, and on an override
that does not reach its stage.

The operator's loop:

1. **Plan.** A triage, when the next wave isn't obvious. Its questions go to
   the maintainer as one batch before the wave.
2. **Prepare.** A worktree from `origin/main` and a port for each item, and
   an in-progress comment on its issue: `make worktree TOPIC=<topic>`, at
   `.claude/worktrees/<topic>`, with the main checkout kept on `main` and
   current.
3. **Run.** One run per issue, or per small bundle of issues that share
   files: a run returns when its slowest item is done, and one per item
   lets each completion say so. Set the item's `model` here: `sonnet` for a
   mechanical item the issue specifies exactly, Opus (the default) otherwise.
4. **Read.** `scripts/ops/wf_result.py` reads a finished run, or a running
   one's journal, and writes each PR body; every item `ready`, or its
   problems put right on the branch. Open items carry a kind: `in_area` is a
   real fault, done on the branch; `decision` goes to the maintainer;
   `other_area` becomes an issue, the review's small findings among them.
5. **Approve.** The wave's voice drafts (the words, where, the `voice.md`
   row), as one question; approved rows are committed on their branch.
6. **Ship,** in groups of up to three. A batch holds three PRs and waits
   six minutes for company, counted from its first PR's entry, and a PR
   enters once its own checks are green, so PRs queued as each turns green
   would land in batches of their own. `scripts/ops/ship_pr.sh --hold` checks
   the title and body as `PR checks` will, pushes, and opens the PR with
   neither the `queue` label nor the queue's comment; with `--full-ci`, it
   opens the PR with `full-ci`, also not queued. A PR that ships alone, and a
   `priority` fix, is opened without `--hold`: labelled and queued at once.
7. **Queue the group, and watch.** `scripts/ops/queue_group.sh`, as a
   background task, waits until each held PR's `CI`, `PR checks` and
   `Mutants in the changed code` are green on its head (a `full-ci` PR's Slow
   suite too), then labels every one `queue` and comments `@mergifyio queue`
   on each, within seconds of one another, so they share a batch. A PR gone
   red stops it, naming the PR and queuing nothing (`--drop-red` queues the
   rest). Then `scripts/ops/watch_queue.sh`, as a background task, until each
   PR merges, goes red or leaves the queue. A conflict is rebased with
   diff3 and its row-wise parts resolved by `scripts/ops/rows_resolve.py`,
   pushed with a lease to its `claude/` branch, and put back in the queue
   with `@mergifyio queue`.
8. **Clean up** after each merge, as for one task:
   `make worktree-rm TOPIC=<topic>`.

An agent inside a workflow can't be resumed once the run has ended: a
follow-up is a fresh agent briefed with the branch, its head and what is
left, or another run. `make dev-check` runs each saved workflow dry on
stubbed agents (`scripts/ops/check_workflows.mjs`), so a broken one fails
there, not in a run.

## Flakes

No retries, on the gate or anywhere else. A test that passes only sometimes is
a finding about the app or the test, when what failed is correctness. A slow
runner may make a test slower, never wrong
([ADR-022](decisions/022-a-slow-runner-makes-a-test-slower-never-wrong.md)):
how long something took is a budget, not a gate assertion.

1. **Read it.** The run's summary links one HTML report of every browser
   runner, with traces (a run without one still has each runner's blob
   report, which merges by hand:
   [`architecture/testing.md` § CI tiers](architecture/testing.md#ci-tiers),
   *One report*).
   Decide whether the app, the test or the machine is at fault.
2. **Fix it** when the cause is clear: a wait on a time rather than a state,
   an injected reply the engine can overwrite, a count a slow runner can
   double, a speed bound that should be a budget, or a real race in the app.
3. **Or quarantine it** while it is fixed: open a `flake` issue (the template
   says what goes in it), tag the test `@quarantine` with the issue named
   beside the tag, `{ tag: "@quarantine", annotation: { type: "issue",
   description: "#N" } }` (`make spec-lint` fails a quarantined test that
   names none), and label the issue `quarantined`. It leaves the gate and
   runs in the *Slow suite*'s job for quarantined tests, where a failure is a
   comment on its issue and never turns the suite red while the issue is
   open. The PR that fixes it removes the tag and its annotation and closes
   the issue; an issue closed with the tag still on its test owns nothing,
   and that test's next failure turns the suite red.
4. **On a PR, an unrelated failure is quarantined on sight**, on its own run
   or in the queue's run that dequeued it. The failure qualifies when all
   three hold:
   - the test is in a file the PR doesn't touch;
   - it fails on behaviour the PR doesn't change;
   - its trace shows a cause outside the PR.

   It gets one commit on that PR: the tag and its issue. The PR goes on, and
   the root cause is the issue's job, not the PR's. In doubt, the failure is
   the PR's.

The nightly *Flake hunt* runs the gate's browser tests three times each
against `main`, and files each test that fails on its own `Flaky:` issue, or
comments on the one open for it.

## Dependencies

Dependabot opens one grouped PR a week for the actions and one for
`tests/web`'s npm packages. They are handled like any PR, one at a time and
behind the work in flight: their CI runs are cancelled while they would take
runners from active work, then rebased (`@dependabot rebase`), given the
`queue` label and queued. A major version gets its release notes read before
it is queued.

## Releases and publishing

A release is cut by the *Prepare release* workflow
(`.github/workflows/prepare-release.yml`), run by the operator on `main`: it
works out the version from the PR titles merged since the last tag, bumps
it, closes the changelog's section and opens the release PR. The operator
writes the paragraph that says what the release is, pushes it to the release
branch (that push starts the PR's `CI` and `PR checks`, which a PR the
workflow opens with its own token doesn't get), and queues the PR. When it
merges, the workflow tags its merge commit and starts `release.yml`, which
publishes the release. The steps are in
[`CONTRIBUTING.md` § Cutting a release](../CONTRIBUTING.md#cutting-a-release).
Publishing anything outside this repository (a crate, an npm package, a
release of quiver or fugue) is confirmed with the maintainer each time, even
when the change that needs it was approved.

## Status updates

Report what is done, what is running and what is next. No calendar estimates.
Name PRs and issues by number, and say plainly when something failed, was
skipped or is waiting on the maintainer.

## The machine

- Every browser job goes through `www/video/tools/one_browser.sh`, on its own
  port from a worktree
  ([ADR-010](decisions/010-tests-share-the-browser-recordings-do-not.md)). The
  operator hands each branch a free port (8771 and up) in its brief; set it as
  `AURACLE_TEST_PORT`, which Playwright and `make browser-changed`,
  `browser-fast` and `browser-slow` all use. No film recording while other
  browser work runs.
- Stop a process by its PID, never by `pkill -f`.
- Never a bare `git stash`: the stash is shared between worktrees. Commit, or
  stash with a name and pop that one.
