// PATCH where there is little room: what each of its lines keeps when the
// screen is a phone's or a tablet's, and what the model view does to the
// well. words_clear.spec.js holds that no words lie over others at these
// sizes; this holds that they are there, whole and in reach.
//
// What this claims:
//
// - What to do next is a finger's size, 44 px tall or more, on every touch
//   screen (#656: 250 x 24 px).
// - What the well's foot holds (the camera's buttons and TEACH) is on the
//   screen and answers a finger, or is once the level is scrolled to it.
// - With the keys up on a phone on its side the level ends on the screen,
//   the rack 90 px or more of it: what to do next steps aside for it on a
//   small one, and is back when the keys go.
// - The first edit moves nothing under the finger on a phone on its side: the
//   edit bar comes, and the rack stays where it is and shows what it showed.
//   With the bar up the rack is whole when the keys come up or go, and back
//   in its place when they are, at PATCH or while another level is shown.
// - The selected module's line can be read whole on a tablet held upright and
//   on a phone (#656: it was cut in the well's foot), and fades where it goes
//   on past the two rows it shows.
// - The line under the name, where it is swiped, ends clear of its fade.
// - The whole screen can't be scrolled aside: what takes the focus near its
//   edge moves nothing.
// - One thing at a time has the well's top line there, whole at its start:
//   what is in hand, else the answer for a place asked about, else the
//   selected module, else the model's guess. What a finger presses on it (the
//   two ✕, and ▶ of what is in hand) answers 44 px each way around where it is
//   drawn, with nothing scrolled to bring it there, and the price of what is
//   in hand is whole beside them.
// - The model's guess is a live region whatever has that line, so a new one is
//   read out.
// - Under the model view that line says more, and reads to its end by the
//   keys, from the module itself, and by the wheel; a fit that lands leaves
//   what is being read where it is.
// - Turning the model view on or off moves neither the rack nor the well, and
//   resizes neither: its chips read along the well's top.
// - A module past the well's edge that takes the focus, by the arrows or by
//   Tab, is brought in by the camera, its name in the well even where the
//   module is the taller of the two, and the well stays where it is (a
//   browser would scroll it aside). A press on a module at the edge moves
//   nothing, whatever was pressed before it.
// - A row of chips wider than the well can be read to its end: by a swipe's
//   own scrolling, with the arrow keys, and with a mouse's wheel.
// - The model's guess, its two faces and its runners-up stand over no module,
//   wherever the player moves the rack.
const { test, expect, goLevel, modelView } = require("./fixtures");
const { LONG_CHAIN, openPatchFile, openPreset, rackAtRest, drawnGuess, onTopLine } = require("./patch_page");
const { SCREENS, TOUCH, MOUSE } = require("./screens");

/** A session that has learned something, with a patch far wider than the
 *  well on the bench and the model's guess drawn. */
async function taught(app) {
  await app.boot({ warmed: false });
  await app.warmStart();
  await openPatchFile(app, LONG_CHAIN);
  await drawnGuess(app);
}

/** Where the rack's window is on the screen and what it shows. */
const rackShown = (page) => page.evaluate(() => {
  const r = document.getElementById("rack-scroll").getBoundingClientRect();
  return { at: [r.left, r.top, r.width, r.height].map(Math.round), shows: document.getElementById("rack-svg").getAttribute("viewBox") };
});

/** The model view's chips: how many, and which can't be read to both ends by
 *  scrolling the row that shows them (a chip can be wider than a small
 *  phone). */
const outOfReach = (page) => page.evaluate(() => {
  const chips = [...document.querySelectorAll("#pt-worth > *")];
  const row = [document.querySelector(".pt-lines"), document.getElementById("pt-worth")].find((e) => e && /auto|scroll/.test(getComputedStyle(e).overflowX));
  const cut = row ? chips.filter((c) => {
    const q = row.getBoundingClientRect();
    // The row's own scrolling, and nothing else's: scrollIntoView would move
    // every box around it too.
    row.scrollLeft += c.getBoundingClientRect().left - q.left - 12;
    const start = c.getBoundingClientRect();
    row.scrollLeft += start.right - q.right + 12;
    const end = c.getBoundingClientRect();
    return start.left < q.left - 1 || start.left > q.right || end.right > q.right + 1 || end.right < q.left || start.top < q.top - 1 || start.bottom > q.bottom + 1;
  }) : chips;
  if (row) row.scrollLeft = 0;
  return { chips: chips.length, cut: cut.map((c) => c.textContent) };
});

