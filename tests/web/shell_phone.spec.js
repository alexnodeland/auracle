// A phone, a tablet and a narrow window get the instrument (#134, Plan-008
// §7, Plan-005 task 8). Under 1000 px the app used to show a notice asking
// for a wider window, and on a phone a gate that never started the engine;
// both are gone, and each size has a layout of its own.
//
// What this claims:
//
// - A phone held upright (390 × 844, and a small one, 360 × 640) boots, with
//   no gate and no notice. The levels are the bar along the bottom (PERFORM,
//   PATCH, TASTE, LEARNING, then EVOLVE and KEYS), each stop's name printed
//   whole under its icon, and a tap on one goes there.
//   At every level nothing scrolls the page sideways, the level itself
//   scrolls no wider than the screen, the menu bar cuts nothing, and each of
//   LEARNING's panels holds what it draws (its map ran over the two under it).
// - The bank is a sheet there: BANK opens it (from the keyboard, the focus
//   goes into its list), and the scrim, Esc and a sound chosen in it put it
//   away, the sound chosen being the one in hand. Esc takes the sheet before
//   what is behind it (PERFORM's XY pad stays up). ⌘K's "What are the three
//   banks?" opens the sheet under its walkthrough.
// - The keys are a drawer over the bar: KEYS opens it, one octave across
//   the screen with each white key a finger wide (44 px), and KEYS closes
//   it. ⌘K's keybed settings open it under KEYS ⋯.
// - BANK and KEYS show what they open by the next frame (budgets, 100 ms).
// - A tapped module in PATCH opens its sheet, and the tap presses nothing in
//   the sheet it opened (its own click landed on the sheet once, and pressed
//   whatever was under the finger: REMOVE MODULE, a MODE).
// - Every field a finger types in is 16 px (402 × 725), so that Safari does
//   not zoom the page into it.
// - A tablet held upright (900 × 1180) gets the whole instrument with its
//   keys bar and the cross at the stage's edge, and the bank a sheet from the
//   left behind BANK. It keeps the keybed's letters, which a phone leaves off.
// - On a touch tablet (820 × 1180, 1024 × 1366, 1180 × 820), whose cross
//   has a finger's stops, each level is laid out beside the cross, its edge
//   left of the cross's and nothing that is seen of it under a stop; and
//   each of PERFORM's dials' two ends reads on one line, the palette's
//   longest (steady · throbbing) included (#529). EVOLVE, TASTE and LEARNING
//   print no key on one (820 × 1106), and a keyboard's N, ← and ⌥4 still work
//   there; with a mouse (1440 × 900) they print every one.
// - With the keys up on a small phone on its side, or one with Safari's bars
//   showing (667 × 375, 640 × 360, 874 × 330, 667 × 331, 568 × 320), every
//   stop of the cross is 44 px, between the menu bar and the drawer, over no
//   other and clear of the level, and KEYS there still puts the keys away;
//   and EVOLVE's PLAY and PICK are never under their wells.
// - On a phone on its side the forecast after a pick (*it guessed …*) is whole
//   on the screen with EVOLVE at its top, the receipt up, and its words move
//   neither ANOTHER PAIR nor PICK (667 × 331, 874 × 330, 844 × 390, 568 × 320:
//   it was the foot's third line, under a 330 px tall screen's edge, and a
//   finger on a card picks rather than scrolls).
// - While a generation breeds EVOLVE POOL's bar says every outcome of a walk
//   whole, and it and STOP keep one size (402 × 725, 375 × 547, 320 × 568 and
//   667 × 331). With type a quarter larger EVOLVE's foot stays inside the
//   level at 568 × 320.
// - A phone on its side (844 × 390): KEYS sits under the cross and opens the
//   keys' drawer, and EVOLVE's PICK is on the screen with no scroll (each
//   level is one screen: phone_fits.spec.js).
const { test, expect, goLevel, landed, setKeys, runCommand } = require("./fixtures");
const { rackAtRest, walkRightEdge } = require("./patch_page");
const { generation, BAR_WORDS } = require("./evolve_page");

const PHONE = { hasTouch: true, isMobile: true };
const LEVELS = ["learning", "taste", "perform", "patch", "evolve"];

/** The colour a keybed key's letter is drawn in (`a` plays C4 at rest):
 *  transparent where none is printed. Each C keeps its octave either way. */
const letterInk = (page) => page.locator("#piano .pkey.mapped .hint").first().evaluate((h) => getComputedStyle(h).color);
const CLEAR = "rgba(0, 0, 0, 0)";

/** Press a button the way the keyboard does (a click with no pointer) in the
 *  page's own task, and time it to the next frame: what it opens is drawn by
 *  then. */
