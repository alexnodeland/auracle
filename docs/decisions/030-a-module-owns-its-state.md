---
title: "In the web app a module owns its state, is handed what it reads, and main.js only puts the parts together"
number: 30
status: accepted
author: Claude Code
created: 2026-12-24
originating_proposal: null
superseded_by: null
---

# ADR-030: A module owns its state

## Status

The maintainer asked on 2026-12-24 (#690) for `main.js` to be broken up, with
shared helpers in modules of their own and clean abstractions, and said to go
ahead. The rules below are how. What they leave open is said under *Options*.
[Plan-012](../plans/012-main-js-taken-apart.md) has the steps.

## Context

`apps/web/main.js` is 27,180 lines, 17,428 of them code. Counted with a parser
on 2026-12-24 (`be95be52`):

- It has 894 functions, 288 `let`s and 339 `const`s at its top level, under
  138 headings.
- 96 of the `let`s are used only under their own heading, and 49 more are read
  elsewhere but changed only at home. The other 143 are changed from under some
  other heading. Besides them, 41 `const` objects, maps and sets have their
  contents changed from under another heading.
- 238 of the 894 functions are used only under their own heading.
- `patch.js`, `audio-in.js`, `takes.js`, `explain.js`, `perform.js` and
  `guide.js` each make their own helper for creating an element, and
  `perform.js` and `explain.js` their own `clamp`, since nothing can be imported
  from `main.js`.

The newer modules show the shape that works: `deal.js` (`createDealer`),
`toasts.js` (`createToastLane`) and `hand.js` (`createHand`) hold their own
state, are handed what they need, and are tested in Node in milliseconds.

## Decision

1. **`main.js` puts the parts together.** It makes each part, hands it what it
   needs, and starts the app. A rule, a drawing or a variable that belongs to
   one part lives in that part's module.
2. **A module is one of four kinds.**
   - **Helpers:** the few small tools everything uses, some of which read the
     page (`$`, the ink of a token, whether motion is reduced). They keep no
     state of the app's.
   - **Rules:** functions of what they are given, with no page and no state
     (`words.js`, `taste-geom.js`). Tested in Node.
   - **A store:** one piece of the app's state, with a named way to make each
     change and a way to hear that it changed. No page. Tested in Node.
   - **A part:** something on the page. `createX(host)` returns what others may
     call, and `host` is the short list of what it needs.
3. **State has one owner.** Others read it through the owner and change it by
   calling a verb that says what happened (`table.putAway(pair)`), never by
   setting a field. There is no one object that holds everything, and no
   module exports a variable that others change.
4. **Imports point one way:** parts use stores, rules and helpers; stores use
   rules; and nothing imports `main.js`. Rules and stores use only the helpers
   that don't touch the page. A new part doesn't import another part; `main.js`
   hands one to the other.
5. **A move is only a move.** The commit that moves code changes nothing in it
   but how it reaches what stayed behind: a name that now comes through `host`,
   and a verb where it used to assign another section's variable. Where that
   takes more than a name, a commit before the move adds the verb. A script
   shows that the rest of what left and what arrived is the same. A better
   shape comes in a commit after.
6. **It only gets smaller.** From Plan-012's first step, a test holds
   `main.js`'s lines of code and its top-level `let`s at or under a recorded
   number, and a step that lowers them lowers the number. A fix to code that
   has not moved yet may raise it, and its PR says so. Comments are not
   counted, so none is cut to pass.

## Options Considered

- **Rewrite it.** Rejected: it works, its comments and hundreds of browser
  tests record why, and a rewrite holds every other branch still for weeks.
- **Split it by lines into files that share one state object.** Rejected: the
  files would be shorter and everything could still change everything.
- **A framework.** Rejected: the app has no build step, and most of what it
  draws is a canvas, an SVG or audio, which a framework leaves to us anyway.
- **A small state library under the stores** (Preact's signals, for one, is a
  single file with no build step). Left open until Plan-012's fourth step, the
  first that needs a store: the first one is tried both ways, and the
  maintainer chooses. Rule 3 holds either way.
- **TypeScript.** Left open: it would add a build step to every change. Types
  in comments, checked in CI, need none, and can come once modules have edges
  to type.

## Consequences

- A change to a module runs that module's specs in a PR's own CI, where a
  change to `main.js` runs the smoke pair and waits for the queue.
- The app loads more, smaller files at boot. They are asked for at once, as
  today's are, and each step checks the boot's budget on the reference profile
  ([ADR-025](025-every-interaction-answers-at-once.md)).
- A lost file must still be asked for again and then said on the loading
  screen (#629), so a new module joins the same list.
- A module asked for by two addresses, with its version stamp and without, loads
  twice, and a store would then have two owners. A module that imports another
  carries its own stamp over, as today's do.
- New code goes in a module from now on. A branch already open finishes where
  it is.
