### Fixed: a file that never arrives no longer leaves Auracle loading forever

- **When nothing has arrived for a minute, Auracle tries again by itself, and
  if that fails it says so.** A file whose request is never answered is no
  error to a browser, so the loading screen stayed up for good, still saying
  *warming up the engine…*. Now the page loads once more, and if it is stopped
  again the loading screen says *Auracle didn’t load. Check your connection,
  then reload.*, with **RELOAD**. If the keys or Perform’s controls are what
  never came, the message at the top says that part of Auracle didn’t load. A
  slow connection is still waited for, as long as something arrives each
  minute (`start_says.spec.js`, #789).
- **The second try can’t be lost without a word either.** When a file was lost
  and the page’s own reload was lost too, the loading screen could stay as it
  was for good (in the engine Safari is built on when the connection dropped,
  and in every browser when nothing answered). Five seconds later it now says
  that Auracle didn’t load (`start_says.spec.js`, #789).
