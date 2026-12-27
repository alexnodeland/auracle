// row.js: PERFORM's one main button, on a stand-in page (fake-page.mjs) and a
// clock the test moves. What the page and its stylesheet make of it is
// tests/web/perform_row.spec.js's.
import assert from "node:assert/strict";
import { test } from "node:test";
import { HOLD_MS } from "../parts.js";
import { createRow } from "../row.js";
import { fakePage } from "./fake-page.mjs";

/** The row over a stand-in PERFORM: an Offer with a spare ready is answered on
 *  the press itself (perform.js `requestOffer`), and one without grows. */
function rowOn(t, { spares = 0 } = {}) {
  const page = fakePage(t);
  Object.assign(page, { defaultView: page.window, elementFromPoint: () => row.main });
  page.window.setTimeout = () => {};
  page.window.PointerEvent = class extends Event { constructor(type, init) { super(type, init); Object.defineProperty(this, "detail", { value: init.detail }); } };
  const clock = { t: 5000 }, did = [], state = { offer: null };
  let growing = false, moved = false;
  const land = () => { growing = false; state.offer = { n: did.length }; row.paint(); };
  const row = createRow({
    state, now: () => clock.t, growing: () => growing, touch: () => {}, movedFromHome: () => moved,
    requestOffer: () => { did.push("offer"); if (spares-- > 0) return land(); growing = true; row.paint(); },
    take: () => { did.push("take"); state.offer = null; row.paint(); },
    passOffer: () => { did.push("pass"); state.offer = null; row.paint({ byPlayer: true }); },
    keep: () => did.push("keep"), back: () => did.push("back"),
  });
  page.body.append(row.pads);
  row.paint();
  // A finger's whole tap, as a browser sends it.
  let finger = 1;
  const down = () => page.send("pointerdown", row.main, { button: 0, pointerId: ++finger, pointerType: "touch", clientX: 5, clientY: 5 });
  const up = () => page.send("pointerup", page, { target: row.main, pointerId: finger, pointerType: "touch", clientX: 5, clientY: 5 });
  // A key's stroke: the page hears it first, and a button clicks on each one nothing stopped.
  const enter = (repeat) => {
    const seen = page.send("keydown", page, { target: row.main, key: "Enter", repeat });
    if (seen.defaultPrevented) return;
    page.send("keydown", row.main, { key: "Enter", repeat });
    page.send("click", row.main, { detail: 0, isTrusted: true });
  };
  return { row, clock, did, land, down, up, enter, tap: () => { down(); up(); }, says: () => row.main.textContent };
}

test("the main button says what it does now: Offer, Growing…, Take it, and Offer again", (t) => {
  const { row, clock, did, land, tap, says } = rowOn(t);
  assert.deepEqual([says(), row.main.dataset.pad], ["Offer", "offer"]);
  tap();
  assert.deepEqual([says(), row.main.dataset.pad, row.main.getAttribute("aria-disabled")], ["Growing…", "offer", "true"]);
  clock.t += 10 * HOLD_MS;
  tap();
  assert.deepEqual(did, ["offer"], "Growing… is no press");
  land();
  assert.deepEqual([says(), row.main.dataset.pad, row.main.getAttribute("aria-disabled")], ["Take it", "take", null]);
  clock.t += HOLD_MS;
  tap();
  assert.deepEqual([did.join(), says()], ["offer,take", "Offer"]);
});

test("a double tap on Offer with a spare ready takes nothing: the offer landed on the first", (t) => {
  const { clock, did, tap, says } = rowOn(t, { spares: 1 });
  tap();
  assert.equal(says(), "Take it", "it lands on the press itself");
  clock.t += 100;
  tap();
  assert.deepEqual(did, ["offer"], "100 ms after it");
  clock.t += HOLD_MS;
  tap();
  assert.deepEqual(did, ["offer", "take"], "and once it has stood there, a press takes it");
});

test("Enter held on Offer with a spare ready takes nothing, however long", (t) => {
  const { clock, did, enter } = rowOn(t, { spares: 1 });
  enter(false);
  for (let i = 0; i < 40; i++) { clock.t += 33; enter(true); }
  assert.deepEqual(did, ["offer"]);
});

test("a press means what the button said as it began", (t) => {
  const { row, clock, did, land, down, up } = rowOn(t);
  down();
  land(); // Wander's, or the one asked for a moment ago
  up();
  assert.deepEqual(did, [], "Offer, pressed as one landed, neither takes it nor passes on it");
  clock.t += HOLD_MS;
  down();
  land(); // another in its place
  up();
  assert.deepEqual(did, [], "Take it takes the one it was said of");
  assert.equal(row.main.dataset.pad, "take");
});

test("Offer answers right after Pass, and not a second tap on Take it", (t) => {
  const { row, clock, did, land, tap } = rowOn(t);
  land();
  clock.t += HOLD_MS;
  row.pads.querySelectorAll("button").find((b) => b.dataset.pad === "pass").dispatchEvent(new Event("pointerdown"));
  tap();
  assert.deepEqual(did, ["pass", "offer"]);
  land();
  clock.t += HOLD_MS;
  tap();
  clock.t += 100;
  tap();
  assert.deepEqual(did, ["pass", "offer", "take"], "a double tap on Take it asks for no other");
});
