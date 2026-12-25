// The toasts on the page: a part (ADR-030). It makes a toast's element, with
// its undo, and stands the lane where it covers nothing the player is working
// on. Which toast is up, which wait and in what order is the queue's, in
// toasts.js, whose `view` this is, and so is the rule for a free spot
// (`placeLane`): this measures the page for it.
const { $ } = await import(`./dom.js${new URL(import.meta.url).search}`);
const { motionMs } = await import(`./ink.js${new URL(import.meta.url).search}`);
const { createToastLane, placeLane, bannerColumn, besideCorner, LANE_GAP, LANE_INSET } = await import(`./toasts.js${new URL(import.meta.url).search}`);

// What the lane keeps clear of (rule 2, toasts.js `placeLane`), measured
// each time a toast shows and whenever the page under it changes:
//  - every control in the level on screen and in the stage around it (the
//    rail, the guide pill): LANE_CONTROLS, all but those drawn on a surface
//    the lane may stand over (LANE_SURFACES: TASTE's map and PATCH's rack,
//    whose sounds and modules reach to their corners, so there is nowhere
//    clear of them to go);
//  - the level's heading and the lines read with it (LANE_HEADS): PERFORM's
//    head with KEEP/BACK's slot, kept while it is empty because they come up
//    there after a turn, and its status line; EVOLVE's question with its
//    pips, each card's foot (its name, PLAY and PICK: a row, however short
//    the name) and the line saying how the pair was dealt; PATCH's, TASTE's
//    and LEARNING's heads, with the line along the top of PATCH's well; the
//    guide pill;
//  - the teaching strips and the panels that open over the stage or beside
//    it (LANE_STRIPS, LANE_COLUMNS), whole: the bands the lane used to step
//    over by hand (#517: EVOLVE's footer was not among them, and the receipt
//    of every pick covered EVOLVE POOL), and TASTE's track of taste over
//    time along the map's foot, its label with it: on a narrow map with the
//    height for it the label is a row of its own over the track, neither a
//    control nor a head, and a phone's banner stood on it (#529).
//  - B in PERFORM's well while it holds an offer or grows one (LANE_FACES):
//    its face, its label and its words are what the player is deciding on,
//    so a toast stands over them only where nowhere else is free of every
//    control (it takes no press, and a control comes first).
// What it may stand over is a level's picture (LANE_PICTURES): PERFORM's
// well, an EVOLVE card's well, the rack, TASTE's map, LEARNING's panels;
// wholly inside one, never across its edge.
export const LANE_CONTROLS = "button, a[href], input:not([type=hidden]), select, textarea, label, [role=slider], [role=tab], [role=button], [role=switch], [role=checkbox], [role=radio], [role=menuitem], [role=application], [tabindex='0']";
const LANE_FACES = [".pf-offer", ".pf-offer-body"];
// The two faces and B's words, as they are drawn (`drawn`).
const LANE_DRAWN = [".pf-faces .pf-face > img.face"];
const LANE_WORDS = [".pf-offer-label", ".pf-offer-body"];
export const LANE_SURFACES = "#taste-crt, #rack-svg";
const LANE_HEADS = [".pf-head", ".pf-moved", ".pf-status", ".ev-head-words", ".duel-foot", "#duel-rule", "#duel-pred", ".pt-head", "#pt-top", ".ts-head", ".md-head", ".md-ph", ".guide"];
export const LANE_PICTURES = [".pf-well", ".duel-well", "#rack-scroll", ".ts-well", ".md-panel"];
// Every `.duel-controls`, not the first: B's buttons are the ones at the
// lane's edge. EVOLVE POOL among them: with nowhere free at all (EVOLVE on a
// 568 x 320 phone) a receipt stands over CIRCUIT and PATCH, not over it.
export const LANE_STRIPS = ["#play-duel", "#duel-mid", ".duel-controls", "#evolve-wrap", ".pf-pads", "#taste-foot", "#taste-time", ".lineage-strip", "#pt-foot", "#tray"];
export const LANE_COLUMNS = ["#nodebank", "#nb-tour", "#bank-tour", "#midi-panel", "#keys-pop"];

