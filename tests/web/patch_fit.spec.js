// PATCH's fit is readable and a finger's size on every screen (#519), and the
// head and the structure menu stay out of the way (#530).
//
// The sound is LONG_CHAIN, opened from a patch file (`patchAtFit`): seven
// modules, six modulators and the amp, too wide to hold whole at a size you
// can read in a phone's well or a 1440 px screen's. Before #519 the fit held
// it whatever that cost: 0.16× on a phone held upright (its names 2.6 px, its
// sockets 3 px across, the face at OUT 16 × 26 px) and 0.47× at 1440 (names
// 7.9 px).
//
// It is the sound the seeded boot deals (Bright Stab), its knobs rounded, and
// is opened by name because nothing promises a dealt sound its shape: most
// are two to eight modules that fit whole, with no HOLD and no full depth,
// and the nightly hunt, which boots unseeded, was red on them (#621 to #625).
// No preset has it either: at 1440 and at 1280 the widest of them fits
// whole, and none is within a module of the depth ceiling.
//
// What this claims:
//
// - On a phone (390 × 844, touch) the fit prints every module's name at the
//   type floor (`--t-label`, 11 px) or larger, draws no text on the rack
//   smaller than the rack's own smallest type (`--t-rack-micro`, 9 px), and
//   shows where the patch starts (its first module whole, and n › at the
//   well's right edge for the modules past it); every socket, knob and name
//   in the well answers at its middle, never a ⋯'s or a lock's pad; a
//   finger's tap beside an out ○ (not on it) picks its cable up, opening no
//   module's sheet, and every socket it lights answers at its middle (the
//   last module's cable already goes to the amp and has nowhere else to go:
//   a tap beside its out ○, or on it, says so at once, over whatever toast
//   is up, and opens no sheet: First Bass, a preset with that ○ in view); one
//   beside a ⋯ on the rack opens its menu, and one beside a lock locks it,
//   each answered in the tap's own task (and timed, a budget), while a
//   finger on a module's panel beside its ⋯, or on any name in the well,
//   opens that module's sheet and locks nothing; the face at OUT
//   is 44 px or more once the edge has carried the camera to it; and FIT
//   frames the patch as it opened again.
// - At 1440 × 900 the same patch fits with every name at 11 px or larger and
//   no rack text under 9 px, the rest past the right edge, and FIT after a
//   zoom comes back to that fit; a step of the wheel across a tier of the
//   silkscreen is timed in its handler (a budget), and every name is
//   condensed to its room once the rack is at rest.
// - At 1440 the structure menu of a module low in the well and near its
//   right edge (HOLD, where a menu opened down and right from its ⋯ would
//   pass both) opens where it fits, never over the well's foot (the
//   camera, the readout, TEACH) and never past the well's sides (over the
//   levels' rail), by its ⋯ and by F2. A module's whole menu (ten verbs),
//   taller than the well at 1440, at 1280 × 800 and on the phone, stays
//   inside it too, cut to its height: End (or, on the phone, a scroll)
//   brings its last row, delete, in.
// - At 1280 × 800, where the patch is too big to fit, the keys carry the
//   camera along it (End, ←), and an edit made there (that module deleted
//   from its menu) leaves the camera where they put it; another sound too
//   big to fit (TWO_BRANCHES), opened from there, opens where it starts.
// - The head's full depth budget (6/6) is amber at rest, as the tight one is,
//   never red; an edit refused at that ceiling (a second filter in series)
//   is said with the depth it would have made (7), turns that count red, and
//   no other, as the refusal is said (read as it is drawn), and it is amber
//   again after; an edit refused for the size instead turns the size's count
//   red, shown though it is far from its ceiling, and leaves the depth amber.
const { test, expect, bankTab } = require("./fixtures");
const { openPreset, openPatchFile, rackAtRest, settled, walkRightEdge } = require("./patch_page");

const TYPE_FLOOR = 11; // --t-label
const RACK_FLOOR = 9; // --t-rack-micro

/** Too big to fit at every size here, six deep (the ceiling), with a HOLD
 *  low and to the right: what the seeded boot's sound was when these tests
 *  were written (above). */
const LONG_CHAIN = {
  name: "Long Chain",
  tree: {
    amp: { attack: 0.15, decay: 0.12, sustain: 0.56, release: 0.13 },
    root: { Filter: { kind: "SvfHp", cutoff: 0.36, resonance: 0.36, mod_depth: 0.68, modulation: { Op: { kind: "hold", p0: 0.59, p1: 0, input: { Follow: { sens: 0.71, release: 0.83 } } } },
      input: { Filter: { kind: "Ladder", cutoff: 0.63, resonance: 0.18, mod_depth: 0.82, modulation: { Lfo: { wave: "Saw", rate: 0.92 } },
        input: { Delay: { time: 0.92, feedback: 0.39, mix: 0.38, mod_depth: 0.66, modulation: { Steps: { rate: 0.84, length: 0.39, slew: 0.43, values: [0.35, 0.37, 0.32, 0, 0.52, 0.73, 0.7, 0.32] } },
          input: { RingMod: { mix: 0.7,
            a: { Filter: { kind: "SvfBp", cutoff: 0.13, resonance: 0.47, mod_depth: 0.08, modulation: "None",
              input: { Vco: { wave: "Saw", octave: 0, detune: 0.69, mod_depth: 0.89, modulation: { Rand: { rate: 0.57, glide: 0.85 } } } },
            } },
            b: { Supersaw: { octave: -1, detune: 0.92, mix: 0.89, mod_depth: 0.04, modulation: { Env: { attack: 0.02, decay: 0.78 } } } },
          } },
        } },
      } },
    } },
  },
};
/** Another too big to fit at 1280, two branches into a mix where that one is
 *  mostly a chain. */
