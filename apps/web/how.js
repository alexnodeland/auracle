// How it works: what the offer changed while there is one, what each control on
// Perform's panel does on this sound, under the hood, the patch's own knobs
// they are turning now, and the rest behind Show more. A part (ADR-030)
// that `createPerform` makes: it owns the element, which control is
// explained, and the rows. What a control turns and what a knob is at are
// PERFORM's.
const { el } = await import(`./dom.js${new URL(import.meta.url).search}`);
const { PALETTE, onThisSound, rowName } = await import(`./words.js${new URL(import.meta.url).search}`);

// What Under the hood says where it has no rows (#526: it was blank, without
// even its heading): none of the controls turns any of the sound's knobs, or
// they are still listening to it, or the engine couldn't measure it (the
// words on the line over the dials). Null: nothing to say, not even the heading.
export function hoodNone({ rows, cur, wire, measuring, wireError }) {
  if (rows) return "";
  if (!cur) return null;
  const listening = wire ? wire.some((w) => w && w.pending) : measuring;
  if (listening) return "listening to this sound…";
  return wire ? "None of the controls turns a knob on this sound." : wireError || null;
}

/** `host`: what plays (`state`), the offer in words (`offered`), what a control turns (`turns`, `rangeOf`), a
 *  knob's names and value (`knobOf`, `knobWord`, `liveValue`, `knobRoom`,
 *  `knobInfo`), and where a press goes (`showKnob`). Returns the element the
 *  well holds and what draws it again. */
