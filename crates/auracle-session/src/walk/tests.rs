use super::*;
use crate::testkit::*;
use crate::*;
use auracle_grammar::term::{AmpEnv, AudioNode, FilterKind, InputChannel, ModNode, Waveform};
use auracle_grammar::PatchGrammarPrior;
use auracle_grammar::{Uid, INPUT_GAIN_UNITY};
use fugue_evo::genome::trace_genome::TraceGenome;
use rand::rngs::StdRng;
use rand::SeedableRng;

/// A fitness that renders nothing: the walk's target is the grammar prior
/// itself, which is the walk with the most freedom to move anything.
#[derive(Clone)]
struct Flat;
impl fugue_evo::fitness::traits::Fitness for Flat {
    type Genome = PatchTree;
    type Value = f64;
    fn evaluate(&self, _: &PatchTree) -> f64 {
        0.0
    }
}

fn reads(tree: &PatchTree, key: &str) -> Option<usize> {
    tree.to_trace().get_usize(&fugue::addr!(key, "input"))
}

/// **A listening seed walks under the shipped prior, and walks never
/// change an input.** AUDIO IN is a player kind: the shipped prior never
/// draws one and scores a player's finite, so a seed whose AUDIO IN reads
/// slot 4 starts a walk (it used to be refused as outside the support),
/// and walked on the bare prior (where nothing about the sound holds a
/// site in place) every walk comes back with the node where it was and
/// still reading slot 4, while the rest of the patch moves.
///
/// Without the lock this fails at once: the kernel resamples `#input`
/// from `PlayerInput`, which proposes slot 0, and on a flat target that
/// proposal is always accepted.
#[test]
fn walks_never_change_an_input() {
    let seed = PatchTree {
        amp: AmpEnv {
            attack: 0.1,
            decay: 0.4,
            sustain: 0.7,
            release: 0.3,
        },
        root: AudioNode::Mix {
            uid: Uid::NEW,
            balance: 0.5,
            a: Box::new(AudioNode::Vco {
                uid: Uid::NEW,
                wave: Waveform::Saw,
                octave: 0,
                detune: 0.5,
                mod_depth: 0.0,
                modulation: ModNode::None,
            }),
            b: Box::new(AudioNode::Filter {
                uid: Uid::NEW,
                kind: FilterKind::SvfLp,
                cutoff: 0.5,
                resonance: 0.2,
                mod_depth: 0.0,
                input: Box::new(AudioNode::AudioIn {
                    uid: Uid::NEW,
                    input: 4,
                    gain: INPUT_GAIN_UNITY,
                    channel: InputChannel::Left,
                }),
                modulation: ModNode::None,
            }),
        },
    };
    assert_eq!(seed.input_sites(), ["node/1/0#input"]);
    // The shipped prior, which never draws AUDIO IN and scores it finite.
    let prior = PatchGrammarPrior::default();
    let mut moved = 0;
    for w in 0..24u64 {
        let mut rng = StdRng::seed_from_u64(0xA0D1_0000 + w);
        let end = walk_on(
            prior.clone(),
            1.0,
            RefineKeep::Last,
            Flat,
            &mut rng,
            &seed,
            &Locks::default(),
            120,
        );
        let Ok(child) = end else { continue };
        moved += 1;
        assert_eq!(
            reads(&child, "node/1/0"),
            Some(4),
            "walk {w} changed or removed the input: {}",
            child.to_sexpr()
        );
    }
    assert!(
        moved >= 20,
        "only {moved} of 24 walks moved, so this proved little"
    );
}

