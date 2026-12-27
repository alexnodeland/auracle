// PERFORM says what is true, and a gesture on a control does what its look
// says it will.
//
// Pinned in a real browser against the real engine, on Glass Pad, whose
// measured wiring is deterministic: Bright turns both ways, some controls turn
// only one way (half-closed) and some are search controls.
//
// - A half-closed control's ring is drawn on the side it turns toward (it was
//   drawn on the closed side), with a stop at 12 o'clock, and its caption says
//   what the player can do ("turns toward far only"), not where the app
//   guessed the sound sits.
// - A control being measured is "listening…": never the search look (its
//   ring stays neutral), no strike-through on the XY pad, and a turn of it springs back
//   without grafting a module or growing an offer. It says so only while the
//   measurement runs: one that waits, for the hand on another control or its
//   turn in the engine, leaves it saying its two ends, as at rest.
// - Choosing an XY axis gives the note keys back.
// - A search control springs back whenever it is let go, and says while it is
//   turned what letting go would do.
// - After a pass, the next offer comes at Yours.
// - A stalled fetch of the shipped wirings does not hold a patch on
//   "listening…": after a few seconds it is measured as any other patch is.
// - A drift is not a new patch: the status never says "listening", and the
//   re-measure after it waits in the engine's background lane.
// - A measurement the engine never answers (it threw before it could, or it
//   is down: `engine_error`, naming the request by `req`) is let go: the
//   status stops saying "re-checking" or "listening…" and says it couldn't,
//   and the engine's own error is still its toast or its alarm. After a
//   crash PERFORM asks the engine nothing more: no spare grows by itself,
//   and an Offer says the engine crashed. A turn whose module the engine
//   failed to add says so, and grows no offer in its place (it said there
//   was "nothing to add here"). An offer whose own walk crashed the engine
//   says the engine crashed, even when its failure was answered before the
//   crash was. The errors are injected through the fixture's tap
//   (`app.inject`, `app.fail`), dispatched on the worker as the worker posts
//   them, because the shipped engine answers every measurement it runs and
//   cannot be made to trap.
// - A measurement asked for before the engine has booted (the worker answers
//   it `not_ready`, naming it by `req`, and never runs it) is let go the same
//   way: the status stops saying "listening…" and says it couldn't (#138).
//
// What PERFORM asks the engine for is read through the tap too.
const fs = require("fs");
const path = require("path");
const { test, expect, PERFORM_SEED, more } = require("./fixtures");
const { blendOf, saysOf } = require("./offer_page");

// PERFORM's requests to the engine (worker.js's perform_* types): what a
// poisoned engine answers with a fatal `engine_error`, never running them.
const PERFORM_REQUESTS = ["perform_wire", "perform_offer", "perform_drift", "perform_graft", "perform_record", "perform_apply"];

// `shipped: false` blocks the presets' shipped wirings, so a preset is
// measured as a patch never seen before is: the only way to watch a
// measurement in progress on a known patch.
// `stalled: true` holds the file's fetch open for good, as a stuck connection
// does. `slow`: the engine worker's wasm calls slowed that many times
// (`app.boot`'s `slowEngine`), so a measurement is still out when the test
// acts on it (AURACLE_CPU_THROTTLE takes over when it is larger). `seen`:
// the first-visit tours marked seen.
async function boot(page, app, { shipped = true, stalled = false, slow = 0, seen = true } = {}) {
  if (!shipped) await page.route("**/perform-wirings.json*", (r) => r.abort());
  if (stalled) await page.route("**/perform-wirings.json*", () => {});
  await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED, slowEngine: slow, seen });
}

/** Drag a knob vertically by `dy` px (negative is up), and let go. */
async function drag(page, loc, dy, { hold } = {}) {
  const b = await loc.boundingBox();
  const x = b.x + b.width / 2;
  const y = b.y + b.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + dy, { steps: 10 });
  if (hold) await hold();
  await page.mouse.up();
}

