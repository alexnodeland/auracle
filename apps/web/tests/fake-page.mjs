// A page, as far as the header's parts use one (header.js, toast-view.js):
// elements with classes, words, listeners, a focus and a box the test gives
// them. It lays nothing out and draws nothing: what a real page makes of the
// stylesheet and the fonts is the browser specs'.

/** What matches a selector here: `tag`, `#id`, `.a.b`, any of a list. One
 *  that says more (`a[href]`, `.x > .y`) matches nothing. */
const matches = (el, selector) => selector.split(",").some((one) => {
  const m = /^([\w-]+)?((?:[.#][\w-]+)*)$/.exec(one.trim());
  if (!m || !m[0]) return false;
  return (!m[1] || el.tag === m[1]) && (m[2].match(/[.#][\w-]+/g) ?? []).every((x) => (x[0] === "#" ? el.id === x.slice(1) : el.classList.contains(x.slice(1))));
});

class FakeElement extends EventTarget {
  constructor(page, tag = "div", { id = "", cls = "", box = null } = {}) {
    super();
    Object.assign(this, { page, tag, id, box, title: "", textContent: "", dataset: {}, style: { setProperty(k, v) { this[k] = v; } }, attributes: {}, children: [], parentElement: null, onclick: null, disabled: false });
    const has = new Set(cls.split(" ").filter(Boolean));
    this.classList = {
      add: (...x) => x.forEach((c) => has.add(c)),
      remove: (...x) => x.forEach((c) => has.delete(c)),
      contains: (c) => has.has(c),
      toggle: (c, on = !has.has(c)) => { has[on ? "add" : "delete"](c); return on; },
    };
    Object.defineProperty(this, "className", { get: () => [...has].join(" "), set: (v) => { has.clear(); v.split(" ").filter(Boolean).forEach((c) => has.add(c)); } });
  }
  get firstChild() { return this.children[0] ?? null; }
  get nextElementSibling() { const all = this.parentElement?.children ?? []; return all[all.indexOf(this) + 1] ?? null; }
  get isConnected() { return this === this.page.body || !!this.parentElement?.isConnected; }
  appendChild(el) {
    el.remove();
    this.children.push(el);
    el.parentElement = this;
    return el;
  }
  append(...els) { for (const el of els) typeof el === "string" ? (this.textContent += el) : this.appendChild(el); }
  replaceChildren(...els) {
    for (const c of [...this.children]) c.remove();
    this.append(...els);
  }
  replaceWith(el) {
    this.before(el);
    this.remove();
  }
  before(el) {
    this.parentElement.appendChild(el);
    const all = this.parentElement.children;
    all.splice(all.indexOf(this), 0, all.pop());
  }
  remove() {
    if (this.parentElement) this.parentElement.children = this.parentElement.children.filter((x) => x !== this);
    this.parentElement = null;
  }
  setAttribute(k, v) { this.attributes[k] = v; }
  getAttribute(k) { return this.attributes[k] ?? null; }
  removeAttribute(k) {
    delete this.attributes[k];
    if (k === "title") this.title = "";
  }
  contains(el) { return el === this || (!!el && this.contains(el.parentElement ?? null)); }
  closest(selector) { return matches(this, selector) ? this : this.parentElement?.closest(selector) ?? null; }
  matches(selector) { return selector === ":hover" ? this.page.pointerOver === this : matches(this, selector); }
  querySelectorAll(selector) { return this.children.flatMap((c) => [...(matches(c, selector) ? [c] : []), ...c.querySelectorAll(selector)]); }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
  focus() { this.page.activeElement = this; }
  setPointerCapture() {} // a test sends a pointer's events where they belong itself
  blur() { this.page.activeElement = this.page.body; }
  get ownerDocument() { return this.page; }
  getClientRects() { return this.isConnected && !this.classList.contains("hidden") ? [this.getBoundingClientRect()] : []; }
  // A <dialog>'s: up is modal, and its `close` comes a task after it is put away.
  showModal() { this.open = true; }
  close() { this.open = false; queueMicrotask(() => this.dispatchEvent(new Event("close"))); }
  getBoundingClientRect() {
    const { left = 0, top = 0, w = 0, h = 0 } = (typeof this.box === "function" ? this.box() : this.box) ?? {};
    return { left, top, right: left + w, bottom: top + h, width: w, height: h };
  }
}

/** A page for one test, put in the globals the parts read and taken out when
 *  the test is over. `el(id, more)` puts an element in the body (or in `in`),
 *  `send(type, to, init)` is an event a browser would send there, `frame()`
 *  runs what waits for the next frame, `resized()` tells what watches a size,
 *  and `changed()` what watches an element's attributes.
 *  `media` are the queries that match, and `tokens` the stylesheet's. */
export function fakePage(t, { width = 1000, height = 700, media = () => false, tokens = {} } = {}) {
  const page = new EventTarget();
  const observers = [], watchers = [];
  let frames = [];
  const make = (tag, more) => new FakeElement(page, tag, more);
  Object.assign(page, { activeElement: null, pointerOver: null, createElement: (tag) => make(tag), createComment: () => make("#comment") });
  page.body = make("body");
  page.documentElement = make("html");
  page.getElementById = (id) => page.body.querySelector(`#${id}`);
  page.querySelector = (s) => page.body.querySelector(s);
  page.querySelectorAll = (s) => page.body.querySelectorAll(s);
  const window = Object.assign(new EventTarget(), { innerWidth: width, innerHeight: height, matchMedia: (q) => ({ get matches() { return media(q); } }) });
  class ResizeObserver {
    constructor(fn) { observers.push(fn); }
    observe() {}
    unobserve() {}
  }
  const given = {
    document: page, window, innerWidth: width, innerHeight: height, ResizeObserver, MutationObserver: class { constructor(fn) { watchers.push(fn); } observe() {} },
    getComputedStyle: (el) => ({ paddingLeft: "0", paddingRight: "0", getPropertyValue: (name) => tokens[name] ?? "", ...el.computed }),
    requestAnimationFrame: (fn) => frames.push(fn),
    DOMRect: class { constructor(left, top, w, h) { Object.assign(this, { left, top, right: left + w, bottom: top + h, width: w, height: h }); } },
  };
  for (const [name, value] of Object.entries(given)) {
    const was = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
    t?.after(() => (was ? Object.defineProperty(globalThis, name, was) : delete globalThis[name]));
  }
  return Object.assign(page, {
    window,
    el(id, { tag, in: parent = page.body, ...more } = {}) { return parent.appendChild(make(tag, { id, ...more })); },
    send(type, to, { target = to, ...init } = {}) {
      const e = new Event(type, { cancelable: true });
      for (const [k, value] of Object.entries({ target, ...init })) Object.defineProperty(e, k, { value });
      to.dispatchEvent(e);
      return e;
    },
    frame() {
      const now = frames;
      frames = [];
      now.forEach((fn) => fn());
    },
    resized() { observers.forEach((fn) => fn()); },
    changed() { watchers.forEach((fn) => fn()); },
  });
}
