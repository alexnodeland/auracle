//! Can the player direct the search? The measurements behind
//! `docs/notes/steering-2026-12.md`. **A study's harness, not a gate**: it
//! rebuilds the refinement walk here (`walk::WalkRun` is private) with hooks a
//! shipped walk does not have, and checks first that with no hook it is
//! `run_walk` step for step (`validate`).
//!
//! ```bash
//! B="cargo run -p auracle-session --example steering --release --"
//! $B validate REF.json                       # the replica, and ADR-028's climb
//! $B census REF.json SEEDS ARM ARM ...       # one walk a parent, nothing admitted
//! $B offers REF.json SEEDS ARM ...           # PERFORM's OFFER, 20 steps
//! $B climb REF.json SEEDS ARM ...            # six generations, twelve picks between
//! $B likes REF.json SEEDS ARM ...            # a listener with three likes, one hidden
//! $B splicecheck REF.json SEEDS              # the insert/remove move is exact
//! $B heldcheck REF.json SEEDS                # the conditioned walk is exact
//! $B between REF.json SEEDS ARM ...          # from one sound toward another
//! $B duo REF.json SEEDS                      # two tastes, one child
//! $B cost REF.json SEEDS ARM ...             # thread CPU a walk, cold memo
//! $B stored REF.json                         # a stored taste: time, size, held-out picks
//! $B tails REF.json                          # which coordinates have long tails
//! ```
//!
//! `REF.json` is one standardizer every listener is scored on (`$B ref`
//! writes one). `SEEDS` is a count (the harness list `0xE05 + i·0x101`), with
//! an optional offset: `16@8`. `THREADS` in the environment, 6 by default.
//!
//! An ARM is terms joined by commas: `base`, `steps=80`, `beta=4`,
//! `ball18=2` (every state within 2σ of the seed over the audio coordinates;
//! `44` for all of φ), `spring18=G`, `away18=G:CAP`, `ring18=D:G`, `mods=1`
//! (at most one module changed), `knobw=0.1` (each knob within 0.1 of where
//! the seed has it), `cls=KSNM` (the classes a walk may change), `lock=KSNM`
//! (the same asked of address locks, as today; `early` tests them before the
//! render), `locked=0.75` (that share of the seed's sites locked, at random),
//! `held` (the locks as observations in the grammar program, `HeldGrammar`,
//! what `walk.rs` does on this branch), `hold=KSNM` (the class as observations
//! that let go with their module), `pair` (a locked address may not change value from one state
//! to the next, but may be born and die), `slots` (an empty modulation slot's
//! depth is left out of the locks), `toward=G` (`run_walk` itself, with the seed as its `toward`),
//! `at=0.5` (`between`: the pull's target stands half the way from the first
//! sound to the second), `fromb` and `frompool` (start from the second, or
//! from the pool's sound nearest the target), `fromstop` (from the child of
//! the stop a quarter before, itself bred so), `bare` (no floor),
//! `splice=0.3` (that share of
//! steps insert or remove one module), `heard=40:1600` (walk until 40
//! proposals were rendered, 1600 made at most), `cap=0` (no compensation for
//! locked sites), `best`, `last18=2:4` / `best18=2:4` (return the last or best
//! state visited in that band), `drift=0.1`, `thompson`, `ucb=1`.

use std::collections::{BTreeMap, HashMap, HashSet};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Instant;

use auracle_features::{featurize_memo, AudioFeatures, Features, PhraseSpec, RenderMemo};
use auracle_grammar::{preset_bank, Held, HeldGrammar, PatchGrammarPrior, PatchTree};
use auracle_session::perform::live_knobs;
use auracle_session::{
    run_walk, Candidate, Engine, SessionConfig, WalkContext, WalkJob, WalkResult,
    QUARANTINE_FITNESS,
};
use auracle_taste::{MixtureSyntheticUser, Standardizer, SyntheticUser, TastePosterior};
use fugue::{score_given_trace_reconciled, Address, ChoiceValue, SiteProposal, Trace};
use fugue_evo::genome::trace_genome::TraceGenome;
use fugue_evo::inference::likelihood::FactorFitness;
use fugue_evo::inference::mh::EvolutionChain;
use fugue_evo::inference::model::EvolutionModel;
use fugue_evo::inference::prior::GenomePrior;
use rand::rngs::StdRng;
use rand::{Rng, SeedableRng};

const N_AUDIO: usize = AudioFeatures::NAMES.len();

/// The most a locked walk's steps were stretched while a lock was a refusal
/// (`walk.rs` before #668): a proposal on a locked site was made, rendered and
/// dropped, so a walk took up to this many times its steps to move as far.
/// Only the arms that rebuild that walk read it.
const LOCK_SCALE_CAP: f64 = 4.0;

/// `own::OWN_FLOOR`, which the crate does not re-export.
const OWN_FLOOR: f64 = 25.0;

// ---------------------------------------------------------------- arms

/// Which coordinates a distance reads.
#[derive(Clone, Copy, Debug, PartialEq)]
enum Metric {
    /// The 18 audio coordinates: what is heard.
    Heard,
    /// All 44: what the taste map draws.
    Map,
}

/// A term on the distance from the seed.
#[derive(Clone, Copy, Debug, PartialEq)]
enum Dist {
    None,
    Ball(Metric, f64),
    Spring(Metric, f64),
    Away(Metric, f64, f64),
    Ring(Metric, f64, f64),
}

/// The four classes of change.
#[derive(Clone, Copy, Debug, PartialEq, Default)]
struct Classes {
    /// Every knob and selector: the modules', the amp envelope's, and those of
    /// a modulator that stays, its depth included (what LOCK WIRING frees).
    knobs: bool,
    /// Which module sits in a place.
    swap: bool,
    /// How many modules there are.
    shape: bool,
    /// What moves what: which modulator sits in each slot, and what it is
    /// made of. A new one brings its own knobs and depth.
    modulation: bool,
}

#[derive(Clone, Copy, Debug, PartialEq)]
enum Pick {
    Last,
    Best,
    LastIn(Metric, f64, f64),
    BestIn(Metric, f64, f64),
}

/// Where a walk between two sounds starts.
#[derive(Clone, Copy, Debug, PartialEq)]
enum Start {
    /// The first sound.
    A,
    /// The second.
    B,
    /// The pool's sound nearest the target.
    Pool,
    /// The child of the stop before, a quarter of the way back.
    Stop,
}

#[derive(Clone, Debug)]
struct Arm {
    name: String,
    steps: Option<usize>,
    beta: Option<f64>,
    dist: Dist,
    mods: Option<usize>,
    knobw: Option<f64>,
    cls: Option<Classes>,
    lock: Option<Classes>,
    hold: Option<Classes>,
    locked: Option<f64>,
    held: bool,
    pair: bool,
    slots: bool,
    toward: Option<f64>,
    /// How far from A to B the pull's target stands (`between`).
    at: Option<f64>,
    /// Where a `between` walk starts.
    start: Start,
    /// The pull without its floor.
    bare: bool,
    early: bool,
    splice: f64,
    heard: Option<(usize, usize)>,
    cap: f64,
    pick: Pick,
    drift: Option<f64>,
    thompson: bool,
    ucb: f64,
}

impl Arm {
    fn parse(s: &str) -> Arm {
        let mut a = Arm {
            name: s.to_string(),
            steps: None,
            beta: None,
            dist: Dist::None,
            mods: None,
            knobw: None,
            cls: None,
            lock: None,
            hold: None,
            locked: None,
            held: false,
            pair: false,
            slots: false,
            toward: None,
            at: None,
            start: Start::A,
            bare: false,
            early: false,
            splice: 0.0,
            heard: None,
            cap: LOCK_SCALE_CAP,
            pick: Pick::Last,
            drift: None,
            thompson: false,
            ucb: 0.0,
        };
        for term in s.split(',') {
            let (k, v) = term.split_once('=').unwrap_or((term, ""));
            let nums: Vec<f64> = v.split(':').filter_map(|x| x.parse().ok()).collect();
            let metric = if k.ends_with("44") {
                Metric::Map
            } else {
                Metric::Heard
            };
            let classes = || Classes {
                knobs: v.contains('K'),
                swap: v.contains('S'),
                shape: v.contains('N'),
                modulation: v.contains('M'),
            };
            match k {
                "base" => {}
                "steps" => a.steps = Some(nums[0] as usize),
                "beta" => a.beta = Some(nums[0]),
                "ball18" | "ball44" => a.dist = Dist::Ball(metric, nums[0]),
                "spring18" | "spring44" => a.dist = Dist::Spring(metric, nums[0]),
                "away18" | "away44" => a.dist = Dist::Away(metric, nums[0], nums[1]),
                "ring18" | "ring44" => a.dist = Dist::Ring(metric, nums[0], nums[1]),
                "mods" => a.mods = Some(nums[0] as usize),
                "knobw" => a.knobw = Some(nums[0]),
                "cls" => a.cls = Some(classes()),
                "lock" => a.lock = Some(classes()),
                "hold" => a.hold = Some(classes()),
                "locked" => a.locked = Some(nums[0]),
                "held" => a.held = true,
                "pair" => a.pair = true,
                "slots" => a.slots = true,
                "toward" => a.toward = Some(nums[0]),
                "at" => a.at = Some(nums[0]),
                "fromb" => a.start = Start::B,
                "frompool" => a.start = Start::Pool,
                "fromstop" => a.start = Start::Stop,
                "bare" => a.bare = true,
                "early" => a.early = true,
                "splice" => a.splice = nums[0],
                "heard" => a.heard = Some((nums[0] as usize, nums[1] as usize)),
                "cap" => a.cap = nums[0],
                "best" => a.pick = Pick::Best,
                "last18" | "last44" => a.pick = Pick::LastIn(metric, nums[0], nums[1]),
                "best18" | "best44" => a.pick = Pick::BestIn(metric, nums[0], nums[1]),
                "drift" => a.drift = Some(nums[0]),
                "thompson" => a.thompson = true,
                "ucb" => a.ucb = nums[0],
                _ => panic!("unknown arm term {term:?}"),
            }
        }
        a
    }
}

// ---------------------------------------------------------------- terms

/// One audio module's place, kind, knobs and modulation, read off the trace.
#[derive(Clone, Debug, PartialEq, Default)]
struct Module {
    source: bool,
    kind: usize,
    /// `site -> value` of its knobs and selectors, without `#mdepth`.
    knobs: BTreeMap<String, ChoiceValue>,
    /// Everything under `/m`, by address below the module, and `#mdepth`.
    mods: BTreeMap<String, ChoiceValue>,
}

/// A site that says which modulator is there, rather than how it is set.
fn wires(at: &str) -> bool {
    ["#mod", "#modop", "#pairop"]
        .iter()
        .any(|s| at.ends_with(s))
}

impl Module {
    fn moves(&self) -> bool {
        matches!(self.mods.get("m#mod"), Some(ChoiceValue::Usize(k)) if *k != 0)
    }
    /// The modulators and how they nest, without their knobs.
    fn wiring(&self) -> Vec<(&String, &ChoiceValue)> {
        self.mods.iter().filter(|(a, _)| wires(a)).collect()
    }
    /// Every modulator both have, of one kind in one place, is set the same,
    /// and so is the depth of a slot whose top modulator stayed.
    fn mods_set_alike(&self, o: &Module) -> bool {
        let stays = |at: &str| {
            ["#mod", "#modop", "#pairop"].iter().all(|s| {
                let k = format!("{at}{s}");
                self.mods.get(&k) == o.mods.get(&k)
            })
        };
        self.mods.iter().all(|(a, v)| {
            if wires(a) {
                return true;
            }
            let at = if a == "#mdepth" {
                "m"
            } else {
                a.split_once('#').expect("a site").0
            };
            !stays(at) || o.mods.get(a).is_none_or(|w| w == v)
        })
    }
    /// `o`, a module of the same kind, is this one as far as `c` holds it.
    fn kept_by(&self, o: &Module, c: Classes) -> bool {
        (c.knobs || (self.knobs == o.knobs && self.mods_set_alike(o)))
            && (c.modulation || self.wiring() == o.wiring())
    }
    fn same_kind(&self, o: &Module) -> bool {
        self.source == o.source && self.kind == o.kind
    }
}

/// The modules of a term by key, and its amp knobs.
#[derive(Clone, Debug, Default)]
struct Plan {
    modules: BTreeMap<String, Module>,
    amp: BTreeMap<String, ChoiceValue>,
}

/// Split `node/0/m/1#rate` into the module's key, the part below it, the site.
fn split(addr: &str) -> (&str, &str, &str) {
    let (key, site) = addr.rsplit_once('#').expect("every site has a name");
    match key.find("/m") {
        Some(i) => (&key[..i], &key[i + 1..], site),
        None => (key, "", site),
    }
}

impl Plan {
    fn of(tree: &PatchTree) -> Plan {
        Plan::of_trace(&tree.to_trace())
    }
    fn of_trace(t: &Trace) -> Plan {
        let mut p = Plan::default();
        for (a, c) in &t.choices {
            let (key, below, site) = split(a.as_str());
            if key == "amp" {
                p.amp.insert(site.into(), c.value.clone());
                continue;
            }
            let m = p.modules.entry(key.to_string()).or_default();
            match (below, site, &c.value) {
                ("", "leaf", ChoiceValue::Bool(b)) => m.source = *b,
                ("", "src" | "op", ChoiceValue::Usize(k)) => m.kind = *k,
                ("", "mdepth", v) => {
                    m.mods.insert("#mdepth".into(), v.clone());
                }
                ("", s, v) => {
                    m.knobs.insert(s.into(), v.clone());
                }
                (b, s, v) => {
                    m.mods.insert(format!("{b}#{s}"), v.clone());
                }
            }
        }
        p
    }
    /// `a` (rooted at `ka`) sits inside `b` (at `kb`): every module of `a` is
    /// in `b`, in the same order and nesting, with others allowed between and
    /// beside them.
    fn embeds(a: &Plan, ka: &str, b: &Plan, kb: &str, c: Classes) -> bool {
        let (Some(ma), Some(mb)) = (a.modules.get(ka), b.modules.get(kb)) else {
            return false;
        };
        let kid = |k: &str, i: usize| format!("{k}/{i}");
        let same = ma.same_kind(mb) && ma.kept_by(mb, c);
        if same {
            let n = (0..2)
                .filter(|&i| a.modules.contains_key(&kid(ka, i)))
                .count();
            if (0..n).all(|i| Plan::embeds(a, &kid(ka, i), b, &kid(kb, i), c)) {
                return true;
            }
        }
        if mb.source || (!c.modulation && mb.moves()) {
            return false;
        }
        (0..2)
            .any(|i| b.modules.contains_key(&kid(kb, i)) && Plan::embeds(a, ka, b, &kid(kb, i), c))
    }
}