test("a half-closed control draws its ring on the side it turns toward, and says so", async ({ page, app }) => {
  await boot(page, app);
  await app.openOnPerform("Glass Pad", { wired: true });

  const halves = await page.evaluate(async () => {
    const { PALETTE } = await import("/words.js");
    return [...document.querySelectorAll(".pf-knob.half-lo, .pf-knob.half-hi")].map((k) => {
      const ends = (p) => {
        const n = (p.getAttribute("d") || "").match(/-?\d+(\.\d+)?/g).map(Number);
        return [[n[0], n[1]], [n[n.length - 2], n[n.length - 1]]];
      };
      const lo = k.querySelector(".pf-k-lo");
      const hi = k.querySelector(".pf-k-hi");
      const up = k.classList.contains("half-lo"); // the low half is closed: it turns up
      const open = up ? hi : lo;
      const closed = up ? lo : hi;
      return {
        name: k.querySelector(".pf-k-name").textContent,
        up,
        toward: PALETTE[k.dataset.index][up ? "high" : "low"],
        title: k.title,
        openCls: open.getAttribute("class"),
        closedCls: closed.getAttribute("class"),
        openEnds: ends(open),
        openDash: getComputedStyle(open).strokeDasharray,
        openWidth: parseFloat(getComputedStyle(open).strokeWidth),
        closedDash: getComputedStyle(closed).strokeDasharray,
        closedWidth: parseFloat(getComputedStyle(closed).strokeWidth),
        stop: getComputedStyle(k.querySelector(".pf-k-stop")).display,
        dot: k.querySelector(".pf-k-where title")?.textContent || "",
        valuetext: k.getAttribute("aria-valuetext"),
      };
    });
  });
  expect(halves.length, "Glass Pad has a half-closed control").toBeGreaterThan(0);
  for (const h of halves) {
    // The open half runs from 12 o'clock (0, -44) toward the side it turns.
    expect(h.openCls, h.name).toContain("open");
    expect(h.closedCls, h.name).toContain("closed");
    const xs = h.openEnds.map(([x]) => x);
    if (h.up) expect(Math.min(...xs), `${h.name}: open ring on the right`).toBeGreaterThan(-0.5);
    else expect(Math.max(...xs), `${h.name}: open ring on the left`).toBeLessThan(0.5);
    expect(h.openEnds.some(([x, y]) => Math.abs(x) < 0.5 && y < -40), `${h.name}: open half starts at the stop`).toBe(true);
    // Solid and wide on the open side, a dotted hairline on the closed one.
    expect(h.openDash, h.name).toBe("none");
    expect(h.closedDash, h.name).not.toBe("none");
    expect(h.openWidth).toBeGreaterThan(h.closedWidth);
    expect(h.stop, `${h.name}: a stop at 12 o'clock`).not.toBe("none");
    // Its tooltip says what the player can do, the open end's.
    expect(h.title, h.name).toContain(` It only turns toward ${h.toward} on this patch.`);
    expect(h.dot, `${h.name}: the amber dot says what it is`).toMatch(/where this sound measures on/);
    expect(h.valuetext).toBe("center");
  }

  // Driven into its stop, the pointer bumps (and the dial stays at centre).
  const half = page.locator(".pf-knob.half-lo, .pf-knob.half-hi").first();
  const up = halves[0].up;
  await page.evaluate(() => {
    window.__bumps = 0;
    const k = document.querySelector(".pf-knob.half-lo, .pf-knob.half-hi");
    new MutationObserver(() => {
      if (/\bbump-(lo|hi)\b/.test(k.className)) window.__bumps += 1;
    }).observe(k, { attributes: true, attributeFilter: ["class"] });
  });
  await drag(page, half, up ? 90 : -90);
  expect(await half.getAttribute("aria-valuenow")).toBe("0.00");
  expect(await page.evaluate(() => window.__bumps), "the stop was felt").toBeGreaterThan(0);
});

