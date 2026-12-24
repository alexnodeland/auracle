// parts.js's rules: when a press counts, and what it means (RFC-012's fifth
// rule), where an arrow goes, and where a sheet stands.
import assert from "node:assert/strict";
import { test } from "node:test";
import { HOLD_MS, arrow, besideButton, canGlass, createSlot, refuse } from "../parts.js";

const OFFER = { id: "offer" }, TAKE = { id: "take" }, STOP = { id: "stop", stops: true };

/** A slot on a clock the test moves. */
function slotAt(t = 0) {
  const clock = { t };
  return { clock, slot: createSlot({ now: () => clock.t }) };
}

test("a press means what the button said when the press began", () => {
  const { slot } = slotAt();
  slot.show(OFFER);
  assert.equal(slot.down(), "ok");
  slot.show(TAKE);
  assert.equal(slot.up(), OFFER);
  assert.equal(slot.up(), null, "one press, one act");
});

test("a button that changed by itself takes no new press until the hold is over", () => {
  const { slot, clock } = slotAt();
  slot.show(OFFER);
  clock.t = 1000;
  slot.show(TAKE);
  clock.t = 1000 + HOLD_MS - 1;
  assert.equal(slot.down(), "held");
  assert.equal(slot.up(), null);
  clock.t = 1000 + HOLD_MS;
  assert.equal(slot.down(), "ok");
  assert.equal(slot.up(), TAKE);
});

test("the first action, a change the player made, and the same action again have no hold", () => {
  const { slot, clock } = slotAt(50);
  slot.show(OFFER);
  assert.equal(slot.down(), "ok", "the first");
  slot.show(TAKE, { byPlayer: true });
  assert.equal(slot.down(), "ok", "the player's");
  clock.t = 5000;
  slot.show({ id: "take", words: "Take Soft Bell 2" });
  assert.equal(slot.down(), "ok", "the same action, said again");
});

test("a Stop is held even when the player's press brought it", () => {
  const { slot } = slotAt();
  slot.show(OFFER);
  slot.show(STOP, { byPlayer: true });
  assert.equal(slot.down(), "held");
});

test("an empty slot, and a press the browser took away, mean nothing", () => {
  const { slot } = slotAt();
  assert.equal(slot.down(), "none");
  slot.show(OFFER);
  slot.down();
  slot.cancel();
  assert.equal(slot.up(), null);
});

test("arrows walk a list round, and Home and End go to its ends", () => {
  assert.deepEqual(["ArrowUp", "ArrowDown", "Home", "End", "a"].map((k) => arrow(k, 0, 3)), [2, 1, 0, 2, null]);
  assert.equal(arrow("ArrowDown", 2, 3), 0);
  assert.deepEqual(["ArrowLeft", "ArrowRight", "ArrowDown"].map((k) => arrow(k, 1, 3, { across: true })), [0, 2, null]);
});

test("a sheet stands beside its button and inside the page", () => {
  const page = { w: 1000, h: 700 }, sheet = { w: 380, h: 300 };
  assert.deepEqual(besideButton({ left: 20, top: 10, width: 36, height: 36 }, sheet, page), { x: 20, y: 54 }, "from the left, under it");
  assert.deepEqual(besideButton({ left: 950, top: 10, width: 36, height: 36 }, sheet, page), { x: 606, y: 54 }, "from the right, its edge to the button's");
  assert.deepEqual(besideButton({ left: 480, top: 640, width: 36, height: 36 }, sheet, page), { x: 480, y: 332 }, "above it when there's no room below");
  assert.deepEqual(besideButton({ left: 995, top: 350, width: 36, height: 36 }, { w: 380, h: 690 }, page), { x: 612, y: 8 }, "never off the page");
});

test("what is refused stays a button, says why, and comes back whole", () => {
  const attrs = new Map();
  const b = { dataset: {}, setAttribute: (k, v) => attrs.set(k, v), removeAttribute: (k) => attrs.delete(k) };
  refuse(b, "Nothing to breed toward yet. Make a few picks first, then evolve.");
  assert.equal(attrs.get("aria-disabled"), "true");
  assert.equal(attrs.get("aria-description"), "Nothing to breed toward yet. Make a few picks first, then evolve.");
  assert.equal(b.dataset.why, "Nothing to breed toward yet. Make a few picks first, then evolve.");
  refuse(b, null);
  assert.equal(attrs.size, 0);
  assert.deepEqual(b.dataset, {});
});

test("glass is offered only where the browser can draw it", () => {
  assert.equal(canGlass({ supports: () => true }), true);
  assert.equal(canGlass({ supports: () => false }), false);
  assert.equal(canGlass(undefined), false);
});
