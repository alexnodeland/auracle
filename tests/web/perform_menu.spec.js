// PERFORM's rare actions are rows in … (#806), and leave the way they should.
//
// What this claims, on a phone (402 × 725) by touch and on a desk
// (1440 × 900) with a mouse:
//
// - At PERFORM … has *Share*, *XY pad*, *Arrange your controls*, *How it
//   works* and *Stage mode*, in that order, between *Find or do anything* and
//   *The model view*, and at no other level, nor at PATCH, has it any of them.
//   On a desk Stage mode's key is beside it, written for the platform. Every
//   row is a finger tall on a phone, and at 320 × 568 and 568 × 320 each can
//   be brought whole into the sheet, over the home bar.
// - Each does what it says, and leaves nothing behind: the picture panel, the
//   XY pad and How it works by the × they share, Arrange by its own, and stage
//   mode by its. Pressed again while it is up, the XY pad and How it works stay
//   up. One sheet at a time: … puts Arrange away.
// - A double tap on a row is one tap: its second half presses nothing of what
//   the first brought up, wherever along the row it lands, and resets no turned
//   dial under it. A press outside … is no such tap: the next one, on the dial
//   that was under it, turns that dial.
// - Share gives the keyboard to the picture panel's first list with a mouse, and
//   to the panel by touch, where iOS opens a list that is given it.
// - How it works opens short and at its top, however it was left last time, and
//   leaves ↵ to Keep; Show more and Show less are one button that keeps its place. ⇧F puts … away as stage mode comes up.
// - A press leaves the keyboard on no button, so Space plays after each of
//   them; from the keyboard, Esc gives it back to … (the picture panel's to
//   Find, as from ⌘K's list).
// - On the smallest phones, whose keys leave neither the room to be used, XY pad
//   and How it works put the keys down and come into sight.
// - Under the hood, in How it works: turning a dial moves its bars and values in
//   the next frames, with the dial still held; the rows stay where they are
//   when another control's words come up over them; and a row opens its knob in
//   PATCH.
// - A dial held as … opens by its key is still held, and turns on.
// - Booth mode takes over with none of it up.
//
// What it does not claim: what each of them does once it is up (their own
// specs), or a second finger on … (second_finger.spec.js).
const { test, expect, PERFORM_SEED, goLevel, landed, setKeys, more, openMore, leaveWell } = require("./fixtures");
const { TOUCH, MOUSE } = require("./screens");

const ROWS = ["Share", "XY pad", "Arrange your controls", "How it works", "Stage mode"];
const rowsOf = (page) => page.locator("#more-sheet .row:visible").evaluateAll((rows) => rows.map((r) => r.firstChild.textContent.trim()));
const well = (page) => page.locator(".pf-well");

async function open(page, app) {
  await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
  if (await page.locator("#bank-btn").isVisible()) await page.locator("#bank-btn").click();
  await app.openOnPerform("Glass Pad");
}

/** What each row opens, and how a player leaves it. */
const OPENS = {
  Share: { up: (p) => p.locator("#image-panel"), leave: (p) => p.locator("#image-close").click() },
  "XY pad": { up: (p) => p.locator(".pf-xy-field"), leave: leaveWell },
  "Arrange your controls": { up: (p) => p.locator(".pp"), leave: (p) => p.locator(".pp-x").click() },
  "How it works": { up: (p) => p.locator(".pf-why-body"), leave: leaveWell },
  "Stage mode": { up: (p) => p.locator(".st-stage"), leave: (p) => p.locator(".st-leave").click() },
};

