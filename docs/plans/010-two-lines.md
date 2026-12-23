---
title: "Two lines: every sound drawn by pitch and by loudness over time"
number: 10
status: active
author: Claude Code
created: 2026-12-23
updated: 2026-12-23
originating_proposal: 6
related_adrs: [4, 11, 12, 13, 17, 18, 25, 26, 27]
---

# Plan-010: Two lines

## Objective

Build [ADR-027](../decisions/027-a-sound-is-two-lines.md): replace the vessel
with two lines, energy by pitch and loudness over time, everywhere a sound is
drawn. #638 tracks it. This replaces the drawing in task 3 of
[Plan-005](005-the-sound-at-the-centre.md); where a face appears, and the
flight between levels, stay as that plan and
[Plan-008](008-the-shell.md) have them.

## Where the vessel is drawn

Its geometry is in `apps/web/faces.js` and its one painter is `drawVessel` in
`apps/web/vessel.js`.

| Where | Code |
| --- | --- |
| Bank rows, chips, cards and menus | `faceImage`, `paintFaces` (`main.js`) |
| The guess in PATCH: the patch as it is, and with the module | `guessFace` (`main.js`) |
| OUT "without this module", dashed | `faceImage` (`main.js`) |
| TASTE's map, for a sound up close | `drawMapFace` (`main.js`) |
| The flight between levels | `drawFlyingFace` (`main.js`), from `shell.js`; `shownBox` (`vessel.js`) |
| What sounds now, over any face being played | `live-face.js`, `live-paint.js` and its worker |
| PERFORM's well, its offer, and stage mode | `perform.js` |
| The shared card | `buildCardSvg` (`main.js`) |
| How it works | `explain.js` |
| AUDIO IN's input | `audio-in.js` |
| The landing page and the guide | screenshots, and `www/` where it draws a face |
| The films' stage | `www/video/stage/kit.js`, which imports `vessel.js` |

`index.html`'s import map names both modules, and CI's change classifier has
`vessel.js` on a path list ([`process.md`](../process.md)).

## Tasks

A sound must not be drawn two ways at once: a row flies into the well, and a
row lights while it plays. So the app switches in one PR, built on two that
change nothing on screen.

| PR | What it does | Needs |
| --- | --- | --- |
| A | The decision and this plan | – |
| B | **The measurement.** A face gains its absolute level, each slice's, and loudness over time finely enough to show a 20 ms attack. These go after today's bytes, which keep their place and meaning, so the vessel, `explain.rs` and the sonic floor's high-band share read what they read now. A face stored without them is measured again and never misread. | A |
| C | **The drawing.** Pure geometry with unit tests, one painter for every size, and the live line on the painter worker the live faces have now. Nothing on screen uses it yet. | B |
| D | **The switch,** for every row of the table above that is in `apps/web`. The import map, the unit tests and specs that read the vessel, and the guide, the reference, the area guides and `voice.md`'s **face** row change with it. | C, and the open branches in `main.js` and `perform.js` merged |
| E | **Looking closer:** note by note, then the measurements, on the sound in hand and on two sounds compared | D, and its words approved |
| F | **The site:** the landing page and the guide's screenshots | D |
| G | **The films,** and `vessel.js` removed with the last film that draws it | #142 |

Until G, `vessel.js` stays for `kit.js` alone. The films' stage then draws a
shape the app no longer has, so no film is recorded between D and G except as
part of #142.

PR B and Plan-009's PR B both change what a face's row carries. Whichever
lands second takes one more render epoch and regenerates the presets' files.

PR B starts once the change for #637 (what new players are dealt) has merged, so
the engine's pinned files move for one reason at a time.

## Rules for every task

- **Budgets.** A row's face is painted within a frame and never waits for a
  render ([ADR-025](../decisions/025-every-interaction-answers-at-once.md)).
  The live line, its glow included, keeps the live faces' 2 ms a frame on the
  page, or goes to the painter worker as they do. The reference machine is the
  Intel MacBook Air in Firefox.
- **The first load.** The shipped presets' faces are about 52 KB, 27 KB
  compressed. PR B measures what it adds and chooses the coarsest loudness
  that still shows a 20 ms attack.
- **One zero.** PR C shows that a preset's sample, played through the live
  engine with the volume control taken out, draws its stored line, and states
  how far apart they are. AUDIO IN's input has no loudness-normalized render,
  so its line is labeled as its level coming in.
- **Legible at its size.** At a row's size the two lines carry no labels, and
  must still tell two sounds apart. Each size is checked on the 62 presets: how
  many pairs a reader could not separate, against the vessel at the same size.
- **Not by color alone.** Where two sounds are laid over each other, each is
  also named.
- **Words.** The first depth's words (bass, middle, top; starts at once, swells
  in; holds, dies away) need rows in `www/brand/voice.md`, approved by the
  maintainer before they ship.
- **Descriptions** change in the PR that changes what they describe
  ([ADR-004](../decisions/004-descriptions-stay-true.md)).

## Done when

- No view draws the vessel, and `vessel.js` is gone.
- The same sound has the same lines in every bank and at every size.
- A sample played draws its own line, within the distance PR C states.
- Two sounds can be laid over each other in EVOLVE and PERFORM, and looked at
  closer down to the values.
- The rows, the well and a comparison meet their budgets on the reference
  machine.
