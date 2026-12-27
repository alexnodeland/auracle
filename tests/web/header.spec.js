// The header: one line over every level (#770, RFC-012), whose controls each do
// their job by mouse, by finger and by key, and stand still whatever the line
// shows.
//
// What this claims, at 1440 × 900, 1280 × 720, 1180 × 746, 820 × 1106,
// 874 × 330, 667 × 331, 402 × 725 and 375 × 547:
//
// - With main.js held back until the first frame is drawn (its fonts in), every
//   control of the header and the bank's three tab words stand where they stand
//   once the boot is over and the pool whole, to half a pixel, and while POOL's
//   "+N" says sounds are on their way; and the browser reports no part of
//   either moved (a PerformanceObserver for `layout-shift`). The platform is
//   set to Windows, so it reads the same on a Mac and on CI's Linux; and a font
//   the page does not preload is kept from it until the boxes are read, with a
//   stand-in half Plex Mono's width until then (`lateFonts`).
// - POOL's "+N" is inside POOL's tab, clear of SAVED's word: shown where the
//   tab has the room, else clipped away, with POOL's tooltip saying it.
// - With a long name in hand, ⚡ evolve from this running (its walk held from
//   the engine, and said stoppable as the worker says it) and then a refit's
//   words in the slot, no control moves, the places and the switch among them,
//   but the end of the sound's name on a phone, where Stop takes its room from
//   it; ▶ and the name's start never do. Nothing overlaps or runs past the window, and
//   no word is cut but the name, with an ellipsis. The Stop is there whole at
//   every size, painted 28 to 36 px, and answers a finger over 44 px; it stops
//   the walk, once. The sound's sheet says the job's words in full, which a
//   phone's slot has no room for, and the lamp is lit.
// - At every width from 1300 px down to 320, in steps of 20, on a touch screen
//   with ⚡ running, nothing runs past the line, over another control or is cut,
//   and the Stop is there.
// - On a phone what runs with no Stop (a generation before its first child and
//   after its Stop is pressed, and ⚡ evolve from this in the engine itself) shows
//   ⚡ in the Stop's place, never an empty box, and as the Stop comes or goes
//   nothing on the line moves, the slot itself included.
// - Every control is painted 28 to 36 px, and to a finger answers over 44, its
//   middle 44 px from the next one's, no area over another's.
//
// And at one size each: Tab goes along the line in the order it is drawn; each
// sheet opens by mouse, finger and key within 100 ms, takes its rows' keys, and
// one Esc closes it alone (not the model view behind it), the keyboard back on
// its button if it came from there and on nothing if a press did; stars and
// Save are the bank row's own, for the sound in hand whatever row the keyboard
// was on; the level's film is a row of … once publish.py has listed it, and
// never in a film's own recording; *Plain controls* turns glass off, and stays
// off; and a job's words stay through a move between levels and a whole
// generation.
//
// What a phone's own glass looks like no spec here can say: Playwright's
// WebKit draws no backdrop blur. A finger beside a held key is
// second_finger.spec.js's, and that a Stop ends a real walk
// evolve_breeds_beside_you.spec.js's.
const fs = require("node:fs");
const path = require("node:path");
const { test, expect, goLevel, modelView, openFind, openMore, openSound, stopUp, runCommand } = require("./fixtures");
const { TOUCH, MOUSE } = require("./screens");

/** Off Apple platforms, where Find's key is Ctrl K: the header at its fullest,
 *  wider than on a Mac. */
const OFF_APPLE = `
  Object.defineProperty(Navigator.prototype, "platform", { configurable: true, get: () => "Win32" });
  Object.defineProperty(Navigator.prototype, "userAgentData", { configurable: true, get: () => ({ platform: "Windows", mobile: false, brands: [] }) });
`;

/** A font the page does not preload comes in once the header's boxes are read
 *  (WATCH), as it can over a network (from this server it can win the race),
 *  and what stands in for Plex Mono until then is half its width, on every
 *  computer: Plex itself at half the size, not this computer's own
 *  monospace, which on a Mac is as wide as Plex and on CI's Linux 0.5 em a
 *  letter to its 0.6. So a text of the header in a late face moves it
 *  anywhere. */