/// May a walk held to `c` stand on `x`, having started at `home`? The test on
/// the pair (seed, state): a fixed region, so rejecting outside it is the
/// symmetric constraint a lock is.
fn allowed(c: Classes, splice: bool, home: &Plan, x: &Plan) -> bool {
    if !c.knobs && home.amp != x.amp {
        return false;
    }
    // By place, without splices: what stands where the seed had a module is
    // that module.
    if c.shape && !c.swap && splice {
        return Plan::embeds(home, "node", x, "node", c)
            || Plan::embeds(x, "node", home, "node", c);
    }
    if !c.shape
        && (home.modules.len() != x.modules.len()
            || home.modules.keys().any(|k| !x.modules.contains_key(k)))
    {
        return false;
    }
    for (k, m) in &x.modules {
        let Some(h) = home.modules.get(k) else {
            if !c.modulation && m.moves() {
                return false; // a new module brings no modulator of its own
            }
            continue;
        };
        if h.same_kind(m) {
            if !h.kept_by(m, c) {
                return false;
            }
        } else {
            if !c.swap {
                return false;
            }
            // A swap keeps what moved the module it replaced, or moves
            // nothing if nothing did.
            if !c.modulation && (h.moves() || m.moves()) && h.wiring() != m.wiring() {
                return false;
            }
            if !c.knobs && !h.mods_set_alike(m) {
                return false;
            }
        }
    }
    true
}

/// What changed from `a` to `b`.
#[derive(Clone, Copy, Debug, Default)]
struct Change {
    /// Modules, counted as the app counts them: kinds netted, a kind lost and
    /// a kind gained are one change.
    modules: usize,
    gained: usize,
    lost: usize,
    /// Modulators, netted the same way.
    modulators: usize,
    /// Knobs moved by more than 0.005 on modules that stayed in place.
    knobs: usize,
    /// Selectors changed on those modules.
    selectors: usize,
    /// Places where a module became another kind.
    swapped: usize,
    /// Places only one of the two has.
    places: usize,
    /// Kept modules moved by something else than before.
    mod_kept: usize,
    /// Raw `tree_diff` entries.
    entries: usize,
}

fn changes(a: &PatchTree, b: &PatchTree) -> Change {
    let (pa, pb) = (Plan::of(a), Plan::of(b));
    let mut net: HashMap<(bool, usize), i32> = HashMap::new();
    let mut net_mod: HashMap<usize, i32> = HashMap::new();
    for (p, s) in [(&pa, -1), (&pb, 1)] {
        for m in p.modules.values() {
            *net.entry((m.source, m.kind)).or_default() += s;
            for (at, v) in &m.mods {
                if let (true, ChoiceValue::Usize(k)) = (at.ends_with("#mod"), v) {
                    if *k != 0 {
                        *net_mod.entry(*k).or_default() += s;
                    }
                }
            }
        }
    }
    let up = |m: &mut dyn Iterator<Item = i32>| {
        let v: Vec<i32> = m.collect();
        let g: i32 = v.iter().filter(|x| **x > 0).sum();
        let l: i32 = -v.iter().filter(|x| **x < 0).sum::<i32>();
        (g as usize, l as usize)
    };
    let (gained, lost) = up(&mut net.values().copied());
    let (mg, ml) = up(&mut net_mod.values().copied());
    let mut c = Change {
        modules: gained.max(lost),
        gained,
        lost,
        modulators: mg.max(ml),
        entries: auracle_grammar::tree_diff(a, b).len(),
        ..Default::default()
    };
    let mut knobs = |x: &BTreeMap<String, ChoiceValue>, y: &BTreeMap<String, ChoiceValue>| {
        for (s, v) in x {
            match (v, y.get(s)) {
                (ChoiceValue::F64(p), Some(ChoiceValue::F64(q))) => {
                    c.knobs += usize::from((p - q).abs() > 0.005);
                }
                (v, Some(w)) => c.selectors += usize::from(v != w),
                _ => {}
            }
        }
    };
    knobs(&pa.amp, &pb.amp);
    for (k, m) in &pa.modules {
        if let Some(n) = pb.modules.get(k).filter(|n| n.same_kind(m)) {
            knobs(&m.knobs, &n.knobs);
            let only: BTreeMap<_, _> = m
                .mods
                .iter()
                .filter(|(_, v)| matches!(v, ChoiceValue::F64(_)))
                .map(|(k, v)| (k.clone(), v.clone()))
                .collect();
            knobs(&only, &n.mods);
        }
    }
    for (k, m) in &pa.modules {
        match pb.modules.get(k) {
            Some(n) if n.same_kind(m) => c.mod_kept += usize::from(n.wiring() != m.wiring()),
            Some(_) => c.swapped += 1,
            None => c.places += 1,
        }
    }
    c.places += pb
        .modules
        .keys()
        .filter(|k| !pa.modules.contains_key(*k))
        .count();
    c
}

/// Every address of `tree` a lock would have to hold for only `c` to change,
/// snapshotted from the seed as the app's locks are.
fn lock_addresses(tree: &PatchTree, c: Classes) -> HashSet<String> {
    tree.to_trace()
        .choices
        .keys()
        .filter(|a| {
            let (_, _, site) = split(a.as_str());
            let free = match site {
                "leaf" => c.shape,
                "op" | "src" => c.swap || c.shape,
                "mod" | "modop" | "pairop" => c.modulation,
                _ => c.knobs,
            };
            !free
        })
        .map(|a| a.to_string())
        .collect()
}

/// The depth of every modulation slot nothing is plugged into.
fn empty_slots(tree: &PatchTree) -> Vec<String> {
    Plan::of(tree)
        .modules
        .iter()
        .filter(|(_, m)| !m.moves() && m.mods.contains_key("#mdepth"))
        .map(|(k, _)| format!("{k}#mdepth"))
        .collect()
}

/// `violates` for the rule on the pair alone: an address both states have
/// keeps its value; one only one of them has is free to come or go.
fn changes_a_locked_value(prev: &Trace, next: &Trace, locked: &HashSet<String>) -> bool {
    prev.choices.iter().any(|(a, c)| {
        locked.contains(a.as_str()) && next.choices.get(a).is_some_and(|n| n.value != c.value)
    })
}

/// A class of change as a lock set taken from the seed: what is held, and at
/// what value, plus the two rules for addresses the seed does not have.
#[derive(Clone, Debug, Default)]
struct Hold {
    /// Held wherever the state has the address (it may go with its module and
    /// comes back as it was).
    held: Held,
    /// No place is added or taken away.
    same_places: bool,
    /// A module the seed does not have moves nothing.
    no_new_wiring: bool,
}

impl Hold {
    fn of(seed: &PatchTree, c: Classes) -> Hold {
        let mut h = Hold {
            same_places: !c.shape,
            no_new_wiring: !c.modulation,
            ..Default::default()
        };
        for (a, ch) in &seed.to_trace().choices {
            let (_, _, site) = split(a.as_str());
            let free = match site {
                "leaf" => c.shape,
                "op" | "src" => c.swap,
                "mod" | "modop" | "pairop" => c.modulation,
                _ => c.knobs,
            };
            if !free {
                h.held.insert(a.clone(), ch.value.clone());
            }
        }
        h
    }
    /// The two rules, read off a state.
    fn allows(&self, t: &Trace) -> bool {
        t.choices.iter().all(|(a, c)| {
            self.held.contains_key(a)
                || !((self.same_places && a.as_str().ends_with("#leaf"))
                    || (self.no_new_wiring
                        && wires(a.as_str())
                        && !matches!(c.value, ChoiceValue::Usize(0))))
        }) && (!self.same_places
            || self
                .held
                .keys()
                .filter(|a| a.as_str().ends_with("#leaf"))
                .all(|a| t.choices.contains_key(a)))
    }
}

// ---------------------------------------------------------------- the walk

/// What a state is worth before the seed has a say.
#[derive(Clone)]
enum Worth {
    /// The posterior's mean utility, plus κ of its spread.
    Taste(Arc<TastePosterior>, f64),
    /// Vetted or not: an offer before the first fit.
    Vet,
    /// Unheard: the grammar prior, tilted by this much a module
    /// (`splicecheck`, `heldcheck`).
    Free(f64),
    /// Two tastes, each under its own scale and in units of its own pool.
    Duo(Arc<[Side; 2]>, bool),
}

/// One of two tastes: its posterior, its scale, its pool's mean and spread.
struct Side {
    posterior: Arc<TastePosterior>,
    sz: Arc<Standardizer>,
    mean: f64,
    sd: f64,
}

impl Side {
    fn z(&self, raw: &[f64]) -> f64 {
        (self.posterior.utility_mix(&self.sz.transform(raw)).0 - self.mean) / self.sd
    }
}

#[derive(Default)]
struct Counts {
    /// Proposals refused before a render.
    refused: AtomicUsize,
    /// Proposals rendered (on a cold memo).
    heard: AtomicUsize,
    /// Proposals so far out that the near pull had reached its floor.
    floored: AtomicUsize,
}

#[derive(Clone)]
struct Steered {
    worth: Worth,
    sz: Arc<Standardizer>,
    phrase: PhraseSpec,
    memo: RenderMemo,
    home: Arc<Plan>,
    home_z: Arc<Vec<f64>>,
    dist: Dist,
    /// Where the pull stops growing: `OWN_FLOOR`, or never.
    floor: f64,
    mods: Option<usize>,
    cls: Option<Classes>,
    splice: bool,
    held: Arc<Vec<(Address, ChoiceValue)>>,
    hold: Option<Arc<Hold>>,
    home_tree: Arc<PatchTree>,
    counts: Arc<Counts>,
}

fn distance(m: Metric, a: &[f64], b: &[f64]) -> f64 {
    let n = if m == Metric::Heard { N_AUDIO } else { a.len() };
    a[..n]
        .iter()
        .zip(&b[..n])
        .map(|(x, y)| (x - y) * (x - y))
        .sum::<f64>()
        .sqrt()
}

impl fugue_evo::fitness::traits::Fitness for Steered {
    type Genome = PatchTree;
    type Value = f64;

    fn evaluate(&self, x: &PatchTree) -> f64 {
        // What a state may hold is read off the term, so it is refused here,
        // inside the target and before the render: a refused step costs one
        // run of the grammar program and no sound.
        if let Some(c) = self.cls {
            if !allowed(c, self.splice, &self.home, &Plan::of(x)) {
                self.counts.refused.fetch_add(1, Ordering::Relaxed);
                return f64::NEG_INFINITY;
            }
        }
        if !self.held.is_empty() {
            let t = x.to_trace();
            if self
                .held
                .iter()
                .any(|(a, v)| t.choices.get(a).is_none_or(|c| c.value != *v))
            {
                self.counts.refused.fetch_add(1, Ordering::Relaxed);
                return f64::NEG_INFINITY;
            }
        }
        if let Some(h) = &self.hold {
            if !h.allows(&x.to_trace()) {
                self.counts.refused.fetch_add(1, Ordering::Relaxed);
                return f64::NEG_INFINITY;
            }
        }
        if let Some(k) = self.mods {
            if changes(&self.home_tree, x).modules > k {
                self.counts.refused.fetch_add(1, Ordering::Relaxed);
                return f64::NEG_INFINITY;
            }
        }
        if let Worth::Free(k) = self.worth {
            return k * Plan::of(x).modules.len() as f64;
        }
        self.counts.heard.fetch_add(1, Ordering::Relaxed);
        let Ok((cf, _)) = featurize_memo(x, &self.phrase, &self.memo, false) else {
            // Nothing measured, so nothing says it is inside.
            return if matches!(self.dist, Dist::Ball(..)) {
                f64::NEG_INFINITY
            } else {
                QUARANTINE_FITNESS
            };
        };
        let raw = cf.features.phi();
        let z = self.sz.transform(&raw);
        let u = match &self.worth {
            Worth::Taste(p, kappa) => {
                let (m, s) = p.utility_mix(&z);
                m + kappa * s
            }
            Worth::Vet | Worth::Free(_) => 0.0,
            Worth::Duo(s, lower) => {
                let (a, b) = (s[0].z(&raw), s[1].z(&raw));
                if *lower {
                    a.min(b)
                } else {
                    0.5 * (a + b)
                }
            }
        };
        let d = |m: Metric| distance(m, &self.home_z, &z);
        match self.dist {
            Dist::None => u,
            Dist::Ball(m, r) => {
                if d(m) <= r {
                    u
                } else {
                    f64::NEG_INFINITY
                }
            }
            Dist::Spring(m, g) => {
                let pull = 0.5 * g * d(m).powi(2);
                if pull >= OWN_FLOOR {
                    self.counts.floored.fetch_add(1, Ordering::Relaxed);
                }
                u - pull.min(self.floor)
            }
            Dist::Away(m, g, cap) => u + g * d(m).min(cap),
            Dist::Ring(m, at, g) => u - (0.5 * g * (d(m) - at).powi(2)).min(25.0),
        }
    }
}

/// What a walk needs besides its arm and its seed.
#[derive(Clone)]
struct Ground {
    prior: PatchGrammarPrior,
    beta: f64,
    steps: usize,
    worth: Worth,
    sz: Arc<Standardizer>,
    phrase: PhraseSpec,
    memo: RenderMemo,
    /// What the distance is measured from, when it is not the seed.
    target: Option<Arc<Vec<f64>>>,
}

