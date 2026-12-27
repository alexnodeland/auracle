// header.js: what the header's slot says of a job and what its Stop stops, the
// lamp, and its two sheets. On a stand-in page (fake-page.mjs) whose every
// letter is as wide as the next; what the real fonts and a real <dialog> make
// of it is tests/web/header.spec.js's.
import test from "node:test";
import assert from "node:assert/strict";
import { fakePage } from "./fake-page.mjs";
import { createHeader, stretch, wordsFor } from "../header.js";

const LETTER = 7;
const BREEDING = { kind: "refine", text: "⚡ breeding 3/10 · about 40 s", short: "⚡ 3/10", icon: "⚡", fill: 0.3, stop: true, ticks: false, title: "Keep playing.", stopSays: "Stop ends it." };
const REFIT = { kind: "fit", text: "refitting your taste map…", short: "refitting…", title: "Redrawing your taste." };
const PAD = { id: 7, name: "Glass Pad", stars: 0, saved: false, no: null };

/** The header, with `room` px between the sound in hand and the first control
 *  after what runs, and a font that gets `letters` of a job's words in a box. */
function header(t, { room = 400, letters = 100 } = {}) {
  const page = fakePage(t), $ = page.getElementById;
  // What a browser gives a page and taps.js asks for.
  Object.assign(page, { defaultView: page.window, elementFromPoint: () => null });
  const at = { letters, job: null, hand: { ...PAD }, film: null, model: false, rows: [], did: [] };
  page.el("toasts");
  const line = page.el("header");
  page.el("wm-lamp", { cls: "lamp", in: line });
  const hand = page.el("inhand", { in: line, box: { left: 0, top: 10, w: 230, h: 36 } });
  page.el("inhand-play", { in: hand, box: { left: 0, top: 11, w: 34, h: 34 } });
  const slot = page.el("job-slot", { cls: "hidden", in: line });
  const sound = page.el("sound-btn", { in: line });
  page.el("", { cls: "lamp", in: sound });
  for (const id of ["job-text", "job-short"]) {
    const el = page.el(id, { in: slot });
    Object.defineProperties(el, { scrollWidth: { get: () => el.textContent.length * LETTER }, clientWidth: { get: () => Math.min(el.textContent.length, at.letters) * LETTER } });
  }
  page.el("job-stop", { cls: "hidden", in: slot });
  page.el("cmdk-btn", { in: line });
  page.el("more-btn", { in: line, box: { left: 230 + 8 + room + 8, top: 10, w: 36, h: 36 } });
  const soundSheet = page.el("sound-sheet"), moreSheet = page.el("more-sheet");
  for (const id of ["sound-name", "sound-job", "sound-job-words", "sound-job-says", "sound-stars", "sound-save", "sound-save-w"]) page.el(id, { in: soundSheet });
  for (let n = 1; n <= 5; n++) page.el("", { tag: "button", in: $("sound-stars") }).dataset.stars = String(n);
  for (const id of ["more-name", "more-line", "more-find", "more-rows", "more-model", "more-model-on", "film-row", "film-row-w", "film-row-len"]) page.el(id, { in: moreSheet });
  const part = createHeader({
    slotJob: () => at.job,
    stopSlotJob: () => at.did.push(`stop ${at.job.kind}`),
    hand: () => at.hand,
    rate: (n, id) => at.did.push(`rate ${id} ${n}`),
    save: (on, id) => at.did.push(`save ${id} ${on}`),
    say: (words) => at.did.push(words),
    place: () => ["Evolve", "two sounds, one question"],
    film: () => at.film,
    rows: () => at.rows,
    find: (how) => at.did.push(`find ${how.pointer}`),
    modelView: () => at.model,
    setModelView: (on) => { at.model = on; },
  });
  const press = (el, detail = 1) => page.send("click", el, { detail });
  const key = (el, k, more) => page.send("keydown", el, { key: k, ...more }).defaultPrevented;
  return {
    ...part, page, $, at, press, key, slot,
    stars: () => $("sound-stars").children,
    job(j) { at.job = j; part.renderJobSlot(); },
    shows: () => (slot.classList.contains("hidden") ? null : slot.dataset.form),
  };
}

