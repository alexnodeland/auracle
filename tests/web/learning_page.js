// LEARNING's panels, measured as the specs read them: one copy, so the
// desktop's claim (taste_marks.spec.js) and the phone's (taste_phone.spec.js)
// measure the same thing.

/** How far a LEARNING panel runs past what it holds: its bottom, less its
 *  own padding and border, below the lowest of what is drawn in it with
 *  something in it (words or a canvas; an empty list stretched to fill the
 *  panel is not something); 0 or less when it is only as tall as what it
 *  says. `heading` is the id of its heading. Run in the page
 *  (`page.evaluate(PAST_ITS_WORDS, "md-weighs-h")`), so it reads nothing
 *  from here. */
const PAST_ITS_WORDS = (heading) => {
  const box = document.getElementById(heading).closest(".md-panel");
  const cs = getComputedStyle(box);
  const inner = box.getBoundingClientRect().bottom - parseFloat(cs.paddingBottom) - parseFloat(cs.borderBottomWidth);
  const drawn = [...box.children]
    .filter((c) => c.getClientRects().length && (c.textContent.trim() || c.querySelector("canvas")))
    .map((c) => c.getBoundingClientRect().bottom);
  return Math.round(inner - Math.max(...drawn));
};

module.exports = { PAST_ITS_WORDS };
