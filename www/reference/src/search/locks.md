# Locks as conditional refinement

<p class="lede">A locked site is observed instead of sampled, so locking is
exact rather than heuristic: the walk runs on the conditional posterior. LOCK
KNOBS locks everything but the empty modulation slots, so that all a walk can do
is add something that moves the sound.</p>

## The claim

Let $\mathcal{L}$ be a set of [trace addresses](../architecture/addresses.md),
each with the value the seed has there. Refinement with $\mathcal{L}$ locked
walks on

$$\pi_\beta\big(x_{\neg\mathcal{L}} \;\big|\; x_{\mathcal{L}}\big)$$

That is the target distribution **conditioned** on the locked sites holding
their values. Not “mostly avoids changing them”; conditioned on them.

## The implementation

The [grammar prior](./target.md) is a fugue program, and conditioning a program
on a site’s value is observing it there. `HeldGrammar` (`held.rs`, in
`auracle-grammar`) runs the same program with each locked

```rust
sample(addr, dist)      // draw a value, record it as a choice
```

replaced by

```rust
observe(addr, dist, v)  // take v, and score it
```

Two things follow, and nothing in the kernel changes for either.

- **A locked site is never the one that moves.** An observed site is not a
  choice, so it is not in the trace the kernel picks its next site from. No
  step and no render is spent on one: a walk is `refine_steps` steps whatever is
  locked, each on something free.
- **The acceptance ratio is the kernel’s own.** Its selection term counts the
  sites it could have picked, before and after, and those are the free ones.

A lock used to be a check outside the kernel: propose at any site, render, then
drop the proposal if it touched a locked address. The law was the same. Its
cost was a step for every refusal.

### An address stays

An address goes when its module does, so a value held is only half of a lock.
The other half is a condition on the patch: one without a locked address has
probability zero ($-\infty$ in the target), and is refused before its render.
Together they say that **every locked address is in every state, at its value**.

What that means for a module depends on which of its addresses are locked:

- **Its own** (`#leaf`, and `#op` or `#src`, which a module’s ▢ and LOCK WIRING
  lock): it can’t go, nor be swapped for another.
- **A knob’s**: it can’t go, nor be swapped for one *without that address*.
  Several kinds of module share a knob’s name (`#mdepth`, `#oct`, `#det`,
  `#smix`, `#thresh`), so a lock on a *mod depth* alone lets a filter become
  another effect with a mod depth, which then has that depth.

## LOCK KNOBS

