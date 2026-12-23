use super::*;
use fugue::runtime::handler::run;
use fugue::runtime::interpreters::PriorHandler;
use fugue::Trace;
use fugue_evo::genome::trace_genome::TraceGenome;
use rand::rngs::StdRng;
use rand::SeedableRng;

/// The leaves are exactly the non-recursive kinds, wherever the append-only
/// order happened to put them.
#[test]
fn leafness_is_a_predicate_not_a_range() {
    let leaves: Vec<usize> = (0..N_MODS).filter(|k| mod_kind_is_leaf(*k)).collect();
    assert_eq!(leaves, vec![0, 1, 2, 3, 4, 5, 8]);
    let prior = PatchGrammarPrior::default();
    let at_bound = prior.mod_weights_at(prior.max_mod_depth, false);
    assert_eq!(at_bound[MOD_OP], 0.0, "Op survived the depth bound");
    assert_eq!(at_bound[MOD_PAIR], 0.0, "Pair survived the depth bound");
    assert!(
        at_bound[MOD_STEPS] > 0.0,
        "the depth bound switched off the steps leaf along with the branches"
    );
}

/// Every modulation term that reaches the depth bound can still bottom out
/// in `Steps`.
///
/// The fixture offers the grammar *only* `Pair` and `Steps` below the top
/// of a slot, so a two-deep pair chain reaches the bound with `Steps` as
/// the single legal leaf. Under the old `skip(6)` rule the bound zeroed
/// index 8 too, left the categorical with no mass at all, and the draw
/// could not complete — which is exactly the regression this pins.
#[test]
fn a_max_depth_mod_term_can_still_draw_steps() {
    let prior = PatchGrammarPrior {
        mod_weights: [0.1, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 1.0],
        ..PatchGrammarPrior::default()
    };
    fn leaves_are_steps(m: &ModNode) -> bool {
        match m {
            ModNode::None | ModNode::Steps { .. } => true,
            ModNode::Pair { a, b, .. } => leaves_are_steps(a) && leaves_are_steps(b),
            _ => false,
        }
    }
    fn slots<'a>(n: &'a AudioNode, out: &mut Vec<&'a ModNode>) {
        if let Some(m) = n.modulation() {
            out.push(m);
        }
        for c in n.children() {
            slots(c, out);
        }
    }
    let mut rng = StdRng::seed_from_u64(0x57E95);
    let mut deepest = 0usize;
    for _ in 0..40 {
        let (drawn, _): (PatchTree, Trace) = run(
            PriorHandler {
                rng: &mut rng,
                trace: Trace::default(),
            },
            prior.model(),
        );
        let plain = prior.sample_with_rng(&mut rng);
        for t in [&drawn, &plain] {
            let mut ms = Vec::new();
            slots(&t.root, &mut ms);
            for m in ms {
                assert!(
                    leaves_are_steps(m),
                    "a leaf other than steps: {}",
                    t.to_sexpr()
                );
                assert!(m.depth() <= prior.max_mod_depth + 1);
                deepest = deepest.max(m.depth());
            }
            assert_eq!(&PatchTree::from_trace(&t.to_trace()).unwrap(), t);
        }
    }
    assert_eq!(
        deepest,
        prior.max_mod_depth + 1,
        "no term reached the depth bound, so this proved nothing"
    );
}

/// An RNG whose every word is `w`: `gen::<f64>()` is 0 for 0 and the
/// largest value below 1 for `u64::MAX`.
struct Fixed(u64);
impl rand::RngCore for Fixed {
    fn next_u32(&mut self) -> u32 {
        self.0 as u32
    }
    fn next_u64(&mut self) -> u64 {
        self.0
    }
    fn fill_bytes(&mut self, dest: &mut [u8]) {
        dest.fill(self.0 as u8);
    }
    fn try_fill_bytes(&mut self, dest: &mut [u8]) -> Result<(), rand::Error> {
        self.fill_bytes(dest);
        Ok(())
    }
}

