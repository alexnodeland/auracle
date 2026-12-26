// changed.mjs's selection (`make web-check`): what CI's fast lane runs for a
// change, and what `make browser-changed` runs on a workstation.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { MODULES, APP_HELPERS, VIEWS, NO_VIEW, ENGINE_SPECS, EVERYWHERE, SECTIONS, headings, hunks, sectionsTouched, viewsOf, select, suite } from "./changed.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "..");
const SPECS = readdirSync(HERE).filter((f) => f.endsWith(".spec.js")).sort();
const HELPERS = ["fixtures.js", "shell.js", "patch_page.js"];
// patch_page.js requires shell.js; the patch specs require patch_page.js.
const REQUIRES = (spec, helper) =>
  helper === "fixtures.js" ? spec !== "smoke.spec.js" : helper === "patch_page.js" || helper === "shell.js" ? spec.startsWith("patch_") : false;
const pick = (files, opts = {}) => select({ files, specs: SPECS, helpers: HELPERS, requires: REQUIRES, ...opts });
const samples = Object.values(VIEWS).flatMap((v) => v.sample.map((s) => `${s}.spec.js`));
const startsWithAny = (s, prefixes) => prefixes.some((p) => s.startsWith(p));

test("CI's selection names no spec for main.js, worker.js, the page or a crate, and says so", () => {
  for (const f of ["apps/web/main.js", "apps/web/worker.js", "apps/web/index.html", "apps/web/style.css", "crates/auracle-session/src/engine.rs", "Cargo.lock"]) {
    const got = pick([f]);
    assert.deepEqual(got.specs, [], f);
    assert.deepEqual(got.wide, [f], f);
    assert.deepEqual(got.reached, [], f);
  }
});

test("a changed spec runs, and a deleted one does not", () => {
  assert.deepEqual(pick(["tests/web/patch_truth.spec.js"]).specs, ["patch_truth.spec.js"]);
  assert.deepEqual(pick(["tests/web/gone.spec.js"]).specs, []);
});

test("the specs a change adds or edits itself are told apart from those it reaches: REPEAT repeats only them", () => {
  const files = ["tests/web/bank_row.spec.js", "tests/web/gone.spec.js", "tests/web/patch_page.js", "apps/web/taste.js", "apps/web/main.js", "crates/auracle-session/src/perform.rs"];
  const got = pick(files, { views: true, sections: { "apps/web/main.js": ["PERFORM"] } });
  assert.deepEqual(got.touched, ["bank_row.spec.js"]);
  for (const s of ["patch_truth.spec.js", "taste_marks.spec.js", "perform_layout.spec.js", "boot_agrees.spec.js"]) assert.ok(got.specs.includes(s), s);
  assert.deepEqual(pick(["apps/web/main.js"], { views: true, sections: { "apps/web/main.js": ["PERFORM"] } }).touched, []);
});

test("a changed helper runs the specs that require it, and an app module the specs named for it", () => {
  const helper = pick(["tests/web/patch_page.js"]).specs;
  assert.ok(helper.length > 0 && helper.every((s) => s.startsWith("patch_")), helper.join(" "));
  const mod = pick(["apps/web/taste.js"]).specs;
  assert.deepEqual(mod, SPECS.filter((s) => s.startsWith("taste_")));
});

test("data a helper requires runs what the helper runs: the reference profile's numbers reach every spec that boots on it", () => {
  // profile.js requires profiles.json; the fixture requires profile.js.
  const real = suite();
  assert.ok(real.helpers.includes("profiles.json"), real.helpers.join(" "));
  const data = select({ files: ["tests/web/profiles.json"], ...real }).specs;
  assert.deepEqual(data, select({ files: ["tests/web/profile.js"], ...real }).specs);
  assert.ok(data.includes("reference_profile.spec.js") && data.length > 50, `${data.length} specs`);
  // Data no spec or helper requires is no helper (the lint's suppressions),
  // nor are the suite's packages.
  for (const f of ["eslint-suppressions.json", "package.json", "package-lock.json"]) assert.ok(!real.helpers.includes(f), f);
  // A script is required without its extension (`./fixtures`) or with it
  // (`./patch_page.js`), and reached through another (shell.js, through
  // patch_page.js); the engine's spec requires none.
  for (const h of ["fixtures.js", "patch_page.js", "shell.js"]) assert.ok(real.requires("patch_truth.spec.js", h), h);
  assert.ok(!real.helpers.some((h) => real.requires("boot_agrees.spec.js", h)));
});