impl Ground {
    fn of(ctx: &WalkContext, steps: usize, memo: &RenderMemo) -> Ground {
        Ground {
            prior: ctx.prior.clone(),
            beta: ctx.beta,
            steps,
            worth: Worth::Taste(Arc::clone(&ctx.posterior), 0.0),
            sz: Arc::clone(&ctx.standardizer),
            phrase: ctx.phrase.clone(),
            memo: memo.clone(),
            target: None,
        }
    }
    fn z(&self, t: &PatchTree) -> Option<Vec<f64>> {
        let (cf, _) = featurize_memo(t, &self.phrase, &self.memo, false).ok()?;
        Some(self.sz.transform(&cf.features.phi()))
    }
}

#[derive(Default, Clone)]
struct Walked {
    child: Option<PatchTree>,
    proposed: usize,
    refused: usize,
    heard: usize,
    accepted: usize,
    /// Proposals past the near pull's floor, and states a walk stood on there.
    floored: usize,
    stood: usize,
}

type Chain = EvolutionChain<HeldGrammar, FactorFitness<Steered>>;

/// Insert one module drawn from the grammar above a random module (which
/// becomes its first input), or take one out and close the gap with its first
/// input; what hung on a removed module's second input goes with it.
/// Reversible jump, exact: the new sites are drawn from the prior, and the
/// two directions' choices are counted in the ratio.
fn splice_step(
    model: &EvolutionModel<HeldGrammar, FactorFitness<Steered>>,
    trace: &Trace,
    rng: &mut StdRng,
) -> Option<(PatchTree, Trace)> {
    let places = |t: &Trace, sources: bool| -> Vec<String> {
        t.choices
            .iter()
            .filter_map(
                |(a, c)| match (a.as_str().strip_suffix("#leaf"), &c.value) {
                    (Some(k), ChoiceValue::Bool(leaf)) if sources || !leaf => Some(k.to_string()),
                    _ => None,
                },
            )
            .collect()
    };
    let insert = rng.gen_bool(0.5);
    let from = places(trace, insert);
    if from.is_empty() {
        return None;
    }
    let k = from[auracle_grammar::rng::gen_index(rng, from.len())].clone();
    let under = |a: &str, p: &str| {
        a.strip_prefix(p)
            .is_some_and(|r| r.starts_with('/') || r.starts_with('#'))
    };
    let mut base = Trace::default();
    let leaf = format!("{k}#leaf");
    let mut gone = 0.0; // log prior density of what a removal takes out
    let first = format!("{k}/0");
    for (a, c) in &trace.choices {
        let a = a.as_str();
        let to = if !under(a, &k) {
            a.to_string()
        } else if insert {
            format!("{first}{}", &a[k.len()..])
        } else if under(a, &first) {
            format!("{k}{}", &a[first.len()..])
        } else {
            if a != leaf {
                gone += c.logp;
            }
            continue;
        };
        base.insert_choice(Address::new(to), c.value.clone(), 0.0);
    }
    if insert {
        base.insert_choice(Address::new(leaf), ChoiceValue::Bool(false), 0.0);
    }
    let (g, t, report) = score_given_trace_reconciled(base, rng, (model.target_model())()).ok()?;
    if !report.vanished_addresses.is_empty() || (!insert && !report.fresh_addresses.is_empty()) {
        return None;
    }
    let born: f64 = report
        .fresh_addresses
        .iter()
        .filter_map(|a| t.choices.get(a).map(|c| c.logp))
        .sum();
    let back = places(&t, !insert).len().max(1);
    let log_alpha = t.total_log_weight() - trace.total_log_weight()
        + ((from.len() as f64).ln() - (back as f64).ln())
        + if insert { -born } else { gone };
    (log_alpha >= 0.0 || rng.gen::<f64>() < log_alpha.exp()).then_some((g, t))
}

/// `walk::walk_on`, with the arm's hooks.
fn walk(g: &Ground, arm: &Arm, seed: &PatchTree, rng: &mut StdRng) -> Walked {
    let mut out = Walked::default();
    let Some(home_z) = g.z(seed) else { return out };
    let home_z = g.target.as_deref().cloned().unwrap_or(home_z);
    let counts = Arc::new(Counts::default());
    let worth = match (&g.worth, arm.ucb) {
        (Worth::Taste(p, _), k) if k != 0.0 => Worth::Taste(Arc::clone(p), k),
        (w, _) => w.clone(),
    };
    let mut locked: HashSet<String> = arm
        .lock
        .map(|c| lock_addresses(seed, c))
        .unwrap_or_default();
    if let Some(share) = arm.locked {
        // From a stream of its own, so the walk's randomness stays paired.
        let mut own = StdRng::seed_from_u64(seed.site_count() as u64 ^ 0x10C4ED);
        locked.extend(
            seed.to_trace()
                .choices
                .keys()
                .filter(|_| own.gen_bool(share))
                .map(|a| a.to_string()),
        );
    }
    let mut hold = arm.hold.map(|c| Hold::of(seed, c));
    if arm.slots {
        for a in empty_slots(seed) {
            locked.remove(&a);
            if let Some(h) = &mut hold {
                h.held.remove(&Address::new(a));
            }
        }
    }
    let hold = hold.map(Arc::new);
    locked.extend(seed.player_sites());
    let at: Vec<(Address, ChoiceValue)> = seed
        .to_trace()
        .choices
        .iter()
        .filter(|(a, _)| locked.contains(a.as_str()))
        .map(|(a, c)| (a.clone(), c.value.clone()))
        .collect();
    let conditioned = arm.held || hold.is_some();
    // What the program observes: nothing on today's walk, the locks on
    // `held`, the class's sites on `hold`.
    let mut observed = Held::new();
    if conditioned {
        observed.extend(at.iter().cloned());
    }
    if let Some(h) = &hold {
        observed.extend(h.held.clone());
    }
    let early = arm.early || conditioned;
    let steered = Steered {
        worth,
        sz: Arc::clone(&g.sz),
        phrase: g.phrase.clone(),
        memo: g.memo.clone(),
        home: Arc::new(Plan::of(seed)),
        home_z: Arc::new(home_z.clone()),
        dist: arm.dist,
        floor: if arm.bare { f64::INFINITY } else { OWN_FLOOR },
        mods: arm.mods,
        cls: arm.cls,
        splice: arm.splice > 0.0,
        held: Arc::new(if early { at } else { vec![] }),
        hold: hold.clone(),
        home_tree: Arc::new(seed.clone()),
        counts: Arc::clone(&counts),
    };
    let prior = HeldGrammar::new(g.prior.clone(), observed);
    let model = EvolutionModel::new(prior, steered).with_beta(arm.beta.unwrap_or(g.beta));
    let mut chain: Chain = EvolutionChain::new(model);
    if let Some(w) = arm.knobw {
        for (a, c) in &seed.to_trace().choices {
            if let ChoiceValue::F64(v) = c.value {
                chain = chain.override_site(
                    a.clone(),
                    SiteProposal::Reflect {
                        lower: (v - w).max(0.0),
                        upper: (v + w).min(1.0 - 1e-9),
                    },
                );
            }
        }
    }
    let Some(mut trace) = chain.init_from(seed) else {
        return out;
    };
    let steps = arm.steps.unwrap_or(g.steps);
    let total = trace.choices.len().max(1);
    let held = trace
        .choices
        .keys()
        .filter(|a| locked.contains(a.as_str()))
        .count();
    let factor = if arm.cap > 0.0 {
        (total as f64 / (total - held).max(1) as f64).min(arm.cap)
    } else {
        1.0
    };
    let (want, most) = arm
        .heard
        .unwrap_or((usize::MAX, (steps as f64 * factor).ceil() as usize));
    counts.heard.store(0, Ordering::Relaxed);
    let mut visited: Vec<(PatchTree, f64)> = vec![(seed.clone(), trace.total_log_weight())];
    while out.proposed < most && counts.heard.load(Ordering::Relaxed) < want {
        out.proposed += 1;
        let step = if arm.splice > 0.0 && rng.gen_bool(arm.splice) {
            splice_step(chain.model(), &trace, rng)
        } else {
            chain
                .step_scored(&mut *rng, &trace)
                .map(|(t, tr, _)| (t, tr))
        };
        let Some((t, tr)) = step else { continue };
        let broke = if arm.pair {
            changes_a_locked_value(&trace, &tr, &locked)
        } else {
            violates(&trace, &tr, &locked)
        };
        if broke {
            continue;
        }
        out.accepted += 1;
        visited.push((t, tr.total_log_weight()));
        trace = tr;
    }
    out.refused = counts.refused.load(Ordering::Relaxed);
    out.heard = counts.heard.load(Ordering::Relaxed);
    out.floored = counts.floored.load(Ordering::Relaxed);
    if let Dist::Spring(m, k) = arm.dist {
        out.stood = visited
            .iter()
            .filter_map(|x| g.z(&x.0))
            .filter(|z| 0.5 * k * distance(m, &home_z, z).powi(2) >= OWN_FLOOR)
            .count();
    }
    let within = |t: &PatchTree, m: Metric, lo: f64, hi: f64| {
        g.z(t)
            .map(|z| distance(m, &home_z, &z))
            .is_some_and(|d| d > lo && d <= hi)
    };
    let top = |v: Vec<&(PatchTree, f64)>| {
        v.into_iter()
            .rev()
            .max_by(|a, b| a.1.total_cmp(&b.1))
            .map(|x| x.0.clone())
    };
    let mut end = match arm.pick {
        Pick::Last => visited.last().map(|x| x.0.clone()),
        Pick::Best => top(visited.iter().collect()),
        Pick::LastIn(m, lo, hi) => visited
            .iter()
            .rev()
            .find(|x| within(&x.0, m, lo, hi))
            .map(|x| x.0.clone()),
        Pick::BestIn(m, lo, hi) => {
            top(visited.iter().filter(|x| within(&x.0, m, lo, hi)).collect())
        }
    };
    if let Some(t) = &mut end {
        t.clamp_domains();
    }
    out.child = end.filter(|t| t != seed);
    out
}

/// The refusal outside the step that a lock was before #668.
fn violates(prev: &Trace, next: &Trace, locked: &HashSet<String>) -> bool {
    if locked.is_empty() {
        return false;
    }
    prev.choices.iter().any(|(a, c)| {
        locked.contains(a.as_str()) && next.choices.get(a).is_none_or(|n| n.value != c.value)
    }) || next
        .choices
        .keys()
        .any(|a| locked.contains(a.as_str()) && !prev.choices.contains_key(a))
}

/// A walk under the arm, whatever kind of walk the arm asks for.
fn go(e: &Engine, g: &Ground, arm: &Arm, seed: &PatchTree, rng_seed: u64) -> Walked {
    let mut rng = StdRng::seed_from_u64(rng_seed);
    if let Some(sigma) = arm.drift {
        let steps = arm.steps.unwrap_or(g.steps);
        let child = e.drift(&mut rng, seed, &[], steps, sigma).ok();
        return Walked {
            child,
            proposed: steps,
            heard: steps,
            ..Default::default()
        };
    }
    if let (Some(gamma), Worth::Taste(p, _), Some(z)) = (arm.toward, &g.worth, g.z(seed)) {
        let steps = arm.steps.unwrap_or(g.steps);
        let ctx = WalkContext {
            prior: g.prior.clone(),
            posterior: Arc::clone(p),
            standardizer: Arc::clone(&g.sz),
            phrase: g.phrase.clone(),
            beta: arm.beta.unwrap_or(g.beta),
            refine_keep: auracle_session::RefineKeep::Last,
            toward: Some(auracle_session::Toward {
                observed: (0..N_AUDIO).collect(),
                target: g.target.as_deref().unwrap_or(&z)[..N_AUDIO].to_vec(),
                gamma,
            }),
        };
        let job = WalkJob {
            generation: 0,
            index: 0,
            parent_id: 0,
            seed: seed.clone(),
            locked: arm
                .lock
                .map(|c| lock_addresses(seed, c).into_iter().collect())
                .unwrap_or_default(),
            kept: arm
                .hold
                .map(|c| lock_addresses(seed, c).into_iter().collect())
                .unwrap_or_default(),
            steps,
            rng_seed,
        };
        return Walked {
            child: run_walk(&ctx, &job, &g.memo).child,
            proposed: steps,
            heard: steps,
            ..Default::default()
        };
    }
    if arm.thompson {
        if let Worth::Taste(p, k) = &g.worth {
            // One draw of the posterior, from a stream of its own, so the
            // walk's own randomness stays paired with every other arm's.
            let mut own = StdRng::seed_from_u64(rng_seed ^ 0x5EE_D0F7_A57E);
            let i = auracle_grammar::rng::gen_index(&mut own, p.samples.len());
            let one = TastePosterior {
                cfg: p.cfg.clone(),
                samples: vec![p.samples[i].clone()],
                weights: vec![1.0],
            };
            let g = Ground {
                worth: Worth::Taste(Arc::new(one), *k),
                ..g.clone()
            };
            return walk(&g, arm, seed, &mut rng);
        }
    }
    walk(g, arm, seed, &mut rng)
}

// ---------------------------------------------------------------- listeners

fn theta(w: &[(&str, f64)]) -> Vec<f64> {
    let names = Features::phi_names();
    let mut t = vec![0.0; names.len()];
    for (n, v) in w {
        let i = names
            .iter()
            .position(|x| x.split(':').next() == Some(*n))
            .unwrap_or_else(|| panic!("no feature {n}"));
        t[i] = *v;
    }
    t
}

/// `search_health`'s listener, the one ADR-028's climb used.
fn ground_truth() -> Vec<f64> {
    theta(&[
        ("centroid_mean", 2.0),
        ("flatness_mean", -1.5),
        ("attack_s", -1.5),
        ("bass_fraction", 1.0),
        ("n_filter", 0.8),
        ("tail_ratio", 0.6),
    ])
}

enum Listener {
    One(SyntheticUser),
    Many(MixtureSyntheticUser),
}

