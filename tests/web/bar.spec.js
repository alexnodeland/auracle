// The bar (RFC-012, Plan-011 step 2b): the three places, Perform, Evolve and
// Taste, and the switch between a place's two halves, wherever they stand: on
// the line at the top, or in a window held upright under 1000 px wide with the
// places along the foot.
//
// What this claims:
//
// - The places run Perform, Evolve, Taste at every size, and neither they nor
//   the switch move as you go from level to level, EVOLVE, which has no halves
//   yet, among them.
// - A press on one shows where you are by the next frame (a budget, 100 ms).
//   A press that slides off one onto another goes nowhere.
// - The place and the half you are at have a line under their word, not a color
//   alone, and an edge in forced colors.
// - With the places at the foot nothing that takes the keyboard at any level is
//   under them, the keys up or down, wherever the level had to scroll to; and
//   the first-steps pill stands over them.
// - On a phone held upright (402 × 725, 375 × 547) the keys open over the foot:
//   nothing in it moves, one spot opens and closes them, and a finger that
//   strikes a low key and slides down onto a place plays on and goes nowhere.
// - The bank's sheet and stage mode cover the bar, and on a small phone on its
//   side (568 × 320) PATCH's catalog ends over it.
// - A level key pressed with the keyboard on a half that then goes leaves it
//   on the place it leads to.
//
// Where a press leads is shell_levels.spec.js's, the size of each and what a
// finger has of it small_buttons.spec.js's, a second finger's press
// second_finger.spec.js's, and what a job beside them does header.spec.js's.
const { test, expect, goLevel, atLevel, landed, openCatalog, setKeys, stopOf, youAreAt, STOPS, STOP_NAMES } = require("./fixtures");
const { recordNotes, notesPlayed } = require("./keys_page");
const { TOUCH, MOUSE } = require("./screens");

const LEVELS = ["perform", "patch", "evolve", "taste", "learning"];
const SIZES = [
  { width: 402, height: 725, touch: true, foot: true },
  { width: 375, height: 547, touch: true, foot: true },
  { width: 874, height: 330, touch: true },
  { width: 667, height: 331, touch: true },
  { width: 820, height: 1106, touch: true, foot: true },
  { width: 1440, height: 900 },
];

/** The ways the keys can stand, by the window's width: a phone's are put down
 *  and up, a tablet's are always there. */
const PHONES = [["down", (page) => setKeys(page, "down")], ["up", (page) => setKeys(page, "up")]];
const KEYS = { 402: PHONES, 375: PHONES, 820: [["always up", landed]] };

/** Every control of the level shown that takes the keyboard, given it, and
 *  where its middle then is: those that stand under the foot, or over it off
 *  the screen. */
const UNDER_THE_FOOT = () => {
  const foot = document.getElementById("foot").getBoundingClientRect();
  const took = [], under = [];
  for (const e of document.querySelectorAll('.view.on :is(button, a[href], input, select, textarea, [tabindex="0"]), #guide button')) {
    if (!e.checkVisibility({ visibilityProperty: true })) continue;
    e.focus();
    if (document.activeElement !== e) continue;
    const r = e.getBoundingClientRect(), name = e.id || e.getAttribute("aria-label") || e.textContent.trim().slice(0, 24) || String(e.className);
    took.push(name);
    if ((r.top + r.bottom) / 2 > foot.top && (r.top + r.bottom) / 2 < foot.bottom) under.push(`${name}: ${Math.round(r.top)} to ${Math.round(r.bottom)}, the foot from ${Math.round(foot.top)}`);
  }
  return { took: took.length, under };
};

/** Each of what `q` names, by its id or its words, and its box to a pixel. */
const boxesOf = (page, q) => page.locator(q).evaluateAll((all) => all.map((e) => {
  const r = e.getBoundingClientRect();
  return [e.id || e.textContent, ...[r.left, r.top, r.width, r.height].map(Math.round)];
}));

