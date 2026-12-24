use super::*;
use crate::testkit::*;
use crate::*;
use auracle_grammar::term::{AmpEnv, AudioNode, FilterKind, InputChannel, ModNode, Waveform};
use auracle_grammar::PatchGrammarPrior;
use auracle_grammar::{Uid, INPUT_GAIN_UNITY};
use fugue_evo::genome::trace_genome::TraceGenome;
use rand::rngs::StdRng;
use rand::SeedableRng;
use std::collections::HashMap;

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
    let locks = Locks::of(&seed, &all_but_the_band);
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

/// Every knob of `tree`'s rack, as a hand locks them one dot at a time.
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

/// A walk of `steps` from `seed` on the bare grammar, with `locked` locked.
fn bare_walk(seed: &PatchTree, locked: &[String], steps: usize) -> WalkRun<Flat> {
    WalkRun::begin(
        PatchGrammarPrior::default(),
        1.0,
        RefineKeep::Last,
        Flat,
        seed,
        &Locks::of(seed, locked),
        steps,
    )
    .expect("the seed is in the grammar")
}

/// The addresses of `locked` that `tree` does not have at `seed`'s value.
fn broken(seed: &PatchTree, tree: &PatchTree, locked: &[String]) -> Vec<String> {
    let (was, now) = (seed.to_trace().choices, tree.to_trace().choices);
    let value = |of: &std::collections::BTreeMap<Address, fugue::Choice>, a: &String| {
        of.get(&Address::new(a.clone())).map(|c| c.value.clone())
    };
    let gone = |a: &&String| value(&was, a).is_none() || value(&now, a) != value(&was, a);
    locked.iter().filter(gone).cloned().collect()
}

/// The modules of `tree`'s rack, by place.
fn modules(tree: &PatchTree) -> HashMap<String, String> {
    let rack = auracle_grammar::describe(tree).modules.into_iter();
    rack.map(|m| (m.key, m.kind)).collect()
}

/// The depths of the slots `tree` leaves empty, and where it has them.
fn empty_depths(tree: &PatchTree) -> HashMap<String, f64> {
    let trace = tree.to_trace();
    let depths = trace.choices.values();
    let depths = depths.filter(|c| is_empty_slot(&trace, c.addr.as_str()));
    depths
        .map(|c| (c.addr.to_string(), c.value.as_f64().unwrap()))
        .collect()
}

/// **LOCK KNOBS holds every module and every knob, at every step.** Walked on
/// the bare grammar, where nothing about the sound holds anything in place,
/// from every preset and from sounds the grammar deals. All a walk can do is
/// fill the empty slots, which it does, and what it hands back has the depth
/// of each slot still empty where the player had it.
#[test]
fn lock_knobs_holds_every_module_and_every_knob() {
    let mut rng = StdRng::seed_from_u64(0x10C4);
    let prior = PatchGrammarPrior::default();
    let bank = auracle_grammar::presets();
    let mut seeds: Vec<PatchTree> = bank.into_iter().map(|p| p.1).collect();
    seeds.extend((0..40).map(|_| prior.sample_with_rng(&mut rng)));
    let (mut filled, mut put_back) = (0, 0);
    for seed in &seeds {
        let locked = lock_knobs(seed);
        let (was, empty) = (modules(seed), empty_depths(seed));
        let mut run = bare_walk(seed, &locked, 40);
        while run.left() > 0 {
            run.step(&mut rng);
            let at = &run.current;
            assert_eq!(broken(seed, at, &locked), [""; 0], "{}", at.to_sexpr());
            let now = modules(at);
            for (place, kind) in &was {
                assert_eq!(now.get(place), Some(kind), "{place}: {}", at.to_sexpr());
            }
            // What is new hangs from a slot that was empty.
            for place in now.keys().filter(|k| !was.contains_key(*k)) {
                let on = place.split("/m").next().unwrap();
                assert!(empty.contains_key(&format!("{on}#mdepth")), "{place}");
            }
        }
        let turned = empty_depths(&run.current);
        let Ok(child) = run.finish() else { continue };
        let still = empty_depths(&child);
        for (a, depth) in &still {
            assert_eq!(empty.get(a), Some(depth), "{a} was not put back");
            put_back += usize::from(turned[a] != *depth);
        }
        filled += empty.len() - still.len();
    }
    assert!(filled > 40, "only {filled} slots were filled");
    assert!(put_back > 10, "only {put_back} depths were put back");
}

