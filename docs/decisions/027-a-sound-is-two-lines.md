---
title: "A sound is drawn as two lines: pitch, and loudness over time"
number: 27
status: accepted
author: Claude Code
created: 2026-12-23
originating_proposal: 6
superseded_by: null
---

# ADR-027: A sound is drawn as two lines

## Status

Accepted by the maintainer on 2026-12-23 (#638), after comparing a working
page of the drawing with the vessel: "you can go ahead and replace the
hourglass, as you mentioned". Asked the same day whether it should be plain
everywhere, they chose plain, "with a glow on live sound". The measurement's
details below are this record's, not theirs.

It replaces the form of the face in
[RFC-006](../proposals/006-the-sound-at-the-centre.md) §2, the vessel, and the
drawing in task 3 of [Plan-005](../plans/005-the-sound-at-the-centre.md). The
rest of RFC-006 stands: the face is everywhere, it is the sound's identity,
and it shows the mechanism
([ADR-012](012-motion-shows-what-the-engine-does.md)).
[Plan-010](../plans/010-two-lines.md) builds it.

## Context

The maintainer's rule for every graphic, on 2026-12-23: precise, and
delivering information "in a way that Edward Tufte would be proud of", without
being "overly technical for musical users". More detail opens for those who
want it.

The vessel falls short of that, though every part of it is measured:

- **Its width can't be read back.** It runs through a logistic curve. 10 dB
  more adds 23% of the largest half-width at the bank's average, and 3.5% two
  spreads above it. There is no reference line and no scale.
- **Its left half repeats its right,** and two vessels can't be laid over each
  other to see what changed.
- **It is relative to the bank,** so one sound has a different outline in two
  banks. Between random halves of the 62 presets the half-widths changed by a
  median 5 to 12%; between the darker half and the brighter, by 44%.
- **Its twelve layers have no order,** so it says little about time.

Pitch alone would not be enough either. Over the 62 presets' samples, 167
pairs sit within 7 dB (root mean square) of each other by pitch, and in 90 of
those the loudness over time differs by more than 12 dB. Slow Weather and
Solo Flight are one: 5 dB apart by pitch, and 24 dB apart over time, since
Solo Flight comes within 6 dB of its peak in 20 ms and Slow Weather in 770.

## Decision

1. **Every sound is drawn as two lines, the same two everywhere:** its energy
   by pitch, low on the left, over a keyboard; and its loudness from start to
   finish, under it. One form for every kind of sound, because only sounds
   drawn the same way can be compared.
2. **On one absolute scale.** Energy in each band, a fifth of an octave wide,
   with one zero for every sound: not relative to the bank, nor to the sound's
   own loudest band. Taller is louder, everywhere. What sounds now is drawn on
   the same zero, with the volume control taken out, so a sample played draws
   its own line.
3. **Drawn as measured.** Each step is one band. The line stops where the
   measurement does: a gap is not a zero, and bands the analysis cannot tell
   apart are drawn as one step.
4. **Three depths of one drawing.** First the two lines, with words a player
   would use and no units. Closer, the sound note by note. Closer again, the
   scales, the values, how the sound compares with the rest of the bank, and
   what the drawing can't tell you. Going deeper adds to what is there and
   changes none of it.
5. **Two sounds are compared by laying one over the other,** green for the
   sound in hand and amber for the other, with the space between them filled
   by whichever is louder. An offer is drawn so over the sound it grew from.
6. **Plain, with a glow on live sound.** No reflection, floor or layers, and
   no glow on a sound at rest. The line for what sounds now glows brighter the
   louder it is, so the glow says something too.

## Consequences

- The face the engine measures gains absolute levels, and loudness finely
  enough to show an attack. It stays a picture and not a feature: φ, the taste
  model and the vet read none of it. The sonic floor's high-band share will
  ([ADR-026](026-the-sonic-floor.md)), so what a face holds today keeps its
  meaning and its place, and the new measurements are added after it.
- A face no longer changes when the bank does. Nothing is redrawn when a sound
  joins or leaves, and a sound a player shares has the same lines in the bank
  of whoever opens it.
- A sound's difference from the bank, the vessel's subject, moves to the
  closest depth: the band the middle half of the bank's sounds fill.
- ADR-012's hollow face, for a sound below the sonic floor, is still to be
  drawn. The work that draws it says how two lines are hollow.
- Views only some sounds need come later and only on looking closer: the start
  of a hit, a wobble's rate, a sequence's steps.
- The films show the vessel until they are re-recorded (#142).
