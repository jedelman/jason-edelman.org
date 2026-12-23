import { makeChoir } from './choir.js';

// Sound made on the spot. The reverb is a four-dimensional room's: there, every sound is followed by its own tail, upside down.
export function makeSound() {
  let ac = null, out, wet, dry, on = true, drone, breath, choir = null, next = 0, deg = 4; const SC = [0, 2, 3, 7, 8, 12, 14, 15, 19, 20, 24], hz = (n) => 146.83 * 2 ** (n / 12);
  const env = (g, t, a, d, v) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  function room() { // echoes arrive as in any room; behind each comes -(t²-r²)^(-3/2)
    const sr = ac.sampleRate, n = Math.floor(sr * 2.8), b = ac.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let k = 0; k < 150; k++) { const r = 0.018 + 2.4 * Math.random() ** 1.7, g = Math.exp(-r * 2.3) * (Math.random() < 0.5 ? -1 : 1) * 0.5, i0 = Math.floor(r * sr); if (i0 >= n) continue; d[i0] += g; const m = Math.min(n, i0 + Math.floor(sr * 0.12)); for (let i = i0 + 3; i < m; i++) { const t = i / sr; d[i] -= g * 0.00002 * r / ((t * t - r * r) ** 1.5 + 1e-5); } } }
    return b;
  }
  const noise = (len) => { const b = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(); s.buffer = b; return s; };
  const fm = (f, t, len, v, ratio = 3.5, idx = 2, to = wet) => { const c = ac.createOscillator(), m = ac.createOscillator(), mg = ac.createGain(), g = ac.createGain(); c.frequency.value = f; m.frequency.value = f * ratio; mg.gain.setValueAtTime(f * idx, t); mg.gain.exponentialRampToValueAtTime(f * 0.02, t + len * 0.6); m.connect(mg).connect(c.frequency); env(g, t, 0.004, len, v); c.connect(g); g.connect(to); g.connect(dry); c.start(t); m.start(t); c.stop(t + len + 0.1); m.stop(t + len + 0.1); };
  const S = {
    start() {
      if (ac) { ac.resume?.(); return; } const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return; try { ac = new AC(); } catch { return; }
      out = ac.createGain(); out.gain.value = on ? 0.8 : 0; const cp = ac.createDynamicsCompressor(); out.connect(cp).connect(ac.destination); const cv = ac.createConvolver(); cv.buffer = room(); wet = ac.createGain(); wet.gain.value = 0.9; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3800; wet.connect(cv).connect(lp).connect(out); dry = ac.createGain(); dry.gain.value = 0.45; dry.connect(out);
      drone = ac.createGain(); drone.gain.value = 0.05; for (const [f, v] of [[36.7, 1], [55.1, 0.6], [73.6, 0.4], [110.3, 0.16]]) { const o = ac.createOscillator(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.value = v; l.frequency.value = 0.03 + Math.random() * 0.07; lg.gain.value = v * 0.4; l.connect(lg).connect(g.gain); o.connect(g).connect(drone); o.start(); l.start(); } drone.connect(out);
      const w = noise(4); w.loop = true; const bp = ac.createBiquadFilter(); bp.type = 'lowpass'; bp.frequency.value = 240; const wg = ac.createGain(); wg.gain.value = 0.05; w.connect(bp).connect(wg).connect(out); w.start();
      const b = noise(3); b.loop = true; const bf = ac.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = 130; bf.Q.value = 1.2; breath = ac.createGain(); breath.gain.value = 0; b.connect(bf).connect(breath).connect(out); b.start(); choir = makeChoir(ac, dry, wet); next = ac.currentTime + 1;
    },
    toggle() { on = !on; if (out) out.gain.setTargetAtTime(on ? 0.8 : 0, ac.currentTime, 0.05); return on; }, get on() { return on; },
    tick(t, near, away = 99, u = [0, 0]) { // a music box that isn't in a hurry, and quiets as you get near him
      if (!ac) return; const now = ac.currentTime; breath.gain.setTargetAtTime(near * 0.5 * Math.max(0, Math.sin(t * 0.75)) ** 2, now, 0.2); choir.at(away, u, t); // and the choir, once you're close
      while (next < now + 0.2) { if (Math.random() < 0.8 - near * 0.65) { deg = Math.max(0, Math.min(SC.length - 1, deg + Math.floor(Math.random() * 5) - 2)); fm(hz(SC[deg] + 12), next, 1.8, 0.045, 3.01, 1.1); if (Math.random() < 0.22) fm(hz(SC[Math.max(0, deg - 3)]), next + 0.02, 2.6, 0.04, 2, 0.8); } next += [0.36, 0.72, 0.72, 1.44, 2.16][Math.floor(Math.random() * 5)]; }
    },
    step(k) { if (!ac) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(330 + k * 60 + Math.random() * 40, t); o.frequency.exponentialRampToValueAtTime(120, t + 0.09); env(g, t, 0.004, 0.09, 0.05); o.connect(g); g.connect(dry); g.connect(wet); o.start(t); o.stop(t + 0.15); },
    turn(d) { if (!ac) return; const t = ac.currentTime, n = noise(2), f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'bandpass'; f.Q.value = 2.5; f.frequency.setValueAtTime(d > 0 ? 180 : 900, t); f.frequency.exponentialRampToValueAtTime(d > 0 ? 1100 : 160, t + 1.3); env(g, t, 0.6, 1, 0.12); n.connect(f).connect(g); g.connect(wet); g.connect(dry); n.start(t); n.stop(t + 1.9); [0, 3, 7, 12].forEach((q, i) => fm(hz(d > 0 ? q : 12 - q), t + i * 0.17, 1.3, 0.03, 1, 0.6)); },
    say(c, len) { if (!ac) return; const n = Math.min(9, 2 + Math.floor(len / 11)); let t = ac.currentTime + 0.02; const base = 170 + (c % 8) * 34; for (let i = 0; i < n; i++) { const o = ac.createOscillator(), g = ac.createGain(), d = 0.07 + Math.random() * 0.07, f0 = base * (1 + (Math.random() - 0.5) * 0.35); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * (i === n - 1 ? 0.8 : 1.12), t + d); const [a, b] = [[730, 1090], [270, 2290], [570, 840], [440, 1020], [300, 870]][Math.floor(Math.random() * 5)]; env(g, t, 0.015, d, 0.5); for (const [f, v] of [[a, 0.2], [b, 0.1]]) { const q = ac.createBiquadFilter(), k = ac.createGain(); q.type = 'bandpass'; q.frequency.value = f * 1.25; q.Q.value = 7; k.gain.value = v; o.connect(q).connect(k).connect(g); } g.connect(dry); g.connect(wet); o.start(t); o.stop(t + d + 0.06); t += d * 0.95; } },
    bell() { if (!ac) return; const t = ac.currentTime; fm(880, t, 3.2, 0.16, 1.41, 3); for (let i = 1; i <= 5; i++) for (let k = 0; k < Math.min(4, i + 1); k++) fm(hz(SC[(i * 2 + k) % SC.length] + 12), t + i * 0.62 + k * 0.07, 1.6, 0.05, 3.01, 1); },
    stamp() { if (!ac) return; const t = ac.currentTime; [0, 7, 12, 15, 19].forEach((q, i) => fm(hz(q + 12), t + i * 0.09, 2, 0.06, 2, 1)); },
    eye() { if (!ac) return; const t = ac.currentTime; fm(55, t, 4, 0.3, 1.5, 1.4); fm(82.4, t + 0.1, 4, 0.18, 1.01, 1); },
  };
  return S;
}
