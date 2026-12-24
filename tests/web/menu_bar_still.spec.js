// The menu bar holds still (#521).
//
// At boot, off Apple platforms, MODEL's ⌥ and ⌘K's key became Alt and
// Ctrl K only once main.js had loaded (about 0.4 s), after the bar was
// drawn: both buttons widened (110 → 123 px, 181 → 209 px) and pushed the
// sound in hand 42 px left. The bank's tab words moved 3 to 9 px as POOL's
// count grew from 8 to 40 and its "+N" came and went, and on a phone the
// sound in hand's face was 30 px wide until main.js set it to 20. On a
// phone, with a job running, the sound in hand's pill shrank to 47 px with
// its 44 px ▶ standing outside it over TAUGHT, and the job's words were cut
// to "refittin…". With the pill keeping its size, the wordmark's word, the
// lamp, the pill, TAUGHT, MODEL and ⌘K ran the bar past the window at
// 412 px once TAUGHT reached 10 (⌘K cut at 100).
//
// What this claims, at 1440 × 900, 1280 × 720, 1040 × 800 (the bank's
// narrow column), 820 × 1180 (a tablet, by finger), 412 × 915, 390 × 844
// and 375 × 667:
//
// - With main.js held back until the first frame is drawn (its fonts in),
//   the bar's controls (BANK, the wordmark, ▶, TAUGHT, MODEL, ⌘K), the
//   sound in hand's right edge and the bank's three tab words stand where
//   they stand once the boot is over and the pool whole, to half a pixel,
//   and where they stand while POOL's "+N" says sounds are on their way;
//   and no part of the bar or the tabs is reported moved by the browser (a
//   PerformanceObserver for `layout-shift`: the largest move of any source,
//   under a pixel; the bar's old move was 42 px). The platform is set to
//   Windows, so it reads the same on a Mac and on CI's Linux; and a font the
//   page does not preload is kept from it until the boxes are read, with a
//   stand-in half Plex Mono's width until then (`lateFonts`), so a text of
//   the bar in such a face moves it here too, in every browser (MODEL's Alt,
//   in Plex Mono's 600, was one: 3 px on CI's Linux, unseen on a Mac).
//   Firefox and Safari report no layout shifts: there the boxes are the
//   claim.
// - POOL's "+N" stands inside POOL's own tab: shown on a phone's sheet,
//   where it has the room, and in a bank column, where it has none (at
//   1040 × 800 it fell over SAVED's word), clipped away, with POOL's
//   tooltip saying how many are on their way.
// - With TAUGHT at four figures (the engine's status saying 1280 picks),
//   every part of the bar stands inside the window, and the bar does not
//   run past it.
// - With a refit running (the warm start's, held from the engine), the pill
//   holds its ▶, the pill, the job slot, the level's name and TAUGHT do not
//   overlap, and ⌘K stays at the bar's end, on Windows, whose key names take
//   35 px more than a Mac's; the slot shows its words whole at a desk (what
//   the level is, beside its name, makes way for them where the bar is
//   short, whole or not at all, and at 1241 × 720 is back once the refit is
//   over), and on a phone nothing but the lamp (the words stay the slot's
//   text, for a screen reader); never words cut short. Where the slot has no
//   room for the words, the lit lamp is a 44 px button over it, named by the
//   job's words, and its sheet says the job's words and what it is, with no
//   STOP for a refit; at a desk the lamp is no button and the keyboard does
//   not reach one.
// - Leaving EVOLVE with a job up, for PERFORM and for TASTE, at 1440 × 900
//   and 1100 × 720, the slot keeps its words at every frame of the move and
//   after it, a refit's and ⚡'s with its STOP, and so does a job that starts
//   60 ms into the move: the level's name slides in from 14 px to its right,
//   and the slot took that for a name with no room and dropped to the lamp.
// - Through a generation, at every width from 1400 down to 720 in steps of
//   40, the level's line goes at most once and does not come back while the
//   words grow and shrink with the count and the estimate, nor do the words
//   turn from short to long again; and it is back once the generation is
//   over.
// - The lamp opens the job (the maintainer's call of 2026-11-01), at
//   390 × 844, 375 × 667, 320 × 640, 412 × 915 and 1440 × 900, with ⚡
//   evolve from this held from the engine and said stoppable: on a phone ⚡
//   alone in the slot (the lamp alone at 320 px), no STOP the keyboard
//   reaches unseen in it, and the lit lamp a 44 px button inside the bar,
//   the one thing under the lamp; a tap opens the job sheet under the bar,
//   inside the window, a dialog named by the job's words, saying what the
//   job is and what its STOP does, the focus on the sheet (a click parks
//   it on no button), shown within the tap's own task (its time to the
//   painted frame a budget, ADR-025's 100 ms); a second tap on the lamp
//   closes it, and so does a tap elsewhere; Enter on the lamp opens it, the
//   focus on STOP, and Esc closes it with the focus back on the lamp and
//   the model view not raised; Shift+Tab from STOP closes it with the
//   focus on the lamp, and Tab past STOP (past the sheet itself, for the
//   refit's, which has none) closes it and goes on to what follows the
//   lamp in the bar, where it used to leave the page with the sheet open;
//   a tap on its STOP asks the engine to stop the walk and leaves the
//   sheet up; and the engine's answer, given as the worker gives it (the
//   walk itself held from the engine, so the stop is a request with no
//   walk behind it), takes the job down, and the button and the sheet with
//   it (with the refit's sheet open as it lands, the focus to the
//   wordmark). That the stop ends a real walk is
//   evolve_breeds_beside_you.spec.js's. BANK, the
//   wordmark, the pill, TAUGHT, MODEL and ⌘K stand where they stood before
//   the job, while it runs, with the sheet open and once it is over. At a
//   desk the slot holds the words and STOP and the lamp is no button.
//
// What it does not claim: that nothing else at the level moves at boot
// (PERFORM's own layout settles as its measurements land), or the left
// edges of the sound in hand and the job slot, which move as their words
// do (each grows to the left, so nothing right of it moves).
const fs = require("node:fs");
const path = require("node:path");
const { test, expect, goLevel } = require("./fixtures");

