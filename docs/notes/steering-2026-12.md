# Steering the search, measured (December 2026)

Can the player say how far a suggestion goes from the sound in hand, toward
which other sound, and what it may change? A control ships only if a
measurement shows it does what its label says. This note measures that on the
engine as it is. Names of stops and classes here are placeholders, not
proposed copy.

## The answers

| Question | Answer |
| --- | --- |
| **1. Locks** | A lock is an observation in the grammar program. It holds the knobs, settles on the same law, leaves an unlocked walk alone, and takes a mostly locked walk from 160 renders to 40 or fewer, 3 to 6 times less CPU. A second kind of lock, "keeps its value while it is there", fixes LOCK KNOBS (#668): on `main`, four in five children of a preset are its own audio; with it, none. **LOCK KNOBS ships as something else**, by the maintainer's decision: it keeps the modules too and leaves only the empty modulation slots free ([Keep my sound, add movement](#keep-my-sound-add-movement)). |
| **2. How far** | Yes, with what the engine has: `TowardFitness` aimed at the walk's own seed. Three stops, γ = 1, 0.2 and 0 (today), land 1.1, 2.6 and 5.3 from the parent, each about double the last, in that order for 90% of parents. The same three hold for PERFORM's OFFER. They are distances in **sound**, typical and not guaranteed. Nothing past today is worth offering. |
| **2. Toward another sound** | Yes, by moving the target along the way from A to B, not by pulling harder. The pool's own nearest sound to each stop already stands 0.26, 0.51, 0.66 and 0.80 of the way for stops at a quarter, a half, three quarters and all; a walk from it lands nearer the spot, at 0.23, 0.52, 0.72 and 0.92. It goes where it says; it does not make better sounds. |
| **3. What may change** | Knobs, modules (which and how many, together) and modulation, in any mix, with no leaks in 120 walks each. "Add and remove" apart from "swap" is not something a walk can do now. |
| **4. Curiosity** | No. Breeding on one draw of the taste, or on its mean plus its spread, makes children no more different and finds a missing like no sooner. |
| **5. Two tastes** | Not shown. Sounds both like better exist, but the two fitted tastes do not point at them. |
| **6. A stored taste** | Switching to one takes 8 ms native before its map at 120 picks, and 22 for the map; 1.5 MB, four fifths of it the fit. A pick held out and taught later gives the same fit only in its old place in the log; taught at the end it differs by no more than another run of the sampler does. |

What should ship first, by these numbers: the locks, because they fix a fault
and make every later control cheap; then the distance stops; then the three
boxes of section 3.

## How it was measured

`crates/auracle-session/examples/steering.rs`, native, `--release`, one frozen
build for both sides of every comparison, on an Apple M3 Max that other suites
were using. Run it with no arguments for its commands.
The arms for sections 4 and 5 and for the long-tailed coordinates are not in it
any more: they are in the file at 12219baf (PR #680).

- **The harness is the engine's walk.** It rebuilds `run_walk` with the hooks a
  control would need. With none set it returned `run_walk`'s child 160 times of
  160, its pull returned the shipped `toward` walk's, and its held locks the
  changed `walk.rs`'s.
- **Paired.** Every setting starts from the same parents with the same random
  streams. A pool is the unit: every ± is one standard error over pools (six
  for the walks, twelve for the offers and the climbs, unless a table says
  less). A difference under two of them is inside the noise.
- **The listener** is synthetic: it likes a bright, tonal sound that starts at
  once with some bass and a tail, and a filter. Its preferences are linear in φ,
  on a fixed scale from 480 dealt sounds. A real player's are not known to be.
- **The taste** each walk climbs is a fit to that listener's picks, as the app
  makes it, never the listener.
- **The grammar** is the one after ADR-028 (this branch is cut from it).

## 1. Locks

### What was wrong

A lock was a refusal outside the kernel: the walk picked any site, locked ones
too, rendered the proposal, and then dropped it. Two things follow.

- **Its cost.** A step on a locked site is a render for nothing.
  `LOCK_SCALE_CAP` buys back up to four times the steps, so a mostly locked
  walk is slower and, past three quarters locked, still moves less.
- **Its promise.** It is not "this keeps its value" but "this address stays, at
  its value". Lock a knob and its module cannot be swapped or removed, because
  the knob's address would go.

**So LOCK KNOBS breeds copies (#668).** With every knob address pinned, all a
walk can do is plug a modulator into an empty slot, and a preset's empty slot
has its depth locked at 0. 60 parents a column, `main`'s walk against the fix
below:

| Every knob locked | From a preset | From the pool's top |
| --- | --- | --- |
| `main`: walks that return a child | 90 ± 5% | 45 ± 7% |
| of those, the parent's audio to the last digit | **79 ± 5%** | 2 ± 2% |
| renders a walk | 119 | 126 |
| Values kept: walks that return a child | 100% | 100% |
| the parent's audio | **0%** | 0% |
| renders a walk | 40 | 40 |
| middle distance from the parent (see section 2) | 5.3 ± 0.5 | 5.5 ± 0.6 |

Undone one at a time, 77 of 88 changes to a preset made no sound. A dealt
sound's empty slots carry a drawn depth, so there the same walk is heard, when
it returns anything.

### A lock is an observation

The grammar prior is a fugue program, so holding a site is observing it there.
`auracle_grammar::HeldGrammar` runs the same program with each held
`sample(addr, dist)` replaced by `observe(addr, dist, value)`. Nothing in fugue
or fugue-evo changes: an observed site is not among the trace's choices, so the
released kernel never picks one and its selection term counts the free sites;
its density goes to the likelihood, which this target does not temper. The one
thing it needs is `GenomePrior::trace_of` leaving the held sites out, or scoring
the seed is an error.

That gives two promises where there was one, and the walk's job, as first built,
carried both:

| | `WalkJob.locked` | `WalkJob.kept` |
| --- | --- | --- |
| Says | this stays, at its value | this keeps its value while it is there |
| For | one lock dot, the ▢, the player's own modules | LOCK KNOBS |
| Is | an observation, and −∞ for a patch that lost the address, refused before the render | the observation alone |
| Its module | cannot be swapped or go | may be, and comes back with its knobs as they were |

`kept` lets go of the depth of any slot the seed leaves empty. Nobody set it,
and held at 0 it silences whatever is plugged in: where modulation is all that
may change, 19 ± 4% of a preset's children were silent with it held and none
without. That rule alone, on today's locks, is not the fix: 79% silent becomes
41%, and 27 ± 7% of a pool sound's children turn silent, their only change the
depth of a slot still empty.

**Every knob kept, as first built, is what the table above measured**: the
harness's walk and `run_walk` with `kept` returned the same child 20 times of
20 on four pools.

### Does it do what it says

- **It holds.** Over five patches, held sites went and came back 234,544 times
  and never at another value.
- **It is the same law.** Over five patches and four lock sets each, `main`'s
  walk and this one agree on 40 means (modules, filters, modulated modules,
  sites, free knobs) with an RMS z of 1.04 (1 is chance; the largest was 3.3).
  Where the conditional can be drawn directly, both agree with it.
- **An unlocked walk is unchanged**: child for child over 80 walks of four
  pools, and the session pinned in `boot_agrees.rs` still agrees.
- **A rule on the pair of states is not enough** (refuse a step that changes a
  locked value both have; let addresses come and go). A module goes in one step
  and comes back in another with new knobs: 18 ± 3% of its children had one.

### What was built first (#668)

Reviewed, and replaced before it merged: `kept`, `locks.js` and the second
promise are gone, and the section after this says what took their place. The
other points stand.

- **The app says which promise a lock makes** (`apps/web/locks.js`). LOCK KNOBS
  sends `kept`; a dot, the ▢ and LOCK WIRING send `locked`. A hand's lock is the
  stronger, so LOCK KNOBS never lets go of a module the player had pinned.
- **LOCK KNOBS with LOCK WIRING** left one hole the study had not looked at: no
  slot can be filled, so the empty slots' depths were all a walk could move, and
  45 of its 45 children (33 walks from presets, 24 from pools) were their seed's
  own audio. An empty slot's depth is now let go only while the slot can be
  filled, and a slot still empty at the end gets its depth back.
- **A walk that ends on its seed's own audio is `no_move`**, whatever was locked.
  With every knob locked by hand, 18 of 22 children of a preset were that.
- `run_walk` changes for every locked walk, so a seed with locks deals other
  children than it did. An unlocked walk takes the same steps to the same end.
  One that ends on its seed's own audio is `no_move` now, a generation's too:
  none of 57 unlocked walks did, and `boot_agrees` passes.
- `LOCK_SCALE_CAP` and `violates_locks` are gone from the engine. The harness
  keeps both, for the arms that rebuild the old walk.

Measured again on the engine after ADR-028's sounds shipped (3eada5f7), ten
parents from each of six pools, every knob locked. "Another sound" is a walk
that returned a child that measures differently from its parent:

| | From a preset | From the pool's top |
| --- | --- | --- |
| `main`: walks that gave another sound | 8 ± 4% | 47 ± 11% |
| renders a walk | 119 | 121 |
| Values kept: walks that gave another sound | **98 ± 2%** | 98 ± 2% |
| renders a walk | 40 | 40 |

**Left open there: PERFORM's OFFER.** Its walk took one list, so LOCK KNOBS still
held every module there. Over 64 offers from four pools with every knob locked,
31 ± 6% gave another sound; with the values kept, all of them did.

### Keep my sound, add movement

**The first fix answered the wrong question.** It made sure ⚡ after LOCK KNOBS
came back with *another* sound, and did it by letting the modules go: the
middle child of a preset was 5.3 from its parent, as far as an unlocked ⚡'s. A
player who presses LOCK KNOBS has a sound to keep. Asked which of three
meanings it should have (2026-12-24), the maintainer chose this one: ⚡ keeps
every module and every locked knob, and can only add something that moves the
sound. Nobody had judged the three by ear.

**What it is.** One list again. LOCK KNOBS locks every module and every knob,
but not an empty modulation slot or the depth it would have. Two leaks had to
close: with the knobs alone locked, a fold could become a comp (it has the same
two knobs), and a place with no knob could grow a voice.

**A longer walk finds no more.** The same 84 parents a row (seven presets and
the seven best sounds of each of six pools, three listeners, every count from
one walk on a cold memo), by how long the one walk is, before the saving below:

| Steps | 42 | 81 | 120 | 162 | 201 | 240 | 321 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Another sound, of 84 | 52 | 53 | 53 | 58 | 53 | 56 | 58 |
| Renders a walk | 31 | 61 | 91 | 123 | 152 | 182 | 244 |

Twelve of the 84 have no empty slot, so 72 is the most there could be. A step
takes a modulator out as readily as an earlier one plugged it in, and by 42 steps
a walk is as likely as it will ever be to stop with one in.

**Going again does.** A walk that found nothing goes again, up to three times
(`FILL_WALKS`). And a step that moves the depth of a slot nothing is in is no
longer rendered: it was about a quarter of the renders, for nothing anybody
could hear. As it ships, with 95% intervals from resampling pools and then
parents:

| 84 parents | Another sound | Unchanged | Silent | Renders | CPU seconds |
| --- | --- | --- | --- | --- | --- |
| Nothing locked | 100% | 0% | 0% | 37 [36, 37] | 4.4 [3.5, 5.4] |
| **LOCK KNOBS** | **76% [64, 87]** | 24% [13, 36] | 0% | 30 [25, 36] | 3.9 [2.7, 5.1] |
| the 72 with an empty slot | 89% [76, 99] | 11% [1, 23] | 0% | 35 [30, 41] | 4.5 [3.3, 5.8] |
| ⚡ again on the child, with its locks (64) | 97% [88, 100] | 3% [0, 12] | 0% | 34 [33, 36] | 4.6 [3.7, 5.7] |
| LOCK KNOBS and LOCK WIRING | 0% | 100% | 0% | 0 | 0 |
| OFFER, nothing locked | 100% | 0% | 0% | 18 [18, 19] | 2.0 [1.7, 2.5] |
| **OFFER, LOCK KNOBS** | **79% [69, 88]** | 21% [12, 31] | 0% | 15 [12, 17] | 1.8 [1.4, 2.3] |

- **It keeps the sound.** In the 64 children, 528 modules of 528 and 2,378 locked
  addresses of 2,378; in the 66 offers, 540 of 540 and 2,427 of 2,427.
- **It is a small change:** the middle child is 0.86 from its parent (section 2's
  unit), against 5.7 with nothing locked. A quarter are under 0.2, which may be
  hard to hear.
- **⚡ again can change what the first ⚡ added,** which no lock is on.
- **A sound with no empty slot always comes back unchanged,** and the app says
  only that. Five of the 62 presets have none.
- **PERFORM's OFFER is no longer open.** It takes the same list, goes again the
  same way, and is checked, as ⚡ is, to be another sound than the one in hand.
- **With nothing locked, nothing changed.** 52 walks, 20 offers and 5 whole
  generations from five taught pools are the same bytes as `main`'s (3eada5f7).
  These left out sounds with an AUDIO IN or a TRACK in them. Those carry locks
  of their own, held now where they were refused, so a review's 84 walks from
  them each bred another child than `main`'s.
- **Locks set by hand mean what they did.** Against the first build, 364 walks
  under seven sets of them (a dot, a ▢, LOCK WIRING, every knob's dot, and
  mixes) are the same, and so are 131 of 140 offers. The other nine, all with
  every knob's dot set, had been offers of a sound that measures the same as the
  one in hand. Those are no offer now.
- **A session saved with the old LOCK KNOBS on** has every knob locked, the empty
  slots' depths among them, and no module. It means what it meant when it was
  saved. Pressing LOCK KNOBS again adds the modules but lets go of nothing, so
  the depths stay locked, at 0 in a preset. CLEAR LOCKS first, then LOCK KNOBS.

### What it saves

CPU seconds of one walk from a cold memo, on one thread, 30 parents (the top
five of six pools). The machine was busy, so read the ratios before the
seconds.

| Locked | Today: seconds | proposed, rendered, taken | As an observation: seconds | proposed, rendered, taken | Today costs |
| --- | --- | --- | --- | --- | --- |
| Nothing | 4.3 ± 0.4 | 40, 40, 29 | the same walk | | |
| Every wiring address | 6.3 ± 0.2 | 61, 61, 36 | 4.2 ± 0.3 | 40, 40, 34 | 1.5× |
| **Every knob** | **12.9 ± 0.9** (one in ten over 25) | 123, 123, 12 | **0.54 ± 0.11** | 40, 8, 7 | 29 ± 6× |
| Half the sites, at random | 8.3 ± 0.4 | 79, 79, 31 | 3.2 ± 0.2 | 40, 32, 26 | 2.6× |
| Three quarters | 16.3 ± 0.9 | 154, 154, 33 | 3.3 ± 0.3 | 40, 31, 27 | 5.0× |
| Nine tenths | 16.6 ± 0.9 | 160, 160, 18 | 3.0 ± 0.4 | 40, 31, 26 | 5.9× |

**Why a knob-locked walk is slow: both reasons.** The cap triples its steps,
and every one of the 123 is a structural proposal or a locked knob, heard and
then refused; 12 are taken. Refusing before the render alone brings it to 1.1
seconds, with the 40 steps an observation needs to 0.5. The walk worth having,
values held and modules free to change, has 40 real proposals to hear and
costs 3.1 ± 0.4 seconds, one in ten over 5.8: no more than an unlocked walk. To
put that under 3 seconds for nearly every sound takes cheaper renders or about
20 steps, not another lock.

The cap stops mattering: an observed site is never proposed, so there is
nothing to compensate, and past three quarters locked the walk stops moving
less (26 steps taken at nine tenths, 18 today).

**The climb is the same.** Over 60 parents the two walks' children agree in
distance and in the model's gain at half, three quarters and nine tenths
locked, inside two standard errors. The listener's gain differs both ways
(−0.28 ± 0.11 at nine tenths, +0.65 ± 0.20 with the wiring locked), so no side
is better on it. Whole breeding loops, six
pools, four generations, random sites locked in every seed:

| Locked | Today: pool mean, top five | Held: pool mean, top five | Held against today, paired | Renders a generation |
| --- | --- | --- | --- | --- |
| Nothing | 2.44 ± 0.12, 6.33 ± 0.22 | the same | | 400 |
| Half | 3.09 ± 0.13, 6.22 ± 0.18 | 3.37 ± 0.36, 6.64 ± 0.18 | +0.28 ± 0.26, +0.43 ± 0.06 | 769, **304** |
| Three quarters | 3.83 ± 0.23, 6.78 ± 0.28 | 3.70 ± 0.19, 6.76 ± 0.29 | −0.13 ± 0.10, −0.02 ± 0.09 | 1,529, **303** |
| Nine tenths | 3.39 ± 0.44, 6.48 ± 0.34 | 3.50 ± 0.34, 6.31 ± 0.42 | +0.11 ± 0.20, −0.17 ± 0.20 | 1,598, **299** |

(The one gap past two errors, the top five at half locked, is one of six in
this table and is not claimed.) A locked climb's mean runs ahead of an unlocked
one's for the reason a pull's does (section 2): near copies of good parents, and
a narrower pool.

## 2. How far

Which mechanism gives a dial whose stops are heard as nearer and farther, in
order, without wrecking the search?

### The unit

Distance is Euclidean over the 18 audio coordinates of standardized φ, on the
session's own scale: the metric the map projects and the one a sound of your
own is placed by, without the 26 coordinates that count modules. In that unit:

| What | Middle distance |
| --- | --- |
| One live knob turned by a tenth of its travel | 0.2 (one in ten over 1.1) |
| One live knob turned by a quarter | 0.45 (one in ten over 2.1) |
| A pool sound to its nearest neighbor | 2.4 |
| Two pool sounds at random | 5.5 |
| **A child of today's generation to its parent** | **5.3** |

So today a suggestion is close to unrelated. Ranked against the pool from the
same parent, 40 ± 3% of the pool's sounds are nearer the parent than its child
is (38 ± 5% over all 44 coordinates); 50% would be no relation at all. By
parent: 40% for the pool's top ten, 35% after three generations, 44% from a
preset.

A rank ("nearer than all but k of the pool's 40 sounds") reads well at today's
distance and is steady: two halves of one pool disagree by 7 points. It cannot
be the unit of a dial. From γ = 0.2 down every child is nearer than the pool's
nearest sound, and the rank says 0 at three stops that differ by a factor of
five.

### The pull toward the seed

`TowardFitness` samples the taste's target times a Gaussian likelihood around
a point in φ. Aimed at the seed's own 18 audio coordinates it needs nothing
new: `run_walk` already carries it. 180 parents (ten each of a dealt pool's
top, a pool three generations on, and the presets, in six pools), one walk
each, the same randomness under every setting.

| γ | Middle distance | One in ten under, over | Children that beat the parent, by the listener | from a preset | Model's gain | of it heard |
| --- | --- | --- | --- | --- | --- | --- |
| 0 (today) | 5.26 ± 0.35 | 2.7, 8.7 | 47 ± 3% | 62 ± 5% | +0.63 ± 0.19 | 56% |
| 0.05 | 3.86 ± 0.06 | 2.0, 5.9 | 54 ± 4% | 72 ± 5% | +0.44 ± 0.13 | 32% |
| 0.1 | 3.23 ± 0.07 | 1.6, 4.7 | 54 ± 5% | 70 ± 6% | +0.31 ± 0.08 | 16% |
| 0.2 | 2.55 ± 0.11 | 1.1, 4.1 | 52 ± 5% | 67 ± 7% | +0.31 ± 0.06 | 13% |
| 0.5 | 1.54 ± 0.03 | 0.8, 2.5 | 47 ± 6% | 65 ± 6% | +0.21 ± 0.07 | 2% |
| 1 | 1.10 ± 0.05 | 0.5, 1.8 | 44 ± 5% | 57 ± 8% | +0.21 ± 0.04 | 1% |
| 2 | 0.71 ± 0.03 | 0.3, 1.3 | 47 ± 5% | 59 ± 7% | +0.12 ± 0.02 | 2% |
| 4 | 0.51 ± 0.01 | 0.2, 0.8 | 54 ± 5% | 53 ± 6% | +0.14 ± 0.03 | 3% |

Standard errors are over pools. Every walk returned a child.

**It is ordered, and it does not depend on the pool.** Between neighbors in
that table the farther setting is farther for 68 to 81% of the same parents;
between stops spaced to be told apart it is 90% or more:

| Stops | Middle distances | Farther than the stop before, same parent |
| --- | --- | --- |
| γ = 1, 0.2, 0 | 1.1, 2.6, 5.3 | 91 ± 2%, 90 ± 2% |
| γ = 4, 0.5, 0.1, 0 | 0.5, 1.5, 3.2, 5.3 | 94 ± 1%, 90 ± 2%, 83 ± 3% |
| γ = 1, 0.2, 0.05, 0 | 1.1, 2.6, 3.9, 5.3 | 91 ± 2%, 80 ± 2%, 73 ± 3% |

Across six pools the γ = 0.2 median ran from 2.3 to 3.0 and the γ = 1 median
from 0.9 to 1.3. Today's ran from 4.3 to 6.4: the open end is the loose one.

**Its floor never matters here.** `OWN_FLOOR` stops the pull at 25 so that a
far patch cannot score below one that does not vet. Starting on the target, no
walk at any γ ever stood on a state past it. Proposals reach it (1 in 40 at
γ = 1, 5 in 40 at γ = 4) and are refused with it or without it. Keep it: one
fitness for both uses, and the breed toward a sound needs it.

### Nearer is not better

From a preset, children stop beating their parent between γ = 0.5 and 1: the
listener's gain in what is heard is +1.17 ± 0.26 at 0.2, +0.44 ± 0.17 at 0.5
and +0.10 ± 0.19 at 1. From the pool's own best sounds they do not beat it at
any setting, today's included (−1.06 ± 0.39): those parents are the best of 48,
and a walk samples around them. Breeding climbs by replacing weak sounds, not
by beating strong parents.

The model does not say so. At γ = 0.5 and nearer it still scores a child 0.1 to
0.2 above its parent, and 1 to 3% of that is for anything heard: the
rest is credit for the modules a patch has, changed where they make little
sound. At today's distance 44% of the model's gain is that credit; the listener,
who does count one module kind, gets 70% of theirs from what is heard. A near
walk is where the credit has nothing to hold it back: at γ = 1 a child sounds
like its parent and has 1.4 modules and 1.5 modulators changed.

### The mechanisms it was compared with

| Setting | Middle distance | One in ten over | Ordered? | Beats the parent |
| --- | --- | --- | --- | --- |
| Hard limit, r = 1.5 | 1.27 ± 0.02 | 1.5 | | 46 ± 5% |
| Hard limit, r = 3 | 2.47 ± 0.05 | 2.9 | 98 ± 1% past r = 1.5 | 54 ± 5% |
| Hard limit, r = 5 | 3.79 ± 0.09 | 4.8 | 85 ± 2% past r = 3 | 53 ± 2% |
| 10, 20, **40**, 80 steps | 3.2, 4.3, 5.3, 5.4 | 6.9, 8.5, 8.7, 9.7 | 74%, 61%, 57% | 54, 46, 47, 43% |
| β = 4, **2**, 1 | 4.5, 5.3, 5.1 | 8.8, 8.7, 8.3 | 59%, 50% | 54, 47, 34% |
| At most one module changed | 4.23 ± 0.20 | 8.3 | | 52 ± 3% |
| A push outward (+1 per σ, to 8) | 7.19 ± 0.33 | 12.3 | 79 ± 3% past today | 31 ± 2% |

- **The hard limit works as well, and costs nothing more.** φ is known only
  after the render, so a refused step costs the same either way; the walks took
  as many steps, returned as many children and did as well. What differs is the
  tail: 3 means never past 3, and its children crowd the edge.
- **Steps and β are not distance dials.** Half the steps is a cheaper walk
  whose children are nearer 61% of the time; β trades the taste against the
  grammar and moves the distance hardly at all.
- **Counting modules is not a distance.** One module changed goes as far as
  most walks.
- **There is no honest stop past today.** The push gets there and the sounds
  are worse by 1.9 ± 0.3 of the listener's scale.

### The climb

Whole breeding loops, 12 pools, six generations of ten walks, the protocol of
ADR-028 (its table reproduced to the digit by the same harness, 112 rows of
112). Units are the synthetic listener's own, on one shared scale.

| After six generations | Pool mean | against today, paired | Best sound | Top five | Spread of the pool, heard |
| --- | --- | --- | --- | --- | --- |
| Before breeding | 0.46 ± 0.10 | | 6.07 ± 0.27 | 4.65 ± 0.17 | 5.57 ± 0.07 |
| Today | 3.23 ± 0.15 | | 7.92 ± 0.33 | 6.98 ± 0.31 | 6.22 ± 0.18 |
| γ 0.05 | 4.18 ± 0.17 | +0.95 ± 0.15 | 8.03 ± 0.32 | 7.05 ± 0.25 | 5.28 ± 0.21 |
| γ 0.2 | 4.32 ± 0.20 | +1.09 ± 0.25 | 8.08 ± 0.36 | 7.24 ± 0.28 | 5.10 ± 0.14 |
| γ 1 | 4.80 ± 0.31 | +1.57 ± 0.34 | 7.56 ± 0.34 | 6.83 ± 0.34 | 4.54 ± 0.37 |

**The pull does not wreck the search.** The pool's mean rises faster with it.
The best sound and the top five are the same as today's inside the noise. The
gain in the mean is ten children a generation that resemble good parents
standing where the pool's worst stood; it is not better sounds found. The
price is variety: today the pool spreads as it breeds (5.57 to 6.22), and
under any pull it narrows, by a fifth at γ = 1. A player who stays on the near
stop for a whole session ends with a pool of cousins.

### The far ones

Three walks in a hundred end more than 12 from the parent today (6 of 180), one
at 152. They are one long-tailed coordinate, not
broken sounds. `chord_flatness_delta` is how much noisier the chord is than the
held note. For most sounds it is almost 0, so the pool's spread is tiny (0.0026
in one pool) and a patch whose chord does turn noisy lands at 0.39: 146 of
those spreads out. It vetted, it plays, and it is heard as different; it is not
150 times as different as anything else. On 480 dealt sounds that coordinate
reaches 20σ and `held_centroid_std` 15σ, where the other sixteen stay under 12.
It reaches past this study: one such child stretches a map's axis, and a pull
or a limit measured in this unit refuses such sounds first. A cap on one
coordinate's share of a distance would mend it; it is a change to the unit, so
it was not made here.

With any pull at all none passed 9. The farthest of 180 was 5.2 at γ = 0.2 and
2.5 at γ = 1.

### Offers

PERFORM's OFFER is the same walk at 20 steps from the sound in hand. (Measured
with the harness's walk, which returns `Engine::offer`'s child: 5 times of 5.)
12 pools, four presets and four pool sounds each:

| γ | Before the first fit | After a fit | Beats the sound in hand, after a fit |
| --- | --- | --- | --- |
| 0 (today) | 5.8 | 5.7 | 64 ± 5% |
| 0.05 | 4.2 | 4.1 | 59 ± 6% |
| 0.1 | 3.2 | 3.3 | 60 ± 3% |
| 0.2 | 2.4 | 2.2 | 53 ± 3% |
| 0.5 | 1.4 | 1.3 | 47 ± 5% |
| 1 | 1.0 | 0.9 | 49 ± 5% |

The stops order the same hands 91% and 96% of the time before a fit, 88% and
95% after. "Better" fades sooner than "different": by γ = 0.5 an offer is even
odds.

### What a player may be told about distance

| | The pull (`TowardFitness`) | A hard limit |
| --- | --- | --- |
| True | "stays close to this sound", "about as far as the nearest sound in your pool" | "never farther than" |
| Not true | "never farther than": one child in ten passes 1.6 times the middle (the farthest of 180: 2.3 times) | |
| About | how it **sounds**. The rack may still change: at γ = 1, 1.4 modules and 1.5 modulators | the same |

The limit is worth having only where a label needs the word "never". Nothing
here did, and the pull is the engine's own.

**The smallest change.** For one sound (⚡, or a walk toward another sound)
there is none in the walk: `refine_from_job` returns a context of its own, and
`WalkContext.toward` can hold the seed's z, or any point's. For a generation,
where every seed needs its own target, the context can carry the strength alone
(`near: Option<f64>`, nothing for today) and `run_walk` build the target from
the job's own seed: the seed's φ is what a walk scores first, so there is no
new data on the wire and no extra render. `offer_job` takes the same wrapper
around its fitness, before a fit as well as after. The session's scale is
measured again as the pool changes, so a stop's distance is in that session's
σ, as the map's is.

### Toward another sound

The same pull, from A with another sound B as its target: "point one sound at
another, and hear what lives between". 64 pairs in eight pools: half are one
preset and another, half are one of the pool's ten best and any other pool
sound. B is a middle 6.0 from A (one in ten under 4.0 or over 9.2), and the
pool's nearest sound to B is 3.0 from it. "Along" is how far the child stands
on the line from A (0) to B (1).

**A dial on the strength** (the target is B itself) does not work:

| γ | From A | From B | Along | Nearer B than any pool sound | Nearer B than the stop before, same pair |
| --- | --- | --- | --- | --- | --- |
| 0 (today) | 5.7 ± 0.3 | 7.1 ± 0.7 | 0.30 ± 0.08 | 2 ± 2% | |
| 0.05 | 5.4 ± 0.3 | 5.4 ± 0.2 | 0.51 ± 0.04 | 6 ± 2% | 66 ± 7% |
| 0.1 | 5.0 ± 0.4 | 5.0 ± 0.3 | 0.49 ± 0.06 | 14 ± 4% | 62 ± 9% |
| 0.2 | 5.1 ± 0.3 | 4.2 ± 0.2 | 0.61 ± 0.04 | 20 ± 5% | 64 ± 10% |
| 0.5 | 5.0 ± 0.2 | 3.8 ± 0.3 | 0.63 ± 0.05 | 31 ± 2% | 64 ± 10% |
| 1 | 4.9 ± 0.5 | 3.5 ± 0.5 | 0.63 ± 0.08 | 39 ± 4% | 67 ± 7% |
| 2 | 4.8 ± 0.3 | 3.7 ± 0.6 | 0.56 ± 0.07 | 44 ± 6% | 31 ± 6% |
| 4 (`OWN_GAMMA`) | 5.2 ± 0.3 | 6.4 ± 0.9 | 0.40 ± 0.10 | 19 ± 5% | 17 ± 5% |

Every strength leaves A equally far behind, the stops cannot be told apart, and
past γ = 1 the pull lets go. That is `OWN_FLOOR`: at γ = 4 it is reached 3.5
from the target, B is farther than that, so the walk starts on flat ground (25
of its 40 steps stood there). It is right for a breed that starts beside its
target and wrong for one that starts across the pool.

**A dial on the target's place** (γ = 1, the target a share of the way from
z(A) to z(B)) does:

