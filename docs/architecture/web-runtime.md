---
title: "The web runtime: threads, lanes and the bench"
last_updated: 2026-12-25
related_adrs: [1, 2, 7, 12, 15, 17, 18]
---

# The web runtime: threads, lanes and the bench

## Purpose

For anyone changing `apps/web`. How the instrument is split across threads,
how requests reach the engine and in what order, and the invariants that keep
a player's gestures correct under load. `apps/web/README.md` has the longer
history of each choice.

## Overview

```text
 main thread (main.js, shell.js, perform.js, midi.js, booth.js)
   │  the levels, bank, rack SVG, toasts, persistence, the bench lane
   │
   ├── postMessage ──► engine worker (worker.js + WasmEngine)
   │                      lanes: now │ soon │ later ; long jobs breathe
   │                      └── farm workers (farm.js): boot's renders, and
   │                          walks (a generation, ⚡) on a crew raised on demand
   │
   ├── postMessage ──► face painter (live-paint.js): the live faces' layers,
   │                   where main's own paint of them is over budget
   │
   └── AudioWorklet (live-audio.js + LivePoly)
          N compiled voices of the current patch, the arpeggiator, the limiter
```

- **Main thread** draws everything and owns every piece of persisted UI state.
  It never runs the engine.
- **Engine worker** owns `WasmEngine`. Every call there can take seconds
  (renders, MCMC), and wasm cannot be interrupted.