impl Listener {
    fn linear(theta: Vec<f64>) -> Listener {
        Listener::One(SyntheticUser {
            theta,
            tau: 0.0,
            cuts: vec![-2.0, -0.9, 0.0, 0.9, 2.0],
        })
    }
    fn u(&self, z: &[f64]) -> f64 {
        match self {
            Listener::One(u) => u.utility(z),
            Listener::Many(u) => u.utility(z),
        }
    }
    fn picks_a(&self, rng: &mut StdRng, a: &[f64], b: &[f64]) -> bool {
        match self {
            Listener::One(u) => u.duel(rng, a, b),
            Listener::Many(u) => u.duel(rng, a, b),
        }
    }
}

struct Study {
    r: Standardizer,
    seeds: Vec<u64>,
    arms: Vec<Arm>,
}

fn config(pool: usize) -> SessionConfig {
    SessionConfig {
        pool_size: pool,
        mcmc_samples: 3_000,
        mcmc_warmup: 900,
        ..Default::default()
    }
}

/// `n` picks by `who`, scored on the reference scale, then a refit.
fn vote(e: &mut Engine, rng: &mut StdRng, who: &Listener, r: &Standardizer, n: usize) {
    for _ in 0..n {
        let Some((a, b)) = e.next_duel(rng) else {
            break;
        };
        let z = |c: &Candidate| r.transform(&c.features.phi());
        let p = who.picks_a(rng, &z(&e.pool[a]), &z(&e.pool[b]));
        e.record_duel(a, b, p);
    }
    e.fit_posterior(rng);
}

/// A pool of 48, sixty picks, four fits: where every arm starts.
fn taught(seed: u64, who: &Listener, r: &Standardizer, memo: usize) -> (Engine, StdRng) {
    let mut rng = StdRng::seed_from_u64(seed);
    let mut e = Engine::new(PatchGrammarPrior::default(), config(48));
    if memo > 0 {
        e.set_memo(RenderMemo::new(memo, 0));
    }
    e.begin_session();
    e.fill_pool(&mut rng);
    for _ in 0..4 {
        vote(&mut e, &mut rng, who, r, 15);
    }
    (e, rng)
}

// ---------------------------------------------------------------- numbers

fn mean(v: &[f64]) -> f64 {
    v.iter().sum::<f64>() / v.len().max(1) as f64
}
fn median(v: &[f64]) -> f64 {
    let mut s = v.to_vec();
    s.sort_by(f64::total_cmp);
    if s.is_empty() {
        f64::NAN
    } else {
        s[s.len() / 2]
    }
}
fn pairs(zs: &[Vec<f64>], m: Metric) -> Vec<f64> {
    let mut v = vec![];
    for i in 0..zs.len() {
        for j in 0..i {
            v.push(distance(m, &zs[i], &zs[j]));
        }
    }
    v
}
fn nearest(zs: &[Vec<f64>], m: Metric) -> Vec<f64> {
    (0..zs.len())
        .map(|i| {
            (0..zs.len())
                .filter(|j| *j != i)
                .map(|j| distance(m, &zs[i], &zs[j]))
                .fold(f64::INFINITY, f64::min)
        })
        .collect()
}
fn rank(v: &[f64]) -> Vec<f64> {
    let mut o: Vec<usize> = (0..v.len()).collect();
    o.sort_by(|&a, &b| v[a].total_cmp(&v[b]));
    let mut r = vec![0.0; v.len()];
    for (k, i) in o.into_iter().enumerate() {
        r[i] = k as f64;
    }
    r
}
fn spearman(a: &[f64], b: &[f64]) -> f64 {
    let (a, b) = (rank(a), rank(b));
    let (ma, mb) = (mean(&a), mean(&b));
    let (mut p, mut q, mut r) = (0.0, 0.0, 0.0);
    for (x, y) in a.iter().zip(&b) {
        p += (x - ma) * (y - mb);
        q += (x - ma).powi(2);
        r += (y - mb).powi(2);
    }
    p / (q * r).sqrt().max(1e-12)
}

/// CPU seconds this thread has used.
fn cpu() -> f64 {
    #[repr(C)]
    struct Ts {
        s: i64,
        n: i64,
    }
    extern "C" {
        fn clock_gettime(id: i32, t: *mut Ts) -> i32;
    }
    let id = if cfg!(target_os = "macos") { 16 } else { 3 };
    let mut t = Ts { s: 0, n: 0 };
    // SAFETY: a plain libc call into a struct of its own layout.
    unsafe { clock_gettime(id, &mut t) };
    t.s as f64 + t.n as f64 * 1e-9
}

/// Run `f` over the seeds on `THREADS` threads, printing each seed's rows as
/// it ends.
fn each_seed(seeds: &[u64], f: impl Fn(u64) -> String + Sync) {
    let n: usize = std::env::var("THREADS")
        .ok()
        .and_then(|v| v.parse().ok())
        .unwrap_or(6);
    let next = AtomicUsize::new(0);
    let say = Mutex::new(());
    std::thread::scope(|s| {
        for _ in 0..n {
            std::thread::Builder::new()
                .stack_size(64 << 20)
                .spawn_scoped(s, || loop {
                    let i = next.fetch_add(1, Ordering::Relaxed);
                    let Some(&seed) = seeds.get(i) else { break };
                    let rows = f(seed);
                    let _one = say.lock().unwrap();
                    print!("{rows}");
                    use std::io::Write;
                    std::io::stdout().flush().unwrap();
                })
                .unwrap();
        }
    });
}

// ---------------------------------------------------------------- measurements

/// Where a child landed, as columns.
struct Scale<'a> {
    r: &'a Standardizer,
    sz: &'a Standardizer,
    /// Raw φ of the pool sounds a distance is ranked against.
    pool: Vec<Vec<f64>>,
}

const COLUMNS: &str = "set\tseed\trow\tarm\tchild\td18\td44\tr18\tr44\tnear18\tnear44\tnear44e\tnear44o\tdu_true\tdu_fit\tu_parent\tu_child\tmodules\tgained\tlost\tmodulators\tknobs\tselectors\tswapped\tplaces\tmodkept\tentries\tproposed\trefused\theard\taccepted\tleak\tslots\tdeaf\tknobdiff\tprobed\tinaudible\tfit_heard\ttrue_heard\ttopc\ttopz\ttopshare\todds\tfloored\tstood";

#[allow(clippy::too_many_arguments)]
fn row(
    set: &str,
    seed: u64,
    i: usize,
    arm: &Arm,
    g: &Ground,
    s: &Scale,
    who: &Listener,
    parent: &PatchTree,
    w: &Walked,
) -> String {
    let phi = |t: &PatchTree| {
        featurize_memo(t, &g.phrase, &g.memo, false)
            .ok()
            .map(|(c, _)| c.features.phi())
    };
    let head = format!("{set}\t{seed:x}\t{i}\t{}", arm.name);
    let tail = format!("{}\t{}\t{}\t{}", w.proposed, w.refused, w.heard, w.accepted);
    let (Some(p), Some(c), Some(child)) = (
        phi(parent),
        w.child.as_ref().and_then(phi),
        w.child.as_ref(),
    ) else {
        return format!(
            "{head}\t0{}\t{tail}\t0{}\n",
            "\tnan".repeat(22),
            "\tnan".repeat(13)
        );
    };
    let (ps, cs) = (s.sz.transform(&p), s.sz.transform(&c));
    let (pr, cr) = (s.r.transform(&p), s.r.transform(&c));
    // The share of the pool's sounds nearer the seed than the child is, over
    // the whole pool or one half of it.
    let near = |m: Metric, half: Option<usize>| {
        let d = distance(m, &ps, &cs);
        let others: Vec<f64> = s
            .pool
            .iter()
            .enumerate()
            .filter(|(i, x)| **x != p && half.is_none_or(|h| i % 2 == h))
            .map(|(_, x)| distance(m, &ps, &s.sz.transform(x)))
            .collect();
        others.iter().filter(|x| **x < d).count() as f64 / others.len().max(1) as f64
    };
    let fit = |z: &[f64]| match &g.worth {
        Worth::Taste(p, _) => p.utility_mix(z).0,
        _ => 0.0,
    };
    let ch = changes(parent, child);
    let quiet = Quiet::of(g, parent, child, &c);
    // How much of a rise is for what is heard: the audio coordinates' part of
    // it, averaged over the two orders of moving them and the structural ones.
    let heard_part = |u: &dyn Fn(&[f64]) -> f64, a: &[f64], b: &[f64]| {
        let mix = |x: &[f64], y: &[f64]| [&x[..N_AUDIO], &y[N_AUDIO..]].concat();
        0.5 * ((u(&mix(b, a)) - u(a)) + (u(b) - u(&mix(a, b))))
    };
    let (fit_heard, true_heard) = (
        heard_part(&|z| fit(z), &ps, &cs),
        heard_part(&|z| who.u(z), &pr, &cr),
    );
    // The coordinate that makes most of the distance. A child past 12 is said
    // in full: what it reads there, and what the pool does.
    let top = (0..N_AUDIO)
        .max_by(|&i, &j| (cs[i] - ps[i]).abs().total_cmp(&(cs[j] - ps[j]).abs()))
        .unwrap();
    if distance(Metric::Heard, &ps, &cs) > 12.0 {
        let mut all: Vec<f64> = s.pool.iter().map(|x| x[top]).collect();
        all.sort_by(f64::total_cmp);
        eprintln!(
            "far\t{set}\t{seed:x}\t{i}\t{}\t{}\tparent {:.5} child {:.5} pool {:.5} {:.5} {:.5} spread {:.5}\n  parent {}\n  child {}",
            arm.name,
            Features::phi_names()[top],
            p[top],
            c[top],
            all[0],
            all[all.len() / 2],
            all[all.len() - 1],
            s.sz.std[top],
            parent.to_sexpr(),
            child.to_sexpr()
        );
    }
    let share = (cs[top] - ps[top]).powi(2) / distance(Metric::Heard, &ps, &cs).powi(2).max(1e-12);
    let last = format!(
        "{fit_heard:.4}\t{true_heard:.4}\t{}\t{:.3}\t{share:.3}\t{:.4}\t{}\t{}",
        Features::phi_names()[top].split(':').next().unwrap_or(""),
        cs[top] - ps[top],
        match &g.worth {
            Worth::Taste(p, _) => p.prob_prefers(&cs, &ps),
            _ => 0.5,
        },
        w.floored,
        w.stood,
    );
    let leak = arm
        .cls
        .or(arm.lock)
        .is_some_and(|k| !allowed(k, arm.splice > 0.0, &Plan::of(parent), &Plan::of(child)));
    format!(
        "{head}\t1\t{:.4}\t{:.4}\t{:.4}\t{:.4}\t{:.4}\t{:.4}\t{:.4}\t{:.4}\t{:.4}\t{:.4}\t{:.4}\t{:.4}\t{}\t{}\t{}\t{}\t{}\t{}\t{}\t{}\t{}\t{}\t{tail}\t{}\t{quiet}\t{last}\n",
        distance(Metric::Heard, &ps, &cs),
        distance(Metric::Map, &ps, &cs),
        distance(Metric::Heard, &pr, &cr),
        distance(Metric::Map, &pr, &cr),
        near(Metric::Heard, None),
        near(Metric::Map, None),
        near(Metric::Map, Some(0)),
        near(Metric::Map, Some(1)),
        who.u(&cr) - who.u(&pr),
        fit(&cs) - fit(&ps),
        who.u(&pr),
        who.u(&cr),
        ch.modules,
        ch.gained,
        ch.lost,
        ch.modulators,
        ch.knobs,
        ch.selectors,
        ch.swapped,
        ch.places,
        ch.mod_kept,
        ch.entries,
        u8::from(leak),
    )
}

/// What of a child's change nobody hears.
struct Quiet {
    /// Modulation slots whose modulator changed, and those of them left at
    /// depth 0, where nothing plugged in can be heard.
    slots: usize,
    deaf: usize,
    /// Knobs that differ on modules both have, of one kind in one place.
    knobs: usize,
    /// Changes undone one at a time (a knob, or a slot's whole modulator), and
    /// those whose undoing leaves the child's audio φ as it was. Only with
    /// `DEAF=1`: each is a render.
    probed: usize,
    inaudible: usize,
}

impl Quiet {
    fn of(g: &Ground, parent: &PatchTree, child: &PatchTree, child_phi: &[f64]) -> Quiet {
        let (a, b) = (Plan::of(parent), Plan::of(child));
        // Each change's addresses, to be put back as the parent had them.
        let mut groups: Vec<Vec<String>> = vec![];
        let (mut slots, mut deaf, mut knobs) = (0, 0, 0);
        let (was, is) = (parent.to_trace(), child.to_trace());
        for (k, m) in &a.modules {
            let Some(n) = b.modules.get(k).filter(|n| n.same_kind(m)) else {
                continue;
            };
            for (s, v) in &m.knobs {
                if n.knobs.get(s).is_some_and(|w| w != v) {
                    knobs += 1;
                    groups.push(vec![format!("{k}#{s}")]);
                }
            }
            if m.wiring() != n.wiring() {
                slots += 1;
                deaf += usize::from(matches!(
                    n.mods.get("#mdepth"),
                    Some(ChoiceValue::F64(d)) if *d <= 0.0
                ));
                let (site, below) = (format!("{k}/m#"), format!("{k}/m/"));
                groups.push(
                    was.choices
                        .keys()
                        .chain(is.choices.keys())
                        .map(|a| a.to_string())
                        .filter(|a| a.starts_with(&site) || a.starts_with(&below))
                        .collect(),
                );
                continue;
            }
            for (s, v) in m.mods.iter().filter(|(s, _)| !wires(s)) {
                if n.mods.get(s).is_some_and(|w| w != v) {
                    knobs += 1;
                    groups.push(vec![if s == "#mdepth" {
                        format!("{k}#mdepth")
                    } else {
                        format!("{k}/{s}")
                    }]);
                }
            }
        }
        for (s, v) in &a.amp {
            if b.amp.get(s).is_some_and(|w| w != v) {
                knobs += 1;
                groups.push(vec![format!("amp#{s}")]);
            }
        }
        let (mut probed, mut inaudible) = (0, 0);
        if std::env::var("DEAF").is_ok_and(|v| v == "1") {
            for group in &groups {
                let mut t = is.clone();
                for a in group {
                    let a = Address::new(a.clone());
                    match was.choices.get(&a) {
                        Some(c) => t.choices.insert(a, c.clone()),
                        None => t.choices.remove(&a),
                    };
                }
                let Ok(x) = <PatchTree as TraceGenome>::from_trace(&t) else {
                    continue;
                };
                if let Ok((cf, _)) = featurize_memo(&x, &g.phrase, &g.memo, false) {
                    probed += 1;
                    inaudible += usize::from(cf.features.phi()[..N_AUDIO] == child_phi[..N_AUDIO]);
                }
            }
        }
        Quiet {
            slots,
            deaf,
            knobs,
            probed,
            inaudible,
        }
    }
}