| Target | From A | From B | Along | Between the two | Nearer the target than any pool sound | Nearer B than the stop before | Beats A, the listener |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0 (A itself) | 1.1 ± 0.1 | 6.2 ± 0.4 | 0.01 ± 0.01 | 48 ± 8% | 97 ± 2% | | 45 ± 4% |
| a quarter | 1.5 ± 0.1 | 5.8 ± 0.5 | 0.09 ± 0.01 | 80 ± 6% | 91 ± 4% | 77 ± 8% | 44 ± 6% |
| half | 2.9 ± 0.3 | 4.9 ± 0.3 | 0.29 ± 0.03 | **98 ± 2%** | 66 ± 7% | 84 ± 5% | 45 ± 7% |
| three quarters | 4.4 ± 0.2 | 3.6 ± 0.3 | 0.55 ± 0.03 | 94 ± 4% | 45 ± 2% | 75 ± 5% | 36 ± 9% |
| 1 (B itself) | 4.9 ± 0.5 | 3.5 ± 0.5 | 0.63 ± 0.08 | 78 ± 7% | 39 ± 4% | 55 ± 3% | 30 ± 7% |

("Between" is nearer to each than they are to each other.) The stops are in
order and the child is between the two sounds, which today's walk manages 30 ±
6% of the time. It **lags**: aimed halfway it lands three tenths of the way,
and the last quarter hardly moves it. γ = 4 is truer near A and gives way past
halfway, for the same floor.