/** Off Apple platforms, where MODEL's key is Alt and ⌘K's Ctrl K: the bar at
 *  its fullest, 35 px more than on a Mac. */
const OFF_APPLE = `
  Object.defineProperty(Navigator.prototype, "platform", { configurable: true, get: () => "Win32" });
  Object.defineProperty(Navigator.prototype, "userAgentData", { configurable: true, get: () => ({ platform: "Windows", mobile: false, brands: [] }) });
`;

/** A font the page does not preload comes in once the bar's boxes are read
 *  (WATCH), as it can over a network (from this server it can win the race),
 *  and what stands in for Plex Mono until then is half its width, on every
 *  computer: Plex itself at half the size, not this computer's own
 *  monospace, which on a Mac is as wide as Plex and on CI's Linux 0.5 em a
 *  letter to its 0.6, 3 px for MODEL's Alt (and Chromium reports no shift
 *  under 3). So a text of the bar in a late face moves the bar anywhere. */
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

/** The bar's boxes at the first frame, and the largest layout shift of any
 *  part of the bar or the bank's tabs, in px. */
const WATCH = `(() => {
  const WHOLE = ["#bank-btn", ".brand", "#inhand-play", "#taught", "#model-btn", "#cmdk-btn"];
  const LEFT = ["#bank-tab-pool-w", "#bank-tab-saved-w", "#bank-tab-presets-w"];
  const half = (v) => Math.round(v * 2) / 2;
  window.__barBoxes = () => {
    const out = {};
    for (const s of WHOLE) { const r = document.querySelector(s).getBoundingClientRect(); out[s] = { left: half(r.left), width: half(r.width) }; }
    out[".inhand right edge"] = half(document.querySelector(".inhand").getBoundingClientRect().right);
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
          // The sound in hand and the job slot grow to the left with their words.
          if (!n || !n.closest(".menubar, .bank-tabs") || n.closest(".inhand, #job-slot")) continue;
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
  // for: a part of the bar in one is read in its stand-in. Asked each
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
  const fontsIn = () => document.querySelector(".menubar").offsetWidth > 0 && ![...document.fonts].some((f) => f.status === "loading" && !late(f));
  const read = () => requestAnimationFrame(() => {
    if (!fontsIn()) return read();
    requestAnimationFrame(() => {
      if (!fontsIn()) return read();
      window.__barFirst = window.__barBoxes();
    });
  });
  document.addEventListener("DOMContentLoaded", read);
})();`;

// Each size, whether POOL's "+N" has the room to show there (`fresh`), and
// what the job slot shows there for a refit: its words whole (""), or
// nothing but the lamp ("none").
const SIZES = [
  { width: 1440, height: 900, fresh: false, refit: "" },
  { width: 1280, height: 720, fresh: false, refit: "" },
  { width: 1040, height: 800, fresh: false, refit: "" },
  { width: 820, height: 1180, touch: true, fresh: true, refit: "" },
  { width: 412, height: 915, touch: true, phone: true, fresh: true, refit: "none" },
  { width: 390, height: 844, touch: true, phone: true, fresh: true, refit: "none" },
  { width: 375, height: 667, touch: true, phone: true, fresh: true, refit: "none" },
];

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

/** Every part of the menu bar that runs past the window, or the bar itself
 *  when its parts run past its end. */
const PAST_THE_WINDOW = () => {
  const bar = document.querySelector(".menubar");
  const out = [...bar.children]
    .filter((e) => e.getBoundingClientRect().width > 1)
    .filter((e) => e.getBoundingClientRect().right > window.innerWidth + 0.5)
    .map((e) => e.id || e.className);
  if (bar.scrollWidth > bar.clientWidth + 0.5) out.push(`the bar, ${bar.scrollWidth} px of ${bar.clientWidth}`);
  return out;
};

/** The lit lamp's button and its sheet: the button's size, whether it is
 *  inside the bar and the one thing under the lamp, its name and
 *  `aria-expanded`; the sheet's role, the name its label gives it, what it
 *  says, whether its STOP shows, and whether it stands under the bar and
 *  inside the window; and what has the focus. */
const LAMP = () => {
  const btn = document.getElementById("lamp-btn");
  const b = btn.getBoundingClientRect();
  const lamp = document.getElementById("wm-lamp").getBoundingClientRect();
  const bar = document.querySelector(".menubar").getBoundingClientRect();
  const sheet = document.getElementById("job-sheet");
  const s = sheet.getBoundingClientRect();
  const stop = document.getElementById("job-sheet-stop");
  const at = document.elementFromPoint(lamp.left + lamp.width / 2, lamp.top + lamp.height / 2);
  return {
    button: b.width > 0 ? {
      size: `${Math.round(b.width)} × ${Math.round(b.height)}`,
      inBar: b.left >= bar.left - 0.5 && b.right <= bar.right + 0.5 && b.top >= bar.top - 0.5 && b.bottom <= bar.bottom + 0.5,
      onLamp: at === btn,
      name: btn.getAttribute("aria-label"),
      expanded: btn.getAttribute("aria-expanded"),
    } : null,
    sheet: s.width > 0 ? {
      role: sheet.getAttribute("role"),
      named: document.getElementById(sheet.getAttribute("aria-labelledby")).textContent,
      says: document.getElementById(sheet.getAttribute("aria-describedby")).textContent,
      stop: stop.getBoundingClientRect().width > 0,
      underBar: s.top >= bar.bottom - 0.5,
      inside: s.left >= -0.5 && s.right <= window.innerWidth + 0.5 && s.bottom <= window.innerHeight + 0.5,
    } : null,
    focus: document.activeElement === document.body ? "" : (document.activeElement.id || document.activeElement.className),
  };
};

