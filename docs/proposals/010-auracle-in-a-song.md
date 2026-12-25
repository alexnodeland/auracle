---
title: "Auracle in a song: a plugin for the Mac's music programs"
number: 10
status: accepted
author: Claude Code
created: 2026-12-25
updated: 2026-12-25
supersedes: null
superseded_by: null
---

# RFC-010: Auracle in a song

## Audience

- **The maintainer,** who asked for it "as soon as possible" (2026-12-23),
  chose the Mac first and answered this document's four questions
  (2026-12-25): [Decided](#decided).
- **Anyone building it,** in the engine, the app or the plugin itself.

## Context

Musicians work in a DAW: GarageBand, Logic, Ableton Live. Today a sound made
in Auracle reaches a song only as a recording, which no longer answers to
playing. A plugin puts the instrument itself on a track.

An experiment (`claude/plugin-spike`, `spikes/plugin/`, 2026-12-23) ran the
live voices as a plugin with no change to the engine, on one M3 Max:

| Question | What it found |
| --- | --- |
| Do the validators pass it? | CLAP: 35 passed, 0 failed, 9 skipped. VST3: Steinberg's, 537 passed, 0 failed; pluginval passes to level 7, and level 10 with one test left out, which fails on parameters the wrapper adds |
| Are notes on time? | Within 2 frames, at any place in a block |
| What does it cost? | At eight voices, 10% of one core or less on 51 of the 62 built-in sounds, 19 to 26% on the rest. Measured on a busy machine, so roughly |
| What does a song keep? | The whole sound, in about 1 KB; reopened, it is the same bit for bit on the same engine |
| Can the app be its window? | It starts, unchanged, in macOS's web view in about a second. Nothing connects the two yet |

**No DAW has opened it.** The AU was built and never loaded. Everything else
here is easier to be sure of than that, so it comes first.

## Proposal

### The window is the app

Most plugins get a second, smaller interface. This one shows the app: Perform,
Evolve and Taste, in the plugin's window. The reason to want it in a song is
that you can evolve a bass *while the drums play*, and pick by how each
candidate sits.

The app is already split in the right place. `main.js` drives the voices
through the object `initLiveAudio` returns (`live-audio.js`): about 30 verbs
such as `setPatch`, `noteOn` and `param`, each one message to the audio
thread. In a plugin a second module answers the same verbs and passes them to
the native voices.

- The engine worker stays wasm, in the window: the pool, the taste model,
  breeding and the measurements are the browser's own, so a seed deals the
  same in both.
- The voices are native, on the DAW's audio thread. They play with the window
  closed; breeding needs it open.
- Everything the page plays goes to the track, not to the Mac's speakers.
  Evolve's pair are clips the worker renders of one phrase, so the page hands
  them over. Hearing each of the pair on the song's own notes is the *Song*
  way ([RFC-012](012-three-places.md)), and this is where it is worth most.
- The native side sends back what the page draws from today: levels, the
  notes sounding, and the song's tempo and place.

### What a song keeps

The sound, how the keys play it, the six controls with the knobs each one
turns, and the engine that made it. Never the pool or the taste. A song opens
with no network and no account.

**An update never changes a song's sound without saying so.** Every release
renders the built-in sounds and compares them with the last release's. If one
differs on purpose, the plugin says so when it opens a song made with an
earlier one.

### What a DAW can automate

Perform's six controls, always these six in this order, since a DAW remembers
a control by its number: Bright, Snap, Motion, Body, Grit, Space. New ones can
be added after them, and none can be taken away.

They are not equally useful today. From the measurements the app ships
(`apps/web/perform-wirings.json`), by Perform's own rule for which controls turn
(`rangeOf` in `perform.js`), these are the built-in sounds each one turns on:

| | Bright | Snap | Motion | Body | Grit | Space |
| --- | --- | --- | --- | --- | --- | --- |
| Turns | 49 of 62 | 51 | 42 | 24 | 4 | 14 |
| of those, one way only | 4 | 34 | 29 | 14 | 0 | 12 |

Where a control moves nothing, the DAW shows *No change on this sound* as its
value. Making Grit reach more sounds is work on Perform, and helps the browser
as much.

### Formats

| Format | Opened by | First version |
| --- | --- | --- |
| AU (version 2) | GarageBand, Logic, Ableton Live | Yes. It is the only kind GarageBand and Logic open |
| VST3 | Ableton Live, Cubase, Studio One, Waveform | Yes. Its kit has been MIT-licensed since 3.8 (October 2025), and 3.8.0 is the one the experiment built with, so Auracle stays MIT |
| CLAP | Bitwig, Reaper | Yes. It is what the other two are made from |
| AAX | Pro Tools | No. It needs Avid's own agreement and signing |

One Rust library carries all three: `clack` for the CLAP, `clap-wrapper` for
the others, both under MIT or Apache-2.0.

## The order

Each stage ends in something to play.

| Stage | You get | It is done when |
| --- | --- | --- |
| **1. A trial on the maintainer's Mac** | The built-in sounds and the six controls in GarageBand and Waveform, both installed there. The DAW's plain window, no Auracle screen | A song saves, closes and reopens the same; automation plays back; a bounce matches; an empty Auracle window opens and closes in both, and the space bar still starts the song; what each program does wrong is written down |
| **2. In time** ([#648](https://github.com/alexnodeland/auracle/issues/648)) | Arps, steps, wobbles and echoes keep to the song, in the browser first | A tempo ramp, a jump and stop-and-play keep the grid; the same bars bounce the same twice |
| **3. The app in the window** | Play, evolve, pick and shape without leaving the song. Your own sounds come in as the files the app already saves | Every place works in both programs, at the sizes their windows allow |
| **4. A release** | A download on the site, signed, with an uninstaller and a page in the guide | A Mac that has never seen Auracle installs it with no warning, Intel and Apple silicon, back to the oldest macOS we name |
| **5. Links, and one taste** | A shared link opens in the plugin ([#649](https://github.com/alexnodeland/auracle/issues/649)); picks in any song teach one taste | Two songs open at once lose no pick |
| **6. Windows** | The same, there | Stages 1, 3 and 4 again |

Stage 1 is first because it can end the plan or change it, and it is small:
the experiment already builds the AU. It should need no Apple account, since
the plugin is built on the Mac that runs it. That is untested. One answer on
Apple's forum says GarageBand opens only plugins Apple has checked, while
GarageBand's own permissions say it may open others, so
whether GarageBand opens ours at all is the first thing stage 1 finds out. If
it doesn't, Waveform carries the trial and the account is needed sooner.
Stages 1 and 2 don't touch each other, so they can run side by side.

[#650](https://github.com/alexnodeland/auracle/issues/650) had the links
before the window. The window comes first here: evolving inside the song is
the reason to choose this plugin over another, and files already bring a
player's own sounds in.

### What the trial says so far

Built and installed on the maintainer's Mac on 2026-12-25, with nothing opened
yet. `spikes/plugin/TRIAL.md` on `claude/plugin-spike` is the list for the
session that opens it.

- Apple's own check, `auval`, passes the AU, out of process too. Steinberg's
  validator, `pluginval` and `clap-validator` pass it but for one known test of
  the wrapper's and two preset checks that hang in the tool itself.
- All 62 sounds can be chosen by name, and a small Auracle window opens. In
  Waveform we expect *Program 1* to *128* in its own list, which is MIDI's.
- 21 of the 62 sounds don't start again as they first did after a stop, as
  the experiment found: stage 2's reset.
- The heaviest sound at eight voices takes 19% of a core.

## What could go wrong

- **The keyboard inside a DAW.** A web view in a plugin takes the keys: other
  developers report the space bar no longer starting the song, and typed notes
  not reaching it. Keys the app doesn't use should go back to the program, and
  the app's letter keys stay off in a plugin until asked for. The plan rests on
  this, so stage 1 tries it with an empty window. A web view gives a key back as
  it is pressed and not as it is let go, so notes typed over our window would
  hang: stage 3 needs its own handling of keys, below the page.
- **A song that jumps, and stop and play.** Today 21 of the 62 built-in sounds
  bounce differently after a stop. That is a real reset, in stage 2.
- **Old or busy Macs.** The heaviest sounds at eight voices would need more
  than a whole core on a 2018 MacBook Air, by the repo's own estimate of 4.5
  times slower. The plugin limits its voices while playing, as the app does,
  and never in a bounce, which isn't in a hurry.
- **Where the pool lives.** A web view's storage belongs to the program that
  opened it, so GarageBand and Waveform would each have a pool and a taste.
  The native side should keep them in one folder instead, if macOS lets a
  plugin inside GarageBand write there. Stage 1 finds out.
- **Two windows and one taste.** Each browser tab keeps its own copy of the
  taste today, and the last to save wins. Until stage 5 the plugin has a taste
  of its own, moved to and from the browser as a file.
- **The app's window in a DAW may be small.** The new shell
  ([RFC-012](012-three-places.md)) is built for a phone's sizes as well, so it
  comes before stage 3.

## Decided

By the maintainer, 2026-12-25:

| Question | Answer |
| --- | --- |
| Free or paid? | Free and open, like the app |
| Whose Apple account signs a release? | The maintainer's own, so a Mac shows their name. It costs about $99 a year, and they open it themselves, at stage 4 or sooner if GarageBand turns out to need it |
| What is it called in a DAW's list? | *Auracle*, by *Alex Nodeland*. Songs refer to the plugin by its permanent id, so this is fixed at the first release; the trial uses a throwaway one |
| May the trial be installed on their Mac? | Yes, in their own plugin folder. Deleting its files removes it, and nothing outside their account changes |

## Costs

- **Money:** none until stage 4, unless GarageBand turns out to need the
  account sooner. Nothing is bought without the maintainer's yes. Builds are
  made on the maintainer's Mac; whether GitHub's free Mac runners take over is
  asked first.
- **A second engine build to keep working.** `LivePoly` moves from
  `auracle-wasm` to a crate both use. The voices' own tests then cover both.
- **Unsafe code and C++,** which the rest of the repo has none of, kept in the
  plugin's crate.
- **Songs last for years.** The saved format, the six controls and the ids are
  promises from the first release on.

## Options considered

- **A small window of its own first,** six dials and a list. Quicker to a
  release, and thrown away as soon as the real one works. It would also show
  musicians the least interesting part first.
- **The whole engine native, with a native interface.** The fastest to run,
  and two apps to keep the same for ever.
- **Export to a sampler.** The maintainer said no (2026-12-23): fixed samples
  don't respond as the instrument does.
- **Mac and Windows together.** The maintainer chose the Mac first
  (2026-12-25).

## Sources

The experiment's own output is in `spikes/plugin/results/` on
`claude/plugin-spike`. From outside, read on 2026-12-25:

- VST3's license:
  [Steinberg's page](https://steinbergmedia.github.io/vst3_dev_portal/pages/VST+3+Licensing/VST3+License)
  and [3.8.0's notes](https://steinbergmedia.github.io/vst3_dev_portal/pages/Versions/Version+3.8.0.html).
- Signing: [Apple's Developer ID page](https://developer.apple.com/support/developer-id);
  the $99 is from [an Apple engineer's reply](https://developer.apple.com/forums/thread/746992),
  so check it at stage 4.
- What GarageBand opens: [Apple's guide](https://support.apple.com/en-uz/guide/garageband/gbnde06a4e4d/mac),
  and [the forum answer](https://discussions-cn-prz.apple.com/thread/256208377)
  about plugins Apple has not checked.
- Which programs open CLAP: [Sweetwater's list](https://www.sweetwater.com/insync/clap-the-new-clever-audio-plug-in-format/)
  names Bitwig and Reaper. Sources disagree about FL Studio and Studio One.
- The space bar and web views:
  [a thread by plugin developers](https://forum.juce.com/t/webview-and-keyboard-input-propagation-issue-to-the-host/62439).
