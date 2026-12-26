// The page itself never scrolls, and goes back when something has moved it
// (shell.js `holdPage`): an iPhone does as it is turned (#817), and may while
// the page is zoomed or someone types, which are left alone. A window as far
// as that needs one; the real page is home_screen.spec.js's.
import test from "node:test";
import assert from "node:assert/strict";
import { holdPage, sayWhatIsSeen } from "../shell.js";

/** A phone's window, 430 × 873, with less of it `seen`, or a `field` in use. */
function phone({ seen = {}, field = null } = {}) {
  const win = Object.assign(new EventTarget(), {
    scrollX: 0, scrollY: 0,
    document: { activeElement: field, documentElement: { clientWidth: 430, clientHeight: 873 } },
    visualViewport: Object.assign(new EventTarget(), { width: 430, height: 873 }, seen),
    scrollTo(x, y) { [this.scrollX, this.scrollY] = [x, y]; },
    setTimeout: (f) => f(),
  });
  holdPage(win);
  return win;
}
const FIELD = { tagName: "INPUT", closest: () => ({}) };
const moved = (win, on, event) => { win.scrollY = 59; on.dispatchEvent(new Event(event)); return win.scrollY; };

test("a page moved by the clock's height goes back, whichever event says so first", () => {
  for (const event of ["scroll", "resize", "focusout"]) {
    const win = phone();
    assert.equal(moved(win, win, event), 0, event);
  }
  const win = phone();
  assert.equal(moved(win, win.visualViewport, "resize"), 0, "what is seen changes size");
  win.scrollX = 12;
  win.dispatchEvent(new Event("scroll"));
  assert.equal(win.scrollX, 0, "sideways");
});

test("a zoomed page, and one with a keyboard over it, stay where they were moved until the whole page is seen again", () => {
  for (const seen of [{ width: 215, height: 436 }, { height: 540 }]) {
    const win = phone({ seen });
    assert.equal(moved(win, win, "scroll"), 59);
    Object.assign(win.visualViewport, { width: 430, height: 873 });
    win.visualViewport.dispatchEvent(new Event("resize"));
    assert.equal(win.scrollY, 0);
  }
});

test("while someone types the page stays at their field, and goes back when they leave it", () => {
  const win = phone({ field: FIELD });
  assert.equal(moved(win, win, "scroll"), 59);
  win.document.activeElement = null;
  win.dispatchEvent(new Event("focusout"));
  assert.equal(win.scrollY, 0);
  const chose = phone({ field: { ...FIELD, tagName: "SELECT" } });
  assert.equal(moved(chose, chose, "scroll"), 0, "a menu that kept the focus is no field");
});

test("a browser that can't say what is seen still holds its page", () => {
  const win = phone();
  const bare = Object.assign(new EventTarget(), { ...win, visualViewport: undefined });
  bare.scrollTo = win.scrollTo;
  holdPage(bare);
  assert.equal(moved(bare, bare, "scroll"), 0);
});

test("how much a keyboard leaves in sight is said while it is up, and not of a zoomed page", () => {
  const said = {};
  const win = phone();
  win.document.documentElement.style = { setProperty: (k, v) => { said[k] = v; }, removeProperty: (k) => { delete said[k]; } };
  sayWhatIsSeen(win);
  const seen = (now) => {
    Object.assign(win.visualViewport, now);
    win.visualViewport.dispatchEvent(new Event("resize"));
    return said["--seen"];
  };
  assert.equal(seen({ height: 458, scale: 1 }), "458px");
  assert.equal(seen({ height: 873, scale: 1 }), undefined, "the keyboard gone");
  assert.equal(seen({ height: 436, scale: 2 }), undefined, "zoomed");
  sayWhatIsSeen({ ...win, visualViewport: undefined });
});
