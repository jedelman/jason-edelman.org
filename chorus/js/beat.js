// Time and sound. The clock says where the beat is; the ear says how hard it's hitting. Neither needs the other, and neither needs a screen.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), wrap = (x) => x - Math.round(x);

// A beat you can ask about at any moment, past or future. MIDI clock beats tapping, and a tap beats the ear until the ear agrees with it.
// by: free (nothing yet), tap, ear, midi, held (MIDI clock went away, so it carries on at the same tempo)
export class Clock {
  constructor(bpm = 128, t = 0) { this.bpm = bpm; this.t0 = t; this.b0 = 0; this.by = 'free'; this.taps = []; this.ticks = []; this.owe = 0; this.lt = t; this.lead = 0; this.agree = this.doubt = this.count = this.off = this.bias = 0; this.sure = false; this.halt = this.jump = null; }
  raw(t) { return this.b0 + (t - this.t0) * this.bpm / 60; }
  beat(t) { return this.raw(t + this.lead); }               // lead: seconds early, to make up for a slow projector
  time(b) { return this.t0 - this.lead + (b - this.b0) * 60 / this.bpm; }
  tempo(bpm, t) { this.b0 = this.raw(t); this.t0 = t; this.bpm = clamp(bpm, 50, 220); }
  nudge(beats) { this.owe += beats; }                       // paid off smoothly, so nobody lurches
  run(t) { const dt = clamp(t - this.lt, 0, .1); this.lt = t; const pay = clamp(this.owe, -.35 * dt * this.bpm / 60, .35 * dt * this.bpm / 60); this.b0 += pay; this.owe -= pay; if (this.by === 'midi' && t - this.last > .6) this.adrift(); }
  listen() { if (this.by === 'midi') return; this.by = 'free'; this.agree = this.doubt = 0; this.taps.length = 0; } // forget the tap: the ear may have it
  tap(t) { // four taps to be sure of the tempo, one to put the beat where you want it
    if (this.by === 'midi') { this.shift(-wrap(this.raw(t))); this.sure = true; return; } this.agree = 0;
    if (this.taps.length && t - this.taps.at(-1) > 2) this.taps.length = 0; this.taps.push(t); if (this.taps.length > 12) this.taps.shift(); const n = this.taps.length; this.by = 'tap'; this.owe = 0;
    if (n >= 3) { let sx = 0, sy = 0, sxx = 0, sxy = 0; this.taps.forEach((y, x) => { sx += x; sy += y; sxx += x * x; sxy += x * y; }); const m = (n * sxy - sx * sy) / (n * sxx - sx * sx); this.tempo(60 / m, t); const fit = (sy - m * sx) / n + m * (n - 1); this.b0 = Math.round(this.b0); this.t0 = fit; } else { this.tempo(this.bpm, t); this.b0 = Math.round(this.b0); }
  }
  hear(bpm, phase, t) { // from the ear: phase is how far past a beat we are at t, 0..1
    const off = wrap(phase - this.raw(t)), far = Math.abs(bpm - this.bpm) > 4;
    if (this.by === 'midi') { if (!this.sure && Math.abs(bpm - this.bpm) < 2 && Math.abs(off) > .1) this.shift(off); return; } // MIDI knows how fast; if we came in halfway, only the ear knows where
    if (this.by === 'tap') { this.agree = Math.abs(bpm - this.bpm) < 2.5 && Math.abs(off) < .15 ? this.agree + 1 : 0; if (this.agree < 4) return; }
    if (this.by === 'ear' && far && ++this.doubt < 4) return; this.doubt = 0; // a new tempo has to say so for two seconds
    const fresh = this.by === 'free' || far; this.by = 'ear'; this.agree = 0; this.tempo(fresh ? bpm : this.bpm + (bpm - this.bpm) * .3, t); this.owe = fresh && Math.abs(off) > .08 ? (this.b0 += off, 0) : off;
  }
  // MIDI beat clock: 24 ticks to the beat. beat = count / 24 + off + bias; `sure` once somebody has said where the beat is (Start, a song position, or a tap)
  shift(x) { x = Math.round(x * 24) / 24; this.off += x; this.b0 += x; }
  adrift() { this.by = 'held'; this.ticks.length = 0; if (this.halt == null) this.sure = false; }
  midi(status, t, pos) {
    if (status === 0xfa) { this.start = true; this.ticks.length = 0; return; }
    if (status === 0xfc) { this.halt = { count: this.count, sure: this.sure }; this.jump = null; return; } if (status === 0xf2) { this.jump = pos; return; }
    if (status === 0xfb) { if (this.jump != null) { this.count = this.jump - 1; this.off = 0; this.sure = true; } else if (this.halt) { this.count = this.halt.count; this.sure = this.halt.sure; } this.halt = this.jump = null; this.ticks.length = 0; this.join = true; return; }
    if (status !== 0xf8) return; if (this.by === 'midi' && t - this.last > Math.max(.15, 12.5 / this.bpm)) this.adrift(); // ticks went missing, so the count is no longer the song's
    this.ticks.push(t); if (this.ticks.length > 49) this.ticks.shift(); const n = this.ticks.length; this.last = t;
    if (this.start) { this.start = false; this.halt = this.jump = null; this.count = this.off = this.owe = 0; this.sure = this.join = true; this.b0 = Math.ceil(this.raw(t) / 16) * 16; this.t0 = t; } else this.count++; if (n < 13) return; // the song's first beat is the first of a sixteen
    let sx = 0, sy = 0, sxx = 0, sxy = 0; this.ticks.forEach((y, x) => { sx += x; sy += y; sxx += x * x; sxy += x * y; }); const m = (n * sxy - sx * sy) / (n * sxx - sx * sx), here = (sy - m * sx) / n + m * (n - 1);
    if (this.by !== 'midi' || this.join) { const was = this.raw(t) - this.count / 24; if (!this.sure) this.off = Math.round(wrap(was) * 24) / 24; this.bias = Math.round(was - this.off); this.by = 'midi'; this.join = false; this.owe = 0; }
    this.bpm = clamp(60 / (m * 24), 50, 220); this.t0 = here; this.b0 = this.count / 24 + this.off + this.bias;
  }
}