const pressToFrame = (page, id) => page.evaluate((id) => new Promise((done) => {
  const t0 = performance.now();
  document.getElementById(id).click();
  requestAnimationFrame(() => done(performance.now() - t0));
}), id);

/** What runs past the screen at the level shown: the page sideways, the
 *  level wider than itself, the menu bar's row (it clips what does not fit),
 *  and a name in the bar along the bottom cut short. Empty when nothing. */
const PAST_THE_EDGE = () => {
  const out = [];
  const doc = document.documentElement;
  if (doc.scrollWidth > window.innerWidth) out.push(`the page scrolls sideways: ${doc.scrollWidth} in ${window.innerWidth}`);
  const view = document.querySelector("section.view.on");
  if (view.scrollWidth > view.clientWidth + 1) out.push(`${view.id} is ${view.scrollWidth} wide in ${view.clientWidth}`);
  const bar = document.querySelector(".menubar");
  if (bar.scrollWidth > bar.clientWidth + 1) out.push(`the menu bar holds ${bar.scrollWidth} in ${bar.clientWidth}`);
  // A panel holds what it draws: LEARNING's map once ran over the two
  // panels under it, its own squeezed to the screen's height.
  for (const panel of view.querySelectorAll(".md-panel")) {
    if (panel.offsetParent && panel.scrollHeight > panel.clientHeight + 1) out.push(`${panel.className} draws ${panel.scrollHeight} in ${panel.clientHeight}`);
  }
  for (const rl of document.querySelectorAll("#rail .rl")) {
    if (rl.offsetParent && rl.scrollWidth > rl.clientWidth + 1) out.push(`"${rl.textContent}" is cut: ${rl.scrollWidth} in ${rl.clientWidth}`);
  }
  return out;
};

for (const [width, height] of [[390, 844], [360, 640]]) {
  test.describe(`a phone held upright, ${width} × ${height}`, () => {
    test.use({ ...PHONE, viewport: { width, height } });

    test(`a phone boots with no gate, the levels are the bar along the bottom, and each level fits ${width} px`, async ({ page, app }) => {
      await app.boot();
      // No gate and no notice: the engine started, and nothing stands over it.
      await expect(page.locator("#handheld, #narrow-gate")).toHaveCount(0);
      const rail = page.locator("#rail");
      const box = await rail.boundingBox();
      expect(box.width, "the bar runs the screen's width").toBe(width);
      expect(box.y + box.height, "the bar sits on the screen's bottom edge").toBe(height);
      // Left to right: PERFORM, PATCH, TASTE, LEARNING, then EVOLVE beside
      // them, then KEYS.
      const order = await page.evaluate(() =>
        [...document.querySelectorAll("#rail .rail-stop, #rail .rail-keys")]
          .map((b) => [b.dataset.level || "keys", b.getBoundingClientRect().left])
          .sort((a, b) => a[1] - b[1])
          .map(([name]) => name));
      expect(order).toEqual(["perform", "patch", "taste", "learning", "evolve", "keys"]);
      for (const level of LEVELS) {
        const stop = page.locator(`.rail-stop[data-level="${level}"]`);
        await expect(stop.locator(".rl")).toBeVisible();
        await goLevel(page, level);
        await expect(page.locator("body")).toHaveAttribute("data-level", level);
        await expect.poll(() => page.evaluate(PAST_THE_EDGE), `what runs past the screen at ${level}`).toEqual([]);
      }
    });
  });
}