- **Farm workers** render pool draws in parallel from the indexed draw stream,
  and the worker folds them in stream order, so the pool matches the serial
  path's. Boot waits `FARM_HANDSHAKE_MS` (5 s) for one to report ready; a
  crew with a worker still starting then is kept, the fill or the restore
  begins in the engine worker, and a worker that reports ready later takes
  the rest from the next batch or bank entry (#285). Boot's crew is reaped
  when boot ends. A generation's walks and ⚡ evolve from this run on a crew
  raised on demand (see [The farm on demand](#the-farm-on-demand)).
- **The face painter** paints the live faces' layers (see [Faces](#faces),
  the live faces) where main's own paint of them measures over the live
  faces' budget for a frame: the canvas calls main decides each frame, made
  on canvases of its own and answered with a picture of each, which main
  shows as it is. Started only then, once a session: while the page is
  idle before the first sound, by the idle probe (one frame of the largest
  face, painted and timed), or later, once a window of frames painted on
  the main thread measures over (so never where main paints them inside
  budget, as Chromium does, nor under reduced motion, where the faces are
  still); where it cannot run, main paints them itself.
- **A restore** goes one bank entry at a time, in bank order, with
  "recalling n of m sounds…" posted as each lands: on the farm while a
  worker is ready, and in the engine worker otherwise, each entry there read
  from the render cache's store when it holds the entry's row (see [The
  render cache's store](#the-render-caches-store)), rendered and written back
  otherwise, with a yield after each. The store holds rows for what a farm
  worker rendered and what an earlier restore rendered in the engine worker:
  a sound that joined in play is rendered again by the next restore. The one
  call that re-rendered every entry with nothing posted until it returned
  (`import_session_checked`) is kept only for a binary without the deferred
  surface.
- **AudioWorklet** plays the patch under the player's hands: `LivePoly`, a
  voice per note, allocation-free per quantum, no clock. Each voice ticks its
  quantum as one block (quiver's `tick_block`, bit for bit its ticks), cut
  where a steal re-raises its gate; the voice the meter reads and a TRACK's
  lead and followers tick frame by frame.

## The levels

PERFORM, PATCH, EVOLVE, TASTE and LEARNING are levels of one space
(Plan-008, RFC-006). `shell.js` (`createShell(host)`, created at the top of
`main.js`) owns where you are; the rules are `levels.js`, pure and
unit-tested (`tests/levels.test.mjs`):

- **`show(level, {chosen, focus})`** puts one level's section `.on` (the
  others are `display: none`), sets `body[data-level]`, says the place and its half in the header's `#where` (a visually hidden polite
  live region: *Perform, Patch*), has the bar paint them (below),
  saves it as `auracle-view` and puts it in the address's hash
  (`history.replaceState`, so Back still leaves the instrument). Then it calls
  `host.levelChanged(prev, next, {chosen})`, where main keeps every side effect
  a move has: disarming a module in hand, taking back a waiting ▶, closing
  Compare and a figure, PERFORM's `show`/`hide`, PATCH's `refitRack` and
  `patchView.shown`/`hidden` and TASTE's `setView`. `showView(name)` is a
  one-line wrapper the app's own moves use (after the warm start, PERFORM's
  "show me the knob", booth mode).
- **The start level** is the hash if it names a level, else the saved one
  (a saved `"play"`, PATCH's name before the levels, opens PATCH), else
  PERFORM (`startLevel`). PERFORM's controls arrive with `perform.js`, which
  shows them when it is built.
- **The keys** (ADR-017) are taken in the capture phase, before any control's
  own handler: ⌥↑/⌥↓ step along the axis (from EVOLVE, measured from
  PERFORM), ⌥← and ⌥→ walk the places, and ⌥1–3 go to them by `event.code`, or to the
  other half of the one you are at (`pressPlace`). A text field
  keeps them (`typing`), and so does any modal dialog showing (`host.blocked`:
  a connected, visible `[aria-modal="true"]`, which is the warm start, the
  commit pair, ⌘K's list, PERFORM's stage mode and explain's lesson); a
  non-modal panel does not. ⌥ alone is `preventDefault`ed on keydown and
  keyup, or Firefox and Edge on Windows open the window's menu. The wordmark's
  click is a move like the others (`show("perform")`, the address replaced),
  its `href` kept for a middle click.
  - **The bar** (`bar.js`, RFC-012) is the three places (`#places`) and the
  switch between a place's two halves (`#depth`, one `.segment` a place, all in
  one grid cell, so EVOLVE, which has none yet, keeps the room and nothing on
  the line moves). It paints (`paint(level)`: `aria-current="location"` on the
  place, `aria-pressed` on the half) in the same task as `show`, before the
  level is laid out, and asks (`host.show`); which level a press leads to is
  `levels.js`'s. A pointer's press gives the level the focus; the plain arrows
  and Home/End walk either row and keep it, taken there so EVOLVE's ←/→ never
  hear them. The buttons are plain clicks, so beside a held key `taps.js`
  supplies them.
- **Where the bar stands** is the stylesheet's to say: on the header's line, or
  in a window held upright under 1000 px wide on `#foot`, with what its
  `--holds` names (on a phone the bank's button, the places and Keys, in that
  order). Each is one element, moved: the header is a
  container and, in glass, a backdrop, and either would hold a fixed child. The
  script that moves them is inline, right after `#foot` (`dock` in
  `index.html`), so the first frame has them where they stay, and it runs again
  as the window turns, the keyboard kept on what it moves. On a tablet the foot
  is the end of the stage's own cell, over the keys, and `.stage` ends above it
  (`--foot-h`); on a phone it is a row of the page's grid under the keys'
  drawer, which opens over it and moves nothing in it. Either way nothing drawn
  or measured is under it, and Tab never lands there.
- **A move carries the sound's face** (Plan-008 §2.3, the specimen's morph).
  `show` reads where the level being left draws the sound you're playing,
  puts the new level `.on` at opacity 0 and the old one `.leaving` (still on,
  `inert`, taking no pointer), runs `levelChanged`, waits two frames so the
  new level lays itself out unscaled (its ResizeObservers included), reads
  where it draws the sound, then animates both sections for `--d-zoom`
  (`levels.js` `MORPH`: in, out or aside; the old gone by 45%, the new from
  40%) while the face flies on one fixed canvas over the page
  (`.zoom-face`, under the toasts), and EVOLVE's slide is from the side its place
  is on in the bar (`dirOf`). Each move is
  numbered: a move in flight is landed (`settle`) before the next starts (a
  wheel's or a pinch's step while one is in flight moves nothing), and
  `settle` leaves exactly one
  section `.on` with no transform, fade or `inert` on any; a page running no
  frames lands it on a timer. Each animated move leaves the mark
  `level-landed` (`{from, to, dir, cut, flew}`, `flew` the box the face was
  last drawn at). At the end of the axis a level key or gesture nods the bar
  (`bar.nod`, its `translate`). Under reduced motion `--d-zoom` is 0: the swap is
  instant and no canvas is ever made.
- **Which face, and where** (ADR-012). The face is the bench's own render's
  (`heldFace`: `faceOf` on `benchTreeJson`, the engine's `face_of_key`),
  none while an open or an edit is still at the engine. Each level registers
  `anchor()`, `{box, key}`: where it draws the sound and the render key of
  the face drawn there (`faceBoxOf` on a face slot: PERFORM's well,
  `perform.anchor`; PATCH's face at OUT; the EVOLVE card whose face is the
  sound's; the mark on TASTE's map and the ring on LEARNING's,
  `taste.anchor`). An end whose key is not the held face's is no place for
  it: the face fades in where it lands or fades out where it was, and with
  no face at either end one level fades into the other (`levels.js` `flightEnds`).
- **The gestures.** On `.stage`, ⌥ and the wheel move a level (`wheelStep`:
  70 px, a 400 ms pause restarts the count, 500 ms of the turn's momentum
  after a move moves nothing), except a turn that starts over something
  that can still scroll that way, outside the rack (a catalog, PERFORM's
  hood, a level taller than the window): that turn is the scroller's to
  its end (`wheelOwner`), and the model view ⌥ holds up stays. Ctrl and
  the wheel (a trackpad's pinch) move a level too, except over
  `#rack-scroll`, whose camera keeps them (Plan-008 Q9; the rack's own
  wheel handler leaves ⌥ to the stage). Two touch pointers
  spread past 1.3× or closed under 0.77× move a level (`pinchStep`), with
  nothing drawn on the way; pointers that start on the rack are the
  rack's, and one that starts on what it moves (a dial, the XY pad, the switch
  to an offer) is that control's, so two hands each turning something are no
  pinch. `.stage` is `touch-action: pan-x pan-y`, so the browser leaves the
  pinch to it.
- **A sound taken up** (`shell.takeUp(from, key, {ready, landed})`, #522).
  An open from the bank (a row's click, Enter, a preset, ⌘K's Sounds) or
  from an EVOLVE card (its body, ↓ PATCH) flies the face it was shown with
  in the click's own task, its first frame drawn before the task ends
  (ADR-025), as the voices take the sound (#306). Before the voices take it
  main reads where the row or card draws the face (`takeUpFrom`: taking it
  redraws the bank) and holds the hand (`holdHand`: PERFORM's well and the
  header's capsule), whose slots then keep the picture they draw while
  `setFaceSlot` records what they are pointed at. The face is the
  row's, by its render key, which is the key of the tree the voices take: a
  render key is the tree's without its node uids, and the clips it hears
  (auracle-features `render_key`), so main files the tree under the row's
  key (`knowFace`: a pool sound's `faceKeyById`, a preset's shipped face)
  and draws it with no round trip, the engine asked all the same and its
  answer standing. It flies to the level's anchor, which a held slot
  reports with the key it will show (`faceKeyOf`), steered each frame onto
  it, or to the header's capsule (`handAnchor`) where the level has no place
  for it yet: from EVOLVE (no card holds the sound until the bench has it)
  and from PATCH, whose rack, head and face at OUT stay the patch being left
  until the engine has opened the new one. The face at OUT is the rack's,
  not the hand's, and is never held: it changes with the rack's head when
  the bench's reply lands (`renderSubject`), drawn at once from the row's
  face filed for the bench's tree (`knowFace` at the reply), whether or not
  the flight has landed. While it flies the hand's new pictures are drawn
  and decoded (`handPictures`, after the click's task, so the first frame
  is not kept waiting); it lands when both are done, and then, in one task,
  the hand shows what it was last pointed at (`releaseHand`) and the face
  comes off the page (`takeUpEnd`), so no frame shows the hand empty, or
  the face in it while it still flies. It leaves the mark `taken-up`. Another sound asked for
  (`takeUpOff`), an open taken back (`unvoiceEarly`) or a move puts it down
  at once (`landed(null)`: the hand shows what it holds, each slot keeping
  its face until its new picture is decoded). Another take-up puts it down
  unseen: the hand stays held, so it shows neither the face it had before
  nor the one put down until the new one lands, and is let go at once only
  if the new one does not fly. It does not start during a move that carries
  a face of its own; a move that carries none (↓ PATCH, whose sound is
  still on its way to the bench) leaves the page's one flight to it. Under
  reduced motion nothing flies and the hand shows the new face as the
  voices take it. Every open from the bank leaves you at the level you're
  at: only what says PATCH goes there (an EVOLVE card's
  ↓ PATCH, How it works' knob).

### The model view

Holding ⌥ (220 ms, `MODEL_HOLD_MS`), or pressing **MODEL** (`#model-btn`, 280
ms for a hold; on a touch screen only, where there is no ⌥, and there only where
the line has room for it: not on a phone held upright, nor on one on its side
under 660 px wide), or **The model view** in the header's … (`#more-model`, a tap)
raises what the model believes over whatever level shows
(Plan-008 §2.5). `shell.js` owns the gesture and the DOM: `body.model-view`,
`body.model-arming` while a hold is not yet long enough, MODEL's `aria-pressed`
(true only for a tapped view), and the tag. The header's LED (`.led`, on MODEL, or on … where that is a row in it) is lit by those two classes; and the tag
(`#model-tag`, a status; its words are `host.modelTag()`,
`words.modelTagParts` from the counts TASTE's line uses). Where the tag stands
is `model-tag.js`'s (`placeModelTag`, #525): in the header, in the gap between its
parts nearest its middle with the bar's own gap on each side, where one is
wide enough (every level at 1440 × 900 and on a phone on its side at 874 ×
330); else in the place of the level's own line, the first of `TAG_LINES`
showing (EVOLVE's pips and question, TASTE's and LEARNING's count or, with a
phone's keys up, their title, the line over PERFORM's dials, PATCH's
name). The line takes `.under-tag` while the tag says its words there and
gives it up once it has (the view down, or a tapped view's words settled away:
shell.js's `host.modelTagSettled`). It is unseen by opacity, not `visibility`,
so nothing moves and it stays in the accessibility tree; a link or a button in
it is hidden, so nothing unseen can be tabbed to. It returns only as the tag's
fade ends (`.tag-line`), so the two are never read through each other. On
PERFORM the line says what a dial in the hand moves (`.in-hand`, deck.js), has no
room for it at 568 × 320, or is scrolled out of sight in a low window, and the
guide pill makes way instead; not while the pill says its
closing line, which it says once ever: holding MODEL is its last step, so the
two come up together. A toast on the header's line stands over the tag there,
and the tag is unseen until it goes (`.in-bar`).

The tag stands over no control, word or picture: `tagOnLine` stands it in the
room between what is above the line and below it, and refuses the line where
that is too small (`underTheTag` measures every control, picture and word of
the level but the line's own; in the pill's place the drawing it lies over is
not in the way). With no place, or no line wide enough, it
stands aside (`.aside`), unseen and still a status: over PATCH wherever the
belief line shows, which only this view shows and which says what the model
makes of the sound; over PERFORM, where no line is left, once the pill has
gone, or where it is off the screen (a small phone with the keys up) or
narrower than the tag; over LEARNING on a phone on its side
667 px wide, whose title and line have 246 px beside the three tabs and the
tag needs 261; while the focus is in the line (EVOLVE's *see what changed ▸*);
and between two levels. Where a line is just too narrow for it, its LED and
some of its padding go first (`.snug`, 23 px). Where its
words don't fit whole it leaves the stars and the cuts out (`.brief`,
`words.modelTagParts`), kept in the status for a screen reader. It is placed
as the view comes up, as a level is left and as the next lands, as the pill's
words change, on a resize, and a frame after a
scroll or after a watched part (`TAG_WATCH`) changes size; it takes no
pointer, so no hand holds it. It used to stand centered under the bar whatever
was there: over KEEP and BACK at 1440 × 900, PERFORM's CONTROLS at 1280 × 720
and each level's title on a phone. `model_view_tag.spec.js` holds it. A hold
never ends a tapped view. The timer starts in the same capture listener as the
level keys, under the same rules (a text field and a modal dialog keep ⌥), and
any other keydown while it counts cancels it, so ⌥↑ never flashes the view;
while it counts (and while MODEL is pressed, not yet held) MODEL's LED is
half-lit (`.arming`), from the keydown, so the press shows it was taken
(#305); a level key while ⌥ holds the view up ends it before moving. ⌥'s
keyup, the window's `blur` and Esc end it (Esc any view, held or tapped, once
nothing nearer took the press: the shell hears Esc last, on the window in the
bubble phase, and leaves a press a closer used, which says so with
`preventDefault` or stops it on its way; at every level, a bank row's ★,
PATCH's chain, PERFORM's well modes, ⌘K's list, the scope and picture panels
and TASTE's selected point among them). Main does the rest in
`host.modelViewChanged(on)` (`modelViewChanged`), engine facts only:

- **The bank** redraws through `flipBank` (and holds still under the hand:
  [The bank under the hand](#the-bank-under-the-hand)): under the view, once fitted, the
  pool's rest (New keeps birth order) stands in `views.ranked`'s order (by
  posterior mean); at rest, in id order, the order the sounds joined. Each row
  that moved glides from where it was (FLIP, `--d-move`; under reduced motion
  it jumps). CSS shows each row's `.bi-pct` and `.bi-u` only under the view.
- **TASTE**: `taste.setModelView(on)` drives the TASTE side of its toggle
  while the view is up and restores the player's choice after.
- **EVOLVE**: `askPairGuess` sends `duel_pred` with `pre: true` (the `now`
  lane; the worker echoes `a`, `b` and `pre`), and the reply is drawn on the
  card it favours only if the pair on the table is still the one asked about.
  It is asked when the view comes up, on each `placePair`, and again on
  `fitted`, so a refit between deal and pick cannot leave an old number; a pick
  clears it. The cards' style badges show only under the view.
- **PERFORM**: `perform.modelViewChanged(on)`. Each control carries its
  lean, which way your taste leans along it at the sound in hand: the
  worker's `perform_lean` (`Engine::lean`, in `now`), asked of the tree
  PERFORM measures with no overrides (a memo hit once PERFORM has measured
  it or the bench has opened it; otherwise one render, as ▶ costs) for the
  panel's set, and
  answered `{lean: [{index, name, mean, std}]}`, the posterior slope of the
  utility along each control's direction through the lens that claims the
  sound, or `lean: null` with no posterior (before the first fit, and after a
  taste file is opened until its refit lands). `paintLean` draws it on the
  dial (`.pf-k-lean`, an arc from 12 o'clock toward the end it leans to with
  its ±σ interval, on one scale for the panel: taste-geom's `leanMarks`) and
  the model's words in the gap under its name (`.pf-k-leanw`, `words.leanWord`: *it
  leans brighter*, without `LEANS` where a column is 76 px or less), and a lean whose interval crosses zero as the guess
  `pullMark` makes it (dashed, faint, its words ending in "?"). CSS shows it
  only under the view. It is asked when the view comes up over PERFORM,
  when PERFORM comes into sight with the view up, when the sound or the
  panel changes (a sound that listens included, when main reports a new
  clip on an input it reads: `perform.clipChanged` on `audition_clip`), and
  when main reports the posterior moved (`perform.posteriorChanged`: on
  `fitted`, on a `status` carrying `ratings`, and on `imported`, whose
  engine has no posterior until its refit); once per sound, posterior and
  panel (`leanAsked`, keyed as the sound's wiring is, `wireKey`, so the
  clips of the inputs it reads are part of a listening sound's key), never
  per frame. A lean of the same sound stays drawn until a newer one lands;
  one asked under another posterior or panel is not shown when the view
  comes up.

### ⌘K, the one list

`⌘K` or `Ctrl K` (taken on the window in the capture phase, before anything
on the page, with `preventDefault`, since Firefox takes Ctrl K), the menu
bar's **Find or do anything** (`#cmdk-btn`), or `?` opens one list of every
command and every sound (Plan-008 §2.4). `?` is read on the document in the
bubble phase, after explain.js, which claims it in the capture phase over a
control it can answer for (`preventDefault` and `stopPropagation`), so `?`
over a PERFORM control asks about it and anywhere else opens the list; not
in a text field, and neither key under another modal dialog (`host.blocked`).

- **The registry** is the shell's: `shell.cmd({id, level, label, key, hint,
  title, icon, run, when})`, and `shell.cmds(fn)` for commands that come and
  go (`takes.kept()`'s *Record again: ‹name›*). `label`, `hint`, `key` and
  `title` may be functions, read each time the list draws (a setting's
  *on*); `when()` false leaves one out; `title` is the row's tooltip, where
  a label can't say what the command does (*Show measurements*, *Booth
  mode*, *New visitor*: the ⋯ items' tooltips). The shell registers the levels (their keys from where you are, `keysTo`: PATCH
  is `⌥1` at PERFORM and `⌥1 ⌥1` from elsewhere) and the
  model view; main.js the rest of Anywhere (the sound in hand, `⌘Z` through
  `undoKey`, `[ ]`, Z/X, VOL, MIDI, ● REC, every KEYS ⋯ setting, what ⋯
  held, the bank tour, the film of the level shown when publish.py has
  listed it in the film row's `data-films`) and PERFORM's, PATCH's and
  EVOLVE's level commands, each the control it names (PERFORM's through
  perform.js's `pad`, `openPalette` and `openStage`); `patchView.cmds()`,
  `taste.cmds()` and `explain.cmds()` add theirs where each is made. A
  command is a control the app already has: its words are that control's,
  its key is printed through `platformKeys`, and running it does what the
  control does.
- **The list** is `#cmdk` (`role=dialog`, `aria-modal`), a combobox field
  over a `listbox`: This level (commands whose `level` is the one shown),
  Anywhere (no `level`), Sounds (`host.sounds()`: the pool in the bank's
  order at rest, then the presets not in it). levels.js ranks a query
  (`rank`, `fuzzy`, `hitMarks`, `cmdkList`, unit-tested): a label's start,
  then a word's, then anywhere, then its letters in order; with a query the
  group with the best hit leads; Sounds shows five with no query and eight
  with one (`SOUNDS_SHOWN`), the commands all. It draws from what the page
  holds and sends the engine nothing (ADR-025): a sound's face is a `cmdk`
  face slot built `lazy`, so a face the page does not hold yet stays an empty
  slot and is never asked for: a preset's is drawn from the shipped file
  (`shippedKeyOf`) as soon as the bank has faces to draw it against, and
  `cmdk.spec.js` holds that none is asked of the engine. A sound runs as Enter on its bank row does
  (`openOnBench`, or `openPreset` with no move), at the level shown.
- **It is drawn a window at a time** (#513). The key or the letter ranks the
  whole list and draws the lines that fill it at its tallest (`cmdkLines`,
  `cmdkFirst`: about twenty at 900 px), and the rest come in idle time,
  eight lines a call (`requestIdleCallback`, or a 16 ms timer where there
  is none). They are asked for from the frame that shows the first lines,
  not from the letter's own task: asked for there, a letter typed just
  after a frame had the rest drawn in that frame's idle time, ahead of its
  own frame. A line at the list's foot keeps their height
  (`cmdkRestPx`, with the rows' own heights once measured), so the list's
  scroll and scrollbar are the whole list's from the first frame; padding
  would not do, as a flex item cannot shrink past its padding. ↑ from the
  first row draws the rest and chooses the last, and a wheel, a touch's
  move, a scroll down the list or any resize of the window while it is
  open draws the rest at once. Each row says where it stands in the whole
  list (`aria-posinset`, `aria-setsize`), and a spec that reads every row
  waits for them all (`listWhole`). The rows are laid out once, in the
  frame: nothing in the key's or the letter's task asks the layout of them.
  It puts the list back at its top while the list is empty, so the first
  row is in sight however it was scrolled: an arrow's scroll is heard a
  frame later, and a letter typed in the arrow's own frame, as keys typed
  during a long task are, found the list still scrolled down. A scroll
  that ends at the list's top draws nothing more, since its first lines are
  drawn. The commands' `when`s, which may ask the layout whether a control
  is shown, are asked before the dialog shows (at a letter, once the old
  rows are out) and only for the level shown. Drawn whole at every letter,
  the list was over its 100 ms on the reference profile.
- **The keys** while it is open are its own, taken on the window in the
  capture phase with `stopPropagation`: ↑/↓ choose
  (`aria-activedescendant`), ↵ runs (with nothing found it does nothing,
  and the query stays), Esc and ⌘K close, Tab walks the field
  and the foot's two links (the ? card's © line moved there), and every other key is typed into it and reaches nothing behind it
  (no note, level key, ⌘Z, pad key or Esc for the model view). A press in
  the dialog keeps the focus in the field. Closing gives the focus back to
  what held it before (none, when a pointer's click on its button opened
  it), then runs the row, in the same task as the key or the click, so a
  file's command (`#import-input`, `#patch-import-input`, kept in the page)
  opens its picker. The scope's and the picture's panels stand under the
  button, fixed to the window outside the header, and their Esc gives the
  focus to Find, or to … where the line has no Find (`header.home()`). They sit under the list's
  scrim (z-index 55, the MIDI panel's, against the scrim's 60), so one left
  open when the list opens is covered, not clickable over it.

## The worker's lanes

Requests are served in three lanes, most urgent first and first come, first
served within a lane (`laneOf` in `worker.js`):

- **now**: the player's gestures and everything that must stay in order with
  them (edits, votes, opens, auditions, saves, logs, and the model view's
  questions: EVOLVE's guess before a pick, PERFORM's lean). A render main asks for
  in the background (`render` with `bg`: the sounds of a pair just dealt)
  waits here behind every gesture, and before one starts, and again after it
  ends, the worker lets in anything that arrived during the last call
  (`serveNow`): served at a long job's breath, it was followed at once by the
  job's next piece, and a request made during it waited for both. It also lets
  `soon` work waiting to start go first (not a serial generation's
  `breed_step`s), and runs between that job's pieces. A `now` render of the
  same id supersedes it. The warm start's cards, measured while the player
  chooses, wait here the same way
  ([The warm start's cards](#the-warm-starts-cards)).
- **soon**: long work the player asked for (a generation, a pressed offer, the
  first measurement of the patch in their hands, a control's figure, the
  lesson on filters, the refit of a taste file just opened).
- **later**: work nobody is waiting on (refits, re-measurements, spare
  offers, Wander's drift, booth pre-warms, the model's guess, the cable
  probe). A refit only starts here: it runs on the farm
  ([The refit runs on the farm](#the-refit-runs-on-the-farm)).

Queueing cannot help a request that arrives while a long call is *running*,
so long jobs are cut into pieces and `breathe` between pieces, answering every
`now` request that arrived meanwhile. One long job holds the floor at a time.
A hidden PERFORM's measurement drops to `later`, and goes last there
(`idleOnly` in `worker.js`): a measurement nobody is waiting on (that one, one
of a patch PERFORM has left, a re-check, a pre-warm) starts only when nothing
else in `later` is ready, and at each breath gives way to anything that has
arrived there, resuming from the memo. It also waits for, and gives way to,
a face the player is looking at and waiting on in the faces lane (`seen`:
PATCH's outline of the patch without the selected module, Plan-008 C2b),
which it held back 15 s on a 16-core M3 Max when it did not. Back in sight, PERFORM gives the player
back what was theirs (`promote`, to `soon`): a first measurement, a Take's
(its controls play on the wiring carried over and the ones it lost read
listening… while it runs) and a control just placed; one asked in the
background (a re-check, a pre-warm) stays there. The app opens at PERFORM, so the
sound it boots with is being measured when the player first goes to PATCH or
opens another sound; held on the floor, that measurement kept PATCH's cable
probe, the model's guess and every face lookup waiting for all of its thirty-odd
renders (1 to 46 s on a 16-core M3 Max, by the sound, and over a minute on
a CI runner). The jobs cut this way are
PERFORM's measurement (`measure`, a render at a time), the model's guess and
PERFORM's offers and drifts (`walkRun`, an MH step, one proposal and so at
most one render, at a time; below).

A yield (`yieldToQueue`, a `setTimeout(0)`) lets in what arrived before it
only if nothing else ran meanwhile, and several flows yield at once: the
lane's drain, the pump, a long job's breath. A timer set before another
flow's long call fires right after that call, ahead of a message that arrived
during it, in Chromium as in Node: with two loops yielding around 200 ms of
work each, a message waited for both loops' work, and *teach it* waited 0.8 s
behind three warm-start cards (#221). So a yield that took longer than a turn
(`YIELD_TURN_MS`, 20 ms) yields again, its timer set behind what arrived
meanwhile, at most twice, so a throttled timer cannot hold a flow up
(`apps/web/tests/worker-lanes.test.mjs`, which fails with a single yield).
The rule reads the clock only: a timer that was merely late (a loaded
machine, or a browser that slows a worker's timers) looks the same as one
another flow's call held up, and is waited out up to three times. Telling
them apart would take a count of the calls every flow makes, and the engine
is called bare from each of them.

So a `now` request waits for the one call in progress when it arrives, then
for the `now` requests queued ahead of it (first come, first served), and
then runs. With the worker instrumented at `AURACLE_CPU_THROTTLE=4` on a
16-core M3 Max (the farm slowed fourfold too), the calls it can wait behind
took:

- a render of a measurement or of the guess's floor: 0.5 to 3.1 s, by the
  sound;
- a step of an offer or a drift: up to 2.1 s;
- a background render of a dealt pair's sound: up to 1.6 s (1.7 s at 6×);
- a cable probe: up to 0.95 s (3.6 s at 6×);
- with no farm (`?farm=0`, or a crew that could not start), a refit, one
  MCMC call: 0.75 s (on the farm it holds this thread only for its export
  and its install, [The refit runs on the farm](#the-refit-runs-on-the-farm));
- a preset's insert (an open's, which is a `now` request ahead of it, or a
  booth pre-warm's): up to 1.4 s (1.8 s at 6×); the warm start inserts nine
  in one call, 8 s when none was measured while the player chose, and a
  memo hit for each card that was;
- one of the warm start's cards, measured while the player chooses: a
  preset's featurization, the render the insert would have made;
- with no farm (`?farm=0`), while the bank fills, one step of the fill, which
  renders until two draws are admitted: 0.2 to 0.9 s unthrottled;
- with no farm, while a returning visit's bank is restored (the veil still
  up), one bank entry: its stored row folded in, 11 ms, or a render where the
  store has none, up to 3.6 s (the machine otherwise busy, load average 115
  to 170).

On CI the waits seen had the same shape: an edit answered 1.35 s after the
drag that made it (#174, #182), and an unplug's tree in the voices 2.2 to
2.9 s after the click (#176), each behind one call. The rule is held by
`apps/web/tests/worker-lanes.test.mjs`, which runs the worker's own
`yieldToQueue`, `serveNow`, `breathe`, `holdFloor`, `guessRun` and
`measure` over a stub engine: a request posted during a render is delivered
at the job's next breath and answered before the next render, one posted
during a background render served at a breath is answered before the job's
next render, and a yield another flow's long call ran through lets in what
arrived during that call first. And end to end by
`tests/worker/lanes.test.mjs`, which runs `worker.js` itself over the built
engine and posts the request while a given engine call runs: during
PERFORM's measurement, the guess's renders and a spare offer's steps, the
request is handed over when that call ends, before any other, and answered
before the job's next one (PERFORM's lean by its one call);
`tests/worker/warm_start.test.mjs` does the same for *teach it* while two
loops serve the lane, one of them measuring the warm start's cards.

### Making room for the audio

On a slow laptop (the 2018 MacBook Air of #288: two cores, so a farm of two)
the audio thread shares two cores with the page, this worker and the farm,
and the voices ran short while the workers rendered: the crackle came before
any offer was shown. So while the audio is struggling ([Is the audio
struggling?](#is-the-audio-struggling)) and notes sound, main tells the worker
to make room (`make_room` with `on`, from `roomChanged` in `main.js` as
`heldNotes` fills and empties, the hold latch's and the sustain pedal's notes
included, and as the struggle comes and goes; never answered), and from then
until a second after its word ends (`ROOM_TAIL_MS`, for a note's tail) the
worker starts no background step (`backgroundStep`):

- nothing from `later` or the faces lane (`nextLong`), and a `later` job
  holding the floor gives way at its next breath (`breathe`), as it does to
  `soon` work, going back to the front of `later`;
- no background render in `now` (`serveNow`: a dealt pair's sounds, a warm
  start's card);
- no batch of the bank's fill: the serial loop waits (`backgroundTurn`), and
  the farm's waits to hand out its next render (`runFarm`, the boot fill's
  call alone: a restore's is never held, the player waits on it);
- no walk of a generation handed to the crew (`walkPump`; ⚡'s own walk,
  `refine_from`, goes ahead of them) and no render of the guess's crew
  (`crewRenders`, which hands them out again when the hold lifts).

`now` requests and `soon` work (what the player asked for and waits on: a
pressed Offer, the measurement of the sound in hand, a figure) go on as
ever, and so do a guess the player asked for (What goes here?, a `guess`
with `at`: `playerAsked`) and ⚡ EVOLVE FROM THIS's walk. What has started finishes: a render cannot be
interrupted. Nothing is held before the boot veil lifts (`veilDown`, at
`playable`): keys played under it must not keep it up, and room asked for
under it counts toward the cap from then. The pump is not re-armed for work
held back (`runnable`); the hold's end wakes it, the farm's sink, the walk
queue and whatever waits for its turn (`backgroundResumed`).

Notes can sound for good (a long passage, the hold latch, the sustain pedal),
and on two cores the bank would then never fill. So past `ROOM_CAP_MS` (8 s)
of making room, gaps shorter than the tail included, background work goes on
one step at a time, each starting `ROOM_REST_MS` (1 s) after the last one
ended, across all of those places (one job or one piece of one, one
background render, one batch, one render or one walk handed out), so the
engine never renders back to back. A step on this thread has ended by the
time the thread asks again; one on the farm ends when its answer comes
(`backgroundStepDone`), or is taken as ended after `ROOM_STEP_STALE_MS` (5 s,
a lost worker). Wander's drift and PERFORM's spare offers are `later` work, so
while room is made Wander waits (its tooltip reads *walking…* meanwhile), and
OFFER's next offer is not grown ahead. The rules run as written in
`apps/web/tests/worker-lanes.test.mjs` (the clock, `veilDown`, `runnable`,
`nextLong`, `breathe`, `serveNow`, over a clock the test moves) and end to
end in `tests/worker/room.test.mjs` (a cable probe and a pair's sound held
while a gesture and `soon` work are answered, the cap letting the probe
through, and the fill going on under the veil and waiting between batches
after it).

### Offers and drifts are jobs

An offer is 20 steps (40 in *roam*), and an aimed one may walk up to three
times, as may one after LOCK KNOBS that has found nothing to add: 12 renders
for a drift, 20 to 60 for an offer, and up to 120 for a roam offer that is
aimed, or that LOCK KNOBS sends round again. As one wasm call they kept the worker deaf for all of them, and it did
not matter which lane they were in, because the lane decides when a call
*starts*. A spare offer grown in the background (`later`) therefore stood in
front of a pick (`perform_record`, `now`), a Keep, a ▶ and a bench open: the
first spare took 62 s on a CI runner, and everything the player did in that
minute waited (`perform_teaches`, `perform_recentre` and `perform_next` timed
out on it).

Now `perform_offer` and `perform_drift` begin a **job** in the engine
(`perform_offer_begin`, `perform_drift_begin`: a handle) and `walkRun` advances
it one step at a time (`perform_job_step`), `breathe`ing between steps, and
asks for the reply when it is done (`perform_job_finish`). It holds the floor
like `measure` does, with these rules:

- A player's request waits for the step in progress, at most one render. A
  gesture that is several round trips to the worker (a Keep) waits for one
  step per trip.
- A spare or Wander's drift (`later`) gives the floor up when long work the
  player asked for is waiting (a pressed Offer, a measurement), goes back to
  the front of `later` with its job intact (ahead of anything waiting in `later`
  and of the faces lane below it, which only starts when nothing above it is
  ready and the floor is free), and resumes after it. A claim on a
  spare (`promote`) stops it giving way, and a claimed spare that had already
  given way goes to the front of `soon`.
- `retire` (the page left the patch, or a turn replaced an aimed offer) stops a
  walk that is running at its next step, drops one that is paused, and answers
  `retired`, instead of walking to the end for nothing.
- A binary without the jobs (a stale cache) takes the one call, as it always
  did.

What this does not do is shorten an offer: a pressed Offer still takes its
renders, and on a slow machine that is a wait the player sees (*Growing…*). It stops the wait being everyone's.

**Determinism** ([ADR-001](../decisions/001-one-random-stream-per-consumer.md)).
A job takes one draw of the session's PERFORM stream when it begins and walks
on a generator of its own seeded from it, and it reads the target (the tilted
prior, the posterior, the standardizer, β) as it stood when it began, and
says in its reply what was true then (`taste`, how far it `moved`). The render
memo is not part of that target: it is a shared, bounded cache that keeps
changing under the job, and it only saves renders (a hit is bit-identical to a
miss).
Which step ran when, what the player recorded meanwhile, and what other walk
was begun or paused beside it change nothing it finds. The engine's own
`offer`, `offer_toward` and `drift` are the job run to the end on a caller's
generator, so stepping and not stepping are one walk
(`a_stepped_walk_is_the_walk`; in the bindings
`a_stepped_offer_gives_the_reply_the_one_call_gives`).

A generation (`refine`) and ⚡ (`refine_from`) are **walk jobs**: they run on
the farm and never hold the floor, so every lane is served while they run.
What waits for a walk job instead of for the floor (`blocked` in
`worker.js`): a refit waits for a generation and for ⚡ (each is bred and
admitted under the posterior it started under), and the two take turns — a
generation waits for the running one or for ⚡, and ⚡ for a generation or
another ⚡ — so the `refine` stream is drawn in the order they were asked for
and a ⚡ child never lands inside a generation. Main disables each button
while the other runs, with the reason on hover. Neither starts before boot's
crew is gone, and neither starts while a refit is out on the farm.

### The refit runs on the farm

A refit is one MCMC call: about a second on a fast laptop and about four on
the reference machine for a mature log (after #391). On the engine worker it
held everything behind it: the next pair's sounds, ▶, a save, a bank open, a
card flip (#300). So the engine worker does only its two cheap ends, and a
crew worker does the fit (`fitRun` in `worker.js`):

1. **Export** (`fit_export`, `Engine::fit_job`): what the fit reads, as text
   the worker passes on unparsed: the log standardized on the scale it is
   fitted on (the standardizer refitted over the pool and the log, not yet
   adopted), the model's configuration, the chain's length, the lenses of
   the posterior it replaces (each one's θ mean), and the seed of the
   generator the engine's own `fit` would use (the session seed and the
   log's length, ADR-001). Nothing in the engine changes.
2. **Fit** (`farm_fit` in a crew worker, `FitJob::run`): the MCMC, and the
   new lenses aligned to those (every permutation of the lenses, for every
   draw), a pure function of the export, handed out as a walk is
   (`walkSubmit`: the crew raised if none stands, the watchdog, a worker
   that dies giving it back). farm.js answers `walked`. The draws cross as
   bytes (`packed`: each number `f64` little-endian, in base64), not as
   JSON numbers.
3. **Install** (`fit_install`, `Engine::install_fit`): the scale becomes the
   engine's, the pool's style shares are recorded, and every observation
   recorded since the export is folded in by reweighting, as a pick between
   fits is. Then `fitted` answers the request, with where its time went
   (`took`: the fit, the install, the views the reply carries, and the whole
   from export to answer) and `farm`.

Export, fit and install with nothing between them is the engine's `fit`,
draw for draw (`Engine::fit_posterior` is the three in a row;
`a_fit_on_the_farm_installs_the_draws_fit_makes` pins it in the bindings,
through the texts). Until the fit lands the engine answers with the
posterior it has: a pick is folded into it, a deal is dealt under it.
So in a seeded session a deal asked for while a fit is out is dealt under
the posterior before it, where on one thread it waited for the fit.

When it lands (`landRefit` in `refit.js`), main says *● it just learned*
at once and asks again, under the new posterior, what reads it (the bench's
guess, PATCH's and EVOLVE's guesses, PERFORM's leans). Only the views and
what is drawn from them (the bank's order and numbers, the map, LEARNING's
bars) wait while the pointer is over one of them: they apply when the pointer
leaves, or after `HAND_REST_MS` (1 s) of rest over it (`hand.js`, ADR-025's
rule for a region; a views post that comes first is newer, and the refit's
views are dropped). PATCH's guess is asked again, not held: what it moves on
the rack is that request's own answer, which patch.js lands when the bench
has settled and no knob is held. A fit the engine refused to install
(`refused: "stale"`: a taste file replaced the log while it ran) taught
nothing: the meter says nothing, no views land, and `fitting` stays set while
the file's own fit is out.

One fit is out at a time (`blocked`): a fit asked for meanwhile (the next
sixth pick, a taste file) is for a longer log, and goes when this one lands;
main sends none while one runs (`fitting`). A generation and ⚡ wait for a
fit out, as a fit waits for them. While the bank is still arriving on
boot's crew (the warm start's fit, a sixth pick made during the fill), the
fit runs on the engine worker from its export, at its turn in the lane, as
before the farm: boot's crew is busy with the fill and is reaped under any
walk it holds when the fill ends (a fit handed to it waited out the walk
watchdog, `WALK_TIMEOUT_MS`), and a fit that waited for the fill left the
model untaught for as long as the bank took. A fit of a log replaced while it ran (a
taste file opened) is refused at install (`refused: "stale"`), and the
file's own fit follows it.

With no crew (`?farm=0`, a machine of two threads or fewer, a crew that would
not start), or a crew that could not run it (a worker that declined it, or the
watchdog), the fit runs on the engine worker from the same export, back at the
front of its lane (`fitHere`): after the player's requests and the pair's
sounds, as the one long call it always was there, said with `busy` and `idle`.
That path still holds a request arriving during it for the whole fit; it is
not cut into steps.

A taste file's fit is the player's (`player: true`, `soon`, and handed to a
crew ahead of background walks while room is made for the audio): they opened
the file to see its taste. TASTE draws the file's sounds as guesses, hollow
and dashed, until it lands (the map has no fit meanwhile).

A restore fits nothing when the session was saved with its fit: the draws and
their weights are kept in the saved session (`SessionState::fit`, at most 500
draws), and installed as the bank comes back, when the log and the
standardizer came back exactly as saved (`Engine::restore_fit`). A session
saved before the fit was kept, or one a migration or repair touched (a last visit too short to stand alone, merged into the one before it, is one), comes
back unfitted and is fitted once after boot, on the farm, as the worker's own
`fit` (its `fitted` carries no `re`). It used to be fitted inside `init`,
three breaths after `playable`, with the table's sounds behind it.
`tests/worker/fit.test.mjs` holds the order (a pick and a sound answered while
the fit is out, one fit at a time, the farm's fit equal to the one made with
no farm, a crew that declines it, a restore that fits nothing and one that
fits once after boot).

**Every request gets a reply.** Bench edits get `bench` or `edit_rejected`,
or the main thread's in-flight queue deadlocks. The few requests that are
never answered, by design, are listed in [The worker's replies](#the-workers-replies).

## The worker's replies

Every request main posts to the engine worker goes out through `send` in
`main.js`, which numbers it: `rid`, counted from 1 on each page, assigned
there and nowhere else. Every reply the worker sends in answer carries that
number back as `re`, so a reply names the request it answers whatever its
type. A request with several replies marks all but its last with
`more: true`:

| Request | Its replies, the last one last |
| --- | --- |
| `edit_structure`, `edit_set_tree` | `tree_json` (the tree for the voices, ahead of its render; not for an undo or a redo with no makeup known), then `bench`; or `edit_rejected` alone |
| `edit_begin` | `bench_opening`, then `bench` (or `bench_missing`). Sent with a tree (`own`), the `bench` says whether that is this sound (`own`) |
| `load_preset` that opens (`open`) | `preset_loaded`, then `bench_opening` |
| `warm_start` | `warm_first`, then `warm_done` |
| `perform_record` | `perform_recorded`, then `status` |
| `readmit_held` | `readmitted`, then `held_sounds` (when the sound was let back in) |
| `refine` | `pool_trimmed` (when a restored pool was over size), `refine_progress` and `refine_child` as the generation goes, then `refined` |
| `refine_from` | `evolve_started`, then `evolved_from` |
| `perform_wire` | `perform_measuring` (`on: true`) as its first render starts, again with `on: false` each time it gives way to other work and `on: true` as it goes on, then `perform_wired`. A measurement that needs no render says only the last |

A request whose handler throws is answered with `engine_error`, carrying its
`re`. What the worker says of its own accord carries no `re`: `busy` and
`idle`, a log line, a crew wanted or reaped (`farm_want`, `farm_done`), the
boot's fill (`fill_progress`, `repaired`, `playable`, `filled`, a restore's
`audition_clip` with each input's clip, `restore_failed` and `fitted`, and
`boot_failed` once `ready` has gone: `init` itself is answered by `ready`,
or by `boot_failed` before it, marked `lost` when a file of the engine's did
not arrive; one after `playable` is marked `filling` when the engine still
answers), a face that was `pending` when its `faces`
request was answered, the sound of your own re-ranked when the presets'
file lands (`own_sound` with `presets`), and the `engine_error` for a
rejection nothing awaited (`request: null`).

The reply path in `worker.js` is one function, `emit`, behind three names,
so the echo cannot be forgotten:

- **`post`** is the reply to the request whose handler is running.
  `runMessage` names that request (`answering`) for the synchronous part of
  its handler and restores it before it returns, so every case in
  `dispatch`, and what it calls in the same turn (`postBench`,
  `postLiveTree`, `engineError`), is stamped without saying so.
- **`answer(m, …)`** is the reply to `m` from anywhere else: after an
  `await` (PERFORM's measurement and walks, the guess, a control's figure,
  the boot's `ready`), from a farm message or a timer (a generation's
  children and `refined`, ⚡'s child: each holds its request as `to`), or
  on another request's behalf.
- **`news`** is what nobody asked for. It is never stamped.

A request the worker cancels or supersedes is still answered with its
number:

- a figure or a lesson put away while it waits (`explain_cancel`) gets its
  own reply with `error: "cancelled"`;
- an offer or a drift retired while it waits gets `perform_offered` or
  `perform_drifted` with `error: "retired"`, and one retired while it walks
  gets the same at its next step;
- a measurement retired or demoted, a walk that gives way, and a guess back
  from its crew phase are the same request queued again, and answer it when
  they finish;
- a stopped generation answers its `refine` with `refined`, and a stopped ⚡
  its `refine_from` with `evolved_from` (`reason: "stopped"`);
- one render of an id answers everyone who asked (`renderJoined`): a
  background render asked for while one of the same id is queued (the
  player's, or another in the background) is not queued again, and the
  player's takes the place of a queued background one. Its one reply's `re`
  lists every number it answers;
- in a session opened with a seed in the address, a deal asked for while
  the pool fills waits for the sounds the fill's schedule names
  (`dealsWaiting`) and is run again once they have joined, or the fill is
  over: its reply comes late, never not at all
  ([Deals while the pool fills](#deals-while-the-pool-fills));
- a request that arrives before the engine is up gets `not_ready`, and is
  never run. It names the request as `engine_error` does (`request`, its
  `re`, and PERFORM's `req`), and main sees to what waited on it
  (`notReady` in `main.js`): the preset list is asked again, a face when a
  slot next wants it, and a PERFORM question is answered as one the engine
  could not run (`perform.requestFailed`, through `releaseRequest`), so a
  measurement's "listening…" or re-check and an offer growing are let
  go. Nothing failed, so no toast says so.

Never answered, by design: `log_edit`, `log_event`, `duel_shown`,
`set_style_name`, `warm_cards` and `make_room` (main waits on none of them;
the last is taken on arrival, the engine up or not: [Making room for the
audio](#making-room-for-the-audio)), `farm_lost`
and `farm_ports` (the farm's plumbing), and the
requests that act on others, whose effect is the other request's own last
reply: `promote`, `retire`, `explain_cancel`, `refine_stop` and
`refine_from_stop`.

Main still matches a reply by what it is about (an id, a `token`, PERFORM's
`req`); `re` names the request itself. The browser specs read it, through
the fixture's `app.replyTo` and `app.answered` (`tests/web/AGENTS.md`).
`apps/web/tests/worker-protocol.test.mjs` runs `send` and the reply path as
written, the bench's cases, a generation's replies and `not_ready` (the
worker's answer and main's `notReady`) among them, and holds
the never-answered list (the fixture's `UNANSWERED`) to the worker both
ways: each request on it posts no reply of its own, and each one the
worker's source leaves unanswered is on it (a case that hands its request
to a helper is checked through the helper; the worker's own queued work,
`face_lookup`, `face_render`, `breed_step` and `warm_card`, is never sent by
main).

## The ratings after each pick

A pick reweights the posterior's draws in the engine (importance sampling,
no refit), so the model's ratings of the pool move with every pick. The
worker says so with a `ratings` field (`engineRatings`, from
`WasmEngine::belief`): every pool member's posterior mean, std and lens in
ranked order, the `seeds` EVOLVE POOL would breed from if pressed now, and
what that generation `may_replace`. No message of its own and no new lane: it
rides on replies sent for their own reasons. (`ratings`, not `belief`, on the web side:
`belief` in `main.js` is the bench's guess.)

- **On a pick's reply:** the `status` that answers `record_duel`,
  `record_keep` and `record_stars` (`null` when `recorded` is false: the
  engine took nothing, so nothing moved), and the `status` that follows
  `perform_record`. These are `now`-lane replies. A `perform_record`
  request carries `asOf`, the newest pool id main had shown when the answer
  was given (`newestSeenId` in `main.js`, via PERFORM's `host.newestId`): a
  Take waits eight seconds before it is sent, and a sound kept as new in
  that window is not judged by it (`Engine::record_tree_duel_as_of`). In wasm at five lenses
  the ratings add under 2 ms at rest, and about 4 ms while a generation is
  open with the pool over size, when what its end would retire is ranked
  too (`crates/auracle-wasm/examples/pick_belief.mjs`; its native twin is
  `pick_belief.rs`).
- **With every views post** (`tasteViews`: a refit, a generation, an
  edit's commit, an import, the warm start), so the seeds are current after
  any of them.
- **On `refine_child` and `pinned`**, which change the pool or its pins and
  so the seeds and what may be replaced, and on `on_table`, which changes
  what the engine holds on EVOLVE's table and so what an eviction would take
  now: `may_replace`'s first part, whose first is what ⚡'s child or a preset
  takes ([EVOLVE's next pair](#evolves-next-pair)). Each of
  these carries `retiring` too while a generation is open.

Main keeps the latest as `views.ratings`. Pointing at EVOLVE POOL marks its
`seeds` and `may_replace` in the bank (`evolveMarks` in `marks.js`, unit-tested
in `tests/marks.test.mjs`), and TASTE
draws from it (`taste.js`, Plan-005 task 6): the `status` that answers `record_duel` draws an
arrow from the sound passed to the sound picked (its `vote` and `choseA`), and
every halo on the map moves to the ratings it carries, in one tween; a views
post settles every halo at once, and every place with them unless the hand
is on the map (the pointer over it, a touch until a rest after the lift, or
a sound's card up), where the places wait for it to leave or rest
(taste.js's own `createHand`, `holdRegion` in `hand.js`). LEARNING's arrow (which way
liking rises on the map) turns with the same ratings. `views.ranked` and
`views.map` still change only when views are posted, so the bank's numbers
(shown under the model view) follow the last refit. A pick in EVOLVE reaches the worker when its undo
window closes, so its ratings arrive then, not at the click; picks made while
TASTE is hidden are drawn in turn when it opens.

## Taste over time, kept by the page

The engine keeps no history of its ratings, its map or its θ, so the page
keeps what it was sent (`taste-geom.js`: `recordEntry`, `attachStyles`,
`entryView`). One entry per change: each `status` with `ratings` (a pick, a
star, a cut, a PERFORM answer), and each views post with a new map (a refit,
or a generation when the engine's generation count moved), with the engine's
pick count (not TAUGHT, which also counts picks inside their undo window), the
observation count, whether a fit existed and the pick's
two sounds. Maps are kept once and referenced. After each `status` with
`ratings`, main asks for `styles` (a `later`-lane request, 0.6 to 12 ms by the
lenses) and the reply is kept with the entry whose observation count it
names; every surface's `views.styles` takes it too, so LEARNING's bars move
per pick. The history is bounded to the last 200 entries and saved with the
session as `ui.taste` (`{v: 1, maps, entries, names}`), JS-owned like the rest
of `ui`; a reset drops it, and `readHistory` drops one this build cannot read.
A refit's, a generation's or an opened file's moment keeps the styles of the
views post that brought it (`setStyles`); the worker answers a `styles`
request a fit has overtaken, or one queued behind a burst that finds no new
observation, with none, so θ is never credited to the wrong moment. TASTE's
track draws from the history, and LEARNING's REPLAY steps through its
`styles`, crediting each step to what it was. `ratings.direction`
(`Belief::direction`, `auracle_session::liking_direction`) is which way liking
rises on the last map drawn, fitted by the engine; LEARNING only draws it. A
`status` for a PERFORM answer the engine didn't take carries `recorded: false`
and no ratings, and keeps no moment.
Every views post also carries `features` (`WasmEngine::pool_features`: each
pool member's z), which LEARNING shades its small map by while a weight is
pointed at.

## The forecasts and the math's numbers

The `calibration` reply main asks for after every `status` carries, beside the
summary, every forecast it scores (`forecasts`, `WasmEngine::forecasts`: each
pair's `p_a`, the answer, whether it was a fair test, and its provenance) and
the numbers LEARNING's math states (`facts`, `WasmEngine::model_facts`: φ's
audio and structural halves, the draws the model holds, its styles, their cap
and the observations per style). Every views post carries `facts` too, since a
fit changes how many styles it was allowed. The forecasts persist in the
engine; main keeps the latest of each and draws them only in LEARNING.

**`seeds` and `may_replace` describe a generation opened now.** At rest that
is the next press of EVOLVE POOL, and they are what to mark. While a
generation is open or a ⚡ walk is out, a press would wait its turn (see
[The worker's lanes](#the-workers-lanes)), so they describe one that has not
started. What the running generation will replace is `refine_child`'s
`retiring` (said *will be replaced*: it grows, one per child admitted).
A save, a preset or a kept edit joining the pool can change it too
(`eviction_order` passes over saved sounds and sounds kept as new before
their first pick, and a new member moves the lowest), and so can the table:
a sound on it is passed over while it is up, and the next lowest stands in
for it until it is put away. So while a generation is open the `pinned`,
`preset_loaded`, `committed` and `on_table` replies carry `retiring` as well
(`openRetiring` in `worker.js`), and main repaints the marks from it.
Its seeds come with its progress: every `refine_progress` carries `seeds`,
`refine_jobs`' parents in job order (job `i` walks from `seeds[i]`). Main
used to take the last `ratings.seeds` posted before the generation opened,
which `next_seeds` and `refine_jobs` share a rule with, but with no boot
crew a generation can open between fill batches, and `fill_step` posts no
ratings, so that copy could be stale. Each walk's seed also comes with it as
`refine_child`'s `seed` (the job's `parent_id`), which for a child it
admitted is also its lineage event's parent. Read `ratings.may_replace` and
`ratings.seeds` only at rest.

While a ⚡ walk is out (no generation open), the bank marks its seed and the
first `pool + 1 − pool_target` of `ratings.may_replace` (one with the pool at
size): ⚡'s child is trimmed against at once when it is absorbed
(`evict_to_size` with the seed protected), lowest first by
`eviction_order`, which passes over a seed in flight and the table, and
`may_replace`'s first part ranks the same way. Its rest is the sounds a
generation's end could reach once the table has moved, the table put away:
nothing ⚡'s child takes now.

## The model's guess and the cable probe

Two Plan-005 task 9 surfaces, drawn by PATCH (task 7, `apps/web/patch.js`).
Both are about the patch in hand, and each reply carries the tree it
was computed for (`edit_tree_json`), so a page that has moved on drops it, as
it drops a stale pre-placement audition.

- **`guess`** (`later`; `{token, at?}`): the module the model
  guesses the player would add next
  ([reference](../../www/reference/src/search/guess.md)). It runs in two
  phases, and only the second holds the floor:
  - `guessCrewPhase`, detached from the pump (one guess's at a time): it plans first, and a refusal (`no_taste`, `full`) or
    a guess the memo already holds raises no crew. Otherwise, where a walk
    crew can be had
    (`crewUp`; not while a generation or ⚡ walks; while boot's crew is
    filling the pool the guess waits for it to finish, `blocked`, as a
    generation does, rather than rank only the floor's eight), it plans every candidate (`guess_plan` with limit 0) and hands
    them out one `farm_render` per idle worker (the farm's `job`, its `done`
    routed by `guessDone`; a lost worker gives its job back, `guessLost`),
    absorbing each with `memo_absorb` as it lands, for at most
    `GUESS_BUDGET_MS` (3 s) of wall-clock time from when the crew is up
    (`crewRenders`). The crew's idle timer starts when it ends. It renders
    nothing on the worker's thread, so it must not stop `soon` work starting:
    held on the floor, it made a pressed Offer, `refine` and the measurement
    of the sound in hand wait for a crew's spawn and its renders (about 4 s,
    up to 18 s). When it ends the guess goes back to the front of `later`.
  - `guessRun`, holding the floor: renders with `memo_render` whatever of the
    first `GUESS_FLOOR` (8) is still owed (nothing after a crew that rendered
    them; all of them with none), one per turn, breathing between them as
    PERFORM's measurement does, and stops rendering once `GUESS_BUDGET_MS` of
    render time is spent (render time only, checked after each render, so it
    can run over by one).
  
  It posts `guess` with `{token, tree, data}`: the ranking (`guess_rank`,
  over every candidate after a crew, the first eight without), or `{reason}`
  (`no_taste` before the first fit, `full` at the grammar's ceiling,
  `no_patch` with nothing open). It gives way to work the player asks for and
  resumes from the memo. `at`, a module's key, ranks that deeper socket
  instead of the output's: PATCH sends it for "What goes here?" (the
  selection's ⋯, or Q on a module, Plan-008 C2b), keeps asking for that place
  until a structural edit or Esc on the ghost, and drops a ranking made for
  another place than the one now asked about. PATCH keeps one `guess` out at
  a time, asks once the bench settles after an open or a structural edit, a
  refit or a skip (never after a knob turn alone), and drops a ranking made
  on a structure it has since left.
- **`edit_structure` with `guess`**: takes a guess (`guess_take`), the same
  edit with the same replies, remembered so that a later edit back to the
  tree before it (⌘Z) counts as a skip. A guess no longer current for the
  patch (ranked on an earlier tree) is refused with `edit_rejected` and its
  reason. A crash in `guessRun` still answers: `guess` with `{token, error}`.
- **`guess_skip`** (`now`; `{token, guess}`): keeps that guess's family away
  from its socket for this patch, and answers `guess_skipped` with `{token,
  ok}`. Skips and takes are logged, never evidence.
- **`cable_levels`** (`later`; `{token}`): every audio cable of the patch in
  hand, measured on one render of the phrase (`edit_cable_levels`), keyed as
  the rack draws them (`from`, `to`, and both uids), in the live meter's dB
  scale; posted as `cable_levels` with `{token, tree, levels}`. One render
  (a median 160 to 206 ms in wasm), so it is asked once an edit settles; while notes
  sound, the worklet's meter reads the cables live. PATCH asks once the bench
  has settled (`benchSettled`, no knob held, about 450 ms after an edit's
  reply, and 1.2 s after an open or PATCH coming into view, `ARRIVE_MS`, so
  a click on another sound is not left waiting behind a render) and only
  while PATCH is shown, with at most one probe at the
  engine (one asked meanwhile waits for its answer, then measures the tree
  on screen), keys each level by the cable's `from>to`, and drops a reply whose `tree` is not the bench's
  (`benchTreeJson`), asking again. At rest a cable's light is its measured
  level (patch.js `restDb`, read by `buildRack` and `repaintMeasuredFlow`);
  a structure not measured yet is unlit, with hollow marks.

PATCH's own module (`patch.js`, created as `patchView` in main.js) also holds
a patch from nothing (NEW PATCH: one `edit_set_tree` that sets the root to an
empty `Silence` socket and keeps the amp; CLEAR, BACK TO ‹name›) and the module
sheet on touch, whose sliders write through `sendEdit` and the one ordered
lane, holding `knobDragging` while a finger is down so no knob is rebuilt
under it. It reaches main.js only through the host it is handed, and main
calls it back at a handful of points: `onWorker` (its three replies),
`benchLanded`, `rackBuilt`, `platesMoving` (each frame of the rack's motion)
and `platesMoved`, `rejected`, `refit`, `committed`, and `shown`/`hidden`. A
new patch opens the catalog and leaving it closes it
(`host.openCatalog`/`closeCatalog`); the sheet's figure is the
bench's face (`host.paintFace`, captioned from `host.benchState`), and AUDIO
IN's and CAPTURE's lane buttons are in the sheet as buttons that press the
lane's own on the rack, so there is one of each.

### PATCH's canvas

PATCH is the specimen's canvas (Plan-008 C2a) over the same SVG rack
(`buildRack`), so every hook on it (`g.mod-group[data-key]`, `[data-addr]`,
`.jack`, the motion system's records) is unchanged:

- **The plates** are drawn at the specimen's scale (their sizes and places
  are `layout.js`'s): `PLATE_W` steps 84–240 with one row of up to four knobs (`PLATE_COLS`), a 30-unit head
  (`PLATE_HEAD`), 56-unit rows (`KNOB_ROW`), 22-unit knobs (`KNOB_R` 11),
  56 units between layers (`LAYER_GAP`), and a fit that stops at 1.25×
  (`FIT_MAX`), so a four-module patch opens near 1× at 1440 px and its rack
  type prints at its tokens' sizes. The setting that names a module's kind
  (`plateSetting`: a `mode`/`wave`/`kind`/`table`/`type` enum) is the control
  in the head (`.plate-set`), its lock dot in the plate's right margin, clear
  of the module's name on the narrowest plate; the body draws the rest
  (`bodyKnobs`, which `moduleBox`, `knobPos` and `bodyBottom` share), each
  knob's value in its own units (`knobs.js`) then its label, a setting as its
  printed value (`enumShown`)
  over a dotted rule. The amp's head draws `paintEnvFig` from its four knobs
  (repainted in `paintKnob`). ⋯ and the lock sit in a pocket on the plate's
  top edge (`WELL_Y`), which is why `STACK_GAP` is 36. Automatic detail switches to
  compact under 0.45× (`LOD_LINE`: where a 22-unit knob stops being a target;
  no longer scaled by the frame's height), with its 8% band below the line.
  Above it, where the silkscreen floor takes the readouts (`data-illegible`
  `value`), the names and head settings print larger, as compact draws them
  (`svg.lod-compact`), and every knob stays a control. The floor is the
  rack's own smallest type at 1× (`--t-rack-micro`, `SILK_FLOOR_PX`), and a
  name under the app's type floor (`--t-label`, the `name` tier) prints
  larger at any zoom under 1× (#519). Compact keeps AUDIO
  IN's and CAPTURE's lanes. Audio cables
  are level S-curves (`wirePathD` in `cables.js`); a cable into a module placed behind its
  source by hand takes a right-angle run below both instead. The rack's
  motion (`startRackMotion`) redraws every cable on each frame. A cable
  fading in with the change takes the run it will rest in, so it stays a
  curve while a slide takes its end past its source (the amp out from
  under an insert, or back on ⌘Z; #228). A cable already on the rack takes
  its run from that frame's positions, so it keeps the right-angle run
  while its module is still behind its source (switching a layout by hand
  to chain). What sits on a cable moves with it on each frame: a modulation
  cable's words (`placeCableWords`) and an audio cable's level mark (patch.js
  `platesMoving`, one attribute per mark, the marks kept by their cables'
  records). The marks are drawn again as the motion ends (`platesMoved`),
  which places the guess too: the guess is placed as the build lands and
  again then, not between. A plate dragged by hand carries the words and
  the marks (and the guess) as it goes (`movePlateTo`). A two-input
  module's input labels sit outside the plate (`addJack`'s
  `outside`), and plain `in`/`out` are not printed (they stay the jacks'
  accessible names).

- **The head** is `renderSubject`: the cap's family (a preset's category, only
  while unedited), the name, and the subtitle the rack counts (patch.js
  `counts`: not the amp, not an empty socket; modulators apart) with the
  layout's words and the states the caption carried. The edit bar
  (`syncEditBar`) shows while the bench is edited (`wb.dirty` or an edit in
  the lane); its count is `undoStack.length`, the stack being emptied at every
  open, so it is what ⌘Z would take back. **Undo to as opened**
  (`revertToOpened`) is one `edit_set_tree` to `undoStack[0]` with `restore`,
  offered only while the bench is settled and the stack still reaches the
  open (`undoTrimmed`); `settleRestore` settles it as that many undos in a row
  (`restorePending.all`), newest first, so the redo stack holds them in order,
  and only then says so (`sayReverted`; the toast's UNDO retires on the next
  step or restore, `retireRevertUndo`). It waits for `benchSettled`, not just
  the lane: with an open on its way the stack is the leaving sound's, and a
  restore then would land that tree under the arriving id. `revertRefusal`
  is the reason, shown as ↺'s tooltip (`aria-disabled`, so a press still
  arrives and says it). `requestRestore` (⌘Z) waits the same way; a restore
  queued during an open is dropped with the lane (`dropLane`).
  Each continuous knob's value as opened is kept by node identity
  (`openedKnobs`, `lockIdOf`) for its pale pointer (`paintWas`).
- **The face at OUT** is `#rack-play` itself, an HTML button the camera places
  (`placeOutFace`, from `applyView`) over the box `buildRack` leaves past the
  amp (`rackOut`; the layout's width grows by `OUT_ZONE`, and `contentBox`
  counts it, so every fit shows it). Its slot is the bench's face
  (`setFaceSlot(..., "out", {tree: benchTreeJson})`), so it is never an
  estimate, and its press is the rack's ▶ (`playBench`, `playWaitCancel`).
- **The well is three strips** (`#rack-frame`): a line along its top
  (`#pt-top`), the rack's window (`#rack-well`, holding `#rack-scroll` and
  what stands over the rack: the edges, the scope, the map) and its foot
  (`#pt-foot`). The shelf, TEACH and the catalog open over the rack, above
  the foot. The line and the foot have an opaque ground, and the rack is cut between them, so their words can never be drawn
  over a module's name (#656). Their heights (`--pt-line`, `--pt-foot`) are
  the screen's, never what they say, so the rack holds still when a guess
  lands, the model view comes up or a module is picked up. On a desk and a
  tablet it holds still as the edit bar comes too, which takes 32 px of its 36
  from the line it is on: a frame that changes height is fitted again. So it
  does on a phone on its side: beside the subtitle where the
  head has that row, and where it has none (a small phone, or the keys up)
  `holdWell` keeps the well's height and scrolls the level by what the head
  grew, and again when the page or the keys' drawer changes size and as PATCH
  is shown, so the rack is where it would be without the bar. The top line holds
  the guess's line (`#guess-read`) and the model view's chips (`#pt-worth`,
  in support.js's order, `worthShown`: settled leans first), a row that scrolls sideways where it is wider than its
  room (a phone's and any touch screen's scrolls whole, chips first). On a
  touch screen and under 1000 px wide the selected module's readout reads
  there too (`.pt-read.sel`), and one thing has the line at a time: what is
  in hand (`#pick-chip`), else the answer for a place asked about
  (`askWhatGoes`, until another module is selected, or its ×), else the
  readout (`.read-on` on the frame), else the guess's line and the chips.
  The guess's line stands aside undrawn (`opacity`), never `visibility:
  hidden`, so its live region still says a new guess; the chips and its ×,
  which take the focus, are hidden. With a phone's keys up the foot has no
  height and none of its controls, and stays in the page for the readout,
  which is its child.
- **Fits** frame the patch in the rack's window (`fitRoom`, which `fitBox`
  frames in), less a margin (`FIT_PAD_X`, `FIT_PAD_Y`), the catalog while it
  is open (`catalogReserve`) and the scope's corner (`scopeReserve`). A fit
  of the whole patch stops at the readable zoom
  (`fitRead`, where a name printed larger is at `--t-label`, about 0.65×;
  #519): a patch that does not fit there shows where it starts (its sources)
  and, where it is taller too, the highest of the modules it shows, and the
  rest pans. After an edit to such a patch (`aimCamera`,
  `fitHolds` in the same room), a camera aimed anywhere but that fit is left
  where it is, aimed by a hand (`viewUserSet`) or by the keys
  (`ensureRackVisible`'s pans and ".", `viewAimed`); another sound
  (`benchOpens`) is framed as any patch is.
  On a touch screen a tap on bare panel beside an out ○, or on the rack (or
  the pocket) beside a module's ⋯ or its lock, is that control's by
  reach.js's rule, among them all and every socket (`tapReach`, asked by
  patch.js's tap before the module's sheet opens): the cable picked up, the
  menu opened, the module locked. A cable with nowhere to go (the last
  module's, which already goes to the amp) is refused instead, and the reason
  takes the toast lane at once, as every refusal of a cable does
  (`refuseCable`, `urgent`). A plate's panel and name stay its
  module's (its sheet): ⋯ and the lock do not reach over a plate, and the
  faceplate has a click listener so a touch screen's own aim, which moves a
  tap onto the nearest thing that answers one, keeps a tap on it there.
  A drag moves the rack while it is held near an edge of the well
  (`edgePanFrom`), by reach.js's rule (`edgePull`): only an edge the drag has
  gone *to*. One that comes in over an edge (a module off the shelf or out of
  the catalog) or starts beside one (a cable from a jack there) asks for
  nothing until it has been clear of it or turns back to it, and over the
  catalog, which lies on the well, no drag asks for anything (#739). The zone
  is 46 px, and at most a quarter of the well.
  ⋯'s and the lock's own pads are 44 units across and 22 tall, on the
  pocket's line, and never grown with the camera, so they stay off a
  neighbour's sockets and their own module's name (patch_fit checks each at
  the phone's fit).
- **The selection** (`plateSel`, set by a press on bare panel in the rack's
  pan handler, by the focus arriving on a plate, and by `focusPlate`) marks
  both of a module's groups `.selected`; the readout (`renderSpecDock` into
  `#pt-read`) follows the plate under the pointer (`plateHover`) or the
  selected one, and a module pointed at in the catalog (`specSubject`). Under
  the model view what the model makes of the module (`moduleModelHTML`) is in
  its line and stands over nothing. The line says what is true of this module
  here (its lock, what turns it, `without`) before what is true of its kind,
  because two rows cut the end of a long one and a pointer on a knob can't
  hover the line for the rest. Under the model view and on a touch screen the
  two rows scroll: by the wheel, a swipe, and
  PageDown and PageUp on the module (`scrollModuleLine`), fading where there
  is more (`markModuleLine`); `setDock` keeps its
  place when the same module's words change. The
  thing in hand renders into the well's top line (`#pick-chip`'s
  `#pick-armed`), with `pickFeedback` naming the socket under the pointer.
  The selection follows the module across rebuilds (`plateSelUid`), not its
  key. The belief line (`#belief`) is in the head, in the subtitle's place;
  what adds up to it (`beliefParts`) is the readout's with nothing selected,
  and on a phone `#belief-parts`, a line under the belief's.
  The scope is off until asked for (`scopeState.mode` defaults to `off`).
- **The guess's plate** (patch.js `placeOf`, and `drawRunnersUp` for the
  model view's two more) stands over nothing the rack draws (`drawnBoxes`:
  the modules, the face at OUT, an input's fan, the cables' words), its two
  faces included: over the cable it would be patched into, or under it, when
  that is clear and in view; else where it already stands; else the nearest
  clear place in view, and past that the nearest one out of view
  (`clearPlace`). It is asked on every frame the camera moves, so it searches
  in one pass and writes the line only when its words change.
- **The catalog** is `#nodebank` inside the frame: `nbSetCollapsed` is its
  open and closed, never saved (`buildNodeBank` closes it at every start);
  `openCatalog`/`closeCatalog`; closing it puts down a module in hand and a
  ⋯ handoff (`cancelPending`). A pointer's × lets the focus go
  (`closeCatalog(false)`); the keyboard's returns it to ADD MODULE. The lean
  (`.sd-model`, `.sp-model`) shows under `body.model-view` only; the
  keyboard's card stands beside the catalog. How many sounds it says carry a
  module's coordinate ("In 12 of 40 sounds", and below `NB_SUPPORT_MIN`
  the dash) is `poolSupport` (`support.js`) over the ranked rows'
  s-expressions, cut sounds aside: a sound counts once for a coordinate,
  however many of its modules it has.
- **The keys** (the rack's keydown): `platesInOrder` (by `rackBoxes`, x then
  y, the guess plate among them) for ←/→, `plateToward` for ↑/↓, Enter into a
  plate's controls (which walk only that plate's), F2 or the menu key for
  `openStructMenu`, which opens inside the well, clear of its foot, upward
  where there is no room below, and cut to the well's height, scrolling,
  where it is taller (`showMenu`'s `place`, `wellRoom`; #530). Esc closes one thing a press. Whatever floats spends
  it (`escFloats`: a handoff, a bank row's ★, the comparison, the lineage
  pop-up, the scope or picture panel, the bank tour, KEYS ⋯, a
  context menu; main's Esc chain closes all that are open together, and
  the two panels and the context menu hear Esc nowhere else), and so does
  the touch sheet (it stops the event in patch.js); then the first of
  `escSteps` that is open: the layout menu, the shelf, TEACH, the evolve
  menu, the selection, then the catalog. `escBusy` reads both lists, so a
  new patch's Esc waits while anything on them is open, and the two cannot
  drift. The global Home/End focus the first and last plate only with the
  focus on the canvas or nowhere, and never under a modal (`modalUp`);
  ⇧Home is `fitAll`.
- **The foot**: the camera's corner (`#pt-fit`, `#pt-zoom-out`/`in`,
  `#rack-map-btn`, the layout's menu `#pt-laymenu` with `setLayoutMode`),
  SET ASIDE (`renderTray` fills the shelf `#tray` and the catalog's
  `#nb-aside` from one `trayItemEl`), and TEACH (`setTeach` folds or unfolds
  `#play-duel` over the well; `renderPlayDuel` shows its chip while a pair is
  dealt). The well's edges (`syncEdges`, `nudgeRack`) count the plates whose
  middles lie past the view, and the rack is cut short of a count that shows
  (`EDGE_CUT`, `.cut-l`, `.cut-r`), so no name runs under it.
- **First steps** are per level (guide.js `levels`, `setLevel` from
  `levelChanged`): PERFORM's stand at the top left of its drawing, over it, and
  take no room, PATCH's at the bottom left in a row it leaves for them. So is
  ×: `auracle-guide` keeps `closed` as the levels closed (an old `closed: true`
  reads as PERFORM's). A level's closing line is said once: `ended` keeps the
  levels that said it, beside `closed`, from when it is on the screen. `done`
  looks at every level the step belongs to, whichever is up: a level whose last
  step it is has its line `owed`, kept in the same record, and the pill says it
  once it is on the screen at that level. It is not with another level up, where
  PERFORM has no drawing for it to stand on (the XY pad or How it works open,
  `#view-perform[data-well]`; a phone on its side with the keys up) or hardly
  any (one under 600 px tall held upright with them up), or, on such phones,
  while Arrange is open (`[data-arrange]`: its sheet comes up over it), clipped
  to a pixel there and only read, or behind the boot veil (`up`), where a reload
  puts it. On a phone on its side it is unseen under a toast
  (`#guide[data-said="under"]`, toast-view.js). × drops what is owed with the steps, and the line goes
  with its level when that is left.
  PATCH's four tick in `playBench` and `firstNotePlayed` (play it),
  `sendEdit`, `setLock` and `startEvolveFrom`; a dismissed bench tour
  (`auracle-bench-tour`) counts the last three done and a sound already
  played (`auracle-played`) the first (`markDone`). TEACH's chip counts the
  picks to the first refit, and `renderNextStep` says nothing about them
  while a pair is dealt.

## Faces

Every row, chip and card draws its sound's face (Plan-005 task 3; the guide's
`faces.md`, the reference's `features/faces.md`): the render's spectrum in 40
bands × 12 slices (`auracle_features::face`), drawn against the bank.

- **Taken in the featurization.** The face is computed inside
  `featurize_memo` from the render φ is measured on and rides on the memo row
  (`CachedFeatures::face`), so farm rows (`farm_render`), walk results
  (`farm_walk`) and offers carry it without a render of their own. It is not
  part of φ. In wasm it costs 2.5 ms against a 201 ms featurization
  (`crates/auracle-wasm/examples/face_cost.mjs`).
- **Filed by the worker under `"<ns>/<render key>"`**, as a farm row is
  (`face_key` for a pool member, `farm_key` for a tree). The memo is an LRU a
  generation's walks churn, so the worker copies a face out the first time it
  is asked for and keeps it in memory (`faceMem`) and in its own IndexedDB
  store (`auracle-faces`), stamped with the namespace as the render cache is
  (`faceStoreOpen`): a build whose renders differ never reads another's.
- **`faces`** (now lane; main → worker): `{ids, trees: [{ref, tree} | {ref,
  preset} | {ref, memo}], render}`. A `memo` is a render key already in the
  engine's memo: PATCH's guess names the render of each candidate
  (`Guess::key`), and its face is read with `face_of_key`, which never
  renders (a row evicted since is `failed`). Answered at once, with `{type:
  "faces", items: [{id | ref, key, face}], pending, failed}`, from what the
  worker has copied out and from the engine's memo through `face_of`,
  `face_of_tree` and `face_of_key` without a render (a pool member's face
  rides on its featurization; a resident audition is analyzed, a few
  milliseconds, and the audition cache holds a dozen). Before, all but the
  copied-out waited for `later`, which waits while a long job holds the
  engine: on an engine slowed four times the bank's faces, and with them the
  bank's mean every face is drawn against, came 154 s after the warm start,
  when PERFORM's first measurement ended (`tests/worker/faces.test.mjs`).
  The pending are looked up in `later` (**`face_lookup`**: the memo again,
  then the store), each posted as a `faces` as it is found. With `render`, what none of them has is queued as
  **`face_render`** in the **faces lane**, below `later` (`FACES`), so a
  refit, a guess or a cable probe always goes first, and blocked until boot
  has finished (`blocked`: half a second each, they would slow the fill);
  each is answered as it lands, or in `failed` (a tree that does not vet).
  One render per key: a job carries every asker (`asks`), and a later asker
  for the same key joins it rather than being queued again, so a preset's
  row, that preset's row in the pool and the bench (an unedited preset's
  tree is the preset's) are all answered by the one render (before #153 the
  second was left unanswered). Each asker keeps its own source (its id, tree
  or memo row), and the render is made from the first, in the order they
  asked, that can still say what to render (`faceFromAsks`): a pool member
  cut since it asked (its `face_key` is empty) and a memo row the memo has
  let go are passed over, and a render that gives nothing is not made again
  for the others, whose key is the same.
  Rendering a pool member for its face does not make it resident, so it
  evicts no audition. A preset is asked by index (`preset_tree_json`), so its
  face does not insert it into the bank. Every request is answered; a
  `not_ready` or an `engine_error` for one makes main ask again when a slot
  next wants it.
  PATCH's "without this module" outline (Plan-008 C2b) asks the same way, by
  tree, with `seen` on its entry: the patch the structure menu's verb would
  leave without the selected module (`withoutTree`), rendered for its face at
  the front of the faces lane (moved there, with everyone on it, if it was
  already waiting) and
  ahead of a measurement nobody is waiting on (`seenFaceWaiting`, in
  `nextLong` and in `measure`'s breaths). It still waits for `soon` work, the
  rest of `later` (the guess, the cable probe, a refit) and PERFORM's own
  measurement of the sound it plays.
- **`face_cancel`** (now; `{refs, ids}`): what is still waiting for a slot
  that left the view (a preset row scrolled past, the PRESETS tab left, or
  PATCH's selection moved on before its "without" face was rendered) is
  taken off the render it waits on and out of waiting lookups, and answered
  as `faces` with `cancelled`; a render is dropped once nobody is left on it,
  so another slot waiting on the same key still gets its face. Main asks
  again when the slot comes back into view.
- **The presets' faces ship with the app** (`apps/web/preset-faces.json`,
  rendered natively by `make preset-faces` through the bindings the worker
  asks a preset's face by; `shipped-faces.js`). Main fetches it once the
  engine's binary is in (`?v=` stamped, in `WEB_STAMPED`) and draws a
  preset's slot from it (`shippedKeyOf`, under the key the worker files the
  face under,
  `"<ns>/<render key>"`) with no `faces` request, wherever a preset shows by
  its index: the warm start's cards and the PRESETS rows (`paintFaces`: the
  rows in view at once, the rest from `faceIdleQueue` while the page is
  idle, so a row scrolled to has its face already). A shipped face is drawn
  once the bank's own faces are in (`faceStats`, which it is drawn
  against), and used only where the file's render namespace is the
  session's (`renderNs`, from `ready`) and, for a preset with an AUDIO IN,
  while every input hears the reference clip (`audioIn.sharedClip`, which
  is null once the inputs' clips differ); otherwise
  the preset is asked of the engine and rendered,
  as before the file. A preset's ask made while the file is on its way waits
  for it (`shippedHeld`), at most `SHIPPED_FACES_WAIT_MS` (3 s), so a stalled
  fetch never keeps a face from being rendered. The worker does not read the
  file: a preset in the pool, on the bench or in PERFORM's hands has its face
  in the engine's memo from its featurization. On an engine slowed four times
  (`slowEngine: 4`), before the file, the warm start's nine faces were drawn
  415 s after its cards and the PRESETS rows' 227 s after the tab opened;
  with it, in the cards' own task and 34 ms after the rows
  (`tests/web/faces_presets.spec.js`). The file is held current by
  `crates/auracle-wasm/tests/shipped_faces.rs`, which renders every preset
  again natively, and the built wasm to it by `tests/web/boot_agrees.spec.js`,
  which renders every preset in the wasm.
- **After a `render`**, the worker posts the buffer first; the face, if main
  hasn't been sent it, is looked up in `later` (`faceAfterRender`), from the
  stored audition (not the PCM main is sent: `audition_pcm` limits). No face
  work runs in the render's turn; a face's render already running (about half
  a second) can still hold up a render that arrives during it.
- **Main whitens and draws** (`faces.js`, `faceRestat`, `paintFaces` in
  `main.js`): the bank's mean per band and pooled spread over the faces of the
  rows the bank shows, recomputed when that set changes (once a frame) and
  drawn against only when it has moved more than 0.25 dB in a band or 1% of
  the spread. One renderer draws a face at every size (`vessel.js`
  `drawVessel`); a slot shows it drawn once per bank as an image (a PNG data
  URL); after the bank changes, the bank's rows in view are redrawn the next
  frame and the rest when the page is idle. A slot is fixed-size and present
  whether or not its face has arrived, so no name moves for it. A slot of
  the hand (PERFORM's well, the header's capsule) that shows a face and is
  given another keeps the first until the new picture is decoded, then
  swaps them in one step (`paintFaceSlot`, `inHand`): a picture just put in
  is drawn only once decoded, and the well was empty for a frame or more
  until then (#522). Every other slot (a row, an EVOLVE card, B, the face
  at OUT) takes the new picture as it is put in, and may be empty until it
  is decoded rather than show the sound before's face under the new name.
  A slot given a face not here yet is empty.
- **Large faces** (Plan-008 C1): PERFORM's sound in hand and B, and each
  EVOLVE card, are slots too (`FACE_SIZE` `well`, `wellb`, `evolve`), drawn
  once per bank at a fixed size with the glow
  (`FACE_OPTS`, through `drawVessel`) and scaled by the well that holds them
  (`FACE_FLUID`: no fixed size on the slot, the image contained in it), at
  2× at most and in a cache of their own (`faceWellCache`, 24), apart from the
  bank's 400 thumbnails. B's
  is drawn in the model's amber, smaller, on the same line as the held
  face's, so the two stand side by side.
- **Stage mode** (`stageDraw` in `perform.js`) draws the sound in hand's
  face (`host.faceOf(tree)`: the face and the bank) with `drawVessel` at full
  height, with its glow, on a still layer drawn again only
  when the face, the bank or the size changes; what sounds is drawn over it
  on a second canvas (`st-trail`), measured as a face is (`createLiveMeter`:
  the output's time-domain samples through the face's Hann frame and band
  weights, in buffers made once) against the same bank, fading like phosphor
  and cleared in silence. The moving layer is `live-face.js`'s trace
  (`traceFade`, `traceHear`, `traceDraw`) at full size, the one every live
  face draws. Its full screen is the browser's to grant and take back, each
  a frame or more after it was asked for: `stageScreen` keeps which stage
  asked for what, so a stage asks only once the app's own exit has landed,
  is in full screen only by its own request, and is closed by leaving full
  screen only when the browser left by itself (#575).
- **Live faces** (`live-face.js` `createLiveFaces`, `bootLiveFaces` in
  `main.js`): the face of a sound being played draws stage mode's moving
  layer over it, inline at its own size, on a canvas laid over the face
  (`.face-live`, absolutely placed in the slot, or in the map's well, so it
  never moves anything): PERFORM's well (the sound in hand, and B while it
  holds an offer; not while the well shows XY or How it works), PATCH's face
  at OUT, the EVOLVE card whose sound is played, and the sound's mark on
  TASTE's map and in LEARNING's ring (where it is drawn this frame,
  `taste.anchor(level, {drawn: true})`); and the face in flight between the
  levels (`drawFlyingFace`, `liveFaces.flight`), which takes up what the face
  it left was showing, so it never stops answering. Lines and glow scale with
  the face's box (`traceScale`: stage mode's at 600 px tall, a tenth at
  least), and a face under 40 px tall only brightens its outline. A frame costs
  what its glow covers, so a vessel is drawn in `LIVE_PIXELS` at the most
  (PERFORM's at 479 px tall on a ×2 screen): a larger one's layer has fewer
  pixels to the CSS px (`layerRatio`) and is shown at the face's size, its glow
  as wide. PERFORM's at 636 px took the painter 24 ms a frame in Firefox on an M3
  Max without that, and takes 14 with it, as it did at 479. Each face
  hears its own sound's signal (ADR-012): the sound in hand's faces the
  voices' share (`shareA`, [Audio](#audio)) and Space's phrase (`playingKey`
  `"inhand"`); B's face B's share; an EVOLVE card its own ▶ (`"duel:<id>"`),
  and the keys and Space when it is the sound in hand's face (its render key
  is `heldFace`'s); a map's mark the sound in hand's signals when it is that
  sound's face, and a ▶ of it from the bank or EVOLVE. Loudness is read as
  heard: the taps are before the master, so its gain is added. One
  animation frame serves every face: each signal a face on screen hears is
  read once (`getFloatTimeDomainData`), one quieter than −60 dBFS is not
  measured, and each sound (a set of signals heard together, summed) is
  measured once however many faces show it, into buffers made once. The
  loop runs only while something is played (a key down or sustained, a
  phrase, a monitored input) or a trail still fades, and is woken by
  `ensureAudio` (every key, phrase and monitor), a level change and stage
  mode closing; in silence the trail is cleared and the frame is not asked
  for again. Under reduced motion it never runs, and the faces are still;
  while stage mode is open the inline faces are cleared (it draws its own).
  The meter's first run is made while the page is idle, so the first key's
  frame does not pay for it. What each frame draws is decided on the main
  thread (the trail's fade or its clearing, and each outline's points,
  color, width and glow: `traceFadeStep`, `traceStrokes`) and painted by
  `live-paint.js`'s calls (`paintLayer`), on the main thread or in the face
  painter, a worker of its own, by what the main thread's calls measure
  (`createPaintSwitch`) against the live faces' budget for a frame
  (`LIVE_PAINT_BUDGET_MS`, 2 ms, ADR-025). The two outlines glow
  (`shadowBlur`), and a browser that draws a canvas as it is called
  (Firefox) blurs them on the thread that asks; Chromium only records the
  calls and draws them after the frame's script. The first measurement is
  made before any face is painted: the idle probe (`warm`, called once the
  voices are up, while the page is idle) paints one frame of the largest
  face (PERFORM's well at the size it is drawn, 300 × 500 CSS px, which its
  well scales; its two outlines at their loudest glow) on a canvas of its
  own that is never shown, by the calls a frame makes, first untimed with no
  glow and then timed. A reading inside budget decides alone; one over it
  is taken again in an idle callback of its own (`idle`, main's
  `idleSoon`), so no one idle task pays the glow twice, and the lesser
  decides (`LIVE_PROBE_RUNS`). Nothing starts the painter between the two:
  a sound played meanwhile is painted on the main thread until they
  decide, and the window still times it. In Firefox at the Air's Retina scale (×2) on an M3
  Max one timing measured 6 to 12 ms (26 once, on a boot still busy),
  against 7 ms a frame for the real well (458 × 499 then, at a 1440 × 900
  window); in Chromium on the reference profile, 0.1 to 1 ms.
  - Over budget, the probe starts the painter then, and every face's layer
    is born a `bitmaprenderer` canvas that shows its pictures (a layer
    already made, blank, is made again; one with a trail still on it is
    handed over as below): no frame's glow is blurred on the main thread.
    The painter paints each frame with the same calls on an
    `OffscreenCanvas` of its own and answers with a picture of each layer,
    which the layer shows as it is (`transferFromImageBitmap`): a frame
    shows one round trip after it is read, the frame after where the
    painter takes a few ms, two or three frames after where it takes 30 ms.
    One frame is in the worker at a time: the loop reads, eases and fades a
    frame only once the last is answered, so the trail is the same at
    whatever rate the worker paints.
  - Inside it, the loop paints every face's frame on the main thread at the
    frame's end, timed, and a frame shows in the frame that read it, while
    that paint measures inside the budget as the faces are played: the
    median of the last ten frames that drew an outline
    (`LIVE_PAINT_WINDOW`, a sixth of a second; a frame of the fade alone is
    not counted). In Chromium on a GPU, drawing the recorded calls costs
    the main thread next to nothing (0.2 ms after the script with the
    glow, 0.1 ms without, on an M3 Max's Metal). Drawn in software instead
    (SwiftShader, Chromium's software GL: a VM, a blocklisted GPU,
    Playwright's headless Chromium here and on CI), it blocks the main
    thread about 4.5 ms a frame after the script (a page of one such layer
    at ×2), and neither the probe nor the window, which time the calls,
    sees it (#569).
  - Once the window's median is over (a larger face, a machine that
    slows), the loop starts the painter and paints on until the painter
    answers that it is up, then hands it each layer as that frame left it,
    as a picture (`createImageBitmap`), which it draws as it is on its own
    canvas; the page's layer shows until the painter answers with its own
    picture of it, and no frame is read meanwhile, so the trail goes on
    where it was, no frame of it lost or painted twice. From then on the
    painter paints, as above.

  The move is one way, for the session: the faces never flip between the
  two, and a paint that measured over once is not trusted under again. On
  an M3 Max at the Air's Retina scale, on the reference profile, a key held
  at PERFORM: before the probe, Firefox painted the first eleven frames of
  the first sound on the main thread, 7 ms each (median; 9 at most), before
  the window handed the faces over; with it, the painter is up before the
  key and none is (`tests/web/live_faces.spec.js`'s annotation
  `beforePainter`). Painted on the main thread in Firefox, the loop cost 7
  ms a frame (median) and 40% of the main thread; with the painter it takes
  under 1 ms a frame (Firefox's clock here counts whole ms) and 1.1% of
  the main thread over three seconds of the sound, the painter 7 ms a frame,
  and a frame shows one frame after it is read. Chromium (its page
  throttled ×4.5) paints them on the main thread, its script 0.5 ms a frame
  (median, the loop's whole frame) and 3% of the main thread, each frame
  shown in the frame that read it; with the painter that was 0.3 ms and 3%,
  each frame a frame later. Those are the script's times: SwiftShader's
  drawing after the script, above, is in neither, and the page kept 56 to
  59 frames a second there, against 60 with the painter. In Firefox on
  Linux in Playwright's image the painter took 31 ms a frame, about 28
  frames a second while the page kept 60 (`tests/web/live_faces.spec.js`,
  #512). The painter's layers, from the hand-over on or from the first
  frame, are the same pixels as the main thread's, frame by frame (the same
  spec, in both browsers, and `apps/web/tests/live-face.test.mjs`, call by
  call). A canvas handed to the worker (`transferControlToOffscreen`) was
  tried first: in Firefox without a window (the specs' and CI's) the phrase
  that TASTE's map was lit by fell silent for seconds in most runs while the
  worker painted it, and the pictures do not. With no worker, no
  `bitmaprenderer` canvas, a layer whose picture cannot be taken, or a
  painter that fails, the faces are painted on the main thread, by the same
  calls, for the rest of the session.
- **TASTE's map** draws each sound as its face (`host.drawFace`, main's
  `drawMapFace`), sized by the model's doubt, from a small canvas drawn once
  per bank and size; a dot until the face lands, and the map is redrawn as
  faces do.

## A control's figure and the lesson on filters

Explain anything (Plan-005 task 10, `apps/web/explain.js`): a control's
figure is what the engine measured on the sound in hand, never a recipe
([reference](../../www/reference/src/search/explain.md)).

- **`explain`** (`soon`; `{token, tree, made, turned, k}`): PERFORM's
  `explainOf(i)` gives the performed tree and two sets of knob overrides,
  the control at its center (`made`) and turned (`turned`, absent when
  nothing turns it). The worker holds the floor and renders each with
  `explain_render` (featurize, then `auracle_features::explain::portrait`,
  and `along`, the render's place on palette control `k`), breathing
  between the two, and answers `explain` with `{token, tree, k, made,
  turned}` or `{…, error}`. A render that does not vet answers `{error}` in
  its place. The page keys replies by the control, the tree, both override
  sets and the wiring's words, keeps one request out at a time (a key
  asked for meanwhile is not queued; the answer asks for its control's
  current key when the reply lands, unless the control is still turning),
  and leaves a turn in progress to its 300 ms follow timer, so a drag never stacks renders in `soon`: walks
  yield to `soon`, and a pile of figures there would hold a generation up.
- **`explain_lesson`** (`soon`; `{token, tree, overrides, cutoff}`): one
  `lesson_filter` render, the performed state with the grammar's lowpass at
  `cutoff` on its output (none: the sound as it is; no room for one more
  module: after the voice, `placement: "after"`), answered with `{token,
  tree, cutoff, data, buffer, sampleRate}` (`buffer` transferred, empty when
  `data.error`). The page keeps one out at a time and sends the latest
  cutoff when it lands; after a failed plain render, or a tree it cannot
  read, it asks nothing more.

- **`explain_cancel`** (`{kind}`, answered on arrival, never queued): an
  answer or the lesson put away. Every `explain` or `explain_lesson` request
  of that kind still waiting is taken out of its lane and answered with
  `error: "cancelled"` (the page keeps nothing for it), so none stands in
  `soon` ahead of what the player asks next; one already rendering
  finishes. With nothing open the page sends neither request.

Neither touches the pool, the bench or the log. An open figure follows its
control (perform.js calls `host.controlTurned`, and the figure asks again
once the turn has rested for 300 ms) and closes when its view does, and when
booth mode's attract starts (`host.attractStarted`). A long
press on a control on a touch screen asks (`host.askHold`) instead of
sweeping; with a mouse it still sweeps.

## The breed job

EVOLVE POOL is ten walks (`refine_seeds`), each a pure function of the
generation's shared context and its own job
([ADR-007](../decisions/007-generations-breed-in-parallel.md)). `breedOpen`
calls `refine_jobs`, stringifies the context **once** (about 2 MB, mostly the
posterior's draws) and hands every job to the crew; each farm worker gets the
context once per generation (`walk_context`), and `farm_walk` keeps the
parsed context keyed by that exact text. Results that land early are held
until their turn and absorbed **in job order** with `refine_absorb`, one per
turn (`genStep`), so the pool is the serial path's whichever worker finished
first.

- **Children as they land.** Each absorbed job is posted as `refine_child`
  with the ranked rows, the lineage, `refine_retiring`, the engine's reason
  when it bred nothing (`last_refine_reason`) and the job's seed; the bank
  shows the child at once in a "new · generation N" group at the top of the
  pool, without re-sorting the ranked rows, with its seed and what changed
  from the lineage, and EVOLVE POOL says what the walk came back as. Where
  the seed's row is in view, the child buds from it into its row, and a
  child the engine refused (`not_admitted`) buds beside it and fades
  (`budFrom`, `fadeBeside`). A bud flies between two rows' places as they
  were when it left, so when the bank is drawn again (the next child of a
  burst) every bud in flight lands at once (`landFlights`). Nothing is
  retired until the finish; then the
  bank lists what was replaced by name (the engine drops the trees).
- **Progress.** `refine_progress` carries the jobs absorbed, the total, an
  estimate (`eta`, ms) from this session's own walk times, and the
  generation's `seeds`.
- **Judged at the start.** Admission and the finish's retirements rank
  under the posterior the generation opened with (`judge` in `engine.rs`),
  not the one picks made meanwhile have reweighted, so which children are
  kept does not depend on when those picks landed.
- **Stop** (`refine_stop`, answered on arrival) calls `refine_finish`: the
  generation ends with the children absorbed so far, the lowest members
  not kept (saved, or kept as new and not yet in a pick) are retired (a child bred early can be among them), and
  walks still running are dropped (the crew is terminated at once if nothing
  else is walking, which gives the cores back: `farm_done` with `now`).
- **Fallback.** With no crew (width 0, a spawn that failed, every worker
  lost) or for a walk a worker could not run (`farm_walk` answered `""`, or a
  five-minute watchdog), the job is walked in the engine worker with
  `refine_seed`, which runs the engine's own copy of the same job: the same
  child. Each such walk is a `soon` piece (`breed_step`), and a deal waits for
  the walk in progress, which the cards say.

⚡ evolve from this is one walk over the same path: `refine_from_job`, a farm
walk (at the front of the queue), `refine_from_absorb`. Its request carries
PATCH's locks as a list of addresses, as PERFORM's walks do. The job is drawn
**before** the worker waits for a crew, so nothing dispatched during a cold
crew's handshake can draw from the `refine` stream first (ADR-001). From the
draw until absorb or stop the engine exempts the seed from eviction. Stop
(`refine_from_stop`) answers at once, drops the job (`refine_from_cancel`) and
drops the walk's result. With no crew, or a walk no worker could run, the
engine walks the job it already drew (`refine_from_walk`): the same child, not
stoppable, and main is told so (`evolve_started` with `stoppable: false`)
before the walk starts. A generation also brings a pool restored over size
back to size before it opens (`poolTrim`), posting `pool_trimmed` so main
drops and names the rows.

Breed toward it (a sound of your own, Plan-005 task 11) is a generation over
the same path: `refine` with `toward: true` makes `breedOpen` call
`refine_toward_jobs` instead of `refine_jobs`. Its context carries the target
(`toward`), so `farm_walk` and the engine's fallback walk the same tilted
target, and its parents are the pool members nearest the sound. It queues,
absorbs and stops as EVOLVE POOL does. When it opens nothing, `refined` says
why in `reason` (`Engine::own_breed_blocked`): `untaught` (no fitted taste,
also set as the flag EVOLVE POOL's refusal carries), `no_sound`, or
`stale_sound` (a sound saved under coordinates φ no longer has).

The sound itself arrives as `own_sound_set`: the page's decoded file, mixed to
mono, as a `Float32Array` with its `sampleRate` and the file's `name`.
`own_sound_set`, `own_sound` and `own_sound_clear` all reply `own_sound`, and
all three are `soon` requests in one lane, so they are answered in the order
they were asked: a clear never overtakes the set before it
(`apps/web/tests/worker-lanes.test.mjs`). `soon`, because the analysis is one
uninterruptible call. For 30 s of sound it takes 0.16 s at 44.1 kHz, 0.31 s
at 48, 0.52 s at 96 and 0.94 s at 192 (`examples/own_cost.mjs`, wasm under
node), and gestures queued first go first.

What the page sends, and what each reply asks of it:

- **Mono, at most 120 s, at most 48 kHz.** The engine measures at most the
  first 30 s of sound and refuses more than 120 s (`too_long`: the page cuts
  the file and sends it again). wasm-bindgen copies the samples into linear
  memory, which never shrinks: two minutes at 48 kHz grow it by about 42 MB,
  at 192 kHz by 108 MB. So the page downsamples anything above 48 kHz, which
  also bounds the analysis near a third of a second.
- **`too_short`** is under half a second of sound once trimmed: a one-shot
  that short does not measure the coordinates a file is placed by
  (`FILE_MIN_SECONDS`). The card says so; there is nothing to retry.
- **`ok: false`** for any reason leaves the sound brought before in place.
  The card asks `own_sound` to redraw what is kept.

The first own-sound request starts a fetch of `perform-wirings.json` and does
not wait for it: until it lands only pool members are named as nearest, and
when it lands it goes to `own_presets_set` and the sound in hand, if any, is
posted again (`own_sound` with `presets: true`), re-ranked. The UI does not
send any of these yet.

## The farm on demand

The engine worker asks main for a crew (`farm_want`); main spawns the workers
from the `WebAssembly.Module` it keeps (`sharedModule`: `index.html` asks for
it and compiles it as the page opens, and with no farm the engine worker takes
it too; an instantiation per worker after that, not a compile) and answers
with their ports (`farm_ports`), or with none, and the worker then walks the
jobs itself. Width is `walkWidth()` in
`main.js`: boot's rule (leave the UI and audio threads a core each, at most
6, at most 2 on a small-memory device), but at least one worker where there
are two cores, because one worker already takes the walk off the engine
worker. `?farm=N` sets both widths; `?farm=0` is the serial path. The crew is
reaped after 60 s with nothing to walk (`farm_done` with its crew id), so
N × ~15 MB is not kept resident. A reaped worker (boot's crew too) closes once
its writes to the render store have committed and tells main, which then
terminates it, or after 5 s if it never says so: terminated at once, a worker
lost the row of the render it had just posted (#360). It reads `bye` only
once the job it is running ends, so boot's crew finishes the render it has
in hand (one past the fill's stop point, about 2 s on the reference
machine) and stores it before it closes. A crew a stop leaves walking for
nobody is the exception: a walk writes no rows, so the engine worker marks
that `farm_done` `now` and main terminates the crew at once, which gives the
cores back without waiting for the walks.

### The render cache's store

Each farm worker opens the render cache's store (`auracle-renders`,
`render-store.js`) when it is handed the phrase, reads a row before it
renders a job that wants no audio, and writes the row of every render it
makes, one made with its audio too (a row is φ either way; a job that wants
audio still renders, since a row has no samples). **The engine worker
opens the store first, once, before any crew is handed the phrase**
(`renderStoreReady`, started at `init` whatever the width; boot's crew waits
for it in `farmBoot`, a walk crew in `crewUp`, before main is asked to spawn
it): it creates the store on a first visit, clears it when its stamp is
another build's namespace or it holds more than its cap, stamps it with this
build's, and closes it. So every crew's opens find it stamped and only read.
When each worker of a crew created and stamped it itself, their writes queued
behind one another's first renders, and on a first visit at width 6 the veil
waited about 1.5 s for them (#200). Where the engine worker cannot open it,
the farm workers create and stamp it as they did before, at that cost. **A
crew waits for the stamp `RENDER_STAMP_MS` (2 s) at most.** On a first visit
the stamp was done 42 to 53 ms after `init`, most of that importing
`render-store.js`. The bound is for an open that never answers, as one does
queued behind a deletion of the store that another tab's connections hold
pending: without it the veil would stay up for good. Past it the crew is
handed the phrase and opens the store itself, as it did before #200, and an
open that answers later still stamps the store if it needs it and is closed.
`tests/render-store.test.mjs` runs the two workers' code as written, in that
order, over a stand-in IndexedDB.

**A restore the engine worker runs itself reads and writes the same rows**
(`bankPass`, `bankHere`): with no farm worker ready, it opens the store once
the stamp is done (`renderStoreReady`, `RENDER_STAMP_MS` at most), reads
every bank entry's row (`farm_key`, the farm's key) in one transaction,
waiting for the open and the read `RENDER_STAMP_MS` at most again, and then
folds each entry in from its row (`bank_absorb`, which checks the row's
content address against the entry), or renders it with the farm's own
`farm_render` and writes the row back. Rows that come after that wait are
still read for the entries measured after they come; a store that opens
after it is closed unread. A row the engine refuses, or a render that did
not vet, goes to `bank_render`, which drops an entry that no longer vets as
`import_state` does. Its tally goes to the app's log as a farm wave's does
(`render_cache`, with `here: true`). Before #285 that restore was one call
that read nothing, so a returning visit with no farm rendered every sound
again. Measured in Chromium on the 16-core M3 Max, busy with other work
(load average 115 to 170), with the engine slowed fourfold
(`tests/web/restore.spec.js`): 40 sounds from the store, 0.5 s from boot to
the veil lifting; with none in the store, 47 s, the line and the bar moving
with each sound.

**Only those two write rows**: a farm worker's render (a fill's draw, a
restore's entry, a guess's candidate) and a render of the engine worker's own
restore. What the engine worker measures anywhere else stays in its memo: a
fill with no farm (`fill_step`), a walk's child (a generation's, ⚡'s), a
kept edit, an opened patch file, a preset taken in. So the next restore
renders those, and writes their rows then. With the farm, the restore's
first `FARM_AUDIO_AHEAD` entries are rendered with their audio whatever is
stored. `tests/worker/restore.test.mjs` holds the order (each
sound's progress posted as it lands, a request answered between two sounds,
the bank `import_state`'s), the rows kept on a first visit and read on the
next, and a farm worker that reports ready late taking the rest.

## The bench lane

Every edit to the patch on the bench (knobs, bypass, unplug, insert, ⌘Z) goes
through one ordered lane in `main.js`:

- edits to one control coalesce, and distinct edits are sent in order;
- the rack draws the player's unconfirmed values over any reply, so a drag
  starts from the value last set, never a stale reply;
- a value-only redraw repaints knobs in place, and no knob is rebuilt under a
  held pointer (`knobDragging`);
- an undo retires the toast of what it undid;
- KEEP AS NEW (`commitOnSettle`) and the bench's ▶ (`playOnSettle`) pressed while
  anything is in the lane wait for it to settle; ▶ also waits for a patch
  still opening (`benchSettled`). The bench's phrase buffer is replaced only
  by an edit's reply, so until then it is the sound from before the edit. A
  waiting ▶ is lit `.pending` at once, and is taken back by a second press,
  any stop or other ▶ (`stopAudition`, `awaitRender`, `latestPlayWins`), an open or a failed one, and leaving the view it was
  pressed in. In every view, Space is the bench's ▶ whenever a patch is on
  the bench (`toggleAudition`): PERFORM and EVOLVE play the edited patch and
  wait for an edit in flight as PATCH does, and with ▶ disabled Space says
  why rather than playing the bank's render of the patch from before any
  edit. The header's ▶ before the sound in hand (`#inhand-play`) is that
  same press, and wears the rack's waiting ring at every level; outside PATCH,
  where the rack's ▶ is out of sight, the sound in hand also says Space waits
  (`paintLiveLabel`: "▶ waiting for the edit…" in `#live-wait`, a polite live
  region in the name's place, outside its ellipsis) within the same frame as
  the press. A bench phrase is played under the key `"inhand"`, so both ▶s
  light while it sounds (`data-hear`).
- A preset's ▶ (`previewPreset`) is the other claim on the next phrase: it
  waits for its sound to be loaded and rendered (`warmPreview`) and plays
  only if nothing was pressed since. The latest ▶ wins: every press of
  another ▶ or Space takes it back (`latestPlayWins` on the bench's presses
  and `toggleAudition`, `awaitRender` on a rendered patch's), as do the same
  ▶ pressed again and closing the card; a background job (`settlePlay`, a
  failed edit) never does.
- Space is the transport even with a drawn control focused (a rack knob, a
  PERFORM control, the XY pad): only a native button, or a control whose own
  handler used the key (`defaultPrevented`), keeps it. A rack setting's chip
  is a button: reached with the keyboard it cycles on Space or Enter (⇧
  back), and a pointer click leaves no focus on it (the document's click
  handler blurs it as it does a native button), so Space after a click plays.
- A selector the voices cannot take as a parameter (`wave`, `fkind`, `dmode`,
  `rmode`; `LIVE_INDEX_SITES` are live) reaches them with the bench reply,
  after its render, not early as a structural edit does: only the render
  measures the makeup the new tree plays at. Sent early, it could carry only
  the previous tree's, which put a held note up to 27 dB hot or 29 dB quiet
  over the presets' 355 selector changes, and no estimate cheaper than the
  render came within 3 dB often enough
  (`crates/auracle-wasm/examples/selector_makeup.rs`).
- A whole-tree edit (`edit_set_tree`) reaches the voices early at a makeup
  that is known: the page's (`makeup`: a Take sends the offer's, measured as
  it grew), or the engine's memo of that exact tree (`edit_known_makeup`: an
  undo or a redo lands on a tree measured when it was made). An undo or a
  redo with neither (`restore`) waits for its render; any other rewrite
  still goes early at the previous tree's makeup, which the reply corrects.

### An edit not kept yet

The engine saves the pool, the log and the history, never the bench, so an
edit that has not been kept is the page's to save (#693). It has a key of its
own beside the record, `state-edit`: the sound's id and its own tree
(`ownTreeJson`), the edited tree (each the engine's own text from a bench
reply, never serialized again), its
makeup if it passed its vet, *taken offer* if that is what it is, its locks and
its empty sockets; or null. What counts as an edit and what can be read back
are `unkept.js`'s, pure. A bench whose tree is the sound's own again, as opened
or as last kept (`ownTreeJson`), holds none. The undo history is not saved.

- **When it is written.** Every bench reply asks whether the edit saved is
  still the bench's (`editMoved`), and a difference, none included, is written
  there and then (`writeEdit`), with the full save left to its 2.5 s debounce
  (one already due is not put off: steady editing would hold back everyone's).
  Not as the page goes: a write made in `pagehide` or `visibilitychange` during
  a reload or a close does not land in WebKit, and in Chromium it did not until
  `idbPut` committed its transaction itself. A knob is sent when it is
  let go, so that is once a gesture and never per frame of a drag. As the page
  goes (`saveOnLeave`) what changed with no reply, a lock, is written too; in
  WebKit that lands only on the way to the background.
- **Why a key of its own.** A write copies its value on the main thread, and
  the record grows with what has been taught: rewriting it took 1.5 ms on a new
  session with a full pool, 2.5 ms after 30 picks, and 9.5 ms with TASTE's
  history filled to its 200 moments (medians, Chromium slowed 6 times). The
  edit alone took 0.1 ms on the first two, and under 2 ms at worst. A CAPTURE's
  take is in the tree, so in both trees: with one of 4 s it is 3.4 ms, 5.3 ms
  at worst.
- **With its session.** The edit is of a sound in the record beside it, so
  whatever writes or deletes `state` does the same to `state-edit` in the same
  transaction (`idbPut`'s `edit`, `idbDel`). A keep ends the edit only there:
  from the engine's `committed` until a session that has the new sound is on
  disk (`keptUnsaved`), nothing else writes the key, neither the page as it
  goes nor a save that was already on its way. A page gone before that comes
  back with the edit, to keep again.
- **What is not saved.** An edit still at the engine as the page closes. One
  made on a first visit before anything has been saved (`editSaved` is
  undefined). And one of a sound that joined the pool since the last save (a
  preset opened a few seconds ago): the session beside it has no such sound
  yet.
- **The way back.** On the first `taste_views` the start opens the edit's sound
  in place of the pool's first (`firstSound`), if the session came back and
  still has it. When that open lands, the edit is posted as a redo
  (`layEditBack`): one undo step, its locks and sockets on it, and the voices
  take it at the saved makeup. Until then a save made meanwhile holds it still.
- **The same sound, not the same id.** Two tabs on one session give the next id
  to two sounds, and a session saved before a sound joined gives its id away
  again. So the open carries the sound's own tree, and the worker answers
  whether that is the sound it opened (`sameSound`); where it is not, the edit
  is not laid. The engine compares what is in the trees (`bank_twin_of`), not
  their text. The text reads back the same after a save and a start (dealt
  sounds, every preset, kept edits and bred sounds, measured), but the same
  preset opened in two tabs has other node numbers in each, and a build that
  gives a module a new field writes it. An edit saved with no own tree is laid
  back by its id.
- **An explicit open wins.** One made before the first views, or while the
  edit's sound is still opening (told by `benchPendingTick`), leaves the edit
  behind: posted then, it would land on the other sound.
- **What it can cost.** An edit whose sound has left the pool, or whose id is
  another sound's now, is dropped, and a toast says so (`editSoundGone`). One
  the engine refuses, or traps on as it takes it, is dropped at once
  (`editBackRefused`). A crash in other work with the edit on the bench, or on
  its way there, may not be its doing: `engineCrashed` saves it with the crash
  counted, before saving goes off. Brought back, it is saved without the count,
  so a visit that does not crash ends it; there in two crashes running, it is
  not brought back again, and a toast says so.

### An open reaches the voices early

An open reaches the voices in the click's own task (#306). Opening is a
render (the bench's buffer) on the engine's one thread, behind whatever is
running there (seconds behind a measurement or a refit on the reference
machine), but the voices need only the tree and its makeup, and `main.js`
holds both before the click: a pool member's arrive beside the ranked rows
that first list it (`trees` on the views, `refine_child`, `ranked` and
`pinned`: the worker's `newTrees`, with the member's `first` for PERFORM;
main's `poolTrees`, which forgets an id the rows no longer list), and every
preset's ship with the app (`perform-wirings.json` carries each one's tree,
`makeup` and `rack` description beside its wiring, under the file's one
fingerprint). So `openOnBench` (a bank row, a duel card, a map dot, a step)
and a preset's row (`voicePresetEarly`) and TEACH IT's first pick hand the
patch to the voices, and PERFORM, which wires it from its cache or the
shipped file in the same task (`voiceEarly`, marked `auracle:voiced`). The
worker still posts the tree first (`bench_opening`, from a clicked preset's
insert and from `edit_begin`): it voices an open main held nothing for (a
sound restored before the first rows), and otherwise confirms one. A preset
opened before is also remembered (`auracle-voiced-presets` in localStorage,
keyed by the build), for a page whose shipped file did not load. TASTE rings
the sound in hand green from the click (its host's `subjectId` is the sound
the voices took). Until the bench
reply lands, `earlyOpen` holds that state: the old rack's knobs do not write
into the voices (`voicesAheadOfRack`), edits still landing on the old rack do
not take the voices back, a subject reply for an earlier open leaves them
alone, and PERFORM refuses a Keep, Take or Back, saying why, until the bench
lands (`host.openLanding`; a tree committed then would land on the rack being
replaced). An early open unmutes the voices (it is a vetted pool member). The
reply is matched by sound (`treeSound`, uids aside), vets the patch and mutes
it if it fails; an open that does not land (a failed insert, a patch gone
from the bank, the player moved on) puts the voices back (`unvoiceEarly`),
muted if the bench's last vet failed.

## PERFORM on the main thread

`perform.js` asks the worker to measure the patch (`perform_wire`), caches
wirings by tree text (`wireKey`), keeps the old wiring working while a new one
is measured (which nothing on the screen says: the level's `data-checking`), and compares trees by text to tell a new
structure from new knob values. That comparison is why trees must serialize in
one key order ([ADR-002](../decisions/002-trees-serialize-in-declaration-order.md)).
A kept wiring is stamped with the standardizer the session's φ lives under
(the status's `std_rev`, which a fit over new sounds moves and a pick does
not) and the render namespace the worker reports in its `ready`
(`cache_namespace`: the stimulus, `RENDER_EPOCH` and the quiver version),
because it holds φ; a stamp that no longer matches (a refit that moved the
scale, or a new build whose DSP or featurizer measures differently) is played
at once and re-measured. It used to be stamped with the observation count, so
every pick made every kept wiring stale (#290).

A sound nobody has measured plays at once too (#290). With a tree on its way
to the voices (`bench_opening`, `tree_json`, and each pool member's entry in
the ranked rows' `trees`, stamped with the controls it was predicted for) the
worker sends `first`, the
engine's `perform_first`: the tree's shape (`shape_of`, its trace without the
continuous choices), its live knobs, and a wiring predicted from the knob
table (`predict::KnobTable`, the `knobs` of `perform-wirings.json`, which the
worker hands the engine at init with `perform_table_set`) for the controls
the last `perform_wire` named. Main hands it to PERFORM (`firstKnown`), and
`wire` plays, in order: the wiring kept for this tree, one kept for another
set of it (`borrowWiring`), one kept for a relative of the same shape
(`relativeOf`: a child bred by knobs alone, a preset or a sound edited
without changing its structure), centred on this tree's knob values, and the
predicted one. The predicted one holds only the controls the table's gate
passes (`KnobTable::passes`: how often the prediction turned the control the
named way on held-out pool sounds, its Wilson lower bound at `PREDICT_GATE`)
and that it can reach; the rest are left out, and wait for the measurement,
dim. A borrowed wiring is not gated: it was measured. A
borrowed or predicted wiring is a guess (`state.guess`): its controls turn,
their travel wears the not-measured look (thin and dim, never the dashed
amber of a search control: ADR-012's dashed amber for a guess is, in PERFORM,
already a search control's *can't*, so #297's D2 is applied there with the
not-measured look), their tooltip and `aria-description` say *not measured
yet*, `.pf-said` says *listening…* (naming the controls still waiting)
with no count of the controls that reach the sound until the measurement
lands, and the measurement is asked for in `soon`. A borrowed wiring lends
only how the relative's controls turn its knobs (`relativeOf`): a control
that could not reach the relative is left out, both halves are open, and
where the sound sits is the engine's prediction of it or nothing. The tree a
graft committed is not played on a guess (`grafting()`): the graft is judged
on that tree's measurement whenever it lands, bound to the tree's shape and
never to a time (`graftIntent`, #366); any other tree arriving, or the bench
refusing the commit (`commitTree` returning false, `edit_rejected` through
`commitRefused`), drops it. A Take carries a guess over as a guess. The
measurement lands through `applyRechecked`'s rebase whatever knobs each
control turns, so nothing you hear moves and a turned control keeps its
place (unless the measurement closed the half it is on, where it stops at
the centre).

A control names the knobs it turns (the line above the dials while it is
held, its tooltip, the hood) as
PATCH's rack names them, from the moment its sound opens (#532). Beside
`first` the same three carry `names`, each knob of the tree's rack
description as `[addr, module, label]` (`describe_of` for a pool member,
`edit_describe` for the bench's tree), for any panel; main hands them to
PERFORM with the tree (`namesKnown`). A preset voiced from memory at the
click, before its `bench_opening`, is named from the rack shipped with its
wiring (the file's `rack`). Else the bench's rack, once it holds the sound:
main's `knobInfo` does not read it while the voices play a sound on its way
to it (`voicesAheadOfRack`), when it is still the last sound's, and
`rackChanged` repaints the controls in the frame after it lands. Else the
knob's label alone (words.js `knobLabel`, the rack's labels by site, held
to describe.rs by its unit test). They used to read the last sound's rack
in that gap, and printed a knob's site where it had none ("cut · cut +1").
Under a dial stands its name alone, in one row's gap from the next. What this
sound lets a control do is its look: a ring solid both ways, solid on one side
and dotted on the other, dashed and amber, or dim while it is not measured.
Its tooltip says the same in words, with its two ends (`paintKnob`), and so
does its description where an `aria-description` stands in for the tooltip
(`describeKnob`). A control is `waiting` only while the engine makes a
measurement of this sound that wires it (`listensTo`): the worker says when
one starts and when it gives way (`perform_measuring`), since only it knows
whose turn it is. The knobs' names are the rack's and as
long as they like, so they have one line above all the dials (`.pf-moves`,
`sayLine` in `deck.js`), written only while a dial is held (a pointer down,
or a dial being turned by its arrow keys, MIDI or its own sweep) and with its
room always kept. Of two held at once it is about the last one taken
(`took`), however the other turns; of Wander it says its zone and what it is doing there
(`wanderState`), which a finger has no tooltip to read. `knobLine` gives it as
many whole names as fit the width a `ResizeObserver` last read, then how many more; it is `aria-hidden`, since the
dial's `title`, its description for a screen reader, names them all. Where a rack has
two modules of one title, each is numbered, left to right as the rack lays
them out (words.js `placeTitle`: LFO 1 rate, LFO 2 rate; #526), in every
source above: the worker numbers the `names` it sends (`rackKnobNames`,
imported at `init` beside the engine), PERFORM reads a preset's shipped rack
through the same function, and main's `knobInfo` numbers the bench's. So a
module has one number above the dials, in its control's tooltip, a toast, HOW
IT WORKS, the hood, an offer's changes (`describeDiff`, from the bench's
rack of the sound in hand) and PATCH's knobs (their names for a screen
reader, a step's tooltip, the refusal of an edit to a knob the patch no
longer has), from the click on; a plate's silkscreen is its title alone.
The names are not all as long: the line above the dials gives a knob's label alone unless
two of its control's knobs share it (`knobNames`), where the tooltip, HOW IT
WORKS and the hood always give its module too (*rate*, *lfo rate*).
Until then the hood alone numbered them, and a tooltip said *raises lfo
rate* for either. The lineage's line for what a generation changed has no
rack of the sounds it describes, and still names a knob by its site
(`SITE_NAMES`: *lfo rate*).

No wiring lands under the hand (#304). A first measurement, a background
re-check, a guess's measurement and a Take's all wait while a control or the
XY pad is held, however still, and for 1.5 s after the last touch or release
of one (`handsBusy`, built on `hand.js`'s `heldOrTouched`, the app's rule
beside `createHand`, over `state.controlTouch`). Only a control's hand
counts: a control, the XY pad, a MIDI pot or a control's arrow keys
(`touchControl`), and a control sweeping by ear (`hearIt`: ↵ on it, a
mouse's long press, explain's HEAR IT; `k.sweep`), held for the whole sweep
and touched at its end (#481: a re-check landing mid-sweep folded the swept
offset into the centre, and the sweep then returned to its start on top of
it); a pad or a pad's key is not a hand on the controls, and neither is the
page's first moment. A sweep ends at once on whatever else moves its
control (`endSweep`): a hand (a press or an arrow key puts it back where it
began first, a pot or the XY pad sets it where they are), a re-centre (at
the centre), the panel rebuilt or another sound (back where it began). ↵
again starts it over, still ending where it first began, a held ↵'s repeats
do nothing, and a sweep is never logged as a turn. A wiring read from the cache for the
sound just opened or a control just placed (`wire`'s hit, `measurePanel`'s)
answers the player (ADR-025), so it waits only while a control is held
(`handHeld`), not for the 1.5 s after. What waits is kept in
`state.deferredWire`, dropped by a patch change or by a wiring applied
directly (`applyWired`, `applyRechecked`), and lands from the
quarter-second tick (`landDeferred`): a first measurement wires the controls
(`landFirst`), a cache hit is read again (`wire`), and the rest goes through
`applyRechecked`, which takes a re-check in place when it turns the same
knobs and re-centres through `applyWired` when it does not, or when it
replaces a wiring a Take carried over. Until then a control already playing
keeps its wiring and its place, and one with nothing to turn says its two
ends, with nothing being measured. What it waits for (`waitWords`) is said by
its tooltip, the XY pad's note and the line over the dials, of the one held while
one is: *after you let go* while a hand holds a control or
the XY pad (`handHolding`, not a sweep), *in a moment* when none does and
only a sweep or the 1.5 s after a touch is left. The quarter-second tick
draws the words again when a hand takes or lets go (`state.waitHeld`).

A `perform_wire` request may carry `controls`, indices into the engine's
palette of eighteen (`perform::PALETTE`), and the worker passes them to every
binding of the measurement (`perform_wire_plan`, `perform_wire_known`); without
them the engine wires the six. The page asks for the controls on the player's
panel (`state.panel`, at most eight, saved as `perf.panel` with the session):
nothing for the six, so their request, key and shipped file are what they
were, and otherwise the panel's set in palette order (`setOf`), so the answer
depends on the set and not on the order the panel shows it in. Each wiring in
the reply carries its palette `index`, and the page lays it on the panel by
that index (`alignWiring`) and names a control back by it (an aimed offer's
`control`, a graft's `k`, `indexAt`), never by its position. `wireKey` holds
the set as well as the patch (`#controls=` and the set, empty for the six),
and for a sound with an AUDIO IN the clips of the inputs it reads, on the
patch's part before the set (`wireKeyOf`: `patch|clip:<clips>#controls=<set>`;
`host.clipTag(json)`, clips.js `clipKey`: the one clip's id when every input
the sound reads hears it, as the engine's render key names it, and otherwise
each input with its clip's id, `0:<id>+1:<id>`), so a clip of an input the
sound does not read leaves its wiring where it was. A
placed control is measured lazily, on the sound in hand and only in sight
(`measurePanel`), borrowing what other sets of that patch measured
(`borrowWiring`) meanwhile; a measurement of a set the panel has since left is
cached and not played. Changing the panel rebuilds the deck (`setPanel`), never
under a held pointer (`panelLater`).

The cache persists across reloads (`auracle-perform-wirings` in
localStorage). It is written 1.5 s after a measurement lands, and at once when
the page is hidden or left (`flushWirings` on `pagehide` and
`visibilitychange`), as the session is (`saveOnLeave`): leaving cancels the
timer, and a reload, a closed tab or a booth's visitor reset in those 1.5 s
used to throw a measurement away, so the patch was measured again after the
reload. The presets `main.js` remembers for opening early
(`auracle-voiced-presets`, above) are written the same way (`flushVoiced`).
Hiding a tab with nothing waiting writes nothing. A write replaces the stored
copy with the tab's own, so with two tabs open the last one to write wins.

Every preset's wiring ships with the app in `apps/web/perform-wirings.json`,
measured natively through the same `WasmEngine` surface the worker uses
(`make perform-wirings`, the `preset_wirings` example) and keyed at load by the
same `wireKey`. The player's own cache is asked first, then the file. A first
measurement waits for the file at most `SHIPPED_WAIT_MS` (3 s), so a stalled
fetch cannot hold a patch on *listening…*; a file that lands later still
serves the presets opened after it. A shipped
wiring is always re-measured in the background (it was taken under the
standardizer of the shipped seed's pool, not the session's, whose seed is its
own; the shipped seed deals the same pool natively and in wasm, pinned by
`boot_agrees`, so the file is what a wasm engine booted from it would measure). A stale file wires controls to the wrong
knobs until that re-check lands, and the re-check then re-centres them, so
`make test` guards it two ways. `shipped_preset_wirings_are_current` compares
fingerprints of each preset and of the measurement's named inputs (phrase,
render namespace, feature names, controls, PERFORM's constants), rendering
nothing.
`shipped_preset_wirings_measure_the_same_today` covers what no fingerprint
sees (feature maths, loudness normalization, vetting, compiler and DSP, the
standard pool's fill, PERFORM's solver): it boots the standard engine and
re-measures a sample of the file natively, the standardizer, every eighth
preset's standardized φ and two presets' whole wiring, in about ten seconds on
four cores. A change that moves nothing in the sample can still pass. Any φ
change owes `make perform-wirings`.
While the warm start is open, `main.js` pre-warms its nine cards
(`perform.prewarm(tree, {fresh: true})`, trees from the file, no pool
inserts), one at a time in `later`, once the pool is full.

### The warm start's cards

*Teach it* inserts the nine cards the warm start dealt in one turn
(`warm_start`), the picks first, and the first pick goes to the voices and to
PERFORM the moment it is in (`warm_first`). An insert is a featurization of
the phrase and nothing else of weight: in wasm under Node on a loaded 16-core
M3 Max, `load_preset_heard` took what `farm_render` (a render with its φ)
took, 244 against 236 ms (the medians over the 62 presets), and pinning the
pick and reading its tree and makeup took 0.04 ms; natively the render is 95%
of a featurization, the rest its measurement. Left to *teach it*, that render
stood between the press and the pick's controls, and so did the call in
progress when the turn arrived (in every run traced, PERFORM's measurement of
the sound the app opened with held the floor: one of its renders, or a dealt
pair's sound between them): 1.2 s on a CI runner (#221).

So the engine measures the cards while the player chooses. Main sends them
in the order *teach it* inserts them (`warm_cards`: the picks in the order
they were made, then the rest as dealt) when they are dealt, again on every
pick, and with none once the card closes, and is never answered. The worker
takes it on arrival and measures one card per turn (`warm_card`, its own
work, `bg` in `now`: between the pieces of the measurement holding the floor,
which a `later` job would wait out, behind every gesture, and ahead of the
lane's other background renders, a dealt pair's sounds for a table behind the
card), with `memo_render` (φ into the memo, no audio, nothing inserted). A
card measured is not measured again while the card is open; `warm_start`
stops it. The card closing (*teach it* or SKIP, the empty order) forgets
which were measured: the warm start offered again may deal them again after
generations that pushed them out of the memo, and they are measured again (a
hit where they are still in it; `apps/web/tests/worker-lanes.test.mjs`). Its
inserts are memo hits, the same φ (a hit is bit-identical to a miss), so the
pool, the picks and the first fit are the ones *teach it* made without them
(`tests/worker/warm_start.test.mjs`). Nothing is left between *teach it* and
the first pick's controls: the press hands the voices and PERFORM the pick's
tree and makeup from the shipped file in its own task (#306), and its insert
(`warm_first`) only gives it an id. The first pick's sound is not in the
memo, so the bench's open renders it, once, after its controls are live.

`budgets.spec.js`'s warm start picks three cards and presses *teach it*
about half a second after the card is dealt. Before #306 its budget was the
insert's: on that Mac, the app before and after the memo run back to back at
a load average of 50 to 70 (`warm_first` − `warm_start`; the controls were
live 2 to 6 ms after it):

| | Runs | Its insert, median | Range |
| --- | --- | --- | --- |
| Before | 8 | 0.40 s | 0.23 to 0.71 s |
| After | 8 | 0.18 s | 0.06 to 0.35 s |

Traced over 8 more runs after, the first pick was a memo hit in each, and
*teach it* reached the worker when the call in progress ended.

**The layout** (#806) is the sound's drawing, free on the page, and what you
turn: `.pf-well` (the held face, B, the switch between the two, XY and How it
works: no frame and no ground of its own) and `.pf-right` (the line over the
dials, the deck, the [row of buttons](#performs-row-of-buttons)). The sound's
name is the header's. The view is a size container (`perform`), and there are
three layouts, each said once in style.css: one column under 1000 px wide; two
over that and on a phone on its side; and one row of dials there with the keys
up or under 660 px wide. Two numbers do the fitting: `--dial`, the dials' size,
and `--tall`, the faces' pictures, both from the room the container has once the
header and the keys have theirs. The drawing fills what is between `--head`, a
little room over it, and `--band`, the switch's under it, which is there whether
an offer is or not, or as much of its width as leaves an offer's room beside it.
So nothing is under it but the switch and the line, about 67 px to the dials,
and its foot is on the band's top at every size, with an offer's on the same
line. On a desk `--head` is as large as `--band`, which leaves the first steps'
pill clear of it; the buttons stand on the drawing's foot, and the level's edges
are the header's (`--edge`) at every size. The picture is larger than what is
drawn in it (its glow, main.js `wellBox`): the sum is over the rule, and
`perform_drawing.spec.js` measures the drawing's own pixels and what is under it.

**What it is doing with the sound** is worked out in one place (`renderStatus`)
and said twice. All of it goes to `.pf-said`, a visually hidden polite live
region that is the level's own child, so no part a small screen puts away takes
it along (#852). On screen each thing is said once: the dials' look, that they
wait to be measured or are there to ask for; and what no dial shows (a sound opening, a
measurement waiting for the hand, one run again, one that failed, why a walk
found nothing) on the line over them (`state.says`), which a dial in the hand
speaks over. How many controls reach the sound is `.pf-said`'s alone.

What PERFORM does now and then is
[in the header's …](#its-two-sheets). How it works is a part,
`how.js` (`createHow`): what an offer changed (a row each, words.js
`changeRows`), the controls' names, the words about one, the hood, and behind
*Show more* (`showMore`, closed each time How it works opens) what that control
listens to and the page's own. The hood's bars follow the voices in the next
frame (`paintHoodSoon`), and its rows stay where they are as another control's
words come up: every placed control's are there, all but one's unseen, so the
room is the longest's (`.pf-how-stack`). What an offer brings over them, or takes
away, the scroll moves by, with room at the pane's foot where it holds too
little to scroll (`scrollTo`). The pane ends where its words do, or fills the
well (`max-height`), over the switch's band while an offer has it. It stands in
the drawing's place, which is unseen meanwhile (`opacity: 0`, so a screen reader
still has the offer there). The first row, *On offer* or the controls' names, is
on a line with the × and stays at the top while the rest scrolls under it
(`.pf-how-head`, sticky, one for each half); names past its room scroll
sideways, the chosen one brought whole into it. A hood row's
value is out of the layout (`contain: size layout`) over the longest text its
knob can show, drawn unseen in the same cell (`data-room`, from main's
`knobRoom`, words.js `longestOf`): so a value changing length under a turning
control moves no bar and lays out no row but its own. The rows stand in two
columns from 400 px of hood and three from 720. The well has one
mode at a time (`setWellMode`: face, xy, how), opened by `openWell`, which puts
a phone's keys down where they leave it under `WELL_LEAST` (150 px), and left by Esc or the
one × (`.pf-leave`). `wellFrom` is what had the keyboard as it opened, and gets
it back (`giveBack`): … when a key opened it, nothing when a press did, so Space
plays. Arrange does the same (`palFrom`), and goes as a sheet comes up
(`onSheet`). Blend and Wander keep their
slots in `knobs` after the panel's controls (MIDI's and the keys'
`setControl`), wherever they are drawn: Blend is the switch under the faces
([below](#the-switch-between-your-sound-and-the-offer)), Wander the deck's
last dial; Freeze is a tap or Enter on Wander (`toggleHold`): two bars stand where its pointer was. Arrange can take
Wander off (`placeWander`, kept as `perf.wanderOff`): it is still then, and its
slot stays, of kind `off`, which draws and takes nothing. Touch (what velocity plays) is a row of the Arrange panel. The pad keys
(ADR-018) are a `keydown` listener in `perform.js`: only while PERFORM shows,
never while typing, under a modal dialog (`host.blocked`, main's `modalUp`,
the same rule as the level keys) or with ⌘, Ctrl or ⌥; ↵ only with nothing
focused (a focused named control takes its own Enter and stops it). The first
steps are added to the guide pill (`guide.js`, `host.guide`), which keeps what
was done as `auracle-guide` and migrates `auracle-perform-steps` into it. A
step may carry a `skip`: the turn's is `reachesNone` (every control on the
panel a search control), which leaves it out, its pip and the closing line's
count with it, while such a sound is in hand (#480). The closing line is said
once (`ended`), so the turn, back on a sound a control reaches and done after
the line, ticks off without a second.

A continuous knob turned in PATCH reaches the voices as a parameter, never as
a new tree, so PERFORM hears it separately: `sendEdit` calls
`perform.knobSet` (PERFORM's base and home take the value at once), and the
edit's reply calls `perform.followTree` (its tree text follows, so a first
measurement, Keep and offers start from the edited patch). PATCH draws an
amber "performed" pointer only where `perform.movedOn` names a reason: a
control or expression offset, a Wander or Back glide, a drift not yet kept,
or velocity: the offset the last struck held note's velocity wrote on a knob
at note-on (`noteStruck`, `velocityOffset`), dropped when the note is let go
or a write to that knob reaches every voice. Velocity is not a move from
home: Back and Keep ask `movedOn` without it.

### PERFORM's row of buttons

`row.js` (`createRow`, a part, ADR-030) makes it and owns what each button says;
what a press does is PERFORM's, handed to it. At the right is one button, a slot
(parts.js `createSlot`): *Offer*, *Growing…* or *Take it*, by whether an offer
is up or growing, `data-pad` `offer` for the first two and `take` for the third.
It is as wide whatever it says. It acts on release (`wireSlot`), on what it said
when the press began, and *Take it* only takes the offer it was said of. For
`HOLD_MS` after it changed it takes no press, unless Pass emptied it: an offer
that lands is never said to be the player's change, however fast it came (a
spare lands in the press's own task), so a double tap or a held Enter on *Offer*
takes nothing unheard (`apps/web/tests/row.test.mjs`). The keys N and ⇧↵, ⌘K and
the booth go to PERFORM's own functions, not through the slot.

Pass (`passOffer`, the pass N makes before it grows another) is there while an
offer is up. Back and Keep are there exactly when `movedFromHome()` (a `movedOn`
reason for any knob, or a structure other than home's), checked where
`renderHood` already runs each frame a knob moves. Each keeps its room while it
is away, so nothing moves, and hands the keyboard's focus to the main button.

The row is `position: sticky` at the foot of whatever scrolls: where PERFORM's
parts don't all fit, they go under it. ⇕ TALL on a phone held upright is the
height PERFORM leaves over the keys (`--pf-over` in style.css), and under 640 px
there is none (`NO_TALL` in main.js).

### The switch between your sound and the offer

`blend.js` (`createBlend`, a part, ADR-030) holds how much of the offer is
heard, 0 (*Yours*) to 1 (*Offer*), and nothing else holds a copy: `level()` is
that, or 1 while B is held. PERFORM hands it what a level does (`mix`, the
worklet's `b_mix`; `drawn`, each face's opacity, its share and never under 0.38)
and tells it what happened:

- `came()` as an offer lands: up, at Yours, which it says to the worklet, so no
  offer starts anywhere else. `gone()` as one is taken, passed or put away. With
  none up, `set` (MIDI's and the booth's) changes nothing.
- `turned()` as a control of your sound is turned: at the Offer end, where the
  turn is not heard, back to Yours. Short of the end it stays.
- `peek(on)` for the B key, over wherever the thumb is.
- each time the thumb moves by itself, `moved` tells MIDI, whose knob has to
  pick it up again (`controlMoved`).

*Heard* (ADR-012's rule for what counts as a pick) is `hearsOffer(level())`:
half or more. A move is a new target for the worklet's smoothed mix, so going
from end to end is about 10 ms of crossfade and no click, with a key held too;
and leaving an offer (a pass, another sound opened) clears B through the same
fade. `perform_switch.spec.js` reads the page's own output for both.

It stands under the two faces, in a band of its own (`--band`). Where the
stylesheet says so (`--switch` on the row: a phone on its side with its keys up,
or under 660 px wide), it stands in the row of buttons (`standSwitch`, a
`ResizeObserver` on the well), in room the stylesheet keeps whether an offer is up or not, so an offer
moves nothing.

## What a start asks for, and when

Everything on its way shares the link, and the deployed site's server sends
each file an equal share whatever priority it is asked with. The veil waits for
the engine, so a file the first screen can do without holds the veil up for as
long as its bytes take. `index.html`'s head and the top of `main.js` ask in
this order:

1. **The build stamp** (`pkg/build.json`), from a script ahead of the
   stylesheets, `parts.css` and `style.css`, which are asked for together.
   Every address below carries it, and no script after a stylesheet runs until
   that has come.
2. **Once the stylesheets are in, together:** `main.js`; every file it waits for
   before it does anything, and every file one of those waits for (after the
   import map, which a module asked for first turns off in some browsers); and
   the engine's binary, compiled as it comes (`__aurWasm`). `main.js` finds
   each there. The list is `files`, held to what the scripts import by
   `apps/web/tests/start-files.test.mjs`, which names a missing file and who
   imports it.
3. **As `main.js` runs:** the engine's worker; the voices (`live-audio.js`)
   and, through them, the engine's glue; and what PERFORM shows the first
   sound with, `perform.js` and the presets' wirings. The worker reads the
   wirings too, to predict a sound's controls. Held back until the engine was
   in, they came after the first sound on a fast phone and a slow link, and
   its controls more than 20 s after the veil, measured by the engine behind
   the fill.
4. **Once the engine's binary is in** (`engineIn`): `midi.js` and the presets'
   faces, while the engine fills the pool. `explain.js` and `booth.js` are
   asked for when they are built. The voices compile the binary for themselves,
   on the audio thread, from the same download's bytes (`__aurWasmBytes`: a
   copy of the reply, taken before the compiler reads it). They used to
   ask for it themselves. While it was on its way, Safari then downloaded it
   twice; and asked for after it, a browser that keeps no files had the app up
   and its keys silent until the second had come.

Measured for #741, a first visit over HTTP/2 with every file sent an equal
share, against `main` as it was. The change is the median of the paired runs,
with its 95% interval:

| | The engine ready | The veil lifts | First sound playable |
| --- | --- | --- | --- |
| Reference profile, 1.6 Mbit/s and 150 ms, 16 pairs | 12.17 → 11.48 s | 14.58 → 14.21 s; −0.51 (−0.62 to −0.38) | 14.64 → 14.31 s; −0.51 (−0.66 to −0.37) |
| Reference profile, 10 Mbit/s and 40 ms, 24 pairs | 2.45 → 2.16 s | 7.59 → 7.33 s; −0.30 (−0.79 to +0.21), so not shown to be sooner | 7.73 → 7.48 s; −0.28 (−0.76 to +0.31), the same |
| Safari 26 on a simulated iPhone 17, 1.6 Mbit/s and 150 ms, 3 pairs | not read | 18.7 → 12.9 s | not read; the voices are sent it within 0.05 s of the veil, before and after |

Asking for the modules early does little by itself: the link is full either
way, and the engine was ready 0.09 s sooner on the slow one (5 rounds). What
goes ahead of the engine's binary is what counts. The cost of the order is that
`main.js`, which now shares the link with the rest, runs 3.2 s later on the
slow link and starts the worker 1.3 s later; the worker then has its binary at
once.

An early ask is a head start and nothing more. A module lost there is asked for
again by `main.js`'s import, and only that import tells the guard below. The
engine lost there leaves no module to share (`sharedModule`), and each worker
asks for it itself.

**The code goes out without its comments** (#763). The repo's files are what
every test, film and `make serve` runs, but the site's copy of the scripts, the
stylesheets and the engine's glue has its comments taken out
(`www/leanplay.mjs`, in `make site-play`), since they were more than half of
it: of all a first visit asks for, 1,044 kB compressed was scripts and
stylesheets, and now 464 kB is. The same build with its comments and without,
over HTTP/2 with every file sent an equal share (each row is two runs that
agreed, taken together: the median of the paired starts, and its 95% interval):

| | Pairs | The engine ready | The veil lifts | First sound playable |
| --- | --- | --- | --- | --- |
| Chromium, reference profile, 1.6 Mbit/s and 150 ms | 12 | 11.59 → 8.80 s | 15.89 → 13.04 s | 16.03 → 13.18 s; −2.87 (−2.89 to −2.84) |
| Chromium, reference profile, 10 Mbit/s and 40 ms | 16 | 2.13 → 1.68 s | 6.39 → 5.95 s | 6.52 → 6.08 s; −0.43 (−0.47 to −0.42) |
| WebKit, this machine's own speed, 1.6 Mbit/s and 150 ms | 12 | 12.61 → 9.17 s | 13.42 → 9.98 s | 13.46 → 10.03 s; −3.43 (−3.45 to −3.40) |
| WebKit, this machine's own speed, 10 Mbit/s and 40 ms | 16 | 2.15 → 1.60 s | 2.96 → 2.41 s | 3.07 → 2.52 s; −0.55 (−0.59 to −0.54) |

Three things follow from there being two sets of bytes:

- **They are the same code.** The build reads each published file back and
  stops unless every token is the source's own, on the source's line. A
  player's error names a line of the file in the repo (the column can differ,
  where a comment stood before the code on its line).
- **The published copy is booted by itself**, by CI's *Site* job on the build
  it hands to the deploy (`make site-boot`). No other browser test reads it.
- **The build stamp is over the sources.** `main.js` and `style.css` carry the
  hash of what is published, and the modules `pkg/build.json`'s stamp. So when
  only the tool changes, a module's bytes change and its address doesn't. For
  as long as the host lets a browser keep a file (ten minutes on Pages, which
  then answers by the file's own tag), one player can run an old copy of one
  beside a new copy of another. They are the same code, so any mix runs.
  Stamping the published bytes instead would give one set of sources two
  builds, and what the page keeps under a build (what each preset opens from)
  would be thrown away with nothing in the app changed.

The early asks are imports, and not `modulepreload` links, because of what
WebKit does with a link that fails (27.2, with a server that reset the file's
first four requests and then answered): it keeps the failure, and gave it to
the page the start loads by itself and to RELOAD's without asking the server
again. A file lost for a moment stayed lost. An import that fails is asked for
again.

## A start that fails

A file the app cannot do without may not arrive. `main.js` cannot report its
own loss, nor that of a module it waits for at its top level, so
`index.html`'s head does, inline (`__aurStart`, the script `start-guard`,
which comes before the first file it hears of):

- **What reaches it.** `parts.css` or `style.css` lost is its link's `onerror`,
  and the app is not started on that page (`failed`). The head starts the app with
  `import("./main.js")`, whose one promise is rejected when `main.js` is lost,
  when one of the modules it waits for is, and when it stops part way. What
  `main.js` hears itself it hands over in `startLost`:
  - the engine's worker lost: `worker.onerror` with no message, before
    `ready`. Chromium, Firefox and WebKit all send a plain event for a
    script that did not arrive (or cannot be read), and an `ErrorEvent` with
    a message for one that threw;
  - the engine lost: a `boot_failed` marked `lost`, which `worker.js` puts on
    the files it starts from (`engineFile`: the glue, the binary, and
    `words.js`, which names a rack's knobs) when one did not arrive;
  - the modules it waits for later and cannot do without (`needed`:
    `live-audio.js` with the engine's two files the voices start from, the
    binary asked for again there only if the page's own was lost, and
    `perform.js`).

  MIDI, explain and booth mode are not needed to play, and their loss fails
  no start: it is a warning in the console (`spare`), and PERFORM waits on
  none of them.
- **A file that is never answered** is no error in any browser: with one held
  back for six and a half minutes, Chromium, Firefox and WebKit each still
  waited, and so did the start, with nothing said (#789). So the head counts
  the seconds in which nothing arrives, and at 60 in a row (`QUIET_S`) the
  start has failed.
  - *What counts as arriving:* a file of the page's in whole (its resource
    timing, looked at each second), or a piece of the engine's binary, which
    the head reads as it comes (`heard`). A start is never judged by how long
    it has taken: twenty minutes with something in each of them is waited for.
  - *Why a minute.* Of every file but the engine only the end is seen, so
    the minute is what the largest of them, `main.js` (175 kB as it is sent),
    may take by itself: down to 23 kbit/s, half of what browsers call slow 2G.
    Measured in WebKit on the published files at 50 kbit/s with a 2 s round
    trip, each on one load of the page: a first visit lifted the veil after
    288 s, and the longest it went with nothing arriving was 6 s; with the
    engine already in the browser's cache, so that none of its pieces were
    left to see, it was 108 s, and 25 s with nothing.
  - *Ticks, not the time of day.* A phone asleep, or a tab the browser has
    stopped, counts none.
  - *Until when.* `owed` is how many things the app can't do without are still
    on their way: `main.js`, and then what `needed` waits for, the engine's
    answer to `init` among them. At none the counting stops, so an engine that
    takes minutes to bring a session back is never taken for a lost file. Nor
    is a start nobody has touched: with the audio context still suspended,
    the count came to none within a second in all three browsers. The
    voices and PERFORM can be owed with the veil already up: then the strip
    says so.
  - What a worker asks for itself isn't seen from the page. Those files are
    small, but for the engine's binary where the page's own copy was lost.
- **What does not.** A browser that will not run the engine, a worker that
  throws, a restore or a fill that throws: no file is lost, the connection
  has nothing to do with it, and the strip says what went wrong in words of
  its own. An import is the one case that can't be told apart: it is rejected
  whether its file was lost or it threw as it ran, so `main.js` stopping part
  way is said as a loss too.
- **One reload, then the message.** The first failure loads the page once
  more, which asks for every file again whichever it was. Asking again in
  place was the other way: Chromium and WebKit do ask again for a module whose
  import failed, but a module that has already run and failed cannot be run
  again (`main.js` itself), and the worker's failure would need a path of its
  own. The page never reloads itself twice running: `sessionStorage` holds a
  mark from the reload until the veil is down or the failure has been said
  (until RELOAD is pressed, where the reload itself was lost), and where it can't be kept the page doesn't reload. It asks the server for
  itself first (a `HEAD`), because a reload with no server to answer puts the
  browser's own error page where the veil is. The question can be lost as the
  file was: a server too busy to take a connection drops the next one too. So
  it is asked once more, 250 ms later (in 40 starts on `python3 -m
  http.server` one question was lost: asked again at once it was lost too,
  and 50 ms later it was answered). With no answer a second after the
  first question, or with two lost, the failure is said.
- **The reload can be lost too** (#789). Reset, it leaves WebKit on the page it
  was asked from, with no event to say so: one start in 240 did, on a server
  with a queue of five connections. Chromium and Firefox put up an error page
  of their own. Never answered, it leaves every browser on that page. So a
  page still here 5 s after it asked for itself (`LEAVE_MS`) says that it
  didn't load. The mark stays up until RELOAD is pressed: a reload that comes
  after all, and fails, says so and does not go round.
- **The veil says it.** *Auracle didn't load. Check your connection, then
  reload.* in a live region, with RELOAD focused and everything behind the
  veil inert. It is over everything the app may have opened by then (⌘K's
  list is, at a level), and needs no stylesheet: the rest of the page, and
  what the veil said while it waited (`data-wait`), are put out of sight by
  `hidden`. Where the veil itself never came (the page was cut short, or a
  stylesheet that is never answered holds the rest of it back, for good in
  Firefox), the message is written in the page's place. No key reaches the
  app: the head's listeners are the first on the page, and once the failure
  is said they stop every key there. RELOAD's own keys are the browser's.
- **It stays.** `startLost` ends the engine worker, but a `main.js` that
  stopped part way leaves one running, and its `playable` still arrives. So
  `dropBootVeil` asks the guard (`up`), which says no once a failure has
  reached it, and `playable` goes no further: nothing is dealt, and no warm
  start opens. The veil never lifts, so nothing is saved (`saveNow`).
- **A page being left fails nothing, except on an iPhone or iPad.** Safari
  fails every import still on its way when the page is left or reloaded. From
  `beforeunload` on, a failure is set aside, and heard only if the page is
  still there 5 s later, when the page counts as staying again (the link was a
  download); a page left while the server is being asked for it is not
  reloaded either. What else is cut off on a page that is going, or whose
  start has failed (`ending`), is not thrown: Safari ends the voices'
  `addModule` that way. Safari on iOS sends no `beforeunload`, and its
  `pagehide` comes only as the next page arrives, so nothing tells the guard
  in time: leaving in the middle of a start shows the message until then.
- **Once the veil is down** nothing is reloaded under the player's hands. The
  voices or PERFORM lost then put *Part of Auracle didn't load…* in the
  strip, with RELOAD.
- **A `boot_failed` that is no lost file** drops the veil and names the error
  in the strip. Before `playable` the engine may hold half of the session, so
  autosave stops for the visit (`keepSession`: `saveBlocked` is
  `"unrestored"`), unless it is a first visit, which has no session to write
  half of one over. After `playable` the restore is over and saving is as it
  was: on, or off already for a save this build could not read. One
  after it that is not `filling` (below) took the engine with it, and is said
  as the crash it is.
- **A fill that stops with the app up** is `filling` on that `boot_failed`: the
  engine answers, and what is missing is the rest of the pool. The strip says
  *The pool stopped filling. You can still play, pick and save.*, with RELOAD
  (`sayFillStopped`, #661); without its second sentence where a save can't
  land, and while a save is failing the strip stays the save's until one
  does. The pool is then done arriving as it is after `filled`
  (`poolArrived`): the bank lists every sound that joined, and POOL's *+N*
  goes. The error is in the console. A fill, or a restore, that throws as a
  farm's render is folded in (`runFarm`) fails the same way as one rendered
  here; a trap there is still a crash.
- **While saving is off the strip says so.** `saveBlocked` holds why: a save
  this build cannot read, a crash, a start that failed with the session on
  its way back. The strip is one slot that other messages take, so `alarm`
  itself adds *Your session is as it was last saved, and nothing since then
  is being written.* to whatever goes up, unless its own words say it, and
  puts back what stands for the visit (`stays`) when a question or a muted
  runaway is cleared.
- **A save that is refused says so** (`saveFailed`), once for as long as the
  strip says anything. If something else took the strip and was cleared, the
  next refusal says it again.
- **Nothing deletes a saved session, or writes over it, until a restore of it
  has finished or it has a copy.** A restore has finished at `playable`; a copy
  is known to exist once an `idbPut` of it resolved true; or the player was
  told plainly that there is none and chose it. A restore that finished has
  not always brought everything back. A pick that can't be read is dropped, and
  said (`repaired`); a sound that fails its check is dropped, and a field that
  a later build added is passed over, with nothing said. `savedSession` holds
  what became of the session this page booted from, apart from why saving is
  off, which a later crash changes: `"back"` from `playable`, `"unread"`, or
  nothing yet.
  - One this build can't read is copied as `state-quarantine-…` before
    anything else is written (`keepCopy`). The strip says that it is kept, and
    offers **start fresh**, only once the copy has landed. Refused (the
    browser's storage is full), the strip says that instead, and *try again*
    tries the copy again.
  - Reset over such a save tries for the copy too (`recordKept`), and with
    none resets nothing. Booth mode's New visitor starts again and leaves the
    save where it is.
  - The first save of a visit copies what it booted from to `state-prev`.
    Refused, the save goes on where the session is back or the quarantine has
    its copy (`recordSafe`): not saving would lose what was picked and saved
    since. What the restore mended, dropped or passed over goes then. The strip
    says nothing of that copy, only of a save that is refused itself; and once
    a save has landed the copy is not tried again. A record that is not back
    (one with no session this build knows of) stays, and the strip says so.
  - A save left under a name the app had before is taken up only where there
    is none (`idbGet`'s null). One that could not be read (undefined) is there
    still, though the visit starts as a first one, whose first save goes over
    it.
- **Reset after a restore that did not finish** asks about the session on
  disk, not the engine's part of it: its counts, a copy of its taste, and its
  saved sounds kept (`sessionNotRestored`). It needs no engine, so it is the
  same after a trap, and from ⌘K while the session is still on its way. Only
  after a crash with the session back does Reset say that the engine has
  stopped and nothing can be kept.
- **What a start does not stop at.** A saved setting that is not the shape it
  was saved in is passed over, by itself, and `init` is still sent. With site
  data blocked in the browser, where touching `localStorage` throws, a
  preference is kept for the visit (`pref`, `setPref`).

The guard's rule is unit-tested as it stands in the page
(`apps/web/tests/start-guard.test.mjs`); which failures the worker marks
`lost` is `tests/worker/boot_failed.test.mjs`'s; that each reaches the player
is `tests/web/failure_flows.spec.js`; that no file a start asks for can be
lost with nothing said is `tests/web/start_says.spec.js`.

## Timing marks

The app marks its own moments with `performance.mark("auracle:<name>")`:
`boot-start`, `veil-down`, `first-sound`, `pool-full`, `perform-wired` (with
how: shipped, cached or measured), `patch-opened`, `pair-dealt`, `fitted`,
for a move between the levels `level-landed` and `taken-up` (where the
face's flight ended; [The levels](#the-levels)), and `cmdk-open` (⌘K's list
drawn, with how many rows; [⌘K, the one list](#k-the-one-list)).
`window.__aur.marks()` lists them in the page's clock. The film recorder
(`www/video/tools/footage.mjs`) writes them into every rehearsal sidecar as a
`perf` block beside `stamps` (`at0` is the page's clock at the shot's t = 0),
and `tests/web/budgets.spec.js` holds the budgets they measure.

## The bank under the hand

ADR-025's rule for a region, for the bank's rows (#312). What moves them on
its own goes through `bankLater`, on a hand of its own (`bankHand`, so a
pointer over TASTE's map does not hold the bank): a generation's child
(`refine_child`, its bud flying when its row is drawn), a generation's end
(`refined`, `pool_trimmed`), the pool filling (`taste_views`), a refit's
views (`fitted`, which also waits on main's hand, under `views`) and ⚡'s
child (`evolved_from`). `bankHold`, a `holdRegion` over `#bank-list` told to
both hands (`handsOf`), holds while the mouse is over the list, from a touch
until `HAND_REST_MS` after the finger lifts, and while the keyboard's focus
is in it (`:focus-visible`, asked again at each step, since a focus that came
by a pointer becomes the keyboard's at its first arrow; a click's focus is no
hand), each of the list's own steps (`BANK_STEP_KEYS`, not a note key played
with the focus there) starting the rest again. A held draw runs when the
hold ends or after `HAND_REST_MS` of rest, through `flipBank`, so the rows
that moved glide; the tabs' counts and POOL's "+N" move no row and are drawn
at once.
Every draw, the player's own included (a star, a cut, an arrow step), keeps
the row under the pointer, or the keyboard's cursor row, where it was on
screen by scrolling the list (`bankKeep`, `keepUnder`; `overflow-anchor:
none` keeps the browser from doing it twice), and the focus on the row or
button that had it. The row under a resting pointer whose actions were
showing shows them at once (`.under`, `bankUnder`, until the pointer moves
off it or leaves the list, a draw landing as it leaves included): drawn new,
it would take the approach's delay to show them again, and a hidden ▶ takes
no focus or click meanwhile (#458). A draw of its own drops what waits
(`bankHand.drop`). Pointing at a row moves no row: each is two lines (48 px),
the name on the first and the actions, or the stars ★ folds out in their
place, on the second, which it keeps shown or not, so the row is as tall with them out as
without (#534; on a touch tablet the line is the buttons', 44 px, always
shown, and on a phone the name's box gives up what the swiped actions or the
stars take, an ellipsis ending what does not fit).
None runs between a press on the list and its release (`bankPressed`): it
runs after the click, a held draw whose rest ran out meanwhile as itself,
gliding (`bankAfterPress`). A press also ends on the list's `contextmenu`, the
window's `blur`, or a pointermove over the list with no button down (a
context menu can take the release). A bench reply draws no row:
`markBenchRows` sets the bench's `.live` and `.opening` and the keyboard's
cursor (`.kbd` from `kbdRowId` and `kbdKeptId`, then `syncBankCursor`) in
place, and scrolls to a row an open asked for; an open the app makes itself
(`auto`, ⚡'s child) asks for no scroll while the bank is held. A preset
opened from its row is drawn again once its id is known, so it says IN
POOL. A preset row's ▶ carries `data-hear`, so its playing and waiting marks
are drawn again on the rebuilt row.

⚡'s child opens itself on the bench only when nothing is in the player's
hands (`keptInHand`): no edit open or on its way, no other sound opened since
the press (the bench still holds the seed, `benchSeq` unchanged since
`startEvolveFrom`, no open or preset on its way), and nothing sounding
(`playedNow`: notes held, latched or sustained, a phrase, a monitored input).
Otherwise its toast says which, with OPEN IT, naming the sound opened since
(`openedName`: a preset on its way by its name, else "the sound you
opened").

## EVOLVE's next pair

While a pair is on the table, `main.js` deals the next one (`duel` with
`ahead: true`, echoed in the reply) once the table's own two sounds are
resident, and fetches the new pair's renders in the background (`bg`, as the
table's own are). The worker does not render a pair in the deal's turn: it
used to (`prefetch_render`), and a preset clicked just after a reload waited
out four renders before it opened. A pick or ↻ swaps it in
synchronously (`placePair`); the pair is re-checked at that moment against
cuts and replacements made since, and against the pair just put away
(`usable`). Only with nothing waiting does a pick wait for a deal, and a
deal already out (asked for ahead) is the one it waits for: no second deal
is asked for.

The rules are `apps/web/deal.js` (`createDealer`), unit-tested in
`apps/web/tests/deal.test.mjs` against a scripted engine. `main.js` hands the
dealer the table, the pick held in its undo window, the cuts and the ids
gone from the pool, and gets back the requests, the pair to put up and the
sounds to fetch.

Every deal's reply goes through the dealer's `dealt`, whichever request
asked for it: the first to land while the table waits goes up, any other
waits as the next pair. The worker answers deals in the order they were
asked, so pairs go up in the order they were dealt whatever the timing (a
seeded session shows the same pairs,
[ADR-001](../decisions/001-one-random-stream-per-consumer.md), the ones
dealt while the pool fills too:
[Deals while the pool fills](#deals-while-the-pool-fills)). The dealer's
`out` counts deals not yet answered. A taken-back pick (`retractVote`, then
the dealer's `retract`) puts its pair back on the table, and which pair is
next depends on what went up in its place. If a pair did (the one dealt
ahead, or a deal that landed inside the undo window), that pair waits as the
next one when `usable` allows, since the player has seen it. The deal asked
for behind it, if one was, is kept as the pair after next: as it is if it
has landed, and when it lands (`dealt`) if it is still out. When the pair
before it goes up again (`placed`), it is offered as the next pair and
judged then, against that table, as a deal landing then would be, with the
refusals already counted behind that pair carried over. When none was asked
for, the pair after is dealt when the pair before it goes up. When `usable`
refuses the displaced pair (as when it is the pick's own pair, put up again
by a pool too small to deal another), nothing changes: a deal behind it that
has landed stays the next pair, and one still out becomes it. If nothing
went up, the deal the table was waiting on lands with the pair back on the
table and becomes the next pair. A retraction asks for a deal only when no
pair waits and none is out. With the table waiting, an answer that may not
go up is dealt again, and after three tries goes up anyway, so a pool too
small to deal anything else cannot leave the cards dimmed. An answer
holding a cut sound is the exception: it is always dealt again
(`holdsCut`), waiting as the next pair or not, and not counted as a
refusal. That ends, because each deal excludes the cuts made before it was
asked for, so only a cut made while a deal is out brings one back.
`placePair` is the one place a pair goes up: anything owed to a pair being
shown belongs there.

**A pick in its undo window keeps its pair.** The engine holds the sounds
on the table (#452): the pair up and the pair
of the pick held in its undo window, four at most (`onTable` in `deal.js`,
`Engine::set_on_table`). No generation's end, preset load, import or ⚡
child's trim replaces them, and EVOLVE POOL's marks pass them over, until
main says they are put away. So the pick's `record_duel`, sent when its
window closes, finds both its sides in the pool. It used to be refused when
a side went in the window (`voteDropped`: *‹name› was replaced, so the pick
wasn't recorded.*), and TAUGHT went back down.

Main says so with `on_table` (`holdTable`), a `now`-lane request carrying
the ids, whenever the table's pair or the pending pick's pair changes:
`placePair`, a pick (`choose`), its commit (`commitPendingVote`), ⌘Z
(`retractVote`) and ↻ or a pick putting the pair away (`dealAnother`). It
is sent once a task, from a microtask, and only when the set changed: a
pick commits the last pick, holds its own pair and puts the next pair up in
one task, and says so once. Coming after every vote that task sent, it
reaches the engine after the vote, so a pick is recorded before its pair is
let go. The pair dealt ahead is not held: nobody has seen it, and a side it
loses deals it again (`usable`). The reply, `on_table`, says what the engine
holds (`ids`: the pool's, each once), with the `ratings` and `retiring` a
save's reply carries, since the hold moves what an eviction would take now; main takes
them as `pinned`'s case does. Nothing is saved: a restore holds nothing,
and a binary without `set_on_table` holds nothing and answers `ids: []`.

A side can still leave the pool before the engine hears the pair is up: a
generation ending in the round trip between the deal and `on_table`, or an
engine older than the hold. That side does not swap the pair: it stays where
the hand may be reaching for it (#312, ADR-025). `applyViews` marks the side
(`markTableGone`: `.gone` on its card, its ▶, ⇄ and ↓ PATCH off, its line
saying so; the TEACH strip names it replaced and its ▶ for it is off), and
the next pick or ↻ puts up the next pair. The pick (`choose`) commits a pick
still in its undo window, as any pick does, and sends no vote of its own
(`record_duel` refuses an id the pool no longer holds); its refusal is
`urgent`, so it does not wait behind the generation's toast.
`tests/web/evolve_holds_still.spec.js` holds both: a preset opened in a
pick's window that would have replaced a side of it, with the vote counted,
and a side gone before it was held (its end posted by the spec).

A deal is refused when it is the pair of the pick held in its undo window,
and it is judged against the pick held when the pair it was dealt behind
went up (the dealer's `behind`), not when it lands: the deal asked for ahead
of a pair and the one asked for when that pair is put away are judged
against the same pick, however late either lands. The pair a take-back
makes the next keeps the pick it went up with (`kept.held`), and a deal
asked for again in place of a refused one keeps the pick of the one it
replaces.

Whether the deal behind the displaced pair had been asked for by ⌘Z depends
on how soon that pair's sounds arrived (the pair after the table's is dealt
only once they are here). It used to be thrown away when it had been, and
the pair after was then the next deal in the engine's stream, so a seeded
session's pairs after a take-back depended on render timing (#211). Now,
when the player picks again or presses ↻, the deals asked for and the pairs
that go up are the same in every order, given the same answers from the
engine. ↻ after ⌘Z used to be the exception: it holds no pick, so a deal
behind the displaced pair that was the pick's own pair was refused when it
landed while the pick was held and went up when it landed after ⌘Z (5,22
and 1,7 after Q in #211's probe). Judged against the pick that put the
displaced pair up, it is refused in every order. The engine's answers are
the same too, given the same requests in the same order: the deals of a
seeded session whose pool fills at boot keep to the fill's schedule, and a
cut elsewhere does not move a deal
([Deals while the pool fills](#deals-while-the-pool-fills)).

An empty answer (the engine deals `null` when fewer than two sounds in the
pool are standardized and not cut, `deal_duel_except`) is nothing to put up.
With the table waiting and no other deal out, the dealer calls `nothing`:
`main.js`'s `nothingToDeal` keeps the pair's buttons disabled (the picks,
▶, ↻ and the cards' corners, ⇄ circuit and ↓ patch: `DUEL_CONTROLS`, off
whenever the table has no pair) and the cards dimmed, and says *Nothing to
pair. Fewer than two sounds are left to deal.* in their reason slot at
once. The dealer asks again (`soundsBack`) when a sound may have come back:
a cut taken back, or new views (the pool changed), and the `filled`
handler's deal for an empty table does the same. With a pair on the table,
an empty answer leaves nothing waiting.

A deal the engine could not run (an `engine_error` naming `duel`) with the
table waiting on no other leaves no pair coming: the dealer is `stuck`, and
`main.js`'s `dealFailed` keeps the pair's buttons off, says *Couldn’t deal a
pair. ANOTHER PAIR tries again.* in the cards' reason slot, and leaves
ANOTHER PAIR (and N) live. Pressing it deals again (`retryDeal`, the
dealer's `retry`); nothing else does, the `filled` handler and `soundsBack`
included (a stuck table is not one with nothing to deal). It
used to turn every button back on over no pair. A deal ahead that failed
leaves the table as it was: the next render or pair asks again.

The worker deals with `deal_duel_ex`, which does not count the pair as shown;
`placePair` tells it which pair went up (`duel_shown`). So a deal thrown away
unseen (the engine dealt the pair on the table, the one just put away or the
pick held again, or a side was cut or replaced) moves neither the check-probe
cadence nor the repeat and exposure penalties: under a choosing rule the
unbiased probes stay one in `duel_check_every` of the pairs the player saw.

### Deals while the pool fills

The app is handed over at eight sounds (`playable`) and the rest of the
pool fills behind the player. An ordinary session deals at once, over
however many sounds have joined when the deal is drawn, so a pick never
waits for more to join: a deal is a `now` request, served between two of
the fill's steps. That depends on the machine's speed, and gave the same seed
other pairs on a faster machine (#211: 4,10, then 4,11, then 5,6 across
boots of seed 20260928). So a session opened with a seed in the address
(`?seed=`: a spec that pins a seed's pairs, such as
`evolve_seeded_deals.spec.js`, or a seed someone shared; main's
`addressSeed`, sent as `init`'s `seeded`) keeps its deals to a fixed
schedule (`DealSchedule` in `auracle-session`'s `engine/deal.rs`) while its
pool fills at boot: the k-th deal draws only from the first 8·(k+1) sounds
of the pool (8, 16, 24, 32), in pool order, until that reaches the pool's
size, and every later deal from the whole pool, children bred later
included. Whether the fill has finished by then changes nothing: a session
whose pool filled before its second deal still deals its first four from
the first 8, 16, 24 and 32 sounds. The worker sets the schedule at boot,
once the restore (if any) is done, to the size the app is handed over at
(`set_deal_schedule(playableAt)`), so the first deal, at `playable`, waits
for nothing and the table opens as fast as it did.

Only a seed needs the schedule, and it costs a fast picker time: a deal
waits for the sounds it names. With no farm (`?farm=0`, the serial fill of
a machine with two cores or fewer), picks 1 to 4 made as soon as the cards
allowed waited 1.4 to 2.5 s each for their pair on a loaded 16-core M3 Max,
against 0.1 to 1.3 s with no schedule, and 5.3 to 10.7 s against 1.0 to
5.1 s at a 4× CPU throttle (`AURACLE_CPU_THROTTLE=4`), about the reference
machine's speed. A player's session shares its pairs with no one, and
[ADR-025](../decisions/025-every-interaction-answers-at-once.md) holds its
picks to answering at once, so a session with no seed in the address has
no schedule (`set_deal_schedule(0)`, and the worker asks the engine
nothing about one): its deals are drawn as they were before #211, at once,
with the cut rule below.

A seeded pool already full at that point (a saved bank that came back
whole) has no fill, so its deals depend on no timing, and the worker sets
no schedule (`set_deal_schedule(0)`): every deal draws from the whole pool,
as before #211. A schedule there would deal the first pairs of every visit
from the oldest sounds, since bred children join at the end of the pool.
A seeded bank that came back short (a sound that could not be restored, or
a larger pool) is topped up by a fill, and keeps to the schedule from its
first deal, as a fresh seeded session does.

k is the deal's place in the engine's sequence of deals since boot: one per
`duel` request it answers, and one for each it draws again because a side
was cut (below). That sequence is what main asks for, one deal per pair it
needs, the refusals' deals included, in the order the player's gestures and
the dealer's rules ask, never by a clock; it is also what the engine's duel
stream has drawn, so it adds no timing the stream did not already have.

Pool order is the order the seed's fill folds its draws in, the same on
every machine: the farm's results are folded in draw-index order
(`runFarm` absorbs only the contiguous run from the cursor, and
`Engine::absorb_prior` refuses any other index), the serial fill folds the
same indexed stream from the same cursor, and a restore takes the bank back
in its saved order (`deferred_restore_equals_import_state`). A fill gives
each sound it admits the next id (`alloc_id`), so ids follow pool order:
`tests/web/session_seed.spec.js` finds the same sound under each id on two
fresh sessions of one seed, and `crates/auracle-wasm/tests/boot_agrees.rs`
the same pool on both targets. A draw retired after its renders time out twice changes
the pool (the farm's watchdog), and so does a sound the player adds while
the pool fills (the warm start's picks, a preset opened, an edit kept as
new), which joins wherever the fill has got to: the pairs dealt after
either can still differ.

A deal whose sounds have not all joined waits in the worker
(`dealsWaiting`), behind any deal already waiting, and is run again
(`serveDeals`, through `runMessage`, so its reply is stamped as any other)
after the fold that brings them in, or when the fill is over (a fill that
ran out of draws stops short, and a deal is drawn over what joined) or boot
failed. `deal_need` says how many sounds the next deal waits for, planned on
a copy of the duel stream so it draws nothing. Only deals wait: every other
request is served as before, and the fill goes on between them. In a seeded
session a fast picker on a slow machine can therefore wait for a pair in
the first seconds: the cards dim and, after `DEAL_SAY_MS`, say *dealing:
the engine is filling the pool (n/N)* until it lands (`dealingWhy`, whose
count each `fill_progress` moves). Only a seeded session's cards say it:
an ordinary session's deal waits on no schedule, so a slow one says what
any slow deal says (*dealing…*, or the breeding, ⚡ or refit it waits
behind).
`tests/worker/deal.test.mjs` holds the wait and the pairs on the worker,
that a seeded bank back whole deals from the whole pool while one back
short keeps to the schedule, and that a session with no seed deals at once,
over the sounds that have joined; `tests/web/evolve_seeded_deals.spec.js`
holds them on the page (two boots of one seed, the second's fill held by a
gate, show the same pairs), `engine/deal/tests.rs` the schedule, and
`tests/web/budgets.spec.js` the time a pick takes, in a seeded session and
in one with no seed.

A cut changes a deal only when the deal draws the cut sound. A uniform deal
(the default rule, every deal before the first fit, a scheduled check)
draws over every sound its schedule names (every sound that has joined, in
a session with no schedule), cut ones included, and a pair holding a sound
in the request's `exclude` is thrown away and the next deal of the session
drawn in its place, the one main would ask for after refusing it. A deal
drawn before an unrelated cut and one drawn after it are the same pair, and
a cut made before a deal was asked for and one made while it was out end on
the same pair, with the stream, the schedule and the sounds that have
joined in the same place. A deal used to draw over the uncut sounds by
index, so any cut moved it. This holds in every session, seeded or not. Only
the cuts go to the engine: the pair on the table, the pair put away and the
pick held are refused by the dealer, which deals again, the same way. The
choosing rules (BALD, Thompson) score the uncut sounds the schedule names,
as before.

## Audio

`live-audio.js` builds the worklet as a blob with the wasm-bindgen glue
inlined behind a TextDecoder polyfill, and transfers raw wasm bytes for a
synchronous compile inside the worklet. A patch swap compiles one voice per
quantum while that node is muted. Levels follow one policy
(`auracle-wasm/src/level.rs`) for auditions and live play.

The context is made by `wake.js` (`createWake`) and kept awake there. A press
resumes it (a touch's lift, since its `pointerdown` may not start audio). On an
iPhone or iPad it is suspended as the app is left, and suspended and resumed as
it is back: WebKit may call a context "running" whose audio iOS has stopped, and
`resume()` alone does nothing then (WebKit 276687). In any Safari a press also
asks, 250 ms later, whether the clock of audio that ran has moved, and restarts
it if not; a start on its way has 1.5 s, and is given up at the next press after
that. The audio runs when its clock moves, which is a little after the state
says "running". A key struck before then is let go only once it has sounded
(`heard`), since its press and release would otherwise reach the voices
before their first quantum. And a key whose press and lift come within 10 ms
sounds for 60, a quick tap's length: a page that was busy gets both together, and
a gate that closes in the quantum it opened in is silent (#863). A key slid off
is let go at once, so that a fast slide leaves the voices to the notes held. On a phone the page's audio session says "playback",
which the silent switch leaves alone, and "play-and-record" while AUDIO IN has an
input open or asks for one (#860).

What the worklet renders each quantum (`process` in `live-audio.js`):

- **A**, the sound in hand: one `LivePoly` of four voices (and the open voice
  of a patch that listens), every quantum. Its voices are all of the audio
  thread's work: parked voices cost nothing, and the leveler and limiter
  well under a microsecond (`crates/auracle-wasm/examples/live_cost.mjs`).
- **B**, PERFORM's offer: a second four-voice `LivePoly`, loaded by
  `b_patch`, played by the same keys, and mixed with A at equal power
  (`b_mix`, smoothed over about 10 ms). It is rendered every quantum while it
  holds an offer, at any mix, so its envelopes and tails are in step with A
  and the switch, or a held B, is heard at the next quantum (ADR-025). That doubles the
  audio thread's work: on quiver-dsp 0.4.1, on a CPU 4.5 times slower than an
  M3 Max, 47 to 50 of the 62 presets were then over a whole quantum, against
  11 with A alone (#288). The block walk (quiver-dsp 0.5.1) took a preset's four
  voices to a median 0.38 of their cost (`live_cost.mjs --sweep-only` on both
  builds, on a 4-core Xeon, #397; measured on 0.5.0, whose one-pass ladder
  0.5.1 reverted): on a CPU 4.5 times slower than that one,
  A and B together went from 40 to 44 presets over a whole quantum to 1 or 2.
  So only while the audio is struggling ([Is the audio
  struggling?](#is-the-audio-struggling)), and while its mix is 0 (the
  switch at Yours and no B held, or PERFORM out of sight) and the ramp down to it is
  over, the worklet **rests** B (`strain`, `LivePoly::rest`): it follows the
  keys, the arpeggiator, glide, the knobs and the transport, and a swap's
  rebuild goes on, but no voice is ticked.
- **Waking B.** When the mix leaves 0 (or the struggle ends), the next
  quanta wake B (`LivePoly::resting` is true until it is done): each voice
  starts again from silence, and a held note's amp envelope is driven to
  where it would be had B rendered all along (from when its gate rose, on
  B's own frame clock; `held_envelope` mirrors quiver's ADSR), by ticking
  the voice with its attack and decay pinned to 1 ms, as a swap carries a
  held note, until it is there by quiver's own rule for a segment's end
  (within `ADSR_EXP_DONE`). Each quantum spends at most a quantum's ticks a
  voice on it, so a wake quantum costs about what a rendered one does: 1.04
  to 1.46 times for the first (it resets each voice's patch), less after
  (ten presets, four notes held, in wasm on an M3 Max at a load of 225). A
  chord on its shelf takes five or six quanta, and a wake ends after
  `WAKE_MAX_QUANTA` (16, 43 ms) wherever its voices stand; every preset's
  held note arrives within eight (`live/tests.rs`' census). Done in one
  quantum, the wake cost 5.6 to 6.6 rendered quanta, a glitch each time
  B is brought in. B is silent while it wakes, and a quantum that starts with B
  resting holds the mix at 0, so A is not turned down under nothing; then B
  fades in on the mix's ramp, so it is heard about two hundredths of a second
  after the gesture, not at the next quantum. What a wake does not bring back
  is what a swap drops too: a note let go during the rest has no tail, and a
  filter's, a delay's or a reverb's memory starts again (a sound with a long
  reverb is thinner for a moment). The modulation starts again too, since
  `Patch::reset` puts every module back: an LFO and a step sequencer not
  synced to the transport from the top, and a modulation envelope gated by
  the keys (`ModNode::Env`) from its attack, since quiver gives it no level
  to seed. 15 of the 62 presets carry one, and on them B comes in with a
  brighter blip for up to about 50 ms (the review counted 18 sounds whose
  modulation the key restarts). A mod envelope that could be seeded is an
  upstream issue for quiver; accepting the blip meanwhile is the operator's
  call.
- **A retiring B** renders until it is silent, then is freed between
  quanta: after a pass (or a new patch under it) it fades out, and
  after Take it it sounds on at its mix until A has rebuilt as the offer, then
  fades. Silent already (its mix at 0, the audio struggling), it rests until
  it is freed.
- **Each one's share, apart.** A and B are mixed inside the worklet, so no
  analyser after it can tell them apart. Beside what is heard (the first
  output, stereo, to the master), the worklet writes A's share of it and
  B's (each mono, at the mix's own gains, `shareA` and `shareB`) to a second
  and a third output, each through a gain that follows the voices' own (so
  a muted instrument's share is silent) to an analyser and nowhere else.
  They are what the faces read ([Faces](#faces), the live faces). The
  phrases a ▶ plays reach the master through a bus of their own
  (`phraseBus` in `main.js`), read apart the same way.

### Is the audio struggling?

Every `STRAIN_TICK_MS` (250 ms) while the live voice is up, main reads how
far the audio clock fell behind the page's since the last reading
(`getOutputTimestamp`: its `performanceTime` gone by, less its
`contextTime`; zero, within a millisecond, while the audio keeps up) and,
where the browser counts them, the underruns since (`playbackStats`, in
Chromium), and hands each reading to `strain.js` (`createStrain`,
unit-tested in `apps/web/tests/strain.test.mjs`). Nothing in the worklet can
time a quantum (its scope has no clock but the audio's), so this is read from
outside. The rule, its thresholds named there as judgment, not measurement:

- nothing counts until the audio has run `STRAIN_WARMUP_MS` (4 s): the
  worklet compiles the engine, and an offer's first voices, on the audio
  thread, and either reads as the clock falling behind on any machine; a
  suspended context or a page out of sight starts the warm-up again;
- a reading is late when the clock fell more than `STRAIN_LATE_MS` (4 ms)
  behind, or the browser counted an underrun; two late readings within
  `STRAIN_WINDOW_MS` (4 s) put the protections on (one is a hiccup, such as
  a compile);
- they stay on until `STRAIN_HOLD_MS` (30 s) have gone by with no late
  reading, the hold doubling each time they come on again in a session, up
  to `STRAIN_HOLD_MAX_MS` (8 min). With them on the struggle is hidden, so
  leaving is a probe: if the audio still needs them, they come back within
  a window, and stay longer.

While they are on, main tells the worklet (`strain`: B rests at a mix of 0)
and, while notes sound, the engine worker ([Making room for the
audio](#making-room-for-the-audio)), and notes it in the app's log
(`audio_strain`). A browser with neither reading never turns them on. On a
machine with headroom they never come on, and B renders always. What it costs
there: nothing but the readings. Where they come on, the first notes of a
struggle are heard before them: with an offer in B and the audio thread made
4.5 and 5.5 times slower (`tests/web/probes/play_fast.mjs`, at a load of
about 195), they came on 234 to 386 ms after the audio clock first fell
behind, and the run's underruns fell from 791 to 943 to 73 to 201.

## AUDIO IN

The player's input in a patch (Plan-007 task 4,
[ADR-015](../decisions/015-audio-in.md)) is `audio-in.js` on the main thread,
the voices' input in the worklet, and each input's clip in the engine.

- **Permission.** `queueStruct` (every structural gesture's funnel) calls
  `audioIn.added()` when the op carries an `AudioIn`, inside the gesture; that
  is the only place the app asks `getUserMedia` for a grant. Opening a sound
  that listens asks nothing: the input opens if `navigator.permissions` says
  the microphone is granted, and otherwise the module shows ALLOW INPUT. A
  refusal keeps the node, silent.
- **Inputs.** The engine's `input` knob is a slot (1 to 8); the slot → device
  list is JS-owned (`auracle-inputs` in localStorage). `renderRack` calls
  `audioIn.follow(rack)` on every redraw, which opens one `getUserMedia`
  stream per device the bench reads and closes the rest. Chrome and Edge
  answer an unconstrained ask with the pseudo-device `default`, which
  `realId` resolves to the real input (its group, else its label) before it
  is numbered. Each stream's one
  source node fans out to an analyser per device (every module's meter), the
  worklet's input, and the clip's capture. `devicechange` and a track's
  `ended` silence what read a device that went, and reopen it when it is back.
- **The square.** The meter loop (rAF, only while a stream is open) reads
  each analyser's time buffer, one `FACE_FRAME` long, for the level and,
  above −60 dBFS, for the live face: `createLiveMeter().measure` (faces.js)
  into the face's bands, eased (0.6 old, 0.4 new), drawn by `drawVessel` on
  a canvas in the plate's square against the bank's `faceStats` in
  `--phos-a`, through `host.faceStats`/`host.faceColor`. The lane's
  `data-face` says whether it drew (`live`) or not (`none`: silence, or no
  stats under four faces); the level bar runs up the square's left edge.
- **The voices.** The worklet node has two two-channel inputs: the first is the voices', the second the recorder's (below). `audio-in.js`
  connects the source of the bench's first AUDIO IN to the first (`LivePoly` binds one
  input stream that every AUDIO IN reads). Main posts `monitor {on}` to the
  worklet, on only while monitoring is on and an input is connected. On, the
  processor writes each quantum of the input into `LivePoly` (`input_ptr`,
  `write_input`) before `process_ptr`, for A and B, and calls
  `set_open(true)`; off, it writes nothing, calls `clear_input` and
  `set_open(false)`. The input view into wasm memory is re-made whenever
  `view.buffer !== wasm.memory.buffer` or the pointer moved, checked every
  quantum, and nothing is allocated per quantum. Monitoring is never saved,
  and it ends when the bench has no AUDIO IN left.
- **The open voice.** Every patch ends in its amp envelope, gated by the keys,
  so a patch that listens would be silent with no key down. `LivePoly` builds
  such a patch one voice longer and `set_open(true)` holds that voice at C4,
  outside the keys' allocation (no key, unison, arp or `all_off` takes it), in
  the parameter table, carried across swaps like a held note. A patch that
  does not listen has none.
- **The clips** (#147). Each input has a clip of its own: the engine
  measures a sound through the clip of each input slot it reads. On an
  input's first listen (an input the bench reads, or one lent for a
  recording, over −50 dBFS, while no clip has been captured from it and the
  engine has refused no capture of it since) or its module's NEW CLIP (the
  input that module reads, the keys' or the meter's only),
  `audio-in.js` records 6 s of that input's source through a one-shot
  `auracle-tap` worklet node (it ends its processor once its take is handed
  back, or dropped when the capture is cut short) and posts
  `set_input_clip {slot, samples, channels, sampleRate}` (transferred) to
  the engine worker, in the `now` lane. Each input captures on its own, two
  at once if they first play together. The reply is `audition_clip` with the
  `slot`, `ok`, the engine's `note`, `clip` (that slot's status),
  `remeasured` and `unmeasured` (only the members that read that slot),
  `clips` (every slot's status, in slot order: `WasmEngine::input_clip`),
  `farmResent` (how many farm workers were handed the new phrase) and, when
  listeners were measured again, `views` and `status`; main hands it to
  AUDIO IN first (`audioIn.clip`: which clip each input hears, clips.js),
  then applies them, tells PERFORM (`perform.clipChanged`: the lean of a
  sound in hand that listens is asked again under the model view, if its
  inputs' clips moved) and saves the session, which carries each slot's
  clip. A restore and an `audition_clip` request post `audition_clip` with
  the status only: `clip`, the clip every slot hears, and `clips`; `ready`
  carries the same two on itself. The app never sets that clip (the
  engine's `set_audition_clip`, which would take every slot's own away): it
  is the reference, or the one clip of a session saved before slots had
  their own, which every input hears until it has its own. So clips.js
  counts an input as captured only when its clip is captured and is not
  that one (`clips[s].id` against `clip`, read from `ready` and a restore
  only, since a capture's reply's `clip` is its slot's), and an input still
  on an older session's clip is captured on its first listen, the input
  the clip came from too (nothing tells which it was); the members that
  read it are measured again through that capture's reply, as for any
  capture. A refusal holds back that input's first listen only, until its
  NEW CLIP.
- **The farm's phrase.** The phrase carries every slot's clip, so the worker
  sends the `phrase` handshake again to the crew standing after a clip is
  taken (`farmResendPhrase`), and in a staged restore right after
  `import_session_deferred_v2` installs a captured clip on any slot, before
  any bank job goes out (port messages are ordered). A crew raised later
  gets the current phrase in `farmSetup`. `farm.js` keeps its open render
  store when the namespace is unchanged (the namespace never sees the
  clips).

### TRACK and CAPTURE

- **One tracked voice.** A patch with a TRACK builds its open voice as the
  lead (it tracks the input; its tracker's gate opens it) and every key's
  voice as a follower (`compile_follower`). The lead renders its quantum
  first and copies its tracked signals per frame (`read_tracks`); each
  follower sets its feeds from that copy before each of its frames.
- **Recording** (`takes.js`). RECORD first lends the input the AUDIO IN
  under its CAPTURE reads (`audioIn.lend(slot)`, the slot found from the
  CAPTURE's key, which may ask for permission). `audio-in.js` opens it and
  connects it to the worklet's second input, the recorder's: the lent input
  when there is one, else the bench's, so the voices go on reading the
  bench's own. `lend` answers `{ready, release}`; RECORD waits on `ready`
  (the line says *opening input…*) and starts only on `{ok: true}`, or says
  why it can't (`TAKE_INPUT`: refused, missing, failed, unsupported,
  unplugged). Then it posts `take_start {key, buf}` to the worklet, `buf` a
  `Float32Array` main allocated for the whole take (transferred), and while
  RECORD is lit the worklet copies the second input into it each quantum,
  whether or not MONITOR is on: a copy is all a recording costs the render
  thread. `take_stop {key}` (STOP, or the engine's `take_seconds` and a
  quarter of a second) hands it back, `take_done {key, buf, frames}`, and
  main sends it to the engine worker as `render_take {id, tree, key,
  samples, channels, sampleRate}` (transferred, `now` lane). The worker plays
  it through one voice of the sound, its key held at C4 and the CAPTURE's
  record gate raised, and encodes the take (`render_take` in `live.rs`: the
  take the live recorder would have made, bit for bit), replying
  `take_rendered {id, take}`, or no take with a `code`. That used to run in
  the worklet's port handler: a 4 s take's encode is 6.3 ms and the
  recorder's render up to 0.7 ms a quantum (`examples/take_cost.mjs`), a
  glitch for everything on the render thread; in the worker it is about
  70 ms nobody hears. No frames copied (a STOP before the first quantum) is
  no take. `take_error {code}` says why the worklet has none (`failed`). On
  the bench the take goes out
  as `edit_structure` with `set_take`, through the bench lane, and only to the
  sound it was recorded for: RECORD remembers `wb.subjectId`, and a move to
  another sound stops it and drops the take (`benchMoved`).
- **Kept safe.** After a restore that held sounds back, main asks
  `held_sounds` (each with its term and the key of the capture to record
  again) and lists them at the foot of the pool. RECORD AGAIN records from
  the saved term the same way, lending the input that term's CAPTURE reads,
  and sends `readmit_held {id, take}`; the reply `readmitted` carries the
  views when the sound is back.

## The header

One line over every level (`#header`, #770, RFC-012), of the parts in
`parts.css`: the bank's button where the bank has no column, the wordmark and
its lamp, the sound in hand's capsule (▶, then its face and its name, which
open its sheet), the job slot, the places and the switch (§ The levels), Find,
MODEL on a touch screen, and …. It is a
part (ADR-030, `header.js`'s `createHeader(host)`): the sound, its name and ▶
are main.js's (`paintLiveLabel`), the model view and Find the shell's, what
runs `jobs.js`'s, and each is handed to it.

**One layout per width, and nothing on it moves for what it shows.** The
capsule is one width whatever the name (230 px), and the job slot has a box of
one width for each length of its words while the job can be stopped, so its
Stop stays where it is as an estimate counts down. Nothing measures the line's
parts against each other. What gives way on a narrower window, by CSS: Find's
words under 1240 px (1320 with a finger, where MODEL is on the line); MODEL's word under 1140; the
wordmark under 1080, whose lamp is then a mark on the
corner of the capsule's face; Find itself on a phone (up to 700 held upright, and
under 1000 on its side), where it is the first row of …; and MODEL on one held
upright and on one under 660 on its side, where it is a row there too. On a
phone the capsule fills the line, with ▶ first and the slot at its
end, so what a job takes comes out of the end of the name, which no control is
in; while it runs the chevron goes too. With ⚡ running that leaves the name
84 px at 402 px, about ten letters, and 57 px at 375, six and an ellipsis; the
face beside it and the sheet's title say which sound it is.

What it paints is 28 to 36 px tall and answers a finger over 44, neighbors'
middles 44 px apart (`parts.css`, § Under a finger). The page under it has no
strip or edge for it: it floats, in glass or plain. `html.glass` is set by a
script in `index.html` before the first frame: from *Plain controls* in ⌘K
(`auracle-plain`, `parts.js` `setPlainControls`), else on wherever the browser
can blur but in Firefox, until glass is timed there (RFC-012).

### The job slot

Long work has one home, just right of the sound in hand: "⚡ breeding 3/10 ·
about 40 s", "⚡ evolving Glass Pad", "refitting your taste map…", with
**Stop** where the job can be stopped. It holds a job only while one runs, and
the lamp (`#wm-lamp`, or the capsule's) is lit exactly while it holds one.
What runs is counted in `jobs.js`, which has no page (`lampOn`/`lampOff`, one
count per job kind), and it says which job the slot holds and in what words
(`slotJob`); `header.js` draws both from that (`renderJobSlot`), and only when
one of them changed, however many of the engine's messages ask. The estimate
counts down from the worker's last one (`breedLeft`), in words.js's words
(`jobEta`), and a line along the slot's foot is as long as what is done
(`--done`).

The room between the capsule and the next control chooses how much a job says
(`wordsFor`): all its words from 300 px, a word or two from 160 (`short`: *⚡ 3/10*, *⚡
evolving*, *refitting…*, *keeping…*, *Opening…*, *Downloading…*, the words
voice.md's table holds), and under that ⚡ alone (`icon`, drawn and not typed:
a font's ⚡ is wider on Linux than on a Mac, and a phone may draw a picture;
on a phone its box is its Stop's, 52 px, which shows ⚡ while there is no Stop:
until a generation's first child, once its Stop is pressed, and for an ⚡ the
engine runs itself),
or for a job with no mark nothing but the lamp (`none`). `fit` gives a job a shorter form when its box
would cut the words, whatever a font makes of their width, and keeps it until
the next job or a resize: never words cut short (#521). `#job-text` keeps the
words for a screen reader at every size, and the sound's sheet shows them.

A Stop acts on what it said when the press began (`createSlot`, `wireSlot`):
one that came up by itself takes no press for 300 ms, and a job that ended
under a finger is not the next one's Stop. One that goes while it has the
focus hands it to the capsule. **GENERATIONS** (`#gen-count`) is on EVOLVE's
cap line, and **EVOLVE POOL** is its own progress bar while it breeds, with a
stop beside it.

### Its two sheets

Both are `<dialog>`s opened by `parts.js`'s `openSheet`: from the bottom on a
phone, beside the button on a wider window, one at a time, modal. `header.js`
draws a sheet as it opens and while it is up (`paintSheets`, called where the
bank and the sound's name are drawn), and never while it is closed. Esc in one
is its own (it stops there: the model view, a selection and `escFloats` behind
it keep), and a sheet a press opened leaves the focus on no button once it is
put away, as main.js's click rule leaves it. Inside one, notes, Z, X and Space
are still the instrument's; every other key of `main.js`'s stops at
`dialog.sheet`.

- **The sound's** (`#sound-sheet`): what runs, in full, its five stars and
  Save. They are the bank row's own (`rateRow`, `askPin`), handed the id of
  the sound in hand, never the bank's cursor; 1 to 5 and M in it are that
  sound's too. With no sound in hand, or one a generation has replaced, they
  stay and say why (`refuse`).
- **…** (`#more-sheet`): the level's name and line (`shell.where()`), Find,
  the level's own rows, the model view with a mouse, the level's film once `publish.py` has listed
  it (`#film-row`'s `data-films`, `levelFilm`), and **Taught** split by kind
  (`renderTaught`). The level's own rows are ⌘K's commands that carry a short
  name (`more` on `shell.cmd`; `shell.rows()` lists those that can run now, in
  the order they were registered), so a row and its command can't come to do
  two things. They are drawn as the sheet opens. A row closes the sheet, then
  runs, and only opens what it names: the way out of that is on the screen.
  PERFORM has five; another level has as many as it names. `#where` is a visually hidden live region that says the
  level as you move.

### From the first frame

The header is laid out at its final size from the first frame (#521). Find's
key is written for the platform as the header is parsed, by a classic script
in `index.html` from its `data-off-apple` (`platformKeys`' words, held to it
by `tests/words.test.mjs`); main.js writes every other key later, in places not
yet drawn. Every face the header is first drawn in is preloaded. The sound in
hand's face has its drawn size (`FACE_SIZE.inhand`) in the stylesheet, and the
bank's tab counts are two figures wide before they are written, POOL's *+N* out
of the flow. The *+N* shows only where it ends inside POOL's own tab
(`fitFillHint`, again when the tabs or POOL's count change size): in a bank
column (228 or 263 px) the three tabs' words and counts leave it no room, and
it would fall over SAVED's tab (at 228 px over its word), so there it is
clipped, kept in the tab's name, and POOL's title says the sentence
(`fillSays`). A page whose fonts are slower than its stylesheet still shows the
swap. `header.spec.js` holds the line's boxes at the first frame against the
boot's end and against the *+N* up, and the same boxes before a job, during it
and after it, at eight sizes.

## Toasts

One lane, one visible toast with a counter. A later toast with
the same `replace` key takes the earlier one's place; a refusal (`urgent`)
jumps the queue (and honours `replace` too), and the toast it interrupts
comes back behind it with a fresh window (its wait for the stale drop
counted from there) unless it was already fading; an
undo keeps its full window, and when the window closes its button is
removed. A plain remark that has waited more than 9 s (`TOAST_STALE_MS`) is
dropped when its turn comes, and with more than three waiting the plain
remark nearest the front of the queue is cut (a queue position, not an age:
`replace` and `urgent` reorder it); with none, the undo nearest the front,
and a refusal last of all. An undo and a refusal are never dropped for their
age.

**One place, at every level: the header's line, beside ▶, where the sound's name
is** (#770, the maintainer's call of 2026-12-25), and just under that line on a
phone on its side, where the line holds the places too (#782, the same day), and
on the header's second row under 350 px wide, where the switch has a row of its
own. A toast used to look for a spot clear of every control at each level, measuring them each time
one came and each time the page changed under it. A small phone has no such
spot (#517, #604), and one toast cost 150 to 190 measured boxes and 3 to 14
layouts.

A message is held to two lines at 375 px by `apps/web/tests/message-lines.test.mjs`:
the width of its words, a character at a time in the toast's font, wrapped in the
widest place a phone gives it (the `line` row below), for every message the
source writes in a `note(`, and the sentences words.js builds. It is not a
browser's count, and is held to the page's in the comment that opens it.

`placesOn` in toast-view.js (pure, unit-tested) says which stretches of the line
a toast may have, from the least it covers to the most, over the line as
`stretch` in header.js finds it, and `place` takes the first that holds the
words on two lines. What each covers is on the header, on `#toasts` and on the
model view's tag (`data-said`), and the stylesheet draws the line for it (on
`<body>` it had the whole page styled again for each toast):

| Over | Where | What it covers |
| --- | --- | --- |
| `name` | 600 px and wider | The sound's face and name. As wide as its words, from the capsule's width up to 560 px or Find |
| `job` | While something runs, and first on a phone held upright | The words of what runs too, to Stop; on a phone held upright with nothing running, the sound's name alone |
| `line` | A phone held upright | To the line's end, over the switch and … too, which make way for its seconds. While something runs the toast's words stand round Stop (`data-round`) |
| `under` | A phone on its side (the stylesheet's `--stands` on `#toasts`) | Nothing of the line's, which isn't marked: the top of the level, from the capsule's left edge, as wide as its words up to 560 px (PERFORM's first steps, which stand there, are unseen meanwhile). While the alarm's strip is up, which stands there, or a sheet is over the line, it is on the line as on a phone held upright |
| `under` | A header of two rows, under 350 px wide (`--stands: second`) | The switch, whose row it takes from end to end. Beside ▶ there is no room there for both Stop and an action. The rest of the line isn't covered or marked, and with a sheet over the line it is on the first row, to its end |

- **▶ and Stop are never under it.** Each is a button of its own while the
  capsule it stands in is under a toast: `.header` is over `.toasts` (37 over
  36), takes no press but on its controls, and what is covered is unpainted and
  keeps its place, so nothing moves as the toast comes or goes. A covered
  control the keyboard is on shows its ring over the toast.
- **It is drawn in the press's own task and measured once.** The line is read
  before the toast goes in (seven boxes, the page's layout as it stands), and the
  toast's own height only where there is a wider place to go to. Nothing on a
  level is measured. It is placed again only as the window changes, as what runs
  begins, ends or gives up words, and as something opens over the line or closes.
- **A press meant for the line is the line's.** For 300 ms after a toast comes
  (`HOLD_MS`, as for a Stop that has just come up), and for as long as a finger is
  down on the line, its controls take their presses as if the toast weren't there
  (`settle`; then `data-over` gives them to the toast). A toast that takes
  another's place leaves the line covered, and its action waits the 300 ms: the
  press was meant for the one before.
- **It takes no press once it starts to go,** and the line is back in the same
  task, unless another toast waits to stand there.
- **Two lines, or it grows down.** The header holds two lines of a toast's words.
  A longer one is whole, and stands over the top of the level for its seconds. On
  a phone held upright its action is on two lines at its end, and the words go
  beside it and then under it. There, where it stands to the line's end, and round
  Stop, there is no room for its counter.
- **What is open over the line leaves it in sight.** The bank's sheet, the warm
  start, ⌘K's list and the lesson are under it (`z-index` 62), and with them Stop
  is out of reach like the rest of the line, so the toast has its room. A sheet
  of the header's is a modal `<dialog>`, which leaves what is outside it out of
  reach: `onSheet` (parts.js) moves `#toasts` into it as it opens, as a manual
  popover in the browser's top layer, and back as it closes. A toast that is up
  keeps its seconds through both. In stage mode only a refusal shows, between
  the stage's wordmark and its ×.
- **A finger's swipe up puts it away,** at any size, off the top of the screen
  too (a browser may end that touch itself).

The live region is `#toasts` as before: a screen reader hears each toast as it
comes on screen, and one that comes while a sheet is open is said in it.
`toasts_keep_clear.spec.js` holds a pick's receipt to this at every level at an
iPhone's four sizes in Safari, two under 350 px wide, a tablet both ways and a desk. An alarm
(`#alarm`) is a condition and not a toast: it stays where it was, under the
header, until it is resolved.

A toast that reports a change to the player's sounds (`bank: true`: a sound
joined or left the pool, or was saved or released) has its turn whatever
comes after it, since for a replaced sound it is the only place the sound is
named (#129, #183). It is never dropped for its age; the cut neither takes
it nor counts it among the three, so a burst of them each shows in turn, and
holds the lane until each has had its window (eight cuts in a row are about
a minute of toasts); a later toast on its `replace` key does not take its
place, and waits its turn at the back when it has no other toast on that key
to replace; and a refusal on its key interrupts it as it would any toast,
rather than removing it. It still takes the place of an earlier toast on its
own key that is not one of these (the warm start's result, a keep's after
its reveal). Its caller can still take it down when what it says stops being
true (an undone cut).

A receipt that carries a live take-back (`takeBack: true`: a pick's, a
cut's), whose undo window runs from the gesture rather than from when the
toast is shown, goes ahead of every plain remark waiting and, with only
plain remarks waiting, interrupts one on screen, which comes back behind it
with a fresh window (#305). It waits behind every refusal, undo and toast
about the player's sounds in the queue, and a pick's receipt whose window closes while it waits is dropped, never said
after the pick can no longer be taken back (a cut's, `bank: true`, is still
said, its button retired). On screen it stays until its window closes, and
at least as long as a remark. ⌘Z does not go through the toast, so it takes
the pick back throughout.

The queue is `apps/web/toasts.js` (`createToastLane`, unit-tested in
`apps/web/tests/toasts.test.mjs`); read its rules before adding a toast. A
toast's element, its undo's button and its place on the line are
`apps/web/toast-view.js`'s (`createToastView`), the queue's `view`.

## ⌘Z

A teaching act with an undo window (a pick from EVOLVE or PATCH's TEACH, a
cut, a heard offer taken or passed on in PERFORM) registers how to take itself
back (`holdTakeBack` in `main.js`; PERFORM's through `noteUndo`) and
leaves when its window closes (PERFORM's is passed over then). A pass on an offer not heard teaches nothing,
and registers for PERFORM only. ⌘Z takes back the newest one at any level; only
with none left does it reach the bench's edit undo, and only in PATCH, or what
PERFORM's Back does, and only there (`perform.undo`, for the key and not for
⌘K's *Take back your last pick or cut*). Elsewhere it changes nothing and says
so, as ⇧⌘Z does everywhere but in PATCH. The sixth pick's refit is sent when
that pick commits (`settleFit`), so it keeps its window too, and never ahead of
the next pair: `placePair` asks for the table's sounds and deals the pair
after before it sends the refit.

## Modes

- `?film` hides what must not be on camera (the film's row in …).
- `?seed=N` (any whole number, taken modulo 2³² exactly; anything else is
  said in the console and ignored) is the session's random seed
  (`seedOverride` in `params.js`, unit-tested in `tests/params.test.mjs`
  with `?farm`'s `farmOverride`; read at boot, never saved).
  Without it every boot draws one from `Math.random`. The engine derives
  every stream from it (fills, pairs, evolution, PERFORM; a fit from it and
  its number of picks: ADR-001), so a fresh session with the same random
  seed deals the same pool at any farm width, under the same names however
  many sounds `playable` caught (`Engine::fix_names`), and what follows
  repeats when the same requests reach the engine in the same order. Its
  deals, while the pool fills at boot, keep to the fill's schedule and wait
  for their sounds, so how far the fill has got does not move them
  ([Deals while the pool fills](#deals-while-the-pool-fills)); a sound the
  player adds while it fills can. (A session with no seed in the address
  deals at once from the sounds that have joined, so its picks never wait
  for more to join.) Timing can still move each PERFORM walk,
  which takes its draw when it begins. A saved session comes back as it was
  saved; only what is dealt after boot follows it. A reset is a fresh start: Reset your taste and the booth's
  next visitor reload without `?seed` (`reloadAfresh`), keeping the rest of
  the address, so they deal a new pool. The page's own draws stay random on
  purpose: which side of the table a sound stands on (`placePair`), the warm
  start's nine cards (`warmSample` in `warm.js`, handed `Math.random`) and
  the sides of the keep-as-new comparison, each there against position
  bias. Nothing on screen names the random seed or says how a session
  began, and a seeded pair is still dealt at random by the engine, so the
  copy holds either way. A browser spec that boots through the shared
  fixture's `app.boot` and names no seed of its own seeds both
  (`tests/web/fixtures.js` `SEED`: `?seed=` and the page's Math.random, as
  the films seed it), so it starts from the same pool, warm start and sides
  on every run; the nightly flake hunt boots those unseeded. A spec that
  names its own `random:` seed keeps it.
- Booth mode (⌘K's *Booth mode*) plays itself when idle and hides links out of the
  instrument.
- `window.__aur` is the debugging handle; browser tests wrap `Worker` instead
  of relying on test-only hooks.

## References

- `apps/web/README.md` § Architecture
- [ADR-001](../decisions/001-one-random-stream-per-consumer.md),
  [ADR-002](../decisions/002-trees-serialize-in-declaration-order.md)
- [`testing.md`](testing.md) for the specs that pin these behaviours