test("the move between the levels runs its own spec when any module it is drawn by changes alone", () => {
  // shell.js plays the move, levels.js holds its rules, vessel.js says
  // where a face is drawn (`shownBox`, where the face lands).
  for (const f of ["apps/web/shell.js", "apps/web/levels.js", "apps/web/vessel.js"]) assert.ok(pick([f]).specs.includes("shell_zoom.spec.js"), f);
});

test("a helper every view is made with runs each view's sample and the start, in CI and here", () => {
  for (const f of APP_HELPERS) {
    for (const views of [false, true]) {
      const got = pick([f], { views });
      assert.deepEqual([got.specs, got.wide], [[...samples, "boot_modules.spec.js"].sort(), []], f);
    }
  }
});

test("the parts' page runs the parts' spec and the blend's, their script the header's too, whose sheets it opens, and nothing else", () => {
  for (const [f, specs] of [["apps/web/parts.js", ["header.spec.js", "parts.spec.js"]], ["apps/web/parts.html", ["blend.spec.js", "parts.spec.js"]]]) {
    for (const views of [false, true]) {
      const got = pick([f], { views });
      assert.deepEqual([got.specs, got.wide], [specs, []], f);
    }
  }
});

test("the parts' styles run the parts' spec, the blend's, the raised and small buttons' and the header's, and with --views, as every screen loads them, every view's sample too", () => {
  assert.deepEqual(pick(["apps/web/parts.css"]).specs, ["blend.spec.js", "header.spec.js", "parts.spec.js", "raised_buttons.spec.js", "small_buttons.spec.js"]);
  assert.deepEqual(pick(["apps/web/parts.css"], { views: true }).specs, [...new Set(["blend.spec.js", "header.spec.js", "parts.spec.js", "raised_buttons.spec.js", "small_buttons.spec.js", ...samples])].sort());
});

test("with --views, a change in one of main.js's views runs that view's specs and no other's", () => {
  const got = pick(["apps/web/main.js"], { views: true, sections: { "apps/web/main.js": ["cable routing", { title: "keyboard", parent: "PICK-MODE FEEDBACK" }] } });
  assert.deepEqual(got.reached, [{ file: "apps/web/main.js", views: ["patch"], every: false, unnamed: [] }]);
  assert.deepEqual(got.specs, SPECS.filter((s) => startsWithAny(s, VIEWS.patch.specs)));
  assert.ok(!got.specs.some((s) => s.startsWith("perform_")));
});

test("with --views, main.js changed in two views runs both", () => {
  const got = pick(["apps/web/main.js"], { views: true, sections: { "apps/web/main.js": ["PERFORM", "patch bank"] } });
  assert.deepEqual(got.reached[0].views, ["bank", "perform"]);
  assert.ok(got.specs.includes("perform_truth.spec.js") && got.specs.includes("bank_find.spec.js"));
  assert.ok(!got.specs.some((s) => s.startsWith("patch_")));
});

test("with --views, a main.js section no rule names runs every view's sample, beside the views named", () => {
  for (const touched of [["worker protocol"], [null]]) {
    const got = pick(["apps/web/main.js"], { views: true, sections: { "apps/web/main.js": touched } });
    assert.equal(got.reached[0].every, true, String(touched));
    assert.deepEqual(got.reached[0].views, [], String(touched));
    assert.deepEqual(got.specs, [...samples].sort(), String(touched));
  }
  const both = pick(["apps/web/main.js"], { views: true, sections: { "apps/web/main.js": ["minimap", "state"] } });
  assert.deepEqual(both.reached, [{ file: "apps/web/main.js", views: ["patch"], every: true, unnamed: ["state"] }]);
  const patch = SPECS.filter((s) => startsWithAny(s, VIEWS.patch.specs));
  assert.deepEqual(both.specs, [...new Set([...patch, ...samples])].sort());
});

