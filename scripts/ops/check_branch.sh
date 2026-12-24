#!/usr/bin/env bash
# check_branch.sh [--every SECONDS] [--for HOURS] WORKTREE
#
# Test a branch on GitHub before it has a PR (docs/process.md § Building;
# ADR-029): the full gate, as a run of CI by hand on a copy of the branch's
# last commit. It takes a place in the line, pushes the commit as
# check/<topic>-<sha>, starts CI there, waits, prints each job that failed
# and the run's link, and deletes the copy. Exit 0 is green, 1 is red, 2 is
# a mistake in the call, a run that never started, or a wait given up.
#
# Nothing it does can merge or reach the site: only `main` deploys, and the
# branch itself is not pushed. A run by hand leaves out what only a PR gets
# (Burn-in, PR checks, Mutants) and the Slow suite, and runs Chromium only.
#
# At most two such runs go at once: GitHub gives the account about twenty
# runners, one run asks for more than half of them, and the merge queue
# needs some too. A third waits here for its turn. An older run of the same
# branch is cancelled first, since nothing reads it any more.
#
# Run it as a background task (Claude Code's run_in_background), which tells
# you when it exits. It polls every 30 s (--every, whole seconds) and gives
# up after 3 hours (--for, which may be a fraction). Stopped by hand, it
# cancels its run. The repository is the origin remote's (GH_REPO overrides).
set -euo pipefail
for v in $(env | sed -n 's/^\(GIT_[A-Z_]*\)=.*/\1/p'); do unset "$v"; done

at_once=2
every=30
hours=3
while [ $# -gt 0 ]; do
  case "$1" in
    --every) every=$2; shift 2 ;;
    --for) hours=$2; shift 2 ;;
    -h|--help) sed -n '2,/^set -euo/p' "$0" | sed '$d; s/^# \{0,1\}//'; exit 0 ;;
    -*) echo "check_branch.sh: unknown option $1" >&2; exit 2 ;;
    *) break ;;
  esac
done
[ $# -eq 1 ] || { echo "usage: check_branch.sh [--every SECONDS] [--for HOURS] WORKTREE" >&2; exit 2; }
wt=$1

git() { command git -c core.fsmonitor=false "$@"; }
here="$(cd "$(dirname "$0")" && pwd)"
repo="${GH_REPO:-$(git -C "$here" remote get-url origin | sed -E 's#\.git$##; s#^.*github\.com[:/]##')}"
branch="$(git -C "$wt" rev-parse --abbrev-ref HEAD)"
case "$branch" in claude/*) ;; *) echo "check_branch.sh: $branch is not a claude/ branch" >&2; exit 2 ;; esac
[ -z "$(git -C "$wt" status --porcelain --untracked-files=no)" ] || { echo "check_branch.sh: $wt has uncommitted changes, which GitHub would not see" >&2; exit 2; }
sha="$(git -C "$wt" rev-parse HEAD)"
topic="${branch#claude/}"
ref="check/$topic-${sha:0:8}"
until="$(python3 -c 'import sys, time; print(int(time.time() + float(sys.argv[1]) * 3600))' "$hours")"
late() { [ "$(date +%s)" -ge "$until" ]; }

# Every unfinished run of CI on a check/ branch: "<id> <branch>" a line. A
# read that fails is said, and is not an empty line of runs.
unfinished() {
  gh run list -R "$repo" --workflow ci.yml --event workflow_dispatch --limit 50 --json databaseId,headBranch,status \
    -q '.[] | select(.status != "completed") | select(.headBranch | startswith("check/")) | "\(.databaseId) \(.headBranch)"'
}
drop() { git -C "$wt" push -q origin --delete "$1" 2>/dev/null || true; }

# This branch's own older runs, by its topic and eight hex digits, so a
# topic that begins with this one's is left alone.
if runs="$(unfinished)"; then
  while read -r id old; do
    [ -n "$id" ] || continue
    if [[ "$old" =~ ^check/"$topic"-[0-9a-f]{8}$ ]]; then
      echo "cancelling the run of $old ($id)"
      gh run cancel "$id" -R "$repo" >/dev/null 2>&1 || true
      [ "$old" = "$ref" ] || drop "$old"
    fi
  done <<<"$runs"
fi

said=0
while :; do
  if runs="$(unfinished)"; then
    n="$(grep -c . <<<"$runs" || true)"
    [ "$n" -lt "$at_once" ] && break
    [ $said = 1 ] || { echo "$n runs are going: waiting for a place"; said=1; }
  fi
  late && { echo "check_branch.sh: no place came free in $hours h" >&2; exit 2; }
  sleep "$every"
done

run=""
done_=0
cleanup() {
  if [ $done_ = 0 ] && [ -n "$run" ]; then gh run cancel "$run" -R "$repo" >/dev/null 2>&1 || true; fi
  drop "$ref"
}
trap cleanup EXIT
trap 'exit 130' INT TERM

git -C "$wt" push -q origin "$sha:refs/heads/$ref"
before="$(gh run list -R "$repo" --workflow ci.yml --branch "$ref" --limit 20 --json databaseId -q '[.[].databaseId] | max // 0')"
gh workflow run ci.yml -R "$repo" --ref "$ref" >/dev/null
for _ in 1 2 3 4 5 6 7 8 9 10 11 12; do
  run="$(gh run list -R "$repo" --workflow ci.yml --branch "$ref" --limit 20 --json databaseId -q "[.[].databaseId | select(. > $before)] | max // empty")" || run=""
  [ -n "$run" ] && break
  sleep $((every < 5 ? every : 5))
done
[ -n "$run" ] || { echo "check_branch.sh: CI did not start on $ref" >&2; exit 2; }
echo "$branch at ${sha:0:8}: https://github.com/$repo/actions/runs/$run"

while :; do
  end="$(gh run view "$run" -R "$repo" --json status,conclusion -q 'select(.status == "completed") | .conclusion')" || end=""
  [ -n "$end" ] && break
  late && { echo "check_branch.sh: the run was not done in $hours h" >&2; exit 2; }
  sleep "$every"
done
done_=1
if [ "$end" = success ]; then echo "green"; exit 0; fi
echo "$end:"
gh run view "$run" -R "$repo" --json jobs -q '.jobs[] | select(.conclusion != "success" and .conclusion != "skipped") | "  \(.name): \(.conclusion)  \(.url)"' || true
exit 1
