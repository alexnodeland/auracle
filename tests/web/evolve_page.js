// A generation on EVOLVE without the minutes one takes, as the specs play it:
// one copy, so what a pick's receipt does while it breeds
// (toasts_keep_clear.spec.js) and what the bar says on a phone
// (shell_phone.spec.js) are of the same replies.

/** What EVOLVE POOL's bar says through `generation`'s first half. */
const BAR_WORDS = [
  "breeding…", "breeding 0/10", "walk 1 of 10 joined the pool", "walk 2 of 10 rated below the pool", "walk 3 of 10 already in the pool",
  "walk 4 of 10 came back unchanged", "walk 5 of 10 couldn’t start", "placing in the pool…",
];

/** A generation as main hears it (its request never reaches the engine:
 *  `app.stall("refine")`, armed before EVOLVE POOL is pressed), every outcome
 *  a walk can have in turn, up to its last walk or, with `end`, from there to
 *  its end. Three frames after each: the bar's words, the box it and STOP
 *  take, and how far the words run past the bar, which cuts them. */
async function generation(page, app, facts, { end = false } = {}) {
  const { rid } = await app.stalled();
  const gen = (facts.status.generation || 0) + 1;
  const seeds = facts.ranked.slice(0, 3).map((r) => r.id);
  const child = facts.ranked[3].id;
  const walk = (index, reason) => ({
    type: "refine_child", re: rid, more: true, generation: gen, index, child: reason ? 0 : child, reason, seed: seeds[index % 3],
    done: index + 1, total: 10, ranked: facts.ranked, lineage: facts.lineage || [], retiring: [], ratings: facts.ratings, eta: null,
  });
  const begins = [
    { type: "refine_progress", re: rid, more: true, generation: gen, done: 0, total: 10, walked: 0, eta: null, farm: true, workers: 2, seeds },
    ...[null, "not_admitted", "duplicate", "no_move", "outside_support"].map((reason, i) => walk(i, reason)),
    walk(9, "not_admitted"),
  ];
  const ends = [{
    type: "refined", re: rid, views: { ...facts.views, ranked: facts.ranked }, status: { ...facts.status, generation: gen },
    born: [], reasons: ["no_move"], retired: [], stopped: false, bench: null,
  }];
  return page.evaluate(async (replies) => {
    const seen = [];
    const look = () => {
      const btn = document.getElementById("evolve-btn");
      const bar = btn.getBoundingClientRect();
      const words = [...btn.querySelectorAll(".eb-text, .eb-said")].map((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return range.getBoundingClientRect();
      });
      const past = words.map((w) => Math.max(bar.left - w.left, w.right - bar.right, bar.top - w.top, w.bottom - bar.bottom));
      const r = document.getElementById("evolve-wrap").getBoundingClientRect();
      seen.push({
        says: btn.innerText.replace(/\s+/g, " ").toLowerCase(),
        box: [r.left, r.right].map(Math.round).join(" to "),
        cut: Math.max(0, ...past.map(Math.round)),
      });
    };
    const frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((next) => { requestAnimationFrame(next); }); };
    look();
    for (const reply of replies) {
      window.__tap.inject(reply);
      await frames(3);
      look();
    }
    return seen;
  }, end ? ends : begins);
}

module.exports = { generation, BAR_WORDS };
