### Fixed: LEARNING's and TASTE's pictures are sharp on a phone

- **LEARNING's forecasts are drawn at the size they show.** On a phone,
  where LEARNING shows one panel at a time, the strip under *its forecasts*
  was drawn small while its tab was hidden and then stretched to the
  screen's width, so *0% 50% 100%* came out blurred and about two and a
  half times wide. Every picture in LEARNING and TASTE, and EVOLVE's small
  taste map, is now drawn at the size it is shown, at the screen's own
  sharpness, once its panel is on the screen (`taste_phone.spec.js`, #524).

### Fixed: TASTE's track and the levels have room on a phone and a tablet

- **TASTE's track of taste over time takes the width of its bar on a phone
  held upright.** Its label (*now · after 3 picks*) stood beside it and
  took more than half the bar, leaving a track 72 px long on a 390 px
  phone, 57 px on a 375 px one and under 2 px on a 320 px one. On a narrow
  map with the height for it (a phone held upright) the label now sits over
  the track. There no sound on the map is drawn under the track or its
  label, and the sounds still reach down to just above it. On a small phone
  on its side the label stays beside the track, as before: a taller bar
  would take the sounds' room below **SOUND / TASTE**. On a touch screen the track and its
  **▶** are a finger's height (`taste_phone.spec.js`, #529).
- **TASTE's map stays usable with the keys up on a small phone.** On a phone
  under 380 px tall held on its side, or a 320 px wide one held upright, the
  map was squeezed until its track stood over **SOUND / TASTE** and over the
  sounds. The map now keeps the height it needs and the level scrolls to the
  note under it (`taste_phone.spec.js`, #529).
- **No two sounds on TASTE's map share a point.** On a small map a crowd of
  sounds could leave two on the very same one, and a tap there only ever
  opened the upper. The closest two are at least 2 px apart now, so each can
  be pointed at; in a crowd that close a finger may need a second try
  (`apps/web/tests/taste-geom.test.mjs`, #529).
- **EVOLVE's PLAY and PICK can be pressed on a short phone on its side.** At
  568 × 320 each card's picture lay over its own buttons, and a tap on
  **PICK A** pressed *↓ patch*. The cards keep their height and the level
  scrolls (`shell_phone.spec.js`, #529).
- **EVOLVE's guess reads whole on a touch screen.** With the model view up,
  *it guesses this · 62% · leaning* stood half behind **CIRCUIT** and **PATCH**,
  and a phone held upright cut it off before the number. It stands under them
  now, whole, over two or three lines where the card is narrow
  (`model_view.spec.js`, #529).
- **What the model guessed is on the screen after a pick on a phone on its
  side.** *it guessed this · 72% · fairly sure* was the third line under the
  cards, below the edge of an iPhone's screen in Safari, where a swipe on a
  card picks rather than scrolls. It is now the first line under **ANOTHER
  PAIR**, with how the pair was dealt under it, and its words no longer push
  **ANOTHER PAIR** sideways and **PICK** up as they arrive
  (`shell_phone.spec.js`, #529).
- **A pick's receipt no longer covers EVOLVE POOL on a phone on its side.**
  On a small one it stood over it from the first pick, and on most others
  from the seventh, once the model guesses each pair. It is one row now, and
  stands between **ANOTHER PAIR** and **EVOLVE POOL** (where a long name is
  cut short) or over a card's picture. Where there is no room between them
  (568 × 320, or a small phone while a generation breeds) it stands over
  **CIRCUIT** and **PATCH** instead (`toasts_keep_clear.spec.js`, #529).
- **A pick's receipt keeps its place on EVOLVE.** It jumped to a card and back
  as the next pair slid in, moved up as the model's guess came, and moved each
  time **EVOLVE POOL**'s bar changed its words, so a tap on **NOT WHAT I
  MEANT** could land on a card. It now moves once at most, off **STOP** as a
  generation begins. The bar keeps one size while it breeds
  (`toasts_keep_clear.spec.js`, #529).
- **EVOLVE POOL's bar says each walk whole on a phone.** Held upright, a phone
  cut it off after a word (*WALK 2 OF 10 rated*), with **STOP** half off the
  screen. What a walk came back as now stands under its count, and **STOP** is
  whole beside it (`shell_phone.spec.js`, #529).
- **With the keys up on a phone on its side, the levels' stops no longer
  cover the menu bar or the keys.** The top one stood over the search button.
  The stops now draw closer together where the screen is short, and on one
  under 349 px tall (an iPhone in Safari with its bars showing, or a 568 × 320
  phone) the keys' button stands beside PATCH's stop instead of under it
  (`shell_phone.spec.js`, #529).
- **TASTE's map keeps its height as the first fit lands on a 320 px phone,**
  where the line above it went from two lines to one and the map grew 20 px
  by itself (`taste_phone.spec.js`, #529).
- **On a tablet each level is laid out beside the levels' stops, not under
  them.** The stops were made finger-sized there, but the levels left them a
  mouse's room: EVOLVE's stop stood over PERFORM's SPACE dial and over
  EVOLVE's second card. PERFORM's dials now also keep the room for their two
  ends to read on one line, where *still · restless* broke in two. The room
  comes from the sound's drawing beside them, which is narrower there: 244 px
  from 330 on a 768 px wide tablet, 296 from 356 on an 820 px one
  (`shell_phone.spec.js`, #529).
- **EVOLVE, TASTE and LEARNING print no keys on a touch screen.** A tablet's
  small taste map said *⌥4* among its sounds, and EVOLVE's buttons said *1*,
  *←* and *N*. A keyboard you connect still works them
  (`shell_phone.spec.js`, #529).

### Fixed: LEARNING fits a phone on its side, and takes a finger

- **LEARNING's panel is as wide as the screen on a phone on its side.** It
  took less than half of it, with the map in it about 70 px tall, and 13 with
  the keys up. Its tabs now sit beside its title, and the map has the rest.
  With the keys up **COPY AS JSON** and **THE MATH** give their row to the
  panel, and are in ⌘K until the keys go down (`taste_phone.spec.js`, #531).
- **What it weighs reads clearly on a phone.** Its bars were 63 px long on a
  390 px phone and had no length at all on a 320 px one, and *likes less* and
  *likes more* were drawn one over the other under them. The bars now have
  the room the names don't need, and each word is on one line on its own side
  of them. A style's chip, its name, its **▶** and *all
  44 weights* are a finger's height, and the list fades at its foot while
  there is more below (`taste_phone.spec.js`, #531).
- **The scale under what it weighs reads clearly on a laptop too.** In a
  window 1280 px wide *likes less* and *likes more* were drawn over each other
  and over the 0 (`taste_learning.spec.js`, #531).

### Changed: EVOLVE, TASTE and LEARNING say each thing once

- **EVOLVE asks its question once.** Before your first pick the line under
  *Pick the one you’d reach for.* said the same thing again; it now counts
  to the first redraw of your taste map, and on a phone, where the question
  has no headline, the line asks it. The six pips are drawn as empty rings
  before any is lit, where they were near-black on black
  (`evolve_says_once.spec.js`, #531).
- **TASTE's line agrees with its title before the first fit.** Under *What
  it has learned* it now reads *Nothing yet: 6 more picks and it fits your
  taste.* (`taste_marks.spec.js`, #531).
- **LEARNING's empty panels are only as tall as what they say,** where *what
  it weighs* stood the height of the room round its one line; on a phone
  held upright the map fills the room under them. **REPLAY** shows once
  there is something to replay (`taste_marks.spec.js`,
  `taste_phone.spec.js`, #531).
- **The toast a new session opens with fits where you are.** On PERFORM it
  says only how many sounds are still arriving; *Start picking.* is said
  only on EVOLVE, where there is a pair to pick (`first_run.spec.js`, #531).
