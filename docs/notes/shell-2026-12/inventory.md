# Every control in the app, before the new shell

A record of 2026-12-24, read from the code at `12219baf`: `main` at `3eada5f7`
plus the locks change. Nothing was run. Line numbers are that commit's.
[RFC-012](../../proposals/012-three-places.md) uses it as the list no function
may fall off.

**Columns**
- **⌘K**: "yes" means there is a command for it. A command tied to a level is listed only while you are at that level.
- **Phone**: "tap" means the same control, tapped.
- **Spec** (from grep and tracing, not from running the suite):
  - **P** = a spec presses it
  - **K** = a spec reaches it only by key or ⌘K
  - **R** = referenced, press not confirmed
  - **–** = no reference found

"Phone" means `(max-width:700px) and (min-height:501px)` (upright) or `(max-height:500px) and (max-width:999px)` (on its side).

## A. Inventory

### Menu bar (`index.html:101–168`)
| Label | Selector | What it does | Key | Phone | ⌘K | Spec |
|---|---|---|---|---|---|---|
| The bank (icon) | `#bank-btn` | Opens the bank sheet; shown only at 999 px and under | – | tap | no | P |
| AURACLE | `a.brand` (`shell.js:923`) | Goes to PERFORM; its lamp `#wm-lamp` lights while the model works | – | tap; the word goes at 400 px and under, the lamp stays | no (PERFORM is) | P |
| level name and line | `#where` | Display | – | hidden | – | asserted |
| ▶ film / "new to X? watch…" | `#fc-link` (`main.js:26225–26295`) | Opens the level's film | – | tap | "Watch ‹level› in depth" | R |
| × | `#fc-close` | Folds the film note | – | tap | no | P |
| stop | `#job-stop` (`main.js:4751`) | Stops a generation or ⚡ | – | tap | **no** | P |
| ▶/■ beside the sound in hand | `#inhand-play` (`main.js:19000`) | Plays the sound in hand | Space | tap; the name is hidden at 980 px and under | yes | P |
| TAUGHT n | `#taught` | Display; tooltip splits it | – | number only; no tooltip | – | R |
| MODEL ⌥ | `#model-btn` (`shell.js:151–175`) | Hold = model view while held; tap = keeps it up | hold ⌥ | tap or hold | yes | P |
| Find or do anything | `#cmdk-btn` | ⌘K's list | ⌘K, Ctrl K, ? | tap (glass only) | – | P |
| (two hidden file pickers) | `#import-input`, `#patch-import-input` | Opened only from ⌘K | – | via ⌘K | yes | P |

### Bank (`index.html:173–215`; rows at `main.js:9905–10075`)
On a phone everything here is behind `#bank-btn` first.

| Label | Selector | What it does | Key | Phone | ⌘K | Spec |
|---|---|---|---|---|---|---|
| (sheet handle) | `#bank-grab` (`shell.js:847`) | Tap, or pull down over 64 px, to close | Esc | tap or drag | no | – |
| pool / saved / presets | `.btab[data-bank]` | Switches bank | ←/→, Home/End | tap | **no** | P (`bankTab`) |
| Find a sound | `#bank-find` (`main.js:10402`) | Filters | Esc clears | tap | no (⌘K finds sounds itself) | P |
| ? | `#bank-tour-btn`, then `#tour-skip/-back/-next` | Walkthrough | – | tap | "What are the three banks?" | K; skip P, back/next – |
| (row) | `.bank-item[data-id]` | Opens the sound at this level | ↑↓, Enter, Space; [ ] steps | tap | sounds; previous/next | P |
| (name) | `.bi-name` (`main.js:10140`) | Double-click renames (Enter / Esc) | – | a double tap may; unverified | **no** | P (double click) |
| from ‹seed› | `.bi-from`, `.bi-cmp` | Opens Compare | c | swipe row left (`.bi-cmp`) | **no** | P; `.bi-cmp` – (c is pressed) |
| ▶/■ | `.bi-hear` | Plays | p (presets) | tap | no | P |
| ★, then five stars | `.bi-star`, `.star[data-s]` | Rates 1–5 | 1–5 | swipe left, ★ | **no** | P |
| save (floppy) | `.bi-save` | Saves or releases | m | swipe left | "Save the sound you're on" | P |
| cut | `.bi-kill` | Cuts | – | swipe left | "Cut the sound you're on" | P |
| (preset row) | `.preset-item[data-index]` | Opens the preset | ↑↓, Home/End, Enter, p (`main.js:10547`) | tap | sounds | P |
| REPLACED · generation N | `.bg-fold` | Folds that group | – | tap | no | P |
| RECORD AGAIN | `.kept-rec` (`takes.js:338`) | Records a kept sound again | Enter on the row | tap | "Record again: ‹name›" | P |
| Compare: ▶ seed, ▶ child | `#compare .cmp-hear` (`main.js:9363`) | Plays each | – | tap | no | P |
| Compare: × | `#compare-x` | Closes; so does a press outside | Esc | tap | no | – |