/// A seed holding both player kinds: a TRACK playing a saw from input 3
/// beside a filter over a CAPTURE with a take.
fn player_seed() -> PatchTree {
    use auracle_grammar::term::{CaptureMode, PitchBand};
    use auracle_grammar::{Take, TRACK_SENSITIVITY_DEFAULT};
    let take: Vec<f32> = (0..2_000).map(|i| (i as f32 * 0.05).sin() * 0.4).collect();
    PatchTree {
        amp: AmpEnv {
            attack: 0.1,
            decay: 0.4,
            sustain: 0.7,
            release: 0.3,
        },
        root: AudioNode::Mix {
            uid: Uid::NEW,
            balance: 0.5,
            a: Box::new(AudioNode::Track {
                uid: Uid::NEW,
                band: PitchBand::Mid,
                sensitivity: TRACK_SENSITIVITY_DEFAULT,
                dynamics: 0.5,
                input: Box::new(AudioNode::Vco {
                    uid: Uid::NEW,
                    wave: Waveform::Saw,
                    octave: 0,
                    detune: 0.5,
                    mod_depth: 0.0,
                    modulation: ModNode::None,
                }),
                listen: Box::new(AudioNode::AudioIn {
                    uid: Uid::NEW,
                    input: 3,
                    gain: INPUT_GAIN_UNITY,
                    channel: InputChannel::Both,
                }),
            }),
            b: Box::new(AudioNode::Filter {
                uid: Uid::NEW,
                kind: FilterKind::SvfLp,
                cutoff: 0.5,
                resonance: 0.2,
                mod_depth: 0.0,
                input: Box::new(AudioNode::Capture {
                    uid: Uid::NEW,
                    play: CaptureMode::Once,
                    input: Box::new(AudioNode::AudioIn {
                        uid: Uid::NEW,
                        input: 0,
                        gain: INPUT_GAIN_UNITY,
                        channel: InputChannel::Left,
                    }),
                    take: Take::from_samples(&take, 44_100.0).unwrap(),
                }),
                modulation: ModNode::None,
            }),
        },
    }
}

/// The take of the CAPTURE at `node/1/0`, whatever the walk made of the
/// modules above it.
fn take_at(tree: &PatchTree) -> Option<auracle_grammar::Take> {
    let mut n = &tree.root;
    for i in [1, 0] {
        n = *n.children().get(i)?;
    }
    match n {
        AudioNode::Capture { take, .. } => Some(take.clone()),
        _ => None,
    }
}

/// A fitness that counts the terms it was asked about that hold the
/// seed's CAPTURE with its take missing. (The kernel also scores
/// proposals that remove the capture, which the hold then rejects; those
/// have no take to carry and are not counted.)
#[derive(Clone)]
struct CountsDeaf(Arc<std::sync::atomic::AtomicUsize>);
impl fugue_evo::fitness::traits::Fitness for CountsDeaf {
    type Genome = PatchTree;
    type Value = f64;
    fn evaluate(&self, g: &PatchTree) -> f64 {
        if take_at(g).is_some_and(|t| t.is_empty()) {
            self.0.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
        }
        0.0
    }
}

/// **Walks hold TRACK and CAPTURE, and never touch a take.** On the bare
/// prior, where nothing about the sound holds a site, every child keeps
/// the TRACK and the CAPTURE where they were, the input the TRACK
/// follows, and the take bit for bit, while the rest of the patch moves.
/// The fitness is never asked about a term without its take.
///
/// Without the `#op` hold this fails at once: the kernel regrows either
/// node away and the prior can never draw it back.
#[test]
fn walks_hold_track_and_capture_and_their_take() {
    let seed = player_seed();
    assert_eq!(
        seed.player_sites(),
        [
            "node/0#op",
            "node/0/1#input",
            "node/1/0#op",
            "node/1/0/0#input"
        ]
    );
    let op = |t: &PatchTree, key: &str| t.to_trace().get_usize(&fugue::addr!(key, "op"));
    let take = take_at(&seed).unwrap();
    let deaf = Arc::new(std::sync::atomic::AtomicUsize::new(0));
    let mut moved = 0;
    for w in 0..24u64 {
        let mut rng = StdRng::seed_from_u64(0x7AC0_0000 + w);
        let end = walk_on(
            // The shipped prior: the seed's AUDIO INs are player kinds.
            PatchGrammarPrior::default(),
            1.0,
            RefineKeep::Last,
            CountsDeaf(Arc::clone(&deaf)),
            &mut rng,
            &seed,
            &Locks::default(),
            120,
        );
        let Ok(child) = end else { continue };
        moved += 1;
        assert_eq!(op(&child, "node/0"), Some(auracle_grammar::prior::OP_TRACK));
        assert_eq!(
            op(&child, "node/1/0"),
            Some(auracle_grammar::prior::OP_CAPTURE)
        );
        assert_eq!(reads(&child, "node/0/1"), Some(3), "{}", child.to_sexpr());
        assert_eq!(
            take_at(&child).as_ref(),
            Some(&take),
            "walk {w} lost the take"
        );
    }
    assert!(moved >= 20, "only {moved} of 24 walks moved");
    assert_eq!(
        deaf.load(std::sync::atomic::Ordering::Relaxed),
        0,
        "the fitness heard a capture without its take"
    );
}

