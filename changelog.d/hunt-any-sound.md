### Fixed: a cable that can't go anywhere says so at once

- **Tapping the last module's out ○ in Patch answers right away.** Its cable
  already goes to the amp, so there is nowhere else to plug it, and a toast
  says so. That toast used to wait its turn behind whatever was already up:
  on a sound just opened, a tap on the ○ (or, on a touch screen, beside it)
  showed only a small *+1* for about three seconds, as if nothing had
  happened. It now takes the toast's place the moment you tap, and so does
  the reason when a cable is dropped, or tapped, on a socket or a module it
  can't feed (`patch_fit.spec.js`, #625).
- **A modulator's cable put back where it was gets the right reason.** Let go
  on the slot it already drives, it said that nothing else in the patch takes
  modulation, with other slots lit beside it. It now says it is already there.

### Fixed: a tap on NOISE's or LFO's name no longer locks its setting

- **In Patch, a tap on a narrow module's name opens its settings again.** The
  small dot that locks a module's color or wave lay on the middle of NOISE's
  name and over the end of LFO's. A tap or a click on it locked the setting,
  which breeding then left alone, and on a touch screen the module's settings
  did not open. The dot is now at the module's right edge, just past the
  setting it locks (`patch_sheet.spec.js`, #625).

### Fixed: a preset tapped twice no longer leaves the bank over its sound

- **On a phone or a tablet, a quick double tap on a preset opens it and puts
  the bank away.** The second tap was taken for the start of a rename, which a
  preset doesn't have, so the bank stayed up over the sound it had just opened
  until you closed it. A sound in your pool is still renamed by a double tap
  on its name (`shell_phone.spec.js`, #619).
