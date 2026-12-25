// The patch's tree, as the engine spells it (serde's externally tagged
// AudioNode), and how near it is to the engine's ceilings: rules with no page
// and no state (ADR-030). A module is known by its trace key: `node` is the
// root, `node/0/1` the second input of the root's first, `node/m` what
// modulates it. The tree on the bench is main.js's, which hands it over.
import { MOD_BY_KIND, MOD_BY_TAG, SEED_VCO } from "./modules.js";

/** ModNode depth, mirroring `ModNode::depth` exactly — an `Op` wraps its
 *  input, a `Pair` takes the deeper of two, everything else is a leaf. */
function modDepthOf(m) {
  if (!m || m === "None") return 0;
  const tag = nodeTag(m);
  const v = m[tag];
  if (tag === "Op") return 1 + modDepthOf(v && v.input);
  if (tag === "Pair") return 1 + Math.max(modDepthOf(v && v.a), modDepthOf(v && v.b));
  return 1;
}

/** `{size, depth, mod}` of a tree, in the engine's own terms: audio
 *  nodes only for size and depth (a modulator is not a module in the ceiling's
 *  sense), deepest modulation term for mod. */
export function treeBudget(tree) {
  let size = 0;
  let depth = 0;
  let mod = 0;
  walkTreeKeys(tree, (n, key) => {
    size += 1;
    depth = Math.max(depth, keyIndices(key).length + 1);
    const v = n[nodeTag(n)];
    if (v) mod = Math.max(mod, modDepthOf(v.modulation));
  });
  return { size, depth, mod };
}

/** The ceilings an edit was refused at, by why the engine refused it, of those
 *  in `max`; none when it was for something else. The grammar's
 *  `StructError::TooBig` ("would pass its limits (25 modules, depth 6)")
 *  carries the size and the depth the patch would have had, so the ceiling
 *  is the one its count passes; `ModTooDeep` ("modulation chain would exceed
 *  depth") is the mod depth's. */
export function refusedCeilings(error, max) {
  const big = /pass its limits \((\d+) modules, depth (\d+)\)/.exec(error || "");
  let cells = [];
  if (big) {
    if (Number(big[1]) > max.size) cells.push("size");
    if (Number(big[2]) > max.depth) cells.push("depth");
    // Counts that pass neither are the ceilings themselves, as an engine
    // before #530 said them: either may be the one.
    if (!cells.length) cells = ["size", "depth"];
  } else if (/modulation chain would exceed depth/.test(error || "")) cells = ["mod"];
  return cells;
}

/** How near a count is to its ceiling. "Tight" one short of it, not at it:
 *  told at the ceiling the player has already spent the room the warning was
 *  about. */
export function budgetState(n, max) {
  return n >= max ? "full" : n >= max - 1 ? "tight" : "";
}

/** The palette entry a modulation fragment came from, Op/Pair included. */
export function modEntry(frag) {
  const tag = nodeTag(frag);
  if (tag === "Op" || tag === "Pair") {
    return MOD_BY_KIND[String(frag[tag].kind).toLowerCase()] || null;
  }
  return MOD_BY_TAG[tag] || null;
}

export function nodeTag(n) {
  return typeof n === "string" ? n : Object.keys(n)[0];
}

/** The serde field names holding a module's children, in `/0`, `/1` order.
 *  Binary nodes do not agree on them — a mixer has `a`/`b`, a ducker has
 *  `input`/`key`, a vocoder has `carrier`/`modulator` — so the walker reads
 *  them from the table rather than assuming. */
export function childFields(m) {
  return m.fields || (m.ins === 2 ? ["a", "b"] : m.ins === 1 ? ["input"] : []);
}

export function nodeChildrenJSON(n) {
  const tag = nodeTag(n);
  const v = n[tag];
  const m = MOD_BY_TAG[tag];
  if (!m || !v) return [];
  return childFields(m).map((f) => v[f]).filter(Boolean);
}

/** The child indices in a trace key: `node/0/1` → `[0, 1]`. */
function keyIndices(key) {
  return key === "node" ? [] : key.slice(5).split("/").map(Number);
}

/** The node at `key` of a tree you are *holding*, or null. (main.js's
 *  `nodeAtKey` asks it of the bench's; every rewrite works on a clone.) */
export function nodeAtIn(tree, key) {
  let cur = tree.root;
  for (const i of keyIndices(key)) {
    const ch = nodeChildrenJSON(cur);
    if (!ch[i]) return null;
    cur = ch[i];
  }
  return cur;
}

/** Put `node` at `key`. The parent's serde field name comes from the module
 *  table for the same reason `nodeChildrenJSON` reads it there: the binaries
 *  do not agree on their field names (`a`/`b`, `input`/`key`,
 *  `carrier`/`modulator`), and guessing one silently writes a field the
 *  engine will not deserialize. */
export function setNodeAtIn(tree, key, node) {
  const path = keyIndices(key);
  if (path.length === 0) { tree.root = node; return true; }
  let cur = tree.root;
  for (let d = 0; d < path.length - 1; d++) {
    cur = nodeChildrenJSON(cur)[path[d]];
    if (!cur) return false;
  }
  const tag = nodeTag(cur);
  const field = childFields(MOD_BY_TAG[tag] || {})[path[path.length - 1]];
  if (!field || !cur[tag]) return false;
  cur[tag][field] = node;
  return true;
}