/// **A walk bred toward a sound hears the takes too.** `walk_on` wraps
/// whatever fitness it is given in `WithTakes`, so a tilted walk is
/// `WithTakes(TowardFitness(taste))`: the tilt measures the same term the
/// taste scores, with the seed's take carried back, never the deaf one
/// the decoder hands out. Every child keeps its take, and the fitness
/// under the tilt is never asked about a capture without one.
#[test]
fn a_tilted_walk_carries_and_hears_the_takes() {
    let seed = player_seed();
    let take = take_at(&seed).unwrap();
    let deaf = Arc::new(std::sync::atomic::AtomicUsize::new(0));
    let phrase = auracle_features::PhraseSpec::default();
    let memo = RenderMemo::default();
    let d = auracle_features::Features::phi_names().len();
    let tilted = crate::own::TowardFitness {
        inner: CountsDeaf(Arc::clone(&deaf)),
        toward: crate::own::Toward {
            observed: vec![0, 3],
            target: vec![0.3, -0.2],
            gamma: crate::own::OWN_GAMMA,
        },
        standardizer: Arc::new(auracle_taste::Standardizer {
            mean: vec![0.0; d],
            std: vec![1.0; d],
        }),
        phrase,
        memo,
    };
    let ends: Vec<_> = std::thread::scope(|s| {
        let hs: Vec<_> = (0..3u64)
            .map(|w| {
                let (seed, tilted) = (&seed, tilted.clone());
                s.spawn(move || {
                    let mut rng = StdRng::seed_from_u64(0x70A2_0000 + w);
                    walk_on(
                        PatchGrammarPrior::default(),
                        1.0,
                        RefineKeep::Last,
                        tilted,
                        &mut rng,
                        seed,
                        &Locks::default(),
                        20,
                    )
                })
            })
            .collect();
        hs.into_iter().map(|h| h.join().unwrap()).collect()
    });
    let mut moved = 0;
    for end in ends {
        let Ok(child) = end else { continue };
        moved += 1;
        assert_eq!(
            take_at(&child).as_ref(),
            Some(&take),
            "a tilted walk lost the take"
        );
    }
    assert!(moved >= 1, "no tilted walk moved, so this proved little");
    assert_eq!(
        deaf.load(std::sync::atomic::Ordering::Relaxed),
        0,
        "the tilted fitness heard a capture without its take"
    );
}

/// A walk that comes back to where it began is no move, even though every
/// term it accepted came back from the decoder without the take: the take is
/// carried back before the fixed-point test. One selector is left free, so a
/// walk's end is the seed's own value about one time in three.
#[test]
fn a_walk_that_ends_where_it_began_is_no_move_with_a_take() {
    let seed = player_seed();
    let sites = seed.to_trace().choices;
    let all_but_the_band: Vec<String> = sites
        .keys()
        .map(|a| a.to_string())
        .filter(|a| a != "node/0#band")
        .collect();
    assert_eq!(all_but_the_band.len() + 1, sites.len());
    let locks = Locks::of(&seed, &all_but_the_band, &[]);
    let (mut back, mut away) = (0, 0);
    for w in 0..16u64 {
        // The shipped prior: the seed's AUDIO INs are player kinds.
        let mut run = WalkRun::begin(
            PatchGrammarPrior::default(),
            1.0,
            RefineKeep::Last,
            Flat,
            &seed,
            &locks,
            6,
        )
        .expect("the seed is in the grammar");
        let mut rng = StdRng::seed_from_u64(0x0F1E + w);
        let mut accepted = false;
        while run.left() > 0 {
            run.step(&mut rng);
            accepted |= !run.current.has_takes();
        }
        let band = |t: &PatchTree| t.to_trace().get_usize(&fugue::addr!("node/0", "band"));
        let home = band(&run.current) == band(&seed);
        match run.finish() {
            Err(why) => {
                assert_eq!(why, RefineOutcome::NoMove);
                assert!(home, "walk {w} moved and says it did not");
                back += usize::from(accepted);
            }
            Ok(child) => {
                assert!(!home, "walk {w} ended where it began: {}", child.to_sexpr());
                away += 1;
            }
        }
    }
    assert!(back > 0 && away > 0, "{back} came back, {away} went away");
}