/** How far along the row of chips is scrolled. */
const along = (page) => page.evaluate(() => Math.max(...[".pt-lines", "#pt-worth"].map((q) => document.querySelector(q)?.scrollLeft ?? 0)));

/** What the guess draws over a module: its plate, its faces and the model
 *  view's runners-up, against every module's plate. */
const overModules = (page) => page.evaluate(() => {
  const box = (e) => e.getBoundingClientRect();
  const drawn = [...document.querySelectorAll("#rack-svg :is(.guess-plate, .guess-runner, .gp-faces)")];
  const plates = [...document.querySelectorAll("#rack-svg .rack-plates .mod-plate")];
  return {
    drawn: drawn.length,
    over: drawn.flatMap((g) => plates.filter((p) => {
      const [a, b] = [box(g), box(p)];
      return a.width > 0 && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
    }).map((p) => `${g.getAttribute("class")} over ${p.closest("[data-kind]").dataset.kind}`)),
  };
});

/** What of the well's foot a finger can't press, the level scrolled to it. */
const lostAtFoot = (page) => page.evaluate(() => {
  const all = [...document.querySelectorAll("#pt-foot button")].filter((b) => b.getClientRects().length);
  const level = document.querySelector(".view.on");
  level.scrollTop = level.scrollHeight; // its foot is the level's
  const lost = all.filter((b) => {
    const r = b.getBoundingClientRect();
    return !b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
  });
  level.scrollTop = 0;
  return { buttons: all.length, lost: lost.map((b) => b.id) };
});

/** Select a module of this kind from its neighbour, as the arrows walk the
 *  modules: the camera brings it in. */
async function walkTo(page, kind) {
  await page.locator(`#rack-svg g.mod-group[data-kind="${kind}"]`).first().focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowLeft");
  await rackAtRest(page);
}

/** Whether the selected module's name stands whole in the rack's window. */
const selectedInWell = (page) => page.evaluate(() => {
  const [w, t] = ["#rack-scroll", "#rack-svg .rack-plates g.selected .mod-title"].map((q) => document.querySelector(q)?.getBoundingClientRect());
  return !!t && t.left >= w.left && t.right <= w.right && t.top >= w.top && t.bottom <= w.bottom;
});

/** Whether a module's line shows its name, and its last words, and at which
 *  of its ends it fades: from the mask as computed, its first and last
 *  colours. */
const lineShows = (page) => page.evaluate(() => {
  const line = document.querySelector("#pt-read .pr-line");
  const cs = getComputedStyle(line);
  const stops = (cs.maskImage || cs.webkitMaskImage || "").match(/rgba?\([^)]*\)|transparent/g) || [];
  const clear = (c) => /transparent|^rgba\(.*, 0\)$/.test(c || "");
  const box = line.getBoundingClientRect();
  const within = (r) => r.top >= box.top - 1 && r.bottom <= box.bottom + 1;
  const words = document.createRange();
  words.selectNodeContents(line.querySelector(".pr-words"));
  return {
    name: within(line.querySelector(".pr-name").getBoundingClientRect()), end: within([...words.getClientRects()].pop()),
    fades: [["start", stops[0]], ["end", stops[stops.length - 1]]].filter(([, c]) => clear(c)).map(([at]) => at),
  };
});

/** The line under the name swiped to its end: the px left after its last word,
 *  and the px its end fades over (0 where it has no fade). */
