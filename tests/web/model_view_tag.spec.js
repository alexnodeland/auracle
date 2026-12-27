// The model view's tag covers no word, control or picture (#525).
//
// The tag ("what it believes, from 8 picks", "still guessing · 6 more picks
// and it fits") stood centered under the header whatever was there: over
// the top half of KEEP and BACK at 1440 × 900, over EVOLVE's pips and its
// question on a phone, over each level's title. It takes no pointer, so what
// it covered still worked, unread. It stands now (main.js `placeModelTag`)
// in the header where that has the room, else in the place of the level's
// own line, which is unseen while the tag says its words there and back once
// it has.
//
// What this claims, with the view held up with ⌥, on a desk, a tablet and
// phones upright and on their side, on a phone with the keys up too: over
// PERFORM with the sound boot deals, then at each level with a preset moved
// from home, so KEEP and BACK are up:
//
//  - no word on the page, no control and no picture (EVOLVE's cards and
//    small map, TASTE's map, LEARNING's panels, PERFORM's faces, PATCH's
//    rack) is under the tag. Every word and control the page shows is
//    measured, not a list of those the app keeps clear of;
//  - where the tag stands (`PLACES`), and that a line it takes keeps its box
//    while it is unseen, and is seen again, there, once the view goes;
//  - a tapped view gives the line back once the tag has said its words, and
//    a pick made then does not take it again;
//  - the words whole, with the tag's LED at 1440 × 900, where there is room
//    for it, or without the stars and the cuts where those have no room,
//    never cut short, down to a screen 320 px wide, and all of them a
//    screen reader's; and whole on a line of PERFORM's at 667 × 331 with
//    the words 6 px wider, as another platform's text is (CI's Linux: 5);
//  - EVOLVE's link keeps the focus and its place: the tag stands aside;
//  - with the view held up, a rail stop gives the level left its line back in
//    the click's own task, and the tag takes the line of the level reached
//    in the task the move lands in;
//    PERFORM scrolled until its line is out of sight puts the tag in the
//    first steps' pill's place, or aside once they are done, and scrolled
//    back, on its line;
//  - PERFORM's line is the hand's while a dial is held: the first steps' pill
//    makes way instead (the maintainer's call of 2026-11-01), and the pill's
//    closing line, said once ever, is never unseen;
//  - a toast on the header's line hides the tag there until it goes, its
//    words still a status.
//
// Where it stands aside its words are still a status. It does so over PATCH
// wherever the belief line shows, which says what the model makes of the
// sound, over PERFORM while a dial is held once the first steps are done, and
// over LEARNING on a small phone on its side.
const { test, expect, goLevel, setKeys, stopOf, modelView } = require("./fixtures");

const LEVELS = ["perform", "patch", "evolve", "taste", "learning"];
// PERFORM's first steps (perform.js, main.js), as `auracle-guide` keeps them.
const STEPS = ["play", "turn", "offer", "zoom", "model"];

/** Where the tag is and what it covers: `place`, "header", the line it
 *  stands on, "aside", "down" or "rising"; `covers`, every word, control and
 *  picture under it. */