impl std::fmt::Display for Quiet {
    fn fmt(&self, f: &mut std::fmt::Formatter) -> std::fmt::Result {
        write!(
            f,
            "{}\t{}\t{}\t{}\t{}",
            self.slots, self.deaf, self.knobs, self.probed, self.inaudible
        )
    }
}

/// One walk a parent under every arm, from the same parents with the same
/// randomness, admitting nothing. Three sets of parents: `top` (the ten a
/// generation would take from a dealt pool), `bred` (the ten it would take
/// after three generations with picks between), `preset` (ten presets).
fn census(st: &Study) {
    println!("{COLUMNS}");
    let sets: Vec<String> = std::env::var("SETS")
        .unwrap_or("top".into())
        .split(',')
        .map(String::from)
        .collect();
    let who = Listener::linear(ground_truth());
    each_seed(&st.seeds, |seed| {
        let (mut e, mut rng) = taught(seed, &who, &st.r, 60_000);
        let mut out = String::new();
        for set in &sets {
            if set == "bred" {
                for gen in 0..3 {
                    if gen > 0 {
                        vote(&mut e, &mut rng, &who, &st.r, 12);
                    }
                    e.refine(&mut rng);
                }
                vote(&mut e, &mut rng, &who, &st.r, 12);
            }
            let ctx = e.walk_context().expect("taught");
            let g = Ground::of(&ctx, e.cfg.refine_steps, e.memo());
            let scale = Scale {
                r: &st.r,
                sz: &ctx.standardizer,
                pool: e.pool.iter().map(|c| c.features.phi()).collect(),
            };
            let parents: Vec<PatchTree> = if set == "preset" {
                let bank = preset_bank();
                let mut pick = StdRng::seed_from_u64(seed ^ 0x9E3E7);
                (0..10)
                    .map(|_| {
                        bank[auracle_grammar::rng::gen_index(&mut pick, bank.len())]
                            .tree
                            .clone()
                    })
                    .filter(|t| t.player_sites().is_empty() && g.z(t).is_some())
                    .collect()
            } else {
                e.ranked()
                    .iter()
                    .take(10)
                    .map(|&(i, _, _)| e.pool[i].tree.clone())
                    .collect()
            };
            let zs: Vec<Vec<f64>> = scale.pool.iter().map(|p| scale.sz.transform(p)).collect();
            for (m, n) in [(Metric::Heard, "18"), (Metric::Map, "44")] {
                eprintln!(
                    "anchor\t{set}\t{seed:x}\t{n}\t{:.3}\t{:.3}",
                    median(&pairs(&zs, m)),
                    median(&nearest(&zs, m))
                );
            }
            for (i, p) in parents.iter().enumerate() {
                let rs = auracle_session::walk_seed(seed ^ 0xC0DE, i as u64);
                nudges(&g, p, rs, &format!("{set}\t{seed:x}\t{i}"));
                for arm in &st.arms {
                    let w = go(&e, &g, arm, p, rs);
                    out += &row(set, seed, i, arm, &g, &scale, &who, p, &w);
                }
            }
        }
        out
    });
}

/// How far one hand on one knob goes: three live knobs, a tenth and a
/// quarter of their travel.
fn nudges(g: &Ground, t: &PatchTree, seed: u64, tag: &str) {
    let knobs = live_knobs(t, g.phrase.sample_rate);
    let Some(home) = g.z(t) else { return };
    let mut rng = StdRng::seed_from_u64(seed ^ 0x4D6E);
    for _ in 0..3.min(knobs.len()) {
        let (a, v) = &knobs[auracle_grammar::rng::gen_index(&mut rng, knobs.len())];
        for by in [0.1, 0.25] {
            let to = if v + by < 1.0 { v + by } else { v - by };
            let Ok(x) =
                auracle_grammar::set_param(t, a, auracle_grammar::ParamValue::Continuous(to))
            else {
                continue;
            };
            if let Some(z) = g.z(&x) {
                eprintln!(
                    "nudge\t{tag}\t{by}\t{:.4}\t{:.4}",
                    distance(Metric::Heard, &home, &z),
                    distance(Metric::Map, &home, &z)
                );
            }
        }
    }
}

/// PERFORM's OFFER: the same walk at 20 steps on the sound in hand, from four
/// presets and four pool sounds a seed, before the first fit and after it.
fn offers(st: &Study) {
    println!("{COLUMNS}");
    let who = Listener::linear(ground_truth());
    each_seed(&st.seeds, |seed| {
        let (e, _) = taught(seed, &who, &st.r, 60_000);
        let ctx = e.walk_context().expect("taught");
        let after = Ground::of(&ctx, 20, e.memo());
        let before = Ground {
            prior: PatchGrammarPrior::default(),
            worth: Worth::Vet,
            ..after.clone()
        };
        let scale = Scale {
            r: &st.r,
            sz: &ctx.standardizer,
            pool: e.pool.iter().map(|c| c.features.phi()).collect(),
        };
        let bank = preset_bank();
        let mut pick = StdRng::seed_from_u64(seed ^ 0x0FFE4);
        let mut hands: Vec<PatchTree> = vec![];
        while hands.len() < 4 {
            let t = &bank[auracle_grammar::rng::gen_index(&mut pick, bank.len())].tree;
            if t.player_sites().is_empty() && after.z(t).is_some() {
                hands.push(t.clone());
            }
        }
        for _ in 0..4 {
            hands.push(
                e.pool[auracle_grammar::rng::gen_index(&mut pick, e.pool.len())]
                    .tree
                    .clone(),
            );
        }
        let mut out = String::new();
        for (set, g) in [("before", &before), ("after", &after)] {
            for (i, t) in hands.iter().enumerate() {
                let rs = auracle_session::walk_seed(seed ^ 0x0FF, i as u64);
                for arm in &st.arms {
                    let w = go(&e, g, arm, t, rs);
                    out += &row(set, seed, i, arm, g, &scale, &who, t, &w);
                }
            }
        }
        out
    });
}

/// One generation bred under `arm`, admitted by the engine as any other is.
struct Bred {
    returned: usize,
    admitted: usize,
    children: Vec<Vec<f64>>,
    near: Vec<f64>,
    from_parent: Vec<f64>,
    heard: usize,
}

fn breed(e: &mut Engine, arm: &Arm, rng: &mut StdRng) -> Bred {
    let mut b = Bred {
        returned: 0,
        admitted: 0,
        children: vec![],
        near: vec![],
        from_parent: vec![],
        heard: 0,
    };
    let Some((ctx, jobs)) = e.refine_jobs(rng) else {
        return b;
    };
    let memo = e.memo().clone();
    let g = Ground::of(&ctx, e.cfg.refine_steps, &memo);
    let before: Vec<Vec<f64>> = e.pool.iter().map(|c| c.phi_std.clone()).collect();
    for job in &jobs {
        let w = go(e, &g, arm, &job.seed, job.rng_seed);
        b.heard += w.heard;
        if let (Some(z), Some(p)) = (w.child.as_ref().and_then(|c| g.z(c)), g.z(&job.seed)) {
            b.returned += 1;
            b.near.push(
                before
                    .iter()
                    .map(|x| distance(Metric::Map, x, &z))
                    .fold(f64::INFINITY, f64::min),
            );
            b.from_parent.push(distance(Metric::Heard, &p, &z));
            b.children.push(z);
        }
        let result = WalkResult {
            generation: job.generation,
            index: job.index,
            parent_id: job.parent_id,
            reason: w
                .child
                .is_none()
                .then_some(auracle_session::RefineOutcome::NoMove),
            cached: w
                .child
                .as_ref()
                .and_then(|t| featurize_memo(t, &g.phrase, &memo, false).ok())
                .map(|x| x.0),
            child: w.child,
        };
        b.admitted += usize::from(e.refine_absorb(result).is_some());
    }
    e.refine_finish();
    b
}

fn climb_row(e: &Engine, who: &Listener, r: &Standardizer) -> String {
    let zs: Vec<Vec<f64>> = e
        .pool
        .iter()
        .map(|c| r.transform(&c.features.phi()))
        .collect();
    let mut u: Vec<f64> = zs.iter().map(|z| who.u(z)).collect();
    u.sort_by(f64::total_cmp);
    let n = u.len();
    format!(
        "{:.4}\t{:.4}\t{:.4}\t{:.4}\t{:.4}\t{:.4}\t{:.4}",
        mean(&u),
        u[n / 2],
        u[n - 1],
        mean(&u[n - 5..]),
        median(&pairs(&zs, Metric::Heard)),
        median(&pairs(&zs, Metric::Map)),
        median(&nearest(&zs, Metric::Map)),
    )
}

/// ADR-028's climb: one listener on one scale, sixty picks, then generations
/// with twelve picks and a fit between them.
fn climb(st: &Study) {
    let gens: usize = std::env::var("GENS")
        .ok()
        .and_then(|v| v.parse().ok())
        .unwrap_or(6);
    println!("arm\tseed\tgen\tmean\tmedian\tmax\ttop5\tspread18\tspread44\tnearest44\treturned\tadmitted\tkids44\tkidnear44\tfromparent18\theard\tfit");
    let who = Listener::linear(ground_truth());
    let work: Vec<u64> = (0..(st.seeds.len() * st.arms.len()) as u64).collect();
    each_seed(&work, |i| {
        let seed = st.seeds[i as usize / st.arms.len()];
        let arm = &st.arms[i as usize % st.arms.len()];
        let (mut e, mut rng) = taught(seed, &who, &st.r, 0);
        let mut out = String::new();
        for gen in 0..=gens {
            let mut b = None;
            if gen > 0 {
                if gen > 1 {
                    vote(&mut e, &mut rng, &who, &st.r, 12);
                }
                b = Some(breed(&mut e, arm, &mut rng));
            }
            let p = e.posterior.as_ref().unwrap();
            let fit: Vec<f64> = e.pool.iter().map(|c| p.utility_mix(&c.phi_std).0).collect();
            let truth: Vec<f64> = e
                .pool
                .iter()
                .map(|c| who.u(&st.r.transform(&c.features.phi())))
                .collect();
            let bred = b.map_or("nan\tnan\tnan\tnan\tnan\tnan".to_string(), |b| {
                format!(
                    "{}\t{}\t{:.4}\t{:.4}\t{:.4}\t{}",
                    b.returned,
                    b.admitted,
                    mean(&pairs(&b.children, Metric::Map)),
                    median(&b.near),
                    median(&b.from_parent),
                    b.heard
                )
            });
            out += &format!(
                "{}\t{seed:x}\t{gen}\t{}\t{bred}\t{:.4}\n",
                arm.name,
                climb_row(&e, &who, &st.r),
                spearman(&fit, &truth)
            );
        }
        out
    });
}

/// The replica against `run_walk`, child for child, then the climb it makes
/// (compare the `base` rows with ADR-028's shaped column).
/// What `run_walk` makes of the state a walk ended on: with `slots`, the depth
/// of a slot still empty is back where `seed` had it, and a patch that is the
/// seed or measures as its sound does is no child. (The arms return the end
/// state itself: how often one is silent is what `census` counts.)
fn handed_back(g: &Ground, arm: &Arm, seed: &PatchTree, end: Walked) -> Option<PatchTree> {
    let mut end = end.child?;
    if arm.slots {
        let still: HashSet<String> = empty_slots(&end).into_iter().collect();
        let mut t = end.to_trace();
        for a in empty_slots(seed).iter().filter(|a| still.contains(*a)) {
            let a = Address::new(a.clone());
            let was = seed.to_trace().choices[&a].value.clone();
            t.choices.get_mut(&a)?.value = was;
        }
        end = PatchTree::from_trace(&t).ok()?;
    }
    let heard =
        |t: &PatchTree| featurize_memo(t, &g.phrase, &g.memo, false).map(|(c, _)| c.features.audio);
    match (heard(&end), heard(seed)) {
        (Ok(a), Ok(b)) if a == b => None,
        _ => (end != *seed).then_some(end),
    }
}

