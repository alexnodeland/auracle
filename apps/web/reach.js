// A finger's reach for a socket on PATCH's rack (#134): which socket a press
// or a drop beside the drawing means, if any. main.js measures the sockets
// on screen and hands them in; this decides.
//
// A socket is drawn a few px across at the rack's fitted zoom on a phone, far
// under a finger. A lit one (a destination: a module in hand, a cable being
// placed) reaches out for a press or a drop, and at rest an out ○, and a
// module's ⋯ and its lock over the rack around them, reach out for a tap,
// which picks the cable up, opens the menu or locks the module (main.js
// `tapReach`, #519); only when
// the finger is unambiguous: the nearest within `reach` px of its centre,
// and no other within 1.5 times that distance. Anything else (no socket
// near, two about as near) is no socket: the press or the drop does what
// it did before.
//
// And what a drag near the well's edges asks of the camera (`edgePull`, #739).

/** A press beside a lit socket reaches it from this far, in CSS px. */
export const REACH_PRESS_PX = 22;
/** A cable let go beside one, from this far. */
export const REACH_DROP_PX = 12;
/** The next lit socket must be this many times as far as the nearest. */
export const REACH_CLEAR = 1.5;

/** The candidate a point means, or null. `cands` are `{ x, y }` centres
 *  (with whatever else the caller carries); `reach` in the same px. */
export function socketMeant(cands, x, y, reach) {
  let best = null;
  let bd = Infinity;
  let second = Infinity;
  for (const c of cands) {
    const d = Math.hypot(x - c.x, y - c.y);
    if (d < bd) { second = bd; bd = d; best = c; } else if (d < second) second = d;
  }
  if (!best || bd > reach) return null;
  if (second <= REACH_CLEAR * bd) return null;
  return best;
}

/** How near an edge of the well a drag asks for more of the rack, in CSS px;
 *  no more than a quarter of the way across, so a short well (a phone's on its
 *  side is 101 px tall) keeps a middle where nothing moves. */
export const EDGE_PX = 46;
/** The rack's speed at the edge itself, in px a frame. */
const EDGE_SPEED = 13;
/** Coming back toward an edge this far is going to it; less is a hand at rest. */
const EDGE_BACK_PX = 6;

/** What a drag at (x, y), inside the well's window `f`, asks of the camera:
 *  px a frame along each axis, more the nearer the edge.
 *
 *  Only of an edge the drag has gone *to*. `far` is the furthest it has been
 *  from each (null as it comes onto the rack; hand back the one returned). A
 *  module pulled up from the shelf or out of the catalog crosses an edge on its
 *  way in, and a cable may come out of a jack beside one: neither asks for
 *  anything until it has been clear of that edge, or turns back to it. */
export function edgePull(f, x, y, far = null) {
  const axis = (lo, hi, at, was) => {
    const zone = Math.min(EDGE_PX, (hi - lo) / 4);
    const side = (d, w) => {
      const been = Math.min(zone, Math.max(d, w));
      const line = been < zone ? been - EDGE_BACK_PX : zone;
      return { been, pull: d < line ? ((line - Math.max(d, 0)) / zone) * EDGE_SPEED : 0 };
    };
    const [a, b] = [side(at - lo, was[0]), side(hi - at, was[1])];
    return { v: b.pull - a.pull, been: [a.been, b.been] };
  };
  const h = axis(f.left, f.right, x, far?.x || [0, 0]);
  const v = axis(f.top, f.bottom, y, far?.y || [0, 0]);
  return { x: h.v, y: v.v, far: { x: h.been, y: v.been } };
}
