// Judges what the body did against what was asked, and keeps what will be remembered. No pictures, no clock of its own.
import { PIECES } from './chart.js';
export const EARLY = .55, LATE = .62;

export class Judge {
  constructor(cues, piece, soft = false) { this.cues = cues.map((c) => ({ ...c, got: null, n: 0, last: -9 })); this.beat = 60 / PIECES[piece].bpm; this.soft = soft; this.free = []; }
  // something was done at song time q. Returns the cue it answered, or null: nobody asked for it
  event(e, q) {
    for (const c of this.cues) {
      if (c.move === 'flurry') { if (q > c.t - EARLY && q < c.t + c.len && (e.move === 'block' || e.move === 'parry')) { c.n++; c.last = q; return c; } continue; }
      if (c.got === null && q > c.t - EARLY && q < c.t + LATE && e.move === c.move) { c.got = q - c.t; c.by = e; return c; }
    }
    this.free.push({ q, move: e.move }); return null;
  }
  tick(q) { // cues that have just run out of time
    const out = []; for (const c of this.cues) { if (c.got !== null) continue; if (c.move === 'flurry') { if (q > c.t + c.len) c.got = c.n ? 0 : false; continue; } if (q > c.t + LATE) { c.got = false; out.push(c); } } return out;
  }
  // was that asked for by anyone, or by anything the last cue left your arms doing?
  asked(q) { return this.cues.some((c) => q > c.t - 1 && q < c.t + (c.len || 0) + 1.15); }
  onBeat(q) { const b = this.beat * (this.beat < .45 ? 2 : 1); return Math.abs(q - Math.round(q / b) * b) < .13; }
}
// Something nobody asked for, large, and on the beat. The game never mentions this. Neither does the page
export const superfluous = (j, e, q) => !j.asked(q) && j.onBeat(q) && (e.move === 'shout' || e.move === 'jump' || (['up', 'down', 'block', 'parry'].includes(e.move) && e.v >= 4.5 && e.reach >= 1.2));

// ── what you remember ──
export const SHAPES = {
  bat: { kind: 'wings', line: 'You had wings.', need: () => false }, goat: { kind: 'horns', line: 'You had horns.', need: () => false }, // these two come with coming back
  raven: { kind: 'wings', line: "You had a raven's wings.", need: (n) => n.sweeps >= 7 }, insect: { kind: 'wings', line: "You had a mayfly's wings.", need: (n) => n.leans >= 9 },
  ram: { kind: 'horns', line: "You had a ram's horns.", need: (n) => n.downs >= 5 }, stone: { kind: 'horns', line: 'You had horns like the roof of a cave.', need: (n) => n.under >= 7 },
  satyr: { kind: 'legs', line: "You had a goat's legs.", need: (n) => n.jumps >= 5 }, fangs: { kind: 'mouth', line: 'You had fangs.', need: (n) => n.hurt >= 4 },
};
export class Memory { // counts in silence; `new` is what has been earned and not yet remembered out loud
  constructor(had = []) { this.n = { sweeps: 0, leans: 0, downs: 0, ups: 0, jumps: 0, under: 0, hurt: 0 }; this.have = new Set(had.filter((k) => SHAPES[k] || k === 'sparkle')); this.waiting = []; }
  did(c) { const n = this.n; if (c.move === 'block' || c.move === 'parry' || c.move === 'flurry') n.sweeps++; if (c.move.startsWith('lean')) n.leans++; if (c.move === 'down') n.downs++; if (c.move === 'up') n.ups++; if (c.move === 'jump') n.jumps++; this.check(); }
  low(dt) { this.n.under += dt; this.check(); } hurt() { this.n.hurt++; this.check(); }
  give(k) { if (this.have.has(k)) return; this.have.add(k); if (SHAPES[k]) this.waiting.push(k); }
  check() { for (const k in SHAPES) if (!this.have.has(k) && SHAPES[k].need(this.n)) this.give(k); }
}
// Shape is chosen by moving. Every block pulls the wings a little toward the way it was done, and so does every strike with the horns
export class Shape {
  constructor() { this.want = { bat: 1, raven: 0, insect: 0, goat: 1, ram: 0, stone: 0, satyr: 0, fangs: 0 }; this.is = { ...this.want, grown: 0, sparkle: 0 }; this.want.grown = this.want.sparkle = 0; }
  pull(set, to, k = .5) { for (const s of set) this.want[s] += ((s === to ? 1 : 0) - this.want[s]) * k; }
  moved(e, have) {
    const wings = ['bat', 'raven', 'insect'], horns = ['goat', 'ram', 'stone'], ok = (k) => have.has(k);
    if (e.move === 'block' || e.move === 'parry') { const to = e.reach < 1 || e.flutter ? 'insect' : e.v > 6 ? 'raven' : 'bat'; this.pull(wings, ok(to) ? to : 'bat', .45); }
    if (e.move === 'down') this.pull(horns, ok('ram') ? 'ram' : 'goat'); if (e.move === 'up') this.pull(horns, 'goat', .4); if (e.move === 'squat') this.pull(horns, ok('stone') ? 'stone' : 'goat');
    if (e.move === 'jump' && ok('satyr')) this.want.satyr = 1; if (e.move.startsWith('lean')) { this.want.satyr *= .7; if (ok('insect')) this.pull(wings, 'insect', .2); } this.want.fangs = ok('fangs') ? 1 : 0;
  }
  step(dt) { const k = 1 - Math.exp(-dt * 5); for (const s in this.want) this.is[s] += (this.want[s] - this.is[s]) * k; return this.is; }
}
