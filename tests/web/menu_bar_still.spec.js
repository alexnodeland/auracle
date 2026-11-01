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
// to "refittin…".
//
// What this claims, at 1440 × 900, 1280 × 720, 1040 × 800 (the bank's
// narrow column), 820 × 1180 (a tablet, by finger), 390 × 844 and
// 375 × 667:
//
// - With main.js held back until the first frame is drawn (its fonts in),
//   the bar's controls (BANK, the wordmark, ▶, TAUGHT, MODEL, ⌘K), the
//   sound in hand's right edge and the bank's three tab words stand where
//   they stand once the boot is over and the pool whole, to half a pixel,
//   and where they stand while POOL's "+N" says sounds are on their way;
//   and no part of the bar or the tabs is reported moved by the browser (a
//   PerformanceObserver for `layout-shift`: the largest move of any source,
//   under a pixel; the bar's old move was 42 px). The platform is set to
//   Windows, so it reads the same on a Mac and on CI's Linux. Firefox
//   reports no layout shifts: there the boxes are the claim.
// - POOL's "+N" stands inside POOL's own tab: shown on a phone's sheet,
//   where it has the room, and in a bank column, where it has none (at
//   1040 × 800 it fell over SAVED's word), clipped away, with POOL's
//   tooltip saying how many are on their way.
// - With a refit running (the warm start's, held from the engine), the pill
//   holds its ▶, and the pill, the job slot and TAUGHT do not overlap; the
//   slot shows its words whole at a desk, and on a phone nothing but the
//   lamp (the words stay the slot's text, for a screen reader); never words
//   cut short. On a phone, ⚡ evolve from this (its request held) is ⚡
//   alone.
//
// What it does not claim: that nothing else at the level moves at boot
// (PERFORM's own layout settles as its measurements land), or the left
// edges of the sound in hand and the job slot, which move as their words
// do (each grows to the left, so nothing right of it moves).
const { test, expect, goLevel } = require("./fixtures");

/** Off Apple platforms, the bar's boxes at the first frame, and the largest
 *  layout shift of any part of the bar or the bank's tabs, in px. */
const WATCH = `(() => {
  Object.defineProperty(Navigator.prototype, "platform", { configurable: true, get: () => "Win32" });
  Object.defineProperty(Navigator.prototype, "userAgentData", { configurable: true, get: () => ({ platform: "Windows", mobile: false, brands: [] }) });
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
  // The first frame with the page's fonts in (preloaded, they are in by the
  // first frame here; a runner that drew before they came would see their
  // swap, which is not what this is about).
  document.addEventListener("DOMContentLoaded", () => document.fonts.ready.then(() => requestAnimationFrame(() => requestAnimationFrame(() => { window.__barFirst = window.__barBoxes(); }))));
})();`;

// Each size, whether POOL's "+N" has the room to show there (`fresh`), and
// what the job slot shows there for a refit: its words whole (""), or
// nothing but the lamp ("none").
const SIZES = [
  { width: 1440, height: 900, fresh: false, refit: "" },
  { width: 1280, height: 720, fresh: false, refit: "" },
  { width: 1040, height: 800, fresh: false, refit: "" },
  { width: 820, height: 1180, touch: true, fresh: true, refit: "" },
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

/** The menu bar with a job up: the form the slot shows and its words, what
 *  it shows of them, whether the keyboard reaches its STOP, and every clash
 *  (▶ outside the pill, two of the pill, the slot and TAUGHT overlapping,
 *  the words shown cut short). */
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
  const clash = [];
  if (play.left < pill.left - 0.5 || play.right > pill.right + 0.5) clash.push("▶ stands outside the pill");
  const names = Object.keys(parts);
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) if (meets(parts[names[i]], parts[names[j]])) clash.push(`${names[i]} meets ${names[j]}`);
  if (form !== "none" && words.scrollWidth > words.clientWidth + 0.5) clash.push(`the words shown are cut: "${words.textContent}"`);
  // Whether the keyboard reaches the slot's STOP.
  const stop = document.getElementById("job-stop");
  stop.focus();
  const reached = document.activeElement === stop;
  stop.blur();
  return {
    form,
    shown: form === "none" || getComputedStyle(slot).display === "none" ? "" : words.textContent,
    words: document.getElementById("job-text").textContent,
    lamp: document.getElementById("wm-lamp").classList.contains("thinking"),
    stop: reached,
    clash,
  };
};

