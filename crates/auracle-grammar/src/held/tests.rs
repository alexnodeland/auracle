use super::*;
use fugue::runtime::handler::run;
use fugue::runtime::interpreters::PriorHandler;
use fugue_evo::fitness::traits::Fitness;
use fugue_evo::inference::mh::EvolutionChain;
use fugue_evo::inference::model::EvolutionModel;
use rand::rngs::StdRng;
use rand::SeedableRng;

/// A target that is the grammar alone, a little warm to larger patches so a
/// walk keeps meeting structure.
#[derive(Clone)]
struct Roomy;

impl Fitness for Roomy {
    type Genome = PatchTree;
    type Value = f64;
    fn evaluate(&self, x: &PatchTree) -> f64 {
        0.01 * x.site_count() as f64
    }
}

/// Seeds of a few modules each, drawn from the grammar.
fn seeds(n: usize) -> Vec<PatchTree> {
    let prior = PatchGrammarPrior::default();
    let mut rng = StdRng::seed_from_u64(0x4E1D);
    std::iter::repeat_with(|| prior.sample_with_rng(&mut rng))
        .filter(|t| (25..70).contains(&t.site_count()))
        .take(n)
        .collect()
}

fn structural(a: &str) -> bool {
    ["#leaf", "#src", "#op", "#mod", "#modop", "#pairop"]
        .iter()
        .any(|s| a.ends_with(s))
}

/// `prior` with `seed`'s own value held at every address `on` names.
fn at(prior: PatchGrammarPrior, seed: &PatchTree, on: impl Fn(&str) -> bool) -> HeldGrammar {
    let sites = seed.to_trace().choices.into_iter();
    let held = sites.filter(|(a, _)| on(a.as_str()));
    HeldGrammar::new(prior, held.map(|(a, c)| (a, c.value)).collect())
}

#[test]
fn with_nothing_held_it_is_the_grammar_draw_for_draw() {
    let prior = PatchGrammarPrior::default();
    let held = HeldGrammar::new(prior.clone(), Held::new());
    for s in 0..40 {
        let draw = |m: Model<PatchTree>| {
            let mut rng = StdRng::seed_from_u64(s);
            let (t, trace) = run(
                PriorHandler {
                    rng: &mut rng,
                    trace: Trace::default(),
                },
                m,
            );
            (t, trace.total_log_weight())
        };
        assert_eq!(draw(prior.model()), draw(held.model()));
    }
}

/// Knobs held, modules free to change: over many deaths and births, a held
/// knob is never seen at another value, and some do go and come back.
#[test]
fn a_held_value_comes_back_with_its_module() {
    let (mut back, mut moved) = (0, 0);
    for (i, seed) in seeds(6).iter().enumerate() {
        let prior = at(PatchGrammarPrior::default(), seed, |a| !structural(a));
        let held = prior.held().clone();
        let mut chain = EvolutionChain::new(EvolutionModel::new(prior, Roomy));
        let mut trace = chain.init_from(seed).expect("a drawn seed scores");
        let mut had = seed.to_trace();
        let mut rng = StdRng::seed_from_u64(i as u64);
        for _ in 0..3_000 {
            let Some((t, tr, _)) = chain.step_scored(&mut rng, &trace) else {
                continue;
            };
            let has = t.to_trace();
            for (a, v) in &held {
                if let Some(c) = has.choices.get(a) {
                    assert_eq!(c.value, *v, "{a} moved in {}", t.to_sexpr());
                    back += usize::from(!had.choices.contains_key(a));
                }
                assert!(!tr.choices.contains_key(a), "{a} is still a choice");
            }
            moved += 1;
            had = has;
            trace = tr;
        }
    }
    assert!(moved > 1_000, "only {moved} moves");
    assert!(back > 100, "only {back} held knobs came back");
}

