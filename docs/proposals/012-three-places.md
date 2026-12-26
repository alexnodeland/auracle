---
title: "Three places: small controls, one floating bar, and what each screen is for"
number: 12
status: accepted
author: Claude Code
created: 2026-12-24
updated: 2026-12-24
supersedes: null
superseded_by: null
---

# RFC-012: Three places

## Audience

- **The maintainer**, who approved the mock-up and its words on 2026-12-24.
  *Decided* below is theirs, from three rounds of questions that day.
- **Anyone building it** under [Plan-011](../plans/011-three-places.md).

## Context

The maintainer's verdict on the app, 2026-12-23: the buttons are "ridiculously
large", "just too much", "large and badly organized", and it needs "much more
modern navigation handling", with "the glass look", "while keeping the same
spirit of the branding".

The inventory ([`docs/notes/shell-2026-12/inventory.md`](../notes/shell-2026-12/inventory.md),
read from the code at `12219baf`) says why it looks that way:

- **About 70 separate style rules** draw something you press. There is no
  shared base. Six of them are nearly the same small text button, and "close"
  has eight of its own.
- **Every boxed control on a phone is at least 40 px tall**, because the touch
  area and the painted box are the same thing.
- **EVOLVE draws about ten boxes to ask one question.**
- **PERFORM draws Peek, Take and Pass before there is an offer** to use them
  on.
- **Navigation differs by screen.** Five unlabeled icons on a desk; six named
  tabs in another order on a phone, one of which (Keys) isn't a place.

## Decided

1. **Three places: Perform, Evolve, Taste,** named, in that order, in one slim
   floating bar. Patch is the deeper half of Perform and Learning the deeper
   half of Taste, each behind a small switch. The keyboard pulls up from the
   bottom. Zooming in and out works as it does now.
2. **Glass and quieter words.** Glass on what floats; the capital-letter
   buttons become sentence case as each screen is rebuilt. Knobs and modules
   keep their capitals.
3. **These words:** Controls, Patch, Pair, Pool, Map, Learning; Offer, Yours,
   Take it, Undo, Evolve from this, Evolve pool, Pick ‹sound›, Play it; and
   lines such as "Soft Bell 2 is on offer. Switch over to play it."
4. **All four ways to play** get a place: Answer (you play, and it answers),
   Run (it runs, and you react), Song (you hear it in your song) and Between
   (you point one sound at another).
5. **The order:** the small controls, then the bar, then each screen. The
   glass is measured on a 2018 MacBook Air's budget in Firefox, with a plain
   version if it is too slow.
6. **Keys.** ⌥1, ⌥2 and ⌥3 go to Perform, Evolve and Taste, in the bar's
   order. From another place each lands on the first half (Controls, Pair,
   Map); pressed where you are, it opens the deeper half, and again comes
   back. ⌥← and ⌥→ walk the bar. ⌥↑ and ⌥↓ keep today's zoom. ⌥4 and ⌥5 go.
   This amends [ADR-017](../decisions/017-the-levels-keys.md).
7. **The four ways are settings of what is there, not new screens.** None is
   on until asked for, so no screen gets busier.

   | Way | Where | What it is |
   | --- | --- | --- |
   | Answer | Perform's … menu | An offer grows by itself when you stop playing. Wander's *ideas* already grows one about every 24 s; this is a new cue for the same thing |
   | Song | Perform's and Evolve's … menus | Every sound is heard over your loop instead of the app's phrase |
   | Run | Evolve, beside Pair and Pool | Sounds follow one another; you react, or don't |
   | Between | Taste's Map | Pick a second sound and walk toward it |

8. **Names in prose follow the buttons:** Perform, not PERFORM, and the
   screens are *places*, not *levels*. The guide, the reference, the landing
   page and the app switch together when the bar ships, and the voice guide's
   rule ("always in capitals, in prose too") changes with them. Films keep
   their capitals until they are re-recorded.
