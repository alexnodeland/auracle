// The parts every screen's controls are to be made of (RFC-012, #688), on the
// page that shows them all: apps/web/parts.html. No engine is booted, so each
// test is a page load.
//
// What it holds, by measure:
// - what each part paints, under a mouse and under a finger, at Safari's own
//   sizes; that neighbors' centers are 44 px apart under a finger and each
//   control answers across 44 px of its own; and that under a mouse a control
//   answers only where it is painted;
// - contrast, read off the painted pixels: a word 4.5:1 and a mark of state
//   3:1, over the background and over solid green, amber and white, in plain
//   and in glass (but for a refused button's edge on glass: the background and
//   the dimmed white keys); that glass is asked for, put away with everything it changes
//   when a system wants plain, and in Chromium that its blur is painted
//   (Playwright's WebKit and its Firefox without a window paint none on any
//   page, whatever the computed style says);
// - that each state has a shape and not only a color, with forced colors too;
// - that text 25% larger is not cut;
// - that a sheet is put away whole and at once, whatever closes it: opened
//   again in the same go it works, it takes the keyboard back only where nothing
//   else has it, and it stands by its button, or where that was;
// - what the keyboard does on each part, and that Tab never lands under the
//   page's header;
// - that a press means what the button said as the press began, by a mouse, a
//   finger, a second finger (beside the app's own rule for one, taps.js, too)
//   and a key, and that what is left of it goes nowhere;
// - that the page's timing says so when there is no glass to time.
//
// What it does not claim: how glass feels on a slow machine (the page's own
// timing is for that), nor anything of a screen that uses the parts.
const { test, expect } = require("./fixtures");

test.use({ consoleErrors: true });

// The project's profile may be a phone's (AURACLE_BROWSER=webkit), so each
// group says which it is. Firefox has no `isMobile`.
const DESK = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, hasTouch: false, isMobile: false };
const phone = (width, height) => ({ viewport: { width, height }, hasTouch: true, isMobile: async ({ browserName }, use) => use(browserName !== "firefox") });
// A phone's page as Safari leaves it, upright and on its side.
const PHONES = [[402, 725], [375, 547], [874, 330], [667, 331]];

// What each part paints, in px. A row and a field are a finger tall
// themselves: an area drawn outside a box is clipped inside what scrolls, and
// a field can have none.
const PAINTED = {
  button: [36], "small button": [28], "text button": [28], close: [28], "round button": [36], "filled button": [36], capsule: [36], "part of a capsule": [34], running: [36],
  "segmented switch": [36], blend: [36], half: [28], "bar of places": [36], place: [28], "on/off switch": [24], field: [36], row: [36],
};
const PAINTED_TOUCH = { ...PAINTED, field: [44], row: [44] };
// A sheet has a handle where it comes up from the bottom.
const PAINTED_UPRIGHT = { ...PAINTED_TOUCH, handle: [24] };

