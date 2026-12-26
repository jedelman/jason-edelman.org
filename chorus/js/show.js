// The show: who stands where, what each one remembers, where the light comes from. Plain numbers in, one frame's worth of numbers out.
import { SIZE, SWAY, apply, at, mix, mirror, solve } from './body.js';
import { Memory, Loop, recall } from './memory.js';
import { dance } from './dance.js';
import { Gate } from './beat.js';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, near = (dt, tau) => 1 - Math.exp(-dt / tau);

// the cast, and what each is cut from: [body, building]. 0 bronze, 1 marble, 2 limestone, 3 iron
export const CAST = { zeus: { mat: [0, 2], opts: {} }, nike: { mat: [1, 2], opts: { skirt: .86 } }, venus: { mat: [1, 2], opts: { skirt: .86 } }, spear: { mat: [1, 2], opts: { plinth: true } } };
export const ORDER = Object.keys(CAST);

// Formations. who: how far along the cast from the lead (0 = the lead). rank: how many steps behind you it dances. box: what the camera must hold, in metres
const row = (n, f) => Array.from({ length: n }, (_, i) => f(i, n));
export const SHOTS = {
  titan: { name: 'Titan', fov: 24, box: [-1.3, 1.3, .92, 2.62], eye: 1.05, foot: .2, wire: 1, put: () => [{ who: 0, x: 0, z: 0, rank: 0 }] },
  file: { name: 'Many arms', fov: 20, box: [-1.75, 1.75, -.05, 2.6], eye: 1.2, still: .35, wire: .7, put: (beat, n) => row(Math.min(6, n), (i) => ({ who: 0, x: 0, z: -i * .5, rank: i, dim: 1 - i * .1 })) },
  trio: { name: 'Trio', fov: 26, box: [-2.75, 2.75, -.1, 2.6], eye: .95, put: () => [{ who: 0, x: 0, z: .7, rank: 0 }, { who: 1, x: -1.85, z: -.7, rank: 1 }, { who: 2, x: 1.85, z: -.7, rank: 1, alt: 1 }] },
  line: { name: 'Line', fov: 24, box: [-4.2, 4.2, -.1, 2.6], eye: 1.1, put: () => row(4, (i) => ({ who: i, x: (i - 1.5) * 1.95, z: 0, rank: i, alt: i & 1 })) },
  canon: { name: 'Canon', fov: 28, box: [-3.75, 3.75, -.15, 2.6], eye: 1.35, put: (beat, n) => row(Math.min(7, n - 1 + n % 2), (i) => { const k = (i + 1) >> 1, s = i & 1 ? -1 : 1; return { who: 0, x: s * k * 1.25, z: .6 - k * 1.55, rank: k, dim: 1 - k * .14, alt: i & 1 }; }) },
  ring: { name: 'Ring', fov: 26, box: [-3, 3, -.25, 2.95], eye: 1.9, put: (beat, n) => row(Math.min(6, n), (i, n) => { const a = i / n * Math.PI * 2 + beat * .049; return { who: i, x: Math.sin(a) * 2.1, z: Math.cos(a) * 2.1 - 1, yaw: a, rank: i, dim: .62 + .38 * Math.cos(a) }; }) },
  flank: { name: 'Flank', fov: 24, box: [-4.7, 4.7, -.1, 2.6], eye: 1.1, put: () => [[-2.1, 0], [2.1, 0], [-3.55, 1], [3.55, 1]].map(([x, k], i) => ({ who: i, x, z: -k * 1.3, rank: k, yaw: -x * .06, alt: x < 0 ? 1 : 0 })) }, // the middle is yours
};
// Light. dir points at each lamp; col is how hard it burns. The first throws the shadow, the other two cut the edges
export const LIGHTS = {
  museum: { name: 'Museum', dir: [[-.75, .75, .6], [.95, .35, -.7], [-.95, .2, -.8]], col: [[2.3, 2.2, 2.05], [2.4, 2.6, 3], [.8, .9, 1.15]], ember: [3.2, .8, .12], fill: [.010, .011, .014], ink: [.8, .9, 1], air: 1 },
  foundry: { name: 'Foundry', dir: [[.85, -.55, .32], [-.95, .15, -.55], [-.35, .9, -.6]], col: [[2.1, .62, .13], [2.3, .42, .07], [.40, .55, 1.0]], ember: [5, 1.15, .14], fill: [.012, .006, .004], ink: [1, .55, .22], air: .8 },
  eclipse: { name: 'Eclipse', dir: [[-.5, .9, -.2], [.9, .3, -.8], [-.9, .3, -.8]], col: [[.5, .55, .65], [4.4, 4.7, 5.2], [4.4, 4.7, 5.2]], ember: [3.4, .75, .1], fill: [.003, .003, .004], ink: [1, 1, 1], air: 1.5 },
  siren: { name: 'Siren', dir: [[.9, .55, .30], [-.95, .25, -.7], [.95, .15, -.8]], col: [[1.35, .055, .035], [2.6, .09, .05], [.9, 1.0, 1.25]], ember: [4, .5, .06], fill: [.014, .001, .001], ink: [1, .12, .08], air: 1.1 },
  arc: { name: 'Arc light', dir: [[.12, .95, .42], [.98, .1, -.45], [-.98, .1, -.45]], col: [[1.9, 2.4, 3.1], [2.8, 1.5, .5], [.4, .8, 1.7]], ember: [1.2, 1.6, 3], fill: [.004, .006, .010], ink: [.55, .8, 1], air: 1.2 },
};
// Everything you can turn. [first value, lowest, highest]; the desk, the keys and MIDI all move these and nothing else
export const KNOBS = {
  lag: [.5, 0, 2], hold: [0, 0, 1], push: [.6, 0, 1], crack: [0, 0, 1], shatter: [0, 0, 1], warp: [.2, 0, 1], wire: [.25, 0, 1], heat: [.6, 0, 1], haze: [.6, 0, 1], zoom: [1, .6, 1.8], orbit: [0, -1, 1], side: [0, -1, 1], rise: [0, -1, 1], bright: [1, 0, 1.6],
};
const LAGS = [0, .125, .25, .5, .75, 1, 1.5, 2], HOLDS = [0, .25, .5, 1]; const snap = (x, set) => set.reduce((a, b) => Math.abs(b - x) < Math.abs(a - x) ? b : a);

