### Added: moving from place to place carries the sound with you

- **A move between Perform, Patch, Evolve, Taste and Learning is one
  motion, not a cut.** What you leave scales and fades, what you
  reach comes in from the other side, and the face of the sound you're
  playing travels from where it was drawn to where it is drawn next:
  Perform's well, the face at OUT, its mark on Taste's map. Where it
  isn't drawn (a sound you have edited has no mark on the map) the face
  fades rather than fly to a spot that isn't it, and while a sound is still
  on its way to you one fades into the other. With
  reduced motion set, every move is instant (`shell_zoom.spec.js`, #131).
- **Hold ⌥ and turn the wheel to zoom from place to place,** one step a
  turn, anywhere on the stage. Over a list that can still scroll that way,
  such as Patch's catalog, the wheel scrolls it as before, and the model
  view you're holding up with ⌥ stays. Ctrl and the wheel, which is how a
  trackpad's pinch arrives, do the same, except over a patch in Patch,
  where they still zoom the patch. On a touch screen, spread two fingers to
  zoom in and pinch to zoom out. At either end, the bar nods
  (`shell_zoom.spec.js`, #131).
- **A sound you open from the bank flies from its row into your hands,**
  wherever the sound you're playing is shown where you are, or to the
  sound in hand in the menu bar (`shell_zoom.spec.js`, #131).
- **Perform's first steps go on to the other places:** after asking for an offer,
  *Press ⌥↑ to zoom out to Taste*, then *Hold ⌥ to see what the model
  believes*. If you had already done Perform's first three steps, the pill
  comes back once for these two, and says what the loop is again at the
  end; its × stops it (`guide_pill.spec.js`, #131).

### Changed: ctrl and the wheel over the stage, and ⌥ and the wheel over a patch

- **Over the stage, ctrl and the wheel and a pinch move you from place to place
  instead of zooming the page,** and on a touch screen neither a pinch nor
  a double tap zooms the page there. Your browser's own zoom (⌘+ and ⌘−,
  or Ctrl + and Ctrl − off a Mac) still works everywhere, and a pinch still
  zooms the page over the bank, the menu bar and the keys (#131).
- **⌥ and the wheel over a patch in Patch move you from place to place instead
  of moving the patch.** The wheel on its own still moves it, and ⇧ and the
  wheel move it sideways (#131).