/** The bar's parts, to half a pixel. */
const BAR_BOXES = () => {
  const half = (v) => Math.round(v * 2) / 2;
  const out = {};
  for (const s of ["#bank-btn", ".brand", "#where .where-n", ".inhand", "#taught", "#model-btn", "#cmdk-btn"]) {
    const r = document.querySelector(s).getBoundingClientRect();
    out[s] = [half(r.left), half(r.top), half(r.width), half(r.height)].join(" ");
  }
  return out;
};

/** What the level is, beside its name: whether it shows, and is cut short. */
const LEVEL_LINE = () => {
  const el = document.querySelector("#where .where-d");
  return { shows: el.getBoundingClientRect().width > 1.5, cut: el.scrollWidth > el.clientWidth + 0.5 };
};

/** The menu bar with a job up: the form the slot shows and its words, what
 *  it shows of them, whether the keyboard reaches its STOP, and every clash
 *  (▶ outside the pill, two of the pill, the slot, the level's name, TAUGHT,
 *  MODEL and the wordmark overlapping, ⌘K off the bar's end, the words shown
 *  or what the level is cut short). */
const BAR_WITH_A_JOB = () => {
  const box = (s) => document.querySelector(s).getBoundingClientRect();
  const meets = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
  const slot = document.getElementById("job-slot");
  const form = slot.dataset.form || "";
  const words = form ? document.getElementById("job-short") : document.getElementById("job-text");
  const pill = box(".inhand");
  const play = box("#inhand-play");
  const parts = { "the pill": pill, TAUGHT: box("#taught"), MODEL: box("#model-btn"), "the wordmark": box(".brand") };
  if (form !== "none") parts["the job slot"] = box("#job-slot");
  if (box("#where .where-n").width) parts["the level's name"] = box("#where .where-n");
  const clash = [];
  const bar = document.querySelector(".menubar");
  if (box("#cmdk-btn").right > bar.getBoundingClientRect().right - parseFloat(getComputedStyle(bar).paddingRight) + 0.5) clash.push("⌘K is off the bar's end");
  const line = document.querySelector("#where .where-d");
  if (line.getBoundingClientRect().width > 1.5 && line.scrollWidth > line.clientWidth + 0.5) clash.push("what the level is is cut short");
  if (play.left < pill.left - 0.5 || play.right > pill.right + 0.5) clash.push("▶ stands outside the pill");
  const names = Object.keys(parts);
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) if (meets(parts[names[i]], parts[names[j]])) clash.push(`${names[i]} meets ${names[j]}`);
  if (form !== "none" && words.scrollWidth > words.clientWidth + 0.5) clash.push(`the words shown are cut: "${words.textContent}"`);
  // Whether the keyboard reaches the slot's STOP: drawn (no `display:
  // none` on it or around it, though a 1 px slot may clip it unseen),
  // enabled and in the Tab order. Read, not tried, so the read moves no
  // focus.
  const stop = document.getElementById("job-stop");
  const reached = stop.checkVisibility({ visibilityProperty: true }) && !stop.disabled && stop.tabIndex >= 0;
  return {
    form,
    shown: form === "none" || getComputedStyle(slot).display === "none" ? "" : words.textContent,
    words: document.getElementById("job-text").textContent,
    lamp: document.getElementById("wm-lamp").classList.contains("thinking"),
    stop: reached,
    clash,
  };
};

/** The warm start's three picks made, and their refit held from the engine
 *  (`holdRequests("fit")` before the boot): the job stays up. */
async function refitHeld(page, app) {
  await app.engine((timeout) => expect(page.locator("#warmstart")).not.toHaveClass(/\bhidden\b/, { timeout }));
  const items = page.locator(".warm-cell .warm-item");
  for (const i of [1, 4, 7]) await items.nth(i).click();
  await page.locator("#warm-go").click();
  await expect(page.locator("#job-slot")).not.toHaveClass(/\bhidden\b/);
}

