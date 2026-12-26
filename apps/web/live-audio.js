// Live instrument audio: an AudioWorklet running LivePoly (4 compiled copies
// of the current patch) per-sample on the audio thread.
//
// Worklets cannot fetch(), and static imports inside a worklet module would
// hit the browser cache un-versioned, so the worklet is assembled here as a
// blob: the wasm-bindgen glue (fetched with the build stamp) is inlined
// between a TextDecoder/TextEncoder polyfill (AudioWorkletGlobalScope lacks
// both) and the processor class; the compiled WebAssembly.Module is
// transferred over the port.

const POLYFILL = `
if (typeof TextDecoder === "undefined") {
  globalThis.TextDecoder = class {
    constructor() {}
    decode(buf) {
      if (!buf) return "";
      const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
      let s = "";
      for (let i = 0; i < b.length; ) {
        const x = b[i++];
        let c;
        if (x < 0x80) c = x;
        else if (x < 0xe0) c = ((x & 31) << 6) | (b[i++] & 63);
        else if (x < 0xf0) c = ((x & 15) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63);
        else c = ((x & 7) << 18) | ((b[i++] & 63) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63);
        if (c < 0x10000) s += String.fromCharCode(c);
        else {
          c -= 0x10000;
          s += String.fromCharCode(0xd800 + (c >> 10), 0xdc00 + (c & 1023));
        }
      }
      return s;
    }
  };
}
if (typeof TextEncoder === "undefined") {
  globalThis.TextEncoder = class {
    encode(str) {
      const out = [];
      for (const ch of str) {
        let c = ch.codePointAt(0);
        if (c < 0x80) out.push(c);
        else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
        else if (c < 0x10000)
          out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
        else
          out.push(
            0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63),
            0x80 | ((c >> 6) & 63), 0x80 | (c & 63)
          );
      }
      return new Uint8Array(out);
    }
  };
}
`;

