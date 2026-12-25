// The levels (Plan-008 PR A, ADR-017) and the bar that goes to them (RFC-012):
// three places, Perform, Evolve and Taste, the switch between a place's two
// halves, and the level keys. The keys bar keeps every control it had.
//
// What this claims:
//
// - The app opens at PERFORM, with no hash and no saved level.
// - A place goes to its first half (PERFORM, EVOLVE, TASTE) from any other
//   place, and pressed where you are to its other half and back (PATCH,
//   LEARNING); EVOLVE, which has none yet, stays. The switch goes to either
//   half. ⌥1, ⌥2 and ⌥3 do what the places do, and ⌥4 and ⌥5 nothing; ⌥← and
//   ⌥→ walk the places; ⌥↑ zooms out and ⌥↓ in, as they did before the bar.
//   The arrows, Home and End on a focused place or half walk its row. After
//   each has landed, exactly one level's section shows, its place alone is
//   `aria-current=location`, its half alone is pressed in the switch,
//   `body[data-level]` names it, and `#where` says the place and the half.
// - A text field keeps ⌥ and an arrow (there it moves by word): ⌥↑ in PATCH's
//   module search and in the tempo field changes no level. A modal dialog
//   (⌘K's list) keeps them too. ⌥ alone is taken (Firefox and Edge on Windows open the
//   window's menu on it).
// - Each place says its own name, and its key in a tooltip (`title`; which
//   keys it prints on each platform is keys_for_the_platform.spec.js's claim)
//   and to a screen reader (`aria-keyshortcuts`); each half says its name, and
//   what it is in a tooltip.
// - Space plays the sound in hand at every level (ADR-016): the output
//   sounds, the header's ▶ lights, and Space again stops it.
// - A reload comes back to the level you were at; a link with a level's hash
//   opens that level, and so does the hash changed in place.
// - KEYS ⋯ reaches every control that left the bar (HOLD, UNI, ARP, SYNC,
//   glide, ⇕ tall, the span, silence, and with ARP the arp's settings), is lit
//   and says so while one plays differently, and folds on Esc; VOL, MIDI and
//   ● REC stay on the bar.
//
// It reads the output level through an analyser on everything the app
// connects to the destination, as space_after_a_click.spec.js does.
const { test, expect, goLevel, stopOf, youAreAt, openKeys, bankTab, openCatalog } = require("./fixtures");

const INIT = `(() => {
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (dest, ...rest) {
    const r = connect.call(this, dest, ...rest);
    if (typeof AudioDestinationNode !== "undefined" && dest instanceof AudioDestinationNode) {
      let a = this.context.__pwTap;
      if (!a) {
        a = this.context.createAnalyser();
        a.fftSize = 2048;
        this.context.__pwTap = a;
        window.__pwTap = a;
      }
      connect.call(this, a);
    }
    return r;
  };
  window.__pwPeakDb = () => {
    const a = window.__pwTap;
    if (!a) return -Infinity;
    const b = new Float32Array(a.fftSize);
    a.getFloatTimeDomainData(b);
    let peak = 0;
    for (const x of b) peak = Math.max(peak, Math.abs(x));
    return peak > 0 ? 20 * Math.log10(peak) : -Infinity;
  };
  // Whether ⌥ alone reached the page's bubble phase already taken.
  window.__pwAlt = [];
  document.addEventListener("keydown", (e) => { if (e.key === "Alt") window.__pwAlt.push(e.defaultPrevented); });
})();`;

/** Seeded, with the warm start and the tours seen (the fixture's
 *  `app.boot`), the output and ⌥ watched. */
async function boot(page, app) {
  await page.addInitScript(INIT);
  await app.boot();
}

/** What `#where` says at each level: the bar's own words. */
const SAID = {
  perform: "Perform, Controls",
  patch: "Perform, Patch",
  evolve: "Evolve",
  taste: "Taste, Map",
  learning: "Taste, Learning",
};
const PLACE = { perform: "perform", patch: "perform", evolve: "evolve", taste: "taste", learning: "taste" };

/** One level on, its place alone current, its half alone pressed, and both
 *  said. A move carries the sound across (shell_zoom.spec.js): both levels
 *  show while it does, and one once it has landed. */