test.describe("a phone held upright, the sheet and the drawer", () => {
  test.use({ ...PHONE, viewport: { width: 390, height: 844 } });

  test("the bank is a sheet: BANK opens it, the scrim and Esc put it away, and a sound chosen in it is in hand as it goes", async ({ page, app }) => {
    await app.boot();
    const bank = page.locator("#bank");
    const btn = page.locator("#bank-btn");
    await expect(bank).toBeHidden();
    // From the keyboard: the sheet is up by the next frame, the focus in it.
    app.budget("BANK: the press → the bank's sheet drawn", await pressToFrame(page, "bank-btn"), 100);
    await expect(btn).toHaveAttribute("aria-expanded", "true");
    await expect(bank).toBeVisible();
    await expect(page.locator("#bank-list")).toBeFocused();
    await expect(bank).toBeInViewport({ ratio: 1 });
    await page.locator("#sheet-scrim").click({ position: { x: 20, y: 20 } });
    await expect(bank).toBeHidden();
    await expect(btn).toHaveAttribute("aria-expanded", "false");
    // Esc takes the sheet, not what is behind it: PERFORM's XY pad stays.
    const well = page.locator(".pf-well");
    await page.locator(".pf-xy-btn").click();
    await expect(well).toHaveAttribute("data-mode", "xy");
    await btn.click();
    await expect(bank).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(bank).toBeHidden();
    await expect(well).toHaveAttribute("data-mode", "xy");
    // The bank's walkthrough, asked for from ⌘K, opens the sheet under it.
    await runCommand(page, "What are the three banks?");
    await expect(bank).toBeVisible();
    await expect(page.locator("#bank-tour")).toBeVisible();
    await page.locator("#tour-skip").click();
    await expect(page.locator("#bank-tour")).toBeHidden();
    await page.keyboard.press("Escape");
    await expect(bank).toBeHidden();
    // A sound chosen: a row that is not the one in hand, by its name.
    await btn.click();
    await expect(bank).toBeVisible();
    const row = page.locator("#bank-list .bank-item[data-id]:not(.live)").first();
    const id = await row.getAttribute("data-id");
    await row.locator(".bi-name").click();
    await expect(bank).toBeHidden();
    await app.engine((timeout) => expect(page.locator(`#bank-list .bank-item[data-id="${id}"]`)).toHaveClass(/\blive\b/, { timeout }), { ms: 30_000 });
  });

  // A name of the pool's is renamed by a second tap, and the sheet waits for
  // it. A preset has no name to change: a second tap on one held the sheet up
  // over the sound it had opened, until it was put away by hand.
  test("a preset tapped twice in the bank's sheet opens, and the sheet goes; a pool sound tapped twice is renamed in it", async ({ page, app }) => {
    await app.boot();
    const twice = async (name) => {
      await name.scrollIntoViewIfNeeded();
      const at = await name.evaluate((el) => new Promise((done) => {
        const place = () => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
        const still = (was) => requestAnimationFrame(() => { const now = place(); if (now.y === was.y) done(now); else still(now); });
        still(place());
      }));
      await page.touchscreen.tap(at.x, at.y);
      await page.touchscreen.tap(at.x, at.y);
    };
    const body = page.locator("body");
    await page.locator("#bank-btn").tap();
    await page.locator("#bank-tab-presets").tap();
    await twice(page.locator(".preset-item", { hasText: "Loom" }).locator(".bi-name"));
    await expect(body, "the sheet gone from over the preset it opened").not.toHaveClass(/\bbank-open\b/);
    await app.engine((timeout) => expect(page.locator("#rack-subject")).toContainText("Loom", { timeout }), { ms: 60_000 });

    await page.locator("#bank-btn").tap();
    await page.locator("#bank-tab-pool").tap();
    await expect(page.locator("#bank-list .bank-item[data-id] .bi-name").filter({ hasText: /^\s*Loom\s*$/ }), "one Loom in the pool, opened by both taps").toHaveCount(1);
    await twice(page.locator("#bank-list .bank-item[data-id]:not(.live) .bi-name").first());
    await expect(page.locator("#bank-list input.bi-rename"), "a pool sound's name, being changed").toBeVisible();
    await expect(page.locator("#bank-list input.bi-rename"), "too small, an iPhone zooms the page into it").toHaveCSS("font-size", "16px");
    await expect(body, "the sheet up for the rename").toHaveClass(/\bbank-open\b/);
  });

  test("the keys are a drawer over the bar: KEYS opens one octave across the screen, a finger wide a key, and closes it", async ({ page, app }) => {
    await app.boot();
    const keys = page.locator("#keybar");
    const toggle = page.locator("#keys-toggle");
    await expect(keys).toBeHidden();
    app.budget("KEYS: the press → the keys' drawer drawn", await pressToFrame(page, "keys-toggle"), 100);
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(keys).toBeVisible();
    // The drawer stands over the bar, never under it.
    const k = await keys.boundingBox();
    const r = await page.locator("#rail").boundingBox();
    expect(k.y + k.height).toBeLessThanOrEqual(r.y + 1);
    const whites = page.locator("#piano .pkey");
    await expect(whites).toHaveCount(8);
    // A finger's 44 px, the keybed edge to edge (#518: 42 px at 360 inside
    // the drawer's margins), once a frame has built it for the width it
    // was shown at.
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    const widths = await whites.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width));
    expect(Math.min(...widths), "each white key is a finger wide").toBeGreaterThanOrEqual(44);
    // A phone prints no computer keys on the keybed.
    expect(await letterInk(page), "a key's letter on a phone").toBe(CLEAR);
    await toggle.click();
    await expect(keys).toBeHidden();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    // A keybed setting asked for from ⌘K opens the drawer under KEYS ⋯.
    await runCommand(page, "How much of the keybed to show: fewer octaves, wider keys");
    await expect(keys).toBeVisible();
    await expect(page.locator("#keys-pop")).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
  });

  test("a tapped module opens its sheet, and the tap presses nothing in it", async ({ page, app }) => {
    // Every click that reaches the module sheet (the spec's own observer).
    await page.addInitScript(() => {
      window.__sheetClicks = [];
      document.addEventListener("DOMContentLoaded", () => {
        document.body.addEventListener("click", (e) => {
          if (e.target.closest?.("#module-sheet")) window.__sheetClicks.push(e.target.className || e.target.tagName);
        });
      });
    });
    await app.boot();
    await goLevel(page, "patch");
    // ENV / OUT: every patch has one, in its main chain, at its end, where
    // the well's right edge carries the camera (the fit shows where the
    // patch starts, #519).
    await app.engine((timeout) => rackAtRest(page, { timeout }), { ms: 30_000 });
    await walkRightEdge(app);
    const plate = page.locator('#rack-svg g[data-kind="amp"]:not(.mod-group) .mod-plate');
    await expect(plate).toBeVisible();
    // The plate at rest, across three frames: the camera's fit is a tween.
    await expect.poll(() => plate.evaluate((p) => new Promise((done) => {
      const at = () => JSON.stringify(p.getBoundingClientRect());
      const a = at();
      requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => done(a === at()))));
    })), { timeout: 30_000 }).toBe(true);
    // Bare panel on the plate, clear of its knobs and jacks.
    const at = await plate.evaluate((p) => {
      const b = p.getBoundingClientRect();
      const group = document.querySelector('#rack-svg g.mod-group[data-kind="amp"]');
      const ctrls = [...group.querySelectorAll("[data-addr], [data-stop], .jack, .mod-menu-btn, .mod-lock, .lock-dot")].map((e) => e.getBoundingClientRect());
      let best = null;
      for (let fx = 0.08; fx < 0.95; fx += 0.04) {
        for (let fy = 0.08; fy < 0.95; fy += 0.04) {
          const x = b.left + fx * b.width;
          const y = b.top + fy * b.height;
          if (document.elementFromPoint(x, y) !== p) continue;
          const d = Math.min(...ctrls.map((r) => Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom))));
          if (!best || d > best.d) best = { x, y, d };
        }
      }
      return best;
    });
    await page.touchscreen.tap(at.x, at.y);
    await expect(page.locator("#module-sheet")).toHaveClass(/\bon\b/);
    await app.quiet();
    expect(await page.evaluate(() => window.__sheetClicks), "clicks the tap sent into the sheet").toEqual([]);
    // Nothing was edited: the edit bar stays away.
    await expect(page.locator("#pt-editbar")).toBeHidden();
  });
});

