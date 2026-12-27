// The toasts on the page: a part (ADR-030). It makes a toast's element, with
// its undo, and stands it on the header's line, in the place of the sound's
// name. Which toast is up, which wait and in what order is the queue's, in
// toasts.js, whose `view` this is.
//
// From beside ▶, along the line: what is running keeps its Stop, and nothing but
// the line's own controls is ever covered (`place`). Those are back the moment
// the toast starts to go, and a press on its way to one of them as a toast came
// is still that control's (`settle`). On a phone on its side, whose line holds
// the places too, it stands just under it and covers nothing there; and where
// the line is so narrow that the switch has a row of its own, on that row.
const stamp = new URL(import.meta.url).search;
const { $ } = await import(`./dom.js${stamp}`);
const { motionMs } = await import(`./ink.js${stamp}`);
const { createToastLane } = await import(`./toasts.js${stamp}`);
const { HOLD_MS, onSheet } = await import(`./parts.js${stamp}`);

/** Between the toast and what it stands beside, in px: the line's own gap. */
const GAP = 8;
/** …and beside Stop on a phone, where the room is wanted. */
const NEAR = 4;
/** No wider than this, or with Stop standing on it, and a toast is tight: its
 *  action is on two lines at its end, clear of its words, in px. */
const TIGHT = 320;
/** The widest a toast is on a wide window, in px: about 80 letters to a line. */
const WIDEST = 560;

/** The places a toast may have on the line, from the least it covers to the
 *  most: each `{over, to, least, stop}`, `over` what it stands over (the
 *  sound's `name`, what runs' words with it (`job`), or the `line` to its
 *  end; nothing, `under` it), `from`, where that isn't beside ▶, and `to`, its
 *  edges, `least` the narrowest it is made, `stop` where Stop stands in it, and
 *  `tight` where its action is at its end whatever the width. The first its words
 *  fit in on two lines has it, and the last holds what none does, growing down
 *  (`place`).
 *
 *  `at` is the line (header.js `stretch`). On a phone on its side the toast is
 *  under it, from the capsule's own edge, and on the narrowest of phones on the
 *  line's second row, over the switch and nothing else: beside ▶ there is no
 *  room there for both Stop and an action. On a phone held upright it may run
 *  to the line's end, over the switch and …, which have other ways in: beside Stop
 *  there is room for two or three words to a line. Wider, it stops before the
 *  next control. */
export function placesOn(at) {
  const from = at.from + GAP;
  const upTo = (over, to, more = {}) => ({ over, to, least: to - from, ...more });
  if (at.second) return [{ over: "under", from: at.left, to: at.end, least: at.end - at.left, tight: true }];
  if (at.under) return [{ over: "under", from: at.left, to: Math.min(at.end, at.left + WIDEST), least: 0 }];
  if (at.narrow) {
    return [
      at.stop ? upTo("job", at.stop.left - NEAR) : upTo("job", at.next - GAP),
      upTo("line", at.end, at.stop ? { stop: at.stop } : {}),
    ];
  }
  const widest = Math.min(at.next - GAP, from + WIDEST);
  if (at.slot) return [upTo("name", at.slot.left - GAP), upTo("job", at.stop ? at.stop.left - GAP : widest)];
  return [upTo("name", widest, { least: at.name - from })];
}

/** `host`: whether booth mode keeps toasts to itself (`boothQuiet`), and the
 *  header's line, measured now (`stretch`, header.js). */
