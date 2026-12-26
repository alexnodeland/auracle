### Added: the face of the sound you're playing answers what you hear

- **Play, and the face of the sound lights up wherever it is.** Until now
  only stage mode drew what you hear over a sound's face; everywhere else the
  face was a still picture. Now Perform's well, the face at OUT in Patch,
  the face flying from place to place, the Evolve card whose PLAY you
  pressed, and the sound's mark on Taste's map and Learning's ring all do it
  too, at their own size: the outline lights up as loud as the sound is,
  the outline of what you hear right now is drawn over it, and it fades like
  phosphor when the sound stops. A small face, like a mark on the map, only
  brightens its outline.
- **Each face answers its own sound.** With an offer in B, Perform's two
  faces each show what you hear of their own sound: at *Yours* only
  yours, at *Offer* or holding B only the offer, and both in between. An Evolve card
  answers its own PLAY and never the other card's.
- **It costs little and stops in silence.** Nothing is drawn or measured
  while nothing sounds, and with reduced motion set on your system the
  faces stay still (`live_faces.spec.js`).

### Changed: a sound picked from the bank opens where you are

- **Clicking a row in the bank no longer takes you to Patch.** A pool sound
  or a preset clicked in Perform, Evolve, Taste or Learning now opens right
  there, as Enter on a row and ⌘K's sounds already did, and its face flies
  from the row to where the sound you're playing is shown there. *↓ patch*
  on an Evolve card still opens the sound in Patch (`shell_zoom.spec.js`).