test("a control still being listened to does nothing, and never looks or acts like a search control", async ({ page, app }) => {
  await boot(page, app, { shipped: false });
  await app.openOnPerform("Glass Pad", { reach: false });
  // A fresh profile has no wiring cached: the first measurement takes seconds.
  await app.engine((timeout) => expect(page.locator(".pf-said")).toContainText("listening to this sound", { timeout }), { ms: 30_000 });
  expect(await page.locator(".pf-said").textContent()).not.toMatch(/measuring/);
  await app.engine((timeout) => expect(page.locator(".pf-knob.waiting"), "the engine began it").toHaveCount(6, { timeout }), { ms: 30_000 });

  const look = await page.evaluate(() => {
    const ks = [0, 1, 2, 3, 4, 5].map((i) => document.querySelector(`.pf-knob[data-i="${i}"]`));
    const field = document.querySelector(".pf-xy-field");
    return {
      titles: ks.map((k) => k.title.replace(/^.*?: /, "")),
      quiet: ks.every((k) => getComputedStyle(k.querySelector(".pf-k-half")).opacity < 1),
      pending: ks.every((k) => k.classList.contains("pending")),
      search: ks.some((k) => k.classList.contains("search")),
      dead: /\bdead-[xy]\b/.test(field.className),
      struck: [...field.querySelectorAll(".pf-xy-l, .pf-xy-r, .pf-xy-t, .pf-xy-b")].some((e) => getComputedStyle(e).textDecorationLine.includes("line-through")),
      note: field.querySelector(".pf-xy-note").textContent,
    };
  });
  expect(look.titles).toEqual(Array(6).fill("listening to how this sound moves. It turns once that is done."));
  expect(look.quiet, "each ring dimmed").toBe(true);
  expect(look.pending).toBe(true);
  expect(look.search, "no amber search look while listening").toBe(false);
  expect(look.dead, "no dead XY axis while listening").toBe(false);
  expect(look.struck, "no struck-through XY words while listening").toBe(false);
  expect(look.note).toBe("listening to this sound…");

  // Turn Grit hard (a search control on Glass Pad, once measured) and let go.
  const grit = page.locator('.pf-knob[data-i="4"]');
  const before = await app.now();
  await drag(page, grit, -120);
  expect(await page.locator(".pf-said").textContent(), "still listening when it was turned").toContain("listening to this sound");
  await expect(grit).toHaveAttribute("aria-valuenow", "0.00");
  await app.quiet();
  const asked = [...(await app.sent({ type: "perform_graft" }, { after: before })), ...(await app.sent({ type: "perform_offer", bg: false }, { after: before }))];
  expect(asked, "a turn while listening grafts nothing and grows no offer").toEqual([]);
  expect(await page.locator("#toasts").textContent()).not.toMatch(/growing an offer|giving it a/);
});

/** Which controls on the panel say their sound is being measured: in their
 *  look (`waiting`) or their tooltip. */
const listening = (page) => page.locator(".pf-knob[data-index]").evaluateAll((ks) => ks.filter((k) => k.classList.contains("waiting") || /listening/.test(k.title)).map((k) => k.getAttribute("aria-label")));

test("a control says it is listened to only while its sound is being measured, not while that waits for a hand", async ({ page, app }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await boot(page, app);
  await app.openOnPerform("Glass Pad");
  // Another sound opened with MOTION held: it is heard, and its controls, known
  // already, wait for the hand.
  const motion = page.locator('.pf-knob[aria-label="Motion"]');
  const b = await motion.locator("svg").boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.locator(".bank-item", { hasText: "Acid Line" }).first().dispatchEvent("click");
  await expect(page.locator("#live-label")).toHaveText("Acid Line");
  await expect(page.locator(".pf-said")).toContainText("heard: the controls turn after you let go");
  await expect.poll(() => listening(page), "nothing is being measured").toEqual([]);
  await expect(motion).toHaveAttribute("title", "Motion, from still to restless: this sound is heard. It turns after you let go of the controls.");
  // Dragged meanwhile it turns nothing.
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2 - 40, { steps: 3 });
  await expect(motion).not.toHaveAttribute("aria-valuenow", "0.00");
  await expect.poll(() => listening(page), "turned meanwhile").toEqual([]);
  await page.mouse.up();
  await app.reached();

  // A measurement asked for that the engine has not begun: a control placed
  // while another job has it.
  await app.stall({ type: "perform_wire" });
  await more(page, "Arrange your controls");
  await page.locator('.pp-row:not(.on)[data-index="16"] .pp-place').click();
  const bite = page.locator('.pf-knob[data-index="16"]');
  await expect(bite).toHaveClass(/\bpending\b/);
  await expect(page.locator(".pf-said")).toContainText("listening to Bite…");
  await expect(bite).not.toHaveClass(/\bwaiting\b/);
  await expect(page.locator('.pp-row.on[data-index="16"] .pp-wait')).toHaveText("");
});

