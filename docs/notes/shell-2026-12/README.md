# The new shell, December 2026

What [RFC-012](../../proposals/012-three-places.md) was decided from.

- [`inventory.md`](inventory.md): every control and command in the app before
  the change, with its key, how a phone reaches it, whether ⌘K has it and
  whether a spec presses it.
- [`glass.cjs`](glass.cjs): what the glass cost per frame in the mock-up, against
  the same page with plain fills.
- [`mockup/`](mockup/): the source of the mock-up the maintainer approved on
  2026-12-24. `shell.css` holds the parts and the layout, `places.js` the
  three places, `app.js` the engine and the voices.
- [`perform/`](perform/): the new Perform as the maintainer approved it on
  2026-12-25 (#806): [a phone upright](perform/phone.png), [a phone on its side
  and a desk](perform/side-and-desk.png), and [its … menu](perform/menu.png).
  Drawn on the app itself by [`draw.js`](perform/draw.js), which rearranges the
  page for a picture and does nothing else; its sizes and gaps are the ones in
  the pictures.

The mock-up ran the real engine in a page of its own. It doesn't run from
here: its recorded sounds, its session, the fonts and the engine build were
left out. It leaves out what its own … menus say they would hold.
