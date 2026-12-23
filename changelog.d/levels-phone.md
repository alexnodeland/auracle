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
- **Every sound on TASTE's map can be opened.** On a small map a crowd of
  sounds could leave two on the very same point, and a tap there only ever
  opened one of them. No two share a point now
  (`apps/web/tests/taste-geom.test.mjs`, #529).
- **EVOLVE's PLAY and PICK can be pressed on the smallest phone on its
  side.** At 568 × 320 each card's picture lay over its own buttons, and a
  tap on **PICK A** pressed *↓ patch*. The cards keep their height and the
  level scrolls (`shell_phone.spec.js`, #529).
- **With the keys up on a phone on its side, the levels' stops no longer
  cover the menu bar.** The top one stood over the search button; the stops
  now draw closer together where the screen is short
  (`shell_phone.spec.js`, #529).
- **On a tablet each level is laid out beside the levels' stops, not under
  them.** The stops were made finger-sized there, but the levels left them a
  mouse's room: EVOLVE's stop stood over PERFORM's SPACE dial and over
  EVOLVE's second card. PERFORM's dials now also keep the room for their two
  ends to read on one line, where *still · restless* broke in two
  (`shell_phone.spec.js`, #529).

### Fixed: LEARNING fits a phone on its side, and takes a finger

- **LEARNING's panel is as wide as the screen on a phone on its side.** It
  took less than half of it, with the map in it about 70 px tall, and 13 with
  the keys up. Its tabs now sit beside its title, and the map has the rest
  (`taste_phone.spec.js`, #531).
- **What it weighs reads clearly on a phone.** Its bars were 63 px long on a
  390 px phone and had no length at all on a 320 px one, and *likes less* and
  *likes more* were drawn one over the other under them. The bars now have
  the room the names don't need, and each word is on one line on its own side
  of them. A style's chip, its name, its **▶** and *all
  44 weights* are a finger's height (`taste_phone.spec.js`, #531).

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
