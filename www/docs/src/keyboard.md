# Keyboard and MIDI map

<p class="lede">Every key and MIDI message Auracle answers to, in one place.
In the app, <kbd>⌘K</kbd> lists every command with its key beside it.</p>

The keys below use the Mac’s ⌘ and ⌥. On Windows and Linux, use Ctrl where
you see ⌘ and Alt where you see ⌥: <kbd>⌘Z</kbd> is Ctrl Z and <kbd>⌥↑</kbd>
is Alt ↑, and the app shows them that way there.

## The places

Perform, Evolve and Taste are three places in one space around the sound you’re
playing. The bar with their names shows where you are, and a click on one goes
there; a switch beside it holds the two halves of Perform (**Controls**,
**Patch**) and of Taste (**Map**, **Learning**). Zoomed out is Taste (the sound
among all sounds), and past it Learning; zoomed in is Patch (what the sound is
made of); and Evolve is beside Perform. The app opens at Perform, or where you
were last time.

| | |
|---|---|
| <kbd>⌥↑</kbd> / <kbd>⌥↓</kbd> | Zoom out / in: Patch, Perform, Taste, Learning. From Evolve, out goes to Taste and in to Patch. At either end the bar nods and nothing else moves |
| <kbd>⌥←</kbd> / <kbd>⌥→</kbd> | The place to the left / right in the bar: Perform, Evolve, Taste, each at its first half |
| <kbd>⌥1</kbd>, <kbd>⌥2</kbd>, <kbd>⌥3</kbd> | Perform, Evolve, Taste, from anywhere. Pressed where you are, <kbd>⌥1</kbd> changes between Perform and Patch and <kbd>⌥3</kbd> between Taste and Learning; <kbd>⌥2</kbd> does nothing more |
| <kbd>⌥</kbd> and the wheel | Zoom: up in, down out, one step a turn, anywhere on the stage (over the rack in Patch too). Over a list or a panel that can still scroll that way, such as Patch's catalog, they scroll it instead, and the model view stays up |
| <kbd>Ctrl</kbd> and the wheel, or a trackpad's pinch | Zoom the same way, except over the rack in Patch, which they zoom instead |
| Two fingers on a touch screen | Spread to zoom in, pinch to zoom out. Two that start on the rack in Patch don't move you, and neither does one that is already turning something: a control, the XY pad, the switch to an offer |
| A click or a tap on a place | The same as its key. The bar is at the foot of a window held upright |
| Hold <kbd>⌥</kbd> | [The model view](./reading-the-model.md#the-model-view) while you hold it: what the model believes, over what you see. **The model view** in the header’s **⋯** keeps it up, across a reload too, and so does a tap on **MODEL** beside it on a tablet or a phone on its side, where there is room for it; <kbd>Esc</kbd> ends it once nothing nearer is open (a press closes the nearest thing first, wherever you are) |

They work with a knob or a list focused. A held <kbd>⌥</kbd> shows the model
view after a moment; a key pressed while it is down (<kbd>⌥↑</kbd>, say) is
that key instead, and the model view doesn’t come up. In a text field they stay the
field’s: on a Mac <kbd>⌥←</kbd> there moves by a word, and on Windows and Linux
Alt ← is the browser’s Back, so it can leave the page from a field (elsewhere
the app takes it). With a modal dialog up (the warm start, ⌘K’s list, stage
mode, a lesson) they do nothing; a panel that leaves the page usable (MIDI,
**KEYS ⋯**, the scope’s settings, Compare) doesn’t stop them. Clicking a place
or a half puts the keyboard there. If you reach the bar or the switch
with <kbd>Tab</kbd>, <kbd>←</kbd> and <kbd>→</kbd> walk it, and <kbd>Home</kbd>
and <kbd>End</kbd> go to its ends.

A move carries the face of the sound you’re playing from where it was
drawn to where it is drawn next: large on Perform, the face at **OUT** in
Patch, its mark on Taste’s map, its ring on Learning’s, and the card in
Evolve that holds it, if one does. Where it isn’t drawn (an edited
sound has no mark on the map), the face fades instead of flying, and while
the sound is still on its way to you (just opened, or an edit not yet
rendered) where you were fades into where you’re going. With reduced motion set on
your system every move is instant.

## Notes

The home row plays the white keys, and the row above it the black keys:

```text
black:    w  e     t  y  u     o  p
white:  a  s  d  f  g  h  j  k  l  ;  '
```

| | |
|---|---|
| <kbd>a</kbd> <kbd>w</kbd> <kbd>s</kbd> <kbd>e</kbd> <kbd>d</kbd> <kbd>f</kbd> <kbd>t</kbd> <kbd>g</kbd> <kbd>y</kbd> <kbd>h</kbd> <kbd>u</kbd> <kbd>j</kbd> <kbd>k</kbd> <kbd>o</kbd> <kbd>l</kbd> <kbd>p</kbd> <kbd>;</kbd> <kbd>'</kbd> | Play notes |
| <kbd>Shift</kbd> and a note key | The note, harder: an accent. In Perform, <kbd>⇧F</kbd> is stage mode instead (below) |
| <kbd>z</kbd> / <kbd>x</kbd> | Octave down / up |

```admonish note
Note letters stop only while a text field or a drop-down has focus, or ⌘K’s
list is open, so typing a name doesn’t play a melody. Everywhere else they play, even with a button or
knob focused, which is why the save key is <kbd>m</kbd> rather than
<kbd>s</kbd>. Two letters are the exception, where something focused uses
them: <kbd>p</kbd> in the presets list plays the preset, and <kbd>L</kbd> on a
module or a knob in Patch locks; neither plays its note then. Perform’s drop-downs (the XY
pad’s axes, and **Velocity plays** in Arrange) hand the keys back as soon as
you choose, unless you are stepping through them with the arrow keys.
```

## Everywhere

| | |
|---|---|
| <kbd>Space</kbd> | Hear the sound you’re playing as it stands on the rack: your edits in Patch, and what you kept or took in Perform, without a control turned since or Wander’s drift. The ▶ beside the sound’s name at the top does the same. Pressed while an edit is on its way, it plays once the edit lands: that ▶ wears a dotted ring, and outside Patch *▶ waiting for the edit…* stands in for the sound’s name until then (on a phone, the ring alone, and a screen reader hears the words). It plays with a knob or a Perform control focused. |
| <kbd>[</kbd> / <kbd>]</kbd> | Step through the bank |
| <kbd>1</kbd>–<kbd>5</kbd> | Rate the sound you’re on |
| <kbd>m</kbd> | Save the sound you’re on |
| <kbd>⌘Z</kbd> | Take back your last pick or cut while its seven seconds last, wherever you are; an offer you heard and then took or passed on is a pick. Otherwise, in Patch, undo an edit, and in Perform go **Back** to the last sound you kept; elsewhere it changes nothing and says *Nothing to undo here. Edits undo in Patch.* |
| <kbd>⇧⌘Z</kbd> | In Patch, redo an edit |
| <kbd>⌘K</kbd> | [The one list](./levels.md#k-find-anything): every command, with its key, and every sound, found by typing. <kbd>⌘K</kbd> again or <kbd>Esc</kbd> closes it |
| <kbd>?</kbd> | What the Perform control under the pointer, or in focus, does (its figure); anywhere else, ⌘K’s list |
| <kbd>Esc</kbd> | Close a dialog, put Perform’s palette away, or put down a module you picked up: one thing a press, so an open menu or sheet goes first, and a tapped [model view](./reading-the-model.md#the-model-view) goes last. In Patch it walks out one thing at a time: a menu or panel, a knob, the module, the catalog, then a new patch |

## In ⌘K’s list

| | |
|---|---|
| Type | Narrow the list: a name’s start ranks first, then a word’s start, then the letters anywhere |
| <kbd>↑</kbd> / <kbd>↓</kbd> | Choose a row |
| <kbd>↵</kbd> | Do it (or click it). With nothing found it does nothing, and what you typed stays |
| <kbd>Tab</kbd> | Between its field and the two links at its foot (the author, the source) |
| <kbd>Esc</kbd>, or <kbd>⌘K</kbd> | Close it, with the focus back where it was |

Everything else you press while it is open goes into its field: no note
plays, and you stay where you are. [One space](./levels.md#k-find-anything) says what
it lists.

## In Evolve

| | |
|---|---|
| <kbd>1</kbd> / <kbd>2</kbd> | Hear A / B |
| <kbd>←</kbd> / <kbd>→</kbd> | Pick A / B, from the moment you click Evolve in the bar |
| <kbd>n</kbd> | Another pair: N means next, as it does in Perform |
| <kbd>⌘Z</kbd> | Take back your last pick, the sixth included, within seven seconds |

## Patch's canvas

| | |
|---|---|
| <kbd>⇧Home</kbd> | Fit the patch (the corner's **FIT**), with the canvas in focus or nothing in focus |
| <kbd>.</kbd> | Fit what you’re on |
| <kbd>⌘0</kbd> | Actual size |
| <kbd>⌘−</kbd> / <kbd>⌘=</kbd> | Zoom out / in (the corner's **−** and **+**) |
| <kbd>Ctrl</kbd> and the wheel, or pinch | Zoom at the pointer |
| The wheel, or a drag on bare canvas | Pan |
| <kbd>Space</kbd> and drag, or a middle-button drag | Pan from anywhere |
| <kbd>Shift</kbd>-click the minimap | Bookmark this spot |
| <kbd>⇧1</kbd>–<kbd>⇧9</kbd> | Jump to a bookmark |
| <kbd>/</kbd> | Open the catalog, in its search (**ADD MODULE**) |

## Patch's modules

<kbd>Tab</kbd> reaches the patch as a single stop. On a module:

| | |
|---|---|
| <kbd>←</kbd> / <kbd>→</kbd> | The next module in signal order, left to right as drawn; the model's guess is one of them |
| <kbd>↑</kbd> / <kbd>↓</kbd> | Into a module's modulators, and back out (the nearest module below or above) |
| <kbd>Home</kbd> / <kbd>End</kbd> | The first module, and the last (the amp, at OUT); from a knob too, or with nothing in focus. A slider (**VOL**), a menu, the catalog's rows and a dialog keep their own <kbd>Home</kbd> and <kbd>End</kbd> |
| <kbd>PageDown</kbd> / <kbd>PageUp</kbd> | The rest of its line in the readout, and back, where the line scrolls (under the model view, on a touch screen, and in a narrow window) |
| <kbd>Enter</kbd> | Into its knobs and buttons. On the model's guess: add it |
| <kbd>F2</kbd>, or the menu key | Its structure menu (⋯) |
| <kbd>Delete</kbd> | Delete it; a two-input module asks which input survives. On the guess: skip it |
| <kbd>L</kbd> | Lock it, or unlock it |
| <kbd>Q</kbd> | What goes here? The model's guess for its place: after it, on its modulation slot, or in it if the socket is empty (on a modulator, its module's slot). The guess takes the focus when it lands, unless you have gone into a module's knobs since: <kbd>Enter</kbd> adds it, <kbd>Delete</kbd> skips it, <kbd>Esc</kbd> goes back to the guess for the output |
| <kbd>/</kbd> | A module after it, from the catalog |
| <kbd>Esc</kbd> | Out of it |

Inside a module:

| | |
|---|---|
| <kbd>←</kbd> <kbd>→</kbd> | Move between its controls: its knobs, then its buttons (AUDIO IN’s input, **MONITOR** and **NEW CLIP**; CAPTURE’s **RECORD**). They stop at the module's ends |
| <kbd>↑</kbd> / <kbd>↓</kbd> | Turn the focused knob; a run of presses is one undo step |
| <kbd>Shift</kbd> and <kbd>↑</kbd> / <kbd>↓</kbd> | Fine |
| <kbd>Space</kbd> or <kbd>Enter</kbd> / <kbd>⇧</kbd> and either | Cycle the focused setting (a wave, a filter mode) forward / back. A click leaves no focus on a setting, so Space after a click plays. |
| <kbd>Space</kbd> or <kbd>Enter</kbd> on a button | Press it (AUDIO IN’s input opens its menu) |
| <kbd>L</kbd> | Lock the focused control |
| <kbd>Esc</kbd> | Back to the module |

Elsewhere on the page <kbd>Space</kbd> plays the sound, a knob or a module
focused included. The menus in Patch's head and corner (⚡'s ▾, the layout's
▾) walk with <kbd>↑</kbd> <kbd>↓</kbd> and close with <kbd>Esc</kbd>.

## The bank

The bank’s tabs are one stop: <kbd>←</kbd> and <kbd>→</kbd> (and
<kbd>Home</kbd>, <kbd>End</kbd>) show the next one as they move. **Find a
sound** is the next stop (<kbd>Esc</kbd> clears it, and nothing typed there is
a note), then the walkthrough’s **?**, and then the list, a single stop:

| | |
|---|---|
| <kbd>↑</kbd> <kbd>↓</kbd> | Move the cursor |
| <kbd>Enter</kbd> | Open the sound |
| <kbd>1</kbd>–<kbd>5</kbd> | Rate it |
| <kbd>m</kbd> | Save it |
| <kbd>c</kbd> | Compare a bred sound with its seed |
| <kbd>Enter</kbd> on a sound kept safe | **RECORD AGAIN** (and **STOP**). Past the pool’s last row, the cursor reaches the [sounds kept safe](./playing-through.md#record-into-it-capture) |

In **PRESETS** the cursor keys work the same, <kbd>Home</kbd> and
<kbd>End</kbd> jump to the first and last row, <kbd>Enter</kbd> opens the
preset, and <kbd>p</kbd> plays it.

## The catalog

| | |
|---|---|
| <kbd>/</kbd> | Open the catalog in its search |
| <kbd>Tab</kbd> | Reach its groups: one stop per group |
| <kbd>↑</kbd> <kbd>↓</kbd> | Walk the modules |
| <kbd>Enter</kbd> | Pick one up. It is now in your hand |
| <kbd>↑</kbd> <kbd>↓</kbd> (or <kbd>←</kbd> <kbd>→</kbd>) | Then walk the lit sockets, each one announced |
| <kbd>Enter</kbd> | Place it |
| <kbd>Esc</kbd> | Put it down; again, close the catalog (in the search, it clears it first) |

The search finds a module by sound as well as by name: *grit*, *vowel*,
*sidechain*, *wander*.

## Gestures

| | |
|---|---|
| Drag a knob | Change it; you hear it at once |
| Click a named setting | Cycle it (`saw`, `square`, `−2 oct`) |
| Drag from an **out** jack | Pull a cable; every input it can go into lights up |
| Drag a wired **in** jack off its socket | Unplug it. The chain is set aside (**SET ASIDE n** at the well's foot), and the socket goes quiet |
| Drag from the **SET ASIDE** shelf (or the catalog) onto a lit ○ | Put it back |
| Press on a module's bare panel | Select it: its ⋯ and ▢ show, and the readout names it |
| Click **⋯** on the selected module, or right-click any | replace with…, insert before…, insert after…, duplicate, set aside, bypass, modulate → *destination*, probe this output, swap the two inputs, delete |
| Click **▢** on the selected module | Lock the module, so breeding can’t touch it |
| Click a knob’s lock dot | Lock that knob |
| Drag a module by its face | Move it (on a layout by hand); <kbd>Shift</kbd> to ignore the grid |
| Click the face at OUT | Play the sound |

## In Perform

The pads’ keys, printed on each pad:

| | |
|---|---|
| <kbd>n</kbd> | **Offer**: grow a variant of this sound. While there is an offer, pass on it and bring the next |
| Hold <kbd>b</kbd> | Hear all of the offer while the key is down; let go, and you hear what the switch under the two faces is at |
| <kbd>⇧↵</kbd> | **Take it**: make the offer your sound. Not from a focused button, link or drop-down, where Enter is theirs |
| <kbd>↵</kbd> | **Keep**: make the sound home, once it has moved. Only with nothing focused: a control you reached with <kbd>Tab</kbd> keeps its own Enter. A turn with the mouse or a finger leaves nothing focused, so ↵ keeps straight after it |
| <kbd>⇧⌫</kbd>, or <kbd>⌘Z</kbd> | **Back**: glide back to the last sound you kept, once it has moved (<kbd>⌘Z</kbd> takes back a pick, a cut or a **Pass** first, while there is one to take back) |
| <kbd>⇧F</kbd> | Stage mode: the sound you’re playing on the whole screen. <kbd>⇧F</kbd> again or <kbd>Esc</kbd> leaves. It takes the place of F’s accent here; <kbd>F</kbd> on its own is still a note, and everywhere else <kbd>⇧F</kbd> is the accented F |

None of them acts while you type in a field, while a dialog is open (the
warm start, ⌘K’s list, stage mode, a lesson), or, but for <kbd>⌘Z</kbd>, with
<kbd>⌘</kbd>, <kbd>Ctrl</kbd> or <kbd>⌥</kbd> held. With the sound at home,
<kbd>↵</kbd>, <kbd>⇧⌫</kbd> and <kbd>⌘Z</kbd> say there is nothing to keep or
go back to. **Pass** and freezing WANDER have no key: Pass is a pass without
another, and a tap on WANDER freezes it.

A focused control (reach it with <kbd>Tab</kbd>):

| | |
|---|---|
| <kbd>↑</kbd> / <kbd>→</kbd> | Turn up |
| <kbd>↓</kbd> / <kbd>←</kbd> | Turn down |
| <kbd>Shift</kbd> and an arrow | Fine |
| <kbd>Home</kbd> | Back to the center (WANDER: to *still*) |
| <kbd>Enter</kbd> | Hear it: a sweep through both ends and back. On WANDER, freeze it or let it go |

On the switch between your sound and the offer, the arrows move 5% (1% with
<kbd>Shift</kbd>), <kbd>Home</kbd> goes to **Yours** and <kbd>End</kbd> to
**Offer**.

A run of arrow presses is one turn. An amber search control, or one not
measured on this sound yet, springs back to the center about half a second
after the last press. A search control turned past its notch then asks, as
letting go of a drag does.

With the mouse: drag up or down, <kbd>Shift</kbd> for fine, double-click a
named control to center it (WANDER ignores a double-click),
long-press to hear it, and tap WANDER to freeze it. See
[Perform](./views/perform.md).

## MIDI

Plug in a keyboard and it plays, with nothing to set up. Plug in a controller
with knobs, and they work too.

| Message | What it does |
|---|---|
| Note on and off | Plays, with velocity |
| Pitch bend | Bends every voice. Two semitones each way by default; 7, 12, 24, or 48 in the MIDI panel |
| Sustain pedal (CC 64) | Sustains. Notes you release while it’s down ring until it lifts |
| Mod wheel (CC 1) | Adds MOTION on top of where the control sits, unless you learn CC 1 onto a control. With MOTION off Perform’s panel, it adds nothing |
| Channel pressure | Adds BRIGHT on top of where the control sits: press harder, brighter. With BRIGHT off the panel, it adds nothing |
| Any other CC | The first eight you move take Perform’s first eight controls, in order (the panel’s, then Blend and WANDER). Reserved CCs are never taken (below) |
| MIDI clock | Sets the tempo |
| CC 120, CC 123 | All sound off, all notes off: the same as **◼ SILENCE** in **KEYS ⋯** |
| CC 121 | Reset all controllers: the mod wheel and pressure add nothing until they move again |

Web MIDI works in Chromium browsers and in Firefox, which asks once whether to
add a site permission for it. Safari has none; there the computer keyboard and
the keybed on screen still play. When MIDI isn’t available, the keys bar reads
*midi ?*, and the panel says why and offers **CONNECT MIDI** to ask again.

With Auracle open in more than one tab, MIDI plays the tab you used last. The
others read *midi ○*, and play nothing from MIDI until you click in one.

### The MIDI panel

1. Click the MIDI state at the right of the keys bar (*midi ●* with a device
   connected).
2. Press **LEARN** on a row, then move a knob: that knob now drives the row’s
   control (*CC 21 now moves Snap.*). Any knob it replaces is unbound.
3. Press **CLEAR** to unbind a row. It shows only on a row with a knob bound.

The panel lists Perform’s first eight controls (the panel’s in its order,
then *Blend*, the switch between your sound and an offer, and *Wander*) and
what drives each. A row is a place in that order:
after you [arrange Perform’s
panel](./views/perform.md#the-palette), a row names whatever sits there now. A row with no
knob bound says what does drive it: *mod wheel* on MOTION, *pressure* on
BRIGHT, and *·* elsewhere. Below the rows: a switch for *first knobs you turn
claim free controls*, the bend range, and the incoming clock’s tempo.

### Knobs you turn

With that switch on, the first eight different knobs you move take Perform’s
controls in the order you move them, in that order: with the six,
BRIGHT, SNAP, MOTION, BODY, GRIT, SPACE, Blend, and WANDER. With seven on the
panel, WANDER falls past the eighth, and with eight Blend does too: MIDI
doesn’t reach what falls past. Each is announced (*CC 74 now moves Bright, the first free
control.*). The mod wheel is left out, because it already means something.

Some controllers are never taken, by the switch or by **LEARN**, because MIDI
gives them a meaning of their own:

- bank select (CC 0 and 32);
- data entry and (N)RPN (CC 6, 38, and 96–101);
- the sustain, sostenuto, and soft pedals (CC 64, 66, and 67);
- the channel-mode messages (CC 120–127).

So a keyboard that sets its bend range over RPN can’t take a control that
way.

A sound’s controls have to be measured before they turn anything. Moving a
mapped knob measures the sound you’re playing if Perform hasn’t already, so the
knobs work from anywhere.

### Endless encoders

A relative encoder is recognized from what it sends, with nothing to set. An
ordinary knob sends only when its value changes, so it rarely sends the same
number twice in a row; an encoder sends the same small tick over and over.
Once a CC has sent a few values that repeat like that, it is followed
relatively, and a toast says so (*CC 21 is an endless encoder, so it’s followed
relatively.*).

Both common encodings are recognized: two’s complement and
offset around 64. One tick moves a control 1% of its travel.

When in doubt it treats a CC as an ordinary knob. A knob mistaken for an
encoder would be unusable; an encoder mistaken for a knob is only jumpy.

### Soft takeover

An ordinary knob does nothing until it passes through the control’s current
position. Then it takes over. This is often called *pickup*.

It matters here more than on most instruments, because the controls move
without the knob: you can turn a control with the mouse, the keys, or the XY
pad. Without pickup, the first nudge of a knob left at three o’clock would
jump a control that is now at nine. So whenever a control is set some other
way, the knobs bound to it have to pick it up again.

Perform also re-centers its controls, after a Keep, a Take it, a fresh
measurement, or a Wander glide, without moving the sound. A knob you’re using
isn’t let go then: the control’s new center is where the knob is now. The
knob’s next movement moves the control from there, scaled so each end of the
knob still reaches the same end of the control. Once they agree again, the
knob follows.

Blend is different. It moves the [switch between your sound and an
offer](./views/perform.md#your-sound-and-the-offer), which is there only while
there is an offer, and every offer comes at **Yours**. A knob left higher than
that is let go: it does nothing until you bring it back down to the end, and
then the switch follows it again. Turned with no offer up it does nothing, so it
can’t pour the next one over the sound you’re playing. Turned while you hold
<kbd>B</kbd>, it moves where you land when you let go.

The mod wheel and channel pressure aren’t picked up, because they don’t set a
control’s position. Unless you learn CC 1 onto a control, each adds to the
control it drives, on top of wherever it sits. The wheel pushes MOTION toward
*restless*, and pressure pushes BRIGHT toward *bright*.

At rest they add nothing, so letting go returns the sound to where the
control is. They never count as touching the controls, so they don’t pause
Wander.

### Clock

MIDI clock sets the tempo, which the arpeggiator follows. It needs one full
beat of ticks before it reads anything, updates when the tempo moves by more
than 0.4 BPM, and stays within 30–300 BPM. A gap of more than a second reads as
a stop, not a very slow tempo.

**Start** is a restart: a running arpeggio begins again from its first note if
a chord is held, and with **SYNC** on the step sequencers go back to their
first step. From a Start until a **Stop**, the clock also pulls the synced
sequencers back onto its beat once a beat. Stop silences nothing, and Continue
is ignored.

```admonish info collapsible=true title="How it works: reading the tempo"
The tempo is a least-squares fit over the last two beats of clock ticks, so
one late tick moves it by a fraction of its lateness rather than all of it.
```

### For each device

The mapping, the switch, and the bend range are remembered for each device,
or combination of devices, in this browser. Plug the same controller in
tomorrow, and its knobs mean what they meant today.

## The keys bar

Not bound to keys, but this is where people look for them. At the left,
**KEYS** and the octave (**Z** and **X** are buttons too). At the right end:

| | |
|---|---|
| **VOL** | Master volume: the keys and every ▶ |
| **MIDI** | The MIDI panel (above) |
| **● REC** | Record your playing to a WAV |
| **KEYS ⋯** | Everything else the keybed does, below. Lit while HOLD, UNI, ARP or SYNC is on, and its tooltip names which |

In **KEYS ⋯**:

| | |
|---|---|
| **HOLD** | Latch notes |
| **UNI** | All four voices on one note, detuned |
| **ARP** | Pattern, rate, tempo, range, gate, and swing, shown while it runs. The chip at the head of the bar’s cluster says what it is set to (*arp 1/8 · 120*) and opens them; on a phone on its side **KEYS ⋯** says it, under its own name |
| **SYNC** | Step sequencers play the nearest division of the tempo |
| **GLIDE** | Glide between single notes; chords stay clean |
| **⇕ TALL** | A taller keybed (on a phone on its side, or held upright under 640 px tall, it says *Taller keys need a taller screen*, and keeps the choice for one) |
| **SPAN** | Keybed width, one to four octaves (on a touch screen, those whose white keys are 44 px or wider; where not even one fits, the notes shown, *C–B*, narrower than 44 px only on the smallest phones on their side) |
| **◼ SILENCE** | Silence every voice |

It stays open while you play through it (the keybed, the octave, HOLD), and
folds on a click outside the keys bar or <kbd>Esc</kbd>.

On a touch tablet the keys bar is two lines: **KEYS**, the octave and the
controls on the first, and the keybed the width of the screen under them,
with as many octaves as fit with each white key at least 44 px wide.

On a phone held upright the keys bar is out of the way until you ask for it:
the round button with a keybed on it, beside the places, brings it up over
them: the octave, the volume, **REC** (its dot) and **KEYS ⋯** on one line and
the keybed under them, and the same button, in the same spot, puts it away. It
shows one octave, each white key at least 44 px wide, and on a phone narrower
than 359 px C to B: its top C, C8 too, is the next octave’s lowest key, which
the octave’s up arrow brings in, and the computer’s keys still play it. **KEYS
⋯** rises from it as wide as the screen, its controls in full rows, MIDI among
them (beside **⇕ TALL**).

## On a touch screen

Hold a chord with one hand and press buttons with the other: the octave, a
place, **Offer**, a **PICK**. The notes go on.

What a key does, a finger does like this:

| Key | Under a finger |
|---|---|
| <kbd>Space</kbd> | **▶** in the header, before the sound in hand |
| <kbd>A</kbd>–<kbd>L</kbd> and the row above | The keybed (on a phone, the keybed’s own button first) |
| <kbd>⌘K</kbd> | The magnifying glass in the header, or on a phone the first row of **⋯** |
| Hold <kbd>⌥</kbd> | Press and hold **MODEL**, or a long press on an Evolve card, a bank row or Taste's map; a tap on **MODEL** keeps it up. On a phone held upright, or a small one on its side, **The model view** in **⋯** keeps it up |
| <kbd>←</kbd> / <kbd>→</kbd> in Evolve | Swipe card A / B up past a third of its height (or tap its **PICK**) |
| <kbd>⌥↑</kbd> / <kbd>⌥↓</kbd> | Pinch two fingers on the stage / spread them |
| <kbd>⌥1</kbd>–<kbd>⌥3</kbd> | A tap on a place in the bar, and on the one you’re at for its other half |
| <kbd>1</kbd>–<kbd>5</kbd>, <kbd>m</kbd> on a bank row | Its **★** and save; on a phone, swipe the row left first to slide them out (with cut), and back to put them away |
| <kbd>Esc</kbd> | **×** on what is open, or a tap beside a sheet |
| <kbd>?</kbd> on Perform's controls | Hold a finger on one until its ring fills |

Swipe a toast up to put it away.