for (const size of SIZES) {
  const { width, height, touch, phone, fresh } = size;
  const refitLamp = size.refit === "none"
    ? { size: "44 × 44", inBar: true, onLamp: true, name: "refitting your taste map…", expanded: "false" }
    : null;

  test.describe(`${width} × ${height}`, () => {
    // Firefox has no mobile mode (Playwright refuses it there); a touch
    // screen is enough for its `pointer: coarse`.
    test.use({ viewport: { width, height }, hasTouch: !!touch, isMobile: async ({ browserName }, use) => use(!!phone && browserName !== "firefox") });

    test(`at ${width} × ${height} the menu bar's controls and the bank's tabs are where they stay from the first frame, and POOL's +N stands inside its own tab`, async ({ page, app }) => {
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
      await expect.poll(() => page.evaluate(() => window.__barBoxes()), { message: "the bar and the tabs, against the first frame" }).toEqual(first);

      // Sounds on their way, as the fill says it while it runs: POOL's "+N"
      // moves no word, and stands inside POOL's tab, shown where it has the
      // room; POOL's tooltip says it either way.
      await app.inject({ type: "fill_progress", pool: 12, target: 40, stage: 0, stages: 1 });
      await expect(page.locator("#bank-count")).toHaveText("+28");
      await expect.poll(() => page.evaluate(FRESH), "POOL's +N").toEqual({ text: "+28", shows: fresh, inside: true, clear: true });
      await expect(page.locator("#bank-tab-pool")).toHaveAttribute("title", /28 more sounds still rendering\.$/);
      await expect.poll(() => page.evaluate(() => window.__barBoxes()), { message: "the bar and the tabs with the +N up, against the first frame" }).toEqual(first);
      await app.inject({ type: "fill_progress", pool: 40, target: 40, stage: 0, stages: 1 });
      await expect(page.locator("#bank-count")).toHaveText("");
      await expect(page.locator("#bank-tab-pool")).not.toHaveAttribute("title", /still rendering/);

      const shift = await page.evaluate(() => window.__barShift);
      expect(shift.most, `the bar's and the tabs' layout shifts: ${shift.sources.join(", ")}`).toBeLessThan(1);

      // TAUGHT at four figures, as the engine's status would say it: the bar
      // keeps every part inside the window.
      const { status } = await app.facts();
      await app.inject({ type: "status", status: { ...status, picks: 1280, stars: 0, cuts: 0 } });
      await expect(page.locator("#duel-count")).toHaveText("1280");
      expect(await page.evaluate(PAST_THE_WINDOW), "the bar with TAUGHT at 1280").toEqual([]);
    });

    test(`at ${width} × ${height} a refit in the menu bar overlaps neither the sound in hand, its ▶ nor TAUGHT, and shows no words cut short`, async ({ page, app }) => {
      await page.addInitScript(OFF_APPLE);
      await app.holdRequests("fit");
      await app.boot({ warmed: false });
      await refitHeld(page, app);
      await expect.poll(() => page.evaluate(BAR_WITH_A_JOB), "the bar with the refit up").toEqual({
        form: size.refit,
        shown: size.refit ? "" : "refitting your taste map…",
        words: "refitting your taste map…",
        lamp: true,
        stop: false,
        clash: [],
      });
      // With the words in the slot the lamp is no button (and no Tab reaches
      // one); with the lamp alone, it is the way to them.
      await expect.poll(async () => (await page.evaluate(LAMP)).button, "the lamp with the refit up").toEqual(refitLamp);
    });
  });
}

/** A point in the menu bar with nothing under it: between the wordmark's
 *  box and the next part shown after it. */
const BARE_BAR = () => {
  const brand = document.querySelector(".brand-box").getBoundingClientRect();
  const next = ["#job-slot", ".inhand"].map((sel) => document.querySelector(sel).getBoundingClientRect()).find((r) => r.width > 2);
  return { x: (brand.right + next.left) / 2, y: brand.top + brand.height / 2 };
};

/** What Tab reaches from the lamp's button with no sheet open, kept on the
 *  page: ▶ in the sound in hand (the job slot, ⚡ alone or the lamp alone,
 *  has no stop), or, in Safari, whose Tab passes over buttons, the first knob
 *  after it. */
async function tabFromTheLamp(page) {
  await page.locator("#lamp-btn").focus();
  await page.keyboard.press("Tab");
  await page.evaluate(() => { window.__afterTheLamp = document.activeElement; });
  await expect(page.locator("#lamp-btn"), "Tab from the lamp").not.toBeFocused();
}
/** The lamp and its sheet, and whether the focus is where Tab from the lamp
 *  goes. */
const pastTheSheet = async (page) => ({ ...(await page.evaluate(LAMP)), focus: await page.evaluate(() => document.activeElement === window.__afterTheLamp) });

/** A tap on the lit lamp, timed: whether the sheet was shown by the end of
 *  the click's own task (`inTask`), and how long from the lift to the
 *  frame that shows it, painted (`ms`: the task after that frame, as
 *  cmdk.spec.js times the list), on the page's clock, read as the page
 *  changes rather than by a poll. */
async function lampTapTimed(page) {
  await page.evaluate(() => {
    const T = (window.__lampTimed = { lift: null, at: null, inTask: null });
    const sheet = document.getElementById("job-sheet");
    const shown = () => !sheet.classList.contains("hidden");
    const mo = new MutationObserver(() => {
      if (!shown()) return;
      mo.disconnect();
      requestAnimationFrame(() => {
        const ch = new MessageChannel();
        ch.port1.onmessage = () => { T.at = performance.now(); };
        ch.port2.postMessage(0);
      });
    });
    mo.observe(sheet, { attributes: true, attributeFilter: ["class"] });
    addEventListener("pointerup", (e) => { T.lift = e.timeStamp; }, { capture: true, once: true });
    document.getElementById("lamp-btn").addEventListener("click", () => setTimeout(() => { T.inTask = shown(); }, 0), { once: true });
  });
  await page.locator("#lamp-btn").tap();
  await expect.poll(() => page.evaluate(() => window.__lampTimed.at != null && window.__lampTimed.inTask != null), "the timed tap's sheet").toBe(true);
  return page.evaluate(() => ({ inTask: window.__lampTimed.inTask, ms: window.__lampTimed.at - window.__lampTimed.lift }));
}