**LOCK KNOBS** locks every module and every knob, but for each empty modulation
slot (`#mod`) and the depth it would have (`#mdepth`). So the patch stays whole,
and all a walk can do is plug a modulator into an empty slot, set it, and set how
far it goes ([#668](https://github.com/alexnodeland/auracle/issues/668)).

- **The modules’ own addresses are in it** because knobs alone leak: a fold can
  become a comp, which has a threshold and a mod depth too, and a place with no
  knob (SILENCE) can grow a voice.
- **The depth is not**, because a preset’s empty slots have their depth at 0. A
  lock there would let a modulator in and keep it silent. The depth sets nothing
  while its slot is empty, so a slot still empty when the walk ends has its depth
  put back where the player had it.
- **A slot that is locked** can’t be filled, so its depth is locked with the
  rest. Pressed with LOCK WIRING, in either order, that leaves nothing free: the
  walk has nothing to do, and the sound comes back unchanged.

**A walk that finds nothing goes again**, up to `FILL_WALKS` (3) times. Going
again works where walking longer does not, because a step takes a modulator out
as readily as an earlier one plugged it in. From 72 sounds with an empty slot,
one walk of 42 steps ended on another sound 52 times, and one of 321 steps 58.
Three walks of 40 at most did 64 times. A step that moves the depth of a slot
nothing is in costs no render, so on average all of it costs about what one walk
with nothing locked does (35 renders against 37). A press that finds nothing has
taken all three, and costs about twice that.

A sound with no empty slot has nowhere to add anything, and always comes back
unchanged. So does one where everything the walks tried was silent, or suited
your taste less than leaving the slot empty.

Perform’s OFFER is the same walk under the same locks, and goes again the same
way. An offer it grew ahead under other locks is dropped, not handed over.

## What the walk adds

Every walk adds locks of its own: the `#input` of each
[AUDIO IN](../genome/grammar.md#audio-in-the-players-input) in its seed. The
input a node reads is the player’s, so a walk conditions on it as on a
player’s lock, and the node stays where it was with the input it had. A node
the walk grows reads the first input (the grammar never chooses one).

It holds the `#op` of each
[TRACK and CAPTURE](../genome/grammar.md#player-kinds-scored-and-never-drawn)
the same way. The prior never draws either, so a step that regrew one away
could never grow it back. Holding a node’s `#op` holds the node and every node
above it, since regrowing any subtree that contains it would redraw that site;
its knobs and everything beside it stay free. A capture’s take is not a site at
all, so no walk can propose a new one, and the walk carries it onto every term
it scores, and onto the term it returns.

## Another sound, or none

Whatever is locked, a walk that ends on a patch measuring the same as its seed,
to the last digit of [φ_audio](../features/audio.md), says it did not move. What
changed in such a patch is not heard: a modulator in a slot whose depth is
locked at 0, say. The taste can prefer it all the same, since
[φ_struct](../features/structural.md) counts modules, and the player would be
handed the sound they pressed ⚡ on.

That is a test on the audio, digit by digit, not on what an ear would tell apart.
Noise is drawn as the patch plays, so in a sound with something random in it (a
noise source, a sample and hold) a change nobody hears can still move where the
noise falls. Such a child measures differently, and is handed over.

With every knob locked **by hand**, one dot at a time, ⚡ often comes back
unchanged: each knob holds a module that has it, the empty slots’ depths with
them, and little is left that can be heard.

## The honest limit

A lock is a set of **exact address strings**, typically snapshotted from the
UI. Every address in it is held, and *that* is exact.

It is **not** the same as freezing a *module*. A structural move can grow a
brand-new address inside a locked module: one the seed does not have, so it
cannot be in the set. That costs nothing in correctness. It just means “locked”
is a guarantee about **addresses**, not about subtrees.

In practice the UI’s **lock module (▢)** control snapshots every address
currently inside the module, which covers everything that exists at lock time.
A subsequent structural move that adds a genuinely new site inside it is the
uncovered case.

## The granularity available

| Control | Locks |
|---|---|
| A knob’s lock dot | One parameter address |
| A module’s **▢** | Every address currently in that module |
| **LOCK KNOBS** | Every address in the patch, but for each empty modulation slot’s `#mod` and `#mdepth` |
| **LOCK WIRING** | Every structural address |
| **CLEAR LOCKS** | Nothing |

`refine_from(seed_id, locked)` takes the set explicitly, so a frontend can
construct any subset.

## What this enables

The workflow the rack exists for:

> Find a patch whose character is right but whose envelope is wrong. Lock the knobs
> and the wiring, then unlock the envelope. Evolve. The variations differ **only**
> where the locks allow.

Because the guarantee is exact rather than best-effort, that is a statement
about what the search *will* do rather than what it will probably do. A
heuristic version (penalize changes to locked sites, or revert them afterward)
would be a search that mostly respects the player’s intent, and “mostly” is not
a useful promise about the one thing the player explicitly protected.

## Everything locked

With every address locked, the program has no choices left and the walk has
nothing to do. It ends at once where it started, renders nothing, and the app
says the sound came back unchanged. It is listed in
[Troubleshooting](../../docs/troubleshooting.html#evolution-does-nothing) as a thing to
check.

## Relation to the design’s exactness claim

The [decisions log](../design/decisions.md) states this as:

> **Locks / partial evolution**: hold any set of trace addresses at their
> values, by observing them in the grammar program. *The walk is on the
> conditional posterior, so locking is exact rather than heuristic.*

This page is that claim spelled out: what is observed, what a lock says about its
module, and where the address-level guarantee stops.
