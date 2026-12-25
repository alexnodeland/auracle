// The built engine by itself (apps/web/pkg), with no worker around it: for the
// tests that hold what the page keeps of the engine's (the module table, the
// tree's walk) to the engine.
import { readFileSync } from "node:fs";

const PKG = new URL("../../apps/web/pkg/", import.meta.url);

/** A `WasmEngine` with a sound open on its bench, and `open(root)`: the patch
 *  whose tree is `root` opened there in its place. Its answer is why it was
 *  refused (""), and its rack as `describe` gives it. Nothing is rendered but
 *  the one sound. */
export async function engineBench() {
  const glue = await import(new URL("auracle_wasm.js?v=engine", PKG).href);
  await glue.default({ module_or_path: readFileSync(new URL("auracle_wasm_bg.wasm", PKG)) });
  const engine = new glue.WasmEngine(1n, 8);
  while (JSON.parse(engine.status()).pool < 1) engine.fill_step(1);
  engine.edit_begin(JSON.parse(engine.ranked())[0].id);
  const { amp } = JSON.parse(engine.edit_tree_json());
  const open = (root) => {
    const refused = engine.edit_set_tree_apply(JSON.stringify({ amp, root }));
    return { refused, tree: JSON.parse(engine.edit_tree_json()), rack: JSON.parse(engine.edit_describe()) };
  };
  return { glue, engine, open };
}

/** The spellings the engine takes in a structural edit's `field`, as it lists
 *  them when it is given one it hasn't got. */
export function spellings(engine, op, field) {
  const said = engine.edit_structure_apply(JSON.stringify({ op, key: "node", [field]: "no such thing" }));
  return [...said.split("expected one of")[1].matchAll(/`([^`]+)`/g)].map((m) => m[1]);
}
