// The switch between your sound and the offer, on PERFORM (#806): what is
// played, what is drawn and what counts, as it moves. How it answers a mouse, a
// finger and the keyboard by itself is blend.spec.js's, and its rules are
// apps/web/tests/blend.test.mjs's.
//
// What it claims:
// - it is there while an offer is, from Yours; each face is as bright as its
//   share; at Offer the audio is told all of the offer and none of yours, and B
//   held says so over wherever it stands and lets go of it;
// - nothing on PERFORM, a tooltip and what a screen reader hears included, calls
//   an offer B: that is only the key that plays it;
// - a second of the offer, past the middle, while a note sounds makes passing
//   it a pick; the same second at 40% does not (ADR-012);
// - turning one of your sound's controls at Offer (a dial, the XY pad, the
//   sweep a held dial makes) brings it back to Yours, and the thumb is seen to
//   go; short of the end it stays;
// - it stays in the XY pad and in How it works;
// - passing at Offer, or opening another sound there, with a key held: your
//   sound plays at once, nothing clicks at the page's output, and letting go of
//   the key is silence;
// - a MIDI knob on Blend moves it, is kept to where it can't pour an offer in,
//   and can't take one away from a held B;
// - with two real fingers (Chromium: the only browser Playwright can give them)
//   one turning a dial and one on the switch are not a pinch, two that come down
//   together on the dials are one (levels.test.mjs has the rule), and a finger drawn
//   from one end of it to the other opens no sheet and leaves you where you are;
// - at each size here, the keys up or down, nothing outside the two faces moves
//   as an offer comes or goes, and it is whole, clear and a finger's size, and
//   stands on neither face: on the tallest phones opened from a Home Screen,
//   with the home bar's room taken, too.
//
// The offers are put in at the tap (offer_page.js): what the engine grows is
// other specs'.
const { test, expect, PERFORM_SEED, atLevel, goLevel, landed, setKeys } = require("./fixtures");
const { HEARD_MS, holdOffers, landOffer, lastMix, blendOf, saysOf, goTo } = require("./offer_page");
const { SCREENS, TOUCH } = require("./screens");

// A window with room for the bank beside it, whatever browser runs this: each
// test that is about a phone makes it one.
test.use({ viewport: { width: 1280, height: 789 }, hasTouch: false, isMobile: false });

const FAKE_MIDI = `(() => {
  const input = { id: "pw", name: "Test pot", manufacturer: "", state: "connected", onmidimessage: null };
  const access = { inputs: new Map([["pw", input]]), outputs: new Map(), onstatechange: null, sysexEnabled: false };
  Object.defineProperty(navigator, "requestMIDIAccess", { configurable: true, value: () => Promise.resolve(access) });
  window.__cc = (cc, v) => input.onmidimessage && input.onmidimessage({ data: new Uint8Array([0xb0, cc, v]), timeStamp: performance.now() });
})();`;

/** Every sample the page plays, kept in \`window.__out\` while it is on, 128 at a
 *  time. Taken on the audio's own thread: a ScriptProcessor's block is written
 *  over while a busy page still reads it, which is a step no one heard. */
const OUTPUT = `(() => {
  const connect = AudioNode.prototype.connect;
  const tap = 'registerProcessor("out-tap", class extends AudioWorkletProcessor { process([input]) { if (input[0]) this.port.postMessage(input[0].slice()); return true; } })';
  AudioNode.prototype.connect = function (dest, ...rest) {
    const r = connect.call(this, dest, ...rest);
    if (dest instanceof AudioDestinationNode && !window.__out) {
      window.__out = [];
      window.__rate = this.context.sampleRate;
      this.context.audioWorklet.addModule(URL.createObjectURL(new Blob([tap], { type: "text/javascript" }))).then(() => {
        const node = new AudioWorkletNode(this.context, "out-tap");
        node.port.onmessage = (e) => {
          window.__out.push(e.data);
          if (window.__out.length > 3200) window.__out.shift();
        };
        connect.call(this, node);
        connect.call(node, dest);
      });
    }
    return r;
  };
})()`;

