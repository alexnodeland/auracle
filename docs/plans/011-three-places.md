---
title: "Three places: the shared controls, the bar, then each screen"
number: 11
status: active
author: Claude Code
created: 2026-12-24
updated: 2026-12-24
originating_proposal: 12
related_adrs: [4, 9, 11, 12, 13, 17, 18, 25, 27]
---

# Plan-011: Three places

## Objective

Build [RFC-012](../proposals/012-three-places.md) in steps that each ship
alone, and lose no function on the way. #685 tracks it.

## Steps

A screen is built in modules of its own, not in `main.js`
([ADR-030](../decisions/030-a-module-owns-its-state.md)): its step first moves
what it keeps out of `main.js`, then changes it
([Plan-012](012-main-js-taken-apart.md)).

Each row is one PR. A control that its own screen's step will remove is left
alone until then.

| Step | What ships | Done when |
| --- | --- | --- |
| 0 | Specs, film scripts and screenshots change level through one helper (`tests/web/stops.js`); toast lanes come from one list (gone with step 2a) | No spec outside the navigation ones names `.rail-stop`, held by `stops.test.mjs`; nothing a player sees changes |
| 1a | The parts, plain and glass, on a specimen page of their own, with the frame-time page | The parts pass the checks below; the app is untouched |
| 1b | The text buttons and every Close, from the parts | Six near-copies and eight Closes are one each: `.btn.text` and `.btn.close` in `parts.css`, held by `small_buttons.spec.js` and `one-close.test.mjs`. Their words keep their capitals (`.btn.caps`) until their screen's own step |
| 1c | The raised and outlined buttons | Each paints 28 to 36 px and answers a finger over 44, and one at most is filled on a screen: `.btn.flat`, `.btn.go` and `.btn.split` in `parts.css`, held by `raised_buttons.spec.js` and `one-button.test.mjs`. The four old kinds are gone; XY, stage mode and share keep their look until 1d, RECORD AGAIN until 1e |
| 1d | The round buttons and segmented switches | |
| 1e | The rows in the sounds list | |
| 2a | The header: the sound's capsule, what is running with its Stop, Find, the … menus | The menu bar is gone, and each of its rows has its new home: one line at every width (`header.js`, held by `header.spec.js`), with the sound's sheet and … opened from it. Recording and latched notes still show only at their own controls. A toast stands on the line, in the place of the sound's name, at every level and size, with ▶ and Stop in reach (`toast-view.js`, held by `toasts_keep_clear.spec.js`) |
| 2b | The bar, the depth switches, Keys, ⌥1 to ⌥3 and the arrows; the hidden live region | The rail and the phone's tab bar are gone; hashes, zoom and saved view behave as before: `bar.js`, held by `bar.spec.js` and `header.spec.js`. On a phone held upright the sounds' button stands at the foot, before the places, until step 4 moves the sounds into the capsule's sheet: the line at the top has no room for it beside the name, Stop and the switch. Decided by the maintainer on 2026-12-25, with the boards in front of them: there the model view is a row of … (as on a small phone on its side, under 660 px wide, whose line has no room for the button either: that follows from the answer, which was about upright phones), the bar stays at the bottom under the keys, and on a phone on its side a message stands just under the line |
| 2c | The names in sentence case and *places* for *levels*, in the app, the guide, the reference and the landing page | It merges right behind 2b, the same day, so the bar's names and the sentences' differ for hours, not a release. No sentence a player reads has a name in capitals, but in a label still drawn so (EVOLVE POOL), which waits for its screen's step, and in the films until they are recorded again (#696): the `names` block in `www/brand/voice.md`, held by `www/checkwords.py` |
| 3 | Perform | One main action; … holds the rest. … is done: `perform_menu.spec.js`. Its own tabs on a phone, *controls* and *under the hood*, which stood right under the switch's Controls and Patch, the same word twice, went with it. The drawing free on the page, no name, blurb or status line, and the drawing there with a phone's keys up: `perform_drawing.spec.js` |
| 4 | The sounds: a sidebar when wide, a sheet when not | One list in both, and no button for it at a phone's foot |
| 5 | Evolve | One question on screen; Pool uses step 4's list, and with the sidebar open isn't shown twice |
| 6 | Taste, then Learning | Map and Learning behind a switch |
| 7a | Patch's controls, and adding a module on the cable | As drawn in `docs/notes/shell-2026-12/patch` |
| 7b | Patch top to bottom on a phone | A layout of its own, measured like the others |
| 8 | Answer, Song, Run, Between, one PR each | Each is off until asked for |

