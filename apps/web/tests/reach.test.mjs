// Unit tests for reach.js: which lit socket a finger beside it means, and what
// a drag near the well's edges asks of the camera.
// Run: node --test apps/web/tests
import test from "node:test";
import assert from "node:assert/strict";
import { socketMeant, edgePull, EDGE_PX, REACH_PRESS_PX, REACH_DROP_PX } from "../reach.js";

const at = (x, y, id) => ({ x, y, id });

test("a press within reach of one lit socket, the next far off, means it", () => {
  assert.equal(socketMeant([at(0, 0, "a"), at(100, 0, "b")], 15, 0, REACH_PRESS_PX)?.id, "a");
});

test("a press on bare panel away from every socket means none", () => {
  assert.equal(socketMeant([at(0, 0, "a"), at(100, 0, "b")], 50, 40, REACH_PRESS_PX), null);
});

test("a point between two about as near is ambiguous, and means none", () => {
  // 10 and 14 px: the second is within 1.5 times the first.
  assert.equal(socketMeant([at(0, 0, "a"), at(24, 0, "b")], 10, 0, REACH_PRESS_PX), null);
});

test("a drop reaches less far than a press: 15 px is a press's, not a drop's", () => {
  const cands = [at(0, 0, "a"), at(200, 0, "b")];
  assert.equal(socketMeant(cands, 15, 0, REACH_PRESS_PX)?.id, "a");
  assert.equal(socketMeant(cands, 15, 0, REACH_DROP_PX), null);
  assert.equal(socketMeant(cands, 10, 0, REACH_DROP_PX)?.id, "a");
});

test("an ambiguous drop means none, as one on empty panel does", () => {
  assert.equal(socketMeant([at(0, 0, "a"), at(16, 0, "b")], 7, 0, REACH_DROP_PX), null);
  assert.equal(socketMeant([at(0, 0, "a")], 60, 60, REACH_DROP_PX), null);
});

test("no lit sockets means none", () => {
  assert.equal(socketMeant([], 0, 0, REACH_PRESS_PX), null);
});

// The well at 1440 × 900.
const WELL = { left: 305, top: 247, right: 1319, bottom: 769 };
/** A drag through `points`: what each asks, along x and y. */
const drag = (well, ...points) => {
  let far = null;
  return points.map(([x, y]) => {
    const p = edgePull(well, x, y, far);
    far = p.far;
    return [Math.sign(p.x), Math.sign(p.y)];
  });
};
const MIDDLE = [800, 500];
const STILL = [0, 0];

test("a drag from the middle asks for more at each edge it goes to, and faster nearer it", () => {
  assert.deepEqual(drag(WELL, MIDDLE, [320, 500], [1300, 500], [800, 260], [800, 760], MIDDLE), [STILL, [-1, 0], [1, 0], [0, -1], [0, 1], STILL]);
  const { far } = edgePull(WELL, ...MIDDLE);
  const at = (d) => edgePull(WELL, 800, WELL.bottom - d, far).y;
  assert.equal(at(EDGE_PX), 0);
  assert.ok(at(EDGE_PX - 1) > 0 && at(20) > at(40) && at(0) > at(20), `${at(45)} ${at(40)} ${at(20)} ${at(0)}`);
});

test("a corner asks along both", () => {
  assert.deepEqual(drag(WELL, MIDDLE, [1310, 760]), [STILL, [1, 1]]);
});

test("a drag that comes in over an edge, at rest there or on its way in, asks for nothing", () => {
  assert.deepEqual(drag(WELL, [580, 767], [580, 750], [580, 750], [600, 730], [640, 700]), Array(5).fill(STILL));
});

test("it asks once it has been clear of that edge, or turns back to it; a hand at rest is neither", () => {
  assert.deepEqual(drag(WELL, [580, 750], [600, 700], [620, 750]), [STILL, STILL, [0, 1]]);
  assert.deepEqual(drag(WELL, [580, 740], [580, 744], [580, 741], [580, 745]), Array(4).fill(STILL));
  assert.deepEqual(drag(WELL, [580, 740], [580, 755]), [STILL, [0, 1]]);
});

test("one edge at a time: in over the foot, and on to the right", () => {
  assert.deepEqual(drag(WELL, [580, 750], [900, 750], [1310, 750]), [STILL, STILL, [1, 0]]);
});

test("a short well keeps a middle where nothing moves", () => {
  // A phone on its side: 101 px, under twice the zone of a tall one.
  const short = { left: 13, top: 179, right: 765, bottom: 280 };
  assert.deepEqual(drag(short, [400, 230], [400, 210], [400, 250], [400, 274], [400, 185]), [STILL, STILL, STILL, [0, 1], [0, -1]]);
});
