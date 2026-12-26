### Fixed: Auracle opened from an iPhone's Home Screen keeps its top row in sight

- **The top row stays below the clock when you turn the phone back upright.**
  Added to the Home Screen as a web app, on iOS 27.2, turning an iPhone on its
  side and back could leave the whole page too high: the sound's name and the ⋯
  menu sat under the clock, with a gap at the bottom, and dragging didn't bring
  them back. The page now returns to its place at once (`home_screen.spec.js`,
  #817).
- **The top row is no longer blurred there.** iOS blurred the page under the
  clock and a little past it, over the sound's name. In Safari itself neither
  happened.
