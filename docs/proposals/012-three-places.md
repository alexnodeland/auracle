---
title: "Three places: small controls, one floating bar, and what each screen is for"
number: 12
status: in-review
author: Claude Code
created: 2026-12-24
updated: 2026-12-24
supersedes: null
superseded_by: null
---

# RFC-012: Three places

## Audience

- **The maintainer**, who approved the mock-up and its words on 2026-12-24.
  *Decided* below is theirs; *Proposed* is not yet.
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

The approved mock-up is the design reference. Its source is in
[`docs/notes/shell-2026-12/mockup/`](../notes/shell-2026-12/mockup/).

## The rules a screen is built to

1. **Painted size is not touch size.** A control is drawn 28 to 36 px tall
   inside a touch area of at least 44 px.
2. **One filled action at a time, and it is amber.** Amber is the model's
   ([ADR-009](../decisions/009-one-instrument-contracts.md)), and this keeps
   it so: the filled action is always one the model acts on or learns from
   (Evolve from this, Take it, Pick, Evolve pool). A screen with no such
   action has no filled button. Playing is never amber.
3. **What can't exist yet isn't drawn.** Take it appears with an offer.
4. **What exists but is refused stays, and says why.** The voice guide's rule
   is that a refusal gives its reason, so Evolve pool with too few picks is
   still there and answers when pressed. Rule 3 is for things with nothing to
   act on; this is for things a player would look for.
5. **Nothing changes under the hand** ([ADR-025](../decisions/025-every-interaction-answers-at-once.md)).
   The main action has one slot with room kept for it, so an arriving offer
   moves nothing. A press acts on what the slot said when the press began, and
   a slot that has just changed takes no new press for 300 ms.
6. **Rare actions live in the place's … menu,** a sheet on a phone. ⌘K still
   lists every one.
7. **One set of parts:** round icon button, capsule, segmented switch, menu,
   sheet, dial. A screen that needs another adds it to the set, drafted and
   approved first ([ADR-011](../decisions/011-one-design-system.md)).
8. **Drawings are plain.** Glass never sits behind or over a measured picture,
   and it carries no information.

## Glass, and the plain version

The plain version is built first and is complete: solid fills from the same
tokens, the same edges, the same layout. Glass is one switch on top of it. The
app uses plain when the browser can't blur, when the system asks for reduced
transparency, and wherever the measurement says glass costs too much.

**What we can't measure here.** The reference profile slows the engine's wasm.
It does not slow painting or compositing, so a green budget run says nothing
about blur on an Air. A page that shows glass and plain in turn over a moving
drawing and prints frame times is part of the first step, to be opened on the
Air itself. Until that has been read, plain is the default in Firefox.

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

## What stays underneath

The five levels stay as the app's own model: `show(level)`, `body[data-level]`,
`levelChanged`, the hashes (`#perform` … `#learning`), the saved view and the
zoom axis in `levels.js`. The bar and the two switches are a new surface over
them. That keeps links, films' scripts and saved sessions working, and lets
each screen be rebuilt alone.

## Proposed, for the maintainer

1. **Keys.** ⌥1, ⌥2 and ⌥3 go to Perform, Evolve and Taste, in the bar's
   order. Pressing the one you are at goes to its deeper half and back. ⌥ and
   the arrows keep today's zoom. This amends
   [ADR-017](../decisions/017-the-levels-keys.md), whose ⌥1–5 follow an order
   nothing on screen would show any more.
2. **The four ways are settings of what is there, not new screens.**

   | Way | Where | What it is |
   | --- | --- | --- |
   | Answer | Perform's … menu | An offer grows by itself when you stop playing, instead of on a press |
   | Song | Perform and Evolve's … menus | Every sound is heard over your loop instead of the app's phrase |
   | Run | Evolve, beside Pair and Pool | Sounds follow one another; you react, or don't |
   | Between | Taste's Map | Pick a second sound and walk toward it |

   None is on until asked for, so nobody sees four more buttons.
3. **"Places".** The app and guide say *levels* today. With three in a bar,
   *places* is the plainer word, and Patch and Learning are "deeper in".
4. **View names in prose** follow the buttons: Perform, not PERFORM. The voice
   guide says "always in capitals, in prose too", so this changes a rule. All
   five names change in one step with the bar, in the app, guide, reference
   and landing page. Films keep theirs until they are re-recorded.

## What the mock-up doesn't settle

Each is drawn and approved before its screen is built:

- **Peek and Pass.** The Yours / Offer switch does Peek's job; B can still be
  held. Letting an offer go without taking it needs a control and a word, and
  it teaches the model, so it can't happen silently.
- **Keep and Back** once a sound has moved from its home. Undo covers Back.
- **Blend** between yours and the offer.
- **On a phone:** what a weight or a module says on hover today, and why a
  button is off. The inventory lists eleven things a finger can't reach now.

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
- Six stylesheet-dependent lists place the toasts and must follow the bar.
- The guide's pictures, `keyboard.md`, `levels.md` and each `views/` page
  change with the screen they describe ([ADR-004](../decisions/004-descriptions-stay-true.md)).
