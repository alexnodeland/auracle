// jobs.js: which long work runs, what the menu bar says of it, and what Stop
// does. No page: main.js's side is a stand-in, whose `renderJobSlot` notes
// what the slot would have been told at each draw.
import test from "node:test";
import assert from "node:assert/strict";
import { createJobs } from "../jobs.js";

/** The jobs over a stand-in for main.js: `has` is what it holds of a
 *  generation, ⚡ and an edit being kept; `drawn` the kind of job said at each
 *  draw, null for none; `did` the stops that reached it. */
function setup() {
  const has = { breeding: null, evolvingFrom: null, commitOnSettle: null };
  const drawn = [];
  const did = [];
  const jobs = createJobs({
    breeding: () => has.breeding,
    evolvingFrom: () => has.evolvingFrom,
    commitOnSettle: () => has.commitOnSettle,
    stopBreeding: () => did.push("the generation"),
    stopEvolveFrom: () => did.push("⚡"),
    renderJobSlot: () => drawn.push(jobs.slotJob()?.kind ?? null),
  });
  return { ...jobs, has, drawn, did, says: () => jobs.slotJob()?.text ?? null };
}

test("a job is said until every request of its kind is answered", () => {
  const j = setup();
  assert.equal(j.slotJob(), null);
  j.lampOn("fit");
  j.lampOn("fit");
  j.lampOff("fit");
  assert.equal(j.says(), "refitting your taste map…");
  assert.equal(j.lampLit("fit"), true);
  j.lampOff("fit");
  assert.equal(j.slotJob(), null);
  assert.equal(j.lampLit("fit"), false);
  // An answer nothing was counted for is no debt: the next job is said from
  // its start.
  j.lampOff("fit");
  j.lampOn("fit");
  assert.equal(j.lampLit("fit"), true);
});

test("the slot is drawn again after each change, once the change is made", () => {
  const j = setup();
  j.lampOn("fit");
  j.lampOn("refine_from");
  j.lampOff("refine_from");
  j.lampOff("fit");
  assert.deepEqual(j.drawn, ["fit", "refine_from", "fit", null]);
  j.drawn.length = 0;
  j.fileWait("patch", "Opening Glass Pad…");
  assert.equal(j.drawn.at(-1), "file");
  j.fileWaitEnd("patch");
  assert.equal(j.drawn.at(-1), null);
});

test("of several at once the player's own press is said first, then a generation, ⚡ and a refit; each has its turn as the ones before it end", () => {
  const j = setup();
  for (const job of ["fit", "refine_from", "refine", "keep"]) j.lampOn(job);
  j.fileWait("taste", "Opening mine.json…");
  const said = [];
  for (const end of [() => j.fileWaitEnd("taste"), ...["keep", "refine", "refine_from", "fit"].map((k) => () => j.lampOff(k))]) {
    said.push(j.slotJob().kind);
    end();
  }
  assert.deepEqual(said, ["file", "keep", "refine", "refine_from", "fit"]);
  assert.equal(j.slotJob(), null);
});

test("of the files on their way the newest is said, and one said again under another name is still one", () => {
  const j = setup();
  j.fileWait("patch", "Opening a file…");
  j.fileWait("download", "Downloading your taste…");
  assert.equal(j.says(), "Downloading your taste…");
  j.fileWait("patch", "Opening a file…");
  assert.equal(j.says(), "Opening a file…");
  assert.equal(j.slotJob().short, "Opening…");
  // The name is read out of the file while the engine has it.
  j.fileWait("patch", "Opening Glass Pad…");
  assert.equal(j.says(), "Opening Glass Pad…");
  assert.equal(j.fileWaiting("patch"), true);
  j.fileWaitEnd("patch");
  assert.equal(j.fileWaiting("patch"), false);
  assert.equal(j.says(), "Downloading your taste…");
  // An end nothing waits for ends nothing.
  j.fileWaitEnd("patch");
  assert.equal(j.says(), "Downloading your taste…");
  j.fileWaitEnd("download");
  assert.equal(j.slotJob(), null);
});

test("a generation says how far it is and about how long is left, counted down from the engine's last estimate", (t) => {
  let now = 1000;
  t.mock.method(performance, "now", () => now);
  const j = setup();
  j.lampOn("refine");
  assert.equal(j.says(), "⚡ breeding…", "asked for, and not begun");
  assert.equal(j.slotJob().stop, false, "there is nothing to stop yet");
  j.has.breeding = { done: 0, total: 10, eta: null, etaAt: 0 };
  assert.equal(j.says(), "⚡ breeding 0/10");
  assert.equal(j.slotJob().ticks, false, "with no estimate its words stand still");
  j.has.breeding = { done: 3, total: 10, eta: 40_000, etaAt: now };
  assert.equal(j.says(), "⚡ breeding 3/10 · about 40 s");
  assert.deepEqual([j.slotJob().short, j.slotJob().icon, j.slotJob().fill, j.slotJob().ticks], ["⚡ 3/10", "⚡", 0.3, true]);
  now += 20_000;
  assert.equal(j.says(), "⚡ breeding 3/10 · about 20 s");
  now += 60_000;
  assert.equal(j.says(), "⚡ breeding 3/10 · almost done", "never less than nothing");
  j.has.breeding.done = 10;
  assert.equal(j.says(), "⚡ breeding 10/10", "the last walk is in: nothing is left to wait for");
  j.has.breeding.stopping = true;
  assert.equal(j.says(), "⚡ stopping, ending with what’s bred");
  assert.equal(j.slotJob().stop, undefined, "it has been stopped");
});

test("Stop stops the job that is said, and nothing under it", () => {
  const j = setup();
  j.stopSlotJob();
  j.lampOn("fit");
  j.stopSlotJob();
  assert.deepEqual(j.did, [], "a refit can't be stopped");
  j.lampOn("refine_from");
  j.has.evolvingFrom = { name: "Glass Pad", stoppable: true };
  assert.equal(j.says(), "⚡ evolving Glass Pad");
  j.stopSlotJob();
  assert.deepEqual(j.did, ["⚡"]);
  j.lampOn("refine");
  j.stopSlotJob();
  assert.deepEqual(j.did, ["⚡", "the generation"]);
  j.fileWait("download", "Downloading your taste…");
  j.stopSlotJob();
  assert.deepEqual(j.did, ["⚡", "the generation"], "a file is said over the generation, and has no Stop");
});

test("a job that can be stopped says what its Stop does, here and where it is when there is no room for it here; one that can't be says why", () => {
  const j = setup();
  j.lampOn("refine_from");
  j.has.evolvingFrom = { name: "Glass Pad", stoppable: true };
  const { stop, stopHere, stopThere, title } = j.slotJob();
  assert.equal(stop, true);
  assert.match(stopHere, /^Stop drops the walk/);
  assert.match(stopThere, /^Stop evolving, in ⚡’s ▾ at PATCH, drops the walk/);
  assert.doesNotMatch(title, /can’t be stopped/);
  // In the engine itself, with no farm worker to walk it.
  j.has.evolvingFrom = { name: "Glass Pad", stoppable: false };
  assert.equal(j.slotJob().stop, false);
  assert.match(j.slotJob().title, /can’t be stopped/);
});

test("an edit being kept first says that ⚡ evolves from it only when ⚡ is what waits", () => {
  const j = setup();
  j.lampOn("keep");
  j.has.commitOnSettle = {};
  assert.doesNotMatch(j.slotJob().title, /⚡/);
  j.has.commitOnSettle = { evolving: true };
  assert.match(j.slotJob().title, /⚡ evolves from it/);
});
