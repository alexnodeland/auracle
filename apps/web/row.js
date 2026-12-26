// Perform's row: Offer, Take and Pass under the dials, and Keep and Back,
// which the head carries once the sound has left home. A part (ADR-030) that
// `createPerform` makes: it owns the buttons and what they say. What each does
// is PERFORM's.
const { el } = await import(`./dom.js${new URL(import.meta.url).search}`);

/** `host`: what the buttons read (`state`'s offer, `movedFromHome`) and what a
 *  press on each does. Returns the two elements they stand in, the buttons by
 *  name, what lights one its key pressed, and what draws them again. */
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
  // The line under the pads: what OFFER's press does beyond its name.
  const padHint = el("div", "pf-pad-hint mono", "");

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
  // `data-key` (style.css) so its words stay its name; `keys` says the same
  // to assistive tech.
  function pad(key, label, hint, onDown, onUp, { parent = pads, cls = "btn flat caps", kbd = "", keys = "" } = {}) {
    const b = el("button", cls, label);
    b.type = "button";
    b.title = hint;
    b.dataset.pad = key;
    if (kbd) b.dataset.key = kbd;
    if (keys) b.setAttribute("aria-keyshortcuts", keys);
    b.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      host.touch();
      onDown();
    });
    if (onUp) {
      b.addEventListener("pointerup", onUp);
      b.addEventListener("pointerleave", (e) => {
        if (e.buttons) onUp();
      });
    }
    // Keyboard and assistive tech arrive as a click with no pointer behind
    // it (detail 0); a pointer press was already handled on pointerdown.
    b.addEventListener("click", (e) => {
      if (e.detail !== 0) return;
      host.touch();
      onDown();
      if (onUp) setTimeout(onUp, 600);
    });
    padEls[key] = b;
    parent.append(b);
  }
  function flash(key) {
    const b = padEls[key];
    if (!b) return;
    b.classList.remove("flash");
    void b.offsetWidth;
    b.classList.add("flash");
  }

  // Take and Pass act on an offer; until there is one they look it.
  // Waiting, not broken: a disabled pad is dashed, and what they wait for is
  // said once, under OFFER (below), where the same words under each of
  // them crowded the row (#134). An offer not heard yet can still be taken
  // (the heard rule decides only whether the answer counts, `holdAnswer`).
  function paintPads() {
    for (const k of ["take", "pass"]) {
      if (!padEls[k]) continue;
      padEls[k].disabled = !host.state.offer;
    }
    // While B holds an offer, pressing Offer passes on it: the line under
    // it says so before it is pressed, not a toast after. Until then it says
    // what the dashed pads beside it wait for. It is OFFER's description
    // (`aria-describedby`), so a screen reader hears it with the pad.
    const op = padEls.offer;
    if (op) {
      op.textContent = host.state.offer ? "Next" : "Offer";
      padHint.textContent = host.state.offer ? "passes on the offer" : "then take or pass";
      op.title = host.state.offer ? "Pass on the offer and bring the next one" : "Grow a variant of this sound";
    }
  }

  // Keep and Back settle a sound that has moved from home: they sit in the
  // head's moved bar (`paintMoved`), shown exactly when there is something
  // to keep or to go back from. ↵ and ⇧⌫ (ADR-018).
  movedBar.append(el("span", "pf-moved-w mono", "moved"));
  pad("keep", "Keep", "Make this sound home: Back returns here · ↵", host.keep, null, { parent: movedBar, cls: "btn flat caps small pf-keep", kbd: "↵", keys: "Enter" });
  pad("back", "Back", "Glide back to the last sound you kept · ⇧⌫", host.back, null, { parent: movedBar, cls: "btn flat caps small pf-back", kbd: "⇧⌫", keys: "Shift+Backspace" });
  // The pad row: the model's two acts on B and a pass. The printed keys are ADR-018's.
  pad("offer", "Offer", "Grow a variant of this sound · N", () => host.requestOffer(), null, { cls: "btn go caps", kbd: "N", keys: "N" });
  pad("take", "Take", "Make the offer your sound · ⇧↵", host.take, null, { kbd: "⇧↵", keys: "Shift+Enter" });
  // A pass on B without growing another (Next is a pass and an Offer):
  // recorded as Next's pass is, once B has been heard, with its UNDO.
  pad("pass", "Pass", "Pass on the offer without growing another", () => host.passOffer());
  // What OFFER's press does beyond its name, on a line of its own under the
  // pads (`paintPads`): in the pad it took two to four lines, and OFFER stood
  // twice the height of the others (#520). The line keeps its height
  // whatever it says, so the row never moves when B fills or empties (#526).
  padHint.id = "pf-pad-hint";
  pads.append(padHint);
  padEls.offer.setAttribute("aria-describedby", padHint.id);

  return { pads, movedBar, padEls, flash, paintMoved, paintPads };
}
