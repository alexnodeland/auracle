// The drawing: the bar branch's own Perform, rearranged. Runs in the page.
window.__draw = (st = {}) => {
  const $ = (q, el = document) => el.querySelector(q), mk = (t, c, x) => { const e = document.createElement(t); e.className = c; if (x != null) e.textContent = x; return e; };
  const root = $("section.view.perform"), right = $(".pf-right"), deck = $(".pf-deck"), well = $(".pf-well");
  root.classList.add("dr"); if (innerHeight < 600 && innerWidth < innerHeight) root.style.setProperty('--big', 1.15); root.dataset.pane = "controls";
  const WORDS = { Bright: ["dark", "bright"], Snap: ["bloom", "snap"], Motion: ["still", "restless"], Body: ["thin", "full"], Grit: ["smooth", "rough"], Space: ["close", "far"] };
  const up = $("#keys-toggle")?.getAttribute("aria-expanded") === "true" && innerWidth < 1000, side = innerWidth > innerHeight && innerHeight < 431;
  const row = side && (up || innerWidth < 660), tight = up && innerHeight < 600; root.classList.toggle("dr-row", row); root.classList.toggle("dr-nowell", row && up); root.classList.toggle("dr-tight", tight && !side); root.classList.toggle("dr-side", side && !row); root.classList.toggle("dr-up", !side && innerWidth < 1000); root.classList.toggle("dr-desk", innerWidth >= 1000);
  const wander = $(".pf-wander"); if (wander && wander.parentElement !== deck) deck.append(wander);
  const cells = [...deck.children].filter((e) => e.classList.contains("pf-knob"));
  const many = cells.length > 8, to = many ? "→ " : "toward "; deck.classList.toggle("dr-many", many);
  for (const k of cells) {
    let w = $(".dr-w", k); if (!w) { w = mk("small", "dr-w"); k.append(w); }
    const name = $(".pf-k-name", k).textContent.trim(), key = Object.keys(WORDS).find((n) => n.toLowerCase() === name.toLowerCase());
    const [lo, hi] = WORDS[key] || (k.dataset.words || "less,more").split(",");
    const v = parseFloat(k.getAttribute("aria-valuenow") ?? $("[aria-valuenow]", k)?.getAttribute("aria-valuenow") ?? 0) || 0;
    const wait = k.classList.contains("pending") || k.classList.contains("waiting"), ask = k.classList.contains("search");
    w.className = "dr-w" + (ask ? " ask" : "");
    for (const e of k.querySelectorAll(":scope > *")) if (!e.matches("svg, .pf-k-name, .dr-w")) e.style.setProperty("display", "none", "important");
    if (k === wander) w.textContent = st.wander || "still";
    else if (wait) w.textContent = "listening…";
    else if (ask) w.textContent = "ask for it";
    else if (Math.abs(v) >= 0.04) { w.textContent = v < 0 ? lo : hi; w.classList.add("on"); }
    else w.textContent = k.classList.contains("half-lo") ? `${to}${hi}` : k.classList.contains("half-hi") ? `${to}${lo}` : `${lo} · ${hi}`;
  }
  let line = $(".dr-line"); if (!line) { line = mk("div", "dr-line"); deck.before(line); } line.textContent = st.line || "";
  let acts = $(".dr-acts"); if (!acts) { acts = mk("div", "dr-acts"); right.append(acts); } acts.innerHTML = "";
  const L = mk("div", "g"), R = mk("div", "g"), b = (g, t, c = "flat") => { const e = mk("button", `btn ${c}`, t); g.append(e); return e; };
  if (st.turned) { b(L, "Back"); b(L, "Keep"); }
  if (st.offer === "grow") { const e = b(R, st.growWord || "Growing…", "go breeding"); e.classList.add("dr-grow"); }
  else if (st.offer != null) { b(R, "Pass"); b(R, "Take it", "go"); } else b(R, "Offer", "go");
  acts.append(L, R);
  let bl = $(".dr-blend"); if (bl) bl.remove();
  well.classList.toggle("dr-pair", typeof st.offer === "number");
  if (typeof st.offer === "number") {
    const a = st.offer; bl = mk("div", "dr-blend"); bl.style.setProperty("--at", a);
    const t = mk("i", "th"); if (a > 0 && a < 1) t.textContent = Math.round(a * 100) + "%";
    bl.append(t, mk("span", "y" + (a === 0 ? " on" : ""), "Yours"), mk("span", "o" + (a === 1 ? " on" : ""), "Offer")); if (row) L.after(bl); else well.append(bl);
    well.style.setProperty("--a", 1 - a * 0.62); well.style.setProperty("--b", 0.38 + a * 0.62);
  }
  let css = $("#dr-css"); if (!css) { css = mk("style", ""); css.id = "dr-css"; document.head.append(css); }
  css.textContent = `
  .dr .pf-head, .dr .pf-ctlhead, .dr .pf-hood, .dr .pf-status, .dr .pf-corner, .dr .pf-pads, .dr .pf-blend-slot, .dr .pf-offer-body, .dr .pf-offer-label, .dr .pf-k-line, .dr .pf-k-vel { display: none !important; }
  .dr .pf-deck { display: grid !important; grid-template-columns: repeat(4, minmax(0, 1fr)) !important; gap: var(--s3) var(--s1) !important; align-content: center; }
  .dr .pf-knob, .dr .pf-knob.pf-wander { display: flex !important; flex-direction: column; align-items: center; grid-area: auto !important; justify-self: stretch; padding: 0 !important; margin: 0; min-width: 0; gap: 0; visibility: visible; }
  .dr .pf-knob svg, .dr .pf-wander svg { width: 58px !important; max-width: 58px !important; height: auto; }
  .dr .pf-k-name { margin-top: 2px; align-self: center !important; letter-spacing: 0.08em; }
  .dr .pf-deck.dr-many { grid-template-columns: repeat(5, minmax(0, 1fr)) !important; }
  .dr .face-slot .face { transform: scale(var(--big, 1.45)); transform-origin: 50% 74%; }
  .dr .pf-k-lean-w, .dr .pf-touch { display: none !important; }
  .dr-w { font: 400 var(--t-value) / 1.25 var(--font-silk); color: var(--silk-dim); white-space: nowrap; }
  .dr-w.ask { color: var(--phos-b); } .dr-w.on { color: var(--phos-a); }
  .dr-line { height: 16px; flex: none; font: var(--t-value) / 16px var(--font-mono); color: var(--silk-dim); text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .dr-acts { display: flex; justify-content: space-between; align-items: center; gap: var(--s2); flex: none; min-height: 44px; }
  .dr-acts .g { display: flex; gap: var(--s2); } .dr-acts .btn { padding: 0 var(--s4); }
  .dr-acts .btn.go { min-width: 92px; }
  .dr-grow { position: relative; overflow: hidden; }
  .dr .pf-well.dr-pair .pf-faces { grid-template-columns: 1fr 1fr !important; bottom: 58px !important; }
  .dr .pf-well.dr-pair .pf-faces > .pf-face { opacity: var(--a); } .dr .pf-well.dr-pair .pf-offer { opacity: var(--b); }
  .dr .pf-well { border: none; box-shadow: none; background: none; }
  .dr-blend { position: absolute; left: 50%; transform: translateX(-50%); bottom: 8px; width: min(100% - 16px, 420px); height: 36px; border-radius: 999px; background: var(--panel-hi); border: 1px solid var(--white-13); font: 500 var(--t-body) / 34px var(--font-silk); color: var(--silk-dim); z-index: 3; }
  .dr-blend::before { content: ""; position: absolute; left: 92px; right: 92px; top: 50%; height: 1px; background: var(--white-13); }
  .dr-blend span { position: absolute; top: 0; width: 84px; text-align: center; } .dr-blend .y { left: 2px; } .dr-blend .o { right: 2px; }
  .dr-blend .y.on { color: var(--phos-a); } .dr-blend .o.on { color: var(--phos-b); }
  .dr-blend .th { position: absolute; top: 2px; height: 30px; width: 84px; left: calc(2px + var(--at) * (100% - 88px)); border-radius: 999px; background: var(--float-on, #3a3f48); font: 500 var(--t-body) / 30px var(--font-silk); color: var(--silk); text-align: center; font-style: normal; }
  .dr .face-slot .face { transform-origin: 50% 79%; }
  .dr.dr-up { --big: 1.45; } .dr.dr-side, .dr.dr-row { --big: 1.3; } .dr.dr-desk { --big: 1; }
  .dr-side .pf-right { justify-content: space-between !important; overflow: visible !important; padding-bottom: 4px !important; } .dr-side .pf-deck { gap: 4px !important; } .dr-side .pf-knob svg, .dr-side .pf-wander svg { width: 52px !important; } .dr-side .pf-well { height: auto !important; } .dr-side .pf-left { grid-template-rows: minmax(0, 1fr) !important; }
  .dr-up .pf-grid, .dr-row .pf-grid { display: flex !important; flex-direction: column; gap: var(--s2) !important; } :is(.dr-up, .dr-row) .pf-left { flex: 1 1 0 !important; min-height: 0; display: flex !important; } :is(.dr-up, .dr-row) .pf-well { flex: 1; height: auto !important; min-height: 0 !important; } :is(.dr-up, .dr-row) .pf-right { flex: none !important; overflow: visible !important; padding-bottom: 0 !important; gap: var(--s2) !important; }
  .dr-row .pf-deck { grid-template-columns: repeat(${cells.length}, minmax(0, 1fr)) !important; } .dr-row .pf-knob svg, .dr-row .pf-wander svg { width: 46px !important; } .dr-row .dr-line { display: ${row && !up ? "none" : "block"}; }
  .dr-row .dr-blend { position: relative; left: auto; bottom: auto; transform: none; flex: 1 1 auto; max-width: 300px; } .dr-row .dr-blend span, .dr-row .dr-blend .th { width: 64px; } .dr-row .dr-blend .th { left: calc(2px + var(--at) * (100% - 68px)); } .dr-row .dr-blend::before { left: 70px; right: 70px; }
  .dr-row .pf-well.dr-pair .pf-faces { bottom: 0 !important; } .dr-row .dr-acts .btn { padding: 0 var(--s3); } .dr-row .dr-acts .btn.go { min-width: 76px; }
  .dr-nowell .pf-left { display: none !important; } .dr-nowell .pf-right { flex: 1 !important; justify-content: space-evenly !important; }
  .dr-tight { --big: 1.2 !important; } .dr-tight .pf-knob svg, .dr-tight .pf-wander svg { width: 42px !important; } .dr-tight .pf-deck { gap: 2px !important; } .dr-tight .dr-line { display: none; } .dr-tight .pf-well.dr-pair .pf-faces { bottom: 48px !important; top: 0 !important; } .dr-tight .dr-blend { bottom: 0; } .dr-tight .pf-grid, .dr-tight .pf-right { gap: 2px !important; }
  .dr-desk .pf-well.dr-pair .pf-faces { grid-template-columns: minmax(0, 1fr) minmax(0, 0.84fr) !important; }
  @media (max-width: 359px) { .dr-acts .btn { padding: 0 var(--s3) !important; } .dr-acts .btn.go { min-width: 76px !important; } .dr-acts, .dr-acts .g { gap: 6px !important; } }
  @media (min-width: 700px) and (max-width: 999px) { .dr-up { --big: 1.1 !important; } }
  .dr-desk .pf-right { justify-content: center !important; } .dr-desk .pf-left { grid-template-rows: minmax(0, 1fr) !important; } .dr-desk .pf-knob svg, .dr-desk .pf-wander svg { width: 76px !important; max-width: 76px !important; } .dr-desk .pf-deck { gap: var(--s5) var(--s2) !important; } .dr-desk .dr-acts { margin-top: var(--s4); } .dr-desk .dr-blend { width: 420px; }
  `;
  dispatchEvent(new Event("resize"));
  const box = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); };
  return { acts: box(acts), deck: box(deck), well: box(well), foot: $("#foot") && box($("#foot")), W: innerWidth, H: innerHeight };
};

window.__menu = () => { const at = document.getElementById("more-find"); let last = at; for (const [w, k] of [["Share"], ["XY pad"], ["Arrange your controls"], ["How it works"], ["Stage mode", "⇧F"]]) { const b = document.createElement("button"); b.className = "row dr-r"; b.type = "button"; b.textContent = w; if (k && innerWidth >= 1000) { const s = document.createElement("span"); s.className = "end"; s.innerHTML = `<kbd>${k}</kbd>`; b.append(s); } last.after(b); last = b; } document.getElementById("more-line").style.display = "none"; };
