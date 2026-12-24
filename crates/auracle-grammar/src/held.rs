//! The grammar conditioned on part of a patch: locks as observations.
//!
//! [`PatchGrammarPrior`] is a fugue program, so holding a site at a value is
//! what observing it there means. [`HeldGrammar`] runs the same program with
//! each held address's `sample(addr, dist)` replaced by
//! `observe(addr, dist, value)`, which returns the value. Nothing else about
//! the program changes, and with nothing held it is the program itself.
//!
//! What follows from that, for a Metropolis walk on it:
//!
//! - **A held site is never the one that moves.** An observed site is not a
//!   choice, so it is not in the trace the kernel picks its site from, and the
//!   kernel's selection term counts free sites only.
//! - **The law is a restriction on patches.** Every patch the walk can stand on
//!   has `x(a) = value` for each held address `a` *that it has*, weighted by
//!   what the grammar gives it. A structural step may take the program past a
//!   held address (its module went) and a later one back, and the address
//!   comes back at its value. A rule that only refused a step changing a value
//!   both states have would not say that: the module could go and come back
//!   with new knobs.
//! - **Whether a held address may go is the caller's**, because it is another
//!   promise. "These knobs keep their values" lets a module be swapped for
//!   another; "this module stays" does not, and is a second condition on the
//!   patch (every held address present), refused in the target.

use std::collections::BTreeMap;
use std::sync::Arc;

use fugue::{Address, ChoiceValue, Model, Trace};
use fugue_evo::error::GenomeError;
use fugue_evo::genome::trace_genome::TraceGenome;
use fugue_evo::inference::prior::GenomePrior;

use crate::{PatchGrammarPrior, PatchTree};

/// The sites a walk holds, and the value each is held at.
pub type Held = BTreeMap<Address, ChoiceValue>;

/// The grammar prior with `held` observed.
#[derive(Clone, Debug)]
pub struct HeldGrammar {
    prior: PatchGrammarPrior,
    held: Arc<Held>,
}

impl HeldGrammar {
    /// `prior` conditioned on `held`.
    pub fn new(prior: PatchGrammarPrior, held: Held) -> Self {
        Self {
            prior,
            held: Arc::new(held),
        }
    }

    /// `prior` conditioned on `seed`'s own value at every address `on` names
    /// that `seed` has.
    pub fn at(prior: PatchGrammarPrior, seed: &PatchTree, on: impl Fn(&str) -> bool) -> Self {
        Self::from(prior).and_at(seed, on)
    }

    /// This, conditioned further on `seed`'s own value at every address `on`
    /// names that `seed` has.
    pub fn and_at(mut self, seed: &PatchTree, on: impl Fn(&str) -> bool) -> Self {
        let sites = seed.to_trace().choices;
        let more: Vec<_> = sites
            .into_iter()
            .filter(|(a, _)| on(a.as_str()))
            .map(|(a, c)| (a, c.value))
            .collect();
        if !more.is_empty() {
            Arc::make_mut(&mut self.held).extend(more);
        }
        self
    }

    /// The held sites.
    pub fn held(&self) -> &Held {
        &self.held
    }
}

/// The grammar with nothing held: the prior itself.
impl From<PatchGrammarPrior> for HeldGrammar {
    fn from(prior: PatchGrammarPrior) -> Self {
        Self::new(prior, Held::new())
    }
}

impl GenomePrior for HeldGrammar {
    type Genome = PatchTree;

    fn model(&self) -> Model<PatchTree> {
        if self.held.is_empty() {
            self.prior.model()
        } else {
            observe_held(self.prior.model(), Arc::clone(&self.held))
        }
    }

    /// The canonical encoding without the held sites: the program observes
    /// them, so a trace that carried them would carry sites it never samples.
    fn trace_of(&self, genome: &PatchTree) -> Trace {
        let mut t = genome.to_trace();
        t.choices.retain(|a, _| !self.held.contains_key(a));
        t
    }

    /// A patch that has a held address at another value is not one this
    /// program makes, and its encoding could not say so.
    fn validate(&self, genome: &PatchTree) -> Result<(), GenomeError> {
        if self.held.is_empty() {
            return Ok(());
        }
        let t = genome.to_trace();
        match self
            .held
            .iter()
            .find(|(a, v)| t.choices.get(a).is_some_and(|c| c.value != **v))
        {
            None => Ok(()),
            Some((a, v)) => Err(GenomeError::ConstraintViolation(format!(
                "{a} is held at {v:?}"
            ))),
        }
    }
}

/// `model` with every sample at an address of `held` (of the same type)
/// observed at its value.
pub fn observe_held<A: 'static>(model: Model<A>, held: Arc<Held>) -> Model<A> {
    macro_rules! site {
        ($addr:ident, $dist:ident, $k:ident, $sample:ident, $observe:ident, $value:ident) => {
            match held.get(&$addr) {
                Some(ChoiceValue::$value(v)) => {
                    let v = *v;
                    Model::$observe {
                        addr: $addr,
                        dist: $dist,
                        value: v,
                        k: Box::new(move |()| observe_held($k(v), held)),
                    }
                }
                _ => Model::$sample {
                    addr: $addr,
                    dist: $dist,
                    k: Box::new(move |x| observe_held($k(x), held)),
                },
            }
        };
    }
    macro_rules! seen {
        ($addr:ident, $dist:ident, $value:ident, $k:ident, $observe:ident) => {
            Model::$observe {
                addr: $addr,
                dist: $dist,
                value: $value,
                k: Box::new(move |()| observe_held($k(()), held)),
            }
        };
    }
    match model {
        Model::Pure(a) => Model::Pure(a),
        Model::SampleF64 { addr, dist, k } => site!(addr, dist, k, SampleF64, ObserveF64, F64),
        Model::SampleBool { addr, dist, k } => site!(addr, dist, k, SampleBool, ObserveBool, Bool),
        Model::SampleU64 { addr, dist, k } => site!(addr, dist, k, SampleU64, ObserveU64, U64),
        Model::SampleUsize { addr, dist, k } => {
            site!(addr, dist, k, SampleUsize, ObserveUsize, Usize)
        }
        Model::SampleI64 { addr, dist, k } => site!(addr, dist, k, SampleI64, ObserveI64, I64),
        Model::ObserveF64 {
            addr,
            dist,
            value,
            k,
        } => seen!(addr, dist, value, k, ObserveF64),
        Model::ObserveBool {
            addr,
            dist,
            value,
            k,
        } => seen!(addr, dist, value, k, ObserveBool),
        Model::ObserveU64 {
            addr,
            dist,
            value,
            k,
        } => seen!(addr, dist, value, k, ObserveU64),
        Model::ObserveUsize {
            addr,
            dist,
            value,
            k,
        } => seen!(addr, dist, value, k, ObserveUsize),
        Model::ObserveI64 {
            addr,
            dist,
            value,
            k,
        } => seen!(addr, dist, value, k, ObserveI64),
        Model::Factor { logw, k } => Model::Factor {
            logw,
            k: Box::new(move |()| observe_held(k(()), held)),
        },
    }
}

#[cfg(test)]
mod tests;