async function lateFonts(page) {
  const html = await (await page.request.get("/")).text();
  const early = [...html.matchAll(/<link rel="preload" href="([^"]+)" as="font"/g)].map((m) => `/${m[1]}`);
  await page.route(/\/fonts\/[^/]+\.woff2$/, async (route) => {
    if (!early.includes(new URL(route.request().url()).pathname)) await page.waitForFunction(() => !!window.__barFirst);
    await route.continue();
  });
  // In the stylesheet, not at Plex's own address: that would use up its preload.
  const plex = fs.readFileSync(path.join(__dirname, "../../apps/web/fonts/plexmono-400.woff2")).toString("base64");
  const half = `@font-face { font-family: "Half Plex"; src: url("data:font/woff2;base64,${plex}") format("woff2"); size-adjust: 50%; }`;
  const sheet = await (await page.request.get("/style.css")).text();
  const standIn = sheet.replace(/(--font-mono: "IBM Plex Mono"),[^;]*;/, '$1, "Half Plex";');
  expect(standIn, "style.css's --font-mono with the stand-in after Plex Mono").not.toBe(sheet);
  await page.route(/\/style\.css(\?.*)?$/, (route) => route.fulfill({ contentType: "text/css", body: `${half}\n${standIn}` }));
}

/** The header's boxes at the first frame, and the largest layout shift of any
 *  part of the header or the bank's tabs, in px. */
const WATCH = `(() => {
  const WHOLE = ["#bank-btn", ".brand", "#inhand", "#inhand-play", "#sound-btn", "#places", "#depth", "#keys-toggle", "#cmdk-btn", "#model-btn", "#more-btn"];
  const LEFT = ["#bank-tab-pool-w", "#bank-tab-saved-w", "#bank-tab-presets-w"];
  const half = (v) => Math.round(v * 2) / 2;
  window.__barBoxes = () => {
    const out = {};
    for (const s of WHOLE) { const r = document.querySelector(s).getBoundingClientRect(); out[s] = { left: half(r.left), width: half(r.width) }; }
    for (const s of LEFT) out[s] = half(document.querySelector(s).getBoundingClientRect().left);
    return out;
  };
  window.__barShift = { most: 0, sources: [] };
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (e.hadRecentInput) continue;
        for (const s of e.sources || []) {
          const n = s.node && (s.node.nodeType === 1 ? s.node : s.node.parentElement);
          // The face is drawn in its box, and the name comes, as the sound does.
          if (!n || !n.closest("#header, #foot, .bank-tabs") || n.closest("#sound-btn > *")) continue;
          const a = s.previousRect, b = s.currentRect;
          const moved = Math.max(Math.abs(a.left - b.left), Math.abs(a.top - b.top));
          window.__barShift.most = Math.max(window.__barShift.most, moved);
          window.__barShift.sources.push((n.id ? "#" + n.id : n.className) + " " + Math.round(moved) + " px at " + Math.round(e.startTime) + " ms");
        }
      }
    }).observe({ type: "layout-shift", buffered: true });
  } catch (_) { /* Firefox reports none */ }
  // The first frame with the fonts the page preloads in, and no other
  // (they are in by the first frame here; a runner that drew before they
  // came would see their swap, which is not what this is about). A face the
  // page does not preload is held until this is read, and is not waited
  // for: a part of the header in one is read in its stand-in. Asked each
  // frame, not of document.fonts.ready: Safari settles that only once the
  // page has loaded, and the page waits for main.js, which is held for this.
  const bare = (s) => s.replace(/["']/g, "").trim();
  const late = (face) => {
    const early = [...document.querySelectorAll('link[rel="preload"][as="font"]')].map((l) => l.getAttribute("href"));
    return [...document.styleSheets].flatMap((s) => [...s.cssRules]).some((r) => {
      if (!(r instanceof CSSFontFaceRule)) return false;
      const of = (p) => bare(r.style.getPropertyValue(p));
      const src = of("src");
      return of("font-family") === bare(face.family) && of("font-weight") === face.weight && !/url\\(data:/.test(src) && !early.some((href) => src.includes(href));
    });
  };
  const fontsIn = () => document.getElementById("header").offsetWidth > 0 && ![...document.fonts].some((f) => f.status === "loading" && !late(f));
  const read = () => requestAnimationFrame(() => {
    if (!fontsIn()) return read();
    requestAnimationFrame(() => {
      if (!fontsIn()) return read();
      window.__barFirst = window.__barBoxes();
    });
  });
  document.addEventListener("DOMContentLoaded", read);
})();`;

/** POOL's "+N": its text, whether it shows (not clipped away), and whether
 *  its box stands inside POOL's tab and clear of SAVED's word. */
