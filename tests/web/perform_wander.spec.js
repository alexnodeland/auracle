// Wander answers at once, says what it is doing on itself, and its own drag
// is not a hand on the sound.
//
// Before: turning Wander into drift left 21 s of nothing (the first move
// waited a whole period, 36 s at the left of the zone, counted from the last
// move), turning it counted as a touch so the status line said "paused — your
// hands are on it" as it was being turned up, the dial had no marks for its
// zones, the middle zone was called "offer" like the pad and the switch's end, and
// its state was one more clause on PERFORM's status line.
//
// Now: let go in a new zone and the first move is asked for about 1.5 s later;
// Wander's drag never pauses it; three ticks mark ideas, drift and roam, and a
// thin arc in its ring counts down to the next move; its zone and what it is
// doing ("drift, next in 9 s", "drift, paused 3 s") are its value's words for a
// screen reader, the last line of its tooltip and, while it is in the hand, the
// line over the dials; what PERFORM says to a screen reader keeps to the sound.
//
// PERFORM's requests to the engine are read through the fixture's tap.
const { test, expect, PERFORM_SEED, more } = require("./fixtures");

test("Wander answers a second and a half after it is let go, and says what it is doing on itself", { tag: "@slow" }, async ({ page, app }) => {
  await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
  await app.openOnPerform("Glass Pad");
  const wander = page.locator('.pf-knob[data-i="7"]');
  /** The zone it is in, whatever it is doing there. */
  const inZone = (zone, by) => expect(wander).toHaveAttribute("aria-valuetext", new RegExp(`^${zone}(,|$)`), by);
  /** What it is doing, in its value's words and its tooltip's. */
  const doing = async (what, by = {}) => {
    await expect(wander).toHaveAttribute("aria-valuetext", what, by);
    expect(await wander.evaluate((e) => e.title.split("\n").includes(e.getAttribute("aria-valuetext"))), "its tooltip says the same").toBe(true);
  };
  await page.evaluate(() => {
    // What PERFORM says of the sound, to a screen reader.
    const s = document.querySelector(".pf-said");
    window.__statuses = [s.textContent];
    new MutationObserver(() => window.__statuses.push(s.textContent)).observe(s, { childList: true, characterData: true, subtree: true });
    const w = document.querySelector('.pf-knob[data-i="7"]'), says = () => [performance.now(), w.getAttribute("aria-valuetext")];
    window.__wander = [says()];
    new MutationObserver(() => window.__wander.push(says())).observe(w, { attributeFilter: ["aria-valuetext"] });
  });

  // Three ticks where ideas, drift and roam begin.
  const ticks = await wander.locator(".pf-k-zone").getAttribute("d");
  expect((ticks.match(/M/g) || []).length).toBe(3);

  // The middle zone is "ideas".
  await wander.focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowUp"); // 0.20
  await inZone("ideas");
  await page.keyboard.press("Home");
  await inZone("still", { timeout: 5_000 });

  // Drag it into drift. While it is held it is not "paused".
  const b = await wander.boundingBox();
  const x = b.x + b.width / 2;
  const y = b.y + b.height / 2;
  await page.mouse.move(x, y);
  const grabbed = await app.now();
  await page.mouse.down();
  await page.mouse.move(x, y - 99, { steps: 12 }); // +0.55: drift
  await inZone("drift");
  await expect(page.locator(".pf-moves-w"), "the line over the dials says it while it is held").toHaveText("drift");
  const released = await app.now();
  await page.mouse.up();
  await page.mouse.move(10, 10);
  // The first move is asked for about 1.5 s after the hand left.
  await expect.poll(async () => (await app.sent({ type: "perform_drift" }, { after: released })).length, { timeout: 20_000 }).toBeGreaterThan(0);
  const firstMove = (await app.sent({ type: "perform_drift" }, { after: released }))[0]._at - released;
  console.log(`Wander let go in drift → first move asked for after ${(firstMove / 1000).toFixed(2)} s`);
  expect(firstMove).toBeGreaterThan(1_000);
  expect(firstMove).toBeLessThan(3_000);

  // After the move, it counts down to the next one, with its arc.
  await app.engine((timeout) => doing(/^drift, (next in \d+ s|nothing better nearby)$/, { timeout }), { ms: 120_000 });
  await app.engine((timeout) => doing(/^drift, next in \d+ s$/, { timeout }), { ms: 30_000 });
  // The arc starts empty (the wait has barely begun) and fills as the
  // countdown repaints, so it is waited for rather than read the instant the
  // words appear.
  await expect(wander.locator(".pf-k-count")).toHaveAttribute("d", /^M /, { timeout: 5_000 });

  // Hands on another control: Wander says it is paused, and for how long.
  const bright = page.locator('.pf-knob[data-i="0"]');
  await bright.click();
  await doing(/^drift, paused [1-4] s$/, { timeout: 2_000 });
  await expect(wander).not.toHaveAttribute("aria-valuetext", /paused/, { timeout: 8_000 });
  await inZone("drift");

  // Frozen: a tap on Wander (the FREEZE pad went into it, Plan-008 C1).
  await wander.click();
  await doing("drift, frozen");
  await wander.click();

  const statuses = await page.evaluate(() => window.__statuses);
  expect(statuses.filter((t) => /wander|paused|drifting|gliding|walking/.test(t)), "what it says keeps to the sound").toEqual([]);
  const said = await page.evaluate(() => window.__wander);
  const whileTurned = said.filter(([t]) => t >= grabbed && t <= released).map(([, w]) => w);
  expect(whileTurned.filter((w) => /paused/.test(w)), "turning Wander is not a touch").toEqual([]);
  expect(said.some(([, w]) => /^drift, (walking…|gliding)/.test(w)), "it said it was moving").toBe(true);
  expect(said.map(([, w]) => w).filter((w) => !/^(still|ideas|drift|roam)(,|$)/.test(w)), "its zone first, always").toEqual([]);
});