impl Fixed {
    /// The RNG whose `gen::<f64>()` is `u` (to 53 bits): rand reads an
    /// `f64` as the top 53 bits of one `u64`, over 2⁵³.
    fn at(u: f64) -> Self {
        Fixed(((u * (1u64 << 53) as f64) as u64) << 11)
    }
}

/// A kind at weight 0 is never drawn by the RNG sampler, at either edge
/// of the unit interval: not by a draw of exactly 0 when it comes first,
/// and not by the rounding sliver past the last boundary when it comes
/// last (AUDIO IN, while it is off, is the last source). Both used to
/// land on it.
#[test]
fn a_kind_at_weight_zero_is_never_drawn() {
    // Weights whose sum rounds so that the top of the interval falls past
    // the last positive boundary.
    assert_eq!(
        weighted_choice(&mut Fixed(u64::MAX), &[0.19, 0.626, 0.166, 0.0]),
        2
    );
    assert_eq!(weighted_choice(&mut Fixed(0), &[0.0, 1.0]), 1);
    // The shipped sources at both edges.
    let w = PatchGrammarPrior::default().source_weights;
    assert_eq!(w[N_SOURCES - 1], AUDIO_IN_WEIGHT);
    assert_ne!(weighted_choice(&mut Fixed(u64::MAX), &w), N_SOURCES - 1);
    assert_eq!(weighted_choice(&mut Fixed(0), &w), 0);
}

/// **`#src` draws what it drew before AUDIO IN was a player kind, bit for
/// bit.** For the shipped weights and for tilted ones (AUDIO IN untilted
/// at 0, as `Engine::biased_prior` leaves it), `SourceKind` and the
/// categorical the prior used to build return the same index from the
/// same stream and leave the stream in the same state, so no fill, walk or
/// offer deals anything different, and none deals an AUDIO IN. Every
/// drawn kind scores exactly what it scored, AUDIO IN scores the player
/// mass, and weights that draw AUDIO IN score it as drawn.
#[test]
fn source_kind_samples_what_the_old_table_sampled() {
    use fugue::Distribution;
    use rand::Rng;
    let mut tilt = StdRng::seed_from_u64(0x5C0);
    let mut tables = vec![PatchGrammarPrior::default().source_weights];
    for _ in 0..8 {
        let mut w = PatchGrammarPrior::default().source_weights;
        for x in &mut w {
            *x *= (tilt.gen::<f64>() * 2.0 - 1.0).exp();
        }
        tables.push(w);
    }
    for w in &tables {
        assert_eq!(w[SRC_AUDIO_IN], 0.0);
        let (new, old) = (SourceKind::new(w), weighted_cat(w));
        for seed in 0..50u64 {
            let mut a = StdRng::seed_from_u64(seed);
            let mut b = StdRng::seed_from_u64(seed);
            for _ in 0..400 {
                let (x, y) = (new.sample(&mut a), old.sample(&mut b));
                assert_eq!(x, y, "#src drew {x}, the old table {y}");
                assert_ne!(x, SRC_AUDIO_IN, "an AUDIO IN was drawn");
            }
            assert_eq!(
                a.gen::<u64>(),
                b.gen::<u64>(),
                "the stream moved differently"
            );
        }
        for i in 0..SRC_AUDIO_IN {
            assert_eq!(new.log_prob(&i).to_bits(), old.log_prob(&i).to_bits());
        }
        assert_eq!(old.log_prob(&SRC_AUDIO_IN), f64::NEG_INFINITY);
        assert_eq!(new.log_prob(&SRC_AUDIO_IN), PLAYER_SOURCE_MASS.ln());
        assert_eq!(new.log_prob(&N_SOURCES), f64::NEG_INFINITY);
    }
    // A test's prior that draws AUDIO IN scores it as it draws it.
    let mut w = PatchGrammarPrior::default().source_weights;
    w[SRC_AUDIO_IN] = 0.2;
    let (new, old) = (SourceKind::new(&w), weighted_cat(&w));
    assert_eq!(
        new.log_prob(&SRC_AUDIO_IN).to_bits(),
        old.log_prob(&SRC_AUDIO_IN).to_bits()
    );
}

