# Troubleshooting

<p class="lede">What to check when Auracle makes no sound, boots slowly, won’t
breed, or seems not to learn, in the order the causes are most likely.</p>

## No sound

Check in this order:

1. **The pool is still filling.** Boot renders 40 sounds, and the first pair
   is dealt at eight; the rest arrive while you play.
2. **No sound is open.** The header says *no sound*, and Patch *no sound open*. Click a row in the bank.
3. **The browser hasn’t allowed audio yet.** Browsers need a gesture before
   they start audio. Click anywhere, or press a key.
4. **The sound is muted because it failed its check.** A pinned strip says so,
   and stays until it’s resolved. A render that came back broken, silent, or
   mostly DC offset is never played. Open another sound.
5. **Voices are stuck.** Press **◼ SILENCE** in **KEYS ⋯**, at the right of the keys bar.
6. **The level is down.** Check **VOL** at the right of the keys bar.
7. **The tab is muted**, or your computer is sending sound somewhere else.
   Check both.

On an iPhone or iPad, Auracle plays whether or not the phone is on silent, as a
music app does, so turn it down with the volume buttons. Music from another app
stops when you first press something in Auracle, and each time you come back to
it. Leaving Auracle, or locking the screen, silences it; come back, and it plays
again.

## On a phone, the bank and the keys are missing