// The lamp opens the job (the maintainer's call of 2026-11-01). On a phone
// held upright the slot has no room for a job's words or its STOP: the
// warm start's refit (held from the engine) is the lamp alone, and ⚡
// evolve from this (its walk held, after the refit has landed, and said to
// be stoppable as the worker says it) is ⚡ alone, and on the smallest the
// lamp alone. The slot offers no STOP, not one unseen that the keyboard
// could still reach (it could, at 320 px), and its title names the STOP in
// ⚡'s ▾ on PATCH. The lit lamp is the bar's way to the job's words and its
// STOP. At a desk the slot holds both, and the lamp is no button.
const ZAP_SIZES = [
  { width: 390, height: 844, form: "icon" },
  { width: 375, height: 667, form: "icon" },
  { width: 320, height: 640, form: "none" },
  { width: 412, height: 915, form: "icon" },
];
const REFIT = "refitting your taste map…";
for (const { width, height, form } of ZAP_SIZES) {
  test.describe(`a phone, ${width} × ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: async ({ browserName }, use) => use(browserName !== "firefox") });

    test(`at ${width} × ${height} the lit lamp opens the job's words and its STOP, and nothing in the bar moves as a job comes, opens or goes`, async ({ page, app }) => {
      // The refit: the lamp alone, and its sheet the refit's words with no STOP.
      await app.holdRequests("fit");
      await app.boot({ warmed: false });
      await app.engine((timeout) => expect(page.locator("#warmstart")).not.toHaveClass(/\bhidden\b/, { timeout }));
      const items = page.locator(".warm-cell .warm-item");
      for (const i of [1, 4, 7]) await items.nth(i).click();
      await page.locator("#warm-go").click();
      await expect(page.locator("#job-text")).toHaveText(REFIT);
      const refitSheet = { role: "dialog", named: REFIT, says: "Redrawing your taste from everything you taught it.", stop: false, underBar: true, inside: true };
      // From the keyboard: Enter on the lamp, the focus on the sheet (it has
      // no STOP), and Tab past it closes it and goes on from the lamp.
      await tabFromTheLamp(page);
      await page.locator("#lamp-btn").focus();
      await page.keyboard.press("Enter");
      await expect.poll(() => page.evaluate(LAMP), "the refit's sheet, opened with Enter").toEqual({
        button: { size: "44 × 44", inBar: true, onLamp: true, name: REFIT, expanded: "true" },
        sheet: refitSheet,
        focus: "job-sheet",
      });
      await page.keyboard.press("Tab");
      await expect.poll(() => pastTheSheet(page), "the refit's sheet, Tab past it").toEqual({
        button: { size: "44 × 44", inBar: true, onLamp: true, name: REFIT, expanded: "false" },
        sheet: null,
        focus: true,
      });
      await page.locator("#lamp-btn").tap();
      await expect.poll(() => page.evaluate(LAMP), "the refit's sheet").toEqual({
        button: { size: "44 × 44", inBar: true, onLamp: true, name: REFIT, expanded: "true" },
        sheet: refitSheet,
        focus: "job-sheet",
      });
      // The refit lands with the sheet open: the button and the sheet go,
      // the focus to the wordmark beside the lamp.
      await app.releaseRequests();
      await app.engine((timeout) => expect(page.locator("#wm-lamp")).not.toHaveClass(/\bthinking\b/, { timeout }));
      await expect.poll(() => page.evaluate(LAMP), "the lamp, the refit landed").toEqual({ button: null, sheet: null, focus: "brand" });

      // ⚡, its walk held.
      await app.holdRequests("refine_from");
      await goLevel(page, "patch");
      const name = (await page.locator("#rack-subject").textContent()).trim();
      await app.engine((timeout) => expect(page.locator("#rack-evolve")).toBeEnabled({ timeout }), { ms: 60_000 });
      const before = await page.evaluate(BAR_BOXES);
      await page.locator("#rack-evolve").click();
      const words = `⚡ evolving ${name}`;
      await expect(page.locator("#job-text")).toHaveText(words);
      const [asked] = await app.sent({ type: "refine_from" });
      await app.inject({ type: "evolve_started", seedId: asked.id, stoppable: true });
      await expect(page.locator("#pt-evolve-stop")).not.toHaveClass(/\bhidden\b/);
      await expect.poll(() => page.evaluate(BAR_WITH_A_JOB), "the bar with ⚡ up").toEqual({
        form,
        shown: form === "icon" ? "⚡" : "",
        words,
        lamp: true,
        stop: false,
        clash: [],
      });
      await expect(page.locator("#job-slot")).toHaveAttribute("title", /Stop evolving, in ⚡’s ▾ at PATCH, drops the walk/);
      const says = "⚡ evolve from this is breeding from the sound you’re playing. Stop drops the walk, and nothing is added.";
      const button = { size: "44 × 44", inBar: true, onLamp: true, name: words };
      const sheet = { role: "dialog", named: words, says, stop: true, underBar: true, inside: true };
      await expect.poll(async () => (await page.evaluate(LAMP)).button, "the lamp with ⚡ up").toEqual({ ...button, expanded: "false" });
      expect(await page.evaluate(BAR_BOXES), "the bar with ⚡ up").toEqual(before);

      // A tap on the lamp: its sheet, the focus on the sheet, not parked on
      // STOP, where Space would press it rather than play.
      await page.locator("#lamp-btn").tap();
      await expect.poll(() => page.evaluate(LAMP), "the sheet, tapped open").toEqual({ button: { ...button, expanded: "true" }, sheet, focus: "job-sheet" });
      expect(await page.evaluate(BAR_BOXES), "the bar with the sheet open").toEqual(before);
      // A second tap on the lamp closes it.
      await page.locator("#lamp-btn").tap();
      await expect.poll(() => page.evaluate(LAMP), "the sheet, the lamp tapped again").toEqual({ button: { ...button, expanded: "false" }, sheet: null, focus: "" });
      // A tap on the bar where nothing is closes it, and it stays closed:
      // Safari gives the click of a tap that near to the lamp.
      await page.locator("#lamp-btn").tap();
      await expect.poll(async () => (await page.evaluate(LAMP)).sheet, "the sheet, tapped open again").toEqual(sheet);
      const bare = await page.evaluate(BARE_BAR);
      await page.touchscreen.tap(bare.x, bare.y);
      await expect.poll(async () => (await page.evaluate(LAMP)).sheet, "the sheet, a tap elsewhere").toBeNull();
      await app.quiet();
      expect((await page.evaluate(LAMP)).sheet, "the sheet, once the tap is over").toBeNull();
      // Safari's tap made by hand, so it is held in every browser: the press
      // the bar's, its click the lamp's. The lamp's own press opens it still.
      await page.locator("#lamp-btn").tap();
      await expect.poll(async () => (await page.evaluate(LAMP)).sheet, "the sheet, tapped open a third time").toEqual(sheet);
      await page.locator(".menubar").dispatchEvent("pointerdown");
      await page.locator("#lamp-btn").dispatchEvent("click", { detail: 1 });
      expect((await page.evaluate(LAMP)).sheet, "the sheet, pressed on the bar and clicked on the lamp").toBeNull();
      await page.locator("#lamp-btn").dispatchEvent("pointerdown");
      await page.locator("#lamp-btn").dispatchEvent("click", { detail: 1 });
      expect((await page.evaluate(LAMP)).sheet, "the sheet, pressed and clicked on the lamp").toEqual(sheet);
      await page.locator("#lamp-btn").tap();

      // From the keyboard: Enter on the lamp opens it, the focus on STOP, and
      // Esc closes it, the focus back on the lamp and the model view not
      // raised.
      await page.locator("#lamp-btn").focus();
      await page.keyboard.press("Enter");
      await expect.poll(() => page.evaluate(LAMP), "the sheet, opened with Enter").toEqual({ button: { ...button, expanded: "true" }, sheet, focus: "job-sheet-stop" });
      await page.keyboard.press("Escape");
      await expect.poll(() => page.evaluate(LAMP), "the sheet, closed with Esc").toEqual({ button: { ...button, expanded: "false" }, sheet: null, focus: "lamp-btn" });
      await expect(page.locator("body")).not.toHaveClass(/\bmodel-view\b/);
      // Shift+Tab from STOP closes it, the focus back on the lamp; Tab past
      // STOP closes it and goes on from the lamp to what follows it in the
      // bar (it used to leave the page, the sheet still open).
      await page.keyboard.press("Enter");
      await expect.poll(async () => (await page.evaluate(LAMP)).focus, "the sheet, opened with Enter again").toBe("job-sheet-stop");
      await page.keyboard.press("Shift+Tab");
      await expect.poll(() => page.evaluate(LAMP), "the sheet, Shift+Tab from STOP").toEqual({ button: { ...button, expanded: "false" }, sheet: null, focus: "lamp-btn" });
      await tabFromTheLamp(page);
      await page.locator("#lamp-btn").focus();
      await page.keyboard.press("Enter");
      await expect.poll(async () => (await page.evaluate(LAMP)).focus, "the sheet, opened with Enter once more").toBe("job-sheet-stop");
      await page.keyboard.press("Tab");
      await expect.poll(() => pastTheSheet(page), "the sheet, Tab past STOP").toEqual({ button: { ...button, expanded: "false" }, sheet: null, focus: true });

      // Tapped open, shown in the tap's own task, and how long to its frame.
      const open = await lampTapTimed(page);
      expect(open.inTask, "the sheet shown in the tap's own task").toBe(true);
      app.budget("the lit lamp → its job sheet", open.ms, 100);
      await expect.poll(() => page.evaluate(LAMP), "the sheet, tapped open and timed").toEqual({ button: { ...button, expanded: "true" }, sheet, focus: "job-sheet" });
      // Its STOP asks the engine to stop the walk, as the slot's would, and
      // the sheet stays up until the engine answers.
      await page.locator("#job-sheet-stop").tap();
      await expect.poll(async () => (await app.sent({ type: "refine_from_stop" })).length, "STOP's request").toBe(1);
      await expect.poll(async () => (await page.evaluate(LAMP)).sheet, "the sheet, STOP tapped").toEqual(sheet);

      // The engine's answer to a stopped ⚡, as the worker gives it
      // (worker.js `evolveStop`; the walk itself was held from the engine,
      // and is never let through): the job over, the button and the sheet
      // gone, and the bar where it stood. The focus is nowhere, as a tap on
      // STOP leaves it, or on the wordmark in Safari, where a tap leaves it
      // on the sheet rather than on STOP.
      const facts = await app.facts();
      await app.inject({ type: "evolved_from", seedId: asked.id, childId: 0, reason: "stopped", views: facts.views, status: facts.status, re: asked.rid });
      await expect(page.locator("#wm-lamp")).not.toHaveClass(/\bthinking\b/);
      await expect.poll(() => page.evaluate(LAMP), "the lamp, the job over").toEqual({ button: null, sheet: null, focus: expect.stringMatching(/^(brand)?$/) });
      expect(await page.evaluate(BAR_BOXES), "the bar, the job over").toEqual(before);
    });
  });
}