/// **`#op` draws what it drew before the player kinds existed, bit for
/// bit.** For the default weights and for tilted ones, `OpKind` and the
/// categorical the prior used to build over `op_weights` return the same
/// index from the same stream, and leave the stream in the same state, so
/// no fill, walk or offer deals anything different. The drawn kinds score
/// exactly what they scored; the player kinds score finite; past them is
/// outside the support.
#[test]
fn op_kind_samples_what_the_old_table_sampled() {
    use fugue::Distribution;
    use rand::Rng;
    let mut tilt = StdRng::seed_from_u64(0x0B5);
    let mut tables = vec![PatchGrammarPrior::default().op_weights];
    for _ in 0..8 {
        let mut w = PatchGrammarPrior::default().op_weights;
        for x in &mut w {
            *x *= (tilt.gen::<f64>() * 2.0 - 1.0).exp();
        }
        tables.push(w);
    }
    for w in &tables {
        let (new, old) = (OpKind::new(w), weighted_cat(w));
        for seed in 0..50u64 {
            let mut a = StdRng::seed_from_u64(seed);
            let mut b = StdRng::seed_from_u64(seed);
            for _ in 0..400 {
                let (x, y) = (new.sample(&mut a), old.sample(&mut b));
                assert_eq!(x, y, "#op drew {x}, the old table {y}");
                assert!(x < N_OPS, "a player kind was drawn");
            }
            assert_eq!(
                a.gen::<u64>(),
                b.gen::<u64>(),
                "the stream moved differently"
            );
        }
        for i in 0..N_OPS {
            assert_eq!(new.log_prob(&i).to_bits(), old.log_prob(&i).to_bits());
        }
        for i in [OP_TRACK, OP_CAPTURE] {
            assert_eq!(new.log_prob(&i), PLAYER_OP_MASS.ln());
        }
        assert_eq!(new.log_prob(&N_OP_KINDS), f64::NEG_INFINITY);
    }
    assert_eq!(op_label(OP_TRACK), Some("track"));
    assert_eq!(op_label(OP_CAPTURE), Some("capture"));
    assert_eq!(op_label(N_OPS - 1), Some("vocoder"));
    assert_eq!(op_label(N_OP_KINDS), None);
}

/// **`#input` is the player's, at every slot alike**: a drawn AUDIO IN
/// reads slot 0, every slot in `0..INPUT_SLOTS` scores the same (0), and a
/// slot past the last is outside the support.
#[test]
fn every_input_slot_scores_alike_and_a_draw_reads_the_first() {
    use fugue::Distribution;
    let mut rng = StdRng::seed_from_u64(0x1A9);
    assert!((0..50).all(|_| PlayerInput.sample(&mut rng) == 0));
    for slot in 0..INPUT_SLOTS {
        assert_eq!(PlayerInput.log_prob(&slot), 0.0, "slot {slot}");
    }
    assert_eq!(PlayerInput.log_prob(&INPUT_SLOTS), f64::NEG_INFINITY);
}

