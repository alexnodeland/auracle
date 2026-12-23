### Fixed: PATCH's cables show the rate and the level they say they do

- **A modulation cable pulses at its modulator's real rate.** It pulsed at a
  rate made up from the knob's position: an LFO turning once in 20 seconds
  pulsed about every 2, and an envelope's cable pulsed over and over though an
  envelope runs once a note. A cable now pulses once for each turn of its LFO
  or each step of its sequencer, at the rate printed beside it, SYNC and tempo
  included, and follows the knob as you turn it or PERFORM plays it. Faster
  than three times a second it holds still, since faster flashing can be
  harmful, and an envelope's or a follower's cable never pulses. One that joins
  modulators at different rates printed the first one's as if it were all of
  them; it now prints none. The jack and the knob at the cable's end pulsed at
  made-up rates too. They hold still now, and the knob keeps its glow.
- **An audio cable's brightness and bars tell cables apart.** Almost every
  cable lit all three bars, because the scale stopped at a level most of them
  pass. It now spans the levels patches really carry, and a cable with
  anything on it lights at least one bar.
- **A silent cable is still while the rest play.** While a note sounded, a
  cable with nothing on it moved as if it carried the level measured at rest.
- **A cable's level is the open sound's.** A level could land just after its
  note ended and stay on the cables, those of the next sound you opened too;
  and a module added or taken out under a held note could leave its neighbors
  showing each other's levels.
- **A cable keeps its measured level while you turn a knob.** It jumped to an
  estimate until the change was measured. A sidechain's cable is no longer
  drawn quieter than it is while notes play.
