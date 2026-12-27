// The sound: every bit of it made here, as it plays. No files, no libraries.
//
// Mercy is the tonic. The 2D game rang her as AU.bell(196, ...): seven partials over 196 and a hum an octave under. That
// is eight, and she lies in eight pieces, so each piece is one of her partials and what Delve hears is however many are
// home. Everything tuned in the game is tuned to her: the parry's ding is her upper partials, and the tune is in the old
// mode she makes when her minor third (2.4) is heard over her own note, G dorian, in whole-number ratios.
//
// There is one tune (TUNE), in bars of five. In the fields nobeast counts it: each people plays it its own way, in its
// own time, with a long quiet after. In a captain's fight it's held to Tally's count, four strokes and a bar, because
// five is what a tally makes. In the Library it has holes where Mercy's pieces are missing.
//
// How it's laid out: makeAudio(ctx) is the instrument (voices, loops, the room); cues, players and arrangements sit on
// it; bind(X, ctx) is the game's side (what she stands on, how high she is, who is near, what the world says). A test can
// bind an OfflineAudioContext, step update() from its suspend(), and measure a minute of any place without playing it.
//
// Sound starts on a click or a key and not before; a browser may suspend it at any time, and then nothing is queued up
// to burst out when it comes back. In ?manual there's none unless ?sound asks. No sentence a player reads is in here.

export const MERCY = 196;
/** Which of Mercy's partials each piece is. The Sound-Bow is where the clapper struck, so it's her own note; the waist,
 *  where somebeast scratched a tally, is the minor third; the clapper is the hum and the stroke itself. */
export const PARTIALS = {
  'piece/ratking': 0.5, 'piece/ninefold': 1, 'piece/stillwater': 2, 'piece/oldsmoke': 2.4,
  'piece/brackwater': 3, 'piece/gnaw': 4.2, 'piece/buzzard': 5.4, 'piece/hollowhorn': 6.8,
};
export const HER = Object.values(PARTIALS);
const MODE = [1, 9 / 8, 6 / 5, 4 / 3, 3 / 2, 5 / 3, 9 / 5];
/** A step of the tune's mode, in hertz: 0 is Mercy's note, 7 an octave up, -1 the step below. */
export const note = (d, oct = 0) => MERCY * MODE[((d % 7) + 7) % 7] * 2 ** (Math.floor(d / 7) + oct);

// The tune: two strains of four bars, each bar [step, beats] adding to five.
export const TUNE = {
  a: [[[4, 2], [3, 1], [4, 1], [6, 1]], [[5, 1], [4, 1], [2, 1], [3, 2]], [[4, 2], [3, 1], [2, 1], [1, 1]], [[-1, 1], [1, 1], [2, 1], [0, 2]]],
  b: [[[7, 2], [6, 1], [5, 1], [4, 1]], [[6, 1], [5, 1], [3, 1], [4, 2]], [[3, 2], [4, 1], [2, 1], [0, 1]], [[1, 1], [-1, 1], [1, 1], [0, 2]]],
};
// In the Library a note of it sounds once this many pieces are home. With none, a call and a note to come home to.
const HOLES = [0, 6, 3, 1, 5, 2, 8, 4, 1, 7, 4, 6, 3, 5, 2, 0];

// Every place: whose music it is, and its air. open: how much wind reaches it · leaf: leaves over her · wet: how much the
// place rings · drip, creak, bird: how many a minute · roof: rain drums on it ·
// ground: what's underfoot where nothing says otherwise.
const PLACES = {
  library: { people: 'library', open: 0.55, leaf: 0.12, wet: 0.1, bird: 1.6, ground: 'grass' },
  tower: { people: 'tower', open: 0.85, leaf: 0, wet: 0.16, bird: 0, ground: 'flag' },
  stacks: { people: 'library', open: 0, leaf: 0, wet: 0.42, drip: 1.2, ground: 'flag' },
  hedge: { people: 'hedge', open: 0.3, leaf: 0.6, wet: 0.05, bird: 3.2, ground: 'leaf' },
  underhedge: { people: 'hedge', open: 0, leaf: 0.12, wet: 0.2, creak: 2, ground: 'leaf' },
  lammas: { people: 'hedge', open: 0.7, leaf: 0.18, wet: 0.03, bird: 2.4, ground: 'grass' },
  mill: { people: 'hedge', open: 0.5, leaf: 0.1, wet: 0.08, bird: 0.8, ground: 'grass' },
  mistwood: { people: 'sleepers', open: 0.15, leaf: 0.8, wet: 0.16, creak: 3, bird: 0.5, drip: 5, ground: 'leaf' },
  coppice: { people: 'sleepers', open: 0.25, leaf: 0.7, wet: 0.1, creak: 4, bird: 1.6, ground: 'leaf' },
  glow: { people: 'sleepers', open: 0.7, leaf: 0.1, wet: 0.04, bird: 0.3, ground: 'grass' },
  barrows: { people: 'delvers', open: 0.95, leaf: 0, wet: 0.05, bird: 0.6, ground: 'grass' },
  barrowhalls: { people: 'sleepers', open: 0, leaf: 0, wet: 0.5, drip: 9, ground: 'chalk' },
  delvings: { people: 'delvers', open: 0, leaf: 0, wet: 0.45, drip: 4, picks: 3, ground: 'chalk' },
  ridge: { people: 'lone', open: 1, leaf: 0, wet: 0.04, bird: 0.4, ground: 'chalk' },
  fields: { people: 'hares', open: 0.85, leaf: 0.05, wet: 0.03, bird: 1.4, ground: 'grass' },
  rookery: { people: 'lone', open: 0.85, leaf: 0.05, wet: 0.05, creak: 2.5, ground: 'grass' },
  holloway: { people: 'lone', open: 0.5, leaf: 0.1, wet: 0.3, drip: 1, bird: 0.4, ground: 'mud' },
  ashbridge: { people: 'lone', open: 0.8, leaf: 0.05, wet: 0.14, creak: 2, ground: 'wood' },
  culvert: { people: 'carr', open: 0, leaf: 0, wet: 0.55, drip: 16, flow: 0.7, ground: 'flag' },
  springhead: { people: 'carr', open: 0, leaf: 0, wet: 0.5, drip: 7, flow: 0.55, ground: 'chalk' },
  carr: { people: 'carr', open: 0.5, leaf: 0.4, wet: 0.05, bird: 2, flow: 0.1, ground: 'mud' },
  heron: { people: 'carr', open: 0.6, leaf: 0.3, wet: 0.05, bird: 1, ground: 'mud' },
  pollard: { roof: 1, people: 'carr', open: 0.1, leaf: 0.15, wet: 0.26, creak: 5, flow: 0.08, ground: 'wood' },
  hillfoot: { people: 'tally', open: 0.7, leaf: 0.1, wet: 0.04, bird: 0.7, ground: 'grass' },
  hill: { people: 'tally', open: 0.95, leaf: 0.04, wet: 0.04, bird: 0.3, ground: 'grass' },
  barn: { roof: 1, people: 'tally', open: 0.45, leaf: 0, wet: 0.24, creak: 3, ground: 'wood' },
  barnloft: { roof: 1, people: 'tally', open: 0.28, leaf: 0, wet: 0.24, creak: 5, ground: 'wood' },
  granary: { roof: 1, people: 'tally', open: 0.5, leaf: 0, wet: 0.18, creak: 3, ground: 'wood' },
  burning: { people: 'burning', open: 0.8, leaf: 0, wet: 0.03, ember: 1, ground: 'ash' },
};
// What there is to hear in a place where there was only the wind: [cue, how many times a minute, how far off, what's asked for]. Where
// it is, if it's anywhere (air, below).
const OWN = { ridge: ['sough', 1.5, 30], glow: ['grasses', 1.7, 0], barrows: ['pick', 0.9, 0, { lp: 460, near: 0.5, far: 0.3 }] }; // (in the barrows it's under her feet: somebeast's at work down there, a long way in)
// What the Burning's phase does to the air: how much smoke-thunder comes from the east, and how many birds still sing.
const PHASE = { haze: { east: 0, birds: 1 }, ash: { east: 0.25, birds: 0.8 }, embers: { east: 0.55, birds: 0.45 }, redsky: { east: 1, birds: 0.12 } };
const SEASON = { spring: { birds: 1.6, dry: 0.7, rest: 0.9 }, summer: { birds: 1.1, dry: 0.8, rest: 1 }, autumn: { birds: 0.6, dry: 1.25, rest: 1 }, winter: { birds: 0.3, dry: 0.35, rest: 1.5 } };
// And who's in it, on a mild day without much of the Burning in the air: how many times a minute, where there are any.
const SUNG = { spring: { sung: 1.6, robin: 0, cuckoo: 0.5, bees: 0.6 }, summer: { sung: 1, robin: 0, cuckoo: 0, bees: 1 }, autumn: { sung: 0, robin: 0.9, cuckoo: 0, bees: 0 }, winter: { sung: 0, robin: 0.35, cuckoo: 0, bees: 0 } };
for (const s in SUNG) Object.assign(SEASON[s], SUNG[s]);
const BEES = { hedge: 6, lammas: 4, library: 2, fields: 2, barrows: 3, glow: 3, carr: 3, heron: 3, hillfoot: 2, hill: 2, mill: 2 };

// This week's weather, by sky.js's names. wind: how it blows · fog: how much of it lies in the vales · birds: how many sing.
const WEATHER = {
  fog: { wind: 0.9, fog: 1, birds: 1 }, clear: { wind: 1, fog: 0, birds: 1.25 }, rain: { wind: 1.15, fog: 0.5, birds: 0.2 }, frost: { wind: 0.4, fog: 0.5, birds: 0.6 },
  snow: { wind: 0.5, fog: 0, birds: 0.2, hush: 1 }, wind: { wind: 1.7, fog: 0, birds: 0.5 }, storm: { wind: 1.45, fog: 0.3, birds: 0 },
};

// ================================================================ the instrument
const MUTE = { tone() { return MUTE; }, noise() { return MUTE; }, mute: true };
const TRIM = 0.86;               // after the limiter
// The desk: how loud each cue sits, set by measuring them (K-weighted, a tenth of a second at a time) and not by ear.
// Mercy rung at the end is the ceiling and nothing else comes within four decibels of her; a parry stands over a hit, a red
// wind-up over an orange one, and her feet and the air are under all of it.
const DESK = {
  back: 0.5, breath: 1.25, grip: 2.2, vault: 0.6, flap: 1.6, swing: 1.05, hit: 1.25, armor: 0.75, hurt: 0.8, guard: 1.1, parry: 0.74, broken: 0.72, roll: 1.9, sip: 0.6, empty: 1.2,
  windup: 0.62, draw: 1, under: 0.8, stagger: 0.98, down: 0.62, died: 0.72, fight: 0.72, kindle: 0.72, rest: 0.72, eat: 0.75, wake: 0.75, acorns: 0.85, find: 0.58, leafed: 0.75, piece: 0.46, mercy: 0.6, cast: 0.46, bell: 1.3, answer: 0.28,
  talk: 0.5, ui: 0.75, spotted: 0.75, startled: 0.72, burnt: 0.8, rook: 0.4, daw: 0.55, bird: 0.42, owl: 0.42, cricket: 0.9, croak: 0.5, drip: 1.15, creak: 0.55, knock: 1.7, pick: 1.4, paddle: 0.75, pop: 1.5, count: 0.95,
  step: 0.95, landed: 0.7, sank: 0.7,
  timber: 0.43, hinge: 0.87, latch: 0.64, strikelight: 1, tick: 1.7, tally: 1.5, wheel: 0.28, millknock: 0.34, thud: 0.85, flutter: 0.75, rustle: 0.54, leaves: 0.7, stone: 0.32, pebbles: 1.77, nut: 1.2, scurry: 1.8,
  tread: 0.8, picks: 1.5, bellows: 0.9, geese: 0.6, swifts: 0.6, bookfall: 0.66, page: 0.52, cloth: 0.8, settle: 0.9, spoon: 1.5, ladle: 0.7, pour: 0.64, bucket: 0.5, plip: 0.8, peep: 0.65, lark: 0.82, earth: 0.9, ember: 1.1,
  snowfall: 1.4, offkey: 0.6, hum: 0.47, mallet: 1.05, pans: 1.2, drumfeet: 0.57, sticks: 1.4, reedcall: 0.63, kee: 0.5, screech: 0.6, boom: 0.19, cough: 0.7, munch: 1.66, scales: 0.7, hiss: 0.65, rattle: 1.9, needles: 2.3, yawn: 0.5,
  star: 1.2, charged: 0.7, caught: 1.4, snap: 0.75, pouch: 0.5, dark: 0.85, rumble: 0.3, lull: 1,
  slam: 0.66, swoop: 0.8, loose: 0.9, helm: 0.8, phase: 0.58, foeswing: 1, hammer: 0.8, offer: 0.9, sling: 0.9, thunder: 0.9, way: 0.8, roost: 0.4,
  winded: 0.88, clod: 0.6, badsong: 0.33, barrow: 0.72, post: 0.6, wellfire: 1.7, aghast: 1.3, heap: 0.7, bee: 0.72, cuckoo: 0.75, blackbird: 0.5, robin: 0.72,
  putdown: 1, gnawing: 1.4, puffed: 0.8, worn: 1.3, knot: 1,
  wolfed: 0.46, trundle: 1.1, wants: 0.48, letdown: 0.8, passed: 0.8, sough: 1.4, grasses: 0.42,
};
const LULL = 31; // how long the country takes to go to bed (makeCues, lull)
const BED = 1.6; // and how loud the air lies under it all
const ROOM = [0.45, 0.75, 1.4];  // how full the voices may be before air, then music, then what she must hear is refused

export function makeAudio(ctx, { limit = 64, rand = Math.random } = {}) {
  const rate = ctx.sampleRate;
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const biquad = (type, f, q, to) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (to) b.connect(to); return b; };

  // ---------------------------------------------------------------- the way out: three buses, one room, a limiter
  const trim = gain(TRIM, ctx.destination);
  const comp = ctx.createDynamicsCompressor();
  for (const [k, v] of [['threshold', -8], ['knee', 5], ['ratio', 14], ['attack', 0.002], ['release', 0.18]]) comp[k].value = v;
  comp.connect(trim);
  const verb = ctx.createConvolver(), verbIn = gain(1, verb), verbOut = gain(0.9, comp);
  verb.connect(verbOut);
  const bus = {}, duck = {}, send = {};
  for (const [id, wet] of [['fx', 0.1], ['air', 0.1], ['music', 0.22]]) { duck[id] = gain(1, comp); send[id] = gain(wet, verbIn); duck[id].connect(send[id]); bus[id] = gain(0, duck[id]); }
  // the fog takes the top off everything that comes through it, so the air has a lid that lifts as she climbs
  const haze = biquad('lowpass', 9000, 0.4, bus.air);
  const into = { fx: bus.fx, air: haze, music: bus.music };

  // ---------------------------------------------------------------- what the sounds are cut from, made when first wanted
  const buffers = {};
  const MAKE = {
    white() { const b = ctx.createBuffer(1, Math.floor(rate * 7.1), rate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rand() * 2 - 1; return b; },
    // a fire's pops: mostly small, now and then a snap
    crackle() { return grains(7.3, 100, (d, i, r) => { const big = rand() < 0.07, n = r * (big ? 0.012 : 0.002 + rand() * 0.004), v = big ? 0.8 : 0.12 + 0.4 * rand() ** 3; let s = 0; for (let k = 0; k < n * 4; k++) { s = s * 0.45 + (rand() * 2 - 1) * 0.55; d[i + k] += s * v * Math.exp(-k / n); } }); },
    // water over stones: many small bubbles, each a note that rises as it dies
    babble() { return grains(8.9, 210, (d, i, r) => { const f = 380 + 1300 * rand() ** 1.6, n = r * (0.012 + rand() * 0.035), v = 0.05 + 0.3 * rand() ** 3; let a = 0; for (let k = 0; k < n * 5; k++) { a += (2 * Math.PI * f * (1 + (0.25 * k) / n)) / r; d[i + k] += Math.sin(a) * v * Math.min(1, k / 30) * Math.exp(-k / n); } }); },
  };
  function grains(seconds, count, draw) {
    const r = 22050, b = ctx.createBuffer(1, Math.floor(r * seconds), r), d = b.getChannelData(0);
    for (let k = 0; k < count; k++) draw(d, Math.floor(rand() * (d.length - r * 0.25)), r);
    return b;
  }
  const buffer = (id) => (buffers[id] ||= MAKE[id]());
  // one room for the whole game, a second and a half of stone; how much of it is heard is the place's
  {
    const n = Math.floor(rate * 1.5), b = ctx.createBuffer(2, n, rate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let s = 0;
      for (let i = 0; i < n; i++) { const t = i / n, k = 0.55 - 0.47 * t; s += ((rand() * 2 - 1) - s) * k; d[i] = s * Math.exp(-6.5 * t) * Math.min(1, i / 60) * (1 - t); }
      for (const e of [0.011, 0.019, 0.031, 0.043]) d[Math.floor((e + c * 0.004) * rate)] += 0.5 * (rand() < 0.5 ? -1 : 1);
    }
    verb.buffer = b;
  }
  const waves = {};
  const wave = (id) => (waves[id] ||= (() => {
    const h = { reed: [0, 1, 0.05, 0.46, 0.05, 0.26, 0.04, 0.13, 0.03, 0.06], bow: [0, 1, 0.62, 0.5, 0.3, 0.27, 0.16, 0.14, 0.09, 0.07, 0.05, 0.04], pluck: [0, 1, 0.55, 0.3, 0.2, 0.1, 0.07, 0.04] }[id];
    return ctx.createPeriodicWave(new Float32Array(h.length), new Float32Array(h));
  })());

  // ---------------------------------------------------------------- one sound: a group of sources that go when they end
  let live = 0, refused = 0, missed = 0, made = 0, desk = 1;
  /** to: which bus · pan, near, lp: where it is (hear, below) · wet: extra into the room · prio: 0 air, 1 music, 2 must be heard. */
  function group({ to = 'fx', pan = 0, near = 1, wet = 0, prio = 2, lp = 0, far = 0 } = {}) {
    wet += far;
    if (live >= limit * ROOM[prio]) { refused++; if (prio > 1) missed++; return MUTE; }
    const g = gain(near * desk), nodes = [g];
    let last = g, n = 0;
    if (lp) { const f = biquad('lowpass', lp, 0.5); last.connect(f); nodes.push(last = f); }
    if (Math.abs(pan) > 0.02 && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); last.connect(p); nodes.push(last = p); }
    last.connect(typeof to === 'string' ? into[to] : to);
    if (wet) { const w = gain(wet, verbIn); last.connect(w); nodes.push(w); }
    const run = (src, t, end, mine, offset) => {
      n++; live++; made++;
      if (offset === undefined) src.start(t); else src.start(t, offset);
      src.stop(end);
      src.onended = () => { live--; src.disconnect(); for (const m of mine) m.disconnect(); if (!--n) for (const m of nodes) m.disconnect(); };
    };
    // up from nothing and back to nothing, so no sound begins or ends with a click
    const shape = (p, t, dur, vol, at, rel) => {
      at = Math.max(0.002, Math.min(at, dur * 0.5)); vol = Math.max(vol, 1e-5); // a curve can't fall to nothing from nothing
      p.value = 0; // a gain is born at 1, and a source can start a sample before its first ramp: that sample is a click
      p.setValueAtTime(0, t); p.linearRampToValueAtTime(vol, t + at);
      if (rel) { rel = Math.min(rel, dur - at); p.setValueAtTime(vol, t + dur - rel); p.linearRampToValueAtTime(0, t + dur); }
      else { p.exponentialRampToValueAtTime(vol * 0.0012, t + dur); p.linearRampToValueAtTime(0, t + dur + 0.012); }
    };
    return {
      /** A pitch. to: where it slides; at: seconds to full; rel: held, then let go over this long (without it, it dies away);
       *  vib: [hertz, cents, after]; lp: [from, to, seconds] a filter closing over it. */
      tone(t, f, dur, v, { type = 'sine', wave: w, to: slide, at = 0.006, rel = 0, det = 0, vib, lp: cut } = {}) {
        const o = ctx.createOscillator(), e = ctx.createGain(), mine = [e];
        if (w) o.setPeriodicWave(wave(w)); else o.type = type;
        o.frequency.setValueAtTime(f, t);
        if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(18, slide), t + dur);
        if (det) o.detune.value = det;
        if (vib) { const l = ctx.createOscillator(), d = ctx.createGain(); l.frequency.value = vib[0]; d.gain.value = 0; d.gain.setValueAtTime(0, t); d.gain.linearRampToValueAtTime(vib[1], t + (vib[2] || 0.01) + 0.15); l.connect(d); d.connect(o.detune); run(l, t, t + dur + 0.03, [d]); }
        shape(e.gain, t, dur, v, at, rel);
        if (cut) { const b = biquad('lowpass', cut[0], 0.7); if (cut[1]) { b.frequency.setValueAtTime(cut[0], t); b.frequency.exponentialRampToValueAtTime(cut[1], t + (cut[2] || dur)); } o.connect(b); b.connect(e); mine.push(b); } else o.connect(e);
        e.connect(g); run(o, t, t + dur + 0.03, mine);
        return this;
      },
      /** A breath of noise through a filter. */
      noise(t, dur, v, { f = 1000, q = 1, type = 'bandpass', to: slide, at = 0.002, rel = 0, of = 'white' } = {}) {
        const s = ctx.createBufferSource(), b = biquad(type, f, q), e = ctx.createGain(), buf = buffer(of);
        s.buffer = buf; s.loop = true;
        if (slide) { b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t + dur); }
        shape(e.gain, t, dur, v, at, rel);
        s.connect(b); b.connect(e); e.connect(g); run(s, t, t + dur + 0.03, [b, e], rand() * (buf.duration - 0.1));
        return this;
      },
    };
  }

  // ---------------------------------------------------------------- what goes on and on: wind, water, fire. Each is one
  // looped source, there only while it can be heard.
  const loops = {}, speed = () => 0.91 + 0.18 * rand(); // each at its own speed and never long at one, so none of them comes round again, or falls in with another
  /** Set a loop's loudness (and its filter), easing there. Quiet for a few seconds, it's let go. */
  function loop(id, t, vol, { of = 'white', type = 'lowpass', f = 400, q = 0.7, pan = 0, to = 'air', ease = 0.6 } = {}) {
    let l = loops[id];
    if (!l) {
      if (vol < 0.0005) return;
      const s = ctx.createBufferSource(), b = biquad(type, f, q), g = gain(0, null), p = ctx.createStereoPanner ? ctx.createStereoPanner() : gain(1);
      s.buffer = buffer(of); s.loop = true; s.playbackRate.value = speed(); s.connect(b); b.connect(g); g.connect(p); p.connect(into[to]);
      s.start(t, rand() * s.buffer.duration);
      l = loops[id] = { s, b, g, p, vol: 0, f, pan: 0, idle: 0 };
    }
    const v = vol < 0.0005 ? 0 : vol * BED;
    if (rand() < 0.025) l.s.playbackRate.setTargetAtTime(speed(), t, 1.5);
    if (Math.abs(v - l.vol) > 0.0005 + l.vol * 0.05 || (!v && l.vol)) { l.g.gain.setTargetAtTime(v, t, ease); l.vol = v; }
    if (Math.abs(f - l.f) > l.f * 0.05) { l.b.frequency.setTargetAtTime(f, t, ease); l.f = f; }
    if (l.p.pan && Math.abs(pan - l.pan) > 0.04) { l.p.pan.setTargetAtTime(pan, t, 0.12); l.pan = pan; }
    if (v) l.idle = 0; else if (!l.idle) l.idle = t; else if (t - l.idle > ease * 6 + 1) { l.s.stop(); for (const n of [l.s, l.b, l.g, l.p]) n.disconnect(); delete loops[id]; }
  }

  /** Mercy, or as much of her as is given. v1's bell: partial i lasts dur/(1 + .45i) at vol/(1 + .8i), with a hum under. */
  function bell(t, { base = MERCY, dur = 6, vol = 0.35, set = HER, strike = 1, warble = 0, swell = 0, ...o } = {}) {
    const g = group({ wet: 0.25, ...o });
    for (const p of set) {
      const i = HER.indexOf(p) - 1, d = i < 0 ? dur * 0.8 : dur / (1 + i * 0.45), v = i < 0 ? vol * 0.5 : vol / (1 + i * 0.8);
      const at = swell ? swell * (0.6 + 0.4 * rand()) : p < 1 ? 0.04 : 0.004;
      // a cast bell is never quite round, so each of her partials is two, a hair apart, and she wavers as she dies
      if (warble) { g.tone(t, base * p * (1 - warble), d + swell, v * 0.62, { at }); g.tone(t, base * p * (1 + warble), (d + swell) * 0.92, v * 0.5, { at }); } else g.tone(t, base * p, d + swell, v, { at });
    }
    if (strike && !swell) { g.noise(t, 0.05, vol * 0.5 * strike, { f: base * 12, q: 0.8 }); g.noise(t, 0.09, vol * 0.7 * strike, { f: base * 1.6, q: 0.7, type: 'lowpass' }); }
    return g;
  }

  /** Turn something down for a while: a stroke of Mercy clears the air. A lesser hush doesn't lift a deeper one. */
  const hushed = {};
  function hush(id, t, to, hold, back = 1.2) {
    const h = hushed[id], p = duck[id].gain;
    if (h && t < h.end && h.to <= to) return;
    hushed[id] = { to, end: t + hold };
    p.cancelScheduledValues(t); p.setTargetAtTime(to, t, 0.05); p.setTargetAtTime(1, t + hold, back);
  }
  /** Ease a setting to a value, and only when it has changed enough to hear. */
  const eased = new Map();
  function ease(param, v, t, tau) { const was = eased.get(param); if (was !== undefined && Math.abs(v - was) <= 0.0005 + Math.abs(was) * 0.03) return; eased.set(param, v); param.setTargetAtTime(v, t, tau); }

  return {
    ctx, rand, group, loop, bell, hush,
    /** Make the noises ahead of time, one a turn: the first stream she comes to is a bad moment for it. */
    warm() { const id = Object.keys(MAKE).find((k) => !buffers[k]); if (id) { buffer(id); setTimeout(() => this.warm(), 120); } },
    /** Everything made inside go sits at this level on the desk. */
    at(level, go) { const was = desk; desk = level; go(); desk = was; },
    /** How loud she likes things, 0 to 1 each. */
    level(sound, music, t, ease = 0.08) { bus.fx.gain.setTargetAtTime(sound, t, ease); bus.air.gain.setTargetAtTime(sound, t, ease); bus.music.gain.setTargetAtTime(music, t, ease); },
    /** The place: how much it rings, and how much of the top the fog lets through. */
    place(wet, top, t) { ease(send.fx.gain, wet, t, 0.4); ease(send.air.gain, wet, t, 0.4); ease(haze.frequency, top, t, 0.8); },
    get stats() { return { live, refused, missed, made, loops: Object.keys(loops).length }; },
  };
}