### PERFORM (`perform.js`)
| Label | Selector | What it does | Key | Phone | ⌘K | Spec |
|---|---|---|---|---|---|---|
| Share (icon) | `.pf-share` :573 | Opens the picture panel | – | tap | yes | R |
| Keep / Back (moved bar) | `.pf-keep` :4967, `.pf-back` :4968 | Make this home / glide back | ↵ / ⇧⌫ | tap | both, when moved | P |
| (the face) | `.pf-well` :4088 | Plays | Space | tap | play | R |
| XY | `.pf-xy-btn` :4046 | XY pad mode | Esc leaves | tap | yes | P |
| (XY field) | `.pf-xy-field` :4773 | Drag; double-click centers | arrows, ⇧ fine | drag | no | P |
| (x and y axis) | `.pf-xy select` | Picks each axis's control | – | tap | **no** | R |
| (stage icon) | `.pf-stage-btn` :4264 | Stage mode | ⇧F | tap | yes | P |
| Blend | `.pf-blend-in` :762–808 | home…B; only with an offer | arrows, Home | drag | **no** | R |
| arrange | `.pf-arrange` :4102 | Opens the palette | – | tap | yes | P |
| how it works, × | `.pf-why-btn` :3975, `.pf-why-x` | Shows the wiring | Esc | tap | yes | P |
| (control tabs in how it works) | `.pf-how-tab` :4011 | Picks a control | – | tap | no | P |
| controls / under the hood | `.lv-panes [data-pane]` :640 | Phone panes | – | tap (phone only) | no | P |
| (1–8 named controls) | `.pf-knob[data-i]` :1161–1240 | Drag to turn (⇧ fine) | arrows, Home, Enter sweeps, ? explains | drag; hold = explain | only "What does BRIGHT do?" | P |
| Wander | `.pf-wander` | Drag = amount; tap = freeze | Enter | same | "Freeze Wander" | P |
| (hood rows) | `.pf-hood-row` :3564 | Opens that knob in PATCH | Enter | tap, in the hood pane | **no** | R |
| Offer (reads Next with an offer) | `.pf-pad` :4971 | Grows a variant / passes and grows another | N | tap | yes | P |
| Peek | `.pf-pad` :4974 | Hold to hear B | hold B | hold | **no** | P |
| Take | `.pf-pad` :4975 | Takes B | ⇧↵ | tap | yes | P |
| Pass | `.pf-pass` :4978 | Passes | **none** | tap | yes | P |
| Palette: ×, ↑, ↓, ×, + | `.pp-x`, `.pp-up`, `.pp-down`, `.pp-hide`, `.pp-place` :4172–4206 | Close, move, hide, place | Esc | tap | no | P; `.pp-down` – |
| Velocity plays | `#pf-touch-sel`, `#pf-touch-depth` :1590–1640 | What velocity drives, how far | – | tap | **no** | R |
| Stage: ×, tap to play | `.st-leave` :4316, `.st-stage` | Leave / play | ⇧F, Esc | tap | – | P |

The 18 controls: Bright, Warmth, Air, Body, Thump, Heft, Snap, Punch, Round, Motion, Throb, Sway, Space, Distance, Haze, Grit, Bite, Lo-fi. The default six are Bright, Snap, Motion, Body, Grit and Space. At most eight are placed.

**Explain and the lesson** (`explain.js`)
| Label | Selector | How reached | Spec |
|---|---|---|---|
| ? | `.xp-chip` :565 | hover or focus; key ?; on touch hold the control | P |
| × | `.xp-x` :914 (answer), :1608 (lesson) | tap, Esc | – |
| (other controls) | `.xp-sw button` :925 | tap, ←/→ | P |
| hear it | `.xp-hear` :942 | tap | – |
| LEARN: what a filter does | `.xp-learn` :949 (Bright only) | tap, ⌘K from any level | P |
| Play … through it | `.xl-play` :1586 | tap, Space | R |
| (filter slider) | `.xl-filter` :1554 | drag, arrows, Home/End | P |
| back | `.xl-back` :1597 | tap | – |
| next / done | `.xl-next` :1601 | tap, Enter | P |

**Guide pill** `#guide .x` "Stop showing these" (PERFORM and PATCH, first visits): P; not in ⌘K.

### PATCH (`index.html:225–512`)
**Head**

