// The audio context, kept awake (wake.js, #860): on a context and a clock the
// test moves by hand, and a Safari's audio session where one is given.
import test from "node:test";
import assert from "node:assert/strict";
import { createWake, isApplePhone, CLOCK_MS, QUICK_MS, START_MS, STOP_MS, TAP_MS } from "../wake.js";

const IPHONE = { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)", platform: "iPhone", maxTouchPoints: 5 };
const MAC = { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", platform: "MacIntel", maxTouchPoints: 0 };
const settle = async () => { for (let i = 0; i < 12; i++) await null; };

/** A wake over a page, a context and a clock. `stopped` is the audio under the
 *  context, which a phone stops without a word: the state stays "running", the
 *  clock stands still, and only a suspend and a resume start it again. A start
 *  takes `slow` ms to say "running" and `more` for its clock to move, and a
 *  suspend on the way ends it, as in WebKit. */
function rig({ nav = IPHONE, safari = true, state = "suspended", resumes = true, slow = 0, more = 0 } = {}) {
  let t = 0;
  const waits = [];
  const later = (fn, ms) => { waits.push({ at: t + ms, fn }); return waits.length; };
  const doc = Object.assign(new EventTarget(), { visibilityState: "visible" });
  const win = new EventTarget();
  const ctx = Object.assign(new EventTarget(), { state, currentTime: 0, stopped: false, asked: [], resumes, coming: null });
  const turn = (to) => { if (ctx.state !== to) { ctx.state = to; ctx.dispatchEvent(new Event("statechange")); } };
  ctx.suspend = () => { ctx.asked.push("suspend"); ctx.coming = null; turn("suspended"); return Promise.resolve(); };
  ctx.resume = () => {
    ctx.asked.push("resume");
    if (!ctx.resumes) return new Promise(() => {});
    if (ctx.state === "running" || ctx.coming) return Promise.resolve();
    const mine = (ctx.coming = {});
    const moves = () => { if (ctx.coming === mine) { ctx.stopped = false; ctx.coming = null; } };
    const runs = () => { if (ctx.coming === mine) { ctx.stopped = true; turn("running"); more ? later(moves, more) : moves(); } };
    slow ? later(runs, slow) : runs();
    return Promise.resolve();
  };
  const session = safari ? { type: "auto" } : undefined;
  let sessionAtMake = null;
  const wake = createWake({ make: () => { sessionAtMake = session?.type; return ctx; }, nav: { ...nav, audioSession: session }, doc, win, now: () => t, later });
  const pass = async (ms) => {
    for (const end = t + ms; t < end;) {
      t += 10;
      if (ctx.state === "running" && !ctx.stopped) ctx.currentTime += 0.01;
      for (const w of waits.splice(0)) w.at <= t ? w.fn() : waits.push(w);
      await settle();
    }
  };
  /** The page too busy to look, while the audio goes on. */
  const busy = (ms) => { t += ms; if (ctx.state === "running" && !ctx.stopped) ctx.currentTime += ms / 1000; };
  const see = async (on) => { doc.visibilityState = on ? "visible" : "hidden"; doc.dispatchEvent(new Event("visibilitychange")); await settle(); };
  const press = async (type = "pointerup") => { doc.dispatchEvent(new Event(type)); await settle(); };
  return { wake, ctx, doc, session, sessionAtMake, pass, busy, see, press, turn, now: () => t };
}
/** The voices, as what reached them and when. */
const voices = (r) => {
  const got = [];
  const live = r.wake.heard({
    noteOn: (n, v) => got.push(["on", n, r.now(), v]), noteOff: (n) => got.push(["off", n, r.now()]), allOff: () => got.push(["all", null, r.now()]),
  });
  return { live, got };
};

test("an iPhone and an iPad are told from a Mac", () => {
  assert.equal(isApplePhone(IPHONE), true);
  assert.equal(isApplePhone({ ...MAC, maxTouchPoints: 5 }), true, "an iPad, which says it is a Mac");
  assert.equal(isApplePhone(MAC), false);
  assert.equal(isApplePhone({ userAgent: "Mozilla/5.0 (Linux; Android 16)", platform: "Linux armv8l", maxTouchPoints: 5 }), false);
});

test("the page says that it plays before it has a context, and that it records while an input is open", () => {
  const r = rig();
  assert.equal(r.sessionAtMake, "playback");
  r.wake.listening(true);
  assert.equal(r.session.type, "play-and-record");
  r.wake.listening(false);
  assert.equal(r.session.type, "playback");
  assert.doesNotThrow(() => rig({ safari: false }).wake.listening(true));
  assert.equal(rig({ nav: MAC }).session.type, "auto", "a Mac has no silent switch");
});

test("a context the phone stopped, still \"running\", plays again on the way back, with no press", async () => {
  const r = rig();
  await r.press();
  await r.pass(CLOCK_MS + 50);
  await r.see(false);
  r.turn("running"); // as WebKit may leave it, whatever was asked
  r.ctx.stopped = true;
  await r.see(true);
  await r.pass(STOP_MS + 20);
  assert.equal(r.ctx.stopped, false);
  assert.equal(r.ctx.state, "running");
});

test("stopped in front of the player, it starts again at the next press; a clock that moves is left alone", async () => {
  const r = rig();
  await r.press();
  await r.pass(CLOCK_MS + 50);
  r.ctx.asked.length = 0;
  await r.press();
  await r.pass(CLOCK_MS + 50);
  assert.deepEqual(r.ctx.asked, [], "it was playing");
  r.ctx.stopped = true;
  await r.press();
  await r.pass(CLOCK_MS + STOP_MS);
  assert.deepEqual(r.ctx.asked, ["suspend", "resume"]);
  assert.equal(r.ctx.stopped, false);
});

test("a resume that never answers is given up after a while, and asked for anew by the next press", async () => {
  const r = rig({ state: "interrupted", resumes: false });
  await r.press();
  await r.pass(START_MS + 50);
  assert.deepEqual(r.ctx.asked, ["resume"]);
  r.ctx.resumes = true;
  await r.press();
  await r.pass(50);
  assert.deepEqual(r.ctx.asked, ["resume", "suspend", "resume"]);
  assert.equal(r.ctx.state, "running");
});

test("keys alone bring back audio whose resume never answers: a key's own press leaves the overdue start to its lift", async () => {
  const r = rig({ state: "interrupted", resumes: false });
  const { live, got } = voices(r);
  const stop = r.ctx.suspend;
  r.ctx.suspend = () => { r.ctx.resumes = true; return stop(); }; // only a stop cures it
  const key = async (n) => {
    r.wake.wake(); // as main.js asks when a key goes down
    live.noteOn(n, 0.8);
    await r.pass(60);
    await r.press();
    live.noteOff(n);
    await r.pass(1800);
  };
  await key(60);
  assert.equal(r.ctx.state, "interrupted");
  await key(62);
  assert.equal(r.ctx.state, "running");
  assert.deepEqual(got.map((g) => g.slice(0, 2)), [["on", 60], ["off", 60], ["on", 62], ["off", 62]]);
  assert.ok(got[3][2] - got[2][2] >= TAP_MS.least, "the second key is heard");
});

test("a start that comes after it was given up for lost is noticed by the next key or press, and not cut off", async () => {
  const late = rig({ more: START_MS + 200 });
  await late.press();
  await late.pass(START_MS + 400);
  const { live, got } = voices(late);
  live.noteOn(60, 0.8);
  await late.pass(QUICK_MS);
  live.noteOff(60);
  assert.deepEqual(got.map((g) => g[0]), ["on", "off"], "let go as the finger lifts");
  const busy = rig();
  await busy.press();
  busy.busy(START_MS + 100);
  await busy.press();
  await busy.pass(CLOCK_MS + STOP_MS);
  assert.deepEqual(busy.ctx.asked, ["resume"], "it was playing");
});

test("a slow start is waited for, however much is tapped meanwhile", async () => {
  for (const [slow, more] of [[300, 0], [450, 100], [40, 900]]) {
    const r = rig({ slow, more });
    for (let i = 0; i < 10; i++) {
      await r.press();
      await r.pass(150);
    }
    assert.ok(!r.ctx.asked.includes("suspend"), `${slow} + ${more} ms: stopped while it was starting`);
    assert.ok(r.ctx.currentTime > 0.4, `${slow} + ${more} ms: ran ${r.ctx.currentTime.toFixed(2)} s`);
  }
});

test("audio the browser starts by itself, a start asked for with no press, and one that comes late are all seen", async () => {
  for (const nav of [IPHONE, MAC]) {
    const r = rig({ nav, safari: nav === IPHONE, resumes: false });
    const { live, got } = voices(r);
    r.wake.wake(); // nothing pressed yet: refused
    await r.pass(START_MS + 100);
    r.ctx.stopped = false;
    r.turn("running");
    await r.pass(100);
    live.noteOn(60, 0.8);
    await r.pass(QUICK_MS);
    live.noteOff(60);
    assert.deepEqual(got.map((g) => g[0]), ["on", "off"], "it runs: let go as the finger lifts");
  }
});

test("the lift of the swipe that leaves the app doesn't start the audio again; a press does, whether or not iOS said that it is back", async () => {
  const r = rig();
  await r.press();
  await r.pass(100);
  await r.see(false);
  await r.press();
  await r.pass(100);
  assert.equal(r.ctx.state, "suspended");
  r.wake.wake(); // a phrase that was waiting for its sound
  assert.equal(r.ctx.state, "suspended");
  r.doc.visibilityState = "visible";
  await r.press();
  assert.equal(r.ctx.state, "running");
});

test("a phone is silent once the app is left, and stays so until it is back; a desktop's tab plays on", async () => {
  const phone = rig();
  await phone.press();
  await phone.see(false);
  await phone.pass(CLOCK_MS + STOP_MS);
  assert.equal(phone.ctx.state, "suspended");
  const mac = rig({ nav: MAC });
  await mac.press();
  await mac.see(false);
  await mac.pass(CLOCK_MS + STOP_MS);
  assert.equal(mac.ctx.state, "running");
});

test("no browser but Safari has its audio stopped for a clock that stands still", async () => {
  const r = rig({ nav: MAC, safari: false });
  await r.press();
  r.ctx.stopped = true;
  r.ctx.asked.length = 0;
  await r.press();
  await r.pass(CLOCK_MS + STOP_MS);
  assert.deepEqual(r.ctx.asked, []);
});

test("a key that wakes the audio is let go once it was heard, for as long as it was held", async () => {
  for (const [held, sounds, more] of [[60, TAP_MS.least, 0], [300, 300, 0], [2000, TAP_MS.most, 0], [60, TAP_MS.least, 300]]) {
    const r = rig({ more });
    const { live, got } = voices(r);
    live.noteOn(60, 0.8);
    await r.pass(held);
    live.noteOff(60);
    await r.pass(90); // what an iPhone takes to begin
    assert.deepEqual(got, [["on", 60, 0, 0.8]], "not let go before the audio began");
    await r.press();
    const began = r.now() + more; // the clock, not the state
    await r.pass(more + TAP_MS.most + 100);
    assert.equal(got.length, 2);
    assert.ok(Math.abs(got[1][2] - began - sounds) <= 40, `held ${held} ms: sounded ${got[1][2] - began} ms, not ${sounds}`);
  }
});

test("with the audio awake a key is let go as the finger lifts, however soon; one whose press and lift come together sounds as long as a quick tap", async () => {
  const r = rig();
  const { live, got } = voices(r);
  await r.press();
  await r.pass(100);
  live.noteOn(60, 0.8);
  await r.pass(20);
  live.noteOff(60);
  assert.deepEqual(got.splice(0).map((g) => g.slice(0, 3)), [["on", 60, 100], ["off", 60, 120]]);
  live.noteOn(62, 0.8);
  live.noteOff(62);
  live.noteOn(62, 0.8); // twice in one go: struck twice
  live.noteOff(62);
  assert.deepEqual(got.map((g) => g[0]), ["on", "off", "on"]);
  const struck = r.now();
  await r.pass(200);
  assert.deepEqual(got.splice(0).slice(3).map((g) => g.slice(0, 3)), [["off", 62, struck + QUICK_MS]]);
  // A slide that reaches the page in one go: a key at a time, so none is taken
  // from the voices that hold a chord.
  for (const n of [64, 65, 67]) {
    live.noteOn(n, 0.8);
    live.noteOff(n);
  }
  assert.deepEqual(got.map((g) => g.slice(0, 2)), [["on", 64], ["off", 64], ["on", 65], ["off", 65], ["on", 67]]);
  await r.pass(QUICK_MS + 10);
  assert.equal(got.at(-1)[0], "off");
});

test("a finger that slides over the keys before the audio runs plays the key it is on; a chord tapped plays whole", async () => {
  const r = rig();
  const { live, got } = voices(r);
  for (const n of [60, 62, 64]) {
    if (n > 60) live.noteOff(n - 2);
    live.noteOn(n, 0.8);
    await r.pass(50);
  }
  assert.deepEqual(got.map((g) => g.slice(0, 2)), [["on", 60], ["off", 60], ["on", 62], ["off", 62], ["on", 64]]);
  live.noteOff(64);
  live.allOff();
  got.length = 0;
  for (const n of [60, 64, 67]) live.noteOn(n, 0.8);
  for (const n of [60, 64, 67]) live.noteOff(n);
  await r.pass(50);
  assert.deepEqual(got.map((g) => g[0]), ["on", "on", "on"], "all three wait for the audio");
});

test("a key that woke the audio and is being heard isn't cut short by the next key", async () => {
  const r = rig();
  const { live, got } = voices(r);
  live.noteOn(60, 0.8);
  await r.pass(60);
  await r.press();
  live.noteOff(60);
  await r.pass(40);
  live.noteOn(64, 0.8);
  assert.deepEqual(got.map((g) => g.slice(0, 2)), [["on", 60], ["on", 64]]);
  await r.pass(TAP_MS.least);
  assert.deepEqual(got.at(-1).slice(0, 2), ["off", 60]);
});

test("a key struck again, or all keys let go, ends the wait; a key tapped into a long silence isn't played after it", async () => {
  const r = rig({ resumes: false });
  const { live, got } = voices(r);
  live.noteOn(60, 0.8);
  live.noteOff(60);
  live.noteOn(60, 0.9);
  await r.pass(START_MS + 100);
  assert.deepEqual(got.map((g) => g[0]), ["on", "off", "on"], "held the second time");
  live.noteOff(60);
  live.allOff();
  await r.pass(START_MS + 100);
  assert.deepEqual(got.map((g) => g[0]), ["on", "off", "on", "all"]);
  live.noteOn(64, 0.8);
  live.noteOff(64);
  await r.pass(START_MS + 50);
  assert.deepEqual(got.slice(4).map((g) => g[0]), ["on", "off"], "let go while nothing sounds");
});
