// Perform's row: the one main button at its right, whose words say what it does
// now, Pass beside it while there is an offer to pass on, and Keep and Back,
// which the head carries once the sound has left home. A part (ADR-030) that
// `createPerform` makes: it owns the buttons and what they say. What each does
// is PERFORM's.
const { el } = await import(`./dom.js${new URL(import.meta.url).search}`);
const { createSlot, wireSlot } = await import(`./parts.js${new URL(import.meta.url).search}`);

/** What the main button is, by what is on offer. `pad` is what finds it
 *  (`data-pad`), `key` the key printed on it and `keys` the same to
 *  assistive tech (ADR-018). */
const OFFER = { id: "offer", pad: "offer", label: "Offer", cls: "btn go pf-main", title: "Grow a variant of this sound · N", key: "N", keys: "N" };
const GROWING = { id: "growing", pad: "offer", label: "Growing…", cls: "btn go breeding pf-main", title: "" };
const TAKE = { pad: "take", label: "Take it", cls: "btn go pf-main", title: "Make the offer your sound · ⇧↵", key: "⇧↵", keys: "Shift+Enter" };

/** `host`: what the buttons read (`state`'s offer, whether one is `growing`,
 *  `movedFromHome`, the clock) and what a press on each does. Returns the two
 *  elements they stand in, the main button, what lights one its key pressed,
 *  and what draws them again. */
export function createRow(host) {
  // Moved: the sound has left home (`movedFromHome`), and Keep or Back can
  // settle it. Shown exactly then, in a slot the head always keeps, so
  // nothing moves when it comes and goes (PATCH's edit bar, the specimen's).
  const movedBar = el("div", "pf-moved");
  movedBar.setAttribute("role", "group");
  movedBar.setAttribute("aria-label", "The sound has moved from home");

  const pads = el("div", "pf-pads");
  pads.setAttribute("role", "group");
  pads.setAttribute("aria-label", "Performance pads");
  const ask = el("div", "pf-ask");
  pads.append(ask);

  // Shown and hidden in place (its slot is kept), so nothing in the head
  // moves when it comes or goes: a jump, not a glide.
  function paintMoved() {
    const on = host.movedFromHome();
    if (movedBar.dataset.state === String(on)) return;
    movedBar.dataset.state = String(on);
    movedBar.classList.toggle("on", on);
    movedBar.setAttribute("aria-hidden", String(!on));
    for (const b of movedBar.querySelectorAll("button")) {
      b.disabled = !on;
      b.tabIndex = on ? 0 : -1;
    }
  }

  const padEls = {};
  // A pad: pressed on pointerdown (a performer's press, not a click), and
  // from the keyboard as a click. `kbd` is its printed key, drawn from
  // `data-key` (parts.css) so its words stay its name; `keys` says the same
  // to assistive tech.
  function pad(key, label, hint, act, { parent, cls, kbd = "", keys = "" } = {}) {
    const b = el("button", cls, label);
    b.type = "button";
    b.title = hint;
    b.dataset.pad = key;
    if (kbd) b.dataset.key = kbd;
    if (keys) b.setAttribute("aria-keyshortcuts", keys);
    const press = () => { host.touch(); act(); };
    b.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      press();
    });
    // Keyboard and assistive tech arrive as a click with no pointer behind
    // it (detail 0); a pointer press was already handled on pointerdown.
    b.addEventListener("click", (e) => { if (e.detail === 0) press(); });
    padEls[key] = b;
    parent.append(b);
    return b;
  }
  function flash(key) {
    const b = padEls[key];
    if (!b) return;
    b.classList.remove("flash");
    void b.offsetWidth;
    b.classList.add("flash");
  }

  // The main button (parts.js `createSlot`): one place, whose act changes as
  // offers come and go, so a press does what it said when it began. An offer
  // lands on the press itself where a spare was ready, and a double tap or a
  // held Enter would then take it unheard: whoever asked for it, what lands is
  // no change of the player's, and the button takes no press for a moment.
  const main = el("button");
  main.type = "button";
  padEls.offer = padEls.take = main;
  const slot = createSlot({ now: host.now });
  wireSlot(main, slot, {
    act({ id }) {
      host.touch();
      if (id === OFFER.id) return void (host.state.offer || host.requestOffer()); // one that landed under the press is not passed on
      if (id === host.state.offer) host.take();
    },
    held: () => { host.touch(); flash("offer"); },
  });

  // `byPlayer`: Pass emptied it, and an Offer may follow at once.
  function paint({ byPlayer = false } = {}) {
    const { offer } = host.state, was = slot.action;
    const is = offer ? { ...TAKE, id: offer } : host.growing() ? GROWING : OFFER;
    slot.show(is, { byPlayer: byPlayer && !offer });
    pass.classList.toggle("on", !!offer);
    pass.disabled = !offer;
    if (was?.id === is.id) return;
    main.className = is.cls;
    main.textContent = is.label;
    main.title = is.title;
    main.dataset.pad = is.pad;
    for (const [name, value] of [["data-key", is.key], ["aria-keyshortcuts", is.keys], ["aria-disabled", is === GROWING && "true"]]) {
      if (value) main.setAttribute(name, value);
      else main.removeAttribute(name);
    }
  }

  // Keep and Back settle a sound that has moved from home: they sit in the
  // head's moved bar (`paintMoved`), shown exactly when there is something
  // to keep or to go back from. ↵ and ⇧⌫ (ADR-018).
  movedBar.append(el("span", "pf-moved-w mono", "moved"));
  pad("keep", "Keep", "Make this sound home: Back returns here · ↵", host.keep, { parent: movedBar, cls: "btn flat caps small pf-keep", kbd: "↵", keys: "Enter" });
  pad("back", "Back", "Glide back to the last sound you kept · ⇧⌫", host.back, { parent: movedBar, cls: "btn flat caps small pf-back", kbd: "⇧⌫", keys: "Shift+Backspace" });
  // Pass: the offer goes and none is grown in its place, with an Undo.
  const pass = pad("pass", "Pass", "Pass on the offer", host.passOffer, { parent: ask, cls: "btn flat pf-pass" });
  ask.append(main);

  return { pads, movedBar, main, flash, paintMoved, paint };
}