const FRESH = () => {
  const el = document.getElementById("bank-count");
  const r = el.getBoundingClientRect();
  const tab = document.getElementById("bank-tab-pool").getBoundingClientRect();
  const saved = document.getElementById("bank-tab-saved-w").getBoundingClientRect();
  return {
    text: el.textContent,
    shows: r.width > 2 && r.height > 2,
    inside: r.left >= tab.left - 0.5 && r.right <= tab.right + 0.5,
    clear: r.right <= saved.left - 0.5,
  };
};

// Each size, whether POOL's "+N" has the room to show there (`fresh`), and
// what the slot shows there of ⚡ evolve from this.
const SIZES = [
  { width: 1440, height: 900, form: "" },
  { width: 1280, height: 720, form: "short" },
  { width: 1180, height: 746, touch: true, form: "short" },
  { width: 820, height: 1106, touch: true, fresh: true, form: "short" },
  { width: 874, height: 330, touch: true, fresh: true, form: "icon" },
  { width: 667, height: 331, touch: true, fresh: true, form: "icon" },
  { width: 402, height: 725, touch: true, fresh: true, form: "icon" },
  { width: 375, height: 547, touch: true, fresh: true, form: "icon" },
];
const LONG_NAME = "Glass Pad of the Northern Lights";

/** The header as it is drawn, and the foot of a window held upright, where some
 *  of its controls stand: each control's box, to half a pixel, and what is
 *  wrong with either line: a control past its end, one over another, words cut
 *  that are not the name's, one painted under 28 px or over 36; and with a
 *  finger (`touch`), one that answers over less than 44 px, or is nearer than
 *  that to the next. */
const LINE = (touch) => {
  const half = (v) => Math.round(v * 2) / 2;
  const header = document.getElementById("header");
  const all = [".brand", "#bank-btn", "#inhand-play", "#sound-btn", "#job-stop", "#places button", ".segment.on button", "#keys-toggle", "#cmdk-btn", "#model-btn", "#more-btn", "#job-slot"];
  // Which line it is on: the switch has one of its own under 350 px.
  const on = (e) => (e.closest("#foot") ? 2 : innerWidth < 350 && e.closest("#depth") ? 1 : 0);
  const seen = all.flatMap((q) => [...document.querySelectorAll(`:is(#header, #foot) ${q}`)].map((e) => ({ q: e.dataset.place ? `the place ${e.dataset.place}` : e.dataset.level ? `the half ${e.dataset.level}` : q, e, line: on(e), r: e.getBoundingClientRect() })))
    .filter(({ r }) => r.width >= 2).sort((a, b) => a.line - b.line || a.r.left - b.r.left);
  const boxes = {}, wrong = [];
  let last = null;
  for (const { q, e, line, r } of seen) {
    const bar = e.closest("#header, #foot").getBoundingClientRect();
    boxes[q] = [r.left, r.top, r.width, r.height].map(half).join(" ");
    if (r.left < bar.left - 0.5 || r.right > bar.right + 0.5 || r.top < bar.top - 0.5 || r.bottom > bar.bottom + 0.5) wrong.push(`${q} runs past its line`);
    if (q === ".brand" || q === "#job-slot") continue;
    const painted = e.closest(".capsule, .running, .btn, .places, .segment").getBoundingClientRect().height;
    if (painted < 27.5 || painted > 36.5) wrong.push(`${q} is painted ${painted} px tall`);
    if (last?.line !== line) last = null;
    if (last && last.r.right > r.left + 0.5) wrong.push(`${last.q} runs into ${q}`);
    const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
    if (touch) {
      const reach = (dx, dy) => { let n = 0; while (n < 44 && e.contains(document.elementFromPoint(x + dx * n, y + dy * n))) n += 0.5; return n; };
      const [across, down] = [reach(-1, 0) + reach(1, 0), reach(0, -1) + reach(0, 1)];
      if (across < 43 || down < 43) wrong.push(`${q} answers ${across} × ${down} px`);
      if (last && x - last.x < 43.5) wrong.push(`${q} is ${x - last.x} px from ${last.q}`);
    }
    last = { q, r, x, line };
  }
  for (const e of document.querySelectorAll(":is(#header, #foot) :is(.word, .time, .stop, .cmdk-word, .mb-word, kbd)")) {
    const r = e.getBoundingClientRect();
    if (r.width > 1.5 && e.scrollWidth > e.clientWidth + 0.5 && getComputedStyle(e).display !== "inline") wrong.push(`"${e.textContent}" is cut`);
  }
  // A place's or a half's, by the letters: its reach is wider than its box.
  for (const { q, e, r } of seen.filter(({ e }) => e.closest(".places, .segment"))) {
    const letters = document.createRange();
    letters.selectNodeContents(e);
    const w = letters.getBoundingClientRect();
    if (w.left < r.left + 1 || w.right > r.right - 1) wrong.push(`"${q}" is cut`);
  }
  if (header.scrollWidth > header.clientWidth) wrong.push(`the line holds ${header.scrollWidth} px in ${header.clientWidth}`);
  const lamp = [...header.querySelectorAll(".lamp")].filter((l) => l.getClientRects().length);
  if (lamp.length !== 1) wrong.push(`${lamp.length} lamps`);
  return { boxes, wrong, lit: lamp[0]?.classList.contains("thinking") };
};

