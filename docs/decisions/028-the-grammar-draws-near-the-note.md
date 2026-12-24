---
title: "The grammar draws most sounds near the note and quick, and keeps every range"
number: 28
status: accepted
author: Claude Code
created: 2026-12-23
originating_proposal: null
superseded_by: null
---

# ADR-028: The grammar draws most sounds near the note and quick

## Status

The direction is the maintainer's, decided on #637 on 2026-12-23: change what
new players are dealt, so most sounds are in tune, start quickly and have more
to shape, and strange ones still turn up, less often. Two notes there set how
far: gently for the attack and the bare sources, and not gently for the note,
where detune between a sound's oscillators stays common and its net offset from
the key is near zero. The settings below are the builder's, under those.

## Context

The grammar drew every continuous knob evenly. For most knobs that is a fair
start. For three it is not, because the knob's travel is spent on places a
player seldom wants to be:

- a VCO's detune, evenly over ±50 cents, put a lone oscillator 25 cents off the
  key at the median;
- the depth of an oscillator's pitch modulation, evenly over ±6 semitones, put
  eleven modulated oscillators in twelve past 50 cents, and an envelope there
  parks the note where it peaks;
- the attack, evenly over 1 ms to 10 s on its log scale, put a quarter of all
  sounds past a second.

Four sounds in ten were one bare source. Picks cannot teach the tuning back,
because no coordinate of φ reads it, and the sonic floor
([ADR-026](026-the-sonic-floor.md)) is not about pitch: of 83 sounds off their
note it would refuse 10.

## Decision

1. **The prior is shaped, and the compiler is not touched.** A knob's value
   means the cents, semitones or seconds it always meant. So a preset, a saved
   session and a shared patch sound as they did
   (`a_session_saved_before_the_draws_were_shaped_opens_unchanged`,
   `shipped_preset_faces_render_the_same_today`).
2. **Three knobs are drawn in bands** (`KnobBands`, `auracle-grammar/src/prior.rs`):
   - `DETUNE`: eight VCOs in ten within 10 cents of the note, the rest out to
     ±50. A few cents is what makes two oscillators beat, and it leaves one
     alone on its note.
   - `PITCH_DEPTH`: three VCOs and supersaws in four within 30 cents, a vibrato
     or a drift; the rest out to ±6 semitones, a siren or a note dropped in.
   - `AMP_ATTACK`: nine attacks in ten under a second, evenly on the log scale;
     one in ten a slow pad's, 1 s to 10 s.
3. **The root is a source three times in ten** (`ROOT_SOURCE_PROB`), not four.
   Every node below it stays at `source_prob`, 0.4, so branches end where they
   did, and the parsimony of every later level is unchanged.
4. **No range is cut.** Every value of every knob keeps a finite density above
   zero. At zero a walk refuses to start from a patch whose knob sits there,
   which is how `OCTAVE_WEIGHTS` is bound too.
5. **The draw and its density are one table.** Both samplers and every move
   read it: the fill draws from it; a generation, ⚡ and PERFORM's offers walk a
   target it is a factor of; Wander's drift weighs its steps by it. The density
   is flat within a band, so a walk from a slow pad feels a pull only as it
   crosses the edge, and the draw is arithmetic alone, so a seed deals the same
   on wasm and natively.

## Options considered

### Reshape the knobs in the compiler (rejected)

A curve on the knob would move the draw and need no new density. It would also
retune every saved patch, and the panel's travel with it.

### One shape a VCO, or one for the first and another for the rest (one shape chosen)

A detune is an offset from the key for a lone oscillator, and beating for a
stack. The grammar can tell them apart only by threading each branch's
surroundings through both samplers, and the structural moves would then change
the density of knobs they did not touch. A centered shape serves both: on the
same 200 study sounds, redrawn, a lone VCO is over 10 cents off a fifth of the
time and two sit 5 to 30 cents apart half the time, as before.

### A smooth curve (rejected)

A bell or a power law has no edge, and pulls everywhere: a walk that starts from
a slow pad would be drawn away from it at every step. Its ends are also where the
trouble is: a density of zero, or of infinity, at a knob's stop, where hands and
presets rest knobs. And its inverse needs a `libm` call, which wasm and native
round apart.

### Gentler or firmer (measured)

