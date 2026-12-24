---
title: "main.js taken apart: helpers, rules, parts, then the shared state"
number: 12
status: active
author: Claude Code
created: 2026-12-24
updated: 2026-12-24
originating_proposal: null
related_adrs: [4, 25, 29, 30]
---

# Plan-012: main.js taken apart

## Objective

Bring `apps/web/main.js` from 17,428 lines of code to the part that puts the
others together, by [ADR-030](../decisions/030-a-module-owns-its-state.md)'s
rules, with nothing a player sees or hears changed on the way. #690 tracks it.

## Before it starts

The open branches change `main.js` in about 150 places between them. They merge
first. Code moved under them would have to be merged by hand.

## Steps

Each bullet is about one PR. The order runs from what nothing depends on to
what everything does, so each step makes the next one smaller.

### 1. The limit, and the shared helpers

- `dom.js`: `$`, `esc`, one element maker and one for SVG. `patch.js`,
  `audio-in.js`, `takes.js`, `explain.js` and `perform.js` give up their own.
- `ink.js`: `tok`, `INK`, the mixes, the canvas font and `motionMs`.
- `num.js`: `clamp` and the other small arithmetic that is written more than once.
- The test that holds `main.js` at its size (ADR-030 rule 6).

### 2. The pure rules

What a function works out from what it is given, each with tests in Node:

- the knobs' geometry and units;
- the cables' routes (the biggest: about 1,600 lines, one variable);
- the rack's layout (`layoutFlow`) and the structural budget;
- the modules' names and the names the app used to have.

### 3. The parts whose state is their own

Sections whose variables no other section changes, as `createX(host)`: the
on-screen keyboard, arp and glide, the live scope, the lineage, Compare, the
first-run cards, the sound's card, bookmarks, sharing a patch, the catalog and
its walkthrough, the profile.

### 4. The shared state, one owner each

The 143 variables changed from elsewhere, one store at a time, readers moved
first and then writers. The first is tried on a small state library and by
hand, and the maintainer chooses (ADR-030). They are: the sound in hand, the pair on the table, the bank and
its rows, the rack's selection and locks, what is saved. Each is planned when
step 3 has shown who still uses it.

### 5. The engine's replies

The worker's replies are one function of about 1,600 lines. Each reply goes to
the store or part it is for, through one table of who answers what.

### 6. The rack

`buildRack` is one function of 976 lines. [Plan-011](011-three-places.md)
rebuilds the Patch screen in its steps 7a and 7b, so the rack is taken apart
there and not twice.

## With the new shell

Plan-011's screens are built in modules of their own from the start: a screen's
step moves what it keeps out of `main.js` before it changes it.

## Each step checks

- A script lists every declaration that left `main.js` and shows it arrived
  unchanged, or says which name now comes through `host`.
- `tests/web/changed.mjs` names the module's specs, and its section rules lose
  the headings that left.
- The boot's budget on the reference profile, and a start with the new file
  lost.
- The full gate on GitHub (`scripts/ops/check_branch.sh`). A pure rule owes
  its Node tests as well.
- `apps/web/AGENTS.md`'s table of files.

## Progress

| Step | Issue | State |
| --- | --- | --- |
| 1 to 6 | #690 | Waiting for the open branches to merge |

## As built

Nothing yet.