/** What the tests read, put in the page before it loads. */
const READERS = () => {
  const KINDS = [
    ["half", ".segment button"], ["place", ".places button"], ["segmented switch", ".segment"], ["blend", ".blend"], ["bar of places", ".places"],
    ["part of a capsule", "div.capsule > button"], ["capsule", ".capsule"], ["running", ".running, div.running > .stop"], ["text button", ".btn.text"], ["close", ".btn.close"], ["small button", ".btn.small"], ["round button", ".btn.round"],
    ["filled button", ".btn.go"], ["button", ".btn"], ["on/off switch", ".toggle-in"], ["field", ".field"], ["row", ".row"], ["handle", ".grab"],
  ];
  const kind = (e) => KINDS.find(([, q]) => e.matches(q))[0];
  const name = (e) => `${kind(e)} ${(e.ariaLabel || e.placeholder || e.textContent).trim().replace(/\s+/g, " ").slice(0, 24)}`;
  const shown = (e) => e.getClientRects().length > 0;
  const all = () => [...document.querySelectorAll(KINDS.map(([, q]) => q).join())].filter(shown);
  // What a press lands on: not the bar round its halves, nor the box round ▶
  // and a name, nor what runs with no Stop, nor a switch in a row, whose row
  // is pressed. A sheet's handle is pulled: its height is held.
  const targets = () => all().filter((e) => !e.matches(".segment, .places, div.capsule, div.running, .row .toggle-in, .grab"));
  const owns = (e, x, y) => { const t = document.elementFromPoint(x, y); return !!t && e.contains(t); };
  // A Stop in what runs is pressed anywhere on it.
  const boxOf = (e) => (e.closest("div.running") ?? e).getBoundingClientRect();
  const center = (e) => { const r = boxOf(e); return { x: r.x + r.width / 2, y: r.y + r.height / 2, r }; };
  const round = (x) => Math.round(x * 10) / 10;
  const heights = () => {
    const by = {};
    for (const e of all()) (by[kind(e)] ||= new Set()).add(round(boxOf(e).height));
    return Object.fromEntries(Object.entries(by).map(([k, v]) => [k, [...v].sort((a, b) => a - b)]));
  };

  /** Heights, the nearest two centers, and who does not answer across 44 px. */
  const finger = () => {
    const at = targets().map((e) => ({ e, x: center(e).x + scrollX, y: center(e).y + scrollY }));
    let nearest = { apart: Infinity };
    at.forEach((a, i) => at.slice(i + 1).forEach((b) => {
      const apart = Math.hypot(a.x - b.x, a.y - b.y);
      if (apart < nearest.apart) nearest = { apart, between: `${name(a.e)} / ${name(b.e)}` };
    }));
    // How far from its center a control still answers each way, looked for from
    // 20 to 23 px. A box can stand on a fraction of a pixel, where a press is
    // taken to a whole one, so 43 of the 44 is all of it (the 1 px border left
    // out on both sides would be 42).
    const reach = (e, x, y, dx, dy) => { let d = 0; for (let t = 20; t <= 23 && owns(e, x + dx * t, y + dy * t); t += 0.5) d = t; return d; };
    const short = targets().filter((e) => {
      e.scrollIntoView({ block: "center" });
      const { x, y } = center(e);
      const across = reach(e, x, y, -1, 0) + reach(e, x, y, 1, 0), up = reach(e, x, y, 0, -1) + reach(e, x, y, 0, 1);
      return across < 43 || up < 43 || [-20, 20].some((dx) => [-20, 20].some((dy) => !owns(e, x + dx, y + dy)));
    }).map(name);
    return { coarse: matchMedia("(pointer: coarse)").matches, measured: at.length, heights: heights(), nearest: { ...nearest, apart: round(nearest.apart) }, short };
  };

  /** Heights, and who answers a mouse 2 px outside what it paints. */
  const mouse = () => {
    const beyond = targets().filter((e) => {
      e.scrollIntoView({ block: "center" });
      const { x, y, r } = center(e);
      return !owns(e, x, y) || owns(e, x, r.top - 2) || owns(e, x, r.bottom + 2) || owns(e, r.left - 2, y) || owns(e, r.right + 2, y);
    }).map(name);
    return { coarse: matchMedia("(pointer: coarse)").matches, measured: targets().length, heights: heights(), beyond };
  };

  // ── contrast: every word and mark on the four grounds, its color as it is
  // set, then the pixels it stands on once the words and marks are hidden
  const css = (e, p) => getComputedStyle(e, p);
  let inks = [];
  /** `edged`: the grounds a refused part's edge is measured on. */
  const inkedOn = (edged) => {
    inks = [];
    const add = (e, what, floor, color, r) => inks.push({ what: `${what} over ${e.closest(".on").querySelector("small").textContent}`, floor, color, x: r.x, y: r.y, w: r.width, h: r.height });
    for (const on of document.querySelectorAll("#grounds .on")) {
      const words = document.createTreeWalker(on, NodeFilter.SHOW_TEXT);
      for (let n = words.nextNode(); n; n = words.nextNode()) {
        const e = n.parentElement;
        if (!n.data.trim() || e.matches("small") || !shown(e)) continue;
        const line = document.createRange();
        line.selectNodeContents(n);
        add(e, `the word ${n.data.trim()}`, 4.5, css(e).color, line.getBoundingClientRect());
      }
      for (const e of [...on.querySelectorAll(".field")].filter(shown)) {
        const { x, y } = center(e);
        add(e, "a field's hint", 4.5, css(e, "::placeholder").color, { x: x - 20, y: y - 10, width: 40, height: 20 });
      }
      // A capsule's picture is a drawing, not a mark of the control's.
      for (const e of [...on.querySelectorAll("svg:not(.pic)")].filter(shown)) add(e, "an icon", 3, css(e).color, e.getBoundingClientRect());
      for (const e of [...on.querySelectorAll(".btn.close")].filter(shown)) {
        const { x, y } = center(e);
        add(e, "the cross of a Close", 3, css(e, "::before").borderTopColor, { x: x - 5, y: y - 5, width: 10, height: 10 });
      }
      for (const e of [...on.querySelectorAll('[aria-pressed="true"], [aria-current="true"], [aria-current="location"], .playing')].filter(shown)) {
        const line = css(e, "::before"), { x, y, r } = center(e);
        add(e, `the line of ${name(e)}`, 3, parseFloat(line.borderTopWidth) ? line.borderTopColor : line.borderLeftColor, { x: x - r.width / 4, y: y - r.height / 4, width: r.width / 2, height: r.height / 2 });
      }
      for (const e of [...on.querySelectorAll('[aria-disabled="true"], :disabled')].filter((e) => on.matches(edged) && shown(e))) {
        // A row of pixels from its top edge and one from its foot: glass is lit.
        const { r } = center(e), top = Math.round(r.top), foot = Math.round(r.bottom) - 1;
        for (const y of [top, foot]) add(e, `the edge of ${name(e)}`, 3, css(e).borderTopColor, { x: r.x + r.width / 4, y, width: r.width / 2, height: 1 });
      }
      for (const e of [...on.querySelectorAll(".toggle-in")].filter(shown)) {
        const { x, y } = center(e);
        add(e, `the knob of ${name(e)}`, 3, css(e, "::after").borderTopColor, { x: x - 16, y: y - 7, width: 32, height: 14 });
      }
    }
    document.head.append(Object.assign(document.createElement("style"), {
      textContent: "#grounds * { color: transparent !important; } #grounds .field::placeholder { color: transparent !important; } #grounds svg { visibility: hidden; } #grounds :is(button, .toggle-in)::before, #grounds .toggle-in::after { visibility: hidden; } #grounds :is([aria-disabled=\"true\"], :disabled) { border-color: transparent !important; }",
    }));
  };
  const lum = ([r, g, b]) => { const f = (v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((p, q) => q - p); return (hi + 0.05) / (lo + 0.05); };
  const contrast = async (png) => {
    const bmp = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
    const g = Object.assign(document.createElement("canvas"), { width: bmp.width, height: bmp.height }).getContext("2d", { willReadFrequently: true });
    g.drawImage(bmp, 0, 0);
    const px = (x, y, w = 1, h = 1) => g.getImageData(Math.floor(x), Math.floor(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))).data;
    const read = inks.map((k) => {
      const [r, g, b, a = 1] = k.color.match(/[\d.]+/g).map(Number), d = px(k.x, k.y, k.w, k.h);
      let least = Infinity;
      for (let i = 0; i < d.length; i += 4) {
        const under = [d[i], d[i + 1], d[i + 2]];
        least = Math.min(least, ratio([r, g, b].map((v, j) => v * a + under[j] * (1 - a)), under));
      }
      return { ...k, least };
    });
    const least = (floor) => Math.min(...read.filter((k) => k.floor === floor).map((k) => k.least));
    return {
      // The ground itself, just inside each card, as the picture has it.
      grounds: [...document.querySelectorAll("#grounds .on")].map((on) => { const r = on.getBoundingClientRect(); return [...px(r.x + r.width / 2, r.y + 8)].slice(0, 3); }),
      words: read.filter((k) => k.floor === 4.5).length,
      marks: read.filter((k) => k.floor === 3).length,
      least: { word: Math.round(least(4.5) * 100) / 100, mark: Math.round(least(3) * 100) / 100 },
      low: read.filter((k) => !(k.least >= k.floor)).map((k) => `${k.what}: ${k.least.toFixed(2)}`),
    };
  };

  /** Each state beside the same part without it, by shape: the color left out. */
  const shapes = () => {
    const on = document.querySelector("#grounds .on");
    const one = (q) => { const e = on.querySelector(q) || document.querySelector(`#states ${q}`); if (!e) throw new Error(`no ${q}`); return e; };
    const shape = (q) => {
      const e = one(q), of = (p) => { const s = css(e, p); return [s.content, s.borderTopStyle, s.borderTopWidth, s.borderLeftWidth, s.transform, s.width, s.height].join(" "); };
      return [css(e).borderTopStyle, css(e).borderTopWidth, of("::before"), of("::after")].join(" | ");
    };
    const told = {
      "a pressed half": ['.segment button[aria-pressed="true"]', '.segment button[aria-pressed="false"]'],
      "the place you are at": ['.places button[aria-current="location"]', ".places button:not([aria-current])"],
      "the end the blend is at": ['.blend[data-at="yours"] .thumb', '.blend[data-at="between"] .thumb'],
      "a button that is on": ['.btn.round[aria-pressed="true"]', ".btn.round:not([aria-pressed])"],
      "a refused button": ['.btn[aria-disabled="true"]', ".btn:not([aria-disabled], .go, .round, .small, .text, .close)"],
      "a refused filled one": [".btn.go:disabled", ".btn.go:enabled"],
      "a button that plays": [".btn.flat.playing", ".btn.is-offer"],
      "one pressed before its sound came": [".btn.pending", ".btn.is-offer"],
      "a switch that is on": [".toggle-in:checked", ".toggle-in:not(:checked)"],
      "the current row": ['.row[aria-current="true"]', "button.row:not([aria-current], [aria-disabled])"],
      "a refused row": ['.row[aria-disabled="true"]', "button.row:not([aria-current], [aria-disabled])"],
    };
    return {
      forced: matchMedia("(forced-colors: active)").matches,
      blurred: all().filter((e) => (css(e).backdropFilter || css(e).webkitBackdropFilter || "none") !== "none").length,
      byColorAlone: Object.entries(told).filter(([, [a, b]]) => shape(a) === shape(b)).map(([k]) => k),
      unedged: all().filter((e) => e.matches(".btn, .segment, .blend, .places, .capsule, .running, .field, .toggle-in") && !parseFloat(css(e).borderTopWidth)).map(name),
    };
  };

  /** Words outside the control they are in, and controls off the screen. */
  const cut = () => {
    // The width the page is laid out in: a phone's `innerWidth` grows to fit
    // what runs off it.
    const out = [], wide = document.documentElement.clientWidth;
    for (const e of targets()) {
      const box = e.getBoundingClientRect(), words = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
      if (box.left < 0 || box.right > wide) out.push(`${name(e)} is off the screen`);
      for (let n = words.nextNode(); n; n = words.nextNode()) {
        if (!n.data.trim() || !shown(n.parentElement)) continue;
        const line = document.createRange();
        line.selectNodeContents(n);
        // A capsule's long name ends in an ellipsis, inside its own box. The
        // height is the line's, 1.2 of the type: a range's is the font's whole
        // box, with room no letter uses.
        const r = (n.parentElement.closest(".name") ?? line).getBoundingClientRect();
        const mid = r.top + r.height / 2, half = parseFloat(css(n.parentElement).fontSize) * 0.6;
        if (r.left < box.left || r.right > box.right || mid - half < box.top || mid + half > box.bottom) out.push(`${name(e)} cuts ${n.data.trim()}`);
      }
    }
    return { measured: targets().length, text: css(document.querySelector(".btn")).fontSize, sideways: document.documentElement.scrollWidth - wide, heights: heights(), out };
  };

  /** The control the keyboard is on, whether that shows, and whether the
   *  page's header, or the window's end, covers it. */
  const focused = () => {
    // The blend's own slider has the keyboard, under what is drawn and ringed.
    const e = document.activeElement.closest(".blend") ?? document.activeElement, r = e.getBoundingClientRect(), s = css(e);
    const inTop = !!e.closest(".top");
    return {
      kind: e.matches(KINDS.map(([, q]) => q).join()) ? kind(e) : e.tagName,
      name: (e.ariaLabel || e.textContent).trim(),
      first: e === document.querySelector("#look button"),
      ring: s.outlineStyle === "solid" && parseFloat(s.outlineWidth) >= 2,
      covered: !inTop && (r.top < document.querySelector(".top").getBoundingClientRect().bottom || r.bottom > innerHeight),
    };
  };

  /** Everything glass may change about a part, as it is computed. The page's
   *  own switch between the two is left out: it says which was asked for. */
  const paint = () => all().filter((e) => !e.closest(".top")).map((e) => { const s = css(e); return [name(e), s.backgroundImage, s.backgroundColor, s.borderTopStyle, s.borderTopColor, s.boxShadow, s.color, css(e, "::before").borderTopColor, s.backdropFilter || s.webkitBackdropFilter || "none"].join(" | "); });

  /** A row of a picture's reds, the two either side of `x`: how far they go,
   *  and the most there is from one pixel to the next. */
  const edge = async (png, { x, y, width }) => {
    const bmp = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
    const g = Object.assign(document.createElement("canvas"), { width: bmp.width, height: bmp.height }).getContext("2d");
    g.drawImage(bmp, 0, 0);
    const d = g.getImageData(Math.round(x), Math.round(y), Math.round(width), 1).data, reds = [...d].filter((_, i) => i % 4 === 0);
    return { from: reds[0], to: reds.at(-1), step: Math.max(...reds.slice(1).map((v, i) => Math.abs(v - reds[i]))) };
  };

  const places = () => all().map((e) => { const r = e.getBoundingClientRect(); return [name(e), round(r.x), round(r.y + scrollY), round(r.width), round(r.height)].join(" "); });
  /** What the page's header is, and what stands on top across it, with the
   *  page scrolled to each of `ys`. */
  const header = (ys) => ys.map((y) => {
    scrollTo(0, y);
    const top = document.querySelector(".top"), r = top.getBoundingClientRect(), page = document.querySelector("main").getBoundingClientRect();
    const over = [];
    for (let x = page.left + 1; x < page.right; x += 8) for (const py of [r.top + 1, r.top + r.height / 2, r.bottom - 1]) if (!top.contains(document.elementFromPoint(x, py))) over.push([x, py]);
    return { scrolled: scrollY, at: r.top, solid: css(top).backgroundColor === css(document.body).backgroundColor && css(top).opacity === "1", over };
  });
  /** The keyboard's ring, 2 px out from a part's left edge, in a picture that
   *  begins 8 px out: its contrast with what is just outside it, and inside. */
  const ring = async (png) => {
    const bmp = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
    const g = Object.assign(document.createElement("canvas"), { width: bmp.width, height: bmp.height }).getContext("2d");
    g.drawImage(bmp, 0, 0);
    const [out, on, gap] = [2.5, 4.5, 6.5].map((x) => [...g.getImageData(Math.floor(x), Math.floor(bmp.height / 2), 1, 1).data].slice(0, 3));
    return Math.min(ratio(on, out), ratio(on, gap));
  };
  window.__see = { finger, mouse, inkedOn, ring, contrast, shapes, cut, focused, places, header, paint, edge };
};

