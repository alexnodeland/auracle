# Reading and editing the rack

<p class="lede">The rack in PATCH's well is the patch itself, in signal order.
This page is about reading it, getting around it, turning its knobs, keeping an
edit as a new sound, and locking what you like before you breed from it.</p>

<!-- film:sounddesign --><!-- /film:sounddesign -->

<figure>
<img src="./img/rack-detail.webp" alt="Rack detail: filter, mix, compressor, and wavefolder modules with labeled knobs, among them cutoff 1.09 kHz, bal +6.4 dB, and ratio 11.6:1, joined by green audio cables and amber modulation cables ending in named destinations CUTOFF and THRESHOLD, with the mod envelope, hold and euclid modules that drive them below." loading="eager" width="560" height="300">
<figcaption><strong>Two cable colors, two meanings.</strong> Green carries
sound; amber carries modulation, and each amber cable says what it lands
on.</figcaption>
</figure>

## Reading it

**Green is sound. Amber is modulation, and the model’s mind.** That holds
everywhere in the instrument.

- **Modules** each have a title, on the right of their head the setting that
  says which kind of it they are (`saw`, `svf lp`; a click changes it), and
  all their knobs. Under a knob, its value in its own units (`840 Hz`,
  `24 ms`, `−6.0 dB`, `+12 ¢`, `8.23 Hz`), never as a fraction of its range,
  then its name; its travel and value are arcs. A setting that is not a knob
  (an octave) prints its value in the knob's place, over a dotted rule, and a
  click changes it. The amp's head draws its envelope from its four knobs as
  set. The selected module (the one you pressed on, or the keyboard stands on)
  shows its **⋯** menu and its **▢** lock on its top edge, at the right; any
  module shows them under the pointer, and every module does on a touch
  screen.
- **Jacks** are small rings. Their color is the kind of signal they carry, and
  only matching kinds connect. A module with two inputs names them beside the
  jacks, outside the module, by the cables that arrive (*a*, *b*; *carrier*,
  *mod*).