fn validate(st: &Study) {
    let who = Listener::linear(ground_truth());
    let base = Arm::parse("base");
    each_seed(&st.seeds, |seed| {
        let (e, _) = taught(seed, &who, &st.r, 0);
        let ctx = e.walk_context().unwrap();
        let g = Ground::of(&ctx, e.cfg.refine_steps, e.memo());
        let (mut same, mut n) = (0, 0);
        for (i, &(k, _, _)) in e.ranked().iter().take(10).enumerate() {
            for steps in [20, 40] {
                let job = WalkJob {
                    generation: 1,
                    index: i,
                    parent_id: e.pool[k].id,
                    seed: e.pool[k].tree.clone(),
                    locked: vec![],
                    kept: vec![],
                    steps,
                    rng_seed: auracle_session::walk_seed(seed, i as u64),
                };
                let theirs = run_walk(&ctx, &job, e.memo()).child;
                let mut arm = base.clone();
                arm.steps = Some(steps);
                let end = go(&e, &g, &arm, &job.seed, job.rng_seed);
                let ours = handed_back(&g, &arm, &job.seed, end);
                n += 1;
                same += usize::from(
                    theirs.as_ref().map(|t| t.to_sexpr()) == ours.as_ref().map(|t| t.to_sexpr())
                        && theirs == ours,
                );
            }
        }
        // The near pull and the locks, against the shipped walk's own.
        let mut more = String::new();
        for (ours, theirs) in [
            ("spring18=0.5", "toward=0.5"),
            ("spring18=4", "toward=4"),
            ("lock=K,held", "toward=0,lock=K"),
            ("lock=SNM,held", "toward=0,lock=SNM"),
            ("lock=SNM,held,spring18=1", "toward=1,lock=SNM"),
            ("hold=SNM,slots", "toward=0,hold=SNM"),
        ] {
            let (a, b) = (Arm::parse(ours), Arm::parse(theirs));
            let same = e
                .ranked()
                .iter()
                .take(5)
                .enumerate()
                .filter(|(i, r)| {
                    let (t, s) = (
                        &e.pool[r.0].tree,
                        auracle_session::walk_seed(seed, *i as u64),
                    );
                    handed_back(&g, &a, t, go(&e, &g, &a, t, s)) == go(&e, &g, &b, t, s).child
                })
                .count();
            more += &format!("  {ours} is {theirs}: {same} of 5\n");
        }
        let offers = e
            .ranked()
            .iter()
            .take(5)
            .enumerate()
            .filter(|(i, r)| {
                let (t, s) = (
                    &e.pool[r.0].tree,
                    auracle_session::walk_seed(seed, *i as u64),
                );
                let theirs = e.offer(&mut StdRng::seed_from_u64(s), t, &[], 20).ok();
                go(&e, &g, &Arm::parse("steps=20"), t, s).child == theirs
            })
            .count();
        more += &format!("  steps=20 is offer: {offers} of 5\n");
        format!("{seed:x}: {same} of {n} children are run_walk's\n{more}")
    });
}

/// Is the insert/remove move exact? A chain on the grammar prior alone, half
/// its steps splices, against sounds drawn from the grammar.
fn splicecheck(st: &Study) {
    let prior = PatchGrammarPrior::default();
    let stats = |t: &PatchTree| {
        let p = Plan::of(t);
        let n = p.modules.len() as f64;
        let ops: Vec<&Module> = p.modules.values().filter(|m| !m.source).collect();
        [
            n,
            f64::from(p.modules["node"].source),
            ops.len() as f64,
            ops.iter().filter(|m| m.kind == 0).count() as f64,
            ops.iter().filter(|m| m.kind == 1).count() as f64,
            p.modules.values().filter(|m| m.moves()).count() as f64,
            f64::from(n > 8.0),
        ]
    };
    println!("how\tseed\tmodules\tbare\tprocessors\tmixes\tfilters\tmoved\tover8");
    each_seed(&st.seeds, |seed| {
        let mut out = String::new();
        for (how, share) in [("drawn", -1.0), ("steps", 0.0), ("spliced", 0.5)] {
            let mut rng = StdRng::seed_from_u64(seed);
            let mut sum = [0.0; 7];
            let n = 40_000;
            let add = |sum: &mut [f64; 7], t: &PatchTree| {
                sum.iter_mut().zip(stats(t)).for_each(|(s, x)| *s += x);
            };
            if share < 0.0 {
                (0..n).for_each(|_| add(&mut sum, &prior.sample_with_rng(&mut rng)));
            } else {
                let seed_tree = prior.sample_with_rng(&mut rng);
                let steered = Steered {
                    worth: Worth::Free(0.0),
                    sz: Arc::new(st.r.clone()),
                    phrase: PhraseSpec::default(),
                    memo: RenderMemo::disabled(),
                    home: Arc::new(Plan::of(&seed_tree)),
                    home_z: Arc::new(vec![]),
                    dist: Dist::None,
                    floor: OWN_FLOOR,
                    mods: None,
                    cls: None,
                    splice: true,
                    held: Arc::new(vec![]),
                    hold: None,
                    home_tree: Arc::new(seed_tree.clone()),
                    counts: Arc::default(),
                };
                let mut chain: Chain = EvolutionChain::new(EvolutionModel::new(
                    HeldGrammar::new(prior.clone(), Held::new()),
                    steered,
                ));
                let mut trace = chain.init_from(&seed_tree).unwrap();
                let mut at = seed_tree;
                for k in 0..n * 11 {
                    let step = if rng.gen_bool(share) {
                        splice_step(chain.model(), &trace, &mut rng)
                    } else {
                        chain
                            .step_scored(&mut rng, &trace)
                            .map(|(t, tr, _)| (t, tr))
                    };
                    if let Some((t, tr)) = step {
                        at = t;
                        trace = tr;
                    }
                    if k >= n && k % 10 == 0 {
                        add(&mut sum, &at);
                    }
                }
            }
            let row: Vec<String> = sum.iter().map(|x| format!("{:.4}", x / n as f64)).collect();
            out += &format!("{how}\t{seed:x}\t{}\n", row.join("\t"));
        }
        out
    });
}

/// Does a walk on the conditioned grammar settle where it should? For a few
/// seeds and lock sets, the same means from three places: the grammar run with
/// the locked sites clamped and each draw weighted by what clamping it cost
/// (the conditional itself; useful where its effective size is large), today's
/// kernel with its rejections, and the conditioned program. `soft` rows hold a
/// site only while its module is there, which today's locks cannot do;
/// `back` counts the held sites that went and came back, `wrong` those that
/// came back at another value.
fn heldcheck(st: &Study) {
    const TILT: f64 = 0.15;
    const BETA: f64 = 2.0;
    let prior = PatchGrammarPrior::default();
    println!(
        "seed\tlocks\thow\tsites\theld\tmodules\tfilters\tmoved\tsites_now\tknob\taccept\tess\tback\twrong"
    );
    let kinds = [
        "share=0.5",
        "share=0.9",
        "wiring",
        "knobs",
        "soft K",
        "soft M",
        "soft N",
    ];
    let work: Vec<u64> = (0..(st.seeds.len() * kinds.len()) as u64).collect();
    each_seed(&work, |i| {
        let seed = st.seeds[i as usize / kinds.len()];
        let kind = kinds[i as usize % kinds.len()];
        let mut rng = StdRng::seed_from_u64(seed);
        let tree = loop {
            let t = prior.sample_with_rng(&mut rng);
            if (3..=6).contains(&Plan::of(&t).modules.len()) {
                break t;
            }
        };
        let class = |s: &str| Classes {
            knobs: s.contains('K'),
            swap: s.contains('S'),
            shape: s.contains('N'),
            modulation: s.contains('M'),
        };
        let soft = kind
            .strip_prefix("soft ")
            .map(|c| Hold::of(&tree, class(c)));
        let locked: HashSet<String> = if soft.is_some() {
            HashSet::new()
        } else if let Some(p) = kind.strip_prefix("share=") {
            let p: f64 = p.parse().unwrap();
            tree.to_trace()
                .choices
                .keys()
                .filter(|_| rng.gen_bool(p))
                .map(|a| a.to_string())
                .collect()
        } else {
            lock_addresses(&tree, class(if kind == "wiring" { "K" } else { "SNM" }))
        };
        let mut held = Trace::default();
        for (a, c) in &tree.to_trace().choices {
            let on = soft
                .as_ref()
                .map_or(locked.contains(a.as_str()), |h| h.held.contains_key(a));
            if on {
                held.choices.insert(a.clone(), c.clone());
            }
        }
        let some_knob = |t: &Trace| -> f64 {
            // The mean of the free knobs: moved by which modules there are.
            let v: Vec<f64> = t
                .choices
                .iter()
                .filter(|(a, _)| !held.choices.contains_key(*a))
                .filter_map(|(_, c)| match c.value {
                    ChoiceValue::F64(x) => Some(x * x),
                    _ => None,
                })
                .collect();
            mean(&v)
        };
        let stats = |t: &PatchTree, tr: &Trace| {
            let p = Plan::of(t);
            [
                p.modules.len() as f64,
                p.modules
                    .values()
                    .filter(|m| !m.source && m.kind == 1)
                    .count() as f64,
                p.modules.values().filter(|m| m.moves()).count() as f64,
                t.site_count() as f64,
                some_knob(tr),
            ]
        };
        let allows = |tr: &Trace| {
            soft.as_ref().is_none_or(|h| h.allows(tr))
                && (soft.is_some()
                    || held
                        .choices
                        .iter()
                        .all(|(a, c)| tr.choices.get(a).is_some_and(|x| x.value == c.value)))
        };
        let head = format!("{seed:x}\t{kind}");
        let tail = format!("{}\t{}", tree.site_count(), held.choices.len());
        let mut out = String::new();
        // The conditional itself.
        for rep in 0..8u64 {
            let mut rng = StdRng::seed_from_u64(seed ^ (rep << 20) ^ 0xC1A3);
            let (mut w1, mut w2, mut s) = (0.0, 0.0, [0.0; 5]);
            for _ in 0..40_000 {
                let Ok((t, tr, _)) =
                    score_given_trace_reconciled(held.clone(), &mut rng, prior.model())
                else {
                    continue;
                };
                if !allows(&tr) {
                    continue;
                }
                let lw: f64 = tr
                    .choices
                    .iter()
                    .filter(|(a, _)| held.choices.contains_key(*a))
                    .map(|(_, c)| c.logp)
                    .sum::<f64>()
                    + BETA * TILT * Plan::of(&t).modules.len() as f64;
                let w = lw.exp();
                w1 += w;
                w2 += w * w;
                s.iter_mut()
                    .zip(stats(&t, &tr))
                    .for_each(|(a, x)| *a += w * x);
            }
            out += &format!(
                "{head}\tdrawn\t{tail}\t{}\tnan\t{:.0}\t0\t0\n",
                s.map(|x| format!("{:.5}", x / w1)).join("\t"),
                w1 * w1 / w2
            );
        }
        for how in ["today", "held"] {
            if how == "today" && soft.is_some() {
                continue;
            }
            for rep in 0..8u64 {
                let mut rng = StdRng::seed_from_u64(seed ^ (rep << 20) ^ 0xF4EE);
                let steered = Steered {
                    worth: Worth::Free(TILT),
                    sz: Arc::new(st.r.clone()),
                    phrase: PhraseSpec::default(),
                    memo: RenderMemo::disabled(),
                    home: Arc::default(),
                    home_z: Arc::default(),
                    dist: Dist::None,
                    floor: OWN_FLOOR,
                    mods: None,
                    cls: None,
                    splice: false,
                    held: Arc::new(if how == "held" && soft.is_none() {
                        held.choices
                            .iter()
                            .map(|(a, c)| (a.clone(), c.value.clone()))
                            .collect()
                    } else {
                        vec![]
                    }),
                    hold: soft.clone().map(Arc::new),
                    home_tree: Arc::new(tree.clone()),
                    counts: Arc::default(),
                };
                let mut chain: Chain = EvolutionChain::new(
                    EvolutionModel::new(
                        HeldGrammar::new(
                            prior.clone(),
                            if how == "held" {
                                held.choices
                                    .iter()
                                    .map(|(a, c)| (a.clone(), c.value.clone()))
                                    .collect()
                            } else {
                                Held::new()
                            },
                        ),
                        steered,
                    )
                    .with_beta(BETA),
                );
                let mut trace = chain.init_from(&tree).unwrap();
                let mut at = tree.clone();
                let (mut s, mut n, mut moved) = ([0.0; 5], 0.0, 0usize);
                let (mut back, mut wrong) = (0usize, 0usize);
                const N: usize = 40_000;
                for k in 0..N {
                    let step = chain
                        .step_scored(&mut rng, &trace)
                        .map(|(t, tr, _)| (t, tr));
                    if let Some((t, tr)) = step {
                        if !violates(&trace, &tr, &locked) {
                            moved += 1;
                            if soft.is_some() {
                                let (was, is) = (at.to_trace(), t.to_trace());
                                for (a, c) in &held.choices {
                                    if let Some(x) = is.choices.get(a) {
                                        back += usize::from(!was.choices.contains_key(a));
                                        wrong += usize::from(x.value != c.value);
                                    }
                                }
                            }
                            at = t;
                            trace = tr;
                        }
                    }
                    if k >= N / 10 && k % 5 == 0 {
                        n += 1.0;
                        s.iter_mut()
                            .zip(stats(&at, &trace))
                            .for_each(|(a, x)| *a += x);
                    }
                }
                out += &format!(
                    "{head}\t{how}\t{tail}\t{}\t{:.4}\tnan\t{back}\t{wrong}\n",
                    s.map(|x| format!("{:.5}", x / n)).join("\t"),
                    moved as f64 / N as f64
                );
            }
        }
        out
    });
}

/// Thread CPU of one walk on a cold memo, and what it went on.
fn cost(st: &Study) {
    println!("seed\trow\tarm\tcpu_s\twall_s\tproposed\trefused\theard\taccepted\tsites\tmodules");
    let who = Listener::linear(ground_truth());
    each_seed(&st.seeds, |seed| {
        let (e, _) = taught(seed, &who, &st.r, 0);
        let ctx = e.walk_context().unwrap();
        let mut out = String::new();
        for (i, &(k, _, _)) in e.ranked().iter().take(5).enumerate() {
            let t = &e.pool[k].tree;
            for arm in &st.arms {
                let g = Ground::of(&ctx, e.cfg.refine_steps, &RenderMemo::default());
                g.z(t); // the seed is in the pool: its render is not the walk's
                let (c, w0) = (cpu(), Instant::now());
                let w = go(
                    &e,
                    &g,
                    arm,
                    t,
                    auracle_session::walk_seed(seed ^ 0xC0DE, i as u64),
                );
                out += &format!(
                    "{seed:x}\t{i}\t{}\t{:.4}\t{:.4}\t{}\t{}\t{}\t{}\t{}\t{}\n",
                    arm.name,
                    cpu() - c,
                    w0.elapsed().as_secs_f64(),
                    w.proposed,
                    w.refused,
                    w.heard,
                    w.accepted,
                    t.site_count(),
                    Plan::of(t).modules.len(),
                );
            }
        }
        out
    });
}

// ---------------------------------------------------------------- likes, duo, stored