// ================================================================ cues: what a moment sounds like
// Each takes the time to sound it, the event's own data, and where it is (h: pan, near, lp; from hear, below).
// What the beasts are at, heard before they're seen: [who, cue, how many times a minute, how far it carries]. Nothing here
// when a fight's on, or a menu's up. People go home, so where they are is asked of people.js.
const HEARD = [
  ['npc/rue', 'page', 2.4, 7], ['npc/tamsin', 'spoon', 4.5, 8], ['npc/wick', 'sticks', 2.4, 7], ['npc/thrift', 'needles', 5, 7],
  ['folk/hedge', 'rustle', 4, 8], ['folk/carr', 'sticks', 3.4, 11], ['folk/hares', 'drumfeet', 0.8, 15], ['folk/sleepers', 'yawn', 1.5, 9], ['folk/delvers', 'bellows', 1.3, 12],
];
// And the captains, while they've still got their ground: [cue, times a minute, how far]. Tally's is the count.
const HIS = {
  gnaw: ['munch', 5, 12, 'place/mill'], buzzard: ['kee', 1.1, 24, 'place/ashbridge'], ratking: ['pans', 2.2, 13, 'place/culvert'], hollowhorn: ['rustle', 1.6, 10, 'place/barnloft'], ninefold: ['scales', 2.4, 15, 'place/barrowhalls'],
  stillwater: ['plip', 1.8, 14, 'place/heron'], brackwater: ['boom', 0.8, 16, 'place/pollard'], oldsmoke: ['cough', 2, 14, 'place/burning'], chatterjack: ['rattle', 1.2, 15, 'place/granary'], tally: ['count', 2, 13, 'place/granary'],
};
export function makeCues(A) {
  const { group, bell, rand } = A;
  const wob = (k) => 1 + (rand() * 2 - 1) * k;
  const M = (p) => MERCY * p; // one of Mercy's partials, or an octave of one
  const G = (h, more) => group({ ...h, ...more }), P = makePlayers(A);

  // ---------------------------------------------------------------- her feet
  const FEET = {
    flag(g, t, v) { g.noise(t, 0.028, 0.16 * v, { f: 2100 * wob(0.15), q: 1.1 }).noise(t, 0.05, 0.2 * v, { f: 420, q: 0.7, type: 'lowpass' }); },
    wood(g, t, v) { g.tone(t, 178 * wob(0.08), 0.07, 0.15 * v, { type: 'triangle', to: 120 }).noise(t, 0.035, 0.6 * v, { f: 850 * wob(0.12), q: 1.2 }); },
    grass(g, t, v) { g.noise(t, 0.1, 0.05 * v, { f: 3000 * wob(0.2), q: 0.6, at: 0.018 }).noise(t, 0.05, 0.15 * v, { f: 240, q: 0.6, type: 'lowpass', at: 0.004 }); },
    leaf(g, t, v) { g.noise(t, 0.12, 0.075 * v, { f: 2500 * wob(0.2), q: 0.7, at: 0.012 }).noise(t + 0.03, 0.05, 0.05 * v, { f: 4300 * wob(0.2), q: 1.2 }).noise(t, 0.05, 0.13 * v, { f: 230, q: 0.6, type: 'lowpass' }); },
    chalk(g, t, v) { g.noise(t, 0.045, 0.11 * v, { f: 2700 * wob(0.15), q: 0.9 }).noise(t + 0.022 + rand() * 0.02, 0.03, 0.06 * v, { f: 3900 * wob(0.15), q: 1.6 }).noise(t, 0.04, 0.12 * v, { f: 330, q: 0.7, type: 'lowpass' }); },
    mud(g, t, v) { g.noise(t, 0.1, 0.2 * v, { f: 260, to: 620 * wob(0.2), q: 1.6, at: 0.012 }).noise(t + 0.06, 0.05, 0.06 * v, { f: 900 * wob(0.2), q: 2.4 }); },
    water(g, t, v) { g.noise(t, 0.17, 0.13 * v, { f: 1500 * wob(0.2), to: 620, q: 0.7, at: 0.01 }).tone(t + 0.05, 520 * wob(0.25), 0.05, 0.035 * v, { to: 980 }).tone(t + 0.1 + rand() * 0.04, 700 * wob(0.3), 0.04, 0.022 * v, { to: 1300 }); },
    ash(g, t, v) { g.noise(t, 0.09, 0.09 * v, { f: 1300 * wob(0.2), q: 0.6, at: 0.008 }).noise(t, 0.05, 0.13 * v, { f: 200, q: 0.6, type: 'lowpass' }); if (rand() < 0.3) g.noise(t + 0.03, 0.012, 0.09 * v, { f: 3600, q: 2 }); },
  };
  FEET.snow = (g, t, v) => g.noise(t, 0.13, 0.07 * v, { f: 1500 * wob(0.15), to: 2300, q: 1.8, at: 0.03 }).noise(t + 0.015, 0.09, 0.12 * v, { f: 520 * wob(0.15), q: 1.1, at: 0.03 }); // it creaks as it packs
  FEET.rime = (g, t, v) => { for (let k = 0; k < 3; k++) g.noise(t + k * 0.021 * wob(0.5), 0.014, 0.085 * v, { f: 4100 * wob(0.3), q: 1.4, at: 0.001 }); g.noise(t, 0.05, 0.13 * v, { f: 270, q: 0.6, type: 'lowpass', at: 0.004 }); }; // grass, stiff: it breaks
  const UNDER = { rime: 2.4, snow: 1.6, flag: 2.8, grass: 2.3, wood: 0.9, leaf: 1.8, chalk: 2.5, mud: 5, water: 1.8, ash: 2.5 }; // each as loud as the others, give or take
  let foot = 1;

  const C = {
    step(t, { ground = 'grass', run, soft = 1 } = {}) { foot = -foot; const g = group({ pan: foot * 0.07, prio: 1 }); if (!g.mute) (FEET[ground] || FEET.grass)(g, t, (run ? 0.95 : 0.62) * soft * (UNDER[ground] || 1) * wob(0.16)); },
    landed(t, { h = 0, ground = 'grass' } = {}) {
      if (h < 0.35) return;
      const k = Math.min(1, h / 6), g = group();
      FEET[ground]?.(g, t, (0.9 + k * 0.6) * (UNDER[ground] || 1));
      g.tone(t, 128 - k * 36, 0.12 + k * 0.12, 0.12 + k * 0.22, { to: 58 }).noise(t, 0.09 + k * 0.1, 0.08 + k * 0.2, { f: 380, q: 0.6, type: 'lowpass' });
      if (k > 0.45) g.noise(t + 0.06, 0.2, 0.05, { f: 760, to: 420, q: 1.1, at: 0.04 }); // the breath goes out of her
    },
    sank(t, { water } = {}) {
      const g = group({ wet: 0.2 });
      if (!water) { g.noise(t, 0.7, 0.13, { f: 900, to: 200, q: 0.7, type: 'lowpass', at: 0.05 }); return; }
      g.noise(t, 0.5, 0.3, { f: 1500, to: 220, q: 0.6, type: 'lowpass', at: 0.01 });
      for (let k = 0; k < 6; k++) g.tone(t + 0.25 + k * 0.11 * wob(0.3), 240 * wob(0.3) + k * 40, 0.09, 0.07, { to: 640 + k * 60 });
    },
    back(t) { group({ wet: 0.25 }).noise(t, 0.7, 0.05, { f: 380, to: 1500, q: 0.8, at: 0.4, rel: 0.25 }).tone(t + 0.3, note(0), 1.1, 0.05, { at: 0.25 }); },
    breath(t, { out } = {}) { group({ prio: 1 }).noise(t, out ? 0.3 : 0.24, out ? 0.075 : 0.055, { f: out ? 780 : 1250, to: out ? 520 : 1700, q: 1.5, at: 0.09, rel: 0.13 }); },
    grip(t) { const g = group({ prio: 1 }); g.noise(t, 0.05, 0.12, { f: 950 * wob(0.2), q: 0.9 }); if (rand() < 0.45) g.tone(t + 0.05, 96 * wob(0.15), 0.2, 0.05, { type: 'sawtooth', to: 118, at: 0.05, rel: 0.09, lp: [620] }); },
    vault(t) { group().tone(t, 150, 0.22, 0.07, { type: 'sawtooth', to: 205, at: 0.06, rel: 0.08, lp: [700] }).noise(t + 0.06, 0.38, 0.13, { f: 500, to: 1500, q: 0.8, at: 0.16, rel: 0.2 }).tone(t, 210, 0.06, 0.13, { type: 'triangle', to: 130 }); },
    flap(t, { hard } = {}) { group({ prio: 1 }).noise(t, 0.2, hard ? 0.22 : 0.12, { f: 620, to: 240, q: 0.6, type: 'lowpass', at: 0.05 }).noise(t, 0.12, 0.03, { f: 2400, to: 1300, q: 0.8, at: 0.04 }); },

    // ---------------------------------------------------------------- the fight. By ear: a wind-up lifts, a red one
    // knocks twice, low, and won't be mistaken for it; a blow landing has a spark on top; armor has none.
    swing(t, { heavy } = {}) { const g = group(); if (heavy) g.noise(t, 0.27, 0.24, { f: 900, to: 300, q: 0.8, at: 0.05 }).tone(t, 98, 0.2, 0.06, { to: 73, at: 0.05 }); else g.noise(t, 0.15, 0.32, { f: 1400 * wob(0.08), to: 560, q: 0.8, at: 0.012 }); },
    hit(t, { heavy } = {}, h) {
      const g = G(h);
      g.noise(t, heavy ? 0.13 : 0.09, 0.32, { f: heavy ? 900 : 700, q: 1, type: 'lowpass' }).tone(t, heavy ? 98 : 110, heavy ? 0.2 : 0.12, heavy ? 0.38 : 0.26, { type: 'triangle', to: heavy ? 44 : 55 });
      g.tone(t, M(heavy ? 10.8 : 13.6) * wob(0.004), 0.08, 0.1, { type: 'triangle', at: 0.002 }).noise(t, 0.03, 0.26, { f: 4200, q: 1.4 });
    },
    armor(t, d, h) { G(h).noise(t, 0.1, 0.4, { f: 520, q: 0.8, type: 'lowpass' }).tone(t, 104, 0.13, 0.16, { to: 62 }).tone(t, 410, 0.2, 0.3, { type: 'triangle', to: 366, at: 0.002 }).tone(t, 668, 0.11, 0.1, { type: 'triangle', to: 610, at: 0.002 }); }, // hollow, and nothing given: a pot with a head in it. Dull, but not so low that a phone's little speaker can't say it
    hurt(t, { dmg = 12 } = {}) { const k = Math.min(1.25, 0.75 + dmg / 60); group().tone(t, M(1.2), 0.2, 0.09 * k, { type: 'square', to: M(0.6), lp: [1500, 500] }).noise(t, 0.13, 0.2 * k, { f: 520, q: 1, type: 'lowpass' }).tone(t, 88, 0.16, 0.13 * k, { to: 49 }).tone(t + 0.03, M(2.4), 0.34, 0.15 * k, { type: 'triangle', to: M(1.3), at: 0.03, rel: 0.2 }).noise(t + 0.08, 0.28, 0.07 * k, { f: 1150, to: 620, q: 1.1, at: 0.06, rel: 0.18 }); }, // and the breath goes out of her: nothing she does to them falls like that
    guard(t, d, h) { G(h).tone(t, M(2.7), 0.2, 0.15, { type: 'triangle', to: M(2.62) }).tone(t, M(4), 0.12, 0.07).noise(t, 0.05, 0.2, { f: 2600, q: 2 }).noise(t, 0.08, 0.16, { f: 420, type: 'lowpass' }); },
    /** The parry: one note of Mercy. Off the lid it's a ding, the top of her; off her Sound-Bow it's the whole of her. */
    parry(t, d = {}, h) {
      if (d.with === 'shard') { bell(t, { dur: 4.4, vol: 0.27, warble: 0.0012, wet: 0.4, ...h, prio: 2 }).noise?.(t, 0.05, 0.16, { f: 5000, q: 2 }); A.hush('music', t, 0.4, 0.5); return; }
      const g = G(h, { wet: 0.3 });
      g.tone(t, M(6), 0.62, 0.17, { at: 0.002 }).tone(t, M(6.8), 0.42, 0.085, { at: 0.002 }).tone(t, M(5.4), 0.36, 0.07, { at: 0.002 }).tone(t, M(3), 0.5, 0.07, { at: 0.002 }).tone(t, M(12), 0.22, 0.04, { at: 0.002 });
      g.noise(t, 0.05, 0.2, { f: 5000, q: 2 });
    },
    // the lid rings false
    broken(t, d, h) { G(h).tone(t, M(3) * 0.955, 0.5, 0.13, { type: 'triangle', to: M(3) * 0.88 }).tone(t, M(4.2) * 0.93, 0.36, 0.09, { type: 'square', to: M(4.2) * 0.84, lp: [2400, 700] }).noise(t, 0.2, 0.3, { f: 800, to: 260, type: 'lowpass' }).tone(t, 110, 0.24, 0.24, { to: 55 }); },
    roll(t) { const g = group(); g.noise(t, 0.24, 0.13, { f: 560, to: 240, q: 0.7, type: 'lowpass', at: 0.02 }).noise(t + 0.02, 0.2, 0.04, { f: 2300, to: 1200, q: 0.7, at: 0.05 }).noise(t + 0.2, 0.05, 0.1, { f: 340, type: 'lowpass' }); },
    sip(t) { const g = group(); g.tone(t, 588, 0.03, 0.05, { type: 'triangle' }).noise(t, 0.03, 0.09, { f: 1500, q: 2 }); for (let k = 0; k < 3; k++) g.tone(t + 0.16 + k * 0.19, 330 - k * 18, 0.13, 0.13, { to: 196 - k * 8, at: 0.02 }); g.tone(t + 0.7, note(4), 0.7, 0.05, { at: 0.1 }).tone(t + 0.7, note(2), 0.7, 0.035, { at: 0.14 }); },
    /** The sling, and nothing in it: up, over, and it cracks (sling.js, a twelfth of a second in). */
    snap(t, { why } = {}) { const k = why === 'acorns' ? 0.45 : 1; group().noise(t, 0.09, 0.08 * k, { f: 650, to: 1300, q: 1.3, at: 0.05 }).noise(t + 0.08, 0.022, 0.5 * k, { f: 3300, q: 0.7 }).noise(t + 0.085, 0.09, 0.16 * k, { f: 1100, to: 600, q: 0.8 }).noise(t + 0.3, 0.16, 0.03 * k, { f: 1700, q: 0.8, at: 0.06, rel: 0.08 }); },
    /** Her pouch with nothing in it, turned over and shaken: two slack flaps of leather. */
    pouch(t) { const g = group(); for (const [w, k, f] of [[0.17, 1, 420], [0.31, 0.72, 340]]) g.noise(t + w, 0.075, 0.3 * k, { f, to: f * 0.55, q: 0.7, at: 0.012, rel: 0.05 }).noise(t + w + 0.004, 0.03, 0.05 * k, { f: 1250, to: 800, q: 0.6, at: 0.006 }); },
    empty(t) { group().tone(t, M(0.8), 0.14, 0.09, { type: 'triangle' }).noise(t, 0.04, 0.06, { f: 900, q: 2 }); },
    windup(t, { red, foe } = {}, h) {
      const big = foe?.def?.boss || (foe?.size || foe?.def?.size || 1) > 1.4 ? 0.5 : 1, g = G(h);
      if (red) {
        for (const s of [0, 0.14]) g.tone(t + s, 98, 0.13, 0.34, { type: 'sawtooth', to: 82, at: 0.004, lp: [1300, 300] }).tone(t + s, 104, 0.13, 0.2, { type: 'square', to: 86, at: 0.004, lp: [1100, 280] }).noise(t + s, 0.06, 0.4, { f: 480, q: 0.8, type: 'lowpass' });
        g.tone(t + 0.28, 92, 0.34, 0.18, { type: 'sawtooth', to: 131, at: 0.18, rel: 0.12, lp: [420, 1500] });
        A.hush('music', t, 0.55, 0.45, 0.4);
      } else g.tone(t, M(2) * big, 0.3, 0.1, { type: 'triangle', to: M(3) * big, at: 0.12, rel: 0.1 }).noise(t, 0.3, 0.085, { f: 1000, to: 2900, q: 1.1, at: 0.18, rel: 0.1 });
    },
    /** A bow bent, for t seconds: dry wood, and it goes up till he lets go. A creak's a lot of small slips, and they crowd together. */
    draw(t, { t: w = 0.8 } = {}, h) {
      const g = G(h, { prio: 2, wet: 0.12 }), n = 7 + Math.round(w * 7);
      g.tone(t, 118, w, 0.12, { type: 'sawtooth', to: 236, at: 0.1, rel: 0.03, vib: [31, 190], lp: [1500, 3000] });
      for (let k = 0; k < n; k++) { const u = 1 - (1 - k / n) ** 1.7; g.noise(t + w * u, 0.016, 0.1 + 0.16 * u, { f: 1300 + 1500 * u, q: 3.2, at: 0.001 }).tone(t + w * u, 300 + 330 * u, 0.02, 0.07 + 0.06 * u, { type: 'triangle', at: 0.001 }); }
    },
    /** The spring, under the floor of the granary: the stone tells her where to listen. It runs in from one side, down there, and off to the other. */
    under(t, d, h) {
      const g = G(h, { to: 'air', prio: 1, wet: 0.7 });
      g.noise(t, 3.4, 0.3, { of: 'babble', type: 'lowpass', f: 380, to: 1050, q: 0.8, at: 1.3, rel: 1.5 });
      for (let k = 0; k < 6; k++) { const f = 190 * wob(0.3) + k * 16; g.tone(t + 0.7 + k * 0.36 * wob(0.3), f, 0.11, 0.085, { to: f * 1.9, at: 0.012 }); }
    },
    /** The star, a breath before it lands: now. A red one's lower, it rasps, and it's two, like its wind-up. */
    star(t, { red } = {}, h) { const g = G(h); if (red) for (const s of [0, 0.05]) g.tone(t + s, M(5.4), 0.045, 0.14, { type: 'sawtooth', to: M(4.8), at: 0.002, lp: [3600, 1900] }); else g.tone(t, M(10.8), 0.075, 0.12, { type: 'triangle', at: 0.003 }).tone(t, M(16), 0.05, 0.03, { at: 0.003 }); },
    /** Held long enough: her blow, or her sling, has all it can hold. */
    charged(t) { group().tone(t, M(3), 0.17, 0.07, { type: 'triangle', to: M(4), at: 0.05, rel: 0.05 }).tone(t + 0.12, M(8), 0.34, 0.05, { at: 0.003 }); },
    /** A friend had it out of the air. */
    caught(t, d, h) { G(h).noise(t, 0.05, 0.34, { f: 760, q: 0.7, type: 'lowpass' }).tone(t, 232, 0.09, 0.15, { type: 'triangle', to: 168, at: 0.002 }).noise(t + 0.03, 0.05, 0.05, { f: 2300, q: 1 }); },
    /** A guard, or a blow, she hadn't the breath for: it catches in her throat, dry, and nothing rings. */
    winded(t) { group({ wet: 0 }).noise(t, 0.09, 0.3, { f: 760, to: 1750, q: 2.4, at: 0.045, rel: 0.014 }).tone(t + 0.01, 290, 0.085, 0.07, { type: 'sawtooth', to: 410, at: 0.05, rel: 0.02, lp: [1500] }).noise(t + 0.091, 0.018, 0.3, { f: 820, q: 1.3 }).tone(t + 0.09, 236, 0.055, 0.12, { type: 'triangle', to: 150, at: 0.003 }).noise(t + 0.19, 0.15, 0.07, { f: 720, to: 460, q: 1.3, at: 0.04, rel: 0.09 }); },
    /** Wick: a clod of earth thrown, and where it lands `land` seconds after. trap: his trap instead, rattled, and the hazel in it. */
    clod(t, { trap, land = 0.34 } = {}, h) {
      const g = G(h);
      if (trap) { for (let k = 0; k < 6; k++) g.tone(t + k * 0.075 * wob(0.2), 560 * wob(0.2), 0.05, 0.13, { type: 'triangle', to: 430, at: 0.002 }).noise(t + k * 0.075, 0.02, 0.1, { f: 1700, q: 1.4 }); g.tone(t + 0.5, 236, 0.34, 0.13, { type: 'triangle', to: 212, at: 0.002, vib: [17, 130] }); return; }
      g.noise(t, 0.17, 0.12, { f: 820, to: 460, q: 0.9, at: 0.05, rel: 0.06 }).tone(t + land, 132, 0.1, 0.3, { to: 58, at: 0.002 }).noise(t + land, 0.1, 0.4, { f: 460, q: 0.7, type: 'lowpass' });
      for (let k = 0; k < 6; k++) g.noise(t + land + 0.05 + k * 0.045 * wob(0.5), 0.016, 0.1 * 0.8 ** k, { f: 1500 * wob(0.4), q: 1.6 }); // and the crumbs of it
    },
    stagger(t, d, h) { G(h).tone(t, M(1.5), 0.17, 0.15, { type: 'triangle', to: M(1.2) }).tone(t + 0.13, M(1.2), 0.3, 0.14, { type: 'triangle', to: M(0.75) }).noise(t, 0.2, 0.1, { f: 620, to: 260, q: 0.8, type: 'lowpass' }); },
    down(t, { foe } = {}, h) {
      const boss = !!foe?.def?.boss, g = G(h, { wet: boss ? 0.35 : 0.08 });
      g.noise(t + 0.08, 0.2, 0.34, { f: 950, to: 260, q: 0.7, type: 'lowpass' }).tone(t + 0.08, 118, 0.22, 0.24, { to: 46 }).tone(t + 0.08, 350, 0.08, 0.1, { type: 'triangle', to: 240 }).noise(t, 0.4, 0.06, { f: 820, to: 360, q: 1.2, at: 0.05 });
      // its pot rolls away from it
      for (const [s, p, v] of [[0.16, 8.4, 0.05], [0.29, 10.8, 0.036], [0.38, 8.4, 0.024], [0.44, 10.8, 0.015]]) g.tone(t + s, M(p), 0.09, v, { type: 'triangle', at: 0.002 });
      if (boss) { bell(t + 0.5, { base: 98, dur: 7, vol: 0.19, set: [0.5, 1, 2, 2.4, 3, 4.2, 5.4], strike: 0.4, warble: 0.002, wet: 0.5 }); }
    },
    /** Its blow, whether or not it finds her: lower than hers, and lower again for a big beast. */
    foeswing(t, { red, foe } = {}, h) { const k = foe?.def?.boss || red ? 0.68 : 1; G(h).noise(t, 0.19 / k, 0.26, { f: 1050 * k * wob(0.08), to: 380 * k, q: 0.8, at: 0.02 }); },
    /** It comes down on both feet: get off the ring. */
    slam(t, d, h) { G(h, { wet: 0.12 }).tone(t, 92, 0.34, 0.42, { to: 36, at: 0.003 }).tone(t, 368, 0.1, 0.2, { type: 'triangle', to: 180 }).noise(t, 0.3, 0.46, { f: 1100, to: 180, q: 0.6, type: 'lowpass' }).noise(t + 0.04, 0.4, 0.06, { f: 1500, to: 600, q: 0.6, at: 0.05 }); },
    swoop(t, d, h) { G(h).noise(t, 0.5, 0.26, { f: 2600, to: 420, q: 1.3, at: 0.2, rel: 0.12 }).tone(t, 880, 0.42, 0.05, { type: 'sawtooth', to: 390, at: 0.05, rel: 0.16, vib: [31, 90], lp: [2600, 1200] }); },
    /** Something is let go at her: a string and what it sends. */
    loose(t, { kind = '' } = {}, h) { const g = G(h); if (/arrow|bolt/.test(kind)) g.tone(t, 247, 0.16, 0.16, { type: 'sawtooth', to: 220, at: 0.002, lp: [1800, 400] }).tone(t, 494, 0.07, 0.07, { type: 'triangle', at: 0.002 }); g.noise(t + 0.02, 0.24, 0.14, { f: 2300, to: 1100, q: 1.6, at: 0.05 }); if (/fire/.test(kind)) g.noise(t + 0.02, 0.4, 0.12, { f: 700, to: 300, q: 0.7, at: 0.08 }); },
    /** Her sling: twice round and gone. charged: it was held, and sings. */
    sling(t, { charged } = {}) { const g = group(); g.noise(t, 0.1, 0.09, { f: 700, to: 1300, q: 1.4, at: 0.05 }).noise(t + 0.09, 0.2, 0.26, { f: 1500, to: 3000, q: 1.4, at: 0.02 }).noise(t + 0.1, 0.02, 0.2, { f: 1900, q: 1 }); if (charged) g.tone(t + 0.1, M(4), 0.4, 0.07, { type: 'triangle', to: M(3), at: 0.01 }); },
    /** A pot knocked off a head: up, down, and away. */
    helm(t, d, h) { const g = G(h, { wet: 0.1 }); [[0, 7.3, 0.14], [0.52, 6.1, 0.12], [0.7, 7.3, 0.08], [0.82, 6.1, 0.05], [0.9, 7.3, 0.035]].forEach(([s, p, v]) => g.tone(t + s, M(p) * 0.97, 0.13, v, { type: 'triangle', at: 0.002 }).noise(t + s, 0.03, v, { f: 1900, q: 1.4 })); },
    /** A captain, half beaten, means it now. */
    phase(t, d, h) { G(h, { wet: 0.3 }).tone(t, 73.5, 0.9, 0.34, { to: 49, at: 0.004 }).tone(t, 147, 0.5, 0.14, { type: 'sawtooth', to: 110, at: 0.02, rel: 0.2, lp: [900, 250] }).noise(t, 0.5, 0.2, { f: 300, to: 900, q: 0.8, at: 0.3, rel: 0.15 }); },
    died(t) { group({ wet: 0.3 }).tone(t, M(1.2), 1.5, 0.13, { type: 'triangle', to: 58, at: 0.02 }).tone(t, M(1.5), 1.1, 0.06, { type: 'sawtooth', to: 70, at: 0.03, lp: [900, 200] }).noise(t, 1.1, 0.16, { f: 420, to: 120, type: 'lowpass', at: 0.02 }); A.hush('music', t, 0, 2.5, 1.5); },
    fight(t, { on } = {}) { if (on) group({ wet: 0.2 }).tone(t, 98, 0.5, 0.14, { to: 73, at: 0.01 }).tone(t, 294, 0.4, 0.05, { type: 'triangle', to: 220, at: 0.01 }).noise(t, 0.4, 0.08, { f: 420, to: 1100, q: 0.8, at: 0.25, rel: 0.12 }); },

    // ---------------------------------------------------------------- hearths, and what she finds
    kindle(t) {
      const g = group({ wet: 0.15 });
      for (let k = 0; k < 9; k++) g.noise(t + k * 0.055 * wob(0.3), 0.04, 0.12, { f: 2000 + rand() * 2000, q: 3 });
      g.noise(t + 0.4, 0.9, 0.2, { f: 160, to: 640, q: 0.6, type: 'lowpass', at: 0.3, rel: 0.4 });
      g.tone(t + 0.45, note(0), 1.6, 0.08, { at: 0.2 }).tone(t + 0.75, note(4), 1.7, 0.07, { at: 0.2 }).tone(t + 1.05, note(7), 2, 0.05, { at: 0.2 });
    },
    rest(t) { const g = group({ wet: 0.2 }); [[4, 0], [2, 0.32], [0, 0.7]].forEach(([d, s]) => g.tone(t + s, note(d, 1), 2.2, 0.07, { wave: 'pluck', lp: [2600, 500, 1.2] })); g.tone(t + 0.7, note(0), 2.6, 0.06, { at: 0.3 }).noise(t + 0.15, 0.7, 0.04, { f: 900, to: 420, q: 1.2, at: 0.25, rel: 0.4 }); },
    eat(t) { const g = group(); for (let k = 0; k < 4; k++) g.noise(t + k * 0.17 * wob(0.12), 0.07, 0.13, { f: 1300 * wob(0.3), q: 1.1, at: 0.004 }).noise(t + k * 0.17, 0.05, 0.1, { f: 380, type: 'lowpass' }); g.tone(t + 0.75, M(2.7), 0.35, 0.07, { type: 'triangle' }).tone(t + 0.87, M(4), 0.6, 0.06); },
    wake(t) { const g = group({ wet: 0.25 }); g.noise(t, 0.55, 0.05, { f: 700, to: 1500, q: 1.3, at: 0.3, rel: 0.2 }).tone(t + 0.35, note(0), 2.4, 0.07, { at: 0.35 }).tone(t + 0.8, note(4), 2.4, 0.055, { at: 0.35 }).tone(t + 1.3, note(8), 2.2, 0.03, { at: 0.35 }); },
    acorns(t, { n = 0 } = {}) {
      const g = group({ prio: 1 });
      if (n < 0) { g.tone(t, M(3), 0.06, 0.07, { type: 'triangle', to: M(2.7) }).tone(t + 0.07, M(2), 0.08, 0.06, { type: 'triangle' }); return; }
      for (let k = 0, c = Math.min(5, 1 + Math.floor(Math.sqrt(n) / 2)); k < c; k++) g.tone(t + k * 0.055, k % 2 ? M(8) : M(6.8), 0.05, 0.075, { type: 'triangle', at: 0.002 }).noise(t + k * 0.055, 0.012, 0.06, { f: 2600, q: 2 });
    },
    find(t, { id = '', kind = '', what = '', layer } = {}) {
      if (kind === 'acorns') return; // the acorns say so themselves
      if (kind === 'way') { C.way(t, { what }); return; }
      const g = group({ wet: 0.22 }), pluck = (list, v) => list.forEach(([d, s, l]) => g.tone(t + s, note(d, 1), l, v, { wave: 'pluck', lp: [3200, 700, 0.7] }));
      if (kind === 'fact') { // two things she knew turn out to be one. The deep ones only sound, low, and nothing is said
        if (layer >= 3) g.tone(t + 0.2, note(0, -1), 3.4, 0.1, { at: 0.7 }).tone(t + 0.5, M(2.4), 3.2, 0.05, { at: 0.8 }).tone(t + 0.9, M(6.8), 2.6, 0.018, { at: 0.7 });
        else pluck([[0, 0.05, 1.3], [4, 0.05, 1.3], [7, 0.24, 1.8]], 0.075);
      } else if (kind === 'shelved') { C.leafed(t); g.noise(t + 0.2, 0.06, 0.2, { f: 420, type: 'lowpass' }); pluck([[1, 0.3, 0.9], [0, 0.55, 2]], 0.08); }
      else if (/book|recipe|stone|ledger|path|map/.test(kind)) { if (kind === 'stone') g.noise(t, 0.16, 0.05, { f: 1900, to: 1200, q: 1.6, at: 0.05 }); else C.leafed(t); pluck([[4, 0.16, 0.9], [3, 0.38, 1.4]], 0.07); }
      else if (/tool|gift|honey|piece/.test(kind) || !kind) pluck([[4, 0.12, 1.1], [3, 0.36, 0.8], [6, 0.5, 2]], 0.1); // the tune's first three notes, going up
      else pluck([[4, 0.02, 0.9]], 0.05); // something seen
    },
    /** Delve at his anvil, if she's near enough: the bright end of Mercy, struck on something small. */
    hammer(t, d, h) { G(h, { prio: 0, wet: 0.2 }).tone(t, M(8.4), 0.42, 0.07, { at: 0.002 }).tone(t, M(13.6), 0.24, 0.04, { at: 0.002 }).noise(t, 0.02, 0.12, { f: 3300, q: 1.2 }).tone(t, 165, 0.07, 0.1, { type: 'triangle', to: 120 }); },
    /** Somebeast holds something out to her. */
    offer(t, d, h) { G(h, { prio: 1 }).noise(t, 0.16, 0.1, { f: 1700, to: 2600, q: 0.9, at: 0.07, rel: 0.06 }).tone(t + 0.12, note(4, 1), 0.7, 0.05, { wave: 'pluck', lp: [2400, 600, 0.5] }); },
    /** A way opened: brambles tear, a wall or a grate comes down. */
    way(t, { what } = {}) {
      const g = group({ wet: 0.2 });
      if (what === 'brambles') { for (let k = 0; k < 7; k++) g.noise(t + k * 0.06 * wob(0.4), 0.09, 0.13, { f: 1700 + rand() * 2200, q: 1.2, at: 0.01 }); g.noise(t + 0.1, 0.6, 0.12, { f: 2600, to: 900, q: 0.5, at: 0.12, rel: 0.3 }); return; }
      if (what === 'grate' || what === 'doors') g.tone(t, M(1.7), 0.5, 0.08, { type: 'square', to: M(1.4), at: 0.02, lp: [1400, 400] }).tone(t + 0.36, M(0.8), 0.4, 0.16, { to: 70 });
      for (let k = 0; k < 7; k++) { const at = k * 0.07 * (1 + k * 0.12) * wob(0.2), v = 0.34 / (1 + k * 0.3); g.noise(t + at, 0.09, v, { f: 300 + rand() * 500, q: 0.8, type: 'lowpass' }).tone(t + at, 120 + rand() * 90, 0.07, v * 0.45, { to: 70 }); }
      g.noise(t + 0.25, 0.9, 0.06, { f: 900, to: 400, q: 0.5, at: 0.2, rel: 0.5 }); // and its dust
    },
    leafed(t) { group().noise(t, 0.19, 0.075, { f: 2100, to: 4600, q: 0.8, at: 0.09, rel: 0.07 }).noise(t + 0.17, 0.05, 0.06, { f: 1300, q: 1 }); },
    /** One of Mercy's pieces in her paws: its own partial, and v1's four notes in Mercy's own thirds. */
    piece(t, { id } = {}) {
      const p = PARTIALS[id] || 1, g = group({ wet: 0.4 });
      [2, 2.4, 3, 4].forEach((k, i) => g.tone(t + i * 0.12, M(k), 1.6, 0.1));
      g.tone(t + 0.1, M(p < 1 ? 1 : p), 4.2, 0.12, { at: 0.5 }).tone(t + 0.1, M(p < 1 ? 1 : p) * 1.003, 4, 0.08, { at: 0.6 });
      if (p < 1) g.tone(t + 0.1, M(0.5), 4, 0.16, { at: 0.5 });
    },
    /** Delve takes one, and tries what's home. have: the partials he has. Without the clapper she can only be breathed on. */
    mercy(t, { n = 1, have, struck: hit } = {}) {
      // Delve's mallet, the once, on as much of her as there is (story.js, sounds): from the top of her down, a partial for every piece, so each time she's
      // lower and it's longer. She's cracked till she's cast. What should be one note is two, a sour way apart, that come together piece by piece, and the edges chatter.
      if (hit && n < 8) {
        const mine = HER.slice(8 - n), c = 0.026 / (1 + 0.42 * (n - 1)), dur = 0.66 + 0.74 * (n - 1), vol = 0.88 / (1 + 0.24 * (n - 1)), g = group({ wet: 0.16 + 0.045 * n }), low = MERCY * mine[0];
        mine.forEach((p, i) => { const d = dur / (1 + i * 0.42), v = vol / (1 + i * 0.75), f = MERCY * p; g.tone(t, f * (1 - c), d, v * 0.62, { at: 0.002 }).tone(t, f * (1 + c), d * 0.8, v * 0.5, { at: 0.002 }); });
        for (let k = 0; k < 9 - n; k++) g.noise(t + 0.012 + k * 0.021 * wob(0.12), 0.016, vol * 0.3 * 0.74 ** k, { f: Math.min(5200, low * 2.6), q: 3 });
        g.noise(t, 0.022, vol * 0.4, { f: 1900, q: 0.9 }).tone(t, 172, 0.07, vol * 0.13, { type: 'triangle', to: 96, at: 0.002 });
        A.hush('music', t, 0, 3 + n * 0.3, 2.5); A.hush('air', t, 0.12, 1.8 + n * 0.2, 1.8); return;
      }
      const set = have?.length ? have : HER.slice().reverse().slice(0, n), struck = set.includes(0.5);
      if (set.length >= 8) { bell(t + 0.3, { dur: 12, vol: 0.26, warble: 0.0012, wet: 0.45 }); A.hush('music', t, 0, 9, 3); A.hush('air', t, 0.4, 5, 2); return; }
      bell(t + 0.3, { dur: 5 + set.length * 0.5, vol: 0.42 - 0.03 * set.length, set, swell: struck ? 0 : 0.9, strike: struck ? 0.7 : 0, warble: 0.0012, wet: 0.4 });
      if (!struck) group().noise(t, 1, 0.05, { f: 1100, to: 640, q: 1.4, at: 0.4, rel: 0.5 }); // he breathes on it
      A.hush('music', t, 0.15, 4, 2);
    },
    cast(t) {
      const g = group({ wet: 0.3 });
      g.noise(t, 3, 0.2, { f: 180, to: 900, q: 0.6, type: 'lowpass', at: 1, rel: 1.2 }).noise(t + 0.3, 2.8, 0.05, { f: 5200, to: 2600, q: 0.6, at: 0.6, rel: 1.4 }).tone(t, 49, 3, 0.18, { to: 98, at: 1, rel: 1.4 });
      for (let k = 0; k < 7; k++) g.noise(t + 1 + rand() * 1.8, 0.03, 0.12, { f: 2500 + rand() * 1800, q: 3 });
      bell(t + 3.4, { dur: 7, vol: 0.32, warble: 0.0012, wet: 0.45, strike: 0.5 });
      A.hush('music', t, 0, 8, 3); A.hush('air', t, 0.5, 6, 2);
    },
    /** She rings. The largest sound in the game: everything else gets out of the way of it. */
    bell(t) {
      A.hush('music', t, 0, 15, 4); A.hush('air', t, 0.12, 9, 4);
      [[0, 0.95, 17], [5.4, 0.62, 13], [10.8, 0.46, 13]].forEach(([s, v, d]) => {
        const g = bell(t + s, { dur: d, vol: v * 0.62, warble: 0.0013, wet: 0.5, strike: 1.3 });
        g.tone(t + s, 49, 3.2, v * 0.24, { at: 0.02 }).tone(t + s, 98, 0.3, v * 0.3, { to: 60 });
      });
    },
    /** Mercy a second time, to send them all to bed. The heel of her this once, and hardly struck: her two lowest, that go on
     *  longest, and the rest only just there. Then the country, putting itself away: talk, and less of it; a bowl put down; the
     *  wind; an owl; and one hearth. LULL seconds. */
    lull(t) {
      A.hush('music', t, 0, LULL, 6); A.hush('air', t, 0.3, LULL - 7, 5);
      bell(t, { set: [0.5, 1], dur: 27, vol: 0.2, warble: 0.0011, wet: 0.5, strike: 0.4 }).tone(t, 49, 7, 0.16, { at: 0.05 });
      bell(t, { set: [2, 2.4, 3, 4.2], dur: 11, vol: 0.1, warble: 0.0012, wet: 0.5, strike: 0 });
      // who's still talking, where, and how low
      [[3.6, 'rue', -0.4, 1], [4.4, 'wick', 0.55, 0.8], [5, 'tamsin', 0.1, 1], [5.7, 'tally', -0.65, 0.8], [6.7, 'wend', 0.4, 0.95], [8.1, 'tamsin', 0.05, 0.75], [9.8, 'delve', -0.3, 0.9], [11.9, 'rue', -0.45, 0.6]].forEach(([s, who, pan, v], n) => {
        const [f, open, q] = speaker(who), g = group({ pan, wet: 0.35, lp: 2100 - n * 130 }), many = Math.max(2, 5 - (n >> 1)); let at = t + s;
        for (let k = 0; k < many; k++) { const l = q * 1.25 * wob(0.25), p = f * (1.04 - 0.05 * k - 0.012 * n) * wob(0.05); g.tone(at, p, l, 0.15 * v, { type: 'sawtooth', to: p * 0.9, at: 0.03, rel: l * 0.5, lp: [open * 0.8, open * 0.5] }); at += l * 1.15; }
      });
      group({ pan: 0.3, wet: 0.25 }).tone(t + 13.6, 176, 0.09, 0.15, { type: 'triangle', to: 128, at: 0.003 }).noise(t + 13.6, 0.04, 0.12, { f: 700, q: 0.8, type: 'lowpass' }).tone(t + 13.61, 640, 0.5, 0.035, { at: 0.004 }).tone(t + 13.61, 1530, 0.24, 0.014, { at: 0.004 }).noise(t + 14.0, 0.2, 0.035, { f: 1300, to: 800, q: 0.8, at: 0.06, rel: 0.1 });
      group({ pan: -0.2 }).noise(t + 8, 11, 0.2, { f: 240, to: 380, q: 0.6, type: 'lowpass', at: 5, rel: 5 }).noise(t + 14.5, 11, 0.22, { f: 400, to: 190, q: 0.6, type: 'lowpass', at: 4, rel: 6 }).noise(t + 11, 9, 0.024, { f: 560, to: 420, q: 6, at: 4, rel: 4 });
      A.at(1.1, () => C.owl(t + 18.2, {}, { prio: 2, pan: -0.5, far: 0.25, lp: 2600 }));
      group({ pan: 0.12 }).noise(t + 19.5, LULL - 19.5, 0.4, { f: 3600, q: 0.4, type: 'lowpass', of: 'crackle', at: 4, rel: 5 }).noise(t + 19.5, LULL - 19.5, 0.12, { f: 210, q: 0.6, type: 'lowpass', at: 4, rel: 5 });
      A.at(0.7, () => C.settle(t + 25.4, {}, { prio: 2, pan: 0.12 }));
    },
    /** From the tower, a little after: Mercy answers a clean parry. */
    answer(t, { far = 0 } = {}, h) { bell(t + 0.32 + Math.min(0.5, far / 240), { dur: 5, vol: 0.17 * (1 - Math.min(0.55, far / 260)), warble: 0.0012, wet: 0.5, strike: 0.25, lp: far > 14 ? 2600 - Math.min(1500, far * 10) : 0, prio: 1, ...h }); },

    // ---------------------------------------------------------------- beasts and paper
    /** Somebeast begins to speak: a few murmured syllables in its own pitch, no words. */
    talk(t, { who = '' } = {}) {
      const [f, v, q] = speaker(who), g = group({ prio: 1 });
      let s = 0;
      for (let k = 0, n = 3 + Math.floor(rand() * 2); k < n; k++) { const l = q * wob(0.3), p = f * (1 + (rand() - 0.42) * 0.16) * (k === n - 1 ? 0.88 : 1); g.tone(t + s, p, l, 0.09, { type: 'sawtooth', to: p * 0.93, at: 0.02, rel: l * 0.5, lp: [v * wob(0.3), v * 0.7] }); s += l * 1.08; }
    },
    ui(t, { what } = {}) { // she's a page: menus are paper
      const g = group();
      if (what === 'open') g.noise(t, 0.16, 0.06, { f: 1900, to: 4300, q: 0.8, at: 0.08, rel: 0.06 });
      else if (what === 'back') g.noise(t, 0.14, 0.055, { f: 4000, to: 1700, q: 0.8, at: 0.05, rel: 0.07 });
      else if (what === 'ok') g.noise(t, 0.03, 0.18, { f: 900, q: 0.9 }).tone(t, M(3), 0.12, 0.08, { type: 'triangle' });
      else g.noise(t, 0.024, 0.26, { f: 2600 * wob(0.1), q: 1.4 });
    },
    // a beast of a crew sees her: a bark, and wood on wood
    spotted(t, { size = 1 } = {}, h) { G(h).tone(t, 196 / size, 0.13, 0.13, { type: 'sawtooth', to: 262 / size, at: 0.012, rel: 0.05, lp: [1500, 900] }).noise(t, 0.05, 0.07, { f: 1500, q: 1 }).tone(t + 0.16, 784, 0.04, 0.08, { type: 'triangle', at: 0.002 }).tone(t + 0.23, 784, 0.05, 0.09, { type: 'triangle', at: 0.002 }); },
    startled(t, { size = 1 } = {}, h) { G(h, { prio: 1 }).tone(t, 420 / size, 0.16, 0.08, { type: 'sawtooth', to: 250 / size, at: 0.01, rel: 0.08, lp: [1700, 800] }); },
    /** Somewhere, a crew has set light to something. */
    burnt(t, d, h) { const g = G(h, { wet: 0.4, prio: 1 }); g.noise(t, 3.4, 0.4, { f: 90, to: 320, q: 0.6, type: 'lowpass', at: 1.2, rel: 1.8 }); for (let k = 0; k < 8; k++) g.noise(t + 0.6 + rand() * 2.4, 0.05, 0.16, { f: 600, q: 1 }); },

    // ---------------------------------------------------------------- the air's own creatures
    // a rook: a rough low caw. rough is a waver faster than the ear can follow
    // (one that's coming down on her, `foe`, calls twice first, and in front of the rest of the sky)
    rook(t, d, h) { const on = !!d?.foe, g = G(h, on ? {} : { to: 'air', prio: 0 }), f = (on ? 340 : 300) * wob(0.12), n = on ? 2 : 1 + Math.floor(rand() * 3); for (let k = 0; k < n; k++) for (const [m, v] of [[1.02, 0.12], [2.01, 0.06]]) g.tone(t + k * (on ? 0.4 : 0.52), f * m, 0.34, v * (on ? 1.8 : 1), { type: 'sawtooth', to: f * m * 0.82, at: 0.03, rel: 0.14, vib: [47, 240], lp: [2300, 1300] }); },
    // a jackdaw: short, bright, twice
    daw(t, d, h) { const g = G(h, { to: 'air', prio: 0 }), f = 980 * wob(0.12), n = 1 + Math.floor(rand() * 3); for (let k = 0; k < n; k++) g.tone(t + k * 0.21, f, 0.085, 0.1, { type: 'sawtooth', to: f * 0.62, at: 0.008, rel: 0.035, vib: [61, 160], lp: [4200, 2200] }).noise(t + k * 0.21, 0.05, 0.04, { f: 3000, q: 2 }); },
    // a small bird in the hedge: a thread of notes, never the same twice
    bird(t, d, h) { if (d?.kind && C[d.kind]) { C[d.kind](t, d, h); return; } const g = G(h, { to: 'air', prio: 0 }); let s = 0; for (let k = 0, n = 4 + Math.floor(rand() * 6); k < n; k++) { const f = 2700 + rand() * 2600, l = 0.045 + rand() * 0.11; g.tone(t + s, f, l, 0.03, { to: f * wob(0.22), at: 0.012, rel: l * 0.4 }); s += l * (1.05 + rand() * 0.6); } },
    // at dusk they all come home and none of them agree about it
    roost(t, d, h) { for (let k = 0; k < 6; k++) C.rook(t + k * 0.55 * wob(0.4), d, { ...h, pan: rand() - 0.5 }); },
    thunder(t, { far = 0.5 } = {}) {
      const g = group({ to: 'air', wet: 0.3, prio: 1 }), v = 1.1 - 0.75 * far, l = 3 + 1.6 * far;
      if (far < 0.4) g.noise(t, 0.16, 0.36 * v, { f: 2400, to: 700, q: 0.5, at: 0.003 }).noise(t + 0.09, 0.2, 0.26 * v, { f: 1200, to: 400, q: 0.6 });
      g.noise(t, l, 0.62 * v, { f: 260 - 120 * far, to: 70, q: 0.5, type: 'lowpass', at: 0.05 + far * 0.6, rel: l * 0.7 });
      for (let k = 0; k < 3; k++) g.noise(t + 0.5 + k * 0.7 * wob(0.4), 0.8, 0.34 * v, { f: 190 - 80 * far, to: 80, q: 0.7, type: 'lowpass', at: 0.25, rel: 0.45 });
    },
    owl(t, d, h) { const g = G(h, { to: 'air', prio: h?.prio ?? 0, wet: 0.3 }); g.tone(t, M(2), 0.55, 0.07, { to: M(1.9), at: 0.08, rel: 0.25 }); for (let k = 0; k < 3; k++) g.tone(t + 1.7 + k * 0.17, M(1.9), 0.12, 0.045, { at: 0.03, rel: 0.05 }); g.tone(t + 2.24, M(2.05), 0.95, 0.07, { to: M(1.8), at: 0.06, rel: 0.5, vib: [7, 35, 0.2] }); },
    cricket(t, d, h) { const g = G(h, { to: 'air', prio: 0 }); for (let k = 0, n = 3 + Math.floor(rand() * 4); k < n; k++) for (let j = 0; j < 3; j++) g.tone(t + k * 0.36 + j * 0.034, 4300, 0.022, 0.012, { at: 0.006, rel: 0.012 }); },
    croak(t, d, h) { G(h, { to: 'air', prio: 0 }).tone(t, 168 * wob(0.1), 0.36, 0.1, { type: 'sawtooth', to: 130, at: 0.03, rel: 0.12, vib: [38, 300], lp: [1500, 800] }); }, // the heron
    drip(t, d, h) { const f = 760 + rand() * 900, g = G(h, { to: 'air', prio: 0, wet: 0.35 }); g.tone(t, f, 0.055, 0.1, { to: f * 1.7, at: 0.003 }); if (rand() < 0.35) g.tone(t + 0.13, f * 0.8, 0.04, 0.04, { to: f * 1.3, at: 0.003 }); },
    creak(t, d, h) { const f = 90 + rand() * 90; G(h, { to: 'air', prio: 0 }).tone(t, f, 0.5 + rand() * 0.6, 0.05, { type: 'sawtooth', to: f * wob(0.25), at: 0.2, rel: 0.25, vib: [9 + rand() * 9, 130], lp: [900, 500] }); },
    knock(t, d, h) { const g = G(h, { to: 'air', prio: 0 }), f = 330 * wob(0.3); g.tone(t, f, 0.05, 0.06, { type: 'triangle', to: f * 0.8, at: 0.002 }); if (rand() < 0.5) g.tone(t + 0.09, f * 1.2, 0.04, 0.035, { type: 'triangle', at: 0.002 }); },
    pick(t, d, h) { const g = G(h, { to: 'air', prio: 0, wet: 0.6 }); for (let k = 0, n = 2 + Math.floor(rand() * 4); k < n; k++) g.tone(t + k * 0.62 * wob(0.05), M(8.4), 0.12, 0.022, { type: 'triangle', at: 0.002 }).noise(t + k * 0.62, 0.02, 0.03, { f: 2600, q: 1.5 }); },
    paddle(t, { k = 0 } = {}, h) { const g = G(h, { to: 'air', prio: 0 }); g.noise(t, 0.4, 0.2 * wob(0.2), { f: 900, to: 260, q: 0.6, type: 'lowpass', at: 0.05 }).noise(t + 0.05, 0.28, 0.045, { f: 2100, to: 1100, q: 0.7, at: 0.06 }); if (k % 4 === 0) g.tone(t + 0.3, 118 * wob(0.05), 0.55, 0.06, { type: 'sawtooth', to: 96, at: 0.2, rel: 0.25, vib: [13, 90], lp: [800, 420] }); },
    pop(t, d, h) { G(h, { to: 'air', prio: 0 }).noise(t, 0.03, 0.2, { f: 1800 + rand() * 1600, q: 2 }).noise(t + 0.01, 0.12, 0.05, { f: 300, type: 'lowpass' }); },
    /** Four strokes and a bar: somebeast at a camp keeping count. */
    count(t, d, h) { for (let k = 0; k < 5; k++) P.tick(t + k * 0.52, k, 0.8, { ...h, to: 'air', prio: 0 }); },

    /** A way in the dark, from one place to another: two seconds, and what she'd hear in it. kind: 'drip', 'breath', 'rope' or
     *  'stair'; up: whether she's climbing. */
    dark(t, { kind = 'breath', up } = {}, h) {
      const g = G(h, { wet: kind === 'breath' ? 0.1 : 0.4 });
      if (kind === 'drip') { g.noise(t, 1.9, 0.09, { f: 160, q: 0.8, type: 'lowpass', at: 0.6, rel: 0.9 }); [[0.18, 1180], [0.74, 860], [0.87, 700], [1.46, 1010]].forEach(([s, f], k) => g.tone(t + s, f * wob(0.06), 0.06, 0.11 - 0.015 * k, { to: f * 1.7, at: 0.003 })); for (const s of [0, 0.52, 1.06]) g.noise(t + s, 0.11, 0.07, { f: 520, to: 300, q: 0.7, at: 0.02 }); }
      else if (kind === 'rope') for (let k = 0; k < 4; k++) { const s = k * 0.46 * wob(0.05); g.noise(t + s, 0.055, 0.17, { f: 950 * wob(0.2), q: 0.9 }).tone(t + s + 0.06, (up ? 88 + k * 5 : 108 - k * 5), 0.3, 0.07, { type: 'sawtooth', to: up ? 116 + k * 4 : 84, at: 0.08, rel: 0.12, vib: [15, 120], lp: [900, 420] }); }
      else if (kind === 'stair') for (let k = 0; k < 5; k++) { const s = k * 0.38 * wob(0.05), v = 1 - 0.13 * k, f = up ? 104 + k * 5 : 128 - k * 7; g.tone(t + s, f, 0.09, 0.17 * v, { to: f * 0.66, at: 0.003 }).noise(t + s, 0.05, 0.16 * v, { f: 640 * wob(0.2), q: 0.8, type: 'lowpass' }).noise(t + s + 0.03, 0.07, 0.03 * v, { f: 2300, q: 0.8, at: 0.02 }); }
      else g.noise(t + 0.05, 0.62, 0.1, { f: 950, to: 1500, q: 1.3, at: 0.34, rel: 0.2 }).noise(t + 0.95, 0.95, 0.13, { f: 760, to: 430, q: 1.3, at: 0.14, rel: 0.7 }).noise(t + 0.4, 0.5, 0.045, { f: 1900, to: 2600, q: 0.7, at: 0.2, rel: 0.2 });
    },
    /** A belly with nothing in it. */
    rumble(t, d, h) { const g = G(h, { to: 'air', prio: 1 }), f = 74 * wob(0.12); g.tone(t, f, 0.55, 0.2, { type: 'sawtooth', to: f * 1.5, at: 0.16, rel: 0.2, vib: [12, 190], lp: [420, 620] }).tone(t + 0.5, f * 1.35, 0.6, 0.17, { type: 'sawtooth', to: f * 0.8, at: 0.1, rel: 0.35, vib: [17, 210], lp: [560, 260] }); for (const s of [0.34, 0.47, 0.86]) g.tone(t + s, f * 3.1, 0.05, 0.06, { to: f * 4.4, at: 0.006 }); },

    // ---------------------------------------------------------------- small things, near by, and things a long way off
    // What moments.js shows is heard with these, and air() has some of them happen where the beasts are (HEARD, below).
    // wood taking up its weight: slower and lower than a creak
    timber(t, { v = 1, low } = {}, h) { const f = (low ? 62 : 84) * wob(0.12), g = G(h, { to: 'air', prio: 1, wet: 0.2 }); g.tone(t, f, 1.5, 0.11 * v, { type: 'sawtooth', to: f * 1.35, at: 0.5, rel: 0.6, vib: [13, 160], lp: [760, 420] }).tone(t + 0.5, f * 2.6, 0.7, 0.03 * v, { type: 'triangle', to: f * 2.2, at: 0.3, rel: 0.3, vib: [17, 120] }); },
    hinge(t, d, h) { const g = G(h, { to: 'air', prio: 1 }); g.tone(t, 310 * wob(0.1), 0.9, 0.035, { type: 'sawtooth', to: 232, at: 0.3, rel: 0.4, vib: [21, 170], lp: [1500, 700] }); },
    latch(t, d, h) { const g = G(h, { to: 'air', prio: 1, wet: 0.12 }); g.tone(t, 118, 0.16, 0.2, { to: 82, at: 0.003 }).noise(t, 0.05, 0.12, { f: 480, q: 0.7, type: 'lowpass' }).tone(t + 0.13, 1250, 0.03, 0.03, { type: 'triangle', at: 0.002 }).noise(t + 0.13, 0.02, 0.06, { f: 2600, q: 2 }); },
    // steel on flint, and the wick taking it
    strikelight(t, d, h) { const g = G(h, { to: 'air', prio: 0 }); g.noise(t, 0.03, 0.1, { f: 4200, q: 1.6 }).noise(t + 0.3, 0.035, 0.12, { f: 3900, q: 1.6 }).noise(t + 0.36, 0.5, 0.05, { f: 500, to: 1100, q: 0.7, at: 0.12, rel: 0.3 }); },
    // one of Tally's lamps, or a knife on a stick: always the same
    tick(t, d, h) { P.tick(t, 0, 0.9, { ...h, to: 'air', prio: 0 }); },
    tally(t, { k = 0 } = {}, h) { P.tick(t, k, 2, { ...h, to: 'fx', prio: 2 }); },
    wheel(t, d, h) { const g = G(h, { to: 'air', prio: 1, wet: 0.2 }); for (let k = 0; k < 4; k++) { const f = 52 * wob(0.15); g.tone(t + 0.3 + k * 2.1, f, 1.7, 0.16, { type: 'sawtooth', to: f * (k % 2 ? 0.8 : 1.3), at: 0.6, rel: 0.7, vib: [7 + k, 190], lp: [520, 300] }); } g.tone(t + 0.1, 96, 0.3, 0.14, { to: 60, at: 0.01 }); },
    // the stones at the mill, turned by paw at that hour: two knocks and the rumble after, that carry
    millknock(t, d, h) { const g = G(h, { to: 'air', prio: 1, wet: 0.3 }); for (let k = 0; k < 2; k++) g.tone(t + k * 0.62, 104 - k * 9, 0.34, 0.34, { to: 66, at: 0.004 }).noise(t + k * 0.62, 0.06, 0.16, { f: 420, q: 0.8, type: 'lowpass' }).tone(t + k * 0.62, 262, 0.07, 0.06, { type: 'triangle', to: 220, at: 0.002 }); g.noise(t + 1.1, 1.5, 0.12, { f: 150, to: 95, q: 1.1, at: 0.4, rel: 0.9 }); },
    thud(t, d, h) { G(h, { to: 'air', prio: 1 }).tone(t, 150, 0.1, 0.13, { to: 74, at: 0.003 }).noise(t, 0.05, 0.12, { f: 520, q: 0.6, type: 'lowpass' }).noise(t + 0.02, 0.16, 0.03, { f: 2600, q: 0.6, at: 0.02 }); },
    // wings: n birds of them, all at once and then thinning
    flutter(t, { n = 6, size = 1 } = {}, h) { const g = G(h, { to: 'air', prio: 1 }), m = Math.min(11, 3 + n); for (let k = 0; k < m; k++) { const s = (k / m) ** 1.5 * (0.5 + n * 0.09); g.noise(t + s + rand() * 0.04, 0.05 + 0.05 * size, 0.13 * (1 - 0.65 * k / m), { f: (1150 / (0.4 + size * 0.6)) * wob(0.25), q: 0.8, at: 0.014, rel: 0.03 }); } },
    rustle(t, d, h) { const g = G(h, { to: 'air', prio: 0 }); for (let k = 0; k < 3; k++) g.noise(t + k * 0.11 * wob(0.3), 0.12, 0.06, { f: 2400 * wob(0.3), q: 0.7, at: 0.03, rel: 0.06 }); },
    leaves(t, { n = 6 } = {}, h) { const g = G(h, { to: 'air', prio: 0 }); g.noise(t, 0.35 * n * 0.5, 0.035, { f: 2100, to: 3300, q: 0.5, at: 0.5, rel: 0.8 }); for (let k = 0; k < n; k++) g.noise(t + 0.3 + rand() * n * 0.24, 0.05, 0.05, { f: 3400 * wob(0.3), q: 1.4, at: 0.01 }); },
    // the weight of a hill, moving on a stone
    stone(t, d, h) { const g = G(h, { to: 'air', prio: 1, wet: 0.5 }); g.noise(t, 1.3, 0.22, { f: 130, to: 84, q: 1.4, at: 0.35, rel: 0.7 }).tone(t + 1.1, 71, 0.42, 0.28, { to: 47, at: 0.006 }).noise(t + 1.1, 0.07, 0.1, { f: 300, q: 0.8, type: 'lowpass' }); },
    pebbles(t, { n = 5, v = 1 } = {}, h) { const g = G(h, { to: 'air', prio: 0, wet: 0.2 }); let s = 0; for (let k = 0; k < n; k++) { g.tone(t + s, 1500 * wob(0.35), 0.03, 0.045 * v * (1 - 0.09 * k), { type: 'triangle', at: 0.002 }).noise(t + s, 0.018, 0.07 * v, { f: 2700 * wob(0.3), q: 1.6 }); s += 0.07 + rand() * 0.16; } },
    nut(t, { n = 2 } = {}, h) { const g = G(h, { to: 'air', prio: 0 }); let s = 0; for (let k = 0; k < n; k++) { g.tone(t + s, 520 * wob(0.12), 0.045, 0.1 * 0.7 ** k, { type: 'triangle', to: 400, at: 0.002 }).noise(t + s, 0.02, 0.07 * 0.7 ** k, { f: 1500, q: 1.6 }); s += 0.2 * 0.72 ** k; } },
    scurry(t, { n = 7, big } = {}, h) { const g = G(h, { to: 'air', prio: 0, wet: big ? 0.35 : 0 }); for (let k = 0; k < Math.min(18, n); k++) { const s = k * 0.105 * wob(0.12); if (big) g.tone(t + s, 128 * wob(0.12), 0.07, 0.13, { to: 80, at: 0.003 }); g.noise(t + s, 0.035, 0.085, { f: (big ? 420 : 1500) * wob(0.2), q: 0.9, at: 0.003 }); } },
    /** Somebeast walking who can't be seen: n steps. */
    tread(t, { n = 1, far } = {}, h) { const g = G(h, { to: 'air', prio: 1, wet: far ? 0.35 : 0.05 }); for (let k = 0; k < n; k++) g.tone(t + k * 0.62, 98 * wob(0.08), 0.08, 0.13, { to: 66, at: 0.004 }).noise(t + k * 0.62, 0.09, 0.075, { f: 900 * wob(0.2), q: 0.7, at: 0.012 }); },
    /** The picks: a run of them, a stop (somebeast's listening), and then they take it up again. */
    picks(t, d, h) { C.pick(t, d, h); C.pick(t + 7.4, d, h); C.pick(t + 9.7, d, h); },
    bellows(t, d, h) { const g = G(h, { to: 'air', prio: 0, wet: 0.2 }); for (let k = 0; k < 3; k++) g.noise(t + k * 3.3, 1.7, 0.1, { f: 210, to: 560, q: 0.7, at: 0.8, rel: 0.8 }).noise(t + k * 3.3 + 1.8, 1.1, 0.045, { f: 420, to: 190, q: 0.7, at: 0.3, rel: 0.7 }); },
    geese(t, d, h) { const g = G(h, { to: 'air', prio: 0, wet: 0.25 }); for (let k = 0, n = 1 + Math.floor(rand() * 3); k < n; k++) { const f = (k % 2 ? 470 : 390) * wob(0.08), s = k * 0.24 + rand() * 0.06; g.tone(t + s, f, 0.17, 0.075, { type: 'sawtooth', to: f * 1.22, at: 0.02, rel: 0.07, lp: [1700, 1100] }); } },
    swifts(t, d, h) { const g = G(h, { to: 'air', prio: 0 }); for (let k = 0; k < 2; k++) g.tone(t + k * 0.12, 5200 * wob(0.05), 0.75, 0.016, { type: 'triangle', to: 4300, at: 0.1, rel: 0.4, vib: [27, 90] }); },
    bookfall(t, d, h) { G(h, { to: 'air', prio: 1, wet: 0.3 }).tone(t, 132, 0.18, 0.24, { to: 70, at: 0.003 }).noise(t, 0.09, 0.26, { f: 640, q: 0.6, type: 'lowpass' }).noise(t + 0.05, 0.22, 0.05, { f: 2500, to: 1500, q: 0.7, at: 0.03 }).noise(t + 0.34, 0.28, 0.035, { f: 3200, to: 2200, q: 0.8, at: 0.1 }); },
    // a page turned: lifted, over, and smoothed down with a paw
    page(t, d, h) { const g = G(h, { to: 'air', prio: 1 }); g.noise(t, 0.12, 0.045, { f: 3300, q: 0.8, at: 0.05, rel: 0.05 }).noise(t + 0.16, 0.32, 0.085, { f: 1700, to: 4200, q: 0.75, at: 0.16, rel: 0.12 }).noise(t + 0.52, 0.05, 0.06, { f: 900, q: 0.8 }).noise(t + 0.78, 0.5, 0.022, { f: 2400, to: 1500, q: 0.8, at: 0.18, rel: 0.25 }); },
    cloth(t, d, h) { G(h, { to: 'air', prio: 1 }).noise(t, 0.3, 0.075, { f: 750, to: 1500, q: 0.7, at: 0.12, rel: 0.14 }).noise(t + 0.34, 0.24, 0.05, { f: 1300, to: 700, q: 0.7, at: 0.08, rel: 0.12 }); },
    /** The fire, or the wood of the house, settling. */
    settle(t, d, h) { const g = G(h, { to: 'air', prio: h?.prio ?? 1 }); g.noise(t, 0.04, 0.24, { f: 2300, q: 1.4 }).tone(t + 0.06, 180, 0.09, 0.12, { type: 'triangle', to: 110, at: 0.003 }).noise(t + 0.09, 0.42, 0.075, { f: 950, to: 380, q: 0.7, at: 0.03, rel: 0.25 }); for (let k = 0; k < 4; k++) g.noise(t + 0.25 + rand() * 0.8, 0.012, 0.12, { f: 3300 * wob(0.3), q: 2 }); },
    spoon(t, d, h) { const g = G(h, { to: 'air', prio: 0 }), f = 930 * wob(0.06); for (let k = 0, n = 2 + Math.floor(rand() * 2); k < n; k++) g.tone(t + k * 0.27 * wob(0.15), f * wob(0.02), 0.13, 0.04, { type: 'triangle', at: 0.002 }).noise(t + k * 0.27, 0.02, 0.03, { f: 2100, q: 1.4 }).noise(t + k * 0.27 + 0.03, 0.2, 0.018, { f: 700, to: 1100, q: 1, at: 0.08, rel: 0.1 }); },
    ladle(t, d, h) { const g = G(h, { to: 'air', prio: 1, wet: 0.25 }); for (let k = 0; k < 3; k++) g.tone(t + k * 0.36, 620, 0.5, 0.075, { at: 0.002 }).tone(t + k * 0.36, 1490, 0.28, 0.035, { at: 0.002 }).noise(t + k * 0.36, 0.02, 0.05, { f: 2400, q: 1.2 }); },
    pour(t, d, h) { G(h, { to: 'air', prio: 1 }).noise(t, 3.9, 0.055, { f: 3300, to: 2500, q: 0.7, at: 0.3, rel: 1.4 }).noise(t, 3.6, 0.03, { f: 5200, q: 1.2, at: 0.4, rel: 1.2, of: 'crackle' }); },
    bucket(t, { down } = {}, h) { const g = G(h, { to: 'air', prio: 1, wet: 0.45 }); for (let k = 0; k < 6; k++) g.tone(t + k * 0.62 * wob(0.1), (down ? 210 - k * 8 : 170 + k * 9) * wob(0.04), 0.26, 0.045, { type: 'sawtooth', to: down ? 180 : 215, at: 0.07, rel: 0.12, vib: [15, 120], lp: [900, 600] }); g.tone(t + (down ? 3.9 : 0.1), 124, 0.16, 0.16, { to: 84, at: 0.003 }); },
    plip(t, { low } = {}, h) { const f = (low ? 340 : 520) * wob(0.2), g = G(h, { to: 'air', prio: 0, wet: 0.12 }); g.tone(t, f, 0.09, 0.11, { to: f * 1.9, at: 0.004 }).noise(t, 0.12, 0.04, { f: 1200, to: 700, q: 0.7, at: 0.01 }); },
    // a kingfisher: one thin note, twice
    peep(t, d, h) { const g = G(h, { to: 'air', prio: 1 }); for (let k = 0; k < 2; k++) g.tone(t + k * 0.24, 6100, 0.13, 0.03, { to: 5300, at: 0.012, rel: 0.05 }); },
    lark(t, { t: s0 = 0 } = {}, h) { const g = G(h, { to: 'air', prio: 0 }); let s = 0; for (let k = 0; k < 15; k++) { const f = 2900 + 1500 * Math.abs(Math.sin(k * 1.7 + s0)) * wob(0.1); g.tone(t + s, f, 0.07, 0.028, { to: f * wob(0.16), at: 0.01, rel: 0.03 }); s += 0.11 + rand() * 0.07; } },
    earth(t, d, h) { G(h, { to: 'air', prio: 0 }).noise(t, 0.22, 0.13, { f: 340, to: 620, q: 0.8, at: 0.07, rel: 0.1 }).noise(t + 0.13, 0.14, 0.035, { f: 1800, q: 0.9, at: 0.03 }); },
    ember(t, d, h) { const g = G(h, { to: 'air', prio: 0 }); g.noise(t, 4.6, 0.07, { f: 260, to: 520, q: 0.6, at: 1.8, rel: 2 }); for (let k = 0; k < 12; k++) g.noise(t + 0.5 + k * 0.36 * wob(0.12), 0.014, 0.12, { f: 2900 * wob(0.3), q: 2 }); },
    snowfall(t, d, h) { G(h, { to: 'air', prio: 1 }).noise(t, 0.22, 0.2, { f: 300, q: 0.6, type: 'lowpass', at: 0.02 }).noise(t + 0.05, 0.5, 0.045, { f: 1500, to: 900, q: 0.8, at: 0.05, rel: 0.35 }); },
    // the tune, on one string, by somebeast who has it nearly: a wrong note, a go back, and then not
    offkey(t, d, h) { const o = { ...h, to: 'air', prio: 1 }; let s = 0; for (const [n, l, c = 1] of [[4, 0.8], [3, 0.4], [4, 0.45], [6, 0.7, 0.965], [6, 0.5], [5, 0.75], [4, 0.45], [2, 0.5, 1.05], [2, 0.35], [3, 0.5]]) { P.fiddle(t + s, note(n) * c, l * 0.95, 0.95, o); s += l * (1.02 + rand() * 0.14); } },
    // the tune as she half wakes to it: hummed, by somebeast with their paws full, and with holes in it
    hum(t, d, h) { const g = G(h, { to: 'air', prio: 1, wet: 0.2 }); let s = 0; for (const [n, l, on = 1] of [[4, 0.95], [3, 0.5], [4, 0.5, 0], [6, 0.8], [5, 0.5, 0], [4, 0.55], [2, 0.5], [3, 1.2]]) { if (on) { const f = note(n) * wob(0.004); g.tone(t + s, f * 0.985, l * 0.96, 0.095, { type: 'triangle', to: f, at: 0.09, rel: l * 0.4, vib: [4.6, 14, 0.3], lp: [760] }).tone(t + s, f * 2, l * 0.9, 0.014, { at: 0.12, rel: l * 0.4 }).noise(t + s, l * 0.9, 0.006, { f: f * 3, q: 1.2, at: 0.08, rel: 0.2 }); } s += l; } },
    // Brackwater, on the road to the Library at midsummer with the rushes: low, a little under the note, and very pleased. He makes it up as he goes, so it's no tune twice.
    badsong(t, d, h) {
      const g = G(h, { to: 'air', prio: 1, wet: 0.12 }), WALK = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2]; let s = 0, n = 2;
      for (let p = 0; p < 3; p++) {
        for (let k = 0, m = 4 + Math.floor(rand() * 2) * 2; k <= m; k++) {
          const last = k === m, l = last ? 0.95 : k % 2 ? 0.2 : 0.4; n = last ? (p === 1 ? 3 : 0) : Math.max(0, Math.min(5, n + [-2, -1, -1, 1, 1, 2][Math.floor(rand() * 6)]));
          const f = MERCY / 2 * WALK[n] * 0.972 * wob(0.008);
          g.tone(t + s, f * 0.93, l * 0.94, 0.17, { type: 'triangle', to: f, at: 0.045, rel: l * 0.35, vib: [5.2, last ? 26 : 9, 0.15], lp: [900] }).tone(t + s, f * 1.87, l * 0.9, 0.055, { type: 'sawtooth', to: f * 2, at: 0.05, rel: l * 0.35, lp: [760] }).noise(t + s, 0.06, 0.03, { f: 320, q: 1, at: 0.02 });
          s += l;
        }
        g.noise(t + s + 0.1, 0.26, 0.03, { f: 700, to: 1100, q: 1.2, at: 0.14, rel: 0.08 }); s += 0.46; // a breath, and on
      }
    },
    // A barrow, going by: its one wheel over the ruts, and the axle asking for fat. n: how many turns of it, turn: how long each is.
    barrow(t, { n = 2, turn = 0.92 } = {}, h) {
      const g = G(h, { to: 'air', prio: 1 }), T = turn; g.noise(t, n * T, 0.24, { f: 210, q: 0.8, type: 'lowpass', at: 0.15, rel: 0.25 }).noise(t, n * T, 0.12, { f: 1300, q: 0.7, at: 0.15, rel: 0.25, of: 'crackle' });
      for (let k = 0; k < n; k++) { const f = 1180 * wob(0.05); g.tone(t + k * T + 0.1, f, 0.21, 0.03, { type: 'sawtooth', to: f * 1.24, at: 0.07, rel: 0.09, lp: [3000] }).tone(t + k * T + 0.52, f * 0.8, 0.15, 0.02, { type: 'sawtooth', to: f * 0.7, at: 0.05, rel: 0.07, lp: [2600] }).tone(t + k * T + 0.3 * wob(0.6), 120, 0.07, 0.16, { type: 'triangle', to: 74, at: 0.003 }); }
    },
    // a post drawn out of the ground: it strains, the earth sucks at it, and it's out. stays: it isn't, this time
    post(t, { stays } = {}, h) {
      const g = G(h, { to: 'air', prio: 1 }); g.tone(t, 92, 0.62, 0.07, { type: 'sawtooth', to: 146, at: 0.25, rel: 0.1, vib: [14, 170], lp: [620, 1100] }).noise(t + 0.3, 0.42, 0.16, { f: 260, to: 760, q: 1.6, at: 0.3, rel: 0.05 });
      if (stays) { g.tone(t + 0.74, 104, 0.09, 0.14, { to: 62, at: 0.004 }).noise(t + 0.74, 0.06, 0.12, { f: 340, q: 0.8, type: 'lowpass' }); return; }
      g.tone(t + 0.72, 176, 0.1, 0.26, { to: 74, at: 0.002 }).noise(t + 0.72, 0.08, 0.3, { f: 600, q: 0.8, type: 'lowpass' }); for (let k = 0; k < 7; k++) g.noise(t + 0.82 + k * 0.05 * wob(0.5), 0.018, 0.09 * 0.85 ** k, { f: 1400 * wob(0.4), q: 1.5 }); // out, and the earth that came with it
    },
    // a fire at the bottom of a well, heard from the top: mostly the well
    wellfire(t, d, h) { const g = G(h, { to: 'air', prio: 0, wet: 0.9 }); g.noise(t, 0.03, 0.26, { f: 1050 + rand() * 700, q: 1.8 }).tone(t + 0.012, 190 * wob(0.2), 0.09, 0.05, { type: 'triangle', to: 140, at: 0.003 }); if (rand() < 0.4) g.noise(t + 0.16 + rand() * 0.2, 0.02, 0.15, { f: 1500, q: 2 }); },
    // a heap of pots, pans and other beasts' dinners, going over
    heap(t, d, h) {
      const g = G(h, { prio: 1, wet: 0.18 }); g.noise(t, 1.1, 0.12, { f: 340, to: 200, q: 0.6, type: 'lowpass', at: 0.3, rel: 0.5 });
      for (let k = 0; k < 13; k++) { const s = 0.1 + 1.25 * (k / 13) ** 0.8 * wob(0.12), v = k > 10 ? 0.5 : 1, pot = k % 3; if (pot === 2) g.tone(t + s, 190 * wob(0.3), 0.09, 0.2 * v, { type: 'triangle', to: 96, at: 0.002 }).noise(t + s, 0.05, 0.14 * v, { f: 700, q: 0.8 }); else for (const [m, u] of [[1, 0.06], [2.71, 0.034], [4.2, 0.018]]) g.tone(t + s, (pot ? 610 : 430) * m * wob(0.03), 0.24, u * v, { type: 'triangle', at: 0.002 }); }
      for (let k = 0; k < 7; k++) g.tone(t + 1.65 + 0.42 * (1 - 0.72 ** k), 742, 0.16, 0.05 * 0.8 ** k, { type: 'triangle', at: 0.002 }); // and one lid, that takes its time
    },
    // and everybeast who's watching: they all breathe in, and then there isn't a sound
    aghast(t, { n = 5 } = {}, h) { for (let k = 0; k < n; k++) G({ ...h, pan: (h?.pan || 0) + (k / Math.max(1, n - 1) - 0.5) * 0.5 }, { to: 'fx', prio: 1, wet: 0.06 }).noise(t + k * 0.045 * wob(0.5), 0.34 * wob(0.2), 0.05, { f: 900 * wob(0.3), to: 2300 * wob(0.2), q: 2, at: 0.22, rel: 0.05 }); A.hush('air', t + 0.3, 0.12, 2.6, 1.4); A.hush('music', t + 0.3, 0.2, 2.6, 1.4); },
    // ---- the year, once it's going round again. A bee, about its business; a cuckoo, a long way off; a blackbird at
    // either end of the day; and in autumn, when the rest have stopped, a robin.
    bee(t, d, h) { const g = G(h, { to: 'air', prio: 0 }), f = 212 * wob(0.1), a = 0.9 + rand() * 0.7, o = { type: 'sawtooth', at: 0.35, rel: 0.3, lp: [900] }; g.tone(t, f, a, 0.045, { ...o, to: f * 0.94, vib: [6, 45] }); const s = t + a + 0.35 + rand() * 0.7; g.tone(s, f * 1.03, 1.1, 0.05, { ...o, to: f * 1.12, at: 0.1, rel: 0.8, vib: [5, 40] }); },
    cuckoo(t, d, h) { const g = G(h, { to: 'air', prio: 0, wet: 0.35 }), f = 655 * wob(0.02); for (let k = 0, n = 3 + Math.floor(rand() * 4); k < n; k++) g.tone(t + k * 1.18, f, 0.17, 0.08, { type: 'triangle', to: f * 0.985, at: 0.03, rel: 0.06, lp: [1400] }).tone(t + k * 1.18 + 0.34, f * 0.835, 0.28, 0.075, { type: 'triangle', to: f * 0.82, at: 0.04, rel: 0.12, lp: [1300] }); },
    blackbird(t, d, h) { const g = G(h, { to: 'air', prio: 0, wet: 0.2 }); let s = 0; for (let p = 0, m = 2 + Math.floor(rand() * 2); p < m; p++) { for (let k = 0, n = 3 + Math.floor(rand() * 3); k < n; k++) { const f = 1500 + rand() * 1000, l = 0.12 + rand() * 0.2; g.tone(t + s, f, l, 0.05, { to: f * (1 + (rand() - 0.45) * 0.3), at: 0.02, rel: l * 0.4 }); s += l * 1.1; } for (let k = 0; k < 4; k++) { g.tone(t + s, 3800 * wob(0.25), 0.04, 0.014, { at: 0.006 }); s += 0.05; } s += 1 + rand() * 0.8; } },
    robin(t, d, h) { const g = G(h, { to: 'air', prio: 0, wet: 0.14 }); let s = 0; for (let p = 0, m = 2 + Math.floor(rand() * 2); p < m; p++) { let f = 5200 * wob(0.12); g.tone(t + s, f, 0.42, 0.022, { to: f * 0.96, at: 0.08, rel: 0.2 }); s += 0.45; for (let k = 0, n = 5 + Math.floor(rand() * 5); k < n; k++) { f *= 0.9 + rand() * 0.09; const l = 0.05 + 0.05 * rand(); g.tone(t + s, f, l, 0.026, { to: f * wob(0.12), at: 0.01, rel: l * 0.5 }); s += l * 1.15; } s += 1.3 + rand() * 1.4; } },
    // ---- the hungriest of them, with a loaf in both hands: no manners at all, a swallow, and a breath got in through the nose
    wolfed(t, d, h) {
      const g = G(h, { to: 'air', prio: 1, wet: 0.08 }); let s = 0;
      for (let k = 0; k < 8; k++) { g.noise(t + s, 0.07, 0.12, { f: 760 * wob(0.25), q: 1.3, at: 0.012 }).noise(t + s + 0.06, 0.04, 0.07, { f: 1900 * wob(0.25), q: 1.6 }); s += 0.17 * wob(0.2) + (k === 4 ? 0.12 : 0); }
      g.tone(t + s + 0.04, 250, 0.13, 0.12, { to: 118, at: 0.02 }).noise(t + s + 0.34, 0.26, 0.07, { f: 900, to: 1700, q: 2.2, at: 0.16, rel: 0.05 });
    },
    // an acorn on boards: it goes round and round on its cup, slower and slower, and it's still
    trundle(t, d, h) { const g = G(h, { to: 'air', prio: 1, wet: 0.1 }); let s = 0; for (let k = 0; k < 13; k++) { const v = 0.93 ** k; g.tone(t + s, 460 * wob(0.05) * (k % 2 ? 1 : 0.86), 0.035, 0.085 * v, { type: 'triangle', to: 380, at: 0.002 }).noise(t + s, 0.016, 0.05 * v, { f: 1400, q: 1.6 }); s += 0.052 * 1.1 ** k * wob(0.08); } g.noise(t, s, 0.03, { f: 210, q: 1.4, at: 0.02, rel: s * 0.6 }); },
    // the magpie, who has seen something: twice under his breath, and then he asks for it
    wants(t, d, h) { const g = G(h, { to: 'air', prio: 1, wet: 0.12 }); for (const s of [0, 0.13]) g.noise(t + s, 0.05, 0.16, { f: 1700 * wob(0.05), q: 2.6 }).tone(t + s, 720, 0.045, 0.05, { type: 'sawtooth', to: 560, at: 0.003, lp: [2600] }); g.tone(t + 0.36, 640, 0.27, 0.06, { type: 'sawtooth', to: 1180, at: 0.05, rel: 0.08, vib: [27, 90], lp: [2300] }).noise(t + 0.36, 0.24, 0.045, { f: 1500, to: 2500, q: 2.4, at: 0.05, rel: 0.07 }); },
    // a rope let down: it runs over whatever holds it, and the end of it comes to the ground. short: her own, thrown over and pulled tight
    letdown(t, { short } = {}, h) {
      const g = G(h, { to: 'air', prio: 1, wet: 0.12 }), l = short ? 0.42 : 1.25; g.noise(t, l, 0.075, { f: 1500, to: 820, q: 0.9, at: 0.06, rel: l * 0.35 });
      for (let k = 0, n = short ? 4 : 11; k < n; k++) g.noise(t + 0.04 + l * (k / n) ** 0.85, 0.016, 0.055, { f: 1900 * wob(0.25), q: 1.8 });
      g.noise(t + l, 0.07, 0.15, { f: 420, q: 0.8, type: 'lowpass' }).tone(t + l + 0.12, 104, 0.3, 0.05, { type: 'sawtooth', to: 128, at: 0.09, rel: 0.12, lp: [600] });
    },
    // one bowl between two: out of one pair of paws and into the other, and the spoon goes round in it
    passed(t, d, h) { const g = G(h, { to: 'air', prio: 0, wet: 0.12 }); g.noise(t, 0.2, 0.035, { f: 900, to: 1400, q: 0.7, at: 0.09, rel: 0.09 }).tone(t + 0.24, 392 * wob(0.05), 0.09, 0.1, { type: 'triangle', to: 330, at: 0.002 }).noise(t + 0.24, 0.03, 0.07, { f: 900, q: 1.1 }); for (const [s, v] of [[0.36, 1], [0.43, 0.6], [0.49, 0.35]]) g.tone(t + s, 905, 0.06, 0.035 * v, { type: 'triangle', at: 0.002 }); g.noise(t + 0.8, 0.26, 0.028, { f: 620, to: 980, q: 1.6, at: 0.08, rel: 0.1 }); },
    // the wind across the chalk arch, as it's blown over the neck of a jar: it's Mercy's note, or it nearly is
    sough(t, d, h) { const f = note(0) * wob(0.015), l = 3.4 + rand() * 1.8; G(h, { to: 'air', prio: 0, wet: 0.4 }).noise(t, l, 0.5, { f: f * 0.97, to: f * 1.01, q: 26, at: l * 0.45, rel: l * 0.45 }).noise(t + 0.3, l * 0.8, 0.16, { f: f * 2, q: 22, at: l * 0.4, rel: l * 0.35 }); },
    // a breath of wind going over a meadow nobeast has cut: it comes up on one side of her and goes off on the other
    grasses(t, { way = 1 } = {}, h) { for (let k = 0; k < 5; k++) G({ ...h, pan: way * (k - 2) * 0.32 }, { to: 'air', prio: 0 }).noise(t + k * 0.42 * wob(0.15), 1.3, 0.05 * [0.5, 0.85, 1, 0.8, 0.45][k], { f: 3100 * wob(0.12), to: 4300, q: 0.55, at: 0.55, rel: 0.7 }); },
    // ---- what's heard of a place before it's come to
    mallet(t, d, h) { const g = G(h, { to: 'air', prio: 1, wet: 0.3 }); for (let k = 0; k < 3; k++) g.tone(t + k * 0.58 * wob(0.03), 236, 0.1, 0.18, { type: 'triangle', to: 178, at: 0.002 }).noise(t + k * 0.58, 0.035, 0.14, { f: 900, q: 0.9 }); },
    pans(t, d, h) { const g = G(h, { to: 'air', prio: 1, wet: 0.4 }); for (let k = 0; k < 5; k++) for (const [m, v] of [[1, 0.05], [2.7, 0.03], [4.1, 0.018]]) g.tone(t + k * 0.42, 540 * m * wob(0.02), 0.32, v, { type: 'triangle', at: 0.002 }); },
    drumfeet(t, d, h) { const o = { ...h, to: 'air', prio: 1 }; for (const s of [0, 0.17, 0.34, 0.85, 1.02, 1.19, 1.7]) P.stamp(t + s, 1, o); },
    sticks(t, d, h) { const g = G(h, { to: 'air', prio: 0, wet: 0.15 }); for (let k = 0; k < 4; k++) g.tone(t + k * 0.3 * wob(0.2), 640 * wob(0.12), 0.05, 0.08, { type: 'triangle', to: 520, at: 0.002 }).noise(t + k * 0.3, 0.02, 0.05, { f: 1800, q: 1.6 }); },
    reedcall(t, d, h) { const o = { ...h, to: 'air', prio: 1 }; P.reed(t, note(4), 0.7, 0.8, o); P.reed(t + 0.75, note(2), 1.3, 0.8, o); },
    kee(t, d, h) { const g = G(h, { to: 'air', prio: 1, wet: 0.3 }); g.tone(t, 2050, 1.1, 0.05, { type: 'sawtooth', to: 1280, at: 0.06, rel: 0.6, vib: [34, 60], lp: [3600, 2200] }).tone(t, 2070, 1.1, 0.04, { to: 1290, at: 0.05, rel: 0.6 }); },
    screech(t, d, h) { G(h, { to: 'air', prio: 1, wet: 0.35 }).noise(t, 1.3, 0.13, { f: 2500, to: 1900, q: 2.6, at: 0.25, rel: 0.35 }).tone(t, 1750, 1.2, 0.02, { type: 'sawtooth', to: 1500, at: 0.3, rel: 0.4, vib: [58, 200], lp: [3200] }); },
    boom(t, d, h) { const g = G(h, { to: 'air', prio: 1, wet: 0.35 }); for (let k = 0; k < 3; k++) g.tone(t + k * 1.9, 88, 1.1, 0.24, { to: 80, at: 0.2, rel: 0.6 }).noise(t + k * 1.9 - 0.0, 0.25, 0.03, { f: 420, q: 1.2, at: 0.1 }); },
    cough(t, d, h) { const g = G(h, { to: 'air', prio: 1, wet: 0.15 }); for (let k = 0; k < 3; k++) g.noise(t + k * 0.34 * wob(0.15), 0.13, 0.15 * (1 - k * 0.2), { f: 760, to: 480, q: 1.1, at: 0.008 }).tone(t + k * 0.34, 176, 0.1, 0.07, { type: 'sawtooth', to: 130, at: 0.008, rel: 0.05, lp: [900] }); },
    munch(t, d, h) { const g = G(h, { to: 'air', prio: 0, wet: 0.1 }); for (let k = 0; k < 5; k++) g.noise(t + k * 0.3 * wob(0.1), 0.09, 0.11, { f: 820 * wob(0.25), q: 1.2, at: 0.02 }).noise(t + k * 0.3 + 0.08, 0.05, 0.06, { f: 1700 * wob(0.25), q: 1.4 }); },
    // ---- the gentle way (gentle.js, captains.js). None of it's loud: she's close to it, or it's under something that is
    /** Acorns out of the satchel and down on the ground, one after another, for somebeast. */
    putdown(t, { n = 5 } = {}, h) { const g = G(h, { prio: 1 }); g.noise(t, 0.12, 0.05, { f: 1100, to: 1700, q: 0.8, at: 0.05, rel: 0.05 }); for (let k = 0, s = 0.13; k < n; k++, s += 0.075 + rand() * 0.06) { const f = 470 * wob(0.16); g.tone(t + s, f, 0.04, 0.085 * wob(0.2), { type: 'triangle', to: f * 0.78, at: 0.002 }).noise(t + s, 0.018, 0.06, { f: 1500 * wob(0.2), q: 1.6 }).noise(t + s, 0.04, 0.05, { f: 260, q: 0.6, type: 'lowpass' }); } },
    /** Two seconds of somebeast eating: the shell, and then what's in it. dish: it's out of a bowl, with nothing to crack, and it's scraped at the end. */
    gnawing(t, { size = 1, dish } = {}, h) {
      const g = G(h, { to: 'air', prio: 1, wet: 0.08 }), low = 1 / Math.sqrt(size);
      if (!dish) g.noise(t, 0.016, 0.16, { f: 2900 * wob(0.15), q: 1.1 }).tone(t, 720 * low, 0.03, 0.045, { type: 'triangle', to: 460, at: 0.001 });
      for (let k = 0; k < 7; k++) { const s = 0.2 + k * 0.27 * wob(0.12), v = 1 - k * 0.07; g.noise(t + s, 0.08, 0.1 * v, { f: (dish ? 520 : 860) * low * wob(0.2), q: 1.1, at: 0.02 }); if (!dish && k % 3 < 2) g.noise(t + s + 0.05, 0.02, 0.06 * v, { f: 2300 * wob(0.25), q: 1.5 }); }
      if (dish) g.tone(t + 2.0, 540, 0.12, 0.03, { type: 'triangle', to: 500, at: 0.01 }).noise(t + 1.98, 0.16, 0.04, { f: 1900, to: 1300, q: 1.2, at: 0.04 });
    },
    /** A captain's breath, in and out, as he tires: k how far gone he is, size how big a chest it's in. */
    puffed(t, { k = 0.5, size = 1.8 } = {}, h) { const g = G(h, { prio: 1 }), low = 1.25 / Math.sqrt(size), a = 0.3 + 0.12 * k, b = 0.42 + 0.3 * k; g.noise(t, a, 0.075, { f: 620 * low, to: 980 * low, q: 1.7, at: a * 0.6, rel: a * 0.3 }).noise(t + a + 0.05, b, 0.13, { f: 560 * low, to: 300 * low, q: 1.2, at: 0.07, rel: b * 0.6 }); if (k > 0.55) g.tone(t + a + 0.07, 104 * low, b * 0.7, 0.045, { type: 'sawtooth', to: 78 * low, at: 0.08, rel: b * 0.4, lp: [420] }); },
    /** And the lid's small knock, as some of the fight goes out of him: wood on tin, once, and next to nothing. */
    worn(t, d, h) { G(h, { prio: 1 }).tone(t, 392, 0.05, 0.09, { type: 'triangle', to: 330, at: 0.002 }).tone(t, 1040, 0.09, 0.022, { at: 0.002 }).noise(t, 0.03, 0.07, { f: 700, q: 1 }); },
    /** A bit of rag round the hilt, twice, and pulled tight. off: let go again. slip: her paw's gone to it, and it has held. */
    knot(t, { off, slip } = {}) { const g = group(); if (slip) { g.noise(t, 0.06, 0.18, { f: 900, q: 0.9 }).tone(t + 0.01, 230, 0.06, 0.09, { type: 'triangle', to: 170 }); return; } if (off) { g.noise(t, 0.34, 0.06, { f: 1500, to: 800, q: 0.8, at: 0.05, rel: 0.2 }); return; } for (const s of [0, 0.21]) g.noise(t + s, 0.17, 0.065, { f: 800, to: 1500, q: 0.9, at: 0.09, rel: 0.05 }); g.noise(t + 0.46, 0.13, 0.12, { f: 620, to: 1250, q: 1.6, at: 0.1, rel: 0.02 }).tone(t + 0.57, 210, 0.06, 0.07, { type: 'triangle', to: 150, at: 0.003 }); },
    // an adder, up off the ground and telling her so: long and dry, and closer than she'd like
    hiss(t, d, h) { G(h).noise(t, 0.95, 0.2, { f: 5600, to: 4100, q: 0.9, at: 0.07, rel: 0.4 }).noise(t + 0.02, 0.75, 0.07, { f: 8600, q: 0.7, at: 0.12, rel: 0.3 }); },
    scales(t, d, h) { G(h, { to: 'air', prio: 1, wet: 0.45 }).noise(t, 2.8, 0.1, { f: 900, to: 1700, q: 0.8, at: 1, rel: 1.4 }).noise(t + 0.3, 2.4, 0.13, { f: 210, to: 130, q: 1.1, at: 0.9, rel: 1.2 }); },
    rattle(t, d, h) { const g = G(h, { to: 'air', prio: 1 }); for (let k = 0; k < 8; k++) g.noise(t + k * 0.062, 0.035, 0.13, { f: 1500 * wob(0.05), q: 2.4 }).tone(t + k * 0.062, 760, 0.03, 0.04, { type: 'sawtooth', to: 610, at: 0.003, lp: [2600] }); },
    needles(t, d, h) { const g = G(h, { to: 'air', prio: 0 }); for (let k = 0, n = 5 + Math.floor(rand() * 4); k < n; k++) g.tone(t + k * 0.21 * wob(0.12), 2500 * wob(0.1), 0.025, 0.035, { type: 'triangle', at: 0.002 }); },
    yawn(t, d, h) { G(h, { to: 'air', prio: 0 }).tone(t, 420, 0.95, 0.045, { type: 'triangle', to: 250, at: 0.35, rel: 0.4, lp: [900, 500] }).noise(t, 1.1, 0.03, { f: 900, to: 480, q: 1, at: 0.4, rel: 0.5 }); },
  };
  const out = {};
  for (const id in C) out[id] = (t, d, h) => A.at(DESK[id] ?? 0.72, () => C[id](t, d, h));
  return out;
}
// How each beast's murmur sits: pitch, how open its mouth is, how long a syllable. Anybeast else is worked out from its name.
const SPEAKERS = { rue: [210, 1500, 0.14], tamsin: [262, 1900, 0.11], wend: [147, 950, 0.2], delve: [98, 620, 0.17], wick: [330, 2300, 0.085], tally: [131, 1300, 0.16], red1: [440, 2700, 0.07] };
function speaker(who) {
  const id = String(who?.id || who).toLowerCase();
  for (const k in SPEAKERS) if (id.includes(k)) return SPEAKERS[k];
  let n = 7; for (const c of id) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return [150 + (n % 190), 1000 + (n % 1300), 0.1 + (n % 7) / 100];
}