9. **Offer and Evolve from this stay two things.** On Controls the button is
   Offer: it grows a sound you can try against yours, and nothing joins the
   pool until you take it. In Patch it is Evolve from this, and it does what
   ⚡ does today. The mock-up ran one engine call for both.
10. **Wander stays on the panel** with the other dials, and Arrange can remove
    it. It is ridden while playing, and MIDI maps to it.

The approved mock-up is the design reference. Its source is in
[`docs/notes/shell-2026-12/mockup/`](../notes/shell-2026-12/mockup/).

## The rules a screen is built to

1. **Painted size is not touch size.** A control is drawn 28 to 36 px tall.
   Under a finger, neighbors' centers are at least 44 px apart and touch areas
   never overlap. Under a mouse the target is what is drawn, so it takes no
   press from the rack or the map.
2. **One filled action at a time, and it is amber.** Amber is the model's
   ([ADR-009](../decisions/009-one-instrument-contracts.md)), and this keeps
   it so: the filled action is always one the model acts on or learns from
   (Offer, Evolve from this, Take it, Pick, Evolve pool). A screen with no
   such action has none. Playing is never filled.
3. **What can't exist yet isn't drawn.** Take it appears with an offer.
4. **What exists but is refused stays, and says why** when pressed. Evolve
   pool with too few picks is one; Pick before you have heard the sound is
   another, so an Evolve seen for the first time is never two drawings with
   nothing to do.
5. **Nothing changes under the hand**
   ([ADR-025](../decisions/025-every-interaction-answers-at-once.md)). The
   main action has one place, pinned to an edge, and the others grow away from
   it. A press acts on what the button said when the press began. Where the
   button changed by itself, or turned into Stop, it takes no new press for
   300 ms and shows it was touched. A change the player made (tapping card B)
   costs no wait.
6. **Whatever is running can be stopped from every place.** A recording, a
   generation, ⚡, a file, latched notes: each shows beside the sound's name
   in the header with its own Stop. The main action never holds the only one.
7. **Touching a control returns the switch to Yours.** The dials turn only the
   sound in hand, so with Offer left on they would turn in silence.
8. **Rare actions live in the place's … menu,** a sheet on a phone. ⌘K still
   lists every one, and Find is the first row of each … sheet, since a phone
   has no ⌘K.
9. **One set of parts:** round icon button, capsule, segmented switch, menu,
   sheet, dial. A screen that needs another adds it to the set, drafted and
   approved first ([ADR-011](../decisions/011-one-design-system.md)).
10. **Glass never rests on a measured picture,** and carries no information. A
    list or the rack may scroll under it.
11. **State is never color alone.** The current place, the pressed half, and
    Yours against Offer each have an edge, an underline or a label as well.
    They are drawn in forced colors too.

## Glass, and the plain version

The plain version is built first and is complete: solid fills from the same
tokens, the same edges, the same layout. Glass is one switch on top of it. The
app uses plain when the browser can't blur, when the system asks for less
transparency or more contrast, and wherever the measurement says glass costs
too much. Not every browser reports the first of those, so *Plain controls* is
a setting in ⌘K as well.

**Contrast.** Text on a floating control holds 4.5:1 and a mark of state 3:1,
over solid green, amber and white, not only over the background. One mark is
held to less: the edge of a refused button on glass is 3:1 over the background
and over the white keys as a sheet dims them, the brightest thing that passes
behind one. Over solid white it made the button you can't use the loudest. By
the mock-up's own colors it doesn't yet: a place's name falls to about 2.2:1 over
green, and the pill behind the current place is about 1.5:1 against the bar.

**No light behind the page.** The mock-up brightened the whole page with the
note's level. It says nothing the drawing's own glow doesn't, it is drawn
again on every frame behind the glass, and it goes.

**What we can't measure here.** The reference profile slows the engine's wasm
in every browser and the page's scripts in Chromium only. It slows neither
painting nor compositing, so a green budget run says nothing about blur on an
Air. A page that shows glass and plain in turn over a moving drawing and
prints frame times is part of the first step, to be opened on the Air itself.
Until that has been read, plain is the default in Firefox.

