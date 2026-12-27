### Fixed: A quick tap on a key is always heard

- **A key you tap plays, however quickly you let it go.** When the page was
  busy for a moment, as on a phone, a tap's press and its lift could reach the
  instrument together, and that key made no sound at all. Every key now sounds
  for at least 60 ms, about as long as a quick tap. A key held for longer is
  let go as you lift your finger, as before (`tests/wake.test.mjs`, #863).