They are a press away. The button of three lines opens the bank, and the one with a small keybed
brings the keys up. On a phone held upright they are at the two ends of the bar
at the foot of the screen, and on its side both are at the top. See [phones and
tablets](./getting-started/running-locally.md#phones-and-tablets).

## Auracle didn’t load

A file it needs was lost on the way, usually because the connection dropped.
If its server still answers, Auracle loads itself once more. If that fails
too, or nothing answers, the loading screen says *Auracle didn’t load.
Check your connection, then reload.*, with **RELOAD**. Your session is as you
left it: nothing is saved until Auracle has started.

If it says so every time while other sites load, something is keeping one of
its files from arriving: a blocker, a filter on your network, or an update
going out at that moment. Try again in a few minutes, or in a private window.
If the browser was told that the file was lost, its console names it.

A slow connection is not a lost one: Auracle waits for as long as something
arrives each minute. When nothing has, it takes a file for lost, so the
message can take a minute or two to come, and a connection too slow to bring
any one file in a minute gets it too. On an iPhone or iPad, leaving or
reloading while it’s still loading can show the message until the next page
comes; nothing was lost.

*Part of Auracle didn’t load. Check your connection, then reload.*, pinned at
the top once you are in, is the same loss, late: the pool is filling, but the
keys or Perform’s controls did not arrive.

*The audio engine failed to start*, in the same place, is no lost file:
something went wrong in the engine. When that happens before your sounds are
back, nothing is saved for the rest of that visit, so your session stays as
it was, and the message says so until you press **RELOAD**. *Reset your
taste…* then counts, copies and keeps what you had saved. The message can be
*The engine crashed: reload to continue* instead, and your session is just as
safe.

*This build couldn’t read your saved session* means what it says, and nothing
is saved over it. Auracle first copies it, in the same browser storage. Once
the copy is there the message names it and offers **START FRESH**. If your
browser’s storage is full the copy can’t be made: the message says so, with
**TRY AGAIN**, and until it’s made nothing is written over that session, by
*Reset your taste…* either.

A session that did come back is saved as you play. There, *This browser’s
storage is full, so the session can’t be saved* means that a save didn’t fit.
Clear the data of other sites, not of this one, which holds your session. Then
press **TRY AGAIN**.

*The pool stopped filling. You can still play, pick and save.* means that the
rest of the pool isn’t coming on this visit. The sounds that joined are all
there, and the engine still runs. **RELOAD** brings them back and fills the
pool. If nothing is being saved, the message doesn’t say that you can save.

## Boot is slow, or stalls

- **The first load compiles the engine.** Once; later loads are much faster.
- **Coming back to a session** brings your sounds back one at a time, and the
  bar counts them: *recalling 12 of 40 sounds…*. A sound the render workers
  measured as the app loaded, or that an earlier return measured, is read
  back rather than rendered, so a return is usually quick. The rest is
  rendered again, across the render workers where there are some:
  - the sounds of a first visit that had no render workers;
  - a sound that joined while you played: a generation’s, ⚡’s, an edit you
    kept, a patch file you opened, a preset you picked or opened;
  - every sound, after an update that changes how sounds are measured, or
    once the stored measurements pass their limit and are cleared.

  With the render workers, the first eight sounds are always rendered, with
  their audio, so they play at once. On a slow machine with no workers, a
  return that renders everything can take a minute, with the bar moving all
  the way.
- **Render workers slow to start** hold the boot up for five seconds at
  most: the engine waits that long for the first to be ready, then starts on
  its own, and each worker joins the work once it’s ready.
- **Safari limits the render workers**, and boots more slowly than Chrome.
  That’s expected.
- **A worker that fails** hands its work to the engine, over the same draws,
  so it costs time and not sounds.
- **A render that times out twice is dropped.** That draw is skipped, which
  is the one way a boot can end with different sounds from a clean run. It is
  noted in `window.__aurLog` (`[auracle] draw 12 retired after 2 attempts`),
  not the console, because it is a sign of a busy machine rather than a fault.

Add `?farm=0` to the address to boot without the render workers.

## Showing someone a problem

A bug that needs a particular pool or offer is easier to report when it can be
dealt again. Open the instrument in a fresh profile (or a private window) with
`?seed=` and any whole number in the address, for example `?seed=42`, and
reproduce it there. The same address deals the same pool of sounds for
whoever opens it, though a sound you haven't named can be named
differently; the warm start's cards and which side of the table a sound
stands on still shuffle, and what you do after that is yours to repeat
([Overrides](getting-started/running-locally.md#overrides)).

## A rebuild changed nothing

You are almost certainly serving with a cache. Use `make serve`, which tells
the browser not to cache, rather than `python3 -m http.server`. A browser’s
cache will keep serving an old `worker.js` or `.wasm`, and changing the
headers later doesn’t dislodge a module worker it has already cached.

Worse than “nothing changed”: you can end up with an engine and a page from two
different builds.

## Dropouts and clicks

The instrument runs on a real-time audio thread.

- **Another tab doing heavy work** can starve it. Close that tab.
- **A refit is running.** A few seconds of work at most, off the audio thread; it
  shouldn’t cause dropouts, and if it does, that’s worth reporting.
- **A click when a sound changes** shouldn’t happen. If you hear one, it’s a
  bug.
- **UNI with the arpeggiator at a fast rate** is the heaviest setting there
  is, and the first place to look.

## A MIDI controller doesn’t play

The right of the keys bar reads *midi ●* when a device is connected. *midi ?*
means the page can’t reach MIDI at all; click it, and the panel says why:

- **Safari** has no Web MIDI. Use Chrome, Edge, or Firefox.
- **Firefox** asks whether to add a site permission for MIDI. Answer it; if it
  never appeared, press **CONNECT MIDI** in the panel.
- **You refused access** earlier. Allow MIDI for the site in the browser’s site
  settings (the icon left of the address), then press **CONNECT MIDI**.

*midi ○* means another Auracle tab is playing MIDI. Close it, or click
anywhere in this one to play MIDI here.

*midi ·* means MIDI works and the browser sees no device: plug it in again,
and it appears without a reload. On Windows, a device another program has open
can’t be opened by the browser too; close that program and plug it in again.

## AUDIO IN is silent

Its input line says why:

- ***no input yet***: the browser hasn’t been asked. Press **ALLOW INPUT**.
- ***input refused***: you refused it earlier. Allow the microphone for the
  site in the browser’s site settings (the icon left of the address), then
  press **ASK AGAIN**.
- ***no input found*** or ***input didn’t open***: plug in a microphone or an
  interface, close any other app holding it, then press **ASK AGAIN**.
- ***unplugged***: the input went away. Plug it back in; it opens by itself.
- ***nothing plugged in***: no microphone or interface has that number yet.
  Click the input line and pick one.
- The square shows a level but you hear nothing: **MONITOR** is off. It starts
  off every time. Put on headphones, then press it.
- *meter only*: the keys hear the first AUDIO IN’s input. See [your
  inputs](./playing-through.md#your-inputs).

## Evolution does nothing

While a generation breeds, **EVOLVE POOL** is its own progress bar, saying
what each walk came back as (**WALK 3 OF 10** *rated below the pool*), and
when it ends, a toast says what happened.

**Before the model has anything to aim at,** the toast says *Nothing to breed
toward yet. Make a few picks first, then evolve.* Make a few picks in Evolve,
then press it again.

**A generation can put no new sound in the pool,** and its toast says why,
from each walk’s outcome:

- *Generation 4 changed nothing. Pick more pairs, then retry.*
- *Generation 4: none of the 3 rated above what it would replace.* A child joins only if the model rates it above the lowest-rated
  sound it could replace (not saved, nor kept as new and still waiting for
  its first pick).
- A count of each, when the walks differ.

That happens now and then. When it keeps happening:

- **The patch is at its ceilings** (*24/24 modules*), with no room to grow.
  Check the budget beside the guess in Patch.
- **Everything is locked** on the sound you pressed ⚡ on. Locks are exact, and
  **LOCK KNOBS** with **LOCK WIRING** leaves breeding nothing to change. LOCK
  KNOBS alone leaves it the empty modulation slots, so on a sound with none it
  has nothing to change either, and the toast says *No empty modulation slot*
  ([what each lock holds](./rack.md#locks-and-evolving-from-here)).
- **The pool is nearly all saved.** Saves are capped at a quarter of the pool,
  but it’s worth checking if you have been saving a lot.

When every sound the model chose to breed from is out of breeding’s reach, the
toast is different:

> *Generation 4 bred nothing: knobs on their stops, or patches too deep.*

More picks won’t fix that one; moving those knobs off their stops, or taking a
module out, will.

## An edit didn’t take

- **KEEP AS NEW is disabled** until you have changed something. Its tooltip
  says *Nothing to keep yet: turn a knob first*.
- **The edit was refused,** and the toast says why: *That edit to Glass Pad
  didn’t happen*, then the reason.
- **An edit you hadn’t kept isn’t there when you come back.** Usually a toast
  says why. *Your last edit couldn’t come back: its sound is no longer in the
  pool* means that a generation replaced the sound, or that Auracle was open in
  two tabs and the other one saved last. *Your last edit was dropped: the engine
  crashed twice with it open* means that the sound opened without it, so that
  the app could start. After a crash as the edit was being put back, the next
  start leaves it out and says nothing.
- **The rack still shows the sound before.** Reload, and report it.

## The model isn’t learning

First check [its forecasts](./views/learning.md#its-forecasts), rather
than your impression. Then:

- **Fewer than about 20 picks.** It is too early.
- **Your taste may not show in what it measures.** The clearest case is
  stereo width, which it can’t hear at all. Read the **heard** line on the
  modules involved; it will tell you. See [what it cannot
  learn](./teaching.md#what-it-cannot-learn).
- **You have been saving instead of starring.** Saving teaches nothing.
- **Watch the fair-test number.** The line that ends *the number to trust* is
  the skill on the pairs dealt at random, which is every pair Evolve and Patch
  deal. The overall number also counts comparisons you chose (edits, Perform
  offers).

If it has learned something you don’t mean, *Reset your taste…* in [⌘K](./levels.md#k-find-anything)
downloads a copy of your taste, clears what it learned, and leaves your saved
sounds alone.

## The engine stopped

An engine that has stopped shows a pinned alert rather than a toast, and the
alert stays until it’s resolved. Reload the page; your session is kept, and it
comes back.

If it stops again on the same session, that is worth [an
issue](https://github.com/alexnodeland/auracle/issues). Include the console
output.

## I lost work

Your session is in your browser’s storage, and it’s kept as you play. It is
gone if:

- the site’s data was cleared, by you or by a browser cleanup;
- it was a private window;
- you’re on a different browser, machine, or address. The hosted app and a
  copy you serve yourself don’t share storage.

There is no copy on a server, and nothing to recover from. The only backup is
one you downloaded: see [your data](./your-data.md#download-and-open).

## Reporting something

[github.com/alexnodeland/auracle/issues](https://github.com/alexnodeland/auracle/issues).

Include your browser and its version, what you did, the console output, and
the patch file if it’s about one sound. `window.__aur` and `window.__aurLog`
hold what the app logs for debugging.