/// **What the modules' own addresses are in LOCK KNOBS for.** A lock on a knob
/// keeps an address, not a module: with the knobs alone locked, a fold goes
/// for a comp, which has a threshold and a mod depth too, and a place with no
/// knob, SILENCE, grows a voice. With LOCK KNOBS's own list neither can, from
/// the same patch on the same draws.
#[test]
fn knobs_alone_let_a_fold_become_a_comp_and_a_silent_place_a_voice() {
    let fold = |input| AudioNode::Fold {
        uid: Uid::NEW,
        threshold: 0.4,
        mod_depth: 0.0,
        input: Box::new(input),
        modulation: ModNode::None,
    };
    let vco = AudioNode::Vco {
        uid: Uid::NEW,
        wave: Waveform::Saw,
        octave: 0,
        detune: 0.5,
        mod_depth: 0.0,
        modulation: ModNode::None,
    };
    let mix = AudioNode::Mix {
        uid: Uid::NEW,
        balance: 0.5,
        a: Box::new(vco.clone()),
        b: Box::new(AudioNode::Silence { uid: Uid::NEW }),
    };
    let amp = preset("Glass Pad").amp;
    for (root, place, from, to) in [
        (fold(vco), "node", "fold", "comp"),
        (mix, "node/1", "silence", "formant"),
    ] {
        let seed = PatchTree {
            amp: amp.clone(),
            root,
        };
        assert_eq!(modules(&seed)[place], from);
        let mut seen = [HashSet::new(), HashSet::new()];
        for (seen, locked) in seen.iter_mut().zip([every_knob(&seed), lock_knobs(&seed)]) {
            let mut rng = StdRng::seed_from_u64(0xF01D);
            for _ in 0..40 {
                let mut run = bare_walk(&seed, &locked, 60);
                while run.left() > 0 {
                    run.step(&mut rng);
                    seen.insert(modules(&run.current)[place].clone());
                    assert_eq!(broken(&seed, &run.current, &locked), [""; 0]);
                }
            }
        }
        assert!(seen[0].contains(to), "a {from} became {:?}", seen[0]);
        assert_eq!(seen[1], HashSet::from([from.to_string()]));
    }
}

/// **A lock set by hand is as it was.** A knob's dot keeps the knob, at its
/// value, and so a module that has one: a filter's cutoff keeps the filter,
/// and a mod depth, which most modules have, only a module with a mod depth. A
/// dot on the depth of an empty slot is a lock like any other: what is
/// plugged in there has that depth.
#[test]
fn a_knob_locked_by_hand_keeps_its_value_and_a_module_that_has_it() {
    let seed = preset("Glass Pad");
    // The kinds of module that stood where the locked knob is, and for how
    // many steps the slot of that module held something.
    let stood = |knob: &str| {
        let on = [knob.to_string()];
        let place = knob.split('#').next().unwrap();
        let mut run = bare_walk(&seed, &on, 400);
        let mut rng = StdRng::seed_from_u64(0x57A7);
        let (mut kinds, mut plugged) = (HashSet::new(), 0);
        while run.left() > 0 {
            run.step(&mut rng);
            assert_eq!(broken(&seed, &run.current, &on), [""; 0]);
            kinds.insert(modules(&run.current)[place].clone());
            let empty = empty_depths(&run.current);
            plugged += usize::from(!empty.contains_key(&format!("{place}#mdepth")));
        }
        assert_ne!(run.current, seed, "the walk went nowhere");
        (kinds, plugged)
    };
    let knobs = every_knob(&seed);
    let cutoff = knobs.iter().find(|k| k.ends_with("#cut")).unwrap();
    let (kinds, _) = stood(cutoff);
    assert_eq!(kinds, HashSet::from(["filter".to_string()]));

    // An effect's, whose slot is empty.
    let empty = empty_depths(&seed);
    let depth = knobs.iter().find(|k| empty.contains_key(*k)).unwrap();
    let (kinds, plugged) = stood(depth);
    assert!(kinds.len() > 3, "a mod depth held its module: {kinds:?}");
    assert!(plugged > 50, "the slot was filled for {plugged} steps");
}

