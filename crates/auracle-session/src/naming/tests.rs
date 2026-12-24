use super::*;
use auracle_features::{featurize, render_phrase, PhraseSpec};
use auracle_grammar::preset_bank;

/// **A name already taken is numbered, from 2.** The first claim takes the
/// name itself, the next ones `base 2`, `base 3`, each recorded, so a bank
/// never shows two rows under one name; a name a player gave counts as
/// taken like any other.
#[test]
fn a_name_already_taken_is_numbered_from_two() {
    let mut taken: HashSet<String> = ["Glass Pad 2".to_string()].into();
    assert_eq!(claim_name("Glass Pad", &mut taken), "Glass Pad");
    assert_eq!(claim_name("Glass Pad", &mut taken), "Glass Pad 3");
    assert_eq!(claim_name("Glass Pad", &mut taken), "Glass Pad 4");
    assert_eq!(taken.len(), 4);
}

/// **A scale fitted on no sounds tells no sounds apart.** With nothing to
/// cut into thirds every axis is inactive, so every sound takes the middle
/// word on each: one name, whatever it sounds like.
#[test]
fn a_scale_fitted_on_no_sounds_tells_no_sounds_apart() {
    let spec = PhraseSpec::default();
    let bank = preset_bank();
    let scale = NameScale::fit(std::iter::empty());
    let names: HashSet<String> = ["First Bass", "Bell Jar", "Noise Wash"]
        .iter()
        .map(|n| {
            let p = bank.iter().find(|p| p.name == *n).expect("a preset");
            scale.name(&featurize(&p.tree, &spec).expect("vets").features)
        })
        .collect();
    assert_eq!(names, HashSet::from(["Soft Key".to_string()]));
}

/// **A sound that is up at once is never called a Swell, a Pad or a Wash.**
/// In the slowest third of its bank and with an envelope that opens under
/// 100 ms, a sound takes its word from the middle row, whatever it sustains;
/// from 100 ms on it keeps the slow one. The other two thirds are named as
/// they were, and so is every sound of a bank read by its thirds alone.
#[test]
fn a_sound_up_at_once_is_never_called_slow() {
    let bank = preset_bank();
    let p = bank.iter().find(|p| p.name == "First Bass").expect("one");
    let base = featurize(&p.tree, &PhraseSpec::default()).expect("vets");
    let sound = |attack: f64, sustain: f64, envelope: f64| {
        let mut f = base.features.clone();
        f.audio.attack_s = attack;
        f.structural.amp_sustain = sustain;
        f.structural.amp_attack = envelope;
        f
    };
    let pool: Vec<_> = (0..9)
        .map(|i| sound(f64::from(i / 3), f64::from(i % 3) / 2.0, 0.9))
        .collect();
    let scale = NameScale::fit(pool.iter());
    let roles = |attack: f64, envelope: f64, by_thirds: bool| {
        [0.0, 0.5, 1.0].map(|sustain| {
            let f = sound(attack, sustain, envelope);
            let name = if by_thirds {
                scale.name_by_thirds(&f)
            } else {
                scale.name(&f)
            };
            name.rsplit_once(' ').expect("two words").1.to_string()
        })
    };
    let (fast, middle, slow) = (
        ["Pluck", "Stab", "Lead"],
        ["Bell", "Key", "Drone"],
        ["Swell", "Pad", "Wash"],
    );
    assert_eq!(roles(2.0, 0.0, false), middle);
    assert_eq!(roles(2.0, 0.499, false), middle);
    assert_eq!(roles(2.0, 0.5, false), slow, "an attack of 100 ms is slow");
    for envelope in [0.0, 0.499, 0.5, 0.9] {
        assert_eq!(roles(0.0, envelope, false), fast);
        assert_eq!(roles(1.0, envelope, false), middle);
        assert_eq!(roles(2.0, envelope, true), slow);
    }
}

/// **A sound under the floor is up in an eighth of a second.** Played, a
/// plain oscillator whose envelope sits on [`UP_AT_ONCE`] is within 6 dB of
/// its loudest by then, and one a quarter of the knob slower takes a second.
#[test]
fn a_sound_on_the_floor_is_up_in_an_eighth_of_a_second() {
    use auracle_grammar::{term, PatchTree};
    let up_ms = |attack: f64| {
        let tree = PatchTree {
            amp: term::AmpEnv {
                attack,
                decay: 0.5,
                sustain: 0.99,
                release: 0.2,
            },
            root: term::AudioNode::Vco {
                uid: term::Uid::NEW,
                wave: term::Waveform::Saw,
                octave: 0,
                detune: 0.5,
                mod_depth: 0.0,
                modulation: term::ModNode::None,
            },
        };
        let r = render_phrase(&tree, &PhraseSpec::default()).expect("renders");
        let first = &r.samples[r.note_onsets[0]..r.note_onsets[1]];
        // Whole windows of 10 ms: over two cycles of the first note, C4.
        let level: Vec<f64> = first
            .chunks_exact((r.sample_rate / 100.0) as usize)
            .map(|w| w.iter().map(|x| x * x).sum::<f64>().sqrt())
            .collect();
        let top = level.iter().copied().fold(0.0, f64::max);
        10 * level
            .iter()
            .position(|&l| l > top / 2.0)
            .expect("it sounds")
    };
    let (at, slower) = (up_ms(UP_AT_ONCE), up_ms(UP_AT_ONCE + 0.25));
    assert!((100..150).contains(&at), "{at} ms on the floor");
    assert!(
        (900..1500).contains(&slower),
        "{slower} ms at a second's attack"
    );
}