/// A walk is a pure function of its context and job: the same job on a
/// cold memo, on a warm one, and after its context and job have been
/// through JSON (the farm's wire) gives the same result, byte for byte.
#[test]
fn a_walk_is_a_function_of_its_job() {
    let mut engine = taught(0xA1C);
    let (ctx, jobs) = engine
        .refine_jobs(&mut StdRng::seed_from_u64(3))
        .expect("taught");
    let text = |r: &WalkResult| serde_json::to_string(r).unwrap();
    let wire_ctx: WalkContext =
        serde_json::from_str(&serde_json::to_string(&ctx).unwrap()).unwrap();
    let mut moved = 0;
    for job in jobs.iter().take(3) {
        let cold = run_walk(&ctx, job, &auracle_features::RenderMemo::default());
        let warm = run_walk(&ctx, job, engine.memo());
        let wire_job: walk::WalkJob =
            serde_json::from_str(&serde_json::to_string(job).unwrap()).unwrap();
        assert_eq!(&wire_job, job);
        let wired = run_walk(
            &wire_ctx,
            &wire_job,
            &auracle_features::RenderMemo::default(),
        );
        assert_eq!(
            text(&cold),
            text(&warm),
            "job {}: the memo moved a walk",
            job.index
        );
        assert_eq!(
            text(&cold),
            text(&wired),
            "job {}: the wire moved a walk",
            job.index
        );
        if let Some(child) = &cold.child {
            moved += 1;
            let cached = cold.cached.as_ref().expect("a child carries its features");
            assert_eq!(cached.key, auracle_features::render_key(child, &ctx.phrase));
        }
    }
    assert!(moved > 0, "no walk moved, so no child was compared");
}

/// **Under `RefineKeep::Best` a walk returns the best state it stood on.**
/// The archive is scored on the walk's own target (`log π_β`), seed
/// included: stepped by hand, the state with the highest weight the walk
/// occupied is what it returns, or `NoMove` when none beat the seed. A walk
/// with no steps left takes no more.
#[test]
fn under_keep_best_a_walk_returns_the_best_state_it_stood_on() {
    let seed = auracle_grammar::presets().remove(1).1;
    let mut improved = 0;
    for k in 0..4u64 {
        let mut run = WalkRun::begin(
            PatchGrammarPrior::default(),
            1.0,
            RefineKeep::Best,
            Flat,
            &seed,
            &Locks::default(),
            12,
        )
        .expect("a preset is in the prior's support");
        let mut rng = StdRng::seed_from_u64(k);
        let (mut best_w, mut best) = (run.trace.total_log_weight(), None);
        while run.left() > 0 {
            run.step(&mut rng);
            let w = run.trace.total_log_weight();
            if w > best_w {
                (best_w, best) = (w, Some(run.current.clone()));
            }
        }
        let (at_end, mut untouched) = (run.current.clone(), rng.clone());
        run.step(&mut rng);
        assert_eq!(run.current, at_end, "a walk with no steps left moved");
        assert_eq!(rng.gen::<u64>(), untouched.gen::<u64>(), "it drew");
        match (run.finish(), best) {
            (Ok(child), Some(want)) => {
                assert_eq!(child, want, "seed {k}");
                improved += 1;
            }
            (Err(RefineOutcome::NoMove), None) => {}
            (got, want) => panic!("seed {k}: returned {got:?}, the best was {want:?}"),
        }
    }
    assert!(
        improved > 0,
        "no walk beat its seed: the archive was never compared"
    );
}

/// A walk's result reads as its child, or as the reason it has none
/// (`NoMove` when it gives none).
#[test]
fn a_walk_result_reads_as_its_child_or_its_reason() {
    let tree = auracle_grammar::presets().remove(0).1;
    let result = |child: Option<PatchTree>, reason| WalkResult {
        generation: 1,
        index: 0,
        parent_id: 7,
        child,
        reason,
        cached: None,
    };
    assert_eq!(result(Some(tree.clone()), None).walk(), Ok(&tree));
    let stale = result(None, Some(RefineOutcome::Stale));
    assert_eq!(stale.walk(), Err(RefineOutcome::Stale));
    assert_eq!(result(None, None).walk(), Err(RefineOutcome::NoMove));
}