test("with --views, the engine runs every view's sample and the engine's own spec", () => {
  for (const f of ["crates/auracle-session/src/perform.rs", "apps/web/worker.js", "Cargo.lock", "rust-toolchain.toml"]) {
    const got = pick([f], { views: true });
    assert.deepEqual(got.specs, [...samples, ...ENGINE_SPECS.map((s) => `${s}.spec.js`)].sort(), f);
  }
});

test("with --views, the page's markup and styles and the suite's config run every view's sample", () => {
  for (const f of ["apps/web/style.css", "apps/web/index.html", "tests/web/playwright.config.js", "tests/web/package-lock.json"]) {
    assert.deepEqual(pick([f], { views: true }).specs, [...samples].sort(), f);
  }
});

test("with --views, prose and the app's unit tests reach no browser", () => {
  for (const f of ["crates/AGENTS.md", "apps/web/README.md", "apps/web/tests/toasts.test.mjs", "docs/process.md"]) {
    assert.deepEqual(pick([f], { views: true }).specs, [], f);
  }
});

test("main.js's headings name their views, the narrow rules before the broad", () => {
  assert.deepEqual(viewsOf("THE NODE BANK — the instrument's catalog"), ["patch"]);
  assert.deepEqual(viewsOf("patch bank"), ["bank"]);
  assert.deepEqual(viewsOf("first-run taste elicitation"), ["shell"]);
  assert.deepEqual(viewsOf("taste instruments"), ["taste"]);
  assert.deepEqual(viewsOf("which PERFORM controls turn a knob (Plan-008 C2b, the fourth engine fact)"), ["patch", "perform"]);
  assert.deepEqual(viewsOf("what a generation changed (Plan-008 C2b, the third engine fact)"), ["patch"]);
  assert.deepEqual(viewsOf("what a generation does: its seeds, and what it may replace"), ["evolve"]);
  assert.deepEqual(viewsOf("duel flow"), ["evolve"]);
  assert.deepEqual(viewsOf("differential flow"), ["patch"]);
  assert.deepEqual(viewsOf("⌘K: the commands (shell.js `cmd`, Plan-008 §2.4)"), ["shell"]);
  assert.deepEqual(viewsOf("the films and the guide"), ["shell"]);
  assert.equal(viewsOf("worker protocol"), null);
});

test("headings are read from both kinds of heading, a subsection under its section, and a diff's lines land in theirs", () => {
  const src = [
    "import x;", //                                      1
    "// ---------- duel flow ----------", //             2
    "a();", //                                           3
    "// ===========================================================================", // 4
    "// MOTION — the rack moves instead of cutting", //   5
    "// ===========================================================================", // 6
    "b();", //                                           7
    "// ---- keyboard ----", //                          8
    "c();", //                                           9
    "// ---------- PERFORM ----------", //               10
    "d();", //                                           11
  ].join("\n");
  assert.deepEqual(headings(src), [
    { line: 2, title: "duel flow" },
    { line: 5, title: "MOTION — the rack moves instead of cutting" },
    { line: 8, title: "keyboard", parent: "MOTION — the rack moves instead of cutting" },
    { line: 10, title: "PERFORM" },
  ]);
  assert.deepEqual(sectionsTouched(src, [[3, 3]]), [{ title: "duel flow" }]);
  assert.deepEqual(sectionsTouched(src, [[9, 11]]), [
    { title: "keyboard", parent: "MOTION — the rack moves instead of cutting" },
    { title: "PERFORM" },
  ]);
  assert.deepEqual(sectionsTouched(src, [[1, 1]]), [null]);
  // A subsection whose own heading names no view is its section's.
  assert.deepEqual(viewsOf({ title: "keyboard", parent: "MOTION — the rack moves instead of cutting" }), ["patch"]);
  assert.equal(viewsOf({ title: "keyboard" }), null);
});