/// The three site distributions the grammar writes itself (`#input`, `#op`,
/// `#src`) clone, as fugue clones a boxed distribution, into ones that draw
/// the same indices from the same stream and score every index the same:
/// over weights far from the defaults, so a clone rebuilt from them would
/// not pass.
#[test]
fn the_grammars_own_distributions_clone_into_the_same_distribution() {
    let defaults = PatchGrammarPrior::default();
    let op_weights: [f64; N_OPS] = std::array::from_fn(|i| ((i + 1) * (i + 1)) as f64);
    let mut source_weights = [1.0; N_SOURCES];
    source_weights[0] = 9.0;
    source_weights[SRC_AUDIO_IN] = 0.5;
    type Site = Box<dyn fugue::Distribution<usize>>;
    let sites: [(&str, Site, Site); 3] = [
        ("#input", Box::new(PlayerInput), Box::new(PlayerInput)),
        (
            "#op",
            Box::new(OpKind::new(&op_weights)),
            Box::new(OpKind::new(&defaults.op_weights)),
        ),
        (
            "#src",
            Box::new(SourceKind::new(&source_weights)),
            Box::new(SourceKind::new(&defaults.source_weights)),
        ),
    ];
    for (site, d, default) in &sites {
        if *site != "#input" {
            assert!(
                (0..N_OP_KINDS).any(|i| d.log_prob(&i) != default.log_prob(&i)),
                "{site}'s weights are the defaults"
            );
        }
        let copy = d.clone_box();
        for i in 0..=N_OP_KINDS {
            assert_eq!(copy.log_prob(&i), d.log_prob(&i), "{site} at {i}");
        }
        let (mut a, mut b) = (StdRng::seed_from_u64(0xC10), StdRng::seed_from_u64(0xC10));
        for _ in 0..200 {
            assert_eq!(copy.sample(&mut a), d.sample(&mut b), "{site}");
        }
    }
}

/// The octave of a tree's root oscillator, read through the trace codec
/// (`#oct` holds `octave + 2`); `None` for a root with no octave.
fn root_octave(tree: &PatchTree) -> Option<i8> {
    tree.to_trace()
        .get_usize(&fugue::addr!("node", "oct"))
        .map(|i| i as i8 - 2)
}

/// A prior whose every draw is one leaf of source kind `src`: the root is
/// at the depth bound, and the source table is all on `src`.
fn only_source(src: usize) -> PatchGrammarPrior {
    let mut source_weights = [0.0; N_SOURCES];
    source_weights[src] = 1.0;
    PatchGrammarPrior {
        max_depth: 0,
        source_weights,
        ..PatchGrammarPrior::default()
    }
}

/// The share of each octave −2 … +2 among `n` root oscillators drawn by
/// `prior` from `seed`: by the program when `program`, else by the plain
/// RNG. `None` when the source has no octave.
fn octave_shares(
    prior: &PatchGrammarPrior,
    program: bool,
    seed: u64,
    n: usize,
) -> Option<[f64; 5]> {
    let mut rng = StdRng::seed_from_u64(seed);
    let mut counts = [0usize; 5];
    for _ in 0..n {
        let tree = if program {
            crate::tests::draw(prior, &mut rng).0
        } else {
            prior.sample_with_rng(&mut rng)
        };
        counts[(root_octave(&tree)? + 2) as usize] += 1;
    }
    Some(counts.map(|c| c as f64 / n as f64))
}

/// **Every oscillator scores its octave by [`OCTAVE_WEIGHTS`].** Each source
/// the codec writes an `#oct` for (every source kind, placed as a patch's
/// root, whose trace holds one) is set to each octave −2 … +2 and scored by
/// the program against its own trace: the log-probability at its `#oct` is
/// `ln` of that octave's weight, in every one of the program's five arms,
/// and finite at both edges, so a patch at ±2 stays inside the support.
#[test]
fn every_oscillator_scores_its_octave_by_the_weights() {
    use crate::edit::{set_param, ParamValue};
    use crate::mutate::{apply_struct_op, NodeKind, StructOp};
    use fugue::runtime::interpreters::ScoreGivenTrace;
    let prior = PatchGrammarPrior::default();
    let at = fugue::addr!("node", "oct");
    let base = crate::presets::presets()[0].1.clone();
    let mut scored_kinds = Vec::new();
    for kind in NodeKind::ALL.into_iter().filter(|k| k.is_source()) {
        let op = StructOp::Replace {
            key: "node".into(),
            kind,
        };
        let placed = apply_struct_op(&base, &op).expect("a source replaces the root");
        if root_octave(&placed).is_none() {
            continue;
        }
        scored_kinds.push(kind);
        for (i, w) in OCTAVE_WEIGHTS.iter().enumerate() {
            let octave = i as i8 - 2;
            let tree =
                set_param(&placed, "node#oct", ParamValue::Index(i)).expect("an octave knob");
            assert_eq!(root_octave(&tree), Some(octave));
            let (_, scored) = run(
                ScoreGivenTrace {
                    base: tree.to_trace(),
                    trace: Trace::default(),
                },
                prior.model(),
            );
            let lp = scored.choices.get(&at).map(|c| c.logp);
            assert!(
                lp.is_some_and(|lp| (lp - w.ln()).abs() < 1e-12),
                "{kind:?} at octave {octave:+}: #oct scores {lp:?}, its weight's log is {}",
                w.ln()
            );
            assert!(
                scored.log_prior.is_finite(),
                "{kind:?} at octave {octave:+}"
            );
        }
    }
    // The five oscillators, one per `#oct` arm of the program: a source
    // whose octave the codec stopped writing would drop out of this list,
    // and a new oscillator joins it here.
    assert_eq!(
        scored_kinds,
        [
            NodeKind::Vco,
            NodeKind::Supersaw,
            NodeKind::Wavetable,
            NodeKind::Pluck,
            NodeKind::Formant,
        ],
        "the sources whose octave was scored"
    );
}