/** ⚡ evolve from this, pressed at PATCH, its walk held from the engine
 *  (`holdRequests("refine_from")` before the boot) and said stoppable. */
async function evolveFrom(page, app) {
  await app.engine((timeout) => expect(page.locator("#rack-evolve")).toBeEnabled({ timeout }), { ms: 60_000 });
  await page.locator("#rack-evolve").click();
  await expect(page.locator("#job-text")).toHaveText(/^⚡ evolving /);
  const asked = (await app.sent({ type: "refine_from" })).at(-1);
  await app.inject({ type: "evolve_started", seedId: asked.id, stoppable: true });
  await stopUp(page);
  return asked;
}

/** Tab. On a Mac, Safari's passes over buttons, and ⌥Tab doesn't. */
const tabKey = (browserName) => (browserName === "webkit" && process.platform === "darwin" ? "Alt+Tab" : "Tab");

/** The line as it is at rest: a toast stands on it for a few seconds
 *  (toasts_keep_clear.spec.js), the visit's first ones too. */
const noToast = (page) => expect(page.locator("#toasts .toast"), "no toast on the line").toHaveCount(0, { timeout: 30_000 });
/** A press on `q`, a finger's or a mouse's. */
const pressBy = (page, touch) => (q) => (touch ? page.locator(q).tap() : page.locator(q).click());

/** The boxes that stay as a job comes: every one, but that on a phone, where
 *  the slot is its Stop alone, the end of the sound's name makes its room, so of
 *  that only where it starts. */
function staying({ "#job-slot": _slot, "#job-stop": _stop, ...boxes }, form) {
  return form === "icon" ? { ...boxes, "#sound-btn": boxes["#sound-btn"].split(" ")[0] } : boxes;
}

