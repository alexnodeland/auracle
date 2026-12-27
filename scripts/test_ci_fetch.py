#!/usr/bin/env python3
"""A stalled fetch gives up, in every workflow that checks out the code.

    python3 scripts/test_ci_fetch.py     (run by `make dev-check`)

Git waits forever on a connection that has gone quiet. One checkout took nine
minutes on 2026-12-26, where it takes about five seconds, its job ran out of
time with no test failed, and the merge queue put the PR out. With these two
set git stops after 30 seconds of almost nothing, and `actions/checkout`, which
tries a fetch three times, starts it again.
"""

import re
import unittest
from pathlib import Path

WORKFLOWS = sorted((Path(__file__).resolve().parent.parent / ".github" / "workflows").glob("*.yml"))
WANT = {"GIT_HTTP_LOW_SPEED_LIMIT": "1000", "GIT_HTTP_LOW_SPEED_TIME": "30"}


def settings(text):
    """The workflow's own `env:`, the one every job has."""
    block = re.search(r"^env:\n((?:[ #].*\n|\n)*)", text, re.M)
    return dict(re.findall(r"^  (\w+): *(\S+)", block.group(1), re.M)) if block else {}


class Fetch(unittest.TestCase):
    def test_every_workflow_that_checks_out(self):
        reached = [p for p in WORKFLOWS if "actions/checkout@" in p.read_text(encoding="utf-8")]
        self.assertGreater(len(reached), 5)
        for p in reached:
            env = settings(p.read_text(encoding="utf-8"))
            with self.subTest(p.name):
                self.assertEqual({k: env.get(k) for k in WANT}, WANT)

    def test_a_job_s_own_env_is_not_the_workflow_s(self):
        self.assertEqual(settings("jobs:\n  a:\n    env:\n      GIT_HTTP_LOW_SPEED_TIME: 30\n"), {})


if __name__ == "__main__":
    unittest.main()