const TAG = () => {
  const tag = document.getElementById("model-tag");
  if (!document.body.classList.contains("model-view")) return { place: "down", covers: [] };
  const taken = [...document.querySelectorAll(".under-tag")];
  if (tag.classList.contains("aside")) {
    const quiet = getComputedStyle(tag).opacity === "0" && tag.getAttribute("role") === "status" && tag.textContent.trim().length > 0;
    return { place: tag.getAnimations().length ? "rising" : quiet && !taken.length ? "aside" : "aside, but seen, silent or holding a line", covers: [] };
  }
  if (tag.getAnimations().length || getComputedStyle(tag).opacity !== "1") return { place: "rising", covers: [] };
  const t = tag.getBoundingClientRect();
  const meets = (r) => r.left < t.right - 0.5 && r.right > t.left + 0.5 && r.top < t.bottom - 0.5 && r.bottom > t.top + 0.5;
  const visible = (e) => !tag.contains(e) && e.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  // A box cut by every pane around `e` that clips, or null.
  const seen = (e, box) => {
    let r = { left: box.left, top: box.top, right: box.right, bottom: box.bottom };
    for (let p = e; p && p !== document.body; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (cs.overflowX === "visible" && cs.overflowY === "visible") continue;
      const c = p.getBoundingClientRect();
      r = { left: Math.max(r.left, c.left), top: Math.max(r.top, c.top), right: Math.min(r.right, c.right), bottom: Math.min(r.bottom, c.bottom) };
    }
    return r.right - r.left > 1 && r.bottom - r.top > 1 ? r : null;
  };
  const covers = [];
  const under = (what, e, box) => {
    const r = seen(e, box);
    if (r && meets(r)) covers.push(what);
  };
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (walk.nextNode()) {
    const e = walk.currentNode.parentElement;
    const says = walk.currentNode.data.trim();
    if (!says || !visible(e)) continue;
    // No taller than its element: a word's box is its font's, 10 px longer
    // than its letters where TASTE's title is set tight.
    const own = e.getBoundingClientRect();
    range.selectNodeContents(walk.currentNode);
    for (const b of range.getClientRects()) {
      under(`the word "${says.slice(0, 30)}"`, e, { left: b.left, right: b.right, top: Math.max(b.top, own.top), bottom: Math.min(b.bottom, own.bottom) });
    }
  }
  const controls = "button, a[href], input:not([type=hidden]), select, textarea, [role=slider], [role=tab], [role=link], [role=application], [tabindex='0']";
  const pictures = ".duel-card, #ev-map, .ts-well, .md-panel, .pf-faces, .pf-xy, .pf-why-body, #rack-scroll, .inhand-face";
  const name = (e) => `${e.id ? `#${e.id}` : `.${[...e.classList].join(".")}`} "${(e.getAttribute("aria-label") || e.textContent || "").trim().replace(/\s+/g, " ").slice(0, 28)}"`;
  for (const e of document.querySelectorAll(controls)) if (visible(e)) under(`the control ${name(e)}`, e, e.getBoundingClientRect());
  // (The first steps' pill lies over PERFORM's drawing, and so does the tag in its place.)
  const lent = document.querySelector("#guide.under-tag") ? ".pf-faces" : "none";
  for (const e of document.querySelectorAll(pictures)) if (visible(e) && !e.matches(lent)) under(`the picture ${name(e)}`, e, e.getBoundingClientRect());
  if (t.left < 0 || t.right > innerWidth) covers.push("the window's edge");
  const bar = document.getElementById("header").getBoundingClientRect();
  const lines = { "EVOLVE's line": "#duel-mid .teach", "TASTE's line": "#taste-sub", "TASTE's title": "#view-taste .lv-title", "LEARNING's line": "#md-sub", "LEARNING's title": "#view-learning .lv-title", "PERFORM's line": ".pf-moves", "the pill": "#guide", "PATCH's name": "#rack-subject" };
  const on = Object.keys(lines).filter((k) => document.querySelector(lines[k]).classList.contains("under-tag"));
  const unseen = taken.length === 1 && getComputedStyle(taken[0]).opacity === "0" && meets(taken[0].getBoundingClientRect());
  const place = t.top >= bar.top && t.bottom <= bar.bottom && !taken.length ? "header" : on.length === 1 && unseen ? on[0] : `on ${taken.length} lines, or one it can be seen over`;
  return { place, covers };
};
const place = (page) => page.evaluate(TAG).then((t) => t.place);

/** The first steps' pill, unseen or not. */
const PILL = () => (getComputedStyle(document.getElementById("guide")).opacity === "0" ? "makes way" : "seen");

/** Each line's box, and whether it is seen. */
const LINES = () =>
  Object.fromEntries(["#duel-mid .teach", "#taste-sub", "#view-taste .lv-title", "#md-sub", "#view-learning .lv-title", ".pf-moves", "#guide", "#rack-subject"].map((s) => {
    const e = document.querySelector(s);
    if (!e.checkVisibility()) return [s, null];
    const r = e.getBoundingClientRect();
    return [s, { box: [r.left, r.top, r.width, r.height].map(Math.round), seen: getComputedStyle(e).opacity }];
  }));

/** Whether the tag's words show whole: none cut short, its LED beside them
 *  (it goes where the tag is a few pixels short of room), and what a screen
 *  reader has of them. */
const WORDS = () => {
  const voice = document.querySelector("#model-tag .mt-voice");
  const led = document.querySelector("#model-tag .led").getBoundingClientRect().width > 0;
  const more = voice.querySelector(".mt-more");
  const brief = document.getElementById("model-tag").classList.contains("brief");
  return { cut: voice.scrollWidth > voice.clientWidth + 1, led, shows: brief ? voice.firstChild.data : voice.textContent, says: voice.textContent, leftOut: brief ? more.textContent : "" };
};