const subtitleEnd = (page) => page.evaluate(() => {
  const sub = document.querySelector("#view-patch .pt-sub");
  const back = sub.scrollLeft;
  sub.scrollLeft = sub.scrollWidth;
  const words = document.createRange();
  words.selectNodeContents([...sub.children].filter((e) => e.getClientRects().length && e.textContent.trim()).pop());
  const left = sub.getBoundingClientRect().right - Math.max(...[...words.getClientRects()].map((r) => r.right));
  sub.scrollLeft = back;
  return { left: Math.round(left), fade: +(getComputedStyle(sub).maskImage.match(/100% - ([\d.]+)px/)?.[1] ?? 0) };
});

/** What of the first claims fails with the page at `width` x `height`: each
 *  under the size and what it is. */
async function atSize(page, [width, height]) {
  const wrong = {};
  const claim = (what, good, got) => { if (!good) wrong[`${width}x${height} ${what}`] = got; };
  await page.setViewportSize({ width, height });
  await rackAtRest(page);
  const next = await page.locator("#nextstep").boundingBox();
  claim("what to do next, in px", Math.min(next.width, next.height) >= 44, `${Math.round(next.width)} x ${Math.round(next.height)}`);

  // A browser scrolls any box it can to what takes the focus.
  const aside = await page.locator(".app").evaluate((e) => {
    e.scrollLeft = 99;
    const by = e.scrollLeft;
    e.scrollLeft = 0;
    return by;
  });
  claim("the whole screen, px it can be scrolled aside", aside === 0, aside);

  const foot = await lostAtFoot(page);
  claim("the foot's buttons", foot.buttons >= 6 && !foot.lost.length, foot);

  const sub = await subtitleEnd(page);
  claim("the end of the line under the name, clear of its fade", sub.left >= sub.fade, sub);

  const rest = await rackShown(page);
  await modelView(page, true);
  await expect(page.locator("#pt-worth .pt-worth-chip").first()).toBeAttached();
  await rackAtRest(page);
  const model = await rackShown(page);
  claim("the rack at rest and under the model view", JSON.stringify(model) === JSON.stringify(rest), [rest, model]);
  const chips = await outOfReach(page);
  claim("chips no scrolling shows whole", chips.chips > 0 && !chips.cut.length, chips);
  await modelView(page, false);

  await walkTo(page, "filter");
  await expect(page.locator("#pt-read .pr-name")).toHaveText(/filter/i);
  const [left, , ...size] = (await rackShown(page)).at;
  const inWell = await selectedInWell(page);
  claim("the module in focus, its name in the well", inWell, inWell);
  claim("the well's place, a module in focus", left === rest.at[0] && `${size}` === `${rest.at.slice(2)}`, [rest.at, left, ...size]);
  const line = await page.locator("#pt-read .pr-line").evaluate((e) => {
    const says = e.querySelector(".pr-says");
    const [l, s] = [e.getBoundingClientRect(), says.getBoundingClientRect()];
    // Words laid inline have no width of their own to overflow.
    const own = getComputedStyle(says).display === "inline" ? 0 : says.scrollWidth - says.clientWidth;
    const across = Math.max(e.scrollWidth - e.clientWidth, own, s.right - l.right);
    return { says: says.textContent, seen: Math.round(l.height), across: Math.round(across) };
  });
  claim("the module's line", !!line.says && line.seen >= 12 && line.across <= 1, line);
  // Longer than the two rows it shows, it says so by a fade, and a finger's
  // scrolling brings its last words in; shown whole, it has no fade.
  const start = await lineShows(page);
  claim("the start of the module's line", start.name && `${start.fades}` === (start.end ? "" : "end"), start);
  await page.locator("#pt-read .pr-line").evaluate((e) => { e.scrollTop = e.scrollHeight; });
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const end = await lineShows(page);
  claim("the end of the module's line", end.end && `${end.fades}` === (start.end ? "" : "start"), end);
  await walkTo(page, "steps"); // taller than a phone's well on its side
  const tall = await selectedInWell(page);
  claim("a tall module in focus, its name in the well", tall, tall);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Shift+Home"); // the patch fitted again
  return wrong;
}

/** The keys' drawer up, or down. */
async function turnKeys(page, up) {
  const are = () => page.evaluate(() => document.body.classList.contains("keys-open"));
  if ((await are()) !== up) await page.locator("#keys-toggle").click();
  await expect.poll(are, `the keys ${up ? "up" : "down"}`).toBe(up);
}