**A first reading, on a fast Mac.** The mock-up at 1440 × 900, twice the pixel
density, glass and plain in turn, 270 frames of each. Frames over 20 ms:

| | Firefox, glass | Firefox, plain | Chromium, either |
| --- | --- | --- | --- |
| A note held, the drawing glowing | 33 | 14 | 0 |
| A dial turning | 30 | 0 | 0 |
| The pool scrolling under the bar | 0 | 0 | 0 |

One run, on a machine busy with other work, with glass first in each pair, so
it shows a direction and not a size. The script is
[`glass.cjs`](../notes/shell-2026-12/glass.cjs).

## On a phone

- **Upright,** the places and Keys are in the bar at the bottom, and the keys
  open over it, so that one spot opens and closes them (the maintainer,
  2026-12-25). **On its side,** they are in the header, since the bottom belongs
  to the keys.
- **One sheet at a time.** Opening the sounds or a … menu lowers the keys, and
  closing it brings them back. A sheet with a field in it fits what iOS's own
  keyboard leaves (`visualViewport`, which the app doesn't read today).
- **The bar takes taps, not slides:** a slide from its end is Safari's Back.
  Pressing the place you are at opens its other half, as its key does, which
  saves a reach to the top.
- **What a hover says on a desk** needs another way in. The inventory lists
  eleven things a finger can't reach now; a screen's step answers its own.

## What stays underneath

The five levels stay as the app's own model: `show(level)`, `body[data-level]`,
`levelChanged`, the hashes (`#perform` … `#learning`), the saved view and the
zoom axis in `levels.js`. The bar and the switches are a new surface over
them. That keeps links, films' scripts and saved sessions working, and lets
each screen be rebuilt alone.

Pair and Pool are the exception: they are two halves of one level today. The
half is saved and has its own hash (`#pool`), and ⌥2's second press ships with
the screen that has it.

A move is announced to a screen reader by the level's name in the menu bar
(`#where`). A hidden live region takes that over and says the place and half.

## What the mock-up doesn't settle

Each is drawn and approved before its screen is built:

- **Letting an offer go.** Pass teaches the model, so it can't happen silently
  or be a swipe away by accident. N still passes and grows another, and B can
  still be held to hear the offer.
- **Keep and Back** once a sound has moved from its home. Back glides to the
  last sound kept or opened. Undo steps back through turns, and ⌘Z takes back
  a pick. They are three different things and need three clear names or
  places.
- **Blend** between yours and the offer. *Settled 2026-12-25:* the switch between
  them slides, and stops anywhere between (#806).
- **The pair inside Patch** (*teach* today).

## Options considered

- **Restyle the buttons and keep five stops.** Cheapest. It leaves the
  navigation the maintainer called badly organized.
- **Replace the shell in one change.** One consistent moment, but a very large
  review, and nothing ships until all of it is right.
- **Three places over the five levels, one screen at a time (chosen).** For a
  while, rebuilt screens sit beside old ones. The shared controls land first
  and everywhere, which makes that difference small.

## Costs

- 99 of 107 spec files select by id, so ids are kept where a control survives.
  50 specs move between levels through one helper, and 20 press the rail
  directly; those go through the helper first.
- Seven lists in `main.js` (`LANE_*`, `RAIL_COLUMNS`) keep toasts clear of the
  controls, and measure only what is inside `.stage`. They must learn the bar.
  (They are gone: since 2026-12-25 a toast stands on the header's line.)
- [ADR-009](../decisions/009-one-instrument-contracts.md) (undo, printed keys)
  and [ADR-018](../decisions/018-the-pad-keys.md) (N, ↵, ⇧⌫) are amended with
  ADR-017.
- The guide's pictures, `keyboard.md`, `levels.md` and each `views/` page
  change with the screen they describe ([ADR-004](../decisions/004-descriptions-stay-true.md)).
