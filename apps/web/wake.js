// The audio context, awake whenever something is to be heard.
//
// A browser starts a page's audio asleep and wakes it on a gesture. An iPhone
// also stops it while the app is open: a call, the lock screen, another app.
// Four things went wrong there, and each was silence (#134, #860):
//
// - **The silent switch.** Web Audio goes by the switch on the side unless the
//   page says that it plays (`navigator.audioSession`, Safari only). An
//   instrument does. While an input is open it has to say it records as well
//   (`listening`): "playback" alone gives a microphone nothing.
// - **"running", and stopped.** Back from another app, WebKit may leave the
//   context's state at "running" with the audio under it stopped, and a
//   `resume` of a running context does nothing (WebKit 263627, 276687, 291892).
//   Stopped and started again it plays. So on a phone the context is stopped as
//   the app is left and started as it is opened again, and in any Safari a press
//   asks whether the audio clock still moves (`check`), and starts it again if
//   not.
// - **A `resume` that never answers** (WebKit 281566): a start that a press asked
//   for and that has not come in `START_MS` is given up at the next press, and
//   asked for anew. Not sooner: a slow start (Bluetooth) stopped and asked for
//   again at every press would never come.
// - **The first tap.** What wakes the audio is the finger's lift, and the audio
//   takes about 90 ms more: the tapped key was already let go, and its press and
//   its release reached the voices together. So a key struck before the audio
//   runs is let go once it has been heard (`heard`).
//
// And one that no browser is to blame for (#863): a page that was busy for a
// moment gets a tap's press and its lift together, and a key let go in the block
// of audio that it was struck in is silent. `heard` keeps such a key down for as
// long as a quick tap. No other: a key slid off is let go at once, or the voices
// would run out, and take a note from the hand that holds one.
//
// The audio runs when its clock moves, not when its state says so: the state
// comes first. tests/wake.test.mjs has the rules, on a context and a clock made
// by hand.

/** How long after a press the clock of audio that ran must have moved. */
export const CLOCK_MS = 250;
/** How long a start may take. A key tapped longer ago than this, into
 *  silence, is not played when the audio comes. */
export const START_MS = 1500;
/** How often a start is looked at. */
export const LOOK_MS = 20;
/** How long a stop may take before the start is asked for all the same. */
export const STOP_MS = 120;
/** A press and a lift this close came together: no finger is that quick. */
export const TOGETHER_MS = 10;
/** …and that key sounds for a quick tap's length. At 60 ms nearly every sound
 *  is as loud as held for longer; let go in the same block, none is heard. */
export const QUICK_MS = 60;
/** A key that woke the audio sounds for as long as it was held, between
 *  these. */
export const TAP_MS = { least: 150, most: 600 };

/** An iPhone or an iPad, which says it is a Mac, but no Mac has a touch
 *  screen. */
export const isApplePhone = (nav) => /iP(hone|ad|od)/.test(nav.userAgent || "") || (nav.platform === "MacIntel" && nav.maxTouchPoints > 1);