/** What the slot shows at each frame from now on, kept on the page: each
 *  state of the bar (BAR_WITH_A_JOB) as it differs from the one before. */
const watchTheSlot = (page) => page.evaluate(`(() => {
  const read = ${BAR_WITH_A_JOB};
  const seen = window.__slotSeen = [];
  const each = () => {
    if (window.__slotSeen !== seen) return;
    const now = read();
    if (JSON.stringify(now) !== JSON.stringify(seen.at(-1))) seen.push(now);
    requestAnimationFrame(each);
  };
  each();
})()`);
/** Those states, the watch over. */
const slotSeen = (page) => page.evaluate(() => {
  const seen = window.__slotSeen;
  window.__slotSeen = null;
  return seen;
});

/** From EVOLVE to PERFORM and to TASTE with a job up: the slot is `whole` at
 *  every frame of each move and after it. */
async function leaveEvolve(page, app, whole, job) {
  for (const to of ["perform", "taste"]) {
    await goLevel(page, "evolve");
    await expect.poll(() => page.evaluate(BAR_WITH_A_JOB), `the bar at EVOLVE with ${job} up`).toEqual(whole);
    await watchTheSlot(page);
    await goLevel(page, to);
    await app.quiet();
    expect(await slotSeen(page), `the bar from EVOLVE to ${to} with ${job} up, frame by frame`).toEqual([whole]);
  }
}

