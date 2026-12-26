### Changed: Perform's dials stand four across, with one plain word under each

- **Every dial is in one place, and Wander is one of them.** The controls
  stood three to a row, with **WANDER**'s dial apart, at the start of the
  pads. They now stand four across with **WANDER** the last of them, five
  across when you have placed eight controls, and all in one row on a phone
  on its side with the keys up. **OFFER**, **TAKE** and **PASS** have the row
  under them to themselves. On a tablet on its side every dial is in sight
  at once, where reaching **WANDER** took a scroll, and the sound's face has
  more room on a phone from 780 pixels tall. On most phones
  held upright the dials are larger; they are a little smaller on a desk (76
  pixels across, from 84) and on a phone on its side with a browser's bars
  showing (34, from 44) (`perform_deck.spec.js`, #806).
- **Under each dial is one plain word or two.** There were up to three lines:
  a control's two ends, the knobs it turns, and what state it was in. Now it
  says what turning it does: *dark · bright*, or *toward bloom* when it turns
  only one way on this sound. Turn it, and the word is the end you have
  turned it to, in green. A dial says *listening…* only while the sound is
  being measured, and one this sound has no knob for says *ask for it*.
  **WANDER** says how far it is turned: *still*, *ideas*, *drift* or *roam*.
- **Hold a dial to see which knobs it moves.** While you hold one, with a
  finger, the mouse, the arrow keys or a MIDI knob, a line above the dials
  names them (*mod depth · lfo rate*), with *vel* after them when how hard
  you play moves them too. Hold **WANDER** and it says what Wander is doing
  (*drift · next in 9 s*). With two dials held, it is about the last one you
  took. Its room is always there, so nothing moves under your hand. The
  smallest phones have no room for it: there the knobs are under **under the
  hood**, and a finger held on a dial opens its figure, which says what it
  turns.

### Fixed: Perform's controls name their knobs in words, and a drag draws no focus ring

- **Perform names the knobs a control turns as Patch does, from the moment a
  sound opens.** For about a render after you opened a sound, and often until
  it had been measured again seconds later, it gave the knobs' short codes,
  sometimes twice (*cut · cut +1*, *attack · dec +2*), and for the same sound
  later *filter cutoff +2* and *attack +3*. It now says the knobs' names
  (*cutoff*, *mod depth · lfo rate*) straight away, with the module beside a
  name two knobs share. The line above the dials, the tooltips and the hood
  use the same names (`perform_dials.spec.js`, #532).
- **Dragging a control or the XY pad with the mouse no longer draws a green
  focus ring around it.** Once you had pressed any key (in Chrome; Tab in
  Firefox), every drag showed the ring for as long as you held the control,
  and the XY pad kept it after you let go. A control you reach with Tab still
  shows the ring, and its arrows and Enter work as before
  (`perform_dials.spec.js`, #532).

### Fixed: B held and TAKE say an offer is on its way while it grows

- **Holding B or pressing ⇧↵ (TAKE) while an offer is growing now
  says so.** It said *Nothing offered yet. Press Offer first.*, though you
  had just pressed Offer. Now it says *Still growing an offer.*, and what to
  do: keep holding B and you hear the offer as it lands, all of it at
  once; press TAKE once it's here. The message goes as the offer lands
  (`perform_dials.spec.js`, #523).