test("both lamps are lit and say the job's words exactly while a job runs", (t) => {
  const h = header(t), lamps = () => h.page.querySelectorAll(".lamp").map((l) => [l.classList.contains("thinking"), l.title]);
  h.renderJobSlot();
  assert.deepEqual(lamps(), [[false, ""], [false, ""]]);
  h.job(REFIT);
  assert.deepEqual(lamps(), Array(2).fill([true, REFIT.text]));
  assert.ok(h.$("job-stop").classList.contains("hidden"), "a refit has no Stop");
  h.job(BREEDING);
  assert.deepEqual([h.$("job-text").textContent, h.slot.style["--done"], h.$("job-stop").classList.contains("hidden")], [BREEDING.text, "30%", false]);
  assert.equal(h.$("job-stop").attributes["aria-label"], `Stop: ${BREEDING.text}`);
  assert.equal(h.slot.title, `${BREEDING.text}\nKeep playing. Stop ends it.`);
  h.job(null);
  assert.deepEqual([lamps(), h.shows()], [[[false, ""], [false, ""]], null]);
});

test("the room between the sound and the next control chooses a job's words, all, a word or its mark, whatever they are", () => {
  assert.deepEqual([600, 300, 299, 160, 159, 0].map(wordsFor), ["", "", "short", "short", "icon", "icon"]);
});

test("a toast finds the line's end and height on the row ▶ is on, where the switch has a row of its own", (t) => {
  const page = fakePage(t, { tokens: { "--stands": "second" } });
  page.el("toasts");
  const line = page.el("header", { box: { w: 320, h: 92 } });
  // 320 px wide, at rest: the switch wraps, and begins left of ▶'s end.
  const hand = page.el("inhand", { in: line, box: { left: 12, top: 6, w: 252, h: 36 } });
  page.el("inhand-play", { in: hand, box: { left: 13, top: 7, w: 34, h: 34 } });
  page.el("job-slot", { cls: "hidden", in: line });
  const depth = page.el("depth", { in: line, box: { left: 12, top: 50, w: 296, h: 36 } });
  page.el("more-btn", { in: line, box: { left: 272, top: 6, w: 36, h: 36 } });
  const at = () => { const { from, next, end, height, second, under } = stretch(); return { from, next, end, height, second, under }; };
  assert.deepEqual(at(), { from: 48, next: 272, end: 308, height: 48, second: true, under: false });
  // On one row the switch is what comes next, and the line is as tall as it is.
  Object.assign(line.box, { w: 375, h: 52 });
  for (const e of [hand, page.getElementById("inhand-play"), page.getElementById("more-btn")]) e.box.top += 2;
  Object.assign(depth.box, { left: 180, top: 8, w: 136 });
  assert.deepEqual([at().next, at().height], [180, 52]);
});

test("words the slot has no room for give way to shorter ones, never cut, and ⚡ alone is drawn, not typed; a job with no mark says nothing where only a mark fits", (t) => {
  const says = (job, more) => { const h = header(t, more); h.job(job); return [h.shows(), h.$("job-short").textContent]; };
  assert.deepEqual(says(BREEDING), ["", ""]);
  assert.deepEqual(says(BREEDING, { room: 299 }), ["short", "⚡ 3/10"]);
  assert.deepEqual(says(BREEDING, { room: 78 }), ["icon", ""]);
  assert.deepEqual(says(BREEDING, { letters: 10 }), ["short", "⚡ 3/10"], "a wide line with a font too wide for all of it");
  assert.deepEqual(says(REFIT, { room: 78 }), ["none", ""]);
});

