---
title: "main.js taken apart: helpers, rules, parts, then the shared state"
number: 12
status: active
author: Claude Code
created: 2026-12-24
updated: 2026-12-24
originating_proposal: null
related_adrs: [4, 25, 29, 30]
---

# Plan-012: main.js taken apart

## Objective

Bring `apps/web/main.js` from 17,428 lines of code to the part that puts the
others together, by [ADR-030](../decisions/030-a-module-owns-its-state.md)'s
rules, with nothing a player sees or hears changed on the way. #690 tracks it.

## Before it starts

The open branches change `main.js` in about 150 places between them. They merge
first. Code moved under them would have to be merged by hand.

## Steps

Each bullet is about one PR. The order runs from what nothing depends on to
what everything does, so each step makes the next one smaller.

### 1. The limit, and the shared helpers

- `dom.js`: `$`, `esc`, one element maker and one for SVG. `patch.js`,
  `audio-in.js`, `takes.js`, `explain.js`, `perform.js` and `guide.js` give up
  their own. Those take their arguments in three different orders, so that is a
  rewrite with its own PR, not a move.
- `ink.js`: `tok`, `INK`, the mixes, the canvas font and `motionMs`.
- `num.js`: `clamp` and the other small arithmetic that is written more than once.
- The test that holds `main.js` at its size (ADR-030 rule 6).

### 2. The pure rules

What a function works out from what it is given, each with tests in Node:

- the module table (551 lines, the biggest) and the modules' names;
- the knobs' geometry and units;
- the cables' routes (137 lines), and the words and rates beside them that don't
  touch the page. The drawing under the same heading is step 6's;
- the rack's layout (`layoutFlow`) and the structural budget.

### 3. The parts whose state is their own

Sections whose variables few or no other sections change, as `createX(host)`:
the on-screen keyboard, arp and glide, the live scope, the lineage, Compare, the
first-run cards, the sound's card, bookmarks, sharing a patch, the catalog and
its walkthrough, the profile.

Three have variables that are assigned from outside, so each needs a verb before
it moves: the first-run cards (`warmPending`) and the profile (`resetting`),
from the engine's replies, and the catalog (`armedIdx`, `pendingTarget`), from
the rack. And three change what isn't theirs: the first-run cards the sound in
hand, the keyboard the octave, HOLD and the volume, and the bookmarks the small
map. Each asks for that through `host` until step 4 gives it an owner.

### 4. The shared state, one owner each

The 143 variables changed from elsewhere, and the 41 objects whose contents
are, one store at a time, readers moved first and then writers. The first is
tried on a small state library and by hand, and the maintainer chooses
(ADR-030). The large ones are the sound in hand; the pair on the table; the bank
and its rows; the rack's selection, locks and camera; what is played (octave,
HOLD, volume); and what is saved, with the names the app used to have. Each is
planned when step 3 has shown who still uses it.

A store tells its listeners in the same task, so nothing under the hand waits
for a turn, and a background result still goes through `hand.js`.

What draws from a store moves once the store is there: the bank's list, the
toasts, the faces, the pair's flow, the pair at a commit, taking back, taking a
sound up, the audio's helpers and ⌘K's commands. Together they are about 3,200
lines of code. Where
Plan-011 rebuilds one, it moves there and not twice.

### 5. The engine's replies

The worker's replies are one function of about 1,600 lines. Each reply goes to
the store or part it is for, through one table of who answers what.

### 6. The rack

`buildRack` is one function of 976 lines. [Plan-011](011-three-places.md)
rebuilds the Patch screen in its steps 7a and 7b, so the rack is taken apart
there and not twice.

## With the new shell

Plan-011's screens are built in modules of their own from the start: a screen's
step moves what it keeps out of `main.js` before it changes it.

## Each step checks

- `node tests/web/moved.mjs <commit>^ <commit>` on each move. It shows that
  everything that left `main.js` is in another script with the same words, its
  comments too, and that each name in it is still the thing it was, or says
  which name now comes from an import or through `host`. What left and arrived
  needn't be read again, and doesn't count toward ADR-029's 400 lines.
- What it can't show is read. That is its list *Not the move*, and what
  crosses `host`: it doesn't check that `main.js` hands over what a part asks
  for, that it is the right thing, or that what the part returns is what is
  taken from it. It has nothing to say of what runs earlier or later than it
  did, which the start's specs do.
- `tests/web/changed.mjs` names the module's specs (a helper reaches every
  view), and its section rules lose the headings that left.
- `boot_modules.spec.js`, a start with the new file lost, and how long the app
  takes to start on the reference profile, before and after. No budget holds
  that yet, and a local server hides what one more file costs, so it is measured
  with the network slowed.