/// **The two samplers map the unit interval onto octaves alike.** The
/// program's categorical and the plain RNG's [`draw_octave`] each read one
/// `f64`; at a thousand evenly spaced values of it (each at the middle of
/// its thousandth, so none sits on a boundary between octaves), they draw
/// the same octave, and each octave takes exactly its weight's share of
/// them: the weights are whole thousandths. So the RNG sampler draws
/// [`OCTAVE_WEIGHTS`] exactly, not near them, and draws what the program
/// draws from the same value.
#[test]
fn the_two_octave_draws_map_the_unit_interval_alike() {
    use fugue::Distribution;
    let steps = 1000;
    let mut counts = [0usize; 5];
    for k in 0..steps {
        let u = (k as f64 + 0.5) / steps as f64;
        let by_rng = draw_octave(&mut Fixed::at(u));
        let by_program = octave_cat().sample(&mut Fixed::at(u)) as i8 - 2;
        assert_eq!(by_rng, by_program, "at {u}");
        counts[(by_rng + 2) as usize] += 1;
    }
    let want = OCTAVE_WEIGHTS.map(|w| (w * steps as f64).round() as usize);
    assert_eq!(counts, want);
    // The edges of the interval: 0 draws the lowest octave, the largest
    // value below 1 the highest, in both.
    for (bits, octave) in [(0, -2), (u64::MAX, 2)] {
        assert_eq!(draw_octave(&mut Fixed(bits)), octave);
        assert_eq!(octave_cat().sample(&mut Fixed(bits)) as i8 - 2, octave);
    }
}

/// **Both samplers draw every oscillator's octave by [`OCTAVE_WEIGHTS`].**
/// For each source kind with an octave, alone in the table, 4,000 trees
/// from each sampler: every octave's share is within 0.04 of its weight.
/// A sampler arm that drew its octave any other way (uniformly, as all ten
/// did before #62, or shifted) misses by 0.2 or more.
///
/// The bound is a sweep's. Over 500 seeds, the largest of the 50 deviations
/// a seed tests was 0.0160 at the median, 0.0270 at the 99th percentile and
/// 0.0328 at most; 0.04 is 5.2 standard errors of the busiest share
/// (`√(0.4 · 0.6 / 4000)` ≈ 0.0077).
#[test]
fn both_samplers_draw_every_octave_by_its_weight() {
    let mut tested = Vec::new();
    for (src, label) in SOURCE_LABELS.into_iter().enumerate() {
        let prior = only_source(src);
        for program in [false, true] {
            let Some(shares) = octave_shares(&prior, program, 0x0C7A + src as u64, 4000) else {
                continue;
            };
            tested.push((label, program));
            for (i, (got, want)) in shares.iter().zip(OCTAVE_WEIGHTS).enumerate() {
                assert!(
                    (got - want).abs() < 0.04,
                    "{label} by the {}: octave {:+} drawn {got:.4} of the time, weight {want}",
                    if program { "program" } else { "RNG" },
                    i as i8 - 2
                );
            }
        }
    }
    // Both samplers' arm for each of the five oscillators: an arm whose
    // draws stopped carrying an octave would drop out of this list.
    let oscillators = ["vco", "supersaw", "wavetable", "pluck", "formant"];
    let every_arm: Vec<_> = oscillators
        .into_iter()
        .flat_map(|s| [(s, false), (s, true)])
        .collect();
    assert_eq!(tested, every_arm, "the sampler arms tested");
}