/// A walk cannot start from a patch the grammar's prior gives no mass (a
/// filter stack past the depth ceiling, as an older build could save): it
/// says so as `OutsideSupport` rather than as a walk that did not move.
#[test]
fn a_walk_cannot_start_outside_the_priors_support() {
    let mut deep = auracle_grammar::presets().remove(0).1;
    while deep.root.depth() < auracle_grammar::mutate::MAX_DEPTH + 2 {
        deep.root = AudioNode::Filter {
            uid: Uid::NEW,
            kind: FilterKind::SvfLp,
            cutoff: 0.6,
            resonance: 0.2,
            mod_depth: 0.0,
            input: Box::new(deep.root),
            modulation: ModNode::None,
        };
    }
    let begun = WalkRun::begin(
        PatchGrammarPrior::default(),
        1.0,
        RefineKeep::Last,
        Flat,
        &deep,
        &Locks::default(),
        4,
    );
    assert_eq!(begun.err(), Some(RefineOutcome::OutsideSupport));
}

/// **A patch at either edge of the octave range is still bred.** The
/// grammar draws octaves −2 and +2 rarely (`OCTAVE_WEIGHTS`, #62), but not
/// never: every shipped preset with an oscillator at an edge, and there are
/// some at each, starts a walk under the shipped prior rather than being
/// refused as outside its support, as it would be at weight zero.
#[test]
fn a_walk_starts_from_a_preset_at_either_edge_octave() {
    let octaves = |tree: &PatchTree| -> Vec<i8> {
        tree.to_trace()
            .choices
            .iter()
            .filter(|(a, _)| a.as_str().ends_with("#oct"))
            .filter_map(|(_, c)| c.value.as_usize())
            .map(|i| i as i8 - 2)
            .collect()
    };
    let mut edges = HashSet::new();
    for (name, tree) in auracle_grammar::presets() {
        let at_edge: Vec<i8> = octaves(&tree)
            .into_iter()
            .filter(|o| o.abs() == 2)
            .collect();
        if at_edge.is_empty() {
            continue;
        }
        edges.extend(at_edge);
        let begun = WalkRun::begin(
            PatchGrammarPrior::default(),
            1.0,
            RefineKeep::Last,
            Flat,
            &tree,
            &Locks::default(),
            4,
        );
        assert!(begun.is_ok(), "{name}: {:?}", begun.err());
    }
    assert_eq!(
        edges,
        HashSet::from([-2, 2]),
        "the presets no longer hold both edge octaves, so this tests less than it says"
    );
}

/// **A slow, detuned or bent sound is still bred, and so is every preset.**
/// The grammar draws a long attack, a wide detune and a deep pitch modulation
/// rarely (`KnobBands`, #637), but not never: a walk starts from each preset
/// as it is, and with the envelope's attack and every oscillator's detune and
/// pitch depth turned to either end of the knob, rather than being refused as
/// outside the prior's support, as it would be at density zero.
#[test]
fn a_walk_starts_from_every_preset_and_from_its_shaped_knobs_ends() {
    let shaped =
        |addr: &str| addr == "amp#attack" || addr.ends_with("#det") || addr.ends_with("#mdepth");
    let mut turned = 0usize;
    for (name, tree) in auracle_grammar::presets() {
        let mut starts = vec![(name.to_string(), tree.clone())];
        for end in [0.0, auracle_grammar::PARAM_MAX] {
            let mut t = tree.clone();
            for addr in tree.to_trace().choices.keys() {
                if shaped(addr.as_str()) {
                    let to = auracle_grammar::ParamValue::Continuous(end);
                    t = auracle_grammar::set_param(&t, addr.as_str(), to).unwrap();
                    turned += 1;
                }
            }
            starts.push((format!("{name}, its shaped knobs at {end}"), t));
        }
        for (what, start) in starts {
            let begun = WalkRun::begin(
                PatchGrammarPrior::default(),
                1.0,
                RefineKeep::Last,
                Flat,
                &start,
                &Locks::default(),
                4,
            );
            assert!(begun.is_ok(), "{what}: {:?}", begun.err());
        }
    }
    assert!(turned > 200, "only {turned} knobs were turned");
}

/// A fitness that counts how often the model asks it for a score.
#[derive(Clone)]
struct Counting(std::sync::Arc<std::sync::atomic::AtomicUsize>);
impl fugue_evo::fitness::traits::Fitness for Counting {
    type Genome = PatchTree;
    type Value = f64;
    fn evaluate(&self, _: &PatchTree) -> f64 {
        self.0.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
        0.0
    }
}

