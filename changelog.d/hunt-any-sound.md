### Fixed: a cable that can't go anywhere says so at once

- **Tapping the last module's out ○ in PATCH answers right away.** Its cable
  already goes to the amp, so there is nowhere else to plug it, and a toast
  says so. That toast used to wait its turn behind whatever was already up:
  on a sound just opened, a tap on the ○ (or, on a touch screen, beside it)
  showed only a small *+1* for about three seconds, as if nothing had
  happened. It now takes the toast's place the moment you tap, and so does
  the reason when a cable is dropped, or tapped, into a socket it can't feed
  (`patch_fit.spec.js`, #625).
