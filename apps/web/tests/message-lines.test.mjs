// Every message the app can say fits two lines on a 375 px phone (#786).
//
// A message stands at the top of the screen in the place of the sound's name
// (#781), and three lines or more cover the top of the level for their
// seconds. Measuring a line needs a browser, so this counts them from the
// width of the words: each character's advance in the toast's own font, run
// through a greedy wrap in the width the toast gives its words. The numbers
// below were measured once in Chromium at 375 x 547 (the widest place the
// header's line gives a toast on a phone upright: toast-view.js `placesOn`,
// which takes a narrower one first when its words fit two lines there), and
// the guess was held to the page on 239 messages (every one this file reads at
// the time, with and without a button): it never said two lines or fewer where
// the page took three, and said three twice where the page took two. The
// approved wordings of #786 sit within 2% of the limit, so there is no margin
// on top: kerning only makes the page's words narrower than the sum of their
// characters.
//
// What a message's words are comes from where they are written:
//
// - `note(`, `host.note(`, `noteOnLanding(` and a `text:` in main.js, patch.js,
//   perform.js, audio-in.js, takes.js, booth.js and midi.js: the first
//   argument, read from the source (a string, a template, a `+`, a `?:`: each
//   branch is a message of its own, and a `${}` is a name of `NAME`'s width, or
//   the longest string in it).
// - words.js: the sentences it builds and the tables it holds, run with
//   examples (`EXAMPLES`).
//
// What it does not cover: a message whose words come from a variable, a call
// or the engine (an engine's own error text, `engine_error`; the words of
// `walkSaid`, a refusal `t.reason` handed from rules in main.js); a name longer
// than `NAME` (a sound's name is the player's); the line while a generation
// runs, when Stop takes a line's room (a message is held to two lines when
// nothing runs); a width below 375 px. A message over two lines stays only in
// `LONG`, with its reason, and a reason that goes away fails the test.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as W from "../words.js";

const HERE = dirname(fileURLToPath(import.meta.url));

// Advance widths, px, in `14px Jost` (the toast's font, 17px line), measured
// with canvas `measureText` one character at a time. A character not here (an
// emoji, a symbol) counts `WIDE`.
const ADVANCE = {" ":4.2,"!":4.2,"\"":6.5,"#":8.5,"$":8.1,"%":10.5,"&":9.4,"'":4.0,"(":4.3,")":4.3,"*":8.3,"+":8.6,",":4.3,"-":2.9,".":4.2,"/":7.2,"0":8.4,"1":6.3,"2":8.0,"3":7.6,"4":8.2,"5":7.9,"6":8.1,"7":7.3,"8":7.6,"9":8.1,":":4.2,";":4.6,"<":9.0,"=":8.6,">":9.0,"?":7.8,"@":10.8,"A":9.2,"B":7.8,"C":9.6,"D":9.5,"E":7.7,"F":7,"G":10.8,"H":10.0,"I":3.4,"J":3.4,"K":7.9,"L":6.3,"M":11.3,"N":10.8,"O":11.1,"P":7.7,"Q":11.1,"R":7.8,"S":7.7,"T":6.5,"U":8.8,"V":9.2,"W":13.9,"X":7.8,"Y":7.9,"Z":7.6,"[":4.2,"\\":7.2,"]":4.2,"^":7.1,"_":7,"`":5.2,"a":6.7,"b":8.0,"c":6.7,"d":8.0,"e":7.2,"f":4.0,"g":8.0,"h":7.3,"i":3.6,"j":3.5,"k":6.2,"l":3.2,"m":10.9,"n":7.3,"o":7.6,"p":8.0,"q":8.0,"r":4.8,"s":5.6,"t":3.4,"u":7.3,"v":6.2,"w":9.5,"x":5.9,"y":6.2,"z":6.4,"{":4.4,"|":3.8,"}":4.4,"~":8.0,"·":4.2,"×":8.3,"σ":8.9,"–":10.4,"—":12.5,"’":3.8,"…":12.6,"‹":4.9,"›":4.9,"→":12.5,"↵":14,"⇧":13.6,"−":8.3,"⌘":12.7,"⌥":13.5,"▸":6.5,"○":12.8,"★":14.1,"⚡":18};
const WIDE = 14;
// The width of a toast's words at 375 px (`.toast-msg`), measured with a text
// long enough to fill it, and what a button takes of the first two lines (the
// float `.toast-msg::before` leaves for it is a little over a line high).
const BOX = 237;
const BUTTON = 78;
// What stands in for a name the player or a file gives: a sound's, and a
// module's (the shorter: its kind's).
const SOUND = "Glass Pad";
const MODULE = "Filter";
const NAME = SOUND;