export function createHow(host) {
  // Under the hood: the real knobs the controls and Wander are moving, live.
  // The named controls are a *view* onto these; this is where that becomes
  // visible, and each one opens its module in PATCH. Under the control's own
  // words in How it works, which it scrolls with.
  const hood = el("div", "pf-hood");

  // ---------- under the hood ----------
  // Which knobs to show: every knob a reachable control moves, then any knob
  // Wander has carried away from home — at most HOOD_MAX, in that order.
  const HOOD_MAX = 10;
  let hoodRows = new Map(); // addr -> {fill, home, val}
  let hoodKey = "";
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
    const none = said == null ? "-" : said;
    // And how long each value can get (`knobRoom`), which only a new knob, a
    // filter of another kind or SYNC changes: its length, not its words,
    // which follow the tempo while SYNC is on.
    const room = (a) => (host.knobRoom ? host.knobRoom(a) : "100%");
    const key = addrs.length ? addrs.map((a) => `${a}=${info(a).module} ${info(a).label} ${room(a).length}`).join("|") : `none:${none}`;
    if (key === hoodKey) return paintHood();
    hoodKey = key;
    hood.innerHTML = "";
    hoodRows = new Map();
    if (none === "-") return;
    const h = el("div", "pf-hood-h", "Under the hood");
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
      name.append(el("span", "pf-hood-mod", rowName(module)), document.createTextNode(` ${label}`));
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
    hood.append(grid);
    paintHood();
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
  // touched: what you hear it do, and what it turns on this sound, read from
  // this sound's wiring (`perform_wire`'s entry for it, found by its palette
  // index). At the end, behind Show more, what it listens to, and how the deck
  // works, for every control at once. It is a mode of the well (`openWell`), so
  // the controls it describes stay in reach.
  const whyBody = el("div", "pf-why-body hidden");
  whyBody.id = "pf-why-body";
  whyBody.setAttribute("role", "region");
  whyBody.setAttribute("aria-label", "How it works");
  whyBody.tabIndex = -1;
  const howList = el("div", "pf-how-list");
  howList.setAttribute("role", "group");
  howList.setAttribute("aria-label", "Your controls");
  const howHead = el("div", "pf-how-head");
  howHead.append(howList);
  const howOne = el("div", "pf-how-one pf-how-stack");
  // What the control listens to, and then what is true of them all.
  const howAll = el("div", "pf-how-all");
  howAll.id = "pf-how-all";
  const listens = el("div", "pf-how-stack");
  const deckWorks = el("div");
  deckWorks.innerHTML =
    "<p>Each control is a direction in what the instrument can hear. When a sound opens, the instrument nudges every knob once and measures how the sound responds; each control is then wired to the few knobs that move the sound most purely in its direction, and each half is checked on real renders. Hold a control to see which knobs, and with <b>Show measurements</b> on, hover it to see how purely.</p>" +
    "<p>The amber dot on a control’s ring is where this sound measures on it, compared with the sounds in your session. A control that turns only one way on this sound has a ring that is solid on that side and dotted on the other, where it stops at the center. A dim one hasn’t been measured on this sound yet, and does nothing until it has.</p>" +
    "<p>A control drawn in amber can’t be reached by this patch’s knobs (a patch with no drive can’t get grittier by turning a filter). Turn it past the notch and let go, and it adds what is missing or asks for a variant that can, aimed the way you turned it, which arrives on offer, saying how far it went (<i>grittier by 1.8σ</i>, σ being the spread of your session’s sounds) or that it didn’t get there. Short of the notch it springs back and asks nothing.</p>" +
    "<p><b>Wander</b> sets how alive the sound is: <b>still</b>, <b>ideas</b> (variants appear on offer), <b>drift</b> (knob-only steps of the taste walk, glided, about one per phrase), <b>roam</b> (bigger, faster). Its ticks mark where each begins. Let go of it in a new zone and it answers in a second and a half; the thin arc inside its ring fills toward its next move. Structure never changes on its own. Tap Wander to freeze it; touching any other control pauses it for a few seconds.</p>";
  howAll.append(listens, deckWorks);
  const moreBtn = el("button", "btn text fold pf-how-more");
  moreBtn.type = "button";
  moreBtn.setAttribute("aria-controls", howAll.id);
  moreBtn.onclick = () => showMore(howAll.hidden);
  function showMore(open) {
    const at = whyBody.scrollTop;
    howAll.hidden = !open;
    moreBtn.textContent = open ? "Show less" : "Show more";
    moreBtn.setAttribute("aria-expanded", String(open));
    scrollTo(at);
  }
  // Nothing being read moves as what is over it changes, or under the finger
  // as Show less puts its text away: the pane is scrolled to where that leaves
  // it, with room at its foot where it holds too little for that.
  const foot = el("div");
  function scrollTo(top) {
    foot.style.height = "";
    if (top > 0) foot.style.height = `${Math.max(0, top + whyBody.clientHeight - foot.offsetTop - parseFloat(getComputedStyle(whyBody).paddingBottom))}px`;
    whyBody.scrollTop = top;
  }
  // What the offer changed, first while there is one. How far one asked of a
  // control went is on the line over the dials: that, where it grew from and
  // how to hear it are the block's title.
  const offered = el("div", "pf-how-offer");
  const rest = el("div");
  rest.append(howHead, howOne, hood, moreBtn, howAll, foot);
  whyBody.append(offered, rest);
  showMore(false);
  function renderOffered() {
    const o = host.offered();
    const under = rest.offsetTop;
    offered.replaceChildren();
    offered.title = o ? o.came : "";
    if (o) {
      const list = el("ul", "pf-how-changes");
      for (const { name, from, to, does } of o.changes) {
        const row = el("li");
        const what = el("span", from == null ? "" : "mono");
        if (from != null) what.append(`${from} `);
        what.append(el("b", "", does || (to == null ? "" : `→ ${from == null ? rowName(to) : to}`)));
        row.append(el("span", "", rowName(name)), " ", what);
        list.append(row);
      }
      offered.append(el("div", "pf-how-head", "On offer"));
      if (o.aim) offered.append(el("p", "pf-how-aim", o.aim)); // seen where the line over the dials is not
      offered.append(list);
    }
    // One that lands or goes while the rest is read moves none of it.
    scrollTo(whyBody.scrollTop + rest.offsetTop - under);
  }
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
    const under = hood.offsetTop;
    const panel = host.state.panel.join();
    if (howList.dataset.panel !== panel) {
      howList.dataset.panel = panel;
      howList.replaceChildren(...host.state.panel.map((k) => {
        const b = el("button", "btn text pf-how-tab", PALETTE[k].name);
        b.type = "button";
        b.dataset.index = String(k);
        b.onclick = () => {
          howAt = k;
          renderHow();
        };
        return b;
      }));
    }
    // More names than fit scroll sideways: the one chosen is whole.
    for (const b of howList.children) {
      const on = b.dataset.index === String(at);
      b.setAttribute("aria-pressed", String(on));
      if (on) howList.scrollLeft = Math.max(Math.min(howList.scrollLeft, b.offsetLeft), b.offsetLeft + b.offsetWidth - howList.clientWidth);
    }
    // One control's words over the others', which are there unseen: the room is
    // the longest's, so another control's words move nothing under them.
    howOne.replaceChildren();
    listens.replaceChildren();
    host.state.panel.forEach((k, i) => {
      const c = PALETTE[k];
      const [says, how] = [el("div"), el("p", "", c.how)];
      says.append(el("p", "", c.hear), el("p", "", onThis(c, host.state.wire && host.state.wire[i])));
      if (k === at) {
        says.firstChild.className = "pf-how-hear";
        says.lastChild.className = "pf-how-here";
        how.className = "pf-how-how";
      } else for (const e of [says, how]) e.className = "pf-how-room";
      howOne.append(says);
      listens.append(how);
    });
    if (whyBody.scrollTop > howOne.offsetTop) scrollTo(whyBody.scrollTop + hood.offsetTop - under);
  }
  /** What control `c` turns on this sound, by its entry `w` in the wiring. */
  function onThis(c, w) {
    const [lo, hi] = host.rangeOf(w);
    return onThisSound(c.name, {
      pending: !w || !!w.pending,
      search: !!(w && w.search),
      knobs: host.turns(w) ? w.knobs.map(([a]) => host.knobWord(a, true)) : [],
      only: host.turns(w) && lo === 0 && hi > 0 ? c.high : host.turns(w) && hi === 0 && lo < 0 ? c.low : "",
    });
  }

  return { whyBody, renderHood, paintHoodSoon, howTouched, renderHow, renderOffered, showMore };
}