for (const { size, use, tall, keys } of [
  { size: "a phone, 402 × 725", use: { ...TOUCH, viewport: { width: 402, height: 725 } }, tall: 44, keys: [] },
  { size: "a desk, 1440 × 900", use: { ...MOUSE, viewport: { width: 1440, height: 900 } }, tall: 36, keys: [/^(⇧F|Shift F)$/] },
]) {
  test.describe(`on ${size}`, () => {
    test.use(use);

    test(`… has PERFORM's five rows at PERFORM and nowhere else, on ${size}`, async ({ page, app }) => {
      await open(page, app);
      await openMore(page);
      expect((await rowsOf(page)).slice(0, 7)).toEqual(["Find or do anything", ...ROWS, "The model view"]);
      await expect(page.locator("#more-rows kbd:visible")).toHaveText(keys);
      expect(Math.min(...(await page.locator("#more-rows .row").evaluateAll((rows) => rows.map((r) => r.getBoundingClientRect().height))))).toBeGreaterThanOrEqual(tall - 0.01); // WebKit adds up to a hair less
      await page.keyboard.press("Escape");
      for (const level of ["patch", "evolve", "taste", "learning"]) {
        await goLevel(page, level);
        await openMore(page);
        await expect(page.locator("#more-rows .row"), `at ${level}`).toHaveCount(0);
        await page.keyboard.press("Escape");
      }
    });

    test(`each row does its thing, and its × leaves the screen as it was with Space playing, on ${size}`, async ({ page, app }) => {
      await open(page, app);
      const play = page.locator("#inhand-play");
      for (const row of ROWS) {
        const { up, leave } = OPENS[row];
        await more(page, row);
        await expect(up(page), `${row}: up, and all of it in the window`).toBeInViewport({ ratio: 0.99 });
        await leave(page);
        await expect(up(page), `${row}: gone`).toBeHidden();
        await expect(well(page)).toHaveAttribute("data-mode", "face");
        await page.keyboard.press("Space");
        await expect(play, `Space, after ${row}, plays`).toHaveClass(/\bplaying\b/);
        await expect(page.locator("#more-sheet, #cmdk").filter({ visible: true })).toHaveCount(0);
        await page.keyboard.press("Space");
        await expect(play).not.toHaveClass(/\bplaying\b/);
      }
      // Pressed again while it is up, a row leaves it up.
      for (const row of ["XY pad", "How it works"]) {
        await more(page, row);
        await more(page, row);
        await expect(OPENS[row].up(page), `${row}, pressed twice`).toBeVisible();
      }
      // One sheet at a time.
      await more(page, "Arrange your controls");
      await openMore(page);
      await expect(page.locator(".pp")).toBeHidden();
    });
  });
}

test.describe("on a phone, with a hasty finger", () => {
  test.use({ ...TOUCH, viewport: { width: 402, height: 725 } });

  test("a double tap on a row of … does what one tap does", async ({ page, app }) => {
    await app.hold("perform_wired"); // a new wiring puts turned dials back by itself
    await open(page, app);
    const panel = () => page.locator(".pf-deck [role=slider]").evaluateAll((all) => all.map((d) => [d.getAttribute("aria-label"), d.getAttribute("aria-valuenow")]));
    for (const name of ["Bright", "Snap", "Motion"]) {
      const dial = page.getByRole("slider", { name, exact: true }), was = await dial.getAttribute("aria-valuenow");
      for (const key of ["ArrowDown", "ArrowDown", "ArrowDown"]) await dial.press(key);
      await expect(dial, `${name}, turned`).not.toHaveAttribute("aria-valuenow", was);
    }
    await page.evaluate(() => document.activeElement.blur());
    const before = await panel();
    const frozen = page.locator('.pf-wander[data-frozen="true"]');
    for (const row of ROWS) {
      const { up, leave } = OPENS[row];
      for (const along of [0.3, 0.62, 0.92]) {
        await openMore(page);
        const it = page.locator("#more-rows .row", { hasText: new RegExp(`^${row}\\b`) });
        await it.tap({ trial: true }); // once the sheet has risen
        const r = await it.boundingBox();
        const at = [r.x + r.width * along, r.y + r.height / 2];
        await Promise.all([page.touchscreen.tap(...at), page.touchscreen.tap(...at)]); // sent together: no slow runner parts them
        await expect(up(page), `${row}, tapped twice ${along} along: up`).toBeInViewport({ ratio: 0.99 });
        expect(await panel(), `${row}, tapped twice ${along} along: the controls`).toEqual(before);
        await expect(frozen).toHaveCount(0);
        await app.quiet(520); // the double tap's time is over: the next is a press of its own
        await leave(page);
        await expect(up(page)).toBeHidden();
      }
    }
  });

  test("Share's panel has the keyboard by touch, and none of its lists", async ({ page, app }) => {
    await open(page, app);
    await more(page, "Share");
    await expect(page.locator("#image-panel")).toBeFocused();
  });

  test("How it works opens short and at its top each time", async ({ page, app }) => {
    await open(page, app);
    await more(page, "How it works");
    const body = page.locator(".pf-why-body");
    await body.getByRole("button", { name: "Show more" }).tap();
    await expect(page.locator(".pf-how-all")).toBeVisible();
    await body.evaluate((b) => { b.scrollTop = 200; });
    await expect.poll(() => body.evaluate((b) => b.scrollTop), "read some way down").toBeGreaterThan(100);
    await leaveWell(page);
    await more(page, "How it works");
    await expect.poll(() => body.evaluate((b) => b.scrollTop)).toBe(0);
    await expect(page.locator(".pf-how-all")).toBeHidden();
    await expect(page.locator(".pf-how-more")).toHaveText("Show more");
    // The six controls' names are whole on the narrow phone too.
    await page.setViewportSize({ width: 375, height: 547 });
    for (const name of await page.locator(".pf-how-tab").all()) await expect(name).toBeInViewport({ ratio: 1 });
  });

  test("Show more opens the rest of How it works under itself, and Show less puts it away, the button in one place", async ({ page, app }) => {
    await open(page, app);
    await more(page, "How it works");
    const button = page.locator(".pf-how-more"), rest = page.locator(".pf-how-all");
    const top = () => button.evaluate((e) => Math.round(e.getBoundingClientRect().top));
    await button.scrollIntoViewIfNeeded();
    const at = await top();
    await button.tap();
    await expect(button).toHaveText("Show less");
    await expect(button).toHaveAttribute("aria-expanded", "true");
    await expect(rest).toContainText("The amber dot on a control’s ring");
    expect(await top(), "opened").toBe(at);
    expect(await rest.evaluate((e) => e.getBoundingClientRect().top), "its text is under it").toBeGreaterThan(at + 20);
    // Read on, and put away from there: less is left than it was scrolled by.
    await page.locator(".pf-why-body").evaluate((b) => b.scrollBy(0, 60));
    await expect.poll(top).toBe(at - 60);
    await button.tap();
    await expect(button).toHaveText("Show more");
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await expect(rest).toBeHidden();
    expect(await top(), "put away").toBe(at - 60);
  });
});

