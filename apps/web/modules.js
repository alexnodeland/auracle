// Every module a patch can be made of, and what each is called: rules with no
// page and no state (ADR-030). Who adds a module to the instrument adds an
// entry here. The engine's own list is the grammar's, and `tests/worker`
// holds this one to it.

// ===========================================================================
// THE MODULE TABLE — one inventory, six consumers
// ===========================================================================
// The node bank, the ⋯ structural menu, the tray, the spec card, search and the
// rack's jack labels all read from here. They used to keep six parallel lists
// (FRAG_DEFAULTS, KIND_LABELS, SOURCE_KINDS, PROC_KINDS, NB_AUDIO, NB_MOD) plus
// three duplicated label ternaries, which is how "mod env" managed to be called
// `env`, `Env` and `mod env` on three surfaces at once. Adding a module is now
// one entry, and the palette cannot describe a different instrument from the
// one the right-click menu builds.
//
// Fields
//   kind      the string the engine uses: RackModule.kind, NodeKind, ModKind
//   tag       the serde variant name in patch-tree JSON
//   name      what a synthesist calls it — the only display string
//   sort      source | proc | combine | mod   (what it can legally do)
//   group     which palette section it lives in (signal-flow order, not enum order)
//   ins       audio inputs: 0 source, 1 processor, 2 combiner
//   modTarget the *named destination* of its mod slot, or null for no slot.
//             The rack prints this on the mod jack: an unlabelled mod input on a
//             four-knob module is a mystery, and state is visible, never inferred.
//   tags      search synonyms — how people ask for a sound, not what we named it
//   blurb     one sentence of plain English. Nothing anywhere in the product used
//             to say what any module did.
//   heard     what φ can and cannot measure about it. Saying "the model won't
//             learn this one" is the difference between a trustworthy HITL
//             instrument and one that quietly implies more than it knows.
//   glyph     a transfer-function drawing in a 20×14 box — what this does to a
//             wave, never a pictogram. One drawing problem, nineteen answers, so
//             the set cannot drift as it grows.

// Every source fragment the palette hands out starts from the same saw, so a
// staged processor is audible the instant it lands rather than silent until you
// also give it an input.
export const SEED_VCO = () => ({
  Vco: { wave: "Saw", octave: 0, detune: 0.5, mod_depth: 0.3, modulation: "None" },
});