test("a -U0 diff's hunks are read on the new side, a deletion at the line it follows", () => {
  const diff = "diff --git a/m.js b/m.js\n@@ -10,2 +10,3 @@ fn\n+x\n@@ -40 +41 @@\n-y\n+z\n@@ -60,4 +61,0 @@\n-gone\n@@ -0,0 +1,2 @@\n+top\n";
  assert.deepEqual(hunks(diff), [[10, 12], [41, 41], [61, 61], [1, 2]]);
});

test("every spec belongs to a view, or is named as drawn by none", () => {
  const all = Object.values(VIEWS).flatMap((v) => v.specs);
  const orphans = SPECS.filter((s) => !startsWithAny(s, all) && !NO_VIEW.includes(s.replace(/\.spec\.js$/, "")));
  assert.deepEqual(orphans, [], "a new spec without a view never runs for a change to main.js: name its view in changed.mjs's VIEWS");
});

test("every name in the maps is a spec file that exists, and each sample is its view's", () => {
  for (const [file, prefixes] of Object.entries(MODULES)) {
    for (const p of prefixes) assert.ok(SPECS.some((s) => s.startsWith(p)), `${file}: ${p} names no spec`);
  }
  for (const [view, { specs, sample }] of Object.entries(VIEWS)) {
    for (const p of specs) assert.ok(SPECS.some((s) => s.startsWith(p)), `${view}: ${p} names no spec`);
    assert.ok(sample.length > 0, `${view} has no sample`);
    for (const s of sample) {
      assert.ok(SPECS.includes(`${s}.spec.js`), `${view}'s sample ${s} is no spec`);
      assert.ok(startsWithAny(s, specs), `${view}'s sample ${s} is not ${view}'s`);
    }
  }
  for (const s of [...NO_VIEW, ...ENGINE_SPECS]) assert.ok(SPECS.includes(`${s}.spec.js`), `${s} is no spec`);
});

test("every app script reaches some spec: a module named in MODULES, a helper, or a file that reaches every level", () => {
  const scripts = readdirSync(join(ROOT, "apps/web")).filter((f) => f.endsWith(".js")).map((f) => `apps/web/${f}`);
  const unmapped = scripts.filter((f) => !MODULES[f] && !APP_HELPERS.includes(f) && !EVERYWHERE.test(f));
  assert.deepEqual(unmapped, [], "a new app module selects no spec: name the specs that exercise it in changed.mjs's MODULES");
  assert.deepEqual(APP_HELPERS.filter((f) => !scripts.includes(f)), []);
});

test("the real main.js's headings are read: some name a view, and some reach every view", () => {
  const hs = headings(readFileSync(join(ROOT, "apps/web/main.js"), "utf8"));
  assert.ok(hs.length > 50, `${hs.length} headings`);
  assert.ok(hs.some((h) => viewsOf(h.title) === null) && hs.some((h) => viewsOf(h.title)?.includes("patch")));
});

test("every alternative of every section rule wins a heading of the real main.js", () => {
  // An alternative that only matches headings an earlier rule wins sends
  // them nowhere it says: PATCH's `flow` once took the shell's "overflow
  // menu". A rule for a heading main.js no longer has is as wrong.
  const titles = headings(readFileSync(join(ROOT, "apps/web/main.js"), "utf8")).map((h) => h.title);
  const first = (t) => SECTIONS.findIndex(([re]) => re.test(t));
  const dead = [];
  SECTIONS.forEach(([re], i) => {
    assert.ok(!/[()]/.test(re.source), `rule ${i} has a group, which splitting at | would cut: ${re.source}`);
    for (const alt of re.source.split("|")) {
      const one = new RegExp(alt, re.flags);
      if (!titles.some((t) => first(t) === i && one.test(t))) dead.push(`rule ${i}: /${alt}/`);
    }
  });
  assert.deepEqual(dead, [], "a rule above it takes every heading these match, or main.js has none: anchor it, move it, or drop it");
});
