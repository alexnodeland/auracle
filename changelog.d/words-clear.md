### Fixed: at Patch, no words are drawn over other words

- **Every word at Patch has a place of its own, on every screen.** On a phone
  the model view's figures, the model's guess, a module's line, the camera's
  buttons and **TEACH** were drawn over the patch and over each other, so that
  neither could be read. The patch now has the middle of the well to itself,
  between a line along its top (the model's guess, and what each kind of
  module is worth) and its foot (**FIT**, **−**, **+**, **MAP**, **TEACH**):
  a module you drag past either is hidden there, and **FIT** frames the patch
  between the two (`words_clear.spec.js`, #656).
- **What each kind is worth is one row you can read to its end.** Under the
  model view the figures ran down the well over the modules they were about.
  They stand in a row along the well's top now, the ones the model is sure of
  first, and the row scrolls: turn the wheel over it, swipe it, or use the
  arrow keys. Turning the model view on no longer moves the patch.
- **The model's guess never stands over a module.** Its dashed module, the two
  faces beside it and the next two guesses take the nearest clear place, where
  they used to cover a module's name when the well was full.
- **On a phone, what to do next is a button the size of a finger**, beside the
  sound's name. *It's learned something. Breed a generation* was a line 24 px
  tall that lay over the level's name on the smallest phones.
- **On a tablet and a phone, a module's line can be read whole.** What the
  selected module does, and which of Perform's controls turn it, was cut short
  beside the camera's buttons. It reads along the well's top now, with the keys
  up too, and fades where there is more of it to swipe to.
- **What is in your hand can be put down on every phone.** On a small one the
  × and ▶ beside a module from the catalog were cut off, or pushed past the
  screen's edge. Each answers a finger's width around it now, and the module's
  price is whole beside them.
- **The first turn of a knob no longer moves the patch on a phone on its
  side.** The edit bar came in above it and pushed it down.
- **What the model makes of a module is in the module's own line** under the
  model view. It was a note over the well that covered the
  names of modules, on a laptop too. The line scrolls: by the wheel, a swipe,
  or <kbd>PageDown</kbd> with the module in focus.
- **The × back from *what goes here?* stays where it is** while the model's
  answer arrives. It starts the line now; it stood at the end, moved as the
  words changed, and a press it moved from under was lost.
- **A module you reach with Tab is brought into view** by the camera, whole
  even in a phone's short well, or from its name down where it is taller than
  the well.
- **With the keys up, a small phone on its side shows the patch.** The patch
  had next to no height there, or lay past the foot of the screen. The line
  under the name and what to do next step aside until the keys go.
- **A small phone opens a patch on its first modules.** With the keys up, or
  in Safari on a small iPhone, the well could open on an empty corner of the
  patch.

### Fixed: skipping the first picks on a phone no longer talks about keys

- **On a touch screen, no message names keys it doesn't have.** After skipping
  the first picks a message about pressing a key and ⌘K lay over both sounds'
  pictures; the line under the level already says how to play.
- **Tapping a field no longer zooms the page on an iPhone.** A style's name, a
  sound's, the tempo and the catalog's search were under 16 px, the size below
  which Safari zooms in as you tap a field, and stays there.