async function boot(page, app, { midi = false, heard = false, sound = "Glass Pad" } = {}) {
  if (midi) await page.addInitScript(FAKE_MIDI);
  if (heard) await page.addInitScript(OUTPUT);
  await holdOffers(page, app);
  await app.boot({ seed: PERFORM_SEED, random: PERFORM_SEED });
  await app.openOnPerform(sound);
}

/** The first steps' pill put away, as a visitor who pressed its × has it. */
const noPill = (page) => page.addInitScript(() => localStorage.setItem("auracle-guide", JSON.stringify({ done: [], closed: ["perform"] })));

const slider = (page) => blendOf(page).getByRole("slider");
const dial = (page, name) => page.locator(".pf-deck .pf-knob", { hasText: name });
/** The thumb, 40% along, by its keys. */
async function toForty(page) {
  await slider(page).focus();
  for (let i = 0; i < 8; i++) await page.keyboard.press("ArrowRight");
  await expect(saysOf(page)).toHaveText("40%");
  await slider(page).blur();
}
/** How bright the two faces are drawn, once they have got there. */
const bright = (page) => page.evaluate(() => [".pf-faces > .pf-face", ".pf-offer > .pf-face"].map((q) => Math.round(getComputedStyle(document.querySelector(q)).opacity * 100) / 100));

/** What PERFORM says, shown or read, that calls an offer B: every word, tooltip
 *  and label with a B in it that isn't the key ("hold B"). */
const CALLED_B = () => [...document.querySelectorAll("#view-perform *")]
  .flatMap((e) => [...e.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.data).concat(["title", "aria-label", "aria-valuetext", "alt"].map((a) => e.getAttribute(a) || "")))
  .filter((words) => /\bB\b/.test(words.replace(/\bhold B\b/gi, "")));

test("the switch is there while an offer is, from Yours, and each face is as bright as its share", async ({ page, app }) => {
  await boot(page, app);
  await expect(blendOf(page)).toBeHidden();
  await landOffer(page, app);
  await expect(blendOf(page)).toBeVisible();
  await expect(saysOf(page)).toHaveText("Yours");
  await expect(page.locator(".pf-offer-label")).toHaveText("Offer");
  await expect(page.locator(".pf-offer-how")).toContainText("on offer · switch over or hold B to play it");
  await expect(blendOf(page)).toHaveAttribute("title", "Your sound or the offer. Click an end, or drag to stop between. Hold B for the offer.");
  await expect.poll(() => page.evaluate(CALLED_B), "what calls the offer B").toEqual([]);
  await expect.poll(() => lastMix(page)).toBe(0);
  await expect.poll(() => bright(page)).toEqual([1, 0.38]);
  await goTo(page, "offer");
  await expect.poll(() => lastMix(page), "all of the offer, none of yours").toBe(1);
  await expect.poll(() => bright(page)).toEqual([0.38, 1]);
  await goTo(page, "yours");
  await toForty(page);
  await expect.poll(() => lastMix(page)).toBeCloseTo(0.4, 3);
  // B held plays all of it over that, and lets go of it.
  await page.keyboard.down("b");
  await expect(saysOf(page)).toHaveText("Offer");
  await expect.poll(() => lastMix(page)).toBe(1);
  await page.keyboard.up("b");
  await expect(saysOf(page)).toHaveText("40%");
  await expect.poll(() => lastMix(page)).toBeCloseTo(0.4, 3);
  await page.locator("[data-pad=pass]").click();
  await expect(blendOf(page)).toBeHidden();
  await expect.poll(() => bright(page).then((b) => b[0]), "yours, bright again").toBe(1);
  // With no offer, B held dims nothing.
  await page.keyboard.down("b");
  await app.toast(/press OFFER/i);
  expect(await bright(page).then((b) => b[0])).toBe(1);
  await page.keyboard.up("b");
});