for (const [width, height] of [[320, 568], [568, 320]]) {
  test.describe(`on the smallest phone, ${width} × ${height}`, () => {
    test.use({ ...TOUCH, viewport: { width, height } });

    test(`every row of … can be brought whole into its sheet at ${width} × ${height}, and Taught under them`, async ({ page, app }) => {
      await open(page, app);
      await openMore(page);
      for (const row of await page.locator("#more-sheet :is(.row, .taught):visible").all()) {
        await row.scrollIntoViewIfNeeded();
        await expect(row).toBeInViewport({ ratio: 0.98 }); // whole, but for a scroll that ends between pixels
      }
    });

    test(`with the keys up at ${width} × ${height} XY pad and How it works put them down and come into sight, a dial still in reach`, async ({ page, app }) => {
      await open(page, app);
      for (const row of ["XY pad", "How it works"]) {
        await setKeys(page, "up");
        await expect(page.locator("#keys-toggle")).toHaveAttribute("aria-expanded", "true");
        await more(page, row);
        await expect(OPENS[row].up(page)).toBeInViewport();
        await expect(page.locator("#keys-toggle")).toHaveAttribute("aria-expanded", "false");
        // On its side the dials are under the buttons then: PERFORM scrolls them up.
        await page.getByRole("slider", { name: "Bright", exact: true }).tap({ trial: true });
        await leaveWell(page);
      }
    });
  });
}

