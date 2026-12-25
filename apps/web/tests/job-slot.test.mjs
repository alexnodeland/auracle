// job-slot.js: the lamp, how much of a job's words the bar shows, and the
// sheet the lamp opens. On a stand-in page (fake-page.mjs) whose every letter
// is as wide as the next; what the real fonts leave room for is
// tests/web/menu_bar_still.spec.js's.
import test from "node:test";
import assert from "node:assert/strict";
import { fakePage } from "./fake-page.mjs";
import { createJobSlot } from "../job-slot.js";

const LETTER = 7;
const LINE = 100; // the level's line, in the bar while the slot leaves it there
const BREEDING = {
  kind: "refine", text: "⚡ breeding 3/10 · about 40 s", short: "⚡ 3/10", icon: "⚡", fill: 0.3, stop: true, ticks: false,
  title: "Keep playing.", stopHere: "Stop ends it.", stopThere: "EVOLVE POOL’s stop ends it.",
};
const REFIT = { kind: "fit", text: "refitting your taste map…", short: "refitting…", title: "Redrawing your taste." };
const wide = (words) => words.length * LETTER;

/** The menu bar with a job slot in it. `room` is what the slot and the
 *  level's line have between them; `job(j)` says another job, or none. */
function bar(t, room = 1000) {
  const page = fakePage(t);
  const at = { room, job: null, stops: 0, draws: 0 };
  const menubar = page.el("", { cls: "menubar", box: { w: 1000, h: 44 } });
  const brand = page.el("", { cls: "brand", in: menubar });
  const put = (id, more) => page.el(id, { in: menubar, ...more });
  put("wm-lamp");
  put("lamp-btn", { cls: "hidden", box: { left: 80, w: 44, h: 44 } });
  const where = put("where");
  const name = page.el("", { cls: "where-n", in: where });
  const line = page.el("", { cls: "where-d", in: where });
  const slot = put("job-slot", { cls: "hidden" });
  for (const id of ["job-fill", "job-text", "job-short"]) page.el(id, { in: slot });
  page.el("job-stop", { cls: "hidden", in: slot });
  put("cmdk-btn", { box: { left: 950, w: 50, h: 44 } });
  const sheet = page.el("job-sheet", { cls: "hidden", box: { w: 300, h: 120 } });
  for (const id of ["job-sheet-words", "job-sheet-says"]) page.el(id, { in: sheet });
  page.el("job-sheet-stop", { cls: "hidden", in: sheet });
  const $ = page.getElementById;
  const named = () => where.classList.contains("named");
  for (const id of ["job-text", "job-short"]) {
    Object.defineProperties($(id), { scrollWidth: { get: () => wide($(id).textContent) }, clientWidth: { get: () => Math.min(wide($(id).textContent), at.room - (named() ? 0 : LINE)) } });
  }
  for (const el of [name, line, where, menubar, brand]) Object.assign(el, { offsetWidth: 0, scrollWidth: 0, clientWidth: 0 });
  Object.assign(menubar, { clientWidth: 1000 });
  Object.assign(brand, { offsetWidth: 100 });
  const part = createJobSlot({ slotJob: () => at.job, stopSlotJob: () => { at.stops++; } });
  return {
    ...part, page, $, at, menubar, brand, slot,
    job(j) { at.job = j; part.renderJobSlot(); },
    /** What the bar shows: the slot's form, whether the level kept its line,
     *  and whether the lamp is a button. */
    shows: () => ({ form: slot.classList.contains("hidden") ? null : slot.dataset.form, line: !named(), lamp: !$("lamp-btn").classList.contains("hidden") }),
  };
}