const TWO_BRANCHES = {
  name: "Two Branches",
  tree: {
    amp: { attack: 0.72, decay: 0.29, sustain: 0.86, release: 0.28 },
    root: { Distortion: { drive: 0.69, tone: 0.57, mode: "Soft", mod_depth: 0.7, modulation: { Op: { kind: "hold", p0: 0.79, p1: 0, input: { Follow: { sens: 0.68, release: 0.05 } } } },
      input: { Mix: { balance: 0.12,
        a: { Vibrato: { rate: 0.11, depth: 0.39, mix: 0.43, mod_depth: 0.41, modulation: { Euclid: { rate: 0.65, steps: 1, pulses: 0.42 } },
          input: { Eq: { low: 0.59, mid: 0, high: 0.06, mod_depth: 0.83, modulation: { Lfo: { wave: "Square", rate: 0.63 } },
            input: { Formant: { vowel: 0.3, shift: 0.06, octave: -2, mod_depth: 0.97, modulation: { Lfo: { wave: "Square", rate: 0.92 } } } },
          } },
        } },
        b: { Mix: { balance: 0.76,
          a: { Filter: { kind: "SvfBp", cutoff: 0.02, resonance: 0.95, mod_depth: 0.87, modulation: "None",
            input: { Pluck: { octave: 0, damping: 0.25, brightness: 0.26, mod_depth: 0.04, modulation: "None" } },
          } },
          b: { Vco: { wave: "Sine", octave: 1, detune: 0.93, mod_depth: 0.63, modulation: { Lfo: { wave: "Saw", rate: 0.79 } } } },
        } },
      } },
    } },
  },
};

/** An out ○ a finger can pick a cable up from: any module's of the signal
 *  path but the last one's (`node`, the tree's root), which already goes to
 *  the amp and has nowhere else to go (main.js `connectTargets`). */
const OUT = '.jack[data-outkey]:not(.modjack):not([data-outkey="node"]) .j-nut';
const LAST_OUT = '.jack[data-outkey="node"] .j-nut';

/** PATCH with LONG_CHAIN on its fit, at rest; its id in the pool. */
async function patchAtFit(app) {
  await app.boot();
  return openPatchFile(app, LONG_CHAIN);
}

/** The rack's text as drawn now: each visible name's size in CSS px, and
 *  every other visible text on the well's screen smaller than `under` px.
 *  ⋯'s and the lock's glyphs are not text to read: a glyph on a control is
 *  sized to its control (accessibility.md § Type size), and theirs to the
 *  pocket on the plate's edge. */
const rackType = (page, under) => page.evaluate((floor) => {
  const svg = document.getElementById("rack-svg");
  const a = svg.getScreenCTM().a;
  const fr = document.getElementById("rack-scroll").getBoundingClientRect();
  const shown = (t) => {
    const cs = getComputedStyle(t);
    if (cs.visibility === "hidden" || cs.display === "none" || !(t.textContent || "").trim()) return false;
    const r = t.getBoundingClientRect();
    return r.width > 0 && r.right > fr.left && r.left < fr.right && r.bottom > fr.top && r.top < fr.bottom;
  };
  const px = (t) => parseFloat(getComputedStyle(t).fontSize) * a;
  return {
    names: [...svg.querySelectorAll(".rack-plates .mod-title")].filter(shown).map((t) => [t.textContent, Math.round(px(t) * 10) / 10]),
    small: [...svg.querySelectorAll("text")].filter((t) => !t.closest(".mod-menu-btn, .mod-lock")).filter(shown).filter((t) => px(t) < floor - 0.05)
      .map((t) => `${t.getAttribute("class") || t.parentNode.getAttribute("class")} "${t.textContent}" ${px(t).toFixed(1)} px`),
  };
}, under);

const viewBox = (page) => page.evaluate(() => document.getElementById("rack-svg").getAttribute("viewBox").split(/\s+/).map(Number));
const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1);

/** Where the structure menu is now: open, clear of the well's foot (the
 *  camera, the readout, TEACH) and below its top, inside its sides; and, cut
 *  to the well, whether its list scrolls and End brings its last row in. With
 *  its whole size, and where the foot and the well's right side are. */
