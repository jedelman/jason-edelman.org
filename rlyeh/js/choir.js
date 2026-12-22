// What the Sleeper sings, worked out rather than composed.
//
// Take his chest as a chamber 7 m each way in the four straight directions, full of air, that also runs all the way round both loops
// (he's 22 m wide and the loops are 14 and 7, so he has no choice). Its standing notes are at 24.5 Hz times the square root of a whole number k:
//   k = n1² + n2² + n3² + n4² + m5² + (2 m6)²      n = half-waves across the chest, m = whole waves round a loop
// Four squares already make every whole number (Lagrange, 1770), so the loops add no pitch that wasn't there. They add voices to each one.
//
// Outside, in the water, a note whose waves run round a loop slower than sound does can't get away. It clings to him and dies out
// within a few metres. So from across the yard he has four directions, and up close he has six. That's why extra directions
// curled up small are so hard to notice, there or here.
import { LOOP } from './m4.js';

export const CHEST = 7, AIR = 343, SEA = 1500, SWELL = 0.012, BREATH = 0.75; // metres; metres a second; how much his chest grows on a breath, and how fast (radians a second), as drawn
/** a note's pitch, from its half-waves across the chest (sum of squares) and its waves round each loop */
export const pitch = (n2, m, chest = CHEST) => AIR / 2 * Math.sqrt(n2 / chest ** 2 + (2 * m[0] / LOOP[0]) ** 2 + (2 * m[1] / LOOP[1]) ** 2);
/** how fast it dies away outside him, per metre. Zero means it carries */
export const fade = (f, m) => 2 * Math.PI * Math.sqrt(Math.max(0, (m[0] / LOOP[0]) ** 2 + (m[1] / LOOP[1]) ** 2 - (f / SEA) ** 2));
/** how loud a voice is round the loops: it's a standing wave there, so it comes and goes as you walk */
export const roundabout = (m, u) => Math.abs(Math.cos(2 * Math.PI * m[0] * u[0] / LOOP[0]) * Math.cos(2 * Math.PI * m[1] * u[1] / LOOP[1]));

// D, F and A, twice, and an E flat that only turns up when you're close enough to regret it
const SCORE = [[[0, 0], [9, 20, 36]], [[1, 0], [9, 13]], [[0, 1], [36, 52]], [[2, 0], [36, 40, 52]], [[1, 1], [36, 52, 80]], [[3, 0], [40, 80]], [[2, 1], [52, 80]], [[0, 2], [80, 144]], [[4, 1], [81, 144]]];
export const VOICES = SCORE.flatMap(([m, ks]) => ks.map((k) => { const n2 = k - m[0] ** 2 - 4 * m[1] ** 2, f = pitch(n2, m); return { k, m, n2, f, fade: fade(f, m), bend: pitch(n2, m, CHEST * (1 + SWELL)) - f }; }));

/** the choir itself. `at(r, u, t)` tells it how far you are from his hide, where you are round the loops, and the time */
export function makeChoir(ac, dry, wet) {
  const bus = ac.createGain(), chest = ac.createConstantSource(), hush = ac.createBiquadFilter(), sum = ac.createGain(); bus.gain.value = 1; chest.offset.value = 0; chest.start(); hush.type = 'lowpass'; hush.frequency.value = 260; hush.Q.value = 0.5; bus.connect(hush); hush.connect(sum);
  const mouth = [[430, 5, 0.9], [820, 7, 0.5], [2500, 9, 0.1]].map(([f, q, v]) => { const b = ac.createBiquadFilter(), g = ac.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; bus.connect(b).connect(g).connect(sum); return { b, g, v }; }); sum.gain.value = 0.9; sum.connect(wet); sum.connect(dry);
  const parts = VOICES.map((v, i) => { const g = ac.createGain(); g.gain.value = 0; g.connect(bus); for (const s of [-1, 1]) { // one going each way round
    const o = ac.createOscillator(), b = ac.createGain(), vib = ac.createOscillator(), vg = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = v.f; o.detune.value = s * (2 + i % 3); b.gain.value = v.bend; chest.connect(b).connect(o.frequency); vib.frequency.value = 4.3 + (i * 0.37 + s * 0.21) % 1.3; vg.gain.value = 5; vib.connect(vg).connect(o.detune); o.connect(g); o.start(); vib.start(); } return { ...v, g }; });
  let last = -1; return { at(r, u, t) {
    const now = ac.currentTime; chest.offset.setTargetAtTime(Math.sin(t * BREATH), now, 0.05); if (now - last < 0.09 && last >= 0) return; last = now;
    const out = Math.max(0, Math.sin(t * BREATH)) ** 2, open = Math.exp(-r / 5) * (0.35 + 0.65 * out), far = r > 40; for (const p of parts) p.g.gain.setTargetAtTime(far ? 0 : 0.11 * (p.fade ? Math.exp(-p.fade * r) : 0.5 / (1 + r / 4) ** 2) * roundabout(p.m, u) * (0.22 + 0.78 * out), now, 0.16);
    hush.frequency.setTargetAtTime(240 + 700 * open, now, 0.2); for (const q of mouth) q.g.gain.setTargetAtTime(q.v * open * 1.6, now, 0.2); mouth[0].b.frequency.setTargetAtTime(330 + 330 * open, now, 0.2); mouth[1].b.frequency.setTargetAtTime(760 + 380 * open, now, 0.2);
  } };
}