/// **Which slots are open:** after LOCK KNOBS, every one a sound leaves empty,
/// with the depth the player has it at; under the locks a hand sets (a dot, or
/// one on every knob, a module's ▢, LOCK WIRING), none, and none either with
/// LOCK WIRING and LOCK KNOBS both. With one open a job may take
/// [`FILL_WALKS`] walks, and with none it takes its one. An address the sound
/// does not have holds nothing.
#[test]
fn only_lock_knobs_leaves_a_slot_open() {
    let open = |t: &PatchTree, locked: &[String]| -> HashMap<String, f64> {
        Locks::of(t, locked).open.into_iter().collect()
    };
    let none = HashMap::new();
    let mut slots = [0, 0];
    for p in auracle_grammar::preset_bank() {
        let (t, name) = (&p.tree, p.name);
        let (knobs, wires, locked) = (every_knob(t), every_wire(t), lock_knobs(t));
        let empty = empty_depths(t);
        assert_eq!(open(t, &locked), empty, "{name}");
        let walks = if empty.is_empty() { 1 } else { FILL_WALKS };
        assert_eq!(Locks::of(t, &locked).walks(), walks, "{name}");
        slots[usize::from(empty.is_empty())] += 1;

        let rack = auracle_grammar::describe(t);
        let module = rack.modules.iter().find(|m| m.key == "node").unwrap();
        let square: Vec<String> = every_knob(t)
            .into_iter()
            .filter(|a| a.starts_with("node#"))
            .chain(module.structural_addrs.clone())
            .collect();
        let both = [&wires[..], &locked].concat();
        for shut in [
            &[] as &[String],
            &knobs[..1],
            &knobs,
            &square,
            &wires,
            &both,
        ] {
            assert_eq!(open(t, shut), none, "{name}");
            assert_eq!(Locks::of(t, shut).walks(), 1, "{name}");
        }
    }
    assert!(slots.iter().all(|n| *n > 0), "{slots:?}");
    let glass = preset("Glass Pad");
    assert_eq!(open(&glass, &["node/9#leaf".into()]), none);
}

/// ⚡ from Glass Pad on a taught session, three walks of twenty steps under
/// one list of locks.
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
    fn jobs(&self, locked: &[String]) -> Vec<WalkJob> {
        (0..3)
            .map(|i| WalkJob {
                generation: 0,
                index: i,
                parent_id: 0,
                seed: self.seed.clone(),
                locked: locked.to_vec(),
                steps: 20,
                rng_seed: walk_seed(0x668, i as u64),
            })
            .collect()
    }
    fn walks(&self, locked: &[String]) -> Vec<WalkResult> {
        self.jobs(locked)
            .iter()
            .map(|job| run_walk(&self.ctx, job, self.engine.memo()))
            .collect()
    }
}