for (const { width, height, touch, fresh, form } of SIZES) {
  test.describe(`${width} × ${height}`, () => {
    test.use({ ...(touch ? TOUCH : MOUSE), viewport: { width, height } });

    test(`at ${width} × ${height} the header's controls and the bank's tabs are where they stay from the first frame, and POOL's +N stands inside its own tab`, async ({ page, app }) => {
      await page.addInitScript(OFF_APPLE);
      await page.addInitScript(WATCH);
      await lateFonts(page);
      // main.js held until the first frame is read: the frame before it runs.
      await page.route(/\/main\.js(\?.*)?$/, async (route) => {
        await page.waitForFunction(() => !!window.__barFirst);
        await route.continue();
      });
      await app.boot();
      const first = await page.evaluate(() => window.__barFirst);
      await app.filled();
      await expect(page.locator("#bank-count"), "POOL's +N gone: the pool whole").toHaveText("");
      await expect(page.locator("#cmdk-btn kbd")).toHaveText("Ctrl K");
      await expect.poll(() => page.evaluate(() => window.__barBoxes()), { message: "the header and the tabs, against the first frame" }).toEqual(first);

      await app.inject({ type: "fill_progress", pool: 12, target: 40, stage: 0, stages: 1 });
      await expect(page.locator("#bank-count")).toHaveText("+28");
      await expect.poll(() => page.evaluate(FRESH), "POOL's +N").toEqual({ text: "+28", shows: !!fresh, inside: true, clear: true });
      await expect(page.locator("#bank-tab-pool")).toHaveAttribute("title", /28 more sounds still rendering\.$/);
      await expect.poll(() => page.evaluate(() => window.__barBoxes()), { message: "the header and the tabs with the +N up, against the first frame" }).toEqual(first);
      const shift = await page.evaluate(() => window.__barShift);
      expect(shift.most, `the header's and the tabs' layout shifts: ${shift.sources.join(", ")}`).toBeLessThan(1);
    });

    test(`at ${width} × ${height} nothing on the header moves for a long name or a job, no word is cut, and the Stop is whole and stops it`, async ({ page, app }) => {
      await page.addInitScript(OFF_APPLE);
      await app.holdRequests("refine_from");
      await app.boot();
      await goLevel(page, "patch");
      await noToast(page);
      const press = pressBy(page, touch);
      const rest = await page.evaluate(LINE, !!touch);
      expect(rest.wrong, "at rest").toEqual([]);
      expect(rest.lit).toBe(false);

      await page.evaluate((name) => { document.getElementById("live-label").textContent = name; }, LONG_NAME);
      expect(await page.evaluate(LINE, !!touch), "with a long name").toEqual(rest);

      const asked = await evolveFrom(page, app);
      await page.evaluate((name) => { document.getElementById("live-label").textContent = name; }, LONG_NAME);
      const running = await page.evaluate(LINE, !!touch);
      expect(running.wrong, "with ⚡ running").toEqual([]);
      expect(running.lit, "the lamp").toBe(true);
      expect(Object.keys(running.boxes), "the slot and its Stop").toEqual(expect.arrayContaining(["#job-slot", "#job-stop"]));
      expect(staying(running.boxes, form), "the rest of the line").toEqual(staying(rest.boxes, form));
      const words = await page.locator("#job-text").textContent();
      await expect(page.locator("#job-slot")).toHaveAttribute("data-form", form);

      // What the slot has no room for, the sound's sheet says.
      await press("#sound-btn");
      await expect(page.locator("#sound-job-words")).toHaveText(words);
      await expect(page.locator("#sound-job-says")).toHaveText("⚡ evolve from this is breeding from the sound you’re playing. Stop drops the walk, and nothing is added.");
      await press("#sound-sheet .close");
      await expect(page.locator("#sound-sheet")).toBeHidden();

      await press("#job-stop");
      await expect.poll(async () => (await app.sent({ type: "refine_from_stop" })).length, "one press, one stop").toBe(1);
      const facts = await app.facts();
      await app.inject({ type: "evolved_from", seedId: asked.id, childId: 0, reason: "stopped", views: facts.views, status: facts.status, re: asked.rid });
      await expect(page.locator("#job-slot")).toBeHidden();
      await expect.poll(() => page.evaluate(LINE, !!touch), "the job over").toMatchObject({ boxes: rest.boxes, wrong: [], lit: false });
    });
  });
}

test.describe("every width", () => {
  test.use({ ...TOUCH, viewport: { width: 1300, height: 800 } });

  // On a touch screen, where MODEL is on the line too: the most it holds.
  test("at every width from 1300 px down to 320 the header holds what runs, with nothing past its edge, over another or cut", async ({ page, app }) => {
    await page.addInitScript(OFF_APPLE);
    await app.holdRequests("refine_from");
    await app.boot();
    await goLevel(page, "patch");
    await evolveFrom(page, app);
    await page.evaluate((name) => { document.getElementById("live-label").textContent = name; }, LONG_NAME);
    const forms = [];
    for (let width = 1300; width >= 320; width -= 20) {
      await page.setViewportSize({ width, height: 800 });
      // The slot's words are chosen as the window's own resize event comes.
      const line = () => page.evaluate((read) => { const { wrong, boxes } = eval(read)(true); return { width: innerWidth, wrong, stop: "#job-stop" in boxes }; }, `(${LINE})`);
      await expect.poll(line, `the header at ${width} px`).toEqual({ width, wrong: [], stop: true });
      forms.push(await page.locator("#job-slot").getAttribute("data-form"));
    }
    // Under 1000 px the places leave the line, and the words have their room.
    expect(forms.filter((f, i) => f !== forms[i - 1]), "a word or two, then its words, until a phone's Stop alone").toEqual(["short", "", "short", "icon"]);
  });

  test("Space's wait for an edit is said whole inside the sound's capsule, in the place of the face, its lamp and the name, wherever there is room for its words", async ({ page, app }) => {
    await app.boot();
    for (const width of [1300, 1000, 999, 820, 667, 600]) {
      await page.setViewportSize({ width, height: 800 });
      const wait = () => page.evaluate(() => {
        const sign = document.getElementById("live-wait");
        sign.textContent = "▶ waiting for the edit…"; // main.js SPACE_WAITS, as `paintLiveLabel` says it
        document.getElementById("sound-btn").classList.add("waiting");
        const r = sign.getBoundingClientRect(), [play, all] = ["#inhand-play", "#inhand"].map((q) => document.querySelector(q).getBoundingClientRect());
        const seen = [...document.querySelectorAll("#sound-btn > *")].filter((e) => e.checkVisibility({ visibilityProperty: true })).length;
        return { width: innerWidth, whole: r.width > 100 && sign.scrollWidth <= sign.clientWidth, seen, after: r.left >= play.right, inside: r.right <= all.right - 4 };
      });
      await expect.poll(wait, `at ${width} px`).toEqual({ width, whole: true, seen: 0, after: true, inside: true });
    }
  });
});