// A tap on Wander freezes it (#80 named the pad FREEZE and the state
// *frozen*); its tooltip and how it works said a tap would "hold" it.
test("Wander's tooltip and how it works say a tap freezes it", async ({ page, app }) => {
  await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
  await app.level("perform");
  const wander = page.locator('.pf-knob[data-i="7"]');
  await expect(wander).toHaveAttribute("title", /Tap to freeze it\./);
  await expect(wander).not.toHaveAttribute("title", /hold it/);
  await more(page, "How it works");
  const body = page.locator(".pf-why-body");
  await body.getByRole("button", { name: "Show more" }).click();
  await expect(body.getByText("Tap Wander to freeze it;")).toBeVisible();
  await expect(body).not.toContainText("to hold it");
});

// Told to rest, it went on: a glide played out after the tap that froze it, up
// to six seconds, and a walk still out moved the sound when it landed.
/** Wander in drift, its first walk asked for and unanswered; `land()` answers
 *  it with every knob it was sent moved. */
async function walking(page, app) {
  await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
  await app.level("perform");
  await app.reached();
  await app.liveUp();
  await app.stall({ type: "perform_drift" });
  const wander = page.locator(".pf-deck .pf-wander");
  await wander.focus();
  for (let i = 0; i < 9; i++) await page.keyboard.press("ArrowUp"); // 0.45: drift
  const walk = await app.stalled();
  const knobs = walk.overrides.map(([a, v]) => [a, v > 0.5 ? v - 0.3 : v + 0.3]);
  expect(knobs.length, "knobs for the walk to move").toBeGreaterThan(0);
  await app.countLiveWrites();
  return { wander, land: () => app.inject({ type: "perform_drifted", req: walk.req, re: walk.rid, drift: { tree: JSON.parse(walk.tree), knobs, taste: true } }) };
}

test("a tap on Wander stops its glide where it is", async ({ page, app }) => {
  const { wander, land } = await walking(page, app);
  await land();
  await expect.poll(async () => (await app.liveWrites()).length, "it glides").toBeGreaterThan(5);
  await wander.click();
  await expect(wander).toHaveAttribute("data-frozen", "true");
  await app.countLiveWrites();
  await app.quiet();
  expect(await app.liveWrites(), "frozen, nothing moves").toEqual([]);
});

test("a walk still out when Wander comes off the panel moves nothing", async ({ page, app }) => {
  const { wander, land } = await walking(page, app);
  await more(page, "Arrange your controls");
  await page.getByRole("button", { name: "Hide Wander" }).click();
  await expect(wander).toHaveCount(0);
  await app.countLiveWrites();
  await land();
  await app.quiet();
  expect(await app.liveWrites(), "off the panel, nothing moves").toEqual([]);
});
