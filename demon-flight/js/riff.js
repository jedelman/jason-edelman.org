// The riff, made in code. 72 beats a minute, four beats a bar; the body lands on beat one, the blast beats belong to the sky.
export const BPM = 72, BEAT = 60 / BPM, BAR = BEAT * 4;
const S = BEAT / 4, hz = (m) => 440 * 2 ** ((m - 69) / 12);
// [sixteenth, length in sixteenths, note, muted]. Drop D: 38 is the low open string.
const A = [
  [[0, 6, 38], [6, 1, 38, 1], [7, 1, 38, 1], [8, 2, 38, 1], [10, 1, 38, 1], [11, 1, 38, 1], [12, 2, 39], [14, 2, 41]],
  [[0, 6, 38], [6, 1, 38, 1], [7, 1, 38, 1], [8, 2, 38, 1], [10, 1, 38, 1], [11, 1, 38, 1], [12, 4, 44]],
  [[0, 6, 43], [6, 1, 38, 1], [7, 1, 38, 1], [8, 2, 38, 1], [10, 2, 42], [12, 2, 41], [14, 2, 39]],
  [[0, 8, 36], [8, 1, 38, 1], [9, 1, 38, 1], [10, 1, 38, 1], [11, 1, 38, 1], [12, 1, 39, 1], [13, 1, 39, 1], [14, 2, 41]],
];
const LEAD = [[62, 65, 63, 62], [62, 68, 67, 65], [67, 70, 68, 67], [60, 63, 62, 61]]; // one note to a beat, picked in thirty-seconds

function noise(ac, s) { const b = ac.createBuffer(1, s * ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); let x = 9; for (let i = 0; i < d.length; i++) { x = (x * 16807) % 2147483647; d[i] = x / 1073741824 - 1; } return b; }
const curve = (k) => Float32Array.from({ length: 2049 }, (_, i) => { const x = i / 1024 - 1; return Math.tanh(x * k + .12) - Math.tanh(.12); });