const px = (s) => [...s].reduce((n, c) => n + (ADVANCE[c] ?? WIDE), 0);

/** How many lines `text` takes at 375 px: greedy, a word at a time. */
export function linesOf(text, { button = false } = {}) {
  const roomOn = (line) => (button && line <= 2 ? BOX - BUTTON : BOX);
  let lines = 1;
  let used = 0;
  for (const word of text.split(" ")) {
    const need = px(word) + (used > 0 ? ADVANCE[" "] : 0);
    if (used > 0 && used + need > roomOn(lines)) {
      lines += 1;
      used = px(word);
    } else used += need;
  }
  return lines;
}

// ---- reading a message's words from the source ----

const QUOTES = new Set(['"', "'"]);

/** The index of the bracket closing the one at `i`, skipping strings. */
function closing(src, i) {
  const open = src[i];
  const close = { "(": ")", "{": "}", "[": "]" }[open];
  let depth = 0;
  for (let j = i; j < src.length; j++) {
    const c = src[j];
    if (QUOTES.has(c)) j = endOfString(src, j);
    else if (c === "`") j = endOfTemplate(src, j);
    else if (c === "/") j = endOfComment(src, j);
    else if (c === open) depth += 1;
    else if (c === close && --depth === 0) return j;
  }
  throw new Error(`no ${close} for the ${open} at ${i}`);
}
/** The end of the comment that starts at `i`, or `i` if none does. */
function endOfComment(src, i) {
  if (src[i] !== "/") return i;
  if (src[i + 1] === "/") return src.indexOf("\n", i);
  if (src[i + 1] === "*") return src.indexOf("*/", i + 2) + 1;
  return i;
}
function endOfString(src, i) {
  for (let j = i + 1; j < src.length; j++) {
    if (src[j] === "\\") j += 1;
    else if (src[j] === src[i]) return j;
  }
  throw new Error(`a string at ${i} does not end`);
}
function endOfTemplate(src, i) {
  for (let j = i + 1; j < src.length; j++) {
    if (src[j] === "\\") j += 1;
    else if (src[j] === "$" && src[j + 1] === "{") j = closing(src, j + 1);
    else if (src[j] === "`") return j;
  }
  throw new Error(`a template at ${i} does not end`);
}

const unescape = (s) => s.replace(/\\(.)/g, (_, c) => (c === "n" ? " " : c));

/** What stands for an expression with no words in it: what a replaced sound
 *  adds, a number when it reads as a count, else a name. */
