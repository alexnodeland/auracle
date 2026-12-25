// Does the instrument come up?
//
// One test, and deliberately a shallow one (the failure flows are next door
// in failure_flows.spec.js). It boots apps/web against the wasm
// `make wasm` produced and asserts three things: the page raised no console
// errors and no uncaught exceptions, the AudioWorklet registered (the live
// instrument exists), and the engine reached `playable` (the boot veil lifted).
// That is the whole claim. It does not play a note or score a vote — the
// numeric audio assertions CONTRIBUTING describes are still run by hand.
//
// It exists because the failure it catches is invisible to every other gate:
// a backtick inside the worklet template literal, a wasm method the JS calls
// that the binary no longer exports, a protocol field renamed on one side. All
// of those pass `cargo test`, `node --check` and `make site-check`, and show
// up only as a blank instrument in a browser.
//
// Everything the page says that is an error fails it: the fixture's
// `pageErrors`, with `console.error` counted too. Worker console output
// reaches the page's console event in Chromium, so the engine worker and the
// render farm are covered. Warnings are not failures here: the app's own
// degradation log (a re-issued render, a serial fallback) is not an error,
// and the console gate for warnings is the developer's, run by hand.
const { test, expect } = require("./fixtures");
const fs = require("fs");
const path = require("path");

const PKG = path.resolve(__dirname, "../../apps/web/pkg/auracle_wasm_bg.wasm");

test.use({ consoleErrors: true });

test("the instrument boots clean: no console errors, worklet registered, engine playable", async ({ page, app }) => {
  expect(fs.existsSync(PKG), `no built engine at ${PKG} — run \`make wasm\` first`).toBe(true);

  // A first visit (the warm start and the tours not yet seen), seeded.
  await app.boot({ warmed: false, seen: false, wait: false });

  // The worklet registered and the live instrument exists. `window.__aur` is
  // the app's own debug hook (CONTRIBUTING § Verification beyond make check).
  await app.engine((timeout) => page.waitForFunction(
    () => window.__aur && typeof window.__aur.getLive === "function" && window.__aur.getLive() != null,
    null,
    { timeout },
  ), { ms: 60_000 });

  // The engine came up: `playable` lifts the boot veil. Boot renders eight
  // patches before this fires, which on a two-core runner is tens of seconds.
  await app.booted();

  // The alert strip is for conditions that persist — a crashed engine, an
  // unreadable save, a failed boot. A clean boot has none.
  await expect(page.locator("#alarm")).toHaveClass(/\bhidden\b/);
});

// Every binding `worker.js` calls must exist in the binary it is served
// (crates/auracle-wasm/AGENTS.md): a method that was renamed or never built
// shows up only as a generation that falls back, or a blank instrument. These
// are the walk surface of RFC-001 — a generation's jobs, the farm's stateless
// walk, ordered absorption, stop, and ⚡ as one farm job. `belief` is the
// ratings each pick's reply carries (Plan-005); its seeds are the next jobs'
// parents. `edit_known_makeup` is the makeup an undo or a redo reaches the
// voices at before its render. The three `audition_clip` methods are the
// session's clip (Plan-007 task 3), on every input slot, and the three
// `input_clip` methods each slot's own (#147), and the live voice's input
// surface is what
// the worklet writes the player's input through, with the open voice that
// holds a patch that listens open while it is monitored (task 4), and `rest`
// and `resting` are PERFORM's B at a mix of 0, which the worklet rests rather
// than renders, and its wake (#288). The
// `guess_*` four are the model's guess (Plan-005 task 9d), with
// `guess_patch_as` the key a new patch files its guesses under (task 7), and
// `edit_cable_levels` the cable probe (9e). `held_sounds` and `readmit_held`
// are the sounds a restore held back for an unreadable take (Plan-007 task 6).
// The `own_*` methods and `refine_toward_jobs` are a sound of your own (Plan-005
// task 11): a decoded file measured, and a generation bred toward it.
// `face_of`, `face_key`, `face_of_tree` and `preset_tree_json` are the faces
// the worker files and posts (Plan-005 task 3). `bank_twin_of` is the bank's
// sound an opened patch file already is, which the worker names when the
// import answers 0 (#208). The `perform_*job*` methods and the two `_begin`s
// are PERFORM's offers and drifts as walks the worker steps a render at a time
// (`walkRun`); without them it falls back to the one uninterruptible call,
// which is how a pick came to wait a minute. `perform_lean` is which way your
// taste leans along each control, drawn on PERFORM under the model view.
// `set_deal_schedule` and `deal_need` are the fill's schedule for a seeded
// session's deals (#211): without them a deal made while the pool fills is
// drawn at once, over however many had joined, as every session with no seed
// in the address deals. `set_on_table` holds the pair on EVOLVE's table and
// the pair of a pick in its undo window (#452): without it the worker holds
// nothing, and a generation's end in the window can still refuse the pick.
test("the engine binary exports the walk surface the worker calls", async ({ page }) => {
  expect(fs.existsSync(PKG), `no built engine at ${PKG} — run \`make wasm\` first`).toBe(true);
  // Any page of the app's origin will do. Chrome itself (`make site-boot` on CI)
  // asks for an icon where the page names none, which Playwright's doesn't.
  await page.route("**/favicon.ico", (route) => route.fulfill({ status: 204 }));
  await page.goto("/pkg/build.json");
  const got = await page.evaluate(async () => {
    const mod = await import(`/pkg/auracle_wasm.js?v=${Date.now()}`);
    const proto = mod.WasmEngine.prototype;
    const methods = [
      "refine_jobs", "refine_absorb", "refine_finish", "refine_retired", "refine_retiring",
      "refine_from_job", "refine_from_absorb", "refine_from_walk", "refine_from_cancel",
      "refine_seed", "last_refine_reason", "belief", "edit_known_makeup",
      "audition_clip", "set_audition_clip", "clear_audition_clip",
      "input_clip", "set_input_clip", "clear_input_clip",
      "guess_plan", "guess_rank", "guess_skip", "guess_take", "guess_patch_as", "edit_cable_levels",
      "held_sounds", "readmit_held",
      "own_sound_set", "own_sound", "own_sound_clear", "own_presets_set", "refine_toward_jobs",
      "perform_offer_begin", "perform_drift_begin", "perform_job_step", "perform_job_finish", "perform_job_drop",
      "perform_lean", "perform_table_set", "perform_first",
      "face_of", "face_key", "face_of_tree", "preset_tree_json", "face_of_key",
      "bank_twin_of", "set_deal_schedule", "deal_need", "set_on_table",
    ];
    const live = ["input_ptr", "input_capacity", "write_input", "clear_input", "set_open", "open_sounding", "rest", "resting"];
    return {
      farm_walk: typeof mod.farm_walk,
      cache_namespace: typeof mod.cache_namespace,
      farm_render: typeof mod.farm_render,
      farm_key: typeof mod.farm_key,
      missing: methods.filter((k) => typeof proto[k] !== "function"),
      liveMissing: live.filter((k) => typeof mod.LivePoly.prototype[k] !== "function"),
    };
  });
  expect(got.farm_walk).toBe("function");
  expect(got.cache_namespace).toBe("function");
  expect(got.farm_render).toBe("function");
  expect(got.farm_key).toBe("function");
  expect(got.missing, "WasmEngine methods worker.js calls are missing").toEqual([]);
  expect(got.liveMissing, "LivePoly's input surface or its rest is missing").toEqual([]);
});
