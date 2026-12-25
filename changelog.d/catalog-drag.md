### Fixed: a module dragged from the catalog lands where you let go

- **The rack holds still under a module you drag from the catalog.** Pick one
  up from low in the list, rest for a moment, and the rack slid away under it:
  you let go on a lit ○ and could miss it. The rack now moves only when you
  take a drag to an edge of the well: not while you are over the catalog, and
  not while you pull something up from SET ASIDE or a cable out of a jack near
  an edge. On a phone on its side, where the well is short, a cable no longer
  moves the rack from almost anywhere in it. (`patch_catalog.spec.js`)

### Fixed: EUCLID says the steps it plays

- **EUCLID's steps knob prints the number of steps that play.** Over about a
  fifth of its travel it was one too high or one too low: it said 5 steps and
  played 4. Every knob that prints a count is now checked against what the
  engine plays. (`tests/worker/knobs.test.mjs`)
