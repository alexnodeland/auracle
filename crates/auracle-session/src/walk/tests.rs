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
            &HashSet::new(),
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
            &HashSet::new(),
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
                        &HashSet::new(),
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

/// A walk that accepts only steps changing nothing is no move, even
/// though every term it accepted came back from the decoder without the
/// take: the take is carried back before the fixed-point test.
#[test]
fn a_walk_that_moves_nothing_is_no_move_with_a_take() {
    let seed = player_seed();
    let every: HashSet<String> = seed
        .to_trace()
        .choices
        .keys()
        .map(|a| a.to_string())
        .collect();
    for w in 0..4u64 {
        let mut rng = StdRng::seed_from_u64(0x0F1E + w);
        let end = walk_on(
            // The shipped prior: the seed's AUDIO INs are player kinds.
            PatchGrammarPrior::default(),
            1.0,
            RefineKeep::Last,
            Flat,
            &mut rng,
            &seed,
            &every,
            60,
        );
        assert!(matches!(end, Err(RefineOutcome::NoMove)), "{end:?}");
    }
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
            &HashSet::new(),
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
        &HashSet::new(),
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
            &HashSet::new(),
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
                &HashSet::new(),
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
        &HashSet::new(),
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

fn preset(name: &str) -> PatchTree {
    let bank = auracle_grammar::preset_bank();
    let at = bank.iter().position(|p| p.name == name);
    bank[at.expect("the preset ships")].tree.clone()
}

/// **A kept knob keeps its value through its module's going and coming
/// back.** Walked on the bare prior with every knob kept, a preset's modules
/// are swapped and removed, their knobs' addresses go and some return, and
/// wherever one stands it has the seed's value. The depths of the slots the
/// seed leaves empty are the only knobs of its own that move.
#[test]
fn kept_knobs_let_their_modules_go_and_come_back_as_they_were() {
    let (mut went, mut back) = (0, 0);
    for (w, name) in ["Glass Pad", "Acid Line", "Glass Pad"].iter().enumerate() {
        let seed = preset(name);
        let free = empty_slot_depths(&seed);
        let kept: Vec<String> = every_knob(&seed)
            .into_iter()
            .filter(|a| !free.contains(a))
            .collect();
        let at = seed.to_trace().choices;
        let prior = HeldGrammar::at(PatchGrammarPrior::default(), &seed, |a| {
            kept.iter().any(|k| k == a)
        });
        let mut run = WalkRun::begin(
            prior,
            1.0,
            RefineKeep::Last,
            Flat,
            &seed,
            &HashSet::new(),
            600,
        )
        .expect("a preset is in the grammar");
        let mut rng = StdRng::seed_from_u64(0x6E9 + w as u64);
        let mut gone: HashSet<String> = HashSet::new();
        while run.left() > 0 {
            run.step(&mut rng);
            let now = run.current.to_trace().choices;
            for a in &kept {
                let a = Address::new(a.clone());
                match now.get(&a) {
                    Some(c) => {
                        assert_eq!(c.value, at[&a].value, "{name}: {a} moved");
                        back += usize::from(gone.remove(a.as_str()));
                    }
                    None => went += usize::from(gone.insert(a.to_string())),
                }
            }
        }
    }
    assert!(went > 50 && back > 10, "{went} went and {back} came back");
}

/// The depth of an empty slot is not a knob anyone set: it is the one thing
/// a kept set leaves out, and only while the slot is empty.
#[test]
fn an_empty_slots_depth_is_the_one_knob_not_kept() {
    let mut seen = [0, 0];
    for p in auracle_grammar::preset_bank() {
        let t = p.tree.to_trace();
        let empty = empty_slot_depths(&p.tree);
        for a in t.choices.keys() {
            let Some(node) = a.as_str().strip_suffix("#mdepth") else {
                continue;
            };
            let filled = t.get_usize(&Address::new(format!("{node}/m#mod"))) != Some(0);
            assert_eq!(empty.contains(&a.to_string()), !filled, "{}: {a}", p.name);
            seen[usize::from(filled)] += 1;
        }
    }
    assert!(seen.iter().all(|n| *n > 10), "{seen:?}");
}

/// **With every knob kept, ⚡ breeds sounds you can hear.** From Glass Pad,
/// locking every knob's address leaves a walk only empty slots whose depth is
/// held at 0, and its children are the seed's own audio (#668). Keeping their
/// values instead, every child is another sound, on the budget of a walk with
/// no locks.
#[test]
fn keeping_every_knob_breeds_another_sound_where_locking_them_does_not() {
    let engine = taught(0x5EA1);
    let ctx = engine.walk_context().expect("taught");
    let seed = preset("Glass Pad");
    let heard = |t: &PatchTree| {
        let (c, _) = featurize_memo(t, &ctx.phrase, engine.memo(), false).expect("it vets");
        c.features.phi()[..auracle_features::AudioFeatures::NAMES.len()].to_vec()
    };
    let was = heard(&seed);
    let children = |locked: Vec<String>, kept: Vec<String>| -> Vec<PatchTree> {
        (0..3)
            .filter_map(|i| {
                let job = WalkJob {
                    generation: 0,
                    index: i,
                    parent_id: 0,
                    seed: seed.clone(),
                    locked: locked.clone(),
                    kept: kept.clone(),
                    steps: 20,
                    rng_seed: walk_seed(0x668, i as u64),
                };
                run_walk(&ctx, &job, engine.memo()).child
            })
            .collect()
    };
    let locked = children(every_knob(&seed), vec![]);
    assert!(
        locked.iter().all(|c| heard(c) == was),
        "a locked child moved"
    );
    let kept = children(vec![], every_knob(&seed));
    assert_eq!(
        kept.len(),
        3,
        "a walk with every knob kept returned nothing"
    );
    for child in &kept {
        assert_ne!(heard(child), was, "a child with the seed's own audio");
        let (a, b) = (seed.to_trace().choices, child.to_trace().choices);
        let free = empty_slot_depths(&seed);
        for k in every_knob(&seed).iter().filter(|k| !free.contains(k)) {
            let k = Address::new(k.clone());
            assert!(
                b.get(&k).is_none_or(|c| c.value == a[&k].value),
                "{k} moved"
            );
        }
    }

    // Kept to what moves what: every site but the slots'. A modulator a walk
    // plugs into an empty slot brings a depth, so it can be heard.
    let wiring: Vec<String> = seed
        .to_trace()
        .choices
        .keys()
        .map(|a| a.to_string())
        .filter(|a| !a.contains("/m#"))
        .collect();
    let mut depths = vec![];
    for child in children(vec![], wiring) {
        let t = child.to_trace();
        for a in empty_slot_depths(&seed) {
            let node = a.strip_suffix("#mdepth").unwrap();
            if t.get_usize(&Address::new(format!("{node}/m#mod"))) != Some(0) {
                depths.push(t.get_f64(&Address::new(a)).unwrap());
            }
        }
    }
    assert!(
        depths.iter().any(|d| *d > 0.0),
        "filled in silence: {depths:?}"
    );
}
