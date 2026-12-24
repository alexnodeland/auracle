#!/usr/bin/env python3
"""check_branch.sh's tests: what it pushes, whose runs it cancels, how it
waits its turn, and that it leaves no branch behind (`make dev-check`, its
dev-ops part).

    python3 scripts/ops/test_check_branch.py

Each case runs the real script on a scratch repository with a bare `origin`
of its own, and a fake `gh` first on PATH that keeps its runs in a file, so
nothing reaches GitHub. Python 3 standard library only, and jq.
"""

import json
import os
import shutil
import signal
import subprocess
import tempfile
import textwrap
import time
import unittest

SCRIPT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "check_branch.sh")

# The fake gh. STATE holds the runs; a run it starts ends as FAKE_END after
# one look, and each look at the line finishes the oldest run of another
# branch, so a wait ends.
FAKE_GH = textwrap.dedent(
    """\
    #!/usr/bin/env python3
    import json, os, subprocess, sys
    args = sys.argv[1:]
    path = os.environ["STATE"]
    with open(path, encoding="utf-8") as f:
        state = json.load(f)
    state["log"].append(" ".join(args[:3]))
    def opt(name):
        return args[args.index(name) + 1] if name in args else None
    def answer(data):
        sys.stdout.write(subprocess.run(["jq", "-r", opt("-q")], input=json.dumps(data), capture_output=True, text=True, check=True).stdout)
    code = 0
    if args[:2] == ["run", "list"]:
        if opt("--branch"):
            answer([r for r in state["runs"] if r["headBranch"] == opt("--branch")])
        elif state["down"]:
            state["down"] -= 1
            code = 1
        else:
            answer(state["runs"])
            state["looks"] += 1
            if state["looks"] > 2:
                for r in state["runs"]:
                    r["status"] = "completed"
    elif args[:2] == ["workflow", "run"]:
        state["pushed"] = subprocess.run(["git", "-C", os.environ["ORIGIN"], "rev-parse", opt("--ref"), opt("--ref") + "^{tree}"], capture_output=True, text=True).stdout.split()
        if os.environ["FAKE_END"] == "refused":
            code = 1
        elif os.environ["FAKE_END"] != "never":
            state["runs"].append({"databaseId": 900, "headBranch": opt("--ref"), "status": "in_progress", "conclusion": ""})
    elif args[:2] == ["run", "cancel"]:
        for r in state["runs"]:
            if str(r["databaseId"]) == args[2]:
                r.update(status="completed", conclusion="cancelled")
    elif args[:2] == ["run", "view"]:
        run = [r for r in state["runs"] if str(r["databaseId"]) == args[2]][0]
        answer(dict(run, jobs=[{"name": "Lint", "conclusion": "success", "url": "u1"}, {"name": "Browser (3/12)", "conclusion": "failure", "url": "u2"}]))
        if os.environ["FAKE_END"] == "forever":
            open(path + ".polled", "w").close()
        else:
            run.update(status="completed", conclusion=os.environ["FAKE_END"])
    with open(path, "w", encoding="utf-8") as f:
        json.dump(state, f)
    sys.exit(code)
    """
)


