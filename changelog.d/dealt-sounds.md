### Changed: most sounds a new session deals play in tune, and most start quickly

- **Most of the sounds you are dealt now play the note you press.** A sound's
  tuning, how deep its pitch is modulated and how slowly it starts were drawn
  evenly over each knob's whole travel, so of the 400 sounds in ten new
  sessions, 128 were pushed off their note by their own modulation, and an
  oscillator on its own was typically 20 cents off. In the 400 those sessions
  deal now, 42 are, and it is typically 5 cents off: 242 of the 400 play in
  tune, up from 159. Two oscillators in one sound still beat against each
  other, but closer together and typically about four times slower. Your picks
  could not have taught this: nothing the model hears reads tuning
  (`most_draws_are_in_tune_and_quick_and_the_rest_still_come`, #637).
- **Fewer sounds keep you waiting, and fewer are a bare oscillator.** 110 of
  those 400 took over a second to come up, and 56 do now; 281 are up within
  0.3 s, against 234. Fewer than half are both that quick and in tune: 174, up from
  92. And 170 were a single oscillator or noise with little to shape, where 124
  are now. Sirens, sour detunes, slow swells and bare tones still turn up, less
  often, and breeding and OFFER lean the same way. If slow swells are what you
  like, your bank takes a little longer to fill with them.
- **A sound that starts at once is no longer called a Swell, a Pad or a Wash.**
  Those names went to the slowest third of your bank, whatever it held. A sound
  with an attack under a tenth of a second now takes a name such as *Warm Key*
  or *Soft Drone* instead. Names you already have, and the presets', stay as
  they are (`a_sound_up_at_once_is_never_called_slow`).
- **On a sound you haven't played yet, WARMTH now turns at once, and HAZE waits
  until the sound has been measured.** Both are extra controls you can place in
  PERFORM. A control turns early only when Auracle's guess at what it does is
  right often enough, and on the new sounds it is for WARMTH and just misses
  for HAZE.
- **On an older laptop, your first visit takes about half a second longer to be
  playable.** The new sounds have a little more in them to render: 3.6 seconds
  against 3.1 on a computer slowed to the speed of the 2018 MacBook Air we hold
  Auracle to. On a fast one there is no difference you could notice.
- **Nothing you have changes.** Your saved sounds, the presets and a patch
  someone sent you sound exactly as they did: what changed is how often a
  setting is drawn, never what it does. A link with a seed in it deals a
  different set than it used to
  (`a_session_saved_before_the_draws_were_shaped_opens_unchanged`).
