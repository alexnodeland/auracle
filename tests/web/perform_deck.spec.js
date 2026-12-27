// PERFORM's dials: four across, Wander the last of them, one word under each,
// and one line over them that names the knobs of the one in the hand (#806).
//
// - The words. Every dial is given the longest the palette can say, of each
//   kind (its two ends, the one way it turns, the end it is turned to,
//   *listening…*, *ask for it*, Wander's zones), at every size screens.js
//   has and four more, with the keys down and up, on a panel of six controls
//   and on one of eight (five across). Each stands whole, in its own column,
//   clear of the next one's, of the name over it and of what is under it, and
//   none of them moves a dial: the room a second line takes is there before
//   it is needed. The same of the model view's words over them. Nor does any
//   word of a dial's own, in the room the app itself keeps for it.
// - Nothing moves: not as a dial is held, turned and let go, nor as an offer
//   lands, at a phone's sizes with the keys down, up and TALL.
// - The line names a held dial's knobs as its tooltip does, in its order, all
//   of them or how many more, for a mouse, a finger, the arrow keys and a MIDI
//   knob; it says what letting go of an amber dial asks for, and whether
//   velocity plays the dial. Of two dials turned at once it names the last
//   one taken, until that one is let go. It names none at rest: as the hand
//   lifts, as a press is taken away from the page, and once the keys or the
//   knob are quiet.
// - Wander among them turns under a finger, and the line says what it is doing
//   while it is held, as its tooltip does; it freezes on a tap, goes by the
//   arrow keys, and is left alone by a wheel (no dial answers one).
const { test, expect, PERFORM_SEED, setKeys, openKeys, more } = require("./fixtures");
const { SCREENS, TOUCH } = require("./screens");
const { holdOffers, landOffer } = require("./offer_page");

const deck = (page) => page.locator("#view-perform .pf-deck");
const dial = (page, name) => deck(page).locator(`.pf-knob[aria-label="${name}"]`);
const said = (page, name) => dial(page, name).locator(".pf-k-sub");
const line = (page) => page.locator("#view-perform .pf-moves-w");

/** What it says with no dial in the hand: the preset plays on the wiring it
 *  ships with, and its own measurement is held, so it says that one is on. */
const REST = "re-checking";

async function boot(page, app, { offers = false } = {}) {
  if (offers) await holdOffers(page, app);
  await app.hold("perform_wired");
  await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
  await app.openOnPerform("Glass Pad");
}

/** The window at this size, and everything where it will stand. */
async function sized(page, width, height, keys) {
  await page.setViewportSize({ width, height });
  if (keys) await setKeys(page, keys);
  await page.evaluate(async () => {
    const at = () => { const r = document.querySelector("#view-perform .pf-deck").getBoundingClientRect(); return `${r.x},${r.y},${r.width},${r.height}`; };
    for (let same = 0, was = ""; same < 6; was = at()) {
      await new Promise((ok) => requestAnimationFrame(ok));
      same = at() === was ? same + 1 : 0;
    }
  });
}

/** The palette's two longest words, put on the panel after the six. */
async function eight(page) {
  await more(page, "Arrange your controls");
  for (const name of ["Throb", "Distance"]) {
    await page.locator(".pp .pp-row:not(.on)", { has: page.locator(".pp-name", { hasText: new RegExp(`^${name}$`, "i") }) }).locator(".pp-place").click();
  }
  await page.keyboard.press("Escape");
  await expect(deck(page).locator(".pf-knob")).toHaveCount(9);
}

/** Every dial given each word of its own in turn (its ends, the one way it
 *  turns, the end it is turned to, *listening…*, *ask for it*), in the room the
 *  app keeps for it: which of them move a ring. */