const PROCESSOR = `
class EvoVoiceProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.poly = null;
    this.ready = false;
    this.pendingPatch = null;
    // Interior metering, off until a surface asks. meterTick divides the
    // quantum rate down to the rate the animation can use. (No backticks in
    // here — this whole class is a template literal.)
    this.meterOn = false;
    this.meterTick = 0;
    this.meterView = null;
    this.meterPtr = 0;
    // The B slot: a second instrument that follows the same hands, so an
    // offer can be heard against home by crossfade rather than by a jump.
    // Mixed at equal power. Rendered every quantum while it is loaded, so its
    // envelopes and tails are in step with A when the switch moves or a held B
    // is heard at the next quantum. Only while main says the audio is
    // struggling (strained: the audio clock falling behind, issue 288), B
    // rests while its mix is 0 (the switch at Yours, PERFORM out of sight) and the
    // ramp down to it is over (LivePoly.rest): it follows the keys and keeps
    // time, and renders no voice, where rendering it cost a slow laptop's
    // audio thread a second instrument's work a quantum. When the mix leaves
    // 0 it wakes (resting() says so while it does): each held note's envelope
    // is driven to where it would be over a few silent quanta, at about a
    // rendered quantum's cost each, and the mix waits at 0 meanwhile, so B
    // comes in on its ramp from there with no attack. held mirrors the notes
    // under the player's fingers so a freshly loaded B joins the chord.
    this.polyB = null;
    this.strained = false;
    this.mixB = 0;
    this.mixCur = 0;
    this.mixBuf = null;
    this.viewB = null;
    this.viewBPtr = 0;
    // Retiring B: null, "swap" (wait for A to finish rebuilding, as on Take),
    // or "fade" (fading out; freed once silent). Never freed mid-sound.
    this.bRetire = null;
    this.arpMsg = null;
    this.held = new Map();
    // AUDIO IN (ADR-015): with monitoring on, each quantum of the node's one
    // input is written into the voices' input stream before they render, and
    // a patch that listens is held open (set_open) so it sounds with no key.
    // Off, nothing is written (quiver never repeats a block, so the input is
    // silent) and the open voice is let go. The views into wasm memory follow
    // the output view's rule: re-made whenever memory has grown or the
    // pointer moved, checked every quantum.
    this.monitor = false;
    this.inView = null;
    this.inPtr = 0;
    this.inViewB = null;
    this.inPtrB = 0;
    // CAPTURE's recordings (takes.js): while RECORD is lit, process() copies
    // the second input (the one the CAPTURE listens to) into a buffer main
    // allocated and handed over, and STOP hands it back. That copy is all a
    // recording costs this thread: the engine worker plays it through the
    // CAPTURE's branch and encodes the take (render_take), where compiling a
    // voice and encoding a 4 s take (6 ms, two quanta) would have been a
    // glitch for everything here.
    this.takeRec = null; // {key, buf: interleaved stereo, at: frames copied, cap} (this.rec is ● REC's)
    this.port.onmessage = (e) => {
      try {
        this.handle(e.data);
      } catch (err) {
        this.port.postMessage({ type: "worklet_error", where: e.data && e.data.type, error: String(err && err.stack || err) });
      }
    };
    this.port.onmessageerror = () => {
      this.port.postMessage({ type: "worklet_error", where: "deserialize", error: "message failed to deserialize" });
    };
    this.port.postMessage({ type: "boot" });
  }
  handle(m) {
    switch (m.type) {
      case "init": {
        // Raw bytes, compiled synchronously here: sync compile is permitted
        // off the main thread, and ArrayBuffer transfer is universally
        // supported (a transferred WebAssembly.Module is not — it arrives as
        // a messageerror in some engines).
        initSync({ module: new Uint8Array(m.bytes) });
        this.ready = true;
        if (this.pendingPatch) {
          this.loadPatch(this.pendingPatch);
          this.pendingPatch = null;
        }
        this.port.postMessage({ type: "ready" });
        break;
      }
      case "patch": {
        if (!this.ready) this.pendingPatch = m;
        else this.loadPatch(m);
        break;
      }
      case "on": {
        const vel = m.vel == null ? 1.0 : m.vel;
        this.held.set(m.note, vel);
        if (this.poly) this.poly.note_on(m.note, vel);
        if (this.polyB) this.polyB.note_on(m.note, vel);
        break;
      }
      case "off":
        this.held.delete(m.note);
        if (this.poly) this.poly.note_off(m.note);
        if (this.polyB) this.polyB.note_off(m.note);
        break;
      case "alloff":
        this.held.clear();
        if (this.poly) this.poly.all_off();
        if (this.polyB) this.polyB.all_off();
        break;
      case "bend":
        if (this.poly) this.poly.set_bend(m.semis);
        if (this.polyB) this.polyB.set_bend(m.semis);
        break;
      case "glide":
        this.glideAmt = m.amount;
        if (this.poly) this.poly.set_glide(m.amount);
        if (this.polyB) this.polyB.set_glide(m.amount);
        break;
      case "unison":
        this.uni = m;
        if (this.poly) this.poly.set_unison(m.on, m.detune, m.spread);
        if (this.polyB) this.polyB.set_unison(m.on, m.detune, m.spread);
        break;
      // Tempo sync for step sequencers: A and B share it, and both restart
      // their transport on the same first key.
      case "sync":
        this.syncOn = !!m.on;
        if (this.poly) this.poly.set_sync(this.syncOn);
        if (this.polyB) this.polyB.set_sync(this.syncOn);
        break;
      case "transport":
        if (this.poly) this.poly.restart_transport();
        if (this.polyB) this.polyB.restart_transport();
        break;
      // MIDI clock, once a beat: where the room says the transport is.
      case "transport_beats":
        if (this.poly) this.poly.set_transport_beats(m.beats);
        if (this.polyB) this.polyB.set_transport_beats(m.beats);
        break;
      // ---- the B slot ----
      case "b_patch": {
        if (!this.ready) break;
        try {
          if (this.polyB) {
            if (!this.polyB.set_patch(m.tree)) {
              this.port.postMessage({ type: "b_error", error: "unreadable patch" });
              break;
            }
          } else {
            this.polyB = new LivePoly(m.tree, sampleRate, 4);
            this.inViewB = null;
            if (this.monitor) this.polyB.set_open(true);
            if (this.glideAmt != null) this.polyB.set_glide(this.glideAmt);
            if (this.uni) this.polyB.set_unison(this.uni.on, this.uni.detune, this.uni.spread);
            if (this.arpMsg) this.applyArp(this.polyB, this.arpMsg);
            if (this.syncOn) this.polyB.set_sync(true);
            for (const [n, v] of this.held) this.polyB.note_on(n, v);
            // Replaying the held chord key-synced B to zero; A has been
            // playing for a while. B joins A's grid, or a Blend would cross
            // two step patterns at unrelated positions.
            if (this.syncOn && this.poly) this.polyB.set_transport_beats(this.poly.transport_beats());
          }
          this.bRetire = null;
          if (m.makeup != null) this.polyB.set_makeup(m.makeup);
          this.port.postMessage({ type: "b_ready" });
        } catch (err) {
          this.port.postMessage({ type: "b_error", error: String(err) });
        }
        break;
      }
      // Monitoring: the input reaches the voices, and a patch that listens
      // is held open. Main sends it on only while an input is connected.
      case "monitor": {
        this.monitor = !!m.on;
        for (const p of [this.poly, this.polyB]) {
          if (!p) continue;
          p.set_open(this.monitor);
          if (!this.monitor) p.clear_input();
        }
        break;
      }
      case "take_start": {
        if (!(m.buf instanceof Float32Array) || m.buf.length < 2) {
          this.port.postMessage({ type: "take_error", key: m.key, code: "failed", error: "no buffer" });
          break;
        }
        this.takeRec = { key: m.key, buf: m.buf, at: 0, cap: m.buf.length >> 1 };
        this.port.postMessage({ type: "take_started", key: m.key });
        break;
      }
      case "take_stop": {
        const rec = this.takeRec;
        if (!rec) {
          this.port.postMessage({ type: "take_error", key: m.key, code: "failed", error: "not recording" });
          break;
        }
        this.takeRec = null;
        // The frames copied, and the buffer back (none copied: a STOP before
        // the first quantum, and no take).
        this.port.postMessage({ type: "take_done", key: rec.key, buf: rec.buf, frames: rec.at }, [rec.buf.buffer]);
        break;
      }
      case "touch":
        if (this.poly) this.poly.set_touch(m.sites, m.depth);
        break;
      case "touch_base":
        if (this.poly) this.poly.set_touch_base(m.i, m.v);
        break;
      case "b_mix": this.mixB = Math.min(1, Math.max(0, +m.mix || 0)); break;
      // The audio is struggling (main.js strainChanged): B rests at a mix of 0.
      case "strain": this.strained = !!m.on; break;
      case "b_param": if (this.polyB) this.polyB.set_param(m.addr, m.value); break;
      case "b_clear":
        if (!this.polyB) break;
        if (m.afterSwap) {
          this.bRetire = "swap";
          this.bRetireN = 0;
        }
        else {
          this.bRetire = "fade";
          this.mixB = 0;
        }
        break;
      case "arp":
        this.arpMsg = m;
        for (const p of [this.poly, this.polyB]) if (p) this.applyArp(p, m);
        break;
      case "rec": {
        if (m.on) {
          this.rec = [];
        } else if (this.rec) {
          // Hand the take back as one transferable block.
          let total = 0;
          for (const b of this.rec) total += b.length;
          const all = new Float32Array(total);
          let o = 0;
          for (const b of this.rec) { all.set(b, o); o += b.length; }
          this.rec = null;
          this.port.postMessage({ type: "rec_done", samples: all, sampleRate }, [all.buffer]);
        }
        break;
      }
      // Loudness makeup on its own, without a patch swap. The bench now hands
      // the worklet a new tree before the featurizer has measured its gain, so
      // the makeup that rode with the patch was one edit stale; correcting it
      // is a single atomic write, and paying for it with a second set_patch
      // would undo the whole point of speaking early.
      case "makeup": if (this.poly && m.makeup != null) this.poly.set_makeup(m.makeup); break;
      case "param": {
        // Live knob write: straight into the running voices' atomics — no
        // recompile, state survives, audible next sample. A miss means the
        // address has no live handle (enum/structural) and the caller must
        // fall back to set_patch.
        const ok = this.poly ? this.poly.set_param(m.addr, m.value) : false;
        if (!ok) this.port.postMessage({ type: "param_miss", addr: m.addr });
        break;
      }
      // Interior metering. Off is the default and the cheap path: with no
      // subscriptions the render loop does no metering work at all, so this
      // costs nothing until a surface that draws levels is actually open.
      case "meter": {
        if (!this.poly) break;
        this.meterOn = !!m.on;
        this.poly.set_meter(this.meterOn);
        this.nameTaps();
        break;
      }
    }
  }
  // The order the meter's readings come in, said before the first of them:
  // when the meter is switched, and when a new patch takes the voices' place.
  nameTaps() {
    this.meterView = null;
    this.port.postMessage({
      type: "meter_keys",
      keys: this.meterOn ? JSON.parse(this.poly.meter_keys()) : [],
    });
  }
  // One quantum of the node's input into a voice's input stream, interleaved
  // stereo (the node's input is two channels, a mono device up-mixed to both).
  // No allocation: the view is re-made only when wasm memory has grown or the
  // pointer moved, and that is checked every quantum.
  writeInput(p, inp, n, b) {
    const ptr = p.input_ptr();
    let view = b ? this.inViewB : this.inView;
    const was = b ? this.inPtrB : this.inPtr;
    if (!view || was !== ptr || view.length < n * 2 || view.buffer !== wasm.memory.buffer) {
      view = new Float32Array(wasm.memory.buffer, ptr, p.input_capacity() * 2);
      if (b) { this.inViewB = view; this.inPtrB = ptr; }
      else { this.inView = view; this.inPtr = ptr; }
    }
    const l = inp[0];
    const r = inp[1] || inp[0];
    for (let i = 0; i < n; i++) {
      view[2 * i] = l[i];
      view[2 * i + 1] = r[i];
    }
    p.write_input(n, 2);
  }
  applyArp(p, m) {
    p.set_arp(
      m.on, m.mode, m.div, m.bpm,
      m.gate == null ? 0.5 : m.gate,
      m.octaves == null ? 1 : m.octaves,
      m.swing == null ? 0.0 : m.swing
    );
  }
  loadPatch(m) {
    try {
      if (this.poly) {
        // Swap is asynchronous: fade → silent per-quantum rebuild → fade-in.
        // Completion/error arrives via poll_event in process(). Makeup is
        // set AFTER set_patch so it defers to the incoming patch.
        if (!this.poly.set_patch(m.tree)) {
          this.port.postMessage({ type: "patch_error", error: "unreadable patch" });
        } else if (m.makeup != null) {
          this.poly.set_makeup(m.makeup);
        }
      } else {
        this.poly = new LivePoly(m.tree, sampleRate, 4);
        this.inView = null;
        if (m.makeup != null) this.poly.set_makeup(m.makeup);
        if (this.syncOn) this.poly.set_sync(true);
        if (this.monitor) this.poly.set_open(true);
        this.port.postMessage({ type: "patched" });
      }
    } catch (err) {
      this.port.postMessage({ type: "patch_error", error: String(err) });
    }
  }
  process(inputs, outputs) {
    const out = outputs[0];
    const L = out[0];
    const R = out[1] || out[0];
    // Each instrument's share of what is heard, for its face to read (the
    // second and third outputs, mono, to analysers and nowhere else): A's
    // and B's, after the mix and before the master. Silent unless written.
    const SA = outputs[1] && outputs[1][0];
    const SB = outputs[2] && outputs[2][0];
    if (SA) SA.fill(0);
    if (SB) SB.fill(0);
    // A recording: the second input, copied. No input connected is silence,
    // which still counts as recorded time (the buffer is zeros).
    const rec = this.takeRec;
    if (rec && rec.at < rec.cap) {
      const tin = inputs[1];
      const q = L ? L.length : 128;
      const n = Math.min(q, rec.cap - rec.at);
      if (tin && tin.length > 0 && tin[0].length >= n) {
        const l = tin[0];
        const r = tin[1] || tin[0];
        const b = rec.buf;
        for (let i = 0, j = 2 * rec.at; i < n; i++, j += 2) {
          b[j] = l[i];
          b[j + 1] = r[i];
        }
      }
      rec.at += n;
    }
    if (this.poly && L) {
      const n = L.length;
      // While the audio struggles, B rests while nobody hears it: its mix is
      // 0 and the ramp down to it is over. So a retiring B (fading after
      // PASS or NEXT, or sounding on while A takes its tree) renders until
      // it is silent.
      const bRests = this.strained && !!this.polyB && this.mixB === 0 && this.mixCur < 1e-4;
      // The input first: the voices read it as they render this quantum.
      const inp = inputs[0];
      const hasInput = inp && inp.length > 0 && inp[0].length === n;
      if (this.monitor && hasInput) {
        this.writeInput(this.poly, inp, n, false);
        if (this.polyB && !bRests) this.writeInput(this.polyB, inp, n, true);
      }
      // Zero-allocation render: the synth fills a persistent wasm buffer;
      // we view its memory directly. The cached view is rebuilt only when
      // wasm memory grows (buffer identity changes) or the pointer moves.
      const ptr = this.poly.process_ptr(n);
      // B renders after A. A wasm memory grow during B's call invalidates
      // every view but not A's data, so both views are taken after both calls.
      // A quantum that starts with B resting is one of its wake's (or the
      // rest's own): B is silent through it, so the mix waits at 0 and A is
      // not turned down under nothing.
      const mixTo = this.polyB && this.polyB.resting() ? 0 : this.mixB;
      let ptrB = 0;
      if (bRests) {
        this.polyB.rest(n);
        this.mixCur = 0;
      } else if (this.polyB) {
        ptrB = this.polyB.process_ptr(n);
      }
      if (
        !this.view ||
        this.viewPtr !== ptr ||
        this.view.length !== n * 2 ||
        this.view.buffer !== wasm.memory.buffer
      ) {
        this.view = new Float32Array(wasm.memory.buffer, ptr, n * 2);
        this.viewPtr = ptr;
      }
      let buf = this.view;
      if (this.polyB && !bRests) {
        if (
          !this.viewB ||
          this.viewBPtr !== ptrB ||
          this.viewB.length !== n * 2 ||
          this.viewB.buffer !== wasm.memory.buffer
        ) {
          this.viewB = new Float32Array(wasm.memory.buffer, ptrB, n * 2);
          this.viewBPtr = ptrB;
        }
        const vb = this.viewB;
        if (!this.mixBuf || this.mixBuf.length !== n * 2) this.mixBuf = new Float32Array(n * 2);
        const mb = this.mixBuf;
        // Equal-power, smoothed per sample (~10 ms), so a held B is a gesture
        // and not a click. Each share is written as it is mixed.
        for (let i = 0; i < n; i++) {
          this.mixCur += (mixTo - this.mixCur) * 0.002;
          const th = this.mixCur * 1.5707963267948966;
          const ga = Math.cos(th);
          const gb = Math.sin(th);
          mb[2 * i] = buf[2 * i] * ga + vb[2 * i] * gb;
          mb[2 * i + 1] = buf[2 * i + 1] * ga + vb[2 * i + 1] * gb;
          if (SA) SA[i] = 0.5 * (buf[2 * i] + buf[2 * i + 1]) * ga;
          if (SB) SB[i] = 0.5 * (vb[2 * i] + vb[2 * i + 1]) * gb;
        }
        buf = mb;
      } else if (SA) {
        for (let i = 0; i < n; i++) SA[i] = 0.5 * (buf[2 * i] + buf[2 * i + 1]);
      }
      for (let i = 0; i < n; i++) {
        L[i] = buf[2 * i];
        R[i] = buf[2 * i + 1];
      }
      // Recording copies the interleaved block (allocation only while a
      // take is rolling — never in the steady state).
      if (this.rec) this.rec.push(buf.slice(0, n * 2));
      if (this.polyB) {
        const evB = this.polyB.poll_event();
        if (evB === 2) this.port.postMessage({ type: "b_error", error: this.polyB.last_error() });
      }
      const ev = this.poly.poll_event();
      // A rebuilt (or failed to, or never needed to: ~2 s of quanta without
      // word) — either way B's turn is over.
      if (this.bRetire === "swap" && (ev === 1 || ev === 2 || ++this.bRetireN > 700)) {
        this.bRetire = "fade";
        this.mixB = 0;
      }
      // Faded out: now it can go. Freed between quanta, never under a sample.
      if (this.bRetire === "fade" && this.polyB && this.mixCur < 1e-4) {
        this.polyB.free();
        this.polyB = null;
        this.viewB = null;
        this.bRetire = null;
        this.mixCur = 0;
      }
      if (ev === 1) {
        // The new patch's taps are its own: under the old names, a module
        // wrapped or cut under a held note would read as its neighbor.
        if (this.meterOn) this.nameTaps();
        this.port.postMessage({ type: "patched" });
      } else if (ev === 2)
        this.port.postMessage({ type: "patch_error", error: this.poly.last_error() });
      // Levels out, at ~23 Hz rather than every quantum. The animation is
      // redrawn on a frame timer anyway, so posting 344 times a second would
      // buy nothing and cost a structured clone each time. Same cached-view
      // discipline as the render buffer above: rebuilt only when wasm memory
      // grows or the pointer moves.
      if (this.meterOn && ++this.meterTick >= 8) {
        this.meterTick = 0;
        const len = this.poly.meter_len();
        if (len > 0) {
          const mptr = this.poly.meter_ptr();
          if (
            !this.meterView ||
            this.meterPtr !== mptr ||
            this.meterView.length !== len ||
            this.meterView.buffer !== wasm.memory.buffer
          ) {
            this.meterView = new Float32Array(wasm.memory.buffer, mptr, len);
            this.meterPtr = mptr;
          }
          this.port.postMessage({ type: "meter", db: Array.from(this.meterView) });
        }
      }
    }
    return true;
  }
}
registerProcessor("auracle-voice", EvoVoiceProcessor);

// A film's sound: whatever reaches the master bus, voices and auditions
// alike, captured from the next quantum after "on" until "off", then handed
// back in one block. The ?film capture hook creates one on the master bus,
// and AUDIO IN one on an input, for the clip (audio-in.js).
class TapProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.blocks = null;
    // A one-shot tap (AUDIO IN's clip, processorOptions.once) ends its
    // processor once its take is handed back or dropped, so a finished or
    // cancelled capture leaves nothing running. The ?film hook's tap is
    // turned on and off again, so it lives on.
    this.once = !!(options && options.processorOptions && options.processorOptions.once);
    this.done = false;
    // The most channels the input carried while rolling: a mono microphone
    // is one, whatever its track's settings say (Safari says nothing).
    this.channels = 0;
    this.port.onmessage = (e) => {
      if (e.data.type === "on") {
        this.blocks = [];
        this.channels = 0;
      } else if (e.data.type === "drop") {
        this.blocks = null;
        if (this.once) this.done = true;
      } else if (e.data.type === "off" && this.blocks) {
        let total = 0;
        for (const b of this.blocks) total += b.length;
        const all = new Float32Array(total);
        let o = 0;
        for (const b of this.blocks) { all.set(b, o); o += b.length; }
        this.blocks = null;
        if (this.once) this.done = true;
        this.port.postMessage({ type: "tap_done", samples: all, sampleRate, channels: this.channels }, [all.buffer]);
      }
    };
  }
  process(inputs) {
    if (this.done) return false;
    if (this.blocks) {
      // Interleaved stereo; a quantum with nothing connected is silence,
      // so the take keeps wall time.
      const inp = inputs[0] || [];
      if (inp.length > this.channels) this.channels = inp.length;
      const l = inp[0];
      const r = inp[1] || l;
      const n = l ? l.length : 128;
      const b = new Float32Array(n * 2);
      if (l) for (let i = 0; i < n; i++) { b[2 * i] = l[i]; b[2 * i + 1] = r[i]; }
      this.blocks.push(b);
    }
    return true;
  }
}
registerProcessor("auracle-tap", TapProcessor);
`;