export const MODULES = [
  // ---- sources ----
  {
    kind: "vco", tag: "Vco", name: "vco", sort: "source", group: "sources",
    // The slot lands on the pitch Offset, whose input sums with the incoming
    // note CV. Until this existed nothing in the instrument could bend a
    // pitch — no vibrato, no envelope drop, no siren.
    ins: 0, modTarget: "pitch", phi: "n_vco",
    tags: ["osc", "oscillator", "analog", "saw", "square", "sine", "basic", "vibrato"],
    blurb: "The reference oscillator. One bandlimited shape at a time (sine, triangle, saw, or square), tracking the keyboard. Cable its mod input and the pitch itself bends.",
    heard: "brightness and roughness, well.",
    glyph: `<path class="gl" d="M1 11.5 L7 2.5 L7 11.5 L13 2.5 L13 11.5 L19 2.5"/>`,
    frag: SEED_VCO,
  },
  {
    kind: "supersaw", tag: "Supersaw", name: "supersaw", sort: "source", group: "sources",
    ins: 0, modTarget: "pitch", phi: "n_supersaw",
    tags: ["saw", "stack", "detune", "wide", "trance", "unison", "thick"],
    blurb: "Seven saws detuned against each other, plus a sub. The sound of a chord played by one note.",
    heard: "brightness and roughness. The model hears left and right summed, so the width collapses before it hears it.",
    glyph:
      `<path class="gl-ghost" d="M0.5 9.5 L6 2 L6 9.5 L11.5 2 L11.5 9.5 L17 2"/>` +
      `<path class="gl-ghost" d="M2.5 13 L8 5.5 L8 13 L13.5 5.5 L13.5 13 L19 5.5"/>` +
      `<path class="gl" d="M1.5 11.5 L7 4 L7 11.5 L12.5 4 L12.5 11.5 L18 4"/>`,
    frag: () => ({ Supersaw: { octave: 0, detune: 0.35, mix: 0.5, mod_depth: 0.3, modulation: "None" } }),
  },
  {
    kind: "wavetable", tag: "Wavetable", name: "wavetable", sort: "source", group: "sources",
    ins: 0, modTarget: "morph", phi: "n_wavetable",
    tags: ["wt", "morph", "digital", "sweep", "table", "shape"],
    blurb: "Eight bandlimited shapes on one dial. Morph sweeps between them while the note is still sounding: the first source here whose timbre moves.",
    heard: "brightness, and the movement itself through the spectral change over the sample.",
    glyph:
      `<path class="gl" d="M1 3.4 q2.3 -2.8 4.6 0 t4.6 0 t4.6 0"/>` +
      `<path class="gl" d="M1 11.2 h2.6 v-3 h3.1 v3 h3.1 v-3 h3.1 v3 h2.9"/>` +
      `<path class="gl-mark" d="M17.6 4.6 V9.4 M16.3 8.2 l1.3 1.4 l1.3 -1.4"/>`,
    frag: () => ({ Wavetable: { table: "Saw", octave: 0, morph: 0.35, mod_depth: 0.3, modulation: "None" } }),
  },
  {
    kind: "pluck", tag: "Pluck", name: "pluck", sort: "source", group: "sources",
    // The slot drives the string's decay, not `brightness`: quiver only reads
    // brightness on the trigger edge, so modulating it would do nothing you
    // could hear between plucks. The rack prints this string on the mod jack,
    // so it has to name the control the compiler actually cables.
    ins: 0, modTarget: "decay", phi: "n_pluck",
    tags: ["string", "karplus", "physical", "guitar", "harp", "mallet", "koto"],
    blurb: "A string, modeled rather than sampled. Strike it and it rings: decay sets for how long, and brightness what the pick was made of.",
    heard: "its decay and its brightness. It has no sustain to speak of, which the amp envelope’s shape can’t hide.",
    glyph: `<path class="gl" d="M1 7 C2.4 0.8, 4 13.2, 5.6 7 C6.9 2.4, 8.2 11.6, 9.5 7 C10.6 3.8, 11.7 10.2, 12.8 7 C13.7 4.9, 14.6 9.1, 15.5 7 C16.3 5.6, 17.1 8.4, 17.9 7 L19 7"/>`,
    frag: () => ({ Pluck: { octave: 0, damping: 0.45, brightness: 0.6, mod_depth: 0.3, modulation: "None" } }),
  },
  {
    kind: "formant", tag: "Formant", name: "formant", sort: "source", group: "sources",
    // quiver's `vowel` port is a CONTINUOUS position interpolated across
    // A/E/I/O/U, not a five-way switch — which is why this earns a mod slot
    // and why the model can hear it at all: a vowel sweep is a spectral
    // movement, and spectral movement is what φ measures best.
    ins: 0, modTarget: "vowel", phi: "n_formant",
    tags: ["vowel", "voice", "vox", "throat", "talk", "choir", "ah", "oo"],
    blurb: "A glottal pulse through five resonators. Sweep the vowel and it speaks (ah, eh, ee, oh, oo) without ever leaving the keyboard.",
    heard: "as a moving centroid. The vowel itself is a formant pattern the model has no coordinate for; it hears the sweep, not the word.",
    glyph:
      `<path class="gl-rule" d="M0 12 H20"/>` +
      `<path class="gl" d="M1 12 C2.4 12, 2.7 3.2, 4.1 3.2 C5.5 3.2, 5.8 12, 7.2 12 ` +
      `C8.3 12, 8.6 5.8, 9.9 5.8 C11.2 5.8, 11.5 12, 12.8 12 ` +
      `C13.8 12, 14.1 8, 15.3 8 C16.5 8, 16.8 12, 18 12 L19 12"/>`,
    frag: () => ({ Formant: { vowel: 0.3, shift: 0.5, octave: 0, mod_depth: 0.3, modulation: "None" } }),
  },
  {
    kind: "noise", tag: "Noise", name: "noise", sort: "source", group: "sources",
    ins: 0, modTarget: null, phi: "n_noise",
    tags: ["white", "pink", "hiss", "wind", "percussion", "air", "snare"],
    blurb: "Every frequency at once: white is flat, and pink weighted toward the bottom. Filter it and it becomes wind, breath, or a snare.",
    heard: "flatness, loudly. It is the one source φ can pick out on its own.",
    glyph: `<path class="gl" d="M1 7 L2.3 2.6 L3.6 10.8 L4.9 4 L6.2 12 L7.5 3.4 L8.8 9.6 L10.1 2.4 L11.4 11.4 L12.7 4.6 L14 12.2 L15.3 3 L16.6 10 L17.9 4.4 L19 7.4"/>`,
    frag: () => ({ Noise: { color: "White" } }),
  },
  {
    // Plan-007 task 4. No `phi`: φ counts it for display (`n_audio_in`) and
    // has no column for it, so the model has no lean on the module itself;
    // it hears what the patch does to the clip. Adding it asks the browser
    // for an input (`queueStruct` → audio-in.js).
    kind: "audio_in", tag: "AudioIn", name: "audio in", sort: "source", group: "sources",
    ins: 0, modTarget: null, phi: null,
    tags: ["input", "mic", "microphone", "line", "interface", "guitar", "voice", "external", "effect"],
    blurb: "Your own signal, from a microphone or an interface. Patch it into a filter or a delay to play through it, or into a follower to modulate with it.",
    heard: "what the patch does to it, through the clip: your capture, or a built-in plucked phrase until there is one.",
    glyph:
      `<path class="gl-mark" d="M1 7 H4.5 M3 5.4 L4.6 7 L3 8.6"/>` +
      `<path class="gl" d="M6.5 7 L7.6 4.2 L8.7 9.4 L9.8 2.8 L10.9 11 L12 5 L13.1 9 L14.2 3.8 L15.3 10.2 L16.4 5.8 L17.5 8.2 L19 7"/>`,
    // Unity gain (`INPUT_GAIN_UNITY`, 24/36), the first input, both channels.
    frag: () => ({ AudioIn: { input: 0, gain: 24 / 36, channel: "Both" } }),
  },
  {
    // Plan-007 task 5, a player kind: the prior never draws it. Its played
    // branch (`input`) follows the pitch and gate of what it listens to
    // (`listen`, an AUDIO IN by default, so placing one asks for an input).
    // Live, one voice tracks and the keys' voices follow it (LivePoly's
    // lead). No `phi` column: φ counts it for display only.
    kind: "track", tag: "Track", name: "track", sort: "combine", group: "dynamics",
    ins: 2, inNames: ["play", "listen"], modTarget: null, phi: null, fields: ["input", "listen"],
    tags: ["pitch", "tracker", "follow", "sing", "hum", "voice", "guitar", "input", "yin"],
    blurb: "Plays its first chain from the pitch and the notes of what it listens to: sing or play into an AUDIO IN and the patch follows you.",
    heard: "what the chain it plays does, at the pitches of the clip’s notes.",
    glyph:
      `<path class="gl-ghost" d="M1 10 q1.2 -5 2.4 0 t2.4 0 t2.4 0 t2.4 0 t2.4 0 t2.4 0 t2.4 0"/>` +
      `<path class="gl" d="M1 11.5 H5 V7.5 H10 V4 H15 V7.5 H19"/>`,
    frag: () => ({
      Track: {
        band: "mid", sensitivity: 0.5, dynamics: 0.5, input: SEED_VCO(),
        listen: { AudioIn: { input: 0, gain: 24 / 36, channel: "Both" } },
      },
    }),
  },
  {
    // Plan-007 task 6, a player kind. Its output is its recording, never its
    // input: placed, it is silent until RECORD on its plate records what is
    // patched into it (takes.js).
    kind: "capture", tag: "Capture", name: "capture", sort: "proc", group: "space",
    ins: 1, modTarget: null, phi: null,
    tags: ["record", "sample", "loop", "resample", "take", "looper", "phrase", "input"],
    blurb: "Records what is patched into it, up to four seconds, and plays the take from the keys: once, while held, or round and round.",
    heard: "its take, played at the keys’ pitch. Until you record, it is silent.",
    glyph:
      `<path class="gl-rule" d="M0 12 H20"/>` +
      `<path class="gl" d="M1 7 q1.4 -4 2.8 0 t2.8 0 t2.8 0"/>` +
      `<path class="gl-mark" d="M12 3 V11 M14 4.5 L18 7 L14 9.5 Z"/>`,
    frag: () => ({ Capture: { play: "once", input: SEED_VCO(), take: null } }),
  },

  // ---- shape: the nonlinearities ----
  {
    kind: "fold", tag: "Fold", name: "wavefolder", sort: "proc", group: "shape",
    ins: 1, modTarget: "threshold", phi: "n_drive",
    tags: ["fold", "west coast", "buchla", "metallic", "harmonics", "timbre"],
    blurb: "Folds the peaks back on themselves at a threshold. Quiet in, nothing happens; loud in, a whole new harmonic series that grows with the level.",
    heard: "brightness and roughness climbing together as it folds harder.",
    glyph:
      `<path class="gl-rule" d="M0 3.6 H20"/>` +
      `<path class="gl" d="M1 12.4 L4.6 3.6 L6.6 7.8 L8.6 3.6 L11.4 12.4 L14.6 3.6 L16.6 7.8 L18.6 3.6"/>`,
    frag: () => ({ Fold: { threshold: 0.5, mod_depth: 0.3, input: SEED_VCO(), modulation: "None" } }),
  },
  {
    kind: "distortion", tag: "Distortion", name: "distortion", sort: "proc", group: "shape",
    ins: 1, modTarget: "drive", phi: "n_drive",
    tags: ["drive", "overdrive", "saturation", "fuzz", "grit", "warm", "tube", "dirt"],
    blurb: "Runs the signal into a wall. Soft rounds the peaks, hard clips them flat, tube leans on one side harder than the other.",
    heard: "brightness and roughness. Tube mode also shifts the DC the voice then has to block.",
    glyph:
      `<path class="gl-rule" d="M1 13 L19 1"/>` +
      `<path class="gl" d="M1 12.6 C5.4 12.4, 6.4 9.4, 10 7 C13.6 4.6, 14.6 1.7, 19 1.5"/>`,
    frag: () => ({ Distortion: { drive: 0.45, tone: 0.5, mode: "Soft", mod_depth: 0.3, input: SEED_VCO(), modulation: "None" } }),
  },
  {
    kind: "bitcrush", tag: "Bitcrush", name: "bitcrush", sort: "proc", group: "shape",
    ins: 1, modTarget: "bits", phi: "n_drive",
    tags: ["crush", "lo-fi", "digital", "8-bit", "aliasing", "sampler", "grit", "chiptune"],
    blurb: "Throws away bits and sample rate. The sound of an early sampler running out of memory, and nothing like saturation, because the damage is quantization, not clipping.",
    heard: "roughness and flatness. Its aliasing sits above where the model listens most.",
    glyph: `<path class="gl" d="M1 10.6 h2.6 V8 h2.6 V5 h2.6 V3.4 h2.6 V5 h2.6 V8 h2.6 V10.6 h2"/>`,
    frag: () => ({ Bitcrush: { bits: 0.55, downsample: 0.3, mod_depth: 0.3, input: SEED_VCO(), modulation: "None" } }),
  },

  // ---- filter: a group of one, on purpose ----
  {
    kind: "filter", tag: "Filter", name: "filter", sort: "proc", group: "filter",
    ins: 1, modTarget: "cutoff", phi: "n_filter",
    tags: ["lowpass", "highpass", "bandpass", "ladder", "svf", "cutoff", "resonance", "303", "sweep"],
    blurb: "The identity of a subtractive synth. Four modes on one module: three state-variable responses and a diode ladder that growls when you push it.",
    heard: "brightness and rolloff, the coordinates φ measures best. Nothing you do here is invisible to the model.",
    glyph: `<path class="gl" d="M1 5 H8.6 C10.6 5, 10.9 3, 12.1 3 C13.4 3, 13.7 7.2, 15.2 10 C16.4 12.3, 17.7 13, 19 13"/>`,
    frag: () => ({ Filter: { kind: "SvfLp", cutoff: 0.6, resonance: 0.3, mod_depth: 0.3, input: SEED_VCO(), modulation: "None" } }),
  },

  {
    kind: "eq", tag: "Eq", name: "eq", sort: "proc", group: "filter",
    ins: 1, modTarget: "mid", phi: "n_filter",
    tags: ["tone", "tilt", "shelf", "bass", "treble", "boost", "cut", "presence"],
    blurb: "Three bands of ±12 dB: a low shelf, a mid bell, and a high shelf. It arrives flat and does nothing until you move it: that is what a tone control is.",
    heard: "directly, as brightness and rolloff. The most legible thing in the palette to the model.",
    glyph: `<path class="gl" d="M1 4.6 H3.4 C5 4.6, 5.4 10.4, 7.6 10.4 C9.4 10.4, 10.2 10.4, 11.6 10.4 C13.6 10.4, 14 4.6, 16.2 4.6 H19"/>`,
    frag: () => ({ Eq: { low: 0.5, mid: 0.5, high: 0.5, mod_depth: 0.3, input: SEED_VCO(), modulation: "None" } }),
  },

  // ---- space: time and movement ----
  {
    kind: "delay", tag: "Delay", name: "delay", sort: "proc", group: "space",
    ins: 1, modTarget: "time", phi: "n_time",
    tags: ["echo", "repeat", "feedback", "tape", "slap", "dub", "flutter"],
    blurb: "Repeats what it hears, quieter each time. Modulate the time and the repeats bend pitch: that is tape flutter.",
    heard: "as a longer, more sustained sample. Its rhythm is not a coordinate φ has.",
    glyph:
      `<path class="gl-rule" d="M0 12 H20"/>` +
      `<path class="gl" d="M1.6 12 V2.6 M6.4 12 V5.8 M11.2 12 V8.2 M16 12 V10.2"/>`,
    // 0.35 is 14 ms — quiver maps time as 1 ms · 2000^cv, so the old default
    // landed in comb-filter territory and read as a tone change, not an echo.
    frag: () => ({ Delay: { time: 0.72, feedback: 0.35, mix: 0.35, mod_depth: 0.3, input: SEED_VCO(), modulation: "None" } }),
  },
  {
    kind: "chorus", tag: "Chorus", name: "chorus", sort: "proc", group: "space",
    ins: 1, modTarget: "depth", phi: "n_mod_fx",
    tags: ["ensemble", "width", "thicken", "detune", "shimmer", "80s", "stereo"],
    blurb: "A copy of the signal drifting in and out of tune with itself. One voice becomes a section, and the two sides go different ways.",
    heard: "as comb filtering, not as width: the model hears left and right summed, so it learns the artifact rather than the effect.",
    glyph:
      `<path class="gl-ghost" d="M1 7 q2.6 4.2 5.2 0 t5.2 0 t5.2 0"/>` +
      `<path class="gl" d="M1 7 q2.2 -4.2 4.4 0 t4.4 0 t4.4 0 t4.4 0"/>`,
    frag: () => ({ Chorus: { rate: 0.3, depth: 0.4, mix: 0.35, mod_depth: 0.3, input: SEED_VCO(), modulation: "None" } }),
  },
  {
    kind: "reverb", tag: "Reverb", name: "reverb", sort: "proc", group: "space",
    ins: 1, modTarget: "size", phi: "n_reverb",
    tags: ["room", "hall", "space", "tail", "ambient", "wash", "verb"],
    blurb: "Puts the sound somewhere. Size is how far the walls are, and damping what they are made of. Modulate size and the room breathes.",
    heard: "as a longer tail and a flatter spectrum. Its stereo depth is not measured.",
    glyph:
      `<path class="gl-rule" d="M0 12 H20"/>` +
      `<path class="gl" d="M2 12 V2 M5 12 V6.4 M7.2 12 V8.6 M9.4 12 V7.4 M11.6 12 V9.6 M13.8 12 V8.8 M16 12 V10.4 M18.2 12 V9.9"/>`,
    frag: () => ({ Reverb: { size: 0.5, damp: 0.5, mix: 0.3, mod_depth: 0.3, input: SEED_VCO(), modulation: "None" } }),
  },
  {
    kind: "phaser", tag: "Phaser", name: "phaser", sort: "proc", group: "space",
    ins: 1, modTarget: "depth", phi: "n_mod_fx",
    tags: ["sweep", "notch", "jet", "allpass", "swirl", "phase", "funk"],
    blurb: "Allpass stages sweeping a comb of notches through the sound. Where a chorus blurs, a phaser carves, and the feedback knob is what makes it whistle.",
    heard: "as a moving rolloff. Its notches are shallower than φ’s brightness coordinates resolve.",
    // Drawn as a response curve on the same axis convention as `filter`, so
    // SHAPE / FILTER / SPACE each read in their own domain and the phaser stops
    // colliding with the chorus's two-waveform picture.
    glyph: `<path class="gl" d="M1 4.4 H3.2 C4.2 4.4, 4.4 10.6, 5.4 10.6 C6.4 10.6, 6.6 4.4, 7.6 4.4 C8.8 4.4, 9 10.6, 10 10.6 C11 10.6, 11.2 4.4, 12.4 4.4 C13.6 4.4, 13.8 10.6, 14.8 10.6 C15.8 10.6, 16 4.4, 17.2 4.4 H19"/>`,
    // feedback is bipolar: 0.5 is the zero crossing, i.e. no resonance at all,
    // which is a phaser with its defining character switched off.
    frag: () => ({ Phaser: { rate: 0.42, depth: 0.6, feedback: 0.78, mod_depth: 0.3, input: SEED_VCO(), modulation: "None" } }),
  },

  {
    kind: "flanger", tag: "Flanger", name: "flanger", sort: "proc", group: "space",
    ins: 1, modTarget: "depth", phi: "n_mod_fx",
    tags: ["jet", "whoosh", "comb", "sweep", "metallic", "tape", "swirl"],
    blurb: "A copy of the signal delayed by a millisecond or two and swept. Where the phaser carves four notches, a flanger carves a whole harmonic comb: that is the jet-plane sound.",
    heard: "as a moving rolloff, and only weakly: the comb’s teeth are finer than φ’s brightness coordinates resolve.",
    // A dense comb — deliberately more teeth than the phaser's four, because
    // that is exactly what separates them to anyone who is not already an
    // expert, and the two sit in the same group.
    glyph: `<path class="gl" d="M1 4.6 q1 5.6 2 0 t2 0 t2 0 t2 0 t2 0 t2 0 t2 0 t2 0 t2 0"/>`,
    frag: () => ({ Flanger: { rate: 0.35, depth: 0.6, feedback: 0.62, mod_depth: 0.3, input: SEED_VCO(), modulation: "None" } }),
  },
  {
    kind: "granular", tag: "Granular", name: "granular", sort: "proc", group: "space",
    ins: 1, modTarget: "position", phi: "n_time",
    tags: ["grains", "cloud", "texture", "smear", "stretch", "shimmer", "blur"],
    blurb: "Chops what it hears into short grains and sprays them back. Position picks where in the recent past to read from, density how many at once: a sound scattered and put back together.",
    heard: "as a longer, flatter, less periodic sample. The scattering is exactly the kind of thing φ’s flatness coordinate is for.",
    glyph:
      `<path class="gl" d="M2 5 v2 M4 8.4 v2 M5.6 3.6 v2 M7.2 9.6 v2 M8.8 6 v2 M10.4 3.4 v2 ` +
      `M12 8.6 v2 M13.6 5.4 v2 M15.2 10 v2 M16.8 6.8 v2 M18.4 4.4 v2"/>`,
    frag: () => ({ Granular: { position: 0.5, size: 0.4, density: 0.6, mod_depth: 0.3, input: SEED_VCO(), modulation: "None" } }),
  },

  // ---- motion: periodic movement applied to a whole chain ----
  {
    kind: "tremolo", tag: "Tremolo", name: "tremolo", sort: "proc", group: "motion",
    ins: 1, modTarget: "depth", phi: "n_mod_fx",
    tags: ["amplitude", "pulse", "throb", "chop", "surf", "helicopter", "am"],
    blurb: "Level, moving on its own clock. Shape leans the LFO from a sine toward a triangle: a gentle swell at one end, a hard chop at the other.",
    heard: "as movement in loudness over the sample rather than in timbre, one of the few things φ measures that has nothing to do with brightness.",
    glyph:
      `<path class="gl-ghost" d="M1 7 q2.5 5 5 0 t5 0 t5 0 t3 0"/>` +
      `<path class="gl" d="M1 7 q2.5 -5 5 0 t5 0 t5 0 t3 0"/>`,
    frag: () => ({ Tremolo: { rate: 0.4, depth: 0.5, shape: 0.0, mod_depth: 0.3, input: SEED_VCO(), modulation: "None" } }),
  },
  {
    kind: "vibrato", tag: "Vibrato", name: "vibrato", sort: "proc", group: "motion",
    ins: 1, modTarget: "depth", phi: "n_mod_fx",
    tags: ["pitch", "wobble", "warble", "singer", "wow", "flutter", "tape"],
    blurb: "Pitch, moving on its own clock, applied to a whole chain rather than one oscillator. Wet all the way, because a half-wet vibrato is a chorus.",
    heard: "barely on its own. φ has no pitch coordinate; what reaches the model is the smearing a swept delay line leaves behind.",
    // Lobes that widen and narrow: the wavelength itself is what moves.
    glyph: `<path class="gl" d="M1 7 q0.7 -4.4 1.4 0 q0.9 4.4 1.8 0 q1.3 -4.4 2.6 0 q1.7 4.4 3.4 0 q1.3 -4.4 2.6 0 q0.9 4.4 1.8 0 q0.7 -4.4 1.4 0"/>`,
    frag: () => ({ Vibrato: { rate: 0.45, depth: 0.25, mix: 1.0, mod_depth: 0.3, input: SEED_VCO(), modulation: "None" } }),
  },

  {
    kind: "shift", tag: "Shift", name: "pitch shift", sort: "proc", group: "motion",
    ins: 1, modTarget: "shift", phi: "n_time",
    tags: ["harmony", "transpose", "octave", "detune", "harmonizer", "semitone", "chipmunk"],
    blurb: "Transposes what it hears without changing its speed, then blends the shifted copy back in. Set it to a third or a fifth and one note becomes an interval.",
    heard: "as a brighter or darker copy layered over the original: φ measures the sum, and has no coordinate for the interval itself.",
    glyph:
      `<path class="gl-ghost" d="M1 10.5 q1.6 -3.4 3.2 0 t3.2 0 t3.2 0 t3.2 0 t3.2 0"/>` +
      `<path class="gl" d="M1 4.2 q1.1 -3.4 2.2 0 t2.2 0 t2.2 0 t2.2 0 t2.2 0 t2.2 0 t2.2 0 t2.2 0"/>`,
    frag: () => ({ Shift: { semis: 0.62, window: 0.5, mix: 0.5, mod_depth: 0.3, input: SEED_VCO(), modulation: "None" } }),
  },

  // ---- dynamics: level shaped by a second signal ----
  // These are binary nodes like mix and ring mod, but the second child is a
  // *control*, not something you hear — which is exactly why they get their own
  // group rather than sitting in COMBINE.
  {
    kind: "comp", tag: "Comp", name: "compressor", sort: "combine", group: "dynamics",
    ins: 2, inNames: ["in", "key"], modTarget: "threshold", phi: "n_dynamics", fields: ["input", "sidechain"],
    tags: ["squash", "glue", "level", "sustain", "punch", "sidechain", "dynamics"],
    blurb: "Turns down whatever passes a threshold, by the ratio you set. Feed its key input from another chain and it is a sidechain compressor.",
    heard: "as a flatter, more sustained sample: φ’s crest and RMS coordinates read this one directly.",
    glyph:
      `<path class="gl-rule" d="M1 13 L19 1"/>` +
      `<path class="gl" d="M1 13 L8.5 5.5 C10.2 4, 11.6 3.6, 13.6 3.3 L19 2.8"/>`,
    frag: () => ({
      Comp: { threshold: 0.4, ratio: 0.5, makeup: 0.4, mod_depth: 0.3, input: SEED_VCO(),
              sidechain: SEED_VCO(), modulation: "None" },
    }),
  },
  {
    kind: "duck", tag: "Duck", name: "ducker", sort: "combine", group: "dynamics",
    ins: 2, inNames: ["in", "key"], modTarget: "amount", phi: "n_dynamics", fields: ["input", "key"],
    tags: ["sidechain", "pump", "breathe", "dip", "edm", "kick", "dance"],
    blurb: "Pushes the signal down whenever its key input gets loud, and lets it swell back. The pumping that a pad does under a kick.",
    heard: "as movement in loudness across the sample. The pumping is a real φ coordinate, unlike most rhythm.",
    glyph:
      `<path class="gl-mark" d="M4.2 12.6 V8"/>` +
      `<path class="gl" d="M1 4.4 H3.6 L4.6 11.2 C6.6 11.2, 8.2 6, 11.2 4.9 C13.8 4.5, 16.2 4.4, 19 4.4"/>`,
    frag: () => ({
      Duck: { amount: 0.7, threshold: 0.4, release: 0.35, mod_depth: 0.3, input: SEED_VCO(),
              key: MOD_BY_KIND.pluck.frag(), modulation: "None" },
    }),
  },
  {
    kind: "gate", tag: "Gate", name: "gate", sort: "combine", group: "dynamics",
    ins: 2, inNames: ["in", "key"], modTarget: "threshold", phi: "n_dynamics", fields: ["input", "sidechain"],
    tags: ["chop", "stutter", "rhythm", "tighten", "trance", "silence", "noise gate"],
    blurb: "Passes the signal only while its key input is loud enough, and shuts otherwise. Key it from something rhythmic and a pad becomes a pattern.",
    heard: "as a shorter, more transient sample. Chopping a drone changes almost every temporal coordinate at once.",
    glyph:
      `<path class="gl-rule" d="M0 12 H20"/>` +
      `<path class="gl" d="M1.6 7.4 q0.7 -3.6 1.4 0 t1.4 0 t1.4 0 M9 7.4 q0.7 -3.6 1.4 0 t1.4 0 ` +
      `M15.4 7.4 q0.7 -3.6 1.4 0 t1.4 0"/>`,
    frag: () => ({
      Gate: { threshold: 0.35, range: 0.7, release: 0.3, mod_depth: 0.3, input: SEED_VCO(),
              sidechain: MOD_BY_KIND.pluck.frag(), modulation: "None" },
    }),
  },

  // ---- combine: the branching sort ----
  {
    kind: "mix", tag: "Mix", name: "mix", sort: "combine", group: "combine",
    ins: 2, modTarget: null, phi: null,
    tags: ["blend", "crossfade", "layer", "two", "sum", "branch", "parallel"],
    blurb: "Crossfades two chains into one, at equal power. This is how a patch branches: everything else here is a straight line.",
    heard: "as whichever side you favor. The balance knob moves every audio coordinate at once.",
    glyph: `<path class="gl" d="M1 2.8 L9.6 7 L19 7 M1 11.2 L9.6 7"/>`,
    frag: () => ({
      Mix: { balance: 0.5, a: SEED_VCO(), b: { Vco: { wave: "Triangle", octave: 0, detune: 0.5 } } },
    }),
  },
  {
    kind: "ringmod", tag: "RingMod", name: "ring mod", sort: "combine", group: "combine",
    ins: 2, inNames: ["carrier", "mod"], modTarget: null, phi: "n_drive",
    tags: ["am", "ring", "metallic", "bell", "inharmonic", "clang", "radio", "dalek"],
    blurb: "Multiplies two chains together. What comes out is the sum and difference of their frequencies: inharmonic, so it reads as bell, metal, or radio rather than as a note.",
    heard: "as a jump in roughness and flatness. There is no ring-mod coordinate: the model hears the spectrum it produces, not the operation.",
    glyph:
      `<path class="gl-rule" d="M1 7 q4.5 -5.6 9 0 t9 0"/>` +
      `<path class="gl" d="M1 7 q1.5 -4 3 0 t3 0 t3 0 t3 0 t3 0 t3 0"/>`,
    // `b` is a sine, and deliberately NOT at a whole-octave interval: at an
    // exact octave the sum and difference tones land back on the harmonic
    // series and the result is a timbre change, not the bell the blurb
    // promises. detune 0.78 is +28 cents, enough to make it clang.
    frag: () => ({
      RingMod: { mix: 0.5, a: SEED_VCO(), b: { Vco: { wave: "Sine", octave: 1, detune: 0.78 } } },
    }),
  },

  {
    kind: "vocoder", tag: "Vocoder", name: "vocoder", sort: "combine", group: "combine",
    ins: 2, inNames: ["carrier", "voice"], modTarget: "bands", phi: "n_filter", fields: ["carrier", "modulator"],
    tags: ["talk", "robot", "vox", "speech", "choir", "formant", "daft"],
    blurb: "Splits one chain into bands, measures how loud each is, and imposes that shape on another. The carrier supplies the pitch, the voice supplies the words.",
    heard: "as the carrier’s brightness following the voice’s: a filter bank whose curve is drawn by a signal.",
    glyph:
      `<path class="gl-rule" d="M0 12 H20"/>` +
      `<path class="gl" d="M2 12 V6.2 M4.4 12 V3.6 M6.8 12 V7.8 M9.2 12 V4.6 M11.6 12 V9.2 ` +
      `M14 12 V5.2 M16.4 12 V8.2 M18.4 12 V6.6"/>` +
      `<path class="gl-ghost" d="M1.6 7.4 C4 2.6, 7 9, 9.8 4.8 C12.8 2.2, 15.6 8.6, 18.8 6.2"/>`,
    frag: () => ({
      Vocoder: {
        bands: 0.6, attack: 0.25, release: 0.3, mod_depth: 0.3,
        carrier: { Supersaw: { octave: 0, detune: 0.35, mix: 0.5, mod_depth: 0.3, modulation: "None" } },
        modulator: MOD_BY_KIND.formant.frag(),
        modulation: "None",
      },
    }),
  },

  // ---- modulation ----
  {
    kind: "lfo", tag: "Lfo", name: "lfo", sort: "mod", group: "modulation",
    ins: 0, modTarget: null, phi: "n_lfo",
    tags: ["wobble", "sweep", "cycle", "vibrato", "tremolo", "slow", "movement"],
    blurb: "A slow oscillator that never stops. Cabled anywhere, it makes that knob breathe on its own clock.",
    heard: "as movement across the sample: φ measures how much things change, not what changed them.",
    glyph: `<path class="gl" d="M1 10.6 L5.5 3.4 L10 10.6 L14.5 3.4 L19 10.6"/>`,
    frag: () => ({ Lfo: { wave: "Triangle", rate: 0.4 } }),
  },
  {
    kind: "env", tag: "Env", name: "mod env", sort: "mod", group: "modulation",
    ins: 0, modTarget: null, phi: "n_env",
    tags: ["envelope", "ad", "attack", "decay", "per note", "sweep", "pluck"],
    blurb: "Fires once per note and decays. This is the classic filter sweep: the shape that makes a note sound plucked, bowed, or blown.",
    heard: "clearly: it is the main thing shaping the sample’s spectral contour over time.",
    glyph: `<path class="gl" d="M1 12 L5 2.4 L19 12"/>`,
    frag: () => ({ Env: { attack: 0.2, decay: 0.5 } }),
  },
  {
    kind: "rand", tag: "Rand", name: "s&h rand", sort: "mod", group: "modulation",
    ins: 0, modTarget: null, phi: "n_rand",
    tags: ["random", "sample and hold", "stepped", "wander", "burble", "chance", "glide"],
    blurb: "Holds a new random value at every tick. Glide smooths the steps, which is the difference between a burble and a wander.",
    heard: "as instability. Two takes of the same sound differ, which is itself a thing to like.",
    glyph: `<path class="gl" d="M1 9 h3 V4 h3 V11.2 h3 V6 h3 V8.6 h3 V3.4 h2"/>`,
    frag: () => ({ Rand: { rate: 0.4, glide: 0.0 } }),
  },
  {
    kind: "follow", tag: "Follow", name: "follower", sort: "mod", group: "modulation",
    ins: 0, modTarget: null, phi: "n_follow",
    tags: ["envelope follower", "dynamic", "react", "duck", "auto", "responsive", "self"],
    blurb: "Listens to what is already going into this module and turns its loudness into modulation. The patch starts responding to itself.",
    heard: "as a coupling between loudness and timbre: φ sees the result, not the cause.",
    glyph:
      `<path class="gl-ghost" d="M2 7 L3 3.6 L4 10.4 L5 4.2 L6 10 L7 4.8 L8 9.6 L9 5.4 L10 9 L11 5.9 L12 8.4 L13 6.3 L14 8 L15 6.6 L16 7.6 L17 6.9 L18 7.3"/>` +
      `<path class="gl" d="M1 12.4 C2.6 3, 3.4 2.6, 5.2 3.2 C8.6 4.2, 13 9.4, 19 11.8"/>`,
    frag: () => ({ Follow: { sens: 0.5, release: 0.4 } }),
  },
  {
    kind: "euclid", tag: "Euclid", name: "euclid", sort: "mod", modSort: "leaf", group: "modulation",
    ins: 0, modTarget: null, phi: "n_mod_logic",
    tags: ["rhythm", "pattern", "clock", "pulse", "gate", "steps", "polyrhythm", "tick"],
    blurb: "Spreads a number of pulses as evenly as it can across a number of steps: the pattern behind most drum machines. Cabled to a cutoff, a pad starts playing a rhythm.",
    heard: "as movement on a grid. φ has no coordinate for rhythm; what reaches the model is that the sample stops sitting still.",
    glyph:
      `<path class="gl-rule" d="M0 12 H20"/>` +
      `<path class="gl" d="M1.4 12 V5 M6.2 12 V5 M11 12 V5 M15.8 12 V5"/>` +
      `<path class="gl-ghost" d="M3.8 12 V8.6 M8.6 12 V8.6 M13.4 12 V8.6 M18.2 12 V8.6"/>`,
    frag: () => ({ Euclid: { rate: 0.45, steps: 0.35, pulses: 0.4 } }),
  },
  {
    kind: "steps", tag: "Steps", name: "steps", sort: "mod", modSort: "leaf", group: "modulation",
    // Counted with s&h rand in φ (`StructFeatures::n_stepped`): to the ear
    // both are a value that jumps on a clock.
    ins: 0, modTarget: null, phi: "n_rand",
    tags: ["sequence", "sequencer", "step", "steps", "pattern", "rhythm", "stepped", "bars", "melody", "marbles"],
    blurb: "Plays a short pattern of values on its own clock: up to eight steps, each one a bar you draw. Cabled to a cutoff or a fold, the timbre gets a rhythm of its own.",
    heard: "as stepped movement, counted with s&h rand because the ear hears both as a value that jumps on a clock. φ cannot tell which values you drew.",
    glyph:
      `<path class="gl-rule" d="M0 12.5 H20"/>` +
      `<path class="gl" d="M2.5 12.5 V9 M7.5 12.5 V5.2 M12.5 12.5 V2 M17.5 12.5 V7.4"/>` +
      `<path class="gl-ghost" d="M1 9 h3 L6 5.2 h3 L11 2 h3 L16 7.4 h3"/>`,
    frag: () => ({
      Steps: { rate: 0.6, length: 0.35, slew: 0.2, values: [0.0, 0.4, 1.0, 0.6, 0.2, 0.8, 0.3, 0.9] },
    }),
  },

  // ---- CV shapers: these WRAP the modulator already in the slot ----
  {
    kind: "quantize", tag: "Op", name: "quantize", sort: "mod", modSort: "op", group: "cvshape", params: ["root", "scale"],
    ins: 0, modTarget: null, phi: "n_mod_shape",
    tags: ["scale", "snap", "notes", "melody", "musical", "key", "semitone", "minor"],
    blurb: "Snaps whatever is driving it onto the notes of a scale. This is what turns a random voltage into a melody instead of a siren.",
    heard: "as pitch content that lands on a key. φ measures the spectrum, not the interval, so what it sees is the sample becoming less smeared.",
    glyph: `<path class="gl" d="M1 11 h2.6 V8.6 h2.6 V6.2 h2.6 V3.8 h2.6 V6.2 h2.6 V8.6 h2.6 V11 h2"/>`,
    frag: () => ({ Op: { kind: "quantize", p0: 0.0, p1: 0.4, input: { Rand: { rate: 0.5, glide: 0.0 } } } }),
  },
  {
    kind: "slew", tag: "Op", name: "slew", sort: "mod", modSort: "op", group: "cvshape", params: ["rise", "fall"],
    ins: 0, modTarget: null, phi: "n_mod_shape",
    tags: ["glide", "smooth", "portamento", "lag", "ramp", "soften", "sand"],
    blurb: "Limits how fast its input can move, with separate times up and down. Every step becomes a ramp: the difference between a burble and a wander.",
    heard: "as slower spectral movement. The steps it removes were the part φ noticed most.",
    glyph:
      `<path class="gl-ghost" d="M1 10.5 h4 V4 h5 V10.5 h4 V4 h5"/>` +
      `<path class="gl" d="M1 10.5 h2.6 L6.4 4 h2.2 L11 10.5 h2.4 L16 4 h3"/>`,
    frag: () => ({ Op: { kind: "slew", p0: 0.35, p1: 0.5, input: { Rand: { rate: 0.5, glide: 0.0 } } } }),
  },
  {
    kind: "rectify", tag: "Op", name: "rectify", sort: "mod", modSort: "op", group: "cvshape", params: ["mode"],
    ins: 0, modTarget: null, phi: "n_mod_shape",
    tags: ["fold", "abs", "positive", "negative", "half", "double", "polarity"],
    blurb: "Folds a modulator onto one side of zero. A triangle through it comes out at twice the rate; a bipolar source comes out only ever pushing one way.",
    heard: "as a doubling of the modulation rate, or as a modulator that only ever adds.",
    glyph:
      `<path class="gl-rule" d="M0 7 H20"/>` +
      `<path class="gl-ghost" d="M1 3.4 L5 10.6 L9 3.4 L13 10.6 L17 3.4"/>` +
      `<path class="gl" d="M1 3.4 L3 7 L5 3.4 L7 7 L9 3.4 L11 7 L13 3.4 L15 7 L17 3.4"/>`,
    frag: () => ({ Op: { kind: "rectify", p0: 0.5, p1: 0.0, input: { Lfo: { wave: "Triangle", rate: 0.4 } } } }),
  },
  {
    kind: "hold", tag: "Op", name: "hold", sort: "mod", modSort: "op", group: "cvshape", params: ["rate"],
    ins: 0, modTarget: null, phi: "n_mod_shape",
    tags: ["sample and hold", "step", "freeze", "latch", "clock", "stair"],
    blurb: "Samples whatever is driving it on a clock and holds that value until the next tick. Unlike s&h rand it samples a modulator you chose, not noise.",
    heard: "as stepped rather than continuous movement.",
    glyph:
      `<path class="gl-ghost" d="M1 7 q2.2 -4 4.4 0 t4.4 0 t4.4 0 t4.4 0"/>` +
      `<path class="gl" d="M1 8.6 h3 V4.4 h3 V6.6 h3 V10.4 h3 V6.6 h3 V4 h2"/>`,
    frag: () => ({ Op: { kind: "hold", p0: 0.45, p1: 0.0, input: { Lfo: { wave: "Sine", rate: 0.5 } } } }),
  },

  // ---- CV combiners: two modulators in, one out ----
  // Six variants of one shape, so they share a glyph vocabulary: the two
  // inputs on the left, the decision on the right.
  ...[
    ["min", "min", "the lower of the two, sample by sample: whichever modulator is quieter wins",
     `<path class="gl-ghost" d="M1 4 L9 4"/><path class="gl-ghost" d="M1 10 L9 10"/><path class="gl" d="M9 4 L11 10 L19 10"/>`,
     ["low", "floor", "smaller", "whichever"]],
    ["max", "max", "the higher of the two: the loudest modulator at each instant takes over",
     `<path class="gl-ghost" d="M1 4 L9 4"/><path class="gl-ghost" d="M1 10 L9 10"/><path class="gl" d="M9 10 L11 4 L19 4"/>`,
     ["high", "ceiling", "larger", "whichever"]],
    ["and", "and", "high only while both are high: the overlap of two patterns",
     `<path class="gl-ghost" d="M1 4 h5 v0 M1 10 h7"/><path class="gl" d="M6 11 h2 V4 h4 V11 h7"/>`,
     ["both", "overlap", "gate", "logic", "intersect"]],
    ["or", "or", "high while either is high: two patterns laid over each other",
     `<path class="gl-ghost" d="M1 4 h4 M1 10 h6"/><path class="gl" d="M1 11 h3 V4 h5 V11 h2 V4 h4 V11 h4"/>`,
     ["either", "union", "gate", "logic", "merge"]],
    ["xor", "xor", "high while exactly one is: two rhythms that never land together",
     `<path class="gl-ghost" d="M1 4 h4 M1 10 h6"/><path class="gl" d="M1 11 h3 V4 h3 V11 h3 V4 h3 V11 h6"/>`,
     ["exclusive", "either but not both", "polyrhythm", "logic", "cross"]],
    ["switch", "switch", "passes one or the other depending on which is winning: a hard cut between two modulators",
     `<path class="gl-ghost" d="M1 4 h6 M1 10 h6"/><path class="gl" d="M7 4 L11 4 M7 10 L10 10 L11 4 M11 4 h8"/>`,
     ["route", "select", "either", "punch", "swap"]],
  ].map(([kind, name, what, glyph, tags]) => ({
    kind, tag: "Pair", name, sort: "mod", modSort: "pair", group: "cvlogic",
    ins: 0, modTarget: null, phi: "n_mod_logic",
    tags: [...tags, "combine", "two"],
    blurb: `Takes two modulators and gives back ${what}.`,
    heard: "as a modulation shape φ has no name for: it sees only the movement that results.",
    glyph,
    // `a` is the modulator already in the slot when you place this; `b` is a
    // second one it needs to be worth having, so it arrives with an LFO
    // rather than an empty branch the grammar would fold away.
    frag: () => ({
      Pair: {
        // `ModOp`/`PairOp` serialise snake_case, and the palette's own kind
        // strings already are — capitalising here sent `"Min"` at an enum
        // spelled `"min"`, which failed to deserialise and rejected the whole
        // edit.
        kind,
        a: { Lfo: { wave: "Triangle", rate: 0.4 } },
        b: { Lfo: { wave: "Sine", rate: 0.62 } },
      },
    }),
  })),
];

