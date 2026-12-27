# Accessibility

<p class="lede">What works from the keyboard, with a screen reader, by touch,
and with reduced motion, and where Auracle still falls short. Coverage is
uneven, and this page says where.</p>

## Keyboard

**Everything about the patch can be reached from the keyboard,** wiring
included.

Each region is one tab stop, and the arrows move inside it. Tabbing through
several hundred rack controls would be unusable, so the bank’s list is one
stop, the patch is one stop (its modules walked with <kbd>←</kbd> and
<kbd>→</kbd> in signal order, <kbd>Enter</kbd> into one, <kbd>Esc</kbd> out;
the camera brings the one you’re on into view),
and the catalog is one stop per group. The
bank’s three tabs are a tab list, one stop, whose <kbd>←</kbd> and
<kbd>→</kbd> show the next bank as they move; **Find a sound** and the
walkthrough’s **?** are a stop each between the tabs and the list.

**The places.** <kbd>⌥↑</kbd> and <kbd>⌥↓</kbd> zoom out and in,
<kbd>⌥←</kbd> and <kbd>⌥→</kbd> go along the bar, and <kbd>⌥1</kbd>,
<kbd>⌥2</kbd> and <kbd>⌥3</kbd> go to Perform, Evolve and Taste, from anywhere
but a text field or a modal dialog (Alt off Apple platforms; in a text field
there, Alt ← is the browser’s Back). The bar of places is a navigation landmark
named *Where you are*: each place is a button with its key in
`aria-keyshortcuts`, and the one you’re at is `aria-current="location"`. The
switch between a place’s two halves is a group named for the place, whose
pressed button (`aria-pressed`) is the half you’re at. Both show it by a line
under the word as well as by a lighter ground, and in a high-contrast theme by
the system’s highlight. Reached with <kbd>Tab</kbd>, <kbd>←</kbd> and
<kbd>→</kbd> walk either, <kbd>Home</kbd> and <kbd>End</kbd> go to its ends, and
the keyboard stays on it. Clicking one moves focus to what it opens, so Evolve’s
<kbd>←</kbd> and <kbd>→</kbd> work at once. A polite live region says the place
and the half you come to (*Perform, Patch*), so a key is announced where it
went, and **⋯** at the end of the header opens a sheet with that name as its
title.

**The model view.** Holding <kbd>⌥</kbd> (Alt) shows it, under the same
rules; **The model view** in **⋯** is a button whose <kbd>Enter</kbd> or
<kbd>Space</kbd> keeps it up (`aria-pressed`, and remembered across a reload),
and so is **MODEL** in the header on a tablet or a phone on its side (a small
one has no room for it), and
<kbd>Esc</kbd> ends it once nothing nearer takes the press. Its
tag, saying what the model believes and from how many picks, is a status, read
once as the view comes up. In Patch, the belief line in the subtitle is a
status too, and the readout (a polite live region) reads what the model makes
of the selection; each worth chip names its family and figure in its text, and
the row of them takes the focus, where <kbd>←</kbd> and <kbd>→</kbd> scroll it;
each of the guess's runners-up is an image named for
its rank, its module and its lower bound. In Perform, each control's lean is
its description while the view is up, read with the control (*it leans
brighter*, with a **?** while it is a guess).

**The header’s sheets.** The sound’s name and **⋯** each open a modal dialog
named by its title. The focus goes into it, the arrows walk **⋯**’s rows (each
a button named by its words; the sheet closes, then the row does its thing), and
<kbd>Esc</kbd>, its Close, or a press outside it puts it away with the focus
back on its button (on none after a click, so <kbd>Space</kbd> still plays).
In the sound’s, <kbd>1</kbd>–<kbd>5</kbd> and <kbd>M</kbd> rate and save the
sound you’re playing; a star or **Save** that can’t be used stays, and says
why. **Plain controls** in ⌘K draws every floating button solid, with nothing
showing through it, and is kept; your system’s settings for less transparency
and for more contrast do so too.