test("first steps name a control that turns on this patch, and speak alone", async ({ page, app }) => {
  // A newcomer, at PERFORM, where the app opens: the guide pill is the one
  // teaching surface. No other first-run mark speaks over the keybed, at
  // PERFORM or at PATCH, whose own pill asks for the first note.
  await boot(page, app, { seen: false });
  await expect(page.locator("#guide .pf-steps")).toBeVisible();
  await expect(page.locator(".coach")).toHaveCount(0);
  await app.level("patch");
  await expect(page.locator(".coach")).toHaveCount(0);
  await app.openOnPerform("Glass Pad", { reach: false });
  await expect(page.locator("#guide .pf-steps")).toBeVisible();
  await app.reached({ wired: true });
  // The pill shows one step at a time: a note played, step 2 is next.
  await expect(page.locator("#guide .pf-step.now")).toContainText("Play a key");
  await page.keyboard.press("a");
  await expect(page.locator("#guide .pf-step.now")).toContainText(/^Turn /);
  const step2 = (await page.locator("#guide .pf-step.now").textContent()).trim();
  const m = step2.match(/Turn ([A-Z][a-z-]+): drag (up or down|up|down)$/);
  expect(m, step2).not.toBeNull();
  const k = page.locator(".pf-knob", { has: page.locator(".pf-k-name", { hasText: new RegExp(`^${m[1]}$`) }) });
  await expect(k).toHaveCount(1);
  const cls = await k.getAttribute("class");
  expect(cls, `${m[1]} turns on this patch`).not.toMatch(/\b(search|pending|unwired)\b/);
  if (m[2] === "up or down") expect(cls).not.toMatch(/\bhalf-(lo|hi)\b/);
});

test("choosing an XY axis gives the note keys back", async ({ page, app }) => {
  await boot(page, app);
  await app.openOnPerform("Glass Pad", { reach: false });
  await more(page, "XY pad");
  const ysel = page.locator(".pf-xy-head select").nth(1);
  // As a click does: the select has focus when the choice is made.
  await ysel.focus();
  await ysel.selectOption("5");
  expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe("SELECT");
  // `a` plays middle C and lights its key; `s` is a note too, and must not
  // type-ahead the axis to Snap or Space.
  await page.keyboard.down("a");
  await expect(page.locator('.pkey[data-note="60"]')).toHaveClass(/\bdown\b/);
  await page.keyboard.up("a");
  await page.keyboard.press("s");
  expect(await ysel.inputValue()).toBe("5");
});