/// **A walk step runs the model once.** The state a step starts from is
/// carried scored (from `init_from`, or the step that accepted it), so the
/// only execution is the proposal's: one score of the fitness per step,
/// accepted or refused, and a refusal leaves the state exactly where it was.
#[test]
fn a_walk_step_runs_the_model_once() {
    use std::sync::atomic::{AtomicUsize, Ordering::Relaxed};
    let calls = std::sync::Arc::new(AtomicUsize::new(0));
    let seed = auracle_grammar::presets().remove(1).1;
    let mut run = WalkRun::begin(
        PatchGrammarPrior::default(),
        2.0,
        RefineKeep::Last,
        Counting(calls.clone()),
        &seed,
        &Locks::default(),
        60,
    )
    .expect("a preset is in the prior's support");
    let mut rng = StdRng::seed_from_u64(5);
    let (mut moved, mut refused) = (0, 0);
    for k in 1..=60 {
        calls.store(0, Relaxed);
        let (was, was_w) = (run.current.clone(), run.trace.total_log_weight());
        run.step(&mut rng);
        assert_eq!(
            calls.load(Relaxed),
            1,
            "step {k} ran the model more than once"
        );
        if run.current == was {
            assert_eq!(
                run.trace.total_log_weight(),
                was_w,
                "a refusal moved the state"
            );
            refused += 1;
        } else {
            moved += 1;
        }
    }
    assert!(moved > 0 && refused > 0, "moved {moved}, refused {refused}");
}

/// Every knob of `tree`'s rack: what LOCK KNOBS locks.
fn every_knob(tree: &PatchTree) -> Vec<String> {
    let rack = auracle_grammar::describe(tree);
    let knobs = rack.modules.iter().flat_map(|m| &m.knobs);
    knobs.map(|k| k.addr.clone()).collect()
}

/// Every structural address of `tree`'s rack: what LOCK WIRING locks.
fn every_wire(tree: &PatchTree) -> Vec<String> {
    let rack = auracle_grammar::describe(tree);
    let wires = rack.modules.iter().flat_map(|m| &m.structural_addrs);
    wires.cloned().collect()
}

fn preset(name: &str) -> PatchTree {
    let bank = auracle_grammar::preset_bank();
    let at = bank.iter().position(|p| p.name == name);
    bank[at.expect("the preset ships")].tree.clone()
}

/// A walk of `steps` from `seed` on the bare grammar, under `locks`.
fn bare_walk(seed: &PatchTree, locks: &Locks, steps: usize) -> WalkRun<Flat> {
    WalkRun::begin(
        PatchGrammarPrior::default(),
        1.0,
        RefineKeep::Last,
        Flat,
        seed,
        locks,
        steps,
    )
    .expect("a preset is in the grammar")
}

/// The sites of `tree` that have `seed`'s knobs at another value, leaving out
/// the depth of a slot `seed` leaves empty and `tree` does not.
fn knobs_moved(seed: &PatchTree, tree: &PatchTree) -> Vec<String> {
    let (was, now) = (seed.to_trace(), tree.to_trace());
    every_knob(seed)
        .into_iter()
        .filter(|k| !is_empty_slot(&was, k) || is_empty_slot(&now, k))
        .filter(|k| {
            let k = Address::new(k.clone());
            now.choices
                .get(&k)
                .is_some_and(|c| c.value != was.choices[&k].value)
        })
        .collect()
}

/// **A kept knob keeps its value through its module's going and coming
/// back.** Walked on the bare grammar with every knob kept, a preset's modules
/// are swapped and removed, their knobs go and some return, and wherever one
/// stands it has the seed's value. What the walk hands back has every knob
/// where it was, the depths of the slots still empty with them; only a slot
/// it filled has a depth of its own.
#[test]
fn kept_knobs_let_their_modules_go_and_come_back_as_they_were() {
    let (mut went, mut back, mut filled) = (0, 0, 0);
    for (w, name) in ["Glass Pad", "Acid Line", "Glass Pad"].iter().enumerate() {
        let seed = preset(name);
        let was = seed.to_trace();
        let locks = Locks::of(&seed, &[], &every_knob(&seed));
        let mut run = bare_walk(&seed, &locks, 600);
        let mut rng = StdRng::seed_from_u64(0x6E9 + w as u64);
        let mut gone: HashSet<&Address> = HashSet::new();
        while run.left() > 0 {
            run.step(&mut rng);
            let now = run.current.to_trace().choices;
            for (a, v) in &locks.keep {
                match now.get(a) {
                    Some(c) => {
                        assert_eq!(c.value, *v, "{name}: {a} moved");
                        back += usize::from(gone.remove(a));
                    }
                    None => went += usize::from(gone.insert(a)),
                }
            }
        }
        let child = run.finish().expect("600 steps go somewhere");
        assert_eq!(knobs_moved(&seed, &child), [""; 0], "{name}");
        let now = child.to_trace();
        filled += every_knob(&seed)
            .iter()
            .filter(|k| is_empty_slot(&was, k) && !is_empty_slot(&now, k))
            .count();
    }
    assert!(went > 50 && back > 10, "{went} went and {back} came back");
    assert!(filled > 0, "no slot was filled");
}

