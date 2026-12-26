// One raised button's worth of rules (Plan-011, step 1c): PLAY, OFFER, UNDO and
// the rest of the raised and boxed buttons are parts.css's, and each screen
// only says where they stand. The kinds they replaced can't come back by a
// rule or a class of their own, nor can a second filled button.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const APP = new URL("../", import.meta.url);
const read = (f) => readFileSync(new URL(f, APP), "utf8");
const FILES = ["index.html", ...readdirSync(APP).filter((f) => f.endsWith(".js"))];

const OLD = /(?<![\w-])(util-btn|hw-btn|inspect-btn|pf-pad|pf-mv)(?![\w-])/;
/** Names their screens still find them by, in style.css's selectors. */
const RAISED = /(#(ix-go|warm-go|warm-skip|evolve-btn|evolve-stop|rack-evolve|pt-evolve-more|skip-duel|play-[ab]|choose-[ab]|flip-[ab]|promote-[ab]|pd-(a|b|pick-a|pick-b|skip)|cd-(play|pick)-[ab]|cd-cancel|cd-skip|md-copy|nextstep|midi-ind|hold-btn|arp-btn|sync-btn|uni-btn|bigkeys-btn)|\.(toast-undo|cd-play|cd-pick|xl-next|xp-learn|pf-keep|pf-back|evolve-stop|cmp-hear|midi-ind|pd-side|nextstep)|\.(pf-pads|duel-corner|duel-controls|cd-row|pt-evolve|evolve-wrap) \.btn)(:[\w-]+(\([^)]*\))?|\.[\w-]+)*$/;
const PAINT = /(?:^|[;{\s])(background|border(?:-(?:color|width|style|radius))?|box-shadow|height|min-height|font|font-family|text-transform)\s*:\s*([^;}]+)/g;
/** What a screen does say of one, and why that is not its paint. */
const PLACED = [
  [/\.nextstep$/, "height", "auto"], // its words wrap to two lines on a phone
  [/\.toast\.tight > \.toast-undo$/, "height", "34px"], // over the header on a phone, its words on two lines if they need them
  [/\.keys-pop \.midi-ind$/, "text-transform", "uppercase"], // a caps button there, a status line elsewhere
];

test("no raised or boxed button's old class is named anywhere", () => {
  for (const f of ["style.css", ...FILES]) {
    const at = read(f).split("\n").findIndex((l) => OLD.test(l));
    assert.equal(at, -1, `${f}:${at + 1} names a class parts.css replaced: use "btn flat"`);
  }
});

test("style.css says where these buttons stand, and never how they are painted", () => {
  const css = read("style.css").replace(/\/\*[\s\S]*?\*\//g, "");
  let seen = 0;
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const mine = selector.split(",").map((s) => s.trim()).filter((s) => RAISED.test(s));
    if (!mine.length) continue;
    seen++;
    for (const [, what, value] of body.matchAll(PAINT)) {
      const placed = PLACED.some(([q, p, v]) => mine.every((s) => q.test(s)) && p === what && v === value.trim());
      assert.ok(placed, `${mine.join(", ")} is told its ${what} by style.css`);
    }
  }
  assert.ok(seen > 10, `${seen} rules read`);
});

test("a sign on a button is drawn, not typed, but for four", () => {
  // So a bolt is the same size on every button. In a sentence it is typed, in
  // a font of ours (signs.test.mjs): iOS had made it a colored picture.
  const inInk = /[▶★☆✎]/g;
  const typed = [...read("index.html").matchAll(/<button\b[^>]*\bclass="([^"]*)"[^>]*>([\s\S]*?)<\/button>/g)]
    .filter(([, c]) => c.split(/\s+/).includes("btn"))
    .map(([, , inner]) => inner.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim())
    .filter((t) => /\p{Extended_Pictographic}/u.test(t.replace(inInk, "")));
  assert.deepEqual(typed, [], "draw it, as EVOLVE FROM THIS's bolt is (`.sign` in parts.css)");
});

test("the filled button is one act on each screen", () => {
  // The model's own act there: TEACH IT, EVOLVE POOL, EVOLVE FROM THIS with
  // its ▾ (one button in two halves), and PERFORM's, whose words change (row.js).
  const html = [...read("index.html").matchAll(/<button\b[^>]*\bclass="([^"]*)"[^>]*>/g)]
    .filter(([, c]) => c.split(/\s+/).includes("go")).map(([tag]) => tag.match(/\bid="([^"]+)"/)?.[1]);
  assert.deepEqual(html.sort(), ["evolve-btn", "pt-evolve-more", "rack-evolve", "warm-go"]);
  const js = FILES.filter((f) => f !== "index.html")
    .flatMap((f) => read(f).split("\n").filter((l) => /["'`]btn go\b/.test(l)).map((l) => `${f} ${l.trim().match(/^const (\w+) =/)?.[1]}`));
  assert.deepEqual(js, ["row.js OFFER", "row.js GROWING", "row.js TAKE"]);
});