/// **After LOCK KNOBS, ⚡ adds to the sound (#668):** a child has every module
/// and every locked knob, and a modulator you can hear in a slot that was
/// empty.
#[test]
fn after_lock_knobs_a_walk_adds_something_you_can_hear() {
    let from = FromGlassPad::new();
    let (seed, was) = (&from.seed, from.heard(&from.seed));
    let locked = lock_knobs(seed);
    let mut children = 0;
    for (i, r) in from.walks(&locked).iter().enumerate() {
        let Some(child) = &r.child else {
            assert_eq!(r.reason, Some(RefineOutcome::NoMove), "walk {i}");
            continue;
        };
        children += 1;
        assert_ne!(from.heard(child), was, "walk {i}: the seed's own audio");
        assert_eq!(broken(seed, child, &locked), [""; 0], "walk {i}");
        assert!(empty_depths(child).len() < empty_depths(seed).len());
        // Its features came with it, whatever the walk put back.
        let key = auracle_features::render_key(child, &from.ctx.phrase);
        assert_eq!(r.cached.as_ref().map(|c| &c.key), Some(&key));
    }
    assert!(children > 0, "no walk added anything");
}

/// **After LOCK KNOBS a walk that found nothing goes again**, on the draws
/// that come next, up to [`FILL_WALKS`] times, and stops at the first that
/// found something: ⚡'s, and an offer's, which is the same. Under any other
/// locks there is one walk.
#[test]
fn a_walk_that_found_nothing_to_add_goes_again() {
    const STEPS: usize = 8;
    let from = FromGlassPad::new();
    let (e, seed) = (&from.engine, &from.seed);
    // The walks `locked` gives on one stream, each from the seed, until one
    // finds something.
    let by_hand = |locked: &[String], stream: u64| {
        let mut rng = StdRng::seed_from_u64(stream);
        let locks = Locks::of(seed, locked);
        let mut walks = vec![];
        for _ in 0..FILL_WALKS {
            let fitness = SurrogateFitness {
                posterior: Arc::clone(&from.ctx.posterior),
                standardizer: Arc::clone(&from.ctx.standardizer),
                phrase: from.ctx.phrase.clone(),
                memo: e.memo().clone(),
            };
            let (prior, beta, keep) = (from.ctx.prior.clone(), from.ctx.beta, from.ctx.refine_keep);
            let end = walk_on(prior, beta, keep, fitness, &mut rng, seed, &locks, STEPS);
            walks.push(end.and_then(|t| another_sound(seed, t, &from.ctx.phrase, e.memo())));
            if walks.last().unwrap().is_ok() {
                break;
            }
        }
        walks
    };
    let told = |locked: &[String], stream: u64| {
        let job = WalkJob {
            steps: STEPS,
            rng_seed: stream,
            ..from.jobs(locked).remove(0)
        };
        let told = run_walk(&from.ctx, &job, e.memo()).walk().cloned();
        let offer = e.offer(&mut StdRng::seed_from_u64(stream), seed, locked, STEPS);
        assert_eq!(offer, told);
        told
    };
    let mut took = [0; FILL_WALKS + 1];
    for stream in 0..24 {
        let walks = by_hand(&lock_knobs(seed), stream);
        assert_eq!(&told(&lock_knobs(seed), stream), walks.last().unwrap());
        took[walks.len()] += 1;
        if took[1..].iter().all(|n| *n > 0) {
            let dots = every_knob(seed);
            let missed = (0..24).find(|k| by_hand(&dots, *k).len() > 1).unwrap();
            let one = by_hand(&dots, missed).remove(0);
            assert_eq!(told(&dots, missed), one);
            return;
        }
    }
    panic!("{took:?}");
}

/// **PERFORM's offers keep to the same locks**, an aimed one on every walk it
/// takes: one that goes on from where the last stopped still puts back the
/// depths the player had.
#[test]
fn offers_after_lock_knobs_keep_the_sound_too() {
    let from = FromGlassPad::new();
    let (seed, had) = (&from.seed, empty_depths(&from.seed));
    let locked = lock_knobs(seed);
    let (mut offered, mut again) = (0, 0);
    for k in 0..4 {
        let mut rng = StdRng::seed_from_u64(k);
        let plain = from.engine.offer(&mut rng, seed, &locked, 10);
        let mut job = from
            .engine
            .offer_aimed_job(seed, &locked, 10, 0, 1.0, crate::perform::AIM_GAMMA, 3)
            .unwrap();
        while job.step(&mut rng, 8) {}
        again += usize::from(job.walks() > 1);
        for t in [plain, job.finish()].into_iter().flatten() {
            offered += 1;
            assert_eq!(broken(seed, &t, &locked), [""; 0], "offer {k}");
            for (depth, at) in empty_depths(&t) {
                assert!(had.get(&depth).is_none_or(|was| *was == at), "{depth}");
            }
        }
    }
    assert!(offered > 0, "nothing was offered");
    assert!(again > 0, "no aimed offer walked twice");
}