const menuPlace = (page) => page.evaluate(() => {
  const menu = document.getElementById("ctx-menu");
  const m = menu.getBoundingClientRect();
  const foot = document.getElementById("pt-foot").getBoundingClientRect();
  const frame = document.getElementById("rack-frame").getBoundingClientRect();
  return {
    open: m.height > 0,
    clear: m.bottom <= foot.top + 0.5 && m.top >= frame.top - 0.5,
    inside: m.left >= frame.left - 0.5 && m.right <= frame.right + 0.5,
    rows: menu.querySelectorAll(".cm-item").length,
    cut: menu.scrollHeight > menu.clientHeight + 1,
    size: { w: m.width, h: menu.scrollHeight },
    foot: foot.top,
    right: frame.right,
  };
});
/** The last row of the open menu, all of it within the menu's box. */
const lastRowShown = (page) => page.evaluate(() => {
  const menu = document.getElementById("ctx-menu");
  const items = menu.querySelectorAll(".cm-item");
  const r = items[items.length - 1].getBoundingClientRect();
  const m = menu.getBoundingClientRect();
  return { label: items[items.length - 1].firstChild.textContent.trim(), shown: r.top >= m.top - 0.5 && r.bottom <= m.bottom + 0.5 };
});
/** The key of the leftmost module of the signal path (not a modulator, not
 *  the amp) whose plate is whole in the well: its menu has every verb. */
const ordinaryModule = (page) => page.evaluate(() => {
  const f = document.getElementById("rack-scroll").getBoundingClientRect();
  const gs = [...document.querySelectorAll("#rack-svg .rack-plates g[data-key]")].filter((g) => {
    const p = g.querySelector(".mod-plate");
    if (!p || p.classList.contains("modside") || g.getAttribute("data-kind") === "amp") return false;
    const r = p.getBoundingClientRect();
    return r.left >= f.left && r.right <= f.right && r.top >= f.top && r.bottom <= f.bottom;
  });
  gs.sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
  return gs[0]?.getAttribute("data-key") ?? null;
});
/** The rack's own targets in the well (every socket, knob and module name)
 *  whose middle is under a ⋯'s or a lock's pad rather than itself. */
const underPads = (page) => page.evaluate(() => {
  const f = document.getElementById("rack-scroll").getBoundingClientRect();
  const svg = document.getElementById("rack-svg");
  const under = [];
  let checked = 0;
  for (const c of svg.querySelectorAll(".jack .j-nut, [data-addr], .rack-plates .mod-title")) {
    const r = c.getBoundingClientRect();
    if (!r.width || getComputedStyle(c).visibility === "hidden") continue;
    const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
    if (x < f.left || x > f.right || y < f.top || y > f.bottom) continue;
    const hit = document.elementFromPoint(x, y);
    if (!hit || !hit.closest("#rack-svg")) continue; // under the well's own chrome (an edge, the foot)
    checked += 1;
    const pad = hit.closest(".mod-menu-btn, .mod-lock");
    if (pad) under.push(`${c.getAttribute("class")} of ${c.closest("[data-key]")?.getAttribute("data-key")} under ${pad.getAttribute("class")} of ${pad.closest("[data-key]")?.getAttribute("data-key")}`);
  }
  return { checked, under };
});
/** A point of bare panel 14 to 18 px from the middle of one of the rack's
 *  reach targets (`sel`: an out ○'s nut, or ⋯'s or a lock's pad) that
 *  plainly means it, as reach.js reads a finger: every other socket, ⋯ and
 *  lock more than 1.6 times as far. `where` it lies: "off" the plates (on
 *  the rack or a pocket, where ⋯ and the lock reach out), on a "plate"'s
 *  panel (its module's, where they do not), or "any". With its module's
 *  key and name. */
const beside = (page, sel, { where = "any" } = {}) => page.evaluate(([sel, where]) => {
  const f = document.getElementById("rack-scroll").getBoundingClientRect();
  const svg = document.getElementById("rack-svg");
  const mid = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  const all = [...svg.querySelectorAll(".jack .j-nut, .mod-menu-btn > rect, .mod-lock > rect")].map((el) => ({ el, ...mid(el) }));
  for (const s of all.filter((o) => o.el.matches(sel))) {
    for (let a = 0; a < 2 * Math.PI; a += Math.PI / 8) {
      for (const d of [14, 18]) {
        const x = s.x + d * Math.cos(a);
        const y = s.y + d * Math.sin(a);
        if (x < f.left + 4 || x > f.right - 4 || y < f.top + 4 || y > f.bottom - 4) continue;
        const t = document.elementFromPoint(x, y);
        if (!t || !t.closest("#rack-svg") || t.closest("[data-addr], .jack, .mod-menu-btn, .mod-lock, .rack-guess, .ain-ctl, .mod-title")) continue;
        const onPlate = !!t.closest(".rack-plates g[data-key]") && !t.matches(".ctrl-well");
        if ((where === "off" && onPlate) || (where === "plate" && !t.matches(".mod-plate"))) continue;
        if (all.every((o) => o === s || Math.hypot(o.x - x, o.y - y) > 1.6 * d)) {
          const key = s.el.closest("[data-key]").getAttribute("data-key");
          const title = svg.querySelector(`.rack-plates g[data-key="${key}"] .mod-title`)?.textContent ?? "";
          return { x, y, key, title };
        }
      }
    }
  }
  return null;
}, [sel, where]);
/** A finger's tap at (x, y), and what it answered with: whether `sel`
 *  matched once the lift's own task was done (`inTask`), and how long after
 *  the lift it first did (`ms`), both on the page's clock, read as the page
 *  changes (an observer over the document) rather than by a poll. */
