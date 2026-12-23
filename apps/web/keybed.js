// The keybed's size (#518). Its span is a performance decision (KEYS ⋯'s
// SPAN, one to four octaves: fewer octaves, wider keys), and on a touch
// screen a finger sets a floor under it: a white key 44 px wide. The
// keybed shows the span chosen when it fits at that size, else the most
// octaves that do, and where not even one octave fits, C to B: the top C
// dropped, which is the next octave's C, so every pitch class keeps a key
// under a finger. C to B is as little as it shows: where even its seven
// keys don't fit at 44 px (a phone on its side under 676 px wide, inside
// its insets) they are drawn as wide as the keybed lets them, narrower than
// a finger, rather than dropping a note no other key would play. Z and X
// move it, and where it stands (`lowestKey`) leaves no note of C0 to C8
// without a key at some shift, whatever the span. A tablet's bar once drew
// 15 keys of 17 px between the octave and the cluster; now the stylesheet
// gives the keybed the width of the screen on a touch screen (on a phone on
// its side, what its one row leaves), and this says how much of it fits.
// Pure: main.js measures the keybed and hands the width in
// (`keybedSpan`); unit-tested in tests/keybed.test.mjs.

/** The spans SPAN offers, in semitones: one to four octaves. */
export const KEY_SPANS = [12, 24, 36, 48];

/** Where an octave doesn't fit: C to B, its top C dropped, 7 white keys. */
export const PART_SPAN = 11;

/** A finger's target, in CSS px: how wide a white key is drawn on a touch
 *  screen at the least, but for C to B where its seven don't fit. A black
 *  key's floor (28 px) is the stylesheet's. */
export const FINGER_PX = 44;

/** The line between two white keys: every one but the last has a 1 px
 *  right border (style.css `.pkey`), which the keybed's width pays for. The
 *  tall keybed keeps it 1 px on a touch screen (a mouse's is 2), so ⇕ TALL
 *  never changes how many keys fit. */
export const KEY_EDGE_PX = 1;

const BLACK = new Set([1, 3, 6, 8, 10]);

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
 *  else C to B (`PART_SPAN`), at a finger's width a key where its seven
 *  fit and as wide as `width` lets them where they don't. A width of 0 or
 *  less (the keys' drawer put away, so the keybed has no size) says
 *  nothing: null. */
export function shownSpan(chosen, width, min = FINGER_PX) {
  if (!(width > 0)) return null;
  const span = KEY_SPANS.includes(chosen) ? chosen : KEY_SPANS[KEY_SPANS.length - 1];
  for (let i = KEY_SPANS.indexOf(span); i >= 0; i--) {
    if (spanFits(KEY_SPANS[i], width, min)) return KEY_SPANS[i];
  }
  return PART_SPAN;
}

/** The keybed's compass: C0 to C8, an 88-key piano's (A0 to C8) and a few
 *  notes below. */
export const KEYS_LO = 12;
export const KEYS_HI = 108;

/** How far Z moves the keys down, in octaves: to A playing C0. */
export const SHIFT_MIN = -4;

/** How far X moves them up for a keybed showing `span`: to A playing C7,
 *  whose octave ends on C8. C to B leaves that C off, so it goes one
 *  further, to C8 as its lowest key (and shows C8 to B8), or C8 would be a
 *  note no finger could play. */
export function shiftMax(span) {
  return span < 12 ? 4 : 3;
}

/** The keybed's lowest key, for the span it shows and the shift. The wide
 *  spans start an octave under the note A plays, so a pointer reaches bass
 *  the letters don't; the narrow ones on that note, so what is shown is what
 *  the letters play. An octave or more never runs off either end of the
 *  compass; C to B starts on its C at every shift. */
export function lowestKey(span, shift) {
  const lo = (span >= 36 ? 48 : 60) + 12 * shift;
  return span < 12 ? lo : Math.max(KEYS_LO, Math.min(KEYS_HI - span, lo));
}

/** What SPAN reads for a span: whole octaves as its options say them
 *  ("1 oct"), and C to B by its notes ("C–B"). */
export function spanLabel(span) {
  return span >= 12 ? `${Math.floor(span / 12)} oct` : "C–B";
}
