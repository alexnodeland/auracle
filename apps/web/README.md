# Auracle web app

A full instrument in one frame (Plan-008, to the prototype in
`docs/notes/vision-2026-09/prototype/`): a header (the wordmark and its
lamp, the sound in hand with ▶, its face and its name, the job slot while long
work runs, ⌘K's Find or do anything, and a … menu), the bank on the left, the stage with the
levels at its right edge, and a **playable keyboard** docked at the bottom
(KEYS and the octave, the keybed, and VOL, MIDI, ● REC and KEYS ⋯) — the
current patch runs live in an AudioWorklet (4-voice poly). No page scrolling;
everything is visible at once.

PERFORM, PATCH, EVOLVE, TASTE and LEARNING are **levels** of one space around
the sound in hand (`shell.js`, `levels.js`): TASTE zoomed out, PATCH zoomed
in, LEARNING past TASTE, EVOLVE beside PERFORM. Three places hold them in one
bar (`bar.js`): Perform (PERFORM, PATCH), Evolve, and Taste (TASTE, LEARNING),
with a switch between the halves. It goes there, as do ⌥1–3, ⌥↑/⌥↓ and
⌥←/⌥→ (ADR-017), ⌥ and the wheel, and a pinch; a move
carries the sound's face from one level to the next. It opens at PERFORM, or at the level in
the address's hash, or the one you were at last. Holding ⌥ (or MODEL in the
header on a touch screen) shows **the model view**: the bank's guesses and the pool in the
order the model rates it, TASTE's side of its toggle, EVOLVE's guess for the
pair before you pick, what it makes of the patch in PATCH, and which way your
taste leans along each of PERFORM's controls. The whole session **autosaves to IndexedDB**
(bank, names, taste history, settings) and restores on reload.

The sidebar is **three banks**, not one list with filters: **pool** (the
sounds the model weighs and breeds from), **saved** (what you saved), and
**presets** (the hand-made library, browsed in place by family), three tabs
over **Find a sound**. A row is its face and name, with its actions (compare,
▶, ★, save, cut) on approach. A `?` at the end of the find row walks through
what a generation is and what evolving costs.