test.describe("a tablet held upright, 900 × 1180", () => {
  test.use({ ...PHONE, viewport: { width: 900, height: 1180 } });

  test("a tablet gets the whole instrument: the keys bar, the cross at the stage's edge, and the bank a sheet from the left", async ({ page, app }) => {
    await app.boot();
    await expect(page.locator("#keybar")).toBeVisible();
    // A tablet keeps the keybed's letters: it may have a keyboard.
    expect(await letterInk(page), "a key's letter on a tablet").not.toBe(CLEAR);
    await expect(page.locator("#keys-toggle")).toBeHidden();
    await expect(page.locator(".rail-stop .rl").first()).toBeHidden();
    const bank = page.locator("#bank");
    await expect(bank).toBeHidden();
    await page.locator("#bank-btn").click();
    await expect(bank).toBeVisible();
    // Where it comes to rest (it slides in): at the left edge, less than half
    // the screen wide.
    await expect.poll(async () => (await bank.boundingBox()).x, "the sheet at the left edge").toBe(0);
    expect((await bank.boundingBox()).width).toBeLessThan(900 / 2);
    await expect.poll(() => page.evaluate(PAST_THE_EDGE)).toEqual([]);
  });
});

// Safari on an iPhone or an iPad zooms the page into a field whose text is
// under 16 px as it is tapped, and leaves it zoomed (#656: a style's name).
// What is held is the size: no engine here zooms a page as Safari's does.
test.describe("a phone, 402 × 725", () => {
  test.use({ ...PHONE, viewport: { width: 402, height: 725 } });

  test("every field a finger types in is 16 px, a style's name, the catalog's search and the tempo among them", async ({ page, app }) => {
    await app.boot({ warmed: false });
    await app.warmStart();
    await goLevel(page, "learning");
    await expect(page.locator(".md-chip-name").first()).toBeAttached();
    const fields = await page.evaluate(() => [...document.querySelectorAll("textarea:not([readonly]), input:not([readonly]):not([type=range]):not([type=checkbox]):not([type=radio]):not([type=file]):not([type=hidden])")]
      .map((e) => ({ field: e.id || e.className, px: parseFloat(getComputedStyle(e).fontSize) })));
    expect(fields.map((f) => f.field)).toEqual(expect.arrayContaining(["md-chip-name", "nb-q", "bpm"]));
    expect(fields.filter((f) => f.px < 16)).toEqual([]);
  });
});

