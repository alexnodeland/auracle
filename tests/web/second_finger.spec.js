// A button answers a finger while another holds a key (#726).
//
// A browser makes a click of a tap only while that finger is alone on the
// screen, and most of the app is pressed by clicks. With a chord held, the
// other hand's ▲ octave, Pick, ⋯ and the rest got a pointerup and nothing
// else (measured in Chromium, the one browser Playwright can give two real
// touches, over CDP, so these run there only).
//
// What this claims, on a tablet (820 × 1106) and a phone (402 × 725):
//
// - On PERFORM, PATCH and EVOLVE, with a key held, a second finger's tap does
//   what a tap alone does, once; and the held note is heard throughout, read
//   at the page's output every 20 ms, until its own finger lifts. PATCH's
//   menu closes on the next press elsewhere, as it does for one finger.
// - Offer and Take, pads that act as the finger lands, do so too, and the
//   note goes on through both. So do the bar's places and its switch.
// - Two buttons pressed at once both answer, whichever finger lifts first.
// - ▲ octave redraws the keys under the held finger: its note goes on, a
//   wobble of the finger strikes nothing, and off the keys it plays on, as it
//   does with no octave between, until the finger lifts.
// - The header's sheet of the sound in hand opens over the page to a second
//   finger, and takes its stars, while the note goes on until its finger lifts.
// - Nothing is pressed by a finger that slid off, or by one still while the
//   other scrolls; and a long press on EVOLVE's card shows the model view, as
//   it does alone, and does not choose the card.
// - Nor by a finger that rests more than a second on a button while the other
//   hand plays: on a level, nothing changes when it lifts.
// - A pick is for the pair that was up as its press began, on EVOLVE's cards
//   and PATCH's strip: both PICKs at once, a thumb left on one while the other
//   is tapped, a double tap (one finger's, and beside a held key), and a card
//   held swiped up while the keyboard picks are one vote each, and the next
//   pair, which nobody has heard, gets none. (A mouse's and Enter's are
//   evolve_truth.spec.js's.)
// - A tap by itself is still the browser's one click.
//
// Which lift presses, in every other combination, is apps/web/tests/taps.test.mjs's.
const { test, expect, atLevel, stopOf } = require("./fixtures");
const { recordNotes, notesPlayed } = require("./keys_page");
const { votes } = require("./evolve_page");
const { mainOf } = require("./offer_page");

/** The output's level, in dBFS, every 20 ms: [when, level]. */
const LEVELS = `(() => {
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (dest, ...rest) {
    const r = connect.call(this, dest, ...rest);
    if (dest instanceof AudioDestinationNode && !window.__levels) {
      const a = this.context.createAnalyser(), b = new Float32Array((a.fftSize = 2048));
      connect.call(this, a);
      window.__levels = [];
      setInterval(() => {
        a.getFloatTimeDomainData(b);
        window.__levels.push([performance.now(), 10 * Math.log10(b.reduce((s, x) => s + x * x, 0) / b.length + 1e-12)]);
      }, 20);
    }
    return r;
  };
})()`;
// A held note reads -39 to -30 here, and silence -120.
const HEARD = -55;
const SILENT = -90;

const SIZES = [["a tablet", { width: 820, height: 1106 }], ["a phone", { width: 402, height: 725 }]];

