// What long work runs, and what the menu bar says of it: a store (ADR-030),
// with no page. It counts the requests in flight, one count per kind of job,
// and holds the files on their way. Starting a job, ending it and stopping the
// one that is said go through its verbs, and it has the slot drawn again after
// each. A generation and ⚡ keep where they are in main.js, which has the slot
// drawn itself when that changes.
import { jobEta } from "./words.js";

/** `host`: a generation (`breeding`), ⚡'s own (`evolvingFrom`) and the edit
 *  being kept first (`commitOnSettle`), each as main.js has it now; the two
 *  that stop one; and `renderJobSlot`, called after every change here. */
export function createJobs(host) {
  // A file on its way (#305): Download your taste, a taste file or a patch
  // file being opened, said from the press until the engine answers, in the
  // slot with the lamp, whatever the toasts are saying. kind -> its words.
  const fileWaits = new Map();
  function fileWait(kind, text) {
    if (!fileWaits.has(kind)) lampOn("file");
    fileWaits.delete(kind); // the newest is the one the slot says
    fileWaits.set(kind, text);
    host.renderJobSlot();
  }
  function fileWaitEnd(kind) {
    if (!fileWaits.delete(kind)) return;
    lampOff("file");
  }
  /** Is a file of this kind on its way? */
  function fileWaiting(kind) {
    return fileWaits.has(kind);
  }
  // Long work has one home: the slot in the menu bar, left of the sound in hand. It
  // shows only while something long runs — "⚡ breeding 3/10 · about 40 s",
  // "⚡ evolving Glass Pad", "refitting your taste map…" — with **stop** where
  // the job can be stopped, and the lamp after the wordmark is lit exactly while the
  // slot is not empty: both are drawn from `lampJobs`, one count per job kind.
  // Each job used to switch the lamp on and its own reply switch it off, so the
  // first reply cleared the lamp of another job still running; and the lamp was
  // the only sign a three-minute generation was running at all.
  const lampJobs = new Map(); // job -> requests in flight
  function lampOn(job) {
    lampJobs.set(job, (lampJobs.get(job) || 0) + 1);
    host.renderJobSlot();
  }
  function lampOff(job) {
    const n = (lampJobs.get(job) || 0) - 1;
    if (n > 0) lampJobs.set(job, n);
    else lampJobs.delete(job);
    host.renderJobSlot();
  }
  /** Does a job of this kind run? */
  function lampLit(job) {
    return lampJobs.has(job);
  }

  /** A stoppable job's sentence for its title, naming the STOP it has in the
   *  slot and the one where the slot has no room for it: `[here, there]`. */
  function stopSays([here, there], does) {
    return { stopHere: `${here} ${does}`, stopThere: `${there} ${does}` };
  }

  /** What the generation still owes, counted down from the worker's last
   *  estimate. */
  function breedLeft() {
    if (!host.breeding() || host.breeding().eta == null) return null;
    return Math.max(0, host.breeding().eta - (performance.now() - host.breeding().etaAt));
  }

  /** The job the slot shows, most important first, or null. Each says its
   *  words (`text`), a word for a bar with no room for them (`short`), and
   *  ⚡'s jobs their mark for one with room for nothing more (`icon`), which
   *  `fitJobSlot` chooses among; and a job that can be stopped, what its stop
   *  does, said of the slot's STOP (`stopHere`) and of the one it keeps where
   *  the slot has no room for STOP (`stopThere`). `ticks`: it is said again
   *  every second, as a generation is once it has an estimate, which counts
   *  down between the worker's updates. */
  function slotJob() {
    // The player's own presses first: a file on its way, and KEEP AS NEW or
    // ⚡ waiting for an edit.
    if (lampJobs.has("file") && fileWaits.size) {
      const text = [...fileWaits.values()].pop();
      return { kind: "file", text, short: `${text.split(" ")[0]}…` };
    }
    if (lampJobs.has("keep")) {
      const evolving = !!(host.commitOnSettle() && host.commitOnSettle().evolving);
      return {
        kind: "keep",
        text: "keeping your edit first…",
        short: "keeping…",
        title: evolving
          ? "Your last edit is still on its way. It is kept as new when it lands, and ⚡ evolves from it."
          : "Your last edit is still on its way. It is kept as new when it lands.",
      };
    }
    if (lampJobs.has("refine")) {
      const b = host.breeding() || {};
      const total = b.total || 0;
      const ticks = b.eta != null;
      if (b.stopping) return { kind: "refine", text: "⚡ stopping, ending with what’s bred", short: "⚡ stopping…", icon: "⚡", fill: total ? b.done / total : 0, ticks };
      const count = total ? ` ${b.done}/${total}` : "…";
      // "about 40 s" (words.js `jobEta`, tests/words.test.mjs).
      const left = total && b.done < total ? jobEta(breedLeft()) : "";
      return {
        kind: "refine",
        text: `⚡ breeding${count}${left ? ` · ${left}` : ""}`,
        short: total ? `⚡${count}` : "⚡ breeding…",
        icon: "⚡",
        fill: total ? b.done / total : 0,
        ticks,
        stop: total > 0,
        title: "EVOLVE POOL is breeding a generation beside you, so keep playing.",
        ...stopSays(["Stop", "EVOLVE POOL’s stop, at EVOLVE,"], "ends it with the children bred so far, and it replaces the lowest-rated sounds it can, as at any generation’s end."),
      };
    }
    if (lampJobs.has("refine_from")) {
      const e = host.evolvingFrom() || {};
      return {
        kind: "refine_from",
        text: `⚡ evolving ${e.name || "this sound"}`,
        short: "⚡ evolving",
        icon: "⚡",
        stop: !!e.stoppable,
        title: e.stoppable
          ? "⚡ evolve from this is breeding from the sound you’re playing."
          : "⚡ evolve from this is breeding from the sound you’re playing, in the engine itself, where it can’t be stopped.",
        ...stopSays(["Stop", "Stop evolving, in ⚡’s ▾ at PATCH,"], "drops the walk, and nothing is added."),
      };
    }
    if (lampJobs.has("fit")) {
      return { kind: "fit", text: "refitting your taste map…", short: "refitting…", title: "Redrawing your taste from everything you taught it." };
    }
    return null;
  }

  /** Stop the job the slot shows, from the slot's STOP or the sheet's. */
  function stopSlotJob() {
    const job = slotJob();
    if (!job) return;
    if (job.kind === "refine") host.stopBreeding();
    else if (job.kind === "refine_from") host.stopEvolveFrom();
  }

  return { lampOn, lampOff, lampLit, fileWait, fileWaitEnd, fileWaiting, slotJob, stopSlotJob };
}