- `files` in `index.html` has the new file, so that the page asks for it before
  `main.js` has come (`apps/web/tests/start-files.test.mjs` names it if not).
- `apps/web/tests/worker-protocol.test.mjs`: a module that sends to the engine
  joins its list of pages, which would otherwise pass over it in silence.
- The full gate on GitHub (`scripts/ops/check_branch.sh`). A pure rule owes
  its Node tests as well.
- `apps/web/AGENTS.md`'s table of files.

## Progress

| Step | Issue | State |
| --- | --- | --- |
| 1: the limit, the check on a move, `ink.js`, `num.js`, and `dom.js` with what `main.js` had | #690 | Built |
| 1: the other modules give up their own makers | #690 | Next |
| 2: the module table, the knobs' units, the cables' routes and words | #690 | Built |
| 2: the rack's layout, the patch's tree and the structural budget | #690 | Built |
| 3 to 6 | #690 | Next |

## As built

### Step 1, the first half

- 17 declarations left `main.js`, 61 lines of code, and arrived unchanged. It
  is at 17,942 lines and 299 `let`s: `HELD` in
  `apps/web/tests/main-size.test.mjs` has the numbers as they come down.
- **How a module reaches a helper.** `main.js` asks for the three with the rest
  of its list, under the build's stamp. A module that wants one carries its own
  stamp over (`` await import(`./dom.js${new URL(import.meta.url).search}`) ``),
  as seven modules do for each other today. `faces.js` and `live-face.js` import
  by plain names, which `index.html`'s import map sends to the stamped
  addresses, so `num.js` is on the map.
- **`ink.js` needs a page as it loads,** because `INK` is read off the
  stylesheet then. A module that imports it can no longer be loaded in Node
  without one (`tests/ink.test.mjs` gives it one), and tests load `perform.js`
  and `patch.js`. `dom.js` and `num.js` need none.
- `num.js` has `clamp` and the logistic, the one piece of arithmetic that three
  files wrote out the same. `perform.js` and `explain.js` keep a `clamp` each:
  with the bounds crossed, `main.js`'s gives the lower to a value under it and
  the upper to the rest, `perform.js`'s always the upper and `explain.js`'s
  always the lower.

### Step 2, the first three of the pure rules

- `modules.js` (the module table, and what a module is called), `knobs.js` (a
  knob's size and arc, and what a value reads as) and `cables.js` (where a
  cable runs, which green it takes, and what a modulation cable says). 43
  statements left `main.js`, 768 lines of code, and arrived unchanged. It is
  at 17,175 lines and 299 `let`s.
- **What had to be handed over first.** The tempo SYNC holds sequencers to, the
  modules to look among, and what a knob is at while PERFORM plays it were read
  from `main.js`. A commit before each move makes them arguments.
- **How a rule reaches a rule.** By a plain `import`, which the import map
  sends to the copy `main.js` asks for. None of the three waits for anything as
  it loads, so Node reads them as they are, and `main.js` still asks for every
  file at once.
- **`knobs.js` and `cables.js` import `patch.js`,** which is a part's file:
  the rates of the modulators (`RATE_HZ`, `rateHz`, `syncedStepHz`,
  `modRateOf`) are rules that live there. That is against ADR-030's rule 4
  until `patch.js` is opened and gives them a file.
- **Held to the engine.** `tests/worker/modules.test.mjs` has the engine open
  every module of the table, and `knobs.test.mjs` beside it reads every knob
  the engine says there is. A module or a site the grammar renames fails there.

### Step 2, the rest of the pure rules

- `layout.js` (how big a plate is, where its knobs and its lane stand on it,
  the three arrangements, and what a layout placed by hand is worth to a patch)
  and `tree.js` (the patch's tree by its keys, what an edit leaves of it, and
  how near it is to the engine's ceilings). 57 statements left `main.js`, 458
  lines of code, and arrived unchanged; two more, the heights of AUDIO IN's and
  CAPTURE's lanes, came from the files that draw them. `main.js` is at 16,732
  lines and 299 `let`s.
- **What had to be handed over first.** The rack a stored layout is measured
  against, the frame and what is drawn in it, and the ceilings a refusal is read
  against.
- **Held to the engine.** `tests/worker/rack.test.mjs`: the walk's keys are the
  engine's, each edit opens as the page left it, a patch opens at each ceiling
  and is refused past it with the page's own counts, and no plate covers another
  in any layout of what it deals.
- **Left for the step that owns their state.** What draws the step lane and the
  budget's readout; the layouts placed by hand (`ffStore`, `ffPlaces`); the
  bench's tree (`nodeAtKey`, `modAtKey`); the shelf's fragments and what they
  are called (`fragLabel`, `fragParamStrip`, `repairFrag`); the outline of a
  module in hand (`ghostModule`).