/** The app at `level`, its keys on the screen, and real fingers on it. */
async function open(page, app, level, { keys = true } = {}) {
  await page.addInitScript(LEVELS);
  await app.boot();
  await app.level(level);
  const key = page.locator("#piano .pkey").nth(1);
  const drawer = page.locator("#keys-toggle");
  await expect(key.or(drawer).first()).toBeAttached();
  if (keys) {
    await page.evaluate(() => document.querySelector("#piano .pkey")?.checkVisibility() || document.getElementById("keys-toggle").click());
    await expect(key).toBeInViewport({ ratio: 1 });
  }
  await recordNotes(page);
  await page.evaluate(() => {
    window.__clicks = [];
    addEventListener("click", (e) => window.__clicks.push(e.isTrusted ? "the browser's" : "ours"), true);
  });
  const cdp = await page.context().newCDPSession(page), on = new Map();
  const send = (type, points) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points });
  // Of all it names, the first a finger on its middle would touch, once the
  // sheet it is in has risen: a press where it was on the way up misses it.
  const middle = async (what, down = 0.5) => {
    const find = () => what.evaluateAll((all, down) => all.map((el) => {
      const r = el.getBoundingClientRect(), at = { x: r.x + r.width / 2, y: r.y + r.height * down };
      return !el.closest("dialog")?.getAnimations().length && el.contains(document.elementFromPoint(at.x, at.y)) && at;
    }).find(Boolean), down);
    await expect.poll(find, `${what} is in reach`).toBeTruthy();
    return find();
  };
  const finger = {
    async down(id, what, at) { on.set(id, { ...(await middle(what, at)), id }); await send("touchStart", [...on.values()]); },
    async move(id, dx, dy) { const p = on.get(id); on.set(id, { ...p, x: p.x + dx, y: p.y + dy }); await send("touchMove", [...on.values()]); },
    async up(id) { const p = on.get(id); on.delete(id); await send("touchEnd", on.size ? [p] : []); },
    /** Every finger at once. */
    async allUp() { on.clear(); await send("touchEnd", []); },
    // All sent at once: a page slow to answer can't make it a long press, nor
    // a double tap two taps.
    async tap(id, what, times = 1) {
      const p = { ...(await middle(what)), id }, held = [...on.values()];
      const one = () => [send("touchStart", [...held, p]), send("touchEnd", held.length ? [p] : [])];
      await Promise.all(Array.from({ length: times }, one).flat());
    },
  };
  const mark = () => page.evaluate(() => { window.__since = performance.now(); });
  return {
    finger, key,
    /** Hold the second key along, and wait until it is heard. */
    async hold() {
      await finger.down(1, key, 0.85);
      await expect.poll(() => page.evaluate(() => window.__levels.slice(-10).reduce((m, [, db]) => Math.min(m, db), 0))).toBeGreaterThan(HEARD);
      await mark();
    },
    mark,
    /** The quietest it has been since `mark`, or `hold`, once `ms` have gone by. */
    quietest: async (ms = 400) => {
      await page.waitForFunction((ms) => performance.now() - window.__since > ms, ms);
      return page.evaluate(() => Math.min(...window.__levels.filter(([t]) => t >= window.__since).map(([, db]) => db)));
    },
    silent: () => expect.poll(() => page.evaluate(() => window.__levels.at(-1)[1]), "the note ends with its finger").toBeLessThan(SILENT),
    clicks: () => page.evaluate(() => window.__clicks),
  };
}