/** Where a level's content runs under the cross: each stop of it and each
 *  thing in the level shown (a control, a heading, a dial's words, a card or
 *  a panel) whose boxes meet, and how the level's right edge stands to the
 *  cross's left one. A thing's box is what is seen of it: a patch wider than
 *  its frame runs on past the frame's edge, which clips it, and a ▶ out
 *  there is under nothing. */
const UNDER_THE_CROSS = () => {
  const rail = document.getElementById("rail").getBoundingClientRect();
  const view = document.querySelector("section.view.on");
  const stops = [...document.querySelectorAll("#rail .rail-stop, #rail .rail-keys")].filter((s) => s.getClientRects().length).map((s) => [s.dataset.level || "keys", s.getBoundingClientRect()]);
  const under = [];
  const seen = (el) => {
    let { left, top, right, bottom } = el.getBoundingClientRect();
    for (let p = el.parentElement; p && view.contains(p); p = p.parentElement) {
      if (getComputedStyle(p).overflow === "visible") continue;
      const c = p.getBoundingClientRect();
      left = Math.max(left, c.left);
      top = Math.max(top, c.top);
      right = Math.min(right, c.right);
      bottom = Math.min(bottom, c.bottom);
    }
    return { left, top, right, bottom };
  };
  for (const el of view.querySelectorAll("button, h1, h2, .pf-knob, .pf-k-ends, .duel-card, .md-panel, .ts-well")) {
    const b = seen(el);
    if (b.right <= b.left || b.bottom <= b.top) continue;
    for (const [level, s] of stops) {
      if (b.left < s.right && b.right > s.left && b.top < s.bottom && b.bottom > s.top) under.push(`${el.id || el.className} under ${level}'s stop`);
    }
  }
  return { clear: view.getBoundingClientRect().right <= rail.left, under };
};

/** How many lines each of PERFORM's dials' two ends take ("dark · bright"),
 *  and how many the palette's longest (steady · throbbing, THROB's) would
 *  take in the same dial: written into a copy of its ends, measured, and
 *  taken out. */
const ENDS_LINES = () => {
  const lines = (el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
  };
  const ends = [...document.querySelectorAll("#view-perform .pf-deck .pf-k-ends")].filter((e) => e.offsetParent);
  const out = Object.fromEntries(ends.map((e) => [e.textContent, lines(e)]));
  const copy = ends[0].cloneNode(false);
  copy.textContent = "steady · throbbing";
  ends[0].after(copy);
  out[copy.textContent] = lines(copy);
  copy.remove();
  return out;
};

test.describe("a touch tablet in Safari, 820 × 1106", () => {
  test.use({ ...PHONE, viewport: { width: 820, height: 1106 } });

  test("EVOLVE, TASTE and LEARNING print no key on a touch tablet", async ({ page, app }) => {
    await app.boot();
    await goLevel(page, "evolve");
    await landed(page);
    // EVOLVE's small map said ⌥4 among its sounds, and its buttons 1, ←, 2,
    // → and N, with no keyboard to press them on.
    await expect(page.locator("#ev-map .ev-map-cap")).toBeVisible();
    const kbd = page.locator(":is(#view-evolve, #view-taste, #view-learning) kbd");
    expect(await kbd.count(), "the keys the levels print with a mouse").toBeGreaterThanOrEqual(7);
    expect(await kbd.evaluateAll((els) => els.filter((e) => getComputedStyle(e).display !== "none").map((e) => e.textContent))).toEqual([]);
    // A keyboard connected to it works them all the same: N deals another
    // pair, ← picks A, ⌥4 goes to TASTE.
    const choose = page.locator("#choose-a");
    await app.engine((timeout) => expect(choose).toBeEnabled({ timeout }), { ms: 30_000 });
    const pair = async () => (await page.locator("#name-a, #name-b").allTextContents()).join(" or ");
    const dealt = await pair();
    await page.keyboard.press("n");
    await app.engine((timeout) => expect.poll(pair, { timeout }).not.toBe(dealt), { ms: 30_000 });
    await app.engine((timeout) => expect(choose).toBeEnabled({ timeout }), { ms: 30_000 });
    await page.keyboard.press("ArrowLeft");
    await expect(page.locator("#toasts .toast:not(.out)", { hasText: /^Picked .+ over .+/ })).toBeVisible();
    await page.keyboard.press("Alt+4");
    await expect(page.locator('.rail-stop[data-level="taste"]')).toHaveAttribute("aria-current", "location");
  });
});