const OWN_WORDS_MOVE = async () => {
  const { PALETTE, dialWord } = await import("/words.js");
  const tiles = [...document.querySelectorAll("#view-perform .pf-deck > .pf-knob[data-index]")];
  const subs = tiles.map((t) => t.querySelector(".pf-k-sub"));
  const at = () => tiles.map((t) => { const r = t.querySelector("svg").getBoundingClientRect(); return `${r.left.toFixed(1)},${r.top.toFixed(1)}`; }).join(" ");
  const KINDS = {
    ends: () => ({}), "toward its low end": (c) => ({ only: c.low }), "toward its high end": (c) => ({ only: c.high }),
    low: () => ({ turn: -1 }), high: () => ({ turn: 1 }), listening: () => ({ listening: true }), ask: () => ({ ask: true }),
  };
  const was = subs.map((e) => e.textContent), base = at();
  const moved = Object.entries(KINDS).filter(([, state]) => {
    subs.forEach((e, i) => { const c = PALETTE[tiles[i].dataset.index]; [e.textContent] = dialWord({ low: c.low, high: c.high, ...state(c) }); });
    return at() !== base;
  });
  subs.forEach((e, i) => { e.textContent = was[i]; });
  return moved.map(([kind]) => `the dials' own words, ${kind}, move a ring`);
};

/** Every dial given the longest word of each kind in turn, and what is wrong
 *  with how it stands. In one task, so nothing repaints between. */
const WORDS_WRONG = async () => {
  const { PALETTE, dialWord, leanWord } = await import("/words.js");
  const root = document.querySelector("#view-perform");
  const tiles = [...root.querySelectorAll(".pf-deck > .pf-knob")];
  const longest = (list) => list.reduce((a, b) => (b.length > a.length ? b : a));
  const word = (at) => longest(PALETTE.flatMap((c) => at.map((x) => dialWord({ low: c.low, high: c.high, ...x(c) })[0])));
  const ends = word([() => ({})]);
  const toward = word([(c) => ({ only: c.low }), (c) => ({ only: c.high })]);
  const states = { ends, toward, turned: word([() => ({ turn: 1 }), () => ({ turn: -1 })]), listening: dialWord({ listening: true })[0], ask: dialWord({ ask: true })[0], frozen: "frozen" };
  const lean = longest(PALETTE.flatMap((c) => [leanWord(c.aim, 1, true), leanWord(c.aim, -1, true)]));
  const was = tiles.map((t) => [t.querySelector(".pf-k-sub").textContent, t.querySelector(".pf-k-leanw").textContent, t.className]);
  const bad = [];
  const box = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
  const lines = (e) => { const r = document.createRange(); r.selectNodeContents(e); return [...r.getClientRects()].filter((q) => q.width > 1); };
  const at = () => tiles.map((t) => { const r = t.querySelector("svg").getBoundingClientRect(); return `${r.left.toFixed(1)},${r.top.toFixed(1)}`; }).join(" ");
  // The pads are over them where the screen scrolls to what is under, as it may
  // once the words are these.
  const below = () => ([root, root.querySelector(".pf-right")].some((e) => e.scrollHeight > e.clientHeight + 1) ? [] : [...root.querySelectorAll(".pf-pads .btn")]);
  // The room for them, as the app keeps it for its own (OWN_WORDS_MOVE holds
  // it to that), put back after.
  const kept = tiles.map((t) => { const l = t.querySelector(".pf-k-line"), { ends: e, toward: w } = l.dataset; Object.assign(l.dataset, { ends, toward }); return () => { for (const [k, v] of [["ends", e], ["toward", w]]) { if (v == null) delete l.dataset[k]; else l.dataset[k] = v; } }; });
  const base = at();
  const check = (kind, text, sel, near = 3) => {
    const words = tiles.map((t) => t.querySelector(sel));
    for (const w of words) w.textContent = text;
    if (at() !== base) bad.push(`${kind} "${text}" moves a dial`);
    words.forEach((w, i) => {
      const t = tiles[i].getBoundingClientRect(), r = box(w), name = box(tiles[i].querySelector(".pf-k-name"));
      if (r.left < t.left - (4 - near) || r.right > t.right + (4 - near)) bad.push(`${kind} "${text}" is ${r.width.toFixed(0)} px in a column of ${t.width.toFixed(0)}`);
      if (r.top < name.bottom - 3) bad.push(`${kind} "${text}" stands on its dial's name`);
      const next = words[i + 1], q = next && box(next);
      if (q && Math.abs(q.top - r.top) < 4 && q.left - r.right < near) bad.push(`${kind} "${text}" is ${(q.left - r.right).toFixed(1)} px from the next dial's`);
      for (const l of lines(w)) {
        // The next row's rings, and the pads.
        for (const o of [...tiles.map((x) => x.querySelector(".pf-k-half")), ...below()]) {
          const b = o.getBoundingClientRect();
          if (l.bottom - 3 > b.top && l.top + 3 < b.bottom && l.right > b.left && l.left < b.right && b.top > t.top + 8) bad.push(`${kind} "${text}" runs ${(l.bottom - b.top).toFixed(0)} px into what is under it`);
        }
      }
    });
  };
  for (const [kind, text] of Object.entries(states)) check(kind, text, ".pf-k-sub");
  document.body.classList.add("model-view");
  for (const t of tiles) t.classList.add("leaning");
  // (One dial at a time can say it: in ninths of a 568 px screen's half its
  // last word is 2 px past the column at each side, and clear of the next.)
  check("the model's", lean, ".pf-k-leanw", 0.5);
  document.body.classList.remove("model-view");
  // The names, as they are.
  const names = tiles.map((t) => box(t.querySelector(".pf-k-name")));
  names.forEach((r, i) => {
    const q = names[i + 1];
    if (q && Math.abs(q.top - r.top) < 4 && q.left - r.right < 2) bad.push(`names ${i} and ${i + 1} are ${(q.left - r.right).toFixed(1)} px apart`);
  });
  tiles.forEach((t, i) => { t.querySelector(".pf-k-sub").textContent = was[i][0]; t.querySelector(".pf-k-leanw").textContent = was[i][1]; t.className = was[i][2]; kept[i](); });
  return [...new Set(bad)];
};