/** A toast, from the engine: ⚡'s answer to a stop, as the worker gives it
 *  ("⚡ stopped. Nothing was added to the pool."). `counts`: what the model
 *  learned from, in the same answer. */
async function answerFromTheEngine(app, counts = {}) {
  const facts = await app.facts();
  await app.inject({ type: "evolved_from", seedId: 0, childId: 0, reason: "stopped", views: facts.views, status: { ...facts.status, ...counts } });
}
const noToasts = (page) => expect(page.locator("#toasts > *"), "the toasts gone").toHaveCount(0, { timeout: 15_000 });

/** PERFORM's sound moved from home, so KEEP and BACK are up: Glass Pad, on
 *  the wiring it ships with, a control of it turned from the keyboard the
 *  way it opens. Not the sound boot deals, which may have no control that
 *  turns up, or none at all (#574). */
async function moveFromHome(page, app) {
  const sheet = page.locator("#bank-btn");
  if (await sheet.isVisible()) await sheet.click();
  await app.openOnPerform("Glass Pad", { wired: true });
  const knob = page.locator(".pf-deck .pf-knob:not(.search):not(.pending)").first();
  const key = /\bhalf-hi\b/.test(await knob.getAttribute("class")) ? "ArrowDown" : "ArrowUp";
  await knob.focus();
  for (let i = 0; i < 8; i++) await page.keyboard.press(key);
  await expect(page.locator(".pf-moved")).toHaveClass(/\bon\b/);
  await page.evaluate(() => document.activeElement.blur());
}

// Where the tag may stand, a pattern for each level. The header has the
// room on a wide desk. Elsewhere one of the
// level's own lines makes way (PERFORM's is the one over its dials), or the bar where a level's short name leaves it the
// room; and over PATCH the belief line, which only this view shows, says it.
const LEVELS_LINE = { perform: "PERFORM's line", patch: "aside", evolve: "EVOLVE's line", taste: "TASTE's line", learning: "LEARNING's line" };
const orTheBar = (places) => Object.fromEntries(LEVELS.map((l) => [l, `header|${places[l]}`]));
const BAR = Object.fromEntries(LEVELS.map((l) => [l, "header"]));
const LINE = orTheBar(LEVELS_LINE);
const KEYS = orTheBar({ ...LEVELS_LINE, patch: "PATCH's name", taste: "TASTE's title", learning: "LEARNING's title" });
const PLACES = {
  "1440 × 900": { width: 1440, height: 900, at: BAR, led: true },
  "1280 × 720": { width: 1280, height: 720, at: LINE },
  "820 × 1180": { width: 820, height: 1180, touch: true, at: LINE },
  "402 × 725": { width: 402, height: 725, phone: true, at: LINE, keys: KEYS },
  "390 × 844": { width: 390, height: 844, phone: true, at: LINE, keys: KEYS },
  "375 × 667": { width: 375, height: 667, phone: true, at: LINE, keys: KEYS },
  "320 × 568": { width: 320, height: 568, phone: true, at: LINE, keys: KEYS },
  "874 × 330": { width: 874, height: 330, phone: true, at: LINE, keys: KEYS },
  "844 × 390": { width: 844, height: 390, phone: true, at: LINE, keys: KEYS },
  // Its words 6 px wider here, as another platform's text is (CI's Linux: 5).
  "667 × 331": { width: 667, height: 331, phone: true, wider: "0.15px", at: LINE, keys: KEYS },
};
const oneOf = (pattern) => expect.stringMatching(new RegExp(`^(${pattern})$`));

// Firefox has no mobile mode (Playwright refuses it there); a touch screen
// is enough for its `pointer: coarse`.
const screen = ({ width, height, touch, phone }) => ({ viewport: { width, height }, hasTouch: !!(touch || phone), isMobile: async ({ browserName }, use) => use(!!phone && browserName !== "firefox") });

/** The view held up at each level `places` names: the tag at its place over
 *  nothing, its words whole (and its LED beside them, where `led` says), the
 *  line it takes keeping its box and seen again after. */