/// **A locked knob stays, and its module with it.** The same knob, locked and
/// kept: over the same walk the locked one never goes, and the kept one does.
#[test]
fn a_locked_knob_stays_where_a_kept_one_may_go() {
    let seed = preset("Glass Pad");
    let cut = every_knob(&seed)
        .into_iter()
        .find(|k| k.starts_with("node") && k.ends_with("#cut"))
        .expect("Glass Pad has a filter");
    let at = Address::new(cut.clone());
    let was = seed.to_trace().choices[&at].value.clone();
    let on = std::slice::from_ref(&cut);
    let stands = |locks: Locks| {
        let mut run = bare_walk(&seed, &locks, 400);
        let mut rng = StdRng::seed_from_u64(0x57A7);
        let mut seen = [0, 0];
        while run.left() > 0 {
            run.step(&mut rng);
            match run.current.to_trace().choices.get(&at) {
                Some(c) => {
                    assert_eq!(c.value, was, "the cutoff moved");
                    seen[0] += 1;
                }
                None => seen[1] += 1,
            }
        }
        assert_ne!(run.current, seed, "the walk went nowhere");
        seen
    };
    assert_eq!(stands(Locks::of(&seed, on, &[])), [400, 0]);
    let kept = stands(Locks::of(&seed, &[], on));
    assert!(kept.iter().all(|n| *n > 0), "{kept:?}");
    // Named in both, the stronger promise holds.
    assert_eq!(stands(Locks::of(&seed, on, on)), [400, 0]);
}

/// Which knobs LOCK KNOBS lets a walk move: the depths of the slots a sound
/// leaves empty, and none once its wiring is locked too, when no slot can be
/// filled. An address the sound does not have holds nothing.
#[test]
fn an_empty_slots_depth_is_let_go_only_while_the_slot_can_be_filled() {
    let mut seen = [0, 0];
    for p in auracle_grammar::preset_bank() {
        let trace = p.tree.to_trace();
        let knobs = every_knob(&p.tree);
        let locks = Locks::of(&p.tree, &[], &knobs);
        let loose: Vec<&String> = locks.loose.iter().map(|(a, _)| a).collect();
        for a in &knobs {
            let Some(node) = a.strip_suffix("#mdepth") else {
                assert!(!loose.contains(&a), "{}: {a}", p.name);
                continue;
            };
            let filled = trace.get_usize(&Address::new(format!("{node}/m#mod"))) != Some(0);
            assert_eq!(loose.contains(&a), !filled, "{}: {a}", p.name);
            seen[usize::from(filled)] += 1;
        }
        assert_eq!(locks.keep.len() + loose.len(), knobs.len(), "{}", p.name);
        let wired = Locks::of(&p.tree, &every_wire(&p.tree), &knobs);
        assert_eq!((wired.keep.len(), wired.loose.len()), (knobs.len(), 0));
    }
    assert!(seen.iter().all(|n| *n > 10), "{seen:?}");
    let none = Locks::of(&preset("Glass Pad"), &[], &["node/9#cut".into()]);
    assert!(none.keep.is_empty() && none.loose.is_empty());
}

/// ⚡ from Glass Pad on a taught session, three walks of twenty steps under
/// two lists of locks.
struct FromGlassPad {
    engine: crate::Engine,
    ctx: WalkContext,
    seed: PatchTree,
}

impl FromGlassPad {
    fn new() -> Self {
        let engine = taught(0x5EA1);
        let ctx = engine.walk_context().expect("taught");
        let seed = preset("Glass Pad");
        Self { engine, ctx, seed }
    }
    fn heard(&self, t: &PatchTree) -> auracle_features::AudioFeatures {
        let (c, _) = featurize_memo(t, &self.ctx.phrase, self.engine.memo(), false).unwrap();
        c.features.audio
    }
    fn jobs(&self, locked: &[String], kept: &[String]) -> Vec<WalkJob> {
        (0..3)
            .map(|i| WalkJob {
                generation: 0,
                index: i,
                parent_id: 0,
                seed: self.seed.clone(),
                locked: locked.to_vec(),
                kept: kept.to_vec(),
                steps: 20,
                rng_seed: walk_seed(0x668, i as u64),
            })
            .collect()
    }
    fn walks(&self, locked: &[String], kept: &[String]) -> Vec<WalkResult> {
        self.jobs(locked, kept)
            .iter()
            .map(|job| run_walk(&self.ctx, job, self.engine.memo()))
            .collect()
    }
}