/** The sizes of `screens.js`'s list `name` and the four and more besides, each
 *  with the keys down and up where a phone's keys come and go. */
const MORE = { "a phone held upright": [[320, 568], [390, 844], [402, 815]], "a phone on its side": [[568, 320], [667, 375], [800, 360], [844, 390]], "a laptop": [[1000, 800], [1280, 800]] };
const statesOf = (name, sizes) => [...sizes, ...(MORE[name] || [])].flatMap((size) => (name.includes("phone") ? ["down", "up"] : [undefined]).map((keys) => [...size, keys]));

/** What is wrong with the words under `n` dials, by the state it is wrong in. */
async function wordsWrong(page, states, n) {
  const wrong = {};
  for (const [width, height, keys] of states) {
    await sized(page, width, height, keys);
    const bad = [...(await page.evaluate(OWN_WORDS_MOVE)), ...(await page.evaluate(WORDS_WRONG))];
    if (bad.length) wrong[`${width}x${height}, keys ${keys || "there"}, ${n} dials`] = bad;
  }
  return wrong;
}

for (const [name, { use, sizes }] of Object.entries(SCREENS)) {
  test.describe(name, () => {
    test.use({ ...use, viewport: { width: 1180, height: 746 } });

    test(`on ${name} the longest word under each dial is whole, clear of the next, and moves nothing`, async ({ page, app }) => {
      await boot(page, app);
      const states = statesOf(name, sizes);
      expect(await wordsWrong(page, states, 7)).toEqual({});
      await sized(page, 1180, 746);
      await eight(page);
      expect(await wordsWrong(page, states, 9)).toEqual({});
    });
  });
}