test("a second at Offer while a note sounds makes a pass a pick, and the same second at 40% doesn't", async ({ page, app }) => {
  await boot(page, app);
  await landOffer(page, app);
  await toForty(page);
  await page.keyboard.down("a");
  await app.quiet(HEARD_MS);
  await page.locator("[data-pad=pass]").click();
  await app.toast(/Passed on the offer\. Not counted/);
  await landOffer(page, app);
  await goTo(page, "offer");
  await app.quiet(HEARD_MS);
  await page.locator("[data-pad=pass]").click();
  await app.toast(/Passed on the offer\. That counts as a pick/);
  await page.keyboard.up("a");
});

test.describe("turning your own sound at Offer", () => {
  /** From here on, each way the thumb goes and is drawn going, in px, once it
   *  is there (a slide, so not the frames it took: a slow page draws few). */
  const watchThumb = async (page) => {
    const thumb = saysOf(page), end = await blendOf(page).boundingBox();
    await expect.poll(async () => { const b = await thumb.boundingBox(); return Math.round(end.x + end.width - b.x - b.width); }, "the thumb, drawn at Offer").toBeLessThan(8);
    await thumb.evaluate((e) => {
      const went = (window.__went = []), at = () => Math.round(e.getBoundingClientRect().left);
      let from = at();
      e.addEventListener("transitionend", (t) => {
        if (t.propertyName !== "transform" || !t.elapsedTime) return;
        went.push(at() - from);
        from = at();
      });
    });
  };
  const went = (page) => page.evaluate(() => window.__went.filter((px) => px < -50).length);
  const drag = async (page, el, dy) => {
    const b = await el.boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + 20);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + 20 + dy, { steps: 5 });
    await page.mouse.up();
  };

  test("a dial, the XY pad or a sweep brings the switch back to Yours, and the thumb is seen to go", async ({ page, app }) => {
    await boot(page, app);
    await landOffer(page, app);
    await goTo(page, "offer");
    await watchThumb(page);
    await drag(page, dial(page, "Bright"), -30);
    await expect(saysOf(page)).toHaveText("Yours");
    await expect.poll(() => lastMix(page)).toBe(0);
    await expect.poll(() => went(page), "drawn going from Offer to Yours").toBeGreaterThan(0);
    // Short of the end some of yours is heard: it stays.
    await toForty(page);
    await drag(page, dial(page, "Bright"), 20);
    await expect(saysOf(page)).toHaveText("40%");
    // The XY pad, which leaves it up, as How it works does.
    await page.locator(".pf-xy-btn").click();
    await expect(page.locator(".pf-well")).toHaveAttribute("data-mode", "xy");
    await goTo(page, "offer");
    const pad = await page.locator(".pf-xy-field").boundingBox();
    await page.mouse.click(pad.x + pad.width * 0.7, pad.y + pad.height * 0.3);
    await expect(saysOf(page)).toHaveText("Yours");
    await page.locator(".pf-xy-btn").click();
    await page.getByRole("button", { name: /how it works/i }).first().click();
    await expect(page.locator(".pf-well")).toHaveAttribute("data-mode", "how");
    await goTo(page, "offer");
    await page.getByRole("button", { name: /how it works/i }).first().click();
    // The sweep: a dial held still turns itself through its reach.
    await watchThumb(page);
    await dial(page, "Bright").focus();
    await page.keyboard.press("Enter");
    await expect(saysOf(page)).toHaveText("Yours");
    await expect.poll(() => went(page), "drawn going from Offer to Yours, as the sweep starts").toBeGreaterThan(0);
    await expect.poll(() => lastMix(page)).toBe(0);
  });
});

