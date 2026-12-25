// dom.js: text made safe for a template, and an SVG element made, on a page
// that only remembers what it is told.
import test from "node:test";
import assert from "node:assert/strict";
import { $, SVG_NS, esc, svgEl } from "../dom.js";

globalThis.document = {
  getElementById: (id) => (id === "rack" ? { id } : null),
  createElementNS: (ns, tag) => ({ ns, tag, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } }),
};

test("a name that is markup is text, in an element and in an attribute", () => {
  assert.equal(esc("<img src=x onerror=\"alert(1)\">"), "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
  assert.equal(esc("Tom & Jerry's"), "Tom &amp; Jerry&#39;s");
  assert.equal(esc("&lt;"), "&amp;lt;", "what looks escaped is a name too");
  assert.equal(esc("plain · 40%"), "plain · 40%");
});

test("what isn't there is no text, and a number is one", () => {
  assert.deepEqual([null, undefined, "", 0, 12.5].map(esc), ["", "", "", "0", "12.5"]);
});

test("an SVG element is made in SVG's namespace, with its attributes and its class", () => {
  const el = svgEl("rect", { x: 1, fill: "none" }, "plate");
  assert.deepEqual([el.ns, el.tag, el.attrs], [SVG_NS, "rect", { x: 1, fill: "none", class: "plate" }]);
  assert.deepEqual(svgEl("g").attrs, {});
});

test("an element by its id, or none", () => {
  assert.equal($("rack").id, "rack");
  assert.equal($("nowhere"), null);
});
