// The bar: a part (ADR-030). Where you are, and the ways to press there
// (RFC-012): the three places, the switch between the two halves of a place
// that has them, and on a phone the round buttons beside them.
//
// It paints and it asks. Which level a press leads to is levels.js's, and
// going there the shell's (`host.show`), as it is for the keys, a link and the
// zoom: those move the bar by `paint`, whoever moved.
//
// Where it stands is the page's own (index.html's `dock`, as the first frame
// has it): on the header's line, or along the foot of a window held upright.
const stamp = new URL(import.meta.url).search;
const { $ } = await import(`./dom.js${stamp}`);
const { NOD_PX, placeOf, pressPlace } = await import(`./levels.js${stamp}`);

/** `host`:
 *  - `at()`: the level shown;
 *  - `show(level, {chosen, focus})`: go there. */
export function createBar(host) {
  const places = $("places"), depth = $("depth"), where = $("where");

  // ---------- where you are ----------
  /** Say that `level` is where you are: its place, and the half of it. */
  function paint(level) {
    const at = placeOf(level), held = depth.contains(document.activeElement) ? document.activeElement : null;
    for (const b of places.children) {
      if (b.dataset.place === at) b.setAttribute("aria-current", "location");
      else b.removeAttribute("aria-current");
    }
    for (const half of depth.children) half.classList.toggle("on", half.dataset.place === at);
    for (const b of depth.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.level === level));
    // The keyboard on a half that has just gone (⌥2 from Patch) goes to the
    // place you are at, not to the page.
    if (held && !held.closest(".on")) places.querySelector("[aria-current]")?.focus({ preventScroll: true });
    // Said as you move, in the words the bar shows: "Perform, Patch".
    const said = [...places.children, ...depth.querySelectorAll("button")].filter((b) => b.dataset.place === at || b.dataset.level === level).map((b) => b.textContent).join(", ");
    if (where.textContent !== said) where.textContent = said;
  }

  /** At the end of the zoom the bar nods toward it. `len` 0 is no motion. */
  function nod(dir, len, easing) {
    if (!len || !places.animate) return;
    places.animate([{ translate: "0 0" }, { translate: `0 ${dir === "in" ? NOD_PX : -NOD_PX}px` }, { translate: "0 0" }], { duration: len, easing });
  }

  // ---------- the presses ----------
  // With a pointer the level takes the focus, so its own keys work at once;
  // from the keyboard (a click with `detail` 0) it stays on what was pressed.
  const go = (level, e) => { if (level) host.show(level, { chosen: true, focus: e.detail > 0 }); };
  places.addEventListener("click", (e) => {
    const b = e.target.closest?.("button");
    if (b) go(pressPlace(host.at(), b.dataset.place), e);
  });
  depth.addEventListener("click", (e) => {
    const b = e.target.closest?.("button");
    if (b) go(b.dataset.level, e);
  });
  // The arrows walk either of them as it is drawn, Home and End to its ends,
  // and the focus goes with you. Taken here, so a level's own arrows (EVOLVE's
  // picks) never hear a key meant for the bar.
  const walks = (row, all, to) => row.addEventListener("keydown", (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const i = all().indexOf(e.target), last = all().length - 1;
    const j = { ArrowLeft: Math.max(0, i - 1), ArrowRight: Math.min(last, i + 1), Home: 0, End: last }[e.key];
    if (i < 0 || j === undefined) return;
    e.preventDefault();
    e.stopPropagation();
    if (j !== i) host.show(to(all()[j]), { chosen: true });
    all()[j].focus();
  });
  walks(places, () => [...places.children], (b) => b.dataset.place);
  walks(depth, () => [...depth.children].flatMap((half) => (half.classList.contains("on") ? [...half.children] : [])), (b) => b.dataset.level);

  return { paint, nod };
}