**Start from the pool's sound nearest the target.** This is where the engine's
breed toward a recording already starts (`refine_toward_jobs`). Six of the
pools, 48 pairs, same targets and strength:

| Target | Start at A: along | Start at the child of the stop before | Start at the nearest pool sound | That pool sound by itself, no walk |
| --- | --- | --- | --- | --- |
| a quarter | 0.09 ± 0.02 | the same | **0.23 ± 0.04** | 0.26 ± 0.03 |
| half | 0.25 ± 0.03 | 0.31 ± 0.03 | **0.52 ± 0.03** | 0.51 ± 0.03 |
| three quarters | 0.52 ± 0.02 | 0.55 ± 0.03 | **0.72 ± 0.03** | 0.66 ± 0.05 |
| 1 | 0.57 ± 0.08 | 0.76 ± 0.04 | **0.92 ± 0.04** | 0.80 ± 0.06 |
| distance to the target | 1.7 to 3.6 | 2.5 to 2.7 | **2.2 to 2.4** | 2.6 to 3.1 |

The dial then says what it does: the child stands where the target was put, the
stops are even, each is nearer B than the one before for 75 to 88% of the same
pairs, and at B 81 ± 3% of children are nearer B than any pool sound, their own
start included.

Most of that is the start. The pool's nearest sound already stands at the right
share of the way. What the walk adds is nearness: from 2.6 to 3.1 off the target
down to 2.2 to 2.4, and the last fifth of the way to B. The price is the
circuit: the child comes from another sound, so its rack is not A's (5 of its
modules differ, against 1 to 3 when the walk starts at A).