/** Whether the whole rack is on the screen, between the menu bar and what is
 *  under the level (the keys' drawer, when it is up), and at least 90 px. */
const rackInView = (page) => page.evaluate(() => {
  const [r, l] = [document.getElementById("rack-scroll"), document.querySelector(".view.on")].map((e) => e.getBoundingClientRect());
  return r.height >= 90 && r.top >= l.top && r.bottom <= l.bottom + 0.5;
});

/** With the keys up: how far PATCH runs past its foot, and its rack's least
 *  height; and with them down again, what to do next, in px. */
async function withKeys(page, [width, height]) {
  await page.setViewportSize({ width, height });
  await page.locator("#keys-toggle").click();
  await expect(page.locator("body")).toHaveClass(/\bkeys-open\b/);
  await rackAtRest(page);
  const up = await page.evaluate(() => {
    const level = document.querySelector(".view.on");
    return { past: level.scrollHeight - level.clientHeight, rack: document.getElementById("rack-scroll").clientHeight >= 90 };
  });
  await page.locator("#keys-toggle").click();
  await expect(page.locator("body")).not.toHaveClass(/\bkeys-open\b/);
  await rackAtRest(page);
  const next = await page.locator("#nextstep").boundingBox();
  return { ...up, next: !!next && next.height >= 44 };
}

/** How far a press reaches the control `q`, in px across and down through its
 *  middle, where it is drawn now: nothing is scrolled to bring it in, as
 *  Playwright's own click would. 0 where something else is there. */
const pressed = (page, q) => page.evaluate((sel) => {
  const e = document.querySelector(sel);
  const r = e?.getBoundingClientRect();
  if (!r?.width) return [0, 0];
  const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
  const hit = (dx, dy) => e.contains(document.elementFromPoint(x + dx, y + dy));
  const run = (dx, dy) => { let n = 0; while (n < 100 && hit(dx * n, dy * n)) n += 0.5; return n; };
  return [[1, 0], [0, 1]].map(([dx, dy]) => Math.round(run(dx, dy) + run(-dx, -dy) - 0.5));
}, q);

/** Press it there, as a finger or a mouse would. */
async function pressAt(page, q) {
  expect(Math.min(...(await pressed(page, q))), `${q} answers a press where it is drawn, in px`).toBeGreaterThan(0);
  const b = await page.locator(q).boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
}

/** Whether words of what is in hand are drawn whole: on its line, before its
 *  ✕, and not cut in their own box. */
const whole = (page, q) => page.evaluate((sel) => {
  const [e, line] = [document.querySelector(sel), document.getElementById("pick-chip")];
  const [r, l] = [e.getBoundingClientRect(), line.getBoundingClientRect()];
  const x = document.querySelector("#pick-chip .pick-chip-x").getBoundingClientRect();
  return r.width > 0 && r.left >= l.left && r.right <= x.left + 1 && e.scrollWidth <= e.clientWidth + 1;
}, q);

/** The top line's takers in turn: what reads there after each step. */
const TURNS = [
  ["nothing selected", "the guess", async (page) => {
    await page.keyboard.press("Escape");
    await page.keyboard.press("Shift+Home"); // the patch fitted
    await rackAtRest(page);
  }],
  ["a module selected", "the module", (page) => walkTo(page, "vco")],
  ["what goes here? asked at it", "a place asked about", async (page) => {
    await page.locator('#rack-svg .rack-controls g[data-kind="vco"] .mod-menu-btn').first().click();
    await page.locator("#ctx-menu .cm-item", { hasText: /^what goes here/ }).click();
  }],
  ["back from there", "the module", (page) => pressAt(page, "#guess-read .gr-back")],
  ["a module picked up from the catalog", "what is in hand", async (page) => {
    await page.locator("#pt-add").click();
    await page.locator('#nb-groups .nb-item[data-kind="distortion"]').click();
  }],
  ["that put down", "the module", async (page) => {
    await pressAt(page, "#pick-chip .pick-chip-x");
    await page.locator("#nb-collapse").click();
  }],
];