async function expectTagAtEachLevel(page, places, when = "", led = null) {
  for (const level of LEVELS.filter((l) => places[l])) {
    await test.step(`${level}${when}`, async () => {
      await goLevel(page, level);
      const before = await page.evaluate(LINES);
      // Held up with ⌥, as a glance is: a tapped view's words settle away.
      await page.keyboard.down("Alt");
      await expect.poll(() => page.evaluate(TAG), { message: `the tag at ${level}` }).toEqual({ place: oneOf(places[level]), covers: [] });
      expect(await page.evaluate(WORDS), "its words whole").toMatchObject({ cut: false, leftOut: "", ...(led == null ? {} : { led }) });
      const during = await page.evaluate(LINES);
      for (const s of Object.keys(during).filter((s) => during[s]?.seen === "0" && before[s]?.seen === "1")) {
        expect(during[s].box, `${s} keeps its place, unseen`).toEqual(before[s].box);
      }
      // Placed again with its line already unseen, it stays there.
      const [first, again] = await page.evaluate(() => {
        const box = () => JSON.stringify(document.getElementById("model-tag").getBoundingClientRect());
        const was = box();
        window.dispatchEvent(new Event("resize"));
        return [was, box()];
      });
      expect(again, "the tag's box, placed again").toBe(first);
      await page.keyboard.up("Alt");
      await expect.poll(() => page.evaluate(LINES), `the lines at ${level}, back`).toEqual(before);
    });
  }
}

/** The walk through the levels at one of `PLACES`, on a phone again with the
 *  keys up. */
async function walkTheLevels(page, app, { wider, led, at, keys }) {
  const passes = [{ places: at }, ...(keys ? [{ places: keys, press: "#keys-toggle", when: ", the keys up" }] : [])];
  // Every sound's measurement held, so PERFORM's line says the same words
  // all through.
  await app.hold("perform_wired");
  await app.boot();
  await page.addStyleTag({ content: `#model-tag .mt-voice { letter-spacing: ${wider || "normal"}; }` });
  await noToasts(page);
  await expectTagAtEachLevel(page, { perform: at.perform }, ", the sound boot dealt", led);
  await moveFromHome(page, app);
  await noToasts(page);
  for (const { places, press, when } of passes) {
    for (const button of [press].filter(Boolean)) await page.locator(button).click();
    await expectTagAtEachLevel(page, places, when, led);
  }
  await app.release();
}

// Each written out, not a loop: tests that share a line go to one of CI's
// runners together (shard.mjs), and these take 22 to 33 s each there, five
// minutes in all.
test.describe("1440 × 900", () => {
  test.use(screen(PLACES["1440 × 900"]));

  test("at 1440 × 900 the model view's tag covers no word, control or picture at any level, and what makes way for it is back once the view goes", async ({ page, app }) => {
    await walkTheLevels(page, app, PLACES["1440 × 900"]);
    await expect(page.locator(".under-tag"), "no line left unseen").toHaveCount(0);
  });
});

test.describe("1280 × 720", () => {
  test.use(screen(PLACES["1280 × 720"]));

  test("at 1280 × 720 the model view's tag covers no word, control or picture at any level, and what makes way for it is back once the view goes", async ({ page, app }) => {
    await walkTheLevels(page, app, PLACES["1280 × 720"]);
    await expect(page.locator(".under-tag"), "no line left unseen").toHaveCount(0);
  });
});

test.describe("820 × 1180", () => {
  test.use(screen(PLACES["820 × 1180"]));

  test("at 820 × 1180 the model view's tag covers no word, control or picture at any level, and what makes way for it is back once the view goes", async ({ page, app }) => {
    await walkTheLevels(page, app, PLACES["820 × 1180"]);
    await expect(page.locator(".under-tag"), "no line left unseen").toHaveCount(0);
  });
});

test.describe("402 × 725", () => {
  test.use(screen(PLACES["402 × 725"]));

  test("at 402 × 725 the model view's tag covers no word, control or picture at any level, and what makes way for it is back once the view goes", async ({ page, app }) => {
    await walkTheLevels(page, app, PLACES["402 × 725"]);
    await expect(page.locator(".under-tag"), "no line left unseen").toHaveCount(0);
  });
});