/** Every audio node in a tree, with the key it sits at *now*. */
export function walkTreeKeys(tree, visit) {
  const rec = (n, key) => {
    visit(n, key);
    const tag = nodeTag(n);
    const v = n[tag];
    if (!v) return;
    childFields(MOD_BY_TAG[tag] || {}).forEach((f, i) => {
      if (v[f]) rec(v[f], `${key}/${i}`);
    });
  };
  if (tree && tree.root) rec(tree.root, "node");
}

/** Where a set of *node objects* ended up, as keys. A rewrite moves subtrees
 *  by reference, so object identity is the only handle on "the same node"
 *  that survives one — keys are positions and the positions are what moved.
 *  (A real `uid` is WS-4 §6; this is what there is until then.) */
export function keysOfNodes(tree, nodes) {
  const out = new Set();
  if (!nodes || nodes.length === 0) return out;
  walkTreeKeys(tree, (n, key) => { if (nodes.includes(n)) out.add(key); });
  return out;
}

/** Is `k` the key `root`, or a key inside its subtree? This is the cycle test:
 *  the term is a tree, so a module cannot be plugged into itself or into
 *  anything it already feeds. */
export function keyInside(k, root) {
  return k === root || k.startsWith(`${root}/`);
}

/** The key of the module a socket is drawn on: an input jack `node/0/1` hangs
 *  off the plate at `node/0`. The root's socket is the exception — the tree's
 *  root is `node` and the plate that carries its jack is the amp, whose rack
 *  key is `amp` and is not a trace address at all. */
export function socketOwnerKey(childKey) {
  if (childKey === "node") return "amp";
  const i = childKey.lastIndexOf("/");
  return i < 0 ? childKey : childKey.slice(0, i);
}

export function subtreeSize(n) {
  return 1 + nodeChildrenJSON(n).reduce((s, c) => s + subtreeSize(c), 0);
}

/** The node an unplugged socket holds: the grammar's `Silence` leaf, in the
 *  externally tagged form every tree node takes on the wire. No `uid` field —
 *  the engine mints one on the way in. */
export function placeholderNode() { return { Silence: {} }; }

/** The uid on a *tree JSON* node, or 0 for one the engine has not settled.
 *  `Uid` is `#[serde(transparent)]`, so it is a bare number in the wire tree,
 *  and `skip_serializing_if = "Uid::is_new"` means an unsettled node has no
 *  field at all. */
export function uidOfJSON(n) {
  if (!n || typeof n === "string") return 0;
  const v = n[nodeTag(n)];
  return v && typeof v.uid === "number" ? v.uid : 0;
}

/** A module without the chain under it: its primary input is swapped for a
 *  bare source, which `insert_tree`'s graft overwrites with whatever socket it
 *  is dropped into. So a head put on the shelf comes back with its own
 *  parameters and lands *in* a wire rather than over it. */
export function headFragment(node) {
  const tag = nodeTag(node);
  const f = childFields(MOD_BY_TAG[tag] || {});
  const clone = JSON.parse(JSON.stringify(node));
  if (f.length > 0) clone[tag][f[0]] = SEED_VCO();
  return clone;
}

// The rewrites the structure menu's verbs make, on a tree you hold (a clone):
// each mutates `tree` and returns null, or why it cannot. Shared by the verbs
// and by "without this module" (main.js's `withoutTree`), so the face drawn at
// OUT for a module's absence is the patch the verb would leave.

/** ⋯ › bypass: the module's first input passed straight through to what it
 *  fed (a two-input module keeps that side). */
export function bypassIn(tree, key) {
  const node = nodeAtIn(tree, key);
  if (!node) return "That module has moved. Try again.";
  const tag = nodeTag(node);
  const ff = childFields(MOD_BY_TAG[tag] || {});
  if (ff.length === 0) return "A source makes the signal, so there is nothing to pass through it.";
  const through = node[tag][ff[0]];
  if (!through) return "Nothing is plugged into it to pass through.";
  if (!setNodeAtIn(tree, key, through)) return "That module has moved. Try again.";
  return null;
}

/** ⋯ › set aside: the module and what is under it out, its socket empty. */
export function emptyIn(tree, key, hole = placeholderNode()) {
  if (!nodeAtIn(tree, key)) return "That module has moved. Try again.";
  if (!setNodeAtIn(tree, key, hole)) return "That module has moved. Try again.";
  return null;
}

/** ⋯ › unplug this modulator: the slot of the module at `ownerKey` empty
 *  (the engine's `set_mod` with `none`, which the verb sends). */
export function unplugIn(tree, ownerKey) {
  const node = nodeAtIn(tree, ownerKey);
  if (!node || typeof node === "string") return "That module has moved. Try again.";
  const v = node[nodeTag(node)];
  if (!v || v.modulation == null || v.modulation === "None") return "Nothing is plugged in to modulate it.";
  v.modulation = "None";
  return null;
}

/** Does any source reach the output: a leaf that is not an empty socket.
 *  (A binary's second input counts; the render's vet says the rest.) */
export function treeSounds(tree) {
  const walk = (n) => {
    if (!n) return false;
    const kids = nodeChildrenJSON(n);
    if (!kids.length) return nodeTag(n) !== "Silence";
    return kids.some(walk);
  };
  return walk(tree && tree.root);
}

/** A shaper's fragment, with whatever is already in the slot as its input.
 *  Leaves, and shapers landing on an empty slot, keep their own defaults. */
export function wrapMod(m, existing) {
  const frag = m.frag();
  if (!existing || (m.modSort !== "op" && m.modSort !== "pair")) return frag;
  const tag = nodeTag(frag);
  if (tag === "Op") frag.Op.input = existing;
  else if (tag === "Pair") frag.Pair.a = existing;
  return frag;
}
