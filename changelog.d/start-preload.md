### Changed: a first visit starts sooner on a slow connection

- **The page asks for the engine as it opens, ahead of what your first screen
  can do without.** The engine is the largest file of a start, and the loading
  screen waits for it. It was asked for last, behind files nothing on the first
  screen uses. Over a 1.6 Mbit/s connection with a 150 ms round trip, the first
  sound is ready about half a second sooner, after 14.3 s, on our stand-in for a
  2018 MacBook Air. A return visit, with the files already kept by your browser,
  changes little.

### Fixed: Safari downloads the engine once

- **On a first visit, Safari no longer downloads the engine twice.** The page
  and the voices each asked for it while it was still on its way, a megabyte
  both times, and the loading screen waited on both. The voices now wait for the
  first copy. Over the same slow connection, Safari on a simulated iPhone 17
  shows the first two sounds after about 13 s, where it took 18 to 19.