test("a search control springs back when let go, and says what letting go will do", async ({ page, app }) => {
  await boot(page, app);
  await app.openOnPerform("Glass Pad", { wired: true });
  const grit = page.locator('.pf-knob[data-i="4"]');
  await expect(grit, "Grit is a search control on Glass Pad").toHaveClass(/\bsearch\b/);
  const line = page.locator(".pf-moves-w");
  const notch = grit.locator(".pf-k-notch");

  // A nudge: short of the notch, it asks nothing and springs back.
  let during = "";
  let notchShown = "";
  await drag(page, grit, -25, {
    hold: async () => {
      during = await line.textContent();
      notchShown = await notch.evaluate((e) => getComputedStyle(e).display);
    },
  });
  expect(during).toBe("turn further to ask");
  expect(notchShown).not.toBe("none");
  await expect(grit).toHaveAttribute("aria-valuenow", "0.00");
  // At rest its tooltip says what turning it does, and the line over the dials
  // says nothing; the one over the controls, that turning it asks.
  await expect(grit).toHaveAttribute("title", /^Grit, from smooth to rough: nothing in this patch makes it rough without changing something else\. Turn it and it grows a variant that can\./);
  await expect(line).toHaveText("");
  await expect(page.locator(".pf-said")).toContainText("turn an amber one to ask for it");
  expect(await page.locator("#toasts").textContent()).not.toMatch(/growing an offer/);

  // Past it: the line says what letting go asks for, and letting go asks.
  await drag(page, grit, -90, { hold: async () => { during = await line.textContent(); } });
  expect(during).toBe("let go to ask for rough");
  await expect(grit).toHaveAttribute("aria-valuenow", "0.00");
  // A refusal answering the turn: it takes the lane at once, ahead of the
  // preset's own arrival toasts still queued.
  await expect(page.locator("#toasts")).toContainText("a grittier offer is growing", { timeout: 5_000 });
});

test("after a pass, the next offer comes at Yours", async ({ page, app }) => {
  await boot(page, app);
  await app.openOnPerform("Glass Pad", { wired: true });
  const OFFER_MS = await app.offerBudget({ waits: 1 });
  await page.locator("[data-pad]", { hasText: "Offer" }).click();
  await page.waitForSelector(".pf-offer.ready", { timeout: OFFER_MS });
  // The switch under the two faces, at Offer.
  await blendOf(page).getByRole("slider").focus();
  await page.keyboard.press("End");
  await expect(saysOf(page)).toHaveText("Offer");
  // N, while B holds one, is a pass: B empties, and the switch goes with it,
  // until the next one lands.
  await page.keyboard.press("n");
  await expect(page.locator(".pf-offer")).toHaveClass(/\bready\b/, { timeout: OFFER_MS });
  await expect(saysOf(page)).toHaveText("Yours");
});

test("a drift is not a new patch: the status never says listening, and its re-check waits in the background", { tag: "@slow" }, async ({ page, app }) => {
  test.setTimeout(100_000); // about 38 to 45 s on CI: a drift behind the shipped wiring's re-check
  await boot(page, app);
  await app.openOnPerform("Glass Pad", { wired: true });
  // A drift waits behind the shipped wiring's background re-check, then
  // walks twelve renders: engine growth, bounded by the budget.
  const DRIFT_MS = await app.offerBudget({ waits: 1 });
  // All that PERFORM says from here on, to a screen reader and on the line.
  await page.evaluate(() => {
    window.__statuses = [];
    for (const s of document.querySelectorAll("#view-perform :is(.pf-said, .pf-moves-w)")) {
      const say = () => window.__statuses.push(s.textContent);
      say();
      new MutationObserver(say).observe(s, { childList: true, characterData: true, subtree: true });
    }
    // Wander says what it is doing in its value's words.
    const w = document.querySelector('.pf-knob[data-i="7"]'), says = () => w.getAttribute("aria-valuetext");
    window.__wander = [says()];
    new MutationObserver(() => window.__wander.push(says())).observe(w, { attributeFilter: ["aria-valuetext"] });
  });
  const from = await app.now();
  // Wander all the way to roam, from the keyboard.
  const wander = page.locator('.pf-knob[data-i="7"]');
  await wander.focus();
  for (let i = 0; i < 20; i++) await page.keyboard.press("ArrowUp");
  await expect(wander).toHaveAttribute("aria-valuetext", /^roam/);
  await page.evaluate(() => document.activeElement?.blur()); // off the dial, hands off
  // A drift arrives and glides.
  await page.waitForFunction(() => window.__wander.some((t) => /gliding/.test(t)), null, { timeout: DRIFT_MS });
  // …and finishes: the glide (3 s at most in roam) lands, and what follows
  // it (the re-check, the status) has its window.
  await expect(wander).not.toHaveAttribute("aria-valuetext", /gliding/);
  await app.quiet();
  const seen = await page.evaluate(() => window.__statuses);
  expect(seen.filter((t) => /listening|measuring/.test(t)), "the dials never went back to waiting").toEqual([]);
  expect(await page.locator("#live-label").textContent(), "the drift did not arrive as a new patch").toBe("Glass Pad");
  const wires = (await app.sent({ type: "perform_wire" }, { after: from })).map((m) => ({ bg: !!m.bg }));
  for (const w of wires) expect(w.bg, "a re-check after a drift is background work").toBe(true);
  // Keep: the sound did not move, so there is nothing to measure in front of
  // the player's next request.
  const k0 = await app.now();
  await wander.focus();
  await page.keyboard.press("Home"); // Wander still
  await page.locator(".pf-moved .pf-keep").click();
  await expect(page.locator("#toasts")).toContainText("Kept: this is home now. Back returns here.", { timeout: 10_000 });
  await app.quiet();
  const afterKeep = await app.sent({ type: "perform_wire", bg: false }, { after: k0 });
  expect(afterKeep, "Keep never re-measures in front of the player").toEqual([]);
});