test.describe("a tablet's window, resized", () => {
  test.use({ ...TOUCH, viewport: { width: 1180, height: 746 } });

  test("the dials stand four across, Wander last, and one row of them all on a phone on its side with its keys up", async ({ page, app }) => {
    await boot(page, app);
    const rows = () => deck(page).evaluate((d) => {
      const by = new Map();
      for (const k of d.children) { const y = Math.round(k.getBoundingClientRect().top); by.set(y, [...(by.get(y) || []), k.getAttribute("aria-label")]); }
      return [...by.values()];
    });
    const FOUR = [["Bright", "Snap", "Motion", "Body"], ["Grit", "Space", "Wander"]];
    await sized(page, 1280, 800);
    expect(await rows()).toEqual(FOUR);
    await sized(page, 402, 725, "down");
    expect(await rows()).toEqual(FOUR);
    await sized(page, 874, 330, "down");
    expect(await rows()).toEqual(FOUR);
    await sized(page, 874, 330, "up");
    expect(await rows()).toEqual([FOUR.flat()]);
  });
});

/** Where everything a hand is on or near stands. */
const PLACES = () => [...document.querySelectorAll("#view-perform :is(.pf-moves, .pf-deck, .pf-knob, .pf-knob svg, .pf-k-name, .pf-pads, .pf-pads .btn)")]
  .filter((e) => e.getClientRects().length)
  .map((e) => {
    const r = e.getBoundingClientRect(), of = e.closest(".pf-knob")?.getAttribute("aria-label") || (e.matches(".pf-main") ? "main" : e.dataset.pad) || "";
    return `${of} ${(e.getAttribute("class") || "").split(" ")[0]} ${[r.left, r.top, r.width, r.height].map((n) => Math.round(n * 2) / 2).join(" ")}`;
  });

/** The window at a size with the keys down, up or TALL. */
async function keysAs(page, [width, height, keys]) {
  const big = page.locator("#bigkeys-btn");
  if ((keys === "tall") !== ((await big.getAttribute("aria-pressed")) === "true")) {
    await setKeys(page, "up");
    await openKeys(page);
    await big.click();
    await page.keyboard.press("Escape");
  }
  await sized(page, width, height, keys === "down" ? "down" : "up");
}

/** How far PERFORM scrolls at each of these sizes, keys down and up, where it
 *  scrolls at all. */
async function scrolledAt(page, sizes) {
  const by = {};
  for (const [width, height] of sizes) {
    for (const keys of ["down", "up"]) {
      await sized(page, width, height, keys);
      const over = await page.evaluate(() => Math.max(...["#view-perform", "#view-perform .pf-right"].map((sel) => { const e = document.querySelector(sel); return e.scrollHeight - e.clientHeight; })));
      if (over > 1) by[`${width}x${height}, keys ${keys}`] = `${over} px`;
    }
  }
  return by;
}