/** The controls on the top line in some of those turns, each a finger's, and
 *  the words beside them that are never cut. */
const ON_IT = {
  "a place asked about": { press: ["#guess-read .gr-back"], read: [] },
  "what is in hand": { press: ["#pick-chip .pick-chip-x", "#pv-play"], read: ["#pick-armed b", "#pick-armed .sd-price"] },
};

/** Which of them are not: the px a press reaches where one is under 44 either
 *  way, and "cut" for words that are not whole. */
async function wrongOnIt(page, what) {
  const { press, read } = ON_IT[what] ?? { press: [], read: [] };
  const wrong = {};
  for (const q of press) {
    const px = await pressed(page, q);
    if (Math.min(...px) < 44) wrong[q] = px;
  }
  for (const q of read) if (!(await whole(page, q))) wrong[q] = "cut";
  return wrong;
}

test.describe("on a touch screen", () => {
  const sizes = [...SCREENS["a tablet"].sizes, ...SCREENS["a phone held upright"].sizes, ...SCREENS["a phone on its side"].sizes];
  test.use({ ...TOUCH, viewport: { width: sizes[0][0], height: sizes[0][1] } });

  test("what to do next is a finger's size, a selected module's line reads whole, and the model view moves nothing", async ({ page, app }) => {
    await taught(app);
    const wrong = {};
    for (const size of sizes) Object.assign(wrong, await atSize(page, size));
    expect(wrong).toEqual({});
  });

  test("on a phone on its side with the keys up PATCH ends on the screen, its rack in reach", async ({ page, app }) => {
    await taught(app);
    const seen = {};
    const sizes = [[874, 330], [667, 331], [667, 375]]; // the last with no browser's bars
    for (const size of sizes) seen[size.join("x")] = await withKeys(page, size);
    const whole = { past: 0, rack: true, next: true };
    expect(seen).toEqual({ "874x330": whole, "667x331": whole, "667x375": whole });
  });

  test("one thing at a time has the well's top line, and what is pressed on it is a finger's size where it is drawn", async ({ page, app }) => {
    await taught(app);
    const wrong = {};
    for (const [width, height] of [...sizes, [667, 375]]) { // the last with no browser's bars
      await page.setViewportSize({ width, height });
      for (const [when, what, act] of TURNS) {
        await act(page);
        await expect.poll(() => onTopLine(page), `${width}x${height}, ${when}`).toEqual([what]);
        for (const [q, got] of Object.entries(await wrongOnIt(page, what))) wrong[`${width}x${height} ${q}`] = got;
      }
    }
    expect(wrong, "under 44 px where it is drawn, or cut").toEqual({});
  });

  test("the model's guess is read out whatever has the well's top line, and what is not drawn there takes no focus", async ({ page, app }) => {
    await taught(app);
    await modelView(page, true);
    const said = page.locator("#guess-read").getByRole("status");
    const chips = page.getByRole("group", { name: "What each kind of module is worth to the model" });
    await expect(chips, "the chips, with nothing selected").toHaveCount(1);
    await walkTo(page, "vco");
    await expect.poll(() => onTopLine(page)).toEqual(["the module"]);
    await expect(said, "a live region while a module is selected").toHaveCount(1);
    await expect(said).toHaveText(/^guess · /);
    await expect(chips, "the chips, while a module is selected").toHaveCount(0);
  });

  test("the first edit on a phone on its side moves nothing under the finger, and neither does its bar going away", async ({ page, app }) => {
    await app.boot();
    await openPreset(app, "Reese", { finger: true });
    const sounds = ["Glass Pad", "Reese"];
    const at = {};
    const still = {};
    const sizes = [[874, 330], [667, 331], [667, 375], [844, 390]];
    const cases = [...sizes.map((s) => [s, "down"]), ...sizes.map((s) => [s, "up"])];
    for (const [i, [[width, height], keys]] of cases.entries()) {
      const size = `${width}x${height}, the keys ${keys}`;
      await page.setViewportSize({ width, height });
      await turnKeys(page, keys === "up");
      await rackAtRest(page);
      const rest = (await rackShown(page)).at;
      await page.locator("#rack-svg .rack-controls g[data-addr]").first().focus();
      await rackAtRest(page);
      const before = await rackShown(page);
      await page.keyboard.press("ArrowUp");
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowDown");
      await expect(page.locator("#pt-editbar")).toBeVisible();
      await rackAtRest(page);
      still[`${size}, edited`] = await rackShown(page);
      at[`${size}, edited`] = before;
      // The bar is there to press, with nothing over it.
      still[`${size}, KEEP AS NEW in reach`] = Math.min(...(await pressed(page, "#rack-commit"))) >= 40;
      at[`${size}, KEEP AS NEW in reach`] = true;
      // The drawer going the other way and back, the bar still up.
      await turnKeys(page, keys !== "up");
      await rackAtRest(page);
      still[`${size}, then turned, the rack whole`] = await rackInView(page);
      at[`${size}, then turned, the rack whole`] = true;
      await turnKeys(page, keys === "up");
      await rackAtRest(page);
      still[`${size}, and back`] = (await rackShown(page)).at;
      at[`${size}, and back`] = rest;
      // The drawer moved at PERFORM, where PATCH is not laid out.
      await goLevel(page, "perform");
      await turnKeys(page, keys !== "up");
      await turnKeys(page, keys === "up");
      await goLevel(page, "patch");
      await rackAtRest(page);
      still[`${size}, PERFORM and back`] = (await rackShown(page)).at;
      at[`${size}, PERFORM and back`] = rest;
      await openPreset(app, sounds[i % 2], { finger: true });
      await expect(page.locator("#pt-editbar")).toBeHidden();
      still[`${size}, opened another`] = (await rackShown(page)).at;
      at[`${size}, opened another`] = rest;
    }
    expect(still).toEqual(at);
  });
});

