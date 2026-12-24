# Locks as conditional refinement

<p class="lede">A locked site is observed instead of sampled, so locking is
exact rather than heuristic: the walk runs on the conditional posterior. A lock
makes one of two promises, and the two differ only in what may happen to its
module.</p>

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
cost was a step for every refusal, and it could make only the first of the two
promises below.

## Two promises

| | Stays (`locked`) | Keeps its value (`kept`) |
|---|---|---|
| Says | The address is in every state, at its value | Wherever the address is, it has its value |
| Is | The observation, and $-\infty$ for a patch without the address, refused before its render | The observation alone |
| Its module | Can’t go, nor be swapped for one without that address | May be swapped or go, and comes back with its knobs as they were |
| Set by | A knob’s dot, a module’s ▢, **LOCK WIRING** | **LOCK KNOBS** |

The second is a restriction on **patches**: each one the walk can stand on has
the locked value wherever it has the address. A rule on the step alone (refuse
one that changes a value both sides have) would not say that. The module could
go in one step and come back in another with new knobs, neither step having
changed a value both sides had.

**LOCK KNOBS makes the second** because the first, on every knob at once, holds
every module in place, since each module’s knobs would go with it. All a walk
could then do was plug modulators into empty slots, and a preset’s empty slots
have their depth at 0, where a modulator is not heard. Most children of a preset
were its own audio, to the last digit
([#668](https://github.com/alexnodeland/auracle/issues/668)).

An address in both lists stays. PERFORM’s walks take one list, and hold every
lock the first way, LOCK KNOBS’s included.

### The depth of an empty slot

A modulation slot with nothing in it still has a depth, a knob that sets
nothing yet. LOCK KNOBS names it with the rest, and the walk is free to move it
all the same, so that a modulator it plugs in can be heard. A slot still empty
at the end has its depth put back where the player had it.

It is free only while the slot can be filled. With the wiring locked as well
none can, and the depth is held like any other knob: free, it would be the one
thing left to move, and nobody hears it.

### What the walk adds

Every walk adds a set of its own, of the first kind: the `#input` of each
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

So with every knob locked **by hand**, one at a time or a module at a time, ⚡
often comes back unchanged. Every module stays, and little is left that can be
heard.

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

| Control | Locks | Promise |
|---|---|---|
| A knob’s lock dot | One parameter address | Stays |
| A module’s **▢** | Every address currently in that module | Stays |
| **LOCK KNOBS** | Every parameter address in the patch, but for what a hand has locked already | Keeps its value |
| **LOCK WIRING** | Every structural address | Stays |
| **CLEAR LOCKS** | Nothing | |

`refine_from_keeping_job(seed_id, locked, kept)` takes both lists explicitly, so
a frontend can construct any pair. `refine_from(seed_id, locked)` is the same
with nothing `kept`.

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

This page is that claim spelled out: what is observed, what each lock promises
about its module, and where the address-level guarantee stops.
