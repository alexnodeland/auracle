### Fixed: Auracle plays on an iPhone when you tap a key

- **It plays with the phone on silent.** iOS muted Auracle with the switch on
  the side, because the app never said that it is something you listen to. Now
  it does, as a music app would. Music from another app stops at your first
  press in Auracle, and each time you come back to it.
- **It plays after you have been away.** Back from another app or the lock
  screen, iOS could leave the audio stopped while telling Auracle that it was
  running, and no tap brought it back. Auracle now starts it again as you
  return, and checks at each press that it is going.
- **The first tap is heard.** A page's audio starts with your first tap, and
  that key had been let go before it was on, so it made no sound. It is now
  let go once you have heard it, on every device (`keys_wake_audio.spec.js`,
  `tests/wake.test.mjs`, #860).
- Leaving the app, or locking the phone, still silences it.
