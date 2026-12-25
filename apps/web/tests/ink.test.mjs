// ink.js: the tokens as a script reads them. It reads the page's stylesheet as
// it loads, so it is given a page that holds one: the names here, at values no
// token has, so nothing is right by being a real color.
import test from "node:test";
import assert from "node:assert/strict";

const sheet = {
  "--silk": " #ffeedd ", "--silk-dim": "#776655", "--phos-a": "#00ff00", "--phos-a-dim": "#008800",
  "--phos-b": "#ff8000", "--phos-b-dim": "#804000", "--phos-b-deep": "#402000",
  "--t-canvas": "12px", "--font-mono": "\"Plex\", monospace", "--d-move": "240ms",
};
let reads = 0;
globalThis.document = { documentElement: {} };
globalThis.getComputedStyle = (el) => {
  assert.equal(el, document.documentElement);
  reads++;
  return { getPropertyValue: (name) => sheet[name] ?? "" };
};
const { tok, INK, canvasFont, motionMs, inkAlpha, inkMix, inkHsl } = await import("../ink.js");

test("a token is read once, trimmed, and one that isn't there is asked for again", () => {
  assert.equal(tok("--silk"), "#ffeedd");
  const before = reads;
  tok("--silk");
  assert.equal(reads, before);
  assert.equal(tok("--late"), "");
  sheet["--late"] = "1px";
  assert.equal(tok("--late"), "1px");
});

test("the inks are the tokens' values, and the canvas's text its size, scaled by the pixel ratio", () => {
  assert.deepEqual(INK, {
    silk: "#ffeedd", silkDim: "#776655", green: "#00ff00", greenDim: "#008800",
    amber: "#ff8000", amberDim: "#804000", amberDeep: "#402000",
  });
  assert.equal(canvasFont(2), "24px \"Plex\", monospace");
});

test("a motion's length is read each time, since reduced motion can be asked for with the app open", () => {
  assert.equal(motionMs("--d-move"), 240);
  sheet["--d-move"] = "0ms";
  assert.equal(motionMs("--d-move"), 0);
  assert.equal(motionMs("--no-such"), 0);
});

test("an ink at an opacity, between two, and as hue, saturation and lightness", () => {
  assert.equal(inkAlpha(INK.amber, 0.05), "rgba(255, 128, 0, 0.05)");
  assert.equal(inkMix("#000000", "#ff8000", 0.5), "#804000");
  assert.equal(inkMix(INK.green, INK.amber, 0), INK.green);
  assert.equal(inkMix(INK.green, INK.amber, 1), INK.amber);
  const close = (hex, want) => inkHsl(hex).forEach((v, i) => assert.ok(Math.abs(v - want[i]) < 0.01, `${hex}: ${inkHsl(hex)}`));
  close("#00ff00", [120, 100, 50]);
  close("#ff0000", [0, 100, 50]);
  close("#0000ff", [240, 100, 50]);
  close("#ff0080", [329.88, 100, 50]);
  close("#808080", [0, 0, 50.2]);
  // What isn't a color in hex is handed back, or is black.
  assert.equal(inkAlpha("silver", 0.5), "silver");
  assert.equal(inkMix("silver", "#000000", 0.5), "silver");
  close("silver", [0, 0, 0]);
});
