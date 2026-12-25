// The patches the Mini opens with, in the bank's first slots. Same shape as a patch in operator-field/index.html, plus
// a name for the strip.
//
// The synth has no LFO. A wobble here is two modulators a few hertz apart, both feeding one carrier: they drift in and
// out of step, so the brightness opens and shuts at exactly the difference between them. At 140 bpm an eighth note is
// 14/3 Hz. Slide up the pad and the wobble speeds up with the pitch, because the gap scales too.
const E8 = 14 / 3, TRIPLET = 7, SLOW = 3.5; // hertz, at 140 bpm: eighths, eighth triplets, quarter triplets
const env = (peak, sus, end, l1, l2, c = [-2, -3, -4]) => ({ t: [peak, sus, end], l: [l1, l2], c });
const held = () => env(0.005, 0.1, 0.28, 1, 0.95);
const op = (freq, amp, e = held()) => ({ freq, amp, env: e });
const into0 = n => Array.from({ length: n }, (_, i) => [i + 1, 0]); // every other operator modulates op 0

export default [
  { name: 'wub', ops: [op(55, 0.9), op(110, 0.6), op(110 + E8, 0.55)], edges: into0(2) },

  // An operator an octave under the note puts grit in its throat.
  { name: 'growl', ops: [op(73.42, 0.9), op(220.26, 0.36), op(220.26 + SLOW, 0.33), op(36.71, 0.3)], edges: into0(3) },

  // Eighths and triplets at once: three against two, coming round once a beat.
  { name: 'skip', ops: [op(65.41, 0.9), op(196.22, 0.27), op(196.22 + E8, 0.25), op(196.22 + TRIPLET, 0.23)], edges: into0(3) },

  // A slapped string, then the wobble comes in under it.
  { name: 'slap', ops: [
    op(98, 0.9, env(0.003, 0.4, 0.7, 1, 0.85)),
    op(98, 0.55, env(0.002, 0.14, 0.25, 1, 0.12, [0, -5, -4])),
    op(294, 0.45, env(0.002, 0.08, 0.2, 1, 0, [0, -5, -4])),
    op(196, 0.3, env(0.16, 0.4, 0.65, 1, 0.9, [3, -1, -4])),
    op(196 + TRIPLET, 0.27, env(0.16, 0.4, 0.65, 1, 0.9, [3, -1, -4])),
  ], edges: into0(4) },
];
