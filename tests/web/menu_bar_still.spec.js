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
// What this claims, at 1440 × 900, 1280 × 720, 820 × 1180 (a tablet, by
// finger), 390 × 844 and 375 × 667:
//
// - With main.js held back until the first frame is drawn (its fonts in), the bar's
//   controls (BANK, the wordmark, ▶, TAUGHT, MODEL, ⌘K), the sound in
//   hand's right edge and the bank's three tab words stand where they stand
//   once the boot is over and the pool whole, to half a pixel; and the
//   layout shifts the browser reports for the bar and the tabs (a
//   PerformanceObserver for `layout-shift`, scored per source by the API's
//   own impact × distance) add to under 0.01. The platform is set to
//   Windows, so it reads the same on a Mac and on CI's Linux. Firefox
//   reports no layout shifts: there the boxes are the claim.
// - With a refit running (the warm start's, held from the engine), the pill
//   holds its ▶, and the pill, the job slot and TAUGHT do not overlap; the
//   slot shows its words whole at a desk, and on a phone nothing but the
//   lamp (the words stay the slot's text, for a screen reader); never words
//   cut short. On a phone, ⚡ evolve from this (its request held) is ⚡
//   alone.
//
// What it does not claim: that nothing else at the level moves at boot
// (PERFORM's own layout settles as its measurements land), or the sound in
// hand's left edge, which moves as its name does (it grows to the left, so
// nothing right of it moves).
const { test, expect, goLevel } = require("./fixtures");

/** Off Apple platforms, the bar's boxes at the first frame, and the layout
 *  shifts of the bar and the bank's tabs, scored per source. */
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
  window.__barShift = { score: 0, sources: [] };
  try {
    new PerformanceObserver((list) => {
      const vw = innerWidth, vh = innerHeight;
      for (const e of list.getEntries()) {
        if (e.hadRecentInput) continue;
        for (const s of e.sources || []) {
          const n = s.node && (s.node.nodeType === 1 ? s.node : s.node.parentElement);
          if (!n || !n.closest(".menubar, .bank-tabs")) continue;
          const a = s.previousRect, b = s.currentRect;
          const w = Math.min(vw, Math.max(a.right, b.right)) - Math.max(0, Math.min(a.left, b.left));
          const h = Math.min(vh, Math.max(a.bottom, b.bottom)) - Math.max(0, Math.min(a.top, b.top));
          const moved = Math.max(Math.abs(a.left - b.left), Math.abs(a.top - b.top)) / Math.max(vw, vh);
          window.__barShift.score += (Math.max(0, w) * Math.max(0, h)) / (vw * vh) * moved;
          window.__barShift.sources.push((n.id ? "#" + n.id : n.className) + " at " + Math.round(e.startTime) + " ms");
        }
      }
    }).observe({ type: "layout-shift", buffered: true });
  } catch (_) { /* Firefox reports none */ }
  // The first frame with the page's fonts in (preloaded, they are in by the
  // first frame here; a runner that drew before they came would see their
  // swap, which is not what this is about).
  document.addEventListener("DOMContentLoaded", () => document.fonts.ready.then(() => requestAnimationFrame(() => requestAnimationFrame(() => { window.__barFirst = window.__barBoxes(); }))));
})();`;

// Each size, and what the job slot shows there for a refit: its words whole
// (""), or nothing but the lamp ("none").
const SIZES = [
  { width: 1440, height: 900, refit: "" },
  { width: 1280, height: 720, refit: "" },
  { width: 820, height: 1180, touch: true, refit: "" },
  { width: 390, height: 844, touch: true, phone: true, refit: "none" },
  { width: 375, height: 667, touch: true, phone: true, refit: "none" },
];

/** The menu bar with a job up: the form the slot shows and its words, what
 *  it shows of them, and every clash (▶ outside the pill, two of the pill,
 *  the slot and TAUGHT overlapping, the words shown cut short). */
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
  return {
    form,
    shown: form === "none" || getComputedStyle(slot).display === "none" ? "" : words.textContent,
    words: document.getElementById("job-text").textContent,
    lamp: document.getElementById("wm-lamp").classList.contains("thinking"),
    clash,
  };
};

for (const size of SIZES) {
  const { width, height, touch, phone } = size;

  test.describe(`${width} × ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: !!touch, isMobile: !!phone });

    test(`at ${width} × ${height} the menu bar's controls and the bank's tabs are where they stay from the first frame`, async ({ page, app }) => {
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
      const shift = await page.evaluate(() => window.__barShift);
      expect(shift.score, `the bar's and the tabs' layout shifts: ${shift.sources.join(", ")}`).toBeLessThan(0.01);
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
        clash: [],
      });
    });
  });
}

// On a phone, ⚡ evolve from this (its walk held from the engine, after the
// warm start's refit has landed) is ⚡ alone in the bar.
for (const { width, height } of SIZES.filter((s) => s.phone)) {
  test.describe(`a phone, ${width} × ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });

    test(`on a phone at ${width} × ${height} ⚡ in the menu bar is its mark alone, clear of the sound in hand and TAUGHT`, async ({ page, app }) => {
      await app.holdRequests("refine_from");
      await app.boot({ warmed: false });
      await app.warmStart([1, 4, 7]);
      await goLevel(page, "patch");
      const name = (await page.locator("#rack-subject").textContent()).trim();
      await app.engine((timeout) => expect(page.locator("#rack-evolve")).toBeEnabled({ timeout }), { ms: 60_000 });
      await page.locator("#rack-evolve").click();
      await expect(page.locator("#job-text")).toHaveText(`⚡ evolving ${name}`);
      await expect.poll(() => page.evaluate(BAR_WITH_A_JOB), "the bar with ⚡ up").toEqual({
        form: "icon",
        shown: "⚡",
        words: `⚡ evolving ${name}`,
        lamp: true,
        clash: [],
      });
    });
  });
}