/// **The depth of a slot nothing is in costs no render.** After LOCK KNOBS a
/// walk scores a patch with it moved as the patch it would hand back. A depth
/// that is not LOCK KNOBS's to leave free is rendered as it always was.
#[test]
fn moving_an_empty_slots_depth_renders_nothing() {
    use fugue_evo::fitness::traits::Fitness;
    let from = FromGlassPad::new();
    let depth = empty_depths(&from.seed).into_keys().min().unwrap();
    let moved = set_param(&from.seed, &depth, ParamValue::Continuous(0.625)).unwrap();
    let renders = |locked: &[String]| {
        let memo = RenderMemo::default();
        let fitness = Stays {
            inner: SurrogateFitness {
                posterior: Arc::clone(&from.ctx.posterior),
                standardizer: Arc::clone(&from.ctx.standardizer),
                phrase: from.ctx.phrase.clone(),
                memo: memo.clone(),
            },
            locked: Arc::default(),
            locks: Arc::new(Locks::of(&from.seed, locked)),
        };
        assert_eq!(fitness.evaluate(&from.seed), fitness.evaluate(&moved));
        memo.stats().misses
    };
    assert_eq!(renders(&lock_knobs(&from.seed)), 1);
    assert_eq!(renders(&[]), 2);
}

/// **⚡ never hands back the sound it was pressed on**, nor does an offer. With
/// every knob locked by hand, one dot at a time, what is left to a walk is
/// mostly modulators in slots whose depth is locked at 0: another patch, and
/// the seed's own audio (#668). Such a walk says it did not move.
#[test]
fn a_walk_that_ends_on_its_seeds_own_sound_did_not_move() {
    let from = FromGlassPad::new();
    let was = from.heard(&from.seed);
    let locked = every_knob(&from.seed);
    let (mut deaf, mut aimed_deaf) = (0, 0);
    for job in from.jobs(&locked) {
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
            &Locks::of(&job.seed, &job.locked),
            job.steps,
        );
        let told = run_walk(&from.ctx, &job, from.engine.memo());
        let mut rng = StdRng::seed_from_u64(job.rng_seed);
        let (e, locks) = (&from.engine, &job.locked);
        let offer = e.offer(&mut rng, &job.seed, locks, job.steps);
        assert_eq!(offer.as_ref().map_err(|why| *why), told.walk());
        let aimed = e.offer_aimed(&mut rng, &job.seed, locks, 10, 0, 1.0, 1.0, 2);
        aimed_deaf += usize::from(aimed.is_err());
        assert!(aimed.is_err() || from.heard(&aimed.unwrap()) != was);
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
    assert!(aimed_deaf > 0, "every aimed offer was another sound");
}

/// LOCK KNOBS and LOCK WIRING together lock everything (`lockWiringAddrs` in
/// `apps/web/patch.js`): a walk says it did not move, and renders nothing.
#[test]
fn with_the_knobs_and_the_wiring_locked_nothing_moves() {
    let from = FromGlassPad::new();
    from.heard(&from.seed);
    let rendered = from.engine.memo().stats().misses;
    let both = [every_wire(&from.seed), every_knob(&from.seed)].concat();
    for r in from.walks(&both) {
        assert_eq!(r.reason, Some(RefineOutcome::NoMove));
    }
    assert_eq!(from.engine.memo().stats().misses, rendered);
}
