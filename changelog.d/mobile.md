### Added: Auracle plays on a phone

- **Every size starts the instrument.** A phone used to meet a screen that
  never started the engine (*Open this on a desktop browser*), and any window
  under 1000 px a notice asking for a wider one. Both are gone: a phone, a
  tablet held upright and a narrow window each get a layout of their own
  (`shell_phone.spec.js`, #134).
- **On a phone held upright the places stand along the bottom,** where a thumb
  is: Perform, Evolve and Taste. The round button with a keybed on it, after
  them, brings the keys up over them, one octave across the screen with each
  key a finger wide, and puts them away from the same spot.
- **Under 1000 px the bank is a sheet.** The button of three lines opens it
  over the level, from the left, or on a phone from the bottom with a handle
  to pull it down. A sound chosen in it opens and the sheet goes; a tap beside
  it or <kbd>Esc</kbd> puts it away too.
- **Each level is one column on a phone, and scrolls.** Perform's sound and
  well come first, then its controls, hood and pads; Evolve's cards keep
  **PLAY** and **PICK** under each name; Patch's head stacks over the well;
  nothing scrolls sideways. On a phone on its side the places and the keys'
  button are on the line at the top.
- **A phone prints no keys.** The keys beside buttons and the letters on the
  keybed are left off (a tablet keeps them, since it may have a keyboard).
  On a touch screen Perform's first step says to tap the keybed, or on a
  phone to bring up the keys first.

### Changed: Perform says once what its amber controls and its waiting pads need

- **The amber controls no longer each say *turn to ask for it*.** A search
  control (amber, a dashed ring: this patch’s knobs can’t make that change)
  carried the same line under it as every other one, and on a phone the deck
  was mostly that line. Its ring marks it, and the line over the controls
  says *turn an amber one to ask for it* once, while one is on the panel.
  Turned, it still says what letting go will ask for (*let go to ask for
  rough*) (`perform_truth.spec.js`).
- **PEEK, TAKE and PASS no longer each say *needs an offer*.** They wait,
  dashed, and **OFFER** says once under its name what comes after it:
  *then peek, take or pass*.

### Fixed: a tapped module's sheet presses nothing under the finger

- **Opening a module's sheet with a tap no longer presses what the sheet
  puts under your finger.** On a phone the sheet rises from the bottom, and
  the tap that opened it went on to press whatever came up under it:
  **REMOVE MODULE**, a mode, or a slider (`shell_phone.spec.js`).