test.describe("a phone", () => {
  test.use({ ...TOUCH, viewport: { width: 1180, height: 746 } });

  test("with eight controls on the panel every dial and pad is still whole on a phone's screen, the guide's pill up, and on the smallest once it has gone", async ({ page, app }) => {
    await boot(page, app);
    await eight(page);
    await expect(page.locator("#guide .next")).toBeVisible();
    expect(await scrolledAt(page, [[360, 640], [375, 667], [390, 664], [402, 725], [393, 793], [402, 815], [430, 873], [874, 330], [852, 373]])).toEqual({});
    await sized(page, 402, 725, "down"); // where the pill can be put away
    await page.getByRole("button", { name: "Stop showing these" }).click();
    await expect(page.locator("#guide")).toBeHidden();
    expect(await scrolledAt(page, [[320, 568], [375, 547]]), "the pill gone").toEqual({});
  });

  test("nothing moves as a dial is held, turned and let go, or as an offer lands", { tag: "@slow" }, async ({ page, app }) => {
    await boot(page, app, { offers: true });
    const STATES = [[402, 725, "down"], [402, 725, "up"], [430, 873, "up"], [375, 547, "down"], [874, 330, "down"], [667, 331, "up"], [402, 725, "tall"], [430, 873, "tall"]];
    const stand = async (state) => {
      await keysAs(page, state);
      return page.evaluate(PLACES);
    };
    for (const state of STATES) {
      const say = `${state[0]}x${state[1]}, keys ${state[2]}`;
      const rest = await stand(state);
      const ring = dial(page, "Bright").locator("svg");
      await ring.scrollIntoViewIfNeeded();
      const from = await page.evaluate(PLACES);
      const b = await ring.boundingBox();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
      await page.mouse.down();
      await expect(line(page)).toHaveText("cutoff");
      expect(await page.evaluate(PLACES), `${say}, held`).toEqual(from);
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2 - 30, { steps: 4 });
      await expect(said(page, "Bright")).toHaveText("bright");
      expect(await page.evaluate(PLACES), `${say}, turned`).toEqual(from);
      await page.mouse.up();
      await expect(line(page)).toHaveText(REST);
      expect(await page.evaluate(PLACES), `${say}, let go`).toEqual(from);
      await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2);
      await page.mouse.move(5, 5);
      expect(rest.length).toBeGreaterThan(20);
    }
    // …and an offer: what is under a hand is where it was before one was up.
    await page.locator(".view.perform, .pf-right").evaluateAll((es) => es.forEach((e) => { e.scrollTop = 0; }));
    const before = {};
    for (const state of STATES) before[state.join()] = await stand(state);
    await stand(STATES[0]);
    await landOffer(page, app);
    for (const state of STATES) expect(await stand(state), `${state.join(" ")}, an offer up`).toEqual(before[state.join()]);
  });

  test("a finger holding a dial reads its knobs over them, and Wander turns, freezes and is left alone by a wheel", async ({ page, app, browserName }) => {
    // eslint-disable-next-line playwright/no-skipped-test -- a browser that cannot make the gesture, not a test turned off
    test.skip(browserName !== "chromium", "a finger's drag is the browser's own touches (CDP, Chromium)");
    await boot(page, app);
    await sized(page, 402, 725, "down");
    const cdp = await page.context().newCDPSession(page);
    // Each finger down is [x, y], and its place in the list its id; a "touchEnd"
    // names the one that lifts by its id, or lifts them all.
    const fingers = (type, ...at) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at.map(([x, y, n], id) => ({ x, y, id: n ?? id })) });
    const touch = (type, ...at) => fingers(type, ...(at.length ? [at] : []));
    const mid = async (name) => { const b = await dial(page, name).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 3]; };
    const [bx, by] = await mid("Bright");
    await touch("touchStart", bx, by);
    await expect(line(page)).toHaveText("cutoff");
    await touch("touchMove", bx, by - 40);
    await expect(said(page, "Bright")).toHaveText("bright");
    await touch("touchEnd");
    await expect(line(page)).toHaveText(REST);
    // Two at once, both turned: the line names the last one taken, whichever
    // moved last, and the other once that one is let go.
    const moves = async (name) => {
      const [x, y] = await mid(name);
      await touch("touchStart", x, y);
      await expect(line(page)).not.toHaveText(REST);
      const text = await line(page).textContent();
      await touch("touchEnd");
      await expect(line(page)).toHaveText(REST);
      return text;
    };
    const other = await moves("Motion");
    expect(other).not.toBe("cutoff");
    const [mx, my] = await mid("Motion");
    await fingers("touchStart", [bx, by]);
    await fingers("touchStart", [bx, by], [mx, my]);
    await expect(line(page)).toHaveText(other);
    const said2 = await seenOn(page);
    for (let i = 1; i <= 6; i++) await fingers("touchMove", [bx, by + 5 * i], [mx, my - 5 * i]);
    for (let i = 1; i <= 6; i++) await fingers("touchMove", [bx, by + 30 + 5 * i], [mx, my - 30]);
    await app.quiet(100);
    expect(await said2(), "the line while both turn").toEqual([other]);
    await fingers("touchEnd", [mx, my - 30, 1]);
    await expect(line(page)).toHaveText("cutoff");
    await touch("touchEnd");
    await expect(line(page)).toHaveText(REST);
    // Wander: 60 px up is a third of the way, into *ideas*.
    const [wx, wy] = await mid("Wander");
    await expect(said(page, "Wander")).toHaveText("still");
    await touch("touchStart", wx, wy);
    for (let i = 1; i <= 6; i++) await touch("touchMove", wx, wy - 10 * i);
    await expect(said(page, "Wander")).toHaveText("ideas");
    await expect(line(page), "turned to another zone, its first move comes after it is let go").toHaveText("ideas");
    await touch("touchEnd");
    await expect(line(page)).toHaveText(REST);
    // Held again, settled there, an arrow key still settling as the finger
    // comes (the line stayed after it lifted): what it is doing, as its tooltip
    // says it, which is its zone or that it waits for the hands.
    await dial(page, "Wander").focus();
    await page.keyboard.press("ArrowDown");
    await touch("touchStart", wx, wy);
    await touch("touchMove", wx, wy - 4);
    await expect(line(page)).toHaveText(/^(ideas|paused \d+ s$)/);
    await expect.poll(() => page.evaluate(() => document.querySelector("#view-perform .pf-wander").title.split("\n").includes(document.querySelector("#view-perform .pf-moves-w").textContent)), "the tooltip says the same").toBe(true);
    const whole = () => page.locator(".pf-moves").evaluate((e) => e.scrollWidth <= e.clientWidth);
    expect(await whole()).toBe(true);
    await touch("touchEnd");
    await expect(line(page)).toHaveText(REST);
    await page.touchscreen.tap(wx, wy);
    await expect(said(page, "Wander")).toHaveText("frozen");
    await page.touchscreen.tap(wx, wy);
    await expect(said(page, "Wander")).toHaveText("ideas");
    const was = await dial(page, "Wander").getAttribute("aria-valuenow");
    await page.mouse.move(wx, wy);
    await page.mouse.wheel(0, 120);
    await app.quiet(200);
    await expect(dial(page, "Wander")).toHaveAttribute("aria-valuenow", was);
  });
});