**⌘K.** <kbd>⌘K</kbd> (Ctrl K), **Find or do anything** in the header, or
<kbd>?</kbd> away from Perform’s controls opens [one list of every
command](./levels.md#k-find-anything), so nothing the app does is only a
pointer’s. It is a modal dialog (`role="dialog"`, `aria-modal`) holding a
combobox: the focus stays in it (<kbd>Tab</kbd> walks its field and the two
links at its foot, the author and the source), the field names the row
<kbd>↑</kbd> and <kbd>↓</kbd> choose (`aria-activedescendant` over a
`listbox` of options), <kbd>↵</kbd> does it, and <kbd>Esc</kbd> closes it
and gives the focus back where it was (opened with a click on its button, it
leaves none, so <kbd>Space</kbd> plays after it). Each row’s name is its words and the
key that does the same, so the list reads the keys aloud as you walk it.
While it is open the keys are its field’s: nothing behind it hears them.

**Perform.** Its pads have keys, printed on each and given in
`aria-keyshortcuts`: <kbd>n</kbd> Offer (with an offer up, pass and bring the
next), hold <kbd>b</kbd> to
hear the offer, <kbd>⇧↵</kbd> Take it, and, once the sound has moved, <kbd>↵</kbd> Keep with
nothing focused (a dial, or the switch to the offer, turned with the mouse or a finger lets go of
the focus; one reached with <kbd>Tab</kbd> keeps it, and its Enter) and
<kbd>⇧⌫</kbd> or <kbd>⌘Z</kbd> Back. They yield to a text field and a
modal dialog. The main pad is one button whose name says what it does now:
*Offer*, *Growing…* (`aria-disabled`, and outlined where the others are
filled) or *Take it*. A key held on it asks once, and takes nothing. Each named control and Wander is a slider (arrows turn it,
<kbd>Home</kbd> centers it, <kbd>Enter</kbd> on a named control plays its
sweep and on Wander freezes it). What this sound lets a control do, which its ring
shows, is in its description: that it turns one way only, that nothing here
turns it, or that it is still being measured. Wander’s value reads *drift, frozen* while it is frozen,
since a slider cannot also be a toggle. The switch between your sound and the
offer, there while there is one, is a native slider named *Your sound or the
offer*: its value reads *Yours*, *Offer*, or how much of the offer you hear
(*40% offer*). Its
thumb’s place and its word say the same as its color, and where motion is
reduced it is there at once. What an offer changed, where it grew from and
how to hear it are read with its face at every size; to the eye what it changed
is in **How it works**, and the rest in its tooltip there. What Perform is doing with the
sound is a status, read once as it changes, at every size and with a phone's
keys up: that it is opening, that it is listened to and which controls still
are, how many of the controls reach it, that it couldn't be measured, or what came of
an offer you asked a control for. **XY pad** and **How it works**, in **⋯**,
each open over the sound's face and take the focus; <kbd>Esc</kbd> or the **×** in its corner
(*Close the XY pad*, *Close how it works*) hands it back to **⋯** where you came
from it by a key.
Back and Keep leave the tab order while the sound is home, and Pass while there
is no offer; the keyboard, on one as it goes, is on the main pad then.
The first-steps pill’s step is a status, read once as each new step comes up, and
its **×** is a button named *Stop showing these* (Perform's steps, or Patch's). In Patch,
<kbd>Home</kbd> and <kbd>End</kbd> walk to the first and last module only from
the canvas or with nothing in focus: on **VOL**, in a menu, in the catalog's
rows or under a dialog they keep their own meaning. **UNDO TO AS OPENED**
stays in the tab order when it can't go (`aria-disabled`), and pressing it
says why. The dashed face at OUT for the selected module's absence is
said in the readout (*Dashed at OUT: the sound without it, measured*, or
*silent without it*). Closing the catalog or TEACH with the keyboard puts the focus back
on the button that opened it; with the pointer, it lets the focus go, so
<kbd>Space</kbd> plays.

To place a module without a mouse:

1. Press <kbd>/</kbd> (or **ADD MODULE**) to open the catalog, and
   <kbd>Tab</kbd> to its groups.
2. Press <kbd>↑</kbd> and <kbd>↓</kbd> to choose a module.
3. Press <kbd>Enter</kbd> to pick it up.
4. Press <kbd>↑</kbd> and <kbd>↓</kbd> to walk the sockets it can go into.
   Each one is announced.
5. Press <kbd>Enter</kbd> to place it.

A setting on the rack (a wave, a filter mode) is a button: reached with the
keyboard, <kbd>Space</kbd> or <kbd>Enter</kbd> cycles it, and with
<kbd>Shift</kbd> it goes back. A click leaves no focus on it, so Space after a
click plays the sound you’re playing, as it does with a knob focused. Its name
says what it is set to (*VCO wave, sin*), and each change is read out. A
knob's or a setting's name carries its module's number where the patch has
two of a kind (*VCO 2 wave, saw*), as Perform names it.

Patch's modules are announced as you walk them (*filter, module 3 of 5*);
the selected one's name and what it does are in the readout, a live region (at
the well's foot; along its top on a touch screen and in a narrow window). The
model's guess has a live region of its own, and a new one is read whatever is
drawn on the well's top line. Every control in Patch is a button or a knob a keyboard
reaches, the face at OUT included (it plays the sound), and on a touch screen
each is 40 px or more: the head's acts, the camera's corner, the menus, and a
module's sheet with its lane's buttons.

Focus is always visible when the keyboard moves it, and a dialog returns
focus to whatever opened it. A Perform control or the XY pad pressed with the
mouse or a finger takes the focus without a ring.
[Keyboard and MIDI](./keyboard.md) has the full map.

## Screen readers

- **The bank announces its cursor.** The list follows it with
  `aria-activedescendant`.
- **A bank row says its whole state:** its name, whether it’s saved, its
  rating, and the model’s guess (at rest too, though the guess is drawn only
  under the model view). The row’s buttons sit outside the tab order, so the
  label carries what they show, and <kbd>1</kbd>–<kbd>5</kbd>, <kbd>m</kbd> and
  <kbd>c</kbd> reach what they do.
- **The bank’s list is named by its tab** (*Pool*, *Saved*, *Presets*), and
  the tabs control it.
- **A socket says what will happen** when you arrow onto it: whether placing
  the module there inserts it, replaces what’s there, or shapes it.
- **Toasts** are read from a live region.
- **A lasting condition,** such as a sound muted because it failed its check,
  or an engine that has stopped, goes to a pinned alert that stays until it’s
  resolved, rather than a toast that might vanish before it’s read.
- **If Auracle doesn’t load,** the loading screen says so in an alert, and the
  focus is on **RELOAD**.

## Touch

Every rack gesture works under a finger on a tablet or a phone: knob drags,
cable pulls, locks, and the ⋯ menus. While one finger holds a key, another can
press any button, and the note goes on. A finger that only rests on a button,
for more than a second, presses nothing then. A text box and a list of choices,
such as ARP’s pattern, don’t answer: let the key go and tap them again.

Two rules make that work. Controls that own a drag claim the gesture before
the browser can, which leaves the rack’s frame its own panning. And whatever a
mouse finds by hovering (knob lock dots, a bank row’s actions) is shown
outright on a touch screen, because on a tablet, hover-to-reveal means never:
every bank row shows its actions (and every preset its **▶**) at rest, on a
line under its name, so a sound can be heard, rated, saved or cut without
opening it. On a phone a bank row is a list's row, as a phone's own are: its
name and its **▶** at rest, and swiped left it slides out its other actions
(**★**, save, cut) at its end, the name keeping the room to their left and
ending in an ellipsis where it doesn’t fit; swipe it back, scroll the list or
tap another row and they go. They are still there for a screen reader, a
keyboard and a mouse: focus in the row slides them out as a swipe does. Where
**MODEL** is a button of its own, its press and hold is the model view under a
finger; on a phone held upright **The model view** in **⋯** keeps it up. Two
fingers spread or pinched on the stage zoom in and out of the sound (two that
start on the rack in Patch don’t, and a finger already turning a control is not
one of the two); a tap on a place, or on a half, takes you
there too. The stage keeps a pinch for that, so the browser does not zoom the
page there, by a pinch or by a double tap. A pinch still zooms the page over
the bank, the header and the keys, and your system’s own zoom works
everywhere. Small glyphs get an invisible pad for a finger, only on touch
screens, so the desktop is unchanged. A phone prints no keys: the key beside a
button and the letters on the keybed are left off, and the keybed keeps each
C's octave. A tablet keeps the letters on its keybed, since it may have a
keyboard, and prints none in Evolve, Taste and Learning.

### Two gestures: swipe up to pick, long press to see what the model believes

- **Swipe a card up to pick it.** In Evolve, put a finger on a card's face
  and swipe up: the card follows. Let go past a third of its height, or
  swipe up fast, and it is picked exactly as its **PICK** would pick it,
  with the same moment to take it back. Let go short of that and it settles
  back, picking nothing. A drag down or sideways is not the card's. Under
  reduced motion the card still follows the finger, and settles back without
  a slide.
- **Long press to see what the model believes.** A long press (about half a
  second, without moving) on an Evolve card, a bank row or Taste's map shows
  the model view for as long as the finger stays down, as holding <kbd>⌥</kbd>
  does on a keyboard. A ring fills under the finger while you press; moving
  the finger first makes it an ordinary touch. Lift it and the view goes, and
  the long press opens nothing. With the model view already up (a tap on
  **MODEL**, or **The model view** in **⋯**, keeps it), a long press changes
  nothing. A bank row's actions stay on the row at rest; a long press does not
  replace them. On Patch's rack a long press on a module keeps its own
  meaning: it opens the module's menu.
- **On Perform a long press on a control opens its figure** (see
  [Explain a control](./views/perform.md)).

Nothing is selected and no callout or magnifier opens under a long press:
on a phone no text in the app is selected by a finger, but in a field (a
tablet's and a touch laptop's text still selects).

### On a phone, a tablet and a narrow window

Every size starts the instrument. On a window under 1000 px wide (a tablet
held upright, a narrow desktop window) the bank leaves its column: the button
of three lines at the start of the header opens it as a sheet over the
stage, and a sound chosen in it, a tap beside it, <kbd>Esc</kbd> or that
button again puts it away. On a touch tablet the keys bar is two lines, the
octave and its controls over a keybed the width of the screen, with as many
octaves as fit with each white key at least 44 px wide and each black key
28 (on a tablet two held upright and three on its side, on a larger one
three and four).

On a phone held upright:

- The bar of places is at the foot of the screen, under the keys: **Perform**,
  **Evolve**, **Taste**, with the bank’s button (three lines) before them and
  the keys’ button (a small keybed) after. A tap goes there, and a tap on the
  one you’re at opens its other half. The halves’ switch is at the top, beside
  the sound’s name. Nothing is ever under the bar: what the place shows ends
  above it.
- The keys’ button brings the keys up over the bar, which stays where it is,
  so the same spot puts them away: the octave, the volume, **REC** (its dot)
  and **KEYS ⋯** on one row, and one octave across the screen under them, each
  white key at least 44 px wide and each black key 28 (on a phone narrower
  than 359 px, C to B, which **SPAN** in **KEYS ⋯** names: the top C, C8 too,
  is the next octave’s lowest key, a tap on the octave’s up arrow away).
  **KEYS ⋯** rises from them as wide as the screen, its controls in full rows,
  MIDI a button among them.
- The bank rises from the bottom. Pull its handle down, or tap it, to put it
  away.
- Each place, and each half, is one screen and stands still, as an app's view
  does, with the keys up or down: nothing in it scrolls, and what it is for (Perform's
  controls, Evolve's **PLAY** and **PICK**, the rack, the maps) is in sight.
  What says again what the bar says (the place's name over it) is left off,
  and with the keys up what is for looking at gives its room to what is for
  the hands, until the keys go down: Perform's drawing of your sound is smaller
  (on a phone on its side it is away), and Evolve's map and the row under the
  pair are away. Where one
  holds more than a screen, a row of tabs under its head shows one
  part at a time: Learning's **where liking rises**, **what it weighs** or **its
  forecasts**. A list scrolls, as a phone's own lists do: the bank's, the
  catalog's, Perform's How it works, and what Learning weighs, which fades
  at its foot while there is more below. On a phone smaller than 360 × 640,
  or with larger text, one that cannot fit scrolls rather than cutting
  anything off. None scrolls sideways; in Patch the line along the well's
  top does (the model's guess, and the model view's chips), and so does what
  adds up to the belief line.
- The header is one line: the sound in hand (**▶**, its face with the lamp on
  its corner, and its name), the switch, and **⋯**, whose first row is **Find or
  do anything**. With text a quarter larger on a small phone the switch has a
  line of its own under it. While <kbd>Space</kbd> waits for an edit, **▶**’s
  dotted ring says so, and a screen reader hears the words. While ⚡ or a
  generation breeds, its **Stop** stands beside the name, over a line that fills
  as it goes, and where that leaves under 40 px of the name the face stands
  alone and a screen reader still hears it; while a refit runs, an edit you kept
  waits, or a file is on its way, the lamp is lit. A screen reader hears the
  job’s words, and a tap on the sound’s name opens a sheet that shows them, over
  its stars and **Save**. What the header’s buttons paint is 28 to 36 px tall,
  and each answers a finger over 44 px. Nothing in it moves as the instrument
  starts, as a job starts or ends, or as a sheet opens, but the end of the
  sound’s name, which makes the room for **Stop**.
- In every place, the bank and the keys, every button, tab and field answers a
  finger over at least 44 px each way, and the next one's middle is as far
  away; a button is drawn smaller than that, 28 to 36 px tall. Two things are
  the exception: what is drawn on the rack at its zoom (a tapped module opens
  its settings in a sheet), and a bank row's actions and stars, which are 44 px
  tall and as wide as the row can share among them: down to 39 px for a row's
  four and 31 px for a bred sound's five on a tablet in its narrowest bank, and
  32 px for a phone's five stars, so a name keeps some room. The octave's two
  keys are arrows (a phone has no Z and X to print).

On a phone on its side, the places, the switch and the keys’ button (a small
keybed) are at the top, on one line with the sound in hand, and the keys come
up from the bottom in one row, between the octave's arrows and the volume: an
octave of them from 721 px across, clear of the phone's notch, each white key
at least 44 px wide, and on a narrower phone C to B, so every note keeps a key
(the octave's up arrow goes one further there, for C8). Those are at least 44
px each from 676 px across. On a smaller phone they are not: 43 px on one 667
px across and 29 px on one 568 px across, where the same phone held upright
gives each at least 44 px. Switching **ARP** or **SYNC** on takes none of that
width: **KEYS ⋯** lights and says what it is set to under its own name (*arp
1/8*, *120*). **KEYS ⋯** rises from the keys with its rows two to a line. **⇕
TALL** leaves them one row there, so Perform's pads above them stay in reach:
it says *Taller keys need a taller screen*, and keeps the choice for one. A phone
held upright under 640 px tall says the same, and on a taller one TALL keys are
as tall as leaves those pads in reach. Each
place and half is one screen there too, Learning with the same tabs (beside its
title, on all but the smallest). Evolve's cards,
Taste's map and Learning's panel are never squeezed too short to read or
press: under 390 px tall (a small phone, or a large one with the browser's
bars showing) each scrolls to what does not fit. With the keys up, Evolve's
map and the row under its pair, and Learning's **COPY AS JSON** and **THE
MATH** (with neither open), give up their room until the keys go down; both
are in ⌘K, the first row of **⋯**, meanwhile. On a phone under 600 px wide on
its side the places are at the foot, as upright, and Evolve's map is left out:
Taste has it, a tap away. On any touch screen every place and half answers a
finger over 44 px. On a tablet held upright the bar is at the foot of the
stage, over the keys, which have a row of their own, and on its side at the
top. Perform keeps its controls wide enough that each dial's two ends (*dark ·
bright*) read on one line, the drawing taking the rest.

A toast is in one spot wherever you are: at the top of the screen, beside
**▶**, in the place of the sound’s name, for four seconds, or seven with an
undo. The name is back when it goes. It covers no other control, but on a
phone, for its seconds: held upright it takes the rest of its line, the switch
and **⋯** (on one under 350 px wide it takes the switch’s own line and nothing
else), and on its side, where the line holds the places, it stands just
under the line, over what comes first below it (the drawing or the line over the
dials in Perform, never its dials or pads; **⚡** in Patch), and never over Evolve’s **PLAY** and **PICK**. **▶**
stays in reach beside it, and so does **Stop** while something runs. A press
on its way to that line as it comes still does what you meant. Its words are
one or two lines, and a longer one grows down over what is under it for
its seconds.

A toast shows over what is open too (the bank on a phone, what the sound’s name
or **⋯** opens, <kbd>⌘K</kbd>), and its undo works there. On a touch screen,
swipe it up to put it away (taking back what it says is its button’s).

## Hit targets

Hit areas are measured, not eyeballed. A knob’s whole face is grabbable,
including under its ticks, track, and value arc, and a jack answers across its
whole ring rather than only where its outline is drawn.

On a touch screen, where the rack is drawn small, the ▶ on the face at OUT
answers a finger 44 px across (not while sockets are lit, so it never stands
over the one beside it). While sockets are lit (a module in hand, a cable
being placed), a tap on bare panel goes to a lit socket when the finger
plainly means it: within 22 px of its middle, with no other lit socket
within one and a half times that distance. A cable let go on bare panel
goes in the same way from within 12 px; let go on a control, between two
sockets, or away from them, it does what it did before. With nothing lit, a
tap within 22 px of an out ○ (the same way, plainly meaning it) picks its
cable up, as a tap on it does, rather than opening that module's settings; a
drag from there still pans. The last module's cable has nowhere else to go,
and the tap says so at once. A module's ⋯ and its lock reach out the same
way over the rack around them: a tap there within 22 px of either, plainly
meaning it, opens the menu or locks the module, as a tap on it does. A tap
anywhere else on a module's panel, or on its name, opens its settings, and
one on a knob or a socket is that one's. An input that is not lit keeps its drawn size:
a tap there does nothing, and a drag from it pulls its cable out. The rows
of Under the hood, in Perform's **How it works**, are 44 px too, and scroll
with the rest of it; a row under your finger shows it.

## Color and contrast

Text meets **4.5:1** against its background. The palette has two tiers for
this: a text tier that clears the ratio, and a stroke tier for cable glow and
jack rings, where contrast rules don’t apply.

**Color is never the only signal.** Green and amber tell audio from
modulation, but every modulation cable also ends in a named destination, and
each jack is labeled as well as colored. The styles are colored on the taste
map, and named in words everywhere they appear.

## Type size

**No text in the panels is smaller than 11 px,** and none drawn on a canvas
(the scopes, and Taste’s map and tabs) is smaller than 12 px.

The rack is the exception, because it’s drawn to its zoom. Its labels are 9 to
13 px at 1×, and grow as you zoom in. A label that would print smaller than
9 px, the rack's smallest at 1×, is left off, unless detail is set to full.
Under detail: automatic, a module's name prints larger wherever it would
print under the panels' 11 px, and the rack's fit stops where that larger
name is 11 px, so no name at the fit is smaller (a patch too big to fit at
that size pans); under detail: full, every label prints at its own size. A
glyph on a button (▶, ✓) is sized to its button.

Your browser’s own zoom (<kbd>⌘+</kbd> and <kbd>⌘−</kbd>; Ctrl + and Ctrl −
off a Mac) scales the whole page. Over the stage, <kbd>Ctrl</kbd> and the
wheel and a pinch don’t: they zoom in and out of the sound there, and zoom the
rack in Patch.

## Motion

The rack pulses modulation cables at their modulator’s rate. That pulse is
information, not decoration, and never faster than three times a second: a
faster modulator’s cable holds still, and the words beside it give the rate. A
cable whose modulator doesn’t repeat, or that joins modulators at different
rates, holds still too. With your system’s reduced motion setting on, none of
them pulse.

As you move, the place you leave fades and the one you reach
comes in from the other side while the face of the sound you’re playing
travels between them, for about two thirds of a second.

Auracle follows your system’s reduced-motion setting, and follows it live if
you change it with the app open. With it on, the cable pulses, glows, and
transitions stop; a move from place to place is instant, with no face
traveling, and the bar doesn’t nod; the rack jumps to a new layout or
view instead of gliding, and the bank’s rows jump to the model view’s order
rather than glide; a card waiting for its sound stops sweeping; and nothing
is drawn over a sound’s face while you play it, where it otherwise lights up
with what you hear. The scope still moves,
because what it shows is the sound, but it redraws ten times a second rather
than every frame. The guide and the reference follow the setting too.

## Known gaps

- **A phone pays for its boot.** A phone renders the same 40 sounds at boot
  as a desktop does, on a slower processor, so the first sound takes longer
  to be ready there.
- **The taste map is mostly visual.** Its sounds can be walked with the arrow
  keys, each card says the sound’s name and the model’s guess, and a pick is
  announced (*You picked Glass Pad over Soft Wash. Every rating moved.*).
  In Learning, its weights carry the model’s leans as named qualities, each row
  read with its weight and whether it is still a guess. The map’s spatial
  reading has no other form.
- **Screen-reader support is deepest where it was tested.** The bank and the
  wiring path were built and checked with a screen reader. The scope’s
  settings and the picture download were not.
- **No high-contrast theme.** The palette clears AA, but there is no AAA mode
  and no way to raise contrast beyond it.

If you find something not listed here, [an
issue](https://github.com/alexnodeland/auracle/issues) helps.