async function tapTimed(page, x, y, sel) {
  await page.evaluate((sel) => {
    const T = (window.__tapTimed = { at: null, lift: null, inTask: null });
    const look = () => {
      if (T.at == null && document.querySelector(sel)) T.at = performance.now();
      return T.at != null;
    };
    const mo = new MutationObserver(() => { if (look()) mo.disconnect(); });
    mo.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
    addEventListener("pointerup", (e) => {
      T.lift = e.timeStamp;
      setTimeout(() => { T.inTask = look(); }, 0);
    }, { capture: true, once: true });
  }, sel);
  await page.touchscreen.tap(x, y);
  await expect.poll(() => page.evaluate(() => window.__tapTimed.inTask)).not.toBeNull();
  return page.evaluate(() => ({ inTask: window.__tapTimed.inTask, ms: window.__tapTimed.at - window.__tapTimed.lift }));
}
/** A module's whole menu (ten verbs) from F2 on its plate: inside the well
 *  and clear of its foot, cut to the well where it is taller and scrolled
 *  by End to `delete`. */
async function wholeMenuInTheWell(page) {
  const key = await ordinaryModule(page);
  expect(key, "a module of the signal path, whole in the well").not.toBeNull();
  await page.locator(`#rack-svg .rack-controls g.mod-group[data-key="${key}"]`).focus();
  await page.keyboard.press("F2");
  await expect(page.locator("#ctx-menu")).toBeVisible();
  const at = await menuPlace(page);
  expect(at, `${key}'s menu`).toMatchObject({ open: true, clear: true, inside: true });
  expect(at.rows, `${key}'s menu holds every verb`).toBeGreaterThanOrEqual(9);
  await page.keyboard.press("End");
  await expect(page.locator("#ctx-menu .cm-item").last()).toBeFocused();
  expect(await lastRowShown(page)).toEqual({ label: "delete", shown: true });
  await page.keyboard.press("Escape");
  await expect(page.locator("#ctx-menu")).toBeHidden();
  return at;
}

/** Open the pool's row `id` on PATCH, its rack at rest; its name. */
async function openRow(app, id) {
  const { page } = app;
  const row = page.locator(`#bank-list .bank-item[data-id="${id}"]`).first();
  const name = (await row.locator(".bi-name").textContent()).trim();
  await row.click();
  await app.engine((timeout) => expect(page.locator("#rack-subject")).toHaveText(name, { timeout }), { ms: 60_000 });
  await app.engine((timeout) => rackAtRest(page, { timeout }), { ms: 30_000 });
  return name;
}