// ================================================================ players: each people's instruments (the design's list)
export function makePlayers(A) {
  const { group, rand } = A;
  const m = (o) => ({ to: 'music', prio: 1, ...o });
  return {
    // the hedge folk: a fiddle, and bells at the ankle
    fiddle(t, f, dur, v = 1, o) {
      const g = group(m(o)), l = Math.max(0.16, dur), long = l > 0.55;
      g.tone(t, f, l, 0.062 * v, { wave: 'bow', at: long ? 0.11 : 0.05, rel: Math.min(0.16, l * 0.35), vib: long ? [5.3, 13, 0.25] : null, lp: [2700] });
      g.tone(t, f, l, 0.03 * v, { type: 'sawtooth', det: 5, at: 0.09, rel: Math.min(0.14, l * 0.3), lp: [1500] }).noise(t, l, 0.006 * v, { f: 2700, q: 0.8, at: 0.05, rel: 0.1 });
    },
    ankle(t, v = 1, o) { const g = group(m(o)); for (let k = 0; k < 4; k++) g.tone(t + rand() * 0.055, MERCY * [21.6, 27.2, 16.8, 24][k] * (1 + (rand() - 0.5) * 0.01), 0.07 + rand() * 0.06, 0.011 * v, { at: 0.002 }); },
    // the Carr folk: reed pipes, and drums with water in them
    reed(t, f, dur, v = 1, o) { const g = group(m(o)), l = Math.max(0.2, dur); g.tone(t, f * 0.972, 0.07, 0.02 * v, { wave: 'reed', to: f, at: 0.03 }).tone(t + 0.03, f, l, 0.075 * v, { wave: 'reed', at: 0.07, rel: Math.min(0.2, l * 0.4), vib: l > 0.8 ? [4.4, 9, 0.4] : null, lp: [1700] }).noise(t, l, 0.011 * v, { f: f * 3, q: 1.4, at: 0.03, rel: 0.12 }); },
    water(t, f, v = 1, o) { group(m(o)).tone(t, f * 0.8, 0.5, 0.2 * v, { to: f * 1.12, at: 0.005 }).tone(t, f * 2, 0.12, 0.045 * v, { to: f * 2.3, at: 0.004 }).noise(t, 0.04, 0.055 * v, { f: 700, q: 0.8 }); },
    // the Delvers: bell-metal, and the anvil
    bowl(t, f, v = 1, o) { group(m({ wet: 0.3, ...o })).tone(t, f, 3.4, 0.075 * v, { at: 0.005 }).tone(t, f * 1.003, 3, 0.04 * v, { at: 0.005 }).tone(t, f * 2, 1.7, 0.026 * v, { at: 0.004 }).tone(t, f * 3, 0.8, 0.012 * v, { at: 0.003 }).noise(t, 0.02, 0.025 * v, { f: f * 6, q: 1 }); },
    anvil(t, v = 1, o) { group(m({ wet: 0.35, ...o })).tone(t, MERCY * 8.4, 0.5, 0.026 * v, { at: 0.002 }).tone(t, MERCY * 13.6, 0.32, 0.019 * v, { at: 0.002 }).tone(t, MERCY * 10.8, 0.24, 0.015 * v, { at: 0.002 }).noise(t, 0.02, 0.05 * v, { f: 3300, q: 1.2 }); },
    // the hares: a running stamp, and a blade of grass blown between the paws
    stamp(t, v = 1, o) { group(m(o)).tone(t, 104, 0.13, 0.2 * v, { to: 49, at: 0.004 }).noise(t, 0.05, 0.13 * v, { f: 420, q: 0.7, type: 'lowpass' }).noise(t, 0.018, 0.03 * v, { f: 1700, q: 1 }); },
    grass(t, f, dur, v = 1, o) { const g = group(m({ wet: 0.12, ...o })), l = Math.max(0.12, dur); g.tone(t, f, l, 0.042 * v, { at: 0.03, rel: Math.min(0.12, l * 0.4), vib: l > 0.5 ? [6, 16, 0.2] : null }).tone(t, f * 2, l, 0.007 * v, { type: 'triangle', at: 0.04, rel: l * 0.4 }).noise(t, l, 0.02 * v, { f, q: 9, at: 0.02, rel: 0.08 }); },
    // the Sleepers: drones, slow to come and slow to go
    drone(t, f, dur, v = 1, o) { const g = group(m({ wet: 0.25, ...o })), at = Math.min(2.2, dur * 0.4), rel = Math.min(2.6, dur * 0.5); g.tone(t, f * 0.9985, dur, 0.036 * v, { type: 'triangle', at, rel, lp: [420, 820, dur * 0.6] }).tone(t, f * 1.0015, dur, 0.032 * v, { type: 'sawtooth', at: at * 1.1, rel, lp: [240, 520, dur * 0.6] }).tone(t, f * 2, dur, 0.012 * v, { at: at * 1.2, rel }); },
    // the Library: strings struck with a quill
    quill(t, f, v = 1, o) { group(m({ wet: 0.18, ...o })).tone(t, f, 2.1, 0.1 * v, { wave: 'pluck', at: 0.003, lp: [3400, 520, 0.9] }).tone(t, f * 2.002, 0.9, 0.018 * v, { at: 0.003 }).noise(t, 0.012, 0.03 * v, { f: 3200, q: 1.2 }); },
    // Tally's crews: a knife on a stick. Four strokes, then one drawn across them
    tick(t, k, v = 1, o) {
      const g = group(m(o));
      if (k % 5 < 4) g.tone(t, MERCY * 4, 0.045, 0.06 * v, { type: 'triangle', to: MERCY * 3.8, at: 0.002 }).noise(t, 0.022, 0.085 * v, { f: 2300, q: 2 });
      else g.noise(t, 0.15, 0.075 * v, { f: 1500, to: 3300, q: 1.8, at: 0.03 }).tone(t + 0.12, MERCY * 2, 0.07, 0.085 * v, { type: 'triangle', to: MERCY * 1.85, at: 0.002 }).noise(t + 0.12, 0.03, 0.08 * v, { f: 900, q: 1.4 });
    },
  };
}