test.describe("390 × 844", () => {
  test.use(screen(PLACES["390 × 844"]));

  test("at 390 × 844 the model view's tag covers no word, control or picture at any level, and what makes way for it is back once the view goes", async ({ page, app }) => {
    await walkTheLevels(page, app, PLACES["390 × 844"]);
    await expect(page.locator(".under-tag"), "no line left unseen").toHaveCount(0);
  });
});

test.describe("375 × 667", () => {
  test.use(screen(PLACES["375 × 667"]));

  test("at 375 × 667 the model view's tag covers no word, control or picture at any level, and what makes way for it is back once the view goes", async ({ page, app }) => {
    await walkTheLevels(page, app, PLACES["375 × 667"]);
    await expect(page.locator(".under-tag"), "no line left unseen").toHaveCount(0);
  });
});

test.describe("320 × 568", () => {
  test.use(screen(PLACES["320 × 568"]));

  test("at 320 × 568 the model view's tag covers no word, control or picture at any level, and what makes way for it is back once the view goes", async ({ page, app }) => {
    await walkTheLevels(page, app, PLACES["320 × 568"]);
    await expect(page.locator(".under-tag"), "no line left unseen").toHaveCount(0);
  });
});

test.describe("874 × 330", () => {
  test.use(screen(PLACES["874 × 330"]));

  test("at 874 × 330 the model view's tag covers no word, control or picture at any level, and what makes way for it is back once the view goes", async ({ page, app }) => {
    await walkTheLevels(page, app, PLACES["874 × 330"]);
    await expect(page.locator(".under-tag"), "no line left unseen").toHaveCount(0);
  });
});

test.describe("844 × 390", () => {
  test.use(screen(PLACES["844 × 390"]));

  test("at 844 × 390 the model view's tag covers no word, control or picture at any level, and what makes way for it is back once the view goes", async ({ page, app }) => {
    await walkTheLevels(page, app, PLACES["844 × 390"]);
    await expect(page.locator(".under-tag"), "no line left unseen").toHaveCount(0);
  });
});

test.describe("667 × 331", () => {
  test.use(screen(PLACES["667 × 331"]));

  test("at 667 × 331 the model view's tag covers no word, control or picture at any level, and what makes way for it is back once the view goes", async ({ page, app }) => {
    await walkTheLevels(page, app, PLACES["667 × 331"]);
    await expect(page.locator(".under-tag"), "no line left unseen").toHaveCount(0);
  });
});

test.describe("a phone, 402 × 725", () => {
  test.use(screen({ width: 402, height: 725, phone: true }));

  test("on a phone EVOLVE's line makes way for a tapped model view's tag while it says its words, and a pick made after does not hide it again", async ({ page, app }) => {
    await app.boot();
    await goLevel(page, "evolve");
    const line = page.locator("#duel-mid .teach");
    const before = await page.evaluate(LINES);
    await modelView(page);
    await expect.poll(() => place(page), "the tag in the line's place").toBe("EVOLVE's line");
    // A screen reader still has the line: unseen, not hidden.
    expect(await line.evaluate((e) => e.checkVisibility({ visibilityProperty: true }))).toBe(true);
    await expect(page.locator("body")).toHaveClass(/\bmodel-quiet\b/);
    await expect(line).toHaveCSS("opacity", "1");
    expect(await page.evaluate(LINES), "the line back, the view still up").toEqual(before);
    await expect(page.locator("body")).toHaveClass(/\bmodel-view\b/);

    const says = await page.locator("#model-tag").textContent();
    const pick = page.locator("#choose-a");
    await app.engine((timeout) => expect(pick).toBeEnabled({ timeout }), { ms: 30_000 });
    await pick.click();
    await expect(page.locator("#model-tag"), "the pick counted").not.toHaveText(says);
    await expect(page.locator(".under-tag")).toHaveCount(0);
    await expect(line).toHaveCSS("opacity", "1");
  });

  test("on a phone the tag covers nothing once the model has fitted, and with the focus on EVOLVE's link the link stays and the tag stands aside", async ({ page, app }) => {
    await app.boot();
    await app.teach(6);
    await app.filled();
    await noToasts(page);
    for (const level of LEVELS) {
      await goLevel(page, level);
      await page.keyboard.down("Alt");
      await expect.poll(() => page.evaluate(TAG), { message: `the tag at ${level}, fitted` }).toEqual({ place: oneOf(LINE[level]), covers: [] });
      expect((await page.evaluate(WORDS)).shows).toMatch(/^what it believes, from \d+ picks?$/);
      await page.keyboard.up("Alt");
      await expect(page.locator(".under-tag")).toHaveCount(0);
    }
    // "● it just learned: see what changed ▸": out of reach while the tag is
    // on it, and never taken from under the focus.
    await goLevel(page, "evolve");
    const link = page.locator("#teach-copy .teach-link");
    await page.keyboard.down("Alt");
    await expect.poll(() => place(page)).toBe("EVOLVE's line");
    await expect(link).toHaveCSS("visibility", "hidden");
    await page.keyboard.up("Alt");
    await expect(page.locator("#duel-mid .teach")).toHaveCSS("opacity", "1");
    await link.focus();
    await page.keyboard.down("Alt");
    await expect.poll(() => place(page), "the tag, the focus on the link").toBe("aside");
    await expect(link).toBeFocused();
    await expect(page.locator("#duel-mid .teach")).toHaveCSS("opacity", "1");
    await page.keyboard.up("Alt");
  });
});