for (const { width, height } of SIZES.filter((s) => s.form === "icon")) {
  test.describe(`a phone, ${width} × ${height}, with no Stop yet`, () => {
    test.use({ ...TOUCH, viewport: { width, height } });

    test(`at ${width} × ${height} what runs with no Stop shows ⚡ in its place, and nothing on the line moves as the Stop comes or goes`, async ({ page, app }) => {
      await app.stall("refine");
      await app.holdRequests("refine_from");
      await app.boot();
      const slot = page.locator("#job-slot"), mark = slot.locator(".zap"), stop = page.locator("#job-stop");
      // The line with what runs on it, its Stop's own box aside, which is there or isn't.
      const line = async () => {
        await noToast(page);
        const { boxes: { "#job-stop": _stop, ...boxes }, wrong } = await page.evaluate(LINE, true);
        return { boxes, wrong };
      };

      await goLevel(page, "evolve");
      await page.locator("#evolve-btn").tap();
      await expect(mark, "⚡, before the first child").toBeVisible();
      await expect(stop).toBeHidden();
      const held = await line();
      expect(held.wrong).toEqual([]);
      expect(Object.keys(held.boxes)).toContain("#job-slot");
      await app.inject({ type: "refine_progress", generation: 1, done: 3, total: 10, eta: 54_000, farm: true });
      await stopUp(page);
      await expect(mark, "the Stop alone").toBeHidden();
      expect(await line(), "with its Stop").toEqual(held);
      await stop.tap();
      await expect(mark, "⚡ again, once Stop is pressed").toBeVisible();
      await expect(stop).toBeHidden();
      expect(await line(), "after its Stop").toEqual(held);
    });
  });
}

test.describe("a phone, 402 × 725, ⚡ with no crew", () => {
  test.use({ ...TOUCH, viewport: { width: 402, height: 725 } });

  test("on a phone an ⚡ evolve from this the engine runs itself, which has no Stop, shows ⚡ for as long as it runs", async ({ page, app }) => {
    await app.holdRequests("refine_from");
    await app.boot();
    await goLevel(page, "patch");
    await app.engine((timeout) => expect(page.locator("#rack-evolve")).toBeEnabled({ timeout }), { ms: 60_000 });
    await page.locator("#rack-evolve").tap();
    await expect(page.locator("#job-text")).toHaveText(/^⚡ evolving /);
    const asked = (await app.sent({ type: "refine_from" })).at(-1);
    await app.inject({ type: "evolve_started", seedId: asked.id, stoppable: false });
    await expect(page.locator("#job-slot")).toHaveAttribute("title", /it can’t be stopped/);
    await expect(page.locator("#job-slot .zap")).toBeVisible();
    await expect(page.locator("#job-stop")).toBeHidden();
  });
});

test.describe("a phone, 375 × 547, taught", () => {
  test.use({ ...TOUCH, viewport: { width: 375, height: 547 } });

  test("on a phone a refit, which has no mark, lights the lamp and moves nothing, and the sound's sheet says its words until it is over", async ({ page, app }) => {
    await app.holdRequests("fit");
    await app.boot({ warmed: false });
    await app.engine((timeout) => expect(page.locator("#warmstart")).toBeVisible({ timeout }));
    for (const i of [1, 4, 7]) await page.locator(".warm-cell .warm-item").nth(i).tap();
    await page.locator("#warm-go").tap();
    await expect(page.locator("#job-slot")).toHaveAttribute("data-form", "none");
    await noToast(page);
    const held = await page.evaluate(LINE, true);
    expect([held.wrong, held.lit]).toEqual([[], true]);
    await openSound(page);
    await expect(page.locator("#sound-job-words")).toHaveText("refitting your taste map…");
    await app.releaseRequests();
    await app.engine((timeout) => expect(page.locator("#sound-job")).toBeHidden({ timeout }));
    await page.locator("#sound-sheet .close").tap();
    await expect.poll(() => page.evaluate(LINE, true)).toEqual({ ...held, lit: false });
  });
});

