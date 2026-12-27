// How it works: what each control on Perform's panel does on this sound, and
// under the hood, the patch's own knobs they are turning now. A part (ADR-030)
// that `createPerform` makes: it owns the two elements, which control is
// explained, and the rows. What a control turns and what a knob is at are
// PERFORM's.
const { el } = await import(`./dom.js${new URL(import.meta.url).search}`);
const { PALETTE, onThisSound } = await import(`./words.js${new URL(import.meta.url).search}`);

// What UNDER THE HOOD says where it has no rows (#526: on a phone the pane
// was blank, without even its heading): none of the controls turns any of
// the sound's knobs, or they are still listening to it, or the engine
// couldn't measure it (the status line's words). `words` null: nothing to
// say, not even the heading. `echo`: the status line over the controls says
// it already, so the hood says it only where that line is out of sight (a
// phone's hood pane, the stylesheet's `.pf-hood.echo`), never twice.
export function hoodNone({ rows, cur, wire, measuring, wireError }) {
  if (rows) return { words: "", echo: false };
  if (!cur) return { words: null, echo: false };
  if (wire) {
    return wire.some((w) => w && w.pending)
      ? { words: "listening to this sound…", echo: true }
      : { words: "None of the controls turns a knob on this sound.", echo: false };
  }
  if (measuring) return { words: "listening to this sound…", echo: true };
  return wireError ? { words: wireError, echo: true } : { words: null, echo: false };
}

/** `host`: what plays (`state`), what a control turns (`turns`, `rangeOf`), a
 *  knob's names and value (`knobOf`, `knobWord`, `liveValue`, `knobRoom`,
 *  `knobInfo`), and where a press goes (`showKnob`, `setWellMode`). Returns
 *  the two elements and what draws each again. */