for (const { width, height } of [{ width: 1440, height: 900 }, { width: 1100, height: 720 }]) {
  test.describe(`a desk, ${width} × ${height}, EVOLVE left with a job up`, () => {
    test.use({ viewport: { width, height }, hasTouch: false, isMobile: false });

    test(`at ${width} × ${height} a refit's words, and ⚡'s with its STOP, stay in the menu bar as EVOLVE is left`, async ({ page, app }) => {
      await page.addInitScript(OFF_APPLE);
      await app.holdRequests("fit");
      await app.boot({ warmed: false });
      await refitHeld(page, app);
      await leaveEvolve(page, app, { form: "", shown: REFIT, words: REFIT, lamp: true, stop: false, clash: [] }, "a refit");
      await app.releaseRequests();
      await app.engine((timeout) => expect(page.locator("#wm-lamp")).not.toHaveClass(/\bthinking\b/, { timeout }));

      await app.holdRequests("refine_from");
      await goLevel(page, "patch");
      const words = `⚡ evolving ${(await page.locator("#rack-subject").textContent()).trim()}`;
      await app.engine((timeout) => expect(page.locator("#rack-evolve")).toBeEnabled({ timeout }), { ms: 60_000 });
      await page.locator("#rack-evolve").click();
      await expect(page.locator("#job-text")).toHaveText(words);
      const [asked] = await app.sent({ type: "refine_from" });
      await app.inject({ type: "evolve_started", seedId: asked.id, stoppable: true });
      await leaveEvolve(page, app, { form: "", shown: words, words, lamp: true, stop: true, clash: [] }, "⚡");
    });

    test(`at ${width} × ${height} a job that starts as the level's name slides in has its words`, async ({ page, app }) => {
      await page.addInitScript(OFF_APPLE);
      await app.holdRequests("refine");
      await app.boot();
      const words = "⚡ breeding…";
      const whole = { form: "", shown: words, words, lamp: true, stop: false, clash: [] };
      for (const to of ["perform", "taste"]) {
        await goLevel(page, "evolve");
        // The move stopped 60 ms in, and the job started there, in one task:
        // a slow runner is as far into the slide as a fast one.
        const slides = await page.evaluate((level) => {
          document.querySelector(`.rail-stop[data-level="${level}"]`).click();
          const of = [...document.querySelectorAll("#where *")].flatMap((e) => e.getAnimations());
          for (const a of of) { a.pause(); a.currentTime = 60; }
          window.__slides = of;
          const at = document.querySelector("#where .where-n").getBoundingClientRect().left - document.querySelector("#where").getBoundingClientRect().left;
          document.getElementById("evolve-btn").click();
          return { n: of.length, at };
        }, to);
        expect(slides.n, "the level's name and its line, sliding in").toBe(2);
        await expect.poll(() => page.evaluate(BAR_WITH_A_JOB), `a job started 60 ms into the move to ${to}`).toEqual(whole);
        await watchTheSlot(page);
        await page.evaluate(() => window.__slides.forEach((a) => a.play()));
        await app.quiet();
        expect(await slotSeen(page), `the bar as the name lands at ${to}`).toEqual([whole]);
        expect(await page.evaluate(() => document.querySelector("#where .where-n").getBoundingClientRect().left - document.querySelector("#where").getBoundingClientRect().left), "the name, which was right of its place as the job started").toBeLessThan(slides.at - 1);
        await endTheGeneration(page, app);
      }
    });
  });
}

/** The generation held from the engine is over, as the worker says it of one
 *  with nothing to breed toward. */
async function endTheGeneration(page, app) {
  const asked = (await app.sent({ type: "refine" })).at(-1);
  const { views, status } = await app.facts();
  await app.inject({ type: "refined", untaught: true, views, status, re: asked.rid });
  await expect(page.locator("#wm-lamp")).not.toHaveClass(/\bthinking\b/);
}