From A, the lag is partly the budget: twice the steps took part of it away
(0.39 ± 0.05 along instead of 0.29 ± 0.03 for a half, 0.67 ± 0.05 instead of
0.55 ± 0.02 for three quarters; 4 pools), at twice the cost. Where the rack
must stay A's own, that is the way to pay for it.

So the better handle is the one that **moves the target**. Changing the
strength is right only for "near this sound", where the target is the sound
itself. And the pool answers first: its nearest sound to the place is there at
once with no render, and the walk brings it nearer in the background.

**The floor stays.** Taking it away mends the strong pull (γ = 4 aimed at B
lands 0.71 ± 0.02 along instead of 0.47 ± 0.10), but one of some ninety walks
without it ended on a patch that does not vet, which is what `OWN_FLOOR` is
there to prevent. Starting near the target does more, with the floor in place.

**By the player's taste** the child is worth what its place is worth. Against
the listener's scores of A and B mixed in the same share, children started at A
are within 0.3 ± 0.2 at every place. So a child beats A when B is the better
sound, and not otherwise: 45 ± 4% near A and 30 ± 7% at B, against today's 38 ±
6%. Children started from the pool do a little worse than the mix (−0.8 ± 0.2
at B) and beat A 21 to 35% of the time: here A was the better sound in two
pairs of three. Pointing at a sound is a way to go somewhere, not a way to
improve.

