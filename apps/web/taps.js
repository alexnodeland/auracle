// A finger's tap and its click.

/** The click a finger's tap makes after its lift, at (x, y), when the tap
 *  has already been answered: taken, once; the next press, or a moment,
 *  lets it go. */
export function eatTapClick(x, y) {
  const eat = (c) => {
    if (Math.hypot(c.clientX - x, c.clientY - y) > 10) return;
    c.stopPropagation();
    c.preventDefault();
    done();
  };
  const done = () => {
    window.removeEventListener("click", eat, true);
    window.removeEventListener("pointerdown", done, true);
  };
  window.addEventListener("click", eat, true);
  window.addEventListener("pointerdown", done, true);
  setTimeout(done, 800);
}
