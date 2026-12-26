### Fixed: a file lost as Auracle starts no longer leaves it loading forever

- **When a file doesn’t arrive, Auracle tries again by itself, and if that
  fails it says so.** On a connection that drops, one lost file left the
  loading screen up for good, still saying *warming up the engine…*, with
  nothing to press, or left the page with no styles at all. Another put up *The
  engine crashed*, when nothing had crashed, or an error message over an empty
  page. Now the page loads once more by itself if the server still answers. If
  a file is lost again, or nothing answers, the loading screen says *Auracle
  didn’t load. Check your connection, then reload.*, with **RELOAD**. A screen
  reader reads it out, and Enter presses RELOAD. A slow connection is still
  waited for, as long as something arrives each minute
  (`failure_flows.spec.js`, #629).
- **A start that fails never touches your saved session.** If bringing your
  sounds back failed part way, what had come back so far could be saved over
  the whole session as you left the page. Saving is now off after a start
  like that, and the message says so for as long as it is, whatever else comes
  up in its place. *Reset your taste…* then asks about the session you had
  saved, downloads its taste and keeps its saved sounds, even when the engine
  has crashed; it used to delete them (`failure_flows.spec.js`).
- **A saved session Auracle can’t read is never lost to a full disk.** It keeps
  a copy before you start fresh or reset. With no room in the browser’s storage
  for the copy, *Reset your taste…* deleted the only session you had. Now it
  waits for the copy, and **START FRESH** is offered only once the copy is
  there. A session that did come back is saved as you play, for as long as a
  save fits (`failure_flows.spec.js`).
- **A save that fails is said again.** If the message about it gave way to
  *Reset your taste…* and you kept your taste, the message was gone for good,
  and later failures passed without a word. Now the next one is said
  (`failure_flows.spec.js`).
- **Full storage no longer sends you to delete your own session.** The message
  said to clear some site data, and Auracle’s own data is your sounds and your
  taste. It now says to clear some other sites’ data.
- **A pool that stops filling says so, and what still works.** If the pool
  stopped short while you played, the message said *The audio engine failed to
  start* or *The engine crashed*, though it still ran, the sounds that had
  joined weren’t all listed, and the pool’s count said the rest were on their
  way. Now it says *The pool stopped filling. You can still play, pick and
  save.*, with **RELOAD** to try again, and every sound that joined is in the
  bank (`failure_flows.spec.js`, #661).
- **Auracle starts in a browser that blocks its storage,** and with a saved
  setting it can’t read, which it leaves out. Either one stopped it before it
  began (`failure_flows.spec.js`).