## 3. What may change

Can a walk be held to these, in any mix: **K** knob values, **S** which module
sits in a place, **N** adding and removing modules, **M** modulation?

Each class is the set of addresses it holds, read off the seed, and two rules
for addresses the seed does not have: with modules held, no place is added or
lost; with modulation held, a new module brings no modulator. 120 parents (ten
top and ten presets in six pools), one walk each of 40 steps, no compensation.

| May change | Share with a child | Middle distance | Leaks | Kept knobs changed | Kinds changed in place | Places added or lost | Changes that make no sound |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Knobs (K) | 100% | 5.3 ± 0.2 | none | 14.9 | 0 | 0 | 15% |
| Another module in the same place (S) | 98 ± 1% | 4.9 ± 0.4 | none | 0 | 2.6 | 0 | |
| What moves what (M) | 98 ± 2% | 1.8 ± 0.2 | none | 0 (0.5 depths of slots that were empty) | 0 | 0 | 29% |
| Growing and pruning (N) | 98 ± 1% | 5.5 ± 0.4 | **S, always** | 0 | 1.0 | 2.9 | |
| K + S | 100% | 5.3 ± 0.2 | none | 9.5 | 1.3 | 0 | 15% |
| K + M | 100% | 5.0 ± 0.3 | none | 10.9 | 0 | 0 | 11% |
| S + M | 99 ± 1% | 4.5 ± 0.4 | none | 0.2 | 1.9 | 0 | 32% |
| S + N | 98 ± 1% | 4.8 ± 0.2 | none | 0 | 1.4 | 2.6 | |
| K + N | 100% | 6.3 ± 0.3 | **S, 88 ± 2%** | 5.3 | 0.9 | 2.4 | 10% |
| N + M | 100% | 5.2 ± 0.7 | **S, 98 ± 1%** | 0 | 1.0 | 3.7 | 14% |
| K + S + M | 100% | 5.9 ± 0.5 | none | 7.8 | 1.2 | 0 | 11% |
| K + S + N | 100% | 6.1 ± 0.3 | none | 4.6 | 1.3 | 2.3 | 8% |
| K + N + M | 100% | 5.7 ± 0.4 | **S, 89 ± 2%** | 4.9 | 1.0 | 3.1 | 8% |
| S + N + M | 100% | 5.2 ± 0.3 | none | 0.1 | 2.1 | 3.8 | 38% |
| All (today) | 100% | 5.7 ± 0.3 | | 5.0 | 1.5 | 2.4 | 11% |

