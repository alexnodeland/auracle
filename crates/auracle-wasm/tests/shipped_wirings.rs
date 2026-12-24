//! The preset wirings the app ships (`apps/web/perform-wirings.json`) are the
//! presets the code builds today, measured the way the code measures today.
//!
//! The file is generated (`make perform-wirings`, the `preset_wirings`
//! example): minutes of renders, so it is committed rather than built. A stale
//! file wires a preset's controls to the wrong knobs until the app's
//! background re-check lands, and then the re-check re-centres them. Two tests
//! stand between a change and that:
//!
//! - `shipped_preset_wirings_are_current` compares fingerprints of the presets
//!   and of the measurement's named inputs (phrase, render namespace, feature
//!   names, controls, PERFORM's constants), each preset's shape (what a knob
//!   edit of it must share to borrow its wiring), and that the knob table a
//!   first wiring is predicted from (#290) is over today's audio φ, and each
//!   preset's rack description (#306) against today's `describe`. It renders
//!   nothing.
//! - `shipped_preset_wirings_measure_the_same_today` catches what no
//!   fingerprint sees (feature maths, loudness normalization, vetting,
//!   compiler, DSP, the pool the standardizer is fitted to, PERFORM's solver)
//!   by re-measuring a fixed sample of the file natively
//!   (`auracle_wasm::shipped`): the standardizer, the standardized φ and the
//!   loudness makeup of every eighth preset, and two presets' whole wiring. A few seconds on four
//!   cores. A change that moves none of the sample can still pass.

use auracle_features::PhraseSpec;
use auracle_grammar::preset_bank;
use auracle_wasm::shipped::{
    self, measurement_fingerprint, preset_source, TOLERANCE, WIRE_PROBES, Z_PROBE_STRIDE,
};
use serde_json::Value;

const REGENERATE: &str = "run `make perform-wirings` and commit apps/web/perform-wirings.json";

fn shipped_file() -> Value {
    let path = concat!(
        env!("CARGO_MANIFEST_DIR"),
        "/../../apps/web/perform-wirings.json"
    );
    let text =
        std::fs::read_to_string(path).unwrap_or_else(|e| panic!("{path}: {e} — {REGENERATE}"));
    serde_json::from_str(&text).expect("perform-wirings.json is JSON")
}

#[test]
fn shipped_preset_wirings_are_current() {
    let file = shipped_file();
    assert_eq!(
        file["fingerprint"].as_str(),
        Some(measurement_fingerprint(&PhraseSpec::default()).as_str()),
        "the phrase, the render namespace (RENDER_EPOCH, the quiver version), the feature names, the controls or PERFORM's constants changed since the wirings were measured — {REGENERATE}"
    );
    let rows = file["presets"].as_array().expect("a presets array");
    let bank = preset_bank();
    let names: Vec<&str> = rows
        .iter()
        .map(|r| r["name"].as_str().unwrap_or(""))
        .collect();
    let want: Vec<&str> = bank.iter().map(|p| p.name).collect();
    assert_eq!(names, want, "the preset library changed — {REGENERATE}");
    for (row, p) in rows.iter().zip(&bank) {
        assert_eq!(
            row["source"].as_str(),
            Some(preset_source(p.name, &p.tree).as_str()),
            "{} changed since it was measured — {REGENERATE}",
            p.name
        );
        let data = &row["data"];
        assert!(
            data["wiring"].as_array().is_some_and(|w| w.len() == 6) && data["addrs"].is_array(),
            "{} has no wiring in the file — {REGENERATE}",
            p.name
        );
        assert!(
            row["tree"].as_str().is_some_and(|t| t.starts_with('{')),
            "{}: tree text",
            p.name
        );
        let tree: auracle_grammar::PatchTree =
            serde_json::from_str(row["tree"].as_str().unwrap_or("")).expect("a tree");
        assert_eq!(
            row["shape"].as_str(),
            Some(auracle_session::predict::shape_of(&tree).as_str()),
            "{}'s shape is not today's — {REGENERATE}",
            p.name
        );
        // What the page opens it from in the click's task (#306): its makeup
        // (re-measured in the test below) and its rack, today's description
        // of the tree beside it.
        assert!(
            row["makeup"]
                .as_f64()
                .is_some_and(|g| g.is_finite() && g > 0.0),
            "{} has no makeup in the file — {REGENERATE}",
            p.name
        );
        assert_eq!(
            row["rack"],
            serde_json::to_value(auracle_grammar::describe(&tree)).expect("a rack description"),
            "{}'s rack description is not today's — {REGENERATE}",
            p.name
        );
    }
    let table: auracle_session::predict::KnobTable =
        serde_json::from_value(file["knobs"].clone()).expect("a knob table");
    let names: Vec<&str> = auracle_features::AudioFeatures::NAMES.to_vec();
    assert_eq!(
        table.names, names,
        "the knob table is over other φ names — {REGENERATE}"
    );
    assert!(
        table.cols.contains_key("cut"),
        "the knob table knows no cutoff — {REGENERATE}"
    );
    // The gate: judged for every palette control, and which pass is the
    // maintainer's to know of (#290): a regeneration that moves one says so
    // here, and the change is theirs to hear before it ships.
    let palette = auracle_session::perform::PALETTE;
    let judged: Vec<&str> = table.gate.keys().map(String::as_str).collect();
    let mut names: Vec<&str> = palette.iter().map(|c| c.name).collect();
    names.sort_unstable();
    assert_eq!(
        judged, names,
        "the gate does not judge every palette control — {REGENERATE}"
    );
    let passing: Vec<&str> = palette
        .iter()
        .filter(|c| table.passes(c))
        .map(|c| c.name)
        .collect();
    assert_eq!(
        passing, PASSING,
        "the controls the prediction may wire moved: regenerate if the file is stale, and tell the maintainer which controls now play on a prediction (#290)"
    );
}