/** What the line over the dials says from here on, each once. */
async function seenOn(page) {
  await page.evaluate(() => {
    const e = document.querySelector("#view-perform .pf-moves-w");
    const all = (window.__said = new Set([e.textContent]));
    window.__saying?.disconnect();
    window.__saying = new MutationObserver(() => all.add(e.textContent));
    window.__saying.observe(e, { childList: true, characterData: true, subtree: true });
  });
  return () => page.evaluate(() => [...window.__said]);
}

/** What a dial's tooltip says it moves: "raises filter cutoff, lowers …". */
const tooltipKnobs = async (page, name) => [...(await dial(page, name).getAttribute("title")).split("\n")[0].matchAll(/(?:raises|lowers) (.+?)(?=, (?:raises|lowers) | as you turn)/g)].map((m) => m[1]);
/** Held to it: each name in the line is the tooltip's in its place, with or
 *  without its module, and "+n" the rest. */
function sameKnobs(text, title) {
  const names = text.split(" · ");
  const more = names.at(-1).match(/^(.*) \+(\d+)$/);
  if (more) names[names.length - 1] = more[1];
  expect(names.length + (more ? Number(more[2]) : 0), `"${text}" counts ${title.join(", ")}`).toBe(title.length);
  names.forEach((n, i) => expect(title[i], `"${text}" beside its tooltip`).toMatch(new RegExp(`(^|\\s)${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`)));
}