// A file of the engine's, whole. Lost, on the way or part way through, the
// error is marked `lost`, so main can tell it from a browser that has no
// worklet (main.js `needed`).
async function engineFile(name, build, read) {
  try {
    const r = await fetch(`./pkg/${name}?v=${build}`);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r[read]();
  } catch (cause) {
    throw Object.assign(new Error(`${name} did not load: ${cause.message}`), { lost: true });
  }
}

/** The live voices, once they can play. `engineBytes` is a promise of the
 *  engine's binary as the page has it on its way (index.html). Asked for here
 *  as well, it was a second download in WebKit, and where the browser keeps
 *  no files the keys were silent until that had come. */
export async function initLiveAudio(audioCtx, build, dest, engineBytes) {
  const glue = await engineFile("auracle_wasm.js", build, "text");
  const inlined = glue
    .replace(/^export class /gm, "class ")
    .replace(/^export (function|const|let) /gm, "$1 ")
    .replace(/^export \{[^}]*\};?\s*$/gm, "");
  const src = `${POLYFILL}\n${inlined}\n${PROCESSOR}`;
  const blobUrl = URL.createObjectURL(new Blob([src], { type: "application/javascript" }));
  await audioCtx.audioWorklet.addModule(blobUrl);
  URL.revokeObjectURL(blobUrl);

  // Lost on its way to the page, or never asked for there: asked for here.
  const bytes = (await Promise.resolve(engineBytes).catch(() => null)) || await engineFile("auracle_wasm_bg.wasm", build, "arrayBuffer");

  // Two inputs, two channels each, a mono device up-mixed to both: the live
  // input the voices read (AUDIO IN's), and the one a recording reads (the
  // input its CAPTURE listens to, which need not be the voices'). audio-in.js
  // connects both. Nothing connected is a quantum with no channels, and the
  // worklet writes nothing then.
  // Three outputs: what is heard (stereo, to the master), and A's and B's
  // shares of it (mono), each to an analyser of its own, so a face can read
  // its own sound where the mix cannot be told apart (live-face.js).
  const node = new AudioWorkletNode(audioCtx, "auracle-voice", {
    numberOfInputs: 2,
    numberOfOutputs: 3,
    outputChannelCount: [2, 1, 1],
    channelCount: 2,
    channelCountMode: "explicit",
    channelInterpretation: "speakers",
  });
  const gain = audioCtx.createGain();
  gain.gain.value = 0.8;
  // Tapped pre-master so the on-screen trace shows what the *instrument* is
  // doing, not what the volume slider is doing.
  const analyser = audioCtx.createAnalyser();
  analyser.fftSize = 2048;
  analyser.smoothingTimeConstant = 0.6;
  node.connect(analyser);
  node.connect(gain).connect(dest || audioCtx.destination);
  // …and a second tap after the master gain. Which of the two the scope draws
  // is a real choice — "what the instrument is doing" and "what is coming out
  // of the speakers" differ by everything the volume control does — and it
  // used to be made silently, in this file, for everyone. An analyser is a
  // pass-through with nothing connected downstream, so this costs one FFT
  // only while something is actually reading it.
  const analyserPost = audioCtx.createAnalyser();
  analyserPost.fftSize = 2048;
  analyserPost.smoothingTimeConstant = 0.6;
  gain.connect(analyserPost);
  // A's share and B's, each through a gain that follows the voices' own (a
  // muted instrument is heard by nobody, so its face hears nothing either),
  // to an analyser read by the faces (main.js `liveFaces`). Before the
  // master: main adds the master's gain to what they read.
  const share = (i) => {
    const g = audioCtx.createGain();
    g.gain.value = gain.gain.value;
    const a = audioCtx.createAnalyser();
    a.fftSize = 2048;
    node.connect(g, i).connect(a);
    return { g, a };
  };
  const shareA = share(1);
  const shareB = share(2);
  node.port.postMessage({ type: "init", bytes }, [bytes]);

  return {
    node,
    analyser,
    analyserPost,
    // What A and B each sound like now, as shares of what is heard.
    shareA: shareA.a,
    shareB: shareB.a,
    onMessage(fn) {
      node.port.onmessage = (e) => fn(e.data);
    },
    setPatch(tree, makeup) {
      node.port.postMessage({ type: "patch", tree, makeup });
    },
    setMakeup(makeup) {
      node.port.postMessage({ type: "makeup", makeup });
    },
    noteOn(note, vel) {
      node.port.postMessage({ type: "on", note, vel });
    },
    noteOff(note) {
      node.port.postMessage({ type: "off", note });
    },
    param(addr, value) {
      node.port.postMessage({ type: "param", addr, value });
    },
    allOff() {
      node.port.postMessage({ type: "alloff" });
    },
    bend(semis) {
      node.port.postMessage({ type: "bend", semis });
    },
    glide(amount) {
      node.port.postMessage({ type: "glide", amount });
    },
    unison(on, detune, spread) {
      node.port.postMessage({ type: "unison", on, detune, spread });
    },
    sync(on) {
      node.port.postMessage({ type: "sync", on });
    },
    transportStart() {
      node.port.postMessage({ type: "transport" });
    },
    transportBeats(beats) {
      node.port.postMessage({ type: "transport_beats", beats });
    },
    arp(on, mode, div, bpm, gate, octaves, swing) {
      node.port.postMessage({ type: "arp", on, mode, div, bpm, gate, octaves, swing });
    },
    rec(on) {
      node.port.postMessage({ type: "rec", on });
    },
    // Velocity -> timbre (PERFORM's touch row): which knobs a note's velocity
    // offsets on its own voice, and their current values as they move.
    touch(sites, depth) {
      node.port.postMessage({ type: "touch", sites: JSON.stringify(sites), depth });
    },
    touchBase(i, v) {
      node.port.postMessage({ type: "touch_base", i, v });
    },
    // The audio is struggling (main.js strainChanged): only then does B rest
    // at a mix of 0.
    strain(on) {
      node.port.postMessage({ type: "strain", on: !!on });
    },
    // The B slot (PERFORM's offers): load, crossfade, tweak, clear.
    bPatch(tree, makeup) {
      node.port.postMessage({ type: "b_patch", tree, makeup });
    },
    bMix(mix) {
      node.port.postMessage({ type: "b_mix", mix });
    },
    bParam(addr, value) {
      node.port.postMessage({ type: "b_param", addr, value });
    },
    // Retire B: a short fade, or with afterSwap, wait for A to finish
    // rebuilding first (Take hands B's tree to A).
    bClear(opts) {
      node.port.postMessage({ type: "b_clear", afterSwap: !!(opts && opts.afterSwap) });
    },
    // Interior level metering for the rack's flow animation. Replies with
    // `meter_keys` (the module keys the values are indexed by), again for each
    // new patch, and then `meter` messages carrying RMS dB per tap.
    meter(on) {
      node.port.postMessage({ type: "meter", on });
    },
    // AUDIO IN's monitoring: the node's input reaches the voices, and a patch
    // that listens is held open so it sounds with no key down.
    monitor(on) {
      node.port.postMessage({ type: "monitor", on: !!on });
    },
    // CAPTURE: record into the capture at `key` of `tree` (JSON), on an
    // instrument of its own; stop replies `take_done` with the recording.
    /** Copy the recorder's input into `buf` (interleaved stereo, transferred:
     *  it comes back with `take_done`) until `takeStop`. */
    takeStart(key, buf) {
      node.port.postMessage({ type: "take_start", key, buf }, [buf.buffer]);
    },
    takeStop(key) {
      node.port.postMessage({ type: "take_stop", key });
    },
    setVolume(v) {
      // A step assignment zippers audibly while notes sound; a 10ms time
      // constant is inaudible as a lag and silent as an artifact.
      for (const g of [gain, shareA.g, shareB.g]) g.gain.setTargetAtTime(v, audioCtx.currentTime, 0.01);
    },
  };
}
