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
page of it with the vessel. It replaces the form of the face in
[RFC-006](../proposals/006-the-sound-at-the-centre.md) §2, the vessel, which
was accepted on 2026-09-30. The rest of RFC-006 stands: the face is
everywhere, it is the sound's identity, and it shows the mechanism
([ADR-012](012-motion-shows-what-the-engine-does.md)).
[Plan-010](../plans/010-two-lines.md) builds it.

## Context

The maintainer's rule for every graphic, on 2026-12-23: precise, and carrying
real information, "in a way that Edward Tufte would be proud of", without
being "overly technical for musical users". More detail opens for those who
want it.

The vessel falls short of that, though every part of it is measured:

- **Its width can't be read back.** It runs through a logistic curve. 10 dB
  more adds 23% of the half-width at the bank's average and 3.5% two spreads
  above it. There is no reference line and no scale.
- **Its left half repeats its right,** and two vessels can't be laid over each
  other to see what changed.
- **It is relative to the bank,** so the same preset's outline moved by a
  median 11% of its half-width between two banks, and 43% against a brighter
  one. A shared card shows a different shape to its sender and its receiver.
- **Its twelve layers have no order,** so it says little about time.

Pitch alone would not be enough either. Over the 62 presets, 167 pairs sit
within 7 dB (root mean square) of each other by pitch. In 90 of them the
loudness over time differs by more than 12 dB. Solo Flight and Glass Pad are
one such pair: one speaks in 20 ms, the other in 370.

## Decision

1. **Every sound is drawn as two lines, the same two everywhere:** its energy
   by pitch, low on the left, over a keyboard; and its loudness from start to
   finish, under it. One form for every kind of sound, because only sounds
   drawn the same way can be compared.
2. **On one absolute scale.** Energy per equal slice of an octave, with one
   zero for every sound. Not relative to the bank, nor to the sound's own
   loudest band. Taller is louder, everywhere.
3. **Drawn as measured.** Each step is one band. The line stops where the
   measurement does: a gap is not a zero, and bands the analysis cannot tell
   apart are drawn as one step.
4. **Three depths of one drawing.** First the two lines, with words a player
   would use and no units. Closer, the sound note by note. Closer again, the
   scales, the values and what the drawing can't tell you. Going deeper adds
   to what is there and changes none of it.
5. **Two sounds are compared by laying one over the other,** green for the
   sound in hand and amber for the other, with the space between them filled
   by whichever is louder. An offer is drawn so over the sound it grew from.
6. **Nothing is drawn that carries nothing:** no glow, reflection, floor or
   layers. What moves is what sounds now.

## Consequences

- The face the engine measures changes: absolute levels, and loudness finely
  enough to show an attack. It stays a picture and not a feature: φ, the taste
  model and the vet read none of it.
- A face no longer changes when the bank does, so nothing redraws when a sound
  joins or leaves, and a shared card shows its receiver what its sender saw.
- What the vessel said and this does not: how a sound differs from the bank.
  The closest depth shows it as a band, the middle half of the bank's sounds.
- Views only some sounds need come later and only on looking closer: the start
  of a hit, a wobble's rate, a sequence's steps.
- The landing page, the guide and the films show the vessel until they are
  redrawn and re-recorded (#142).