// The ear. Give it a spectrum (loudness per bin, 0..1-ish, linear) whenever you have one.
const BANDS = { low: [32, 130], mid: [250, 2200], high: [5000, 13000] };
export class Ear {
  constructor() { this.env = { low: 0, mid: 0, high: 0 }; this.top = { low: 1e-4, mid: 1e-4, high: 1e-4 }; this.prev = { low: 0, mid: 0, high: 0 }; this.kick = 0; this.hat = 0; this.lastKick = -9; this.kicks = []; this.loud = 0; this.rate = 100; this.n = 1000; this.on = new Float32Array(this.n); this.head = 0; this.t = null; this.est = null; this.tried = 0; this.tension = 0; this.dropped = -99; this.gap = 0; this.flux = .1; this.body = 0; this.big = .2; }
  feed(t, spec, hz) {
    const dt = this.t == null ? 1 / 60 : clamp(t - this.t, 1e-3, .25), e = {}; let on = 0; const since = this.t; this.t = t;
    for (const k in BANDS) { const a = Math.max(1, Math.floor(BANDS[k][0] / hz)), b = Math.max(a + 1, Math.ceil(BANDS[k][1] / hz)); let s = 0; for (let i = a; i < b && i < spec.length; i++) s += spec[i] * spec[i]; e[k] = Math.sqrt(s); this.top[k] = Math.max(e[k], this.top[k] * Math.exp(-dt / 14), 1e-4); const x = e[k] / this.top[k], d = Math.max(0, x - this.prev[k]); on += d * (k === 'low' ? 1 : k === 'mid' ? .35 : .15); this[k + 'D'] = d; this.prev[k] = x; this.env[k] += (x - this.env[k]) * (1 - Math.exp(-dt / (x > this.env[k] ? .008 : .16))); }
    const heard = this.top.low > 3e-3 || this.top.mid > 3e-3; this.quiet = !heard; if (!heard) for (const k in this.env) this.env[k] = 0;
    // a kick is the low end arriving all at once
    this.flux += (this.lowD - this.flux) * (1 - Math.exp(-dt / 1.5)); this.big = Math.max(this.lowD, .2, this.big * Math.exp(-dt / 6)); this.kick *= Math.exp(-dt / .13); this.hat *= Math.exp(-dt / .07); const q = this.est, off = q && q.sure > .3 && t - q.t < 6 ? Math.abs(wrap(q.phase + (t - q.t) * q.bpm / 60)) : 0, need = off > .16 ? .8 : .3; // once it knows the beat, a bass note between beats has to be as big as a kick to pass for one
    let hit = false; if (heard && this.lowD > .16 && this.lowD > this.flux * 2.4 && this.lowD > this.big * need && this.prev.low > .42 && t - this.lastKick > .2) { this.kick = 1; hit = true; this.kicks.push(t); if (this.kicks.length > 24) this.kicks.shift(); this.lastKick = t; } if (heard && this.highD > .22) this.hat = Math.max(this.hat, .5 + this.highD * .5);
    // the break: the kick was there, and now it isn't. The drop is when it comes back
    const per = this.est ? 60 / this.est.bpm : .47, away = t - this.lastKick; const was = this.tension; if (heard && this.kicks.length > 7 && away > per * 3.2) this.tension = Math.min(1, this.tension + dt / (per * 14)); this.drop = false; if (hit) { if (was > .12 && t - this.dropped > 6) { this.drop = true; this.dropped = t; } this.tension = 0; } if (!heard) { this.tension = 0; this.kicks.length = 0; }
    this.body += ((heard ? this.env.low * .5 + this.env.mid * .35 + this.env.high * .15 : 0) - this.body) * (1 - Math.exp(-dt / .6));
    // remember the onsets on an even grid, for finding the tempo
    if (since != null) { const a = Math.floor(since * this.rate), b = Math.floor(t * this.rate); for (let i = a + 1; i <= b; i++) { this.on[i % this.n] = heard ? on : 0; this.head = i; } } return hit;
  }
  fits(bpm) { const k = this.kicks.slice(-9), d = k.slice(1).map((x, i) => (x - k[i]) * bpm / 30).filter((x) => x < 10); return d.length < 3 ? .55 : d.filter((x) => Math.abs(x - Math.round(x)) < .28).length / d.length; } // how many of the last kicks fall on its half beats
  tempo(t) { // call often; it only does the sum twice a second
    if (t - this.tried < .5 || this.quiet) return null; this.tried = t; if (this.kicks.length > 7 && t - this.lastKick > 60 / (this.est?.bpm || 128) * 2.6) return null; // in a breakdown there's nothing to count, so keep the tempo we had
    const n = this.n, H = this.head, x = new Float32Array(n); let m = 0; for (let i = 0; i < n; i++) m += x[i] = this.on[(H - n + 1 + i + n * 4) % n]; m /= n; let v = 0; const s = new Float32Array(n); for (let i = 0; i < n; i++) { s[i] = ((x[i - 1] || 0) * .5 + x[i] + (x[i + 1] || 0) * .5) / 2 - m; v += s[i] * s[i]; } if (v < 1e-3) return null;
    const ac = (l) => { const k = Math.floor(l), f = l - k; let a = 0, b = 0; for (let i = k + 1; i < n; i++) { a += s[i] * s[i - k]; b += s[i] * s[i - k - 1]; } return (a * (1 - f) + b * f) / v * n / (n - l); };
    let best = -1, bpm = 0; const score = (q) => { const l = 60 / q * this.rate; return (ac(l) + .8 * ac(l * 2) + .6 * ac(l * 4)) * Math.exp(-.5 * (Math.log2(q / 132) / .55) ** 2); }; for (let q = 84; q < 184; q += 1) { const c = score(q); if (c > best) { best = c; bpm = q; } } const fine = (q) => { const l = 60 / q * this.rate; return ac(l * 4) + ac(l * 8); }; let fb = -9, fq = bpm; for (let q = bpm - 1.5; q <= bpm + 1.5; q += .1) { const c = fine(q); if (c > fb) { fb = c; fq = q; } } bpm = fq;
    const l = 60 / bpm * this.rate; let pb = -9, ph = 0; for (let p = 0; p < l; p += .5) { let a = 0; for (let k = 0; k < 14; k++) { const i = n - 1 - p - k * l; if (i < 1) break; const j = Math.floor(i), f = i - j; a += (s[j] * (1 - f) + (s[j + 1] || 0) * f) * .93 ** k; } if (a > pb) { pb = a; ph = p; } } const sure = clamp(best / 1.6, 0, 1), last = this.est; this.est = { bpm, phase: (ph / l + (t - H / this.rate) * bpm / 60) % 1, sure, t }; if (!(sure > .3 && last && Math.abs(last.bpm - bpm) < 2)) return null;
    if (this.good && Math.abs(this.good - bpm) > 4 && this.fits(bpm) < .5 && this.fits(this.good) >= .6) return null; this.good = bpm; return this.est; // an arpeggio can sound like another tempo. The kicks settle it
  }
}