test.describe("on a laptop", () => {
  test.use({ ...MOUSE, viewport: { width: 1280, height: 720 } });

  test("the model view moves nothing, and its chips read to the last by the wheel and the arrow keys", async ({ page, app }) => {
    await taught(app);
    await rackAtRest(page);
    const rest = await rackShown(page);
    await modelView(page, true);
    await expect(page.locator("#pt-worth .pt-worth-chip").first()).toBeAttached();
    await rackAtRest(page);
    expect(await rackShown(page), "the rack under the model view").toEqual(rest);
    expect(await outOfReach(page), "chips no scrolling shows whole").toEqual({ chips: expect.any(Number), cut: [] });

    const row = await page.locator("#pt-worth").boundingBox();
    await page.mouse.move(row.x + row.width - 60, row.y + row.height / 2);
    await page.mouse.wheel(0, 200);
    await expect.poll(() => along(page), "the row after the wheel").toBeGreaterThan(100);
    expect(await rackShown(page), "the rack after the wheel").toEqual(rest);
    await page.mouse.wheel(0, -400);
    await expect.poll(() => along(page), "the row wheeled back").toBe(0);
    await page.locator("#pt-worth").focus();
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => along(page), "the row after an arrow key").toBeGreaterThan(0);
  });

  test("what the model makes of a module reads to the end of its line, by the keys and by the wheel, and stays put as a fit lands", async ({ page, app }) => {
    await taught(app);
    await modelView(page, true);
    await walkTo(page, "filter");
    await expect(page.locator("#pt-read .pr-line .pr-model")).toHaveCount(1);
    expect(await lineShows(page), "at rest").toEqual({ name: true, end: false, fades: ["end"] });
    await page.keyboard.press("PageDown");
    await page.keyboard.press("PageDown");
    await expect.poll(() => lineShows(page), "after PageDown").toEqual({ name: false, end: true, fades: ["start"] });
    await expect(page.locator('#rack-svg g.mod-group[data-kind="filter"]:focus'), "the filter keeps the focus").toHaveCount(1);
    await page.keyboard.press("PageUp");
    await page.keyboard.press("PageUp");
    await expect.poll(() => lineShows(page), "after PageUp").toEqual({ name: true, end: false, fades: ["end"] });
    await page.locator("#pt-read .pr-line").hover();
    // Firefox scrolls a box this small by its own height a turn, at most.
    await expect(async () => {
      await page.mouse.wheel(0, 40);
      expect(await lineShows(page), "after the wheel").toEqual({ name: false, end: true, fades: ["start"] });
    }).toPass({ timeout: 10_000 });

    // A fit that moves every lean: other figures in the line, and the same
    // part of it in view.
    const words = await page.locator("#pt-read .pr-model").textContent();
    await app.inject(await page.evaluate(() => {
      const fit = structuredClone(window.__tap.last.fitted);
      for (const s of fit.views.styles) for (const t of s.theta) t.mean += 0.01;
      return { type: "fitted", views: fit.views, status: fit.status };
    }));
    await expect(page.locator("#pt-read .pr-model"), "the new fit's figures").not.toHaveText(words);
    expect(await lineShows(page), "after the fit").toEqual({ name: false, end: true, fades: ["start"] });
  });

  test("a module reached with Tab while it is out of the well is brought in by the camera, and the well stays put", async ({ page, app }) => {
    await taught(app);
    await modelView(page, true);
    await rackAtRest(page);
    const { at } = await rackShown(page);
    await page.mouse.move(at[0] + at[2] / 2, at[1] + at[3] / 2);
    await page.mouse.wheel(1200, 0);
    await rackAtRest(page);
    await page.locator("#pt-worth").focus();
    await expect(async () => {
      await page.keyboard.press("Tab");
      await expect(page.locator("#rack-svg g.mod-group:focus")).toHaveCount(1, { timeout: 100 });
    }, "Tab reaches a module").toPass();
    await expect.poll(() => selectedInWell(page), "the module's name in the well").toBe(true);
    expect((await rackShown(page)).at, "the well's place").toEqual(at);

    // That module half past the edge, and pressed just after a note key: the
    // focus a press brings is not the keyboard's.
    const key = await page.locator("#rack-svg .rack-plates g.selected").getAttribute("data-key");
    const plate = page.locator(`#rack-svg .rack-plates g[data-key="${key}"] .mod-plate`);
    await page.keyboard.press("Escape");
    await expect(page.locator("#rack-svg .rack-plates g.selected")).toHaveCount(0);
    await page.mouse.wheel((await plate.boundingBox()).x - at[0] + 40, 0);
    await rackAtRest(page);
    const b = await plate.boundingBox();
    expect(b.x, "the module's left edge is past the well's").toBeLessThan(at[0]);
    const before = await rackShown(page);
    await page.keyboard.press("a");
    await page.mouse.click(b.x + b.width - 20, b.y + b.height - 6);
    await expect(page.locator("#rack-svg .rack-plates g.selected")).toHaveAttribute("data-key", key);
    await rackAtRest(page);
    expect(await rackShown(page), "the rack after a press").toEqual(before);
  });

  test("one thing at a time has the well's top line in a narrow window", async ({ page, app }) => {
    await taught(app);
    await page.setViewportSize({ width: 900, height: 720 });
    for (const [when, what, act] of TURNS) {
      await act(page);
      await expect.poll(() => onTopLine(page), when).toEqual([what]);
    }
  });

  test("no guess stands over a module, wherever the rack is moved", async ({ page, app }) => {
    await taught(app);
    await modelView(page, true);
    // Across, up, down and back, as a trackpad's two fingers take it.
    for (const [dx, dy] of [[0, 0], [260, 0], [260, 60], [260, -120], [-500, 0]]) {
      const well = await page.locator("#rack-scroll").boundingBox();
      await page.mouse.move(well.x + well.width / 2, well.y + well.height / 2);
      await page.mouse.wheel(dx, dy);
      await rackAtRest(page);
      expect(await overModules(page), `after a turn of ${dx}, ${dy}`).toEqual({ drawn: expect.any(Number), over: [] });
    }
    expect((await overModules(page)).drawn, "the guess and its runners-up are drawn").toBeGreaterThanOrEqual(3);
  });
});