// ================================================================ how each people plays the tune
// A verse is a list of { t, go } from its own start, and the length of it. Nothing is played until the pump reaches it,
// so a verse can be let go of at any bar.
export function makeVerses(A) {
  const { rand } = A, P = makePlayers(A);
  const pick = (a) => a[Math.floor(rand() * a.length)];
  /** Walk a strain: for every note, go({ t, d, len, k, bar, beat }). loose: how far nobeast is counting. Returns its end. */
  function walk(strain, t0, beat, go, { loose = 0, breath = 0, from = 0, to = 4 } = {}) {
    let t = t0, k = from * 4;
    for (let bar = from; bar < to; bar++) {
      let at = 0;
      for (const [d, b] of TUNE[strain][bar]) { const len = b * beat * (1 + (rand() - 0.5) * 2 * loose); go({ t, d, len, k, bar, beat: at, b }); t += len; at += b; k++; }
      t += breath * (0.6 + 0.8 * rand());
    }
    return t;
  }
  const verse = (people) => { const events = []; return { people, events, end: 0, add(t, go) { events.push({ t, go }); return this; }, done(end) { events.sort((a, b) => a.t - b.t); this.end = end; return this; } }; };

  const V = {
    hedge({ met = true } = {}) {
      const v = verse('hedge'), beat = 0.5 + rand() * 0.08, s = pick(['a', 'b']);
      const feet = (t, bars, k) => { for (let b = 0; b < bars; b++) for (const at of [0, 1.5, 3]) if (rand() < 0.85) v.add(t + (b * 5 + at) * beat, (T) => P.ankle(T, k * (at ? 0.7 : 1), { pan: 0.25 })); };
      const tune = (n) => {
        if (n.b > 1 && rand() < 0.5) v.add(n.t, (T) => P.fiddle(T, note(n.d + 1, 1), 0.07, 0.55, { pan: -0.2 })), v.add(n.t + 0.075, (T) => P.fiddle(T, note(n.d, 1), n.len * 0.94 - 0.075, 1, { pan: -0.2 }));
        else v.add(n.t, (T) => P.fiddle(T, note(n.d, 1), n.len * 0.94, 0.95, { pan: -0.2 }));
        if (n.beat === 0 && n.bar % 2 === 0) v.add(n.t, (T) => { P.fiddle(T, note(0), beat * 9, 0.42, { pan: -0.3 }); P.fiddle(T, note(4), beat * 9, 0.3, { pan: -0.1 }); });
      };
      feet(0, 1, 0.6);
      let t = walk(s, 5 * beat, beat, tune, { loose: 0.05, breath: 0.12 });
      feet(5 * beat, 4, 0.9);
      if (met && rand() < 0.6) { feet(t, 2, 0.8); const u = t + 10 * beat; t = walk(s === 'a' ? 'b' : 'a', u, beat, tune, { loose: 0.05, breath: 0.12 }); feet(u, 5, 0.9); }
      return v.done(t + 2);
    },
    carr({ met = true } = {}) {
      const v = verse('carr'), beat = 0.86 + rand() * 0.16, s = pick(['a', 'b']);
      const pipe = (o, k, oct) => (n) => v.add(n.t, (T) => P.reed(T, note(n.d, oct), n.len * 0.9, k, { pan: o }));
      const end = walk(s, 0, beat, pipe(-0.35, 1, 0), { loose: 0.1, breath: 0.5 });
      // the other bank answers, a bar behind
      const last = met ? walk(s, 5.6 * beat, beat, pipe(0.5, 0.45, 1), { loose: 0.1, breath: 0.5, to: 3 }) : 0;
      for (let t = 0, k = 0; t < end - 2; t += 5.4 * beat, k++) { v.add(t, (T) => P.water(T, note(0, -1), 0.75, { pan: 0.1 })); if (k % 2) v.add(t + 2.5 * beat, (T) => P.water(T, note(4, -1), 0.5, { pan: 0.2 })); }
      return v.done(Math.max(end, last) + 1.5);
    },
    delvers({ met = true } = {}) {
      const v = verse('delvers'), beat = 0.92 + rand() * 0.12, s = pick(['a', 'b']);
      const t = walk(s, beat * 2, beat, (n) => {
        if (n.beat === 0 || n.b > 1 || rand() < 0.3) v.add(n.t, (T) => P.bowl(T, note(n.d, 1), n.b > 1 ? 1 : 0.7, { pan: -0.15 + 0.1 * n.beat }));
        if (n.beat === 0 && met) for (const q of n.bar % 2 ? [0, 0.5] : [0]) v.add(n.t + q * beat, (T) => P.anvil(T, q ? 0.5 : 0.85, { pan: 0.4 }));
        if (n.beat === 0 && n.bar % 2 === 0) v.add(n.t, (T) => P.bowl(T, note(0, -1), 0.8));
      }, { loose: 0.03, breath: 0.4 });
      return v.done(t + 3);
    },
    hares({ met = true } = {}) { // one of them goes by, from hedge to hedge
      const v = verse('hares'), beat = 0.3, side = rand() < 0.5 ? -1 : 1, bars = 9;
      for (let b = 0; b < bars; b++) for (const at of [0, 0.5, 2, 2.5, 4]) { const x = (b * 5 + at) / (bars * 5), near = Math.sin(Math.PI * x); v.add((b * 5 + at) * beat, (T) => P.stamp(T, (at % 1 ? 0.8 : 1.35) * (0.12 + 0.88 * near * near), { pan: side * (x * 1.7 - 0.85) })); }
      if (met || rand() < 0.5) walk('a', 10 * beat, beat * 1.5, (n) => { if (n.bar < 2) v.add(n.t, (T) => P.grass(T, note(n.d, 1), n.len * 0.85, 1.2, { pan: side * 0.1 })); }, { loose: 0.06, breath: 0.2, to: 2 });
      return v.done(bars * 5 * beat + 1);
    },
    sleepers() { // the same notes, so slow it's hardly a tune
      const v = verse('sleepers'), s = pick(['a', 'b']), from = pick([0, 2]);
      const t = walk(s, 1, 2.5, (n) => { if (n.b > 1 || n.beat !== 1) v.add(n.t, (T) => P.drone(T, note(n.d), n.len + 2.4, 0.8, { pan: (n.k % 3 - 1) * 0.3 })); }, { loose: 0.12, breath: 1.4, from, to: from + 2 });
      v.add(0, (T) => P.drone(T, note(0, -1), t * 0.62, 0.9));
      return v.done(t + 3);
    },
    library({ n = 0 } = {}) { // with holes in it, where Mercy's pieces are missing
      const v = verse('library'), beat = 0.74 + rand() * 0.1, s = n > 2 && rand() < 0.5 ? 'b' : 'a';
      const t = walk(s, 0, beat, (q) => { if (n < HOLES[q.k]) return; v.add(q.t, (T) => P.quill(T, note(q.d, 1), q.beat ? 0.75 : 0.95, { pan: 0.15 })); if (q.beat === 0 && n >= 2 && q.bar % 2 === 0) v.add(q.t, (T) => P.quill(T, note(q.bar ? 0 : 4, -1 + (q.bar ? 1 : 0)), 0.6, { pan: 0.05 })); }, { loose: 0.07, breath: 0.35 });
      return v.done(t + 2.5);
    },
    tower({ have = [] } = {}) { // the frame she hung from remembers what's home, one partial at a time
      const v = verse('tower'); let t = 0;
      for (const p of have) { const q = p < 1 ? 1 : p; v.add(t, (T) => A.group({ to: 'music', prio: 1, wet: 0.5 }).tone(T, MERCY * q * 0.9988, 6, 0.045 / Math.sqrt(q), { at: 2, rel: 2.6 }).tone(T, MERCY * q * 1.0012, 6, 0.04 / Math.sqrt(q), { at: 2.4, rel: 2.6 })); t += 2.6; }
      return v.done(t + 5);
    },
    lone() { // a blade of grass, a long way off
      const v = verse('lone'), pan = rand() * 1.2 - 0.6, o = { pan, wet: 0.45, lp: 2200 }, blow = (n) => v.add(n.t, (T) => P.grass(T, note(n.d, 1), n.len * 0.9, 1.1, o)), s = pick(['a', 'b']);
      const t = walk(s, 0, 0.8, blow, { loose: 0.16, to: 1 });
      return v.done(walk(s, t + 2.4 + rand() * 2, 0.86, blow, { loose: 0.16, from: 3 }) + 2);
    },
    tally() { // counted. The tune's first bar is entered in the book, and no bar follows it
      const v = verse('tally'), beat = 0.56, bars = 4 + Math.floor(rand() * 3), at = 1 + Math.floor(rand() * 2);
      for (let b = 0; b < bars; b++) for (let k = 0; k < 5; k++) if (b < bars - 1 || k < 4) v.add((b * 5 + k) * beat, (T) => P.tick(T, k, 1.5 * (k ? 0.85 : 1), { pan: 0.2 }));
      for (const b of [at, at + 2]) if (b < bars) walk('a', b * 5 * beat, beat, (n) => v.add(n.t, (T) => P.fiddle(T, note(n.d - 7, 0), beat * 0.5, 1.2, { pan: -0.25 })), { to: 1 });
      return v.done(bars * 5 * beat + 1);
    },
    burning() { const v = verse('burning'); let t = 0; for (const d of pick([[4, 3, -1], [7, 4, 2], [4, 2, -3]])) { const at = t; v.add(at, (T) => P.grass(T, note(d, 1), 2.6, 0.62, { wet: 0.5, lp: 1400, pan: -0.4 })); v.add(at + 0.5, (T) => P.drone(T, note(d, -1), 5, 0.6)); t += 5 + rand() * 3; } return v.done(t); },
  };

  // ---------------------------------------------------------------- the tune, on whichever instrument a people has
  const LEAD = {
    hedge: (T, d, l, v, o) => P.fiddle(T, note(d, 1), l, v, o), carr: (T, d, l, v, o) => P.reed(T, note(d, 1), l, v, o), delvers: (T, d, l, v, o) => P.bowl(T, note(d, 1), v, o),
    hares: (T, d, l, v, o) => P.grass(T, note(d, 2), l, v, o), sleepers: (T, d, l, v, o) => P.drone(T, note(d), Math.max(1.6, l + 1), v, o), library: (T, d, l, v, o) => P.quill(T, note(d, 1), v, o),
    tally: (T, d, l, v, o) => P.fiddle(T, note(d - 7, 0), l, v, o),
  };
  LEAD.lone = LEAD.hares; LEAD.tower = LEAD.library; LEAD.burning = LEAD.tally;

  /** One bar of a captain's fight. Tally's count goes on whatever happens; the tune is held to it, two bars in three. who:
   *  whose ground this is; with: the voices that come in over the count as it goes on. k: which bar; hard: past half its life. */
  function fightBar(k, { who = 'hedge', withs = [], hard = false, final = false }) {
    const v = verse('fight'), beat = hard ? 0.375 : 0.43, at = k % 12;
    for (let b = 0; b < 5; b++) v.add(b * beat, (T) => P.tick(T, b, (b ? 0.9 : 1.1) * (at < 2 ? 1 : 0.8), { pan: 0.3 }));
    const drum = (b, f, x) => v.add(b * beat, (T) => P.water(T, f, x));
    drum(0, note(0, -1), 0.9); if (hard || at % 2) drum(2.5, note(at % 4 === 3 ? -1 : 0, -1), 0.6); if (hard) drum(4, note(4, -2), 0.7);
    if (at >= 2 && at < 6 || at >= 8) {
      const strain = at < 6 ? 'a' : 'b', bar = (at < 6 ? at - 2 : at - 8) % 4;
      const go = (lead, vol, o, up = 0) => { let b = 0; for (const [d, n] of TUNE[strain][bar]) { const s = b; v.add(s * beat, (T) => LEAD[lead](T, d + up, n * beat * 0.86, vol, o)); b += n; } };
      go(who, 0.85, { pan: -0.2 });
      // against Tally himself the voices she has met come in one at a time, over the count
      withs.slice(0, final ? Math.floor(k / 12) + (hard ? 2 : 0) : hard ? 1 : 0).forEach((w, i) => { if (w !== who) go(w, 0.55, { pan: 0.35 - i * 0.2 }); });
    } else if (hard) v.add(0, (T) => P.drone(T, note(0, -1), beat * 5 + 0.6, 0.8));
    return v.done(beat * 5);
  }

  /** Mercy's supper: the tune whole, one people after another and then all of them, however many have come. The crews'
   *  wood is there too if they came, and it isn't counting: it knocks along with the tune. */
  function supper(voices, crews) {
    const v = verse('supper'), beat = 0.46, come = ['library', ...voices.filter((p) => p !== 'library')], O = { library: 0.05, hedge: -0.35, carr: 0.4, delvers: 0.2, hares: -0.1, sleepers: 0 };
    const strain = (s, t, who, vol) => walk(s, t, beat, (n) => {
      for (const w of who) {
        const pan = O[w] ?? 0;
        if (w === 'sleepers') { if (n.beat === 0) v.add(n.t, (T) => P.drone(T, note([0, 3, 0, 0][n.bar], -1), beat * 6, 0.7 * vol)); if (n.beat === 0) v.add(n.t, (T) => P.drone(T, note(n.d), beat * 5, 0.4 * vol)); }
        else if (w === 'delvers') { if (n.beat === 0 || n.b > 1) v.add(n.t, (T) => P.bowl(T, note(n.d, 1), 0.75 * vol, { pan })); if (n.beat === 0) v.add(n.t + 2 * beat, (T) => P.anvil(T, 0.6 * vol, { pan })); }
        else if (w === 'hares') { v.add(n.t, (T) => P.grass(T, note(n.d, 2), n.len * 0.85, 0.42 * vol, { pan })); if (n.beat === 0) for (const at of [0, 0.5, 2, 2.5, 4]) v.add(n.t + at * beat, (T) => P.stamp(T, (at % 1 ? 0.3 : 0.5) * vol, { pan })); }
        else if (w === 'carr') { v.add(n.t, (T) => P.reed(T, note(n.d - (n.d > 3 ? 2 : -2), 1), n.len * 0.9, 0.55 * vol, { pan })); if (n.beat === 0) { v.add(n.t, (T) => P.water(T, note(0, -1), 0.7 * vol, { pan })); v.add(n.t + 3 * beat, (T) => P.water(T, note(4, -1), 0.45 * vol, { pan })); } }
        else if (w === 'hedge') { v.add(n.t, (T) => P.fiddle(T, note(n.d, 1), n.len * 0.92, 0.75 * vol, { pan })); if (n.beat === 0) for (const at of [0, 1.5, 3]) v.add(n.t + at * beat, (T) => P.ankle(T, 0.8 * vol, { pan })); }
        else v.add(n.t, (T) => P.quill(T, note(n.d, 1), 0.8 * vol, { pan }));
      }
      if (crews && who.length > 1 && rand() < 0.8) v.add(n.t + rand() * 0.02, (T) => P.tick(T, 0, 0.45, { pan: -0.5 }));
    }, { loose: 0.025, breath: 0.1 });
    let t = strain('a', 0, ['library'], 1);
    for (let k = 1; k < come.length; k++) t = strain(k % 2 ? 'a' : 'b', t, k > 1 ? [come[k], come[k - 1]] : [come[k]], 1);
    if (come.length > 1) { t = strain('b', t, come, 0.85); t = strain('a', t, come, 0.95); t = strain('b', t, come, 0.95); }
    t = strain('a', t + 0.4, come.slice(0, 2), 0.7);
    v.add(t + 0.3, (T) => A.bell(T, { to: 'music', dur: 7, vol: 0.15, warble: 0.0012, wet: 0.5, strike: 0.2, prio: 1 }));
    return v.done(t + 6);
  }
  return { ...V, fightBar, supper };
}