- **Audio cables** are green, curve from one module's output to the next
  one's input, and run left to right through the signal chain. Place a
  module [by hand](#layout) anywhere but clear to the right of the module
  that feeds it, and the cable between them runs backwards, drawn that way
  on purpose: out of the output, down below both modules, back under them
  and up into the input, in straight lines with rounded corners. A curve
  bowed wide enough to go back would balloon with the distance; this run
  reads the same at any length, and says at a glance that the cable goes
  backwards.
  Each carries light by its level: once an edit settles, the engine renders
  the phrase once more and measures every audio cable, and the brighter the
  cable, the louder the signal on it. A mark on its middle lights one, two or
  three bars: up to −6 dB, up to +6 dB, or louder (re 1 V; the levels patches
  really carry run from about −34 to +15 dB). A cable with nothing on it lights
  none. Point at the mark for the number, *measured at rest: −14 dB*. Until a
  new structure is measured its
  cables sit dim and its marks hollow, and after a knob turn the marks go
  hollow until the change is measured. While notes sound, the cables move at
  the level the live voice measures instead, and one with nothing on it stops.
- **Modulation cables** are dashed amber, and each one ends in a named
  destination under its module: `PITCH`, `THRESHOLD`, `MORPH`, `DEPTH` (one
  nothing is plugged into is drawn faintly until you point at the module). A modulation cable
  pulses at its modulator’s rate, so you can see a 0.2 Hz sweep before you
  hear it, and it says how far and how fast it moves the knob: *depth 25% ·
  0.51 Hz*, the module's mod depth and the modulator's rate as they sound now,
  **PERFORM**'s moves and **SYNC** included. A step sequencer's or a clocked
  modulator's pulses once a step. Past
  three times a second it holds still and leaves the rate to the words, since
  faster flashing can be harmful. One from an envelope or a follower, which
  doesn't repeat, never pulses, nor does one joining modulators that run at
  different rates. It is not measured, so it has no level mark and carries no
  light.
- **The last module** is always `ENV / OUT`: the amp envelope. Every patch has
  one, with a limiter before it that you can’t remove. Its lead runs to
  **OUT**, and past OUT stands the sound's [face](./faces.md), measured on its
  latest render; a click on it plays the sound.

The rack is fitted to its well when it opens, no larger than the size a
four-module patch opens at on a 1440 px screen, where every name and value
reads, and no smaller than the size each module's name reads at, as large as
the app's smallest text: a patch too big for the well at that size shows
where it starts, and the rest is a pan away (the well's edges count it, and
**MAP** shows all of it). Drawn smaller than its own size (a wide patch, a
narrow window, the catalog open beside it), **detail: automatic** prints each
module's name larger, and its setting once the readouts go: it leaves off the
values and labels that would print smaller than the rack's own smallest type;
every knob is still a control. Zoomed out by hand past where a knob is big
enough to grab, it leaves each module three of its knobs to read, not to grab,
so a large patch still says what it is until you zoom in. AUDIO IN's and
CAPTURE's buttons stay.

## Getting around

The camera's controls sit quietly in the well's bottom-left corner: **FIT**,
**−**, **+**, **MAP**, and the [layout's **▾**](#layout).

| | |
|---|---|
| **FIT**, or <kbd>⇧Home</kbd> | Fit the patch: all of it where its names read, or else where it starts |
| <kbd>.</kbd> | Fit what you’re on |
| <kbd>⌘0</kbd> (Ctrl 0) | Actual size |
| **−** / **+**, or <kbd>⌘−</kbd> / <kbd>⌘=</kbd> | Zoom out or in |
| <kbd>Ctrl</kbd> and the wheel, or pinch | Zoom at the pointer |
| The wheel, or a drag on bare canvas | Pan |
| <kbd>Space</kbd> and drag, or a middle-button drag | Pan from anywhere on the canvas |
| A cable, or a module from the catalog or SET ASIDE, dragged to an edge of the well | Pan that way, for as long as you hold it there |
| ‹ *n* and *n* › at the well's edges | How many modules lie past each side; a press brings the nearest in |
| **MAP** | Show the minimap, over the corner |
| <kbd>Shift</kbd>-click the minimap | Bookmark a spot |
| <kbd>⇧1</kbd>–<kbd>⇧9</kbd> | Jump to a bookmark |

Zoom runs from 0.30× to 2.50× by hand, and the rack fits its well when it
opens (from 0.65×, where a module's name reads at the app's smallest text, up
to 1.25×), clear of the well's top line, its foot, and the catalog while it is
open. Once you have moved the camera, by hand or with the keys (<kbd>End</kbd>,
the arrows, <kbd>.</kbd>), an edit to a patch that is too big to fit whole
leaves it where you put it; another sound opens where it starts.

### With the keyboard

<kbd>Tab</kbd> into the patch, then:

| | |
|---|---|
| <kbd>←</kbd> / <kbd>→</kbd> | The next module in signal order (the model's guess is one of them) |
| <kbd>↑</kbd> / <kbd>↓</kbd> | Into a module's modulators, and back out |
| <kbd>Home</kbd> / <kbd>End</kbd> | The first module, and the last (the amp, at OUT); from anywhere in PATCH |
| <kbd>PageDown</kbd> / <kbd>PageUp</kbd> | The rest of its line in the readout, and back, where the line scrolls (under the model view, on a touch screen, and in a narrow window) |
| <kbd>Enter</kbd> | Into the module's knobs (on the guess: add it) |
| <kbd>F2</kbd>, or the menu key | Its [⋯ menu](#the--menu) |
| <kbd>Delete</kbd> | Delete it (a two-input module asks which input survives) |
| <kbd>L</kbd> | Lock it, or unlock it |
| <kbd>/</kbd> | A module after it, from the catalog |
| <kbd>Esc</kbd> | Out of it |

Inside a module the arrows walk its knobs and buttons, <kbd>↑</kbd> /
<kbd>↓</kbd> turn a knob, and <kbd>Esc</kbd> goes back to the module.

## Turning knobs

1. Drag a knob up or down, or focus it and press <kbd>↑</kbd> and
   <kbd>↓</kbd>. Hold <kbd>Shift</kbd> for fine.
2. Click a named setting (`saw`, `square`, `−2 oct`) to cycle it, or reach it
   with the keyboard and press <kbd>Space</kbd> or <kbd>Enter</kbd> (with
   <kbd>Shift</kbd>, it goes back).
3. Press <kbd>⌘Z</kbd> (Ctrl Z) to undo, and <kbd>⇧⌘Z</kbd> to redo.

While you drag, you hear every value the knob passes through. A step
sequencer’s bars are knobs too: press one where you want the step and drag
([the step sequencer](./wiring.md#the-step-sequencer)).

A knob always shows the value you last set, and a mark where it was when the
sound was kept, once you have turned it. Once you turn it here, PERFORM
plays from your value too ([opening the
circuit](./views/perform.md#opening-the-circuit)).

```admonish info collapsible=true title="How it works: when an edit reaches the sound"
Knobs, and the octave and wavetable selectors, reach the instrument as you
move them. A structural edit re-patches it as soon as the engine has made the
edit. Any other selector (a VCO’s wave, say) re-patches it once the engine has
rendered the patch again, a fraction of a second later and longer while the
engine is busy, because that render measures the level the new sound plays
at. Held notes keep sounding through it.

The patch is rendered and checked again before it can play its phrase, so a ▶
pressed before then waits for it, then plays the edit. So does
<kbd>Space</kbd>, at any level. Edits reach the engine
in the order you make them. On a busy machine the next waits its turn: its
module is outlined, and the caption under the name says *1 edit waiting*.

<kbd>⌘Z</kbd> undoes the last thing you did, even if the engine hasn’t
finished it yet.
```

## Keep an edit as a new sound

1. Change the sound.
2. Press **KEEP AS NEW**.
3. On the card that opens, **WHICH WOULD YOU REACH FOR?**, play **A** and
   **B** with **▶ PLAY** (or <kbd>1</kbd> and <kbd>2</kbd>).
4. Press **THIS ONE** under the one you’d reach for (or <kbd>←</kbd> or
   <kbd>→</kbd>).

The card holds your edit and the original in a random order, unlabeled.
Either answer teaches the model, and picking the original teaches it most. The
receipt names the new sound and says which side was yours: *Kept Warm Wash 2
as new: A was your edit, and you picked it.* The new sound is named for what it
now is, so its name can differ from the original’s, and the original stays in
the bank as it was. Until you keep an edit, it comes back with its sound on your
next visit ([your data](./your-data.md#what-is-kept)). Nothing replaces the new sound until it has been in a pick
after this one ([the bank](./bank.md#a-sound-you-keep-as-new-is-safe-until-its-been-in-a-pick)).

Pressed while your last turn of a knob is still on its way to the engine,
KEEP AS NEW waits for it, so what is kept is what you hear: the job slot in
the menu bar says *keeping your edit first…*, with the lamp lit (on a
phone held upright, the lamp alone, and a tap on it says the words), until the edit lands, and then KEEP AS NEW goes on as if you had pressed it then. ⚡
EVOLVE FROM THIS on an edited sound waits the same way, and says the same.

- **CANCEL**, or <kbd>Esc</kbd>, closes the card and keeps nothing. Your edit
  stays open.
- **SKIP COMPARING** keeps the edit as new and teaches nothing.
- **PICK THE EDIT**, ticked before you press KEEP AS NEW, skips the card once:
  it keeps the edit as new and tells the model you’d pick it, without hearing
  the two side by side. Then it unticks itself. [LEARNING’s forecasts](./views/learning.md#its-forecasts)
  grades the edits you heard and the ones you asserted apart.

**⚡ EVOLVE FROM THIS** on an edited sound asks the same question before it
breeds, and canceling it cancels the breeding too. With nothing changed, KEEP
AS NEW stays disabled, and its tooltip says *Nothing to keep yet: turn a knob
first*.

```admonish tip title="Hit targets are bigger than they look"
A knob’s whole face is grabbable, including under its ticks and value arc, and
a jack’s ring answers across its full diameter.
```

## Layout

The layout's **▾**, in the well's corner, names the layout you’re in and opens
a menu:

| | |
|---|---|
| **chain** | The signal path on one baseline (the subtitle says *in signal order*) |
| **compact** | The same path, packed tight |
| **by hand** | Yours. Drag a module by its face and it snaps to the grid; hold <kbd>Shift</kbd> to place it freely |
| **snap to the grid** | Pin every module where it sits, on the 24 px grid. This is how you start arranging a bred patch by hand |
| **reset positions** | Throw away the hand positions, and lay the patch out along the signal chain again |
| **detail** | **automatic** leaves off labels too small to read (names and settings print larger), and leaves three knobs to read on modules too small to grab; or force **full** or **compact** |

**snap** and **reset** act only on a layout by hand. Positions are kept for each patch,
survive a reload and a ⚡ generation, and travel in a downloaded patch file. If
a hand layout has spread past what the frame can show, **SNAP** lays it out
again from the signal chain instead.

## Locks, and evolving from here

1. Lock what you like:
   - click a knob’s **lock dot** (it shows on hover and focus) to lock that
     knob, or press <kbd>L</kbd> on it;
   - select a module and press <kbd>L</kbd>, or click its **▢**, to lock the
     whole module; a locked module's edge is solid amber;
   - in **⚡ EVOLVE FROM THIS**'s **▾**, press **LOCK KNOBS** to keep the sound
     you have and let ⚡ add movement to it, or **LOCK WIRING** to lock the whole
     structure.
2. Press **⚡ EVOLVE FROM THIS**.
3. Play the child when it lands at the top of the bank.

Breeding then changes everything except what you locked. **CLEAR LOCKS**, in
the same ▾, releases them all.

What each lock holds:

- **A knob you lock** keeps its value, and its module stays, or is swapped only
  for one that has the same knob. A filter whose cutoff is locked stays a
  filter; many modules have a *mod depth*, so a lock on that alone lets one
  become another.
- **A module you lock** stays, with its knobs. **LOCK WIRING** holds every
  module.
- **LOCK KNOBS** holds every knob and every module, and leaves one thing free:
  the empty modulation slots, with the *mod depth* of each. So ⚡ can only add
  something that moves the sound, such as an LFO, and set how far it goes. When
  it finds nothing it looks again, up to three times in all. A sound with no
  empty slot has nowhere to add anything. The child keeps your locks, but what
  ⚡ added to it isn’t locked: press LOCK KNOBS again to hold that too.

With LOCK KNOBS and LOCK WIRING both pressed, nothing is left to change. To
breed a few knobs and nothing else, press both, then unlock those knobs.
PERFORM’s OFFER keeps to the same locks.

When ⚡ finds nothing, or only a patch that plays exactly the same audio, it adds
nothing to the bank and its toast says the sound *came back unchanged*. With
everything locked on a sound that has no empty slot, it says *No empty
modulation slot to add to. Unlock a knob or a module, then try again.* A sound
with something random in it (NOISE, S&H RAND) can still come back as a new one
you can’t tell from it: its noise can fall another way when the patch changes.

The button reads **⚡ EVOLVING…**, and the job slot in the menu bar shows
*⚡ evolving Soft Pad* with **STOP**, which drops the walk and adds nothing;
⚡'s ▾ has **STOP EVOLVING** too. On a phone, where the menu bar has no room
for the words or **STOP**, it shows ⚡ alone, and a tap on the lit lamp after
the wordmark shows the words with **STOP**.
The rack, the bank, and the pairs go on answering while it walks. When the
child lands it becomes the sound you're playing by itself only if nothing has
changed under your hands since the press: you're still on the sound ⚡
started from, unedited, you haven't opened another, and nothing is sounding
(no notes held or latched by HOLD or the arp, no ▶ phrase playing, no input
you're monitoring).
Otherwise it waits at the top of the bank, and its toast says why (*your
edits are still open*, *Soft Pad is still the sound in hand*, *what you’re
playing goes on*) with an **OPEN IT** button.

⚡ and **EVOLVE POOL** take turns. While a generation breeds, ⚡ is disabled
and its tooltip says why; while ⚡ walks, EVOLVE POOL waits the same way.

```admonish info collapsible=true title="How it works: what a lock holds"
⚡ is one walk from the sound you’re playing, and the engine counts it as a
generation of its own. It runs on the render farm. With no render farm (a
single-core machine, `?farm=0`, or no worker free to take it), it runs in the
engine itself. There it can’t be stopped, and the job slot shows no STOP.

A lock is a set of exact addresses in the patch. The search treats the value
at each one as given, as it would something it had seen, and never proposes
another: every step it takes is on something you left free. It also rules out
any patch without a locked address, which is what holds the module there.

One limit: a structural change can grow a brand-new address inside a locked
module, because no lock was set on it. A lock is a promise about addresses, not
about everything under them. [Locks](../reference/search/locks.html)
in the reference has the rule.
```

## The ⋯ menu

The selected module’s **⋯** (or right-click any module, hold a finger on it,
or press <kbd>F2</kbd> on it). It opens inside the well, upward when there is
no room below, so it never covers the readout at the well's foot. Taller than
the well, it is cut to the well's height and its list scrolls:

| | |
|---|---|
| **replace with…** | Another module in this socket. It keeps what feeds it |
| **insert before…** | A new module between this one’s input and it. Grayed on a source, which has no input |
| **insert after…** | A new module between this one and what it feeds |
| **duplicate** | A second one in series, with the same settings. Grayed on a source |
| **set aside** | Leaves the socket [empty and silent](#empty-sockets). Drag it back any time |
| **bypass** | The input passes straight through. Grayed on a source |
| **modulate → *destination*** | Opens the catalog at the modulators, for this module’s modulation input. Only on a module that has one |
| **probe this output** | A little scope on the out ○: the patch rendered as if it ended here |
| **what goes here?** (<kbd>Q</kbd>) | The model's guess for this place: after it, on its modulation slot, or in it if the socket is empty. Drawn there, dashed amber; <kbd>Enter</kbd> adds it ([the guess](./views/play.md#the-well)) |
| **swap the two inputs** | On the six two-input modules only |
| **delete** | Below a rule, in red. A source leaves its socket empty |

**replace with…**, **insert…**, and **modulate** hand off to the
[catalog](./wiring.md) with the socket already chosen and lit, so there is one
list of modules in one place. A modulator’s own ⋯ has three rows: **replace
with…**, **what goes here?** (the guess for its module's slot) and **unplug
this modulator**.

Anything you bypass or delete is set aside rather than disappearing (**SET
ASIDE n** at the well's foot), and stays there across a reload.

## Empty sockets

Unplug a cable, set a module aside, delete a source, or move a source into
another socket, and the socket it leaves is **empty**. It shows as a small dashed module titled
*empty*, it’s listed as *empty* under **IN THIS PATCH**, and it’s silent. On
one side of a mix, only that side goes quiet.

If the empty socket was the patch’s only source, the whole patch is silent.
The subtitle under its name says *silent: nothing reaches the output*, the
face at OUT and **KEEP AS NEW** wait for a source, and the line above the well
says *nothing to rate: no source reaches the output*.

1. Pick any source in the catalog. The empty socket is the one already
   chosen.
2. Place it, or press <kbd>⌘Z</kbd>, and you hear the patch again.

The model hears an empty socket too: *empty sockets* is one of the qualities
it weighs.

## Downloading a patch

In [⌘K](./levels.md#k-find-anything), *Download this patch* writes a patch file, and *Download as a
picture…* draws the rack as a PNG or SVG, at a size and background you choose.
The picture carries the patch inside it: open an Auracle PNG or SVG with
*Open a patch file…*, or drop it on the window, and you get the same sound
back.

## What to try next

- Lock a module you like and press ⚡ EVOLVE FROM THIS a few times.
- Hold <kbd>⌥</kbd> (the [model view](./views/play.md#the-model-view-in-patch)),
  and see which kinds of module your taste leans toward.
- [Wiring and the catalog](./wiring.md): add a module, or rewire one.