test("the lamp is lit and says the job's words exactly while a job runs", (t) => {
  const b = bar(t);
  const lamp = () => [b.$("wm-lamp").classList.contains("thinking"), b.$("wm-lamp").title];
  b.renderJobSlot();
  assert.deepEqual(lamp(), [false, ""]);
  b.job(REFIT);
  assert.deepEqual(lamp(), [true, REFIT.text]);
  assert.equal(b.$("job-stop").classList.contains("hidden"), true, "a refit has no Stop");
  b.job(BREEDING);
  assert.deepEqual([...lamp(), b.$("job-text").textContent, b.$("job-fill").style.width], [true, BREEDING.text, BREEDING.text, "30%"]);
  assert.equal(b.$("job-stop").classList.contains("hidden"), false);
  b.job(null);
  assert.deepEqual([...lamp(), b.shows()], [false, "", { form: null, line: true, lamp: false }]);
});

test("a job shows the longest of its words the bar has room for, and they come before the level's line; with ⚡ or nothing the lamp is a button", (t) => {
  const forms = (job) => [1000, wide(job.text) + LINE, wide(job.text) + LINE - 1, wide(job.text) - 1, wide(job.short) - 1, 0].map((room) => {
    const b = bar(t, room);
    b.job(job);
    return Object.values(b.shows());
  });
  assert.deepEqual(forms(BREEDING), [["", true, false], ["", true, false], ["", false, false], ["short", true, false], ["icon", false, true], ["none", true, true]]);
  // A refit has no mark: with no room for its word there is only the lamp.
  assert.deepEqual(forms(REFIT).slice(4), [["none", true, true], ["none", true, true]]);
});

test("the slot's title says what the words cut short, and names the Stop that can be reached", (t) => {
  const b = bar(t);
  b.job(BREEDING);
  assert.equal(b.slot.title, "Keep playing. Stop ends it.");
  const small = bar(t, wide(BREEDING.short) - 1);
  small.job(BREEDING);
  assert.equal(small.slot.title, `${BREEDING.text}\nKeep playing. EVOLVE POOL’s stop ends it.`);
});

test("what a job has taken of the bar it keeps: a shorter estimate brings neither the level's line nor the longer words back", (t) => {
  const b = bar(t, wide(BREEDING.text) + LINE - 1);
  const later = { ...BREEDING, text: "⚡ breeding 9/10 · almost done" };
  b.job(BREEDING);
  assert.equal(b.shows().line, false);
  b.job({ ...later, text: "⚡ 9/10" });
  assert.equal(b.shows().line, false, "there is room for the line again, and it stays gone");
  b.job(REFIT);
  assert.equal(b.shows().line, false, "through the next job too");
  b.job(null);
  assert.equal(b.shows().line, true);
  // The word, kept until another job has the slot or a part of the bar changes size.
  b.at.room = wide(BREEDING.text) - 1;
  b.job(BREEDING);
  assert.equal(b.shows().form, "short");
  b.at.room = 1000;
  b.job(later);
  assert.equal(b.shows().form, "short");
  b.brand.offsetWidth = 60;
  b.page.resized();
  assert.equal(b.shows().form, "");
});

test("a job that ticks is drawn again every second, and one that doesn't is not", (t) => {
  t.mock.timers.enable({ apis: ["setInterval"] });
  const b = bar(t);
  const words = () => b.$("job-text").textContent;
  b.job({ ...BREEDING, ticks: true });
  b.at.job = { ...BREEDING, text: "⚡ breeding 3/10 · about 35 s", ticks: true };
  t.mock.timers.tick(999);
  assert.equal(words(), BREEDING.text);
  t.mock.timers.tick(1);
  assert.equal(words(), "⚡ breeding 3/10 · about 35 s");
  b.job(REFIT);
  b.at.job = BREEDING;
  t.mock.timers.tick(5000);
  assert.equal(words(), REFIT.text, "nothing draws it but a change");
});

/** A bar on a small phone, with a generation running: only ⚡ fits. */
function phone(t) {
  const b = bar(t, 10);
  b.job(BREEDING);
  const press = (detail = 1) => b.$("lamp-btn").onclick({ detail });
  return { ...b, press, focus: () => b.page.activeElement };
}