test.describe("a phone, 390 × 844", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("PATCH's fit on a phone prints every module's name at the type floor, its targets a finger's size, and pans to the rest", async ({ page, app }) => {
    await patchAtFit(app);
    const type = await rackType(page, RACK_FLOOR);
    expect(type.names.length, "names on the screen").toBeGreaterThan(0);
    for (const [name, px] of type.names) expect(px, `${name}'s size`).toBeGreaterThanOrEqual(TYPE_FLOOR - 0.05);
    expect(type.small, "rack text under the rack's own floor").toEqual([]);
    // Where it starts: the leftmost module whole in the well, the rest past its right edge.
    const first = await page.evaluate(() => {
      const f = document.getElementById("rack-scroll").getBoundingClientRect();
      const rs = [...document.querySelectorAll("#rack-svg .rack-plates g[data-key] .mod-plate")].map((p) => p.getBoundingClientRect());
      const p = rs.sort((a, b) => a.left - b.left)[0];
      return p.left >= f.left - 1 && p.right <= f.right + 1;
    });
    expect(first, "the patch's first module is in the well").toBe(true);
    await expect(page.locator("#pt-edge-l")).toBeHidden();
    await expect(page.locator("#pt-edge-r")).toBeVisible();
    expect(Number(await page.locator("#pt-edge-r b").textContent())).toBeGreaterThan(0);

    // Every socket, knob and module name in the well is its own at its
    // middle: no ⋯'s or lock's pad lies over it (they once grew with the
    // camera, over a neighbour's sockets and their own module's name).
    const targets = await underPads(page);
    expect(targets.under, "targets under a ⋯ or lock").toEqual([]);
    expect(targets.checked, "targets on the screen").toBeGreaterThan(10);

    // A finger's tap beside an out ○, on the panel and not on the socket,
    // picks its cable up; no module's sheet opens.
    const out = await beside(page, OUT);
    expect(out, "a point of panel beside an out ○").not.toBeNull();
    const pick = await tapTimed(page, out.x, out.y, "#rack-svg.wiring");
    expect(pick.inTask, "the cable picked up in the tap's own task").toBe(true);
    app.budget("a tap beside an out ○ → its cable picked up", pick.ms, 100);
    await expect(page.locator("#rack-svg")).toHaveClass(/\bwiring\b/);
    await expect(page.locator("#module-sheet.on")).toHaveCount(0);
    // Every socket it lights is its own at its middle, for the finger that
    // places it.
    const lit = await page.evaluate(() => [...document.querySelectorAll("#rack-svg .jack.legal")].map((j) => {
      const r = j.querySelector(".j-nut").getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { key: j.getAttribute("data-childkey") || j.getAttribute("data-modkey"), own: !hit?.closest("#rack-svg") || hit.closest(".jack") === j };
    }));
    expect(lit.length, "sockets lit").toBeGreaterThan(0);
    expect(lit.filter((j) => !j.own), "lit sockets under something else").toEqual([]);
    await page.keyboard.press("Escape");
    await expect(page.locator("#rack-svg")).not.toHaveClass(/\bwiring\b/);

    // A finger's tap beside a ⋯, on bare rack and plainly meaning it, opens
    // that module's menu, as a tap on it does; no sheet opens.
    const dots = await beside(page, ".mod-menu-btn > rect", { where: "off" });
    expect(dots, "a point of panel beside a ⋯").not.toBeNull();
    const menu = await tapTimed(page, dots.x, dots.y, "#ctx-menu:not(.hidden)");
    expect(menu.inTask, "the menu open in the tap's own task").toBe(true);
    app.budget("a tap beside a ⋯ → its menu open", menu.ms, 100);
    await expect(page.locator("#ctx-menu")).toBeVisible();
    await expect(page.locator("#ctx-menu .cm-title-name")).toHaveText(dots.title);
    await expect(page.locator("#module-sheet.on")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(page.locator("#ctx-menu")).toBeHidden();
    // …and one beside a lock locks its module.
    const lock = await beside(page, ".mod-lock > rect", { where: "off" });
    expect(lock, "a point of panel beside a lock").not.toBeNull();
    const locked = await tapTimed(page, lock.x, lock.y, `#rack-svg g.mod-group[data-key="${lock.key}"] .mod-lock.on`);
    expect(locked.inTask, "the module locked in the tap's own task").toBe(true);
    app.budget("a tap beside a lock → its module locked", locked.ms, 100);
    await expect(page.locator(`#rack-svg g.mod-group[data-key="${lock.key}"] .mod-lock.on`)).toHaveCount(1);
    await expect(page.locator("#module-sheet.on")).toHaveCount(0);

    // A module's panel and its name are the module's: a finger on its panel
    // beside its ⋯, or on its name, opens its settings in the sheet, not the
    // menu, and locks nothing. (A modulator's plate at the fit is little
    // more than its pocket's width; a touch screen's own aim once moved a
    // finger on its name onto its ⋯.)
    const locks = () => page.locator("#rack-svg .mod-lock.on").evaluateAll((ls) => ls.map((l) => l.closest("[data-key]").getAttribute("data-key")));
    const lockedBefore = await locks();
    const sheetOf = async (x, y, title) => {
      // The last sheet gone from over the point (it slides away).
      await expect.poll(() => page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest("#rack-svg"), [x, y])).toBe(true);
      await page.touchscreen.tap(x, y);
      await expect(page.locator("#module-sheet")).toHaveClass(/\bon\b/);
      await expect(page.locator("#module-sheet .ms-name")).toHaveText(title);
      await expect(page.locator("#ctx-menu")).toBeHidden();
      await page.locator("#module-sheet .ms-x").tap();
      await expect(page.locator("#module-sheet")).not.toHaveClass(/\bon\b/);
    };
    const panel = await beside(page, ".mod-menu-btn > rect", { where: "plate" });
    expect(panel, "a point of a plate's panel beside its ⋯").not.toBeNull();
    await sheetOf(panel.x, panel.y, panel.title);
    // Every name in the well, once the sheet has gone from over it.
    const shownNames = () => page.evaluate(() => [...document.querySelectorAll("#rack-svg .rack-plates .mod-title")].map((t) => {
      const r = t.getBoundingClientRect();
      const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
      return { x, y, title: t.textContent, on: !!document.elementFromPoint(x, y)?.closest("#rack-svg") };
    }).filter((n) => n.on));
    await expect.poll(async () => (await shownNames()).length, { message: "names in the well" }).toBeGreaterThan(2);
    for (const n of await shownNames()) await sheetOf(n.x, n.y, n.title);
    expect(await locks(), "the modules locked").toEqual(lockedBefore);

    // The edge carries the camera along, to OUT: the face there is a
    // finger's size. FIT frames the patch as it opened again.
    const fitted = await viewBox(page);
    // Each press brings the nearest module past it to the middle.
    await walkRightEdge(app);
    await expect(page.locator("#pt-edge-r")).toBeHidden();
    await expect.poll(() => page.evaluate(() => {
      const f = document.getElementById("rack-scroll").getBoundingClientRect();
      const p = document.getElementById("rack-play").getBoundingClientRect();
      return p.left >= f.left - 1 && p.right <= f.right + 1 && p.width >= 44 && p.height >= 44;
    }), { message: "the face at OUT, in the well and a finger's size" }).toBe(true);
    await page.locator("#pt-fit").tap();
    await expect.poll(async () => near(await viewBox(page), fitted), { timeout: 5_000 }).toBe(true);
  });

  test("a module's whole structure menu, by a finger on its ⋯, opens inside the well on a phone and scrolls there", async ({ page, app }) => {
    await patchAtFit(app);
    const key = await ordinaryModule(page);
    expect(key, "a module of the signal path, whole in the well").not.toBeNull();
    const dots = await page.locator(`#rack-svg g.mod-group[data-key="${key}"] .mod-menu-btn text`).boundingBox();
    await page.touchscreen.tap(dots.x + dots.width / 2, dots.y + dots.height / 2);
    await expect(page.locator("#ctx-menu")).toBeVisible();
    const at = await menuPlace(page);
    expect(at, `${key}'s menu`).toMatchObject({ open: true, clear: true, inside: true, cut: true });
    expect(at.rows, `${key}'s menu holds every verb`).toBeGreaterThanOrEqual(9);
    // Its list runs on under the fade, to delete.
    await expect(page.locator("#ctx-menu")).toHaveClass(/\bcm-clamped\b/);
    await page.locator("#ctx-menu .cm-item").last().scrollIntoViewIfNeeded();
    expect(await lastRowShown(page)).toEqual({ label: "delete", shown: true });
    await expect(page.locator("#ctx-menu")).not.toHaveClass(/\bcm-clamped\b/);
  });

  test("a finger's tap beside the last module's out ○, or on it, says at once why its cable can't be picked up, over the toast that is up", async ({ page, app }) => {
    await app.boot();
    await openPreset(app, "First Bass", { finger: true });
    const middle = (sel) => page.locator(`#rack-svg ${sel}`).first().evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    // The VCO's cable picked up and put down, twice: two plain remarks in the
    // lane, some eight seconds of it, so one is up when the last ○ is tapped.
    const vco = await middle(OUT);
    const live = await beside(page, OUT);
    expect(live, "a point of panel beside the VCO's out ○").not.toBeNull();
    for (const down of [1, 2]) {
      await page.touchscreen.tap(live.x, live.y);
      await expect(page.locator("#rack-svg"), `the cable picked up, ${down}`).toHaveClass(/\bwiring\b/);
      await page.touchscreen.tap(vco.x, vco.y);
      await expect(page.locator("#rack-svg"), `the cable put down, ${down}`).not.toHaveClass(/\bwiring\b/);
    }

    const last = await beside(page, LAST_OUT);
    expect(last, "a point of panel beside the filter's out ○, the last module's").not.toBeNull();
    await expect(page.locator("#toasts .toast:not(.out):not(.urgent)"), "a plain remark up as the last ○ is tapped").toHaveCount(1);
    const refused = page.locator("#toasts .toast.urgent:not(.out)");
    for (const [where, at] of [["beside", last], ["on", await middle(LAST_OUT)]]) {
      // A refusal still up from the tap before is not this tap's.
      await page.evaluate(() => { for (const t of document.querySelectorAll("#toasts .toast")) t.dataset.seen = ""; });
      const said = await tapTimed(page, at.x, at.y, "#toasts .toast.urgent:not([data-seen])");
      expect(said.inTask, `the refusal said in the task of the tap ${where} it`).toBe(true);
      await expect(refused).toHaveText(/^This is the last module in the chain: its output already goes to the amp/);
      await expect(page.locator("#rack-svg")).not.toHaveClass(/\bwiring\b/);
      await expect(page.locator("#module-sheet.on")).toHaveCount(0);
    }
  });
});