for (const size of SIZES) {
  const { width, height, touch, phone, fresh } = size;

  test.describe(`${width} × ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: !!touch, isMobile: !!phone });

    test(`at ${width} × ${height} the menu bar's controls and the bank's tabs are where they stay from the first frame, and POOL's +N stands inside its own tab`, async ({ page, app }) => {
      await page.addInitScript(WATCH);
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
    });

    test(`at ${width} × ${height} a refit in the menu bar overlaps neither the sound in hand, its ▶ nor TAUGHT, and shows no words cut short`, async ({ page, app }) => {
      // The warm start's refit held from the engine: the job stays up.
      await app.holdRequests("fit");
      await app.boot({ warmed: false });
      await app.engine((timeout) => expect(page.locator("#warmstart")).not.toHaveClass(/\bhidden\b/, { timeout }));
      const items = page.locator(".warm-cell .warm-item");
      for (const i of [1, 4, 7]) await items.nth(i).click();
      await page.locator("#warm-go").click();
      await expect(page.locator("#job-slot")).not.toHaveClass(/\bhidden\b/);
      await expect.poll(() => page.evaluate(BAR_WITH_A_JOB), "the bar with the refit up").toEqual({
        form: size.refit,
        shown: size.refit ? "" : "refitting your taste map…",
        words: "refitting your taste map…",
        lamp: true,
        stop: false,
        clash: [],
      });
    });
  });
}

// On a phone, ⚡ evolve from this (its walk held from the engine, after the
// warm start's refit has landed, and said to be stoppable as the worker
// says it) is ⚡ alone in the bar, and on the smallest the lamp alone. With
// no room for STOP, the slot offers none: not one unseen that the keyboard
// could still reach (it could, at 320 px), and its title names the STOP in
// ⚡'s ▾ on PATCH instead.
const ZAP_SIZES = [
  { width: 390, height: 844, form: "icon" },
  { width: 375, height: 667, form: "icon" },
  { width: 320, height: 640, form: "none" },
];
for (const { width, height, form } of ZAP_SIZES) {
  test.describe(`a phone, ${width} × ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });

    test(`on a phone at ${width} × ${height} ⚡ in the menu bar is ${form === "icon" ? "its mark" : "the lamp"} alone, clear of the sound in hand and TAUGHT, with no STOP the keyboard can reach unseen`, async ({ page, app }) => {
      await app.holdRequests("refine_from");
      await app.boot({ warmed: false });
      await app.warmStart([1, 4, 7]);
      await goLevel(page, "patch");
      const name = (await page.locator("#rack-subject").textContent()).trim();
      await app.engine((timeout) => expect(page.locator("#rack-evolve")).toBeEnabled({ timeout }), { ms: 60_000 });
      await page.locator("#rack-evolve").click();
      await expect(page.locator("#job-text")).toHaveText(`⚡ evolving ${name}`);
      const [asked] = await app.sent({ type: "refine_from" });
      await app.inject({ type: "evolve_started", seedId: asked.id, stoppable: true });
      await expect(page.locator("#pt-evolve-stop")).not.toHaveClass(/\bhidden\b/);
      await expect.poll(() => page.evaluate(BAR_WITH_A_JOB), "the bar with ⚡ up").toEqual({
        form,
        shown: form === "icon" ? "⚡" : "",
        words: `⚡ evolving ${name}`,
        lamp: true,
        stop: false,
        clash: [],
      });
      await expect(page.locator("#job-slot")).toHaveAttribute("title", /Stop evolving, in ⚡’s ▾ at PATCH, drops the walk/);
    });
  });
}