test.describe("with a key held", () => {
  /** The output's level now, in dBFS, over its last 100 ms. */
  const level = (page) => page.evaluate(() => {
    const all = window.__out.slice(-38).flatMap((b) => [...b]);
    return 10 * Math.log10(all.reduce((s, x) => s + x * x, 0) / all.length + 1e-12);
  });
  /** The largest step from one sample to the next over the last `ms`. */
  const step = (page, ms) => page.evaluate((ms) => {
    const all = window.__out.slice(-Math.ceil((ms / 1000) * window.__rate / 128)).flatMap((b) => [...b]);
    return all.reduce((most, x, i) => (i ? Math.max(most, Math.abs(x - all[i - 1])) : 0), 0);
  }, ms);
  const HELD_MS = 1_500, AFTER_MS = 500;
  // Smooth sounds: a step of theirs is 0.005 to 0.007 of a level near 0.1, and
  // one cut short under the other, a step of about that level.

  for (const [how, go] of [
    ["passed", (page) => page.locator("[data-pad=pass]").click()],
    ["left by opening another sound", (page) => page.locator(".bank-item", { hasText: "Cathedral" }).first().click()],
  ]) {
    test(`an offer ${how} at the Offer end gives your sound back at once, with no click and no note left on`, async ({ page, app }) => {
      await boot(page, app, { heard: true, sound: "Choirboy" });
      await landOffer(page, app, "First Bass");
      await page.keyboard.down("a");
      await app.quiet(HELD_MS);
      const yours = await step(page, AFTER_MS);
      await goTo(page, "offer");
      await app.quiet(HELD_MS);
      const offers = await step(page, AFTER_MS);
      await go(page);
      await expect.poll(() => lastMix(page), "none of the offer").toBe(0);
      await expect(blendOf(page)).toBeHidden();
      await app.quiet(AFTER_MS);
      const across = await step(page, AFTER_MS + 200);
      test.info().annotations.push({ type: "step", description: `yours ${yours.toFixed(4)}, the offer's ${offers.toFixed(4)}, across ${across.toFixed(4)}` });
      expect(await level(page), "still sounding").toBeGreaterThan(-60);
      expect(across, "the largest step at the output").toBeLessThan(2 * Math.max(yours, offers));
      await page.keyboard.up("a");
      await expect.poll(() => level(page), { timeout: 15_000 }).toBeLessThan(-80);
    });
  }
});

test.describe("a MIDI knob on Blend", () => {
  /** CC 20 on Blend, the slot after the panel's six, and at its foot. */
  async function learn(page) {
    const row = page.locator("#midi-panel .midi-row").nth(6);
    await page.locator("#midi-ind").click();
    await row.locator("button", { hasText: "learn" }).click();
    await page.evaluate(() => window.__cc(20, 0));
    await expect(row).toContainText("CC 20");
    await page.locator("#midi-ind").click();
  }
  const turn = (page, ...values) => page.evaluate((all) => all.forEach((v) => window.__cc(20, v)), values);

  test("turned up with no offer up, it doesn't pour in the next one", async ({ page, app }) => {
    await boot(page, app, { midi: true });
    await learn(page);
    await turn(page, 2, 20, 45, 70, 95, 115);
    await landOffer(page, app);
    await expect.poll(() => lastMix(page)).toBe(0);
    await expect(saysOf(page)).toHaveText("Yours");
    // Brought back to where the switch is, it moves it.
    await turn(page, 70, 20, 0, 20, 51);
    await expect(saysOf(page)).toHaveText("40%");
  });

  test("turned while B is held, it leaves all of the offer playing until B is let go", async ({ page, app }) => {
    await boot(page, app, { midi: true });
    await learn(page);
    await landOffer(page, app);
    await page.keyboard.down("b");
    await expect.poll(() => lastMix(page)).toBe(1);
    await turn(page, 0, 2, 20, 38);
    await app.quiet(300);
    expect(await lastMix(page), "B still held").toBe(1);
    await page.keyboard.up("b");
    await expect.poll(() => lastMix(page)).toBeCloseTo(38 / 127, 2);
  });

  test("left high as another sound is opened, it doesn't pour in that one's offer", async ({ page, app }) => {
    await boot(page, app, { midi: true });
    await learn(page);
    await landOffer(page, app);
    await turn(page, 0, 2, 20, 45, 70, 95, 115);
    await expect.poll(() => lastMix(page)).toBeCloseTo(115 / 127, 2);
    await app.openOnPerform("Choirboy");
    await expect(page.locator(".pf-offer")).not.toHaveClass(/\bready\b/);
    await landOffer(page, app);
    await expect.poll(() => lastMix(page)).toBe(0);
  });
});