test("a job's words stay short once they had to be, until the next job or the window changes", (t) => {
  const h = header(t, { letters: 20 });
  h.job(BREEDING);
  assert.equal(h.shows(), "short");
  h.job({ ...BREEDING, text: "⚡ breeding 9/10" });
  assert.equal(h.shows(), "short");
  h.page.window.dispatchEvent(new Event("resize"));
  assert.equal(h.shows(), "");
  h.job(REFIT);
  assert.equal(h.shows(), "short", "24 letters");
  h.job({ ...REFIT, kind: "views", text: "mapping…" });
  assert.equal(h.shows(), "", "another job begins again");
});

test("the slot is drawn only when what it says changes, and one that ticks says it again each second", (t) => {
  t.mock.timers.enable({ apis: ["setInterval"] });
  const h = header(t), drawn = [];
  Object.defineProperty(h.$("job-text"), "textContent", { get: () => drawn.at(-1) ?? "", set: (v) => drawn.push(v) });
  h.job(BREEDING);
  for (let i = 0; i < 50; i++) h.renderJobSlot();
  h.job({ ...BREEDING, fill: 0.301 });
  assert.equal(drawn.length, 1, "fifty engine messages, one drawing");
  h.job({ ...BREEDING, ticks: true });
  h.at.job = { ...BREEDING, ticks: true, text: "⚡ breeding 3/10 · about 35 s" };
  t.mock.timers.tick(999);
  assert.equal(drawn.length, 1);
  t.mock.timers.tick(1);
  assert.equal(drawn.at(-1), "⚡ breeding 3/10 · about 35 s");
  h.job(REFIT);
  h.at.job = BREEDING;
  t.mock.timers.tick(5000);
  assert.equal(drawn.at(-1), REFIT.text, "no clock for a job without an estimate");
});

test("Stop stops the job it was there for: not one that began a moment ago, nor the next one", (t) => {
  let now = 1000;
  t.mock.method(performance, "now", () => now);
  const h = header(t), stop = h.$("job-stop");
  h.job(BREEDING);
  h.press(stop, 0);
  assert.deepEqual(h.at.did, [], "it came up under the press");
  now += 400;
  h.press(stop, 0);
  assert.deepEqual(h.at.did, ["stop refine"]);
  h.at.job = { ...BREEDING, kind: "refine_from" }; // not drawn yet
  h.press(stop, 0);
  assert.deepEqual(h.at.did, ["stop refine"], "it still said the generation's");
});

test("a Stop that goes with its job hands the keyboard on to the sound beside it", (t) => {
  const h = header(t);
  h.job(BREEDING);
  h.$("job-stop").focus();
  h.job({ ...BREEDING, stop: false, text: "⚡ stopping…" });
  assert.equal(h.page.activeElement, h.$("sound-btn"));
});

test("the sound's sheet shows its stars and Save, and sends both to the sound in hand", (t) => {
  const h = header(t);
  h.press(h.$("sound-btn"));
  const lit = () => h.stars().map((b) => (b.classList.contains("lit") ? "★" : "☆")).join("");
  assert.deepEqual([h.$("sound-name").textContent, lit(), h.$("sound-save-w").textContent, h.$("sound-job").hidden], ["Glass Pad", "☆☆☆☆☆", "Save", true]);
  h.press(h.stars()[3]);
  h.press(h.$("sound-save"));
  h.at.hand = { ...PAD, stars: 4, saved: true };
  h.paintSheets();
  assert.deepEqual([lit(), h.stars().map((b) => b.attributes["aria-pressed"]).indexOf("true"), h.$("sound-save-w").textContent], ["★★★★☆", 3, "Saved"]);
  h.press(h.$("sound-save"));
  // Its keys are 1 to 5 and M, this sound's; what else is typed goes on.
  const sheet = h.$("sound-sheet");
  assert.deepEqual([h.key(sheet, "2"), h.key(sheet, "m"), h.key(sheet, "a"), h.key(sheet, "3", { metaKey: true })], [true, true, false, false]);
  assert.deepEqual(h.at.did, ["rate 7 4", "save 7 true", "save 7 false", "rate 7 2", "save 7 false"]);
  h.job(BREEDING);
  assert.deepEqual([h.$("sound-job").hidden, h.$("sound-job-words").textContent, h.$("sound-job-says").textContent], [false, BREEDING.text, "Keep playing. Stop ends it."]);
});

