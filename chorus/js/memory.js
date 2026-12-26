// What the chorus remembers of you. Every stance goes in with its time; each dancer reads from its own place in the past.
import { SIZE, mix, mirror } from './body.js';
export class Memory {
  constructor(seconds = 40, rate = 60) { this.n = Math.ceil(seconds * rate); this.d = new Float32Array(this.n * SIZE); this.t = new Float64Array(this.n).fill(-1e9); this.i = 0; this.count = 0; }
  put(t, s) { if (this.count && t <= this.t[(this.i + this.n - 1) % this.n]) return; this.t[this.i] = t; this.d.set(s, this.i * SIZE); this.i = (this.i + 1) % this.n; this.count = Math.min(this.n, this.count + 1); }
  get newest() { return this.count ? this.t[(this.i + this.n - 1) % this.n] : -1e9; }
  get oldest() { return this.count ? this.t[(this.i + this.n - this.count) % this.n] : 1e9; }
  at(t, out = new Float32Array(SIZE)) {
    if (!this.count) return null; const k = (j) => (this.i + this.n - this.count + j) % this.n; let a = 0, b = this.count - 1; if (t <= this.t[k(0)]) b = 0; else if (t >= this.t[k(b)]) a = b; else while (b - a > 1) { const m = (a + b) >> 1; if (this.t[k(m)] <= t) a = m; else b = m; }
    const p = k(a) * SIZE, q = k(b) * SIZE, u = b > a ? (t - this.t[k(a)]) / (this.t[k(b)] - this.t[k(a)]) : 0; for (let i = 0; i < SIZE; i++) out[i] = this.d[p + i] + (this.d[q + i] - this.d[p + i]) * u; return out;
  }
}
// A loop: the last `beats` of you, played for as long as you like while you go back to the decks. The seam is blended.
export class Loop {
  constructor(mem, beat, beats, clock) { this.beats = beats; const step = 1 / 32; this.n = Math.round(beats / step); this.f = []; const b1 = Math.floor(beat + 1e-6), b0 = b1 - beats; this.b0 = b0; for (let i = 0; i < this.n; i++) this.f.push(mem.at(clock.time(b0 + i * step))); const seam = Math.min(16, this.n >> 2); for (let i = 0; i < seam; i++) { const j = this.n - seam + i, u = (i + 1) / (seam + 1), before = mem.at(clock.time(b0 - (seam - i) * step)); this.f[j] = mix(this.f[j], before, u * u * (3 - 2 * u)); } }
  at(beat) { const x = (((beat - this.b0) % this.beats) + this.beats) % this.beats / this.beats * this.n, i = Math.floor(x) % this.n; return mix(this.f[i], this.f[(i + 1) % this.n], x - Math.floor(x)); }
}
// Hold: stone doesn't flow, it arrives. The body snaps to where you were at each step of the beat, and waits.
export const holdBeat = (beat, step, snap = .38) => { if (!step) return beat; const k = Math.floor(beat / step), u = (beat / step - k) / snap; const e = u >= 1 ? 1 : 1 - (1 - u) ** 3; return (k - 1 + e) * step; };
export function recall({ mem, loop, clock, beat, now, lag = 0, hold = 0, flip = false }) {
  const b = holdBeat(beat - lag, hold); let s; if (loop) s = loop.at(b); else if (!lag && !hold) s = mem.at(now); else s = mem.at(clock.time(b)); if (!s) return null; return flip ? mirror(s) : s;
}
