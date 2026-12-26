// Unit tests for words.js: the sentences the app builds from engine facts.
// Run: node --test apps/web/tests
import test from "node:test";
import assert from "node:assert/strict";
import {
  count,
  sureWord,
  guessLabel,
  forecastLine,
  taughtTitle,
  taughtSentence,
  kindsInLog,
  emptyGeneration,
  generationLanded,
  replacedClause,
  keptSaid,
  generationNoneRated,
  evolveRefusal,
  series,
  leanSentence,
  onApple,
  platformKeys,
  fittedFrom,
  nothingYet,
  modelTag,
  modelTagParts,
  pairGuess,
  mapFoot,
  haloLegend,
  pickSaid,
  refitSaid,
  weightSaid,
  leanWord,
  weightsMore,
  directionLegend,
  forecastNote,
  noForecasts,
  stripSaid,
  mathLines,
  copyLabel,
  plateGuess,
  NO_WEIGHTS,
  TASTE_LABELS,
  pickWords,
  trackLabel,
  LOOKING_BACK,
  joinedLabel,
  movedMost,
  dotsLegend,
  replayAt,
  stepMoved,
  PALETTE,
  FAMILIES,
  onThisSound,
  panelCount,
  walkSaid,
  walkLabel,
  WALK_SAID_LONGEST,
  FORECAST_LONGEST,
  belowNote,
  fromLine,
  bredLine,
  turnedBy,
  turnsItsKnobs,
  grownFrom,
  bredRatings,
  changeParts,
  markWord,
  hzWord,
  dbWord,
  msWord,
  FIGURE_OF,
  EXPLAIN_UI,
  explainTitle,
  explainSays,
  explainAlt,
  turnedWord,
  lessonSteps,
  cutoffWord,
  lessonPlay,
  stepOf,
  lessonTrouble,
  INPUT_SAID,
  INPUT_SILK,
  inputGone,
  inputBack,
  clipCapturing,
  clipArmed,
  inputLine,
  inputRow,
  inputName,
  inputLineName,
  INPUT_TIPS,
  INPUT_MENU,
  guessWhy,
  guessLine,
  guessRefusal,
  levelWord,
  TAKE_SILK,
  TAKE_TIPS,
  TAKE_SAID,
  TAKE_ERRORS,
  TAKE_INPUT,
  takeLine,
  takeRolling,
  takeAgain,
  takeLanded,
  takeReadmitted,
  DEAL_RULE,
  dealRule,
  jobEta,
  resetQuestion,
  KNOB_LABELS,
  knobLabel,
  knobName,
  knobNames,
  knobCaption,
  CAPTION_CHARS,
  CAPTION_LINE,
  captionParts,
  keepTogether,
  placeTitle,
  longestOf,
  rackKnobNames,
} from "../words.js";
import { readFileSync } from "node:fs";

