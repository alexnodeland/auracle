// What the specs about a start that fails share: failure_flows.spec.js (a file
// lost) and start_says.spec.js (a file never answered). Not a spec.
//
// The page's own words: what the veil says of a failed start.
const LOST_LINE = "Auracle didn’t load. Check your connection, then reload.";
/** Before it reloads itself the page asks whether its server still answers (a
 *  HEAD of its own address, a second at most). Answered here in the page, at
 *  once: on a busy runner the real answer can be late, and the page then says
 *  so on its first failure, with no second load to count. A late answer, and
 *  none, are start-guard.test.mjs's. */
const serverAnswers = (page) => page.addInitScript(() => {
  const real = window.fetch;
  window.fetch = (what, how) => (how?.method === "HEAD" ? Promise.resolve(new Response(null, { status: 200 })) : real.call(window, what, how));
});
const veil = (page) => page.locator("#boot");
const reloadOf = (page) => veil(page).getByRole("button", { name: "reload" });
/** For `test.afterEach`. Safari writes this line in its console for every
 *  request a page cuts off by reloading or being left, and Playwright hands it
 *  over as a page error. It is the browser's word, not an exception: the app has
 *  caught each. Anything else still fails the test. */
const forgetCutOff = ({ browserName, pageErrors }) => {
  if (browserName !== "webkit") return;
  pageErrors.splice(0, pageErrors.length, ...pageErrors.filter((e) => !/ due to access control checks\.$/.test(e)));
};

module.exports = { LOST_LINE, serverAnswers, veil, reloadOf, forgetCutOff };
