### Fixed: the keys under a finger, on a tablet and a phone

- **A tablet's keybed has keys a finger can play.** On a touch tablet the
  keys bar drew the desktop's keybed, squeezed between the octave and the
  volume: 15 keys of 18 px on an iPad held upright, the black ones 9 px. The
  octave and the controls now sit on a line of their own, with the keybed
  the width of the screen under them. On a touch screen a white key is now
  at least 44 px wide and a black key at least 28, wherever an octave of
  them fits: the keybed shows as many octaves as fit at that size (on a
  tablet two held upright and three on its side, on a larger one three and
  four, on a phone one) and fits itself again when you turn the screen.
  **SPAN** in **KEYS ⋯** offers only the widths that fit, and a phone's
  keybed now runs edge to edge, so its octave is a finger wide down to a
  360 px phone (`keys_touch.spec.js`, #518).
- **On a phone, KEYS ⋯ rises from the keys and takes a finger.** It floated
  in the middle of the screen over PERFORM's dials, its first row a lone
  *midi ?* that did not look like a button, and **SYNC** on a row of its
  own. It now slides up out of the keys' drawer, as wide as the screen, its
  controls in full rows, with **MIDI** a button saying its state beside
  **⇕ TALL**. Every control in it is at least 44 px tall on a touch screen,
  **GLIDE**'s fader (26 px) and the arpeggiator's settings included. On a
  phone on its side the keys stay one row, and an octave of them is a
  finger wide from 844 px across (`keys_touch.spec.js`, #533).
- **In Firefox the arpeggiator's tempo is a plain field**, without the spin
  arrows the other browsers never showed.