/** The page of parts, drawn: its pictures in, its type loaded, and at rest. */
async function openParts(page, look = "plain") {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(READERS);
  await page.goto(`/parts.html?look=${look}`);
  await page.waitForFunction(() => window.__parts?.ready);
  await page.evaluate(async () => { await document.fonts.ready; });
}

test.describe("under a mouse", () => {
  test.use(DESK);

  test("a part paints 28 to 36 px (a switch in a row 24), and answers only where it is painted", async ({ page }) => {
    await openParts(page);
    const seen = await page.evaluate(() => window.__see.mouse());
    expect(seen.coarse, "a mouse").toBe(false);
    expect(seen.measured).toBeGreaterThan(100);
    expect(seen.heights).toEqual(PAINTED);
    expect(seen.beyond, "answers 2 px outside what it paints").toEqual([]);
  });

  test("glass moves and resizes nothing", async ({ page }) => {
    await openParts(page);
    const plain = await page.evaluate(() => ({ at: window.__see.places(), blurred: window.__see.shapes().blurred }));
    expect(plain.blurred).toBe(0);
    await page.getByRole("button", { name: "Glass" }).click();
    await expect.poll(() => page.evaluate(() => window.__see.shapes().blurred)).toBeGreaterThan(50);
    await expect.poll(() => page.evaluate(() => window.__see.places())).toEqual(plain.at);
  });

  for (const [wish, media] of [["more contrast", { contrast: "more" }], ["forced colors", { forcedColors: "active" }]]) {
    test(`a system that asks for ${wish} gets plain where glass is asked for, to the last edge and shadow`, async ({ page }) => {
      // Loaded with it on: Playwright's Firefox restyles no page already open.
      await page.emulateMedia(media);
      await openParts(page);
      const plain = await page.evaluate(() => window.__see.paint());
      expect(plain.length).toBeGreaterThan(100);
      await openParts(page, "glass");
      await expect(page.locator("html")).toHaveClass("glass");
      expect(await page.evaluate(() => window.__see.paint())).toEqual(plain);
    });
  }

  test("glass blurs what is behind it: a hard edge from black to white comes through soft", async ({ page, browserName }) => {
    // eslint-disable-next-line playwright/no-skipped-test -- browsers that paint no blur behind anything, though they say they do, not a test turned off
    test.skip(browserName !== "chromium", "Playwright's WebKit and headless Firefox paint no backdrop blur on any page");
    await openParts(page, "glass");
    const part = await page.evaluate(() => {
      const behind = document.createElement("div"), button = Object.assign(document.createElement("button"), { className: "btn" });
      behind.style.cssText = "position: fixed; inset: 0; z-index: 99; background: linear-gradient(90deg, black 50%, white 50%)";
      button.style.cssText = "position: absolute; left: calc(50% - 80px); top: 100px; width: 160px";
      behind.append(button);
      document.body.append(behind);
      const r = button.getBoundingClientRect();
      return { x: r.x + 20, y: r.y + r.height / 2, width: r.width - 40 };
    });
    const png = (await page.screenshot()).toString("base64");
    const seen = await page.evaluate(([p, at]) => window.__see.edge(p, at), [png, part]);
    expect(seen.to - seen.from, "white shows through more than black").toBeGreaterThan(30);
    expect(seen.step, `from ${seen.from} to ${seen.to}`).toBeLessThan(6);
  });

  // Plain is solid, so its edges are held over all four. Glass's are held over
  // what does pass behind: the next test.
  for (const [look, edged] of [["plain", ".on"], ["glass", ".dark"]]) {
    test(`in ${look} each word holds 4.5:1 and each mark 3:1, over the background and over solid green, amber and white`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 2000 }); // the four grounds at once
      await openParts(page, look);
      await page.evaluate((edged) => window.__see.inkedOn(edged), edged);
      const png = (await page.screenshot({ animations: "disabled" })).toString("base64");
      const seen = await page.evaluate((p) => window.__see.contrast(p), png);
      expect(seen.grounds, "the grounds, as the picture has them").toEqual([[12, 13, 16], [142, 240, 177], [255, 180, 84], [255, 255, 255]]);
      expect(seen.words).toBeGreaterThan(80);
      expect(seen.marks).toBeGreaterThan(50);
      expect(seen.low, `the least: a word ${seen.least.word}, a mark ${seen.least.mark}`).toEqual([]);
    });
  }

  test("in glass a refused part's edge holds 3:1 over the white keys as a sheet dims them, the brightest thing behind any", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 2000 });
    await openParts(page, "glass");
    await page.addStyleTag({ content: "#grounds .on { background: linear-gradient(var(--black-25), var(--black-25)), var(--pkey-mapped-hi); }" });
    await page.evaluate(() => window.__see.inkedOn(".on"));
    const png = (await page.screenshot({ animations: "disabled" })).toString("base64");
    const seen = await page.evaluate((p) => window.__see.contrast(p), png);
    expect(seen.grounds[0][0], "their red").toBeGreaterThan(180);
    expect(seen.low.filter((k) => k.startsWith("the edge"))).toEqual([]);
  });

  test("the keyboard's ring shows on every part, over white as over the background", async ({ page }) => {
    await openParts(page, "glass");
    const parts = page.locator("#grounds .on.white :is(button, input):visible");
    await page.keyboard.press("Tab"); // the keyboard is what is in use
    const seen = [];
    for (const part of await parts.all()) {
      await part.focus();
      const r = await part.boundingBox();
      const png = (await page.screenshot({ clip: { x: Math.round(r.x) - 8, y: r.y, width: 24, height: r.height } })).toString("base64");
      seen.push([await part.evaluate((e) => (e.ariaLabel || e.textContent || e.className).trim()), await page.evaluate((p) => window.__see.ring(p), png)]);
    }
    expect(seen.length).toBeGreaterThan(20);
    expect(seen.filter(([, ratio]) => !(ratio >= 3))).toEqual([]);
  });

  test("each state has a shape and not only a color, and forced colors keep every shape and edge", async ({ page }) => {
    await openParts(page, "glass");
    const seen = await page.evaluate(() => window.__see.shapes());
    expect(seen).toMatchObject({ forced: false, byColorAlone: [], unedged: [] });
    await page.emulateMedia({ forcedColors: "active" });
    await expect.poll(() => page.evaluate(() => window.__see.shapes())).toEqual({ forced: true, blurred: 0, byColorAlone: [], unedged: [] });
  });

  test("the page's header stays solid at the top, and nothing scrolls through its title", async ({ page }) => {
    await openParts(page);
    // At 360, 410 and 570 a pressed half, and a button that is on, are under it.
    const ys = [0, 210, 330, 360, 410, 570, 900];
    const seen = await page.evaluate((ys) => window.__see.header(ys), ys);
    expect(seen).toEqual(ys.map((scrolled) => ({ scrolled, at: 0, solid: true, over: [] })));
  });

  test("the knob stands in the middle of its switch, as far from its end on as off", async ({ page }) => {
    await openParts(page);
    const seen = await page.locator("#states .toggle-in").evaluateAll((all) => all.map((e) => {
      const s = getComputedStyle(e, "::after"), inner = { w: e.clientWidth, h: e.clientHeight };
      const w = parseFloat(s.width) + (s.boxSizing === "border-box" ? 0 : 2 * parseFloat(s.borderLeftWidth)), left = parseFloat(s.left) + new DOMMatrix(s.transform).m41, top = parseFloat(s.top);
      return { on: e.checked, above: top, below: inner.h - top - w, before: left, after: inner.w - left - w };
    }));
    expect(seen).toEqual([
      { on: true, above: 3, below: 3, before: 21, after: 3 },
      { on: false, above: 3, below: 3, before: 3, after: 21 },
      { on: true, above: 3, below: 3, before: 21, after: 3 },
    ]);
  });
});