test.describe("on a desk", () => {
  test.use({ ...MOUSE, viewport: { width: 1440, height: 900 } });

  test("from the keyboard each row gives the keyboard back to … when Esc puts it away", async ({ page, app }) => {
    await open(page, app);
    for (const row of ROWS.slice(1)) {
      await page.locator("#more-btn").focus();
      await page.keyboard.press("Enter");
      for (let i = 0; i <= ROWS.indexOf(row) + 1; i++) await page.keyboard.press("ArrowDown");
      await expect(page.locator("#more-rows .row").nth(ROWS.indexOf(row))).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(OPENS[row].up(page), `${row}: up`).toBeVisible();
      expect(await OPENS[row].up(page).evaluate((e) => e.contains(document.activeElement)), `the keyboard is on ${row}`).toBe(true);
      await page.keyboard.press("Escape");
      await expect(OPENS[row].up(page), `${row}: gone`).toBeHidden();
      await expect(page.locator("#more-btn"), `the keyboard, after ${row}`).toBeFocused();
    }
  });

  test("a press on a dial right after one outside … turns it, and a double click on a row resets none", async ({ page, app }) => {
    await app.hold("perform_wired"); // a new wiring puts turned dials back by itself
    await open(page, app);
    const bright = page.getByRole("slider", { name: "Bright", exact: true });
    const at = await bright.locator("svg").boundingBox();
    const [x, y] = [at.x + at.width / 2, at.y + at.height / 2];
    await page.locator("#more-btn").click();
    await expect(page.locator("#more-sheet")).toBeVisible();
    expect(x, "the dial is beside the sheet").toBeLessThan((await page.locator("#more-sheet").boundingBox()).x);
    const was = await bright.getAttribute("aria-valuenow");
    await page.mouse.click(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y - 30, { steps: 4 });
    await page.mouse.up();
    await expect(page.locator("#more-sheet")).toBeHidden();
    await expect(bright, "turned at once").not.toHaveAttribute("aria-valuenow", was);
    // In a narrower window the sheet lies over the dials.
    await page.setViewportSize({ width: 900, height: 700 });
    const values = () => page.locator(".pf-deck [role=slider]").evaluateAll((all) => all.map((d) => d.getAttribute("aria-valuenow")));
    for (const name of ["Snap", "Motion", "Body", "Space"]) await page.getByRole("slider", { name, exact: true }).press("ArrowUp");
    const turned = await values();
    for (const row of ["Share", "How it works", "Arrange your controls"]) {
      await openMore(page);
      await page.locator("#more-rows .row", { hasText: new RegExp(`^${row}\\b`) }).dblclick();
      await expect(OPENS[row].up(page)).toBeVisible();
      expect(await values(), `the dials, ${row} double clicked`).toEqual(turned);
      await OPENS[row].leave(page);
    }
  });

  test("with How it works opened by a click ↵ still keeps, Share's first list has the keyboard, and ⇧F puts … away", async ({ page, app }) => {
    await open(page, app);
    const keep = page.locator(".pf-keep");
    await page.getByRole("slider", { name: "Bright", exact: true }).press("ArrowUp");
    await expect(keep).toBeVisible();
    await more(page, "How it works");
    await page.keyboard.press("Enter");
    await expect(keep, "kept").toBeHidden();
    await leaveWell(page);
    await more(page, "Share");
    await expect(page.locator("#ix-scope")).toBeFocused();
    await page.locator("#image-close").click();
    await openMore(page);
    await page.keyboard.press("Shift+F");
    await expect(page.locator(".st-stage")).toBeVisible();
    await expect(page.locator("#more-sheet")).toBeHidden();
    await page.locator(".st-leave").click();
    await expect(page.locator(".st-stage")).toBeHidden();
  });

  test("under the hood is live in How it works with a dial held, keeps its place as another control is touched, and a row opens its knob in PATCH", async ({ page, app }) => {
    await app.hold("perform_wired"); // Glass Pad on the wiring it ships with
    await open(page, app);
    await more(page, "How it works");
    const cutoff = page.locator(".pf-hood-row", { hasText: /^Filter cutoff/ });
    await expect(cutoff).toBeInViewport({ ratio: 1 });
    const reads = () => cutoff.evaluate((r) => [r.querySelector(".pf-hood-val").textContent, r.querySelector(".pf-hood-fill").style.width]);
    const [value, bar] = await reads();
    const dial = (name) => page.getByRole("slider", { name, exact: true });
    const at = await dial("Bright").locator("svg").boundingBox();
    await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
    await page.mouse.down();
    await page.mouse.move(at.x + at.width / 2, at.y - 20, { steps: 4 });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const now = await reads();
    expect(now[0], "the cutoff's value, two frames on").not.toBe(value);
    expect(now[1], "the cutoff's bar").not.toBe(bar);
    // …, by its key, with the dial in the hand: it is still held.
    await page.evaluate(() => document.getElementById("more-btn").focus());
    await page.keyboard.press("Enter");
    await expect(page.locator("#more-sheet")).toBeVisible();
    const held = await dial("Bright").getAttribute("aria-valuenow");
    await page.mouse.move(at.x + at.width / 2, at.y + at.height, { steps: 4 });
    await expect(dial("Bright"), "turned on with … up").not.toHaveAttribute("aria-valuenow", held);
    await page.keyboard.press("Escape");
    await page.mouse.up();

    // Another control's words, longer or shorter, move no row.
    await page.setViewportSize({ width: 1180, height: 700 });
    const top = () => page.locator(".pf-hood").evaluate((e) => Math.round(e.getBoundingClientRect().top));
    const tall = () => page.locator(".pf-how-hear").evaluate((e) => e.parentElement.lastChild.getBoundingClientRect().bottom - e.getBoundingClientRect().top);
    const was = await top();
    const heights = new Set([await tall()]);
    for (const name of ["Grit", "Space", "Motion"]) {
      await dial(name).focus();
      await page.keyboard.press("ArrowUp");
      await expect(page.locator('.pf-how-tab[aria-pressed="true"]')).toHaveText(name);
      heights.add(await tall());
      expect(await top(), `where the rows stand, ${name} touched`).toBe(was);
    }
    expect(heights.size, "the words over them were of more than one height").toBeGreaterThan(1);

    await cutoff.click();
    await expect(page.locator("#view-patch")).toBeVisible();
    await landed(page);
    await expect(page.locator("#rack-svg .hood-pulse")).toHaveCount(1);
  });
});

test("booth mode takes over with nothing … opened left up", async ({ page, app }) => {
  await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED, query: "?booth=8" });
  const up = [well(page).locator(":scope[data-mode=how]"), page.locator(".pp:not(.hidden)"), page.locator("#more-sheet[open]")];
  await more(page, "How it works");
  await more(page, "Arrange your controls");
  await expect(up[0]).toHaveCount(1);
  await expect(up[1]).toHaveCount(1);
  await expect(page.locator("#booth-attract")).not.toHaveClass(/hidden/, { timeout: 30_000 });
  for (const it of up) await expect(it).toHaveCount(0);
});