"Leaks" is what the walk changed that its class does not name, over every
child: knobs of a module that stayed, kinds in place, places, modulators.
The last column undoes each knob and each modulator on a kept module, one at a
time, and counts the times the audio did not change by a digit (21 to 1,787
changes a row; swaps are not undone).

- **Today's address locks cannot say most of this.** Lock everything but
  `#op` and `#src` to ask for swaps, or everything but the shape to ask for
  growing, and not one of 120 walks returned a child, at 160 renders each.
  Knobs alone (LOCK WIRING) is the only class address locks express exactly.
- **What may change is not how far.** Knobs alone go as far as a walk that may
  change anything. Only modulation alone stays near. The two dials are two.
- **Growing cannot be told apart from swapping.** The walk moves one site at a
  time, so it adds a module by turning a source into a module over a new
  source, and takes one away by cutting everything under it back to a source.
  That place always holds another kind afterward. "Add modules to this" is not
  what it does; "grow and prune" is. A move that slips one module into a cable
  and one that takes one out were prototyped (exact against the grammar on
  seven counts): held to N they keep every module the parent had, or every
  module they leave, in 83 ± 3% of walks, at a distance of 2.1 ± 0.2, with 10
  of 40 steps heard. That is a new proposal kernel and its own piece of work.
- **What can be reached.** Knobs: everything. Swaps: any arrangement of
  modules with the same number of inputs in each place, so a filter becomes any
  other effect and never a mixer; reordering two modules goes by way of having
  one of them twice, which the class allows. Modulation: every slot by itself.
  Growing and pruning: down to a single module and up again, with the parent's
  kind back wherever its place comes back.

