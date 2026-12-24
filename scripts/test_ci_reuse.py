#!/usr/bin/env python3
"""The merge queue's reuse (#581), run as ci.yml runs it: which jobs it skips,
what it tells main, and that anything it can't read means the jobs run.

    python3 scripts/test_ci_reuse.py      (run by `make dev-check`)

Each step's script is read out of ci.yml by the step's name and run in bash,
with a `gh` of the test's own on the PATH that answers from a small table. No
test reaches the network. Python 3 standard library only, and jq, which
GitHub's runners have.
"""

import json
import os
import re
import shutil
import stat
import subprocess
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


CI = read(os.path.join(os.path.dirname(HERE), ".github", "workflows", "ci.yml"))
CLASSES = ("rust", "browser", "worker", "web", "site", "tree")
KEYS = {c: c[0] * 40 for c in CLASSES}
GH = """#!/bin/bash
url="$2"
case "$url" in
  *actions/artifacts*) c="${url#*name=ci-record-}"; c="${c%%-*}"; jq -r --arg c "$c" 'if .[$c] == "down" then error("down") else (.[$c] // empty) end' "$ANSWERS" ;;
  *actions/runs/*) jq -r --arg r "${url##*/}" '.runs[$r] // "pull_request\\t.github/workflows/ci.yml\\to/r"' "$ANSWERS" ;;
  *git/commits*) printf 'treesha\\tbasesha\\n' ;;
esac
"""


def script(name):
    """The `run:` block of the step called `name`."""
    at = CI.index(f"name: {name}\n")
    block = re.search(r"\n( +)run: \|\n", CI[at:])
    lines = CI[at + block.end():].split("\n")
    pad = len(block.group(1)) + 2
    out = []
    for line in lines:
        if line.strip() and len(line) - len(line.lstrip()) < pad:
            break
        out.append(line[pad:])
    return "\n".join(out)


@unittest.skipUnless(shutil.which("jq"), "jq is not installed")
class Reuse(unittest.TestCase):
    def step(self, name, answers=None, **env):
        with tempfile.TemporaryDirectory() as d:
            gh = os.path.join(d, "gh")
            with open(gh, "w", encoding="utf-8") as f:
                f.write(GH)
            os.chmod(gh, os.stat(gh).st_mode | stat.S_IXUSR)
            with open(os.path.join(d, "answers"), "w", encoding="utf-8") as f:
                json.dump(answers or {}, f)
            out, summary = os.path.join(d, "out"), os.path.join(d, "summary")
            with open(out, "w", encoding="utf-8"):
                pass
            e = {"PATH": f"{d}:{os.environ['PATH']}", "ANSWERS": os.path.join(d, "answers"), "GITHUB_OUTPUT": out,
                 "GITHUB_STEP_SUMMARY": summary, "GITHUB_RUN_ID": "900", "GITHUB_SHA": "sha", "GITHUB_SERVER_URL": "https://x",
                 "GITHUB_REPOSITORY": "o/r", "REPO": "o/r", "KEYS": json.dumps(KEYS), "SPECS": "", **env}
            p = subprocess.run(["bash", "-c", script(name)], cwd=d, env=e, capture_output=True, text=True)
            outputs = dict(line.split("=", 1) for line in read(out).splitlines())
            files = {n: json.loads(read(os.path.join(d, n))) for n in ("verified.json", "reuse-dry-run.json") if os.path.exists(os.path.join(d, n))}
            return p, outputs, files

    def lookup(self, answers):
        return self.step("Reuse what passed on the same files", answers)

    def test_the_two_long_classes_are_reused_when_they_have_a_record(self):
        p, out, _ = self.lookup({"rust": "11", "browser": "12", "web": "13"})
        self.assertEqual(p.returncode, 0, p.stderr)
        self.assertEqual((out["browser"], out["coverage"]), ("true", "true"))
        self.assertEqual(json.loads(out["json"]), {"rust": "11", "browser": "12", "web": "13"})

    def test_no_record_and_a_record_of_a_short_class_reuse_nothing(self):
        for answers in ({}, {"web": "13", "worker": "14", "site": "15"}):
            p, out, _ = self.lookup(answers)
            self.assertEqual(p.returncode, 0, p.stderr)
            self.assertNotIn("browser", out)
            self.assertNotIn("coverage", out)

    def test_a_record_that_does_not_count_reuses_nothing(self):
        for run in ("push\t.github/workflows/ci.yml\to/r", "pull_request\t.github/workflows/other.yml\to/r", "pull_request\t.github/workflows/ci.yml\tfork/r"):
            _, out, _ = self.lookup({"browser": "12", "runs": {"12": run}})
            self.assertNotIn("browser", out, run)

    def test_an_api_that_fails_reuses_nothing(self):
        p, out, _ = self.lookup({"browser": "down", "rust": "11"})
        self.assertEqual(p.returncode, 0, p.stderr)
        self.assertNotIn("browser", out)
        self.assertEqual(out["coverage"], "true")

    RAN = {j: {"result": "success"} for j in ("lint", "web", "doctests", "coverage", "site", "worker", "browser")}

    def results(self, **over):
        return json.dumps({**self.RAN, **{j: {"result": r} for j, r in over.items()}})

    def record(self, results, browser="", coverage=""):
        p, _, files = self.step("Record what passed on these files", RESULTS=results, RUSTC="1.99.0 (x)", RECORDS='{"rust":"11","browser":"12"}',
                                REUSED_BROWSER=browser, REUSED_COVERAGE=coverage)
        self.assertEqual(p.returncode, 0, p.stderr)
        return files["verified.json"]

    def test_main_is_told_a_reused_class_passed_and_where_its_report_is(self):
        v = self.record(self.results(browser="skipped", coverage="skipped"), "true", "true")
        self.assertEqual((v["ran"]["browser"], v["ran"]["coverage"], v["from"]), ("full", "success", {"coverage": "11"}))

    def test_a_job_skipped_for_any_other_reason_is_not_passed(self):
        v = self.record(self.results(browser="skipped", coverage="skipped"))
        self.assertEqual((v["ran"]["browser"], v["ran"]["coverage"], v["from"]), ("skipped", "skipped", {}))

    def test_a_class_that_ran_is_recorded_as_it_ran(self):
        v = self.record(self.results(coverage="failure"), "true", "true")
        self.assertEqual((v["ran"]["browser"], v["ran"]["coverage"], v["from"]), ("full", "failure", {}))

    def test_the_table_tells_reused_from_ran_and_from_skipped(self):
        def table(results, **env):
            p, _, files = self.step("What was reused, and what ran", RESULTS=results, RECORDS='{"rust":"11","browser":"12"}',
                                    **{"REUSED_BROWSER": "", "REUSED_COVERAGE": "", **env})
            self.assertEqual(p.returncode, 0, p.stderr)
            return {c: v["ran"] for c, v in files["reuse-dry-run.json"]["classes"].items()}
        t = table(self.results(browser="skipped", coverage="skipped"), REUSED_BROWSER="true", REUSED_COVERAGE="true")
        self.assertEqual((t["rust"], t["browser"], t["web"], t["tree"]), ("reused", "reused", "success", "reused"))
        t = table(self.results(browser="skipped", lint="failure"), REUSED_COVERAGE="true")
        self.assertEqual((t["rust"], t["browser"]), ("lint: failure", "browser: skipped"))


if __name__ == "__main__":
    unittest.main()