@unittest.skipUnless(shutil.which("jq") or os.environ.get("CI"), "jq is not installed")
class CheckBranch(unittest.TestCase):
    def setUp(self):
        self.dir = d = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, d)
        self.env = {k: v for k, v in os.environ.items() if not k.startswith(("GIT_", "GH_"))}
        self.env.update(HOME=d, XDG_CONFIG_HOME=d, GH_REPO="o/r", STATE=os.path.join(d, "state"), FAKE_END="success")
        os.mkdir(os.path.join(d, "bin"))
        gh = os.path.join(d, "bin", "gh")
        with open(gh, "w", encoding="utf-8") as f:
            f.write(FAKE_GH)
        os.chmod(gh, 0o755)
        self.env["PATH"] = os.path.join(d, "bin") + os.pathsep + self.env["PATH"]
        self.origin, self.wt = os.path.join(d, "origin.git"), os.path.join(d, "wt")
        self.env["ORIGIN"] = self.origin
        self.git("init", "-q", "--bare", "-b", "main", self.origin, cwd=d)
        self.git("init", "-q", "-b", "claude/thing", self.wt, cwd=d)
        self.git("config", "user.useConfigOnly", "true")  # as on a runner: git guesses no name
        self.git("remote", "add", "origin", self.origin)
        self.write("one")
        self.git("add", ".")
        self.git("commit", "-q", "-m", "one")
        self.sha = self.git("rev-parse", "HEAD").strip()

    def git(self, *args, cwd=None):
        return subprocess.run(
            ["git", "-c", "core.fsmonitor=false", "-c", "user.name=t", "-c", "user.email=t@example.com", *args],
            cwd=cwd or self.wt, env=self.env, check=True, capture_output=True, text=True,
        ).stdout

    def write(self, text):
        with open(os.path.join(self.wt, "f"), "w", encoding="utf-8") as f:
            f.write(text)

    def check(self, *runs, down=0, end="success", hours="0.01"):
        state = {"runs": [{"databaseId": i, "headBranch": b, "status": "in_progress", "conclusion": ""} for i, b in runs], "log": [], "looks": 0, "down": down}
        with open(self.env["STATE"], "w", encoding="utf-8") as f:
            json.dump(state, f)
        done = subprocess.run(["bash", SCRIPT, "--every", "0", "--for", hours, self.wt], env=dict(self.env, FAKE_END=end), capture_output=True, text=True, timeout=60)
        with open(self.env["STATE"], encoding="utf-8") as f:
            return done, json.load(f)

    def left(self):
        return self.git("for-each-ref", "--format=%(refname:short)", "refs/heads", cwd=self.origin).split()

    def test_a_green_run_is_exit_0_and_leaves_no_branch(self):
        done, state = self.check()
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertRegex(state["runs"][0]["headBranch"], r"^check/thing-[0-9a-f]{8}$")
        commit, tree = state["pushed"]
        self.assertNotEqual(commit, self.sha, "a commit of its own: its CI is no PR's")
        self.assertEqual(tree, self.git("rev-parse", "HEAD^{tree}").strip(), "the same files")
        self.assertEqual(self.git("rev-parse", "HEAD").strip(), self.sha, "the branch is as it was")
        self.assertIn("actions/runs/900", done.stdout)
        self.assertEqual(self.left(), [])

    def test_a_red_run_is_exit_1_and_names_only_what_failed(self):
        done, _ = self.check(end="failure")
        self.assertEqual(done.returncode, 1)
        self.assertIn("Browser (3/12): failure  u2", done.stdout)
        self.assertNotIn("Lint", done.stdout)
        self.assertEqual(self.left(), [])

    def test_the_branch_s_own_older_run_is_cancelled_and_no_other(self):
        done, state = self.check((1, "check/thing-0a1b2c3d"), (2, "check/thing-two-0a1b2c3d"))
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertEqual([x for x in state["log"] if x.startswith("run cancel")], ["run cancel 1"])

    def test_a_copy_a_killed_one_left_is_deleted_and_no_other(self):
        for ref in ("check/thing-0a1b2c3d", "check/thing-two-0a1b2c3d", "claude/thing"):
            self.git("push", "-q", "origin", f"HEAD:refs/heads/{ref}")
        done, _ = self.check()
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertEqual(self.left(), ["check/thing-two-0a1b2c3d", "claude/thing"])

    def test_runs_by_hand_on_other_branches_take_no_place(self):
        done, _ = self.check((1, "claude/a"), (2, "main"))
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertNotIn("waiting for a place", done.stdout)

    def test_a_wait_given_up_mid_run_is_exit_2_and_cancels_it(self):
        done, state = self.check(end="forever", hours="0.0006")
        self.assertEqual(done.returncode, 2, done.stdout)
        self.assertEqual((state["runs"][0]["conclusion"], self.left()), ("cancelled", []))

    def test_stopped_by_hand_it_cancels_its_run_and_leaves_no_branch(self):
        for sig in (signal.SIGTERM, signal.SIGHUP):
            with open(self.env["STATE"], "w", encoding="utf-8") as f:
                json.dump({"runs": [], "log": [], "looks": 0, "down": 0}, f)
            polled = self.env["STATE"] + ".polled"
            p = subprocess.Popen(["bash", SCRIPT, "--every", "1", self.wt], env=dict(self.env, FAKE_END="forever"), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            while not os.path.exists(polled):
                self.assertIsNone(p.poll(), "it ended before it was stopped")
                time.sleep(0.05)
            p.send_signal(sig)
            self.assertEqual(p.wait(timeout=30), 130)
            os.remove(polled)
            with open(self.env["STATE"], encoding="utf-8") as f:
                self.assertEqual(json.load(f)["runs"][0]["conclusion"], "cancelled")
            self.assertEqual(self.left(), [])

    def test_a_run_github_refuses_is_exit_2(self):
        done, _ = self.check(end="refused")
        self.assertEqual(done.returncode, 2)
        self.assertEqual(self.left(), [])

    def test_a_third_run_waits_for_a_place(self):
        done, state = self.check((1, "check/a-0a1b2c3d"), (2, "check/b-0a1b2c3d"))
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertIn("2 runs are going: waiting for a place", done.stdout)
        self.assertGreater(state["log"].index("workflow run ci.yml"), 2)

    def test_a_read_that_fails_is_not_a_free_place(self):
        done, state = self.check((1, "check/a-0a1b2c3d"), (2, "check/b-0a1b2c3d"), down=2)
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertIn("waiting for a place", done.stdout)

    def test_a_wait_given_up_starts_nothing(self):
        done, state = self.check((1, "check/a-0a1b2c3d"), (2, "check/b-0a1b2c3d"), hours="0")
        self.assertEqual(done.returncode, 2)
        self.assertNotIn("workflow run ci.yml", state["log"])
        self.assertEqual(self.left(), [])

    def test_a_run_that_never_starts_is_said_and_leaves_no_branch(self):
        done, _ = self.check(end="never")
        self.assertEqual(done.returncode, 2)
        self.assertIn("CI did not start", done.stderr)
        self.assertEqual(self.left(), [])

    def test_uncommitted_work_and_another_kind_of_branch_are_refused(self):
        self.write("two")
        done, state = self.check()
        self.assertEqual((done.returncode, state["log"]), (2, []))
        self.assertIn("uncommitted", done.stderr)
        self.git("checkout", "-q", "-f", "-b", "mine")
        done, state = self.check()
        self.assertEqual((done.returncode, state["log"]), (2, []))


if __name__ == "__main__":
    unittest.main()