test.describe("a desk", () => {
  test.use({ viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false });

  test("a dial in the hand has its knobs named over them, as its tooltip names them, and nothing is named at rest", async ({ page, app }) => {
    await boot(page, app);
    const names = await deck(page).locator(".pf-knob:not(.search):not(.pf-wander)").evaluateAll((ks) => ks.map((k) => k.getAttribute("aria-label")));
    expect(names.length).toBeGreaterThan(3);
    await expect(line(page)).toHaveText(REST);
    // All of them on a desk, whose line has the room.
    for (const [width, height, whole] of [[1280, 800, /^[^+]+$/], [402, 725, /./]]) {
      await sized(page, width, height);
      for (const name of names) {
        const b = await dial(page, name).locator("svg").boundingBox();
        await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
        await page.mouse.down();
        await expect(line(page), `${name} at ${width} px`).toHaveText(whole);
        const text = await line(page).textContent();
        sameKnobs(text, await tooltipKnobs(page, name));
        // Whole, on one line, inside the column.
        const fits = await page.locator(".pf-moves").evaluate((e) => e.scrollWidth <= e.clientWidth && e.scrollHeight <= e.clientHeight + 2);
        expect(fits, `"${text}" at ${width} px`).toBe(true);
        // …with the vel tag where velocity plays it.
        const vel = await dial(page, name).evaluate((e) => /Your velocity plays this control/.test(e.title) && /Your velocity plays this control/.test(e.getAttribute("aria-description")));
        await expect(page.locator(".pf-moves .pf-k-vel")).toBeVisible({ visible: vel });
        await page.mouse.up();
        await expect(line(page)).toHaveText(REST);
        await expect(page.locator(".pf-moves .pf-k-vel")).toBeHidden();
      }
    }
  });

  test("the line over the dials goes with the hand: a press taken away, the arrow keys gone quiet, an amber dial let go", async ({ page, app }) => {
    await boot(page, app);
    const bright = dial(page, "Bright");
    // The page loses the press (a system gesture takes it): no lift comes.
    const b = await bright.locator("svg").boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await expect(line(page)).toHaveText("cutoff");
    await bright.evaluate((e) => e.dispatchEvent(new PointerEvent("pointercancel", { pointerId: 1, bubbles: true })));
    await expect(line(page)).toHaveText(REST);
    await page.mouse.up();
    // The arrow keys: named from the first, until they are quiet.
    await bright.focus();
    await page.keyboard.press("ArrowUp");
    await expect(line(page)).toHaveText("cutoff");
    await expect(said(page, "Bright")).toHaveText("bright");
    await expect(line(page)).toHaveText(REST, { timeout: 2_000 });
    await page.keyboard.press("Home");
    await expect(said(page, "Bright")).toHaveText("dark · bright");
    await expect(line(page)).toHaveText(REST, { timeout: 2_000 });
    // An amber dial: what letting go would do, and the word under it stands.
    const amber = deck(page).locator(".pf-knob.search").first();
    const g = await amber.locator("svg").boundingBox();
    await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
    await page.mouse.down();
    await expect(line(page)).toHaveText("");
    await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2 - 12, { steps: 3 });
    await expect(line(page)).toHaveText("turn further to ask");
    await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2 - 60, { steps: 3 });
    await expect(line(page)).toHaveText(/^let go to (ask for|add a) /);
    await expect(amber.locator(".pf-k-sub")).toHaveText("ask for it");
    await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2, { steps: 3 });
    await page.mouse.up();
    await expect(line(page)).toHaveText(REST);
  });

  test("a MIDI knob names what it moves while it turns", async ({ page, app }) => {
    await page.addInitScript(`(() => {
      const input = { id: "pw", name: "Test pot", manufacturer: "", state: "connected", onmidimessage: null };
      const access = { inputs: new Map([["pw", input]]), outputs: new Map(), onstatechange: null };
      Object.defineProperty(navigator, "requestMIDIAccess", { configurable: true, value: () => Promise.resolve(access) });
      window.__cc = (cc, v) => input.onmidimessage && input.onmidimessage({ data: new Uint8Array([0xb0, cc, v]), timeStamp: performance.now() });
    })()`);
    await boot(page, app);
    await page.locator("#midi-ind").click();
    // The first knob turned takes the first dial, once it passes where it stands.
    for (const v of [40, 70, 90]) await page.evaluate((x) => window.__cc(20, x), v);
    await expect(said(page, "Bright")).toHaveText("bright");
    await expect(line(page)).toHaveText("cutoff");
    await expect(line(page)).toHaveText(REST, { timeout: 2_000 });
  });
});