**The clearing (2026-12-27).** The maintainer set a list of interface rules as the
standard: delete all text a player can act without, no capitals, no words joined
by dots, one fact once, explanations in a tooltip or behind *Show more*. The
drawings of every screen under them are approved
([`cleared/`](../notes/shell-2026-12/cleared/)), as are Patch and how a module is
added to it ([`patch/`](../notes/shell-2026-12/patch/)). It lands in small
branches: Perform's words and How it works; Patch's legend, which moves to the
guide, and its heading; the sounds list and the keys bar; Evolve; Taste and
Learning; then normal case everywhere. Steps 4 to 7b build on them.

**What can start now:** 1a, the helper half of 0, the ADR amendments, and the
drawings RFC-012 still owes. **What waits** for the open branches
(`perform-phone`, `menu-bar-still`, `levels-phone`, `words-clear`): the rest.
After 2, the screens don't depend on each other, except that 5 needs 4. A way
can ship as soon as its screen has.

## Nothing is lost

[The inventory](../notes/shell-2026-12/inventory.md) is the acceptance list
(its line numbers are its own commit's). A step's PR says where each of its
rows went. A row is removed only with the maintainer's yes.

| Today | Goes to |
| --- | --- |
| Rail, phone tab bar, wordmark | The bar; the wordmark and its lamp stay in the header, and on a phone the lamp is in the sound's capsule |
| Sound in hand and its ▶ | The sound's capsule in the header |
| Rate and save the sound in hand | The top of the capsule's sheet; 1 to 5 and M still work, and so does swiping a row |
| Rename, compare, record again, cut | A row's …; a group's fold and the walkthrough stay at the list's head |
| Stop, the job's words, recording, latched notes | Beside the capsule, in every place |
| MODEL ⌥ | A hold on ⌥; on a touch screen it stays a visible toggle, to hold or to tap, but on a phone held upright (2026-12-25) or a small one on its side, whose lines have no room for it, where it is the row *The model view* in … |
| TAUGHT n | Beside Learning's switch, and in Evolve while you pick |
| Film link, first-steps pill, ? answers and the lesson | Unchanged; the film link moves into … |
| Offer and Next, Take | Offer (N passes and grows another), Take it |
| Peek, Blend | The Yours / Offer switch, which slides between the two, on Controls only; B still holds (#806) |
| Pass, Keep, Back | [Drawn](../notes/shell-2026-12/perform/) and approved 2026-12-25 |
| Wander | On the panel, removable in Arrange |
| XY, stage mode, arrange, velocity plays, share, record | Perform's …; leaving XY and stage stays on screen |
| How it works, under the hood | One thing in Perform's …, whose rows still open a knob in Patch |
| Circuit / face, ↓ patch, a card's "put it in your hands", what each generation did | Evolve's … |
| Next step, see what changed, the guess, how the pair was dealt | Evolve's one sentence |
| EVOLVE's small map | Stays unless the maintainer says otherwise |
| Style names, forecasts, all weights, the time track | On Learning and Map themselves |
| Color by taste, replay, copy as JSON, the math, taste files | Taste's … |
| Keep as new, pick the edit, undo to as opened | Patch's edit bar, there only while there are edits, with nothing in it filled |
| Add module, fit, −, +, edge chips, set aside, the model's guess, the module in hand and its sheet | On Patch's canvas, as now |
| Locks, new patch, legend, layout, detail, bookmarks | Patch's … |
| The pair inside Patch | Drawn before step 7a |
| Octave, hold, volume, silence | Always on the keyboard strip |
| Arp, unison, sync, glide, span, MIDI | The keyboard strip's own … |
| Warm start, keep-as-new comparison, scope, picture panel, alarms | Unchanged, drawn from the parts |
| Toasts | On the header's line, in the place of the sound's name, for their few seconds; under it on a phone on its side, and on its second row under 350 px wide |
| ⌘K only items | Stay, and … names the ones that belong to a place |

## Checks every step owes

- Chromium, Firefox and WebKit at Safari's real sizes (402 × 725, 375 × 547,
  874 × 330, 667 × 331), a tablet both ways, and a desk; and CI's Linux fonts,
  whose widths differ.
- Every painted height, and the distance between neighbors under a finger,
  measured by a spec, not by eye.
- Glass on and glass off.
- Contrast over solid green, amber and white, in glass and in plain; forced
  colors; text 25% larger; Tab never landing under the bar
  (`scroll-padding`).
- The three speed budgets nearest the screen, on the reference profile. For
  Evolve that is ▶ after a pick, which takes up to 1.5 s today against 0.1
  (#221).
- What describes the screen, changed in the same PR, with its picture.

## Risks

- **A slot that changes meaning.** RFC-012 rule 5, with a spec that presses as
  an offer lands.
- **Glass on the Air.** Unmeasured. Plain is complete on its own, so this
  can't block a step.
- **A half-old app.** Step 1 reaches every screen at once, so the largest
  visible change comes early and evenly.
