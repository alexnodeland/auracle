// The keybed's size (#518). Its span is a performance decision (KEYS ⋯'s
// SPAN, one to four octaves: fewer octaves, wider keys), and on a touch
// screen a finger sets a floor under it: a white key is never drawn under
// 44 px wide, so the keybed shows the span chosen when it fits at that
// size, else the most octaves that do, and where not even one octave fits
// (a small phone), part of one: from its C up as far as fits, the top C
// dropped first, then more from the top. A tablet's bar once drew 15 keys
// of 18 px between the octave and the cluster; now the stylesheet gives the
// keybed the width of the screen on every touch screen, and this says how
// much of it fits. Pure: main.js measures the keybed and hands the width in
// (`keybedSpan`); unit-tested in tests/keybed.test.mjs.

/** The spans SPAN offers, in semitones: one to four octaves. */
export const KEY_SPANS = [12, 24, 36, 48];

/** Part of an octave, by how many white keys it keeps from its C: the
 *  semitones from that C to its last white key (the C alone, C–D, C–E,
 *  C–F, C–G, C–A, C–B). A black key is drawn only between two white ones,
 *  so a part ends on a white key. */
export const PART_SPANS = [0, 2, 4, 5, 7, 9, 11];

/** A finger's target, in CSS px: the narrowest a white key is drawn on a
 *  touch screen. A black key's floor (28 px) is the stylesheet's. */
export const FINGER_PX = 44;

/** The line between two white keys: every one but the last has a 1 px
 *  right border (style.css `.pkey`), which the keybed's width pays for. The
 *  tall keybed keeps it 1 px on a touch screen (a mouse's is 2), so ⇕ TALL
 *  never changes how many keys fit. */
export const KEY_EDGE_PX = 1;

const BLACK = new Set([1, 3, 6, 8, 10]);
/** The white keys' names, in `PART_SPANS`' order. */
const WHITE_NAMES = ["C", "D", "E", "F", "G", "A", "B"];

/** How many white keys a span draws from its C, both ends: one octave is
 *  8, C–B 7. */
export function whiteKeys(span) {
  let n = 0;
  for (let s = 0; s <= span; s++) if (!BLACK.has(s % 12)) n++;
  return n;
}

/** Does `span` fit `width` px (the keybed's inside) with each white key at
 *  least `min` wide, the lines between them paid for? */
export function spanFits(span, width, min = FINGER_PX) {
  const n = whiteKeys(span);
  return n * min + (n - 1) * KEY_EDGE_PX <= width;
}

/** The span a touch screen's keybed shows: the one chosen where it fits
 *  `width` px at a finger's width a key, else the most octaves that do,
 *  else as much of an octave from its C as fits (one of `PART_SPANS`),
 *  and never less than that C (a keybed narrower than one key is drawn at
 *  its width). A width of 0 or less (the keys' drawer put away, so the
 *  keybed has no size) says nothing: null. */
export function shownSpan(chosen, width, min = FINGER_PX) {
  if (!(width > 0)) return null;
  const span = KEY_SPANS.includes(chosen) ? chosen : KEY_SPANS[KEY_SPANS.length - 1];
  for (let i = KEY_SPANS.indexOf(span); i >= 0; i--) {
    if (spanFits(KEY_SPANS[i], width, min)) return KEY_SPANS[i];
  }
  for (let i = PART_SPANS.length - 1; i > 0; i--) {
    if (spanFits(PART_SPANS[i], width, min)) return PART_SPANS[i];
  }
  return PART_SPANS[0];
}

/** What SPAN reads for a span: whole octaves as its options say them
 *  ("1 oct"), part of one by its notes, its C to its last ("C–B"). */
export function spanLabel(span) {
  if (span >= 12) return `${Math.floor(span / 12)} oct`;
  return span > 0 ? `C–${WHITE_NAMES[PART_SPANS.indexOf(span)]}` : WHITE_NAMES[0];
}
