// Everything standing on the set, and what an order does to it. The set is a list of the sentences that made it, each with
// where you stood and what you were pointing at, so saying them again in the same order builds the same place.
import { TAU, dice, bend, half, edge, bank, height } from './land.js';
import { parse } from './direct.js';

const USUAL = { reeds: 420, grass: 2200, trees: 5, stones: 6, flowers: 150, lilies: 26, herons: 1, birds: 22, fireflies: 80 };
const FEW = { reeds: 60, grass: 500, flowers: 24, lilies: 6, birds: 7, fireflies: 14 }, MOST = { reeds: 3500, grass: 11000, trees: 40, stones: 160, flowers: 2200, lilies: 260, herons: 14, birds: 160, fireflies: 700 };
const HOME = { reeds: 'creek', lilies: 'water', herons: 'creek', stones: 'creek' }; // where each one goes when you don't say
const GROW = 1.7;

export class World {
  things = Object.fromEntries(Object.keys(USUAL).map(k => [k, []])); air = { light: 'dusk', mist: .25, wind: .5, rain: 0, water: 0 };
  script = []; crew = []; dirty = new Set(Object.keys(USUAL)); #turn = 0;

  constructor() { // how the set is dressed before you say anything: thin on purpose
    const r = dice(5), put = (k, x, z, size) => this.#add(k, x, z, size, r, -99);
    for (let i = 0; i < 6500; i++) { const a = r() * TAU, d = 1 + 33 * Math.sqrt(r()), x = Math.cos(a) * d, z = Math.sin(a) * d - 6; if (edge(x, z) > .35) put('grass', x, z, .10 + r() * .22); }
    for (let i = 0; i < 90; i++) { const z = 8 - r() * 60; put('reeds', bank(z, r() < .5 ? -1 : 1, r() * .8 - .4), z, .8 + r() * .7); }
    for (let i = 0; i < 17; i++) { const z = 14 - r() * 90, side = r() < .5 ? -1 : 1; put('trees', bank(z, side, 9 + r() * 26), z, 4.5 + r() * 5); }
    for (let i = 0; i < 9; i++) { const z = 4 - r() * 40; put('stones', bank(z, r() < .5 ? -1 : 1, r() * 1.6 - .5), z, .18 + r() * .35); }
  }

  #add(kind, x, z, size, r, birth) { const t = { x, z, y: height(x, z), size, was: size, since: -99, rot: r() * TAU, seed: r(), birth, death: 1e9 }; this.things[kind].push(t); this.dirty.add(kind); return t; }

