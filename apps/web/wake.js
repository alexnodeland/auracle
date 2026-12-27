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
//   asks whether the audio clock moves (`check`), and starts it again if not.
// - **A `resume` that never answers** (WebKit 281566): the same check, the same
//   cure.
// - **The first tap.** What wakes the audio is the finger's lift, and the audio
//   takes about 90 ms more: the tapped key was already let go, and its press and
//   its release reached the voices together. So a key struck while the audio is
//   asleep is let go once it has been heard (`firstTap`).
//
// tests/wake.test.mjs has the rules, on a context and a clock made by hand.

/** How long after a press the audio clock must have moved. */
export const CLOCK_MS = 250;
/** How long a stop may take before the start is asked for all the same. */
export const STOP_MS = 120;
/** A key that woke the audio sounds for as long as it was held, between
 *  these. */
export const TAP_MS = { least: 150, most: 600 };
/** …but not if the audio took longer than this to wake: a key tapped into
 *  silence a while ago is not played now. */
export const LATE_MS = 1000;

/** An iPhone or an iPad, which says it is a Mac, but no Mac has a touch
 *  screen. */
export const isApplePhone = (nav) => /iP(hone|ad|od)/.test(nav.userAgent || "") || (nav.platform === "MacIntel" && nav.maxTouchPoints > 1);

/** `make` makes the context, after the session has said what the page is. */
export function createWake({ make, nav = navigator, doc = document, win = window, now = () => performance.now(), later = setTimeout }) {
  const session = nav.audioSession;
  const phone = isApplePhone(nav);
  /** Is an input open? Then the page records as well as plays. */
  function listening(on) {
    if (!session) return;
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
  let checking = false;
  let awakeAt = null; // when the audio last began
  ctx.addEventListener?.("statechange", () => {
    awakeAt = ctx.state === "running" ? now() : null;
  });

  const asleep = () => ctx.state !== "running" && ctx.state !== "closed";
  /** Refused outside a gesture: the next one asks again. */
  const ask = (what) => {
    try {
      return Promise.resolve(ctx[what]()).catch(() => {});
    } catch (_) {
      return Promise.resolve();
    }
  };

  function wake() {
    if (asleep()) ask("resume");
  }
  async function restart() {
    await Promise.race([ask("suspend"), new Promise((done) => later(done, STOP_MS))]);
    if (!left) await ask("resume");
  }
  /** Did the audio clock move since? If not, start the audio again. */
  function check() {
    if (!session || checking) return;
    checking = true;
    const was = ctx.currentTime;
    later(() => {
      checking = false;
      if (!left && ctx.state !== "closed" && ctx.currentTime === was) restart();
    }, CLOCK_MS);
  }

  // The gestures that may start audio: a touch's pointerdown is not one (the
  // HTML spec's activation events are its pointerup and touchend).
  for (const type of ["pointerup", "touchend", "click", "keydown"]) {
    doc.addEventListener(type, () => {
      wake();
      check();
    }, { capture: true, passive: true });
  }
  function seen() {
    if (doc.visibilityState !== "visible") {
      if (!phone) return; // a desktop's tab plays on
      left = true;
      ask("suspend");
    } else if (left) {
      left = false;
      restart().then(check);
    } else wake();
  }
  doc.addEventListener("visibilitychange", seen);
  win.addEventListener("pageshow", () => {
    if (left) seen();
  });

  /** The live voices, with a key that woke the audio let go once heard. */
  function firstTap(live) {
    const { noteOn, noteOff, allOff } = live;
    const struck = new Map(); // note → when, for one struck while asleep
    const ringing = new Map(); // note → the mark of its late release
    live.noteOn = (note, vel) => {
      ringing.delete(note);
      if (asleep()) struck.set(note, now());
      else struck.delete(note);
      noteOn(note, vel);
    };
    live.noteOff = (note) => {
      const at = struck.get(note);
      struck.delete(note);
      if (at == null) return noteOff(note);
      const up = now();
      const length = Math.min(TAP_MS.most, Math.max(TAP_MS.least, up - at));
      const mine = {};
      ringing.set(note, mine);
      (function release() {
        if (ringing.get(note) !== mine) return; // struck again, or all let go
        const wait = asleep() ? (now() - up < LATE_MS ? 20 : 0) : (awakeAt ?? up) + length - now();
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

  return { ctx, wake, listening, firstTap };
}