// Every sentence here is copy: held to the voice's mechanics.
function voiced(s) {
  assert.ok(!s.includes("—"), `no em dash: ${s}`);
  assert.ok(!s.includes("!"), `no exclamation mark: ${s}`);
  assert.ok(!s.includes("..."), `the ellipsis is one character: ${s}`);
  assert.ok(!/[A-Za-z]'[A-Za-z]/.test(s), `curly apostrophes: ${s}`);
  assert.ok(!/\b(patch #|#\d)/.test(s), `no ids: ${s}`);
}

test("a prediction is a percentage and a word, never a bare number", () => {
  assert.equal(guessLabel(0.59), "59% · leaning");
  assert.equal(guessLabel(0.5), "50% · a hunch");
  assert.equal(guessLabel(0.54), "54% · a hunch");
  assert.equal(guessLabel(0.55), "55% · leaning");
  assert.equal(guessLabel(0.69), "69% · leaning");
  assert.equal(guessLabel(0.7), "70% · fairly sure");
  assert.equal(guessLabel(0.93), "93% · fairly sure");
  // Below even reads the same way: a low guess is as sure as its mirror.
  assert.equal(sureWord(0.41), sureWord(0.59));
  assert.equal(sureWord(0.2), "fairly sure");
  // The word reads the printed percentage: 54.6% prints 55, and says so.
  assert.equal(guessLabel(0.546), "55% · leaning");
});

test("the forecast names the side it guessed, at the probability it gave it", () => {
  assert.equal(forecastLine(0.72), "it guessed this · 72% · fairly sure");
  assert.equal(forecastLine(0.38), "it guessed the other · 62% · leaning");
  assert.equal(forecastLine(0.52), "it guessed this · 52% · a hunch");
  for (const p of [0.1, 0.38, 0.5, 0.72, 0.99]) voiced(forecastLine(p));
  // The line keeps this one's room while it is empty (`#duel-pred`).
  assert.equal(forecastLine(0), FORECAST_LONGEST);
  for (let p = 0; p <= 1; p += 0.01) assert.ok(forecastLine(p).length <= FORECAST_LONGEST.length, forecastLine(p));
});

test("TAUGHT's tooltip breaks the count down by kind", () => {
  assert.equal(taughtTitle({ picks: 52, stars: 4, cuts: 2 }), "52 picks · 4 stars · 2 cuts");
  assert.equal(taughtTitle({ picks: 1, stars: 1, cuts: 0 }), "1 pick · 1 star · 0 cuts");
  assert.equal(count(1, "walk"), "1 walk");
  assert.equal(taughtSentence({ picks: 52, stars: 4, cuts: 2 }), "52 picks, 4 stars, and 2 cuts");
});

test("a taste file's log is counted by kind", () => {
  const log = [
    { feedback: { Duel: { a: [], b: [], chose_a: true } } },
    { feedback: { Duel: { a: [], b: [], chose_a: false } } },
    { feedback: { Stars: { x: [], rating: 3 } } },
    { feedback: { KeepKill: { x: [], kept: false } } },
  ];
  assert.deepEqual(kindsInLog(log), { picks: 2, stars: 1, cuts: 1 });
  assert.equal(kindsInLog(undefined), null);
});

test("a generation whose children were refused says so, not that no move was accepted", () => {
  const s = emptyGeneration(4, ["not_admitted", "not_admitted", "not_admitted"]);
  assert.equal(s, "Generation 4: none of the 3 rated above what it would replace.");
  assert.ok(!/no move was accepted/.test(s));
  // The bar is the sound it would replace, never the parent.
  assert.ok(!/parent/.test(s));
  assert.equal(emptyGeneration(2, ["not_admitted"]), "Generation 2: the one sound it bred rated too low.");
  assert.equal(emptyGeneration(2, ["not_admitted"], { stopped: true }), "Generation 2, stopped: the one sound it bred rated too low.");
});

test("a generation whose walks came back unchanged says that, and what to try", () => {
  assert.equal(emptyGeneration(3, Array(10).fill("no_move")),
    "Generation 3 changed nothing. Pick more pairs, then retry.");
});

test("a generation that bred only sounds the pool holds says that", () => {
  assert.equal(emptyGeneration(5, ["duplicate", "duplicate"]),
    "Generation 5: 2 were bred, but each matched a sound already in the pool.");
});

test("a mixed generation counts each outcome that happened, in one sentence", () => {
  const s = emptyGeneration(6, ["no_move", "not_admitted", "duplicate", "no_move", "not_admitted", "not_admitted"]);
  assert.equal(s, "Generation 6: 3 too low, 1 a repeat, 2 unchanged.");
  assert.equal(emptyGeneration(6, ["no_move", "not_admitted", "duplicate", "outside_support"], { stopped: true }),
    "Generation 6, stopped: 1 too low, 1 a repeat, 1 unchanged, 1 couldn’t start.");
  assert.equal(emptyGeneration(6, ["duplicate", "duplicate", "no_move"]), "Generation 6: 2 repeats, 1 unchanged.");
});

test("a generation that could not start from its seeds says how to fix it", () => {
  assert.equal(emptyGeneration(7, ["outside_support", "outside_support"]),
    "Generation 7 bred nothing: knobs on their stops, or patches too deep.");
});

test("a stopped generation counts only the walks that came back, never \"every walk\"", () => {
  // A stop drops the walks still out: of ten, two came back.
  assert.equal(emptyGeneration(5, ["no_move", "no_move"], { stopped: true }), "Generation 5, stopped: 2 walks changed nothing. Pick more pairs.");
  assert.equal(emptyGeneration(5, ["no_move"], { stopped: true }), "Generation 5, stopped: 1 walk changed nothing. Pick more pairs first.");
  assert.equal(emptyGeneration(5, ["outside_support", "outside_support", "outside_support"], { stopped: true }),
    "Generation 5, stopped: knobs on their stops, or patches too deep.");
  assert.equal(emptyGeneration(5, ["not_admitted", "not_admitted"], { stopped: true }),
    "Generation 5, stopped: none of the 2 rated above what it would replace.");
  assert.equal(emptyGeneration(5, ["no_move", "duplicate"], { stopped: true }), "Generation 5, stopped: 1 a repeat, 1 unchanged.");
  for (const r of [["no_move"], ["outside_support"], ["no_move", "duplicate"]]) {
    assert.ok(!/every walk|every seed/.test(emptyGeneration(5, r, { stopped: true })));
  }
});

test("a generation that kept children says counts only, whose names are in the pool's Replaced list", () => {
  assert.equal(generationLanded(3, 4, 4), "Generation 3: 4 new sounds, 4 replaced.");
  // A stopped one says "new" for every count, with nothing replaced the long form.
  assert.equal(generationLanded(3, 2, 2, { stopped: true }), "Generation 3, stopped: 2 new, 2 replaced.");
  assert.equal(generationLanded(3, 2, 0, { stopped: true }), "Generation 3, stopped: 2 new sounds.");
  assert.equal(generationLanded(3, 3, 3, { away: true }), "While you were away: 3 new sounds, 3 replaced.");
  // The generation's children cannot be counted: what was replaced alone.
  assert.equal(generationLanded(3, null, 3, { away: true }), "While you were away: 3 sounds replaced.");
  assert.equal(generationLanded(3, null, 1, { away: true }), "While you were away: 1 sound replaced.");
  // Nothing replaced: the second half is left out; one child is singular.
  assert.equal(generationLanded(3, 4, 0), "Generation 3: 4 new sounds.");
  assert.equal(generationLanded(3, 1, 1), "Generation 3: 1 new sound, 1 replaced.");
  assert.equal(generationNoneRated(3, 4), "Generation 3: none of the 4 rated above what it would replace.");
  assert.equal(generationNoneRated(3, 1), "Generation 3: the one sound it bred rated too low.");
  // Kept nothing and replaced sounds: that, whatever the reasons were.
  assert.equal(generationNoneRated(3, 4, { replaced: 2 }), "Generation 3: no new sounds, 2 replaced.");
  assert.equal(emptyGeneration(4, ["no_move", "duplicate"], { replaced: 2 }), "Generation 4: no new sounds, 2 replaced.");
  assert.equal(emptyGeneration(4, [], { stopped: true, replaced: 2 }), "Generation 4, stopped: no new sounds, 2 replaced.");
});

test("what a message replaced is said by name, and counted where its button is another", () => {
  assert.equal(replacedClause([]), "");
  assert.equal(replacedClause(["Soft Wash"]), " It replaced Soft Wash.");
  assert.equal(replacedClause(["Soft Wash", "Tin Bell"]), " It replaced Soft Wash and Tin Bell.");
  assert.equal(replacedClause(["Soft Wash", "Tin Bell", "Low Hum"]), " It replaced Soft Wash and 2 more.");
  assert.equal(replacedClause(["Soft Wash"], { asCount: true }), " It replaced Soft Wash.");
  assert.equal(replacedClause(["Soft Wash", "Tin Bell", "Low Hum"], { asCount: true }), " It replaced 3 sounds.");
});

test("KEEP AS NEW says which side was the edit after a blind comparison", () => {
  assert.equal(keptSaid("Glass Pad", "heard_edited", "B"), "Kept Glass Pad. B was your edit, and you picked it.");
  assert.equal(keptSaid("Glass Pad", "heard_original", "B"), "Kept Glass Pad. B was your edit, and you picked A.");
  assert.equal(keptSaid("Glass Pad", "heard_original", "A"), "Kept Glass Pad. A was your edit, and you picked B.");
  assert.equal(keptSaid("Glass Pad", "self_edited", null), "Kept Glass Pad as your pick.");
  assert.equal(keptSaid("Glass Pad", null, null), "Kept Glass Pad as new.");
  // Without a blind comparison there is no letter to say: its words as they were.
  assert.equal(keptSaid("Glass Pad", "heard_edited", null), "Kept Glass Pad as new, and you picked it.");
});

test("a stopped generation that bred nothing says the pool is as it was", () => {
  assert.equal(emptyGeneration(8, [], { stopped: true }), "Generation 8 stopped before it bred anything. The pool is as it was.");
});

test("every generation outcome is at most two sentences, in the voice", () => {
  const cases = [
    [], ["no_move"], ["duplicate"], ["not_admitted"], ["outside_support"],
    ["no_move", "duplicate", "not_admitted", "outside_support"], ["mystery"],
  ];
  for (const r of cases) {
    for (const stopped of [false, true]) {
      for (const replaced of [0, 3]) {
        const s = emptyGeneration(9, r, { stopped, replaced });
        voiced(s);
        assert.ok(/^[A-Z]/.test(s), `a sentence: ${s}`);
        const sentences = s.split(/\. (?=[A-Z])/);
        assert.ok(sentences.length <= 2, `two sentences at most: ${s}`);
      }
    }
  }
});

test("⚡'s refusals name the sound and the true bar", () => {
  const s = evolveRefusal("not_admitted", "Glass Pad");
  assert.equal(s, "⚡ bred a sound that failed the vet or rated too low. Try again.");
  assert.ok(!/parent/.test(s));
  assert.match(evolveRefusal("duplicate", "Glass Pad"), /already holds/);
  assert.equal(evolveRefusal("no_move", "Glass Pad"), "Glass Pad came back unchanged. Try again, or loosen some locks.");
  assert.equal(evolveRefusal("no_move", null), "⚡ came back unchanged. Try again, or loosen some locks.");
  assert.equal(evolveRefusal("outside_support", "Glass Pad"), "⚡ can’t start: a knob is on its stop, or the patch is too deep.");
  assert.match(evolveRefusal("unknown_seed", "Glass Pad"), /^Glass Pad isn’t in the pool any more/);
  // With everything locked and no empty slot, going again can't help: only a
  // walk that found nothing says so, and every other reason keeps its words.
  assert.equal(evolveRefusal("no_move", "Glass Pad", { full: true }), "No empty modulation slot. Unlock a knob or a module first.");
  for (const r of ["outside_support", "no_taste", "unknown_seed", "duplicate", "not_admitted"]) {
    assert.equal(evolveRefusal(r, "Glass Pad", { full: true }), evolveRefusal(r, "Glass Pad"));
  }
  for (const r of ["outside_support", "no_taste", "unknown_seed", "duplicate", "not_admitted", "no_move", undefined]) {
    voiced(evolveRefusal(r, "Glass Pad", { full: true }));
    voiced(evolveRefusal(r, "Glass Pad"));
    voiced(evolveRefusal(r, null));
  }
});

test("lists take the serial comma", () => {
  assert.equal(series(["a"]), "a");
  assert.equal(series(["a", "b"]), "a and b");
  assert.equal(series(["a", "b", "c"]), "a, b, and c");
});

test("EVOLVE POOL narrates each walk from the engine's reason, and only a refused child is rated below the pool", () => {
  assert.equal(walkLabel(3, 10), "walk 3 of 10");
  assert.equal(walkSaid(41, null), "joined the pool");
  assert.equal(walkSaid(0, "not_admitted"), "rated below the pool");
  assert.equal(walkSaid(0, "duplicate"), "already in the pool");
  assert.equal(walkSaid(0, "no_move"), "came back unchanged");
  assert.equal(walkSaid(0, "outside_support"), "couldn’t start");
  assert.equal(walkSaid(0, "stale"), "");
  for (const r of ["not_admitted", "duplicate", "no_move", "outside_support"]) {
    // "keep" is PERFORM's Keep pad, and nothing else (voice.md's word table).
    assert.ok(!/\b(keep|kept)\b/.test(walkSaid(0, r)), walkSaid(0, r));
    voiced(walkSaid(0, r));
    assert.ok(walkSaid(0, r).length <= WALK_SAID_LONGEST.length, `the bar keeps no room for "${walkSaid(0, r)}"`);
  }
});

test("the bank's lineage lines name the seed, what changed, and both ratings with their words", () => {
  assert.equal(fromLine("Soft Pad", "+reverb, cutoff 1.2 kHz → 3.4 kHz"), "from Soft Pad · +reverb, cutoff 1.2 kHz → 3.4 kHz");
  assert.equal(fromLine("Soft Pad", ""), "from Soft Pad");
  // PATCH's subtitle on a bred sound counts the same changes the row lists.
  assert.equal(bredLine("Soft Pad", 3), "from Soft Pad · 3 changes");
  assert.equal(bredLine("Soft Pad", 1), "from Soft Pad · 1 change");
  assert.equal(bredLine("Soft Pad", 0), "from Soft Pad");
  assert.equal(grownFrom("Soft Pad", 3), "Grown from Soft Pad in generation 3.");
  assert.equal(belowNote(1), "1 more was bred and rated below the pool.");
  assert.equal(belowNote(3), "3 more were bred and rated below the pool.");
  const r = bredRatings("Soft Pad", 0.7, "Warm Drone 2", 0.62);
  assert.equal(r, "when it bred them, it rated Soft Pad 70% · fairly sure and Warm Drone 2 62% · leaning");
  // A percentage never stands alone (voice.md, the model's voice).
  assert.ok(!/\d%(?! ·)/.test(r), r);
  for (const s of [fromLine("Soft Pad", "+reverb"), grownFrom("Soft Pad", 1), belowNote(2), r]) voiced(s);
});

test("a module's lean on the spec card reads as a sentence", () => {
  const s = leanSentence("analog sustain", 0.6, 0.62, 0.2);
  assert.equal(s, "In analog sustain (60% of your pool), you lean toward it (θ +0.62 ± 0.20).");
  assert.equal(leanSentence("Warm Wash", 0.35, -0.41, 0.12),
    "In Warm Wash (35% of your pool), you lean away from it (θ −0.41 ± 0.12).");
  for (const x of [s, leanSentence("b", 0.1, -1, 0.5)]) {
    voiced(x);
    assert.match(x, /^[A-Z]/, `a sentence starts with a capital: ${x}`);
    assert.match(x, /\.$/, `a sentence ends with a period: ${x}`);
  }
});

test("a key chord is written in the platform's own words", () => {
  // On an Apple platform, the Mac's symbols, as written.
  for (const k of ["⌘Z", "⇧⌘Z", "⌘0", "⇧Esc"]) assert.equal(platformKeys(k, true), k);
  // Elsewhere, Ctrl for ⌘, then Alt, then Shift, spelled as the guide does.
  assert.equal(platformKeys("⌘Z", false), "Ctrl Z");
  assert.equal(platformKeys("⇧⌘Z", false), "Ctrl Shift Z");
  assert.equal(platformKeys("⌘0", false), "Ctrl 0");
  assert.equal(platformKeys("⌘−", false), "Ctrl −");
  assert.equal(platformKeys("⌘=", false), "Ctrl =");
  assert.equal(platformKeys("⇧Esc", false), "Shift Esc");
  assert.equal(platformKeys("⌥⌘K", false), "Ctrl Alt K");
  // Inside a sentence, only the chord changes.
  assert.equal(platformKeys("Shift-click it to bookmark a spot, and ⇧1–9 jumps to one.", false),
    "Shift-click it to bookmark a spot, and Shift 1–9 jumps to one.");
  assert.equal(platformKeys("They snap to the grid, and ⇧ places them freely.", false),
    "They snap to the grid, and Shift places them freely.");
  assert.equal(platformKeys("Bookmark 3 set. ⇧3 comes back here.", false),
    "Bookmark 3 set. Shift 3 comes back here.");
  assert.equal(platformKeys("no keys here", false), "no keys here");
  // Which platform: Apple's say so in `platform` (or userAgentData).
  assert.equal(onApple({ platform: "MacIntel" }), true);
  assert.equal(onApple({ platform: "iPhone" }), true);
  assert.equal(onApple({ platform: "Win32" }), false);
  assert.equal(onApple({ platform: "Linux x86_64" }), false);
  assert.equal(onApple({ userAgentData: { platform: "macOS" }, platform: "" }), true);
  assert.equal(onApple({ userAgentData: { platform: "Windows" }, platform: "Win32" }), false);
});

test("the header's key hint, written before main.js loads, are what platformKeys makes of them", () => {
  // index.html writes Find's hint for the platform as the header is parsed
  // (#521), from its `data-off-apple`, so it never widens after the header is
  // drawn. Those words, and the platform test, are words.js's.
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const hints = [...html.matchAll(/<kbd data-off-apple="([^"]*)">([^<]*)<\/kbd>/g)];
  assert.equal(hints.length, 1, "Find's");
  for (const [, off, mac] of hints) assert.equal(off, platformKeys(mac, false), `${mac} off Apple platforms`);
  assert.match(onApple.toString(), /\/mac\|iphone\|ipad\|ipod\/i/);
  assert.ok(html.includes("if (/mac|iphone|ipad|ipod/i.test(p)) return;"), "the page asks onApple's question");
});

test("TASTE and LEARNING say what the model was fitted from, or how far it is", () => {
  assert.equal(fittedFrom({ fitted: true, picks: 18 }), "From 18 picks.");
  assert.equal(fittedFrom({ fitted: true, picks: 1, stars: 2, cuts: 1 }), "From 1 pick, 2 stars, and 1 cut.");
  assert.equal(fittedFrom({ fitted: false, left: 3 }), "3 more picks and it fits your taste.");
  assert.equal(fittedFrom({ fitted: false, left: 1 }), "1 more pick and it fits your taste.");
  assert.equal(fittedFrom({ fitted: false, left: 0 }), "Fitting your taste…");
  // TASTE's, under *What it has learned*, before the first fit.
  assert.equal(nothingYet(fittedFrom({ fitted: false, left: 6 })), "Nothing yet: 6 more picks and it fits your taste.");
  assert.equal(nothingYet(fittedFrom({ fitted: false, left: 0 })), "Nothing yet: fitting your taste…");
});

test("TASTE's and LEARNING's sentences are in the voice", () => {
  const facts = { audio: 18, structural: 26, draws: 500, styles: 2, styles_max: 5, obs_per_style: 20 };
  const all = [
    fittedFrom({ fitted: true, picks: 18 }), nothingYet(fittedFrom({ fitted: false, left: 3 })), mapFoot(40, 0.312), haloLegend(true), haloLegend(false),
    pickSaid("Glass Pad", "Soft Wash"), pickSaid(null, null), refitSaid(), weightSaid("grit", -0.12, 0.3, true),
    weightsMore(true, 44, 6), weightsMore(false, 44, 6), directionLegend({ r2: 0.16 }), directionLegend(null),
    forecastNote({ expected: 0.64, was: 0.58 }), noForecasts(true), noForecasts(false), stripSaid(1),
    ...mathLines(facts, 6), copyLabel("idle"), copyLabel("copied"), copyLabel("select"), plateGuess(0.59), NO_WEIGHTS,
    ...Object.values(TASTE_LABELS),
  ];
  for (const s of all) {
    voiced(s);
    assert.ok(!/\b(lens|posterior|preference|vote|duel|export)\b/i.test(s), `the word table: ${s}`);
    assert.ok(s.split(/\s+/).length <= 25, `no block past 25 words: ${s}`);
  }
  assert.equal(mapFoot(40, 0.312), "A flat view of 40 sounds: close dots usually sound alike (it shows 31% of how they differ).");
  assert.equal(pickSaid("Glass Pad", "Soft Wash"), "You picked Glass Pad over Soft Wash. Every rating moved.");
  assert.equal(weightSaid("grit", -0.12, 0.3, true), "grit: likes less, −0.12 ± 0.30, still a guess");
  assert.equal(directionLegend({ r2: 0.16 }), "the arrow: liking rises · explains 16%");
  assert.equal(plateGuess(0.59), "would like: 59% · leaning", "a percentage, never alone: with its word");
});

test("a PERFORM control's lean says it in the palette's comparative, and a guess says so", () => {
  const [bright, snap, motion, body, , space] = PALETTE;
  assert.equal(leanWord(bright.aim, 0.42, false), "it leans brighter");
  assert.equal(leanWord(bright.aim, -0.42, false), "it leans darker");
  assert.equal(leanWord(snap.aim, -0.05, true), "it leans softer?", "a guess: the side its mean is on, with a ?");
  assert.equal(leanWord(body.aim, 0.05, true), "it leans fuller?");
  assert.equal(leanWord(motion.aim, 0.3, false), "it leans more restless", "a comparative of two words reads the same");
  for (const c of PALETTE) {
    for (const mean of [1, -1]) {
      for (const guess of [false, true]) {
        const s = leanWord(c.aim, mean, guess);
        assert.equal(s, `it leans ${c.aim[mean >= 0 ? 1 : 0]}${guess ? "?" : ""}`, c.name);
        voiced(s);
        assert.ok(!/\b(lens|posterior|slope|vote|duel)\b/i.test(s), `the word table: ${s}`);
      }
    }
  }
  assert.equal(leanWord(space.aim, 1, false), "it leans farther");
});

test("the math states the engine's numbers, and nothing else", () => {
  const lines = mathLines({ audio: 18, structural: 26, draws: 500, styles: 2, styles_max: 5, obs_per_style: 20 }, 6);
  assert.equal(lines.length, 5);
  assert.match(lines[0], /18 audio and 26 structural features/);
  assert.match(lines[2], /It holds 500 draws of w\. Each pick reweights them, and every 6 picks it fits them again\./);
  assert.match(lines[3], /one more style for every 20 things it learns from, up to 5\./);
  // Other numbers, other words: nothing in it is written down twice.
  const other = mathLines({ audio: 20, structural: 30, draws: 250, styles: 1, styles_max: 3, obs_per_style: 10 }, 8);
  assert.match(other.join(" "), /20 audio and 30 structural.*250 draws.*every 8 picks.*every 10 things.*up to 3/);
});

test("the track and the replay say which moment they show", () => {
  assert.equal(trackLabel(7, true), "now · after 7 picks");
  assert.equal(trackLabel(1, false), "after 1 pick");
  assert.equal(pickWords(0), "before any picks");
  assert.equal(joinedLabel(3), "+3");
  assert.equal(movedMost("grit", -0.123), "That pick moved grit most (−0.12).");
  assert.equal(dotsLegend("grit"), "dots: grit");
  for (const t of [trackLabel(7, true), LOOKING_BACK, movedMost("grit", 0.1), dotsLegend("body")]) voiced(t);
});

test("REPLAY credits each step to what it was", () => {
  assert.equal(replayAt("pick", 21), "after 21 picks");
  assert.equal(replayAt("map", 24), "refit · after 24 picks");
  assert.equal(replayAt("file", 60), "opened file · after 60 picks");
  assert.equal(stepMoved("pick", true, "grit", 0.034), "That pick moved grit most (+0.03).");
  assert.equal(stepMoved("map", true, "grit", 0.23), "The refit moved grit most (+0.23).");
  assert.equal(stepMoved("map", false, "grit", 0.23), "The refit moved grit most (+0.23).");
  assert.equal(stepMoved("pick", false, "body", -0.2), "Since the moment before, body moved most (−0.20).");
  assert.equal(stepMoved("star", true, "body", 0.1), "That star moved body most (+0.10).");
  for (const k of ["pick", "map", "gen", "file", "star", "cut"]) {
    voiced(replayAt(k, 3));
    voiced(stepMoved(k, true, "grit", 0.1));
    voiced(stepMoved(k, false, "grit", 0.1));
  }
});

test("the palette is the engine's eighteen, in its order, each in the house voice", () => {
  // `auracle_session::perform::PALETTE`: the six first, at the same indices,
  // then the twelve in family order.
  assert.deepEqual(
    PALETTE.map((c) => c.name),
    ["Bright", "Snap", "Motion", "Body", "Grit", "Space", "Warmth", "Air", "Thump", "Heft", "Punch", "Round", "Throb", "Sway", "Distance", "Haze", "Bite", "Lo-fi"],
  );
  // The approved end words (voice.md's word table).
  const ends = Object.fromEntries(PALETTE.map((c) => [c.name, `${c.low} · ${c.high}`]));
  assert.equal(ends.Round, "hard · round");
  assert.equal(ends.Throb, "steady · throbbing");
  assert.equal(ends.Sway, "fixed · swaying");
  assert.equal(ends.Heft, "slight · heavy");
  // Six families of three.
  for (const f of FAMILIES) assert.equal(PALETTE.filter((c) => c.family === f).length, 3, f);
  for (const c of PALETTE) {
    assert.equal(c.aim.length, 2, c.name);
    for (const s of [c.hear, c.how]) {
      voiced(s);
      assert.match(s, /^[A-Z].*\.$/, `a sentence: ${s}`);
    }
  }
});

test("what a control does on this sound is said from its wiring", () => {
  assert.equal(onThisSound("Bite", { knobs: ["filter resonance", "env decay"] }), "On this sound it turns filter resonance and env decay.");
  assert.equal(onThisSound("Space", { knobs: ["amp release"], only: "far" }), "On this sound it turns amp release. It turns toward far only.");
  assert.equal(onThisSound("Grit", { search: true }), "Nothing here turns Grit: turn it past the notch, and it asks for an offer instead.");
  assert.equal(onThisSound("Heft", { pending: true }), "Heft hasn’t been measured on this sound yet. It turns once it has.");
  for (const s of [onThisSound("A", {}), onThisSound("A", { search: true }), onThisSound("A", { pending: true })]) voiced(s);
  assert.equal(panelCount(6, 8), "6 of 8 on the panel");
});

test("what changed counts the modules: a tree re-laid by an insertion says only what it gained and lost", () => {
  // A seed mix(filter(vco), pluck) and a child with a delay inserted above:
  // `tree_diff` is positional, so the addresses shift. Before: filter, mix,
  // delay, pluck. After: delay, delay, mix. Net: delay +1, filter −1,
  // pluck −1, mix 0. Read entry by entry it said "filter → delay, mix →
  // delay, −delay, −pluck, +mix".
  const diff = [
    { addr: "r#op", before: "filter", after: "delay" },
    { addr: "r/0#op", before: "mix", after: "delay" },
    { addr: "r/0/0#op", before: "delay", after: null },
    { addr: "r/1#src", before: "pluck", after: null },
    { addr: "r/0/1#op", before: null, after: "mix" },
  ];
  assert.deepEqual(changeParts(diff), ["filter → delay", "−pluck"]);
});

test("what changed: a moved module is not said, a swap is, and counts carry ×n", () => {
  // Moved: gone in one place, new in another.
  assert.deepEqual(changeParts([
    { addr: "r/0#op", before: "delay", after: null },
    { addr: "r/1/0#op", before: null, after: "delay" },
  ]), []);
  // Gains before losses, whatever order the diff lists them in.
  assert.deepEqual(changeParts([
    { addr: "r/0#op", before: "delay", after: null },
    { addr: "r/1#op", before: null, after: "chorus" },
  ]), ["+chorus", "−delay"]);
  // A plain swap.
  assert.deepEqual(changeParts([{ addr: "r#op", before: "filter", after: "delay" }]), ["filter → delay"]);
  // Two of one kind gained, one lost; the empty slot is not a module.
  assert.deepEqual(changeParts([
    { addr: "r/0#op", before: null, after: "chorus" },
    { addr: "r/1#op", before: null, after: "chorus" },
    { addr: "r/2#mod", before: "lfo", after: "no mod" },
    { addr: "r/3#mod", before: "none", after: null },
  ]), ["+chorus ×2", "−lfo"]);
  // Knobs follow the modules, worded by the caller; a removed module's knobs
  // and the grammar's bookkeeping are not changes of their own.
  assert.deepEqual(changeParts([
    { addr: "r/0#cut", before: "0.41", after: "0.62" },
    { addr: "r/1#op", before: null, after: "delay" },
    { addr: "r/1#time", before: null, after: "0.30" },
    { addr: "r/1#leaf", before: "a", after: "b" },
  ], (d, site) => `${site}: ${d.before} → ${d.after}`), ["+delay", "cut: 0.41 → 0.62"]);
});

test("a bank row's mark says what pointing at EVOLVE POOL means for it", () => {
  assert.equal(markWord("seed"), "seed");
  assert.equal(markWord("may"), "may be replaced");
  assert.equal(markWord("will"), "will be replaced");
  assert.equal(markWord("other"), "");
  for (const k of ["seed", "may", "will"]) voiced(markWord(k));
});

// ---------- Explain anything (explain.js) ----------

// The facts a render measures (`auracle_features::explain::Facts`), as made
// and turned toward the high end, for every control's sentence.
const FACTS_MADE = {
  centroid_hz: 359, rolloff_hz: 1210, zcr_hz: 640, flatness: 0.0001, flux: 0.09, attack_ms: 5.7,
  crest_db: 16.3, level_db: -19.4, swing: 0.76, tail_db: -60, bass_pct: 76.2, high_db: -1.1,
  held_move_oct: 0.044, motion_oct: [0.28, 0.4, 0.04],
};
const FACTS_TURNED = {
  centroid_hz: 2480, rolloff_hz: 6200, zcr_hz: 2100, flatness: 0.004, flux: 0.12, attack_ms: 447,
  crest_db: 9.2, level_db: -17, swing: 0.93, tail_db: -14.4, bass_pct: 31, high_db: 0.7,
  held_move_oct: 0.31, motion_oct: [0.34, 0.36, 0.05],
};

test("a measurement is said in its own unit", () => {
  assert.equal(hzWord(359.4), "359 Hz");
  assert.equal(hzWord(999.7), "1.0 kHz");
  assert.equal(hzWord(2480), "2.5 kHz");
  assert.equal(hzWord(12400), "12 kHz");
  assert.equal(dbWord(-18.4), "−18 dB", "a true minus");
  assert.equal(dbWord(3, true), "+3 dB");
  assert.equal(msWord(5.73), "5.7 ms");
  assert.equal(msWord(447.4), "447 ms");
  assert.equal(msWord(1240), "1.2 s");
  assert.equal(cutoffWord(3700), "cutoff 3.7 kHz");
});

test("every palette control has a figure, and each figure says what was measured, made then turned", () => {
  assert.deepEqual(Object.keys(FIGURE_OF).sort(), PALETTE.map((c) => c.name).sort());
  for (const c of PALETTE) {
    const st = { at: 1, knobs: ["filter cutoff", "env / out decay"], only: "" };
    const said = explainSays(c, st, FACTS_MADE, FACTS_TURNED);
    assert.ok(!/\d (k?Hz|dB|ms|s|octave)\b/.test(said), `a number keeps its unit: ${said}`);
    const s = said.replace(/\u00a0/g, " ");
    voiced(s);
    assert.ok(s.startsWith(`Turned to ${c.high}, `), s);
    assert.ok(s.endsWith(" Here it turns filter cutoff and env / out decay."), s);
    assert.ok(s.split(/(?<=\.)\s/).length <= 2, `at most two sentences: ${s}`);
    assert.ok(!/NaN|undefined/.test(s), s);
    assert.ok(s.split(/\s+/).length <= 40, s);
    voiced(explainAlt(c, "Reese", FIGURE_OF[c.name]));
    assert.ok(!explainAlt(c, "Reese", FIGURE_OF[c.name]).includes(s), "the figure's text does not repeat the sentence");
    assert.ok(explainAlt(c, "Reese", FIGURE_OF[c.name], false).endsWith(", as it is."));
    assert.equal(explainTitle(c.name), `${c.name} · what it does`);
  }
  const bright = PALETTE[0];
  assert.equal(
    explainSays(bright, { at: 1, knobs: ["filter cutoff"] }, FACTS_MADE, FACTS_TURNED).replace(/\u00a0/g, " "),
    "Turned to bright, its center moves from 359 Hz to 2.5 kHz. Here it turns filter cutoff.",
  );
  const snap = PALETTE[1];
  assert.equal(
    explainSays(snap, { at: -0.4, knobs: ["env / out attack"], only: "bloom" }, FACTS_MADE, FACTS_TURNED).replace(/\u00a0/g, " "),
    "Turned 40% toward bloom, its attack goes from 5.7 ms to 447 ms. Here it turns env / out attack, toward bloom only.",
  );
  const space = PALETTE.find((c) => c.name === "Space");
  assert.equal(
    explainSays(space, { search: true }, FACTS_MADE, null).replace(/\u00a0/g, " "),
    "Nothing here turns SPACE: turn it past the notch, and it asks for an offer instead. Here its last 300 ms sits 60 dB under the phrase.",
  );
  const grit = PALETTE.find((c) => c.name === "Grit");
  assert.ok(explainSays(grit, { at: 1, knobs: [] }, FACTS_MADE, FACTS_TURNED).replace(/\u00a0/g, " ").includes("goes from −40 dB to −24 dB, where noise is 0 dB"));
  assert.equal(explainSays(bright, { pending: true }, null, null), "BRIGHT hasn’t been measured on this sound yet. It turns once it has.");
  assert.equal(explainSays(bright, { at: 1 }, null, null), "measuring…");
  assert.equal(EXPLAIN_UI.measuring, "measuring…");
  // MOTION's wander is in octaves (φ's log axis already undone by `Facts`).
  const motion = PALETTE.find((c) => c.name === "Motion");
  assert.ok(explainSays(motion, { at: 1 }, FACTS_MADE, FACTS_TURNED).replace(/\u00a0/g, " ").includes("wanders 0.04 octave, then 0.31"));
  // THROB and SWAY: a band's movement, its floor said as none, no false unit.
  const throb = PALETTE.find((c) => c.name === "Throb");
  const t = explainSays(throb, { at: 1 }, { ...FACTS_MADE, motion_oct: [0.2, 0.01, 0.01] }, FACTS_TURNED).replace(/\u00a0/g, " ");
  assert.ok(t.includes("between 2 and 8 Hz (brightness in octaves and level in doublings) goes from none to 0.36"), t);
  // BITE's change is an index from 0 to 1, said as one.
  const bite = PALETTE.find((c) => c.name === "Bite");
  const b = explainSays(bite, { at: 1 }, FACTS_MADE, FACTS_TURNED);
  assert.ok(b.includes("goes from 0.09 to 0.12, where 1 is a complete change") && !b.includes("%"), b);
  assert.equal(turnedWord(bright, 0.995), "turned to bright");
  assert.equal(turnedWord(bright, -0.25), "turned 25% toward dark");
});

test("the lesson on filters is about the sound in hand, and says what BRIGHT does on it", () => {
  const steps = lessonSteps("Reese", { knobs: ["filter cutoff"], cut: true });
  assert.equal(steps.length, 3);
  assert.ok(steps[0].p[0].startsWith("This is Reese,"));
  assert.ok(steps[1].p[0].includes("on Reese"));
  assert.ok(steps[2].try.startsWith("Done leaves Reese as it was"));
  assert.equal(steps[2].list[2], "On Reese, BRIGHT turns filter cutoff: the same kind of knob as this lesson’s cutoff.");
  assert.equal(
    lessonSteps("Glass Pad", { knobs: ["vco detune", "lfo rate"], cut: false })[2].list[2],
    "On Glass Pad, BRIGHT turns vco detune and lfo rate, not a filter: it listens for where the energy sits, whatever moves it.",
  );
  assert.ok(lessonSteps("Hornet", { search: true })[2].list[2].includes("no knob moves BRIGHT"));
  assert.ok(lessonSteps("Hornet", { pending: true })[2].list[2].includes("still listening"));
  assert.equal(lessonSteps("Hornet", null)[2].list[2], "BRIGHT listens for where the energy sits, whatever moves it.");
  for (const s of lessonSteps("Reese", { knobs: ["filter cutoff", "env / out decay"], cut: true })) {
    for (const t of [s.h, ...(s.p || []), ...(s.list || []), s.try]) voiced(t);
  }
  assert.equal(lessonPlay("Reese", false, false), "Play Reese");
  assert.equal(lessonPlay("Reese", true, false), "Play Reese through it");
  assert.equal(lessonPlay("Reese", true, true), "Stop");
  assert.equal(stepOf(1, 3), "2 of 3");
  for (const [r, f] of [["after", true], ["silent", true], ["vet", true], ["no_tree", true], ["silent", false], ["vet", false], ["no_tree", false]]) {
    const said = lessonTrouble("Reese", r, f);
    voiced(said);
    assert.ok(said.includes("Reese"), said);
  }
  assert.ok(lessonTrouble("Reese", "after", true).includes("no room for one more module"));
  assert.ok(lessonSteps("Reese", null, true)[0].p[0].startsWith("This is Reese’s face"));
  assert.ok(!lessonTrouble("Reese", "vet", true).includes("safety"));
});

test("AUDIO IN says which input it reads, or why it has none, in the voice", () => {
  // The slot is the engine's (from 0); the line counts from 1, as a desk does.
  assert.equal(inputLine("live", 0, "Fake Mic A"), "1 · Fake Mic A");
  assert.equal(inputLine("meter", 1, "Interface"), "2 · Interface · meter only");
  assert.equal(inputLine("unplugged", 2, "USB mic"), "3 · USB mic · unplugged");
  assert.equal(inputLine("empty", 4), "5 · nothing plugged in");
  assert.equal(inputName(2), "input 3");
  assert.equal(inputLineName("1 · Fake Mic A"), "Input 1 · Fake Mic A");
  // A tooltip is a name and what it does, at most eight words.
  for (const s of Object.values(INPUT_TIPS)) {
    voiced(s);
    assert.ok(s.split(/\s+/).length <= 8, s);
  }
  for (const s of Object.values(INPUT_MENU)) voiced(s);
  // The approved word is "input", not "device" (voice.md's word table).
  for (const s of [...Object.values(INPUT_SAID), ...Object.values(INPUT_TIPS), inputLine("empty", 0)]) {
    assert.doesNotMatch(s, /device/, s);
  }
  assert.equal(inputLine("refused", 0), "input refused");
  assert.equal(inputLine("unasked", 0), "no input yet");
  assert.equal(inputRow(1, "Interface"), "2 · Interface");
  for (const s of Object.values(INPUT_SAID)) voiced(s);
  for (const s of Object.values(INPUT_SILK)) {
    voiced(s);
    // Silk: one to three words, a lowercase source, no punctuation.
    assert.ok(s.split(" ").length <= 3 && s === s.toLowerCase() && !/[.,:!?]/.test(s), s);
  }
  for (const s of [inputGone("Fake Mic A"), inputBack("Fake Mic A"), clipCapturing("Fake Mic A", 6), clipArmed("Fake Mic A", 6), inputLine("opening", 0, "Fake Mic A")]) voiced(s);
  // A toast is at most two sentences.
  for (const s of Object.values(INPUT_SAID)) assert.ok(s.split(/[.…] /).length <= 2, s);
  // The refusal says why and what to do; monitoring on says to use headphones.
  assert.match(INPUT_SAID.refused, /refused/);
  assert.match(INPUT_SAID.refused, /ASK AGAIN/);
  assert.match(INPUT_SAID.monitorOn, /headphones/);
});

test("the model's guess says why in its own words, its forecast with a word, and when it may not help", () => {
  const nice = (s) => ({ n_reverb: "reverbs", n_drive: "drive & fold" })[s] || s;
  const dark = { control: "Bright", word: "dark", coordinate: null, moved: -1.06, part: 0.2, style: 0 };
  const drive = { control: null, word: null, coordinate: "n_drive", moved: 1, part: 0.1, style: 0 };
  assert.equal(guessWhy(dark, nice), "it moves toward dark, as your picks lean");
  assert.equal(guessWhy(drive, nice), "your picks lean toward more drive & fold");
  assert.equal(guessWhy({ ...drive, moved: -1 }, nice), "your picks lean toward less drive & fold");
  assert.equal(guessWhy(null), null);
  assert.equal(guessLine({ why: dark, p: 0.59, lcb: 0.02 }, "patch", nice), "it moves toward dark, as your picks lean · 59% · leaning");
  // Ranked by a lower bound that can be under zero: said, not hidden.
  assert.equal(guessLine({ why: dark, p: 0.53, lcb: -0.1 }, "patch", nice), "it moves toward dark, as your picks lean · 53% · a hunch · it may not help");
  // An empty patch is guessed against the pool's average sound.
  assert.equal(guessLine({ why: null, p: 0.73, lcb: 0.3 }, "pool", nice), "no part of it leans your way · 73% over your pool’s average · fairly sure");
  for (const g of [{ why: dark, p: 0.59, lcb: 0.02 }, { why: drive, p: 0.4, lcb: -1 }]) voiced(guessLine(g, "patch", nice));
});

test("the guess's refusals: nothing before the warm start, words for the rest", () => {
  assert.equal(guessRefusal({ reason: "no_taste" }), null);
  assert.equal(guessRefusal({ reason: "no_patch" }), null);
  assert.equal(guessRefusal({ reason: "full" }), "no guess: nothing more fits, so a module has to come out first");
  assert.equal(guessRefusal({ reason: "unmeasured" }), "no guess yet: it hasn’t heard this patch");
  assert.equal(guessRefusal({ guesses: [], skipped: 3, rendered: 4, planned: 4 }), "no guess left here: every module that fits was skipped");
  assert.equal(guessRefusal({ guesses: [], skipped: 0, rendered: 6, planned: 6 }), "no guess: none of the modules that fit here passed the safety check");
  // Time ran out before anything was heard: not a verdict on the modules.
  assert.equal(guessRefusal({ guesses: [], skipped: 0, rendered: 0, planned: 6 }), "no guess yet: it has not heard the modules that fit here");
  assert.equal(guessRefusal({ guesses: [{}], skipped: 0 }), null);
  for (const r of ["full", "unmeasured"]) voiced(guessRefusal({ reason: r }));
});

test("a cable's measured level reads in decibels, or nothing at the probe's floor", () => {
  assert.equal(levelWord(-14.2), "−14 dB");
  assert.equal(levelWord(3.6), "4 dB");
  assert.equal(levelWord(-120), "nothing");
  assert.equal(levelWord(null), "nothing");
});

test("CAPTURE says how long its take is, and what recording did, in the voice", () => {
  assert.equal(takeLine(0), "no take yet");
  assert.equal(takeLine(2.36), "take · 2.4 s");
  assert.equal(takeLanded(3.2), "Recorded 3.2 s into CAPTURE.");
  for (const s of Object.values(TAKE_SILK)) {
    voiced(s);
    assert.ok(s.split(" ").length <= 3 && s === s.toLowerCase(), s);
  }
  for (const s of Object.values(TAKE_TIPS)) {
    voiced(s);
    assert.ok(s.split(/\s+/).length <= 8, s);
  }
  for (const s of [...Object.values(TAKE_SAID), ...Object.values(TAKE_ERRORS), takeRolling(4), takeAgain("Mic Loop", 4), takeReadmitted("Mic Loop")]) {
    voiced(s);
    assert.ok(s.split(/[.…] /).length <= 2, s);
  }
  // While RECORD rolls its button reads STOP, so that is what is lit.
  assert.match(TAKE_SAID.empty, /while STOP is lit/);
  // Every code the worklet sends has its own sentence, and each says that
  // nothing was recorded or changed.
  assert.deepEqual(Object.keys(TAKE_ERRORS).sort(), ["failed", "no_capture"]);
  for (const s of Object.values(TAKE_ERRORS)) assert.match(s, /nothing (was recorded|changed)/);
  // An input that didn't open says what to do about RECORD (and the one with
  // nothing to do, that nothing was recorded).
  for (const s of Object.values(TAKE_INPUT)) {
    voiced(s);
    assert.ok(s.split(/[.…] /).length <= 2, s);
    assert.match(s, /RECORD|nothing was recorded/);
  }
  assert.match(TAKE_INPUT.refused, /refused/);
});

test("where the model view's tag has no room for the stars and the cuts, what it leaves out is only those, and never leaves it saying 0 picks", () => {
  const parts = (k) => modelTagParts({ fitted: true, ...k });
  assert.deepEqual(parts({ picks: 1280, stars: 114, cuts: 112 }), ["what it believes, from 1280 picks", ", 114 stars, and 112 cuts"]);
  assert.deepEqual(parts({ picks: 1, stars: 2 }), ["what it believes, from 1 pick", modelTag({ fitted: true, picks: 1, stars: 2 }).slice("what it believes, from 1 pick".length)]);
  assert.deepEqual(parts({ picks: 18 }), ["what it believes, from 18 picks", ""]);
  assert.deepEqual(parts({ picks: 0, stars: 3 }), [modelTag({ fitted: true, stars: 3 }), ""]);
  assert.deepEqual(modelTagParts({ fitted: false, left: 4 }), [modelTag({ fitted: false, left: 4 }), ""]);
  for (const k of [{ picks: 3, stars: 1, cuts: 2 }, { picks: 2, cuts: 1 }]) assert.equal(parts(k).join(""), modelTag({ fitted: true, ...k }));
});

test("the model view's tag says what it believes, from the counts TASTE's line uses, or that it is still guessing", () => {
  assert.equal(modelTag({ fitted: true, picks: 18 }), "what it believes, from 18 picks");
  assert.equal(modelTag({ fitted: true, picks: 1, stars: 2, cuts: 1 }), "what it believes, from 1 pick, 2 stars, and 1 cut");
  assert.equal(modelTag({ fitted: false, left: 4 }), "still guessing · 4 more picks and it fits");
  assert.equal(modelTag({ fitted: false, left: 1 }), "still guessing · 1 more pick and it fits");
  assert.equal(modelTag({ fitted: false, left: 0 }), "still guessing · fitting your taste…");
  for (const s of [modelTag({ fitted: true, picks: 3 }), modelTag({ fitted: false, left: 2 }), modelTag({})]) {
    voiced(s);
    assert.ok(!/\blens\b/i.test(s), `the model view, never a lens: ${s}`);
  }
});

test("before a pick, the model view says on the card it favours how sure it is, as the line after the pick does", () => {
  assert.equal(pairGuess(0.72), "it guesses this · 72% · fairly sure");
  assert.equal(pairGuess(0.62), "it guesses this · 62% · leaning");
  assert.equal(pairGuess(0.5), "it guesses this · 50% · a hunch");
  voiced(pairGuess(0.6));
  assert.ok(!/\blens\b/.test(pairGuess(0.6)));
});

test("PATCH's readout names the PERFORM controls that turn a knob, from the measured wiring", () => {
  assert.equal(turnedBy(["Bright", "Space"], "cutoff"), "BRIGHT and SPACE turn this cutoff");
  assert.equal(turnedBy(["Bright"], "cutoff"), "BRIGHT turns this cutoff");
  assert.equal(turnedBy([], "cutoff"), "");
  assert.equal(turnsItsKnobs([["Bright", ["cutoff", "res"]], ["Space", ["decay"]], ["Snap", []]]), "BRIGHT turns its cutoff and res; SPACE turns its decay");
  assert.equal(turnsItsKnobs([]), "");
  voiced(turnedBy(["Bright", "Space", "Motion"], "cutoff"));
});

/** ◇'s line through a run of deals, from no rule read: the words each deal
 *  shows (its `text`, or null where the line stays as it was) and whether
 *  it carries the check's mark. */
function ruleLines(methods) {
  let rule = null;
  return methods.map((m) => {
    const line = dealRule(m, rule);
    rule = line.rule;
    return line.said ? `${line.said.text}${line.check ? " [check]" : ""}` : null;
  });
}

test("◇ states the default rule on every pair, and a check under it reads as the default", () => {
  const RANDOM = DEAL_RULE.random.text;
  assert.equal(RANDOM, "◇ random pair · a fair test");
  assert.deepEqual(ruleLines(["random", "random", "random"]), [RANDOM, RANDOM, RANDOM]);
  // A "check" reaching the page under Random is not a change of rule.
  assert.deepEqual(ruleLines(["random", "check", "random"]), [RANDOM, RANDOM, RANDOM]);
  const after = dealRule("check", "random");
  assert.equal(after.rule, "random", "a check never becomes the rule");
  assert.equal(after.said, DEAL_RULE.random);
  assert.equal(after.check, false);
  // The default's title says every pair, and not one in ten.
  assert.match(DEAL_RULE.random.title, /every pair is dealt at random/);
  assert.doesNotMatch(DEAL_RULE.random.title, /one pair in ten/);
});

test("◇ under a choosing rule names it, and marks a scheduled check as the fair test it is", () => {
  const CHECK = `${DEAL_RULE.check.text} [check]`;
  assert.deepEqual(ruleLines(["bald", "check", "bald"]), ["chosen where it’s least sure", CHECK, "chosen where it’s least sure"]);
  assert.deepEqual(ruleLines(["thompson", "check", "check", "thompson"]), ["chosen from its best guesses", CHECK, CHECK, "chosen from its best guesses"]);
  assert.equal(DEAL_RULE.check.text, "◇ fair test · dealt at random");
  assert.match(DEAL_RULE.check.title, /one pair in ten/);
  for (const m of ["bald", "thompson"]) assert.match(DEAL_RULE[m].title, /About one pair in ten is dealt at random instead/);
  // The rule read is the last deal's that was not a check: a check under
  // bald keeps bald, and the next rule replaces it.
  assert.equal(dealRule("check", "bald").rule, "bald");
  assert.deepEqual(ruleLines(["random", "bald", "check", "random", "check"]), [
    DEAL_RULE.random.text, DEAL_RULE.bald.text, CHECK, DEAL_RULE.random.text, DEAL_RULE.random.text,
  ]);
});

test("◇ before any rule is read, and for a method it has no words for", () => {
  // A check first (an engine's first deal never is one) is said as a check.
  const first = dealRule("check", null);
  assert.equal(first.rule, null);
  assert.equal(first.said, DEAL_RULE.check);
  assert.equal(first.check, true);
  // A method with no words leaves the line as it was, and is the rule read,
  // so a check after it is said as a check.
  const odd = dealRule("ucb", "random");
  assert.deepEqual(odd, { rule: "ucb", said: null, check: false });
  assert.equal(dealRule("check", "ucb").said, DEAL_RULE.check);
  assert.deepEqual(ruleLines(["random", "ucb", "random"]), [DEAL_RULE.random.text, null, DEAL_RULE.random.text]);
  for (const k of Object.keys(DEAL_RULE)) {
    voiced(DEAL_RULE[k].text);
    voiced(DEAL_RULE[k].title);
  }
});

test("the job slot's estimate: about N s to the nearest 5, minutes from one, almost done under 3 s", () => {
  assert.equal(jobEta(40_000), "about 40 s");
  assert.equal(jobEta(42_400), "about 40 s");
  assert.equal(jobEta(42_500), "about 45 s");
  assert.equal(jobEta(59_999), "about 60 s", "under a minute is still seconds");
  assert.equal(jobEta(60_000), "about 1 min");
  assert.equal(jobEta(89_999), "about 1 min");
  assert.equal(jobEta(90_000), "about 2 min");
  assert.equal(jobEta(600_000), "about 10 min");
  // Never under 5 s, and under 3 s it says so.
  assert.equal(jobEta(3_000), "about 5 s");
  assert.equal(jobEta(7_400), "about 5 s");
  assert.equal(jobEta(2_999), "almost done");
  assert.equal(jobEta(0), "almost done");
  assert.equal(jobEta(-500), "almost done");
  for (const ms of [3_000, 40_000, 90_000, 0]) voiced(jobEta(ms));
});

test("the job slot gives no estimate when there is none", () => {
  for (const none of [null, undefined, NaN, Infinity, -Infinity]) assert.equal(jobEta(none), "", String(none));
});

test("Reset asks with the counts, and says what stays", () => {
  assert.equal(
    resetQuestion({ picks: 2, stars: 0, cuts: 0, generations: 0, saved: 1 }),
    "Reset your taste? Your 2 picks, 0 stars, 0 cuts, and 0 generations are forgotten, with every sound you haven’t saved. " +
      "Your 1 saved sound stays. A copy of your taste downloads first.",
  );
  assert.equal(
    resetQuestion({ picks: 1, stars: 1, cuts: 1, generations: 1, saved: 3 }),
    "Reset your taste? Your 1 pick, 1 star, 1 cut, and 1 generation are forgotten, with every sound you haven’t saved. " +
      "Your 3 saved sounds stay. A copy of your taste downloads first.",
  );
  // Nothing saved: the bank starts afresh, and nothing is said to stay.
  assert.equal(
    resetQuestion({ picks: 12, stars: 4, cuts: 2, generations: 3, saved: 0 }),
    "Reset your taste? Your 12 picks, 4 stars, 2 cuts, and 3 generations are forgotten, and the bank starts afresh. " +
      "A copy of your taste downloads first.",
  );
  assert.equal(
    resetQuestion(),
    "Reset your taste? Your 0 picks, 0 stars, 0 cuts, and 0 generations are forgotten, and the bank starts afresh. " +
      "A copy of your taste downloads first.",
  );
  for (const saved of [0, 1, 2]) voiced(resetQuestion({ picks: 1, saved }));
});

// The rack's words for each knob, read from the grammar's rack description
// itself (auracle-grammar's describe.rs, and the site lists it draws on), so
// a label renamed there, or a knob added, fails here until KNOB_LABELS says
// the same. A change to the crates runs this file in CI's Web job too.
const rust = (rel) => readFileSync(new URL(`../../../crates/auracle-grammar/src/${rel}`, import.meta.url), "utf8");
function describedLabels() {
  const src = rust("describe.rs");
  const steps = [...rust("prior.rs").match(/pub const STEPS_SITES: &\[&str\] = &\[([^\]]*)\]/)[1].matchAll(/"(\w+)"/g)].map((m) => m[1]);
  const hold = rust("term.rs").match(/ModOp::Hold => &\["(\w+)"\]/)[1];
  const out = new Map();
  const put = (site, label) => {
    assert.ok(!out.has(site) || out.get(site) === label, `${site} is drawn as both ${out.get(site)} and ${label}`);
    out.set(site, label);
  };
  const calls = [...src.matchAll(/knob_[ce]\(\s*(?:key|"amp")\s*,\s*([^,]+?)\s*,\s*("[^"]*"|&format!\(\s*"[^"]*")/g)];
  assert.ok(calls.length > 80, `describe.rs's knobs read (${calls.length})`);
  for (const [, siteArg, labelArg] of calls) {
    // A label drawn with its setting ("root · {}") is the knob's name before it.
    const label = labelArg.replace(/^&format!\(\s*/, "").slice(1, -1).split(" · ")[0];
    if (siteArg === "STEPS_SITES[3 + i]") {
      assert.equal(label, "step {}");
      steps.slice(3).forEach((s, i) => put(s, `step ${i + 1}`));
      continue;
    }
    const at = siteArg.match(/^STEPS_SITES\[(\d)\]$/);
    const site = siteArg === "sites[0]" ? hold : at ? steps[Number(at[1])] : siteArg.match(/^"(\w+)"$/)?.[1];
    assert.ok(site, `a site describe.rs draws that this test cannot read: ${siteArg}`);
    put(site, label);
  }
  const oct = src.match(/fn knob_oct[\s\S]*?#(\w+)"[\s\S]*?label: "([^"]+)"/);
  put(oct[1], oct[2]);
  return out;
}

/** The title of every module the rack draws, from describe.rs and, for the
 *  modulation's shapers and pairs, their labels in term.rs. */
function rackTitles() {
  const src = rust("describe.rs");
  const labels = (kind) => [...rust("term.rs").match(new RegExp(`impl ${kind} \\{[\\s\\S]*?fn label\\(self\\)[^{]*\\{([\\s\\S]*?)\\n    \\}`))[1].matchAll(/=> "([^"]+)"/g)].map((m) => m[1]);
  return new Set([
    ...[...src.matchAll(/"\w+",\s*"([^"]+)",\s*(?:vec!\[|knobs\b|Vec::new)/g)].map((m) => m[1]),
    ...[...src.matchAll(/title: "([^"]+)"/g)].map((m) => m[1]),
    ...labels("ModOp"),
    ...labels("PairOp"),
  ]);
}

test("every knob is named in the rack's words, as describe.rs draws it", () => {
  const drawn = describedLabels();
  for (const [site, label] of drawn) assert.equal(KNOB_LABELS[site], label, `#${site}`);
  assert.deepEqual(Object.keys(KNOB_LABELS).filter((s) => !drawn.has(s)), [], "sites describe.rs no longer draws");
  // By address: the site after the module's key, and a site it does not know
  // is its own name.
  assert.equal(knobLabel("node/0#cut"), "cutoff");
  assert.equal(knobLabel("node/0/m#dec"), "decay");
  assert.equal(knobLabel("node/1/m#s7"), "step 8");
  assert.equal(knobLabel("amp#attack"), "attack");
  assert.equal(knobLabel("node#mystery"), "mystery");
  assert.equal(knobLabel("node#constructor"), "constructor");
});

test("the knobs of every shipped preset's rack are named as the rack names them", () => {
  const file = JSON.parse(readFileSync(new URL("../perform-wirings.json", import.meta.url), "utf8"));
  let n = 0;
  for (const p of file.presets) {
    for (const m of p.rack.modules) {
      for (const k of m.knobs) {
        assert.equal(knobLabel(k.addr), knobName(k), `${p.name}: ${k.addr} is "${k.label}" on its rack`);
        n += 1;
      }
    }
  }
  assert.ok(n > 300, `the presets' knobs read (${n})`);
});

test("a knob's name: bare, or with its module, never with its setting", () => {
  assert.equal(knobName({ module: "filter", label: "cutoff" }), "cutoff");
  assert.equal(knobName({ module: "filter", label: "cutoff" }, true), "filter cutoff");
  assert.equal(knobName({ module: "", label: "cutoff" }, true), "cutoff");
  assert.equal(knobName({ module: "quantize", label: "root · C" }), "root");
  assert.equal(knobName({ module: "env / out", label: "Attack" }, true), "env / out attack");
});

test("a control's knobs are named bare, with the module only where two share a name", () => {
  const k = (module, label) => ({ module, label });
  assert.deepEqual(knobNames([k("filter", "cutoff"), k("filter", "resonance")]), ["cutoff", "resonance"]);
  assert.deepEqual(knobNames([k("env / out", "attack"), k("mod env", "attack"), k("mod env", "decay")]), ["env / out attack", "mod env attack", "decay"]);
  // Before the rack of the sound is known (no module): bare, both.
  assert.deepEqual(knobNames([k("", "cutoff"), k("", "cutoff")]), ["cutoff", "cutoff"]);
});

test("a control's caption names two knobs, or one and how many more, and never says a word twice", () => {
  assert.equal(knobCaption([]), "");
  assert.equal(knobCaption(["cutoff"]), "cutoff");
  assert.equal(knobCaption(["cutoff", "resonance"]), "cutoff · resonance");
  assert.equal(knobCaption(["mod depth", "lfo rate", "chorus rate", "depth"]), "mod depth · lfo rate +2");
  // Two that would run past the line's 24 characters: one, and how many more.
  assert.equal(knobCaption(["wavefolder mod depth", "vco mod depth"]), "wavefolder mod depth +1");
  // Two filters' cutoffs (the same module's name and the knob's), and two
  // known only by their name: one, and how many more. It read "cut · cut +1".
  assert.equal(knobCaption(["filter cutoff", "filter cutoff", "mix"]), "filter cutoff +2");
  assert.equal(knobCaption(["cutoff", "cutoff", "mix"]), "cutoff +2");
  // A word shared, not the whole name: "chorus rate · lfo rate" says rate twice.
  assert.equal(knobCaption(["chorus rate", "lfo rate"]), "chorus rate +1");
  assert.equal(knobCaption(["mod depth", "depth"]), "mod depth +1");
  // A module's name is no word of its own ("env / out": the slash is not
  // shared).
  assert.equal(knobCaption(["a / b", "c / d", "e"]), "a / b · c / d +1");
  // Every caption from a long name fits the line.
  for (const names of [["pitch shift mod depth", "x", "y", "z"], ["compressor threshold", "a", "b", "c"]]) {
    assert.ok(knobCaption(names).length <= CAPTION_CHARS, knobCaption(names));
  }
});

test("a caption that takes two lines on a phone breaks between its knobs, or between a knob's module and its name, and every part fits a line", () => {
  assert.deepEqual(captionParts("decay · chorus rate +2", "decay"), ["decay ·", "chorus rate +2"]);
  assert.deepEqual(captionParts("filter resonance +1", "resonance"), ["filter", "resonance +1"]);
  assert.deepEqual(captionParts("env / out attack +3", "attack"), ["env / out", "attack +3"]);
  assert.deepEqual(captionParts("filter 1 cutoff +1", "cutoff"), ["filter 1", "cutoff +1"]);
  // One knob by its own name, or by a name with no label known: one part.
  assert.deepEqual(captionParts("mod depth +2", "mod depth"), ["mod depth +2"]);
  assert.deepEqual(captionParts("cutoff"), ["cutoff"]);
  assert.deepEqual(captionParts(""), [""]);
  // Two knobs that would not each stand on a line: the first, and how many more.
  assert.equal(knobCaption(["depth", "flanger rate", "a", "b"]), "depth +3");
  assert.equal(knobCaption(["filter 1 cutoff", "mix", "a"]), "filter 1 cutoff +2");
  // Every caption a rack can give, from the grammar's own words: any one or
  // two knobs, bare or with any module, numbered or not, and up to two more
  // (a control turns at most four knobs). Its text is its parts in a line.
  const labels = [...new Set(Object.values(KNOB_LABELS))];
  const titles = [...rackTitles()];
  assert.ok(titles.length > 30 && titles.includes("pitch shift"), `the rack's titles read: ${titles.join(", ")}`);
  const names = labels.flatMap((label) => [{ module: "", label }, ...titles.flatMap((t) => [t, `${t} 2`]).map((module) => ({ module, label }))]);
  const long = new Set();
  const held = (caption, label) => {
    const parts = captionParts(caption, label);
    assert.equal(parts.join(" "), caption);
    for (const part of parts) if (part.length > CAPTION_LINE) long.add(`${part} (${caption})`);
  };
  for (const a of names) {
    const first = knobName(a, true);
    for (const more of [[], ["x"], ["x", "x"], ["x", "x", "x"]]) held(knobCaption([first, ...more.map((_, i) => `${first}${i}`)]), knobName(a));
    for (const label of labels) held(knobCaption([first, label, "x", "y"]), knobName(a));
  }
  assert.deepEqual([...long], [], "parts longer than a line");
});

test("a line of phrases breaks between them: its mark keeps to its word, each separator to the phrase before it", () => {
  assert.equal(keepTogether(DEAL_RULE.random.text), "◇\u00a0random pair\u00a0· a fair test");
  assert.equal(keepTogether(DEAL_RULE.check.text), "◇\u00a0fair test\u00a0· dealt at random");
  // Nothing to keep together: the words as they were.
  assert.equal(keepTogether(DEAL_RULE.bald.text), DEAL_RULE.bald.text);
  // Read as text, the line is the words it was.
  for (const { text } of Object.values(DEAL_RULE)) assert.equal(keepTogether(text).replace(/\u00a0/g, " "), text);
});

test("two modules of one title say which is which, counted left to right as the rack lays them out", () => {
  // Root-first, depth-first, as the rack describes a patch: the farther
  // from OUT (`column`), the earlier in the sound's path.
  const out = { key: "node", title: "filter", column: 0 };
  const first = { key: "node/0/0", title: "filter", column: 2 };
  const vco = { key: "node/0/0/0", title: "vco", column: 3 };
  const amp = { key: "amp", title: "env / out", column: 0 };
  const rack = [amp, out, first, vco];
  assert.equal(placeTitle(first, rack), "filter 1");
  assert.equal(placeTitle(out, rack), "filter 2");
  // One of its title: its title alone.
  assert.equal(placeTitle(vco, rack), "vco");
  assert.equal(placeTitle(amp, rack), "env / out");
  // One column (two LFOs on one slot's chain): the rack's own order.
  const a = { key: "node/m/0", title: "lfo", column: 1 };
  const b = { key: "node/m/1", title: "lfo", column: 1 };
  assert.deepEqual([placeTitle(a, [out, a, b]), placeTitle(b, [out, a, b])], ["lfo 1", "lfo 2"]);
});

test("the longest a knob's value gets is found anywhere on its travel, its last thousandths included", () => {
  // A cutoff: "893 Hz", then "1.06 kHz", then "20.0 kHz".
  const hz = (x) => { const f = 20 * 1000 ** x; return f < 1000 ? `${f.toFixed(0)} Hz` : `${(f / 1000).toFixed(f < 10000 ? 2 : 1)} kHz`; };
  assert.equal(longestOf(hz).length, "1.06 kHz".length);
  // A sustain is nine characters only under a hundredth of its travel
  // (−119.5 dB to −100.0 dB), just over silence.
  const sustain = (x) => (x <= 0.001 ? "−∞ dB" : `${(40 * Math.log10(x)).toFixed(1)} dB`.replace("-", "−"));
  assert.equal(longestOf(sustain).length, "−119.5 dB".length);
  // One value all along is its own longest.
  assert.equal(longestOf(() => "50%"), "50%");
});

test("a rack's knobs are named with their module numbered where it has two of a title, the same names every place reads", () => {
  const lfo = (key, column, addrs) => ({ key, title: "lfo", column, knobs: addrs.map((a) => ({ addr: a, label: a.split("#")[1] })) });
  const rack = [
    { key: "amp", title: "env / out", column: 0, knobs: [{ addr: "amp#attack", label: "attack" }] },
    { key: "node", title: "filter", column: 1, knobs: [{ addr: "node#cut", label: "cutoff" }] },
    lfo("node/m/0", 3, ["node/m/0#rate"]),
    lfo("node/m/1", 3, ["node/m/1#rate"]),
  ];
  assert.deepEqual(rackKnobNames(rack), [
    ["amp#attack", "env / out", "attack"],
    ["node#cut", "filter", "cutoff"],
    ["node/m/0#rate", "lfo 1", "rate"],
    ["node/m/1#rate", "lfo 2", "rate"],
  ]);
  // Two LFOs' rates on one control: each said with its number, never "lfo
  // rate" twice, and the caption the first and how many more.
  const names = knobNames(rackKnobNames(rack).slice(2).map(([, module, label]) => ({ module, label })));
  assert.deepEqual(names, ["lfo 1 rate", "lfo 2 rate"]);
  assert.equal(knobCaption(names), "lfo 1 rate +1");
  // No rack: no names; a module with no title or label is named "".
  assert.deepEqual(rackKnobNames(null), []);
  assert.deepEqual(rackKnobNames([{ key: "x", column: 0, knobs: [{ addr: "x#k" }] }]), [["x#k", "", ""]]);
});