for (const [width, height] of PHONES) {
  const painted = width > 700 ? PAINTED_TOUCH : PAINTED_UPRIGHT;

  test.describe(`under a finger, ${width} × ${height}`, () => {
    test.use(phone(width, height));

    test(`neighbors' centers are 44 px apart and each control answers across 44 px of its own, painted no taller, at ${width} × ${height}`, async ({ page }) => {
      await openParts(page);
      const seen = await page.evaluate(() => window.__see.finger());
      expect(seen.coarse, "a finger").toBe(true);
      expect(seen.measured).toBeGreaterThan(100);
      expect(seen.heights).toEqual(painted);
      expect(seen.nearest.apart, seen.nearest.between).toBeGreaterThanOrEqual(44);
      expect(seen.short, "answers across less than 44 px").toEqual([]);
    });
  });
}

// Text 25% larger comes two ways: the browser enlarges the text alone, or it
// lays the page out in a window that much smaller.
test.describe("text 25% larger", () => {
  test.use(phone(375, 547));

  test("text enlarged by itself is not cut, and no control grows or leaves the screen", async ({ page }) => {
    await openParts(page);
    const seen = await page.evaluate(() => {
      const root = document.documentElement;
      for (const t of ["--t-label", "--t-value", "--t-body", "--t-control", "--t-title"]) root.style.setProperty(t, `${parseFloat(getComputedStyle(root).getPropertyValue(t)) * 1.25}px`);
      return window.__see.cut();
    });
    expect(seen.measured).toBeGreaterThan(100);
    expect(seen).toMatchObject({ text: "18.75px", sideways: 0, out: [], heights: PAINTED_UPRIGHT });
  });
});

