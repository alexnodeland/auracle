// A key tapped on a phone always sounds (#134): the maintainer, on an iPhone,
// now and then tapped a key and heard nothing and saw no face move.
//
// What this claims, on a phone held upright with touch:
//
// - With the audio context "interrupted" (iOS Safari's state after a call,
//   the lock screen, another app's audio or Control Centre; the app woke
//   only a "suspended" one), a key tapped asks the context to resume, on its
//   press and again on its lift (a touch's pointerdown is not a gesture iOS
//   lets start audio; its pointerup is), and its note goes to the live
//   voice.
// - A key struck after the octave was shifted up and back sends its note
//   once: the keybed gathered a set of listeners per rebuild.
// - The tap that wakes the audio is heard, however short (#860): the key is let
//   go once the audio runs and it has sounded, not before the first sample.
// - An iPhone's audio, stopped while the app was away and still called
//   "running", is stopped and started as the app comes back, which is what
//   starts it again; a page that stays in sight has it done by the next press.
//   Leaving the app stops it, so a latched note isn't left playing.
//
// What it does not claim: that iOS itself resumes the context, or stops it
// (Playwright's WebKit has no interruption to make, and the simulator's audio
// never stops); the state, and a clock that stands still, are put in the page
// (`app.audioState`, `app.audioStops`). Nor the silent switch, which no browser here
// has: what the page says of itself is read (`navigator.audioSession`).
const { test, expect } = require("./fixtures");

/** An iPhone's Safari to the page: its name, and an audio session where the
 *  browser has none. */
const IPHONE = `(() => {
  Object.defineProperty(navigator, "platform", { get: () => "iPhone", configurable: true });
  Object.defineProperty(navigator, "userAgent", { get: () => "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15", configurable: true });
  if (!navigator.audioSession) Object.defineProperty(navigator, "audioSession", { value: { type: "auto" }, configurable: true });
})()`;

/** The app put away, or opened again, as the page is told. */
const inSight = (page, on) => page.evaluate((seen) => {
  Object.defineProperty(document, "visibilityState", { get: () => (seen ? "visible" : "hidden"), configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
}, on);

test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

test("a key tapped while the audio is interrupted wakes it, and sounds once after octave shifts", async ({ page, app }) => {
  await app.boot();
  await page.locator("#keys-toggle").tap();
  await expect(page.locator("#keybar")).toBeVisible();
  await app.audioState("interrupted");
  await page.locator("#piano .pkey").nth(2).tap();
  await expect.poll(() => app.audioCounts(), "the interrupted context was not asked to resume, or the note never reached the voice")
    .toEqual({ resumes: expect.any(Number), notes: 1 });
  await expect.poll(async () => (await app.audioCounts()).resumes, "asked to resume on the press and the lift").toBeGreaterThanOrEqual(2);

  await app.audioState("running");
  await page.locator("#oct-up").tap();
  await page.locator("#oct-down").tap();
  await expect(page.locator("#oct-label")).toHaveText("C4");
  await app.audioCounts({ reset: true });
  await page.locator("#piano .pkey").nth(2).tap();
  await expect.poll(async () => (await app.audioCounts()).notes, "one tap struck the note more than once").toBe(1);
  await app.quiet();
  expect((await app.audioCounts()).notes, "one tap struck the note more than once").toBe(1);
});

test("the tap that wakes the audio is heard, however short", async ({ page, app }) => {
  await app.boot();
  await page.locator("#bank-btn").tap();
  await app.openOnPerform("Glass Pad");
  await page.locator("#keys-toggle").tap();
  await expect(page.locator("#keybar")).toBeVisible();
  await app.audioSleeps();
  await page.locator("#piano .pkey").nth(2).tap(); // down and up within a few ms
  await expect.poll(() => app.audioPeak(), "the key was let go before the audio ran").toBeGreaterThan(0.01);
});

test.describe("an iPhone's audio, stopped under the app", () => {
  test.beforeEach(async ({ page, app }) => {
    await page.addInitScript(IPHONE);
    await app.boot();
  });

  test("the page says that it plays, so the silent switch leaves it alone", async ({ page }) => {
    await expect.poll(() => page.evaluate(() => navigator.audioSession.type)).toBe("playback");
  });

  test("it is started again as the app comes back, with nothing pressed", async ({ page, app }) => {
    await app.audioStops();
    await inSight(page, false);
    await app.audioStops(); // whatever was asked of it, iOS may call it "running" on the way back
    await inSight(page, true);
    await expect.poll(() => app.audioStarts()).toEqual({ stopped: false, starts: 1 });
  });

  test("in front of the player it is started again by the next press, and a press while it plays leaves it be", async ({ page, app }) => {
    await page.locator("#keys-toggle").tap();
    await expect(page.locator("#keybar")).toBeVisible();
    await app.quiet(400);
    await app.audioStops();
    await page.locator("#piano .pkey").nth(2).tap();
    await expect.poll(() => app.audioStarts()).toEqual({ stopped: false, starts: 1 });
    await page.locator("#piano .pkey").nth(4).tap();
    await app.quiet(700);
    await expect.poll(() => app.audioStarts()).toEqual({ stopped: false, starts: 1 });
  });

  test("the audio stops as the app is left", async ({ page, app }) => {
    await page.locator("#keys-toggle").tap();
    await expect.poll(() => app.audioIs()).toBe("running");
    await inSight(page, false);
    await expect.poll(() => app.audioIs()).toBe("suspended");
  });
});