/// The shaped knobs' tables, and one unlike them: four bands of unequal
/// width and probability, none symmetric, so a band read from the wrong end
/// or by the wrong share shows.
const TABLES: [(&str, KnobBands); 4] = [
    ("DETUNE", DETUNE),
    ("PITCH_DEPTH", PITCH_DEPTH),
    ("AMP_ATTACK", AMP_ATTACK),
    (
        "a table of four",
        KnobBands(&[(0.1, 0.375), (0.3, 0.125), (0.9, 0.3), (1.0, 0.2)]),
    ),
];

/// **A shaped knob is drawn by the density it is scored by**, in both forms
/// of the draw: the plain RNG's and the program's return the same value for
/// the same `f64`. Over ten thousand evenly spaced values of it, the knob
/// rises, each step it takes times the density there is one ten-thousandth
/// (so the density is the draw's own, and a walk that scores what it draws is
/// right), each band takes its probability's share, and the ends of the
/// stream land on 0 and just below 1.
#[test]
fn a_shaped_knob_is_drawn_by_the_density_it_scores() {
    use fugue::Distribution;
    let n = 10_000;
    for (name, table) in TABLES {
        let xs: Vec<f64> = (0..n)
            .map(|k| {
                let u = (k as f64 + 0.5) / n as f64;
                let x = table.draw(&mut Fixed::at(u));
                assert_eq!(x, table.sample(&mut Fixed::at(u)), "{name} at {u}");
                x
            })
            .collect();
        let band = |x: f64| table.0.iter().position(|&(to, _)| x < to).unwrap();
        for w in xs.windows(2) {
            assert!(w[0] < w[1], "{name}: {} then {}", w[0], w[1]);
            if band(w[0]) == band(w[1]) {
                let mass = (w[1] - w[0]) * table.log_prob(&w[0]).exp();
                assert!(
                    (mass * n as f64 - 1.0).abs() < 1e-6,
                    "{name} at {}: a step of {} at density {}",
                    w[0],
                    w[1] - w[0],
                    table.log_prob(&w[0]).exp()
                );
            }
        }
        for (i, (_, share)) in table.0.iter().enumerate() {
            let got = xs.iter().filter(|&&x| band(x) == i).count() as f64 / n as f64;
            assert!((got - share).abs() < 1.5e-4, "{name}, band {i}: {got}");
        }
        assert_eq!(table.draw(&mut Fixed(0)), 0.0, "{name}");
        let top = table.draw(&mut Fixed(u64::MAX));
        assert!((1.0 - 1e-9..1.0).contains(&top), "{name}: {top}");
    }
}

/// **No value of a shaped knob is outside the prior's support**: each scores
/// a finite density from 0 to the last value below 1, at every band's edges
/// too, so a walk can start from a patch whose knob a hand put anywhere.
/// Off the knob's travel it scores `−∞`, as an even knob does, and it
/// declares the interval an even knob declares, from which the kernel takes
/// its reflected step.
#[test]
fn a_shaped_knob_keeps_all_of_its_travel_and_nothing_else() {
    use fugue::Distribution;
    for (name, table) in TABLES {
        let edges = table.0.iter().map(|&(to, _)| to);
        for x in edges
            .filter(|&to| to < 1.0)
            .flat_map(|to| [to - 1e-12, to])
            .chain([0.0, 0.5, crate::PARAM_MAX])
        {
            let lp = table.log_prob(&x);
            assert!(lp.is_finite(), "{name} at {x} scores {lp}");
        }
        for x in [-1e-12, 1.0, 1.5, f64::NAN, f64::INFINITY] {
            assert_eq!(
                table.log_prob(&x),
                f64::NEG_INFINITY,
                "{name} at {x}, which no knob holds"
            );
        }
        assert_eq!(table.support(), u01().support(), "{name}");
        assert_eq!(
            table.clone_box().log_prob(&0.03),
            table.log_prob(&0.03),
            "{name}"
        );
    }
}