test("a shipped-wirings fetch that never answers does not hold a patch on listening", async ({ page, app }) => {
  await boot(page, app, { stalled: true });
  const t0 = Date.now();
  await app.openOnPerform("Glass Pad", { wired: true });
  console.log(`Glass Pad wired with the file stalled: ${((Date.now() - t0) / 1000).toFixed(1)} s after its click`);
  const how = await page.evaluate(() => window.__aur.marks().filter((m) => m.name === "perform-wired").map((m) => m.detail && m.detail.how));
  expect(how).toContain("measured");
  expect(await app.sentCount("perform_wire")).toBeGreaterThan(0);
});

// Every toast that enters the lane (the tap keeps them): it shows one at a
// time, and a refusal pre-empts the one showing, so its text alone can miss
// one.
const sawToast = (app, text) => app.toast(text, { timeout: 5_000 });

// What the worker posts for a request it could not run (`engineError`).
const failMeasurement = (app, req, { fatal = false } = {}) =>
  app.inject({ type: "engine_error", request: "perform_wire", id: null, req, message: "RuntimeError: injected for the test", fatal });
// The last measurement asked for, in the background (`bg`) or not.
const lastWire = async (app, bg) => {
  const w = await app.sent({ type: "perform_wire", bg });
  return w.length ? w[w.length - 1].req : null;
};

test("a re-check the engine never answers is let go, and the line over the dials says it couldn't", async ({ page, app }) => {
  // Slowed, so Glass Pad's re-check of its shipped wiring is still out.
  await boot(page, app, { slow: 4 });
  await app.openOnPerform("Glass Pad", { reach: false });
  const line = page.locator("#view-perform .pf-moves-w");
  const checking = page.locator("#view-perform[data-checking]");
  await app.engine((timeout) => expect(checking).toHaveCount(1, { timeout }), { ms: 30_000 });
  const req = await lastWire(app, true);
  expect(req, "the re-check was asked for").not.toBeNull();
  await failMeasurement(app, req);
  await sawToast(app, "The engine couldn’t finish");
  await expect(line).toHaveText("couldn’t re-check this patch", { timeout: 5_000 });
  await expect(checking).toHaveCount(0);
  // The shipped wiring still plays; it just wasn't re-checked.
  await expect(page.locator(".pf-said")).toContainText("controls reach this patch · couldn’t re-check this patch");
});