const standIn = (expr) => {
  if (/replacedClause\(/.test(expr)) return " It replaced 3 sounds.";
  if (/madeRoom\(/.test(expr)) return " It replaced Soft Wash and Tin Bell.";
  if (/\[\d\]|\.length|\bn\b|\.n\b|count|Budget|BM_MAX|\bgen|restored|\.held|placed|\.size|Math\.|seconds|slot|lost|dropped|size|subtree/i.test(expr)) return "3";
  return /nameOf|nameOrKnown|firstName|seedName|keptName|\br\.name|preset/i.test(expr) ? SOUND : MODULE;
};

/** A template's words: its text, with each `${}` the longest string inside it
 *  (a `? " more" : ""`), or `NAME`. */
function templateText(src, i) {
  const end = endOfTemplate(src, i);
  let out = "";
  for (let j = i + 1; j < end; j++) {
    if (src[j] === "\\") { out += src[j + 1] === "n" ? " " : src[j + 1]; j += 1; }
    else if (src[j] === "$" && src[j + 1] === "{") {
      const to = closing(src, j + 1);
      const inner = alternatives(src, j + 2, to).filter((a) => a.words);
      out += inner.length ? inner.map((a) => a.text).sort((a, b) => b.length - a.length)[0] : standIn(src.slice(j + 2, to));
      j = to;
    } else out += src[j];
  }
  return out;
}

/** The messages an expression at `src[from, to)` can be: each branch of a
 *  `? :`, `&&` or `||` is one, its strings, templates and calls joined by `+`.
 *  A call (`capital(x)`) is a `NAME`, but for `platformKeys(` which hands its
 *  words through. `words` is whether any literal text is in it. */
function alternatives(src, from, to) {
  const alts = [];
  let cur = { text: "", words: false };
  const done = () => { alts.push(cur); cur = { text: "", words: false }; };
  for (let i = from; i < to; i++) {
    const c = src[i];
    if (c === "/") i = endOfComment(src, i);
    else if (QUOTES.has(c)) { const e = endOfString(src, i); cur.text += unescape(src.slice(i + 1, e)); cur.words = true; i = e; }
    else if (c === "`") { cur.text += templateText(src, i); cur.words = true; i = endOfTemplate(src, i); }
    else if (c === "(" || c === "[" || c === "{") {
      const e = closing(src, i);
      const callee = /([\w.]*)\s*$/.exec(src.slice(Math.max(from, i - 40), i))[1];
      if (c === "(" && callee === "platformKeys") { const inner = alternatives(src, i + 1, e).filter((a) => a.words).sort((a, b) => b.text.length - a.text.length)[0]; if (inner) { cur.text += inner.text; cur.words = true; } }
      else if (c === "(" && callee === "") { const inner = alternatives(src, i + 1, e).filter((a) => a.words).sort((a, b) => b.text.length - a.text.length)[0]; if (inner) { cur.text += inner.text; cur.words = true; } }
      else if (c === "(") { /* a call: its callee was read as a name */ }
      i = e;
    } else if (c === "?" || (c === ":" && src[i + 1] !== ":") || (c === "&" && src[i + 1] === "&") || (c === "|" && src[i + 1] === "|")) {
      if (src[i + 1] === c) i += 1;
      if (c === "?" && src[i + 1] === ".") continue; // `a?.b`
      done();
    } else if (/[\w$]/.test(c)) {
      let j = i;
      while (j < to && /[\w$.]/.test(src[j])) j += 1;
      if (src[j] === "(") cur.text += standIn(src.slice(i, closing(src, j) + 1)); // a call
      else if (cur.words || /^\s*\+/.test(src.slice(j, to))) cur.text += standIn(src.slice(i, j));
      i = j - 1;
    }
  }
  done();
  return alts;
}

/** The end of the argument or property that starts at `from`: the first
 *  top-level `,` `)` `}` `;`. */
function endOfArgument(src, from) {
  for (let i = from; i < src.length; i++) {
    const c = src[i];
    if (c === "/") i = endOfComment(src, i);
    else if (QUOTES.has(c)) i = endOfString(src, i);
    else if (c === "`") i = endOfTemplate(src, i);
    else if (c === "(" || c === "[" || c === "{") i = closing(src, i);
    else if (c === "," || c === ")" || c === "}" || c === ";") return i;
  }
  throw new Error("an argument does not end");
}

const CALL = /(?<![\w$.])(?:host\.)?(?:note|noteOnLanding)\(|\btext:\s*(?=[`"'\w])/g;
const SOURCES = ["main.js", "patch.js", "perform.js", "audio-in.js", "takes.js", "booth.js", "midi.js"];

/** Every message written as the first argument of a note call, or a `text:`,
 *  with whether a button comes with it: `{ file, text, button }`. */
export function writtenMessages() {
  const found = [];
  for (const file of SOURCES) {
    const src = readFileSync(join(HERE, "..", file), "utf8");
    for (const m of src.matchAll(CALL)) {
      // A `text:` is a toast's only in the call that sends an edit.
      if (m[0].startsWith("text") && !/(?:sendStruct|queueStruct|noteOnLanding)\(/.test(src.slice(Math.max(0, m.index - 500), m.index))) continue;
      const from = m.index + m[0].length;
      const to = endOfArgument(src, from);
      // A button comes with it where the options give an `undo`.
      const options = m[0].startsWith("text") ? src.slice(to, to + 400) : src.slice(to, closing(src, from - 1));
      const button = /undoLabel|\bundo\b(?!-)|whatHappened|\bopts: (?:undo|\{ undo)/.test(options);
      for (const a of alternatives(src, from, to)) {
        if (a.words && a.text.split(" ").length >= 4) found.push({ file, text: a.text.trim(), button });
      }
    }
  }
  return found;
}

// ---- the sentences words.js builds ----

const EXAMPLES = () => {
  const out = [];
  const say = (...texts) => texts.forEach((text) => out.push({ file: "words.js", text, button: false }));
  // A generation's message carries WHAT HAPPENED? (a button narrows its first two lines).
  const sayWithButton = (...texts) => texts.forEach((text) => out.push({ file: "words.js", text, button: true }));
  say(...Object.values(W.INPUT_SAID), ...Object.values(W.TAKE_SAID), ...Object.values(W.TAKE_ERRORS), ...Object.values(W.TAKE_INPUT));
  say(W.inputGone("MacBook Air Microphone"), W.inputGone(null), W.clipCapturing("MacBook Air Microphone", 6), W.clipArmed("MacBook Air Microphone", 6), W.clipArmed(null, 6));
  sayWithButton(W.generationLanded(3, 10, 10, { away: true }), W.generationLanded(3, 3, 0, { away: true }), W.generationLanded(3, null, 10, { away: true }));
  for (const stopped of [false, true]) {
    sayWithButton(W.generationLanded(3, 4, 4, { stopped }), W.generationLanded(3, 4, 0, { stopped }), W.generationLanded(3, 1, 1, { stopped }), W.generationLanded(12, 10, 10, { stopped }), W.generationNoneRated(12, 4, { stopped, replaced: 10 }), W.emptyGeneration(12, ["no_move"], { stopped, replaced: 10 }));
    say(W.generationNoneRated(3, 4, { stopped }), W.generationNoneRated(3, 1, { stopped }));
    for (const reasons of [[], ["no_move"], ["duplicate"], ["not_admitted"], ["outside_support"], ["no_move", "duplicate", "not_admitted", "outside_support"], ["mystery"], Array(4).fill("not_admitted")]) {
      for (const replaced of [0, 2]) (replaced ? sayWithButton : say)(W.emptyGeneration(3, reasons, { stopped, replaced }));
    }
  }
  // The sentences with the widest numbers they can carry: a two-digit
  // generation, counts up to ten, every outcome and every clause.
  for (const stopped of [false, true]) {
    for (const replaced of [0, 10]) {
      for (const reasons of [Array(10).fill("no_move"), Array(10).fill("not_admitted"), Array(10).fill("duplicate"), Array(10).fill("outside_support"), [...Array(3).fill("not_admitted"), ...Array(3).fill("duplicate"), ...Array(2).fill("no_move"), ...Array(2).fill("outside_support")]]) {
        (replaced ? sayWithButton : say)(W.emptyGeneration(12, reasons, { stopped, replaced }));
      }
    }
    say(W.generationNoneRated(12, 10, { stopped }));
  }
  // KEEP AS NEW after a blind comparison, with one, two and three sounds replaced.
  for (const outcome of ["heard_edited", "heard_original", "self_edited", null]) {
    for (const edit of ["A", "B", null]) {
      for (const clause of [W.replacedClause(["Soft Wash"]), W.replacedClause(["Soft Wash", "Tin Bell"]), W.replacedClause(["Soft Wash", "Tin Bell", "Low Hum"])]) {
        say(`${W.keptSaid("Glass Pad", outcome, edit)}${clause}`);
      }
    }
  }
  for (const reason of ["outside_support", "no_taste", "unknown_seed", "duplicate", "not_admitted", "no_move"]) {
    say(W.evolveRefusal(reason, NAME), W.evolveRefusal(reason, null));
  }
  say(W.evolveRefusal("no_move", NAME, { full: true }));
  return out;
};

// ---- the messages that stay over two lines ----
// Each is a pattern for its words and why it stays: a case the approved
// wording (#786, #801) cannot be true for or cannot hold in two lines, kept
// as it was, and reported with a suggestion. A message is shortened by the
// approved wording, never by one written here.
const LONG = [
  { re: /^The generation that was breeding when you left has ended\./, why: "Every sound the trim retired was its own child (nothing older was replaced): no approved wording says that, so the sentence as it was, with its clause." },
  { re: /^Kept .+\. [AB] was your edit, and you picked (it|[AB])\. It replaced .+ and /, why: "The approved wording with two or more sounds replaced (a keep that replaces one is two lines; a keep seldom replaces more): the clause pushes it to three." },
  { re: /^Kept .+ as new, and you picked the original \(it learns most from that\)\./, why: "A keep after a comparison that named no side (no letter to say): its words as they were; the approved wording needs the letter." },
  { re: /^Generation \d\d, stopped: no new sounds, \d\d replaced\./, why: "The approved wording, for a two-digit generation with two-digit counts beside its button: three lines by the count." },
  { re: /^Generation \d+ stopped: \d+ (was|were) bred before it stopped, but (it matched|each matched) a sound already in the pool\./, why: "A stopped generation whose only children matched a sound in the pool: no approved wording; today's words fit two lines only for a generation that ran to its end." },
];

export const all = () => [...writtenMessages(), ...EXAMPLES()];

test("the page's own count agrees: an approved wording is two lines, a long one is not", () => {
  assert.equal(linesOf("Generation 3: 4 new sounds, 4 replaced."), 2);
  assert.equal(linesOf("Nothing to undo."), 1);
  assert.equal(linesOf("Your last session couldn’t be read. It’s kept here, and this one is new."), 2);
  assert.equal(linesOf("Generation 3: 4 new sounds in the pool. It replaced the 4 lowest-rated sounds it could: Soft Wash, Tin Bell, Night Choir and Low Hum."), 4);
  // A button takes room from the first line.
  assert.ok(linesOf("Supersaw now feeds Filter. Noise › Filter is set aside.", { button: true }) >= linesOf("Supersaw now feeds Filter. Noise › Filter is set aside."));
});

test("the source's messages are read: the count of what is found holds", () => {
  const found = writtenMessages();
  // A reader that finds nothing would pass everything.
  assert.ok(found.length >= 150, `${found.length} messages read`);
  assert.ok(found.some((m) => m.text === "Nothing to undo here. PATCH edits undo in PATCH."), "a plain note");
  assert.ok(found.some((m) => m.text.startsWith("Picked Glass Pad over") || m.text.startsWith("Picked ")), "a pick's receipt");
  assert.ok(found.some((m) => m.file === "perform.js"));
  assert.ok(found.some((m) => m.file === "audio-in.js" || m.file === "takes.js" || m.file === "midi.js" || m.file === "booth.js"));
  assert.ok(found.some((m) => m.text.includes("is in. The")), "a text: of a rewrite");
});

test("every message takes at most two lines on a 375 px phone", () => {
  const over = all().filter((m) => linesOf(m.text, m) > 2 && !LONG.some((l) => l.re.test(m.text)));
  const seen = [...new Set(over.map((m) => `${linesOf(m.text, m)} lines, ${m.file}: ${m.text}`))];
  assert.deepEqual(seen, [], "shorten these, or list one in LONG with its reason");
});

test("every message kept long in LONG is still said, and still long", () => {
  const every = all();
  for (const l of LONG) {
    assert.ok(l.why && l.why.length > 20, `${l.re}: a reason`);
    const hit = every.filter((m) => l.re.test(m.text));
    assert.ok(hit.length > 0, `${l.re}: no longer said, so take it out of LONG`);
    assert.ok(hit.some((m) => linesOf(m.text, m) > 2), `${l.re}: now short, so take it out of LONG`);
  }
});