// ================================================================ the game's side
export function bind(X, ctx, { rand = Math.random, limit } = {}) {
  const { G, lib, P, C, body, bus } = X;
  const A = makeAudio(ctx, { rand, limit: limit || (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 72 : 120) });
  const cues = makeCues(A), V = makeVerses(A);
  const now = () => ctx.currentTime + 0.006; // a hair ahead, so a sound's beginning isn't already past when it's asked for
  const running = () => ctx.state === 'running' || ctx.length !== undefined; // an offline one is never "running" while it waits
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const short = (place) => (place || '').split('/').pop();

  // ---------------------------------------------------------------- where a sound is, from where the camera stands
  // Near, it's all there. Further off it's quieter, and duller (more so in fog), and later, and more of it is the place
  // than the thing. Nothing within a fight's reach is late.
  let thick = 1; // how much of the fog there is between
  function hear(pos, reach = 9) {
    if (!pos) return { pan: 0, near: 1 };
    const dx = pos.x - P.pos.x, dz = pos.z - P.pos.z, d = Math.hypot(dx, dz, (pos.y - P.pos.y) * 0.7);
    const side = d > 0.5 ? (dx * Math.cos(C.yaw) - dz * Math.sin(C.yaw)) / Math.max(d, 3) : 0;
    return { pan: side * 0.75, near: 1 / (1 + (d / reach) ** 1.6), lp: d > 9 ? clamp((15000 - 4000 * thick) / (1 + (d / 14) ** 1.4), 600, 12000) : 0, far: clamp((d - 9) / 60) * 0.3, late: d > 16 ? Math.min(0.55, (d - 16) / 110) : 0 };
  }

  // ---------------------------------------------------------------- what the world says, read when it changes
  const known = (s, p) => { try { return G.one(s, p); } catch { return undefined; } };
  let season = 'autumn', phase = 'haze', home = [], pieces = 0, cast = false, met = [], crewsCame = false, camps = [], burnt = null, rooks = true, fires = [], here = 'library', his = [], fled = false, banked = 0.6, rung = false;
  const spotOf = (id) => lib.anchors[id] || null;
  /** How many weeks ago the crews burnt a place (sky.js keeps which week it was), or nothing if they never have. It crackles for
   *  a week or two; it's ash underfoot till the green's through, which is a month. */
  const since = (p) => (burnt?.has(`place/${p}`) ? Math.max(0, (body.s.weeks || 0) + 1 - (body.flag(`sky/burnt/${p}`) || 1)) : undefined);
  const HOT = [0.45, 0.2];
  // the Springhead's wells, at the top: the hearth's own on the hill, the one in the Granary's floor, and the one under the great pollard
  const MOUTHS = lib.landmarks?.warmHoles || [];
  function sync() {
    here = short(G.at());
    season = short(known('sky/greenstone', 'season')) || 'autumn';
    const m = known('mercy/bell', 'state') || 'n0';
    rung = m === 'rung';
    phase = !rung && PHASE[known('fire/burning', 'state')] ? known('fire/burning', 'state') : 'haze'; // it's out once she has rung, as it is in the sky
    pieces = /^n\d$/.test(m) ? Number(m[1]) : 8;
    cast = m === 'cast' || m === 'rung';
    home = HER.filter((p) => pieces === 8 || G.holds(Object.keys(PARTIALS).find((k) => PARTIALS[k] === p), 'npc/delve'));
    // the peoples she has met: those who have done something with her, by the world's word
    met = [['hedge', known('folk/hedge', 'state') === 'plaited'], ['carr', known('folk/carr', 'state') === 'woven'], ...['delvers', 'hares', 'sleepers'].map((f) => [f, known(`folk/${f}`, 'state') === 'met'])].filter((x) => x[1]).map((x) => x[0]);
    crewsCame = !!known('food/grain', 'broughtBy');
    const now2 = new Set(), loyal = new Set(); fires = [];
    for (const [k, alts] of G.w.facts) {
      const [s, p] = k.split('\u0000');
      if (p === 'memberOf' && known(s, 'leans') === 'pole/tally') loyal.add(alts[0]?.node);
      else if (p === 'burnt' && s.startsWith('place/') && alts.some((v) => v.node === 'status/yes')) now2.add(s);
      else if (p === 'kindled' && s !== 'place/library' && alts.some((v) => v.node === 'status/yes')) { const h = X.spot ? X.spot(`hearth/${short(s)}`, s) : null; if (h) fires.push(h.pos); }
    }
    banked = known('place/springhead', 'kindled') === 'status/yes' ? 1 : 0.6; // there's always a fire down there; there's more of one once it's hers
    his = Object.keys(HIS).filter((id) => known(`captain/${id}`, 'state') === 'standing').map((id) => { const a = lib.arenas?.[HIS[id][3]]; return a && { id, p: a.center, cue: HIS[id] }; }).filter(Boolean);
    fled = m === 'cast' && his.some((h) => h.id === 'tally'); // the Library's besieged, and there isn't a bird
    camps = [...loyal].map((c) => { const at = known(c, 'at'), k = lib.camps?.[at], a = spotOf(at); return k ? { x: k.x, y: lib.height(k.x, k.z), z: k.z, fire: true } : a && { x: a.x, y: a.y, z: a.z }; }).filter(Boolean);
    if (burnt) for (const s of now2) if (!burnt.has(s) && spotOf(s)) play('burnt', {}, { ...hear(spotOf(s), 40), lp: 700 });
    burnt = now2;
    rooks = !(since('rookery') < (rung ? 8 : 99)) && !fled; // (they build again, once there's leaf on what's left)
  }

  // ---------------------------------------------------------------- one sound, now
  const heard = {}, unheard = new Set();
  function play(name, d, h, t = now()) {
    if (!cues[name] || !running() || silent) return;
    heard[name] = (heard[name] || 0) + 1;
    cues[name](t + (h?.late || 0), d, h);
  }
  let silent = false, last = {};
  /** The same thing told twice is one sound: a firing and its own event, or two systems saying the same. */
  const once = (name, seconds) => { const t = ctx.currentTime; if (t - (last[name] ?? -99) < seconds) return false; last[name] = t; return true; };

  /** This week's weather. sky.js rolls it; without one it's the ordinary fog. */
  const sky = () => WEATHER[X.CLEAR ? 'clear' : X.sky?.weather?.kind] || WEATHER.fog;

  // ---------------------------------------------------------------- the ground under her
  const ground = () => { const g = under(); return g === 'grass' && (X.sky?.weather?.kind === 'frost' || (X.sky?.rime || 0) > 0.4) ? 'rime' : g; };
  function under() {
    const x = P.pos.x, z = P.pos.z, y = P.pos.y, w = lib.waterAt(x, z), L = lib.library, S = lib.stacks, H = lib.hall, T = lib.tower;
    if (w !== null && y < w + 0.08) return 'water';
    if (here === 'library') {
      if (H && x > H.x0 && x < H.x1 && z > H.z0 && z < H.z1) return 'flag';
      if (y < -0.3 || y > 1.2 || Math.hypot(x - T.x, z - T.z) < 8) return 'flag'; // the stair down, the wall, the tower's stair
      if (H && Math.abs(x - (H.x0 + H.x1) / 2) < 1.35 && z < H.z0 + 0.5 && z > (S.z0 + S.z1) / 2 + 7) return 'flag';
      for (const g of lib.gates) {
        if (g.side === 'south' ? Math.abs(x - g.p.x) < 1.35 && z > T.z + 8 : g.side === 'east' ? Math.abs(z - g.p.z) < 1.35 && x > T.x + 8 : g.side === 'west' && Math.abs(z - g.p.z) < 1.35 && x < S.x0) return 'flag';
      }
      return sky().hush ? 'snow' : 'grass';
    }
    const p = PLACES[here] || PLACES.fields;
    // up on something: a roof is slate, a limb is wood
    if (p.open > 0 && here !== 'tower' && y > lib.height(x, z) + 2.6) return here === 'mill' ? 'flag' : 'wood';
    if (here === 'ashbridge' && y < -1.5) return 'mud';
    if (since(here) < 4 && here !== 'ashbridge') return 'ash';
    return sky().hush && p.open >= 0.25 && p.ground !== 'wood' ? 'snow' : p.ground;
  }

  // ---------------------------------------------------------------- the events
  const owed = {};
  const foeAt = (d) => (d?.pos || d?.foe?.pos ? hear(d.pos || d.foe.pos, 14) : undefined);
  const ON = {
    step: (d) => play('step', { ...d, ground: ground() }),
    landed: (d) => play('landed', { ...d, ground: ground() }),
    parry(d) {
      play('parry', d, foeAt(d));
      // once she's cast, Mercy answers from the tower, wherever the fight is
      if (cast && once('answer', 1.6)) { const T = lib.tower, far = Math.hypot(T.x - P.pos.x, T.z - P.pos.z); play('answer', { far }, { pan: clamp(hear({ x: T.x, y: T.top, z: T.z }).pan, -0.5, 0.5) }); }
    },
    mercy(d, at) { delete owed.mercy; if (d.struck) { sync(); play('mercy', d, at ? hear(at, 40) : undefined); quiet(30); return; } if (X.sys.story?.sounding) return; /* he hasn't struck her yet */ if (once('mercy', 4)) { sync(); play('mercy', { n: d.n, have: home }); quiet(14); } },
    cast() { delete owed.cast; if (once('cast', 6)) { play('cast'); quiet(20); } },
    bell() { delete owed.bell; if (once('bell', 6)) { play('bell'); quiet(24); } },
    snap(d) { play('snap', d); if (d.why === 'acorns') play('pouch', d); }, // and she looks in it
    draw(d) { play('draw', d, hear(d.pos || d.foe?.pos, 26)); }, // it's loud enough to turn round to, from as far as he can shoot
    find(d) { play('find', d); if (d.id === 'sign/springhead') play('under', {}, { pan: 0.1, near: 1, late: 0.7 }); },
    sank(d) { if (once('sank', 0.6)) play('sank', d); },
    supper() { if (once('supper', 20)) startSupper(); },
    piece(d) { if (once('piece', 1)) { play('piece', d); cutVerse(); quiet(45); } },
    lull() { delete owed.lull; startLull(); },
    winded(d) { if (once('winded', 0.28)) play('winded', d); },
    /** One that goes home hurt calls out as it goes. Otherwise they come and go by their own words. */
    company(d) { if (d.hurt) play('talk', { who: d.id }); },
    // a captain fed, or turned: what's held out to it, and then nothing for a while
    spared() { play('offer'); cutVerse(); quiet(45); },
    turned() { play('offer'); cutVerse(); quiet(45); },
    died(d) { play('died', d); stopVerse(); endFight(); quiet(25); },
    down(d) { if (d.tired) { endFight(true); quiet(75); return; } /* he's sat down of his own accord: no thud, no bell, and nothing after it but the place */ play('down', d, foeAt(d)); if (d.foe?.def?.boss) endFight(true); },
    fight(d) { if (d.on && (fight || !once('fight', 4))) return; play('fight', d); },
    place(d) { arrived = ctx.currentTime; sync(); if (d.from && PLACES[short(d.from)]?.people !== PLACES[here]?.people && verse && verse.people !== 'supper') cutVerse(); },
    fired({ f }) {
      // Mercy's turns are told by the systems that show them. If none has within a second, the firing itself is heard.
      if (f.machine === 'custom/lulling') owed.lull = { t: ctx.currentTime + 1 };
      if (f.machine === 'mercy/bell') owed[f.transition === 'ring' ? 'bell' : f.transition === 'cast' ? 'cast' : 'mercy'] = { t: ctx.currentTime + 1, d: { n: Number(f.transition.slice(7)) || 8 } };
    },
    begin() {},
    taught: () => play('find', { kind: 'tool' }),
    dusk() { if (rooks && rookAt && (PLACES[here] || PLACES.fields).open > 0 && phase !== 'redsky' && once('roost', 60)) play('roost', {}, hear({ x: rookAt.x, y: rookAt.y + 9, z: rookAt.z }, 34)); },
  };
  const WHERE = new Set(['hit', 'armor', 'guard', 'windup', 'stagger', 'slam', 'swoop', 'loose', 'helm', 'phase', 'broken', 'foeswing', 'star']); // these come from a foe
  // Heard in the air, or not at all. A murmur's left to its words: a voice under each of them is a babble by the third.
  // So are a captain come or gone, a way crossed (she's heard going and landing), what a friend saw, and acorns in the
  // ground (acorns.js has said it in earth).
  for (const n of ['weather', 'settings', 'night', 'murmur', 'captain', 'crossed', 'witness', 'planted']) ON[n] = () => {};
  bus?.on('*', (d, name) => { if (ON[name]) ON[name](d); else if (WHERE.has(name)) play(name, d, foeAt(d)); else if (cues[name]) play(name, d, d?.pos ? hear(d.pos, 14) : undefined); else unheard.add(name); });

  // ---------------------------------------------------------------- her body: rope, pole, wings, breath
  let mode = 'walk', held = false, bodyT = 0, blown = false, inhale = false;
  function hers(t, dt) {
    const m = P.mode, rope = m === 'rope' && P.path?.rope;
    if (m !== mode) {
      if (m === 'rope') held = P.path?.pts?.length === 1 && !P.path.pts[0][1]; // a scene keeping her where she is: she's asleep, or sat at the table, so there's no spring in it and no landing after
      if (m === 'rope' && P.path && !held) play(P.path.rope ? 'letdown' : 'vault', { short: 1 });
      if (m === 'fly') { bodyT = 0; play('daw', {}, { near: 1.2 }); }
      if (m === 'fall') ON.sank({ water: false });
      if (m === 'walk' && ((mode === 'rope' && !held) || mode === 'fly')) play('landed', { h: 0.8, ground: ground() });
      mode = m;
    }
    A.loop('rope', t, rope && P.path.kind === 'slide' ? 0.05 : 0, { type: 'bandpass', f: 1250, q: 0.9, to: 'fx', ease: 0.09 });
    bodyT -= dt;
    if (rope && P.path.kind !== 'slide' && bodyT <= 0) { bodyT = 0.34 + rand() * 0.1; play('grip'); }
    if (m === 'fly' && bodyT <= 0) { const wait = P.path?.wait > 0; bodyT = wait ? 0.24 : 0.46 + rand() * 0.08; play('flap', { hard: wait || P.path?.s < 6 }); }
    // spent, she pants until she has half of it back
    const br = body.s.breath / (body.maxBreath || 100);
    if (br <= 0.08) blown = true; else if (br > 0.5) blown = false;
    if (blown && m === 'walk' && bodyT <= 0) { inhale = !inhale; bodyT = 0.36 + br * 0.5; play('breath', { out: !inhale }); }
  }

  // ---------------------------------------------------------------- the air
  let gust = 0.5, gustTo = 0.5, dark = false; // dark: it's night, and not a red sky's
  const due = {};
  const next = (t, n) => t + (60 / n) * (0.25 + 1.5 * rand());
  /** Something that happens about n times a minute. */
  function often(id, n, t, go) {
    if (!(n > 0)) { due[id] = 0; return; }
    if (!due[id]) { due[id] = next(t, n); return; }
    if (t < due[id]) return;
    due[id] = next(t, n); go();
  }
  /** Nothing goes on and on. A fire burns up and dies down, a stream's louder and then it isn't, and the ear has a rest from each: between
   *  `low` and 1, over ten seconds or thirty, and no two of them (k) together. */
  const ebb = (k, t, low) => { const u = 0.5 + 0.5 * Math.sin(t / (4.7 + k * 0.6) + k * 2.4 + 1.6 * Math.sin(t / (11.3 + k) + k)); return low + (1 - low) * u * u; };
  const away = (r) => { const a = rand() * Math.PI * 2, d = r * (0.5 + rand() * 0.7); return { x: P.pos.x + Math.cos(a) * d, y: P.pos.y + 2, z: P.pos.z + Math.sin(a) * d }; };
  const nearest = (list, reach) => { let best = null, bd = reach; for (const p of list) { const d = Math.hypot(p.x - P.pos.x, p.z - P.pos.z, p.y - P.pos.y); if (d < bd) { bd = d; best = p; } } return best && { p: best, d: bd }; };
  const rookAt = spotOf('place/rookery'), ridge = lib.camps?.['place/mill']?.ridge;
  // the wheel stands on the mill's east side (land.js); its ridge is the middle of the mill
  const wheel = ridge && { x: ridge.x + 6.2, y: 0.4, z: ridge.z };
  const hearth = lib.hearth, burningAt = spotOf('place/burning');
  let paddle = 0, paddles = 0, shore = 0;
  const RING = [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5], [4, 4], [-4, 4], [4, -4], [-4, -4]];
  function air(t) {
    const p = PLACES[here] || PLACES.fields, S = SEASON[season] || SEASON.autumn, F = PHASE[phase], y = P.pos.y, below = p.open === 0;
    const night = dark, W = sky(), wet = X.sky?.weather?.rain || 0;
    // How high she is: 0 in the fog, 1 where it ends, more on the tower. Fog hushes; above it the wind finds her.
    const up = (0.55 + clamp(y / 24) * 0.45) * (1 - W.fog) + (clamp((y - 3) / 3) * 0.45 + clamp((y - 6) / 18) * 0.55) * W.fog;
    if (rand() < 0.05) gustTo = rand();
    gust += (gustTo - gust) * 0.045;
    const flying = P.mode === 'fly' && !(P.path?.wait > 0) ? 0.5 : P.mode === 'fall' ? 0.3 : 0;
    const H = lib.hall, inside = here === 'library' && H && P.pos.x > H.x0 && P.pos.x < H.x1 && P.pos.z > H.z0 && P.pos.z < H.z1 && y < 4 ? 0.45 : 1;
    const still = night ? 0.62 : 1; // the wind goes down with the sun, and the leaves with it
    const wind = below ? 0 : p.open * W.wind * still * inside * (0.042 + 0.055 * up) * (0.5 + gust) + flying * 0.12;
    A.loop('wind', t, wind, { f: 190 + 230 * up + 240 * gust * (0.3 + up) + flying * 500, q: 0.5 });
    A.loop('whistle', t, below ? 0 : 0.03 * p.open * W.wind * still * inside * Math.max(0, up - 0.45) * gust, { type: 'bandpass', f: 420 + 330 * gust, q: 7, pan: 0.3 });
    A.loop('leaf', t, 0.024 * p.leaf * S.dry * Math.min(1.35, W.wind) * still * (0.25 + 1.1 * gust * gust), { type: 'bandpass', f: 2600 + 900 * gust, q: 0.45, pan: -0.15 });
    A.loop('room', t, below ? 0.05 * ebb(1, t, 0.45) : 0, { f: 130, q: 0.5 });
    // rain, on leaves and grass or on a roof over her; and snow, which is only everything else being quieter
    const roof = p.roof || inside < 1, fall = below ? 0 : Math.min(1.3, wet);
    A.loop('rain', t, fall * (roof ? 0.022 : 0.015), { type: 'bandpass', f: roof ? 1100 : 3000, q: 0.4 });
    A.loop('patter', t, fall * (roof ? 0.15 : 0.05 + 0.06 * p.leaf), { of: 'crackle', f: roof ? 900 : 2400, q: 0.5, pan: 0.12 });
    A.place(p.wet + (y < -2 && !below ? 0.1 : 0), below ? 7000 : W.hush ? 3600 : 2600 + 7500 * up, t);

    // water: what flows here, and what's lapping near her feet
    let lap = 0; for (const [a, b] of RING) if (lib.waterAt(P.pos.x + a, P.pos.z + b) !== null) lap++;
    shore += ((below ? 0 : (lap / 8) * clamp(1.2 - Math.max(0, y) / 7)) - shore) * 0.2;
    const mill = wheel ? Math.hypot(wheel.x - P.pos.x, wheel.z - P.pos.z, wheel.y - y) : 999, race = mill < 45 ? 0.34 / (1 + (mill / 9) ** 2) : 0;
    // the Springhead's, from the top of either of its wells: the water first, and the fire over it
    const mouth = below ? null : nearest(MOUTHS, 14), deep = mouth ? banked / (1 + (mouth.d / 5) ** 2) : 0, flow = ebb(2, t, 0.4);
    A.loop('water', t, ((p.flow || 0) * 0.16 + shore * 0.05 + 0.11 * deep) * flow + race * 0.25, { of: 'babble', f: deep > 0.1 ? 1500 : 3200, q: 0.4, pan: race > 0.06 ? hear(wheel).pan : deep > 0.1 ? hear(mouth.p).pan : 0 });
    if (race > 0.03 && t > paddle && !his.some((h) => h.id === 'gnaw')) { // while Gnaw has the mill the wheel stands
      paddle = t + 2.12 + rand() * 0.16; const h = hear(wheel, 10), e = ebb(6, t, 0); h.near *= e; if (e > 0.28 && (mill < 19 ? h.near > 0.1 : gust > 0.62)) play('paddle', { k: paddles++ }, h); } // (it comes and goes, right beside it as well; from further off the wind brings it, and takes it away)

    // fire: the nearest of the Library's hearth, a kindled one, a camp's
    const f = nearest([hearth, ...fires, ...camps.filter((c) => c.fire)], 26), indoors = f && f.p === hearth && here !== 'library';
    const warm = f && !indoors && !below ? 1 / (1 + (f.d / 4.5) ** 2) : f && below && f.p !== hearth ? 1 / (1 + (f.d / 4.5) ** 2) : 0;
    const ember = clamp((p.ember || 0) + (HOT[since(here)] || 0)) * (rung ? Math.max(0, 0.3 - 0.06 * ((body.s.weeks || 0) - (body.flag('sky/bell') || 0))) : 1); // rung, it's out, and ticks as it cools for a month
    const burn = ebb(3, t, 0.12);
    A.loop('fire', t, (0.16 * warm + 0.07 * ember) * burn, { of: 'crackle', f: 4200, q: 0.4, pan: warm > 0.05 ? hear(f.p).pan : 0 });
    A.loop('flame', t, (0.05 * warm + 0.055 * ember * (0.6 + gust)) * (0.35 + 0.65 * burn), { f: 170 + 90 * gust, q: 0.6 });
    A.loop('wellfire', t, 0.15 * deep * ebb(4, t, 0.15), { of: 'crackle', type: 'bandpass', f: 900, q: 0.6, pan: mouth ? hear(mouth.p).pan : 0 });
    A.loop('wellroar', t, 0.065 * deep, { f: 130 + 60 * gust, q: 1.6 });
    often('wellfire', 20 * deep, t, () => play('wellfire', {}, hear(mouth.p, 10)));
    // the Burning itself, from the east, by its phase and how far she is from it
    const east = burningAt ? 1 / (1 + (Math.max(0, burningAt.x - 12 - P.pos.x) / 70) ** 2) : 0;
    A.loop('burning', t, below ? 0 : 0.075 * F.east * (0.3 + 0.7 * east) * ebb(5, t, 0.1), { f: 85 + 30 * gust, q: 0.8, pan: burningAt ? hear(burningAt).pan * 0.7 : 0 });
    often('pop', burn > 0.4 ? 30 * ember : 0, t, () => play('pop', {}, hear(away(5))));

    // wood taking up its weight, by any fire she's close to
    often('settle', warm > 0.14 ? 1.1 : 0, t, () => play('settle', {}, hear(f.p)));
    theirs(t);
    thick = W.fog * (1 - clamp(y / 14));

    // gold: the first hour and a half of the day, and the last. mild: a day for being out in
    const hour = X.sky?.hour ?? 12, gold = hour - (X.sky?.morning ?? 7) < 1.5 || Math.abs(hour - (X.sky?.dusk ?? 18) + 0.4) < 0.9, mild = !below && !night && !fled && wet < 0.1 && W.wind < 1.5 && !W.hush && F.birds > 0.7;
    const alive = fled ? 0 : F.birds * S.birds * W.birds;
    if (night) { often('owl', (below || wet > 0.3 ? 0 : 0.5) * (p.open > 0.1 ? 1 : 0), t, () => play('owl', {}, hear(away(34), 22))); }
    else {
      often('bird', (p.bird || 0) * alive, t, () => play('bird', {}, hear(away(9), 14)));
      often('blackbird', gold && mild ? S.sung * Math.min(1, p.bird || 0) : 0, t, () => play('blackbird', {}, hear(away(16), 18)));
      often('robin', mild ? S.robin * Math.min(1, p.bird || 0) : 0, t, () => play('robin', {}, hear(away(12), 14)));
      often('cuckoo', mild ? S.cuckoo : 0, t, () => play('cuckoo', {}, hear(away(48), 34)));
      often('bee', mild ? S.bees * (BEES[here] || 0) : 0, t, () => play('bee', {}, hear(away(3.4), 6)));
      if (!below) {
        const T = lib.tower;
        often('daw', (fled ? 0 : 3.4) * F.birds * Math.min(1, 0.3 + W.birds), t, () => play('daw', {}, hear({ x: T.x + rand() * 14 - 7, y: T.top + 3, z: T.z + rand() * 14 - 7 }, 15)));
        if (rooks && rookAt) often('rook', here === 'rookery' ? 7 : 3 * (phase === 'redsky' ? 1.6 : 1), t, () => play('rook', {}, hear({ x: rookAt.x + rand() * 24 - 12, y: rookAt.y + 9, z: rookAt.z + rand() * 16 - 8 }, 20)));
      }
      often('croak', here === 'heron' ? 1.1 : here === 'mill' || here === 'carr' ? 0.35 : 0, t, () => play('croak', {}, hear(away(12), 14)));
    }
    if (season === 'summer' || (season === 'autumn' && night)) if (wet < 0.1 && W.wind < 1.5) often('cricket', /lammas|fields|barrows|glow|hill/.test(here) && F.birds > 0.4 ? 5 : 0, t, () => play('cricket', {}, hear(away(7), 9)));
    often('drip', p.drip, t, () => play('drip', {}, hear(away(5), 8)));
    often('creak', p.creak * (0.4 + gust), t, () => play(rand() < 0.5 ? 'creak' : 'knock', {}, hear(away(5), 9)));
    often('pick', p.picks && met.includes('delvers') ? p.picks : 0, t, () => play('pick', {}, hear(away(22), 16)));
    const own = OWN[here], arch = lib.landmarks?.archRidge;
    if (own && !fled) often('own', own[1] * (own[0] === 'pick' ? 1 : W.wind * (0.5 + gust)), t, () => play(own[0], { way: rand() < 0.5 ? 1 : -1 }, own[0] === 'sough' && arch ? hear({ x: (arch.x0 + arch.x1) / 2, y: P.pos.y, z: arch.z }, own[2]) : { pan: rand() - 0.5, near: 1, ...own[3] }));
    // a crew that's still Tally's keeps count at its fire: in fog, that's how she knows where it is
    const c = nearest(camps, 38);
    often('count', c && !X.crews?.asleep && !fight ? 3.6 : 0, t, () => play('count', {}, hear(c.p, 11)));
  }

  /** What the beasts near her are at. Who's near is asked every second or so: and of those who've sat down at Tamsin's table, the nearest who
   *  isn't by itself (companions.js: they share, and there's a bowl goes round). */
  let askAt = 0; const about = new Map();
  function theirs(t) {
    const still = X.hushed || X.ui?.modal || fight || X.sys.combat?.inFight;
    if (t > askAt) {
      askAt = t + 1.1; about.clear();
      for (const [id, , , reach] of HEARD) { const p = X.sys.people?.where?.(id); if (p && Math.hypot(p.x - P.pos.x, p.z - P.pos.z) < reach * 2.6 && Math.abs(p.y - P.pos.y) < 4) about.set(id, p); }
      const sat = here === 'library' ? [...(X.sys.companions?.all?.values() || [])].filter((b) => b.mode === 'table' && b.rig?.root.visible && Math.hypot(b.pos.x - P.pos.x, b.pos.z - P.pos.z) < 10) : [];
      if (sat.length > 1) about.set('table', sat.reduce((a, b) => (Math.hypot(a.pos.x - P.pos.x, a.pos.z - P.pos.z) < Math.hypot(b.pos.x - P.pos.x, b.pos.z - P.pos.z) ? a : b)).pos);
    }
    often('at/table', !still && about.has('table') ? 1.6 : 0, t, () => play('passed', {}, hear(about.get('table'), 7)));
    for (const [id, name, n, reach] of HEARD) { const p = !still && about.get(id); often(`at/${id}`, p ? n : 0, t, () => play(name, {}, hear(p, reach))); }
    for (const { id, p, cue: [name, n, reach] } of his) often(`at/${id}`, !still && Math.hypot(p.x - P.pos.x, p.z - P.pos.z) < reach * 2.8 ? n : 0, t, () => play(name, {}, hear(p, reach)));
  }

  // crews.js keeps its own counsel, so what its beasts do is listened for: one that starts after her, one that flinches
  const modes = new WeakMap(); let wolf = 0;
  function crews(t) {
    const all = X.crews?.beasts; if (!all) return;
    for (const b of all.values()) {
      if (b.re?.k === 'eat' && t > wolf) { wolf = t + 3.4 + rand() * 1.6; play('wolfed', {}, hear(b.pos, 12)); } // (captains/gnaw.js: a loaf has rolled to the hungriest of them)
      const was = modes.get(b);
      if (b.mode === was) continue;
      modes.set(b, b.mode);
      if (was === undefined || !b.live) continue;
      if (b.mode === 'chase' && was !== 'strike' && was !== 'flinch' && once('spotted', 0.35)) play('spotted', { size: b.f?.size || 1 }, hear(b.pos, 14));
      else if (b.mode === 'flinch' && once('startled', 0.09)) play('startled', { size: (b.f?.size || 1) * (0.9 + rand() * 0.3) }, hear(b.pos, 14));
    }
  }

  // The star over a beast that's about to strike (combat.js) says now, and so does this. And her own, when she has held a
  // blow as long as it will hold.
  const lit = new WeakMap(); let full = false;
  function stars() {
    const c = X.sys.combat; if (!c) return;
    if (!!c.me?.full !== full) { full = !full; if (full) play('charged'); }
    if (c.inFight) for (const f of c.foes || []) {
      const m = f?.mv; if (m?.m?.id === 'fetch' && m.heard !== m.stage) { m.heard = m.stage; play(m.stage ? 'trundle' : 'wants', {}, foeAt({ foe: f })); } // the magpie, after an acorn: he's seen it, and he's at it with his beak
      const on = !!f?.mv?.glint; if (on === !!lit.get(f)) continue; lit.set(f, on); if (on) play('star', { red: f.glowC > 0xff0000 && (f.glowC >> 8 & 255) < 60 }, foeAt({ foe: f })); }
  }

  // ---------------------------------------------------------------- the music: a verse, then a long quiet. Two minutes of
  // it, about: long enough to hear the place, and to have forgotten there was music
  let verse = null, nextAt = -1, arrived = 0, ended = -99, least = 80, till = 0, fight = null, dbg = '';
  const AHEAD = 0.28;
  const quiet = (s) => { till = Math.max(till, ctx.currentTime + s); nextAt = Math.max(nextAt, till); };
  const begin = (v, t0) => { verse = { ...v, t0, i: 0, cut: Infinity }; dbg = v.people; };
  const stopVerse = () => { if (verse) { verse = null; ended = ctx.currentTime; } };
  /** She has walked into another people's ground: they finish the bar they're in. */
  const cutVerse = () => { if (verse) verse.cut = Math.min(verse.cut, ctx.currentTime + 1.6); };
  function pump(t) {
    if (!verse) return;
    while (verse.i < verse.events.length) {
      const e = verse.events[verse.i], at = verse.t0 + e.t;
      if (at > t + AHEAD) break;
      verse.i++;
      if (at > verse.cut || at < t - 0.12) continue; // after a hitch, what's late is left out, not crowded in
      e.go(Math.max(at, t + 0.004));
    }
    if (t > Math.min(verse.cut, verse.t0 + verse.end)) stopVerse();
  }
  function music(t) {
    if (fight) { if (t + AHEAD > fight.next) nextBar(t); }
    pump(t);
    if (verse || fight) return;
    const p = PLACES[here] || PLACES.fields, S = SEASON[season] || SEASON.autumn, night = dark;
    if (X.sys.combat?.inFight) { quiet(18); return; }
    if (X.ui?.modal) { quiet(35); return; } // nobeast begins to play over a talk, and there's air after it
    if (nextAt < 0) nextAt = t + 26 + rand() * 18; // she wakes to the place first, and the music after
    // somewhere new, after a good quiet, they may begin a little sooner. How good a quiet is never the same twice, or on
    // the road the music would come round like a clock
    if (arrived && t - ended > least && t - arrived > 9) { nextAt = Math.max(till, Math.min(nextAt, t + 6 + rand() * 16)); arrived = 0; }
    if (t < nextAt) return;
    const v = V[p.people]({ n: pieces, have: home, met: p.people === 'hedge' || p.people === 'carr' || p.people === 'delvers' || p.people === 'hares' ? met.includes(p.people) : true });
    begin(v, t + 0.1); least = (88 + rand() * 50) * (night ? 1.2 : 1);
    nextAt = t + v.end + (95 + rand() * 90) * S.rest * (night ? 1.35 : 1) * (phase === 'redsky' ? 1.25 : 1);
  }

  // ---------------------------------------------------------------- a captain
  const boss = () => { const c = X.sys.combat; if (!c?.inFight) return null; for (const f of c.foes || []) if (f?.def?.boss && f.alive !== false && !f.down && !f.hush) return f; return null; };
  let bossT = 0;
  function captain(t) {
    if (t < bossT) return; bossT = t + 0.25;
    const b = boss();
    if (b && !fight) {
      stopVerse();
      const p = PLACES[here]?.people, id = short(b.id || b.def.id || b.def.name || '').toLowerCase(), final = id.includes('tally');
      const who = final || p === 'tally' ? 'tally' : p === 'library' || p === 'burning' ? 'tally' : p;
      fight = { b, who, final, k: 0, next: t + 0.7, withs: met.length ? met : ['library'] };
      dbg = 'fight';
    } else if (!b && fight && t - fight.next > 1.5) endFight();
    else if (b && fight) fight.b = b;
  }
  function nextBar(t) {
    if (!boss() && fight.k > 0) { if (t > fight.next + 0.4) endFight(); return; }
    const life = fight.b.life / (fight.b.maxLife || fight.b.def.life || 1), v = V.fightBar(fight.k++, { who: fight.who, withs: fight.withs, final: fight.final, hard: life < 0.5 });
    const t0 = Math.max(fight.next, t + 0.01);
    verse = { ...v, t0, i: 0, cut: Infinity };
    fight.next = t0 + v.end;
  }
  /** The count stops. It never slows down first. */
  function endFight(won) { if (!fight) return; fight = null; verse = null; ended = ctx.currentTime; quiet(won ? 45 : 20); }

  function startSupper() { stopVerse(); fight = null; sync(); const t = now(); begin(V.supper(met, crewsCame), t + 0.8); A.hush('air', t, 0.55, verse.end - 6, 3); nextAt = t + verse.end + 60; return verse.end; }

  function startLull() { if (!running() || !once('lull', LULL)) return 0; stopVerse(); fight = null; play('lull'); quiet(LULL + 60); return LULL; }

  // ---------------------------------------------------------------- every step, and every tenth of a second
  let tickAt = -1, lastT = ctx.currentTime, snd = -1, mus = -1;
  function run() {
    if (!running()) { lastT = ctx.currentTime; return; }
    const t = now(), dt = Math.min(0.25, t - lastT); lastT = t;
    if (P.mode !== mode || P.mode !== 'walk' || blown || body.s.breath < 12) hers(t, dt);
    stars();
    if (t < tickAt) return;
    tickAt = t + 0.1;
    const s = body.s.settings, a = clamp(Number(s.sound ?? 0.8)), b = clamp(Number(s.music ?? 0.6));
    if (a !== snd || b !== mus) { A.level(a, b, t, snd < 0 ? 0.6 : 0.08); snd = a; mus = b; }
    silent = a === 0 && b === 0;
    dark = (X.sky?.night || 0) > 0.6 && phase !== 'redsky';
    if (silent) return;
    if (a > 0) { air(t); crews(t); }
    for (const k in owed) if (t > owed[k].t) ON[k](owed[k].d);
    if (b > 0) { captain(t); music(t); }
  }
  sync();
  return {
    sync, update: run, still: run,
    /** For a scene: any cue by its name, with its data and a place to come from. cue('leafed'), cue('drip', {}, pos). d.far
     *  or d.way: made to carry, d.reach: exactly how far. Past three times that it isn't played. */
    cue: (name, d = {}, pos) => {
      if (ON[name]) return ON[name](d, pos); const reach = d.reach || (d.way ? 42 : d.far ? 26 : 14);
      const off = pos ? Math.hypot(pos.x - P.pos.x, pos.z - P.pos.z) : 0;
      if (off > reach * 3.2 || (off > 20 && reach === 14 && X.hushed)) return undefined; // too far off to be heard at all, or work going on elsewhere while a held scene has the quiet (the mill's hoist, as she wakes)
      return play(name, d, pos ? hear(pos, reach) : undefined);
    },
    /** Mercy, once, as loud as asked (0.35 is a parry on her Sound-Bow; the end rings at about 0.6). */
    toll: ({ vol = 0.35, dur = 8, after = 0 } = {}) => { if (running() && !silent) A.bell(now() + after, { dur, vol, warble: 0.0012, wet: 0.45 }); },
    /** Mercy's supper, now. Returns how many seconds it lasts. */
    supper: () => (running() && once('supper', 20) ? startSupper() : 0),
    /** Mercy's second ring, and the country going to bed after it. Returns how many seconds it lasts. */
    lull: () => startLull(),
    /** Let a scene have the quiet: no new verse for s seconds, and what's playing finishes its bar. */
    quiet(s = 30) { cutVerse(); quiet(s); },
    ground, unheard, heard, DESK,
    get playing() { return verse || fight ? dbg : ''; },
    /** What a test asks for. */
    A, cues, verses: V, get state() { return { here, season, phase, pieces, home, cast, met, crewsCame, camps: camps.length, fight: fight && { who: fight.who, k: fight.k, withs: fight.withs }, nextAt, ...A.stats }; },
    sing(people, opts = {}) { begin(V[people]({ n: pieces, have: home, ...opts }), now() + 0.05); quiet(verse.end + 50); return verse.end; },
  };
}