// The page can change under a toast already on screen: a tour, the MIDI
// panel, the lineage opening, a rail collapsed or expanded (their class), or
// a part of a level growing or going (BLEND coming up in PERFORM's well
// under an offer, the XY pad or HOW IT WORKS filling the well, the guide
// pill, the line under EVOLVE's cards, EVOLVE POOL becoming its bar with
// STOP beside it: their size, which is none while they are hidden). The lane
// is placed again then, not only when the next toast arrives, a frame later
// and once for any number of changes, and never under the hand
// (`laneUnderHand`); on EVOLVE only when it must be (`laneStays`). PATCH's edges come and go as the camera
// moves past the patch's ends (a banner over the rack on a phone is narrowed
// beside them). PERFORM builds its parts after boot, so what is watched is
// gathered each time the lane is placed.
export const LANE_WATCH = [...LANE_FACES, ".pf-well", ".pf-blend-slot", ".pf-xy", ".pf-why-body", ".pf-hood", ".pf-pads", ".pf-deck", ".guide", ".ev-foot", "#evolve-wrap", "#duel-rule", "#duel-pred", ".duel-row", "#pt-foot", ".pt-edge", ".md-foot", "#taste-time"];

/** `host`: whether booth mode keeps toasts to itself (`boothQuiet`), the
 *  query for a phone on its side (`SHORT_SCREEN`), and where a large face is
 *  drawn in its picture (`vesselIn`). */