/** `make` makes the context, after the session has said what the page is. */
export function createWake({ make, nav = navigator, doc = document, win = window, now = () => performance.now(), later = setTimeout }) {
  const session = nav.audioSession;
  const phone = isApplePhone(nav);
  /** Is an input open? Then the page records as well as plays. Only a phone is
   *  told: no Mac has a silent switch. */
  function listening(on) {
    if (!session || !phone) return;
    const type = on ? "play-and-record" : "playback";
    try {
      if (session.type !== type) session.type = type;
    } catch (_) {
      /* a Safari without this type: as it was */
    }
  }
  listening(false);
  const ctx = make();

  let left = false; // the app went out of sight, and the context was stopped for it
  let start = null; // a start on its way: when it was asked for, what the clock said, and whether a press asked
  let ranFrom = null; // when the clock began to move; null while it doesn't run
  let checking = false;
  let restarting = false;

  const asleep = () => ctx.state !== "running" && ctx.state !== "closed";
  /** The clock moves: the start has come, however late, and whoever looks. */
  function came() {
    if (!start || ctx.currentTime === start.was) return;
    start = null;
    ranFrom = now();
  }
  const runs = () => (came(), !asleep() && ranFrom != null);
  /** Nothing on its way: none was asked for, or it should have come by now. */
  const idle = () => (came(), !start || now() - start.at >= START_MS);
  /** Refused outside a gesture: the next one asks again. */
  const ask = (what) => {
    try {
      return Promise.resolve(ctx[what]()).catch(() => {});
    } catch (_) {
      return Promise.resolve();
    }
  };
  /** A start is on its way: look until the clock moves. */
  function starting(byPress) {
    const mine = (start = { at: now(), was: ctx.currentTime, byPress });
    ranFrom = null;
    (function look() {
      if (start === mine && !idle()) later(look, LOOK_MS);
    })();
  }
  ctx.addEventListener?.("statechange", () => {
    if (ctx.state !== "running") ranFrom = null;
    else if (idle() && !restarting && ranFrom == null) starting(false); // the browser's own doing
  });

  /** Something is about to sound. A start that a press asked for and that is
   *  overdue is left to the next press, which is this one's lift. */
  function wake() {
    if (left || !asleep()) return;
    if (idle() && !start?.byPress) starting(false);
    ask("resume");
  }
  async function restart() {
    if (restarting) return;
    restarting = true;
    start = ranFrom = null;
    await Promise.race([ask("suspend"), new Promise((done) => later(done, STOP_MS))]);
    restarting = false;
    if (left) return;
    starting(true);
    ask("resume");
  }
  /** It ran: does its clock still move? */
  function check() {
    if (!session || checking) return;
    checking = true;
    const was = ctx.currentTime;
    later(() => {
      checking = false;
      if (!left && idle() && !asleep() && ctx.currentTime === was) restart();
    }, CLOCK_MS);
  }
  function press() {
    if (doc.visibilityState !== "visible") return; // the lift of the swipe that left the app
    left = false;
    if (restarting) return;
    if (session && idle() && start?.byPress) return void restart();
    if (asleep()) {
      if (!start?.byPress || idle()) starting(true);
      ask("resume");
    } else if (idle()) check();
  }

  // The gestures that may start audio: a touch's pointerdown is not one (the
  // HTML spec's activation events are its pointerup and touchend).
  for (const type of ["pointerup", "touchend", "click", "keydown"]) doc.addEventListener(type, press, { capture: true, passive: true });
  function seen() {
    if (doc.visibilityState !== "visible") {
      if (!phone) return; // a desktop's tab plays on
      left = true;
      start = ranFrom = null;
      ask("suspend");
    } else if (left) {
      left = false;
      restart();
    } else wake();
  }
  doc.addEventListener("visibilitychange", seen);
  win.addEventListener("pageshow", () => {
    if (left) seen();
  });

  /** The live voices, with a key let go no sooner than it was heard. */
  function heard(live) {
    const { noteOn, noteOff, allOff } = live;
    const struck = new Map(); // note → when, and whether the audio ran then
    const ringing = new Map(); // note → that press, while its release is late
    live.noteOn = (note, vel) => {
      if (ringing.delete(note)) noteOff(note);
      // A finger that slides along the keys before the audio runs, or while the
      // page is busy, plays the key it is on, not all it went over.
      for (const [n, key] of ringing) {
        if (runs() && !key.ran) continue; // it woke the audio, and is being heard
        ringing.delete(n);
        noteOff(n);
      }
      struck.set(note, { at: now(), ran: runs() });
      noteOn(note, vel);
    };
    live.noteOff = (note) => {
      const key = struck.get(note);
      struck.delete(note);
      if (!key) return noteOff(note);
      const up = now();
      const length = Math.min(TAP_MS.most, Math.max(TAP_MS.least, up - key.at));
      const left = () => {
        if (key.ran) return up - key.at < TOGETHER_MS ? key.at + QUICK_MS - now() : 0;
        return runs() ? ranFrom + length - now() : now() - up < START_MS ? LOOK_MS : 0;
      };
      ringing.set(note, key);
      (function release() {
        if (ringing.get(note) !== key) return; // struck again, or all let go
        const wait = left();
        if (wait > 0) return later(release, wait);
        ringing.delete(note);
        noteOff(note);
      })();
    };
    live.allOff = () => {
      struck.clear();
      ringing.clear();
      allOff();
    };
    return live;
  }

  return { ctx, wake, listening, heard };
}