export class Show {
  constructor(rigs, clock) {
    this.rigs = rigs; this.clock = clock; this.mem = new Memory(40, 60); this.k = Object.fromEntries(Object.entries(KNOBS).map(([n, v]) => [n, v[0]])); this.s = { ...this.k };
    this.shot = 'titan'; this.light = 'museum'; this.lead = 0; this.auto = true; this.flip = true; this.hammer = true; this.black = false; this.loop = null; this.still = null; this.next = {}; this.quant = 1; this.most = 9; this.every = 1 / 30;
    this.held = false; this.sh = 0; this.asm = 0; this.here = 0; this.seen = null; this.lastSeen = -9; this.now = null; this.charge = 0; this.gate = new Gate(3, .12); this.fade = 0; this.lt = 0; this.phrase = null; this.cols = null; this.pulse = 0; this.thaw = 0; this.breaks = []; this.apart = false; this.was = null; this.span = 0;
  }
  // --- things you can do
  set(n, v) { const [, a, b] = KNOBS[n]; this.k[n] = clamp(v, a, b); }
  cue(what) { Object.assign(this.next, what); }                         // { shot, light, lead } on the next beat
  hit(beats = 1) { this.pulse = Math.max(this.pulse, beats); }          // break for this long, then heal
  toggleLoop(beats = 8, t = this.lt) { if (this.loop) { this.loop = null; return false; } this.loop = new Loop(this.mem, this.clock.beat(t), beats, this.clock); return true; }
  freeze(on, t = this.lt) { if (on && !this.still) this.still = { now: t, beat: this.clock.beat(t) }; else if (!on && this.still) { this.still = null; this.thaw = 1; } }
  see(t, stance) { if (t - this.lastSeen < 4) this.every += (t - this.lastSeen - this.every) * .3; this.seen = stance; this.lastSeen = t; }
  // both hands over your head, and wait: the stone starts to go. Bring them down and it does
  gesture(s, dt, per) { if (!this.hammer || this.here < .8) { this.charge = 0; return; } const y = (n) => s[at[n] + 1], up = Math.min(y('wrL'), y('wrR')) > y('nose') + .06, down = Math.max(y('wrL'), y('wrR')) < Math.min(y('shL'), y('shR')); if (up) { this.charge = Math.min(1, this.charge + dt / (per * 3)); this.since = 0; } else { this.since += dt; if (down && this.charge > .45 && this.since < .6) { this.hit(1.5); this.charge = 0; } else if (this.since > .5) this.charge = Math.max(0, this.charge - dt * 1.5); } }