test.describe("a phone, 402 × 725, the view held up as the page moves", () => {
  test.use(screen({ width: 402, height: 725, phone: true }));

  test("on a phone, with the view held up, a rail stop gives the level left its line back at once and takes the line of the level reached", async ({ page, app }) => {
    await app.boot();
    await noToasts(page);
    await goLevel(page, "evolve");
    // Read as each happens, not by a poll: the lines a rail stop's click
    // leaves unseen, once the app has heard it (a listener on the window,
    // after its own); and whether the tag has the line of the level reached
    // by the end of the task the move lands in (a level loses `leaving`
    // there, and an observer hears of it as that task ends). A frame or two
    // later the tag would be placed anyway, as the level left lets go of its
    // boxes: the level would have been drawn without it first.
    await page.evaluate(() => {
      window.__moves = { left: [], landed: [] };
      window.addEventListener("click", () => window.__moves.left.push(document.querySelectorAll(".under-tag").length));
      new MutationObserver((ms) => {
        if (!ms.some((m) => /\bleaving\b/.test(m.oldValue) && !m.target.classList.contains("leaving"))) return;
        window.__moves.landed.push(!document.getElementById("model-tag").classList.contains("aside") && !!document.querySelector(".view.on .under-tag"));
      }).observe(document.querySelector(".stage"), { subtree: true, attributes: true, attributeFilter: ["class"], attributeOldValue: true });
    });
    await page.keyboard.down("Alt");
    await expect.poll(() => page.evaluate(TAG), "the tag at evolve").toEqual({ place: "EVOLVE's line", covers: [] });
    for (const [level, line] of [["taste", "TASTE's line"], ["learning", "LEARNING's line"], ["evolve", "EVOLVE's line"]]) {
      await page.locator(stopOf(level)).click();
      await expect.poll(() => page.evaluate(TAG), `the tag at ${level}, the view held up all the way`).toEqual({ place: line, covers: [] });
    }
    expect(await page.evaluate(() => window.__moves), "lines left unseen after each click, and the tag on a line as each move lands").toEqual({ left: [0, 0, 0], landed: [true, true, true] });
    await page.keyboard.up("Alt");
    await expect(page.locator(".under-tag")).toHaveCount(0);
  });
});