| Label | Selector | What it does | Key | Phone | ⌘K | Spec |
|---|---|---|---|---|---|---|
| (next step chip) | `#nextstep` (`main.js:4774–4822`) | Goes to EVOLVE or TASTE, or breeds | – | tap | **no** | R |
| keep as new | `#rack-commit` | Commits the edit | – | tap | yes | P |
| pick the edit | `#improve-check` | Skips the comparison once | – | tap | **no** | P |
| undo to as opened ↺ | `#pt-revert` | Drops all edits | – | tap | yes | P |
| ⚡ evolve from this | `#rack-evolve` | Breeds from this sound | – | tap | yes | P |
| ▾ | `#pt-evolve-more` | Locks menu | ↑↓, Esc | tap | its items are | P |
| lock knobs / lock wiring / clear locks | `#lock-knobs`, `#lock-structure`, `#lock-clear` | – | – | tap | yes | P / R / P |
| stop evolving | `#pt-evolve-stop` (`main.js:18792`) | Stops ⚡ | – | tap | **no** | – |
| add module | `#pt-add` | Opens the catalog | / | tap | yes | P |
| new patch / clear / back to ‹name› | `#patch-new-btn`, `#patch-clear`, `#patch-back` (`patch.js:946–965`) | A patch from nothing | Esc = back | tap | yes | P |
| how to read this | `#pt-how` → `#pt-legend` | The legend | – | tap | yes | P |

**Foot and well**