// Glass Pad's LFO drives its filter, and its other modules would take it too.
// Its cable let go where it already is: that is the reason to give, not that
// nothing else takes one.
test("a modulator's cable let go on the module it already drives says that at once, on its slot or on its panel", async ({ page, app }) => {
  await app.boot();
  await openPreset(app, "Glass Pad");
  const middle = (sel) => page.locator(`#rack-svg ${sel}`).first().evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  const out = await middle('.jack[data-outkey="node/0/m"] .j-nut');
  const slot = await middle('.jack[data-modkey="node/0"] .j-nut');
  const name = await middle('.rack-plates g[data-key="node/0"] .mod-title');
  await expect(page.locator("#rack-svg .jack[data-modkey]"), "somewhere else it could go").not.toHaveCount(1);
  for (const [where, at] of [["its slot", slot], ["its panel", name]]) {
    await page.evaluate(() => { for (const t of document.querySelectorAll("#toasts .toast")) t.dataset.seen = ""; });
    await page.mouse.move(out.x, out.y);
    await page.mouse.down();
    await page.mouse.move((out.x + at.x) / 2 + 12, (out.y + at.y) / 2 + 12, { steps: 4 });
    await page.mouse.move(at.x, at.y, { steps: 4 });
    // Read in the task of the release: what the page says by its end.
    await page.evaluate(() => {
      window.__said = null;
      addEventListener("pointerup", () => queueMicrotask(() => {
        window.__said = document.querySelector("#toasts .toast.urgent:not([data-seen])")?.textContent || "nothing";
      }), { once: true });
    });
    await page.mouse.up();
    await expect.poll(() => page.evaluate(() => window.__said), { message: `let go on ${where}` }).toMatch(/ is where this modulator already is\. Drop it on another module’s mod ○\./);
  }
});

