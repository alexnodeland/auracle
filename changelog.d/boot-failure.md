### Fixed: a file lost as Auracle starts no longer leaves it loading for ever

- **When a file doesn’t arrive, Auracle tries again by itself, and if that
  fails it says so.** On a connection that drops, one lost file left the
  loading screen up for good, still saying *warming up the engine…*, with
  nothing to press. Another put up *The engine crashed*, when nothing had
  crashed, or an error message over an empty page. Now the page loads once
  more by itself, and if a file is lost again the loading screen says
  *Auracle didn’t load. Check your connection, then reload.*, with
  **RELOAD**. A screen reader reads it out, and Enter presses RELOAD. A slow
  connection is still waited for, however long it takes
  (`failure_flows.spec.js`, #629).
