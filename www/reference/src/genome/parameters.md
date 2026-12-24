# Parameter sites and their domains

<p class="lede">Every continuous knob in the genome is a number in $[0,1)$,
drawn evenly unless it is one of three. The musical meaning is the compiler’s
job.</p>

## One domain, everywhere

```rust
pub const PARAM_DOMAIN: std::ops::Range<f64> = 0.0..1.0;
pub const PARAM_MAX: f64 = 1.0 - f64::EPSILON;

pub fn in_domain(v: f64) -> bool {
    v.is_finite() && PARAM_DOMAIN.contains(&v)
}
```

Every continuous site is normalized to $[0,1)$ and the mapping to Hz, seconds,
dB, or cents happens in the compiler. **Half-open**, because that is what
$\mathrm{Uniform}(0,1)$ is, and the [shaped draws](#three-shaped-knobs) with it:
`log_prob` is $-\infty$ at $x \ge 1$. The
domain used to be `0.0..=1.0`, which made exactly `1.0` legal here and
impossible under the prior: a knob dragged to its stop, two shipped presets,
and the default vibrato insert all had $\log p = -\infty$, so `init_from`
refused them and ⚡ evolve silently did nothing. Every clamp in the crate now
lands on `PARAM_MAX`, never on `1.0`, and it is one `f64::EPSILON` below rather
than the next float down so that a JSON round trip cannot put it back on the
boundary. No mapping in the compiler can hear the difference. Three things fall
out of the shared domain:

- **The prior needs no range table.** Every site has the same support, so
  there is no per-parameter range to get wrong; a shaped knob is likelier in
  one part of it, and keeps all of it.
- **A proposal cannot leave the domain.** MH moves are in normalized space.
- **The panel can read in musical units** (`840 Hz`, `24 ms`, `−6.0 dB`, `+12
  ¢`) while the genome stays on one scale. The knob and the number under it are two
  representations of the same site.

Note that `in_domain` requires **finite**: `NaN` compares false against every
bound, and an infinity is exactly the runaway the gate exists to stop.

## Bounded by the mapping

Because the mapping is the compiler’s, the *musically* dangerous regions are
excluded by how $[0,1]$ is spent rather than by a downstream guard. Filter
resonance maps to a range that stops short of self-oscillation; delay feedback
stops short of 1; V/Oct maps into an audible band.

So the grammar **cannot express the most degenerate settings at all**, which
leaves no pathological region for the search to keep sampling and be penalized
for.

It is not a substitute for [vetting](../audition/vetting.md), which catches
pathology that arises from *composition*: a bounded resonant filter fed by a
bounded distortion fed by a bounded fold can still scream.

## Three shaped knobs

Three knobs are not drawn evenly, because an even draw of them is seldom what
anyone wants to play. Each is cut into bands, and a band takes a fixed share of
the draws, evenly within it (`KnobBands`, in `prior.rs`):

| Site | Most draws | The rest | Constant |
|---|---|---|---|
| `#det` of a VCO | 80% within 10 cents of the note | out to ±50 cents | `DETUNE` |
| `#mdepth` of a VCO or a supersaw | 75% within 30 cents | out to ±6 semitones | `PITCH_DEPTH` |
| `amp#attack` | 90% from 1 ms to 1 s, evenly on a log scale | 1 s to 10 s | `AMP_ATTACK` |

Played through the live engine, the 400 sounds of ten fresh pools compare like
this with the same seeds’ sounds when the three were drawn evenly:

| Of 400 dealt sounds | Even | Shaped |
|---|---|---|
| Pitch modulation takes it off its note | 128 | 42 |
| Over 10 cents off the key, of those with a pitch to read | 131 of 307 | 51 of 309 |
| Over 1 s to come up at C4 | 110 | 56 |
| In tune | 159 | 242 |
| In tune, and up within 0.3 s | 92 | 174 |
| Two oscillators, how far apart they typically are | 23 cents | 6 cents |
| Two oscillators, 5 to 30 cents apart | 23 of 39 | 24 of 50 |
| Two oscillators, under 5 cents apart | 2 of 39 | 19 of 50 |

Detune between two oscillators is character, and only the offset from the key is
a fault, but one shape moves both: two oscillators in a sound still beat, and
typically about four times slower. Two sounds of one pool are as far apart as
they were (a median of 1.28 spreads, 1.27 before).

**The shape is on the draw, not on the knob.** The compiler maps a knob’s value
to cents or seconds as it always did, so a preset, a saved session and a shared
patch sound the same under any shape.

**No value is out of reach.** Every band has a density above zero, so a siren, a
sour unison and a ten-second swell are still drawn, now and then, and still
bred from: at density zero $\log p$ would be $-\infty$, and refinement would
refuse to start from a patch whose knob a hand had put there. A flat band also
exerts no pull within itself. A walk that starts from a slow pad moves its
attack as freely as before, and only the step across the band’s edge is weighed
by the ratio of the two densities.

**Every move reads the same shape.** The fill draws from it. A generation, ⚡
and PERFORM’s offers walk a target it is part of, so a knob they move settles in
the common band as a draw does, unless your taste pulls it out. Wander’s drift
weighs its steps by it too ([The target](../search/target.md)).

**One shape serves a lone oscillator and a stack.** A detune is an offset from
the key when an oscillator is alone, and beating when there are two. The grammar
draws each oscillator without knowing what stands beside it, and a centered shape
does both jobs: the note stays put, and two oscillators each a few cents off sit
apart by a few cents more, a slow beat rather than a quick one. A supersaw’s
`#det` is not an offset but the spread of its own seven saws around the note, so
it is drawn evenly.

## Latent sites

Not every continuous site is heard. A step sequencer (`ModNode::Steps`, see
[the grammar](./grammar.md#the-step-sequencers-values-are-latent)) always
carries eight step values `#s0` … `#s7`, and `#slen` decides how many of them
play. The rest are **latent**: in the trace, in the domain, drawn from the
prior, and moved by MH like any other site, but inert until a longer `#slen`
reveals them.

That is deliberate, and it costs nothing the search has to pay for. A proposal
on a latent step changes neither the sound nor $\varphi$, so the tempered
target accepts it as a neutral move (drift, not selection: nothing about taste
has acted on it yet), and the value it leaves behind is what a later `#slen`
proposal reveals. Shrinking a pattern never throws a step away, and growing it
again brings back the step that was there.

## Discrete sites

Categoricals, each with a named domain, and all uniform but the octave:

| Site | Domain | Drawn |
|---|---|---|
| `#wave` | Waveform: saw, square, triangle, sine | uniformly |
| `#oct` | Octave offset, −2 … +2 | 5%, 15%, 40%, 25%, 15% (`OCTAVE_WEIGHTS`, in `prior.rs`) |
| `#color` | Noise color | uniformly |
| `#fkind` | Filter kind | uniformly |
| `#table` | Wavetable shape | uniformly |
| `#dmode` | Drive mode: soft, hard, tube | uniformly |

The octave is weighted for the speakers a patch is heard on. A patch’s
register comes almost entirely from its lowest oscillator. Drawn uniformly,
30.5% of a fresh bank put most of its energy at C4 below 200 Hz, and 17.5%
put under a fifth of it in 200 Hz–5 kHz, the band a laptop’s speakers
reproduce: sounds a laptop barely plays. With the weights, the same five
fresh loads of the app’s pool (200 patches, measured by `auracle-wasm`’s
`pool_loudness` example) held 21.5% and 8.5%. With the [three shaped
knobs](#three-shaped-knobs) and fewer bare sources as well, which deals other
patches, they hold 21.5% and 7.5%. Most of what is still below 200 Hz has its
lowest oscillator at −1: a patch with two oscillators has one at −1 or lower
more than a third of the time.

Octave 0 is the common draw and the lowest the rarest. The edges keep a
weight above zero: at zero, a preset or a saved patch with an oscillator at
−2 or +2 would score $\log p = -\infty$, and refinement would refuse to
start from it.

Plus the structural categoricals (`#src`, `#op`, `#mod`, `#modop`, `#pairop`),
whose orders are the persisted wire format and therefore append-only.

## Enumerating the sites

`domain_violations()` returns every out-of-domain continuous site as `(address,
value)`, in address order. It reads the **trace**, not the term:

```rust
self.to_trace().choices.iter().filter_map(|(a, c)| match c.value {
    ChoiceValue::F64(v) if !in_domain(v) => Some((a.to_string(), v)),
    _ => None,
})
```

The trace enumerates exactly the continuous sites, by construction, from the
same walk the prior samples. A hand-written match over the productions would be
a second table of “which fields are knobs”, and the first module somebody
forgot to add to it would be the one the next bad value escaped through.

This is the [address scheme](../architecture/addresses.md) paying for itself:
there is one enumeration of the genome’s sites, and it is the one inference
uses.

## Repair, not refusal

`clamp_domains()` pulls every out-of-domain site back in and returns how many
it fixed. `NaN` goes to the domain’s midpoint; anything else is clamped, with
`1.0` and above landing on `PARAM_MAX`. It runs on every session load, which is
what mends a save written by a build that still let a knob rest on the stop.

It is half of `normalize_tree()`, the normal form every tree is put in once, on
its way in: a session's bank on load, a held sound brought back, an opened
patch file, and a whole tree the panel posts. The other half folds a modulation
term the grammar would fold (`ModNode::normalized`): a shaper over nothing is
nothing, a pair with an empty side is its other side, and a one-parameter
shaper's unused second parameter is 0. Every structural edit ends in both,
though an edit that grafted a subtree once brought its modulation in unfolded,
which is how a saved session or a patch file came to hold such a term. A term
left unfolded was rewritten by the next edit instead, and on such a patch every
module the [guess](../search/guess.md) could add also took the folded one
away, so the guess said the patch was full. The compiler builds each such term
as its folded form, so the fold changes no sound: it takes off the rack a
module that did nothing. That is why a restore says so when it clamps a knob
and not when it folds a term.

The asymmetry with the size ceilings is deliberate:

| Violation | Response | Because |
|---|---|---|
| A knob outside $[0,1)$ | **Repaired**, exactly and locally | There is one right answer |
| A modulation term the grammar folds | **Folded** | It already plays as its folded form |
| A term over the module/depth ceilings | **Refused** | Fixing it means deciding which modules to delete |

Repair wins for parameters on product grounds: a saved session that already
contains a bad value must not become an app the player cannot edit, load, or
evolve their way out of. **Corruption must not be load-bearing.**

## The sentinel incident

The gates above are not hypothetical. A shipped session contained `amp.sustain
= 1e30`, an out-of-domain sentinel that had escaped into the genome and then
into the observation log.

What one bad cell did:

1. The value **rendered fine**. The limiter bounds the output, so the audio was
   unremarkable and [vetting](../audition/vetting.md) passed it. The vet gate
   is a gate on the *sound*, not on the term.
2. Its $\varphi$ entered the observation log, with `amp_sustain` $= 10^{30}$.
3. The [standardizer](../features/standardization.md) fit on that column
   produced a mean of $\approx 1.2 \times 10^{29}$ and an SD of $\approx 5.5
   \times 10^{29}$, which standardized **every real patch in the pool** to
   $-0.2 \pm 10^{-30}$.
4. The coordinate was dead. The model could never learn from it again, and the
   belief line still printed a contribution for it.
5. The panel read `SUSTAIN 1200.0 dB`, and the HELD tray printed `1e+30`.

The fixes are at three layers:

- **`clamp_domains` on load**, which repairs the corruption that exists.
- **`FeaturizeError::OutOfDomain`**, which refuses to *measure* a term whose φ
  would be a lie, before spending the render. This is the gate that keeps the
  log clean; every row in the log came through it.
- **Runaway-column detection in the standardizer**, so the *next* escape costs
  a coordinate’s precision rather than the coordinate.

Layers 1 and 2 should make layer 3 unnecessary. It exists anyway, because the
value got through everything that was supposed to stop it.

## Budgets

Separately from domains, the search is bounded in size:

| Ceiling (in `mutate.rs`) | Default | Because |
|---|---|---|
| Modules (`MAX_SIZE`) | 24 | the realtime voice |
| Term depth (`MAX_DEPTH`) | 6 | the prior’s `max_depth` (5) + 1, the deepest term it can score |
| Modulation depth (`MAX_MOD_DEPTH`) | 3 | the prior’s `max_mod_depth` (2) + 1 |

The app shows a ceiling once a patch is one step from it, in the form
`23/24 modules`, and all three (`8/24 modules · 4/6 depth · 1/3 mod depth`)
with Show measurements on. A hand-built
patch past a ceiling is refused, and one *at* a ceiling has no room to grow,
which is a common reason a generation reports that *every walk came back
unchanged*.
See [the validity gate](edits.md#the-validity-gate) for why the two depth
ceilings are derived from the prior rather than set above it.
