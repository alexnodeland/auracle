// The job slot in the menu bar, and the wordmark's lamp: a part (ADR-030). It
// draws the job jobs.js says is running, its words as long as the bar has room
// for, and its Stop. The lamp after the wordmark is lit while one runs, and
// where the slot has no room for the words the lamp is a button that opens
// them, and the Stop, in a sheet under the bar.
const { $ } = await import(`./dom.js${new URL(import.meta.url).search}`);
const { LANE_GAP } = await import(`./toasts.js${new URL(import.meta.url).search}`);

/** `host`: the job to show (`slotJob`, or null), and its Stop
 *  (`stopSlotJob`). Whoever changes what runs has it drawn again
 *  (`renderJobSlot`). */
export function createJobSlot(host) {
  // What the job in the slot has taken of the bar, which its own words never
  // give back. They grow and shrink as its estimate counts down, and with them
  // the level's line came and went and the words turned short and long. The
  // line, once gone (`line`), is gone until no job runs or the bar's width
  // (`bar`) changes; a shorter form of the words (`form`) stands until another
  // job has the slot (`kind`) or another part of the bar changes size
  // (`parts`: a sound with a shorter name gives them their room back). Null
  // with no job.
  let slotHeld = null;
  let slotTicker = null;
  function renderJobSlot() {
    const job = host.slotJob();
    $("wm-lamp").classList.toggle("thinking", !!job);
    $("wm-lamp").title = job ? job.text : "";
    const slot = $("job-slot");
    if (!slot) return;
    slot.classList.toggle("hidden", !job);
    if (!job) {
      if (slotTicker) clearInterval(slotTicker);
      slotTicker = null;
      // No job, no lamp to ask: its button and its sheet go with it, and what
      // the level is has its place back.
      lampAsks(null);
      $("where").classList.remove("named");
      slotHeld = null;
      return;
    }
    slot.dataset.job = job.kind;
    $("job-text").textContent = job.text;
    const fill = $("job-fill");
    fill.style.width = job.fill != null ? `${Math.round(job.fill * 100)}%` : "0";
    $("job-stop").classList.toggle("hidden", !job.stop);
    fitJobSlot(job);
    if (job.ticks && !slotTicker) {
      slotTicker = setInterval(() => renderJobSlot(), 1000);
    } else if (!job.ticks && slotTicker) {
      clearInterval(slotTicker);
      slotTicker = null;
    }
  }

  /** The job's words where the bar has room for them, else a word, else
   *  ⚡'s mark, else nothing but the lamp (#521): on a phone the slot has the
   *  width of a mark between the wordmark's lamp and the sound in hand, and
   *  the words used to be cut to "refittin…" while the pill shrank until its
   *  ▶ stood over TAUGHT. The pill keeps its size now (style.css `.inhand`),
   *  and so does the slot. It tries each form, longest first, beside what the
   *  level is and then beside the level's name alone (`.named`), and keeps the
   *  first that cuts nothing short and leaves the bar's end where it is, in
   *  one task, so only that one is drawn. So a job's words come before the
   *  level's line, whatever a font or a platform's key names make of the
   *  widths; what they have taken, they keep (`slotHeld`). With no room even
   *  for ⚡ (or for a job with no mark: a refit, a keep, a file), the slot
   *  stands aside (`none`) and the lamp, lit while it runs, is the sign.
   *  Whole, the words are its text; otherwise they stay its text for a screen
   *  reader, and its title (the lamp's too) says them. Again whenever the
   *  bar's other parts change size (`jobRoom`) and on a resize. */
  function fitJobSlot(job = host.slotJob()) {
    const slot = $("job-slot");
    if (!slot || !job || slot.classList.contains("hidden")) return;
    const short = $("job-short");
    const cut = (el) => el.scrollWidth > el.clientWidth + 0.5;
    const where = $("where");
    const name = where.querySelector(".where-n");
    const line = where.querySelector(".where-d");
    // Whether the level's name has less room than its width, by their layout
    // and not by what `where` could scroll: a move between the levels slides
    // the name in from 14 px to its right (shell.js `paintWhere`), which a
    // scroll width counts and nothing would measure again once it stood, so a
    // refit's words went as EVOLVE was left. A pixel of leave: both round. On
    // a phone the name is not shown, and has no width.
    const nameCut = () => name.offsetWidth > 0 && name.offsetWidth > where.clientWidth - parseFloat(getComputedStyle(where).paddingLeft) + 1;
    // The bar's last part, ⌘K, stands at the bar's end while all has room.
    const bar = slot.parentElement;
    const end = bar.getBoundingClientRect().right - parseFloat(getComputedStyle(bar).paddingRight);
    const fits = (words, named) => {
      where.classList.toggle("named", named);
      return !cut(words) && !nameCut() && (named || !cut(line)) && $("cmdk-btn").getBoundingClientRect().right <= end + 0.5;
    };
    const now = { kind: job.kind, bar: bar.clientWidth, parts: [name, ...bar.children].filter((el) => el !== slot && el !== where).map((el) => el.offsetWidth).join(" ") };
    const was = slotHeld && slotHeld.bar === now.bar ? slotHeld : null;
    const forms = [["", job.text], ["short", job.short], ["icon", job.icon], ["none", ""]].filter(([, words]) => words != null);
    const from = was && was.kind === now.kind && was.parts === now.parts ? Math.max(0, forms.findIndex(([f]) => f === was.form)) : 0;
    let form = "";
    for (const [f, words] of forms.slice(from)) {
      form = f;
      slot.dataset.form = f;
      short.textContent = f ? words : "";
      const shown = f ? short : $("job-text");
      if (f !== "none" && ((!was?.line && fits(shown, false)) || fits(shown, true))) break;
    }
    // Nothing in the slot: the bar as it is with no job.
    if (form === "none") where.classList.remove("named");
    slotHeld = { ...now, form, line: where.classList.contains("named") };
    // STOP is in the slot with its words or its word; with ⚡ alone, or none,
    // the title names the STOP the job keeps elsewhere, and the lit lamp
    // opens the job's words and its STOP (`lampAsks`).
    const stopIn = form === "" || form === "short";
    const says = [job.title, job.stop ? (stopIn ? job.stopHere : job.stopThere) : ""].filter(Boolean).join(" ");
    slot.title = form ? [job.text, says].filter(Boolean).join("\n") : says;
    lampAsks(stopIn ? null : job);
  }
  const jobRoom = typeof ResizeObserver === "function" ? new ResizeObserver(() => fitJobSlot()) : null;
  for (const el of document.querySelectorAll(".menubar > :not(#job-slot)")) jobRoom?.observe(el);
  window.addEventListener("resize", () => fitJobSlot());

  $("job-stop").onclick = host.stopSlotJob;

  // ---------- the lamp opens the job ----------
  // Where the job slot has no room for the job's words and its STOP (⚡ alone,
  // or nothing but the lamp: every job on a phone held upright), the lit lamp
  // is a button (#521, the maintainer's call of 2026-11-01: state stays in
  // sight, and STOP one tap away in the bar). A tap on it, or Enter or Space
  // on it (the focus then on its STOP), opens the job sheet under the bar: the
  // job's words, what it is
  // (the slot's tooltip, which a touch screen never shows), and STOP while the
  // job can be stopped, the slot's own. A tap anywhere else closes it, as
  // KEYS ⋯'s does, and so does Esc (`escFloats`), which hands the focus back
  // to the lamp, and Tab past its last stop, which goes on from the lamp to
  // what follows it. The button stands over the lamp out of the bar's flow and the
  // sheet is outside the bar, so nothing in the bar moves as either comes or
  // goes, nor as a job starts or ends. The sheet's words follow the job
  // (the estimate counts down in it), changed in place, so its STOP is never
  // rebuilt under a finger; with the job over, or the words back in the slot
  // with their STOP, the button and the sheet go.

  /** The lamp asks for `job` (a job whose words the slot cannot show, or
   *  null): its button shown, named by the job's words, and an open sheet
   *  kept to the job. */
  function lampAsks(job) {
    const btn = $("lamp-btn");
    if (!btn) return;
    btn.classList.toggle("hidden", !job);
    if (!job) {
      btn.removeAttribute("aria-label");
      btn.removeAttribute("title");
      if (jobSheetOpen()) setJobSheet(false);
      return;
    }
    btn.setAttribute("aria-label", job.text);
    btn.title = job.text;
    if (jobSheetOpen()) paintJobSheet(job);
  }
  function jobSheetOpen() {
    return !!$("job-sheet") && !$("job-sheet").classList.contains("hidden");
  }
  /** The sheet's words, what the job is, and its STOP, in place. A STOP
   *  that goes while it has the focus hands it to the sheet. */
  function paintJobSheet(job) {
    const sheet = $("job-sheet");
    $("job-sheet-words").textContent = job.text;
    $("job-sheet-says").textContent = [job.title, job.stop ? job.stopHere : ""].filter(Boolean).join(" ");
    const stop = $("job-sheet-stop");
    const had = document.activeElement === stop;
    stop.classList.toggle("hidden", !job.stop);
    if (had && !job.stop) sheet.focus();
  }
  /** Under the bar, from the lamp's button, inside the window. */
  function placeJobSheet() {
    const sheet = $("job-sheet");
    const from = $("lamp-btn").getBoundingClientRect();
    const bar = document.querySelector(".menubar").getBoundingClientRect();
    const w = sheet.getBoundingClientRect().width;
    sheet.style.top = `${Math.round(bar.bottom + LANE_GAP)}px`;
    sheet.style.left = `${Math.round(Math.max(LANE_GAP, Math.min(from.left, window.innerWidth - LANE_GAP - w)))}px`;
  }
  /** Open the sheet, the focus in it so a screen reader says the dialog (the
   *  job's words, what it is, STOP): opened from the keyboard (`keys`), on its
   *  STOP; with a tap or a click, on the sheet itself, as a click parks the
   *  focus on no button (main.js's click rule, below `escSteps`: Space there would
   *  press STOP, not play). Or close it; closed with the focus inside, the
   *  focus goes back to the lamp, or with the lamp gone, to the wordmark
   *  beside it. */
  function setJobSheet(open, { keys = false } = {}) {
    const sheet = $("job-sheet");
    const btn = $("lamp-btn");
    const job = open ? host.slotJob() : null;
    const on = !!job && !btn.classList.contains("hidden");
    const inside = sheet.contains(document.activeElement);
    sheet.classList.toggle("hidden", !on);
    btn.setAttribute("aria-expanded", String(on));
    if (on) {
      paintJobSheet(job);
      placeJobSheet();
      const stop = $("job-sheet-stop");
      (keys && !stop.classList.contains("hidden") ? stop : sheet).focus();
    } else if (inside) {
      (btn.classList.contains("hidden") ? document.querySelector(".brand") : btn).focus();
    }
  }
  /** Whether the press under way has just closed the sheet. */
  let pressShutJobSheet = false;
  // Safari hands a tap that lands beside a button to that button: the press is
  // the bar's and closes the sheet, the click is the lamp's and opened it
  // again, so no tap on the bar near the lamp could close it. Enter and Space
  // (`detail` 0) are no part of a press.
  $("lamp-btn").onclick = (e) => {
    const keys = e.detail === 0;
    if (keys || !pressShutJobSheet) setJobSheet(!jobSheetOpen(), { keys });
  };
  $("job-sheet-stop").onclick = host.stopSlotJob;
  // A press anywhere but the sheet and the lamp closes it, and goes on to
  // what it pressed.
  document.addEventListener("pointerdown", (e) => {
    pressShutJobSheet = jobSheetOpen() && !$("job-sheet").contains(e.target) && !$("lamp-btn").contains(e.target);
    if (pressShutJobSheet) setJobSheet(false);
  }, true);
  // Tab past its last stop (STOP, or the sheet itself for a job with none)
  // closes it and goes on from the lamp, to what follows the lamp in the bar,
  // as if the sheet stood there in the order; Shift+Tab closes it with the
  // focus back on the lamp. The sheet is the page's last part, so Tab past
  // STOP used to leave the page with the sheet still open (#521).
  $("job-sheet").addEventListener("keydown", (e) => {
    if (e.key !== "Tab" || !jobSheetOpen()) return;
    const stop = $("job-sheet-stop");
    const last = stop.classList.contains("hidden") ? $("job-sheet") : stop;
    if (!e.shiftKey && e.target !== last) return;
    if (e.shiftKey) e.preventDefault();
    setJobSheet(false);
    // The browser's own Tab then moves on from here.
    $("lamp-btn").focus();
  });
  // The focus moving to anything else but the lamp closes it. Not a move to
  // nothing: main.js's click rule takes the focus off a STOP just pressed, and
  // a click on a button that takes no focus (Safari, Firefox on a Mac: the
  // lamp itself) moves it nowhere; a press elsewhere is the capture
  // listener's above.
  $("job-sheet").addEventListener("focusout", (e) => {
    const to = e.relatedTarget;
    if (jobSheetOpen() && to && !$("job-sheet").contains(to) && to !== $("lamp-btn")) setJobSheet(false);
  });
  window.addEventListener("resize", () => { if (jobSheetOpen()) placeJobSheet(); });

  return { renderJobSlot, jobSheetOpen, setJobSheet };
}