test("PATCH's fit at 1440 prints every module's name at the type floor, and FIT comes back to it", async ({ page, app }) => {
  await patchAtFit(app);
  const type = await rackType(page, RACK_FLOOR);
  expect(type.names.length, "names on the screen").toBeGreaterThan(6);
  for (const [name, px] of type.names) expect(px, `${name}'s size`).toBeGreaterThanOrEqual(TYPE_FLOOR - 0.05);
  expect(type.small, "rack text under the rack's own floor").toEqual([]);
  await expect(page.locator("#pt-edge-r")).toBeVisible();
  const fitted = await viewBox(page);
  await page.locator("#pt-zoom-out").click();
  await expect.poll(async () => near(await viewBox(page), fitted)).toBe(false);
  await page.locator("#pt-fit").click();
  await expect.poll(async () => near(await viewBox(page), fitted), { timeout: 5_000 }).toBe(true);

  // A step of the wheel in, from the fit, across a tier of the silkscreen:
  // answered in its own handler without laying the page out for the names
  // (timed, a budget of a frame), and once the rack is at rest every name
  // is condensed to its room again at its new size.
  await app.engine((timeout) => rackAtRest(page, { timeout }), { ms: 30_000 });
  const step = await page.evaluate(async () => {
    const el = document.getElementById("rack-scroll");
    const svg = document.getElementById("rack-svg");
    const r = el.getBoundingClientRect();
    const tiers = svg.dataset.illegible;
    for (let i = 0; i < 24; i++) {
      const t0 = performance.now();
      el.dispatchEvent(new WheelEvent("wheel", { deltaY: -12, ctrlKey: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, cancelable: true }));
      const ms = performance.now() - t0;
      if (svg.dataset.illegible !== tiers) return { ms, from: tiers, to: svg.dataset.illegible };
      await new Promise((d) => requestAnimationFrame(() => requestAnimationFrame(d)));
    }
    return null;
  });
  expect(step, "a wheel step that crosses a tier").not.toBeNull();
  app.budget(`a zoom step across a silkscreen tier (${step.from} → ${step.to}): its handler`, step.ms, 16);
  await app.engine((timeout) => rackAtRest(page, { timeout }), { ms: 30_000 });
  const over = await page.evaluate(() => [...document.querySelectorAll("#rack-svg .rack-plates .mod-title")]
    .filter((t) => Number(t.dataset.fit || 0) > 0 && t.getBBox().width > Number(t.dataset.fit) + 1)
    .map((t) => `${t.textContent} ${t.getBBox().width.toFixed(1)} of ${t.dataset.fit}`));
  expect(over, "names past their room").toEqual([]);
});

test("the structure menu opens inside the well, clear of its foot, and a module's whole menu scrolls there", async ({ page, app }) => {
  await patchAtFit(app);
  // By its ⋯: select HOLD, low in the well and near its right edge, with a
  // press on its plate, then its ⋯.
  const plate = page.locator('#rack-svg .rack-plates g[data-kind="hold"] .mod-plate').first();
  const b = await plate.boundingBox();
  await page.mouse.click(b.x + 8, b.y + b.height - 6);
  await expect(page.locator('#rack-svg .rack-plates g[data-kind="hold"].selected')).toHaveCount(1);
  const dots = await page.locator('#rack-svg g.mod-group[data-kind="hold"] .mod-menu-btn text').boundingBox();
  await page.mouse.click(dots.x + dots.width / 2, dots.y + dots.height / 2);
  await expect(page.locator("#ctx-menu")).toBeVisible();
  const at = await menuPlace(page);
  expect(at).toMatchObject({ open: true, clear: true, inside: true });
  // Opened down and right from its ⋯, it would have passed both.
  expect(dots.y + at.size.h, "HOLD is low in the well for its menu").toBeGreaterThan(at.foot);
  expect(dots.x + at.size.w, "HOLD is near the well's right side for its menu").toBeGreaterThan(at.right);
  await page.keyboard.press("Escape");
  await expect(page.locator("#ctx-menu")).toBeHidden();
  // By F2 on the plate.
  await page.locator('#rack-svg .rack-controls g.mod-group[data-kind="hold"]').focus();
  await page.keyboard.press("F2");
  await expect(page.locator("#ctx-menu")).toBeVisible();
  expect(await menuPlace(page)).toMatchObject({ open: true, clear: true, inside: true });
  await page.keyboard.press("Escape");
  await expect(page.locator("#ctx-menu")).toBeHidden();
  // A module of the signal path: ten verbs, taller than the well here.
  expect((await wholeMenuInTheWell(page)).cut, "the whole menu, cut to the well").toBe(true);
});

