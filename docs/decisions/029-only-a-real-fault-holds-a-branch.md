---
title: "Only a real fault holds a branch, checks match the risk, and a branch is tested on GitHub from its first commit"
number: 29
status: accepted
author: Claude Code
created: 2026-12-24
originating_proposal: null
superseded_by: null
---

# ADR-029: Only a real fault holds a branch

## Status

Accepted by the maintainer on 2026-12-24 (#177), who chose what holds a
branch, that checks match the risk, testing on GitHub early, two branches at a
time and about 400 lines. The rest is the operator's working detail, which
the maintainer has not been asked about: what counts as a fault in a tool or a
test, the table's third row, one issue per area, and a size counted without
tests.

It supersedes
[ADR-024](024-in-area-findings-are-fixed-in-the-pr-and-waves-run-wider.md),
both rules, so the limit of two streams in
[ADR-019](019-work-flows-through-issues-and-prs.md)'s rule 5 returns, for waves
too. It amends ADR-019's rule 2: an agent still never pushes its branch, but may
push a copy to test it. Review before the PR stays
([ADR-020](020-merge-at-green-one-pr-in-ci.md)), and so does the full gate on
every batch ([ADR-023](023-the-gate-runs-in-the-queue.md)).

## Context

On 24 December five branches were open. Three had been started in early
November. Those three had 38 to 67 commits each. The five held between 2,400 and 5,800
changed lines each, and several were rebuilding parts of the same screens.

- **Waiting.** The five agents building them had been active for about 74
  hours, and about 49 of those went on waiting for something, mostly for one
  of the two browser places on one Mac (ADR-010). Once a PR was open it merged
  in a little over an hour at the median. The time went before the PR, not after it.
- **Findings.** ADR-024 had every finding in what a branch touches fixed on
  the branch. A big branch touches a lot, so each review grew it, the growth
  needed another look, and `main` moved underneath it meanwhile.
- **Checks.** Every branch owed much the same checks, whether it changed a
  sentence or the engine.

ADR-024 was right about its own week: the items were small, and a fix in hand
was cheaper than an issue. It does not hold for a branch that takes weeks.

## Decision

1. **Only a real fault holds a branch.** A real fault is something a player
   would hit, lost work, a wrong sound, or a false description. For a tool or
   CI it is a bad merge let through, or a gate that breaks. A test that can't
   fail, or that a slow runner fails, counts, because it hides one of these,
   and so does a surviving mutant, which the PR's own check holds anyway.
   Everything else becomes an issue, one per area and not one per finding,
   and the branch ships. The open list gets longer before it gets shorter,
   and the maintainer chose that.
2. **Checks match the risk.** What a branch owes before its PR depends on what
   it can break:

   | The branch changes | It owes |
   | --- | --- |
   | Words only | The links, voice and docs checks |
   | How something looks | The specs of the views it changes, and a look in Chrome's and Safari's engines at the four phone sizes |
   | What a control does | Those, and the full gate by hand once |
   | Sound, learning or saved data | Everything: the full gate, the Slow suite, *Mutants*, and `make revalidate` where φ is touched |

   The full gate still answers for every batch. It doesn't run a long job
   again on files that already passed it (#581).
3. **A branch is tested on GitHub from its first commit.**
   `scripts/ops/check_branch.sh` runs the full gate on a copy of the branch,
   on up to twelve runners. The Mac is for looking, and for the one spec being
   written. Nothing merges, and nothing reaches the site, before review.
4. **At most two branches are in progress, never two on one screen,** by hand
   or in a wave, unless the maintainer asks for more. At most two of the runs
   in rule 3 go at once; the script keeps the line.
5. **A branch is small:** about 400 changed lines without its tests, and
   merged within a day of its first commit. One that will not fit is split
   before it starts. Review comes as soon as the main path works, not when
   everything is finished.

## Options Considered

- **Keep fixing every finding on the branch (ADR-024).** Rejected by the
  maintainer for the reasons above.
- **More browser places on the Mac.** Rejected: films and the maintainer's
  other projects share the machine, and one full run wants twelve.
- **Skip the queue's full gate for a change of words.** Not needed: the queue
  finds that the app's files are the ones that passed, and doesn't run their
  long tests again.
- **Review after the merge.** Rejected: a merge deploys the site.

## Consequences

- The `ship-issues` workflow's fix stage takes the blocking findings only. The
  rest come back as open items to file. `mutants-burndown` and `fix-flake`
  still fix what their reviews find: their branches are small, and the tests
  are the product.
- An agent may run `check_branch.sh`, which pushes a `check/` copy and deletes
  it afterwards. It still never pushes its own branch, opens a PR or merges.
- A run by hand uses Chromium only. Until it can use Safari's engine as well
  (#689), a change to how something looks is checked in WebKit on the Mac.
- `docs/process.md`, `AGENTS.md` rule 9, the `reviewer` agent, and the `ship`
  and `ship-wave` skills say these rules.