export function createToastView(host) {
  // The lane's queue — one toast on screen, `replace`, `urgent`, the backlog's
  // trim and the stale drop — is toasts.js (`createToastLane`), with its rules
  // (read them before adding a toast) and tests/toasts.test.mjs. What stays
  // here is the DOM: the toast's element (`note`), and where the lane sits
  // (rules 1 and 2, `positionToastLane` below). A toast that says a sound
  // joined or left the pool, or was saved or released, is given `bank: true`
  // (rule 6): nothing in the queue takes it off before its turn, neither its
  // age, the backlog's trim, nor a later word or a refusal on its key.
  const toastLane = createToastLane({
    view: {
      show(el) {
        $("toasts").appendChild(el);
        positionToastLane({ fresh: true });
      },
      remove(el) {
        el.remove();
        // The lane empty, the guide pill it stood over is back.
        if (!$("toasts").firstChild) $("guide")?.classList.remove("under-toast");
      },
      // The action retires on the window boundary (toasts.js `dismiss`), and the
      // element fades out (`.toast.out`, over `--d-move`).
      fade(el) {
        const b = el.querySelector(".toast-undo");
        if (b) { b.disabled = true; b.style.pointerEvents = "none"; }
        el.classList.add("out");
      },
      stack(el, n) {
        const c = el.querySelector(".toast-stack");
        if (!c) return;
        c.textContent = n ? `+${n}` : "";
        c.classList.toggle("hidden", n === 0);
        c.title = n ? `${n} more waiting` : "";
      },
    },
    fadeMs: () => motionMs("--d-move"),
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
      b.className = "btn flat caps small toast-undo";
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
    // On a phone a finger swipes the banner up and away (#134), as it does a
    // phone's own; a tap on its words does nothing, its action keeps its own.
    // (The query is asked here, not through PHONE_SCREEN: a word can be said
    // before that line has run.)
    if (window.matchMedia("(max-width: 700px) and (min-height: 501px), (max-height: 500px) and (max-width: 999px)").matches) {
      let y0 = null;
      el.addEventListener("touchstart", (e) => {
        // The finger is on it: the lane stays where it is until it lifts.
        laneTouched = true;
        y0 = e.target.closest?.("button") || e.touches.length > 1 ? null : e.touches[0].clientY;
      }, { passive: true });
      const lifted = () => {
        laneTouched = false;
        if (laneOwed) positionToastLane();
      };
      el.addEventListener("touchcancel", lifted);
      el.addEventListener("touchmove", (e) => {
        if (y0 == null) return;
        e.preventDefault();
        el.style.transform = `translateY(${Math.min(0, e.touches[0].clientY - y0)}px)`;
      }, { passive: false });
      el.addEventListener("touchend", (e) => {
        lifted();
        if (y0 == null) return;
        const dy = e.changedTouches[0].clientY - y0;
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

  // On a phone held upright (#134) the toast is a banner as wide as the
  // screen, so only its height is chosen: the free band nearest the bottom of
  // the level (over the floor of PERFORM's well, under the face), except on
  // EVOLVE, whose cards a thumb swipes up from below to pick: there it keeps
  // to the top of the free space, under the cards' corners, clear of the
  // thumb. On one on its side, a screen too wide for a banner to find a band
  // clear of the level beside the well, it is as wide as its words and stands
  // as on a desk, left of the levels' stops at the right edge. The
  // stylesheet's own queries for those screens.
  const PHONE_SCREEN = window.matchMedia("(max-width: 700px) and (min-height: 501px), (max-height: 500px) and (max-width: 999px)");
  const RAIL_COLUMNS = ["#rail .rail-stop", "#rail .rail-keys"];
  const PHONE_FROM_TOP = new Set(["evolve"]);
  // The narrowest a toast is made to stand inside a picture, in px: a few
  // words to a line and its action beside them.
  const LANE_NARROWEST = 240;
  // …and beside a picture's corner, or inside a tablet's narrow well, where its
  // words may take a line more: only where every other place would cover a
  // control.
  const LANE_BESIDE = 200;
  // A finger on the banner (a swipe under way): the lane is not moved under it.
  let laneTouched = false;
  // A mouse or a pen resting on the lane, from its own pointerenter and
  // pointerleave (below). Not a finger: `:hover` alone would hold the lane,
  // but a touch screen leaves `:hover` on what a finger last tapped, and a
  // finger's pointerleave fires once, as it lifts, so after a tap on a
  // banner's words every change under it was held until something else moved
  // the lane (at 390 × 844 the XY pad came up under the banner, and the banner
  // stayed over the pad).
  let laneHovered = false;
  // A move the hand held back, made when it leaves (`laneUnderHand`).
  let laneOwed = false;

  /** Is the hand on the lane? A background change never moves what is under
   *  it (ADR-025): a mouse or a pen resting on a toast, or a finger on the
   *  banner. `:hover` as well, so the flag holds nothing where the pointer no
   *  longer is (a lane moved from under a pointer that has not moved since). */
  function laneUnderHand(holder) {
    return laneTouched || (laneHovered && holder.matches(":hover"));
  }

  /** Place the lane: measure the toast, the level's controls and pictures,
   *  and stand it in the free spot nearest its corner (rule 2, toasts.js
   *  `placeLane`). `fresh`: a toast has just come on screen, and it is placed
   *  wherever the hand is; otherwise (the page changed under it) it waits for
   *  the hand to leave. */
  function positionToastLane({ fresh = false } = {}) {
    const holder = $("toasts");
    if (!holder || !holder.firstChild) return;
    if (!fresh && laneUnderHand(holder)) {
      laneOwed = true;
      return;
    }
    laneOwed = false;
    watchLane();
    // Bottom-right, just above the keybar: the one corner of every view that
    // holds the least being worked on. The lane used to sit at the top of the
    // rack frame, where it covered B's title and "circuit" in EVOLVE, rack
    // plates in PATCH and the header copy in TASTE.
    const bar = document.querySelector(".keybar");
    const br = bar ? bar.getBoundingClientRect() : null;
    // On a phone the levels are the bar along the bottom, and the keys a
    // drawer over it (#134): the lane stands above whichever is higher.
    const nav = $("rail") ? $("rail").getBoundingClientRect() : null;
    const navTop = nav && nav.height > 0 && nav.width > window.innerWidth / 2 && nav.bottom >= window.innerHeight - 1 ? nav.top - LANE_GAP : window.innerHeight - 16;
    const floor = Math.min(br && br.height > 0 ? br.top - LANE_GAP : window.innerHeight - 16, navTop);
    const menubar = document.querySelector(".menubar");
    const ceiling = (menubar ? menubar.getBoundingClientRect().bottom : 0) + 6;
    // A banner on a phone held upright; elsewhere a toast as wide as its words.
    const phone = PHONE_SCREEN.matches && !host.SHORT_SCREEN.matches;
    // Where it may stand: on a phone on its side, left of the levels' stops at
    // the right edge.
    let right = window.innerWidth - 16;
    for (const el of host.SHORT_SCREEN.matches ? document.querySelectorAll(RAIL_COLUMNS.join(", ")) : []) {
      const r = el.getBoundingClientRect();
      if (r.width && r.left > window.innerWidth / 2) right = Math.min(right, r.left - 8);
    }
    // The size it is, measured where it rests: a banner across the screen;
    // otherwise at the right, where its words have their full measure. At its
    // own shape first (a narrower or tighter one is a rung below).
    holder.classList.remove("tight");
    holder.style.maxWidth = "";
    holder.style.bottom = "auto";
    holder.style.top = `${Math.round(ceiling)}px`;
    holder.style.left = phone ? "" : "auto";
    holder.style.right = phone ? "" : `${Math.round(window.innerWidth - right)}px`;
    const lane = holder.getBoundingClientRect();
    let size = { w: lane.width, h: lane.height };
    const stage = document.querySelector(".stage")?.getBoundingClientRect();
    const bounds = phone
      ? { left: lane.left, right: lane.right, top: ceiling, bottom: floor }
      : { left: (stage ? stage.left : 0) + 8, right, top: ceiling, bottom: floor };
    const level = document.body.dataset.level;
    const prefer = phone ? (PHONE_FROM_TOP.has(level) ? "top" : "bottom") : "corner";
    const { reserved, faces, drawn, pictures, strips, guide } = laneObstacles();
    // On a phone, a banner across the screen that meets a control standing
    // along a picture's side is first narrowed to the picture's inside
    // between such controls (toasts.js `bannerColumn`), the picture nearest
    // the level's foot first, still clear of every control and the guide
    // pill: PATCH's edges (*n ›*, *‹ n*), shown while the patch is wider than
    // the well, run down the whole of the rack's sides, between the well's top
    // line and its foot, and a banner across the screen met the right one at
    // every height (#519). Only a picture with such a control has a column,
    // so PERFORM's, EVOLVE's and the rest's steps below are as they were.
    // Nowhere free of every control (a level crowded at this size: PERFORM on
    // a small phone, the XY pad or HOW IT WORKS filling the well), it steps
    // down:
    //  - the guide pill gives way, a hint that comes back when the toast goes
    //    (`laneOverGuide`);
    //  - on a phone, the banner is one row (`.toasts.tight`): its words, two
    //    lines at most, beside its action, where it would put the action
    //    under them (the band under PERFORM's pads at 375 × 667 holds one
    //    row, not two);
    //  - elsewhere, the toast is narrowed to the inside of a picture, the
    //    nearest its corner first (PERFORM's well on a phone on its side is a
    //    little narrower than a toast, and the controls fill the rest), or to
    //    EVOLVE's foot between its two buttons (`foot`);
    //  - on a phone, the banner in a column again, over the guide pill now,
    //    at its own shape and then, where the column is LANE_NARROWEST or
    //    wider, one row (at its own shape the action goes under the words
    //    when they need the room);
    //  - while B holds an offer, on a wider screen, all of these again in the
    //    well's empty part, clear of the two faces as they are drawn and B's
    //    words: a slot in a tall well is taller than its picture (a tablet
    //    held upright, 768 x 1024 with the keys on two lines: 120 px are empty
    //    over the faces, and no other band is left);
    //  - on a screen wider than a phone's, inside a picture narrower than
    //    LANE_NARROWEST too (`slim`): on a tablet held upright PERFORM's
    //    controls keep their width and the well is 241 px (768 x 1024), and
    //    NEXT's toast stood on UNDER THE HOOD's rows;
    //  - then all of these again over B: a control is never
    //    covered to keep B clear (on a phone at 375 × 667 with the guide pill
    //    gone, the well is the one band free of every control);
    //  - then over B in the part of the well beside its corner's buttons
    //    (toasts.js `besideCorner`): at 360 × 640 with the pill gone, 37 px are
    //    left between those buttons and BLEND, and a banner needs 46; and
    //    there as one row: at 375 × 547 (an iPhone SE in Safari) with the pill
    //    gone the well is 82 px tall, and every other band is a control's;
    //  - then clear of the teaching strips and the panels at least, as the
    //    lane always was, and failing that, its corner.
    const yielding = guide ? reserved.filter((r) => r !== guide) : reserved;
    const measured = () => {
      const t = holder.getBoundingClientRect();
      return { w: t.width, h: t.height };
    };
    // Inside a picture, or on EVOLVE's foot between ANOTHER PAIR and EVOLVE
    // POOL: a small phone on its side in Safari (667 x 331) shows the pair whole
    // and has no band left under the foot. Measured from the button itself: the
    // box round it and the forecast grew with the forecast's words, and from
    // the first fit on the slot was under LANE_NARROWEST.
    const deal = $("skip-duel")?.getBoundingClientRect();
    const pool = $("evolve-btn")?.getBoundingClientRect();
    const foot = level === "evolve" && deal && pool ? [{ left: deal.right, right: pool.left, bottom: pool.bottom }] : [];
    const inside = phone ? [] : [...pictures, ...foot]
      .map((p) => ({ p, w: Math.floor(p.right - p.left - 2 * LANE_INSET) }))
      .filter(({ w }) => w < size.w)
      .sort((a, b) => (bounds.right - a.p.right) + (bounds.bottom - a.p.bottom) - ((bounds.right - b.p.right) + (bounds.bottom - b.p.bottom)));
    const narrower = inside.filter(({ w }) => w >= LANE_NARROWEST);
    const slim = host.SHORT_SCREEN.matches ? [] : inside.filter(({ w }) => w < LANE_NARROWEST && w >= LANE_BESIDE);
    const within = (alsoClear) => slim.map(({ w }) => ({ keep: [...yielding, ...alsoClear], shape: () => { holder.style.maxWidth = `${w}px`; } }));
    const columns = phone ? pictures
      .map((p) => ({ p, c: bannerColumn(p, yielding) }))
      .filter(({ c }) => c)
      .sort((a, b) => (prefer === "top" ? a.p.top - b.p.top : b.p.bottom - a.p.bottom))
      .map(({ c }) => c) : [];
    const inColumn = (c, tight) => () => {
      holder.classList.toggle("tight", tight);
      holder.style.left = `${Math.round(c.left)}px`;
      holder.style.right = `${Math.round(window.innerWidth - c.right)}px`;
    };
    const ownShape = () => {
      holder.classList.remove("tight");
      holder.style.maxWidth = "";
    };
    const ladder = (alsoClear) => {
      const all = [...reserved, ...alsoClear];
      const less = [...yielding, ...alsoClear];
      return [
        { keep: all, shape: ownShape },
        ...columns.map((c) => ({ keep: all, column: true, shape: inColumn(c, false) })),
        ...(guide ? [{ keep: less }] : []),
        ...(phone ? [{ keep: less, shape: () => holder.classList.add("tight") }] : []),
        ...narrower.map(({ w }) => ({ keep: less, shape: () => { holder.style.maxWidth = `${w}px`; } })),
        ...columns.flatMap((c) => [
          ...(guide ? [{ keep: less, column: true, shape: inColumn(c, false) }] : []),
          ...(c.right - c.left >= LANE_NARROWEST ? [{ keep: less, column: true, shape: inColumn(c, true) }] : []),
        ]),
      ];
    };
    const beside = phone ? pictures
      .map((p) => besideCorner(p, yielding))
      .filter((c) => c && c.right - c.left >= LANE_BESIDE) : [];
    const rungs = [
      ...(faces.length ? ladder(faces) : []),
      ...(faces.length && !phone ? [...ladder(drawn), ...within(drawn)] : []),
      ...ladder([]),
      ...within([]),
      ...beside.map((c) => ({ keep: yielding, column: true, shape: inColumn(c, false) })),
      ...beside.map((c) => ({ keep: yielding, column: true, shape: inColumn(c, true) })),
    ];
    let kept = reserved;
    let at = null;
    // In a column (`bannerColumn`), and if placed there already narrowed:
    // `insetBanner` has nothing to do.
    let inAColumn = false;
    for (const rung of rungs) {
      // Out of a column, the banner is across the screen again.
      if (inAColumn && !rung.column) {
        holder.style.left = "";
        holder.style.right = "";
        size = measured();
      }
      inAColumn = !!rung.column;
      if (rung.shape) {
        rung.shape();
        size = measured();
      }
      // A banner in a column stands across it, so its bounds are the column.
      const t = rung.column ? holder.getBoundingClientRect() : null;
      at = placeLane({ size, bounds: t ? { ...bounds, left: t.left, right: t.right } : bounds, reserved: rung.keep, pictures, prefer });
      kept = rung.keep;
      if (at) break;
    }
    if (!at && inside.length) {
      holder.style.maxWidth = "";
      size = measured();
    }
    if (!at && inAColumn) {
      holder.style.left = "";
      holder.style.right = "";
      holder.classList.add("tight");
      size = measured();
      inAColumn = false;
    }
    laneForced = !at;
    if (!at) {
      at = placeLane({ size, bounds, reserved: strips, prefer })
        || { left: bounds.right - size.w, top: phone && prefer === "top" ? bounds.top : bounds.bottom - size.h };
      kept = strips;
    }
    if (phone) {
      holder.style.top = `${Math.round(at.top)}px`;
      if (!inAColumn) insetBanner(holder, at, size, pictures, kept, prefer);
    } else {
      // Anchored by its bottom, so a toast that grows (a line more) grows
      // upward, and nothing jumps when one leaves.
      holder.style.top = "auto";
      holder.style.bottom = `${Math.round(window.innerHeight - (at.top + size.h))}px`;
      holder.style.right = `${Math.round(window.innerWidth - (at.left + size.w))}px`;
    }
    laneOverGuide(guide);
  }

  /** The guide pill stands aside (hidden, its place kept) while the toast
   *  stands over it, and comes back when the toast goes or moves off it. */
  function laneOverGuide(guide) {
    const pill = $("guide");
    if (!pill) return;
    const t = $("toasts")?.firstChild ? $("toasts").getBoundingClientRect() : null;
    const over = !!(t && guide && t.left < guide.right && t.right > guide.left && t.top < guide.bottom && t.bottom > guide.top);
    pill.classList.toggle("under-toast", over);
  }

  /** A phone's banner standing over one picture (PERFORM's well, the rack,
   *  TASTE's map, a LEARNING panel) is narrowed to its inside, LANE_INSET from
   *  its sides, as a caption is, rather than laid across its frame; its edge
   *  nearest where it was placed from stays put. Not when it spans two (both
   *  EVOLVE cards), nor when, narrowed, it no longer fits in the band it
   *  stood in. */
  function insetBanner(holder, at, size, pictures, reserved, prefer) {
    const lane = holder.getBoundingClientRect();
    const spanned = pictures.filter((p) => p.left >= lane.left - 0.5 && p.right <= lane.right + 0.5 && p.top < at.top + size.h && p.bottom > at.top);
    const p = spanned.length === 1 ? spanned[0] : null;
    if (!p || at.top < p.top + LANE_INSET - 0.5 || at.top + size.h > p.bottom - LANE_INSET + 0.5) return;
    const right = holder.style.right;
    holder.style.left = `${Math.round(p.left + LANE_INSET)}px`;
    holder.style.right = `${Math.round(window.innerWidth - p.right + LANE_INSET)}px`;
    const n = holder.getBoundingClientRect();
    const top = prefer === "top" ? at.top : at.top + size.h - n.height;
    const t = { left: n.left, right: n.right, top, bottom: top + n.height };
    const meets = (r) => t.left < r.right - 0.5 && t.right > r.left + 0.5 && t.top < r.bottom - 0.5 && t.bottom > r.top + 0.5;
    if (t.top < p.top + LANE_INSET - 0.5 || t.bottom > p.bottom - LANE_INSET + 0.5 || reserved.some(meets)) {
      holder.style.left = "";
      holder.style.right = right;
      return;
    }
    holder.style.top = `${Math.round(top)}px`;
  }

  /** An element's box, or for a part of a pair just dealt, still sliding in
   *  (`.deal`), the one it is on its way to. Measured on the way, PLAY and PICK
   *  reached 10 px down into EVOLVE's foot: a pick's receipt left its place
   *  there for a card or the map, and was back 0.3 s later. */
  function restingRect(el) {
    const r = el.getBoundingClientRect();
    const card = el.closest(".duel-card.deal");
    if (!card) return r;
    const { a: scale, e: dx, f: dy } = new DOMMatrixReadOnly(getComputedStyle(card).transform);
    const c = card.getBoundingClientRect();
    const x = c.left + c.width / 2;
    const y = c.top + c.height / 2;
    return new DOMRect(x - dx + (r.left - x) / scale, y - dy + (r.top - y) / scale, r.width / scale, r.height / scale);
  }

  /** What the lane must keep clear of and what it may stand over, measured
   *  now (see LANE_CONTROLS and the lists beside it). A level being left
   *  (shell.js, `.leaving` while it fades) is no longer the player's: what is
   *  in it is gone once the move lands. With a sheet over the stage (the bank
   *  on a narrow window) the level behind it takes no press: the sheet alone
   *  is kept clear. Over a full-window overlay (stage mode, the lesson) there
   *  is nothing of the level to keep clear of. */
  function laneObstacles() {
    const shown = (el) => {
      if (el.classList.contains("hidden") || el.closest(".view.leaving, .view:not(.on)")) return false;
      const r = el.getBoundingClientRect();
      if (!(r.width > 0 && r.height > 0)) return false;
      return el.checkVisibility ? el.checkVisibility({ visibilityProperty: true }) : true;
    };
    const rect = (el) => restingRect(el);
    const vessel = (img) => host.vesselIn(rect(img), img.parentElement.dataset.kind);
    const all = (sels) => sels.flatMap((s) => [...document.querySelectorAll(s)]).filter(shown);
    const strips = [...all(LANE_STRIPS), ...all(LANE_COLUMNS)].map(rect);
    const html = document.documentElement;
    if (html.classList.contains("st-on") || html.classList.contains("xl-on")) return { reserved: [], faces: [], drawn: [], pictures: [], strips: [], guide: null };
    const bank = $("bank");
    if (document.body.classList.contains("bank-open") && bank && getComputedStyle(bank).position === "fixed") {
      return { reserved: [rect(bank)], faces: [], drawn: [], pictures: [], strips: [rect(bank)], guide: null };
    }
    const stage = document.querySelector(".stage");
    // The guide pill's controls are its own: it is kept clear of whole, and
    // gives way whole (`positionToastLane`'s fallback).
    const pill = $("guide");
    const controls = stage ? [...stage.querySelectorAll(LANE_CONTROLS)].filter((el) => !el.closest(LANE_SURFACES) && !(pill && pill.contains(el)) && shown(el)) : [];
    // Measured as the pill is, standing aside for a toast or not: one hidden
    // under the toast is still the pill, back once the toast moves off it.
    // Clipped to a pixel (PERFORM on a short phone on its side with the keys
    // up, where it is only read), it is in nothing's way.
    const guide = pill && rect(pill).width > 1 && (pill.classList.contains("under-toast") ? !pill.classList.contains("hidden") : shown(pill)) ? rect(pill) : null;
    return {
      reserved: [...controls.map(rect), ...all(LANE_HEADS.filter((s) => s !== ".guide")).map(rect), ...(guide ? [guide] : []), ...strips],
      faces: all(LANE_FACES).map(rect),
      drawn: [...all(LANE_DRAWN).map(vessel), ...all(LANE_WORDS).map(rect)],
      pictures: all(LANE_PICTURES).map(rect),
      strips,
      guide,
    };
  }

  let laneFrame = 0;
  function laneLater() {
    if (laneFrame || !$("toasts")?.firstChild) return;
    laneFrame = requestAnimationFrame(() => {
      laneFrame = 0;
      if (!laneStays()) positionToastLane();
    });
  }
  /** On EVOLVE a toast on screen moves only off something that has come under
   *  it, never back into room that has opened: a generation begins and ends
   *  within a receipt's seven seconds, and one that returned to the foot at
   *  its end moved twice, with a card's button where NOT WHAT I MEANT had just
   *  been. Kept clear of what it was placed clear of: with nowhere free
   *  (`laneForced`) that is the strips, EVOLVE POOL and STOP among them, and
   *  it stands on over CIRCUIT and PATCH. The room itself giving way (the
   *  window, the keys coming up) is a `resize`, which places it afresh. */
  let laneForced = false;
  function laneStays() {
    if (document.body.dataset.level !== "evolve") return false;
    const t = $("toasts").getBoundingClientRect();
    const { reserved, strips, guide } = laneObstacles();
    const under = guide && $("guide").classList.contains("under-toast") ? guide : null;
    return !(laneForced ? strips : reserved).some((r) => r !== under
      && t.left < r.right - 0.5 && t.right > r.left + 0.5 && t.top < r.bottom - 0.5 && t.bottom > r.top + 0.5);
  }
  const laneSized = typeof ResizeObserver === "function" ? new ResizeObserver(laneLater) : null;
  const laneWatched = new Set();
  function watchLane() {
    if (!laneSized) return;
    // B's words are a new element with each offer: the last one's is let go,
    // or the observer would hold every offer's of the session.
    for (const el of laneWatched) {
      if (el.isConnected) continue;
      laneSized.unobserve(el);
      laneWatched.delete(el);
    }
    // …and the toast's own: a line more, its counter, its button retired.
    for (const el of [$("toasts"), ...LANE_WATCH.flatMap((s) => [...document.querySelectorAll(s)])]) {
      if (laneWatched.has(el)) continue;
      laneWatched.add(el);
      laneSized.observe(el);
    }
  }
  window.addEventListener("resize", () => positionToastLane());
  {
    const watch = new MutationObserver(() => laneLater());
    for (const s of [...LANE_STRIPS, ...LANE_COLUMNS]) {
      for (const el of document.querySelectorAll(s)) watch.observe(el, { attributes: true, attributeFilter: ["class", "hidden"] });
    }
    // A pair just dealt slides in with nothing changing size: once it stands
    // (`restingRect` says where), whatever it came to stand under is cleared.
    document.querySelector(".duel-row")?.addEventListener("animationend", laneLater);
    // A mouse or a pen on the lane (`laneHovered`); the hand gone, a move it
    // held back is made.
    $("toasts")?.addEventListener("pointerenter", (e) => {
      if (e.pointerType !== "touch") laneHovered = true;
    });
    $("toasts")?.addEventListener("pointerleave", () => {
      laneHovered = false;
      if (laneOwed) positionToastLane();
    });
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

  return { note, dropToast, retireToast, retireToastUndo, positionToastLane };
}
