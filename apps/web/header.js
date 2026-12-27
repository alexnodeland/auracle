// The header: a part (ADR-030). It draws what jobs.js says is running, with its
// Stop, and lights the lamp while something is; and it opens the two sheets the
// line has: the sound in hand's (its stars and Save) and the place's …. What
// they show is handed to it, and so is what each control does: the sound, its
// name and ▶ are main.js's, the model view and Find the shell's.
//
// Nothing on the line moves because of what it shows. Each width has one
// layout (style.css), and what runs has a box of one size in it, its Stop at
// its end. On a phone held upright that box comes out of the end of the
// sound's name, which no control is in.
const stamp = new URL(import.meta.url).search;
const { $, el } = await import(`./dom.js${stamp}`);
const { closeSheet, createSlot, openSheet, refuse, wireSlot } = await import(`./parts.js${stamp}`);

/** The words of a job its box has room for: all of them, a word or two, or the
 *  mark alone (each has a box of its own width: style.css, `#job-slot`). */
export function wordsFor(room) {
  return room < 160 ? "icon" : room < 300 ? "short" : "";
}
/** Less than this from ▶ to the next control, in px, and a toast takes the
 *  whole line. */
const NARROW = 320;
/** Between two controls on the line, in px. */
const GAP = 8;
/** The line's controls after what runs, first to last. */
const AFTER = ["places", "depth", "keys-toggle", "cmdk-btn", "model-btn", "more-btn"];

/** The line as a toast finds it (toast-view.js), in px: `from`, ▶'s end, which
 *  it stands beside; `left` and `name`, the ends of the sound's capsule; `slot`,
 *  what runs, and in it `stop`, with the edge it is given while a toast covers
 *  the rest (style.css); `next`, the first control after them; `end`, the last
 *  one's; the line's `height`; whether it is a phone's (`narrow`), with too
 *  little room before `next` for words to stand in; and whether a toast goes
 *  `under` it, or on its `second` row, as the stylesheet says (`--stands`). Where
 *  it has two rows, the narrowest of all, `next` and `height` are the first's,
 *  which ▶ is on: the switch, first on the second, begins left of ▶'s end. With
 *  another screen over the line (stage mode) its wordmark and its × are the
 *  ends. */
export function stretch() {
  const box = (id) => { const r = $(id).getBoundingClientRect(); return r.width > 1 ? r : null; };
  const play = box("inhand-play"), name = box("inhand"), slot = box("job-slot"), stop = slot && box("job-stop");
  const more = box("more-btn"), next = AFTER.map((id) => $("header").contains($(id)) && box(id)).find((r) => r && r.top < play.bottom && r.bottom > play.top);
  const stands = getComputedStyle($("toasts")).getPropertyValue("--stands").trim();
  const at = {
    from: play.right + 1, left: name.left, name: name.right, slot, next: next.left, end: more.right, height: play.top + play.bottom - 2 * $("header").getBoundingClientRect().top, narrow: next.left - play.right < NARROW,
    stop: stop && { left: stop.left - 4, right: slot.right },
    under: stands === "under", second: stands === "second",
  };
  const leave = document.querySelector(".st-leave")?.getBoundingClientRect();
  if (leave) Object.assign(at, { from: document.querySelector(".st-brand").getBoundingClientRect().right, slot: null, stop: null, next: leave.left, end: leave.left - 8, under: false, second: false });
  return at;
}

/** `host`:
 *  - `slotJob`, `stopSlotJob`: what runs, and its Stop (jobs.js);
 *  - `hand()`: the sound in hand, `{id, name, stars, saved, no}`; `no` is why
 *    it can't be rated or saved, if it can't;
 *  - `rate(stars, id)`, `save(on, id)`, `say(words)`;
 *  - `place()`: where you are, `[name, line]`; `film()`: its film, `{label,
 *    length, href}`, or null; `rows()`: what this place alone does, `[{name,
 *    key, run}]`;
 *  - `find(opts)`, `modelView()`, `setModelView(on)`. */
