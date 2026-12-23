### Fixed: the keys under a finger, on a tablet and a phone

- **A tablet's keybed has keys a finger can play.** On a touch tablet the keys
  bar drew the desktop's keybed, squeezed between the octave and the volume:
  15 keys of 17 px on a tablet 820 px wide, the black ones 9 px, and half that
  with the arpeggiator on. The octave and the controls now sit on a line of
  their own, with the keybed the width of the screen under them. On a touch
  screen a white key is now at least 44 px wide and a black key at least 28
  (but on the smallest phones on their side, below): the keybed starts with as
  many octaves as fit at that size (on a tablet two held upright and three on
  its side, on a larger one three and four, on a phone one) and fits itself
  again when you turn the screen. **SPAN** in **KEYS ⋯** offers only the
  widths that fit, and a phone's keybed now runs edge to edge
  (`keys_touch.spec.js`, #518).
- **If you have played Auracle on a tablet before, SPAN still says two
  octaves.** That was a touch screen's width, and it was saved with your
  session whether or not you chose it, so it is kept, held upright and on its
  side. For more, open **KEYS ⋯** and set **SPAN** to the most it offers: *3
  oct* with a tablet on its side or a larger one held upright, *4 oct* with
  the larger one on its side. Your choice is kept too: turned to where it
  doesn't fit, the keybed shows as many octaves as do, and the rest come back
  when you turn it again.
- **A phone too narrow for an octave plays C to B.** The keybed drew a whole
  octave however narrow its keys came out: 37 px each on a 320 px phone held
  upright. Where eight white keys of 44 px don't fit (a phone under 359 px
  held upright; on its side, under 721 px, counting only the width clear of
  its notch), it now leaves off the top C, which is the next octave's C (the
  octave's up arrow brings it in as the lowest key, and goes one octave
  further there, so C8 has a key too), and draws C to B: keys of 45 px on a
  320 px phone. **SPAN** names the notes shown (*C–B*), and the computer's
  keys and MIDI still play every note (`keys_touch.spec.js`, #518).
- **A phone on its side has keys you can play, with the arpeggiator on too.**
  The keys share their row with the octave, the volume and the rest, which
  left them 36 px each on a phone 844 px wide, 20 to 24 px on one with a
  notch, 14 px on one 667 px wide and 2 px on one 568 px wide. Switching
  **ARP** on put its chip (*arp 1/8 · 120*) in the row as well, and took 123
  px more: 21 px a key at 844 px, 4 to 9 with a notch, and no keys at all on a
  phone 667 px wide or less. The controls now close up, and **KEYS ⋯**, which
  lights while **ARP** or **SYNC** runs, says what they are set to under its
  own name and opens the same settings, so nothing beside the keys changes
  their width: 59 px a key at 844 px and 46 to 49 with a notch, the
  arpeggiator on or off (`keys_touch.spec.js`, #518).
- **On the smallest phones on their side the keys are still narrower than a
  finger.** Under 676 px, clear of the notch, the seven keys of C to B don't
  fit at 44 px beside the controls. They are drawn as wide as there is room
  for, 43 px on a 667 px phone and 29 px on a 568 px one, so every note keeps
  a key under your finger. Held upright, the same phones give every white key
  at least 44 px (`keys_touch.spec.js`, #518).
- **On a phone, KEYS ⋯ rises from the keys and takes a finger.** It floated in
  the middle of the screen over PERFORM's dials, its first row a lone *midi ?*
  that did not look like a button, and **SYNC** on a row of its own. It now
  slides up out of the keys' drawer, as wide as the screen, its controls in
  full rows, with **MIDI** a button saying its state beside **⇕ TALL**. Every
  control in it is at least 44 px tall on a touch screen, **GLIDE**'s fader
  (26 px) and the arpeggiator's settings included. On a phone on its side the
  keys stay one row, and **⇕ TALL**, which can't make them taller there, now
  says *Taller keys need a taller screen*, where it said *Tall keybed* and
  nothing grew. It keeps your choice for when you turn the phone
  (`keys_touch.spec.js`, #533).
- **In Firefox the arpeggiator's tempo is a plain field**, without the spin
  arrows the other browsers never showed.
