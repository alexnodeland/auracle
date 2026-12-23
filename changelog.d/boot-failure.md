### Fixed: a file lost as Auracle starts no longer leaves it loading forever

- **When a file doesn’t arrive, Auracle tries again by itself, and if that
  fails it says so.** On a connection that drops, one lost file left the
  loading screen up for good, still saying *warming up the engine…*, with
  nothing to press. Another put up *The engine crashed*, when nothing had
  crashed, or an error message over an empty page. Now the page loads once
  more by itself if the server still answers. If a file is lost again, or
  nothing answers, the loading screen says *Auracle didn’t load. Check your
  connection, then reload.*, with **RELOAD**. A screen reader reads it out,
  and Enter presses RELOAD. A slow connection is still waited for, however
  long it takes (`failure_flows.spec.js`, #629).
- **A start that fails never touches your saved session.** If bringing your
  sounds back failed part way, what had come back so far could be saved over
  the whole session as you left the page. Saving is now off after a start
  like that, and the message says so (`failure_flows.spec.js`).
