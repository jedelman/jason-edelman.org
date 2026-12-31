// The player for the band. It keeps one clock, and everything else in the game runs on that clock.
import { PIECES, bar } from './chart.js';
const SOUNDS = { parry: [0, .95], block: [1, .9], strike: [2, .95], hit: [3, .95], memory: [4, 1.95], shout: [6, 2.9], growl: [9, .95], sparkle: [10, 2.9] };
export class Band {
  constructor(ac) {
    this.ac = ac; this.buf = {}; this.low = new BiquadFilterNode(ac, { type: 'lowpass', frequency: 20000, Q: .4 }); this.music = new GainNode(ac, { gain: .8 }); this.fx = new GainNode(ac, { gain: .75 }); this.out = new DynamicsCompressorNode(ac, { threshold: -6, ratio: 8, attack: .003, release: .12, knee: 4 });
    this.music.connect(this.low).connect(this.out); this.fx.connect(this.out).connect(ac.destination); const n = ac.sampleRate * 4, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); let s = 0; for (let i = 0; i < n; i++) { s += (Math.random() * 2 - 1 - s) * .06; d[i] = s * 2.4 * Math.min(1, i / 9000, (n - i) / 9000); } const w = new AudioBufferSourceNode(ac, { buffer: b, loop: true }), f = this.gust = new BiquadFilterNode(ac, { type: 'bandpass', frequency: 420, Q: .7 }); this.air = new GainNode(ac, { gain: 0 }); w.connect(f).connect(this.air).connect(this.out); w.start(); this.breath = 1;
  }
  load(name) { return this.buf[name] ??= fetch(`music/${name}.mp3`).then((r) => { if (!r.ok) throw new Error(`music/${name}.mp3 answered ${r.status}`); return r.arrayBuffer(); }).then((a) => this.ac.decodeAudioData(a)); }
  async play(name, { at = .12, from = 0, fade = 0 } = {}) { const buffer = await this.load(name), ac = this.ac; this.stop(fade); const src = new AudioBufferSourceNode(ac, { buffer }), g = new GainNode(ac, { gain: 1 }), P = PIECES[name]; if (P.loop) { src.loop = true; src.loopStart = P.loop * bar(name); src.loopEnd = P.bars * bar(name); } src.connect(g).connect(this.music); const t0 = ac.currentTime + at; src.start(t0, from); this.now = { name, src, g, t0: t0 - from }; return this.now; }
  stop(fade = .08) { const n = this.now; if (!n) return; this.now = null; const t = this.ac.currentTime; n.g.gain.setTargetAtTime(0, t, Math.max(.01, fade / 3)); n.src.stop(t + fade * 2 + .1); }
  get q() { return this.now ? this.ac.currentTime - this.now.t0 - (this.ac.outputLatency || 0) : 0; } // seconds into the song, as you hear it
  wind(k, slow = 1.2) { this.air.gain.setTargetAtTime(k, this.ac.currentTime, slow / 3); }
  hurt(b) { if (Math.abs(b - this.breath) < .01) return; this.breath = b; this.low.frequency.setTargetAtTime(320 * (20000 / 320) ** Math.max(0, Math.min(1, b)), this.ac.currentTime, .05); } // out of breath: the music goes under water
  duck(to = .5, secs = .5) { const g = this.music.gain, t = this.ac.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(.8 * to, t, .012); g.setTargetAtTime(.8, t + secs, .18); } // the band steps back so one sound can be heard
  async hit(name, { gain = 1, rate = 1, pan = 0 } = {}) { const b = await this.load('sfx'), [at, len] = SOUNDS[name === 'boom' ? 'hit' : name], s = new AudioBufferSourceNode(this.ac, { buffer: b, playbackRate: name === 'boom' ? .5 : rate }), g = new GainNode(this.ac, { gain: name === 'boom' ? 1.3 : gain }); s.connect(g).connect(new StereoPannerNode(this.ac, { pan })).connect(this.fx); s.start(0, at, len); }
}