test.describe("a desk, 1440 × 900", () => {
  test.use({ ...MOUSE, viewport: { width: 1440, height: 900 } });

  test("Tab goes along the header in the order it is drawn", async ({ page, app, browserName }) => {
    await app.boot();
    await expect(page.locator("#inhand-play"), "a stop once there is a sound to play").toBeEnabled();
    await page.evaluate(() => document.activeElement.blur());
    const went = [];
    for (let i = 0; i < 10; i++) {
      await page.keyboard.press(tabKey(browserName));
      went.push(await page.evaluate(() => { const e = document.activeElement; return e.id || e.dataset.place || e.dataset.level || e.className; }));
    }
    expect(went).toEqual(["brand", "inhand-play", "sound-btn", "perform", "evolve", "taste", "perform", "patch", "cmdk-btn", "more-btn"]);
  });

  test("each of the header's sheets opens within 100 ms, takes the arrows, and one Esc closes it alone; the keyboard goes back only to a button it came from", async ({ page, app }) => {
    await app.boot();
    await modelView(page); // behind the sheet: Esc is the sheet's first
    for (const [button, sheet] of [["#sound-btn", "#sound-sheet"], ["#more-btn", "#more-sheet"]]) {
      const focused = () => page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName);
      // To the frame that shows it, painted.
      const opened = page.evaluate((q) => new Promise((done) => {
        addEventListener("pointerup", (e) => requestAnimationFrame(() => { const ch = new MessageChannel(); ch.port1.onmessage = () => done({ ms: performance.now() - e.timeStamp, open: document.querySelector(q).open }); ch.port2.postMessage(0); }), { capture: true, once: true });
      }), sheet);
      await page.locator(button).click();
      const { ms, open } = await opened;
      expect(open, `${sheet} is up in the next frame`).toBe(true);
      app.budget(`a press on ${button} → its sheet`, ms, 100);
      await expect(page.locator(button)).toHaveAttribute("aria-expanded", "true");
      await page.keyboard.press("Escape");
      await expect(page.locator(sheet)).toBeHidden();
      await expect.poll(focused, "a press leaves the keyboard on no button, so Space plays").toBe("BODY");
      await page.locator(button).focus();
      await page.keyboard.press("Enter");
      await expect(page.locator(sheet)).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.locator(sheet)).toBeHidden();
      await expect.poll(focused).toBe(button.slice(1));
      await expect(page.locator("body"), "the model view is still up").toHaveClass(/\bmodel-view\b/);
      await page.evaluate(() => document.activeElement.blur());
    }
    // …'s rows by the arrows: the first is Find, and Esc from the list leaves
    // nothing up but the model view.
    await page.locator("#more-btn").focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("ArrowDown");
    await expect(page.locator("#more-find")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#cmdk")).toBeVisible();
    await expect(page.locator("#more-sheet")).toBeHidden();
    await page.keyboard.press("Escape");
    await expect(page.locator("#cmdk")).toBeHidden();
    await openMore(page);
    await expect(page.locator("#more-model")).toHaveAttribute("aria-pressed", "true");
    await page.locator("#more-model").click();
    await expect(page.locator("body")).not.toHaveClass(/\bmodel-view\b/);
  });

  test("the sound's sheet rates and saves the sound in hand as its bank row does, by press and by key, whatever row the keyboard is on", async ({ page, app }) => {
    await app.boot();
    await app.filled();
    const rows = page.locator("#bank-list .bank-item[data-id]");
    await rows.nth(0).click();
    const id = Number(await rows.nth(0).getAttribute("data-id"));
    const row = page.locator(`#bank-list .bank-item[data-id="${id}"]`);
    await expect(row).toHaveClass(/\blive\b/);
    await expect.poll(() => page.evaluate(() => document.getElementById("live-label").textContent)).toBe((await row.locator(".bi-name").textContent()).trim());
    const lit = page.locator("#sound-stars .lit"), save = page.locator("#sound-save");
    await openSound(page);
    await page.locator('#sound-stars [data-stars="4"]').click();
    await expect(lit).toHaveCount(4);
    await page.keyboard.press("2");
    await expect(lit).toHaveCount(2);
    expect((await app.sent({ type: "record_stars" })).map((m) => [m.id, m.rating])).toEqual([[id, 4], [id, 2]]);
    await save.click();
    await expect(save).toHaveAttribute("aria-pressed", "true");
    await expect(save).toHaveText("Saved");
    await expect(page.locator('.btab .bt-n[data-n="saved"]')).toHaveText("1");
    await page.keyboard.press("m");
    await expect(save).toHaveAttribute("aria-pressed", "false");
    await expect(save).toHaveText("Save");
    expect((await app.sent({ type: "set_pinned" })).map((m) => [m.id, m.pinned])).toEqual([[id, true], [id, false]]);
  });

  test("a job's words stay in the header through a move between levels and a whole generation, its Stop where it was", async ({ page, app }) => {
    await page.addInitScript(OFF_APPLE);
    await app.holdRequests("refine");
    await app.boot();
    await goLevel(page, "evolve");
    await page.locator("#evolve-btn").click();
    await expect(page.locator("#job-text")).toHaveText("⚡ breeding…");
    const shows = () => page.evaluate(() => {
      const s = document.getElementById("job-slot"), t = document.getElementById("job-text"), r = document.getElementById("job-stop").getBoundingClientRect();
      return { form: s.dataset.form, cut: t.scrollWidth > t.clientWidth + 0.5, stop: Math.round(r.left) };
    });
    await app.inject({ type: "refine_progress", generation: 1, done: 0, total: 10, eta: null, farm: true });
    const first = await shows();
    expect(first.stop, "a Stop as it begins").toBeGreaterThan(0);
    // What the worker says of ten walks: the children in, and its estimate.
    for (const [done, eta] of [[0, 70_000], [1, 63_000], [4, 40_000], [9, 5_500], [9, 1_500], [10, 0]]) {
      await app.inject({ type: "refine_progress", generation: 1, done, total: 10, eta, farm: true });
      expect(await shows(), await page.locator("#job-text").textContent()).toEqual({ ...first, form: "", cut: false });
    }
    await page.evaluate(() => {
      const seen = (window.__forms = new Set()), s = document.getElementById("job-slot");
      const look = () => { seen.add(s.dataset.form); if (window.__forms) requestAnimationFrame(look); };
      look();
    });
    await goLevel(page, "perform");
    await app.quiet();
    expect(await page.evaluate(() => { const f = [...window.__forms]; window.__forms = null; return f; }), "at every frame of the move").toEqual([""]);
  });

  test("Plain controls in ⌘K draws the header without glass, at once and after a reload", async ({ page, app, browserName }) => {
    await app.boot();
    const glass = () => page.evaluate(() => document.documentElement.classList.contains("glass"));
    expect(await glass(), "plain in Firefox until glass is timed there").toBe(browserName !== "firefox");
    const was = await glass();
    await runCommand(page, "Plain controls");
    expect(await glass()).toBe(!was);
    await app.reload();
    expect(await glass()).toBe(!was);
  });
});

