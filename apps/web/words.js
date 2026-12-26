// Sentences the instrument builds from what the engine reports, rather than
// writes once, and the platform's own names for its keys. Pure (no DOM, no
// state), so tests/words.test.mjs holds them to www/brand/voice.md: plain
// sentences, digits, no em dashes, a word beside every percentage, each
// outcome said as what actually happened, and each platform's own key.

/** n and its noun, singular or plural: "1 pick", "52 picks". */
export function count(n, one, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

/** A probability as the whole percentage the app prints. */
export function pctOf(p) {
  return Math.round(Math.max(0, Math.min(1, Number(p) || 0)) * 100);
}

/** How sure a percentage reads, on the one scale voice.md gives the model:
 *  a hunch · leaning · fairly sure. It reads the printed percentage's distance
 *  from an even 50%, so the word and the number beside it never disagree:
 *  46–54% is a hunch, 55–69% (or 31–45%) leaning, 70% and over (or 30% and
 *  under) fairly sure. How wide the model's own doubt is stays with the
 *  marks that draw it (the bank row's block, TASTE's whiskers). */
export function sureWord(p) {
  const d = Math.abs(pctOf(p) - 50);
  return d < 5 ? "a hunch" : d < 20 ? "leaning" : "fairly sure";
}

/** A prediction, never a bare number: "59% · leaning". */
export function guessLabel(p) {
  return `${pctOf(p)}% · ${sureWord(p)}`;
}

/** The forecast for a pair, in the model's voice, once you have picked:
 *  "it guessed this · 72% · fairly sure", or for a miss the side it guessed,
 *  at the probability it gave that side: "it guessed the other · 62% ·
 *  leaning". `pChosen` is its forecast for the sound you picked. */
export function forecastLine(pChosen) {
  const hit = pChosen >= 0.5;
  const p = hit ? pChosen : 1 - pChosen;
  return `it guessed ${hit ? "this" : "the other"} · ${guessLabel(p)}`;
}

/** The longest line it can be (set in mono): EVOLVE's foot keeps room for it
 *  while there is none, so its arrival moves nothing. */
export const FORECAST_LONGEST = [0, 0.4, 0.5, 0.6, 1].map(forecastLine).reduce((a, b) => (b.length > a.length ? b : a));

/** The same guess before you pick, under the model view (⌥), on the card it
 *  favours: "it guesses this · 62% · leaning". `p` is the probability it
 *  gives that card (`WasmEngine::duel_pred`, or one minus it for B). */
export function pairGuess(p) {
  return `it guesses this · ${guessLabel(p)}`;
}

/** The model view's tag (⌥): what it believes and from what, from the same
 *  counts as TASTE's line (`fittedFrom`), so the two never disagree. */
export function modelTag({ fitted = false, picks = 0, stars = 0, cuts = 0, left = 0 } = {}) {
  if (fitted) {
    const parts = [count(picks, "pick")];
    if (stars) parts.push(count(stars, "star"));
    if (cuts) parts.push(count(cuts, "cut"));
    return `what it believes, from ${series(parts)}`;
  }
  return left > 0 ? `still guessing · ${count(left, "more pick")} and it fits` : "still guessing · fitting your taste…";
}

/** `modelTag` in two parts: the words the tag always shows, and the rest (the
 *  stars and the cuts), which it leaves to a screen reader and to TASTE's
 *  line where a phone has no room for them. Together they are `modelTag`. */
export function modelTagParts(k = {}) {
  const all = modelTag(k);
  const brief = modelTag({ ...k, stars: 0, cuts: 0 });
  return k.picks > 0 && all.startsWith(brief) ? [brief, all.slice(brief.length)] : [all, ""];
}

/** TAUGHT's tooltip: everything it learned from, by kind. */
export function taughtTitle({ picks = 0, stars = 0, cuts = 0 } = {}) {
  return `${count(picks, "pick")} · ${count(stars, "star")} · ${count(cuts, "cut")}`;
}

/** The same counts in a sentence: "52 picks, 4 stars, and 2 cuts". */
export function taughtSentence({ picks = 0, stars = 0, cuts = 0 } = {}) {
  return series([count(picks, "pick"), count(stars, "star"), count(cuts, "cut")]);
}

/** The kinds in a taste file's log (`log.observations`, each feedback
 *  externally tagged: Duel, Stars, KeepKill), or null if it has none. */
export function kindsInLog(observations) {
  if (!Array.isArray(observations)) return null;
  const k = { picks: 0, stars: 0, cuts: 0 };
  for (const o of observations) {
    const f = o && o.feedback && typeof o.feedback === "object" ? Object.keys(o.feedback)[0] : "Duel"; // voice: name
    if (f === "Stars") k.stars += 1;
    else if (f === "KeepKill") k.cuts += 1;
    else k.picks += 1;
  }
  return k;
}

/** Reset your taste's question (⌘K's Reset your taste…): what it forgets, counted by
 *  kind, and what it keeps. `picks`, `stars` and `cuts` are TAUGHT's
 *  (main.js `taughtKinds`, a pick still in its undo window among them),
 *  `generations` the engine's count and `saved` how many saved sounds stay.
 *  The crashed engine's question names no counts, and is main.js's. */
export function resetQuestion({ picks = 0, stars = 0, cuts = 0, generations = 0, saved = 0 } = {}) {
  const forgotten = `Your ${count(picks, "pick")}, ${count(stars, "star")}, ${count(cuts, "cut")}, and ${count(generations, "generation")} are forgotten`;
  return saved > 0
    ? `Reset your taste? ${forgotten}, with every sound you haven’t saved. ` +
        `Your ${count(saved, "saved sound stays", "saved sounds stay")}. A copy of your taste downloads first.`
    : `Reset your taste? ${forgotten}, and the bank starts afresh. A copy of your taste downloads first.`;
}

// What each walk of a generation that joined nothing came back as, from the
// engine's reason for it (`RefineOutcome` in engine.rs, posted per walk by
// worker.js `genLanded`).
//   no_move          the walk ended where it started, or on a patch with the
//                    same sound
//   duplicate        it landed on a sound the pool already holds
//   not_admitted     a new sound that did not pass the vet, or did not rate
//                    above the sound it would replace (the lowest-rated one
//                    not kept, `Candidate::kept`: `admit_refined`'s bar), so
//                    it was not kept
//   outside_support  its seed is somewhere the walk cannot start from
function tally(reasons) {
  const t = { no_move: 0, duplicate: 0, not_admitted: 0, outside_support: 0, other: 0 };
  for (const r of reasons || []) {
    if (r in t) t[r] += 1;
    else t.other += 1;
  }
  return t;
}

/** What a generation that kept children says at its end, by count:
 *  *Generation 3: 4 new sounds, 4 replaced.* (`stopped`: *Generation 3,
 *  stopped: 2 new, 2 replaced.*; `away`, the generation that ended as the
 *  session came back: *While you were away: …*). `kept` is the children now
 *  in the pool, and `replaced` the older sounds they displaced; with none
 *  replaced the second half is left out. A child bred and replaced in the
 *  same generation is in neither (the bank says how many under NEW:
 *  `belowNote`). `kept` null (an `away` generation whose children cannot be
 *  counted) says what was replaced alone. The names of what was replaced are
 *  in the pool's REPLACED fold, which the message's WHAT HAPPENED? button
 *  opens. */
export function generationLanded(gen, kept, replaced, { stopped = false, away = false } = {}) {
  const head = away ? "While you were away" : stopped ? `Generation ${gen}, stopped` : `Generation ${gen}`;
  if (kept == null) return `${head}: ${count(replaced, "sound")} replaced.`;
  // A stopped one says "2 new, 2 replaced", two digits beside its button.
  const new_ = stopped && replaced ? `${kept} new` : count(kept, "new sound");
  return `${head}: ${new_}${replaced ? `, ${replaced} replaced` : ""}.`;
}

/** A generation that bred children and kept none. A stop, or a replaced
 *  sound, goes the way of the other empty generations. */
export function generationNoneRated(gen, n, { stopped = false, replaced = 0 } = {}) {
  const head = stopped ? `Generation ${gen}, stopped` : `Generation ${gen}`;
  if (replaced) return `${head}: no new sounds, ${replaced} replaced.`;
  return n === 1 ? `${head}: the one sound it bred rated too low.` : `${head}: none of the ${n} rated above what it would replace.`;
}

/** The toast for a generation that put nothing into the pool. `reasons` is
 *  one engine reason per walk that came back without a child: every walk of
 *  a generation that ran to its end, only the walks that came back before a
 *  stop. `replaced` is how many sounds its end replaced: then it says only
 *  that (*Generation 3: no new sounds, 2 replaced.*), the reasons left out;
 *  else why nothing joined. */
export function emptyGeneration(gen, reasons, { stopped = false, replaced = 0 } = {}) {
  const list = reasons || [];
  const n = list.length;
  const t = tally(list);
  const head = stopped ? `Generation ${gen}, stopped` : `Generation ${gen}`;
  if (replaced) return `${head}: no new sounds, ${replaced} replaced.`;
  if (n === 0) {
    return stopped
      ? `Generation ${gen} stopped before it bred anything. The pool is as it was.`
      : `Generation ${gen}: nothing joined the pool.`;
  }
  const before = stopped ? " before it stopped" : "";
  if (t.outside_support === n) {
    return stopped ? `${head}: knobs on their stops, or patches too deep.` : `Generation ${gen} bred nothing: knobs on their stops, or patches too deep.`;
  }
  if (t.no_move === n) {
    if (!stopped) return `Generation ${gen} changed nothing. Pick more pairs, then retry.`;
    return n === 1 ? `${head}: 1 walk changed nothing. Pick more pairs first.` : `${head}: ${n} walks changed nothing. Pick more pairs.`;
  }
  if (t.not_admitted === n) return generationNoneRated(gen, n, { stopped });
  if (t.duplicate === n) {
    return `Generation ${gen}${stopped ? " stopped" : ""}: ${n} ${n === 1 ? "was" : "were"} bred${before}, but ${n === 1 ? "it matched a sound" : "each matched a sound"} already in the pool.`;
  }
  const parts = [];
  if (t.not_admitted) parts.push(`${t.not_admitted} too low`);
  if (t.duplicate) parts.push(`${t.duplicate} ${t.duplicate === 1 ? "a repeat" : "repeats"}`);
  if (t.no_move) parts.push(`${t.no_move} unchanged`);
  if (t.outside_support) parts.push(`${t.outside_support} couldn’t start`);
  if (t.other && parts.length === 0) parts.push(`${count(t.other, "walk")} bred nothing`);
  return `${head}: ${parts.join(", ")}.`;
}

/** What a message says it replaced, by name: *It replaced Soft Wash.*, *…
 *  Soft Wash and Tin Bell.*, *… Soft Wash and 2 more.* (with a leading
 *  space, or "" for none). `asCount`, for a message whose one button is
 *  something else and whose names are in the pool's Replaced list: *It
 *  replaced 3 sounds.* for more than one. */
export function replacedClause(names, { asCount = false } = {}) {
  const n = names.length;
  if (n === 0) return "";
  if (n === 1) return ` It replaced ${names[0]}.`;
  if (asCount) return ` It replaced ${n} sounds.`;
  return n === 2 ? ` It replaced ${names[0]} and ${names[1]}.` : ` It replaced ${names[0]} and ${n - 1} more.`;
}

/** KEEP AS NEW's receipt: what was taught, said from what happened. A blind
 *  comparison (`edit`, the letter the edit stood under) says which side was
 *  the edit. */
export function keptSaid(name, outcome, edit) {
  const other = edit === "B" ? "A" : "B";
  if (outcome === "heard_edited") return edit ? `Kept ${name}. ${edit} was your edit, and you picked it.` : `Kept ${name} as new, and you picked it.`;
  if (outcome === "heard_original") return edit ? `Kept ${name}. ${edit} was your edit, and you picked ${other}.` : `Kept ${name} as new, and you picked the original (it learns most from that).`;
  if (outcome === "self_edited") return `Kept ${name} as your pick.`;
  return `Kept ${name} as new.`;
}

/** Why ⚡ evolve from this added nothing, from the engine's reason. `name`
 *  is the sound it walked from. `full`: when ⚡ was pressed everything on it
 *  was locked, with no empty slot to fill (patch.js `nowhereToAdd`). */
export function evolveRefusal(reason, name, { full = false } = {}) {
  const from = name ? ` from ${name}` : "";
  switch (reason) {
    case "outside_support":
      return "⚡ can’t start: a knob is on its stop, or the patch is too deep.";
    case "no_taste":
      return "Nothing to breed toward yet. Make a few picks first, then evolve.";
    case "unknown_seed":
      return `${name || "That sound"} isn’t in the pool any more: a generation replaced it.`;
    case "duplicate":
      return `⚡${from} landed on a sound the pool already holds. Try again.`;
    case "not_admitted":
      return "⚡ bred a sound that failed the vet or rated too low. Try again.";
    default:
      if (full) return "No empty modulation slot. Unlock a knob or a module first.";
      return `${name || "⚡"} came back unchanged. Try again, or loosen some locks.`;
  }
}

// ---- EVOLVE's table: how the pair was chosen ----
// The engine says, on every deal, which rule dealt the pair (`meta.method`):
// "random", "bald" or "thompson", or "check" — a pair dealt at random on the
// one-in-ten schedule rather than by the rule. It used to be shown as a ◇
// "unbiased probe" mark over the forecast line, captioned "about one duel in
// ten is dealt at random rather than by the acquisition rule". Under the
// default rule, `Acquisition::Random`, that caption was false: *every* pair is
// dealt at random, which is the reason it is the default (engine.rs). So the
// mark was hidden after five deals as saying nothing, never drawn on the deal
// after a vote (the forecast held its slot), and the rule in use went unsaid.
//
// Now the rule is stated on its own line (`#duel-rule`), where it holds its
// place while forecasts come and go above it. Under the default it is one
// fact about every pair — the model does not choose what you hear, which is
// what makes every pick a fair test of its forecast — and it does not change
// from deal to deal. The one-in-ten ◇ mark is kept for what it is true of: a
// check dealt at random under a rule that otherwise chooses.
//
// The rule is read from the deals themselves, as the method of the last deal
// that was not a scheduled check. Under `Random` the engine says "random" of
// every pair, the scheduled slot included (auracle-session's
// `the_default_rule_deals_every_pair_at_random_and_says_so` pins it); a
// "check" that reached the page under `Random` all the same would still not
// be taken for a change of rule. (An engine's first deal is never a check.)

/** The line's words for each rule, and for a check under a choosing rule. */
export const DEAL_RULE = Object.freeze({
  random: {
    text: "◇ random pair · a fair test",
    title: "The model doesn’t choose what you hear: every pair is dealt at random from the pool. That makes every pick a fair test of the guess it makes before you pick, and its forecasts in Learning are graded on them all.",
  },
  bald: {
    text: "chosen where it’s least sure",
    title: "The model dealt this pair where its guess is closest to a coin flip: the question it learns most from. About one pair in ten is dealt at random instead, as a fair test (◇).",
  },
  thompson: {
    text: "chosen from its best guesses",
    title: "The model drew two likely versions of your taste and dealt the sound each rates highest. About one pair in ten is dealt at random instead, as a fair test (◇).",
  },
  check: {
    text: "◇ fair test · dealt at random",
    title: "About one pair in ten is dealt at random rather than chosen by the model. Fair-test picks like this one grade its guesses without the chooser’s bias, in Learning.",
  },
});

/** The line for a deal whose `meta.method` is `method`, after deals that
 *  read as `rule` (the method of the last one that was not a check, or null
 *  before any). Returns the rule read with this deal counted (`rule`, kept
 *  for the next), the words to show (`said`, one of `DEAL_RULE`'s, or null
 *  for a method it has none for: the line stays as it was) and whether they
 *  are a check's (`check`, the ◇ mark's class). */
export function dealRule(method, rule = null) {
  const now = method !== "check" ? method : rule;
  // A scheduled check is only news under a rule that otherwise chooses.
  const said = DEAL_RULE[method === "check" && now !== "random" ? "check" : now || method] || null;
  return { rule: now, said, check: said === DEAL_RULE.check };
}

// ---- AUDIO IN: your input in the patch (Plan-007 task 4) ----

/** What AUDIO IN says as it asks for an input, is refused one, or loses one.
 *  Plain sentences; the silk labels on the module are `INPUT_SILK`. */
export const INPUT_SAID = Object.freeze({
  asking: "The browser will ask for your microphone. What it hears stays here.",
  refused: "The microphone was refused. Allow it, then press ASK AGAIN.",
  missing: "No input was found. Plug one in, then press ASK AGAIN.",
  failed: "The input didn’t open. Close any app using it, then press ASK AGAIN.",
  unsupported: "This browser doesn’t offer its inputs to web pages, so AUDIO IN stays silent.",
  monitorOn: "Monitoring on. Use headphones, or the speakers feed back.",
  monitorOff: "Monitoring off: your input reaches the meter, not the speakers.",
  monitorNone: "Nothing to monitor yet: AUDIO IN has no input.",
  clipNone: "Nothing to capture yet: AUDIO IN has no input.",
});

/** The labels on the AUDIO IN module: silk, set in capitals by CSS. */
export const INPUT_SILK = Object.freeze({
  monitor: "monitor",
  newClip: "new clip",
  allow: "allow input",
  askAgain: "ask again",
  headphones: "use headphones",
});

/** An input that went away, and the same one back. `label` is the browser's
 *  name for the device. */
export function inputGone(label) {
  return `${label || "The input"} was unplugged, so AUDIO IN is silent.`;
}
export function inputBack(label) {
  return `${label || "The input"} is back.`;
}

/** The clip being captured: `seconds` of `label` (Plan-007's audition clip). */
export function clipCapturing(label, seconds) {
  return `Capturing ${seconds} s from ${label || "your input"}…`;
}
/** NEW CLIP pressed: the capture waits for the input to carry a signal. */
export function clipArmed(label, seconds) {
  return `The clip starts when ${label || "your input"} hears you.`;
}

/** The AUDIO IN module's input line: which input it reads, or why none.
 *  `slot` counts from 0, as the engine's `input` knob does; it is shown
 *  from 1, as a desk numbers its inputs. `state`:
 *  - `live`: its input is open (`label` is the device);
 *  - `meter`: open for the meter only, because the keys read another input;
 *  - `unplugged`: the device it was given is gone;
 *  - `opening`: allowed, and its stream not open yet;
 *  - `empty`: no device has been given that slot;
 *  - `unasked`, `asking`, `refused`, `missing`, `failed`, `unsupported`:
 *    no input at all yet, and why. */
export function inputLine(state, slot, label) {
  const n = `${(slot | 0) + 1}`;
  switch (state) {
    case "live": return `${n} · ${label}`;
    case "meter": return `${n} · ${label} · meter only`;
    case "unplugged": return `${n} · ${label} · unplugged`;
    case "empty": return `${n} · nothing plugged in`;
    case "opening": return `${n} · ${label} · opening…`;
    case "asking": return "asking…";
    case "refused": return "input refused";
    case "missing": return "no input found";
    case "failed": return "input didn’t open";
    case "unsupported": return "no inputs in this browser";
    default: return "no input yet";
  }
}

/** An input's row in the AUDIO IN input menu: "2 · Scarlett 2i2". */
export function inputRow(slot, label) {
  return `${(slot | 0) + 1} · ${label}`;
}

/** An input the browser has not named: "input 3". */
export function inputName(slot) {
  return `input ${(slot | 0) + 1}`;
}

/** The input line as a control's name, for a screen reader: the whole line,
 *  which the module may have cut to fit. */
export function inputLineName(line) {
  return `Input ${line}`;
}

/** AUDIO IN's tooltips (a name and what it does) and its input menu. */
export const INPUT_TIPS = Object.freeze({
  line: "Input: pick a microphone or interface",
  monitor: "Monitor: hear your input through the sound",
  newClip: "New clip: what the model hears it through",
  allow: "Allow input: ask the browser for one",
});
export const INPUT_MENU = Object.freeze({
  title: "audio in",
  sub: "input",
  inUse: "in use",
  unplugged: "unplugged",
});

// ---- CAPTURE: recording into a sound (Plan-007 task 6) ----

/** CAPTURE's silk labels, and the bank's group of sounds kept safe. */
export const TAKE_SILK = Object.freeze({
  record: "record",
  stop: "stop",
  rolling: "recording…",
  opening: "opening input…",
  again: "record again",
  kept: "kept safe",
});

/** Their tooltips: a name and what it does. */
export const TAKE_TIPS = Object.freeze({
  record: "Record: what is patched into it",
  again: "Record it again: back into the pool",
  kept: "Sounds whose take couldn’t be read",
});

/** What recording says. */
export const TAKE_SAID = Object.freeze({
  empty: "Nothing was recorded. Play while STOP is lit, then try again.",
  unnamed: "That sound",
  moved: "Recording stopped: you moved to another sound.",
});

/** Why RECORD recorded nothing, by the worklet's `take_error` code. */
export const TAKE_ERRORS = Object.freeze({
  no_capture: "There’s no CAPTURE there to record into, so nothing was recorded.",
  failed: "The recording failed, so nothing changed. Press RECORD to try again.",
});

/** Why RECORD recorded nothing because its input did not open, by what
 *  audio-in.js's `lend` answered. */
export const TAKE_INPUT = Object.freeze({
  refused: "The microphone was refused. Allow it, then press RECORD.",
  missing: "No input was found. Plug one in, then press RECORD again.",
  failed: "The input didn’t open. Close any app using it, then press RECORD.",
  unsupported: "This browser doesn’t offer its inputs to web pages, so nothing was recorded.",
  unplugged: "That input is unplugged. Plug it back in, then press RECORD again.",
});

/** A CAPTURE's line: how long its take is. */
export function takeLine(seconds) {
  return seconds > 0 ? `take · ${seconds.toFixed(1)} s` : "no take yet";
}

/** RECORD pressed on the module, and RECORD AGAIN on a sound kept safe. */
export function takeRolling(seconds) {
  return `Recording into CAPTURE, up to ${seconds} s. Press STOP to end it.`;
}
export function takeAgain(name, seconds) {
  return `Recording ${name} again, up to ${seconds} s. Press STOP to end it.`;
}

/** A new take in the sound you're playing, and one that brought a sound
 *  kept safe back. */
export function takeLanded(seconds) {
  return `Recorded ${seconds.toFixed(1)} s into CAPTURE.`;
}
export function takeReadmitted(name) {
  return `${name} has a new take, and it’s back in the pool.`;
}

// ---- a generation as it runs, and the lineage it leaves in the bank ----

/** What one walk came back as, for EVOLVE POOL's narration ("walk 3 of 10 ·
 *  joined the pool"): `child` is the id the engine admitted (`refine_child`'s
 *  `child`, 0 for none) and `reason` the engine's `RefineOutcome` when there
 *  is none. Only `not_admitted` is a child refused: `duplicate` landed on a
 *  sound the pool holds, `no_move` bred nothing, `outside_support` never
 *  started. "" for a reason with nothing to say. */
export function walkSaid(child, reason) {
  return child > 0 ? WALK_JOINED : WALK_REFUSED[reason] || "";
}
const WALK_JOINED = "joined the pool";
const WALK_REFUSED = Object.freeze({
  not_admitted: "rated below the pool",
  duplicate: "already in the pool",
  no_move: "came back unchanged",
  outside_support: "couldn’t start",
});
/** The longest of them (the bar sets them in mono, so the most letters are
 *  the widest): EVOLVE POOL's bar keeps room for it from its first moment. */
export const WALK_SAID_LONGEST = [WALK_JOINED, ...Object.values(WALK_REFUSED)].reduce((a, b) => (b.length > a.length ? b : a));

/** EVOLVE POOL once a walk has come back: "walk 3 of 10" (the jobs are
 *  absorbed in order, so the third to come back is the third walk). */
export function walkLabel(done, total) {
  return `walk ${done} of ${total}`;
}

/** The job slot's estimate of what a generation still owes: "about 40 s"
 *  for a remaining time in ms (rounded to 5 s, never under 5), "about 2 min"
 *  from a minute on, "almost done" under 3 s, and "" when there is no
 *  estimate (null, or not a finite number). */
export function jobEta(ms) {
  if (ms == null || !Number.isFinite(ms)) return "";
  const s = ms / 1000;
  if (s < 3) return "almost done";
  if (s < 60) return `about ${Math.max(5, Math.round(s / 5) * 5)} s`;
  return `about ${Math.round(s / 60)} min`;
}

/** Under the bank's New group: the children of its generation that are not
 *  in it, refused when they landed or replaced when it ended. */
export function belowNote(n) {
  return `${n} more ${n === 1 ? "was" : "were"} bred and rated below the pool.`;
}

/** A bred sound's line on its bank row: its seed (`LineageEvent.parent_id`,
 *  by the name it has or last had) and what changed (`LineageEvent.diff`, in
 *  words), "from Soft Pad · +reverb, cutoff 1.2 kHz → 3.4 kHz". */
export function fromLine(seedName, changes) {
  return changes ? `from ${seedName} · ${changes}` : `from ${seedName}`;
}

/** PATCH's readout for a knob PERFORM's controls turn, from the measured
 *  wiring: "BRIGHT and SPACE turn this cutoff". `names` are the controls'
 *  names; "" when none does (the readout then says nothing of PERFORM). */
export function turnedBy(names, knob) {
  if (!names.length) return "";
  const who = series(names.map((n) => String(n).toUpperCase()));
  return `${who} ${names.length === 1 ? "turns" : "turn"} this ${knob}`;
}

/** …and for a module, each control with the knobs of it that it turns:
 *  "BRIGHT turns its cutoff and res; SPACE turns its decay". `pairs` is
 *  [[name, [knob, …]], …] in the panel's order. */
export function turnsItsKnobs(pairs) {
  return pairs
    .filter(([, ks]) => ks.length)
    .map(([n, ks]) => `${String(n).toUpperCase()} turns its ${series(ks)}`)
    .join("; ");
}

/** PATCH's subtitle on a bred sound, while it is as it was bred: its seed
 *  and how many changes the generation made, counted as the bank row lists
 *  them (`changeParts`), "from Soft Pad · 3 changes". */
export function bredLine(seedName, n) {
  return n > 0 ? `from ${seedName} · ${count(n, "change")}` : `from ${seedName}`;
}

/** The line under a sound's name on its card (Plan-005 task 3): where it
 *  came from. A bred sound's is its bank row's (`fromLine`, from its
 *  `LineageEvent`); any other's is its origin, as the bank's glyph says it. */
export function cardLine(origin, seedName, changes) {
  if (seedName) return fromLine(seedName, changes);
  return {
    prior: "grown fresh, with no taste in it yet",
    refined: "bred toward your taste",
    edited: "your edit, kept as new",
    preset: "a hand-made preset",
  }[origin] || "";
}

/** Under the two faces beside PATCH's guess plate: the patch as it is, and
 *  the patch with the guessed module, as rendered for the guess. */
export const GUESS_FACES = ["as it is", "with it"];

/** Why a card has no face (`noplay`, `few`, `coming`), in the dialog's
 *  readout. */
export function cardNoFace(why) {
  return {
    noplay: "this edit doesn't play, so it has no face",
    few: "a face needs at least four sounds to compare with",
    coming: "its face is on its way",
  }[why] || "";
}

/** The download dialog's readout for a card: its size and format. */
export function cardDims(w, h, fmt) {
  return `${w} × ${h} px · the sound's card · ${fmt}`;
}

/** Compare's sentence under its figure. */
export function grownFrom(seedName, generation) {
  return `Grown from ${seedName} in generation ${generation}.`;
}

/** What the model rated a seed and its child when it bred them
 *  (`LineageEvent`'s `parent_utility` and `child_utility`, as the bank's
 *  percentages), in its own voice and with the word for how sure each reads. */
export function bredRatings(seedName, seedP, childName, childP) {
  return `when it bred them, it rated ${seedName} ${guessLabel(seedP)} and ${childName} ${guessLabel(childP)}`;
}

/** The word on a bank row while EVOLVE POOL is pointed at:
 *  - `seed`: a generation breeds from it (`ratings.seeds`, or the running
 *    generation's own);
 *  - `may`: a generation opened now may replace it (`ratings.may_replace`; no
 *    sound outside the list can go at its end), or ⚡'s child would, if the
 *    pool takes it;
 *  - `will`: the running generation's end will replace it, stopped now or
 *    run out (`refine_child`'s `retiring`: the lowest members not kept, as
 *    many as its children put the pool over size, under the posterior it
 *    opened with, so a child taken in adds one and takes none away; a save,
 *    or a sound up on the table, hands its place to the next lowest). Each
 *    child still to come adds the next lowest, so it is not the whole of
 *    what may go: "will", not "may".
 *  The longest fits the stars' place on the narrowest bank (200 px). */
export function markWord(kind) {
  return kind === "seed" ? "seed" : kind === "may" ? "may be replaced" : kind === "will" ? "will be replaced" : "";
}

// ---- what changed from a seed to its child ----

/** The sites of a module, as `tree_diff` names them: its kind (`op`, `src`,
 *  `mod`), whose value is the module's name, or the empty slot's. */
export const STRUCT_SITES = new Set(["op", "src", "mod"]);
/** Grammar bookkeeping a player never sees (a leaf's kind flips whenever a
 *  module is swapped, which says it better). */
export const SKIP_SITES = new Set(["leaf", "uid"]);

/** What changed from a seed to its child (a `LineageEvent`'s `diff`), each
 *  change a phrase, the modules first and then the knobs (`knob(d, site)`
 *  words one).
 *
 *  `tree_diff` is positional: a module inserted above others shifts their
 *  addresses, so one change to what the patch holds can show as several
 *  swaps, removals and additions, and a module that only moved shows as gone
 *  in one place and new in another. So the modules are counted, not read
 *  entry by entry: every module site nets its old name −1 and its new name
 *  +1. A swap `X → Y` is said only where it accounts for a lost X and a
 *  gained Y (walked in the diff's order, one of each consumed per swap);
 *  what is left is said as `+name` (all the gains) then `−name` (all the
 *  losses), `×n` for more than one. A
 *  module that moved nets to nothing and is not said. */
export function changeParts(diff, knob = (d, site) => `${site} ${d.before} → ${d.after}`) {
  // "no mod" / "none" are the empty slot, not a module.
  const empty = (v) => v == null || /^(no\b|none$)/.test(v);
  const net = new Map(); // module name -> gained (+) or lost (−), first seen first
  const bump = (name, n) => net.set(name, (net.get(name) || 0) + n);
  const swaps = [];
  const knobs = [];
  for (const d of diff || []) {
    const site = d.addr.split("#").pop();
    if (SKIP_SITES.has(site)) continue;
    if (STRUCT_SITES.has(site)) {
      if (!empty(d.before)) bump(d.before, -1);
      if (!empty(d.after)) bump(d.after, 1);
      if (!empty(d.before) && !empty(d.after) && d.before !== d.after) swaps.push([d.before, d.after]);
      continue;
    }
    if (d.before == null || d.after == null) continue; // a knob of a module added or removed
    knobs.push(knob(d, site));
  }
  const mods = [];
  for (const [x, y] of swaps) {
    if (net.get(x) < 0 && net.get(y) > 0) {
      mods.push(`${x} → ${y}`);
      bump(x, 1);
      bump(y, -1);
    }
  }
  // What it gained, then what it lost, each in the order first seen.
  for (const [name, n] of net) if (n > 0) mods.push(`+${name}${n > 1 ? ` ×${n}` : ""}`);
  for (const [name, n] of net) if (n < 0) mods.push(`−${name}${n < -1 ? ` ×${-n}` : ""}`);
  return [...mods, ...knobs];
}

/** "a", "a and b", "a, b, and c" (the serial comma, always). */
export function series(parts) {
  if (parts.length <= 1) return parts.join("");
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(", ")}, and ${parts[parts.length - 1]}`;
}

/** The first letter capitalized: toasts are sentences. */
export function capital(s) {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

/** A line of short phrases (`◇ random pair · a fair test`) that breaks
 *  between them, never inside a mark: a leading mark keeps to its word and
 *  each separator to the phrase before it, so a second line never opens on
 *  "·" (#520: EVOLVE's foot read "◇ random pair" over "· a fair test"). */
export function keepTogether(line) {
  return String(line).replace(/^([◇⇄↓]) /, "$1 ").replace(/ · /g, " · ");
}

/** The longest a knob's value gets anywhere on its travel, 0 to 1, as `says`
 *  words it: the most characters, since the values are set in a face whose
 *  characters are all as wide. PERFORM's hood keeps that much room for each
 *  value, so nothing beside it moves as it changes (893 Hz, 1.06 kHz). A
 *  thousand steps, since a sustain is at its longest (−108.0 dB) only in the
 *  first few thousandths of its travel. */
export function longestOf(says, steps = 1000) {
  let longest = "";
  for (let i = 0; i <= steps; i++) {
    const text = says(i / steps);
    if ([...text].length > [...longest].length) longest = text;
  }
  return longest;
}

/** A module's name wherever one of its knobs is named (PERFORM's captions,
 *  tooltips and hood, its toasts, PATCH's knobs): its rack title, and where
 *  the rack has more than one module of that title, its place among them,
 *  counted as the rack lays them out, left to right from the patch's start
 *  toward OUT (the farther from OUT, `column`, the earlier; one column, the
 *  rack's own order): FILTER 1, FILTER 2 (#526: two hood rows read "FILTER
 *  cutoff", and a tooltip "raises filter cutoff" for either). */
export function placeTitle(m, modules) {
  const same = (modules || []).filter((x) => x.title === m.title);
  if (same.length < 2) return m.title;
  const at = (x) => modules.indexOf(x);
  same.sort((a, b) => b.column - a.column || at(a) - at(b));
  return `${m.title} ${same.indexOf(m) + 1}`;
}

/** Each knob of a rack as every place names it, `[addr, module, label]` in
 *  the rack's order: its module's title numbered where the rack has two of
 *  it (`placeTitle`). The engine worker sends these with a tree (`names`,
 *  #532), and PERFORM reads a preset's shipped rack through it, so a knob
 *  is named the same before the bench's rack of its sound lands as after. */
export function rackKnobNames(modules) {
  const out = [];
  for (const m of modules || []) {
    const title = placeTitle(m, modules) || "";
    for (const k of m.knobs || []) out.push([k.addr, title, k.label || ""]);
  }
  return out;
}

/** What the model makes of a module it is sure about, on the module rail's
 *  spec card: a sentence after "In 12 of 40 sounds.", where it used to
 *  run on in lowercase ("in analog sustain (60% of your pool) you lean
 *  toward it"). `share` is the style's share of the pool (0..1), `mean` and
 *  `std` the coefficient's posterior (θ). */
export function leanSentence(style, share, mean, std) {
  const sign = mean >= 0 ? "+" : "−";
  return `In ${style} (${Math.round(share * 100)}% of your pool), you lean ` +
    `${mean >= 0 ? "toward" : "away from"} it (θ ${sign}${Math.abs(mean).toFixed(2)} ± ${std.toFixed(2)}).`;
}

// ---------- TASTE and LEARNING ----------

/** The line under TASTE's and LEARNING's title: what the model was fitted
 *  from, in the kinds TAUGHT counts ("From 18 picks and 2 stars."), or how
 *  far it is from its first fit. `left` is picks until the refit that fits
 *  it, 0 while that fit is due or running. */
export function fittedFrom({ fitted = false, picks = 0, stars = 0, cuts = 0, left = 0 } = {}) {
  if (fitted) {
    const parts = [count(picks, "pick")];
    if (stars) parts.push(count(stars, "star"));
    if (cuts) parts.push(count(cuts, "cut"));
    return `From ${series(parts)}.`;
  }
  return left > 0 ? `${count(left, "more pick")} and it fits your taste.` : "Fitting your taste…";
}

/** TASTE's line before the model's first fit: under its title, *What it has
 *  learned*, the line says it has learned nothing yet and what fits it
 *  (`line`, `fittedFrom`'s count), so the two agree (#531). */
export function nothingYet(line) {
  return `Nothing yet: ${line.charAt(0).toLowerCase()}${line.slice(1)}`;
}

/** The map's footer: how many sounds, and how much of how they differ two
 *  axes can hold (`TasteMap::explained`). */
export function mapFoot(n, share) {
  return `A flat view of ${count(n, "sound")}: close dots usually sound alike (it shows ${pctOf(share)}% of how they differ).`;
}

/** The map legend's words beside its halos. */
export function haloLegend(fitted) {
  return fitted ? "it likes more" : "still a guess";
}

/** What a pick taught, for the map's live region (the arrow drawn on it). */
export function pickSaid(picked, passed) {
  return picked && passed ? `You picked ${picked} over ${passed}. Every rating moved.` : "Every rating moved.";
}

/** What a refit did, for the map's live region. */
export function refitSaid() {
  return "It fitted your taste again. Every rating settled.";
}

/** A PERFORM control's lean under the model view, in the model's voice: the
 *  way your taste leans at the sound in hand, in the palette's comparative
 *  for that side (`aim`, [lower, higher]: "it leans brighter"; the side by
 *  the sign of the slope's `mean`), and while it is a guess (its interval
 *  crosses zero) the same with the "?" a guess carries in LEARNING's
 *  weights. */
export function leanWord(aim, mean, guess) {
  return `it leans ${mean >= 0 ? aim[1] : aim[0]}${guess ? "?" : ""}`;
}

/** What the rack calls each knob, by its site (the part of its address after
 *  `#`): the labels of the grammar's rack description (auracle-grammar's
 *  `describe`), which PATCH's rack prints. PERFORM names a control's knobs
 *  in these words before the rack of the sound in hand has come back from
 *  the engine (a sound opens in the click's task, the rack about a render
 *  later), where it used to print the site itself ("cut", "dec"). A label
 *  the rack draws with its setting (a quantizer's "root · C") is the knob's
 *  name alone here. `words.test.mjs` reads describe.rs and holds this to
 *  it. */
export const KNOB_LABELS = Object.freeze({
  // env / out
  attack: "attack", decay: "decay", sustain: "sustain", release: "release",
  // sources
  wave: "wave", oct: "octave", det: "detune", mdepth: "mod depth", smix: "mix", vowel: "vowel", fshift: "shift",
  color: "color", input: "input", gain: "gain", channel: "channel", table: "table", morph: "morph",
  damp: "decay", bright: "brightness", bal: "balance", rgmix: "mix",
  // the audio path
  fkind: "mode", cut: "cutoff", res: "resonance", thresh: "threshold",
  time: "time", fb: "feedback", dmix: "mix", crate: "rate", cdepth: "depth", cmix: "mix",
  rsize: "size", rdamp: "damp", rmix: "mix", drive: "drive", tone: "tone", dmode: "mode",
  bits: "bits", dsamp: "rate", prate: "rate", pdepth: "depth", pfb: "feedback",
  frate: "rate", fdepth: "depth", ffb: "feedback", trate: "rate", tdepth: "depth", tshape: "shape",
  vrate: "rate", vdepth: "depth", vmix: "mix", low: "low", mid: "mid", high: "high",
  gpos: "position", gsize: "size", gdens: "density", semis: "shift", window: "window",
  ratio: "ratio", makeup: "makeup", amount: "amount", dthresh: "threshold", drel: "release",
  gthresh: "threshold", range: "range", grel: "release", bands: "bands", vatt: "attack", vrel: "release",
  band: "band", tsens: "sensitivity", tdyn: "dynamics", play: "play",
  // modulation
  rate: "rate", att: "attack", dec: "decay", glide: "glide", sens: "sens", rel: "release",
  erate: "rate", esteps: "steps", epulses: "pulses",
  srate: "rate", slen: "length", sslew: "glide",
  s0: "step 1", s1: "step 2", s2: "step 3", s3: "step 4", s4: "step 5", s5: "step 6", s6: "step 7", s7: "step 8",
  qroot: "root", qscale: "scale", rise: "rise", fall: "fall", rmode: "mode", hrate: "rate",
});

/** A knob's name by its address, in the rack's words (`KNOB_LABELS`); a site
 *  the table does not know is its own name. */
export function knobLabel(addr) {
  const site = String(addr).split("#").pop();
  return Object.hasOwn(KNOB_LABELS, site) ? KNOB_LABELS[site] : site;
}

/** A knob as a player names it, from `{ module, label }` as the rack has
 *  it: "cutoff", or `withModule`, "filter cutoff" (bare where the module is
 *  not known, ""). A label the rack draws with its setting ("root · C") is
 *  named without it. */
export function knobName(k, withModule = false) {
  const name = String(k.label || "").split(" · ")[0].toLowerCase();
  return withModule && k.module ? `${k.module.toLowerCase()} ${name}` : name;
}

/** The names of a control's knobs, in its order (`knobName`): bare where no
 *  other knob here shares the name, with the module where one does ("env /
 *  out attack · mod env attack", never "attack · attack"). */
export function knobNames(knobs) {
  const bare = knobs.map((k) => knobName(k));
  return knobs.map((k, i) => (bare.indexOf(bare[i]) !== bare.lastIndexOf(bare[i]) ? knobName(k, true) : bare[i]));
}

/** Do two names say a word twice? */
const sharesWord = (a, b) => {
  const words = new Set(a.split(" ").filter((w) => /\w/.test(w)));
  return b.split(" ").some((w) => words.has(w));
};

/** The caption under a PERFORM control, from its knobs' names
 *  (`knobNames`): two of them, then how many more ("mod depth · lfo rate
 *  +2"), or the first and how many more where two would run past
 *  `CAPTION_CHARS` ("wavefolder mod depth +1"), say a word twice (two
 *  filters' cutoffs are "filter 1 cutoff +1", a chorus's rate and an lfo's
 *  "chorus rate +1"), or not each stand on a line of `CAPTION_LINE`
 *  characters ("depth · flanger rate +2" is "depth +3"). The caption wraps
 *  in three lines, and three lines of the narrowest column (1000 px) hold 24
 *  characters on any renderer; on a phone it has two (`captionParts`). The
 *  tooltip and the under-the-hood strip list every knob. */
export const CAPTION_CHARS = 24;
/** The characters one line of a caption holds in the narrowest phone's cell:
 *  98 px, at 7 px a character in Chromium on Linux (6.6 elsewhere). A caption
 *  has 112 px on a 360 px phone, and 100 on a 390 px one with its text at
 *  125% (312 CSS px). */
export const CAPTION_LINE = 14;
export function knobCaption(names) {
  if (names.length < 2) return names.join("");
  const more = (n) => (n > 0 ? ` +${n}` : "");
  const two = `${names[0]} · ${names[1]}${more(names.length - 2)}`;
  const lines = captionParts(two).every((part) => part.length <= CAPTION_LINE);
  if (two.length <= CAPTION_CHARS && lines && !sharesWord(names[0], names[1])) return two;
  return `${names[0]}${more(names.length - 1)}`;
}

/** Where a caption (`knobCaption`) breaks when it takes two lines, as a
 *  phone draws it: its parts, each whole on a line. Two knobs, a line each,
 *  the dot with the first ("decay ·", "chorus rate +2"); one knob, its
 *  module and its own name (`label`, the knob's name without its module)
 *  with how many more ("filter", "resonance +1"). Broken wherever the words
 *  fitted, a name was split ("decay · chorus" over "rate +2"). */
export function captionParts(caption, label = "") {
  const dot = caption.indexOf(" · ");
  if (dot > 0) return [caption.slice(0, dot + 2), caption.slice(dot + 3)];
  const at = label ? caption.lastIndexOf(` ${label}`) : -1;
  return at > 0 ? [caption.slice(0, at), caption.slice(at + 1)] : [caption];
}

/** A weight row's words for a screen reader: the quality, which way it
 *  leans, the weight and its spread, and whether it is still a guess. */
export function weightSaid(word, mean, std, guess) {
  const sign = mean >= 0 ? "+" : "−";
  const way = mean >= 0 ? "likes more" : "likes less";
  return `${word}: ${way}, ${sign}${Math.abs(mean).toFixed(2)} ± ${Math.max(0, std).toFixed(2)}${guess ? ", still a guess" : ""}`;
}

/** The disclosure under the weights: all of them, or the few that weigh most. */
export function weightsMore(open, all, few) {
  return open ? `the ${few} that weigh most` : `all ${all} weights`;
}

/** The direction panel's legend. `g` is `likingGradient`'s answer, null
 *  until the ratings spread (no fit yet). */
export function directionLegend(g) {
  return g ? `the arrow: liking rises · explains ${pctOf(g.r2)}%` : "no direction yet";
}

/** Under the forecasts' count: what it expected against what it got. */
export function forecastNote(score) {
  return `expected ${pctOf(score.expected)}% · was ${pctOf(score.was)}%`;
}

/** The weights panel before the first fit, when there are none. */
export const NO_WEIGHTS = "none yet: it weighs nothing until it first fits";

/** The forecasts panel with none to show: before the first fit, when there
 *  is nothing to forecast with, or after it, before the next pick. */
export function noForecasts(fitted) {
  return fitted ? "none yet: it guesses before each pick from here" : "none yet: it starts guessing when it first fits";
}

/** The forecast strip's words for a screen reader. */
export function stripSaid(n) {
  return `${count(n, "forecast")}: the chance it gave the sound you picked.`;
}

/** The math, in sentences, from the engine's own numbers
 *  (`WasmEngine::model_facts`) and the app's refit cadence. Each under 25
 *  words. */
export function mathLines(facts, fitEvery) {
  const f = facts || {};
  return [
    `φ is a sound’s ${f.audio} audio and ${f.structural} structural features, standardized, and w holds one weight for each.`,
    "A pick moves w along φ(picked) − φ(passed), so every sound’s rating moves at once, not only the two you heard.",
    `It holds ${f.draws} draws of w. Each pick reweights them, and every ${fitEvery} picks it fits them again.`,
    `It is allowed one more style for every ${f.obs_per_style} things it learns from, up to ${f.styles_max}.`,
    "It rates a sound by the style that likes it most.",
  ];
}

/** The short labels TASTE and LEARNING draw: silk labels lowercase (CSS sets
 *  them in capitals), tooltips a name and a key. */
export const TASTE_LABELS = {
  play: "▶ play",
  open: "open",
  openTitle: "Open it · Enter",
  noGuess: "no guess yet",
  chipTitle: "Show its weights",
  nameTitle: "Name this style",
  exemplarTitle: "Hear the sound it rates highest",
  noExemplarTitle: "Nothing to play for this style yet",
  stripEnd: "100% for the one picked",
  stripEndShort: "100%",
  togTitle: "Color by taste",
  togByModel: "The model view colors the map by taste while it is up",
  sound: "sound",
  taste: "taste",
  track: "Taste over time",
  trackPlay: "Replay how your taste moved",
  trackStop: "Stop the replay",
  replay: "replay",
  replayTitle: "Replay · R",
};

/** The picks a moment on the track came after: "after 7 picks", or before
 *  any. */
export function pickWords(n) {
  return n === 0 ? "before any picks" : `after ${count(n, "pick")}`;
}

/** The track's label: the moment shown, "now · after 7 picks" at its end. */
export function trackLabel(n, now) {
  return now ? `now · ${pickWords(n)}` : pickWords(n);
}

/** The line under TASTE's title while the track shows an earlier moment. */
export const LOOKING_BACK = "Looking back.";

/** A generation's mark on the track: how many sounds joined the map. */
export function joinedLabel(n) {
  return `+${n}`;
}

/** What one step of LEARNING's replay moved most, for a screen reader. */
export function movedMost(word, d) {
  return `That pick moved ${word} most (${d >= 0 ? "+" : "−"}${Math.abs(d).toFixed(2)}).`;
}

// What a kept moment was, by its kind (taste-geom's history).
const MOMENT = { map: "refit", gen: "generation", file: "opened file", star: "a star", cut: "a cut", keep: "a cut" };

/** REPLAY's label for a step: which moment, and the picks it came after
 *  ("refit · after 24 picks"; a pick's is "after 21 picks"). */
export function replayAt(kind, n) {
  return MOMENT[kind] ? `${MOMENT[kind]} · ${pickWords(n)}` : pickWords(n);
}

/** What a REPLAY step moved most, credited to what it was: a single pick, a
 *  refit, a generation, an opened file, a star or a cut; or, when moments
 *  between were not kept, the change since the one before. */
export function stepMoved(kind, single, word, d) {
  const by = `${d >= 0 ? "+" : "−"}${Math.abs(d).toFixed(2)}`;
  if (kind === "map") return `The refit moved ${word} most (${by}).`;
  if (kind === "gen") return `The generation moved ${word} most (${by}).`;
  if (kind === "file") return `The opened file moved ${word} most (${by}).`;
  if (!single) return `Since the moment before, ${word} moved most (${by}).`;
  if (kind === "star") return `That star moved ${word} most (${by}).`;
  if (kind === "cut" || kind === "keep") return `That cut moved ${word} most (${by}).`;
  return movedMost(word, d);
}

/** The small map's legend while a weight is pointed at. */
export function dotsLegend(word) {
  return `dots: ${word}`;
}

/** The card beside a sound on the map: the bank's number for it, as a
 *  prediction ("would like: 59% · leaning"). */
export function plateGuess(like) {
  return `would like: ${guessLabel(like)}`;
}

/** A play button's tooltip: the sound's name. */
export function playTitle(name) {
  return `Play ${name}`;
}

/** A style chip, for a screen reader: its name and its share of the pool. */
export function chipSaid(name, share) {
  return `${name}, ${pctOf(share)}% of the pool`;
}

/** The weights' own label, for a screen reader: how many are settled. */
export function weightsSaid(style, settled, guesses) {
  return `${style}: ${settled} settled, ${guesses} still a guess`;
}

/** The direction panel, for a screen reader. */
export function directionSaid(name, legend) {
  return `The pool on the map${name ? `, ${name} ringed` : ""}. ${legend}.`;
}

/** The copy button's label as it answers. */
export function copyLabel(state) {
  return state === "copied" ? "copied" : state === "select" ? "select and copy" : "copy as JSON";
}

/** Whether this browser is on an Apple platform, whose keyboards say ⌘. */
export function onApple(nav = globalThis.navigator) {
  const p = (nav && (nav.userAgentData?.platform || nav.platform)) || "";
  return /mac|iphone|ipad|ipod/i.test(p);
}

/** Every key chord in `s` written with the Mac's symbols (⌘Z, ⇧⌘Z, ⌘0,
 *  ⇧Esc, ⇧1–9, a lone ⇧), in the platform's own words: unchanged on an Apple
 *  platform, and elsewhere Ctrl, Alt and Shift in that order, spelled as
 *  the guide spells them (voice.md: "⌘K (Ctrl K)"): Ctrl Z, Ctrl Shift Z,
 *  Shift Esc. The app accepts Ctrl wherever it accepts ⌘. */
export function platformKeys(s, apple = onApple()) {
  if (apple || !s) return s;
  return s.replace(/([⌃⌥⇧⌘]+)([A-Za-z0-9]+(?:–[0-9]+)?|[^\sA-Za-z0-9])?/g, (_, mods, key) => {
    const names = [];
    if (/[⌘⌃]/.test(mods)) names.push("Ctrl");
    if (mods.includes("⌥")) names.push("Alt");
    if (mods.includes("⇧")) names.push("Shift");
    // A modifier on its own ("⇧ places them freely") is just its name.
    return key ? `${names.join(" ")} ${key}` : names.join(" ");
  });
}

// ---- PATCH: the model's guess for the next module ----
// The worker's `guess` reply (`WasmEngine::guess_rank`): a ranking, best
// first by the lower bound of the gain (`lcb`), each guess with the pick
// forecast `p` and `why`, the part of the gain that leads (a PERFORM control
// and the end word it moves toward, or a structural coordinate); or a
// refusal (`reason`). Its reason is the model's italic, lowercase and in the
// third person (voice.md, the **guess** row).

/** Why the top guess leads, or null when no part of it leans the player's
 *  way. `nice` names a structural coordinate (`n_reverb` → "reverbs"). */
export function guessWhy(why, nice = (s) => s) {
  if (!why) return null;
  if (why.control && why.word) return `it moves toward ${why.word}, as your picks lean`;
  if (why.coordinate) return `your picks lean toward ${why.moved < 0 ? "less" : "more"} ${nice(why.coordinate)}`;
  return null;
}

/** The model's line for the top guess: its reason, then its forecast with
 *  the sure word, said over the pool's average when the patch makes no sound
 *  (`against` "pool"). The lower bound it is ranked by can be under zero
 *  (the list leads with the best bound, not with a module it is sure will
 *  help), and then the line says so. */
export function guessLine(g, against = "patch", nice) {
  const reason = guessWhy(g.why, nice) || "no part of it leans your way";
  const pct = `${pctOf(g.p)}%`;
  const forecast = against === "pool"
    ? `${pct} over your pool’s average · ${sureWord(g.p)}`
    : `${pct} · ${sureWord(g.p)}`;
  return `${reason} · ${forecast}${g.lcb < 0 ? " · it may not help" : ""}`;
}

/** What the model says when it has no guess to show, or null when it says
 *  nothing: before the warm start (`no_taste`) and with no patch open. */
export function guessRefusal(data) {
  if (!data) return null;
  switch (data.reason) {
    case "no_taste":
    case "no_patch":
      return null;
    case "full":
      return "no guess: nothing more fits, so a module has to come out first";
    case "unmeasured":
      return "no guess yet: it hasn’t heard this patch";
    default:
      break;
  }
  if (Array.isArray(data.guesses) && data.guesses.length === 0) {
    if (data.rendered < data.planned) return "no guess yet: it has not heard the modules that fit here";
    return data.skipped > 0
      ? "no guess left here: every module that fits was skipped"
      : "no guess: none of the modules that fit here passed the safety check";
  }
  return null;
}

/** A cable's measured level (`edit_cable_levels`, dB re 1 V, the live
 *  meter's scale) as a tooltip: "−14 dB", or "nothing" at the probe's floor. */
export function levelWord(db, floor = -120) {
  if (db == null || !Number.isFinite(db) || db <= floor + 0.5) return "nothing";
  const r = Math.round(db);
  return `${r < 0 ? "−" : ""}${Math.abs(r)} dB`;
}

/** PERFORM's palette: the eighteen controls the engine can measure, in the
 *  engine's order (`auracle_session::perform::PALETTE`, whose index is how a
 *  control is named across the boundary: a wiring's `index`, an aimed
 *  offer's `control`, a graft's `k`). The first six are the panel's six
 *  (`CONTROLS`), at the same indices. Names and end words are the engine's
 *  (`NamedControl::name`, `low`, `high`), approved with the palette
 *  (www/brand/voice.md's word table); `aim` is "more of it" each way, [low,
 *  high], for an aimed offer's line (*grittier by 0.8σ*); `hear` is what a
 *  player hears it do, and `how` what it listens to, for How it works. Keep
 *  this table in step with `PALETTE`: `tests/words.test.mjs` checks its
 *  shape, and `perform_palette.spec.js` checks the names against what the
 *  engine wires. */
export const PALETTE = [
  { name: "Bright", low: "dark", high: "bright", family: "Tone", aim: ["darker", "brighter"],
    hear: "Where the energy sits, low or high: the top opens or closes.",
    how: "It listens to where the spectrum’s center sits and where its top rolls off." },
  { name: "Snap", low: "bloom", high: "snap", family: "Dynamics", aim: ["softer", "snappier"],
    hear: "How fast the attack is, and how sharp its peak.",
    how: "It listens to the attack’s length and how far the peak stands above the rest." },
  { name: "Motion", low: "still", high: "restless", family: "Movement", aim: ["stiller", "more restless"],
    hear: "How much a held note moves: slow sweeps, pulsing, and flutter.",
    how: "It listens to a held note’s movement in all three bands, and how far its center wanders." },
  { name: "Body", low: "thin", high: "full", family: "Weight", aim: ["thinner", "fuller"],
    hear: "How much weight sits below about 250 Hz.",
    how: "It listens to the share of the sound below about 250 Hz." },
  { name: "Grit", low: "smooth", high: "rough", family: "Character", aim: ["smoother", "grittier"],
    hear: "How noisy the sound is, rather than tonal.",
    how: "It listens to how flat the spectrum is: noise is flat, a note is peaked." },
  { name: "Space", low: "close", high: "far", family: "Space", aim: ["closer", "farther"],
    hear: "How loud the tail is after the notes stop.",
    how: "It listens to the tail’s level after the notes end, which the release sets." },
  { name: "Warmth", low: "cold", high: "warm", family: "Tone", aim: ["colder", "warmer"],
    hear: "Weight low down, and a softer top of the keyboard.",
    how: "It listens to the share below about 250 Hz, and how much quieter the highest note is than the held one." },
  { name: "Air", low: "closed", high: "airy", family: "Tone", aim: ["more closed", "airier"],
    hear: "The very top, above the notes, opening while the body stays.",
    how: "It listens to the highest partials and any breath, against where the spectrum’s center sits." },
  { name: "Thump", low: "light", high: "thumping", family: "Weight", aim: ["lighter", "more thumping"],
    hear: "Weight low down that hits.",
    how: "It listens to the share below about 250 Hz, and how far the peaks stand above the rest." },
  { name: "Heft", low: "slight", high: "heavy", family: "Weight", aim: ["slighter", "heavier"],
    hear: "Dense, held weight: the opposite of a light pluck.",
    how: "It listens to how full of level the sound stays, and the share below about 250 Hz." },
  { name: "Punch", low: "gentle", high: "punchy", family: "Dynamics", aim: ["gentler", "punchier"],
    hear: "The size of the hit against the rest.",
    how: "It listens to the peaks, and how much the level moves over the phrase." },
  { name: "Round", low: "hard", high: "round", family: "Dynamics", aim: ["harder", "rounder"],
    hear: "A soft attack and few harmonics.",
    how: "It listens to the attack’s length and where the top rolls off." },
  { name: "Throb", low: "steady", high: "throbbing", family: "Movement", aim: ["steadier", "more throbbing"],
    hear: "Pulsing and tremolo.",
    how: "It listens to a held note’s movement between 2 and 8 Hz, alone." },
  { name: "Sway", low: "fixed", high: "swaying", family: "Movement", aim: ["more fixed", "more swaying"],
    hear: "Slow sweeps and breathing.",
    how: "It listens to a held note’s movement between 0.5 and 2 Hz, alone." },
  { name: "Distance", low: "near", high: "distant", family: "Space", aim: ["nearer", "more distant"],
    hear: "What distance does to a sound: a longer tail, a softer attack, smaller peaks, and a duller top.",
    how: "It listens to the tail, and at half weight to the attack, the peaks, and where the top rolls off." },
  { name: "Haze", low: "clear", high: "hazy", family: "Space", aim: ["clearer", "hazier"],
    hear: "A wash: a tail, a shimmer, and the peaks smoothed away.",
    how: "It listens to the tail, a held note’s movement between 8 and 30 Hz, and the peaks." },
  { name: "Bite", low: "mild", high: "biting", family: "Character", aim: ["milder", "more biting"],
    hear: "An edge: a filter that snaps open, or a resonance that rings.",
    how: "It listens to how fast the spectrum changes, and to the highest partials." },
  { name: "Lo-fi", low: "clean", high: "worn", family: "Character", aim: ["cleaner", "more worn"],
    hear: "Worn like tape: hiss, a dull top, and flutter.",
    how: "It listens to how flat the spectrum is, where the top rolls off, and movement between 8 and 30 Hz." },
];

/** The palette's six families, in the order the palette lists them. */
export const FAMILIES = ["Tone", "Weight", "Dynamics", "Movement", "Space", "Character"];

/** What a control does on the sound you're playing, from its measured
 *  wiring (`perform_wire`'s entry for it), for How it works: the knobs it
 *  turns, that the knobs here can't do it, or that it hasn't been measured
 *  yet. `knobs` is the knobs' names, already in words. */
export function onThisSound(name, { search = false, pending = false, knobs = [], only = "" } = {}) {
  if (pending) return `${name} hasn’t been measured on this sound yet. It turns once it has.`;
  if (search) return `Nothing here turns ${name}: turn it past the notch, and it asks for an offer instead.`;
  const turns = knobs.length ? `On this sound it turns ${series(knobs)}.` : `On this sound it turns nothing yet.`;
  return only ? `${turns} It turns toward ${only} only.` : turns;
}

/** The palette's count, for its header: "6 of 8 on the panel". */
export function panelCount(n, max) {
  return `${n} of ${max} on the panel`;
}

// ---------- Explain anything (explain.js, Plan-005 task 10) ----------
// A control's figure says what it measured: the sound in hand rendered with
// the control at its center and turned (`WasmEngine::explain_render`), read
// through the φ coordinate the control's direction is made of first
// (`perform::PALETTE`'s axis), in that coordinate's own unit
// (`auracle_features::explain::Facts`). The lesson's words are below.

/** A frequency in its unit: "640 Hz", "1.2 kHz", "12 kHz". */
export function hzWord(hz) {
  const f = Number(hz) || 0;
  if (f < 999.5) return `${Math.round(f)} Hz`;
  return f < 9950 ? `${(f / 1000).toFixed(1)} kHz` : `${Math.round(f / 1000)} kHz`;
}

/** A level in dB, with a true minus: "−18 dB"; `signed` adds a plus. */
export function dbWord(d, signed = false) {
  const r = Math.round(Number(d) || 0);
  const sign = r < 0 ? "−" : signed && r > 0 ? "+" : "";
  return `${sign}${Math.abs(r)} dB`;
}

/** A time in ms, or s from a second up: "3.2 ms", "153 ms", "1.2 s". */
export function msWord(ms) {
  const t = Math.max(0, Number(ms) || 0);
  if (t >= 999.5) return `${(t / 1000).toFixed(1)} s`;
  return t < 9.95 ? `${t.toFixed(1)} ms` : `${Math.round(t)} ms`;
}

const pctWord = (x) => `${Math.round(Number(x) || 0)}%`;
const twoPlaces = (x) => (Number(x) || 0).toFixed(2);
// A motion band (`Facts::motion_oct`): brightness in octaves and level in
// doublings together, floored at 0.01, which is no movement at all.
const moveWord = (x) => ((Number(x) || 0) <= 0.0105 ? "none" : twoPlaces(x));
const band = (lo, hi) => `a held note’s movement between ${lo} and ${hi} Hz (brightness in octaves and level in doublings)`;
// Spectral flatness (0 a pure tone, 1 white noise) in dB, as it is usually
// read: a note sits tens of dB down, noise at 0.
const flatDb = (x) => dbWord(10 * Math.log10(Math.max(1e-9, Number(x) || 0)));
// A level against another: "32 dB under", "3 dB over".
const against = (d) => `${Math.abs(Math.round(Number(d) || 0))} dB ${Math.round(Number(d) || 0) < 0 ? "under" : "over"}`;

/** Which figure each control draws: the measurement its direction is made of
 *  (`auracle_features::explain::Portrait`). `bands`, the long-term spectrum;
 *  `onset`, the first note's attack; `level`, the phrase's level and its
 *  tail; `motion`, a held note's brightness or level over time;
 *  `harmonics`, a held note's harmonics and what lies between them. */
export const FIGURE_OF = {
  Bright: "bands", Body: "bands", Warmth: "bands", Air: "bands",
  Snap: "onset", Round: "onset",
  Punch: "level", Thump: "level", Heft: "level", Space: "level", Distance: "level", Haze: "level",
  Motion: "motion", Throb: "motion", Sway: "motion",
  Grit: "harmonics", Bite: "harmonics", "Lo-fi": "harmonics",
};

// Each control's fact: how to say it at rest, and how to say it moving, from
// `Facts` (the engine's names). It is a coordinate of the control's own axis
// that a listener can read in a unit: for most, the first; for AIR, where
// the top rolls off (`rolloff_mean`), not the zero-crossing rate its axis
// leads with, which is no frequency a player reads.
const SAY_FACT = {
  Bright: [(f) => `its center sits at ${hzWord(f.centroid_hz)}`, (m, t) => `its center moves from ${hzWord(m.centroid_hz)} to ${hzWord(t.centroid_hz)}`],
  Air: [(f) => `its top rolls off at ${hzWord(f.rolloff_hz)}`, (m, t) => `its top rolls off at ${hzWord(m.rolloff_hz)}, then ${hzWord(t.rolloff_hz)}`],
  Body: [(f) => `${pctWord(f.bass_pct)} of it is below 250 Hz`, (m, t) => `its share below 250 Hz goes from ${pctWord(m.bass_pct)} to ${pctWord(t.bass_pct)}`],
  Snap: [(f) => `its attack takes ${msWord(f.attack_ms)}`, (m, t) => `its attack goes from ${msWord(m.attack_ms)} to ${msWord(t.attack_ms)}`],
  Motion: [(f) => `a held note’s brightness wanders ${twoPlaces(f.held_move_oct)} octave`, (m, t) => `a held note’s brightness wanders ${twoPlaces(m.held_move_oct)} octave, then ${twoPlaces(t.held_move_oct)}`],
  Grit: [(f) => `its spectrum’s flatness is ${flatDb(f.flatness)}, where noise is 0 dB`, (m, t) => `its spectrum’s flatness goes from ${flatDb(m.flatness)} to ${flatDb(t.flatness)}, where noise is 0 dB`],
  Space: [(f) => `its last 300 ms sits ${against(f.tail_db)} the phrase`, (m, t) => `its last 300 ms sits ${against(m.tail_db)} the phrase, then ${against(t.tail_db)}`],
  Punch: [(f) => `its peaks stand ${dbWord(f.crest_db)} over its average`, (m, t) => `its peaks stand ${dbWord(m.crest_db)} over its average, then ${dbWord(t.crest_db)}`],
  Heft: [(f) => `its level averages ${dbWord(f.level_db)}`, (m, t) => `its level averages ${dbWord(m.level_db)}, then ${dbWord(t.level_db)}`],
  Throb: [(f) => `${band(2, 8)} is ${moveWord(f.motion_oct[1])}`, (m, t) => `${band(2, 8)} goes from ${moveWord(m.motion_oct[1])} to ${moveWord(t.motion_oct[1])}`],
  Sway: [(f) => `${band(0.5, 2)} is ${moveWord(f.motion_oct[0])}`, (m, t) => `${band(0.5, 2)} goes from ${moveWord(m.motion_oct[0])} to ${moveWord(t.motion_oct[0])}`],
  Bite: [(f) => `its spectrum’s change from frame to frame is ${twoPlaces(f.flux)}, where 1 is a complete change`, (m, t) => `its spectrum’s change from frame to frame goes from ${twoPlaces(m.flux)} to ${twoPlaces(t.flux)}, where 1 is a complete change`],
};
SAY_FACT.Warmth = SAY_FACT.Body;
SAY_FACT.Thump = SAY_FACT.Body;
SAY_FACT.Round = SAY_FACT.Snap;
SAY_FACT.Distance = SAY_FACT.Space;
SAY_FACT.Haze = SAY_FACT.Space;
SAY_FACT["Lo-fi"] = SAY_FACT.Grit;

/** The figures' and the lesson's own words: names, keys and states. */
export const EXPLAIN_UI = {
  ask: "Ask about this (?)",
  askTitle: "Ask · ?",
  close: "Close (esc)",
  others: "Explain another control",
  again: "Play it again",
  failed: "That didn’t render, so there is nothing to draw.",
  hear: "hear it",
  hearTitle: "Its sweep, by ear",
  measuring: "measuring…",
  // The lesson's filter curve while it is the browser's guess (dashed amber),
  // before the render for the cutoff held measures it.
  notMeasured: "not measured yet",
  back: "Back",
  next: "Next",
  done: "Done",
  cutoff: "Filter cutoff",
  shape: (name, face = false) => (face ? `${name}’s face, low at the base` : `${name}: its spectrum, low at the base`),
};

/** A figure's title: "Bright · what it does" (set in capitals by CSS). */
export function explainTitle(name) {
  return `${name} · what it does`;
}

/** How far the figure turned the control: "turned to bright" at a full
 *  turn, "turned 40% toward dark" where the player has it. */
export function turnedWord(c, at) {
  const word = at > 0 ? c.high : c.low;
  return Math.abs(at) >= 0.995 ? `turned to ${word}` : `turned ${Math.round(Math.abs(at) * 100)}% toward ${word}`;
}

/** What a control's figure says, from its wiring and what the engine
 *  measured: two sentences at most. `st` is `{at, search, pending, knobs,
 *  only}` (perform.js `explainOf`: the turn the figure shows, the knobs'
 *  names in words, the one end it turns to if only one); `made` and `turned`
 *  are `Facts` (null while listening; `turned` null when nothing turns it). */
export function explainSays(c, st, made, turned) {
  // A number keeps its unit on its line ("250 Hz", never "250" then "Hz").
  return keepUnits(saysOf(c, st, made, turned));
}
const keepUnits = (s) => s.replace(/(\d) (?=(k?Hz|dB|ms|s|octave)\b)/g, "$1\u00a0");
function saysOf(c, st, made, turned) {
  const NAME = c.name.toUpperCase();
  const fact = SAY_FACT[c.name];
  if (st.pending) return `${NAME} hasn’t been measured on this sound yet. It turns once it has.`;
  if (st.search) {
    const now = made && fact ? ` Here ${fact[0](made)}.` : "";
    return `Nothing here turns ${NAME}: turn it past the notch, and it asks for an offer instead.${now}`;
  }
  if (!made) return EXPLAIN_UI.measuring;
  if (!turned) return capital(`${fact[0](made)}.`);
  const only = st.only ? `, toward ${st.only} only` : "";
  const knobs = st.knobs && st.knobs.length ? ` Here it turns ${series(st.knobs)}${only}.` : "";
  return `${capital(turnedWord(c, st.at))}, ${fact[1](made, turned)}.${knobs}`;
}

/** The figure's text for a screen reader: what is drawn (the sentence beside
 *  it says what was measured, and is read on its own). `turned` is whether a
 *  turned render is drawn beside the made one; without it, the sound as it
 *  is is the whole figure. */
export function explainAlt(c, sound, kind, turned = true, face = false) {
  const what = {
    bands: face ? "its face, low at the base, beside how much each band moved" : "its spectrum, low at the base",
    onset: "the first note’s first 400 ms",
    level: "its level over the phrase",
    motion: "a held note over time",
    harmonics: "a held note’s harmonics",
  }[kind];
  return `${c.name.toUpperCase()} on ${sound}: ${what}, ${turned ? "as made dashed and turned lit" : "as it is"}.`;
}

/** The lesson on filters: its title, its button, and its three steps.
 *  `name` is the sound in hand; `bright` is what BRIGHT does on it
 *  (perform.js `explainOf` for BRIGHT: `pending`, `search`, `knobs` in words,
 *  and `cut`, whether one of them is a filter's cutoff). */
export const LESSON_TITLE = "Learn · what a filter does";
export const LESSON_BUTTON = "Learn: what a filter does";
export const LESSON_LENGTH = "1 min";
export function lessonSteps(name, bright, face = false) {
  let third;
  if (!bright) third = "BRIGHT listens for where the energy sits, whatever moves it.";
  else if (bright.pending) third = `BRIGHT listens for where the energy sits; on ${name} it is still listening.`;
  else if (bright.search) third = `On ${name}, no knob moves BRIGHT: turned, it asks for an offer instead.`;
  else if (bright.cut) third = bright.knobs.length > 1 ? `On ${name}, BRIGHT turns ${series(bright.knobs)}: a filter’s cutoff is one of them.` : `On ${name}, BRIGHT turns ${bright.knobs[0]}: the same kind of knob as this lesson’s cutoff.`;
  else third = `On ${name}, BRIGHT turns ${series(bright.knobs)}, not a filter: it listens for where the energy sits, whatever moves it.`;
  return [
    {
      h: "A sound has a shape",
      p: face
        ? [`This is ${name}’s face: its spectrum stood up, low frequencies at the base, high ones at the top.`, "Where the face is wide, the sound has more there than most of your sounds; where it is narrow, less."]
        : [`This is ${name}, its spectrum stood up: low frequencies at the base, high ones at the top.`, "Where the shape is wide, more of the sound is in that band; where it is narrow, less."],
      try: "Play it, and watch the bright line: that is what you hear, now.",
    },
    {
      h: "A filter lets some through",
      p: [`This lowpass filter, on ${name}, keeps what is below its cutoff and cuts what is above.`, "Each cutoff is played about as loud as the sound itself, so you hear it darken, not fade."],
      try: "Drag the cutoff down while it plays: the top of the shape narrows, and the sound darkens.",
    },
    {
      h: "What to remember",
      list: [
        "A lowpass filter keeps the lows and cuts the highs.",
        "Its cutoff is where the cutting starts.",
        third,
        "The shape shows it: its top is the sound’s highs.",
      ],
      try: `Done leaves ${name} as it was: the filter was only for the lesson.`,
    },
  ];
}

/** What the lesson says when a render of it fails, or when the filter has
 *  to go after the sound: `reason` is the engine's (`lesson_filter`'s
 *  `error`, or `after` for its `placement`); `filtered`, whether it was the
 *  filtered render. */
export function lessonTrouble(name, reason, filtered) {
  if (reason === "after") return `${name} has no room for one more module, so this filter goes after it, at one cutoff for every note.`;
  if (!filtered) {
    if (reason === "silent") return `${name} is silent on the phrase, so the lesson has nothing to show.`;
    if (reason === "no_tree") return `${name} couldn’t be read, so the lesson has nothing to show.`;
    return `${name} doesn’t pass the vet, so the lesson can’t play it.`;
  }
  if (reason === "silent") return `Through the filter at this cutoff, ${name} is silent: drag the cutoff up.`;
  if (reason === "no_tree") return `${name} couldn’t be read, so the filter can’t go on it.`;
  return `Through the filter at this cutoff, ${name} doesn’t pass the vet, so it isn’t played: try another cutoff.`;
}

/** The lesson's cutoff, in the knob's own unit, on the held note. */
export function cutoffWord(hz) {
  return `cutoff ${hzWord(hz)}`;
}

/** The lesson's ▶, by what it plays. */
export function lessonPlay(name, filtered, playing) {
  if (playing) return "Stop";
  return filtered ? `Play ${name} through it` : `Play ${name}`;
}

/** Where the lesson is: "2 of 3". */
export function stepOf(i, n) {
  return `${i + 1} of ${n}`;
}