for (const { width, height, touch, foot } of SIZES) {
  test.describe(`${width} × ${height}`, () => {
    test.use({ ...(touch ? TOUCH : MOUSE), viewport: { width, height } });

    test(`at ${width} × ${height} the places run Perform, Evolve, Taste, and stay where they are from level to level with the switch`, async ({ page, app }) => {
      await app.boot();
      const boxes = async () => ({ places: await boxesOf(page, STOP_NAMES), rest: await boxesOf(page, "#depth") });
      const rest = await boxes();
      expect([...rest.places].sort((a, b) => a[1] - b[1]).map(([name]) => name)).toEqual(["Perform", "Evolve", "Taste"]);
      const top = rest.places[0][2];
      expect(foot ? top > height / 2 : top < 60, `the places, ${top} px down`).toBe(true);
      for (const level of LEVELS) {
        await goLevel(page, level);
        expect(await boxes(), level).toEqual(rest);
      }
    });
  });
}

for (const { width, height } of SIZES.filter((s) => s.foot)) {
  test.describe(`the foot, ${width} × ${height}`, () => {
    test.use({ ...TOUCH, viewport: { width, height } });

    test(`at ${width} × ${height} the keyboard is never on a control under the foot, at any level, the keys up or down`, async ({ page, app }) => {
      await app.boot();
      for (const [keys, stand] of KEYS[width]) {
        await stand(page);
        for (const level of LEVELS) {
          await goLevel(page, level);
          const { took, under } = await page.evaluate(UNDER_THE_FOOT);
          expect(took, `controls at ${level}`).toBeGreaterThan(0);
          expect(under, `${level}, under the foot, the keys ${keys}`).toEqual([]);
        }
      }
    });
  });
}

for (const { width, height } of SIZES.slice(0, 2)) {
  test.describe(`the keys, ${width} × ${height}`, () => {
    test.use({ ...TOUCH, viewport: { width, height } });

    test(`at ${width} × ${height} the keys open over the foot and close from one spot, nothing in it moving, and a finger that slides from a key onto a place goes nowhere`, async ({ page, app, browserName }) => {
      await app.boot();
      const foot = () => boxesOf(page, "#foot button");
      const rest = await foot();
      expect(rest.map(([name]) => name)).toEqual(["bank-btn", "Perform", "Evolve", "Taste", "keys-toggle"]);
      await setKeys(page, "up");
      expect(await foot(), "with the keys up").toEqual(rest);
      const keys = await page.locator("#piano").boundingBox(), place = await page.locator(stopOf("evolve")).boundingBox();
      // A place answers a finger over 44 px: what is over it, to the keys.
      const gap = place.y - (44 - place.height) / 2 - (keys.y + keys.height);
      expect(gap, "between the keys and what answers for a place").toBeGreaterThanOrEqual(8);
      expect((await page.evaluate(UNDER_THE_FOOT)).under).toEqual([]);

      // eslint-disable-next-line playwright/no-skipped-test -- a finger of the browser's own is Chromium's (CDP)
      test.skip(browserName !== "chromium", "a finger of the browser's own is Chromium's (CDP)");
      await recordNotes(page);
      const cdp = await page.context().newCDPSession(page);
      const finger = (type, ...at) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at.map(([x, y]) => ({ x, y, id: 1 })) });
      const x = place.x + place.width / 2, low = keys.y + keys.height - 6, on = place.y + place.height / 2;
      await finger("touchStart", [x, low]);
      await expect.poll(() => notesPlayed(page), "the key under it plays").toHaveLength(1);
      await finger("touchMove", [x, (low + on) / 2]);
      await finger("touchMove", [x, on]);
      await finger("touchEnd");
      await app.quiet();
      await atLevel(page, "perform");
      expect(await notesPlayed(page)).toHaveLength(1);
      await setKeys(page, "down");
      expect(await foot(), "with the keys down again").toEqual(rest);
    });
  });
}

test.describe("a phone, 402 × 725", () => {
  test.use({ ...TOUCH, viewport: { width: 402, height: 725 } });

  test("the first-steps pill stands over the foot, and the bank's sheet and stage mode cover it", async ({ page, app }) => {
    await app.boot({ warmed: false });
    await app.warmStart();
    const at = async (q) => page.locator(q).boundingBox();
    await expect(page.locator("#guide")).toBeVisible();
    const pill = await at("#guide"), foot = await at("#foot");
    expect(pill.y + pill.height, "the pill, over the foot").toBeLessThanOrEqual(foot.y);

    // Whose a press on the middle of a place is.
    const over = (level) => page.locator(stopOf(level)).evaluate((b) => {
      const r = b.getBoundingClientRect();
      const top = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
      return b.contains(top) ? "the place's" : "what covers it";
    });
    expect(await over("evolve")).toBe("the place's");
    await page.locator("#bank-btn").tap();
    await expect(page.locator("#bank")).toBeVisible();
    await expect.poll(() => over("evolve"), "under the bank's sheet").toBe("what covers it");
    await page.keyboard.press("Escape");
    await expect.poll(() => over("evolve"), "the sheet put away").toBe("the place's");
    await page.keyboard.press("Shift+F");
    await expect(page.locator(".st-stage")).toBeVisible();
    await expect.poll(() => over("evolve"), "under stage mode").toBe("what covers it");
    await page.keyboard.press("Escape");
    await expect.poll(() => over("evolve"), "stage mode left").toBe("the place's");
  });
});