test.describe("text 25% larger, by the page's zoom", () => {
  test.use(phone(300, 438));

  test("on a 375 × 547 phone zoomed to 125% no word is cut and no control leaves the screen", async ({ page }) => {
    await openParts(page);
    const seen = await page.evaluate(() => window.__see.cut());
    expect(seen.measured).toBeGreaterThan(100);
    expect(seen).toMatchObject({ sideways: 0, out: [], heights: PAINTED_UPRIGHT });
  });
});

test.describe("the keyboard", () => {
  test.use(DESK);

  /** Tab, back through the page from its last control to its first: where it
   *  stopped. On a Mac, WebKit's Tab stops at buttons only with ⌥ held. */
  async function tabBack(page, browserName) {
    const key = browserName === "webkit" && process.platform === "darwin" ? "Alt+Shift+Tab" : "Shift+Tab";
    await page.locator("#down button").last().focus();
    const stops = [];
    for (let i = 0; i < 300 && !stops.at(-1)?.first; i++) {
      await page.keyboard.press(key);
      stops.push(await page.evaluate(() => window.__see.focused()));
    }
    return stops;
  }

  test("Tab reaches every part, shows where it is, and never lands under the page's header", async ({ page, browserName }) => {
    await openParts(page);
    const stops = await tabBack(page, browserName);
    expect(stops.at(-1).first, "back at the page's first control").toBe(true);
    const parts = stops.filter((s) => s.kind !== "DIALOG"); // a sheet that scrolls is a stop of its own in some browsers
    expect([...new Set(parts.map((s) => s.kind))].sort()).toEqual(["blend", "button", "capsule", "close", "field", "filled button", "half", "on/off switch", "part of a capsule", "place", "round button", "row", "running", "small button", "text button"]);
    expect(parts.filter((s) => !s.ring), "no ring").toEqual([]);
    expect(parts.filter((s) => s.covered), "under the header, or past the window's end").toEqual([]);
  });

  test("a menu opens on Enter, its arrows walk every row, a switch's too, and Esc puts the keyboard back on its button", async ({ page }) => {
    await openParts(page);
    const more = page.locator("#dots"), menu = page.locator("#more");
    const row = (name) => menu.locator(".row", { hasText: name });
    await more.focus();
    await page.keyboard.press("Enter");
    await expect(menu).toBeVisible();
    await expect(more).toHaveAttribute("aria-expanded", "true");
    await expect(menu).toBeFocused();
    await expect(menu.locator(".row").first()).toHaveText(/^Find/);
    for (const name of ["Find", "Share", "Arrange"]) {
      await page.keyboard.press("ArrowDown");
      await expect(row(name)).toBeFocused();
    }
    await page.keyboard.press("ArrowDown");
    const learning = menu.getByRole("switch", { name: "Learning" });
    await expect(learning).toBeFocused();
    await page.keyboard.press("Space");
    await expect(learning).not.toBeChecked();
    await page.keyboard.press("ArrowDown");
    await expect(row("Record")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(row("Find")).toBeFocused();
    await page.keyboard.press("End");
    await expect(row("Record")).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(learning).toBeFocused();
    await page.keyboard.press("Home");
    await expect(row("Find")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(more).toHaveAttribute("aria-expanded", "false");
    await expect(more).toBeFocused();
  });

  test("a refused button says why on Enter, the look switches on Space, and a field takes what is typed", async ({ page }) => {
    await openParts(page);
    const refused = page.getByRole("button", { name: "Evolve pool", description: /Make a few picks first/ });
    await refused.focus();
    await expect(refused).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#why")).toHaveText("Nothing to breed toward yet. Make a few picks first, then evolve.");
    await page.locator("#look").getByText("Glass").focus();
    await page.keyboard.press("Space");
    await expect(page.locator("html")).toHaveClass("glass");
    await expect(page.locator("#look").getByText("Glass")).toHaveAttribute("aria-pressed", "true");
    const field = page.locator("#states .field");
    await field.focus();
    await page.keyboard.type("bell");
    await expect(field).toHaveValue("bell");
  });
});

test.describe("a sheet", () => {
  test.use(DESK);

  /** The menu open from its button. `window.P` is parts.js, the page's own. */
  async function openMenu(page) {
    await openParts(page);
    await page.evaluate(async () => { window.P = await import("./parts.js"); });
    const more = page.locator("#dots"), menu = page.locator("#more");
    await more.click();
    await expect(menu).toBeFocused();
    return { more, menu, row: (name) => menu.locator(".row", { hasText: name }) };
  }

  for (const [how, close] of [["closeSheet", () => window.P.closeSheet()], ["the dialog's own close", () => document.getElementById("more").close()]]) {
    test(`closed by ${how} and opened again in one go, or opened while it is open, works as it did the first time`, async ({ page }) => {
      const { more, menu, row } = await openMenu(page);
      const again = () => page.evaluate(`(${close})(); for (let i = 0; i < 2; i++) window.P.openSheet(document.getElementById("more"), document.getElementById("dots"));`);
      await again();
      await expect(menu).toBeFocused();
      for (const name of ["Find", "Share"]) {
        await page.keyboard.press("ArrowDown");
        await expect(row(name), "one row at a time").toBeFocused();
      }
      await page.evaluate(() => window.P.openSheet(document.getElementById("more"), document.getElementById("dots")));
      await expect(row("Share"), "asked for while it is up, it stays as it is").toBeFocused();
      await menu.locator(".btn.close").click();
      await expect(menu).toBeHidden();
      await expect(more).toHaveAttribute("aria-expanded", "false");
      await expect(more).toBeFocused();
      await more.click();
      await again();
      await page.mouse.click(5, 5);
      await expect(menu, "a press outside it").toBeHidden();
      await more.click();
      await again();
      await page.evaluate(() => window.P.closeSheet());
      await expect(menu).toBeHidden();
    });

    test(`a row that closes it by ${how} and gives the keyboard to a field leaves it there`, async ({ page }) => {
      const { menu, row } = await openMenu(page), field = page.locator("#states .field");
      await page.evaluate(`document.querySelector("#more .row").addEventListener("click", () => { (${close})(); document.querySelector("#states .field").focus(); })`);
      // The dialog says it closed a task later, which is when the keyboard went.
      const closed = menu.evaluate((d) => new Promise((done) => { d.addEventListener("close", () => setTimeout(done), { once: true }); }));
      await row("Find").click();
      await closed;
      await expect(field).toBeFocused();
      await page.keyboard.type("bell");
      await expect(field).toHaveValue("bell");
    });
  }

  for (const [how, first] of [["while that one is up", false], ["once the row has closed that one", true]]) {
    test(`opened from a row of another ${how}, it stands where that one stood, and Esc gives the keyboard to that one's button`, async ({ page }) => {
      const { more, menu, row } = await openMenu(page), was = await menu.boundingBox();
      await page.evaluate((first) => {
        document.body.insertAdjacentHTML("beforeend", '<dialog class="sheet" id="second" aria-label="Share"><button class="row" type="button">Picture</button></dialog>');
        const share = [...document.querySelectorAll("#more .row")].find((r) => r.textContent.startsWith("Share"));
        share.onclick = () => { if (first) window.P.closeSheet(); window.P.openSheet(document.getElementById("second"), share); };
      }, first);
      await row("Share").click();
      const second = page.locator("#second");
      await expect(second).toBeFocused();
      await expect(menu).toBeHidden();
      expect(await second.boundingBox()).toMatchObject({ x: was.x, y: was.y });
      await page.keyboard.press("Escape");
      await expect(second).toBeHidden();
      await expect(more).toBeFocused();
      await expect(more).toHaveAttribute("aria-expanded", "false");
    });
  }

  test("its button gone, it stays where it is as the window changes, and gives the keyboard to what is beside where the button was", async ({ page }) => {
    const { more, menu } = await openMenu(page), was = await menu.boundingBox();
    await more.evaluate((b) => b.remove());
    await page.setViewportSize({ width: 1430, height: 890 });
    await expect.poll(() => page.evaluate(() => [innerWidth, innerHeight])).toEqual([1430, 890]);
    await page.evaluate(() => new Promise(requestAnimationFrame));
    expect(await menu.boundingBox()).toMatchObject({ x: was.x });
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(page.locator("#states").getByRole("button", { name: "Sounds" })).toBeFocused();
  });

  test("with no rows in it, an arrow, Home and End do nothing", async ({ page }) => {
    const { menu } = await openMenu(page);
    await menu.evaluate((d) => { for (const r of d.querySelectorAll(".row")) r.remove(); });
    for (const key of ["ArrowDown", "ArrowUp", "Home", "End"]) await page.keyboard.press(key);
    await expect(menu).toBeFocused(); // and an error on the page fails the test
  });

  test("a drag over a field's words let go outside it leaves it open, and a press outside it closes it", async ({ page }) => {
    const { menu } = await openMenu(page);
    await menu.evaluate((d) => d.insertAdjacentHTML("beforeend", '<input class="field" aria-label="Name" value="Soft Bell 2">'));
    const field = await menu.getByLabel("Name").boundingBox(), box = await menu.boundingBox();
    await page.mouse.move(field.x + 60, field.y + 10);
    await page.mouse.down();
    await page.mouse.move(box.x - 60, field.y + 10, { steps: 4 });
    await page.mouse.up();
    await expect(menu).toBeVisible();
    await page.mouse.move(box.x - 60, field.y + 10);
    await page.mouse.down();
    await page.mouse.move(field.x + 60, field.y + 10, { steps: 4 });
    await page.mouse.up();
    await expect(menu, "nor does one let go inside").toBeVisible();
    await page.mouse.click(box.x - 60, field.y + 10);
    await expect(menu).toBeHidden();
  });
});

test.describe("a menu on a phone", () => {
  test.use(phone(402, 725));

  test("its Close, a tap outside it, and a long pull down on its handle each put it away, and a short pull does not", async ({ page }) => {
    await openParts(page);
    const menu = page.locator("#more");
    const open = async () => {
      await page.locator("#dots").tap();
      await expect(menu).toBeFocused(); // the sheet, so no ring stands on its handle after a tap
      await expect(menu).toHaveCSS("bottom", "0px");
      await expect(menu).toHaveCSS("left", "0px");
    };
    await open();
    await menu.locator(".btn.close").tap();
    await expect(menu).toBeHidden();
    await open();
    await page.touchscreen.tap(200, 80);
    await expect(menu).toBeHidden();
    await open();
    // By a mouse, whose pull ends in a click on the handle, which is a Close too.
    const grab = await menu.locator(".grab").boundingBox();
    const pull = async (px) => {
      await page.mouse.move(201, grab.y + 10);
      await page.mouse.down();
      await page.mouse.move(201, grab.y + 10 + px, { steps: 4 });
      await expect(menu).toHaveCSS("transform", `matrix(1, 0, 0, 1, 0, ${px})`);
      await page.mouse.up();
    };
    await pull(40);
    await expect(menu).toHaveCSS("transform", "none");
    await expect(menu).toBeVisible();
    await pull(100);
    await expect(menu).toBeHidden();
    await open();
    await pull(40);
    await menu.locator(".grab").press("Enter");
    await expect(menu, "its Close, by a key, after a pull").toBeHidden();
    await open();
    await pull(40);
    await menu.locator(".grab").click();
    await expect(menu, "and by a press").toBeHidden();
  });
});

// ── a press on the main action. "Time it" is made a slot of its own, on a
// clock the test moves; `window.did` is what it did.

/** `then` is what the page does once an action has run, by name. */
async function openSlot(page, then = "nothing") {
  await openParts(page);
  await page.evaluate(async (then) => {
    const { createSlot, openSheet, wireSlot } = await import("./parts.js");
    const b = document.getElementById("time"), menu = document.getElementById("more"), slot = createSlot({ now: () => window.clock });
    const after = {
      nothing: () => {},
      "holds the page up": () => { for (const t = performance.now(); performance.now() - t < 400;); },
      "opens a menu": () => openSheet(menu, b),
      "opens a menu on its Close": () => { openSheet(menu, b); menu.querySelector(".btn").focus(); },
    }[then];
    // By itself, and long enough ago that a press counts again.
    const show = (id) => { slot.show({ id }); b.textContent = id; window.clock += 1000; };
    Object.assign(window, { clock: 0, did: [], show });
    b.onclick = null;
    show("Offer");
    wireSlot(b, slot, { act: (a) => { window.did.push(a.id); after(); }, held: () => window.did.push("held") });
    b.scrollIntoView({ block: "center" });
  }, then);
  const button = page.locator("#time"), box = await button.boundingBox();
  return { button, at: { x: box.x + box.width / 2, y: box.y + box.height / 2 }, did: () => page.evaluate(() => window.did) };
}

// Three ways to press, because each has its own way to a click, and a browser
// may send none once the words that were pressed are gone. Under a finger a
// button's touch area lies over its words, for a mouse beside it too.
for (const [by, use, how] of [["a mouse", DESK, "click"], ["a finger", phone(402, 725), "tap"], ["a mouse on a touch screen", phone(402, 725), "click"]]) test.describe(`a press on the main action by ${by}`, () => {
  test.use(use);

  test(`means what the button said as the press began, and the button that changed by itself takes no new press for 300 ms, by ${by}`, async ({ page }) => {
    const { button, did } = await openSlot(page);
    // The offer lands while the button is held down.
    await button.evaluate((b) => b.addEventListener("pointerdown", () => { window.show("Take it"); window.clock -= 1000; }, { once: true }));
    await button[how]();
    await expect(button).toHaveText("Take it");
    await expect.poll(did).toEqual(["Offer"]);
    await page.evaluate(() => { window.clock += 299; });
    await button[how]();
    await expect.poll(did).toEqual(["Offer", "held"]);
    await button.press("Enter");
    await expect.poll(did).toEqual(["Offer", "held", "held"]);
    await page.evaluate(() => { window.clock += 1; });
    await button[how]();
    await expect.poll(did).toEqual(["Offer", "held", "held", "Take it"]);
    await button.press("Enter");
    await expect.poll(did).toEqual(["Offer", "held", "held", "Take it", "Take it"]);
  });

  test(`does what it said though the button shrinks from under it, and the page hears each press as one click on it, by ${by}`, async ({ page }) => {
    const { button, did } = await openSlot(page);
    await page.evaluate(() => {
      // The app's own rule, which reads clicks: a pressed button gives the
      // keyboard up, so Space plays the sound (main.js).
      window.heard = [];
      document.addEventListener("click", (e) => { window.heard.push([e.target.id, e.detail]); if (e.detail) e.target.closest("button")?.blur(); });
      window.show("Evolve from this one");
      document.getElementById("time").addEventListener("pointerdown", () => window.show("Stop"), { once: true });
    });
    const { width } = await button.boundingBox();
    await button[how]({ position: { x: width - 12, y: 18 } });
    await expect(button).toHaveText("Stop");
    expect((await button.boundingBox()).width).toBeLessThan(width - 24);
    await expect.poll(did).toEqual(["Evolve from this one"]);
    await button[how]();
    await expect.poll(did).toEqual(["Evolve from this one", "Stop"]);
    await page.keyboard.press("Space");
    await expect.poll(() => page.evaluate(() => window.heard)).toEqual([["time", 1], ["time", 1]]);
    await expect.poll(did).toEqual(["Evolve from this one", "Stop"]);
  });

  test(`that opens a menu leaves it open, and the menu's own Close still works, by ${by}`, async ({ page }) => {
    const { button, did } = await openSlot(page, "opens a menu"), menu = page.locator("#more");
    await button[how]();
    await expect.poll(did).toEqual(["Offer"]);
    await expect(menu).toBeVisible();
    await expect(menu).toBeFocused();
    await menu.locator(".btn.close")[how]();
    await expect(menu).toBeHidden();
    await expect.poll(did).toEqual(["Offer"]);
  });
});

test.describe("a mouse on the main action", () => {
  test.use(DESK);

  test("let go off the button does nothing, and nor does a right click, a middle click or a drag let go on it after", async ({ page }) => {
    const { button, at, did } = await openSlot(page);
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
    await page.evaluate(() => window.show("Take it"));
    await page.mouse.move(at.x, at.y + 200);
    await page.mouse.up();
    await button.click({ button: "right" });
    await button.click({ button: "middle" });
    await page.mouse.move(at.x, at.y + 200);
    await page.mouse.down();
    await page.mouse.move(at.x, at.y);
    await page.mouse.up();
    await button.click();
    await expect.poll(did).toEqual(["Take it"]);
  });

  test("acts once for each press, though the action holds the page up and the next press lands meanwhile", async ({ page }) => {
    const { at, did } = await openSlot(page, "holds the page up");
    await page.mouse.move(at.x, at.y);
    // Sent together: the second press is on its way while the first one acts.
    await Promise.all([page.mouse.down(), page.mouse.up(), page.mouse.down(), page.mouse.up()]);
    await expect.poll(did).toEqual(["Offer", "Offer"]);
    // And one more by itself, which shows that no other was on its way.
    await page.mouse.click(at.x, at.y);
    await expect.poll(did).toEqual(["Offer", "Offer", "Offer"]);
  });
});

test.describe("a key on the main action", () => {
  test.use(DESK);

  for (const key of ["Enter", "Space"]) {
    test(`means what the button said as ${key} went down, and held it does nothing more`, async ({ page }) => {
      const { button, did } = await openSlot(page);
      await button.focus();
      await page.keyboard.down(key);
      await page.evaluate(() => window.show("Take it"));
      await page.keyboard.down(key); // held: a repeat
      await page.keyboard.down(key);
      await page.keyboard.up(key);
      await page.keyboard.press(key);
      await expect.poll(did).toEqual(["Offer", "Take it"]);
    });

    test(`${key} held does not press what its action has put the keyboard on`, async ({ page }) => {
      const { button, did } = await openSlot(page, "opens a menu on its Close"), menu = page.locator("#more");
      await button.focus();
      await page.keyboard.down(key); // Enter acts here, and Space as it comes up
      await page.keyboard.down(key); // held: a repeat, on Close where that has the keyboard
      await page.keyboard.up(key);
      await expect(menu.locator(".btn.close")).toBeFocused();
      await expect(menu).toBeVisible();
      await page.keyboard.press(key);
      await expect(menu).toBeHidden();
      await expect.poll(did).toEqual(["Offer"]);
    });
  }
});

test.describe("a second finger on the main action", () => {
  test.use(phone(402, 725));

  test("presses it while the first holds a key, and two fingers on it are one press", async ({ page, browserName }) => {
    // eslint-disable-next-line playwright/no-skipped-test -- a browser that cannot make the gesture, not a test turned off
    test.skip(browserName !== "chromium", "two fingers at once are the browser's own touches (CDP, Chromium)");
    const { at, did } = await openSlot(page);
    // A key as the keybed has them: the page neither scrolls nor zooms from it.
    const key = await page.evaluate(({ y }) => {
      const k = document.createElement("div");
      k.style.cssText = `position: fixed; left: 300px; top: ${y - 30}px; width: 60px; height: 60px; touch-action: none; z-index: 99`;
      document.body.append(k);
      window.sent = [];
      for (const t of ["pointerdown", "pointerup", "pointercancel", "click"]) window.addEventListener(t, (e) => window.sent.push(`${t} on ${e.target === k ? "the key" : e.target.id}`), true);
      return { x: 330, y };
    }, at);
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, ...points) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points });
    const first = { id: 1, ...key }, second = { id: 2, ...at }, third = { id: 3, x: at.x + 10, y: at.y };
    await touch("touchStart", first);
    await touch("touchStart", first, second);
    await touch("touchEnd", second);
    await expect.poll(did).toEqual(["Offer"]);
    await touch("touchStart", first, second);
    await touch("touchEnd", second);
    await expect.poll(did).toEqual(["Offer", "Offer"]);
    await touch("touchStart", first, second);
    await touch("touchStart", first, second, third);
    // The press is the last finger's on it: the second's release is not its end.
    await touch("touchEnd", second);
    await expect.poll(() => page.evaluate(() => [window.sent.filter((t) => t === "pointerup on time").length, window.did.length])).toEqual([3, 2]);
    await touch("touchEnd", third);
    await expect.poll(did).toEqual(["Offer", "Offer", "Offer"]);
    await touch("touchEnd");
    // Each click is the press's own: with the first finger down the browser sends none.
    await expect.poll(() => page.evaluate(() => window.sent.at(-1))).toBe("pointerup on the key");
    await expect.poll(() => page.evaluate(() => window.sent.filter((t) => /click|cancel/.test(t)))).toEqual(Array(3).fill("click on time"));
    await expect.poll(did).toEqual(["Offer", "Offer", "Offer"]);
  });

  test("is pressed once with the app's own rule for a second finger (taps.js) at work too, the first at rest or sliding", async ({ page, browserName }) => {
    // eslint-disable-next-line playwright/no-skipped-test -- a browser that cannot make the gesture, not a test turned off
    test.skip(browserName !== "chromium", "two fingers at once are the browser's own touches (CDP, Chromium)");
    const { at, did } = await openSlot(page);
    await page.evaluate(async ({ x, y }) => {
      (await import("/taps.js")).pressBesideFingers();
      // A key, and a button pressed by a click, which shows the rule at work.
      document.body.insertAdjacentHTML("beforeend", `<i id="key" style="position: fixed; left: 300px; top: ${y - 30}px; width: 60px; height: 60px; touch-action: none; z-index: 99"></i>
        <button id="plain" style="position: fixed; left: ${x - 30}px; top: ${y - 120}px; width: 60px; height: 44px; z-index: 99">plain</button>`);
      document.getElementById("key").addEventListener("pointerdown", (e) => e.preventDefault());
      document.getElementById("plain").addEventListener("click", () => window.did.push("plain"));
      window.unstoppable = [];
      addEventListener("touchend", (e) => { if (!e.cancelable) window.unstoppable.push(e.changedTouches[0].target.id); }, true);
    }, at);
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, ...points) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points });
    const first = { id: 1, x: 330, y: at.y };
    const second = { id: 2, ...at }, plain = { id: 2, x: at.x, y: at.y - 98 };
    for (const p of [second, plain]) {
      await touch("touchStart", first);
      await touch("touchStart", first, p);
      await touch("touchEnd", p);
      await touch("touchStart", first, p);
      for (const up of [10, 20, 30, 40]) {
        await touch("touchMove", { ...first, y: at.y - up }, p);
        await page.evaluate(() => new Promise(requestAnimationFrame));
      }
      await touch("touchEnd", p);
      await touch("touchEnd");
    }
    await expect.poll(did).toEqual(["Offer", "Offer", "plain", "plain"]);
    // The slide is the hard half: the slot can't stop that release, so the
    // rule sends it a click.
    await expect.poll(() => page.evaluate(() => window.unstoppable)).toContain("time");
  });

  test("presses every other part by the app's own rule too: a half, a menu's button, a switch in its row, and its Close", async ({ page, browserName }) => {
    // eslint-disable-next-line playwright/no-skipped-test -- a browser that cannot make the gesture, not a test turned off
    test.skip(browserName !== "chromium", "two fingers at once are the browser's own touches (CDP, Chromium)");
    await openParts(page);
    await page.evaluate(async () => (await import("/taps.js")).pressBesideFingers());
    const cdp = await page.context().newCDPSession(page), menu = page.locator("#more");
    const touch = (type, ...points) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points });
    const first = { id: 1, x: 200, y: 12 }; // at rest on the page's header
    const second = async (part) => {
      const r = await part.boundingBox(), p = { id: 2, x: r.x + r.width / 2, y: r.y + r.height / 2 };
      await touch("touchStart", first, p);
      await touch("touchEnd", p);
    };
    await touch("touchStart", first);
    await second(page.getByRole("button", { name: "Glass" }));
    await expect(page.locator("html")).toHaveClass("glass");
    await page.locator("#dots").evaluate((b) => b.scrollIntoView({ block: "center" }));
    await second(page.locator("#dots"));
    await expect(menu).toBeVisible();
    await second(menu.getByRole("switch"));
    await expect(menu.getByRole("switch")).not.toBeChecked();
    await second(menu.locator(".btn.close"));
    await expect(menu).toBeHidden();
    await touch("touchEnd");
  });
});

test.describe("the page's timing", () => {
  test.use(DESK);

  const timed = (page) => page.evaluate(async () => {
    const out = await window.__parts.timeAll(undefined, { warm: 0, frames: 2, rounds: 1 });
    return { looks: out.rows.map((r) => r.look), says: window.__parts.report(out) };
  });

  test("times glass and plain, and with more contrast asked for says glass is off and prints no row of it", async ({ page }) => {
    await openParts(page);
    const both = await timed(page);
    expect(both.looks).toEqual(["glass", "plain", "glass", "plain", "glass", "plain"]);
    expect(both.says).not.toContain("glass is off");
    await page.emulateMedia({ contrast: "more" });
    await openParts(page);
    const one = await timed(page);
    expect(one.looks).toEqual(["plain", "plain", "plain"]);
    expect(one.says).toContain("asks for more contrast or less transparency, so glass is off and only plain was timed.");
    expect(one.says).not.toMatch(/glass +median/);
  });
});