test("with no sound to rate, the stars and Save stay and say why", (t) => {
  const h = header(t);
  h.at.hand = { id: null, name: "no sound", stars: 0, saved: false, no: { rate: "Nothing to rate.", save: "Nothing to save." } };
  h.press(h.$("sound-btn"));
  assert.deepEqual([h.stars()[0].attributes["aria-disabled"], h.$("sound-save").dataset.why], ["true", "Nothing to save."]);
  h.press(h.stars()[0]);
  h.press(h.$("sound-save"));
  assert.deepEqual(h.at.did, ["Nothing to rate.", "Nothing to save."]);
});

test("… says where you are, and its rows open Find, keep the model view up, and link the level's film where there is one", (t) => {
  const h = header(t);
  h.press(h.$("more-btn"));
  assert.deepEqual([h.$("more-name").textContent, h.$("more-line").textContent, h.$("film-row").classList.contains("hidden")], ["Evolve", "two sounds, one question", true]);
  h.press(h.$("more-find"));
  h.press(h.$("more-btn"));
  h.press(h.$("more-model"));
  assert.deepEqual([h.at.did, h.at.model, h.$("more-sheet").open], [["find true"], true, false]);
  h.at.film = { label: "Watch EVOLVE in depth", length: "4:40", href: "https://example.org/f" };
  h.press(h.$("more-btn"));
  assert.deepEqual([h.$("more-model").attributes["aria-pressed"], h.$("film-row").href, h.$("film-row-len").textContent], ["true", "https://example.org/f", "4:40"]);
});

test("…'s own rows are the place's commands, each with its key, and one puts the sheet away before it acts", async (t) => {
  const h = header(t), rows = () => h.$("more-rows").children, more = h.$("more-btn");
  const run = (name) => () => h.at.did.push([name, h.$("more-sheet").open, h.page.activeElement === more]);
  h.at.rows = [{ name: "Share", run: run("share") }, { name: "Stage mode", key: "⇧F", run: run("stage") }];
  for (const [detail, back] of [[1, false], [0, true]]) {
    more.focus();
    h.press(more, detail);
    assert.deepEqual(rows().map((r) => [r.tag, r.type, r.textContent.trim(), r.querySelector("kbd")?.textContent]), [["button", "button", "Share", undefined], ["button", "button", "Stage mode", "⇧F"]]);
    const up = rows()[1];
    h.at.rows = [];
    h.paintSheets();
    assert.equal(rows()[1], up, "not made again while the sheet is up");
    h.press(up, detail);
    assert.deepEqual(h.at.did.pop(), ["stage", false, back], "by a key … has the keyboard as the row acts, by a press nothing");
    await null;
    h.at.rows = [{ name: "Share", run: run("share") }, { name: "Stage mode", key: "⇧F", run: run("stage") }];
  }
  h.at.rows = [];
  h.press(more);
  assert.deepEqual(rows(), []);
});

test("a sheet opened by a press leaves the keyboard on no button, one opened by a key gives it back, and Esc is the sheet's own", async (t) => {
  const h = header(t), button = h.$("sound-btn"), sheet = h.$("sound-sheet");
  let past = 0;
  h.page.addEventListener("keydown", () => past++);
  for (const [detail, has] of [[1, h.page.body], [0, button]]) {
    h.page.activeElement = h.page.body;
    h.press(button, detail);
    assert.equal(h.key(sheet, "Escape"), true);
    await null;
    assert.deepEqual([sheet.open, h.page.activeElement === has], [false, true]);
  }
  assert.equal(past, 0);
});

test("what Find opened gives the keyboard back to Find, or to … where the line has no Find", (t) => {
  const h = header(t);
  assert.equal(h.home(), h.$("cmdk-btn"));
  h.$("cmdk-btn").classList.add("hidden");
  assert.equal(h.home(), h.$("more-btn"));
});
