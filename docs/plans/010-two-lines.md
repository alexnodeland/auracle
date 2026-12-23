---
title: "Two lines: every sound drawn by pitch and by loudness over time"
number: 10
status: active
author: Claude Code
created: 2026-12-23
updated: 2026-12-23
originating_proposal: 6
related_adrs: [1, 4, 11, 12, 13, 25, 27]
---

# Plan-010: Two lines

## Objective

Build [ADR-027](../decisions/027-a-sound-is-two-lines.md): replace the vessel
with two lines, energy by pitch and loudness over time, everywhere a sound is
drawn. #638 tracks it.

## Where the vessel is drawn

All of it goes through `drawVessel` (`apps/web/vessel.js`), over the geometry
in `faces.js`:

| Where | Code |
| --- | --- |
| Bank rows, chips, cards, the menus and the warm start | `faceImage`, `paintFaces` (`main.js`) |
| TASTE's map, for a sound up close | `drawMapFace` (`main.js`) |
| A sound moving between two places | `drawFlyingFace` (`main.js`) |
| The shared card | `buildCardSvg` (`main.js`) |
| PERFORM's well, its offer, and stage mode | `perform.js`, with `live-face.js` for what sounds now |
| "Without this module", at OUT | `main.js` |
| How it works | `explain.js` |
| AUDIO IN | `audio-in.js` |

## Tasks

Each PR leaves the app whole. The vessel goes when nothing draws it.

| PR | What it does | Needs |
| --- | --- | --- |
| A | The decision and this plan | – |
| B | **The measurement.** The face carries its absolute level, each slice's, and loudness over time finely enough to show a 20 ms attack. Faces stored before it are measured again and never misread. The shipped presets' faces grow no more than the first load can carry (#301): measure it. | – |
| C | **The drawing.** One module: pure geometry with unit tests, and one painter for every size. A value read back off the drawing equals the measurement. | B |
| D | **Rows, chips, cards, menus and TASTE's map** | C, and the open branches in `main.js` merged |
| E | **PERFORM and stage mode:** the sound in hand, an offer laid over it, and what sounds now, over the keyboard a note lights | C, and the open branches in `perform.js` merged |
| F | **Looking closer:** note by note, then the measurements, on the sound in hand and on two sounds compared | D, E, and its words approved |
| G | **The shared card, the landing page, the guide and the reference.** `vessel.js` is removed. | D to F |

The films follow in #142.

## Rules for every task

- **Budgets.** A row's face is painted within a frame and never waits for a
  render ([ADR-025](../decisions/025-every-interaction-answers-at-once.md)).
  The reference machine is the Intel MacBook Air in Firefox.
- **Legible at its size.** At a row's size the two lines carry no labels, and
  must still tell two sounds apart. Each size is checked on the 62 presets: how
  many pairs a reader could not separate, against the vessel at the same size.
- **Not by color alone.** Where two sounds are laid over each other, each is
  also named.
- **Words.** The first depth's words (bass, middle, top; starts at once, swells
  in; holds, dies away) need rows in `www/brand/voice.md`, approved by the
  maintainer before they ship.
- **Descriptions.** The guide, `www/reference/src/features/faces.md` and
  `docs/architecture/web-runtime.md` change in the PR that changes what they
  describe ([ADR-004](../decisions/004-descriptions-stay-true.md)).

## Done when

- No view draws the vessel, and `vessel.js` is gone.
- The same sound looks the same in every bank, on every card and at every size.
- Two sounds can be laid over each other in EVOLVE and PERFORM, and looked at
  closer down to the values.
- The rows, the well and a comparison meet their budgets on the reference
  machine.