export function createHow(host) {
  // Under the hood: the real knobs the controls and Wander are moving, live.
  // The named controls are a *view* onto these; this is where that becomes
  // visible, and each one opens its module in PATCH. The strip between the
  // controls and the pads, as the specimen sets it.
  const hood = el("div", "pf-hood");

  // ---------- under the hood ----------
  // Which knobs to show: every knob a reachable control moves, then any knob
  // Wander has carried away from home — at most HOOD_MAX, in that order.
  const HOOD_MAX = 10;
  let hoodRows = new Map(); // addr -> {fill, home, val}
  let hoodKey = "";
  // The rows' scroller and the heading's count, while the hood has rows.
  let hoodGrid = null;
  let hoodCount = null;
  const hoodSeen = new ResizeObserver(() => paintHoodScroll());
  function hoodAddrs() {
    const out = [];
    const add = (a) => {
      if (!out.includes(a) && host.state.cur && host.state.cur.knobs.has(a) && out.length < HOOD_MAX) out.push(a);
    };
    (host.state.wire || []).forEach((w) => {
      if (host.turns(w)) w.knobs.forEach(([a]) => add(a));
    });
    if (host.state.home && host.state.home.knobs && host.state.cur) {
      for (const [a, v] of host.state.cur.knobs) {
        const h = host.state.home.knobs.get(a);
        if (h != null && Math.abs(v - h) > 0.02) add(a);
      }
    }
    return out;
  }
  function renderHood() {
    host.row.paintMoved();
    const addrs = hoodAddrs();
    // The names are part of the key: a sound with no names sent with its
    // tree reaches PERFORM before the bench's rack names its modules, so rows
    // built then read the knobs' labels alone and are rebuilt once the
    // modules arrive (`knobOf`: two of one title numbered, LFO 1 and LFO 2,
    // as the line over the dials and their tooltips name them, #526).
    const info = host.knobOf;
    // With no rows, what is true instead (`hoodNone`). "-": nothing to say.
    const said = hoodNone({ rows: addrs.length, cur: host.state.cur, wire: host.state.wire, measuring: host.state.measuring, wireError: host.state.wireError });
    const none = said.words == null ? "-" : said.words;
    hood.classList.toggle("echo", said.echo);
    // And how long each value can get (`knobRoom`), which only a new knob, a
    // filter of another kind or SYNC changes: its length, not its words,
    // which follow the tempo while SYNC is on.
    const room = (a) => (host.knobRoom ? host.knobRoom(a) : "100%");
    const key = addrs.length ? addrs.map((a) => `${a}=${info(a).module} ${info(a).label} ${room(a).length}`).join("|") : `none:${none}`;
    if (key === hoodKey) return paintHood();
    hoodKey = key;
    hood.innerHTML = "";
    hoodRows = new Map();
    hoodGrid = null;
    hoodCount = null;
    hoodSeen.disconnect();
    hood.classList.remove("scrolls", "cut-top", "cut-bottom");
    if (none === "-") return;
    const h = el("div", "pf-hood-h");
    h.append(el("span", "", "under the hood"), (hoodCount = el("span", "pf-hood-n", "")));
    h.title =
      "The patch’s own knobs these controls are turning now. Click one to open it in Patch, which shows the kept sound until you press Keep.";
    hood.append(h);
    if (none) return hood.append(el("div", "pf-hood-none", none));
    const grid = el("div", "pf-hood-grid");
    for (const a of addrs) {
      const { module, label } = info(a);
      const row = el("button", "pf-hood-row");
      row.type = "button";
      row.title = `${module} ${label}: open in Patch (it shows the kept value until you Keep)`;
      // Drawn unseen in the value's place (style.css): the column is as wide
      // as the longest value it can show, whatever it shows now.
      row.dataset.room = room(a);
      const name = el("span", "pf-hood-name");
      name.append(el("span", "pf-hood-mod", module), document.createTextNode(` ${label}`));
      const track = el("span", "pf-hood-track");
      const fill = el("span", "pf-hood-fill");
      const home = el("span", "pf-hood-home");
      track.append(fill, home);
      const val = el("span", "pf-hood-val mono", "");
      row.append(name, track, val);
      row.onclick = () => host.showKnob && host.showKnob(a);
      // Pressed, from the press to the lift: a scroll that takes the finger
      // (pointercancel) or a finger that leaves takes it off.
      row.addEventListener("pointerdown", () => row.classList.add("down"));
      for (const t of ["pointerup", "pointercancel", "pointerleave"]) row.addEventListener(t, () => row.classList.remove("down"));
      grid.append(row);
      hoodRows.set(a, { row, fill, home, val });
    }
    grid.addEventListener("scroll", paintHoodScroll, { passive: true });
    hoodGrid = grid;
    hood.append(grid);
    hoodSeen.observe(grid);
    paintHood();
    paintHoodScroll();
  }
  // A hood whose rows don't all fit says so: how many are in sight of how
  // many ("3 of 7"), and a fade at each edge that cuts one (#526). Read off
  // the rows where they are, on a scroll, a new list and a resize.
  function paintHoodScroll() {
    const g = hoodGrid;
    if (!g || !g.isConnected) return;
    const top = g.scrollTop;
    const scrolls = g.scrollHeight > g.clientHeight + 1;
    hood.classList.toggle("scrolls", scrolls);
    hood.classList.toggle("cut-top", scrolls && top > 1);
    hood.classList.toggle("cut-bottom", scrolls && top + g.clientHeight < g.scrollHeight - 1);
    if (!hoodCount) return;
    const box = g.getBoundingClientRect();
    const rows = [...g.children];
    const seen = rows.filter((r) => {
      const b = r.getBoundingClientRect();
      return b.top + b.height / 2 >= box.top && b.top + b.height / 2 <= box.bottom;
    }).length;
    const words = scrolls ? `${seen} of ${rows.length}` : "";
    if (hoodCount.textContent !== words) hoodCount.textContent = words;
  }
  function paintHood() {
    if (!host.state.cur) return;
    for (const [a, r] of hoodRows) {
      const v = host.liveValue(a);
      if (v == null) continue;
      r.fill.style.width = `${(v * 100).toFixed(1)}%`;
      const h = host.state.home && host.state.home.knobs ? host.state.home.knobs.get(a) : null;
      r.home.style.left = h == null ? "-10px" : `${(h * 100).toFixed(1)}%`;
      const text = host.knobInfo ? host.knobInfo(a, v).text : `${Math.round(v * 100)}%`;
      // A value longer than its knob should show ("⚠ out of range") widens
      // its room for good rather than being cut.
      if (text.length > r.row.dataset.room.length) r.row.dataset.room = text;
      r.val.textContent = text;
    }
  }
  let hoodQueued = false;
  function paintHoodSoon() {
    if (hoodQueued || !host.state.visible) return;
    hoodQueued = true;
    requestAnimationFrame(() => {
      hoodQueued = false;
      renderHood();
    });
  }

  // ---------- how it works ----------
  // Every control on the panel, a tap apart, opened on the one you last
  // touched: what you hear it do, what it listens to, and what it turns on
  // this sound, read from this sound's wiring (`perform_wire`'s entry for it,
  // found by its palette index). Then how the deck works, for every control
  // at once. Closed at rest; nothing here is drawn as motion. Opened from
  // CONTROLS' head, it is a mode of the well (`setWellMode`): the knobs it
  // describes stay in reach on the right.
  const whyBody = el("div", "pf-why-body hidden");
  whyBody.id = "pf-why-body";
  whyBody.setAttribute("role", "region");
  whyBody.setAttribute("aria-label", "How it works");
  const whyX = el("button", "btn close pf-why-x");
  whyX.type = "button";
  whyX.setAttribute("aria-label", "Close how it works");
  whyX.title = "Close · Esc";
  whyX.onclick = () => host.setWellMode("face");
  const howList = el("div", "pf-how-list");
  howList.setAttribute("role", "group");
  howList.setAttribute("aria-label", "Your controls");
  const howOne = el("div", "pf-how-one");
  const howAll = el("div", "pf-how-all");
  howAll.innerHTML =
    "<p>Each control is a direction in what the instrument can hear. When a sound opens, the instrument nudges every knob once and measures how the sound responds; each control is then wired to the few knobs that move the sound most purely in its direction, and each half is checked on real renders. Hover a control to see which knobs and how purely.</p>" +
    "<p>The amber dot on a control’s ring is where this sound measures on it, compared with the sounds in your session. A control that turns only one way on this sound says so under its name (<i>toward far</i>): its ring is solid on that side, and it stops at the center on the other. One that reads <i>listening…</i> hasn’t been measured on this sound yet, and does nothing until it has.</p>" +
    "<p>A control drawn in amber can’t be reached by this patch’s knobs (a patch with no drive can’t get grittier by turning a filter). Turn it past the notch and let go, and it adds what is missing or asks for a variant that can, aimed the way you turned it, which arrives on offer, saying how far it went (<i>grittier by 1.8σ</i>, σ being the spread of your session’s sounds) or that it didn’t get there. Short of the notch it springs back and asks nothing.</p>" +
    "<p><b>Wander</b> sets how alive the sound is: <b>still</b>, <b>ideas</b> (variants appear on offer), <b>drift</b> (knob-only steps of the taste walk, glided, about one per phrase), <b>roam</b> (bigger, faster). Its ticks mark where each begins. Let go of it in a new zone and it answers in a second and a half; the thin arc inside its ring fills toward its next move. Structure never changes on its own. Tap Wander to freeze it; touching any other control pauses it for a few seconds.</p>";
  whyBody.append(whyX, howList, howOne, howAll);
  // Which control How it works opens on: the one last touched (a palette
  // index), else the panel's first.
  let howAt = null;
  function howTouched(k) {
    if (howAt === k) return;
    howAt = k;
    renderHow();
  }
  function howFocus() {
    return howAt != null && host.state.panel.includes(howAt) ? howAt : host.state.panel[0];
  }
  function renderHow() {
    if (whyBody.classList.contains("hidden")) return;
    const at = howFocus();
    const keep = howList.contains(document.activeElement) ? document.activeElement.dataset.index : null;
    howList.innerHTML = "";
    host.state.panel.forEach((k) => {
      const c = PALETTE[k];
      const b = el("button", "pf-how-tab", c.name);
      b.type = "button";
      b.dataset.index = String(k);
      b.setAttribute("aria-pressed", String(k === at));
      b.onclick = () => {
        howAt = k;
        renderHow();
      };
      howList.append(b);
      if (keep === String(k)) queueMicrotask(() => b.focus({ preventScroll: true }));
    });
    const i = host.state.panel.indexOf(at);
    const c = PALETTE[at];
    const w = host.state.wire && host.state.wire[i];
    const [lo, hi] = host.rangeOf(w);
    const on = onThisSound(c.name, {
      pending: !w || !!w.pending,
      search: !!(w && w.search),
      knobs: host.turns(w) ? w.knobs.map(([a]) => host.knobWord(a, true)) : [],
      only: host.turns(w) && lo === 0 && hi > 0 ? c.high : host.turns(w) && hi === 0 && lo < 0 ? c.low : "",
    });
    howOne.innerHTML = "";
    const h = el("div", "pf-how-h");
    h.append(el("span", "pf-how-name", c.name), el("span", "pf-how-ends mono", `${c.low} · ${c.high}`));
    howOne.append(h, el("p", "pf-how-hear", c.hear), el("p", "pf-how-how", c.how), el("p", "pf-how-here", on));
  }

  return { hood, whyBody, renderHood, paintHoodSoon, howTouched, renderHow };
}