test.describe("a low window, 1000 × 360", () => {
  test.use(screen({ width: 1000, height: 360 }));

  /** PERFORM, the first steps as `guide` has them, with ⚡ running
   *  (held from the engine): its words and its Stop fill the header, where the
   *  tag would stand. */
  async function onPerform(page, app, guide) {
    await page.addInitScript((kept) => localStorage.setItem("auracle-guide", JSON.stringify(kept)), guide);
    await app.holdRequests("refine_from");
    await app.boot();
    await goLevel(page, "patch");
    await app.engine((timeout) => expect(page.locator("#rack-evolve")).toBeEnabled({ timeout }), { ms: 60_000 });
    await page.locator("#rack-evolve").click();
    await expect.poll(async () => (await app.sent({ type: "refine_from" })).length).toBe(1);
    const [asked] = await app.sent({ type: "refine_from" });
    await app.inject({ type: "evolve_started", seedId: asked.id, stoppable: true });
    await expect(page.locator("#job-stop")).toBeVisible();
    await noToasts(page);
    await goLevel(page, "perform");
  }
  const scrollTo = (page, to) => page.locator("#view-perform").evaluate((e, end) => { e.scrollTop = end ? e.scrollHeight : 0; return e.scrollTop; }, to === "the end");
  const onItsLine = { place: oneOf(LEVELS_LINE.perform), covers: [] };

  test("in a low window the first steps' pill makes way for the tag once PERFORM is scrolled past its lines, and the tag takes one again scrolled back", async ({ page, app }) => {
    await onPerform(page, app, { done: [], closed: [], ended: [] });
    await page.keyboard.down("Alt");
    await expect.poll(() => page.evaluate(TAG), "the tag, PERFORM at its top").toEqual(onItsLine);
    expect(await scrollTo(page, "the end"), "PERFORM scrolls here").toBeGreaterThan(0);
    await expect.poll(() => page.evaluate(TAG), "the tag, PERFORM scrolled to its end").toEqual({ place: "the pill", covers: [] });
    await scrollTo(page, "the top");
    await expect.poll(() => page.evaluate(TAG), "the tag, PERFORM scrolled back").toEqual(onItsLine);
    await page.keyboard.up("Alt");
    await expect(page.locator(".under-tag")).toHaveCount(0);

    // Tapped on: in the pill's place, and the pill back once it has settled.
    await scrollTo(page, "the end");
    await modelView(page);
    await expect.poll(() => page.evaluate(TAG), "the tag, the view tapped on").toEqual({ place: "the pill", covers: [] });
    await expect(page.locator("body")).toHaveClass(/\bmodel-quiet\b/);
    await expect.poll(() => page.evaluate(PILL), "the pill back, the tag settled").toBe("seen");
  });

  test("in a low window, the first steps done, the tag stands aside once PERFORM is scrolled past its lines, and takes one again scrolled back", async ({ page, app }) => {
    await onPerform(page, app, { done: STEPS, closed: [], ended: ["perform"] });
    await page.keyboard.down("Alt");
    await expect.poll(() => page.evaluate(TAG), "the tag, PERFORM at its top").toEqual(onItsLine);
    expect(await scrollTo(page, "the end"), "PERFORM scrolls here").toBeGreaterThan(0);
    await expect.poll(() => page.evaluate(TAG), "the tag, PERFORM scrolled to its end").toEqual({ place: "aside", covers: [] });
    await scrollTo(page, "the top");
    await expect.poll(() => page.evaluate(TAG), "the tag, PERFORM scrolled back").toEqual(onItsLine);
    await page.keyboard.up("Alt");
    await expect(page.locator(".under-tag")).toHaveCount(0);
  });
});

test.describe("a phone 320 px wide", () => {
  test.use(screen({ width: 320, height: 568, phone: true }));

  test("on a phone 320 px wide the tag leaves the stars and the cuts out rather than cut a word short, and a screen reader has them all", async ({ page, app }) => {
    await app.boot({ warmed: false });
    await app.warmStart([1, 4, 7]);
    await app.filled();
    await answerFromTheEngine(app, { picks: 1280, stars: 114, cuts: 112 });
    await noToasts(page);
    for (const level of ["evolve", "taste", "learning"]) {
      await goLevel(page, level);
      await page.keyboard.down("Alt");
      await expect.poll(() => page.evaluate(TAG), { message: `the tag at ${level}` }).toEqual({ place: oneOf(LINE[level]), covers: [] });
      expect(await page.evaluate(WORDS)).toMatchObject({
        cut: false,
        shows: "what it believes, from 1280 picks",
        says: "what it believes, from 1280 picks, 114 stars, and 112 cuts",
        leftOut: ", 114 stars, and 112 cuts",
      });
      await page.keyboard.up("Alt");
      await expect(page.locator(".under-tag")).toHaveCount(0);
    }
  });
});

test.describe("1440 × 900, a toast", () => {
  test.use(screen(PLACES["1440 × 900"]));

  test("a toast on the header's line hides the model view's tag there until it goes, its words still a status", async ({ page, app }) => {
    await app.boot();
    await app.filled();
    await noToasts(page);
    await page.keyboard.down("Alt");
    await expect.poll(() => page.evaluate(TAG), "the tag, the view held").toEqual({ place: "header", covers: [] });
    const seen = () => page.locator("#model-tag").evaluate((e) => getComputedStyle(e).opacity);
    expect(await seen()).toBe("1");
    await answerFromTheEngine(app);
    await expect.poll(seen, "the tag under a toast").toBe("0");
    await expect(page.locator("#model-tag[role=status]")).toHaveText(/\S/);
    await noToasts(page);
    await expect.poll(seen, "the toast gone").toBe("1");
    await page.keyboard.up("Alt");
  });
});

