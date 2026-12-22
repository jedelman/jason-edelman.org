// Dawn Chorus: sound. A bird with recordings (js/songdata.js) sings one of them, in turn; until its clip has loaded, and
// for a bird with none, the song is synthesized from the note list on its species ([kind, startHz, endHz, seconds, gapAfter]).
// The sonogram ribbon draws whichever was sung.
// Nothing here runs until start() is called from a click.

import { songsOf, anyTake, loadSongs } from './songs.js';

export const voiceLength = (voice) => { let t = 0; for (const n of voice) t += n[3] + n[4]; return t; };

export function createAudio() {
  let ac = null, master = null, verb = null, noiseBuf = null, pad = null, wind = null, meter = null;
  let muted = false, live = 0, timer = 0;
  const lastBy = new Map();
  const amb = { night: 0, season: 0, dawn: false, paused: true, cold: false };

  function impulse(seconds) {
    const n = Math.floor(ac.sampleRate * seconds), b = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6); }
    return b;
  }

  function start() {
    if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return true; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ac = new AC();
      master = ac.createGain(); master.gain.value = muted ? 0 : 0.85;
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -20; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.2;
      master.connect(comp); comp.connect(ac.destination);
      meter = ac.createAnalyser(); meter.fftSize = 2048; comp.connect(meter);
      verb = ac.createConvolver(); verb.buffer = impulse(2.2);
      const wet = ac.createGain(); wet.gain.value = 0.3; verb.connect(wet); wet.connect(master);
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      { const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      // the pad under the dawn chorus
      pad = ac.createGain(); pad.gain.value = 0;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
      for (const [f, g] of [[146.83, 0.5], [220, 0.4], [293.66, 0.22], [369.99, 0.12]]) {
        const o = ac.createOscillator(), og = ac.createGain(); o.type = 'sine'; o.frequency.value = f; o.detune.value = (Math.random() - 0.5) * 8; og.gain.value = g;
        const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 0.13 + Math.random() * 0.2; lg.gain.value = g * 0.35; l.connect(lg); lg.connect(og.gain); l.start();
        o.connect(og); og.connect(lp); o.start();
      }
      lp.connect(pad); pad.connect(master); pad.connect(verb);
      // winter wind
      wind = ac.createGain(); wind.gain.value = 0;
      const ws = ac.createBufferSource(); ws.buffer = noiseBuf; ws.loop = true;
      const wf = ac.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 420; wf.Q.value = 0.6;
      const wl = ac.createOscillator(), wlg = ac.createGain(); wl.frequency.value = 0.09; wlg.gain.value = 180; wl.connect(wlg); wlg.connect(wf.frequency); wl.start();
      ws.connect(wf); wf.connect(wind); wind.connect(master); ws.start();
      ac.resume().catch(() => {});
      timer = setInterval(ambientTick, 380);
      return true;
    } catch (e) { ac = null; return false; }
  }

  function out(pan, gain, wetAmt = 0.5) {
    const g = ac.createGain(); g.gain.value = gain;
    let node = g;
    if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); node = p; }
    node.connect(master);
    if (wetAmt > 0) { const w = ac.createGain(); w.gain.value = wetAmt; node.connect(w); w.connect(verb); }
    return g;
  }
  function env(g, t, dur, peak, a = 0.008, r = 0.03) {
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + Math.min(a, dur * 0.4));
    g.gain.setValueAtTime(peak, t + Math.max(a, dur - r));
    g.gain.linearRampToValueAtTime(0, t + dur);
  }

  function note(dest, n, t) {
    const [kind, f0, f1, dur] = n;
    const g = ac.createGain(); g.connect(dest);
    const stop = t + dur + 0.05;
    if (kind === 'n') {
      const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
      const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2.5;
      f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(60, f1), t + dur);
      s.connect(f); f.connect(g); env(g, t, dur, 0.9, 0.004, 0.02); s.start(t, Math.random()); s.stop(stop);
      return;
    }
    const o = ac.createOscillator();
    o.type = kind === 'h' ? 'sawtooth' : 'sine';
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
    if (kind === 'w') {
      o.connect(g); env(g, t, dur, 0.5);
      const o2 = ac.createOscillator(), g2 = ac.createGain(); o2.type = 'sine';
      o2.frequency.setValueAtTime(f0 * 2, t); o2.frequency.exponentialRampToValueAtTime(Math.max(80, f1 * 2), t + dur);
      g2.gain.value = 0.06; o2.connect(g2); g2.connect(g); o2.start(t); o2.stop(stop);
    } else if (kind === 'b') {
      const am = ac.createGain(); am.gain.value = 0.5;
      const l = ac.createOscillator(), lg = ac.createGain(); l.type = 'square'; l.frequency.value = 85 + (f0 % 40); lg.gain.value = 0.5;
      l.connect(lg); lg.connect(am.gain); o.connect(am); am.connect(g); env(g, t, dur, 0.42); l.start(t); l.stop(stop);
    } else if (kind === 't') {
      const l = ac.createOscillator(), lg = ac.createGain(); l.type = 'triangle'; l.frequency.value = 24 + (f0 % 13); lg.gain.value = f0 * 0.09;
      l.connect(lg); lg.connect(o.frequency);
      const am = ac.createGain(); am.gain.value = 0.6; const lg2 = ac.createGain(); lg2.gain.value = 0.4; l.connect(lg2); lg2.connect(am.gain);
      o.connect(am); am.connect(g); env(g, t, dur, 0.45); l.start(t); l.stop(stop);
    } else { // harsh
      const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = Math.min(9000, f0 * 2.2); f.Q.value = 1.4;
      const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const sg = ac.createGain(); sg.gain.value = 0.35;
      s.connect(sg); sg.connect(f); o.connect(f); f.connect(g); env(g, t, dur, 0.4, 0.006, 0.03); s.start(t, Math.random()); s.stop(stop);
    }
    o.start(t); o.stop(stop);
  }

  // recordings: fetched and decoded the first time a bird sings. Decoded at 22,050 Hz mono, which is what they are, not at the
  // output's rate, so a clip takes about a quarter of the memory; and only the most recently sung CAP clips are kept decoded
  // (a bird's file stays in memory and is decoded again if it is needed again).
  const bufs = new Map(), CAP = 180;
  let dec = null;
  const decoder = () => dec || (dec = (() => { try { return new OfflineAudioContext(1, 1, 22050); } catch (e) { return ac; } })());
  function keep(f, buf) {
    bufs.delete(f); bufs.set(f, buf);
    if (bufs.size > CAP) for (const [k, v] of bufs) { if (bufs.size <= CAP) break; if (v) bufs.delete(k); }
  }
  function clip(take) {
    let b = bufs.get(take.f);
    if (b === undefined) {
      bufs.set(take.f, null);
      const bytes = take.bytes ? Promise.resolve(take.bytes.slice(0)) : fetch(`songs/${take.f}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)));
      bytes.then((a) => new Promise((ok, no) => decoder().decodeAudioData(a, ok, no)))
        .then((buf) => keep(take.f, buf), () => bufs.set(take.f, false)); // a clip that will not load leaves the synth singing
      return null;
    }
    if (b) keep(take.f, b);                                  // sung again: the most recent now
    return b || null;
  }
  // a bird's other clips start loading once one of them has been asked for
  function warm(def) {
    const s = songsOf(def);
    if (!s) { loadSongs(def); return; }
    for (const t of s) if (!bufs.has(t.f)) clip(t);
  }

  // one bird sings
  function sing(def, pan = 0, gain = 1, opts = {}) {
    if (!ac || muted || ac.state !== 'running') return;
    const now = performance.now();
    const gapMs = opts.force ? 0 : 260;
    if (now - (lastBy.get(def.id) || 0) < gapMs) return;
    if (live >= (opts.force ? 14 : 9)) return;
    lastBy.set(def.id, now);
    const big = def.size >= 4 ? 0.9 : 1;
    const take = opts.take !== undefined ? opts.take : anyTake(def), buf = take && clip(take);
    if (take) warm(def);
    if (buf) {
      // the recording itself, quieter when the bird is far, through the same panning and reverb as the synth
      const src = ac.createBufferSource(); src.buffer = buf;
      const t0 = ac.currentTime + 0.02 + (opts.delay || 0), dur = opts.short ? Math.min(buf.duration, 1.2) : buf.duration;
      const dest = out(pan, 0.26 * gain * big, 0.35);
      if (opts.short) { dest.gain.setValueAtTime(0.26 * gain * big, t0 + dur - 0.15); dest.gain.linearRampToValueAtTime(0, t0 + dur); }
      src.connect(dest); src.start(t0); src.stop(t0 + dur + 0.02);
      live++;
      setTimeout(() => { live--; }, (t0 + dur - ac.currentTime) * 1000 + 80);
      return;
    }
    const voice = opts.short ? def.voice.slice(0, Math.min(2, def.voice.length)) : def.voice;
    const dest = out(pan, 0.25 * gain * big, 0.55);
    let t = ac.currentTime + 0.02 + (opts.delay || 0);
    for (const n of voice) { note(dest, n, t); t += n[3] + n[4]; }
    live++;
    setTimeout(() => { live--; }, (t - ac.currentTime) * 1000 + 80);
  }

  function tone(f0, f1, dur, gain, type = 'sine', delay = 0, pan = 0, wet = 0.4) {
    const t = ac.currentTime + 0.01 + delay, dest = out(pan, gain, wet), o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.006); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
  }
  function hiss(f, q, dur, gain, delay = 0, pan = 0) {
    const t = ac.currentTime + 0.01 + delay, dest = out(pan, gain, 0.3), s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; s.loop = true; fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = q;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.005); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(dest); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  // the small sounds of the hand and the land
  // The walker humming a tune of their own: a few notes of a five-note scale, never quite the same, ending low.
  function hum() {
    if (!ac || muted || ac.state !== 'running') return;
    const scale = [147, 165, 196, 220, 247, 294], f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; f.connect(out(0, 0.12, 0.35));
    let t = ac.currentTime + 0.03, at = 2 + (Math.random() * 2 | 0); const n = 5 + (Math.random() * 3 | 0);
    for (let k = 0; k < n; k++) {
      const dur = (k === n - 1 ? 0.95 : Math.random() < 0.3 ? 0.62 : 0.34), hz = scale[k === n - 1 ? 0 : at], o = ac.createOscillator(), v = ac.createOscillator(), vg = ac.createGain(), g = ac.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(hz * 0.985, t); o.frequency.linearRampToValueAtTime(hz, t + 0.08);
      v.frequency.value = 5.2; vg.gain.value = hz * 0.008; v.connect(vg); vg.connect(o.frequency);
      env(g, t, dur, 0.9, 0.07, 0.1); o.connect(g); g.connect(f); o.start(t); v.start(t); o.stop(t + dur + 0.05); v.stop(t + dur + 0.05);
      t += dur; at = Math.max(0, Math.min(scale.length - 1, at + (Math.random() < 0.5 ? -1 : 1) * (Math.random() < 0.25 ? 2 : 1)));
    }
  }
  // The walker whistling a bird's own song back to it: its traced notes, brought within what a person can whistle.
  function whistle(def) {
    if (!ac || muted || ac.state !== 'running' || !def.voice) return;
    const notes = def.voice.filter((n) => n[0] !== 'n').slice(0, 14); if (!notes.length) return;
    const mid = Math.exp(notes.reduce((s, n) => s + Math.log(n[1]), 0) / notes.length), by = mid > 2200 ? 2200 / mid : mid < 700 ? 700 / mid : 1, d0 = out(0, 0.13, 0.4), hz = (f) => Math.min(3600, Math.max(500, f * by));
    let t = ac.currentTime + 0.03;
    for (const [, a, b, d, gap] of notes) {
      const dur = Math.max(0.06, d * 1.1), o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(hz(a), t); o.frequency.exponentialRampToValueAtTime(hz(b), t + dur);
      env(g, t, dur, 0.8, 0.02, 0.03); o.connect(g); g.connect(d0); o.start(t); o.stop(t + dur + 0.05); t += dur + (gap || 0);
    }
  }

  function cue(kind, pan = 0, loud = 1) {
    if (!ac || muted || ac.state !== 'running') return;
    switch (kind) {
      case 'tick': tone(1800, 1500, 0.04, 0.05, 'sine', 0, pan, 0); break;
      case 'pick': tone(660, 880, 0.09, 0.07, 'triangle', 0, pan, 0.2); break;
      case 'deny': tone(190, 140, 0.14, 0.12, 'triangle', 0, pan, 0); break;
      case 'step': hiss(620 + Math.random() * 260, 0.8, 0.075, 0.035, 0, pan); break;
      case 'wade': hiss(480, 0.7, 0.2, 0.07, 0, pan); tone(520, 900, 0.06, 0.02, 'sine', 0.05, pan); break;
      case 'place': tone(240, 170, 0.09, 0.16, 'triangle', 0, pan); hiss(1800, 1, 0.06, 0.08, 0, pan); break;
      case 'plant': hiss(900, 0.8, 0.22, 0.12, 0, pan); tone(330, 440, 0.16, 0.06, 'sine', 0.05, pan); break;
      case 'water': for (let k = 0; k < 4; k++) tone(700 + k * 260, 1500 + k * 300, 0.07, 0.05, 'sine', k * 0.06, pan); break;
      case 'call': tone(1400, 2600, 0.18, 0.07, 'sine', 0, pan); tone(2100, 3300, 0.16, 0.06, 'sine', 0.16, pan); hiss(3000, 0.7, 0.5, 0.035, 0.1, pan); break;
      case 'chip': for (let k = 0; k < 3 + (Math.random() * 3 | 0); k++) tone(4300 + Math.random() * 500, 2700, 0.035, 0.075 * loud, 'triangle', k * (0.17 + Math.random() * 0.07), pan, 0.35); break; // a sharp scold: something on the ground
      case 'seet': tone(7300, 6900, 0.42, 0.05 * loud, 'sine', 0, pan, 0.2); break; // thin, high and hard to place: something in the air
      case 'wings': hiss(2400, 0.6, 0.5, 0.03, 0, pan); break;
      case 'stake': for (let k = 0; k < 3; k++) { tone(520, 260, 0.05, 0.14, 'square', k * 0.17, pan, 0.25); hiss(2600, 2, 0.03, 0.08, k * 0.17, pan); } break;
      case 'held': for (const [f, d] of [[784, 0], [988, 0.1], [1175, 0.2], [1568, 0.34]]) tone(f, f, 0.9, 0.06, 'sine', d, pan, 0.8); break;
      case 'lost': tone(330, 196, 0.7, 0.1, 'triangle', 0, pan, 0.6); tone(247, 147, 0.9, 0.08, 'triangle', 0.25, pan, 0.6); break;
      case 'fledge': tone(1568, 1568, 0.5, 0.035, 'sine', 0, pan, 0.8); tone(2093, 2093, 0.6, 0.03, 'sine', 0.09, pan, 0.8); break;
      case 'raid': tone(150, 90, 0.25, 0.14, 'triangle', 0, pan, 0.3); hiss(500, 1, 0.12, 0.08, 0, pan); break;
      case 'drum': for (let k = 0; k < 11; k++) tone(900, 500, 0.025, 0.09 * (1 - k / 16), 'square', k * 0.045, pan, 0.5); break;
      case 'fire': for (let k = 0; k < 14; k++) hiss(1500 + Math.random() * 3000, 3, 0.04, 0.07, k * 0.09 + Math.random() * 0.05, pan); break;
      case 'mob': for (let k = 0; k < 6; k++) tone(3400, 2800, 0.05, 0.05, 'sine', k * 0.08, pan); break;
      case 'season': for (const [f, d] of [[392, 0], [587, 0.18], [784, 0.36]]) tone(f, f, 1.4, 0.05, 'sine', d, 0, 0.9); break;
      case 'year': for (const [f, d] of [[294, 0], [440, 0.14], [587, 0.28], [740, 0.42], [880, 0.6]]) tone(f, f, 1.8, 0.05, 'sine', d, 0, 0.9); break;
      case 'find': hiss(5200, 1.4, 0.18, 0.03, 0, pan); for (const [f, d] of [[1175, 0.05], [1760, 0.15]]) tone(f, f, 0.8, 0.04, 'sine', d, pan, 0.85); break; // a page turned
      case 'goal': for (const [f, d] of [[880, 0], [1109, 0.1], [1319, 0.2]]) tone(f, f, 0.7, 0.05, 'sine', d, 0, 0.8); break;
      case 'final': for (const [f, d] of [[147, 0], [220, 0.3], [294, 0.6], [370, 0.9], [440, 1.2], [587, 1.5], [740, 1.9]]) tone(f, f, 3.5, 0.045, 'sine', d, 0, 1); break;
    }
  }

  function ambientTick() {
    if (!ac || ac.state !== 'running') return;
    const t = ac.currentTime, on = !amb.paused && !muted;
    pad.gain.setTargetAtTime(on && amb.dawn ? 0.05 : 0, t, 0.9);
    wind.gain.setTargetAtTime(on && amb.season === 3 ? (amb.cold ? 0.11 : 0.05) : on && amb.night > 0.6 ? 0.012 : 0, t, 1.5);
    if (!on || amb.night < 0.45 || amb.dawn) return;
    if (amb.season === 1 || amb.season === 2) { // crickets
      const n = amb.season === 1 ? 2 : 1;
      for (let k = 0; k < n; k++) { const pan = Math.random() * 2 - 1, f = 4100 + Math.random() * 500, d0 = Math.random() * 0.3; for (let q = 0; q < 3; q++) tone(f, f, 0.035, 0.012 * amb.night, 'sine', d0 + q * 0.055, pan, 0.2); }
    } else if (amb.season === 0) { // peepers
      const n = 1 + (Math.random() * 3 | 0);
      for (let k = 0; k < n; k++) tone(2500 + Math.random() * 300, 3000 + Math.random() * 300, 0.1, 0.014 * amb.night, 'sine', Math.random() * 0.35, Math.random() * 2 - 1, 0.5);
    }
  }

  return {
    start, sing, cue, hum, whistle,
    ready: (take) => !!(take && bufs.get(take.f)), // is this recording loaded, so that it, not the synth, is what sings
    warm: (def) => { if (ac) warm(def); },
    get on() { return !!ac && ac.state === 'running'; },
    get muted() { return muted; },
    setMuted(m) { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : 0.85, ac.currentTime, 0.05); },
    ambient(o) { Object.assign(amb, o); },
    suspend() { if (ac && ac.state === 'running') ac.suspend().catch(() => {}); },
    resume() { if (ac && ac.state === 'suspended') ac.resume().catch(() => {}); },
    stop() { clearInterval(timer); },
    // peak of what is going out right now, 0..1; used by the sound check in test/
    // loudest pitch going out right now, above 250 Hz, and its level in dB; used by test/songs.mjs
    peakHz() {
      if (!meter) return [0, -200];
      meter.smoothingTimeConstant = 0;
      const b = new Float32Array(meter.frequencyBinCount); meter.getFloatFrequencyData(b);
      const hz = ac.sampleRate / meter.fftSize; let k = 0, m = -200;
      for (let i = Math.ceil(250 / hz); i < b.length; i++) if (b[i] > m) { m = b[i]; k = i; }
      return [k * hz, m];
    },
    level() { if (!meter) return 0; const b = new Float32Array(meter.fftSize); meter.getFloatTimeDomainData(b); let m = 0; for (const v of b) m = Math.max(m, Math.abs(v)); return m; },
  };
}