/// The palette controls the shipped prediction may wire, in palette order:
/// what `make perform-wirings` measured at 0.70 (`PREDICT_GATE`). It is
/// judged on 240 pool sounds, so what the grammar draws moves it: shaping
/// three of its knobs (#637) took Warmth's bound from 0.668 to 0.727 and
/// Haze's from 0.732 to 0.696. So on a sound not measured yet Warmth plays on
/// the prediction and Haze waits, as the gate decides; the maintainer approved
/// both on 2026-12-23 (ADR-028).
const PASSING: [&str; 8] = [
    "Bright", "Snap", "Space", "Warmth", "Thump", "Round", "Distance", "Bite",
];

/// Where `now` first differs from `was`, as a path and both values: numbers
/// within [`TOLERANCE`] of their size, everything else exactly.
fn first_difference(was: &Value, now: &Value, path: &str) -> Option<String> {
    let differs = || Some(format!("{path}: shipped {was}, today {now}"));
    match (was, now) {
        (Value::Number(a), Value::Number(b)) => {
            let (a, b) = (a.as_f64()?, b.as_f64()?);
            let scale = a.abs().max(b.abs()).max(1.0);
            ((a - b).abs() > TOLERANCE * scale).then(differs).flatten()
        }
        (Value::Array(a), Value::Array(b)) => {
            if a.len() != b.len() {
                return differs();
            }
            a.iter()
                .zip(b)
                .enumerate()
                .find_map(|(i, (x, y))| first_difference(x, y, &format!("{path}[{i}]")))
        }
        (Value::Object(a), Value::Object(b)) => {
            if a.keys().ne(b.keys()) {
                return differs();
            }
            a.iter()
                .find_map(|(k, x)| first_difference(x, &b[k], &format!("{path}.{k}")))
        }
        _ => (was != now).then(differs).flatten(),
    }
}

#[test]
fn shipped_preset_wirings_measure_the_same_today() {
    let t0 = std::time::Instant::now();
    let threads = std::thread::available_parallelism().map_or(2, |n| n.get());
    let file = shipped_file();
    let rows = file["presets"].as_array().expect("a presets array");
    let bank = preset_bank();
    // The cheap test reports a changed library; this one only needs the rows
    // it samples to be the presets they name.
    assert_eq!(
        rows.len(),
        bank.len(),
        "the preset library changed — {REGENERATE}"
    );

    let mut e = shipped::boot(threads);
    let boot_s = t0.elapsed().as_secs_f64();
    let (mean, std) = shipped::audio_standardizer(&e).expect("the booted pool is standardized");
    let now = serde_json::json!({ "mean": mean, "std": std });
    if let Some(diff) = first_difference(&file["standardizer"], &now, "standardizer") {
        panic!(
            "the standard pool's standardizer is not the one the wirings were measured under \
             ({diff}): the grammar prior, vetting, φ or the standardizer fit changed — {REGENERATE}"
        );
    }

    let z_probes: Vec<usize> = (0..bank.len()).step_by(Z_PROBE_STRIDE).collect();
    let probes: Vec<usize> = z_probes
        .iter()
        .chain(&WIRE_PROBES)
        .copied()
        .filter(|&i| i < bank.len())
        .collect();
    let trees: Vec<_> = probes.iter().map(|&i| bank[i].tree.clone()).collect();
    shipped::warm(&e, &trees, threads);
    let loaded: Vec<(usize, String, f64)> = probes
        .iter()
        .map(|&i| {
            let id = e.load_preset(i);
            assert!(id > 0, "{} did not load", bank[i].name);
            (i, e.tree_json_of(id), e.makeup_of(id))
        })
        .collect();

    for (i, tree, makeup) in &loaded {
        let name = bank[*i].name;
        let z = shipped::preset_z(&e, tree).unwrap_or_else(|| panic!("{name} does not vet"));
        if let Some(diff) = first_difference(&rows[*i]["data"]["z"], &serde_json::json!(z), "z") {
            panic!(
                "{name} sounds different to φ than when its wiring was measured ({diff}): \
                 the feature maths, loudness normalization, compiler or DSP changed — {REGENERATE}"
            );
        }
        if let Some(diff) =
            first_difference(&rows[*i]["makeup"], &serde_json::json!(makeup), "makeup")
        {
            panic!(
                "{name} is louder or quieter than when it was shipped ({diff}): \
                 the loudness measurement, compiler or DSP changed — {REGENERATE}"
            );
        }
    }

    // The whole measurement, solver and verification included, of the
    // cheapest presets: one thread each.
    let e = &e;
    let wired: Vec<(usize, String)> = std::thread::scope(|s| {
        let jobs: Vec<_> = loaded
            .iter()
            .filter(|(i, _, _)| WIRE_PROBES.contains(i))
            .map(|(i, tree, _)| s.spawn(move || (*i, e.perform_wire(tree, "[]", None))))
            .collect();
        jobs.into_iter()
            .map(|j| j.join().expect("measured"))
            .collect()
    });
    for (i, data) in &wired {
        let name = bank[*i].name;
        let now: Value = serde_json::from_str(data).expect("wiring JSON");
        if let Some(diff) = first_difference(&rows[*i]["data"], &now, "data") {
            panic!(
                "{name} wires differently today than the shipped file says ({diff}) — {REGENERATE}"
            );
        }
    }
    eprintln!(
        "re-measured the shipped wirings' sample: boot {boot_s:.1} s, total {:.1} s on {threads} threads",
        t0.elapsed().as_secs_f64()
    );
}