  #spot(kind, place, at, r, widen) {
    const lump = (n, wide) => (r() + r() + r() - 1.5) * wide / 1.5;
    if (place === 'there') { const wide = { trees: 6, herons: .4, stones: 1.6, birds: 4 }[kind] || 2.2, a = r() * TAU, d = wide * widen * Math.sqrt(r()); return [at.x + Math.cos(a) * d, at.z + Math.sin(a) * d]; }
    if (place === 'creek' || place === 'water') { const z = at.z + lump(0, 17), side = r() < .5 ? -1 : 1, tuft = Math.sin(z * 1.9 + side) * .5; return [place === 'water' ? bend(z) + (r() * 2 - 1) * half(z) * .85 : bank(z, side, tuft * .5 + r() * 1.1 - (kind === 'herons' ? .7 : .55) + (kind === 'trees' ? 2 + r() * 3 : 0)), z]; }
    if (place === 'hills') { const z = at.eye.z - 60 + r() * 75, side = r() < .5 ? -1 : 1; return [bank(z, side, 17 + r() * 24), z]; }
    if (place === 'everywhere') { const a = r() * TAU, d = kind === 'fireflies' ? 2 + 26 * r() : 4 + 30 * Math.sqrt(r()); return [at.eye.x + Math.cos(a) * d, at.eye.z + Math.sin(a) * d]; }
    const turn = { left: -.75, right: .75, behind: Math.PI }[place], a = at.yaw + turn + (r() - .5) * .7, d = 5 + r() * 15; return [at.eye.x + Math.sin(a) * d, at.eye.z - Math.cos(a) * d];
  }
  #fits(kind, x, z, eye) {
    const e = edge(x, z); if (Math.hypot(x - eye.x, z - eye.z) < (kind === 'trees' ? 3.2 : kind === 'birds' || kind === 'fireflies' ? 0 : .9)) return false; // nothing comes up through you
    if (kind === 'trees' && this.things.trees.some(t => t.death > 1e8 && Math.hypot(t.x - x, t.z - z) < 2.4)) return false;
    return { lilies: e < -.35, herons: e > -.9, reeds: e > -.95, stones: true, birds: true, fireflies: true }[kind] ?? e > .3;
  }

  #inside(t, place, at) {
    const dx = t.x - at.eye.x, dz = t.z - at.eye.z, off = Math.atan2(Math.sin(Math.atan2(dx, -dz) - at.yaw), Math.cos(Math.atan2(dx, -dz) - at.yaw));
    return { there: Math.hypot(t.x - at.x, t.z - at.z) < 4.5, creek: edge(t.x, t.z) < 3, water: edge(t.x, t.z) < 0, hills: edge(t.x, t.z) > 15, left: off < -.15 && off > -2, right: off > .15 && off < 2, behind: Math.abs(off) > 1.8 }[place] ?? true;
  }

  /** Do what was said. at: { x, z } pointed at, yaw, and eye: { x, z }. now: seconds, or -99 to have it already grown. */
  say(words, at, now) {
    const { orders, lost } = parse(words); if (orders[0]?.do === 'undo') return { did: this.undo(now) ? ['Taken back.'] : ['Nothing to take back.'], moves: [], lost: [] };
    const r = dice(977 * ++this.#turn + words.length), log = { words, at, turn: this.#turn, added: [], cut: [], sized: [], air: { ...this.air } }, did = [], moves = [];
    for (const o of orders) {
      if (o.do === 'more') {
        const list = this.things[o.kind], n = Math.min(o.n === 'few' ? FEW[o.kind] || 3 : o.n === 'lots' ? USUAL[o.kind] * 2 : o.n || USUAL[o.kind], MOST[o.kind] - list.filter(t => t.death > 1e8).length), place = o.where || HOME[o.kind] || (o.kind === 'fireflies' || o.kind === 'grass' ? 'everywhere' : 'there'); let made = 0;
        for (let tries = 0; made < n && tries < Math.max(60, n * 14); tries++) {
          const [x, z] = this.#spot(o.kind, place, at, r, 1 + tries / n * .6); if (!this.#fits(o.kind, x, z, at.eye)) continue; // pointing at deep water still gets you a heron, at the nearest edge
          const base = { reeds: 1.1 + r() * 1.1, grass: .14 + r() * .3, trees: 5 + r() * 5, stones: .2 + r() * r() * .9, flowers: .3 + r() * .35, lilies: .14 + r() * .16, herons: 1.05 + r() * .2, birds: .3 + r() * .15, fireflies: .02 }[o.kind];
          const wait = Math.min(2.6, Math.hypot(x - at.x, z - at.z) * .11) + r() * .5; log.added.push(this.#add(o.kind, x, z, base, r, now < 0 ? now : now + wait)); made++; // it spreads out from where you point
        }
        did.push(made ? `${n === 1 ? 'One more' : 'More'} ${n === 1 ? { trees: 'tree', herons: 'heron', stones: 'stone', birds: 'bird', lilies: 'lily', flowers: 'flower' }[o.kind] || o.kind : o.kind}.` : n > 0 ? `There’s no room there for ${o.kind}.` : `That’s all the ${o.kind} this phone should carry.`);
      } else if (o.do === 'less') {
        const hit = this.things[o.kind].filter(t => t.death > 1e8 && this.#inside(t, o.where, at)), out = hit.filter(() => r() < o.share); for (const t of out) { const wait = r() * .7; t.death = now < 0 ? now : now + wait; log.cut.push(t); }
        this.dirty.add(o.kind); did.push(!out.length ? `No ${o.kind} there to lose.` : o.share === 1 ? `Struck the ${o.kind}.` : `Fewer ${o.kind}.`);
      } else if (o.do === 'size') {
        const hit = this.things[o.kind].filter(t => t.death > 1e8 && this.#inside(t, o.where, at)); for (const t of hit) { log.sized.push([t, t.size]); t.was = t.size; t.size *= o.by; t.since = now; } this.dirty.add(o.kind); did.push(hit.length ? `${o.by > 1 ? 'Bigger' : 'Smaller'} ${o.kind}.` : `No ${o.kind} there.`);
      } else if (o.do === 'light') { this.air.light = o.to; did.push({ dawn: 'Dawn.', day: 'Day.', dusk: 'Dusk.', night: 'Night.' }[o.to]); }
      else if (o.do === 'water') { this.air.water = Math.max(-.35, Math.min(.36, this.air.water + o.by * .2)); did.push(o.by > 0 ? 'Water’s up.' : 'Water’s down.'); }
      else if (o.do === 'mist' || o.do === 'wind' || o.do === 'rain') { this.air[o.do] = o.to; did.push(o.to === 0 ? { mist: 'Clear air.', wind: 'Still air.', rain: 'Rain’s off.' }[o.do] : { mist: 'Mist.', wind: 'Wind.', rain: 'Rain.' }[o.do]); }
      else moves.push(o);
    }
    if (lost.length) this.crew.push({ words, lost, at });
    if (log.added.length || log.cut.length || log.sized.length || JSON.stringify(log.air) !== JSON.stringify(this.air)) this.script.push(log);
    return { did, moves, lost };
  }

  undo(now) {
    const l = this.script.pop(); if (!l) return false;
    for (const t of l.added) t.death = now; for (const t of l.cut) { t.death = 1e9; t.birth = now; } for (const [t, s] of l.sized) { t.was = t.size; t.size = s; t.since = now; } this.air = l.air;
    for (const k in this.things) this.dirty.add(k); return true;
  }
  sweep(now) { for (const k in this.things) if (this.things[k].some(t => t.death + GROW < now) && !this.script.some(l => l.cut.some(t => this.things[k].includes(t)))) { this.things[k] = this.things[k].filter(t => t.death + GROW >= now); this.dirty.add(k); } }

  save() { const f = v => Math.round(v * 100) / 100; return this.script.map(({ words, at, turn }) => [words, f(at.x), f(at.z), f(at.yaw), f(at.eye.x), f(at.eye.z), turn]); }
  load(list) { for (const [words, x, z, yaw, ex, ez, turn] of list) { this.#turn = turn - 1; this.say(String(words).slice(0, 300), { x: +x, z: +z, yaw: +yaw, eye: { x: +ex, z: +ez } }, -99); } }
}
