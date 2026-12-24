---
title: "Three places: the shared controls, the bar, then each screen"
number: 11
status: active
author: Claude Code
created: 2026-12-24
updated: 2026-12-24
originating_proposal: 12
related_adrs: [4, 9, 11, 12, 13, 17, 18, 25, 27]
---

# Plan-011: Three places

## Objective

Build [RFC-012](../proposals/012-three-places.md) in steps that each ship
alone, and lose no function on the way.

## Steps

Each is one PR unless it grows past a comfortable review. None starts until
the phone branches it would collide with are merged.

| Step | What ships | Done when |
| --- | --- | --- |
| 0 | Specs, film scripts and screenshots change level through one helper; toast lanes are read from one list | No spec outside the navigation ones names `.rail-stop`; nothing a player sees changes |
| 1 | The shared parts, plain, then glass as a switch; every button in the app drawn from them, in place | The roughly 70 rules are the parts plus the rack's own; each control paints at most 36 px and takes a 44 px touch; the frame-time page exists |
| 2 | The bar, the two depth switches, the keys button, the ⌘K field, ⌥1 to ⌥3; the names in sentence case and *places* for *levels*, in the app, the guide, the reference and the landing page | The rail and the phone's tab bar are gone; hashes, zoom, saved view and ⌘K behave as before |
| 3 | Perform | One slot for the main action; … holds the rest |
| 4 | Evolve | One question on screen; Pair and Pool behind a switch |
| 5 | Taste, then Learning | Map and Learning behind a switch |
| 6 | Patch | Runs top to bottom on a phone; small controls on the rack |
| 7 | The sounds: a sidebar when wide, a sheet when not | One list in both |
| 8 | Answer, Song, Run, Between, one PR each | Each is off until asked for |

Steps 3 to 7 don't depend on each other once 2 is in. A way can ship as soon
as its screen has.

## Nothing is lost

[The inventory](../notes/shell-2026-12/inventory.md) is the acceptance list.
A step's PR says where each of its rows went. A row is removed only with the
maintainer's yes.

| Today | Goes to |
| --- | --- |
| Rail, phone tab bar, wordmark | The bar; the wordmark still goes home |
| Sound in hand and its ▶ | The sound's capsule in the header |
| Stop (generation, ⚡) | The main action's slot, while it runs |
| MODEL ⌥ | Stays a hold on ⌥; its button moves into … |
| TAUGHT n | Learning's switch |
| Film link | … in each place |
| Offer, Take | Evolve from this, Take it |
| Peek | The Yours / Offer switch; B still holds |
| Pass, Keep, Back, Blend | Drawn before step 3 |
| Wander, XY, arrange, how it works, velocity plays, stage, share, rec | Perform's … |
| Circuit / face, ↓ patch, what each generation did | Evolve's … |
| Color by taste, replay, copy as JSON, the math, taste files | Taste's … |
| Locks, new patch, legend, layout, detail, bookmarks | Patch's … |
| Teach strip in PATCH | Drawn before step 6 |
| Octave, arp, hold, unison, sync, glide, span, MIDI, volume, silence | On the keyboard sheet |
| Bank tabs, find, stars, save, cut, compare | The sounds list; a row's own … on a phone |
| ⌘K only items | Stay, and … names the ones that belong to a place |

## Checks every step owes

- Chromium, Firefox and WebKit at Safari's real sizes (402 × 725, 375 × 547,
  874 × 330, 667 × 331), a tablet both ways, and a desk; and CI's Linux fonts,
  whose widths differ.
- Every painted height and touch area measured by a spec, not by eye.
- Glass on and glass off.
- Contrast on glass over the brightest drawing the app can put behind it.
- What describes the screen, changed in the same PR, with its picture.

## Risks

- **A slot that changes meaning.** RFC-012 rule 5, with a spec that presses as
  an offer lands.
- **Glass on the Air.** Unmeasured. Plain is complete on its own, so this
  can't block a step.
- **A half-old app.** Step 1 reaches every screen at once, so the largest
  visible change comes early and evenly.