test("the lamp opens the job's words and its Stop, and closed from inside gives the focus back to the lamp", (t) => {
  const b = phone(t);
  assert.equal(b.$("lamp-btn").attributes["aria-label"], BREEDING.text);
  b.press();
  assert.equal(b.jobSheetOpen(), true);
  assert.equal(b.$("job-sheet-words").textContent, BREEDING.text);
  assert.equal(b.$("job-sheet-says").textContent, "Keep playing. Stop ends it.", "it has the Stop itself");
  assert.equal(b.focus(), b.$("job-sheet"), "a click parks the focus on no button");
  b.setJobSheet(false); // Esc
  assert.equal(b.jobSheetOpen(), false);
  assert.equal(b.focus(), b.$("lamp-btn"));
  b.press(0); // Enter
  assert.equal(b.focus(), b.$("job-sheet-stop"), "from the keyboard, on its Stop");
  b.$("job-sheet-stop").onclick();
  assert.equal(b.at.stops, 1);
});

test("an open sheet follows the job, hands on the focus of a Stop that goes, and closes with the job, or once the slot has room for it", (t) => {
  const b = phone(t);
  b.press(0);
  b.job({ ...BREEDING, text: "⚡ stopping, ending with what’s bred", stop: undefined });
  assert.equal(b.$("job-sheet-words").textContent, "⚡ stopping, ending with what’s bred");
  assert.equal(b.focus(), b.$("job-sheet"), "off the Stop that has gone");
  b.job(null);
  assert.equal(b.jobSheetOpen(), false);
  assert.equal(b.focus(), b.brand, "the lamp's button has gone too");
  b.job(BREEDING);
  b.press();
  b.at.room = 1000;
  b.brand.offsetWidth = 60;
  b.page.resized();
  assert.deepEqual([b.shows().form, b.jobSheetOpen()], ["", false]);
});

test("a press beside the sheet closes it, and the click Safari gives the lamp for that press doesn't open it again", (t) => {
  const b = phone(t);
  const down = (target) => b.page.send("pointerdown", b.page, { target });
  b.press();
  down(b.$("job-sheet-stop"));
  assert.equal(b.jobSheetOpen(), true, "a press in it is its own");
  down(b.menubar);
  assert.equal(b.jobSheetOpen(), false);
  b.press();
  assert.equal(b.jobSheetOpen(), false, "that press's click");
  down(b.$("lamp-btn"));
  b.press();
  assert.equal(b.jobSheetOpen(), true, "a press of its own");
});

test("Tab past the sheet's last stop closes it and goes on from the lamp; the focus moving elsewhere closes it, and moving nowhere doesn't", (t) => {
  const b = phone(t);
  const sheet = b.$("job-sheet");
  const tab = (target, shiftKey = false) => b.page.send("keydown", sheet, { target, key: "Tab", shiftKey }).defaultPrevented;
  b.press();
  tab(sheet);
  assert.equal(b.jobSheetOpen(), true, "on to its Stop");
  assert.equal(tab(b.$("job-sheet-stop")), false, "the browser's own Tab goes on from the lamp");
  assert.deepEqual([b.jobSheetOpen(), b.focus()], [false, b.$("lamp-btn")]);
  b.press();
  assert.equal(tab(sheet, true), true, "Shift+Tab stays on the lamp");
  assert.deepEqual([b.jobSheetOpen(), b.focus()], [false, b.$("lamp-btn")]);
  b.press();
  b.page.send("focusout", sheet, { relatedTarget: null });
  b.page.send("focusout", sheet, { relatedTarget: b.$("lamp-btn") });
  assert.equal(b.jobSheetOpen(), true);
  b.page.send("focusout", sheet, { relatedTarget: b.brand });
  assert.equal(b.jobSheetOpen(), false);
});

test("the sheet stands under the bar from the lamp, inside the window", (t) => {
  const b = phone(t);
  b.press();
  assert.deepEqual([b.$("job-sheet").style.top, b.$("job-sheet").style.left], ["52px", "80px"]);
  b.page.window.innerWidth = 320;
  b.page.window.dispatchEvent(new Event("resize"));
  assert.equal(b.$("job-sheet").style.left, "12px");
});