/// The table a trace address is drawn by, given the kind of its module:
/// `None` for a knob drawn evenly.
fn table_of(kind: crate::mutate::NodeKind, addr: &str) -> Option<KnobBands> {
    use crate::mutate::NodeKind;
    match (kind, addr) {
        (_, "amp#attack") => Some(AMP_ATTACK),
        (NodeKind::Vco, "node#det") => Some(DETUNE),
        (NodeKind::Vco | NodeKind::Supersaw, "node#mdepth") => Some(PITCH_DEPTH),
        _ => None,
    }
}

/// **The program scores the shaped knobs by their tables, and every other
/// knob evenly.** Each module kind the grammar draws, placed as a patch's
/// root, has every continuous site of its own and the envelope's set to each
/// of five values and scored against its own trace. A VCO's detune, a VCO's
/// and a supersaw's pitch depth and the attack score by their tables; a
/// supersaw's detune (the spread of its saws, not an offset), a filter's
/// modulation depth and all the others score 0, the log-density of an even
/// draw, so nothing the shapes do not name has moved.
#[test]
fn the_program_scores_each_knob_by_its_own_draw() {
    use crate::mutate::{apply_struct_op, NodeKind, StructOp};
    use fugue::runtime::interpreters::ScoreGivenTrace;
    use fugue::{ChoiceValue, Distribution};
    let prior = PatchGrammarPrior::default();
    let base = crate::presets::presets()[0].1.clone();
    let mut shaped = std::collections::BTreeSet::new();
    let mut even = 0usize;
    for kind in NodeKind::ALL {
        let op = StructOp::Replace {
            key: "node".into(),
            kind,
        };
        let placed = apply_struct_op(&base, &op).expect("any kind replaces the root");
        for v in [0.0, 0.03, 0.45, 0.7, 0.97] {
            let mut at = placed.to_trace();
            for (addr, choice) in at.choices.iter_mut() {
                let own = addr.as_str().starts_with("node#") || addr.as_str().starts_with("amp#");
                if own && matches!(choice.value, ChoiceValue::F64(_)) {
                    choice.value = ChoiceValue::F64(v);
                }
            }
            let (_, scored) = run(
                ScoreGivenTrace {
                    base: at,
                    trace: Trace::default(),
                },
                prior.model(),
            );
            for (addr, choice) in &scored.choices {
                let addr = addr.as_str();
                let own = addr.starts_with("node#") || addr.starts_with("amp#");
                if !own || !matches!(choice.value, ChoiceValue::F64(_)) {
                    continue;
                }
                let want = match table_of(kind, addr) {
                    Some(table) => {
                        shaped.insert((format!("{kind:?}"), addr.to_string()));
                        table.log_prob(&v)
                    }
                    None => {
                        even += 1;
                        0.0
                    }
                };
                assert_eq!(choice.logp, want, "{kind:?} {addr} at {v}");
            }
        }
    }
    shaped.retain(|(_, addr)| addr != "amp#attack");
    let oscillators = [
        ("Supersaw", "node#mdepth"),
        ("Vco", "node#det"),
        ("Vco", "node#mdepth"),
    ];
    assert_eq!(
        shaped.into_iter().collect::<Vec<_>>(),
        oscillators.map(|(k, a)| (k.to_string(), a.to_string())),
        "the module knobs scored by a table"
    );
    assert!(even > 300, "only {even} even knobs were scored");
}