test("a first measurement a crashed engine never answers is let go: the status stops listening and says it couldn't", async ({ page, app }) => {
  // No shipped wiring: Glass Pad is measured from nothing, slowed so it is
  // still running.
  await boot(page, app, { shipped: false, slow: 4 });
  await app.openOnPerform("Glass Pad", { reach: false });
  const status = page.locator(".pf-said");
  await app.engine((timeout) => expect(status).toContainText("listening to this sound", { timeout }), { ms: 30_000 });
  const req = await lastWire(app, false);
  expect(req, "the measurement was asked for").not.toBeNull();
  // The engine is down (a poisoned engine answers each request so).
  await failMeasurement(app, req, { fatal: true });
  await expect(page.locator("#alarm")).toContainText(/engine crashed/i, { timeout: 5_000 });
  await expect(status).toHaveText("couldn’t measure this patch", { timeout: 5_000 });
  await expect(page.locator("#view-perform .pf-moves-w")).toHaveText("couldn’t measure this patch");
  expect(await page.locator(".pf-knob.waiting").count(), "no control still says listening…").toBe(0);
});

// A preset's tree, as the engine hands one over (the shipped file keeps each
// preset's).
const presetTree = (name) =>
  JSON.parse(fs.readFileSync(path.join(__dirname, "../../apps/web/perform-wirings.json"), "utf8")).presets.find((p) => p.name === name).tree;

test("a measurement asked before the engine has booted is let go: the status stops listening and says it couldn't", async ({ page, app }) => {
  // The engine never boots: its `init` is kept from the worker (the tap's
  // stall), so the worker answers every request as it does while its wasm
  // loads, `not_ready`. No shipped wiring, so the patch is measured.
  await page.route("**/perform-wirings.json*", (r) => r.abort());
  await app.stall("init");
  await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED, query: "?farm=0", wait: false });
  await app.stalled();
  // PERFORM is built with the voices, which need no engine. The app hands it
  // a patch only from the engine's replies; the tap hands it one now, as the
  // engine does (`tree_json`), so PERFORM asks for a measurement too early.
  await expect(page.locator(".pf-knob").first()).toBeAttached();
  await app.inject({ type: "tree_json", json: presetTree("Glass Pad"), makeup: 1 });
  await expect.poll(async () => (await app.sent("perform_wire")).length, { message: "the measurement was asked for" }).toBeGreaterThan(0);
  const [asked] = await app.sent("perform_wire");
  const answer = await app.replyTo(asked, { timeout: 30_000 });
  expect(answer, "the worker's answer names PERFORM's question").toMatchObject({ type: "not_ready", request: "perform_wire", req: asked.req });
  // Let go: it said "listening to this sound…" for good.
  await expect(page.locator(".pf-said")).toHaveText("couldn’t measure this patch");
  await expect(page.locator(".pf-knob.waiting"), "no control still says listening…").toHaveCount(0);
});

// A crashed engine is asked nothing more. Each request sent to it came back
// as another crash, and a spare (or Wander) asked again a second later, for
// as long as the page was open.
test("after the engine crashes, PERFORM asks it nothing more: no spare grows, and an Offer says the engine crashed", async ({ page, app }) => {
  await boot(page, app);
  await app.openOnPerform("Glass Pad", { reach: false });
  const openedAt = await app.now();
  const status = page.locator(".pf-said");
  await app.engine((timeout) => expect(status).toContainText("controls reach", { timeout }), { ms: 30_000 });
  // The crash, during Glass Pad's re-check, and the engine poisoned from then
  // on: every PERFORM request answered as a poisoned worker answers it, with
  // a fatal engine_error, and never run (the tap's `fail`, as `app.fail`
  // sets it). All in one breath in the page, and the moment taken there, so
  // a spare asked in a microtask or a timer after the crash is counted.
  const req = await lastWire(app, true);
  const crashAt = await page.evaluate(
    ([r, types]) => {
      window.__tap.config("fail", { match: { type: types }, message: "the engine is down (RuntimeError: unreachable)", fatal: true, once: false });
      window.__tap.inject({ type: "engine_error", request: "perform_wire", id: null, req: r, message: "RuntimeError: unreachable", fatal: true });
      return performance.now();
    },
    [req, PERFORM_REQUESTS],
  );
  await expect(page.locator("#alarm")).toContainText(/engine crashed/i, { timeout: 5_000 });
  const walks = async () => (await app.sent({ type: ["perform_offer", "perform_drift"] }, { after: crashAt })).length;
  // Hands off for as long as a spare waits before it grows (`growSpare`: six
  // seconds after the patch arrived, three after it played, two of hands
  // off), and a second more for its timer: nothing is asked.
  const quietUntil = Math.max(openedAt + 9_000, crashAt + 3_000);
  await app.quiet(Math.max(0, quietUntil - (await app.now())));
  expect(await walks(), "a spare asked of the crashed engine").toBe(0);
  // Asked for, an offer is not sent either, and the line over the dials says why.
  await page.locator("[data-pad]", { hasText: "Offer" }).click();
  await expect(page.locator("#view-perform .pf-moves-w")).toHaveText("the engine crashed: reload to continue", { timeout: 5_000 });
  expect(await walks(), "an offer sent to the crashed engine").toBe(0);
});