// Light on a wall at three flashes a second can hurt somebody, so whatever the music does, this is as fast as the light may jump.
export class Gate { constructor(perSecond = 3, small = .1) { this.max = perSecond; this.small = small; this.rises = []; this.v = 0; } pass(t, want) { while (this.rises.length && t - this.rises[0] >= 1) this.rises.shift(); if (want > this.v + this.small && !this.up) { if (this.rises.length >= this.max) { this.v = Math.min(this.v, want); return this.v; } this.rises.push(t); this.up = true; } if (want <= this.v) this.up = false; else if (!this.up) { return this.v; } this.v = want; return want; } }

// --- the parts that need a browser
export class Sound {
  constructor() { this.ac = null; this.ear = new Ear(); this.kind = null; }
  async wake() { this.ac ||= new AudioContext({ latencyHint: 'interactive' }); if (this.ac.state !== 'running') await this.ac.resume(); if (!this.an) { this.an = new AnalyserNode(this.ac, { fftSize: 2048, smoothingTimeConstant: 0 }); this.db = new Float32Array(1024); this.spec = new Float32Array(1024); } return this.ac; }
  drop() { this.node?.disconnect(); this.stream?.getTracks().forEach((t) => t.stop()); this.el?.pause(); if (this.el) URL.revokeObjectURL(this.el.src); clearInterval(this.seq); this.node = this.stream = this.el = this.out = null; this.kind = null; this.ear = new Ear(); }
  async line(id) { await this.wake(); const s = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: id ? { exact: id } : undefined, echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 2 } }); this.drop(); this.take(s, 'line'); }
  async system() { await this.wake(); const s = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, suppressLocalAudioPlayback: false }, systemAudio: 'include' }); if (!s.getAudioTracks().length) { s.getTracks().forEach((t) => t.stop()); throw new Error('That share came without sound. Pick the whole screen or a tab, and tick the box that shares its audio.'); } this.drop(); this.take(s, 'system'); }
  take(s, kind) { this.stream = s; this.node = this.ac.createMediaStreamSource(new MediaStream(s.getAudioTracks())); this.node.connect(this.an); this.kind = kind; s.getAudioTracks()[0].onended = () => { if (this.stream === s) { const was = this.kind; this.drop(); this.lost?.(was); } }; }
  async file(f) { await this.wake(); this.drop(); const el = this.el = new Audio(URL.createObjectURL(f)); el.loop = true; this.node = this.ac.createMediaElementSource(el); this.node.connect(this.an); this.node.connect(this.ac.destination); await el.play(); this.kind = 'file'; }
  // A plain machine beat, so there is something to hit to before you plug anything in: 28 beats, a 4-beat hole, and back
  async test(bpm = 128) {
    await this.wake(); this.drop(); const ac = this.ac, out = this.node = new GainNode(ac, { gain: .5 }), sh = new WaveShaperNode(ac, { curve: Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 2.6)) }), nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1; sh.connect(out); out.connect(this.an); out.connect(ac.destination); this.kind = 'test';
    const env = (t, a, d, to) => { const g = new GainNode(ac, { gain: 0 }); g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(1e-4, t + d); g.connect(to); return g; }, noise = (t, a, d, f, q, ty = 'bandpass') => { const s = new AudioBufferSourceNode(ac, { buffer: nb, loop: true }), b = new BiquadFilterNode(ac, { type: ty, frequency: f, Q: q }); s.connect(b).connect(env(t, a, d, out)); s.start(t, Math.random()); s.stop(t + d); }, osc = (t, ty, f0, f1, a, d, to) => { const o = new OscillatorNode(ac, { type: ty, frequency: f0 }); o.frequency.exponentialRampToValueAtTime(f1, t + d * .35); o.connect(env(t, a, d, to)); o.start(t); o.stop(t + d); };
    let k = 0, next = ac.currentTime + .1; const s16 = 60 / bpm / 4, line = [55, 0, 55, 65.4, 0, 55, 0, 51.9, 55, 0, 82.4, 0, 55, 0, 65.4, 58.3]; const step = () => { while (next < ac.currentTime + .25) { const b = Math.floor(k / 4) % 32, s = k % 16, hole = b >= 28; if (!hole && k % 4 === 0) { osc(next, 'sine', 170, 44, .95, .26, sh); noise(next, .3, .02, 2600, .7); } if (k % 4 === 2) noise(next, hole ? .06 : .2, .05, 9000, .8, 'highpass'); if (!hole && (s === 4 || s === 12)) { noise(next, .5, .14, 1500, 1.4); osc(next, 'square', 311, 207, .10, .2, sh); } if (line[s] && !hole) osc(next, 'sawtooth', line[s], line[s] * .98, .16, s16 * 1.4, sh); if (hole) noise(next, .02 + ((k / 4) % 4) * .03, s16 * 1.2, 500 + ((k / 4) % 4) * 1400, 3); if (s === 7 && b % 8 > 5) osc(next, 'square', 1245, 830, .07, .12, sh); next += s16; k++; } }; step(); this.seq = setInterval(step, 60); return ac;
  }
  poll(t) { if (!this.kind || !this.an) return false; this.an.getFloatFrequencyData(this.db); for (let i = 0; i < 1024; i++) this.spec[i] = this.db[i] > -110 ? 10 ** (this.db[i] / 20) : 0; return this.ear.feed(t, this.spec, this.ac.sampleRate / 2048); }
}