function rig(ac, out) { // two guitars, a bass and a kit, each through its own chain
  const chain = (...n) => { n.reduce((a, b) => (a.connect(b), b)); return n[0]; }, F = (type, f, g = 0, q = .8) => new BiquadFilterNode(ac, { type, frequency: f, gain: g, Q: q }), G = (g) => new GainNode(ac, { gain: g });
  const master = new DynamicsCompressorNode(ac, { threshold: -16, ratio: 5, attack: .004, release: .12, knee: 6 }); master.connect(G(.95)).connect(out); const NZ = noise(ac, 2);
  const amp = (pan) => { const head = G(1); chain(head, F('highpass', 95), F('peaking', 850, 9, .7), G(2.2), new WaveShaperNode(ac, { curve: curve(9), oversample: '2x' }), F('highpass', 78), F('peaking', 118, 5, 1), F('peaking', 420, -5, 1), F('peaking', 1250, 5, .9), F('peaking', 2600, 4, 1), F('lowpass', 4700), F('lowpass', 5600), G(.34), new StereoPannerNode(ac, { pan }), master); return head; };
  const L = amp(-.8), R = amp(.8), lead = amp(.12), bass = G(1); chain(bass, new WaveShaperNode(ac, { curve: curve(2.4), oversample: '2x' }), F('lowpass', 900), F('peaking', 80, 2), G(.13), master);
  const env = (t, a, peak, d, end = .0001) => { const g = G(0); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(end, t + a + d * .55, d * .22); return g; };
  const osc = (type, f, t, d, to, det = 0) => { const o = new OscillatorNode(ac, { type, frequency: f, detune: det }); o.connect(to); o.start(t); o.stop(t + d); return o; };
  const nz = (t, d, to, off = 0) => { const s = new AudioBufferSourceNode(ac, { buffer: NZ }); s.connect(to); s.start(t, off, d); };
  return {
    chord(t, m, len, mute) { for (const [to, det, dl] of [[L, -6, 0], [R, 7, .009]]) { const d = mute ? .13 : len, lp = F('lowpass', mute ? 620 : 3400, 0, .6), g = env(t + dl, .004, mute ? .62 : .5, d); lp.connect(g).connect(to); for (const [k, v] of [[0, 1], [7, .75], [12, .55]]) { const n = G(v * .3); n.connect(lp); osc('sawtooth', hz(m + k), t + dl, d + .5, n, det + k * .3); } nz(t + dl, .012, lp, .1); } const b = env(t, .005, .9, mute ? .14 : len); b.connect(bass); osc('sawtooth', hz(m - 12), t, len + .5, b, 3); osc('sine', hz(m - 12), t, len + .5, b); },
    pick(t, m, d) { const g = env(t, .003, .34, d); g.connect(lead); osc('sawtooth', hz(m), t, d + .1, g, -4); osc('sawtooth', hz(m), t, d + .1, g, 5); },
    kick(t, v = 1) { const g = env(t, .002, .7 * v, .13); g.connect(master); const o = osc('sine', 150, t, .4, g); o.frequency.exponentialRampToValueAtTime(47, t + .07); const c = env(t, .001, .35 * v, .016); F('highpass', 2600).connect(c); const h = F('highpass', 2600); h.connect(c); c.connect(master); nz(t, .03, h, .3); },
    snare(t, v = 1) { const g = env(t, .001, .55 * v, .16), b = F('bandpass', 1900, 0, .5); b.connect(g).connect(master); nz(t, .4, b, .5); const q = env(t, .001, .5 * v, .09); q.connect(master); osc('triangle', 196, t, .3, q); },
    crash(t, v = 1, d = 1.5) { const g = env(t, .002, .17 * v, d), h = F('highpass', 4200); h.connect(g).connect(master); nz(t, Math.min(1.9, d * 1.6), h); const m = env(t, .002, .035 * v, d * .7), mh = F('highpass', 5200); mh.connect(m).connect(master); for (const f of [317, 431, 567, 734, 911, 1187]) osc('square', f * 2.1, t, d * 1.4, mh); },
    hat(t, v = 1) { const g = env(t, .001, .1 * v, .03), h = F('highpass', 7600); h.connect(g).connect(master); nz(t, .07, h, .9); },
  };
}
// bars: how each one is played. blast: the sky is full, and the hands play what no body could
function play(k, bars, t0 = 0) {
  bars.forEach((b, n) => { const t = t0 + n * BAR, i = n % 4; for (const [s, l, m, mute] of A[i]) k.chord(t + s * S, m, l * S * .96, mute); k.crash(t, n % 2 ? .55 : 1); k.kick(t); k.snare(t + BEAT * 2, 1);
    if (b.blast) for (let q = 8; q < 16; q += .5) { k.kick(t + q * S, .55); if (q % 1) k.snare(t + q * S, .42); else k.hat(t + q * S, 1.1); }
    else for (const s of b.double ? [2, 3, 4, 5, 6, 7, 10, 11, 12, 13, 14, 15] : [3, 6, 7, 10, 11]) k.kick(t + s * S, .7);
    for (let s = 0; s < 16; s += b.double ? 2 : 4) k.hat(t + s * S, .8); if (b.lead) for (let q = 0; q < 32; q++) k.pick(t + q * S / 2, LEAD[i][q >> 3] + (b.high ? 12 : 0), S * .42); });
}
export const PLAN = [...Array(30)].map((_, n) => ({ blast: n >= 6 && n % 4 === 3, double: n >= 12, lead: n >= 8 && n % 8 < 4 || n >= 24, high: n >= 28 }));
async function render(seconds, fn) { const ac = new OfflineAudioContext(2, Math.ceil(seconds * 44100), 44100); fn(rig(ac, ac.destination)); return ac.startRendering(); }
// The whole ride, made while the camera loads: nothing is synthesised while the body is being read. Rendered four bars at a time (one long render is far
// slower than its parts) and laid end to end, each part ringing on into the next.
const TAIL = 2.5;
export async function ride(ac) {
  const parts = [[0, .5 * BAR, (k) => { for (let i = 0; i < 2; i++) k.hat(i * BEAT, 3); }], [BAR / 2, BAR / 2, (k) => { for (let i = 0; i < 2; i++) k.hat(i * BEAT, 3); }]]; for (let n = 0; n < PLAN.length; n += 4) { const bars = PLAN.slice(n, n + 4); parts.push([BAR * (n + 1), BAR * bars.length, (k) => play(k, bars)]); }
  parts.push([BAR * 31, 3, (k) => { k.chord(0, 38, 3.4); k.chord(0, 26, 3.4); k.crash(0, 1.3, 3); k.kick(0); }]); const out = ac.createBuffer(2, Math.ceil((BAR * 31 + 6) * 44100), 44100), done = parts.map(([, d, fn]) => render(d + TAIL, fn));
  for (let i = 0; i < parts.length; i++) { const b = await done[i], at = Math.round(parts[i][0] * 44100); for (const c of [0, 1]) { const o = out.getChannelData(c), x = b.getChannelData(c); for (let q = 0, n = Math.min(x.length, o.length - at); q < n; q++) o[at + q] += x[q] * .85; } } return out;
}
// the slow loop under the lesson
export const loop = () => render(BAR * 4, (k) => { play(k, [{}, {}, {}, {}]); });
export function hits(ac) { // small answers to what the body does
  const G = (g) => new GainNode(ac, { gain: g });
  return { good(t = ac.currentTime) { for (const [f, v] of [[587, .12], [880, .08], [1174, .05]]) { const g = G(0); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + .5); g.connect(ac.destination); const o = new OscillatorNode(ac, { type: 'triangle', frequency: f }); o.connect(g); o.start(t); o.stop(t + .55); } }, bad(t = ac.currentTime) { const g = G(0); g.gain.setValueAtTime(.5, t); g.gain.exponentialRampToValueAtTime(.0001, t + .45); g.connect(ac.destination); const o = new OscillatorNode(ac, { type: 'sine', frequency: 90 }); o.frequency.exponentialRampToValueAtTime(32, t + .3); o.connect(g); o.start(t); o.stop(t + .5); } };
}