### What to offer

Three boxes, in any mix, none of which leaks: **knobs** (K), **modules** (S and
N together: which modules there are, and how many) and **modulation** (M). One
finer choice under modules is honest too: **keep the shape** (S alone).
"Add and remove" by itself is not: 88 to 100% of its children also have a
different kind of module in a place the parent had filled.

All of it is lock sets read off the seed. The held classes are `WalkJob.kept`
(section 1), which already keeps knobs or modules at their values (it did when
this was written; it was taken out before it merged, and what it did is
`HeldGrammar` with no address made to stay). The two rules for addresses the
seed does not have (no place added or lost, no modulator on a new module) are a
presence test on the patch, like the one a lock has, and are in the harness
only. No new kind of constraint reaches fugue-evo.

## 4. Curiosity

"How eager it is to find new directions", tried in breeding two ways: each walk
climbs **one draw** of the posterior in place of its mean (Thompson, the rule
the engine already deals pairs by), and each walk climbs the **mean plus the
posterior's spread**. The listener has three separate likes. The first pool was
cleared of every sound that shows one of them, the engine was taught by 60
picks, and then six generations were bred with 12 picks after each. Nine pools.

| After six generations | Today | One draw, against today | Mean plus spread, against today |
| --- | --- | --- | --- |
| Children, distance from each other (44 coordinates) | 12.1 ± 0.6 | +0.2 ± 0.3 | +0.3 ± 0.4 |
| Children, distance to the nearest pool sound | 7.3 ± 0.8 | −0.6 ± 0.7 | +0.2 ± 0.1 |
| Pool sounds that show the hidden like, of 48 | 11.1 ± 4.1 | −2.9 ± 2.2 | −3.3 ± 2.3 |
| Best of them | 6.3 ± 1.0 | −0.5 ± 0.6 | +0.5 ± 0.9 |
| First generation with one, pool by pool | 1 1 4 1 4 1 1 1 1 | 1, 2, 3, never (twice) | 1 to 4 |
| Nearest style to the hidden like, cosine | 0.08 ± 0.03 | +0.04 ± 0.03 | +0.08 ± 0.03 |
| Pool mean, the listener | 5.3 ± 0.3 | −0.1 ± 0.3 | +0.3 ± 0.2 |
| Top five, the listener | 8.6 ± 0.3 | +0.1 ± 0.4 | +0.8 ± 0.3 |

**Neither is a curiosity control.** Children are no more different, and the
hidden like is found no sooner. There is nothing to add to: a walk already ends
about as far from its parent as another pool sound, so breeding finds the
missing like by itself, in the first generation in seven pools of nine.

What does not happen is **learning** it. Six generations and 132 picks on, with
eleven sounds of it in the pool, the nearest style still points almost nowhere
near it, under every rule. If the player is to have a word for eagerness, it
belongs to what they are asked to compare (`Acquisition` has Thompson and BALD
for that already) and to how many picks a new style takes, not to breeding.
That was not measured here.

The mean plus spread did cost nothing and ended with a better top five (+0.8 ±
0.3). It is one gap of three standard errors among some forty looked at, in a
study built for another question. Worth its own run before anything rests on it.

## 5. Two tastes at once

Rough: three pools, synthetic listeners at five angles, 60 picks each. One
child's fitness reads both posteriors on the same raw φ, each under its own
scale and divided by its own pool's spread, and takes the **lower** of the two
or their **mean**. Four generations of ten walks from both pools together. A
sound is scored by the listener who likes it less, in spreads of the two pools
together.

