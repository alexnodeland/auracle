// The keybed's size (#518). Its span is a performance decision (KEYS ⋯'s
// SPAN, one to four octaves: fewer octaves, wider keys), and on a touch
// screen a finger sets a floor under it: a white key is never drawn under
// 44 px wide, so the keybed shows the span chosen when it fits at that
// size, and else the most octaves that do. A tablet's bar once drew 15 keys
// of 18 px between the octave and the cluster; now the stylesheet gives the
// keybed the width of the screen on every touch screen, and this says how
// much of it fits. Pure: main.js measures the keybed and hands the width in
// (`keybedSpan`); unit-tested in tests/keybed.test.mjs.

/** The spans SPAN offers, in semitones: one to four octaves. */
export const KEY_SPANS = [12, 24, 36, 48];

/** A finger's target, in CSS px: the narrowest a white key is drawn on a
 *  touch screen. A black key's floor (28 px) is the stylesheet's. */
export const FINGER_PX = 44;

/** How many white keys a span draws: C to C, both ends. */
export function whiteKeys(span) {
  return (span / 12) * 7 + 1;
}

/** Does `span` fit `width` px with each white key at least `min` wide? */
export function spanFits(span, width, min = FINGER_PX) {
  return whiteKeys(span) * min <= width;
}

/** The span a touch screen's keybed shows: the one chosen where it fits
 *  `width` px at a finger's width a key, else the most octaves that do, and
 *  never under one octave (a keybed narrower than one is drawn at its
 *  width: a phone under 354 px). A width of 0 or less (the keys' drawer put
 *  away, so the keybed has no size) says nothing: null. */
export function shownSpan(chosen, width, min = FINGER_PX) {
  if (!(width > 0)) return null;
  const span = KEY_SPANS.includes(chosen) ? chosen : KEY_SPANS[KEY_SPANS.length - 1];
  for (let i = KEY_SPANS.indexOf(span); i > 0; i--) {
    if (spanFits(KEY_SPANS[i], width, min)) return KEY_SPANS[i];
  }
  return KEY_SPANS[0];
}