test.describe("a window with a mouse, 1440 × 900", () => {
  // Said in full: the WebKit project's own page is a phone's.
  test.use({ viewport: { width: 1440, height: 900 }, hasTouch: false, isMobile: false });

  test("with a mouse EVOLVE, TASTE and LEARNING print their keys", async ({ page, app }) => {
    await app.boot();
    const kbd = page.locator(":is(#view-evolve, #view-taste, #view-learning) kbd");
    expect(await kbd.evaluateAll((els) => els.filter((e) => getComputedStyle(e).display === "none").map((e) => e.textContent)), "keys left off").toEqual([]);
    await expect(page.locator("#view-evolve kbd")).toHaveText([/4$/, "1", "←", "2", "→", "N"]);
  });
});

for (const [width, height] of [[820, 1180], [1024, 1366], [1180, 820]]) {
  test.describe(`a touch tablet, ${width} × ${height}`, () => {
    test.use({ ...PHONE, viewport: { width, height } });

    test(`at ${width} × ${height} each level is laid out beside the cross, never under it, and each dial's two ends read on one line`, async ({ page, app }) => {
      await app.boot();
      // The cross's stops are a finger's size here (44 px, EVOLVE's beside
      // PERFORM's), and it stands 100 px in from the stage's edge: the
      // levels kept a mouse's 76 px for it, and EVOLVE's stop stood over
      // SPACE's dial and EVOLVE's B card (#529).
      for (const level of LEVELS) {
        await goLevel(page, level);
        await expect.poll(() => page.evaluate(UNDER_THE_CROSS), `${level} beside the cross`).toEqual({ clear: true, under: [] });
      }
      // The dials' ends, each on one line, and the palette's longest too:
      // at 820 px still · restless wrapped to "still ·" and "restless".
      await goLevel(page, "perform");
      await expect(page.locator("#view-perform .pf-deck .pf-k-ends").first()).toBeVisible();
      const ends = await page.evaluate(ENDS_LINES);
      expect(Object.keys(ends).length, "the six dials and the longest").toBeGreaterThanOrEqual(7);
      expect(Object.entries(ends).filter(([, n]) => n !== 1), "ends on more than one line").toEqual([]);
    });
  });
}

