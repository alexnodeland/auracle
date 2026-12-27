// The audio context, kept awake (wake.js, #860): on a context and a clock the
// test moves by hand, and a Safari's audio session where one is given.
import test from "node:test";
import assert from "node:assert/strict";
import { createWake, isApplePhone, CLOCK_MS, STOP_MS, TAP_MS, LATE_MS } from "../wake.js";

const IPHONE = { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)", platform: "iPhone", maxTouchPoints: 5 };
const MAC = { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", platform: "MacIntel", maxTouchPoints: 0 };
const settle = async () => { for (let i = 0; i < 12; i++) await null; };

/** A wake over a page, a context and a clock. `stopped` is the audio under the
 *  context, which a phone stops without a word: the state stays "running", the
 *  clock stands still, and only a suspend and a resume start it again. */
function rig({ nav = IPHONE, safari = true, state = "suspended", resumes = true } = {}) {
  let t = 0;
  const waits = [];
  const later = (fn, ms) => { waits.push({ at: t + ms, fn }); return waits.length; };
  const doc = Object.assign(new EventTarget(), { visibilityState: "visible" });
  const win = new EventTarget();
  const ctx = Object.assign(new EventTarget(), { state, currentTime: 0, stopped: false, asked: [], resumes });
  const turn = (to) => { if (ctx.state !== to) { ctx.state = to; ctx.dispatchEvent(new Event("statechange")); } };
  ctx.suspend = () => { ctx.asked.push("suspend"); turn("suspended"); return Promise.resolve(); };
  ctx.resume = () => {
    ctx.asked.push("resume");
    if (!ctx.resumes) return new Promise(() => {});
    if (ctx.state !== "running") { ctx.stopped = false; turn("running"); }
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
  const see = async (on) => { doc.visibilityState = on ? "visible" : "hidden"; doc.dispatchEvent(new Event("visibilitychange")); await settle(); };
  const press = async (type = "pointerup") => { doc.dispatchEvent(new Event(type)); await settle(); };
  return { wake, ctx, session, sessionAtMake, pass, see, press, turn, now: () => t };
}
/** The voices, as what reached them and when. */
const voices = (r) => {
  const got = [];
  const live = r.wake.firstTap({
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

test("a resume that never answers is asked for again by the next press, after a stop", async () => {
  const r = rig({ state: "interrupted", resumes: false });
  await r.press();
  await r.pass(CLOCK_MS + STOP_MS);
  assert.deepEqual(r.ctx.asked, ["resume", "suspend", "resume"]);
  r.ctx.resumes = true;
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
  for (const [held, sounds] of [[60, TAP_MS.least], [300, 300], [2000, TAP_MS.most]]) {
    const r = rig();
    const { live, got } = voices(r);
    live.noteOn(60, 0.8);
    await r.pass(held);
    live.noteOff(60);
    await r.pass(90); // what an iPhone takes to begin
    assert.deepEqual(got, [["on", 60, 0, 0.8]], "not let go before the audio began");
    await r.press();
    const began = r.now();
    await r.pass(TAP_MS.most + 100);
    assert.equal(got.length, 2);
    assert.ok(Math.abs(got[1][2] - began - sounds) <= 20, `held ${held} ms: sounded ${got[1][2] - began} ms, not ${sounds}`);
  }
});

test("with the audio awake a key is let go as the finger lifts", async () => {
  const r = rig();
  const { live, got } = voices(r);
  await r.press();
  live.noteOn(60, 0.8);
  await r.pass(30);
  live.noteOff(60);
  assert.deepEqual(got.map((g) => g.slice(0, 3)), [["on", 60, 0], ["off", 60, 30]]);
});

test("a key struck again, or all keys let go, ends the wait; a key tapped into a long silence isn't played after it", async () => {
  const r = rig({ resumes: false });
  const { live, got } = voices(r);
  live.noteOn(60, 0.8);
  live.noteOff(60);
  live.noteOn(60, 0.9);
  await r.pass(LATE_MS + 100);
  assert.deepEqual(got.map((g) => g[0]), ["on", "on"], "held the second time");
  live.noteOff(60);
  live.allOff();
  await r.pass(LATE_MS + 100);
  assert.deepEqual(got.map((g) => g[0]), ["on", "on", "all"]);
  live.noteOn(64, 0.8);
  live.noteOff(64);
  await r.pass(LATE_MS + 50);
  assert.deepEqual(got.slice(3).map((g) => g[0]), ["on", "off"], "let go while nothing sounds");
});