/// Three likes a listener holds at once: a bright quick tone, a dark slow
/// swell, and something noisy that keeps moving.
fn three_likes() -> [Vec<f64>; 3] {
    [
        theta(&[
            ("centroid_mean", 1.6),
            ("attack_s", -1.2),
            ("flatness_mean", -1.2),
            ("tail_ratio", -0.8),
        ]),
        theta(&[
            ("centroid_mean", -1.6),
            ("attack_s", 1.2),
            ("bass_fraction", 1.0),
            ("tail_ratio", 0.8),
        ]),
        theta(&[
            ("flatness_mean", 1.5),
            ("motion_mid", 1.2),
            ("motion_fast", 0.8),
            ("rms_std", 0.8),
        ]),
    ]
}

fn dot(a: &[f64], b: &[f64]) -> f64 {
    a.iter().zip(b).map(|(x, y)| x * y).sum()
}

/// One sound pointed at another: walks from A with the pull's target on the
/// line from A to B, over the audio coordinates. Four pairs of presets and
/// four of the pool's (one of its ten best, and any other) a seed.
fn between(st: &Study) {
    println!("set\tseed\tpair\tarm\tchild\tab\tac\tbc\ttc\tt\toff\tpool_b\tpool_t\tpool_t_at\tu_a\tu_b\tu_c\tf_a\tf_b\tf_c\theard\tfloored\tstood\taccepted\tmodules\tstart_t");
    let who = Listener::linear(ground_truth());
    each_seed(&st.seeds, |seed| {
        let (e, _) = taught(seed, &who, &st.r, 60_000);
        let ctx = e.walk_context().expect("taught");
        let g = Ground::of(&ctx, e.cfg.refine_steps, e.memo());
        let bank = preset_bank();
        let mut pick = StdRng::seed_from_u64(seed ^ 0xA2B);
        let mut any = |of: &[PatchTree]| loop {
            let t = &of[auracle_grammar::rng::gen_index(&mut pick, of.len())];
            if t.player_sites().is_empty() && g.z(t).is_some() {
                break t.clone();
            }
        };
        let presets: Vec<PatchTree> = bank.iter().map(|p| p.tree.clone()).collect();
        let pool: Vec<PatchTree> = e.pool.iter().map(|c| c.tree.clone()).collect();
        let top: Vec<PatchTree> = e
            .ranked()
            .iter()
            .take(10)
            .map(|r| e.pool[r.0].tree.clone())
            .collect();
        let mut pairs: Vec<(&str, PatchTree, PatchTree)> = vec![];
        for (set, from, to) in [("preset", &presets, &presets), ("top", &top, &pool)] {
            for _ in 0..4 {
                let a = any(from);
                let b = loop {
                    let b = any(to);
                    if b != a {
                        break b;
                    }
                };
                pairs.push((set, a, b));
            }
        }
        let d = |x: &[f64], y: &[f64]| distance(Metric::Heard, x, y);
        let p = e.posterior.as_ref().unwrap();
        let fit = |z: &[f64]| p.utility_mix(z).0;
        let truth = |t: &PatchTree| {
            let (c, _) = featurize_memo(t, &g.phrase, &g.memo, false).expect("vetted");
            who.u(&st.r.transform(&c.features.phi()))
        };
        let mut out = String::new();
        for (i, (set, a, b)) in pairs.iter().enumerate() {
            let (za, zb) = (g.z(a).unwrap(), g.z(b).unwrap());
            let ab = d(&za, &zb);
            // Where the line from A to B passes nearest a sound, as a share of
            // the way, and how far off the line it is.
            let along = |z: &[f64]| {
                let t = (0..N_AUDIO)
                    .map(|j| (z[j] - za[j]) * (zb[j] - za[j]))
                    .sum::<f64>()
                    / ab.powi(2);
                let off = (d(z, &za).powi(2) - (t * ab).powi(2)).max(0.0).sqrt();
                (t, off)
            };
            // The pool as a player would search it: neither end is in it.
            let others: Vec<(&PatchTree, &Vec<f64>)> = e
                .pool
                .iter()
                .filter(|c| c.tree != *a && c.tree != *b)
                .map(|c| (&c.tree, &c.phi_std))
                .collect();
            for arm in &st.arms {
                let f = arm.at.unwrap_or(1.0);
                let zt: Vec<f64> = za.iter().zip(&zb).map(|(x, y)| x + f * (y - x)).collect();
                let near = |z: &[f64]| {
                    others
                        .iter()
                        .map(|(t, x)| (d(x, z), *t, *x))
                        .min_by(|x, y| x.0.total_cmp(&y.0))
                        .unwrap()
                };
                let (pool_t, nearest, nearest_z) = near(&zt);
                let walk_to = |start: &PatchTree, f: f64, k: u64| {
                    let zt = za.iter().zip(&zb).map(|(x, y)| x + f * (y - x)).collect();
                    let g = Ground {
                        target: Some(Arc::new(zt)),
                        ..g.clone()
                    };
                    let rs = auracle_session::walk_seed(seed ^ 0xA2B ^ (k << 40), i as u64);
                    go(&e, &g, arm, start, rs)
                };
                let before = if arm.start == Start::Stop {
                    let stops = (f / 0.25).round() as u64;
                    (1..stops).fold(a.clone(), |at, k| {
                        walk_to(&at, 0.25 * k as f64, k - 1).child.unwrap_or(at)
                    })
                } else {
                    a.clone()
                };
                let start = match arm.start {
                    Start::A | Start::Stop => &before,
                    Start::B => b,
                    Start::Pool => nearest,
                };
                let k = if arm.start == Start::Stop {
                    (f / 0.25).round() as u64 - 1
                } else {
                    0
                };
                let w = walk_to(start, f, k);
                let c = w.child.as_ref().unwrap_or(start);
                let zc = g.z(c).unwrap();
                let (t, off) = along(&zc);
                out += &format!(
                    "{set}\t{seed:x}\t{i}\t{}\t{}\t{ab:.4}\t{:.4}\t{:.4}\t{:.4}\t{t:.4}\t{off:.4}\t{:.4}\t{pool_t:.4}\t{:.4}\t{:.4}\t{:.4}\t{:.4}\t{:.4}\t{:.4}\t{:.4}\t{}\t{}\t{}\t{}\t{}\t{:.4}\n",
                    arm.name,
                    u8::from(w.child.is_some()),
                    d(&za, &zc),
                    d(&zb, &zc),
                    d(&zt, &zc),
                    near(&zb).0,
                    along(nearest_z).0,
                    truth(a),
                    truth(b),
                    truth(c),
                    fit(&za),
                    fit(&zb),
                    fit(&zc),
                    w.heard,
                    w.floored,
                    w.stood,
                    w.accepted,
                    changes(a, c).modules,
                    d(&g.z(start).unwrap(), &zt),
                );
            }
        }
        out
    });
}

/// Does breeding with curiosity find a like the first pool did not show? The
/// listener has [`three_likes`]; the first pool holds no sound whose hidden
/// like is above `HIDE` (its 60th percentile over dealt sounds).
fn likes(st: &Study) {
    let gens = 6;
    let likes = three_likes();
    // Dealt sounds nobody breeds from: what "hidden" and "found" are read on,
    // and what a fit is examined on.
    let bank: Vec<Vec<f64>> = {
        let mut e = Engine::new(PatchGrammarPrior::default(), config(300));
        e.cfg.max_draws = 2_000;
        e.begin_session();
        e.fill_pool(&mut StdRng::seed_from_u64(0xBA7C));
        e.pool.iter().map(|c| c.features.phi()).collect()
    };
    let bank_z: Vec<Vec<f64>> = bank.iter().map(|p| st.r.transform(p)).collect();
    let level = |k: usize, q: f64| {
        let mut v: Vec<f64> = bank_z.iter().map(|z| dot(&likes[k], z)).collect();
        v.sort_by(f64::total_cmp);
        v[(q * (v.len() - 1) as f64) as usize]
    };
    println!("arm\tseed\thidden\tgen\tmean\ttop5\thid_max\thid_n\thid_share\tcos\texam\texam_hid\tspread44\treturned\tadmitted\tkids44\tkidnear44\tkidhid\tk");
    let work: Vec<u64> = (0..(st.seeds.len() * st.arms.len()) as u64).collect();
    each_seed(&work, |i| {
        let si = i as usize / st.arms.len();
        let (seed, arm) = (st.seeds[si], &st.arms[i as usize % st.arms.len()]);
        let hidden = si % 3;
        let who = Listener::Many(MixtureSyntheticUser {
            thetas: likes.to_vec(),
        });
        let (hide, found) = (level(hidden, 0.6), level(hidden, 0.9));
        let mut rng = StdRng::seed_from_u64(seed);
        let mut e = Engine::new(PatchGrammarPrior::default(), config(120));
        e.begin_session();
        e.fill_pool(&mut rng);
        let hid = |c: &Candidate| dot(&likes[hidden], &st.r.transform(&c.features.phi()));
        e.pool.retain(|c| hid(c) < hide);
        e.pool.truncate(48);
        e.cfg.pool_size = 48;
        e.restandardize_if_untaught();
        let n0 = e.pool.len();
        for _ in 0..4 {
            vote(&mut e, &mut rng, &who, &st.r, 15);
        }
        let mut out = String::new();
        for gen in 0..=gens {
            let mut b = None;
            if gen > 0 {
                b = Some(breed(&mut e, arm, &mut rng));
                vote(&mut e, &mut rng, &who, &st.r, 12);
            }
            let p = e.posterior.as_ref().unwrap();
            let own = e.standardizer.as_ref().unwrap();
            let zs: Vec<Vec<f64>> = e
                .pool
                .iter()
                .map(|c| st.r.transform(&c.features.phi()))
                .collect();
            let mut u: Vec<f64> = zs.iter().map(|z| who.u(z)).collect();
            u.sort_by(f64::total_cmp);
            let h: Vec<f64> = e.pool.iter().map(&hid).collect();
            let hn = h.iter().filter(|x| **x > found).count();
            // The nearest lens to the hidden like, on the reference scale.
            let cos = (0..p.k_styles())
                .map(|k| {
                    let t: Vec<f64> = p
                        .theta_mean(k)
                        .iter()
                        .enumerate()
                        .map(|(j, x)| x * st.r.std[j] / own.std[j])
                        .collect();
                    auracle_taste::synthetic::cosine(&t, &likes[hidden])
                })
                .fold(f64::NEG_INFINITY, f64::max);
            let fit: Vec<f64> = bank
                .iter()
                .map(|x| p.utility_mix(&own.transform(x)).0)
                .collect();
            let truth: Vec<f64> = bank_z.iter().map(|z| who.u(z)).collect();
            // The exam on the sounds the hidden like is the reason for: does
            // the fit rate them above the bank's middle?
            let r = rank(&fit);
            let theirs: Vec<f64> = (0..bank.len())
                .filter(|&j| {
                    let v = dot(&likes[hidden], &bank_z[j]);
                    v > found && v >= truth[j]
                })
                .map(|j| r[j] / (bank.len() - 1) as f64)
                .collect();
            let bred = b.map_or("nan\tnan\tnan\tnan\tnan".to_string(), |b| {
                let kid: Vec<f64> = b
                    .children
                    .iter()
                    .map(|z| dot(&likes[hidden], &st.r.transform(&own.inverse(z))))
                    .collect();
                format!(
                    "{}\t{}\t{:.4}\t{:.4}\t{:.4}",
                    b.returned,
                    b.admitted,
                    mean(&pairs(&b.children, Metric::Map)),
                    median(&b.near),
                    kid.iter().filter(|x| **x > found).count() as f64
                )
            });
            out += &format!(
                "{}\t{seed:x}\t{hidden}\t{gen}\t{:.4}\t{:.4}\t{:.4}\t{hn}\t{:.4}\t{cos:.4}\t{:.4}\t{:.4}\t{:.4}\t{bred}\t{}\n",
                arm.name,
                mean(&u),
                mean(&u[u.len() - 5..]),
                h.iter().copied().fold(f64::NEG_INFINITY, f64::max),
                hn as f64 / h.len() as f64,
                spearman(&fit, &truth),
                mean(&theirs),
                median(&pairs(&zs, Metric::Map)),
                p.k_styles(),
            );
        }
        if n0 < 48 {
            eprintln!("{seed:x}: only {n0} sounds without like {hidden}");
        }
        out
    });
}