| Label | Selector | What it does | Key | Phone | ⌘K | Spec |
|---|---|---|---|---|---|---|
| fit, −, + | `#pt-fit`, `#pt-zoom-out`, `#pt-zoom-in` | Camera | ⇧Home, ⌘−, ⌘= | tap; pinch | yes | P |
| (no button) | – | Fit what you're on / actual size | . / ⌘0 | ⌘K only | yes | key counts not matched to these |
| map | `#rack-map-btn` | Minimap | – | tap | yes | P |
| (minimap) | `#rack-map` (`main.js:16277`) | Drag moves; ⇧-click sets or clears a bookmark (`bmAdd` 16111) | ⇧1–9 jump | drag; **bookmarks: none found** | **no** | P |
| chain / compact / by hand | `#rack-layout` → `[data-layout]` | Layout | ↑↓ | tap | yes (three) | P |
| snap to grid, reset positions | `#rack-grid`, `#rack-reseed` | By hand only | – | tap | **no** | R |
| detail auto/full/compact | `#rack-lod` | Level of detail | – | tap | **no** | P |
| set aside n | `#tray-chip` → `#tray` | The shelf | Esc | tap | yes | P |
| (shelf item) ○, ✕ | `.t-jack`, `.t-x` | Drag back / discard | – | drag, tap | **no** | R / – |
| teach · n picks ▸ | `#pt-teach` (`main.js:7789`) | Opens the pair strip | Esc | tap | yes | P |
| ▶ A, ▶ B, pick a, pick b, ↻, ← back, ✕ | `#pd-a/-b`, `#pd-pick-a/-b`, `#pd-skip`, `#pd-back`, `#pd-fold` | The pair, in PATCH | – | tap | **no** | `#pd-a` and `#pd-fold` P; `#pd-back` –; rest R |
| ‹ n, n › | `#pt-edge-l/-r` | Goes to modules off that side | – | tap | no | R / P |
| (face at OUT) | `#rack-play` | Plays | Space | tap | play | P |
| ✕ (module in hand) | `.pick-chip-x` | Puts it down | Esc | tap | no | – |
| ▶ (module in hand) | `#pv-play` | Hears it at the lit socket | – | tap | no | P |
| reset positions (hint) | `#fh-reseed` | A stranded layout | – | tap | no | – |
| (the model's guess) | `.guess-plate`; × `.gp-skip`; `.gr-back` (`patch.js:640–715`) | Take, skip, back to OUT's guess | Enter, Delete, Esc | tap | **no** | P |

**Catalog** (`#nodebank`)

| Label | Selector | Reached by | ⌘K | Spec |
|---|---|---|---|---|
| ? → skip, back, next | `#nb-tour-btn`, `#nbt-*` | tap | yes (the ?) | K; `#nbt-*` – |
| ✕ | `#nb-collapse` | tap, Esc | no | P |
| (search) | `#nb-q` | /, Enter takes the first, ↓ into the list | no | K |
| (group fold) | `.nb-fold` | tap | no | – |
| (module) | `.nb-item[data-kind]` | click then a lit socket, drag, arrows and Enter | **no** | P |
| Add a filter | `.nb-inline` (`main.js:20756`) | tap | no | – |
| in this patch | `.nb-chip` | tap | no | R |

**On the rack** (`main.js:13780–14240`; keys at 18581–18770). None of this is in ⌘K except first and last module (Home, End).
- **⋯ menu** `.mod-menu-btn`: also right-click, 500 ms hold, F2 or ⇧F10. P. Rows (`main.js:17215–17405`):
  - replace with…, insert before…, insert after…, duplicate, set aside, bypass, modulate → ‹port›, probe this output / stop probing, what goes here? (Q), swap the two inputs, delete
  - a modulator's rows: replace with…, what goes here?, unplug this modulator
  - The specs press insert after, duplicate, set aside, delete and what goes here. They check that the other rows exist; for swap I found no reference.
- **Two choosers in the same menu element:** which input survives a delete (P), and "move it here" / "branch here" when a cable lands on a full socket (`main.js:22240–22262`; R).
- **Lock** ▢ `.mod-lock`: L is pressed; a press on ▢ itself is not confirmed. **Knob lock dot** `.lock-dot`: P.
- **Knobs** `[data-addr]`: drag, ⇧ fine, arrows. **Setting chips**: click cycles, ⇧ goes back, some drag. **Step bars**: drag.
- **Jacks**: drag, or tap out then in. P.
- **Plates** drag in the by-hand layout, ⇧ ignores the grid.
- **AUDIO IN and CAPTURE:** input menu `.ain-dev`, monitor `.ain-monitor`, new clip `.ain-clip`, allow input / ask again `.ain-ask`, record/stop `.take-rec`. All P.
- **Touch module sheet** `#module-sheet` (`patch.js:990–1330`): ✕ `.ms-x` P; slider `.ms-track` R; −/+ `.ms-step` P; choices `.ms-seg` P; lane buttons `.ms-lane-btn` P; remove module `.ms-rm` –; swipe handle `.ms-grab` –.

### EVOLVE (`index.html:515–643`)
| Label | Selector | What it does | Key | Phone | ⌘K | Spec |
|---|---|---|---|---|---|---|
| (small map) | `#ev-map` (`main.js:7902`) | Goes to TASTE | – | tap; gone with the keys up | TASTE is | P |
| ⇄ circuit / face | `#flip-a/-b` | Flips the card | – | tap | **no** | P / R |
| ↓ patch | `#promote-a/-b` (`main.js:17947`) | Opens it in PATCH | – | tap | **no** | P |
| ▶ play | `#play-a/-b` | Plays | 1 / 2 | tap | yes | P |
| pick a / pick b | `#choose-a/-b` | Picks | ← / → | tap, or swipe the card up (`main.js:8930`) | yes | P |
| (card body) | `#duel-a/-b` (`main.js:8880`) | Puts that sound in your hands | – | tap | no | P |
| another pair | `#skip-duel` | Deals again | N | tap; gone with the keys up | yes | P |
| evolve pool | `#evolve-btn` | Breeds; becomes the progress bar | – | same | yes | P |
| stop | `#evolve-stop` | Ends the generation early | – | tap | **no** | P |
| what each generation did, × | `#lineage-btn`, `#lineage-x` | The log | Esc | tap; gone with the keys up | yes | P |
| see what changed ▸ | `.teach-link` (`main.js:4615`) | Goes to TASTE after a refit | Enter | tap | no | P |

### TASTE and LEARNING (`taste.js`)
| Label | Selector | What it does | Key | Phone | ⌘K | Spec |
|---|---|---|---|---|---|---|
| (map) | `#taste-crt` :567–594 | Click opens a sound | arrows, Enter, Esc | tap | no | P |
| card: ▶ play, open | `#taste-plate .util-btn` :460 | – | Enter | the card shows on hover; tapping the map opens directly | no | P |
| sound / taste | `#taste-tog` | Colors by taste | – | tap | yes | P |
| ▶ replay | `#taste-tplay` | Replays your taste | – | tap | yes | R |
| (track) | `#taste-track` :706 | Scrubs | ←/→, Home/End | drag | no | P |
| where liking rises / what it weighs / its forecasts | `#view-learning .lv-panes` | Phone panes | – | tap (phone only) | no | P |
| replay | `#md-replay` | Replays the weights | R | tap | yes | K |
| (style chip): pick, name, ▶ | `.md-chip-pick/-name/-play` :849–895 | Show its weights, rename, hear | Enter | tap | **no** | P |
| all n weights | `#md-more` :1482 | Opens the rest on a narrow window | – | tap | no | – |
| copy as JSON / the math | `#md-copy`, `#md-math-btn` | – | – | tap | yes | P |

### Rail and keys bar (`index.html:741–844`)
| Label | Selector | What it does | Key | Phone | ⌘K | Spec |
|---|---|---|---|---|---|---|
| Learning, Taste, Evolve, Perform, Patch | `.rail-stop[data-level]` | Go there | ⌥5, 4, 3, 1, 2; ⌥ and arrows | upright: bottom bar | yes | P |
| Keys | `#keys-toggle` | Opens the keys drawer | – | tap (phone only) | no | P |
| Z, X | `#oct-down`, `#oct-up` | Octave | Z / X | tap (arrows shown) | yes | P |
| (keybed) | `#piano` (`main.js:6882`) | Plays | A–', ⇧ harder | touch, after Keys | no | P |
| arp 1/8 · 120 | `#arp-chip` | Opens KEYS ⋯ | – | upright: tap; hidden on its side | "Arp and tempo settings" | P |
| vol | `#vol` | Volume | arrows | drag | yes (focuses it) | P |
| midi | `#midi-ind` → `#midi-panel` | MIDI panel | – | inside KEYS ⋯ | yes | P |
| ● rec | `#rec-btn` | Records a WAV | – | tap | yes | R |
| keys ⋯ | `#keys-btn` → `#keys-pop` | The settings below | Esc | tap | its items are | P |
| hold / uni / arp / sync | `#hold-btn`, `#uni-btn`, `#arp-btn`, `#sync-btn` | – | – | tap | yes | P (uni R) |
| pattern, rate, tempo, range, gate, swing | `#arp-mode`, `#arp-div`, `#bpm`, `#arp-oct`, `#arp-gate`, `#arp-swing` | Only with ARP or SYNC on | – | tap | one command for all | rate and tempo P, rest R |
| glide / ⇕ tall / span / ◼ silence | `#glide`, `#bigkeys-btn`, `#key-span`, `#panic-btn` | – | – | tap | yes | R / P / P / R |

**MIDI panel** (`midi.js:440–570`): connect midi / play midi here; learn, cancel and clear on each of eight rows; "first knobs you turn claim free controls"; bend range. None are in ⌘K beyond opening the panel. Learn P, the rest not confirmed.

### Overlays, toasts and alarms
- **Warm start** `#warmstart`: nine cards `.warm-item` P, each ▶ `.wi-play` P, skip P, teach it `#warm-go` P, tour link –. In ⌘K as "Re-run the three-pick warm start".
- **Keep-as-new comparison** `#cduel` (`main.js:18960–18990`): play 1/2 –, this one ←/→ –, cancel Esc P, skip comparing P. It opens only from keep as new or ⚡.
- **Scope panel** `#scope-panel` (`index.html:977–1036`), **⌘K only**: mode, tap, FFT, window, color, corner, size, park, gain, floor, trigger, glow, freeze, ×. Specs open it and focus the first field; no setting is confirmed as changed.
- **Picture panel** `#image-panel`, from ⌘K or Share: what, scale, background, format, download, ×. Scale, format, what and download P; background –.
- **File drop** anywhere opens a patch (`main.js:25705–25715`): P.
- **Toast actions** (one per toast, `.toast-undo`, `main.js:4911`): not what I meant, open it, pick 3, what happened?, take it out, put it back, switch it back in, plug it back in, swap them back, don't count it, undo.
- **Alarm actions** (`#alarm`, `alarm()` at `main.js:5390`): try again (:1786), reload (:2813, :4441), start fresh (:2871), undo (:3657), ok (:5507), replace it / keep mine (:24451), download & reset / reset everything / keep it (:24499–24540). The storage-full sentence is `main.js:1782`.

### ⌘K only (no button on screen)
Download your taste, Open a taste file…, Download this patch, Download as a picture…, Open a patch file…, Scope & analyzer…, Re-run the three-pick warm start, Reset your taste…, Show measurements, Booth mode, New visitor (booth on; ⇧Esc), Keys and gestures ↗, Watch the films ↗, Cut the sound you're on (as a command), Fit what you're on, Actual size, first and last module.

⌘K's footer also has two links (author, source). Registrations: `main.js:26694–26853`, `patch.js:1602`, `taste.js:1622`, `explain.js:1706`, `shell.js:1500–1511`.

## 1. Reachable only by hover, long press, double-click, drag or a key
| What | How | On a phone |
|---|---|---|
| Rename a bank sound | double-click | a double tap may (`main.js:10146` accepts a second click); unverified |
| Center a PERFORM control, or XY | double-click; Home centers a control | none found, except dragging back |
| Sweep a control by ear | long press with a mouse, Enter | hold opens Explain, whose "hear it" plays the sweep |
| Peek | hold the pad or B | hold the pad |
| Model view on an EVOLVE card, bank row or TASTE map | long press (`shell.js:176–268`) | that is the phone route; MODEL is too |
| EVOLVE POOL's marks (seeds, may be replaced) | hover (`main.js:9129`) | none found |
| Catalog spec card | hover or focus | none confirmed |
| TASTE's sound card | hover, or arrow keys | none confirmed; a tap opens the sound |
| A weight's detail and map shading | hover or focus | a tap may focus it; unverified |
| Tooltips, including why a button is off | hover | none found |
| Minimap bookmarks | ⇧-click, ⇧1–9 | none found |
| Step the bank | [ ] | ⌘K |
| Accent a note; fine turns; free placement | Shift | none found |
| Set-aside item back in place | drag its jack | drag |
| Step bars, by-hand plates, TASTE's track, sheet handles | drag | drag |
| Bank row ★, save, cut, compare | hover on a desk | swipe the row left (`main.js:10425–10500`) |
| Dismiss a toast | phone only: swipe up | swipe up |

## 2. Shown only in some state
| State | What appears or changes |
|---|---|
| Offer growing or waiting | offer card `.pf-offer`, Blend; Offer reads Next; Peek, Take and Pass become enabled |
| Sound moved from home | `.pf-moved` with Keep and Back |
| PATCH edited | `#pt-editbar` |
| New patch | clear, back to; the catalog opens |
| Module or cable in hand | `#pick-chip`, lit sockets, `#rack-scroll.placing` |
| Something set aside / modules off a side / stranded layout | `#tray-chip` / `#pt-edge-*` / `#fit-hint` |
| A pair is dealt | `#pt-teach` |
| Breeding or ⚡ | `#job-slot` and stop, `#evolve-stop`, `#pt-evolve-stop` (only if stoppable), lamp, `#nextstep` text, bank marks |
| After a refit | "see what changed ▸" |
| Model view (`body.model-view`) | bank percentages, leans on controls, PATCH's belief line, worth chips and runners-up, EVOLVE's style and guess, TASTE forced to its taste side, tag `#model-tag` |
| Recording | `#rec-btn.lit`, `.take-rec` and `.kept-rec` read STOP |
| AUDIO IN permission | allow input / ask again; monitor and new clip |
| ARP or SYNC on | `#arp-chip`, `#arp-ctl`, `#keys-btn.lit` |
| MIDI | `#midi-ind` text (●, ○, ?, ·); connect / play midi here; Clear only on mapped rows |
| Stage / lesson | `html.st-on` / `html.xl-on`; both modal |
| Booth | `#booth-attract`, New visitor; the film chip is hidden |
| `?film` | the film chip is hidden |
| Measurements on | `html.engineer`: ids, signatures, budget |
| Taste history, two or more styles, narrow LEARNING | the track, the chips, all n weights. I did not check the exact style threshold |
| First visits | guide pill, warm start, film note, "pick 3" toast |
| Save failing, crash, unreadable session, runaway patch | `#alarm`, with `data-tag` save, crash, quarantine or vet |

## 3. How views are switched today
**The one mover** is `show(level, {chosen, focus})`, `shell.js:409`. In order it:
1. lands any move in flight
2. toggles `.leaving`, `inert` and `.on` on `section.view`
3. sets `body[data-level]`
4. calls `paintWhere` (:313) and `paintRail` (:333, which sets `aria-current="location"`)
5. saves `auracle-view` (:295) and calls `writeHash` (:303)
6. calls `host.levelChanged`

`settle` (:383) ends the move and marks `level-landed`.

**The app's side** is `showView` (`main.js:5654`) and `levelChanged` (`main.js:5659–5709`). `levelChanged`:
- puts down anything held, cancels waiting plays, closes Compare and Explain
- sets `currentView` and runs `guide.setLevel`, `perform.show/hide`, `patchView.shown/hidden` and `taste.setView`
- places toasts, points the film chip, and redraws EVOLVE

`showView` is called at `main.js` 4639, 4798, 4801, 4816, 6239, 7902, 17955, 26100 and `booth.js:268`.

**Ways in**
- Rail click (`shell.js:704`), and the rail's own arrow keys (:713).
- ⌥ with arrows or 1–5 (:736); the rules are `levelForKey` in `levels.js:89`.
- ⌥ or Ctrl and the wheel (:969), and a two-finger pinch (:1004), through `zoom` (:508). `nod` (:520) answers at an end.
- The wordmark (:923) and ⌘K.
- **Deep links** `#perform #patch #evolve #taste #learning`, with `#play` as an old name for PATCH (:932, `levels.js:75`). `start` (:618) uses the hash, then the saved level, then PERFORM.
- **History:** `replaceState` only, so Back leaves the app.
- **Phone tab bar:** the same `.rail` moved by the stylesheet (`style.css:8091–8154`), in the order Perform, Patch, Taste, Learning, Evolve, Keys. On its side a phone keeps the right-edge rail plus Keys.
- **Swipe between levels:** none found. PERFORM's and LEARNING's phone panes are a separate switch (`shell.js:274`, `data-pane` on the section).

**What other code depends on**
- `body[data-level]`: toasts over TASTE (`style.css:4947–4950`), the guide pill (:6621, :6636), `main.js:5083`.
- Body classes `bank-open`, `keys-open` (28 matches in the stylesheet), `model-view` (21), `model-quiet`.
- Root classes `st-on`, `xl-on`, `engineer`. `booth` is set at `main.js:6565`; I found no style rule using it.
- `#rail`, `.rail-stop`, `.rail-keys`, `.rail.traveling`, `.zoom-face.on`, `#where`.
- **Toast placement** measures fixed selector lists (`main.js:4987–5006`): `LANE_CONTROLS`, `LANE_HEADS`, `LANE_PICTURES`, `LANE_STRIPS`, `LANE_COLUMNS`, `RAIL_COLUMNS`. Moved headings or bars need these updated.
- `modalUp` (`main.js:241`) reads `[aria-modal=true]` and blocks level and pad keys. The Esc order is `escFloats` (:6934) and `escSteps` (:6978).
- The sound's face flies between levels using each level's registered `anchor` (`shell.js:80`).
- Storage keys: `auracle-view`, `auracle-model-view`, `auracle-guide`, `auracle-layout`, `auracle-lod`, `auracle-map`.
- **Outside the app:** `www/capture-screens.mjs:173`, `www/video/tools/footage.mjs:484`, `www/video/films/launch/gen_shots.py:102`, `measure_app.mjs:48` and `shots.json` in the same folder, `www/video/films/SCRIPTS.md:189`.
- **Decisions and docs that would change:** ADR-017 (level keys), ADR-018 (pad keys), ADR-009, `www/docs/src/keyboard.md`, `levels.md`, and `views/*.md`.

## 4. Specs (107 spec files)
| Selects by | Files | Count | Note |
|---|---|---|---|
| Id (`#…` in a string) | 99 | 2,371 matches | includes non-buttons; direct press on an id: 346 lines in 69 files |
| Visible text (`hasText` and similar) | 50 | 143 lines | includes sounds and toasts |
| … of which a button's text | 30 | 71 lines | broad pattern, may include a few non-buttons |
| `getByRole` | 4 | 9 calls | 8 with a name: 6 buttons, 2 menu items |

**The text kind**
- PERFORM's pads: 40 lines in 15 files (words matched: Offer 19, Next 11, Take 9, Peek 7). Renaming Take to "Take it" still matches a loose "Take"; anchored patterns such as `/^(Offer|Next)$/` break if those words change.
- PATCH menu rows: 21 lines in 10 files.
- Bank rows by sound name: 34 in 19. These don't depend on button words.
- Toasts and alarms: 33 in 15.
- ⌘K labels: 20 `runCommand` calls in 12 files, 12 `commandRow` calls in 4.
- `toHaveText` and `toContainText`: 657 lines in 79 files. I did not separate the ones that check button labels.

**Helpers in `tests/web/shell.js` that would change**
- `goLevel`: `.rail-stop[data-level]`, `aria-current`. 148 calls in 50 specs, plus 67 `app.level()` calls in 18 (`tests/web/fixtures.js:1260`); 67 files use one or the other.
- `landed`: `section.view.on`, `#rail` not `traveling`, `.zoom-face.on`.
- `openKeys`, `bankTab` (83 calls in 38 files), `modelView` (35 in 11), `openCatalog` (17 in 10): only if those controls move.
- `runCommand`, `commandRow` and `listWhole` depend on ⌘K alone.

**Specs that use `.rail-stop` directly** (20 files, 41 uses): `bank_row`, `bank_touch`, `bar_order`, `booth`, `cmdk`, `evolve_cards`, `evolve_truth`, `keys_for_the_platform`, `live_faces`, `model_view`, `patch_cables`, `patch_camera`, `perform_instant`, `perform_stage`, `perform_wire_time`, `responsive`, `shell_levels`, `shell_phone`, `shell_zoom`, `toasts_keep_clear`.

The heaviest navigation specs are `shell_levels`, `shell_zoom`, `shell_phone`, `phone_fits`, `bar_order`, `toasts_keep_clear`, `touch_gestures` and `keys_touch`. `docs/plans/008-the-shell.md` §2.6 and §5 list the hooks and test impact from the last move.

## 5. Tokens and button looks
**Tokens** (`www/brand/tokens.json`, generated into the top of `style.css`):
- **Type:** `--t-label` 11, `--t-value` 12, `--t-body` 14, `--t-voice` 17, `--t-title` 21, `--t-display` 52, `--t-canvas` 12, `--t-wordmark` 17, and four `--t-rack-*`.
- **Space:** `--s1` to `--s7` (4, 8, 12, 16, 24, 32, 48). **Radius:** `--r1` 4, `--r2` 8, `--r3` 14.
- **Motion:** `--d-press` 90, `--d-state` 180, `--d-move` 320, `--d-zoom` 620 ms; `--e-settle`, `--e-swap`.
- **Color:** grounds, raised faces (`--plate-*`, `--btn-*`), silk, green `--phos-a*`, amber `--phos-b*`, `--led-red`, opacity steps, about 90 app-only shades. No button-specific tokens beyond the faces, `--evolve-*` and `--ix-go-*`.

**There is no `.btn` base class.** I count about **70 separate base rules** for things you press. Treat that as a lower bound. They fall into six families:

| Family | Selectors (`style.css` line) |
|---|---|
| Raised | `.util-btn` 805 (most used; `.sq`, `.lit`, `.amber`), `.hw-btn` 2155 (`.play`, `.choose`, `.small`), `.pf-pad` 6031 (`.primary`, `.pf-pass`), `.perf-sel`/`.perf-num` 4056, `.nb-item` 3205, `.warm-item` 5018, `.ix-go` 4547 |
| Outlined | `.inspect-btn` 2080, `.toast-undo` 4965, `.pf-mv` 5706, `.pf-how-tab` 6331, `.xp-sw button` 6812, `.pp-b` 6305, `.ts-tog` 2359, `.cmdk-btn` 652, `.model-btn` 576, `.bank-btn` 7967, `.nextstep` 4374, `.nb-chip` 3444, `.kcap` 2671, `.pd-side` 4124, `.ev-map` 2020, `.ms-step` 7175, `.ms-lane-btn` 7918, `.ms-seg button` 7196 |
| Round | `.rail-stop` 1448, `.inhand-play` 545, `.pv-play` 3558, `.bank-tour-btn` 2907, `.xp-chip` 6710; `.pf-share` 5679 and `.st-leave` 6399 are `.util-btn` made round |
| Text only | `.pt-act` 7276, `.pt-cam` 7833, `.pt-mi` 7352, `.cm-item` 3021, `.pt-ed-btn` 7388, `.pf-disclose` 5877, `.ev-lineage-btn` 2126, `.md-disclose`/`.md-more` 2593, `.btab` 877, `.bg-fold` 1363, `.nb-fold` 3152, `.nb-inline` 3392, `.teach-link` 5549, `.pt-edge` 7607, `.pt-evolve-more` 7324, `.midi-ind` 4073, `.cmdk-it` 4188, `.ts-tplay` 2406, `.gr-back` 6985, `.lv-panes [role=tab]` 8655, `.fc-link` 738, `.job-stop` |
| Bare glyph | `.bi-acts button` 1169, `.bi-from` 1090, `.xp-x` 6784, `.ms-x` 7151, `.pick-chip-x` 3904, `.fc-close` 766, `.nb-collapse` 3067, `.guide .x` 6658, `.cmp-x` 4822, `.t-x` 3715, `.wi-play` 5043, `.md-chip-pick` 2469, `.md-chip-play` 2491, `.sheet-grab` 8062 |
| Drawn on the rack | `.ain-btn`/`.ain-dev` 1858, `.mod-menu-btn`, `.mod-lock`, `.guess-plate` 7013, `.gp-skip` 7072, `.out-play` 7570 |

- Six small-caps text buttons are nearly the same: `.pt-act`, `.pt-cam`, `.pt-ed-btn`, `.pf-disclose`, `.ev-lineage-btn`, `.md-disclose`.
- "Close" has eight rules of its own, plus `.util-btn` used as a close, with two glyphs (× and ✕).

ADR-011 asks for one component set, and that a new kind of control be drafted and approved before it is built.

## Not determined
- I ran neither the app nor the specs, so **R** and **–** mean "not found by reading", not "untested".
- Whether a double tap on a phone renames, centers a control or shows the hover cards.
- `perform.js` `setControl` counts by place on the panel, but `booth.js` lines 103–104, 336–339 and 351–356 use slots 6 and 7 for Blend and Wander. With a panel that isn't six long, booth mode may move the wrong control. Unverified.
- I did not read the lineage log's rows, the toast counter's rules, or the picture panel's code beyond its markup.
- Whether `.md-chip` styles beyond the shown few have another way in.