- **PERFORM** — the sound under your hands: up to eight named controls from
  a palette of eighteen (Bright, Snap, Motion, Body, Grit, Space to start),
  placed, hidden and ordered with Arrange (in …) and wired onto this patch's knobs
  by its own measured response (every preset's six ship measured), a Wander
  dial (still → ideas → drift → roam), pads to Keep, go Back, grow an Offer
  into a second slot and Take it or Pass, one switch from your sound to the
  offer (or anywhere between), velocity → timbre, and stage mode (⇧F, in PERFORM). MIDI controllers auto-map onto the deck's
  first eight controls.
- **PATCH** — the patch is the hero, as the specimen's canvas (Plan-008 C2a):
  a head (PATCH · family, the name, *4 modules · 1 modulator, in signal
  order*, the edit bar once edited, ⚡ EVOLVE FROM THIS with its locks under
  ▾, ADD MODULE, NEW PATCH, HOW TO READ THIS), and the full rack in a rounded
  well (modules in signal order, cables, every knob at its true position, mod
  wires pulsing at their modulator's rate and labelled with their depth and
  rate), into OUT and the sound's measured face, which plays on a click.
  Editable and lockable, playable from the keyboard while you turn knobs, and
  walked with the arrows in signal order. Knobs wear value arcs and read in
  **musical units** (`840 Hz`, `24 ms`, `−6.0 dB`, `+12 ¢`), and a **live scope**
  traces the output while you play. The camera sits in the well's corner, the
  catalog opens over its left on demand, TEACH votes without leaving the view,
  and a **next-step** line says what to do now.
- **EVOLVE** — duels (click a card to play that candidate live; ▶ SAMPLE for
  the fixed A/B stimulus) under a **teaching meter** that counts down to the
  next refit and takes the strip over when the model learns. Candidates carry
  names, not s-expressions. Plus EVOLVE POOL and the generation lineage.
- **TASTE** — the map of the pool (`taste.js`): each sound where the
  engine's map puts it, an amber halo for its rating, size for the
  posterior's *uncertainty*. Each pick draws as an arrow from the sound
  passed to the sound picked, and every halo moves to the ratings the pick's
  reply carries (`WasmEngine::belief`); a refit settles them all at once.
- **LEARNING** — the model room (`taste.js`): the chosen style's weights
  with ±1σ whiskers (nameable style chips, exemplar audition),
  the direction liking rises on the map, every forecast scored with Brier
  skill (a running hit-rate is not a proper scoring rule and is pinned near
  50% by an acquisition function that serves near-ties on purpose), copy as
  JSON, and the math, its numbers read from the engine.

## The catalog (the node bank)

PATCH's **catalog** (ADD MODULE, or `/`, opens it over the left of the well) —
forty-five
modules in ten signal-flow groups (sources → shape → filter → space → motion
→ dynamics → combine → modulation → shape cv → combine cv), not one alphabetical shelf. Every entry carries four things at
rest: a **transfer-function glyph** (what this does to a wave — never a
pictogram, so the set cannot drift as it grows), the name a synthesist would
use, a **port signature** in both phosphors, and, under the model view (⌥),
once the model has been fitted *and* at least five patches in the pool use the
module, a **θ bar with a ±σ whisker**. Below that support threshold it draws a dash: "the model barely
likes this" and "the model has never seen this" must not look alike.

`/` focuses the index, which matches by **sound as well as by name** — *grit*
finds distortion and bitcrush, *wander* finds s&h rand, *vowel* finds the
formant oscillator. Hovering an entry opens its **spec card** over the
well's foot (focusing one, a card beside the catalog): one sentence in the app's voice, the port map, the
parameters it will arrive with, an honest line about what the model believes
(with four distinct silences — not measured / not fitted / too few examples /
here is the belief), and a **heard as** line saying what the feature extractor
can and cannot pick up. Chorus's says the model will not learn it, because φ has
no stereo-width coordinate.

Placing is **arm-and-place**: click a module and it is in your hand; every
socket it can legally go into lights up and *names what will happen there* —
green **inserts** ahead of what is in the socket, amber **replaces** it. Click a
lit ○ to place, `esc` to put it down; the well's top line names it with its
price and a ▶ to hear it at a socket first. Press-drag from an entry still works for
anyone who prefers it, and a missed drop now says so instead of silently doing
nothing. Every placement is one undo step and the toast offers **take it out**.

The whole path has a keyboard equivalent, which wiring did not have at all
before: arrows walk the catalog (one tab stop per group), `enter` arms,
arrows then walk the **lit sockets** with each one announced, `enter` places.
**IN THIS PATCH** lists what the bench patch is made of; clicking a pill jumps
to that module in the rack. **SET ASIDE** comes first: what was unplugged,
deleted or bypassed, to drag back (the well's foot counts it too, so staged
work is never hidden). Which groups are folded persists; the catalog itself
opens when asked.

Modulation is a **sort, not a slot**: a cable can carry `s&h rand → quantize →
slew` before it reaches a cutoff, and the rack draws the whole chain in amber.
Dropping a CV shaper on an occupied slot **wraps** what is already there rather
than evicting it, and the socket says which of fill / replace / wrap you are
about to do.

The rack's ⋯ menu no longer reprints the module list: **replace with…** and
**insert after…** hand off to the catalog with the socket already chosen and lit.
One inventory, one place — the palette and the right-click menu cannot describe
different instruments.

On first run a **warm-start** screen asks you to pick 3 of 9 presets — one
~30 s interaction worth 18 pairwise observations, which is how the model gets
past a cold start that the repo's own synthetic gates measure in the hundreds
of duels. Those nine are **sampled one per family first** from the 62-patch library
and only those nine are loaded: the screen used to render a card per preset and
load every one of them, which at 62 would be a scrolling first run that
overflowed a 40-slot pool before the user had said anything. Library size
and grid size are independent on purpose.

Playing: on-screen keys (mouse/touch with glissando), computer keys
`a w s e d f t g y h u j k o l p ; '` (Ableton layout, `z`/`x` octave), or a
**MIDI keyboard** (velocity, pitch bend, sustain pedal). HOLD latches,
◼ panics; KEYS ⋯ at the dock's right end also has an **arpeggiator**
(pattern / division / BPM / gate / swing), **unison**, **sync** and **glide**,
and beside it **● rec** bounces your playing to a WAV. ⌘Z first takes back a
pick or cut still inside its seven seconds, at any level; after that, ⌘Z / ⇧⌘Z undo and redo workbench edits in PATCH only.
Press `?` in-app for the full map.

**Keyboard and screen readers.** Tab reaches the bank as a single stop (arrows
to move, Enter to open, `1`–`5` to rate, `m` to save) and the rack as a single
stop (arrows between controls, ↑/↓ to turn, Shift for fine, `L` to lock). The
bank's cursor is announced: rows carry ids and the list carries
`aria-activedescendant`, which it did not — it claimed `role="listbox"` while
arrowing through it said nothing at all. Because the row's buttons are
deliberately outside the tab order, the row's own label has to carry what they
encode, so it announces name, id, saved state, rating and prediction. The save
key is `m` rather than the obvious `s` because `s` is a note in the Ableton
layout and the global handler deliberately lets note letters through even when
a control has focus — binding it here would have played a D on every save.

Letter keys only play notes when
focus is not in the interface. Transient messages go to an `aria-live` toast
stack; conditions that persist — a muted unvetted patch, a crashed engine — go
to a pinned `role="alert"` strip that stays until resolved.

## Architecture

- **live-audio.js** builds the AudioWorklet as a blob (wasm-bindgen glue is
  inlined behind a TextDecoder/TextEncoder polyfill — worklets have neither
  fetch nor text codecs) and transfers the **raw wasm bytes** for a
  synchronous in-worklet compile (a transferred `WebAssembly.Module` arrives
  as a messageerror in some engines). `LivePoly` (auracle-wasm) holds N
  compiled copies of the patch — the same `compile()` path evolution uses,
  limiter included — with oldest-note stealing and silent-tail voice
  parking. Every workbench edit re-patches the live instrument.

  **A patch swap compiles on the render thread.** `set_patch` parses the tree
  JSON in the worklet's `onmessage`, and the rebuild runs one full `compile()`
  per voice per quantum, for `n_voices` quanta, while this node's own gain is
  zero. "A dropped quantum of silence is inaudible" is true of this node only:
  the duel auditions, the master gain, the analysers and the recorder share
  the render thread, and a compile that overruns the ~2.9 ms quantum is a
  glitch in *their* output. On the machines measured one voice compiles well
  inside a quantum; a large patch on a slow laptop does not always. The fix —
  compile in the engine worker and transfer a ready voice, or at least parse
  off-thread — is recorded in `live.rs`'s header and not yet done. Everything
  *else* the worklet does per quantum is allocation-free: the arpeggiator
  reuses two buffers sized for a full keyboard, and knob writes scan a table
  of live handles interned once per swap rather than allocating a `String`
  and hashing per voice.

- **worker.js** owns the wasm engine: pool filling (each candidate is
  compiled, rendered, vetted, featurized), posterior fits, refinement, and
  the workbench (address-based knob edits re-render off-thread). Candidates
  are addressed by stable id. Boot is **progressive**: the bank is
  standardized and posted as `playable` at 8 patches — that is when the veil
  lifts and the first duel is dealt — and the remaining ~32 fill in chunks
  that yield to the message queue between batches, so playing during the fill
  is real rather than cosmetic. `filled` still fires, and everything
  downstream of it still runs. `fill_progress` carries `stage`/`stages` so a
  restore and the top-up fill each own a labelled share of the boot bar.
  The deals of a session opened with a seed in the address (`?seed=`,
  `init`'s `seeded`) that fills at boot keep to the fill's schedule (the
  k-th from the first 8·(k+1) sounds, whether or not the fill has finished)
  and wait in `dealsWaiting` for any not yet folded in, so a seed deals the
  same pairs at any machine speed; a bank restored whole has no schedule.
  An ordinary session has none either: its deals are drawn at once from the
  sounds that have joined, so a pick never waits for more to join (#211,
  ADR-025).

  **The player first.** Requests are served in three lanes, most urgent
  first and in arrival order within a lane: *now* (every gesture, and
  everything that must stay in order with one — edits, votes, opens, renders,
  saves, logs), *soon* (long work the player asked for: `refine`,
  `refine_from`, a pressed offer, the first `perform_wire` of the patch in
  their hands) and *later* (`fit`, `perform_drift`, and anything main tags
  `bg: true` — re-measurements, booth pre-warms, spare and Wander offers,
  `load_preset` with `prewarm`). Long jobs that can be cut into renders hold
  the floor and breathe between pieces, answering every *now* request that
  arrived meanwhile: `perform_wire` is measured in rounds
  (`perform_wire_plan` names the renders still owed without rendering,
  `memo_render` makes one, `perform_wire_known` finishes from the memo — the
  same numbers as `perform_wire`, pinned natively by
  `a_planned_measurement_is_the_measurement`). So are PERFORM's offers and
  drifts (`walkRun`): `perform_offer_begin` / `perform_drift_begin` start a
  job in the engine, `perform_job_step` advances it one MH step (at most one
  render) per turn with a `breathe` between, and `perform_job_finish` is the
  reply; a spare (*later*) pauses with its job intact when *soon* work
  arrives, and `retire` drops a paused or running walk. Before this a spare
  offer was one call of 18 to 60 renders and a pick (`perform_record`) waited
  behind it. A *later* measurement gives
  the floor up to *soon* work and resumes from the memo. `refine` and
  `refine_from` are **walk jobs** instead: their walks run on the farm, they
  never hold the floor, and only a `fit` or another `refine` waits for a
  running generation (a second `refine_from` for the first). The breed job
  (`breedOpen`) stringifies `refine_jobs`' context once, hands each job to the
  crew, holds results that land early, and absorbs them in job order with
  `refine_absorb`, one per turn, posting each as `refine_child` (the child, the
  ranked rows, `refine_retiring`) and `refine_progress` (with an `eta` from
  this session's walk times). `refine_stop` and `refine_from_stop` are
  answered on arrival. With no crew, or for a walk a worker could not run,
  the job is walked here with `refine_seed` as a *soon* piece. `{type: "promote", req, kind}` moves a queued background
  offer to *soon* when Offer claims it; `{type: "retire", reqs}` demotes
  PERFORM's measurement of a patch it has left and answers its queued offers
  and drifts empty. `{type: "warm_cards", order}` (never answered) has the
  warm start's cards measured into the memo while the player chooses, one
  per turn in the background of *now* (`warm_card`), the picks first, so
  `warm_start`'s inserts are memo hits. `warm_start` posts `warm_first` (the
  first pick's `{id, index, json, makeup}`) as soon as it is inserted, and a
  preview's `load_preset` uses `load_preset_heard`, which keeps the render's
  audio so the `render` that follows is a memo hit (a card measured ahead
  has no audio kept, and its `render` renders it once). `tree_json` from an edit carries
  the tree's live `knobs` and echoes the edit's `why` (`"taken offer"`).

- **farm.js** is a stateless render worker — a wasm instance and nothing else.
  Boot's cost is ~40 renders, each a pure function of `(term, phrase)`, so
  main compiles the binary **once**, spawns
  `N = clamp(hardwareConcurrency − 2, 0, 6)` of these (capped at 2 when
  `deviceMemory ≤ 4`), and transfers one `MessagePort` per farm *into* the
  engine worker — after which main is out of the data path and no audition
  buffer ever touches the UI thread. No nested workers (Safari shipped those
  only in 16.4), no SharedArrayBuffer, no COOP/COEP, no build or server
  change. Override with `?farm=k` or `localStorage["auracle-renderers"]`;
  `0` is the serial path, which builds the same pool.

  Boot waits `FARM_HANDSHAKE_MS` (5 s) for a worker to report ready. A crew
  with a worker still starting then is kept: the fill or the restore begins
  in the engine worker, and a worker that reports ready later takes the
  rest (the fill hands it first the draws a crew that died left issued). A
  restore goes one bank entry at a time either way, and the engine worker's
  own reads each entry from the render store (`bankPass`), as a farm worker
  does. The store holds what a farm worker rendered and what an earlier
  restore rendered here, nothing else: a sound that joined in play (a walk's
  child, ⚡, a kept edit, an opened patch, a preset taken in) or a fill with
  no farm is rendered again by the next restore. With the farm, the first
  eight entries (`FARM_AUDIO_AHEAD`) are rendered with their audio whatever
  is stored.

  Boot's crew is reaped when boot ends. A generation or ⚡ raises a **walk
  crew** on demand: the engine worker posts `farm_want`, main spawns
  `walkWidth()` workers (boot's rule, but at least one wherever there are two
  cores) from the module it keeps (`sharedModule`: compiled at boot where
  boot had a farm, otherwise by the first crew) and answers `farm_ports`; the
  crew is reaped (`farm_done` with its crew id) after 60 s with nothing to
  walk (each worker closing once its render-store writes commit), or
  terminated at once (`now`) when a stop leaves it walking for nobody. A walk job is
  `walk_context` (once per worker per generation) then `walk` →
  `farm_walk(context, job)` → `walked`; `""` from `farm_walk` comes back as
  `cannot`, and the engine worker walks that job itself.

  **The pool is identical at every width, including 0.** Two properties make
  that structural rather than argued: draws are *indexed* — draw `i` is the
  prior sampled under `StdRng::seed_from_u64(splitmix64(fill_seed, i))`, so a
  term is a pure function of `(fill_seed, i)` — and results are absorbed in
  *index order*, so the pool at index `i` depends only on indices `< i`. A
  lost or timed-out job is therefore re-issued by index with no retained
  state, and speculative work past the stop point is simply discarded. Gated
  natively by `farm_width_does_not_change_the_pool` and
  `farm_absorption_reproduces_the_serial_pool`, on `(id, tree, raw φ)`.

  Restore is farmed too (`import_session_deferred_v2` → `bank_absorb` →
  `restore_finish`), which is the bigger win: it used to be a full bank of
  serial renders behind a bar pinned at zero. Every degradation path — a
  worker that never initializes, one killed mid-boot, a build-stamp mismatch,
  a browser that cannot structured-clone a `WebAssembly.Module` — falls back
  to the serial fill of the *same* draw stream, so it costs time and never
  content. The one exception is loud: a job retired after two attempts logs a
  console warning.

  Both restore paths ask the engine for a **verdict**, not a count
  (`import_session_deferred_v2`, `import_session_checked`). `unparseable` —
  the save exists and this build cannot read it — is posted to main as
  `restore_failed`, and is the one answer that must stop the next autosave.

- **Worker replies are load-bearing, so a request that throws must still
  reply.** `worker.js` runs every request through one `dispatch` under a
  `try/catch` that answers `{type: "engine_error", request, id, req, message,
  fatal, re}` (`re`, the request's own number, as every reply carries it:
  `docs/architecture/web-runtime.md` § The worker's replies); `main.js`
  releases exactly the state that request was holding
  (`releaseRequest`: `editInFlight`, `fitting`, `dealing`, the evolve buttons,
  a preview slot, …). PERFORM's requests are named by their `req`, and
  `perform.requestFailed` answers that one as an empty reply carrying the
  error, so a measurement stops saying *listening…* or *re-checking* and the
  status says it couldn't measure (or re-check) the patch. A request that
  arrives before the engine has booted is answered `not_ready`, never run,
  and named the same way (`request`, `req`, `re`); main lets a PERFORM one
  go through the same `perform.requestFailed`, and says nothing (`notReady`).
  Once the engine is down (a `fatal` one, or `perform.failAll`) PERFORM
  sends nothing more: a request it makes is answered as failed at once, and a spare and Wander
  stop asking. `fatal` means the engine is gone — the wasm build has
  `panic = "abort"`, so a Rust panic traps out of a `&mut self` call and every
  later call fails with wasm-bindgen's "recursive use of an object" — and the
  worker latches `poisoned`, answering everything after with the same fatal
  error rather than calling into the binary again. On the main thread
  `worker.onerror`, `worker.onmessageerror` and a fatal `engine_error` all
  reach `engineCrashed`: every in-flight flag is released (PERFORM's
  requests still out with `perform.failAll`), autosave stops (the
  record on disk is the last good session), and the pinned `role="alert"`
  says to reload. Non-fatal errors release their request and toast.
  An engine whose files never arrived has not crashed: that is a start that
  failed (`startLost`; `docs/architecture/web-runtime.md` § A start that
  fails).

- **A vote the engine did not take is reported, not counted.** `record_duel`,
  `record_keep` and `record_stars` answer `false` when an id has left the pool
  (a duel side evicted by a generation, a preset load or an import inside the
  7 s undo window); the worker's `status` reply carries `recorded` and the
  `vote` it describes, and main rolls back what it did optimistically — the
  star it lit (`prev` travels with the request), the refit count, the Brier
  tally (`pred` is `null` for an untaken vote) — and toasts that the patch is
  gone. `evolved_from` and `refined` carry the engine's `last_refine_reason`
  (`reason` / per-seed `reasons`); `outside_support` is the one that changes
  the advice, because no budget or lock-loosening reaches a seed the prior
  gives zero mass.

- **Persistence** is one IndexedDB record, `state`, shaped `{v: 2, session,
  ui}` (a v1 record has no `v` and reads the same). Two more keys guard it.
  `state-prev` is the record the page **booted from**, written once per
  session before the first overwrite: every restore migrates and repairs
  (schema conversions, clamped cells, dropped votes), and until this existed
  the first autosave made the repaired copy the only copy. It is written once
  per session rather than rotated on every save because a slot rotated every
  2.5 s would hold the already-migrated record within one vote of booting.
  `state-quarantine-<timestamp>` is where a save this build cannot parse is
  copied on `restore_failed`, *before* any write; a pinned `role="alert"`
  says where it is, and autosave stays off until the player chooses **start
  fresh** or reloads under a build that can read it. `idbPut` resolves on
  transaction completion and reports a refused write — a full quota used to
  fail in silence — through the same alert strip. One connection is kept for
  the life of the page. A fourth key, `state-edit`, holds the bench's edit not
  kept yet, or null: written by itself as each edit lands, with nothing asked
  of the engine, and in the same transaction as `state` whenever that is
  written or deleted (`unkept.js`;
  `docs/architecture/web-runtime.md` § An edit not kept yet).

- **Hit targets are measured, not eyeballed.** Two controls turned out to be
  much smaller than they looked, both because an SVG shape only hit-tests
  where it is *painted*. A jack's outer circle is unfilled, so only its 1.6px
  ring responded — scanning a jack's 11px diameter found 4 live pixels in two
  slivers. A knob's ticks, track and value arc all ride outside its body and
  intercepted the press, so a 44px face had a 36px control inside it. Both are
  fixed (`pointer-events: all` on the jack ring, `.knob-hit` covering the
  knob's whole face, decoration set to `pointer-events: none`). When adding a
  rack control, scan across it with `elementFromPoint` before trusting it.
- **Stars and saves are different questions, and must stay different
  controls.** ★ is an *observation*: it enters the taste log and moves θ.
  **save** is *storage*: it exempts a patch from eviction and logs nothing. The
  bank used to conflate them — a `saved` filter that meant "starred ≥ 1" over a
  pool that evicts by lowest posterior utility, i.e. it targeted precisely the
  oddball you loved before the model had learned it, and the app apologized for
  this in three separate strings. Merging the two is tempting and wrong: the
  moment a rating decides what survives, people rate strategically to protect
  patches, and every protective over-rating is a preference they never held.
  Pins live engine-side (`Candidate::pinned`, `BankEntry::pinned` with
  `#[serde(default)]`) because the engine is what evicts; holding them in the
  UI beside `starsById` would rebuild the same split that made the old bug
  possible. Capped at `pool_size / 4` so the pool can never be pinned solid —
  that state has no honest report, since it surfaces as `insert_candidate`
  returning `None`, which callers already render as "no proposal beat its
  parent".
- **Escape everything that a user or a file can name.** `renderBank` built rows
  by interpolating `r.name` straight into `innerHTML`. Renaming a patch to
  `<img src=x onerror=…>` executed, persisted into `BankEntry.name`, and
  re-fired on every reload — and the same sink is fed by *imported patch JSON*,
  so opening a shared patch was script execution in the recipient's session.
  `esc()` now covers every interpolation of a name, including the two that land
  in attributes. Prefer `textContent` where the node allows it.
- **A control that can't act says so.** The audit's recurring bug was silence:
  a ▶ with no handler, an `if (x == null) return`, a worker failure message
  nothing listened for. `bench_missing` is the sharpest case — the worker has
  always sent it when `edit_begin` fails, and because nothing handled it the
  optimistic "it's on the workbench" toast stayed on screen while the bench
  showed the previous patch. Prefer a disabled control with a reason in its
  title, or a note; never a handler that returns.
- **Touch**: everything the rack does works under a finger on a tablet —
  knob drags, cable pulls, locks, the ⋯ menu. Two rules carry it. Controls
  that own a drag claim the gesture before the browser can (`claimGesture`:
  `touch-action` plus a non-passive `touchstart` preventDefault, because
  `touch-action` is unreliable on SVG *children*), which lets the rack frame
  keep its own panning. And affordances that a mouse reveals by hovering —
  the knob lock dots, the bank's stars and CUT — are shown outright on a
  coarse pointer, since hover-to-reveal on a tablet means "never". Small
  glyphs get an invisible `fingerPad`, created only for coarse pointers, so
  desktop hit areas are byte-for-byte what they were.
- **Keybed size**: `⇕ tall` is height (the dock grows via `--keybar-h`, the
  deck re-zooms into what's left; on a touch tablet and a phone held upright
  the keybed's own height, its line between keys kept 1 px so the same keys
  fit; on a phone on its side nothing, as a taller one-row drawer would
  cover PERFORM's pads, and its title and toasts say taller keys need a
  taller screen); `span` is width, 1–4 octaves.
  Both are in KEYS ⋯. Both persist in `perf`. The width defaults by input
  device (three octaves for a mouse; for a finger the most, shown as far as
  fits) and the narrow sizes anchor on the computer keymap's octave rather
  than an octave below it. On a touch screen a white key is drawn at least
  44 px wide (`keybed.js` `shownSpan`, over the width main.js measures,
  `keybedSpan`, built again when the width changes but never under a
  finger), a black key 28, but for C to B below, and SPAN offers only what
  fits, said again at every new width (`keybedRoom`; #518). Where not even
  an octave fits (a
  phone under 359 px held upright, or on its side beside the drawer's
  controls) the keybed is C to B, the top C dropped (it is the next
  octave's lowest key, C8 too: X goes one octave further there, `shiftMax`),
  and SPAN's one option reads its notes (*C–B*, `spanLabel`); the saved span
  stays whole octaves. C to B is the floor: where its seven keys don't fit
  at 44 px (a phone on its side under 676 px) they are drawn narrower rather
  than leaving a pitch class without a key, and a black key there is at most
  110% of a white one so two never overlap. On its side the drawer is one
  row, and everything beside the keybed keeps its width whatever it says, so
  the keybed is the screen's width inside its insets less 362 px: an octave
  from 721 px. The arp's chip is not in that row (it took 123 px of the
  keys at 1/8 and 131 at 1/16): KEYS ⋯ says what the chip says under
  its own name (`#keys-say`, `renderArpChip`). While a phone's keys are put
  away ⌘K's hint for SPAN says nothing (the keybed has no width to fit). A
  touch tablet's bar is two lines, the octave and the cluster over a keybed
  the screen's width.
- **A phone and a narrow window** (#134): every size boots, and the stylesheet
  alone picks the shape (its last section). At 999 px and under the bank is a
  sheet from the left behind the first button in the header; on a phone held
  upright the bank is a sheet from the bottom, the places stand at the foot
  (`#foot`) with the bank's button before them and Keys after, and the keys
  are a drawer over it; on a short screen they are all on the header's line.
  `shell.js` (`sheets`) only opens and closes them (`body.bank-open`,
  `body.keys-open`). The gates that refused a phone and a window under 1000 px
  are gone.
- **main.js** is UI + WebAudio: audition plays pre-rendered, LUFS-normalized
  buffers transferred from the worker (never an unvetted patch: the vetting
  gate). The live keys play an edit before its check (a knob as a parameter,
  a structural edit as an early tree; a selector waits for its render), and a
  failed check mutes them. Green phosphor = audio; amber = the model's mind.
- **Workbench**: open any candidate (⌖ on a duel side, ⌖ on a bench keeper,
  or click a taste-map dot) to see its full rack — modules, patch cables,
  knobs at their true positions. Drag knobs / click selectors to edit (each
  edit is a one-site write at the knob's trace address, re-rendered and
  re-vetted before ▶ plays it; the keys hear a knob at once). Lock any knob or whole module, then
  **⚡ evolve from this**: MH refines everything *except* the locked
  addresses. LOCK KNOBS locks all but the empty modulation slots and their
  depths (`patch.js`, `lockKnobsAddrs`). **Commit** saves an edit as a new candidate; the "my edit is
  better" toggle also teaches the model an edited-beats-original duel.
- **TASTE and LEARNING**: TASTE's map is a 2D PCA of the pool (halo =
  posterior utility, size = posterior *uncertainty*, click to open), drawn
  per pick from the ratings; LEARNING shows each learned lens's θ with its
  pool share, the direction utility rises on the map, and the forecasts.
- **EVOLUTION** strip: per-generation utility trace plus a humanized diff of
  what each step actually did ("cutoff 0.31→0.78, +chorus · Δtaste +0.42").
- All feedback surfaces emit into one observation stream; the posterior
  re-fits every sixth pick, signalled by the round lamp after the wordmark,
  the "listening" light, which the job slot beside the sound in hand names.
  The fit runs on a farm worker while the engine answers (`fitRun`; with no
  farm, in the engine after the pair's sounds), the duel pair's audio and the
  pair after are asked for ahead of it, and a saved session keeps the fitted
  draws, so a restore fits nothing. Profiles export the log **with** its
  standardizer.

Keyboard: `1`/`2` play A/B, `←`/`→` choose.

## Design system

`style.css`'s token layer carries three laws, and breaking them is how the
surface degrades:

1. **Text tier vs stroke tier.** Each phosphor exists twice: `--phos-*-dim` is
   text and clears 4.5:1 on the rack; `--phos-*-deep` is for wire glow and jack
   rings. Using one token for both is what made every dimmed label in the app
   fail AA, including the lineage log.
2. **Tracking law.** Uppercase gets tracking; lowercase and mono get none.
3. **No off-system colour.** Every accent is signal-green or mind-amber.

Type is six roles on one scale with an **11px floor** (9px in the rack, drawn
to its zoom); the panel used to label its own parameters at 6.5–7.5px. The three faces (Jost, IBM Plex Mono,
Newsreader italic) are **self-hosted** in `fonts/`; see `fonts/README.md` for
why the previous local-only stack silently resolved to Trebuchet MS and Menlo
on most machines.

## Build & run

```bash
# build the wasm package into apps/web/pkg (needs rustup's toolchain, not Homebrew's)
make wasm      # wasm-pack with the 8 MB stack flag, then writes pkg/build.json
make wasm-dev  # the same in seconds (no LTO, no wasm-opt), for trying an engine edit; the specs refuse it

# serve (any static server; module workers require http, not file://)
cd apps/web && python3 serve.py   # no-store server — plain http.server lets the browser cache worker.js/pkg across rebuilds
# open http://localhost:8642
```

`pkg/` is a build artifact and is not committed. `pkg/build.json` is the
version stamp `main.js` puts on its worker and wasm URLs: a content hash over
the engine and the app scripts, so the ~2 MB binary is cached across reloads
and re-fetched exactly when it changed. Without it (the repo served with no
build) the app falls back to `Date.now()` — correct, never cached. The stamp
also names the build (`"profile": "release"`, `"dev"`, or `"unfinished"`
while a build runs and after one fails), what it was
built from (`source`) and the hash of the engine and its glue it was written
for (`engine`); the app reads only `build`.