  frame(t, aspect, ear = null) {
    const dt = clamp(t - this.lt, 0, .1); this.lt = t; const { clock, k, s } = this; clock.run(t); const beat = clock.beat(t), per = 60 / clock.bpm, frac = beat - Math.floor(beat); for (const n in k) s[n] += (k[n] - s[n]) * near(dt, n === 'zoom' || n === 'orbit' || n === 'side' || n === 'rise' ? .22 : .05);
    const loud = ear && !ear.quiet, kick = loud ? ear.kick : Math.exp(-frac * per / .13) * .55, low = loud ? ear.env.low : kick * .6, body = loud ? ear.body : .35, tension = loud && this.auto ? ear.tension : 0;
    // you, or the stand-in when there's no you
    const there = t - this.lastSeen < Math.max(.9, this.every * 3) && this.seen; // a slow camera gets more patience
    this.here += ((there ? 1 : 0) - this.here) * near(dt, there ? .25 : .5); let want = this.here > .995 ? this.seen : dance(beat, 1); if (this.here > .004 && this.here <= .995 && this.seen) want = mix(want, this.seen, ease(this.here)); this.now = this.now ? mix(this.now, want, near(dt, .022)) : Float32Array.from(want); this.mem.put(t, this.now); this.gesture(this.now, dt, per);
    // changes land on the beat
    const tick = Math.floor(beat / this.quant); if (tick !== this.tick) { this.tick = tick; this.take(beat); }
    if (this.auto) { const p = Math.floor(beat / 16); if (this.was && tension < .05) { if (this.light === 'eclipse') this.light = this.was; this.was = null; } if (this.phrase === null || this.still) this.phrase = p; else if (p !== this.phrase && tension < .1) { this.phrase = p; this.wander(p); } if (loud && ear.drop) this.hit(1); if (tension > .55 && this.light !== 'eclipse') { this.was = this.light; this.light = 'eclipse'; } } else this.phrase = this.was = null; // a change that falls due in a breakdown waits for the kick
    // breaking and healing
    this.pulse = Math.max(0, this.pulse - dt / per); let broken = this.held || this.pulse > 0; if (!broken) this.apart = false; else if (!this.apart) { this.breaks = this.breaks.filter((x) => t - x < 1); if (this.breaks.length < 3) { this.breaks.push(t); this.apart = true; } else broken = false; } this.sh = broken ? Math.min(.8, this.sh < .38 ? this.sh + dt / .1 * .38 : this.sh + dt / per * .05) : this.sh * Math.exp(-dt / (per * .45)); if (!broken && this.sh < .002) this.sh = 0; this.asm *= Math.exp(-dt / (per * .22)); this.thaw = Math.max(0, this.thaw - dt / .16);
    const all = Math.max(s.shatter * .9, this.sh, this.asm), crack = clamp(Math.max(s.crack, tension * .9, this.charge)), S = SHOTS[this.shot], bodies = [];
    const lag = snap(k.lag, LAGS), hold = snap(k.hold, HOLDS), F = this.still, from = (rank, flip) => recall({ mem: this.mem, loop: this.loop, clock, beat: F ? F.beat : beat, now: F ? F.now : t, lag: rank * lag, hold, flip }); if (F && !F.pose) F.pose = Array.from({ length: 18 }, (_, i) => from(i >> 1, !!(i & 1))); // frozen: one saved pose for each place in the row, so nothing can move them
    const lit = this.gate.pass(t, kick), flash = lit * s.push; // the only kick any light may see: it can't rise more than three times a second
    S.put(beat, this.most).forEach((b, i) => {
      const who = ORDER[(this.lead + b.who) % ORDER.length], c = CAST[who], rig = this.rigs[who]; if (!rig) return;
      const flip = this.flip && !!b.alt; let st = F ? F.pose[b.rank * 2 + flip] : from(b.rank, flip); if (!st) return; if (this.thaw > 0 && this.kept?.[i]) st = mix(st, this.kept[i], ease(this.thaw)); if (this.still) (this.kept ||= [])[i] = st;
      const y = b.yaw || 0, C = Math.cos(y), N = Math.sin(y), sway = clamp(st[SWAY], -.7, .7) * (S.still ?? .6); const late = 1 - b.rank * .07; bodies.push({ who, m: solve(rig, st, c.opts), stance: st, place: [C, 0, -N, 0, 0, 1, 0, 0, N, 0, C, 0, b.x + sway, 0, b.z, 1], x: b.x, z: b.z, yaw: y, rank: b.rank, mat: c.mat, dim: b.dim ?? 1, crack, shatter: clamp(all * late + (this.sh > .01 ? 0 : 0)), warp: s.warp * (.2 + low) + kick * s.push * .22, heat: s.heat * (.5 + 1.1 * body + .9 * flash) * 1.3 });
    }); if (!this.still && !this.thaw) this.kept = null;
    // the lamps cross-fade over a third of a beat
    const L = LIGHTS[this.light], g = near(dt, per * .3); if (!this.cols) this.cols = JSON.parse(JSON.stringify(L)); const ease2 = (a, b) => { for (let i = 0; i < a.length; i++) if (Array.isArray(a[i])) ease2(a[i], b[i]); else a[i] += (b[i] - a[i]) * g; }; for (const n of ['dir', 'col', 'ember', 'fill', 'ink']) ease2(this.cols[n], L[n]); this.cols.air += (L.air - this.cols.air) * g;
    const dark = 1 - .55 * tension, gain = [dark * (1 + .55 * flash), dark * (1 + .3 * flash), dark * (1 + .3 * flash)], light = { ...this.cols, col: this.cols.col.map((c, i) => c.map((x) => x * gain[i])) };
    // the camera holds the box whatever shape the wall is, and steps back, quick to go and slow to return, when somebody reaches past it
    const [x0, x1, y0, y1] = S.box, T = Math.tan(S.fov * Math.PI / 360), front = Math.max(...bodies.map((b) => b.z), 0), cy = (y0 + y1) / 2, cz = S === SHOTS.ring ? -1 : 0, a = s.orbit * 1.2 + Math.sin(t * .13) * .10 * (S.still ?? 1) + Math.sin(t * .071 + 1) * .05, ca = Math.cos(a), sa = Math.sin(a), base = Math.max((x1 - x0) / 2 / (T * aspect), (y1 - y0) / 2 / T), ey = S.eye + Math.sin(t * .09) * .08, tilt = Math.atan2(ey - cy, base * (this.span || 1) + front), ct = Math.cos(tilt), st = Math.sin(tilt); let need = 0;
    if (S !== SHOTS.titan) for (const b of bodies) { const J = this.rigs[b.who].R, m = b.place; for (const [k, n] of [[6, 'tipL'], [9, 'tipR'], [3, 'neck']]) { const q = apply(b.m, k, J[n]), x = m[0] * q[0] + m[8] * q[2] + m[12], z = m[2] * q[0] + m[10] * q[2] + m[14] - cz; need = Math.max(need, (Math.abs(x * ca - z * sa) + .5) / (T * aspect) + x * sa + z * ca); }
      for (const [k, n] of [[12, 'toL'], [15, 'toR']]) { const q = apply(b.m, k, J[n]), x = m[0] * q[0] + m[8] * q[2] + m[12], z = m[2] * q[0] + m[10] * q[2] + m[14] - cz; need = Math.max(need, (ey - q[1] + .16) * (ct - T * st) / (T * ct + st) + x * sa + z * ca); } } // hands and wings at the sides, feet at the bottom
    const room = clamp((need - front) / base, 1, 1.3); this.span = !this.span ? room : this.span + (room - this.span) * near(dt, room > this.span ? .12 : 1.6); const D = base * this.span / s.zoom * (1 - .022 * kick * s.push) + front;
    const slow = beat * .1; this.fade += ((this.black ? 0 : 1) - this.fade) * near(dt, this.black ? .12 : .25);
    return { time: t, wave: beat, bodies, eye: [Math.sin(a) * D, ey, Math.cos(a) * D + cz], look: [0, cy, cz], fov: S.fov, roll: Math.sin(t * .1) * .008, shift: [-s.side * .6, -s.rise * .6], light, wire: clamp(Math.max(s.wire * (S.wire ?? .5), Math.min(1, all * 2) * .85, tension * .6)), pulse: lit, haze: s.haze * this.cols.air * (.7 + .5 * body), beams: [[-.8 + Math.sin(slow) * .12, .35 + Math.sin(slow * 1.3) * .22, .05, 1], [.85 + Math.sin(slow * .9 + 2) * .1, -.4 + Math.cos(slow * 1.1) * .22, .05, 1], [-.3, .1 + Math.sin(slow * .7) * .3, .03, .5], [.4, -.2 + Math.cos(slow * .8) * .3, .03, .5]], bloom: .12 + .05 * flash, gain: s.bright, fade: this.fade, foot: S.foot || 0, reach: Math.max(2.6, (x1 - x0) / 2 + .4), beat, frac, kick, tension };
  }
  take(beat) { const n = this.next; if (n.shot || n.lead != null) { if ((n.shot && n.shot !== this.shot) || (n.lead != null && n.lead !== this.lead)) { this.asm = .3; this.span = 0; } if (n.shot) this.shot = n.shot; if (n.lead != null) this.lead = n.lead % ORDER.length; } if (n.light) this.light = n.light; this.next = {}; }
  wander(p) { const tour = ['titan', 'line', 'file', 'trio', 'canon', 'titan', 'ring', 'flank'], lamps = ['museum', 'foundry', 'arc', 'siren'], i = ((p % tour.length) + tour.length) % tour.length; const shot = tour[i]; this.cue({ shot, lead: (this.lead + 1) % ORDER.length, ...(p % 2 ? {} : { light: lamps[((p >> 1) % lamps.length + lamps.length) % lamps.length] }) }); this.take(); }
}