export function createToastView(host) {
  const holder = $("toasts"), page = document.body;
  // The lane's queue — one toast on screen, `replace`, `urgent`, the backlog's
  // trim and the stale drop — is toasts.js (`createToastLane`), with its rules
  // (read them before adding a toast) and tests/toasts.test.mjs. What stays
  // here is the DOM: the toast's element (`note`), and where it stands. A toast
  // that says a sound joined or left the pool, or was saved or released, is
  // given `bank: true` (rule 6): nothing in the queue takes it off before its
  // turn, neither its age, the backlog's trim, nor a later word or a refusal on
  // its key.
  const toastLane = createToastLane({
    view: {
      show(el) {
        // The line is measured before the toast goes in: the page's layout is
        // as it was then, and measuring it costs nothing.
        const at = host.stretch();
        el.classList.add("fresh");
        holder.appendChild(el);
        shown = el;
        place(at);
        hold();
      },
      remove(el) {
        el.remove();
        if (shown !== el) return;
        shown = null;
        // Another may take its place in this same task, and then the line's
        // controls have not been back between them.
        queueMicrotask(() => { if (!shown) uncover(); });
      },
      // From the moment it starts to go it takes no press, its action retired
      // on the window's boundary (toasts.js `dismiss`), and the line is back
      // under it, unless another toast is about to stand there.
      fade(el) {
        const b = el.querySelector(".toast-undo");
        if (b) { b.disabled = true; b.style.pointerEvents = "none"; }
        el.classList.add("out");
        if (el === shown && !toastLane.peek().queued.length) uncover();
      },
      stack(el, n) {
        const c = el.querySelector(".toast-stack");
        if (!c) return;
        c.textContent = n ? `+${n}` : "";
        c.classList.toggle("hidden", n === 0);
        c.title = n ? `${n} more waiting` : "";
        if (el === shown) place();
      },
    },
    fadeMs: () => motionMs("--d-move"),
  });

  // ---------- where it stands ----------
  let shown = null; // the toast on screen
  let stands = ""; // its place, as one string: a place it has already is not a change
  // What it covers, for the stylesheet: on the header, on the toasts' own box,
  // and on the model view's tag, which can stand in the header. Not on <body>,
  // where each would have the whole page styled again.
  const header = $("header"), beneath = [holder, $("guide")], marked = [header, $("model-tag"), ...beneath];
  // Under the line it covers nothing there, and only its own box says so, and
  // the first steps' pill, which makes way for it on PERFORM.
  const mark = (k, v) => {
    const free = (k === "said" ? v : holder.dataset.said) === "under";
    for (const el of marked) {
      if (v == null || (free && !beneath.includes(el))) delete el.dataset[k];
      else el.dataset[k] = v;
    }
  };
  // What stands over the line: the bank's sheet, ⌘K's list, a lesson, or a sheet
  // of the header's.
  const list = $("cmdk"), root = document.documentElement;
  const alarm = $("alarm"); // it has the place under the line for as long as it is up
  const sheetOver = () => page.classList.contains("bank-open") || !list.classList.contains("hidden") || root.classList.contains("xl-on") || !!holder.closest("dialog");

  /** Stand the toast on the line, in the first of its places (`placesOn`) that
   *  holds its words. Read once: the line before the toast goes in, and then
   *  the toast's height, only where there is another place to go to. */
  function place(at = host.stretch()) {
    if (!shown || shown.classList.contains("out")) return;
    // With a sheet over the line, Stop is under it with the rest, and there is
    // nothing on the line to keep clear of.
    const covered = sheetOver();
    const places = placesOn({ ...at, stop: covered ? null : at.stop, second: at.second && !covered, under: at.under && !covered && alarm.classList.contains("hidden") });
    for (const [i, { over, to, least, stop, tight, from = at.from + GAP }] of places.entries()) {
      holder.style.left = `${from}px`;
      holder.style.width = `${to - from}px`;
      holder.style.setProperty("--least", `${least}px`);
      if (stop) holder.style.setProperty("--beside", `${to - stop.left + NEAR}px`);
      mark("said", over);
      if ("over" in holder.dataset) mark("over", ""); // from under the line onto it, or back
      mark("round", stop ? "" : null);
      // Its shape is the toast's own, and kept as it goes.
      shown.classList.toggle("tight", !!stop || !!tight || to - from <= TIGHT);
      shown.classList.toggle("round", !!stop);
      const now = [over, from, to].join();
      if (i < places.length - 1 && shown.offsetHeight > at.height) continue;
      // Moved under a hand (what runs began or ended): its action waits again.
      if (stands && now !== stands && !shown.classList.contains("fresh")) {
        shown.classList.add("fresh");
        hold();
      }
      stands = now;
      return;
    }
  }

  /** The line as it was. */
  function uncover() {
    stands = "";
    for (const k of ["said", "round", "over"]) mark(k, null);
  }

  // A press meant for the line: for a moment after a toast comes (HOLD_MS, a
  // finger already on its way) and for as long as one is down there, the line's
  // controls take their presses as if it weren't there, unseen under it. Then
  // the toast has them (`data-over`). A toast that takes another's place has
  // them from the start, but its action not until then: the press was the one
  // before's.
  const down = new Set();
  let timer = 0;
  function hold() {
    clearTimeout(timer);
    timer = setTimeout(() => { timer = 0; settle(); }, HOLD_MS);
  }
  function settle() {
    if (!shown || timer || down.size) return;
    shown.classList.remove("fresh");
    if (!shown.classList.contains("out")) mark("over", "");
  }
  header.addEventListener("pointerdown", (e) => down.add(e.pointerId), true);
  for (const lifted of ["pointerup", "pointercancel"]) {
    // Once its click has been heard.
    window.addEventListener(lifted, (e) => { if (down.delete(e.pointerId)) setTimeout(settle, 0); }, true);
  }

  // The line changes under a toast with the window, as what runs begins, ends or
  // gives up words, and as something comes over it or goes. Nothing else on the
  // page moves it.
  window.addEventListener("resize", () => place());
  const slot = $("job-slot");
  const now = () => `${slot.className} ${slot.dataset.form} ${sheetOver()} ${alarm.className}`;
  let was = now();
  const line = new MutationObserver(() => {
    const is = now();
    if (is !== was) place();
    was = is;
  });
  line.observe(slot, { attributes: true, attributeFilter: ["class", "data-form"] });
  for (const el of [page, list, root, alarm]) line.observe(el, { attributes: true, attributeFilter: ["class"] });

  // A sheet is modal: nothing outside it can be pressed or heard. While one is
  // up the toasts are in it, and in the browser's top layer, so the sheet
  // neither cuts them nor moves them. They go in as it opens and not as a toast
  // comes: a live region says what is put in it while it is there.
  const after = holder.nextElementSibling;
  onSheet((sheet) => {
    if (!holder.showPopover) return; // seen behind the sheet, as before it
    if (sheet) {
      sheet.appendChild(holder);
      holder.setAttribute("popover", "manual");
      holder.showPopover();
    } else {
      holder.removeAttribute("popover");
      after.before(holder);
    }
    place();
  });

  function note(text, opts = {}) {
    // Booth attract plays the instrument by itself; its patch loads and pad
    // presses are not news to anyone. A detached element keeps every caller's
    // contract (they may hold the toast) without putting it on screen.
    if (host.boothQuiet() && !opts.urgent) return document.createElement("div");
    const el = document.createElement("div");
    // A refusal is marked, so stage mode (perform.js) can lift it above the
    // stage and say it there.
    el.className = `toast${opts.kind ? " " + opts.kind : ""}${opts.urgent ? " urgent" : ""}`;
    const msg = document.createElement("span");
    msg.className = "toast-msg";
    msg.textContent = text;
    el.appendChild(msg);
    let entry = null;
    if (opts.undo) {
      const b = document.createElement("button");
      b.className = "btn small caps toast-undo";
      b.textContent = opts.undoLabel || "undo";
      b.onclick = () => {
        opts.undo();
        toastLane.dismiss(entry, true);
      };
      el.appendChild(b);
    }
    const stack = document.createElement("span");
    stack.className = "toast-stack mono hidden";
    el.appendChild(stack);
    // A finger swipes it up and away (#134), as it does a phone's own banner; a
    // tap on its words does nothing, and its action keeps its own.
    let y0 = null, dy = 0;
    el.addEventListener("touchstart", (e) => {
      dy = 0;
      y0 = e.target.closest?.("button") || e.touches.length > 1 ? null : e.touches[0].clientY;
    }, { passive: true });
    el.addEventListener("touchmove", (e) => {
      if (y0 == null) return;
      e.preventDefault();
      dy = Math.min(0, e.touches[0].clientY - y0);
      el.style.transform = `translateY(${dy}px)`;
    }, { passive: false });
    // Off the top of the screen counts as lifted: the line is close to it.
    for (const lifted of ["touchend", "touchcancel"]) {
      el.addEventListener(lifted, () => {
        if (y0 == null) return;
        y0 = null;
        el.style.transform = "";
        if (dy < -16) {
          el.classList.add("swiped");
          toastLane.dismiss(entry, true);
        }
      });
    }
    // Whole before it goes in: the lane may show it at once.
    entry = toastLane.add(el, opts);
    return el;
  }

  /** Take a toast off the lane now, whether it is on screen or still waiting —
   *  for a toast whose claim stopped being true before its window ran out. */
  function dropToast(el) {
    toastLane.drop(el);
  }

  // A toast whose undo can no longer fire must not offer it. When the window has
  // closed (a pick or a cut is in the log) the button simply goes: it used to
  // stay as a dead "IN THE LOG", which still looked like a button. With a
  // `label` it stays, disabled, saying why — an edit's undo that another edit
  // has landed on top of ("not the last edit").
  function retireToastUndo(el, label) {
    const b = el?.querySelector?.(".toast-undo");
    if (!b) return;
    if (!label) {
      b.remove();
      return;
    }
    b.disabled = true;
    b.style.pointerEvents = "none";
    b.textContent = label;
  }

  /** Take a toast down because what it says stopped being true — the edit it
   *  confirmed was undone. Wherever it is: on screen, or still waiting its
   *  turn in the lane, where it must not surface later as news. */
  function retireToast(el) {
    toastLane.retire(el);
  }

  /** Whether `el` is still to be said: not said yet, or covered by a refusal
   *  that took the floor, and coming back with its window begun again. */
  const noteWaits = (el) => toastLane.peek().queued.includes(el);
  return { note, noteWaits, dropToast, retireToast, retireToastUndo };
}
