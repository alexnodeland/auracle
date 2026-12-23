### Fixed: the keys under a finger, on a tablet and a phone

- **A tablet's keybed has keys a finger can play.** On a touch tablet the
  keys bar drew the desktop's keybed, squeezed between the octave and the
  volume: 15 keys of 18 px on an iPad held upright, the black ones 9 px. The
  octave and the controls now sit on a line of their own, with the keybed
  the width of the screen under them. On a touch screen a white key is now
  at least 44 px wide and a black key at least 28 (on all but the smallest
  phones, below): the keybed shows as many
  octaves as fit at that size (on a tablet two held upright and three on
  its side, on a larger one three and four, on a phone one) and fits itself
  again when you turn the screen. **SPAN** in **KEYS ⋯** offers only the
  widths that fit, and a phone's keybed now runs edge to edge
  (`keys_touch.spec.js`, #518).
- **If you have played Auracle on a tablet before, SPAN still says two
  octaves.** That was a touch screen's width, and it was saved with your
  session whether or not you chose it, so it is kept. For the three that fit
  a tablet on its side, turn it, open **KEYS ⋯** and set **SPAN** to *3 oct*
  (*4 oct*, where it is offered, on a larger one). The tablet held upright
  still shows as many as fit, and the three come back when you turn it.
- **A phone too narrow for an octave plays C to B.** Where eight white
  keys of 44 px don't fit (a phone under 359 px held upright; on its side,
  under 721 px, counting only the width clear of its notch), the keybed drew
  its octave narrower, down to 38 px a key. It now leaves off the top C,
  which is the next octave's C (the octave's up arrow brings it in as the
  lowest key, and goes one octave further there, so C8 has a key too), and
  draws C to B: keys of 45 px on a 320 px phone. Where even those seven
  don't fit at 44 px, as on a phone on its side under 676 px, they are
  drawn as wide as there is room for, 43 px on a 667 px phone, so every
  note keeps a key under a finger. **SPAN** names the notes shown (*C–B*),
  and the computer's keys and MIDI still play every note
  (`keys_touch.spec.js`, #518).
- **On a phone on its side the arpeggiator takes no room from the keys.** Its
  chip (*arp 1/8 · 120*) stood in the row beside them and took 98 to 127 px
  of their width: on a phone with a notch the keys came to 31 to 40 px while
  **ARP** or **SYNC** ran, and going from 1/8 to 1/16 could take a key from
  under your hand. **KEYS ⋯**, which lights while either runs, now says it
  under its own name and opens the same settings, and nothing beside the keys
  changes their width (`keys_touch.spec.js`, #518).
- **On a phone, KEYS ⋯ rises from the keys and takes a finger.** It floated
  in the middle of the screen over PERFORM's dials, its first row a lone
  *midi ?* that did not look like a button, and **SYNC** on a row of its
  own. It now slides up out of the keys' drawer, as wide as the screen, its
  controls in full rows, with **MIDI** a button saying its state beside
  **⇕ TALL**. Every control in it is at least 44 px tall on a touch screen,
  **GLIDE**'s fader (26 px) and the arpeggiator's settings included. On a
  phone on its side the keys stay one row, and **⇕ TALL**, which can't make
  them taller there, now says *Taller keys need a taller screen*, where it
  said *Tall keybed* and nothing grew. It keeps your choice for when you
  turn the phone (`keys_touch.spec.js`, #533).
- **In Firefox the arpeggiator's tempo is a plain field**, without the spin
  arrows the other browsers never showed.