/// Holding every site a patch has leaves the kernel nothing to move, and the
/// density it scores is the grammar's own.
#[test]
fn a_held_patch_scores_as_the_grammar_scores_it() {
    let prior = PatchGrammarPrior::default();
    for seed in seeds(5) {
        let free = EvolutionChain::new(EvolutionModel::new(prior.clone(), Roomy))
            .init_from(&seed)
            .unwrap();
        for on in [
            structural as fn(&str) -> bool,
            |a: &str| !structural(a),
            |_: &str| true,
        ] {
            let held = at(prior.clone(), &seed, on);
            let t = EvolutionChain::new(EvolutionModel::new(held.clone(), Roomy))
                .init_from(&seed)
                .unwrap();
            assert_eq!(t.choices.len() + held.held().len(), free.choices.len());
            assert!((t.total_log_weight() - free.total_log_weight()).abs() < 1e-9);
        }
        let mut chain = EvolutionChain::new(EvolutionModel::new(
            at(prior.clone(), &seed, |_| true),
            Roomy,
        ));
        let t = chain.init_from(&seed).unwrap();
        assert!(chain
            .step_scored(&mut StdRng::seed_from_u64(1), &t)
            .is_none());
    }
}

#[test]
fn a_patch_at_another_value_is_refused() {
    let mut seed = seeds(1).remove(0);
    let held = at(PatchGrammarPrior::default(), &seed, |a| a == "amp#decay");
    assert!(held.validate(&seed).is_ok());
    seed.amp.decay = 0.5 * seed.amp.decay + 0.25;
    let said = held.validate(&seed).unwrap_err().to_string();
    assert!(said.contains("amp#decay is held at"), "{said}");
    assert!(HeldGrammar::new(PatchGrammarPrior::default(), Held::new())
        .validate(&seed)
        .is_ok());
}

/// The combinator on a program with every kind of statement there is: each kind
/// of held sample becomes an observation at its value, and the rest pass
/// through.
#[test]
fn every_kind_of_statement_is_held_or_passes_through() {
    use fugue::{addr, factor, observe, sample, Bernoulli, Categorical, DiscreteUniform, ModelExt};
    use fugue::{Normal, Poisson};
    type Drawn = (f64, bool, u64, usize, i64);
    let program = || {
        sample(addr!("r"), Normal::new(0.0, 1.0).unwrap()).bind(|r| {
            sample(addr!("t"), Bernoulli::new(0.4).unwrap()).bind(move |t| {
                sample(addr!("n"), Poisson::new(3.0).unwrap()).bind(move |n: u64| {
                    sample(addr!("k"), Categorical::uniform(5).unwrap()).bind(move |k: usize| {
                        sample(addr!("i"), DiscreteUniform::new(-3, 3).unwrap()).bind(
                            move |i: i64| {
                                observe(addr!("x"), Normal::new(0.0, 1.0).unwrap(), 0.5)
                                    .bind(|()| {
                                        observe(addr!("b"), Bernoulli::new(0.3).unwrap(), true)
                                    })
                                    .bind(|()| {
                                        observe(addr!("c"), Categorical::uniform(4).unwrap(), 2)
                                    })
                                    .bind(|()| observe(addr!("u"), Poisson::new(2.0).unwrap(), 1))
                                    .bind(|()| {
                                        observe(addr!("d"), DiscreteUniform::new(0, 4).unwrap(), 3)
                                    })
                                    .bind(|()| factor(-0.25))
                                    .map(move |()| (r, t, n, k, i))
                            },
                        )
                    })
                })
            })
        })
    };
    let go = |m: Model<Drawn>, seed| {
        let mut rng = StdRng::seed_from_u64(seed);
        run(
            PriorHandler {
                rng: &mut rng,
                trace: Trace::default(),
            },
            m,
        )
    };
    let (drawn, free) = go(program(), 9);
    let held: Held = [
        (addr!("r"), ChoiceValue::F64(drawn.0)),
        (addr!("t"), ChoiceValue::Bool(drawn.1)),
        (addr!("n"), ChoiceValue::U64(drawn.2)),
        (addr!("k"), ChoiceValue::Usize(drawn.3)),
        (addr!("i"), ChoiceValue::I64(drawn.4)),
    ]
    .into();
    // Whatever the generator would have drawn, the held values are what comes.
    let (same, all) = go(observe_held(program(), Arc::new(held)), 10);
    assert_ne!(go(program(), 10).0, drawn);
    assert_eq!((same, all.choices.len()), (drawn, 0));
    assert!((all.total_log_weight() - free.total_log_weight()).abs() < 1e-9);
    // A value of another type is not that site's.
    let odd: Held = [(addr!("n"), ChoiceValue::F64(1.0))].into();
    let (again, some) = go(observe_held(program(), Arc::new(odd)), 9);
    assert_eq!((again, some.choices.len()), (drawn, 5));
}
