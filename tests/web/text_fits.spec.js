// Text the type scale made larger still fits where it is set.
//
// - The warm start's nine cards fit a phone's screen, at 390 and 360 px wide:
//   no card runs past the viewport, and no
//   card's words run past the card. Its third column was pushed off the
//   right edge once its words were 11 and 14 px.
// - At 1000 and 1080 px, PATCH's callout is whole in each of its short
//   states: the step it names and its ▸.
const { test, expect, goLevel } = require("./fixtures");

for (const width of [390, 360]) {
  test.describe(`a ${width} px phone`, () => {
    test.use({ viewport: { width, height: 844 }, hasTouch: true, isMobile: true });

    test(`the warm start's cards fit the screen at ${width} px`, async ({ page, app }) => {
      // The warm start not yet seen.
      await app.boot({ warmed: false });
      await app.engine((timeout) => expect(page.locator("#warmstart")).not.toHaveClass(/\bhidden\b/, { timeout }), { ms: 60_000 });
      await app.engine((timeout) => expect(page.locator(".warm-cell .warm-item")).toHaveCount(9, { timeout }), { ms: 60_000 });
      const out = await page.evaluate(() => {
        const vw = document.documentElement.clientWidth;
        const bad = [];
        for (const cell of document.querySelectorAll(".warm-cell")) {
          const r = cell.getBoundingClientRect();
          const name = cell.querySelector(".wi-name")?.textContent || "?";
          if (r.left < 0 || r.right > vw + 0.5) bad.push(`${name}: ${Math.round(r.left)}–${Math.round(r.right)} of ${vw}`);
          for (const t of cell.querySelectorAll(".wi-name, .wi-sig")) {
            if (t.scrollWidth > t.clientWidth + 1) bad.push(`${name}: "${t.textContent}" ${t.scrollWidth} in ${t.clientWidth}`);
          }
          const item = cell.querySelector(".warm-item");
          if (item.scrollWidth > item.clientWidth + 1) bad.push(`${name}: the card's words ${item.scrollWidth} in ${item.clientWidth}`);
        }
        return bad;
      });
      expect(out, "cards or words past their edge").toEqual([]);
    });
  });
}

// PATCH's callout (`renderNextStep`) names the step it takes, and its ▸ says
// it is a button: at 1000 and 1080 px, beside a name column and a bank both
// wider by their faces, each of its short states is whole. (A generation's
// "bred N new sounds: they're at the top of the bank" was cut here before
// faces too; its words up to the count still show.)
// (Playing first is the first steps' pill's now, Plan-008 C2a.)
const CALLOUTS = [
  "Teach it your taste: 6 quick picks ▸",
  "3 more picks and it refits ▸",
  "It’s learned something. Breed a generation ▸",
  "Breeding: keep playing ▸",
  "Generation 3 bred: see what it learned ▸",
];
for (const width of [1000, 1080]) {
  test.describe(`PATCH at ${width} px`, () => {
    test.use({ viewport: { width, height: 800 } });

    test(`PATCH's callout is whole at ${width} px, its step and its ▸`, async ({ page, app }) => {
      await app.boot();
      await goLevel(page, "patch");
      // Attached, not visible: with a pair to pick from, the picks are the
      // TEACH chip's to count, and the callout is empty until a later step.
      await expect(page.locator("#nextstep")).toBeAttached();
      const cut = await page.evaluate((labels) => {
        const el = document.getElementById("nextstep");
        const was = el.textContent;
        const out = [];
        for (const l of labels) {
          el.textContent = l;
          if (el.scrollWidth > el.clientWidth + 0.5) out.push(`"${l}": ${el.scrollWidth} px in ${el.clientWidth}`);
        }
        el.textContent = was;
        return out;
      }, CALLOUTS);
      expect(cut, "callouts cut").toEqual([]);
    });
  });
}
