# Auracle

<p class="lede">A synthesizer that grows toward you. Pick the sound you&rsquo;d reach
for. It learns your ear, and every generation grows a little closer.</p>

<!-- film:launch -->
<figure class="film" id="film-launch">
<video controls preload="none" playsinline poster="../assets/film/launch.jpg">
<source src="../assets/film/launch.mp4" type="video/mp4">
<track kind="captions" src="../assets/film/launch.vtt" srclang="en" label="English" default>
</video>
<figcaption>The launch film: what Auracle is, what it feels like to play, and what is underneath. <span class="film-len">2:03</span> · <a href="films.html#film-launch">chapters and transcript</a></figcaption>
</figure>
<!-- /film:launch -->

Auracle is a modular synthesizer you play in the browser. Pick between two
sounds, and it learns what you like, breeds new sounds toward it, and shows you
what it learned. Every sound is a patch you can open and change.

This guide is for playing it: each page is one part of it or one task, and says what
to do and what you’ll see. The [reference](../reference/) is for how it works,
with the math.

It’s a synthesizer first. Four voices, a keybed, MIDI, an arpeggiator, and a
rack of 45 modules with typed cables. You can play it without teaching it
anything.

<figure>
<img src="./img/play.webp" alt="Patch: the bank on the left, the patch's modules in signal order across its well, zoomed in, wired with green audio cables and amber modulation cables, the model's guess across the top of the well, and a keybed along the bottom." loading="eager" width="1440" height="900">
<figcaption><strong>Patch.</strong> The sound you’re playing, opened as a rack
you can turn, rewire, and lock, live while you edit it.</figcaption>
</figure>

## What it does

- **Every sound is a real patch.** Each one is built from typed modules and
  cables, so every change breeding or your hands make leaves a patch that still
  plays. There is no crossover: every child grows from one seed.
- **It learns your taste, and says how sure it is.** Your taste can have
  several sides, each a *style*, so you can like unrelated sounds at once.
  Before every pick it guesses which you’ll pick, and those guesses are
  graded in [Learning](./views/learning.md#its-forecasts).
- **New sounds grow toward you.** What the model learns shapes where breeding
  steps, not only what it keeps. Lock the parts you love, and breeding leaves
  them alone.
- **What you play is what it heard.** The patch you play live is the same one
  that was bred, checked, and measured.

## Three places

The instrument is [one space](./levels.md) around the sound you’re playing,
with three places in it: Perform, Evolve and Taste. Zoom out to see the sound
among every sound, in to see what it is made of, and step beside it to breed.

| Place | Shows | What you do there |
|---|---|---|
| **Perform** | The sound | Play it with controls named for what you hear, let it wander, and hear offers |
| **Patch,** Perform’s other half | The patch | Hear it, play it, turn its knobs, rewire it, and lock what you like |
| **Evolve** | The question | Pick the one of two sounds you’d reach for, and breed |
| **Taste** | The sound among all sounds | See your pool on a map, and how each pick moved what it guesses you’d like |
| **Learning,** Taste’s other half | How it learns | Read what it weighs, how its guesses have scored, and name your styles |

Perform is where you play, Evolve is where you teach, and Patch is where you
open the sound up. Taste and Learning are where you see whether it’s learning.
<kbd>⌘K</kbd> finds any sound, and anything to do, from any of them.

```admonish tip title="The whole loop"
1. Pick the three you’d reach for when the warm start asks.
2. Pick between pairs in Evolve, a dozen or so.
3. Press **EVOLVE POOL**, and play what it bred.
```

## What to expect

Auracle is pre-1.0. The instrument plays for hours, and the taste loop runs end
to end, but:

- **It takes picks to learn.** A handful of picks isn’t a taste yet. The first
  useful generations come after a dozen or two, and sure ones later. From
  nothing it would take hundreds, which is why the [warm
  start](./teaching.md#the-warm-start) exists.
- **It says when it doesn’t know.** Its forecasts, in Learning, count toward 20
  guesses before they grade the model, and then, early on, say *not beating a
  coin flip yet*. That is the grading working.
- **The saved format may change between versions.** Your session lives in your
  browser and older ones are upgraded, but [download anything you care
  about](./your-data.md#download-and-open).
- **A phone is slower to start.** Every size plays, a phone too, but a
  phone renders the same sounds at boot on a slower processor; see [phones
  and tablets](./getting-started/running-locally.md#phones-and-tablets).

## Where to go next

- New to it: [your first session](./getting-started/first-session.md).
- Running it yourself, or offline: [running it
  yourself](./getting-started/running-locally.md).
- Already playing, and want the keys: [keyboard and MIDI](./keyboard.md).
- How it works: [the reference](../reference/).
- Something’s wrong: [troubleshooting](./troubleshooting.md).