test.describe("a small phone on its side, 568 × 320", () => {
  test.use({ ...TOUCH, viewport: { width: 568, height: 320 } });

  test("Patch's catalog ends over the foot, its legend with it", async ({ page, app }) => {
    await app.boot();
    await goLevel(page, "patch");
    await openCatalog(page);
    const legend = page.locator(".nodebank .nb-legend"), foot = await page.locator("#foot").boundingBox();
    await expect.poll(async () => {
      await legend.evaluate((e) => e.scrollIntoView({ block: "end" }));
      const b = await legend.boundingBox();
      return b.y + b.height - foot.y;
    }, "the legend's end, from the foot's top").toBeLessThanOrEqual(0);
  });
});

test.describe("a desk, 1440 × 900", () => {
  test.use({ ...MOUSE, viewport: { width: 1440, height: 900 } });

  test("a level key that takes away the half the keyboard is on leaves it on the place, not on the page", async ({ page, app }) => {
    await app.boot();
    for (const [level, key, place] of [["patch", "Alt+Digit2", "evolve"], ["learning", "Alt+Digit1", "perform"]]) {
      await goLevel(page, level);
      await landed(page);
      await page.locator(`#depth .on button[data-level=${level}]`).focus();
      await page.keyboard.press(key);
      await expect(page.locator(`#places [data-place=${place}]`), `${key} from ${level}`).toBeFocused();
    }
  });

  test("a press on a place shows where you are by the next frame, and one that slides off it goes nowhere", async ({ page, app }) => {
    await app.boot();
    for (const level of ["taste", "learning", "evolve", "perform", "patch"]) {
      const ms = await page.evaluate(([stop, here]) => new Promise((done) => {
        const t0 = performance.now();
        document.querySelector(stop).click();
        requestAnimationFrame(() => done(document.querySelector(here) ? performance.now() - t0 : NaN));
      }), [stopOf(level), youAreAt(level)]);
      app.budget(`${level}: the press → its place and half lit`, ms, 100);
      await atLevel(page, level);
      await landed(page);
    }
    await goLevel(page, "perform");
    const middle = async (level) => {
      const b = await page.locator(stopOf(level)).boundingBox();
      return [b.x + b.width / 2, b.y + b.height / 2];
    };
    await page.mouse.move(...(await middle("evolve")));
    await page.mouse.down();
    await page.mouse.move(...(await middle("taste")), { steps: 4 });
    await page.mouse.up();
    await app.quiet();
    await atLevel(page, "perform");
  });

  test("the place and the half you are at have a line under their word, and an edge in forced colors", async ({ page, app, browserName }) => {
    await app.boot();
    await goLevel(page, "patch");
    const looks = () => page.locator(`${STOPS} button, #depth .on button`).evaluateAll((all) => all.map((b) => ({
      name: b.textContent, line: getComputedStyle(b, "::before").content !== "none", edge: getComputedStyle(b).borderTopColor,
    })));
    const lit = ["Perform", "Patch"];
    expect((await looks()).filter((b) => b.line).map((b) => b.name)).toEqual(lit);
    // eslint-disable-next-line playwright/no-skipped-test -- Playwright's WebKit has no forced colors to turn on
    test.skip(browserName === "webkit", "WebKit has no forced colors");
    await page.emulateMedia({ forcedColors: "active" });
    const forced = await looks();
    const edges = (on) => new Set(forced.filter((b) => lit.includes(b.name) === on).map((b) => b.edge));
    expect(edges(true).size, "one edge for what you are at").toBe(1);
    expect([...edges(true)].filter((e) => edges(false).has(e)), "and no other has it").toEqual([]);
  });
});