// The films. The app ships with data-films="{}" until they are published, so
// these serve index.html with a list put in, as publish.py writes it.
const FILMS = { tour: "2:31", "view-perform": "5:12", "view-patch": "5:40", "view-evolve": "4:40", "view-taste": "4:55" };
async function withFilms(page) {
  await page.route((url) => url.pathname === "/" || url.pathname.endsWith("/index.html"), async (route) => {
    const res = await route.fetch(), was = await res.text();
    const body = was.replace(/(id="film-row" data-films=")[^"]*"/, `$1${JSON.stringify(FILMS).replace(/"/g, "&quot;")}"`);
    expect(body, "index.html's film row").not.toBe(was);
    await route.fulfill({ response: res, body });
  });
}

test("…'s film is the level's own, where it is published, and ⌘K's too", async ({ page, app }) => {
  await withFilms(page);
  await app.boot();
  const film = page.locator("#film-row");
  for (const [level, words, href] of [["perform", /^Watch Perform in depth\s*5:12/, /views\/perform\.html#film-view-perform$/], ["evolve", /^Watch Evolve in depth\s*4:40/, /views\/evolve\.html#film-view-evolve$/]]) {
    await goLevel(page, level);
    await openMore(page);
    await expect(film).toBeVisible();
    await expect(film).toHaveText(words);
    await expect(film).toHaveAttribute("href", href);
    await page.keyboard.press("Escape");
  }
  await goLevel(page, "learning");
  await openMore(page);
  await expect(film, "LEARNING has no film").toBeHidden();
  await page.keyboard.press("Escape");
  await goLevel(page, "taste");
  await openFind(page);
  await page.keyboard.type("in depth");
  await expect(page.locator("#cmdk [role=option]").first()).toContainText("Watch Taste in depth");
});

test("no film's row in a film's own recording, nor before the films are published", async ({ page, app }) => {
  await app.boot();
  await openMore(page);
  await expect(page.locator("#film-row")).toBeHidden();
  await withFilms(page);
  await app.boot({ query: "?film" });
  await openMore(page);
  await expect(page.locator("#film-row")).toBeHidden();
});