export function createHeader(host) {
  const line = $("header");
  const lamps = [...line.querySelectorAll(".lamp")];

  // ---------- what is running ----------
  let drawn = null; // what the line shows now, as one string: drawn again only when it differs
  let form = null; // {kind, form}: a job's words don't turn long again while it runs
  let ticker = null;
  const slot = createSlot();
  slot.show({ id: "nothing" }); // so a Stop that comes takes no press on its way

  /** Draw what runs, if it isn't what is drawn. Asked for on every change of
   *  jobs.js's, and once a second while an estimate counts down. */
  function renderJobSlot() {
    const job = host.slotJob();
    if (!!job?.ticks !== !!ticker) {
      clearInterval(ticker);
      ticker = job?.ticks ? setInterval(renderJobSlot, 1000) : null;
    }
    const now = job ? [job.kind, job.text, job.short, job.stop ? 1 : 0, Math.round((job.fill ?? 0) * 100)].join("\n") : "";
    if (now === drawn) return;
    const began = !drawn !== !now;
    drawn = now;
    const box = $("job-slot");
    if (began) for (const lamp of lamps) lamp.classList.toggle("thinking", !!job);
    for (const lamp of lamps) lamp.title = job ? job.text : "";
    box.classList.toggle("hidden", !job);
    slot.show(job?.stop ? { id: job.kind, stops: true } : { id: "nothing" });
    if (job) {
      box.dataset.job = job.kind;
      box.title = [job.text, says(job)].filter(Boolean).join("\n");
      box.style.setProperty("--done", `${Math.round((job.fill ?? 0) * 100)}%`);
      $("job-text").textContent = job.text;
      const stop = $("job-stop");
      const had = document.activeElement === stop;
      stop.classList.toggle("hidden", !job.stop);
      stop.setAttribute("aria-label", `Stop: ${job.text}`);
      if (had && !job.stop) $("sound-btn").focus({ preventScroll: true });
      fit(job);
    } else form = null;
    paintSound(); // its sheet says what runs, too
  }
  const says = (job) => [job.title, job.stop ? job.stopSays : ""].filter(Boolean).join(" ");

  /** The longest of the job's words that the line has room for and its box
   *  doesn't cut. A job with no mark says nothing on a phone but its lamp:
   *  its words are in the sound's sheet, a tap away. */
  function fit(job) {
    const box = $("job-slot"), short = $("job-short");
    const forms = ["", "short", "icon"];
    const words = { "": job.text, short: job.short, icon: job.icon ?? "" };
    // Measured with the box at its least: what comes after it is set from the
    // line's end, and stands where it does whatever runs.
    box.dataset.form = "icon";
    const { name, next } = stretch();
    const least = forms.indexOf(wordsFor(next - name - 2 * GAP));
    for (const f of forms.slice(Math.max(least, form?.kind === job.kind ? forms.indexOf(form.form) : 0))) {
      form = { kind: job.kind, form: f };
      box.dataset.form = words[f] ? f : "none";
      box.classList.toggle("stops", !!job.stop);
      short.textContent = f === "short" ? words[f] : ""; // the mark is drawn: a font's ⚡ is any width, and on a phone may be a picture
      if (f === "icon") break;
      const shown = f ? short : $("job-text");
      if (shown.scrollWidth <= shown.clientWidth + 0.5) break;
    }
  }
  window.addEventListener("resize", () => {
    const job = host.slotJob();
    form = null;
    if (job) fit(job);
  });

  // A press acts on what the button said when it began: a job that ended under
  // it is not the next one's Stop.
  wireSlot($("job-stop"), slot, { act: (a) => { if (a.stops && host.slotJob()?.kind === a.id) host.stopSlotJob(); } });

  // ---------- the two sheets ----------
  /** Open `sheet` from `button`, drawn as it opens. A press leaves the keyboard
   *  on no button (main.js's click rule): so does the sheet it opened, once
   *  it is put away. */
  function opens(button, sheet, paint) {
    button.addEventListener("click", (e) => {
      paint(true);
      openSheet(sheet, button);
      const byKey = e.detail === 0;
      sheet.addEventListener("close", () => { if (!byKey && document.activeElement === button) button.blur(); }, { once: true });
    });
    // Esc is the sheet's own: nothing behind it closes for the same press.
    sheet.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      closeSheet();
    });
  }

  const soundSheet = $("sound-sheet"), stars = [...$("sound-stars").children], save = $("sound-save");
  /** The sound's sheet, while it is up or as it opens: what is in hand, how
   *  you rated it, whether it is saved, and what runs. */
  function paintSound(opening = false) {
    if (!opening && !soundSheet.open) return;
    const { name, stars: rated, saved, no } = host.hand();
    const job = host.slotJob();
    $("sound-name").textContent = name;
    $("sound-job").hidden = !job;
    $("sound-job-words").textContent = job?.text ?? "";
    $("sound-job-says").textContent = job ? says(job) : "";
    for (const b of stars) {
      const n = Number(b.dataset.stars);
      b.classList.toggle("lit", n <= rated);
      b.setAttribute("aria-pressed", String(n === rated));
      refuse(b, no?.rate);
    }
    save.setAttribute("aria-pressed", String(saved));
    save.title = saved ? "Saved: no generation replaces it. Press to release it · M" : "Save it, and no generation replaces it · M";
    $("sound-save-w").textContent = saved ? "Saved" : "Save";
    refuse(save, no?.save);
  }
  const rate = (n) => { const { id, no } = host.hand(); no ? host.say(no.rate) : host.rate(n, id); paintSound(); };
  const keep = () => { const { id, saved, no } = host.hand(); no ? host.say(no.save) : host.save(!saved, id); paintSound(); };
  for (const b of stars) b.addEventListener("click", () => rate(Number(b.dataset.stars)));
  save.addEventListener("click", keep);
  // 1 to 5 and M are this sound's while its sheet is up, not the bank row's
  // that the keyboard was on.
  soundSheet.addEventListener("keydown", (e) => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^[1-5]$/.test(e.key)) rate(Number(e.key));
    else if (e.key.toLowerCase() === "m") keep();
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
  opens($("sound-btn"), soundSheet, paintSound);

  const moreBtn = $("more-btn"), moreSheet = $("more-sheet"), film = $("film-row"), model = $("more-model");
  /** The place's own rows. A press puts the sheet away, then acts, with the
   *  keyboard back on … if it came by a key and on nothing if it didn't: what
   *  the row opens gives it back there. */
  const placeRow = ({ name, key, run }) => {
    const row = el("button", "row", name);
    row.type = "button";
    if (key) {
      const end = el("span", "end");
      end.append(el("kbd", "", key));
      row.append(" ", end);
    }
    row.addEventListener("click", (e) => {
      closeSheet();
      if (e.detail) moreBtn.blur();
      run();
    });
    return row;
  };
  /** The place's …: its name, and what belongs to it. */
  function paintMore(opening = false) {
    if (!opening && !moreSheet.open) return;
    // As it opens and never while it is up: a row isn't made again under a press.
    if (opening) $("more-rows").replaceChildren(...host.rows().map(placeRow));
    const [name, what] = host.place();
    $("more-name").textContent = name;
    $("more-line").textContent = what;
    const on = host.modelView();
    model.setAttribute("aria-pressed", String(on));
    $("more-model-on").textContent = on ? "on" : "";
    const f = host.film();
    film.classList.toggle("hidden", !f);
    if (f) {
      film.href = f.href;
      $("film-row-w").textContent = f.label;
      $("film-row-len").textContent = f.length;
    }
  }
  opens(moreBtn, moreSheet, paintMore);
  $("more-find").addEventListener("click", (e) => { closeSheet(); host.find({ pointer: e.detail > 0 }); });
  model.addEventListener("click", () => { closeSheet(); host.setModelView(!host.modelView()); });
  film.addEventListener("click", () => closeSheet());

  return {
    renderJobSlot,
    /** What a sheet shows has changed: draw it again if it is up. */
    paintSheets: () => { paintSound(); paintMore(); },
    /** Where the keyboard goes back to from what Find opened: Find, or … where
     *  the line has no Find. */
    home: () => [$("cmdk-btn"), $("more-btn")].find((b) => b.getClientRects().length) ?? $("more-btn"),
  };
}