// With the keys up a short screen has less height than the cross's stops
// and the lines between them: its top stop stood over the menu bar's search
// button (13 of its 44 px at 640 × 360) and KEYS over the drawer. At 874 × 330
// and 667 × 331 (an iPhone's in Safari, its bars showing) and 568 × 320 it has
// less than the five stops alone, and KEYS stands beside PATCH.
for (const [width, height] of [[667, 375], [640, 360], [874, 330], [667, 331], [568, 320]]) {
  test.describe(`a small phone on its side, ${width} × ${height}`, () => {
    test.use({ ...PHONE, viewport: { width, height } });

    test(`with the keys up at ${width} × ${height} the cross stands between the menu bar and the drawer, each stop a finger's size`, async ({ page, app }) => {
      await app.boot();
      await page.locator("#keys-toggle").tap();
      await expect(page.locator("#keybar")).toBeVisible();
      await landed(page);
      const at = await page.evaluate(() => {
        const box = (el) => el.getBoundingClientRect();
        const stops = [...document.querySelectorAll("#rail .rail-stop, #rail .rail-keys")].map((el) => ({ name: el.dataset.level || "keys", ...box(el).toJSON() }));
        return { bar: box(document.querySelector(".menubar")).bottom, drawer: box(document.getElementById("keybar")).top, stops };
      });
      for (const s of at.stops) {
        expect(s.top, `${s.name}, under the menu bar`).toBeGreaterThanOrEqual(at.bar - 0.5);
        expect(s.bottom, `${s.name}, over the drawer`).toBeLessThanOrEqual(at.drawer + 0.5);
        expect(Math.min(s.width, s.height), `${s.name}, a finger's size`).toBeGreaterThanOrEqual(44);
      }
      const over = at.stops.flatMap((a, i) => at.stops.slice(i + 1)
        .filter((b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5)
        .map((b) => `${a.name} over ${b.name}`));
      expect(over, "one stop over another").toEqual([]);
      // Nothing of a level is under a stop, KEYS included, wherever it
      // stands, and KEYS there still puts the keys away.
      for (const level of LEVELS) {
        await goLevel(page, level);
        await landed(page);
        await expect.poll(async () => (await page.evaluate(UNDER_THE_CROSS)).under, `${level}, under the cross`).toEqual([]);
      }
      await page.locator("#keys-toggle").tap();
      await expect(page.locator("#keybar")).toBeHidden();
    });
  });
}

/** What stands over EVOLVE's PLAY and PICK, each scrolled to and read at its
 *  top, its middle and its foot, and whether a finger can scroll to what
 *  the level holds past the screen. Empty when nothing does. */
const OVER_THE_PAIR = () => {
  const out = [];
  for (const id of ["play-a", "choose-a", "play-b", "choose-b"]) {
    const el = document.getElementById(id);
    el.scrollIntoView({ block: "nearest" });
    const b = el.getBoundingClientRect();
    for (const y of [b.top + 3, (b.top + b.bottom) / 2, b.bottom - 3]) {
      const at = document.elementFromPoint((b.left + b.right) / 2, y);
      if (!el.contains(at)) out.push(`${id} is under ${at?.id || at?.className || "nothing"}`);
    }
  }
  const view = document.getElementById("view-evolve");
  const past = view.scrollHeight - view.clientHeight;
  if (past > 1 && !["auto", "scroll"].includes(getComputedStyle(view).overflowY)) out.push(`the level holds ${past} px more than it shows, and a finger can't scroll it`);
  view.scrollTop = 0;
  return out;
};

// EVOLVE's cards were squeezed to what the screen had left, and each well ran
// down over its own PLAY and PICK: at 568 × 320 a tap on PICK A pressed
// ↓ PATCH.
for (const [width, height] of [[640, 384], [640, 360], [874, 330], [667, 331], [568, 320]]) {
  test.describe(`EVOLVE on a small phone on its side, ${width} × ${height}`, () => {
    test.use({ ...PHONE, viewport: { width, height } });

    test(`EVOLVE's PLAY and PICK are under their wells, not beneath them, at ${width} × ${height}, the keys up or down`, async ({ page, app }) => {
      await app.boot();
      await goLevel(page, "evolve");
      await landed(page);
      await app.engine((timeout) => expect(page.locator("#choose-a")).toBeEnabled({ timeout }), { ms: 30_000 });
      for (const keys of ["down", "up"]) {
        await setKeys(page, keys);
        expect(await page.evaluate(OVER_THE_PAIR), `what stands over them, the keys ${keys}`).toEqual([]);
      }
    });
  });
}

/** The forecast after a pick, as a player sees it with EVOLVE at its top:
 *  what of it the screen or a pane round it cuts, and what stands over its
 *  middle. Empty when it reads whole. */
const FORECAST_CUT = () => {
  const out = [];
  const el = document.getElementById("duel-pred");
  const r = el.getBoundingClientRect();
  if (document.getElementById("view-evolve").scrollTop) out.push("the level is scrolled");
  if (el.scrollWidth > el.clientWidth + 1) out.push(`its words are ${el.scrollWidth} px wide in ${el.clientWidth}`);
  const panes = [{ name: "the screen", left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight }];
  for (let p = el.parentElement; p; p = p.parentElement) {
    if (getComputedStyle(p).overflowY !== "visible") panes.push({ name: p.id || p.className || p.tagName, ...p.getBoundingClientRect().toJSON() });
  }
  for (const p of panes) if (r.left < p.left - 0.5 || r.right > p.right + 0.5 || r.top < p.top - 0.5 || r.bottom > p.bottom + 0.5) out.push(`${p.name} cuts it: ${Math.round(r.top)} to ${Math.round(r.bottom)} in ${Math.round(p.top)} to ${Math.round(p.bottom)}`);
  const at = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
  if (at !== el) out.push(`${at ? at.id || at.className : "nothing"} stands over it`);
  return out;
};

for (const [width, height] of [[667, 331], [874, 330], [844, 390], [568, 320]]) {
  test.describe(`the forecast on a phone on its side, ${width} × ${height}`, () => {
    test.use({ ...PHONE, viewport: { width, height } });

    test(`at ${width} × ${height} what the model guessed is on the screen after a pick with no scroll, and moves neither ANOTHER PAIR nor PICK`, async ({ page, app }) => {
      await app.boot();
      await app.teach(6);
      const pick = page.locator("#choose-a");
      await app.engine((timeout) => expect(pick).toBeEnabled({ timeout }), { ms: 60_000 });
      await expect(page.locator("#toasts .toast"), "the last receipt gone").toHaveCount(0, { timeout: 30_000 });
      await expect(page.locator("#duel-pred"), "no forecast yet").toHaveText("");
      // Where a player finds the level: at its top.
      await page.locator("#view-evolve").evaluate((el) => { el.scrollTop = 0; });
      const places = () => page.evaluate(() => ["skip-duel", "choose-a", "choose-b", "evolve-btn"].map((id) => {
        const r = document.getElementById(id).getBoundingClientRect();
        return [id, Math.round(r.left), Math.round(r.top)].join(" ");
      }));
      const before = await places();
      await pick.tap();
      await expect(page.locator("#duel-pred")).toHaveText(/^it guessed (this|the other) · \d+% · (a hunch|leaning|fairly sure)$/, { timeout: 15_000 });
      expect(await page.evaluate(FORECAST_CUT)).toEqual([]);
      // The next pair in its place, its slide in (`.deal`) played out.
      await app.engine((timeout) => expect(pick).toBeEnabled({ timeout }), { ms: 30_000 });
      await expect.poll(places, "the controls where they were").toEqual(before);
    });
  });
}

// Upright the bar shares its half of the foot with STOP. At 402 × 725 (an
// iPhone's Safari, its bars showing) its one line was cut off after a word
// (*walk 2 of 10 / rated*), and STOP stood half past the screen's edge.
for (const [width, height] of [[402, 725], [375, 547], [320, 568], [667, 331]]) {
  test.describe(`a phone breeding, ${width} × ${height}`, () => {
    test.use({ ...PHONE, viewport: { width, height } });

    test(`at ${width} × ${height} EVOLVE POOL's bar says each walk whole, and keeps one size beside STOP`, async ({ page, app }) => {
      await app.boot();
      await app.filled();
      await goLevel(page, "evolve");
      await landed(page);
      const facts = await app.facts();
      await app.stall("refine");
      await page.locator("#evolve-btn").tap();
      const bar = await generation(page, app, facts);
      expect(bar.map((b) => b.says)).toEqual(BAR_WORDS);
      expect(bar.filter((b) => b.cut > 0), "what the bar cuts, and by how many px").toEqual([]);
      expect(new Set(bar.map((b) => b.box)).size, `one size: ${bar.map((b) => b.box).join(", ")}`).toBe(1);
      await expect(page.locator("#evolve-stop"), "STOP on the screen").toBeInViewport({ ratio: 1 });
    });
  });
}

// With its type a quarter larger the forecast took its whole line, and *what
// each generation did* ran 48 px past the level's right edge.
test.describe("larger type on the smallest phone on its side, 568 × 320", () => {
  test.use({ ...PHONE, viewport: { width: 568, height: 320 } });

  test("with type a quarter larger, EVOLVE's foot stays inside the level at 568 × 320, the forecast at its longest", async ({ page, app }) => {
    await app.boot();
    await goLevel(page, "evolve");
    await landed(page);
    const past = await page.evaluate(() => {
      const root = document.documentElement;
      for (const size of ["--t-label", "--t-value", "--t-body"]) root.style.setProperty(size, `${1.25 * parseFloat(getComputedStyle(root).getPropertyValue(size))}px`);
      document.getElementById("duel-pred").textContent = "it guessed the other · 100% · fairly sure";
      const view = document.getElementById("view-evolve");
      const right = view.getBoundingClientRect().right - parseFloat(getComputedStyle(view).paddingRight);
      return ["skip-duel", "evolve-btn", "duel-pred", "duel-rule", "lineage-btn"]
        .map((id) => ({ id, by: Math.round(document.getElementById(id).getBoundingClientRect().right - right) }))
        .filter(({ by }) => by > 0);
    });
    expect(past, "what runs past the level's right edge, and by how much").toEqual([]);
  });
});

test.describe("a phone on its side, 844 × 390", () => {
  test.use({ ...PHONE, viewport: { width: 844, height: 390 } });

  test("on its side, KEYS under the cross opens the keys, and EVOLVE's PICK is on the screen", async ({ page, app }) => {
    await app.boot();
    const keys = page.locator("#keybar");
    await expect(keys).toBeHidden();
    await page.locator("#keys-toggle").click();
    await expect(keys).toBeVisible();
    await page.locator("#keys-toggle").click();
    await expect(keys).toBeHidden();
    await goLevel(page, "evolve");
    await landed(page);
    await expect(page.locator("#choose-a")).toBeInViewport({ ratio: 1 });
    await expect(page.locator("#choose-b")).toBeInViewport({ ratio: 1 });
    await expect.poll(() => page.evaluate(PAST_THE_EDGE)).toEqual([]);
  });
});