test.describe("with two real fingers", () => {
  test.use({ viewport: { width: 1180, height: 746 }, hasTouch: true, isMobile: async ({ browserName }, use) => use(browserName !== "firefox") });
  // eslint-disable-next-line playwright/no-skipped-test -- a browser that cannot make the gesture, not a test turned off
  test.skip(({ browserName }) => browserName !== "chromium", "only Chromium can be given real touches");

  test("two that come down together on the dials are a pinch: closed, out to Taste, and spread, in to Patch", async ({ page, app }) => {
    await noPill(page);
    await boot(page, app);
    await page.setViewportSize({ width: 402, height: 725 });
    const cdp = await page.context().newCDPSession(page);
    const pinch = async (from, to) => {
      const y = await dial(page, "Bright").evaluate((e) => e.getBoundingClientRect().top + 30);
      const at = (d) => [{ x: 201 - d / 2, y, id: 0 }, { x: 201 + d / 2, y, id: 1 }];
      // The bank slides away as the window narrows: the dials are what is there.
      await expect.poll(() => page.evaluate((at) => at.map(({ x, y }) => !!document.elementFromPoint(x, y)?.closest(".pf-knob")), at(from)), "both on a dial").toEqual([true, true]);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(from) });
      for (const k of [0.25, 0.5, 0.75, 1]) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(from + (to - from) * k) });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    };
    await pinch(260, 90);
    await atLevel(page, "taste");
    await landed(page);
    await goLevel(page, "perform");
    await landed(page);
    await pinch(90, 260);
    await atLevel(page, "patch");
  });

  test("one on a dial and one on the switch is no pinch, and one drawn along it opens no sheet, a key held or not", async ({ page, app }) => {
    await noPill(page);
    await boot(page, app);
    await page.setViewportSize({ width: 402, height: 725 });
    await landOffer(page, app);
    const cdp = await page.context().newCDPSession(page), on = new Map();
    const send = (type, points) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points });
    const finger = {
      async down(id, at) { on.set(id, { ...at, id }); await send("touchStart", [...on.values()]); },
      async move(id, dx, dy, steps = 12) {
        const from = on.get(id);
        for (let i = 1; i <= steps; i++) {
          on.set(id, { ...from, x: from.x + (dx * i) / steps, y: from.y + (dy * i) / steps });
          await send("touchMove", [...on.values()]);
        }
      },
      async up(id) { const p = on.get(id); on.delete(id); await send("touchEnd", on.size ? [p] : []); },
    };
    const at = async (el, x, y = 0.5) => { const b = await el.boundingBox(); return { x: b.x + b.width * x, y: b.y + b.height * y }; };
    const still = async (what) => {
      await app.quiet();
      await expect(page.locator("body"), what).toHaveAttribute("data-level", "perform");
      await expect(page.locator("body"), what).not.toHaveClass(/bank-open/);
      expect(await app.marks("level-landed", { after: t0 }), what).toEqual([]);
    };
    const t0 = await app.now();
    const held = dial(page, "Space");
    // The dial turned a little, then left where it is, while the other finger
    // takes the thumb the whole way along.
    await finger.down(1, await at(held, 0.5, 0.25));
    await finger.move(1, 0, -12, 3);
    await finger.down(2, await at(blendOf(page), 0.1));
    await finger.move(2, 280, 0);
    await expect(saysOf(page)).toHaveText("Offer");
    await finger.up(2);
    await finger.up(1);
    await still("a dial held");
    // Closed: from the far end back toward the dial.
    await finger.down(1, await at(held, 0.5, 0.25));
    await finger.move(1, 0, -12, 3);
    await finger.down(2, await at(blendOf(page), 0.9));
    await finger.move(2, -280, 0);
    await expect(saysOf(page)).toHaveText("Yours");
    await finger.up(2);
    await finger.up(1);
    await still("a dial held, back");
    // A key held: the switch is with the pads, the well under the keys.
    await setKeys(page, "up");
    await expect(blendOf(page)).toBeVisible();
    await finger.down(1, await at(page.locator("#piano .pkey").nth(1), 0.5, 0.85));
    await finger.down(2, await at(blendOf(page), 0.1));
    await finger.move(2, 330, 0);
    await expect(saysOf(page)).toHaveText("Offer");
    await finger.up(2);
    await finger.up(1);
    await still("a key held");
  });
});

