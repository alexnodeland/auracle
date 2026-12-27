### Fixed: A quick tap on a key is heard on a busy page

- **A key you tap no longer goes missing.** When the page was busy for a
  moment, as on a phone, a tap's press and its lift could reach the instrument
  together, and that key made no sound at all. It now sounds for 60 ms, about as
  long as a quick tap. A key held for any longer is let go as you lift your
  finger, as before (`tests/wake.test.mjs`, #863).