test.describe("a desk, a generation's words", () => {
  test.use({ viewport: { width: 1400, height: 800 }, hasTouch: false, isMobile: false });

  test("through a generation the level's line goes at most once, and is back once it is over, and its words never turn short and long again", async ({ page, app }) => {
    await page.addInitScript(OFF_APPLE);
    await app.holdRequests("refine");
    await app.boot();
    await goLevel(page, "evolve");
    await page.locator("#evolve-btn").click();
    await expect(page.locator("#job-text")).toHaveText("⚡ breeding…");
    // What the worker says of a generation of ten walks: the children in, and
    // its estimate in ms, which the slot says as about 1 min, about 55 s …
    // about 5 s, almost done, and nothing with the last one in.
    const SAYS = [[0, null], [0, 70_000], [1, 63_000], [2, 54_000], [3, 47_000], [4, 40_000], [5, 33_000], [6, 26_000], [7, 19_000], [8, 12_000], [9, 5_500], [9, 1_500], [10, 0]];
    const LONG = ["", "short", "icon", "none"];
    const went = [];
    const lengths = new Set();
    for (let width = 1400; width >= 720; width -= 40) {
      await page.setViewportSize({ width, height: 800 });
      const seen = [];
      for (const [done, eta] of SAYS) {
        await app.inject({ type: "refine_progress", generation: 1, done, total: 10, eta, farm: true });
        const { form, words, clash } = await page.evaluate(BAR_WITH_A_JOB);
        expect(clash, `the bar at ${width} px, "${words}"`).toEqual([]);
        lengths.add(words.length);
        seen.push({ form, line: (await page.evaluate(LEVEL_LINE)).shows, words });
      }
      const back = seen.filter((s, i) => i && s.line && !seen[i - 1].line);
      expect(back, `the level's line at ${width} px, back with the generation still running`).toEqual([]);
      const longer = seen.filter((s, i) => i && LONG.indexOf(s.form) < LONG.indexOf(seen[i - 1].form));
      expect(longer, `the words at ${width} px, long again after a short one`).toEqual([]);
      went.push(`${width}: ${seen[0].line ? "shown" : "gone"} to ${seen.at(-1).line ? "shown" : "gone"}, ${seen.at(-1).form || "whole"}`);
    }
    // The widths are ones where something gives way, and the words do change.
    // Which widths depends on the name of the sound boot deals.
    expect(lengths.size, "the lengths the words took").toBeGreaterThan(3);
    expect(went.join("\n"), "the line keeps its room somewhere").toMatch(/: shown to shown, whole$/m);
    expect(went.join("\n"), "the line makes way somewhere").toMatch(/ to gone, whole$/m);
    expect(went.join("\n"), "a short word stands in somewhere").toMatch(/, short$/m);

    await endTheGeneration(page, app);
    await page.setViewportSize({ width: 1100, height: 800 });
    await expect.poll(() => page.evaluate(LEVEL_LINE), "what the level is, the generation over").toEqual({ shows: true, cut: false });
  });
});

test.describe("a desk, 1241 × 720", () => {
  // The narrowest window with *Find or do anything* in the bar.
  test.use({ viewport: { width: 1241, height: 720 }, hasTouch: false, isMobile: false });

  test("at 1241 × 720 a refit's words show whole, what the level is makes way for them, and it is back once the refit is over", async ({ page, app }) => {
    await page.addInitScript(OFF_APPLE);
    await app.holdRequests("fit");
    await app.boot({ warmed: false });
    await expect.poll(() => page.evaluate(LEVEL_LINE), "what the level is, with no job").toEqual({ shows: true, cut: false });
    const { "#cmdk-btn": cmdk, "#where .where-n": name } = await page.evaluate(BAR_BOXES);
    await refitHeld(page, app);
    const words = "refitting your taste map…";
    await expect.poll(() => page.evaluate(BAR_WITH_A_JOB), "the bar with the refit up").toEqual({ form: "", shown: words, words, lamp: true, stop: false, clash: [] });
    expect((await page.evaluate(LEVEL_LINE)).shows, "what the level is, with the refit up").toBe(false);
    await expect(page.locator("#where"), "still a screen reader's").toContainText("the sound, under your hands");
    expect(await page.evaluate(BAR_BOXES), "⌘K and the level's name with the refit up").toMatchObject({ "#cmdk-btn": cmdk, "#where .where-n": name });
    await app.releaseRequests();
    await app.engine((timeout) => expect(page.locator("#job-slot")).toHaveClass(/\bhidden\b/, { timeout }));
    await expect.poll(() => page.evaluate(LEVEL_LINE), "what the level is, the refit over").toEqual({ shows: true, cut: false });
  });
});

test.describe("a desk, 1440 × 900", () => {
  // Said, not left to the project: WebKit's is an iPhone's.
  test.use({ viewport: { width: 1440, height: 900 }, hasTouch: false, isMobile: false });

  test("at 1440 × 900 ⚡ in the menu bar has its words and STOP, nothing in the bar moves for it, and the lamp is no button", async ({ page, app }) => {
    await app.holdRequests("refine_from");
    await app.boot({ warmed: false });
    await app.warmStart([1, 4, 7]);
    await goLevel(page, "patch");
    const name = (await page.locator("#rack-subject").textContent()).trim();
    await app.engine((timeout) => expect(page.locator("#rack-evolve")).toBeEnabled({ timeout }), { ms: 60_000 });
    const before = await page.evaluate(BAR_BOXES);
    await page.locator("#rack-evolve").click();
    const words = `⚡ evolving ${name}`;
    await expect(page.locator("#job-text")).toHaveText(words);
    const [asked] = await app.sent({ type: "refine_from" });
    await app.inject({ type: "evolve_started", seedId: asked.id, stoppable: true });
    await expect.poll(() => page.evaluate(BAR_WITH_A_JOB), "the bar with ⚡ up").toEqual({ form: "", shown: words, words, lamp: true, stop: true, clash: [] });
    await expect(page.locator("#job-slot")).toHaveAttribute("title", "⚡ evolve from this is breeding from the sound you’re playing. Stop drops the walk, and nothing is added.");
    await expect(page.locator("#lamp-btn")).toBeHidden();
    expect((await page.evaluate(LAMP)).button, "the lamp at a desk").toBeNull();
    expect(await page.evaluate(BAR_BOXES), "the bar with ⚡ up").toEqual(before);
  });
});