| How alike the listeners are (cosine) | Best already in either pool | Best bred, lower of the two | Best bred, mean | Best of as many dealt | The five the two models like most, bred by the lower |
| --- | --- | --- | --- | --- | --- |
| 0.8 | 1.9 | +0.2 ± 0.2 | +0.8 ± 0.2 | +0.6 ± 0.3 | −1.2 ± 0.2 |
| 0.4 | 1.7 | +0.1 ± 0.1 | +0.5 ± 0.3 | +0.8 ± 0.3 | −1.3 ± 0.4 |
| 0 | 1.5 | +0.5 ± 0.3 | +0.6 ± 0.3 | +0.9 ± 0.1 | −1.9 ± 0.5 |
| −0.4 | 1.2 | +0.7 ± 0.2 | +0.7 ± 0.1 | +0.8 ± 0.1 | −1.5 ± 0.2 |
| −0.8 | 0.8 | +0.2 ± 0.2 | +0.5 ± 0.0 | +0.8 ± 0.3 | −1.6 ± 0.7 |

(The last four columns are against the first.)

**Not shown, so not to be offered yet.** Sounds both would like better do
exist, even for opposed listeners, and breeding makes some. Two things are in
the way. Dealing 1,600 sounds, the same number of renders, makes them as well.
And nobody would be shown them: the five sounds the two fitted tastes put on
top are 1.2 to 1.9 spreads worse than the best sound already in the pools, and
no better than before breeding. The fault is not in combining them: four
generations were bred on one fit with no picks between, and one taste bred
alone the same way did no better by its own listener (its top pick went from
+1.0 ± 0.7 to −0.7 ± 0.5). A fairer trial lets both players pick between
generations.

## 6. A stored taste, and picks held back

### Replacing the taste

Milliseconds, native, the median of 25, for a pool of 40 sounds whose φ is
kept and a fit that was saved:

| Picks | Lenses | Restandardize 40 sounds | Rank them | The belief | Read the saved session | The taste map |
| --- | --- | --- | --- | --- | --- | --- |
| 20 | 2 | 0.001 | 0.6 | 0.7 | 2.1 | 2.5 |
| 60 | 4 | 0.001 | 1.1 | 1.2 | 3.6 | 9.7 |
| 120 | 5 | 0.001 | 1.5 | 1.6 | 4.5 | 21.9 |
| 240 | 5 | 0.001 | 1.4 | 1.5 | 5.3 | 32.4 |

The map grows with the picks because it places every sound you ever compared.

**In wasm on a slow laptop, an estimate.** `pick_belief.mjs` timed the same
calls natively and in wasm on this machine: 1.2 times slower for the ranking and
the belief, 1.15 for the map. The repository's figure for a slow laptop is
a CPU 4.5 times slower than an M3 Max (#288). Multiplied, at 120 picks:
reading, ranking and the belief together about 40 ms, the map about 115 ms, and
about 170 ms at 240 picks. Reading was not timed in wasm; it takes the ranking's
ratio. So a switch answers inside the 100 ms budget if the sounds reorder first
and the map follows, and not if it waits for the map. Without a saved fit it
owes one: 0.9 s native at five lenses, about 5 s there.

### The size of a saved session

| Part, kB | 20 picks | 60 | 120 | 240 |
| --- | --- | --- | --- | --- |
| The fit (500 draws) | 507 | 976 | 1,211 | 1,211 |
| The picks | 35 | 105 | 210 | 420 |
| The pool's 40 sounds | 32 | 33 | 33 | 33 |
| The forecasts | 1 | 4 | 9 | 19 |
| The scale, the map's axes, the rest | 3 | 4 | 5 | 6 |
| **All** | **579** | **1,122** | **1,467** | **1,689** |

One pick is 1.7 kB, one pool sound 0.7. A taste without its fit is 0.04 to
0.42 MB and comes back by refitting: the fit is a cache, and the large part.
(JSON as saved, uncompressed, with duels only and before any generation has
grown the lineage.)

### A pick held back and taught later

It is the same fit only if the pick goes back where it was. A fit weighs a row
by how many rows came after it (half as much 150 back) and gives each session
its own noise, so both its place in the log and its session number count. Of 72
picks, 12 (the 25th to the 36th) were held out and taught at the end, six
seeds; the numbers are rank agreement of the pool's 40 utilities with the fit
that had them all along:

| | Agreement |
| --- | --- |
| Put back in their places, same chain | identical, six of six |
| The same log, another random chain | 0.918 ± 0.007 |
| Taught at the end, in their session | 0.929 ± 0.004 |
| Taught at the end, as a new session | 0.916 ± 0.013 |
| Never taught | 0.899 ± 0.016 |

So the order they are taught in costs less than the sampler's own noise. Even
leaving 12 of 72 out is only 0.030 ± 0.013 below teaching them late. Against
the listener: 0.69 with them, 0.69 taught late, 0.62 without (0.07 ± 0.03
lower).

To be exact, keep the pick in the log where it was answered with a mark that
the fit skips, and count recency over the rows it does not skip or over all of
them, one or the other for good. Two things to hold to: its forecast was scored
when it was answered, by a model that had not seen it, and must not be scored
again when it is taught; and a pick held out may not merge into another session
(`merge_short_sessions` folds a session of under five picks into its neighbor,
so a mark must survive that).

## What must not be promised

- **"Never farther than"**, for a pull. One child in ten lands 1.6 times past
  the stop's middle. Say "close to" or "about as far as".
- **"The same patch, slightly changed"**, for any distance stop. The stops are
  about sound. At the nearest one more than one module in the rack still
  changes, without being heard; to keep the rack, hold the modules.
- **"Better"**, for a near stop. At γ = 0.5 and nearer a child beats its parent
  about as often as not. It is a variation, and should be called one.
- **"Halfway between"**, as a place rather than a try. The stops are even and in
  order; one child in four is still farther from B than the stop before it, and
  a child stands about 2.3 from the spot it was sent to.
- **"Farther than today"**, or "wild". The only way found there makes sounds
  the listener likes less.
- **"Adds modules"**, by itself. It regrows branches, and swaps while it does.
- **A distance on a scale that lasts.** σ is the session's, and is measured
  again as the pool changes.
- **"Finds tastes you have not shown."** See section 4.
- **LOCK KNOBS as it ships on `main`**, on a preset: four in five of its
  children are the same audio.

All of this is from synthetic listeners and distances in φ. Nobody has
listened: whether 1.1, 2.6 and 5.3 are heard as three evenly spaced stops is
the one thing here only ears can say.