async function expectAt(page, level) {
  await expect(page.locator("body")).toHaveAttribute("data-level", level);
  await expect(page.locator(`#view-${level}`)).toBeVisible();
  await expect(page.locator("section.view.on"), `one level shows at ${level}`).toHaveCount(1);
  await expect(page.locator(youAreAt(level))).toBeVisible();
  const lit = await page.evaluate(() => ({
    places: [...document.querySelectorAll('#places [aria-current="location"]')].map((b) => b.dataset.place),
    halves: [...document.querySelectorAll('#depth [aria-pressed="true"]')].map((b) => b.dataset.level),
    shown: [...document.querySelectorAll("#depth button")].filter((b) => b.checkVisibility({ visibilityProperty: true })).map((b) => b.dataset.level),
  }));
  const halves = { perform: ["perform", "patch"], taste: ["taste", "learning"], evolve: [] }[PLACE[level]];
  expect(lit).toEqual({ places: [PLACE[level]], halves: halves.filter((l) => l === level), shown: halves });
  await expect(page.locator("#where")).toHaveText(SAID[level]);
}

test("the places, the switch and the level keys move between the levels, a move is said, and ⌥ alone is taken", async ({ page, app }) => {
  await boot(page, app);
  // At rest is PERFORM.
  await expectAt(page, "perform");
  await expect(page).toHaveURL(/#perform$/);

  // The places: from another, its first half; where you are, its other half.
  const place = async (name, level) => {
    await page.locator("#places").getByRole("button", { name, exact: true }).click();
    await expectAt(page, level);
  };
  await place("Perform", "patch");
  await place("Perform", "perform");
  await place("Evolve", "evolve");
  await place("Evolve", "evolve");
  await place("Taste", "taste");
  await place("Taste", "learning");
  await place("Perform", "perform");
  // The switch goes to either half, and a half you are at stays.
  const half = async (name, level) => {
    await page.locator("#depth").getByRole("button", { name, exact: true }).click();
    await expectAt(page, level);
  };
  await half("Patch", "patch");
  await half("Patch", "patch");
  await half("Controls", "perform");
  await place("Taste", "taste");
  await half("Learning", "learning");
  await half("Map", "taste");

  // ⌥↑ zooms out, ⌥↓ in, and the axis ends.
  const key = async (k, level) => {
    await page.keyboard.press(k);
    await expectAt(page, level);
  };
  await key("Alt+ArrowUp", "learning");
  await key("Alt+ArrowUp", "learning");
  await key("Alt+ArrowDown", "taste");
  await key("Alt+ArrowDown", "perform");
  await key("Alt+ArrowDown", "patch");
  await key("Alt+ArrowDown", "patch");
  // ⌥→ and ⌥← walk the bar, from either half, each to a place's first half,
  // and stop at its ends; a step from EVOLVE is measured from PERFORM.
  await key("Alt+ArrowLeft", "patch");
  await key("Alt+ArrowRight", "evolve");
  await key("Alt+ArrowRight", "taste");
  await key("Alt+ArrowRight", "taste");
  await key("Alt+ArrowLeft", "evolve");
  await key("Alt+ArrowLeft", "perform");
  await key("Alt+ArrowRight", "evolve");
  await key("Alt+ArrowUp", "taste");
  // ⌥1, ⌥2 and ⌥3 are the places', pressed again for the other half; ⌥4 and
  // ⌥5, LEARNING's and TASTE's before the bar, are nobody's.
  for (const [d, level] of [["1", "perform"], ["1", "patch"], ["1", "perform"], ["2", "evolve"], ["2", "evolve"], ["3", "taste"], ["3", "learning"], ["3", "taste"], ["4", "taste"], ["5", "taste"], ["1", "perform"]]) {
    await key(`Alt+Digit${d}`, level);
  }

  // The arrows on a focused place walk the places, and the focus follows; so
  // on a half, in the switch.
  const on = (name) => expect(page.getByRole("button", { name, exact: true }).and(page.locator("#places button, #depth button"))).toBeFocused();
  await page.locator(stopOf("perform")).focus();
  await key("ArrowRight", "evolve");
  await on("Evolve");
  await key("End", "taste");
  await on("Taste");
  await key("Tab", "taste");
  await on("Map");
  await key("ArrowRight", "learning");
  await on("Learning");
  await key("Home", "taste");
  await on("Map");
  await key("Shift+Tab", "taste");
  await key("ArrowLeft", "evolve");
  await key("ArrowLeft", "perform");
  await key("ArrowLeft", "perform");
  await on("Perform");

  // ⌥ alone is taken before the window's menu can have it.
  await page.locator("#view-perform").focus();
  await page.evaluate(() => { window.__pwAlt.length = 0; });
  await page.keyboard.press("Alt");
  expect(await page.evaluate(() => window.__pwAlt)).toEqual([true]);
});

test("each place says its name and its key, and each half its name and what it is", async ({ page, app }) => {
  await boot(page, app);
  const says = (q) => page.locator(q).evaluateAll((all) => all.map((b) => ({ words: b.textContent, tip: b.title, keys: b.getAttribute("aria-keyshortcuts") })));
  // "Taste · ⌥3" on a Mac, "Taste · Alt 3" elsewhere.
  expect(await says("#places button")).toEqual(["Perform", "Evolve", "Taste"].map((name, i) => ({ words: name, tip: expect.stringMatching(new RegExp(`^${name} · (⌥|Alt )${i + 1}$`)), keys: `Alt+${i + 1}` })));
  expect(await says("#depth button")).toEqual([
    ["Controls", "The sound, under your hands"], ["Patch", "What the sound is made of"],
    ["Map", "The sound among all sounds"], ["Learning", "How it learns your taste"],
  ].map(([words, tip]) => ({ words, tip, keys: null })));
});

test("a text field and a modal dialog keep ⌥ and the arrows", async ({ page, app }) => {
  await boot(page, app);
  // PATCH's module search: ⌥↑ and ⌥← move by word there, never a level.
  await goLevel(page, "patch");
  await openCatalog(page);
  const search = page.locator("#nb-q");
  await search.click();
  await search.fill("grit vowel");
  await page.keyboard.press("Alt+ArrowUp");
  await page.keyboard.press("Alt+ArrowLeft");
  await page.keyboard.press("Alt+Digit3");
  await expectAt(page, "patch");
  await expect(search).toBeFocused();
  await expect(search).toHaveValue("grit vowel");
  await page.keyboard.press("Escape");

  // KEYS ⋯'s tempo field, with ARP on.
  await openKeys(page);
  await page.locator("#arp-btn").click();
  await page.locator("#bpm").click();
  await page.keyboard.press("Alt+ArrowUp");
  await expectAt(page, "patch");
  await expect(page.locator("#bpm")).toBeFocused();
  await page.locator("#arp-btn").click();

  // ⌘K's list is modal: the level behind it does not move.
  await page.locator("#view-patch").click({ position: { x: 4, y: 4 } });
  await page.keyboard.press("?");
  await expect(page.locator("#cmdk")).toBeVisible();
  await page.keyboard.press("Alt+ArrowUp");
  await expectAt(page, "patch");
  await page.keyboard.press("Escape");
  await expect(page.locator("#cmdk")).toBeHidden();
  await page.keyboard.press("Alt+ArrowUp");
  await expectAt(page, "perform");
});

test("Space plays the sound in hand at every level, and the header's ▶ says so", async ({ page, app }) => {
  await boot(page, app);
  await bankTab(page, "presets");
  await page.locator(".bank-item", { hasText: "Glass Pad" }).first().click();
  await app.engine((timeout) => expect(page.locator("#live-label")).toHaveText("Glass Pad", { timeout }), { ms: 60_000 });
  await app.engine((timeout) => expect(page.locator("#rack-subject")).toContainText("Glass Pad", { timeout }), { ms: 60_000 });
  const play = page.locator("#inhand-play");
  await expect(play).toBeEnabled();
  // PERFORM last: gone to by its place, it has the keyboard, which the bank's
  // row had from the click (Space there is the row's own).
  for (const level of ["patch", "evolve", "taste", "learning", "perform"]) {
    await goLevel(page, level);
    await page.keyboard.press(" ");
    await app.engine((timeout) => expect.poll(() => page.evaluate(() => window.__pwPeakDb()), { timeout, message: `Space sounds at ${level}` }).toBeGreaterThan(-50), { ms: 30_000 });
    await expect(play).toHaveClass(/\bplaying\b/);
    await page.keyboard.press(" ");
    await expect.poll(() => page.evaluate(() => window.__pwPeakDb()), { timeout: 15_000, message: `Space again stops it at ${level}` }).toBeLessThan(-80);
    await expect(play).not.toHaveClass(/\bplaying\b/);
  }
  // The header's ▶ is Space too.
  await play.click();
  await app.engine((timeout) => expect.poll(() => page.evaluate(() => window.__pwPeakDb()), { timeout }).toBeGreaterThan(-50), { ms: 30_000 });
  await play.click();
  await expect.poll(() => page.evaluate(() => window.__pwPeakDb()), { timeout: 15_000 }).toBeLessThan(-80);
});

test("a reload comes back to the level you were at, and a level's link opens it", async ({ page, app }) => {
  await boot(page, app);
  // A full load of `path`, never a move within the page (`app.visit`).
  const load = (path) => app.visit(path);
  await goLevel(page, "taste");
  await expect(page).toHaveURL(/#taste$/);
  // A fresh visit with no hash: the level saved last time.
  await load("/");
  await expectAt(page, "taste");
  // A link to another level wins over the saved one, on a full load.
  expect(await page.evaluate(() => localStorage.getItem("auracle-view"))).toBe("taste");
  await load("/#learning");
  await expectAt(page, "learning");
  // The hash changed in place moves too.
  await page.evaluate(() => { location.hash = "#evolve"; });
  await expectAt(page, "evolve");
  // A reload keeps the hash's level over a different saved one.
  await page.evaluate(() => localStorage.setItem("auracle-view", "taste"));
  await app.reload();
  await expectAt(page, "evolve");
  // PATCH's old name, saved before the levels, still opens PATCH.
  await page.evaluate(() => localStorage.setItem("auracle-view", "play"));
  await load("/");
  await expectAt(page, "patch");
  // The wordmark goes to PERFORM without a new history entry.
  const entries = await page.evaluate(() => history.length);
  await page.locator(".brand").click();
  await expectAt(page, "perform");
  expect(await page.evaluate(() => history.length), "the wordmark's move replaces the address").toBe(entries);
});

test("stage mode, which is modal, keeps the level keys", async ({ page, app }) => {
  await boot(page, app);
  await bankTab(page, "presets");
  await page.locator(".bank-item", { hasText: "Glass Pad" }).first().click();
  await app.engine((timeout) => expect(page.locator(".pf-name")).toHaveText("Glass Pad", { timeout }), { ms: 60_000 });
  await page.locator("#view-perform").click({ position: { x: 4, y: 4 } });
  await page.keyboard.press("Shift+F");
  await expect(page.locator(".st-stage")).toBeVisible();
  await page.keyboard.press("Alt+ArrowDown");
  await page.keyboard.press("Alt+Digit2");
  await expectAt(page, "perform");
  await expect(page.locator(".st-stage")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".st-stage")).toHaveCount(0);
  await page.keyboard.press("Alt+ArrowDown");
  await expectAt(page, "patch");
});

test("a note held while ⌥ goes down is let go by its key", async ({ page, app }) => {
  await boot(page, app);
  // On a Mac, ⌥ held turns the A key's keyup into "å": the note is let go by
  // the physical key, or it would sound for good.
  await page.evaluate(() => {
    const send = (type, key) => document.dispatchEvent(new KeyboardEvent(type, { key, code: "KeyA", bubbles: true }));
    send("keydown", "a");
  });
  await expect(page.locator('.pkey[data-note="60"]')).toHaveClass(/\bdown\b/);
  await page.evaluate(() => {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Alt", code: "AltLeft", altKey: true, bubbles: true }));
    document.dispatchEvent(new KeyboardEvent("keyup", { key: "å", code: "KeyA", altKey: true, bubbles: true }));
    document.dispatchEvent(new KeyboardEvent("keyup", { key: "Alt", code: "AltLeft", bubbles: true }));
  });
  await expect(page.locator('.pkey[data-note="60"]')).not.toHaveClass(/\bdown\b/);
});

// Every control a level shows, as it is drawn (clipped by any scrolling or
// clipping box it sits in), against the places and the switch: none may lie
// under one. Held upright under 1000 px wide the places stand at the foot, over
// the stage's end, so this is where a level laid out to the screen's edge would
// lose a control.
const COVERED = `(() => {
  const stops = [...document.querySelectorAll("#places, #depth")].map((s) => s.getBoundingClientRect());
  const sel = "button, a[href], input, select, textarea, [role=slider], [role=button], [data-addr], .pf-knob, .nb-item, .bank-item";
  const out = [];
  for (const el of document.querySelectorAll(sel)) {
    if (el.closest("#places, #depth, .hidden")) continue;
    let r = el.getBoundingClientRect();
    if (!r.width || !r.height || getComputedStyle(el).visibility === "hidden") continue;
    let box = { l: r.left, t: r.top, r: r.right, b: r.bottom };
    for (let p = el.parentElement; p && box; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (cs.overflow === "visible" && cs.overflowX === "visible" && cs.overflowY === "visible") continue;
      const q = p.getBoundingClientRect();
      box = { l: Math.max(box.l, q.left), t: Math.max(box.t, q.top), r: Math.min(box.r, q.right), b: Math.min(box.b, q.bottom) };
      if (box.r - box.l < 1 || box.b - box.t < 1) box = null;
    }
    if (!box) continue;
    for (const s of stops) {
      if (box.l < s.right && box.r > s.left && box.t < s.bottom && box.b > s.top) {
        out.push((el.id ? "#" + el.id : el.className.baseVal ?? el.className) + " " + (el.textContent || "").trim().slice(0, 24));
        break;
      }
    }
  }
  return out;
})()`;

for (const [width, height] of [[820, 1106], [1000, 800], [1080, 800], [1440, 800]]) {
  test(`at ${width} × ${height} the places and the switch cover no control at any level`, async ({ page, app }) => {
    // Opened where the bank is beside the stage, then looked at in this size.
    await boot(page, app);
    await bankTab(page, "presets");
    await page.locator(".bank-item", { hasText: "Glass Pad" }).first().click();
    await app.engine((timeout) => expect(page.locator("#rack-subject")).toContainText("Glass Pad", { timeout }), { ms: 60_000 });
    await page.setViewportSize({ width, height });
    for (const level of ["perform", "patch", "evolve", "taste", "learning"]) {
      await goLevel(page, level);
      await page.mouse.move(10, 400);
      expect(await page.evaluate(COVERED), `controls under the bar at ${level}, ${width} × ${height}`).toEqual([]);
    }
  });
}

test("KEYS ⋯ reaches every control that left the bar, and the bar keeps VOL, MIDI and REC", async ({ page, app }) => {
  await boot(page, app);
  for (const id of ["vol", "midi-ind", "rec-btn", "keys-btn", "oct-down", "oct-label", "oct-up", "live-label"]) {
    await expect(page.locator(`#${id}`), `#${id} is on the bar`).toBeVisible();
  }
  await expect(page.locator("#keys-pop")).toBeHidden();
  await openKeys(page);
  await expect(page.locator("#keys-btn")).toHaveAttribute("aria-expanded", "true");
  for (const id of ["hold-btn", "uni-btn", "arp-btn", "sync-btn", "glide", "bigkeys-btn", "key-span", "panic-btn"]) {
    await expect(page.locator(`#${id}`), `#${id} is in KEYS ⋯`).toBeVisible();
  }
  // The arp's settings, with ARP on; the chip on the bar says what it plays,
  // and KEYS ⋯ is lit and says why.
  await expect(page.locator("#arp-ctl")).toBeHidden();
  await page.locator("#arp-btn").click();
  for (const id of ["arp-mode", "arp-div", "bpm", "arp-oct", "arp-gate", "arp-swing"]) {
    await expect(page.locator(`#${id}`), `#${id} shows with ARP on`).toBeVisible();
  }
  await expect(page.locator("#arp-chip")).toBeVisible();
  await expect(page.locator("#arp-chip")).toHaveText(/^arp 1\/8 · 120$/);
  await expect(page.locator("#keys-btn")).toHaveClass(/\blit\b/);
  await expect(page.locator("#keys-btn")).toHaveAttribute("title", /on now: arp$/);
  // It stays open through the dock's own controls and a note.
  await page.locator("#hold-btn").click();
  await page.locator("#oct-up").click();
  await expect(page.locator("#oct-label")).toHaveText("C5");
  await page.locator("#oct-down").click();
  await page.keyboard.press("a");
  await expect(page.locator("#keys-pop")).toBeVisible();
  await expect(page.locator("#keys-btn")).toHaveAttribute("title", /on now: hold, arp$/);
  // Esc folds it; the chip opens it again.
  await page.keyboard.press("Escape");
  await expect(page.locator("#keys-pop")).toBeHidden();
  await page.locator("#arp-chip").click();
  await expect(page.locator("#keys-pop")).toBeVisible();
  // Off again, and a press outside the dock folds it.
  await page.locator("#arp-btn").click();
  await page.locator("#hold-btn").click();
  await expect(page.locator("#arp-chip")).toBeHidden();
  await expect(page.locator("#keys-btn")).not.toHaveClass(/\blit\b/);
  const find = await page.locator("#cmdk-btn").boundingBox();
  await page.mouse.click(find.x - 40, find.y + find.height / 2);
  await expect(page.locator("#keys-pop")).toBeHidden();
});