for (const [size, viewport] of SIZES) {
  test.describe(`two fingers on ${size}`, () => {
    test.use({ hasTouch: true, isMobile: true, viewport });
    // eslint-disable-next-line playwright/no-skipped-test -- a browser that cannot make the gesture, not a test turned off
    test.skip(({ browserName }) => browserName !== "chromium", "two fingers at once are the browser's own touches (CDP, Chromium)");

    // Each level's own, and what says it answered. (A sheet's own × puts it
    // away, a press more, so that ▲ octave is in reach.)
    const OWN = {
      perform: ["the place's …", (p) => p.locator("#more-btn"), async (p, s) => {
        await expect(p.locator("#more-rows .row")).toHaveCount(5);
        await s.finger.tap(2, p.locator("#more-sheet .btn.close"));
        await expect(p.locator("#more-sheet")).toBeHidden();
      }, 4],
      patch: ["a module's ⋯", (p) => p.locator(".mod-menu-btn"), (p) => expect(p.locator(".ctx-menu")).toBeVisible()],
      evolve: ["the other sound's card", (p) => p.locator("#face-b"), (p) => expect(p.locator("#duel-b")).toHaveClass(/live-sel/)],
    };
    for (const [level, [what, where, answered, presses = 3]] of Object.entries(OWN)) {
      test(`with a key held on ${size}, ▲ octave and ${what} answer a second finger, and the note is heard throughout: ${level}`, async ({ page, app }) => {
        const s = await open(page, app, level);
        await s.hold();
        await s.finger.tap(2, where(page));
        await answered(page, s);
        await s.finger.tap(2, page.locator("#oct-up"));
        await expect(page.locator("#oct-label")).toHaveText("C5");
        expect(await s.quietest()).toBeGreaterThan(HEARD);
        // A menu just opened outlasts a press for 350 ms, one finger's too.
        await s.mark();
        expect(await s.quietest()).toBeGreaterThan(HEARD);
        await s.finger.tap(2, page.locator("#oct-down"));
        await expect(page.locator("#oct-label")).toHaveText("C4");
        await expect(page.locator(".ctx-menu"), "a menu closes on a press elsewhere").toBeHidden();
        await expect.poll(s.clicks).toEqual(Array(presses).fill("ours"));
        await s.finger.up(1);
        await s.silent();
      });
    }

    test(`with a key held on ${size}, Offer grows one and Take it takes it, and the note is heard throughout`, async ({ page, app }) => {
      const s = await open(page, app, "perform"), pad = (name) => page.locator("[data-pad]", { hasText: name });
      await s.hold();
      await s.finger.tap(2, pad("Offer"));
      await app.engine((timeout) => expect(pad("Take it")).toBeEnabled({ timeout }));
      await s.finger.tap(2, await mainOf(page, "Take it"));
      await expect(pad("Take it")).toHaveCount(0);
      expect(await s.quietest(1000)).toBeGreaterThan(HEARD);
      await s.finger.up(1);
      await s.silent();
    });

    test(`with a key held on ${size}, the places and the switch answer a second finger, and the note is heard throughout`, async ({ page, app }) => {
      const s = await open(page, app, "perform");
      await s.hold();
      for (const [press, level] of [["taste", "taste"], ["learning", "learning"], ["evolve", "evolve"], ["perform", "perform"], ["patch", "patch"], ["perform", "perform"]]) {
        await s.finger.tap(2, page.locator(stopOf(press)));
        await atLevel(page, level);
      }
      expect(await s.quietest()).toBeGreaterThan(HEARD);
      await s.finger.up(1);
      await s.silent();
    });

    test(`with a key held on ${size}, the sound's sheet opens to a second finger and takes its stars, and the note ends with its own finger`, async ({ page, app }) => {
      const s = await open(page, app, "perform"), four = page.locator('#sound-stars [data-stars="4"]');
      await s.hold();
      await s.finger.tap(2, page.locator("#sound-btn"));
      await expect(page.locator("#sound-sheet")).toBeVisible();
      await s.finger.tap(2, four);
      await expect(four).toHaveAttribute("aria-pressed", "true");
      expect(await s.quietest(), "the note goes on under the sheet").toBeGreaterThan(HEARD);
      await s.finger.up(1);
      await s.silent();
      await expect(page.locator("#sound-sheet")).toBeVisible();
    });

    test(`two buttons pressed at once on ${size} both answer, and one pressed before a key does too`, async ({ page, app }) => {
      const s = await open(page, app, "perform"), pop = page.locator("#keys-pop"), oct = page.locator("#oct-label");
      await s.finger.down(1, page.locator("#oct-up"));
      await s.finger.down(2, page.locator("#keys-btn"));
      await s.finger.up(1);
      await expect(oct).toHaveText("C5");
      await s.finger.up(2);
      await expect(pop).toBeVisible();
      await s.finger.down(1, page.locator("#oct-up"));
      await s.finger.down(2, s.key, 0.85);
      await s.finger.up(1);
      await expect(oct).toHaveText("C6");
      await s.finger.up(2);
      await expect.poll(s.clicks).toEqual(["ours", "ours", "ours"]);
    });

    test(`▲ octave under a held key on ${size} leaves it its note through a wobble and off the keys, until the finger lifts`, async ({ page, app }) => {
      const s = await open(page, app, "perform");
      await s.hold();
      const [note] = await notesPlayed(page);
      await s.finger.tap(2, page.locator("#oct-up"));
      await expect(page.locator("#oct-label")).toHaveText("C5");
      for (const dx of [2, -3, 1]) await s.finger.move(1, dx, 1);
      await expect.poll(() => notesPlayed(page)).toEqual([note]);
      // Onto the next key: a slide along the keys still plays them, as redrawn.
      await s.finger.move(1, await s.key.evaluate((k) => k.offsetWidth), 0);
      await expect.poll(() => notesPlayed(page)).toEqual([note, note + 14]);
      await s.finger.tap(2, page.locator("#oct-down"));
      await s.finger.move(1, 0, -300);
      await s.mark();
      expect(await s.quietest()).toBeGreaterThan(HEARD);
      await s.finger.up(1);
      await s.silent();
      await expect(page.locator("#piano .down")).toHaveCount(0);
    });

    test(`nothing on ${size} is pressed by a finger that slid off or rests while the other scrolls`, async ({ page, app }) => {
      const s = await open(page, app, "perform"), up = page.locator("#oct-up"), oct = page.locator("#oct-label");
      await s.hold();
      await s.finger.down(2, up);
      await s.finger.move(2, 0, -60);
      await s.finger.up(2);
      await s.finger.up(1);
      await s.finger.down(1, page.locator("#header"));
      await s.finger.down(2, up);
      for (let i = 0; i < 4; i++) await s.finger.move(1, 0, 8);
      await s.finger.up(2);
      await s.finger.up(1);
      // The next one is pressed, so both of those have had their answer.
      await s.hold();
      await s.finger.tap(2, up);
      await expect(oct).toHaveText("C5");
      await expect.poll(s.clicks).toEqual(["ours"]);
      await s.finger.up(1);
    });

    test(`a long press on a card on ${size} with a key held shows the model view, and lifted chooses nothing`, async ({ page, app }) => {
      const s = await open(page, app, "evolve"), card = page.locator("#face-b"), body = page.locator("body");
      await s.hold();
      await s.finger.down(2, card);
      await expect(body).toHaveClass(/model-view/);
      await s.finger.up(2);
      await expect(body).not.toHaveClass(/model-view/);
      // The next tap chooses it, and is the only click there was.
      await expect(page.locator("#duel-b")).not.toHaveClass(/live-sel/);
      await s.finger.tap(2, card);
      await expect(page.locator("#duel-b")).toHaveClass(/live-sel/);
      await expect.poll(s.clicks).toEqual(["ours"]);
    });

    test(`a finger that rests on a level on ${size} while the other hand plays changes nothing as it lifts`, async ({ page, app }) => {
      const s = await open(page, app, "perform");
      await s.hold();
      await s.finger.down(2, page.locator(stopOf("taste")));
      await s.mark();
      expect(await s.quietest(1100)).toBeGreaterThan(HEARD);
      await s.finger.up(2);
      await s.finger.tap(2, page.locator("#oct-up"));
      await expect(page.locator("#oct-label")).toHaveText("C5");
      await expect.poll(s.clicks).toEqual(["ours"]);
      await expect(page.locator("#view-perform")).toBeVisible();
    });

    for (const [where, level, pick] of [["EVOLVE's cards", "evolve", "#choose"], ["PATCH's strip", "patch", "#pd-pick"]]) {
      test(`both PICKs at once, a thumb left on one, and a double tap are one vote each on ${size}, for the pair that was up: ${where}`, async ({ page, app }) => {
        const s = await open(page, app, level, { keys: false }), A = page.locator(`${pick}-a`), B = page.locator(`${pick}-b`);
        const table = await votes(page, app);
        await page.evaluate(() => { const teach = document.getElementById("pt-teach"); return teach.checkVisibility() && teach.click(); });
        await table.once("both PICKs, lifted together", async () => {
          await s.finger.down(1, A);
          await s.finger.down(2, B);
          await s.finger.allUp();
        });
        await table.once("both PICKs, one after the other", async () => {
          await s.finger.down(1, A);
          await s.finger.down(2, B);
          await s.finger.up(1);
          await s.finger.up(2);
        });
        await table.once("a thumb left on B", async () => {
          await s.finger.down(1, B);
          await s.finger.tap(2, A);
          await s.finger.up(1);
        });
        await table.once("one finger's double tap", () => s.finger.tap(1, A, 2));
        await table.once("a tap", () => s.finger.tap(1, B));
        await expect.poll(table.sent).toHaveLength(5);
      });
    }

    test(`a double tap on PICK beside a held key on ${size}, and a card held up while the keyboard picks, are one vote each`, async ({ page, app }) => {
      const s = await open(page, app, "evolve"), A = page.locator("#choose-a");
      const table = await votes(page, app);
      await s.hold();
      await table.once("a double tap beside a key", () => s.finger.tap(2, A, 2));
      await s.finger.up(1);
      const card = page.locator("#duel-b"), tall = await card.evaluate((c) => c.offsetHeight);
      const swipe = async (meanwhile = () => {}) => {
        await s.finger.down(1, page.locator("#face-b"));
        for (let i = 0; i < 8; i++) await s.finger.move(1, 0, -tall / 20);
        await expect(card).toHaveClass(/swiping/);
        await meanwhile();
        await s.finger.up(1);
      };
      await table.once("a card swiped up", () => swipe());
      await expect(card).not.toHaveClass(/swiping/);
      await table.once("a card held up while the keyboard picks", () => swipe(() => page.keyboard.press("ArrowLeft")));
      await table.once("a tap", () => s.finger.tap(1, A));
      await expect.poll(table.sent).toHaveLength(4);
    });

    test(`a tap by itself on ${size} is still the browser's one click`, async ({ page, app }) => {
      const s = await open(page, app, "perform");
      await s.finger.tap(1, page.locator("#oct-up"));
      await expect(page.locator("#oct-label")).toHaveText("C5");
      await s.finger.tap(1, page.locator("#oct-up"));
      await expect(page.locator("#oct-label")).toHaveText("C6");
      await expect.poll(s.clicks).toEqual(["the browser's", "the browser's"]);
    });
  });
}

// A phone held upright has no such button: there the model view is a row of ….
test.describe("MODEL held on a tablet", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: SIZES[0][1] });
  // eslint-disable-next-line playwright/no-skipped-test -- a browser that cannot make the gesture, not a test turned off
  test.skip(({ browserName }) => browserName !== "chromium", "two fingers at once are the browser's own touches (CDP, Chromium)");

  test("with MODEL held down on a tablet, a card answers a second finger, and the model view goes with the first", async ({ page, app }) => {
    const s = await open(page, app, "evolve"), body = page.locator("body");
    await s.finger.down(1, page.locator("#model-btn"));
    await expect(body).toHaveClass(/model-view/);
    await s.finger.tap(2, page.locator("#face-b"));
    await expect(page.locator("#duel-b")).toHaveClass(/live-sel/);
    await expect(body).toHaveClass(/model-view/);
    await s.finger.up(1);
    await expect(body).not.toHaveClass(/model-view/);
  });
});
