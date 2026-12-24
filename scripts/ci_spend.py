#!/usr/bin/env python3
"""ci_spend.py: CI must cost nothing (the maintainer, 2026-12-24).

    python3 scripts/ci_spend.py          (run by `make dev-check`)

GitHub's standard runners are free for a public repository. Its larger ones
are billed for one too, and its billing page does not say that the files a run
stores are free, so the workflows and actions here may ask only for a runner in
FREE_RUNNERS, by its plain name, and must say how long each stored file is
kept, MAX_DAYS at most. Without `retention-days` a file is kept 90 days.

Python 3 standard library only, so the YAML is read by its lines.
"""

import glob
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FREE_RUNNERS = {"ubuntu-24.04"}
MAX_DAYS = 14


def uncommented(line):
    return re.sub(r"(^|\s)#.*$", "", line).rstrip()


def problems(name, text):
    """Every line of one workflow or action that could cost something."""
    out = []
    lines = [uncommented(x) for x in text.split("\n")]
    for i, line in enumerate(lines):
        m = re.match(r"\s*[\"']?runs-on[\"']?\s*:\s*(.*)$", line)
        if m:
            runner = m.group(1).strip().strip("\"'")
            if runner not in FREE_RUNNERS:
                out.append(f"{name}:{i + 1}: runs-on `{runner or 'a list or a group'}`, not a free runner ({', '.join(sorted(FREE_RUNNERS))})")
        if re.search(r"uses:\s*[\"']?actions/upload-(pages-)?artifact@", line):
            days = retention(lines, i)
            if days is None:
                out.append(f"{name}:{i + 1}: stores a file with no `retention-days` of its own (GitHub keeps it 90 days)")
            elif days > MAX_DAYS:
                out.append(f"{name}:{i + 1}: stores a file for {days} days, over {MAX_DAYS}")
    return out


def retention(lines, i):
    """`retention-days` in the step whose `uses:` is line `i`, or None."""
    start = i
    while start > 0 and not re.match(r"\s*- ", lines[start]):
        start -= 1
    dash = len(lines[start]) - len(lines[start].lstrip())
    end = i + 1
    while end < len(lines) and (not lines[end].strip() or len(lines[end]) - len(lines[end].lstrip()) > dash):
        end += 1
    for line in lines[start:end]:
        m = re.match(r"\s*retention-days:\s*[\"']?(\d+)[\"']?\s*$", line)
        if m:
            return int(m.group(1))
    return None


def files(root):
    found = []
    for pattern in ("workflows/*.y*ml", "actions/**/action.y*ml"):
        found += glob.glob(os.path.join(root, ".github", pattern), recursive=True)
    return sorted(found)


def main(root=ROOT):
    found = files(root)
    if not found:
        print("  ci spend: no workflow found under .github", file=sys.stderr)
        return 1
    bad = []
    for path in found:
        with open(path, encoding="utf-8") as f:
            bad += problems(os.path.relpath(path, root), f.read())
    for line in bad:
        print(line, file=sys.stderr)
    print(f"  ci spend: {len(found)} workflows and actions, {len(bad)} problem(s)")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