/// Two listeners, two pools, two fits; then a pool bred for both.
fn duo(st: &Study) {
    println!("cos\tseed\tarm\tgen\tbest_pool\tbest_dealt\tpicked1\tpicked5\toracle\tclear\tza\tzb");
    let a = ground_truth();
    // A second listener at each angle: the first turned toward a direction
    // orthogonal to it.
    let other = {
        let b = theta(&[
            ("motion_slow", 1.5),
            ("n_reverb", 1.2),
            ("rms_std", -1.0),
            ("crest", 1.0),
            ("n_drive", -1.0),
            ("bass_fraction", -0.8),
        ]);
        let k = dot(&b, &a) / dot(&a, &a);
        let mut o: Vec<f64> = b.iter().zip(&a).map(|(x, y)| x - k * y).collect();
        let s = (dot(&a, &a) / dot(&o, &o)).sqrt();
        o.iter_mut().for_each(|x| *x *= s);
        o
    };
    let angles = [0.8, 0.4, 0.0, -0.4, -0.8];
    let work: Vec<u64> = (0..(st.seeds.len() * angles.len()) as u64).collect();
    each_seed(&work, |i| {
        let seed = st.seeds[i as usize / angles.len()];
        let c = angles[i as usize % angles.len()];
        let s = (1.0f64 - c * c).sqrt();
        let b: Vec<f64> = a.iter().zip(&other).map(|(x, y)| c * x + s * y).collect();
        let who = [Listener::linear(a.clone()), Listener::linear(b)];
        let (ea, _) = taught(seed, &who[0], &st.r, 20_000);
        let (eb, _) = taught(seed ^ 0x7070, &who[1], &st.r, 20_000);
        let side = |e: &Engine| {
            let p = Arc::clone(e.posterior.as_ref().unwrap());
            let u: Vec<f64> = e.pool.iter().map(|c| p.utility_mix(&c.phi_std).0).collect();
            let m = mean(&u);
            let sd = (u.iter().map(|x| (x - m).powi(2)).sum::<f64>() / u.len() as f64).sqrt();
            Side {
                posterior: p,
                sz: Arc::clone(e.standardizer.as_ref().unwrap()),
                mean: m,
                sd: sd.max(1e-6),
            }
        };
        let sides = Arc::new([side(&ea), side(&eb)]);
        // What each really thinks, in the spread of the union of both pools.
        let union: Vec<PatchTree> = ea
            .pool
            .iter()
            .chain(&eb.pool)
            .map(|c| c.tree.clone())
            .collect();
        let memo = RenderMemo::new(60_000, 0);
        let phrase = ea.cfg.phrase.clone();
        let raw = |t: &PatchTree| {
            featurize_memo(t, &phrase, &memo, false)
                .ok()
                .map(|(c, _)| c.features.phi())
        };
        let own: Vec<Vec<f64>> = union.iter().filter_map(&raw).collect();
        let stats: Vec<(f64, f64)> = who
            .iter()
            .map(|w| {
                let u: Vec<f64> = own.iter().map(|p| w.u(&st.r.transform(p))).collect();
                let m = mean(&u);
                (
                    m,
                    (u.iter().map(|x| (x - m).powi(2)).sum::<f64>() / u.len() as f64).sqrt(),
                )
            })
            .collect();
        let truth = |p: &[f64]| -> [f64; 2] {
            let z = st.r.transform(p);
            [0, 1].map(|k| (who[k].u(&z) - stats[k].0) / stats[k].1)
        };
        let joint = |p: &[f64]| {
            let [x, y] = truth(p);
            x.min(y)
        };
        let best_pool = own
            .iter()
            .map(|p| joint(p))
            .fold(f64::NEG_INFINITY, f64::max);
        // The same number of renders spent on dealing instead of breeding:
        // four generations of ten walks of forty steps.
        let mut deal = StdRng::seed_from_u64(seed ^ 0xDEA1);
        let dealt: Vec<Vec<f64>> = (0..1600)
            .filter_map(|_| raw(&PatchGrammarPrior::default().sample_with_rng(&mut deal)))
            .collect();
        let mut out = String::new();
        for arm in ["lower", "mean", "one", "dealt"] {
            let worth = match arm {
                "lower" | "dealt" => Worth::Duo(Arc::clone(&sides), true),
                "mean" => Worth::Duo(Arc::clone(&sides), false),
                _ => Worth::Taste(Arc::clone(&sides[0].posterior), 0.0),
            };
            let score = |p: &[f64]| match arm {
                "one" => sides[0].z(p),
                "mean" => 0.5 * (sides[0].z(p) + sides[1].z(p)),
                _ => sides[0].z(p).min(sides[1].z(p)),
            };
            // The grammar tilted by both tastes: neither's own tilt.
            let g = Ground {
                prior: if arm == "one" {
                    ea.walk_context().unwrap().prior
                } else {
                    PatchGrammarPrior::default()
                },
                beta: ea.cfg.beta,
                steps: ea.cfg.refine_steps,
                worth,
                sz: Arc::clone(&sides[0].sz),
                phrase: phrase.clone(),
                memo: memo.clone(),
                target: None,
            };
            let mut pop: Vec<(f64, PatchTree, Vec<f64>)> = union
                .iter()
                .filter_map(|t| raw(t).map(|p| (score(&p), t.clone(), p)))
                .collect();
            if arm == "dealt" {
                pop.extend(
                    dealt
                        .iter()
                        .map(|p| (score(p), union[0].clone(), p.clone())),
                );
            }
            let base = Arm::parse("base");
            for gen in 0..=4usize {
                if gen > 0 && arm != "dealt" {
                    pop.sort_by(|x, y| y.0.total_cmp(&x.0));
                    let parents: Vec<PatchTree> =
                        pop.iter().take(10).map(|x| x.1.clone()).collect();
                    for (k, t) in parents.iter().enumerate() {
                        let mut rng = StdRng::seed_from_u64(auracle_session::walk_seed(
                            seed ^ 0xD0 ^ ((gen as u64) << 32),
                            k as u64,
                        ));
                        if let Some(kid) = walk(&g, &base, t, &mut rng).child {
                            if let Some(p) = raw(&kid) {
                                pop.push((score(&p), kid, p));
                            }
                        }
                    }
                }
                pop.sort_by(|x, y| y.0.total_cmp(&x.0));
                let five: Vec<f64> = pop.iter().take(5).map(|x| joint(&x.2)).collect();
                let t = truth(&pop[0].2);
                out += &format!(
                    "{c}\t{seed:x}\t{arm}\t{gen}\t{best_pool:.4}\t{:.4}\t{:.4}\t{:.4}\t{:.4}\t{}\t{:.4}\t{:.4}\n",
                    dealt.iter().map(|p| joint(p)).fold(f64::NEG_INFINITY, f64::max),
                    five[0],
                    mean(&five),
                    pop.iter().map(|x| joint(&x.2)).fold(f64::NEG_INFINITY, f64::max),
                    pop.iter().filter(|x| joint(&x.2) > best_pool).count(),
                    t[0],
                    t[1],
                );
            }
        }
        out
    });
}

/// How far dealt sounds sit from the middle on each audio coordinate.
fn tails(st: &Study) {
    let z: Vec<Vec<f64>> = {
        let mut e = Engine::new(PatchGrammarPrior::default(), config(480));
        e.cfg.max_draws = 3_000;
        e.begin_session();
        e.fill_pool(&mut StdRng::seed_from_u64(0x7A11));
        e.pool
            .iter()
            .map(|c| st.r.transform(&c.features.phi()))
            .collect()
    };
    println!("coordinate\tstd\tmax_abs\tover4\tover8\tkurtosis");
    for (j, name) in Features::phi_names().iter().take(N_AUDIO).enumerate() {
        let v: Vec<f64> = z.iter().map(|x| x[j]).collect();
        let m = mean(&v);
        let s2 = v.iter().map(|x| (x - m).powi(2)).sum::<f64>() / v.len() as f64;
        let k = v.iter().map(|x| (x - m).powi(4)).sum::<f64>() / v.len() as f64 / (s2 * s2);
        let over = |t: f64| v.iter().filter(|x| x.abs() > t).count() as f64 / v.len() as f64;
        println!(
            "{name}\t{:.3}\t{:.1}\t{:.4}\t{:.4}\t{k:.1}",
            s2.sqrt(),
            v.iter().fold(0.0f64, |a, x| a.max(x.abs())),
            over(4.0),
            over(8.0)
        );
    }
}

/// A stored taste: how long it takes to bring back, what it weighs, and
/// whether picks held out and taught later give the fit they would have.
fn stored(st: &Study) {
    let who = Listener::linear(ground_truth());
    for picks in [20usize, 60, 120, 240] {
        let mut rng = StdRng::seed_from_u64(st.seeds[0]);
        let mut e = Engine::new(
            PatchGrammarPrior::default(),
            SessionConfig {
                pool_size: 40,
                ..Default::default()
            },
        );
        e.begin_session();
        e.fill_pool(&mut rng);
        for _ in 0..picks / 10 {
            vote(&mut e, &mut rng, &who, &st.r, 10);
        }
        let sz = e.standardizer.clone().unwrap();
        let p = e.posterior.clone().unwrap();
        let raw: Vec<Vec<f64>> = e.pool.iter().map(|c| c.features.phi()).collect();
        let time = |f: &mut dyn FnMut()| {
            let mut v: Vec<f64> = (0..25)
                .map(|_| {
                    let t = Instant::now();
                    f();
                    t.elapsed().as_secs_f64() * 1e3
                })
                .collect();
            v.sort_by(f64::total_cmp);
            v[12]
        };
        let restd = time(&mut || {
            std::hint::black_box(raw.iter().map(|r| sz.transform(r)).collect::<Vec<_>>());
        });
        let ranked = time(&mut || {
            std::hint::black_box(e.ranked());
        });
        let belief = time(&mut || {
            std::hint::black_box(e.belief());
        });
        let map = time(&mut || {
            std::hint::black_box(e.taste_map());
        });
        let clone = time(&mut || {
            std::hint::black_box((*p).clone());
        });
        let state = e.export_state();
        let text = serde_json::to_string(&state).unwrap();
        let parse = time(&mut || {
            let s: auracle_session::SessionState = serde_json::from_str(&text).unwrap();
            std::hint::black_box(s);
        });
        let v: serde_json::Value = serde_json::from_str(&text).unwrap();
        let size = |v: &serde_json::Value| serde_json::to_string(v).unwrap().len();
        println!(
            "picks {picks}: K {} draws {} | ms: restandardize {restd:.3} ranked {ranked:.3} belief {belief:.3} map {map:.3} clone {clone:.3} parse {parse:.3}",
            p.k_styles(),
            p.samples.len()
        );
        println!("  saved {} bytes", text.len());
        for (k, x) in v.as_object().unwrap() {
            println!("    {k}: {}", size(x));
        }
        for k in ["log", "standardizer"] {
            println!("    profile.{k}: {}", size(&v["profile"][k]));
        }
        println!(
            "    one pick: {}; one pool sound: {}",
            size(&v["profile"]["log"]["observations"][0]),
            size(&v["bank"][0])
        );
    }
    held(st, &who);
}

/// Twelve of 72 picks held out and taught later, against the fit they would
/// have made in their place.
fn held(st: &Study, who: &Listener) {
    println!("held-out picks: rank agreement of the pool's utilities with the fit that had them all along (and with the listener)");
    println!("seed\tsame_order\tappended\tappended_newsession\tnever\tother_chain\ttruth_all\ttruth_appended\ttruth_never");
    each_seed(&st.seeds, |seed| {
        let mut rng = StdRng::seed_from_u64(seed);
        let mut e = Engine::new(PatchGrammarPrior::default(), SessionConfig::default());
        e.begin_session();
        e.fill_pool(&mut rng);
        for _ in 0..6 {
            vote(&mut e, &mut rng, who, &st.r, 12);
        }
        let all = e.export_state();
        // Picks 25 to 36 are the ones held out.
        let fit = |edit: &dyn Fn(&mut Vec<auracle_taste::Observation>), chain: u64| {
            let mut s = all.clone();
            s.fit = None;
            edit(&mut s.profile.log.observations);
            let mut x = Engine::new(PatchGrammarPrior::default(), SessionConfig::default());
            x.set_memo(e.memo().clone());
            x.import_state(s);
            x.posterior = None;
            x.fit_posterior(&mut StdRng::seed_from_u64(chain));
            let mut v: Vec<(u64, f64)> = x
                .pool
                .iter()
                .map(|c| {
                    (
                        c.id,
                        x.posterior.as_ref().unwrap().utility_mix(&c.phi_std).0,
                    )
                })
                .collect();
            v.sort_by_key(|x| x.0);
            v.into_iter().map(|x| x.1).collect::<Vec<f64>>()
        };
        let move_out =
            |obs: &mut Vec<auracle_taste::Observation>| -> Vec<auracle_taste::Observation> {
                obs.drain(24..36).collect()
            };
        let whole = fit(&|_| {}, 7);
        let same = fit(
            &|o| {
                let h = move_out(o);
                for (k, x) in h.into_iter().enumerate() {
                    o.insert(24 + k, x);
                }
            },
            7,
        );
        let appended = fit(
            &|o| {
                let h = move_out(o);
                o.extend(h);
            },
            7,
        );
        let newer = fit(
            &|o| {
                let mut h = move_out(o);
                h.iter_mut().for_each(|x| x.session += 1);
                o.extend(h);
            },
            7,
        );
        let never = fit(
            &|o| {
                move_out(o);
            },
            7,
        );
        let other = fit(&|_| {}, 8);
        let mut truth: Vec<(u64, f64)> = e
            .pool
            .iter()
            .map(|c| (c.id, who.u(&st.r.transform(&c.features.phi()))))
            .collect();
        truth.sort_by_key(|x| x.0);
        let truth: Vec<f64> = truth.into_iter().map(|x| x.1).collect();
        format!(
            "{seed:x}\t{}\t{:.4}\t{:.4}\t{:.4}\t{:.4}\t{:.4}\t{:.4}\t{:.4}\n",
            if same == whole {
                "identical"
            } else {
                "differs"
            },
            spearman(&whole, &appended),
            spearman(&whole, &newer),
            spearman(&whole, &never),
            spearman(&whole, &other),
            spearman(&whole, &truth),
            spearman(&appended, &truth),
            spearman(&never, &truth),
        )
    });
}

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let what = args.first().map(String::as_str).unwrap_or("");
    if what == "ref" {
        // Ten pools of 48, as `climb` deals them.
        let rows: Vec<Vec<f64>> = (9001..9011u64)
            .flat_map(|s| {
                let mut e = Engine::new(PatchGrammarPrior::default(), config(48));
                e.begin_session();
                e.fill_pool(&mut StdRng::seed_from_u64(s));
                e.pool.iter().map(|c| c.features.phi()).collect::<Vec<_>>()
            })
            .collect();
        println!(
            "{}",
            serde_json::to_string(&Standardizer::fit(&rows)).unwrap()
        );
        return;
    }
    let r: Standardizer =
        serde_json::from_str(&std::fs::read_to_string(&args[1]).expect("REF.json")).unwrap();
    let (n, from) = args
        .get(2)
        .map(|s| s.split_once('@').unwrap_or((s, "0")))
        .map(|(n, f)| (n.parse::<u64>().unwrap(), f.parse::<u64>().unwrap()))
        .unwrap_or((1, 0));
    let st = Study {
        r,
        seeds: (from..from + n).map(|i| 0xE05 + i * 0x101).collect(),
        arms: args.iter().skip(3).map(|s| Arm::parse(s)).collect(),
    };
    match what {
        "validate" => validate(&st),
        "census" => census(&st),
        "offers" => offers(&st),
        "climb" => climb(&st),
        "likes" => likes(&st),
        "duo" => duo(&st),
        "between" => between(&st),
        "cost" => cost(&st),
        "splicecheck" => splicecheck(&st),
        "heldcheck" => heldcheck(&st),
        "stored" => stored(&st),
        "tails" => tails(&st),
        _ => panic!("see the header for how to run this"),
    }
}