export const MOD_BY_KIND = Object.fromEntries(MODULES.map((m) => [m.kind, m]));
// The mod envelope is the one module whose engine spellings differ: `ModKind`
// serialises as `env` (what a structural edit sends) while `RackModule.kind`
// reads `modenv` (what the rack draws). Both resolve to the same entry, so no
// surface has to know which one it is holding.
MOD_BY_KIND.modenv = MOD_BY_KIND.env;
// `Op` and `Pair` are one serde tag each across ten palette entries, so a bare
// tag lookup would resolve every quantizer to whichever shaper was declared
// last. Those two go through `modEntry` instead, which reads the inner kind.
export const MOD_BY_TAG = Object.fromEntries(
  MODULES.filter((m) => m.tag !== "Op" && m.tag !== "Pair").map((m) => [m.tag, m]),
);

export const SOURCE_TAGS = MODULES.filter((m) => m.sort === "source").map((m) => m.tag);

/** The palette's sections, in signal-flow order — which is deliberately not the
 *  order the grammar's categoricals are in. Enum order is an append-only wire
 *  format; this is how a person builds a patch. */
export const NB_GROUPS = [
  { id: "sources", label: "sources", amber: false, note: "where the sound starts" },
  { id: "shape", label: "shape", amber: false, note: "what dirties it" },
  { id: "filter", label: "filter", amber: false, note: "what takes away" },
  { id: "space", label: "space", amber: false, note: "where it sits" },
  { id: "motion", label: "motion", amber: false, note: "what makes it move" },
  { id: "dynamics", label: "dynamics", amber: false, note: "what a second signal controls" },
  { id: "combine", label: "combine", amber: false, note: "how chains meet" },
  { id: "modulation", label: "modulation", amber: true, note: "what moves the knobs" },
  { id: "cvshape", label: "shape cv", amber: true, note: "what bends a modulator" },
  { id: "cvlogic", label: "combine cv", amber: true, note: "two modulators, one cable" },
];

/** Modules that can only replace a node, never splice into one. */
export const SOURCE_KINDS = MODULES.filter((m) => m.sort === "source").map((m) => m.kind);

/** Display name for an engine `kind` string. */
export function kindName(kind) {
  return MOD_BY_KIND[kind]?.name ?? kind;
}

/** Does the module at this rack kind carry a modulation slot? */
export function kindModTarget(kind) {
  return MOD_BY_KIND[kind]?.modTarget ?? null;
}