// The first preset whose shipped wiring makes Body a search control, which
// has a module to give (the tone EQ). Read from the file: which presets those
// are moves with the standardizer the file was measured under (a new octave
// prior dealt that pool differently, and Body came to turn Glass Pad).
const bodySearches = () =>
  JSON.parse(fs.readFileSync(path.join(__dirname, "../../apps/web/perform-wirings.json"), "utf8")).presets.find((p) =>
    p.data.wiring.some((c) => c.name === "Body" && c.search),
  ).name;

test("a module the engine fails to add is said to have failed, and no offer grows in its place", async ({ page, app }) => {
  const name = bodySearches();
  await boot(page, app);
  await app.openOnPerform(name, { wired: true });
  const body = page.locator('.pf-knob[data-i="3"]');
  await expect(body, `Body is a search control on ${name}, with a module to give`).toHaveClass(/\bsearch\b/);
  // The next graft throws in the worker instead (a non-fatal engine_error).
  await app.fail("perform_graft", { message: "Error: injected for the test", once: true });
  const turnedAt = await app.now();
  // Past the notch and let go: Body asks for a module to turn.
  await drag(page, body, -90);
  await sawToast(app, "Body: the engine couldn’t add the tone EQ, so nothing changed.");
  expect((await app.sent({ type: "perform_graft" }, { after: turnedAt })).length, "the turn asked for a module").toBeGreaterThan(0);
  expect((await app.toasts()).join("\n")).not.toMatch(/nothing to add here/);
  // An offer in its place was asked for in the same breath as its toast.
  expect((await app.sent({ type: "perform_offer" }, { after: turnedAt })).length, "an offer grown in its place").toBe(0);
});

// A walk that traps answers with the crash alone now (worker.js, unit-tested
// in apps/web/tests/worker-perform-replies.test.mjs). A worker from before
// answered the walk first, empty with the error, and the crash second, by
// then about a request no longer pending: it said "try again" under the
// alarm. Both replies are dispatched here, in that order.
test("an offer whose walk crashed the engine says the engine crashed, even answered before the crash", async ({ page, app }) => {
  // Slowed, so the offer is still growing when its replies are dispatched.
  await boot(page, app, { slow: 4 });
  await app.openOnPerform("Glass Pad", { wired: true });
  await page.locator("[data-pad]", { hasText: "Offer" }).click();
  // The offer growing for B: this press's, or a spare it claimed.
  const offers = await app.sent({ type: "perform_offer" });
  const req = offers.length ? offers[offers.length - 1].req : null;
  expect(req, "an offer is growing").not.toBeNull();
  // Both replies in one breath, in the old worker's order (the tap's own
  // inject, in the page).
  await page.evaluate((r) => {
    window.__tap.inject({ type: "perform_offered", req: r, offer: null, error: "RuntimeError: unreachable" });
    window.__tap.inject({ type: "engine_error", request: "perform_offer", id: null, req: r, message: "RuntimeError: unreachable", fatal: true });
  }, req);
  await expect(page.locator("#alarm")).toContainText(/engine crashed/i, { timeout: 5_000 });
  await expect(page.locator("#view-perform .pf-moves-w")).toHaveText("the engine crashed: reload to continue", { timeout: 5_000 });
});
