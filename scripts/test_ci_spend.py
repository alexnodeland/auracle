#!/usr/bin/env python3
"""ci_spend.py's tests: a paid runner, or a file stored too long, is refused.

    python3 scripts/test_ci_spend.py     (run by `make dev-check`)
"""

import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ci_spend as C  # noqa: E402

JOB = "jobs:\n  a:\n    runs-on: {}\n    steps:\n"
STEP = "      - name: Keep it\n        uses: actions/upload-artifact@abc # v7\n        with:\n          name: x\n{}      - run: echo\n        env:\n          retention-days: 3\n"


class Spend(unittest.TestCase):
    def test_a_runner_that_is_not_the_free_one_is_refused(self):
        self.assertEqual(C.problems("w", JOB.format("ubuntu-24.04 # the gate's")), [])
        self.assertEqual(C.problems("w", JOB.format('"ubuntu-24.04"')), [])
        for paid in ("ubuntu-24.04-16core", "macos-15-xlarge", "${{ matrix.os }}", "", "[self-hosted, big]", "ubuntu-latest"):
            self.assertEqual(len(C.problems("w", JOB.format(paid))), 1, paid)

    def test_a_stored_file_says_how_long_and_not_too_long(self):
        self.assertEqual(C.problems("w", STEP.format("          retention-days: 3\n")), [])
        self.assertEqual(C.problems("w", STEP.format("          retention-days: 14 # small\n")), [])
        self.assertIn("over 14", C.problems("w", STEP.format("          retention-days: 15\n"))[0])
        # The next step's, or a comment's, is not this step's.
        self.assertIn("90 days", C.problems("w", STEP.format(""))[0])
        self.assertIn("90 days", C.problems("w", STEP.format("          # retention-days: 3\n"))[0])
        self.assertIn("90 days", C.problems("w", "    - uses: actions/upload-pages-artifact@abc\n      with:\n        path: site\n")[0])

    def test_no_workflow_found_is_not_a_pass(self):
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(C.main(d), 1)

    def test_it_reads_the_workflows_and_the_actions(self):
        names = [os.path.relpath(p, C.ROOT) for p in C.files(C.ROOT)]
        self.assertIn(os.path.join(".github", "workflows", "ci.yml"), names)
        self.assertIn(os.path.join(".github", "actions", "browser-shard", "action.yml"), names)


if __name__ == "__main__":
    unittest.main()