test.describe("a laptop, 1280 × 800", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("a module's whole structure menu scrolls inside the well on a laptop, clear of its foot", async ({ page, app }) => {
    await patchAtFit(app);
    expect((await wholeMenuInTheWell(page)).cut, "the whole menu, cut to the well").toBe(true);
  });

  test("an edit made from the keys far along a patch too big to fit leaves the camera there, and another sound opens where it starts", async ({ page, app }) => {
    const home = await patchAtFit(app);
    const atRest = () => app.engine((timeout) => rackAtRest(page, { timeout }), { ms: 30_000 });
    const big = await openPatchFile(app, TWO_BRANCHES);
    await expect(page.locator("#pt-edge-r"), "another sound too big to fit at 1280").toBeVisible();
    await bankTab(page, "pool");
    await openRow(app, home);
    await expect(page.locator("#pt-edge-l")).toBeHidden();
    await expect(page.locator("#pt-edge-r"), "a patch too big to fit at 1280").toBeVisible();

    // The keys carry the camera to the end of the patch, and back one module.
    await page.locator("#rack-svg .rack-controls g.mod-group").first().focus();
    await page.keyboard.press("End");
    await atRest();
    await page.keyboard.press("ArrowLeft");
    await atRest();
    await expect(page.locator("#pt-edge-l")).toBeVisible();
    const aimed = await viewBox(page);
    // That module deleted from its menu: the camera stays where the keys put it.
    await page.keyboard.press("F2");
    await page.locator("#ctx-menu .cm-item", { hasText: /^delete/ }).click();
    await settled(app);
    await atRest();
    const after = await viewBox(page);
    expect(Math.abs(after[0] - aimed[0]), `the camera's x, ${aimed[0].toFixed(0)} before the edit and ${after[0].toFixed(0)} after`).toBeLessThan(1);
    expect(Math.abs(after[2] - aimed[2]), "the camera's zoom").toBeLessThan(1);
    await expect(page.locator("#pt-edge-l")).toBeVisible();

    // Another sound, from there, opens where it starts.
    await openRow(app, big);
    await expect(page.locator("#pt-edge-l")).toBeHidden();
    await expect(page.locator("#pt-edge-r")).toBeVisible();
  });
});

test("a full depth budget is amber at rest, and red only while an edit refused at it is said", async ({ page, app }) => {
  // Every count the head draws in red, as it is drawn: read in the task that
  // drew it, on the app's clock, not by a poll that may come after the
  // refusal has been said and the red has gone (ADR-022).
  await page.addInitScript(() => {
    window.__budgetRed = [];
    document.addEventListener("DOMContentLoaded", () => {
      const el = document.getElementById("budget");
      new MutationObserver(() => {
        const red = [...el.querySelectorAll(".bg-cell.refused")].map((c) => ({ text: c.textContent, color: getComputedStyle(c).color }));
        if (red.length) window.__budgetRed.push(red);
      }).observe(el, { childList: true, subtree: true });
    });
  });
  await patchAtFit(app);
  const ink = (v) => page.evaluate((name) => {
    const s = document.createElement("span");
    s.style.color = `var(${name})`;
    document.body.appendChild(s);
    const c = getComputedStyle(s).color;
    s.remove();
    return c;
  }, v);
  const [amber, red] = [await ink("--phos-b"), await ink("--led-red")];
  const depth = page.locator("#budget .bg-cell", { hasText: /\d+\/\d+ depth/ }).filter({ hasNotText: "mod" });
  await expect(depth).toHaveText("6/6 depth");
  await expect(depth).toHaveClass(/\bfull\b/);
  await expect(depth).toHaveCSS("color", amber);
  await expect(depth.locator("b")).toHaveCSS("color", amber);
  expect(await page.evaluate(() => window.__budgetRed), "red at rest").toEqual([]);
  // A second filter in series after the first one (its ⋯'s duplicate) would
  // make the patch seven deep: refused, and said, with the size and the
  // depth it would have had.
  const first = await page.evaluate(() => {
    const gs = [...document.querySelectorAll('#rack-svg .rack-controls g.mod-group[data-kind="filter"]')];
    gs.sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
    return gs[0].getAttribute("data-key");
  });
  await page.locator(`#rack-svg .rack-controls g.mod-group[data-key="${first}"]`).focus();
  await page.keyboard.press("F2");
  await page.locator("#ctx-menu .cm-item", { hasText: /^duplicate/ }).click();
  await app.toast(/didn’t happen: the patch would pass its limits \(\d+ modules, depth 7\)/);
  // The depth, and only the depth (the size is nowhere near its ceiling),
  // went red as the refusal was said.
  expect(await page.evaluate(() => window.__budgetRed[0]), "the counts drawn red").toEqual([{ text: "6/6 depth", color: red }]);
  // Amber again once the refusal has been said.
  await expect(depth).not.toHaveClass(/\brefused\b/, { timeout: 15_000 });
  await expect(depth).toHaveCSS("color", amber);
  await expect(page.locator("#budget .bg-cell.refused")).toHaveCount(0);

  // Refused for the size instead, as the engine refuses an edit to a patch
  // of 24 modules (answered here, for this patch is nowhere near): the size
  // goes red, shown though it is not near its ceiling, and the full depth
  // stays amber.
  const before = await page.evaluate(() => window.__budgetRed.length);
  await app.answer("edit_set_tree", { type: "edit_rejected", error: "the patch would pass its limits (25 modules, depth 6)" });
  await page.locator(`#rack-svg .rack-controls g.mod-group[data-key="${first}"]`).focus();
  await page.keyboard.press("F2");
  await page.locator("#ctx-menu .cm-item", { hasText: /^duplicate/ }).click();
  await app.toast(/didn’t happen: the patch would pass its limits \(25 modules, depth 6\)/);
  expect(await page.evaluate((k) => window.__budgetRed[k], before), "the counts drawn red").toEqual([{ text: expect.stringMatching(/^\d+\/24 modules$/), color: red }]);
  await expect(depth).toHaveCSS("color", amber);
});