Three settings were measured through the live engine, on the study's own 200
sounds (the boot's 40 under seeds 101 to 105):

| | Even | Gentle | **Chosen** | Firm |
| --- | --- | --- | --- | --- |
| VCOs within 10 cents | 20% | 60% | **80%** | 90% |
| Pitch depth, most draws | – | 60% within 50 c | **75% within 30 c** | 85% within 25 c |
| Attacks over 1 s | 25% | 12% | **10%** | 6% |
| Source at the root | 40% | 30% | **30%** | 20% |
| In tune, quick, above the floor, three dials turn | 28 | 47 | **54** | 57 |
| Net offset over 10 cents, of those with a readable pitch | 74 of 160 | 45 of 159 | **27 of 160** | 23 of 164 |
| Over 50 cents off, or sliding | 30 | 17 | **13** | 9 |
| Two oscillators 5 to 30 cents apart | 14 of 26 | 18 of 31 | **15 of 31** | 16 of 37 |
| Over 1 s to come up | 58 | 37 | **35** | 20 |
| Bare source | 82 | 58 | **58** | 36 |
| Variety within a fill (median distance, σ) | 1.231 | 1.235 | **1.237** | 1.224 |

Gentle leaves the note where it hurts: pitch modulation still takes 36 sounds
off it, against 18. Firm buys little more tuning, and spends most of the slow
pads and bare sources for it, which were to thin and not to go.

## Consequences

- Over ten fresh pools of 40 (the study's seeds and 201 to 205): sounds in
  tune, quick, above the floor and with three dials that turn go from 54 to 92
  of 400; those over 10 cents off the key from 131 of 307 to 51 of 309; those
  over a second to come up from 110 to 56; bare sources from 170 to 124.
- Strange sounds still turn up: 42 of the 400 are off their note by pitch
  modulation, and every one of the ten pools holds a slow one and a bare one.
- Two sounds of a pool are typically as far apart as before (paired over the
  ten, +0.01 ± 0.02 spreads). A sound's nearest neighbor is a little nearer
  (0.56 to 0.53), and where that comes from is the change itself: leaving out
  how long a sound takes to come up and whether its pitch moves, it is not
  nearer (0.37 to 0.38).
- Every seed deals another pool, so every value a seed pins moved once, and
  `boot_probe.json` and `perform-wirings.json` were regenerated.
- A filled pool's mean tree is a seventh larger (3.02 to 3.44 modules), and a
  draw costs about a sixth more to render and measure.
- A walk that starts from a far-out sound tends back: of 124 offers from 62
  sounds the even grammar drew, the oscillators over 10 cents off fell from
  72% to 29%, and of 124 from the presets, from 61% to 25%. Wander's drift moves
  only the knobs a voice takes live, which a detune is not.
- **The search starts ahead and climbs a little slower.** One synthetic listener,
  scored on one scale on both sides, 16 seeds paired, twelve picks between
  generations as a session has them (mean utility of a pool of 48):

  | Generations | Even | Shaped | Difference, ± one standard error |
  | --- | --- | --- | --- |
  | 0, a fresh pool | −0.03 | 0.40 | +0.43 ± 0.04 |
  | 2 | 1.54 | 1.63 | +0.09 ± 0.08 |
  | 3 | 2.16 | 2.17 | +0.01 ± 0.08 |
  | 6 | 3.45 | 3.23 | −0.21 ± 0.14 |

  The other readings after six generations lean the same way: the median
  −0.32 ± 0.15, the best five −0.28 ± 0.28, the best −0.45 ± 0.31, each behind
  in 9 to 12 of the 16 seeds.

  What it loses after the third generation leans on the root and not on the
  knobs: with the knobs shaped and the root left at 0.4 the same seeds end at
  3.53, level with the even side (+0.08 ± 0.23), and the root's own share is
  −0.30 ± 0.25, too small to be sure of on 16 seeds. It is kept because a bare
  source is what leaves a player little to shape. (That setting was read on the
  climb alone, not on the sounds it deals.) If the climb is ever found
  wanting, `ROOT_SOURCE_PROB` is the number to try first.

  That listener dislikes a slow attack, which is part of its head start. **One
  who likes slow sounds pays for this change**: with the same taste but the
  attack's sign turned, over 12 seeds, a pool starts level (−0.08 ± 0.05) and
  after four generations trails by −0.33 ± 0.13 (1.97 against 2.30), because
  fewer slow sounds are dealt to breed from and the target weighs against them
  three to one. Its best five are as good (5.79 against 5.65).

  With no picks at all between generations, which is not how it is used, both
  sides come to exploit what the fit has wrong: they fill with noise
  this listener dislikes, and stop climbing after three generations. A shaped
  pool ends at 1.29 against 1.79 (−0.50 ± 0.52).
- `make climb` reads worse than that, and why is worth knowing. It scores each
  side on its own pool's spreads, centered at zero, so a pool that starts better
  shows no head start: the gain's median went from +2.22 to +1.48, its mean from
  +1.87 to −1.61 (two seeds at −11 and −30), and 11 of 16 seeds climbed against
  15. The best sound rises as much on both sides (+1.9).
- What the fit learns from the first 60 picks is the same: its ranking agrees
  with the listener's as well (0.639 against 0.633 over 120 seeds,
  +0.006 ± 0.010). A locked ⚡ walk beats its parent 63% of the time against
  68% (81 and 87 of 128), inside the noise; a walk's steps are accepted 65% of
  the time against 69%; and the true best sound survived every generation on
  both sides. In the closed loop, over 120 paired
  seeds, the fit's r went from 0.691 to 0.683 (−0.008 ± 0.008) and the best
  cosine from 0.358 to 0.339 (−0.019 ± 0.010).

## References

- #637; `crates/auracle-grammar/src/prior.rs`
- [RFC-005](../proposals/005-the-sonic-floor.md), open question 8, left the slow
  attacks to the prior's attack site; this answers it
- [Three shaped knobs](../../www/reference/src/genome/parameters.md#three-shaped-knobs)
  in the reference