/// **With every knob kept, ⚡ breeds sounds you can hear (#668)**, on the
/// budget of a walk with no locks, and every knob still there is where it was.
#[test]
fn keeping_every_knob_breeds_another_sound() {
    let from = FromGlassPad::new();
    let (seed, was) = (&from.seed, from.heard(&from.seed));
    for (i, r) in from.walks(&[], &every_knob(seed)).iter().enumerate() {
        let child = r.child.as_ref().expect("a walk returned nothing");
        assert_ne!(from.heard(child), was, "walk {i}: the seed's own audio");
        assert_eq!(knobs_moved(seed, child), [""; 0], "walk {i}");
        // Its features came with it, whatever the walk put back.
        let key = auracle_features::render_key(child, &from.ctx.phrase);
        assert_eq!(r.cached.as_ref().map(|c| &c.key), Some(&key));
    }

    // Every site kept but the slots': all a walk can do is plug a modulator
    // in, and it can turn the depth of the slot it filled, so it is heard.
    let sites = seed.to_trace();
    let addresses = sites.choices.keys().map(|a| a.to_string());
    let all_but_the_slots: Vec<String> = addresses.filter(|a| !a.contains("/m#")).collect();
    let mut depths = vec![];
    for r in from.walks(&[], &all_but_the_slots) {
        let t = r.child.expect("a walk returned nothing").to_trace();
        for k in every_knob(seed).iter().filter(|k| is_empty_slot(&sites, k)) {
            if !is_empty_slot(&t, k) {
                depths.push(t.get_f64(&Address::new(k.clone())).unwrap());
            }
        }
    }
    assert!(
        depths.iter().any(|d| *d > 0.0),
        "filled in silence: {depths:?}"
    );
}

/// **⚡ never hands back the sound it was pressed on.** With every knob
/// locked by hand every module stays, and what is left to a walk is mostly
/// modulators in slots whose depth is locked at 0: another patch, and the
/// seed's own audio (#668). Such a walk says it did not move.
#[test]
fn a_walk_that_ends_on_its_seeds_own_sound_did_not_move() {
    let from = FromGlassPad::new();
    let was = from.heard(&from.seed);
    let locked = every_knob(&from.seed);
    let mut deaf = 0;
    for job in from.jobs(&locked, &[]) {
        let end = walk_on(
            from.ctx.prior.clone(),
            from.ctx.beta,
            from.ctx.refine_keep,
            SurrogateFitness {
                posterior: Arc::clone(&from.ctx.posterior),
                standardizer: Arc::clone(&from.ctx.standardizer),
                phrase: from.ctx.phrase.clone(),
                memo: from.engine.memo().clone(),
            },
            &mut StdRng::seed_from_u64(job.rng_seed),
            &job.seed,
            &Locks::of(&job.seed, &job.locked, &job.kept),
            job.steps,
        );
        let told = run_walk(&from.ctx, &job, from.engine.memo());
        match end {
            Ok(t) if from.heard(&t) == was => {
                assert_ne!(t, from.seed);
                assert_eq!(told.reason, Some(RefineOutcome::NoMove));
                assert!(told.child.is_none() && told.cached.is_none());
                deaf += 1;
            }
            end => assert_eq!(told.walk(), end.as_ref().map_err(|why| *why)),
        }
    }
    assert!(deaf > 0, "no walk ended on the seed's own sound");
}

/// LOCK KNOBS and LOCK WIRING together hold everything: a walk has nothing to
/// move, says so, and renders nothing.
#[test]
fn with_the_knobs_kept_and_the_wiring_locked_nothing_moves() {
    let from = FromGlassPad::new();
    from.heard(&from.seed);
    let rendered = from.engine.memo().stats().misses;
    for r in from.walks(&every_wire(&from.seed), &every_knob(&from.seed)) {
        assert_eq!(r.reason, Some(RefineOutcome::NoMove));
    }
    assert_eq!(from.engine.memo().stats().misses, rendered);
}