/** Whether a finger (or a mouse) is on the switch at each end of it and in the
 *  middle, and `off` px over and under its middle: 1 for each that is. */
const REACHED = (off) => {
  const e = document.querySelector("#view-perform .blend"), r = e.getBoundingClientRect(), y = r.top + r.height / 2;
  return [[r.left + 8, y], [r.left + r.width / 2, y - off], [r.left + r.width / 2, y], [r.left + r.width / 2, y + off], [r.right - 8, y]].map(([x, y]) => +e.contains(document.elementFromPoint(x, y)));
};
/** Every box on PERFORM but the two faces, their words and the switch, and but
 *  what changes inside the hood, WANDER and the line under OFFER by itself. */
const BOXES = () => {
  const out = {};
  for (const e of document.querySelectorAll("#view-perform *")) {
    if (e.closest(".blend, .pf-blend-slot, .pf-faces, .pf-scope, svg") || e.parentElement.closest(".pf-hood, .pf-pad-hint, .pf-wander") || !e.checkVisibility()) continue;
    const r = e.getBoundingClientRect();
    if (r.width) out[`${e.tagName} ${e.dataset.pad || e.id || [...e.classList].filter((c) => /^pf-/.test(c)).join(".")} ${e.dataset.i ?? ""}`] = [r.left, r.top, r.width, r.height].map((x) => Math.round(x * 2) / 2);
  }
  return out;
};
/** How many px of the shorter face stand over the switch, where the well holds
 *  the two; with the switch at the pads, all of them. A face's foot is its
 *  floor and what the floor reflects, which the switch may stand on. */
const SEEN = () => {
  const well = document.querySelector(".pf-well"), blend = document.querySelector("#view-perform .blend");
  if (!well.contains(blend)) return Infinity;
  const top = blend.getBoundingClientRect().top;
  return Math.min(...[...well.querySelectorAll(".pf-faces > .pf-face, .pf-offer > .pf-face")].map((f) => Math.round(top - f.getBoundingClientRect().top)));
};
/** …once they have stood still for five frames. */
async function atRest(page) {
  await page.evaluate(`(async () => {
    const boxes = ${BOXES}, frame = () => new Promise((ok) => requestAnimationFrame(ok));
    for (let was = "", same = 0; same < 5; await frame()) { const now = JSON.stringify(boxes()); same = now === was ? same + 1 : 0; was = now; }
  })()`);
  return page.evaluate(BOXES);
}
const MORE = { "a phone held upright": [[320, 568], [390, 844], [402, 815]], "a phone on its side": [[568, 320]] };

for (const [what, { use, sizes }] of Object.entries(SCREENS)) {
  // A phone's keys come up over the level; a wide screen's are always there.
  const phone = /phone/.test(what), keysAre = phone ? ["down", "up"] : ["there"], put = phone ? setKeys : async () => {};
  const places = [...sizes, ...(MORE[what] || [])].flatMap((size) => keysAre.map((keys) => [...size, keys]));

  test.describe(what, () => {
    test.use(use);

    test(`nothing outside the two faces moves as an offer comes and goes on ${what}, and the switch is whole, clear and a finger's size`, async ({ page, app }) => {
      // Its own measurement would change what the controls say as it lands.
      await app.hold("perform_wired");
      await boot(page, app);
      for (const [pill, away] of [["up", async () => {}], ["gone", async () => {
        await put(page, "down"); // with the keys up on its side the pill waits
        await page.getByRole("button", { name: "Stop showing these" }).click();
      }]]) {
        await away();
        for (const [width, height, keys] of places) {
          const here = `${width} × ${height}, the keys ${keys}, the first steps' pill ${pill}`;
          await page.setViewportSize({ width, height });
          await put(page, keys);
          const before = await atRest(page);
          await landOffer(page, app);
          await expect.poll(() => page.evaluate(BOXES), `${here}: an offer up`).toEqual(before);
          await expect.poll(() => page.evaluate(REACHED, use.hasTouch ? 20 : 16), `${here}: pressed from end to end, and over and under it`).toEqual([1, 1, 1, 1, 1]);
          await expect.poll(() => page.evaluate(SEEN), `${here}: px of a face over the switch`).toBeGreaterThanOrEqual(24);
          const box = await blendOf(page).boundingBox();
          expect(box.x, here).toBeGreaterThanOrEqual(0);
          expect(box.x + box.width, here).toBeLessThanOrEqual(width);
          // What of it the thumb can travel.
          expect(box.width - 6 - (await saysOf(page).boundingBox()).width * 2, `${here}: between the two words`).toBeGreaterThan(20);
          await page.locator("[data-pad=pass]").dispatchEvent("pointerdown");
          await expect(blendOf(page)).toBeHidden();
          await expect.poll(() => page.evaluate(BOXES), `${here}: it has gone`).toEqual(before);
        }
      }
    });
  });
}