// While a dial is held PERFORM's line says its knobs, so it is not the tag's.
test.describe("375 × 667, PERFORM with the keys up", () => {
  test.use(screen({ width: 375, height: 667, phone: true }));

  /** A dial taken and held, by its middle. */
  async function holdADial(page) {
    const ring = await page.locator(".pf-deck .pf-knob svg").first().boundingBox();
    await page.mouse.move(ring.x + ring.width / 2, ring.y + ring.height / 2);
    await page.mouse.down();
  }

  test("a dial taken with the model view held up has PERFORM's line, and the first steps' pill makes way for the tag", async ({ page, app }) => {
    await app.boot();
    await page.locator("#bank-btn").click();
    await app.openOnPerform("Glass Pad", { wired: true });
    await setKeys(page, "up");
    await noToasts(page);
    await page.keyboard.down("Alt");
    await expect.poll(() => page.evaluate(TAG), "the tag, the view held").toEqual({ place: "PERFORM's line", covers: [] });
    await holdADial(page);
    await expect.poll(() => page.evaluate(TAG), "the tag, a dial held").toEqual({ place: "the pill", covers: [] });
    await expect(page.locator(".pf-moves"), "its knobs, seen").toHaveCSS("opacity", "1");
    await expect(page.locator(".pf-moves-w")).toHaveText(/cutoff/);
    await page.mouse.up();
    await expect.poll(() => page.evaluate(TAG), "the tag, the dial let go").toEqual({ place: "PERFORM's line", covers: [] });
    await expect.poll(() => page.evaluate(PILL), "the pill back").toBe("seen");
    await page.keyboard.up("Alt");
  });

  // The closing line is up seven seconds, once ever. Held, not tapped: a
  // tapped view's tag would have given the pill back within them.
  /** The first steps but `last` done on an earlier visit, PERFORM up with the
   *  keys, and no toast. */
  async function oneStepLeft(page, app, last) {
    await page.addInitScript((done) => localStorage.setItem("auracle-guide", JSON.stringify({ done, closed: [], ended: [] })), STEPS.filter((s) => s !== last));
    await app.boot();
    await goLevel(page, "perform");
    await setKeys(page, "up");
    await app.filled();
    await noToasts(page);
    await expect(page.locator("#guide .pf-step.now"), "the step left").toHaveAttribute("data-step", last);
  }
  /** What the pill says, whether it is seen, and where the tag is. */
  const closing = async (page) => ({ ...(await page.evaluate(() => {
    const pill = document.getElementById("guide");
    return { says: pill.querySelector(".pf-step.all")?.textContent.slice(0, 16) ?? "", seen: getComputedStyle(pill).opacity };
  })), tag: await place(page) });
  const CLOSING = { says: "That is the loop", seen: "1" };

  test("the first steps' closing line is seen as the model view, their last step, comes up", async ({ page, app }) => {
    await oneStepLeft(page, app, "model");
    await page.keyboard.down("Alt");
    await expect.poll(() => closing(page), "the closing line, the view held up").toEqual({ ...CLOSING, tag: "PERFORM's line" });
    await page.keyboard.up("Alt");
  });

  test("the first steps' closing line is seen as a note, their last step, is played with the tag in the pill's place", async ({ page, app }) => {
    await oneStepLeft(page, app, "play");
    await page.keyboard.down("Alt");
    // The pill makes way as the dial is taken, for as long as the step is left:
    // a dial held plays what it does to the sound, a moment later.
    const madeWay = page.evaluate(() => new Promise((yes) => {
      const pill = document.getElementById("guide");
      new MutationObserver(() => { if (pill.matches(".under-tag")) yes(!pill.querySelector(".pf-step.all")); }).observe(pill, { attributes: true });
    }));
    await holdADial(page);
    expect(await madeWay, "the tag in the pill's place, a step left").toBe(true);
    await page.locator("#piano .pkey").first().tap();
    await expect.poll(() => closing(page), "the closing line, the view still held up").toEqual({ ...CLOSING, tag: "aside" });
    await page.mouse.up();
    await page.keyboard.up("Alt");
  });
});
