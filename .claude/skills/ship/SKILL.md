---
name: ship
description: >
  Take one Auracle task from its GitHub issue to a merged PR, the way
  docs/process.md says: a worktree and branch, a brief, an agent that builds
  and commits, a review before the PR, the PR in the merge queue, CI as the
  gate, the queue's squash merge, and the clean-up. Use when asked to build,
  land, merge or "ship" a planned task, a fix or a follow-up.
---

# Ship one task

[`docs/process.md`](../../../docs/process.md) is the rule; this is the
procedure. You are the operator: agents build and commit; you review, push,
open the PR in the merge queue, and clean up once the queue has merged it.
Keep at most two streams in flight, never two on the same files or screen.
Several tasks at once, when the maintainer asks for a wave, go through the
saved workflows and the [`ship-wave`](../ship-wave/SKILL.md) skill, one
stream per item, two at a time (ADR-029); its scripts
(`scripts/ops/`: `ship_pr.sh`, `watch_queue.sh`, `rows_resolve.py`) serve one
task as well; `ship_pr.sh --hold` and `queue_group.sh` are for a wave's PRs,
queued together.

Every command names the repository explicitly (`gh -R alexnodeland/auracle`,
`git -C <path>`), so it works from any session directory. Each Bash call is a
fresh shell: nothing set in one call is there in the next, so set `REPO`, `WT`
and `sha` in the same call that uses them, or write the values in. Keep a
command whole rather than in a variable (`GH="gh -R …"; gh -R alexnodeland/auracle …` does not split
in zsh, this environment's shell):

```bash
REPO=/absolute/path/to/auracle          # the main checkout
WT="$REPO/.claude/worktrees/<topic>"    # this task's worktree
```

## 1. The issue

```bash
gh -R alexnodeland/auracle issue view <n>                       # the task, its plan, its brief
gh -R alexnodeland/auracle issue list --milestone "<milestone>" --state open
```

No issue yet? Open one first. `gh issue create --template` does not work
non-interactively, and a template's labels aren't applied from the command
line, so pass the body and the labels yourself:

```bash
gh -R alexnodeland/auracle issue create --title "<what is true when done>" \
  --body-file <(sed '1,/^---$/d' "$REPO/.github/ISSUE_TEMPLATE/task.md") \
  --label task --label area:<area> --label plan-<nnn> --milestone "<milestone>"
```

(`flake.md` with `--label flake --label area:tests` for a flaky test.) Then
edit the body to fill the template's sections.

## 2. A worktree and a branch

```bash
make -C "$REPO" worktree TOPIC=<topic>
git -C "$REPO" merge -q --ff-only origin/main
make -C "$WT" pkg-reuse || nice -n 10 make -C "$WT" wasm
```

The first line fetches, makes `claude/<topic>` from `origin/main` at `$WT`,
inside the main checkout where git ignores it, and installs `tests/web`'s
packages there (`node_modules` is per checkout): without them
`make web-check` stops at the specs' lint, and the after-edit hook does not
lint a spec. The second keeps the main checkout on `main` and current: an
agent in `$WT` also loads its root `AGENTS.md`, from an ancestor directory,
and runs its hooks and settings; it follows its worktree's own `AGENTS.md`
where the two differ. The last gives the worktree an engine (the first
line tried it already, and the main checkout may have been built since): a
release build copied in about a second from the main checkout, or from any
other worktree, that was built from the same Rust (`make pkg-reuse` compares
them, and says why each was passed over when none was); otherwise a build of
its own (about a minute, more with every crate to compile). A builder that
changes Rust builds again with `make wasm`.

Pick a free port for the branch's browser runs (8771 and up) and put it in the
brief as `AURACLE_TEST_PORT`: Playwright and `make browser-changed`,
`browser-fast` and `browser-slow` all use it.

## 3. The brief

The issue body, or a brief it links, gives the builder everything; it never has
to ask:

- the scope, the decisions already made (don't re-ask), and what not to touch
  (files another stream is changing);
- the rules: commit only, never push the branch or open a PR; small commits; `Refs #<n>`
  in commit messages; no hand-written attribution (`Co-Authored-By`, model
  names); the session link line last, when the session asks for one;
- the advisor: if an advisor tool is available, call it before committing to
  an approach, when stuck or going in circles, and before reporting done;
- the gates: the `check` skill's set for what changes, then what the branch can
  break asks for (ADR-029 rule 2); browser tests on GitHub from the first
  commit (`scripts/ops/check_branch.sh <worktree>`, in the background), and on
  the Mac only the spec being written, through `one_browser.sh` on its port;
- the size: about 400 changed lines without tests, merged within a day; split
  a bigger one now;
- drop no functionality: a before → after table for anything moved or
  retired, by mouse, keyboard and touch;
- descriptions stay true in the same change; rows for new words that
  `voice.md`'s table governs drafted in the report, not committed;
- the report: head SHA, gates and spec counts, the before → after table,
  meaning changes to specs, voice drafts, anything left open.

**Choose the model.** Opus is the agents' default. Pick Opus or Sonnet for this
task by how hard it looks, and set it as the Agent tool's `model` (`opus` or
`sonnet`, the aliases for the current models). Sonnet suits a task whose issue says exactly what to change and whose gates prove it:
a rename, a docs table, a mechanical move. Opus suits design, a bug whose cause
is not known yet, and anything a reviewer will have to think hard about. When
in doubt, Opus. [`.claude/README.md`](../../README.md#choosing-the-model) has
examples of each.

Hand it to the area's agent (`web-engineer`, `engine-engineer`,
`docs-writer`, `film-producer`) with the worktree path, the port and the model.

## 4. Review before the PR

When the builder reports, run the quick gates in `$WT`, then hand the branch to
the `reviewer` agent (Opus, its default, for the review and for the re-check of
the fixes): the diff (`git -C "$WT" log origin/main..HEAD`), the brief, and
what to hunt for.

One round. Send the findings back to the builder (the same agent, so it
keeps its context), and have only the **blocking** fixes looked at again:
- a wrong result;
- a dropped capability;
- an untrue description;
- a spec that can pass vacuously or that a slow runner can fail.

Every other finding becomes an issue, one per area, named in the PR body, and
the branch ships (`process.md` § Review, ADR-029). So does small work the
builder listed as open; a real fault it left is fixed. A finding you decline goes in the PR body with the reason.

**A branch built on another open PR** is held until that one merges, then
moved onto `main` before step 5:

```bash
git -C "$WT" fetch -q origin
git -C "$WT" rebase --onto origin/main <the one ahead's last head>
```

Don't push it stacked on the open one: once that one squash-merges, a branch
still carrying its commits conflicts wherever both changed the same lines,
and the queue can't merge it. Any other branch goes up now, based on
`main`: the queue tests it on top of `main` when its batch is made.
Otherwise rebase only to resolve a conflict.

New words for `voice.md`'s table: ask the maintainer once for the batch, then
have the builder commit the approved rows.

## 5. The PR, in the merge queue

The builder has run what the branch can break asks for (ADR-029), its
last full run on GitHub green where one was owed. It ran its new
specs and saw each fail without its fix; the PR's own CI burns in the spec
files the branch adds or edits, three times each (*Burn-in*, in the
required `CI`), as many as fit three runners of about six minutes by
`main`'s times, and the queue's run has every spec the change reaches. A
red *Burn-in* goes back to the builder as a blocking finding (step 4),
never to a re-run. When the fast lane's summary lists files *Not burned
in* (an edit too heavy for its runners, or more than twenty files), or
tests *Not run every time* (a green *Burn-in* with a warning: its runner ran
out of time among the repeats, and none had failed), burn those files in here
(`make browser-changed REPEAT=3`), and pull the PR from the queue if one
fails.

`make browser-changed` (`REPEAT=3` to repeat the branch's own specs) is
still there for a change whose reach is worth seeing before the queue: a
`main.js` change across several views, where a red batch would cost the
PRs beside it. By CI's timings the engine's sample is about nine minutes
and PATCH's specs about thirty, and a change to most of `main.js`'s views
about the whole fast tier, seventy-five: run it in the background, on the
release engine (`make pkg-reuse` or `make wasm` first after a
`make wasm-dev`). A failure in a spec the branch reaches goes back to the
builder, unless it is unrelated (`process.md` § Flakes, step 4: then one
commit quarantines it with its `flake` issue). Then push:

```bash
git -C "$WT" push -q -u origin claude/<topic>
gh -R alexnodeland/auracle pr create --base main --head claude/<topic> \
  --title "<type>(<scope>): <what is true now>" --body-file <scratch>/pr-<topic>.md --label queue
gh -R alexnodeland/auracle pr comment <n> --body "@mergifyio queue"
```

Check the title and the body first, as `PR checks` will (it reads the
branch's body file, with no PR yet):

```bash
PR_TITLE="<the title>" PR_BODY="$(cat <scratch>/pr-<topic>.md)" \
  python3 "$WT/scripts/pr_checks.py" title
PR_TITLE="<the title>" PR_BODY="$(cat <scratch>/pr-<topic>.md)" \
  python3 "$WT/scripts/pr_checks.py" links
```

The `queue` label is the act of enqueueing: it queues a PR through
Mergify's auto-merge conditions, since the maintainer switched on Merge
Protections in Mergify's dashboard (2026-10-08). The `@mergifyio queue`
comment is only for putting one back; posted through some tools its
mention is rewritten and Mergify never reads it, so check that Mergify's
queue status comment appears. The PR
enters Mergify's merge queue once its own `CI`, the fast lane, its
`PR checks` and its `Mutants in the changed code` are green;
the queue runs the full gate on its batch and merges it (`process.md` § CI
and merging). The title becomes the squash commit's subject,
`<title> (#<n>)`, so it starts with a type as a commit does
(`fix(web): …`, `tests: …`, `ci: …`); the commit's body is the PR's commit
messages (the repository's squash setting), so each commit's why reaches
`main`.

A PR that fixes CI or quarantines a flaky test also gets the `priority`
label (`gh -R alexnodeland/auracle pr edit <n> --add-label priority`): it
goes into the queue's next batch ahead of the rest.

The body: what changed, why, how (what a reviewer should look at), checks
(gates, specs and counts, the review and its findings), the issues one per
line (`Closes #<n>` for each it finishes, one keyword per issue, since
`Closes #a, #b` closes #a only; `Refs #<n>` for each it advances; or a
`No issue:` line saying why), and, when an agent session made it, the
session's link line last. Once it merges, `PR checks` comments on each
`Refs` issue, closes any `Closes` issue GitHub missed, tells each closed
issue's parent how many of its sub-issues are closed, and ticks the boxes in
other open issues that name what closed (once every issue a box names is
closed as completed).

A PR that changes what the slow tests cover also gets the `full-ci` label
(`gh -R alexnodeland/auracle pr edit <n> --add-label full-ci`): the *Slow
suite* runs on a PR only with it. It covers any crate, `Cargo.toml` or
`Cargo.lock`, `rust-toolchain.toml`, the `Makefile`, `.config/nextest.toml`,
`slow-suite.yml` or `.github/actions/`; `apps/web/`'s `worker.js`, `farm.js`, `perform.js`,
`patch.js`, `live-audio.js`, `audio-in.js`, `explain.js`, `faces.js` or
`vessel.js`; `tests/web/`'s `fixtures.js`, `playwright.config.js`,
`package.json` or `package-lock.json`; a spec file that holds an `@slow` or
`@quarantine` test; and a `main.js` change that reaches EVOLVE's
generations or PERFORM's offers. The queue doesn't wait for it: by hand the
PR is queued at once. A wave holds it out of the queue until its Slow suite
is green (`ship_pr.sh --full-ci`, then `queue_group.sh`, which waits for the
suite; `process.md` § CI and merging says why).

## 6. The merge, waited on by state

The PR's own `CI` is the fast lane (a few minutes). Green, with its
`PR checks` and its `Mutants in the changed code` green too (a crate PR's
*Mutants* run takes up to 40 minutes, any other PR's about one), the PR is
in the queue, which tests it in a batch of up to three (a release PR alone)
on a draft PR (the full gate, about twelve minutes, from a
`mergify/merge-queue/` branch) and merges each PR of a green batch. Wait
until it merges, one of those three goes red or ends neither green nor red,
or it leaves the queue:

```bash
until r=$(gh -R alexnodeland/auracle pr view <n> --json state,labels,statusCheckRollup -q '
    def latest($check): [.statusCheckRollup[] | select(.name == $check)]
      | sort_by(.detailsUrl | capture("/runs/(?<run>[0-9]+)/job/(?<job>[0-9]+)") | [(.run | tonumber), (.job | tonumber)])
      | last;
    def red($check): latest($check) | .conclusion == "FAILURE" or .conclusion == "TIMED_OUT";
    def stuck($check): latest($check) | .status == "COMPLETED" and .conclusion != "SUCCESS";
    if .state != "OPEN" then .state
    elif any(.labels[]; .name == "dequeued") then "dequeued"
    elif red("CI") then "CI red"
    elif red("PR checks") then "PR checks red"
    elif red("Mutants in the changed code") then "Mutants red"
    elif stuck("CI") or stuck("PR checks") or stuck("Mutants in the changed code") then "stuck"
    else empty end'); [ -n "$r" ]; do sleep 30; done; echo "$r"
```

Each check is read by its latest run. The rollup keeps every run of a check
on the PR's head commit, and an edit to the title or body runs `PR checks`
again on the same commit, so the red run the edit put right stays in the
list. The latest is the one with the highest run id (then job id), both in
its link; a start time doesn't order them, since a skipped job's can come
after its end.

Run the wait in the background; never sleep a fixed time and assume.

- **`MERGED`:** watch `main`'s run. It reuses the queue's verdict (on the
  batch's last merge, `main` has the files that run tested) and deploys the
  site once green; a run for an earlier merge of the batch runs nothing.
  Then step 8.
- **`CI red`:** the fast lane, on the PR's own head; the PR never entered
  the queue. Read it:
  `gh -R alexnodeland/auracle run list --workflow ci.yml --branch claude/<topic> --json databaseId,conclusion,headSha`,
  then `gh -R alexnodeland/auracle run view <run> --log-failed`, and the
  run summary's merged browser report. Then step 7.
- **`PR checks red`:** the title or the issue lines; the PR never entered
  the queue. `gh -R alexnodeland/auracle pr checks <n>` links the run, and
  its failed step says what to write. Put the title or the body right with
  `gh -R alexnodeland/auracle pr edit <n> --title "…"` or `--body-file`:
  the edit runs it again, and no push is needed. Start the wait again once
  `gh -R alexnodeland/auracle pr checks <n>` shows the new run of
  `PR checks` pending; started sooner, it finds only the red run and stops
  at once. Green, with `CI` and `Mutants in the changed code`, the PR
  enters the queue by itself.
- **`Mutants red`:** a mutant of the code the PR changed survived, or the
  run broke; the PR never entered the queue. The run's summary names each
  survivor (its line, its function, its change):
  `gh -R alexnodeland/auracle run list --workflow mutants.yml --branch claude/<topic> --json databaseId,conclusion,headSha`,
  then `gh -R alexnodeland/auracle run view <run> --log-failed`. The
  builder kills each with a test that asserts what the code does, or, when
  no behavior can show it, excludes it in `.cargo/mutants.toml` with its
  reason (`crates/AGENTS.md` § Mutation testing); saying why in the PR body
  does not turn it green. The push runs it again. A run whose unmutated
  tests failed usually has a red `CI` beside it: read that first. A
  timeout, or a run the 25-minute cap stopped before it judged a mutant,
  passes; it never turns the job red. Then step 7.
- **`stuck`:** the latest run of `CI`, `PR checks` or
  `Mutants in the changed code` on the PR's head ended neither green nor
  red (skipped or cancelled). Mergify takes a PR only once all three are
  green, so it never entered the queue.
  `gh -R alexnodeland/auracle pr checks <n>` says which. Run the PR's own
  run of that workflow again:
  `gh -R alexnodeland/auracle run list --workflow <ci.yml, pr-checks.yml or mutants.yml> --branch claude/<topic> --event pull_request --json databaseId,conclusion,headSha`,
  then `gh -R alexnodeland/auracle run rerun <run>`. Start the wait again
  once `gh -R alexnodeland/auracle pr checks <n>` shows the check pending;
  started sooner, it stops at once.
- **`dequeued`:** it left the queue without merging. Red in the queue (the
  full gate failed on its batch, and the split narrowed the failure to this
  PR), a conflict, or a run that was cancelled.
  `gh -R alexnodeland/auracle pr checks <n>` (the *Mergify Merge Queue*
  check) and the queue's comment (`gh -R alexnodeland/auracle pr view <n> --comments`)
  say why. The red run is the draft PR's, on its own branch:
  `gh -R alexnodeland/auracle run list --workflow ci.yml --event pull_request --json databaseId,conclusion,headBranch,createdAt -q '[.[] | select(.headBranch | startswith("mergify/merge-queue/"))] | .[:5]'`,
  then `--log-failed` and its browser report as above. Then step 7.

Red in the queue doesn't prove the PR at fault: Mergify doesn't run a red
batch again, so a flake leaves the PR it was last narrowed to dequeued. If
the red run failed a test the PR doesn't touch, for a cause outside it, it
is a flake case (`process.md` § Flakes, step 4): quarantine the test with one
commit on this PR, and put it back in (step 7).

## 7. When it doesn't merge

Green, with no blocking finding, the PR is in the queue: nothing is added to
it, and a later finding is an issue or the next PR. When it comes back red
or dequeued (red on its own run, or red in the queue):

1. **Check the worktree is at the branch on GitHub.** The queue never pushes
   to a PR's branch, so the two should match; if they don't, find out who
   pushed before going on:

   ```bash
   git -C "$WT" fetch -q origin
   [ "$(git -C "$WT" rev-parse HEAD)" = "$(git -C "$WT" rev-parse origin/claude/<topic>)" ] && echo same
   ```

2. **Fix it on the branch.** The app or the test is fixed there (by the
   builder). Red in the queue, the fix is checked by the fast lane first
   (its *Burn-in* repeats the specs the fix adds or edits) and the full gate
   again in the queue; the spec that went red in the queue is worth a local
   run before the push (`make browser-changed`), since a `main.js` change's
   fast lane runs the smoke only. A red test the PR doesn't touch, for a cause outside it
   (`process.md` § Flakes, step 4), gets one commit that quarantines it with
   its `flake` issue; don't root-cause it here. Never re-run a red check
   until it passes. A run that was cancelled rather than failed needs no
   fix.
   - **A conflict with `main`:** rebase it, with a lease that names the head
     on GitHub, so a push nobody fetched is never overwritten:

   ```bash
   pushed=$(git -C "$WT" rev-parse origin/claude/<topic>)
   git -C "$WT" rebase origin/main
   git -C "$WT" push -q --force-with-lease=claude/<topic>:"$pushed" origin claude/<topic>
   ```

3. **Push it, and put it back in the queue.** The `queue` label stays on;
   the command re-queues:

   ```bash
   git -C "$WT" push -q origin claude/<topic>
   gh -R alexnodeland/auracle pr edit <n> --remove-label dequeued
   gh -R alexnodeland/auracle pr comment <n> --body "@mergifyio queue"
   ```

   The comment is safe either way: a PR whose own first run was red never
   entered the queue, and enters by itself once `CI`, `PR checks` and
   `Mutants in the changed code` are green. Then step 6 again.

**By hand, only when Mergify is down.** The PR's own `CI` is the fast lane,
not the full gate, and the ruleset requires only that one, so nothing stops
a merge by hand that skips the full gate: run it first. Up to date with
`main` (if `main` moved, rebase it with the lease above), start a run by
hand, which is the full gate, wait for it to finish, and merge only if it is
green on the PR's head and the PR's own `CI`, `PR checks` and
`Mutants in the changed code` are too:

```bash
sha=$(gh -R alexnodeland/auracle pr view <n> --json headRefOid -q .headRefOid)
gh -R alexnodeland/auracle workflow run ci.yml --ref claude/<topic>
until run=$(gh -R alexnodeland/auracle run list --workflow ci.yml --event workflow_dispatch \
    --branch claude/<topic> --json databaseId,headSha -q "[.[] | select(.headSha == \"$sha\")][0].databaseId // empty"); \
  [ -n "$run" ]; do sleep 10; done
gh -R alexnodeland/auracle run watch "$run" --exit-status && \
gh -R alexnodeland/auracle pr merge <n> --squash --match-head-commit "$sha" \
  --subject "<title> (#<n>)"
```

`run watch --exit-status` fails on a red run, so the merge runs only after a
green one. Only the SHA that was checked; `main`'s ruleset refuses anything
else. A merge from outside the queue makes the queue start over on the new
`main`, and `main`'s own run, finding no queue record, runs everything.

## 8. Clean up

The PR's branch deletes itself on GitHub when it merges. Remove the worktree
and the local branch. `worktree-rm` refuses a branch whose commits no remote
branch holds, so once `origin/claude/<topic>` is pruned (`git fetch --prune`)
a merged branch needs `FORCE=1`:

```bash
make -C "$REPO" worktree-rm TOPIC=<topic>                    # removes $WT and deletes the branch it is on
gh -R alexnodeland/auracle issue view <n> --json state       # closed by "Closes #<n>", or by PR checks if GitHub missed it
```

The merge's *Issues on merge* job (`pr-checks.yml`) commented on each
`Refs` issue, closed any `Closes` issue GitHub missed, told each closed
issue's parent, and ticked the boxes in other open issues (an umbrella's
checklist) that name an issue that closed, once every issue each names is
closed as completed. Don't tick those by hand. Its run's log says what it
did to each, and why a box naming a closed issue was left (another still
open, or closed as not planned; a line changed since it read it); a red run
is a read or a write that failed. Read it, and once the cause has passed
(GitHub's API answering again), run the job again: each line it writes is
marked, so it ticks and posts only what the red run left out.

```bash
gh -R alexnodeland/auracle run list --workflow pr-checks.yml --branch claude/<topic> --json databaseId,conclusion,event,displayTitle
gh -R alexnodeland/auracle run rerun <run> --failed
```

What it can't do, do by hand. Tick a box it leaves, since no later merge
comes back for it: one that names no issue (only PRs, or nothing); one that
names another repository's issue, or an issue closed as not planned or as a
duplicate; one whose issue closed without a merge; one the search missed
(added in the minute before the merge, so the run's log says nothing of it);
and one the run's log says changed as it was read. Update the plan's
progress table (the task's issue and PR) when the PR did not.

## Status

Report done, running and next, by PR and issue number. No date estimates.

CI's health is read, not felt: `python3 scripts/ci_stats.py` gives the last
7 days (CI's wall time by lane and kind of PR, the required jobs' runner
waits, red runs and the job that failed, runs per PR, the time from entering
Mergify's queue to the merge, main's red stretches and the browser shards),
and `--compare docs/notes/ci-baseline-2026-10-05.json` sets each headline
against the week before #177's wave 0. The nightly *CI health* workflow
(`ci-health.yml`) writes the same to its summary; the budgets are in
`docs/architecture/testing.md` § Budgets.