// ================================================================ the system
const NOTHING = { cue() {}, toll() {}, supper: () => 0, lull: () => 0, quiet() {}, playing: '' }; // what others may call when there's no sound
export default function make(X) {
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AC || (X.Q.has('manual') && !X.Q.has('sound'))) return { ...NOTHING };
  let ctx = null, S = null, begun = false;
  const start = () => {
    if (!begun) return;
    try {
      if (!ctx) { ctx = new AC({ latencyHint: 'interactive' }); S = bind(X, ctx); S.A.warm(); }
      if (ctx.state !== 'running' && !document.hidden) ctx.resume()?.catch?.(() => {}); // refused: the next click asks again
    } catch (e) { if (!ctx) begun = false; console.warn(`no sound: ${e.message}`); }
  };
  // 'begin' comes from the click or the key that opened the title. A phone's touch only counts once it lifts, ?play
  // begins with no touch at all, and a call or a locked screen can take the sound away: so every touch asks again.
  const active = () => navigator.userActivation?.hasBeenActive ?? true;
  X.bus.on('begin', () => { begun = true; if (active()) start(); });
  const wake = () => { if (begun && (!ctx || ctx.state !== 'running')) start(); };
  for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, wake, { passive: true });
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend()?.catch?.(() => {}); else wake(); });
  return {
    sync() { S?.sync(); }, update() { S?.update(); }, still() { S?.still(); },
    cue: (...a) => S?.cue(...a), toll: (o) => S?.toll(o), supper: () => S?.supper() || 0, lull: () => S?.lull() || 0, quiet: (s) => S?.quiet(s),
    get playing() { return S?.playing || ''; }, get context() { return ctx; }, get on() { return S; },
  };
}
