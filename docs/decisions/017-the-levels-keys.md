---
title: "The levels' keys: ⌥ and an arrow, ⌥1–3, hold ⌥, ⌘K"
number: 17
status: accepted
author: Claude Code
created: 2026-10-02
originating_proposal: 6
superseded_by: null
---

# ADR-017: The levels' keys

## Status

Accepted by the maintainer (Plan-008, §6 Q1). It amends one point of
[ADR-009](009-one-instrument-contracts.md): "⌥1–4 for views". The rest of
ADR-009 stands, and [ADR-016](016-space-plays-everywhere.md) (Space plays the
sound you're playing everywhere) is unchanged.

*Amended 2026-12-25* by [RFC-012](../proposals/012-three-places.md) (Decided 1
and 6, the maintainer's, 2026-12-24), as Plan-011's bar shipped: three places
took the rail's place, so ⌥1–3 are theirs, pressed again for the deeper half,
⌥← and ⌥→ walk the bar, and ⌥4 and ⌥5 are gone. *Decision* below is as it
stands now; *Context* and *Options Considered* are as they were in October,
when the levels had a rail and five digits.

## Context

RFC-006 makes the five views one space around the sound in hand: TASTE zoomed
out, PERFORM the sound, PATCH zoomed in, LEARNING past TASTE, and EVOLVE beside
PERFORM. Plan-008 builds it as levels with a rail at the stage's right edge in
place of the tabs. ADR-009 gave the views ⌥1–4, which was never built (no ⌥
handling existed), and there are five levels now, on an axis with one level
beside it. The approved prototype binds ⌥ and the arrows to that geometry,
⌥1–5 to the levels, a held ⌥ to the model view, ⌘K to one list of
everything, and `-` and `=` to zoom.

## Decision

- **⌥↑ zooms out and ⌥↓ zooms in** along PATCH, PERFORM, TASTE, LEARNING. At
  an end of the axis the key does nothing. From EVOLVE a step is measured from
  PERFORM, the level it sits beside.
- **⌥← and ⌥→ walk the bar**, Perform, Evolve, Taste, each at its first half
  (PERFORM, EVOLVE, TASTE), whichever half of the place you leave you were at.
  At its ends they do nothing.
- **⌥1, ⌥2 and ⌥3 go to** Perform, Evolve and Taste, in the bar's order. From
  another place each lands on the first half. Pressed where you are, ⌥1 and ⌥3
  change to the other half, PATCH or LEARNING, and back; ⌥2 does nothing yet.
  A press on the place in the bar does what its key does. So PATCH from
  elsewhere is ⌥1 twice, which is how ⌘K prints it (*⌥1 ⌥1*). The digit is read from the key's code, since ⌥1 types a character on a Mac.
- **They come first.** They are taken before any focused control (a knob turns
  on the arrows, a list walks on them), except in a text field, where on a Mac ⌥ and an
  arrow move by word (on Windows and Linux Alt ← there is the browser's Back,
  left to it), and under any modal dialog showing (the warm start, the commit
  pair, the ? card, stage mode, a lesson), whose level must not change
  unseen. Non-modal panels (MIDI, KEYS ⋯, the scope's settings, Compare)
  leave them working. ⌥ alone is taken too, since Firefox and Edge on Windows open the
  window's menu on it.
- **Holding ⌥ shows the model view** (after 220 ms; released, it goes; another
  key pressed meanwhile cancels it, so ⌥↑ never flashes it). Built in
  Plan-008 PR B. Where there is no ⌥, a finger holds the header's own button
  for it, or taps it to keep the view up; on a phone held upright, or a small one
  on its side, neither of which has room for that button, it is a row of … that
  keeps it up (below).
- **⌘K (Ctrl K) opens the one list** of levels, actions and sounds. Built in
  PR D, which takes in ⋯ and the ? card.
- **`?` explains the control it is over** (explain.js), **and elsewhere opens
  the list** (PR D; until then the ? card).
- **`-` and `=` are not bound to zoom.** PATCH's ⌘− and ⌘= zoom its rack, and
  one stroke between the two would be one wrong level away.
- Off Apple platforms every printed ⌥ reads Alt (`platformKeys`).

On a phone, where a finger does what the keys do, the maintainer decided three
things on 2026-12-25, from pictures of each choice:

- **Held upright, the model view is in the … menu,** as its row *The model
  view*: two taps, and the view stays up until it is chosen again. The hold for
  a quick look goes with the button. The answer was about phones held upright.
  A small one on its side, under 660 px wide (640 × 360, 568 × 320), has the row
  and not the button too: that follows from the same lack of room on its line,
  and was not asked.
- **Held upright, the bar stays at the bottom, under the keys.** Nothing in it
  moves as they open or close, and one spot does both.
- **On its side, a message stands just under the line at the top,** from the
  capsule's left edge, so that it covers none of the places.

## Options Considered

### Option 1: Keep ⌥1–4 for the views

Four digits for five levels, and nothing for the geometry the rail draws.
Rejected.

### Option 2: The prototype's keys, as above (chosen)

The arrows match the rail; the digits reach any level in one stroke.

### Option 3: The prototype's keys with `-` and `=`

Rejected for the clash with PATCH's camera keys.

## Consequences

- The keymap in `www/docs/src/keyboard.md` and the ? card say these keys, and the bar's places carry their digit (`aria-keyshortcuts`, and the title).
- `apps/web/levels.js` holds the rules (`levelForKey`, `pressPlace`, `walkPlaces`,
  `keysTo`), unit-tested;
  `apps/web/shell.js` takes the keys.
- `apps/web/AGENTS.md`'s keymap line points here as well.
