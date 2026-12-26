// The room a browser really leaves the page, for the specs that hold a
// level's layout: a phone's whole screen (390 x 844) is not what its Safari
// gives, whose bars take a sixth of it upright and a fifth on its side
// (a current iPhone's 402 x 874 leaves about 402 x 725, and 874 x 330).
// Not a spec: `playwright.config.js` matches `*.spec.js` only.
//
// Each list is one browser context's: the screens a page there can be
// turned to or resized between, `[width, height]` in CSS pixels, with the
// context's options under `use`. An upright phone 320 px wide and under
// 500 px tall is left out: it is given the sideways layout, by mistake.

/** What a phone or a tablet is to a page, over its viewport (Firefox has no
 *  `isMobile`: there it is a small window that can be touched), and a laptop,
 *  in WebKit's project too, which is an iPhone's otherwise. */
const TOUCH = { hasTouch: true, isMobile: async ({ browserName }, use) => use(browserName !== "firefox") };
const MOUSE = { hasTouch: false, isMobile: false };

const SCREENS = {
  // A current iPhone, an iPhone SE, a small Android phone, the shortest
  // screen that is given the upright layout (a phone at a larger text size),
  // and an iPhone Pro Max opened from its Home Screen, with no Safari round it.
  "a phone held upright": { use: TOUCH, sizes: [[402, 725], [375, 547], [360, 640], [320, 501], [430, 873]] },
  "a phone on its side": { use: TOUCH, sizes: [[874, 330], [667, 331]] },
  "a tablet": { use: TOUCH, sizes: [[820, 1106], [1180, 746]] },
  "a laptop": { use: MOUSE, sizes: [[1280, 720], [1440, 789]] },
};

module.exports = { SCREENS, TOUCH, MOUSE };