// Opened from its Home Screen a phone has no browser round the page. (402 × 815
// with the pill up and KEEP and BACK on the name's line is not held: the well is
// then at its least, 60 px, until the pill goes; #806 moves both.)
const HOME = [[430, 873], [440, 897], [402, 815], [393, 793]];
const PILL_AND_TURNED = [[430, 873], [440, 897], [393, 793]];

test.describe("a tall phone, opened from its Home Screen", () => {
  test.use(TOUCH);

  test("with the keys up its switch stands on neither face, a control turned or not", async ({ page, app, browserName }) => {
    // eslint-disable-next-line playwright/no-skipped-test -- the room under a phone's home bar is Chromium's safe-area override (CDP), and no other browser has one
    test.skip(browserName !== "chromium", "the room under a phone's home bar is Chromium's safe-area override (CDP)");
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top: 0, left: 0, right: 0, bottom: 34 } });
    await boot(page, app);
    await landOffer(page, app);
    await page.setViewportSize({ width: 430, height: 873 });
    await setKeys(page, "up");
    const turn = async () => {
      await page.locator(".pf-deck .pf-knob").first().focus();
      await page.keyboard.press("ArrowUp");
      await expect(page.locator(".pf-moved")).toHaveClass(/\bon\b/); // KEEP and BACK
    };
    const pillAway = () => page.getByRole("button", { name: "Stop showing these" }).click();
    for (const [when, act, sizes] of [["the first steps' pill up", async () => {}, HOME], ["and a control turned", turn, PILL_AND_TURNED], ["and the pill gone", pillAway, HOME]]) {
      await act();
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height });
        await atRest(page);
        await expect.poll(() => page.evaluate(SEEN), `${width} × ${height}, ${when}: px of a face over the switch`).toBeGreaterThanOrEqual(24);
        await expect.poll(() => page.evaluate(REACHED, 20), `${width} × ${height}, ${when}: pressed from end to end`).toEqual([1, 1, 1, 1, 1]);
      }
    }
  });

  test("with the keys up the XY pad stays where it is as a finger lands on it", async ({ page, app }) => {
    await boot(page, app);
    await page.setViewportSize({ width: 430, height: 873 });
    await setKeys(page, "up");
    await page.locator(".pf-xy-btn").tap();
    const pad = page.locator(".pf-xy-field"), moved = page.locator(".pf-moved");
    for (const [width, height] of [[430, 873], [402, 815]]) {
      await page.setViewportSize({ width, height });
      await atRest(page);
      await expect(moved).not.toHaveClass(/\bon\b/);
      const box = await pad.boundingBox();
      await page.touchscreen.tap(box.x + box.width * 0.7, box.y + box.height * 0.3);
      await expect(moved, `${width} × ${height}: a touch turns two controls`).toHaveClass(/\bon\b/);
      await atRest(page);
      expect(await pad.boundingBox(), `${width} × ${height}: the pad after the touch`).toEqual(box);
      await page.keyboard.press("Shift+Backspace"); // BACK, for the next size
    }
  });
});
