### Fixed: Learning's and Taste's pictures are sharp on a phone

- **Learning's forecasts are drawn at the size they show.** On a phone,
  where Learning shows one panel at a time, the strip under *its forecasts*
  was drawn small while its tab was hidden and then stretched to the
  screen's width, so *0% 50% 100%* came out blurred and about two and a
  half times wide. Every picture in Learning and Taste, and Evolve's small
  taste map, is now drawn at the size it is shown, at the screen's own
  sharpness, once its panel is on the screen (`taste_phone.spec.js`, #524).

### Fixed: Taste's track, and every place, has room on a phone and a tablet

- **Taste's track of taste over time takes the width of its bar on a phone
  held upright.** Its label (*now · after 3 picks*) stood beside it and
  took more than half the bar, leaving a track 72 px long on a 390 px
  phone, 57 px on a 375 px one and under 2 px on a 320 px one. On a narrow
  map with the height for it (a phone held upright) the label now sits over
  the track. There no sound on the map is drawn under the track or its
  label, and the sounds still reach down to just above it. On a small phone
  on its side the label stays beside the track, as before: a taller bar
  would take the sounds' room below **SOUND / TASTE**. On a touch screen the track and its
  **▶** are a finger's height (`taste_phone.spec.js`, #529).
- **Taste's map stays usable with the keys up on a small phone.** On a phone
  under 380 px tall held on its side, or a 320 px wide one held upright, the
  map was squeezed until its track stood over **SOUND / TASTE** and over the
  sounds. The map now keeps the height it needs and Taste scrolls to the
  note under it (`taste_phone.spec.js`, #529).
- **No two sounds on Taste's map share a point.** On a small map a crowd of
  sounds could leave two on the very same one, and a tap there only ever
  opened the upper. The closest two are at least 2 px apart now, so each can
  be pointed at; in a crowd that close a finger may need a second try
  (`apps/web/tests/taste-geom.test.mjs`, #529).
- **Evolve's PLAY and PICK can be pressed on a short phone on its side.** At
  568 × 320 each card's picture lay over its own buttons, and a tap on
  **PICK A** pressed *↓ patch*. The cards keep their height and Evolve
  scrolls (`shell_phone.spec.js`, #529).
- **Evolve's guess reads whole on a touch screen.** With the model view up,
  *it guesses this · 62% · leaning* stood half behind **⇄ circuit** and **↓ patch**,
  and a phone held upright cut it off before the number. It stands under them
  now, whole, over two or three lines where the card is narrow
  (`model_view.spec.js`, #529).
- **What the model guessed is on the screen after a pick on a phone on its
  side.** *it guessed this · 72% · fairly sure* was the third line under the
  cards, below the edge of an iPhone's screen in Safari, where a swipe on a
  card picks rather than scrolls. It is now the first line under **another
  pair**, with how the pair was dealt under it, and its words no longer push
  **another pair** sideways and **PICK** up as they arrive
  (`shell_phone.spec.js`, #529).
- **EVOLVE POOL's bar says each walk whole on a phone.** Held upright, a phone
  cut it off after a word (*WALK 2 OF 10 rated*), with **STOP** half off the
  screen. What a walk came back as now stands under its count, and **STOP** is
  whole beside it (`shell_phone.spec.js`, #529).

- **Taste's map keeps its height as the first fit lands on a 320 px phone,**
  where the line above it went from two lines to one and the map grew 20 px
  by itself (`taste_phone.spec.js`, #529).
- **On a tablet Perform's dials keep the room for their two ends to read on
  one line, where *still · restless* broke in two.** The room comes from the sound's drawing beside them, which is narrower there: 242 px
  from 330 on a 768 px wide tablet, 294 from 356 on an 820 px one
  (`shell_phone.spec.js`, #529).
- **Evolve, Taste and Learning print no keys on a touch screen.** A tablet's
  small taste map printed its key among its sounds, and Evolve's buttons said *1*,
  *←* and *N*. A keyboard you connect still works them
  (`shell_phone.spec.js`, #529).

### Fixed: the Learning panel fits a phone on its side, and takes a finger

- **Learning's panel is as wide as the screen on a phone on its side.** It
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

### Changed: Evolve, Taste and Learning say each thing once

- **Evolve asks its question once.** Before your first pick the line under
  *Pick the one you’d reach for.* said the same thing again; it now counts
  to the first redraw of your taste map, and on a phone, where the question
  has no headline, the line asks it. The six pips are drawn as empty rings
  before any is lit, where they were near-black on black
  (`evolve_says_once.spec.js`, #531).
- **Taste's line agrees with its title before the first fit.** Under *What
  it has learned* it now reads *Nothing yet: 6 more picks and it fits your
  taste.* (`taste_marks.spec.js`, #531).
- **Learning's empty panels are only as tall as what they say,** where *what
  it weighs* stood the height of the room round its one line; on a phone
  held upright the map fills the room under them. **REPLAY** shows once
  there is something to replay (`taste_marks.spec.js`,
  `taste_phone.spec.js`, #531).
- **The toast a new session opens with fits where you are.** On Perform it
  says only how many sounds are still arriving; *Start picking.* is said
  only on Evolve, where there is a pair to pick (`first_run.spec.js`, #531).
