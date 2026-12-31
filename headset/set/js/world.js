// Everything standing on the set, and what an order does to it. The set is a list of the sentences that made it, each with
// where you stood and what you were pointing at, so saying them again in the same order builds the same place.
import { TAU, dice, bend, half, edge, bank, height } from './land.js';
import { parse } from './direct.js';
import { check } from './thing.js';
import { Facts } from './facts.js';

const USUAL = { reeds: 420, grass: 2200, trees: 5, stones: 6, flowers: 150, lilies: 26, herons: 1, birds: 22, fireflies: 80 };
const FEW = { reeds: 60, grass: 500, flowers: 24, lilies: 6, birds: 7, fireflies: 14 }, MOST = { reeds: 3500, grass: 11000, trees: 40, stones: 160, flowers: 2200, lilies: 260, herons: 14, birds: 160, fireflies: 700 };
const HOME = { reeds: 'creek', lilies: 'water', herons: 'creek', stones: 'creek' }; // where each one goes when you don't say
const GROW = 1.7, CARRY = 60000; // seconds to come up; how many triangles of brought things a phone should carry
const alive = t => t.death > 1e8, cap = s => s[0].toUpperCase() + s.slice(1);

export class World {
  things = Object.fromEntries(Object.keys(USUAL).map(k => [k, []])); air = { light: 'dusk', mist: .25, wind: .5, rain: 0, water: 0 };
  script = []; crew = []; dirty = new Set(Object.keys(USUAL)); #turn = 0;
  shelf = new Map(); fresh = new Set(); facts = new Facts(); #count = 0; // what agents have brought, by name, and what's true of it

  constructor() { // how the set is dressed before you say anything: thin on purpose
    const r = dice(5), put = (k, x, z, size) => this.#add(k, x, z, size, r, -99);
    for (let i = 0; i < 6500; i++) { const a = r() * TAU, d = 1 + 33 * Math.sqrt(r()), x = Math.cos(a) * d, z = Math.sin(a) * d - 6; if (edge(x, z) > .35) put('grass', x, z, .10 + r() * .22); }
    for (let i = 0; i < 90; i++) { const z = 8 - r() * 60; put('reeds', bank(z, r() < .5 ? -1 : 1, r() * .8 - .4), z, .8 + r() * .7); }
    for (let i = 0; i < 17; i++) { const z = 14 - r() * 90, side = r() < .5 ? -1 : 1; put('trees', bank(z, side, 9 + r() * 26), z, 4.5 + r() * 5); }
    for (let i = 0; i < 9; i++) { const z = 4 - r() * 40; put('stones', bank(z, r() < .5 ? -1 : 1, r() * 1.6 - .5), z, .18 + r() * .35); }
  }

  #add(kind, x, z, size, r, birth) { const t = { x, z, y: height(x, z), size, was: size, since: -99, rot: r() * TAU, seed: r(), birth, death: 1e9 }; this.things[kind].push(t); this.dirty.add(kind); return t; }

  #spot(kind, place, at, r, widen, few) {
    const b = this.shelf.get(kind); if (b && place === 'there') { const a = r() * TAU, d = (few ? .1 : b.room * 2) * widen + (few ? b.room * 1.5 : 1) * (widen - 1) * r(); return [at.x + Math.cos(a) * d, at.z + Math.sin(a) * d]; }
    if (b && place === 'creek') { const z = at.z + (r() + r() + r() - 1.5) * (few ? 3 * widen : 11 * widen); return [bank(z, r() < .5 ? -1 : 1, Math.min(2.5, b.room * .6) + .2 + r() * .9 * widen), z]; }
    const lump = (n, wide) => (r() + r() + r() - 1.5) * wide / 1.5;
    if (place === 'there') { const wide = { trees: 6, herons: .4, stones: 1.6, birds: 4 }[kind] || 2.2, a = r() * TAU, d = wide * widen * Math.sqrt(r()); return [at.x + Math.cos(a) * d, at.z + Math.sin(a) * d]; }
    if (place === 'creek' || place === 'water') { const z = at.z + lump(0, 17), side = r() < .5 ? -1 : 1, tuft = Math.sin(z * 1.9 + side) * .5; return [place === 'water' ? bend(z) + (r() * 2 - 1) * half(z) * .85 : bank(z, side, tuft * .5 + r() * 1.1 - (kind === 'herons' ? .7 : .55) + (kind === 'trees' ? 2 + r() * 3 : 0)), z]; }
    if (place === 'hills') { const z = at.eye.z - 60 + r() * 75, side = r() < .5 ? -1 : 1; return [bank(z, side, 17 + r() * 24), z]; }
    if (place === 'everywhere') { const a = r() * TAU, d = kind === 'fireflies' ? 2 + 26 * r() : 4 + 30 * Math.sqrt(r()); return [at.eye.x + Math.cos(a) * d, at.eye.z + Math.sin(a) * d]; }
    const turn = { left: -.75, right: .75, behind: Math.PI }[place], a = at.yaw + turn + (r() - .5) * .7, d = 5 + r() * 15; return [at.eye.x + Math.sin(a) * d, at.eye.z - Math.cos(a) * d];
  }
  #fits(kind, x, z, eye) {
    const b = this.shelf.get(kind); if (b) { const e = edge(x, z); return Math.hypot(x - eye.x, z - eye.z) > b.room + .9 && (b.floats || b.belongs === 'water' ? e < -.25 : e > .2) && ![...this.shelf.values()].some(o => this.things[o.name].some(t => alive(t) && Math.hypot(t.x - x, t.z - z) < (o.room + b.room) * .85)) && !this.things.trees.some(t => alive(t) && Math.hypot(t.x - x, t.z - z) < b.room + .5); }
    const e = edge(x, z); if (Math.hypot(x - eye.x, z - eye.z) < (kind === 'trees' ? 3.2 : kind === 'birds' || kind === 'fireflies' ? 0 : .9)) return false; // nothing comes up through you
    if (kind === 'trees' && this.things.trees.some(t => t.death > 1e8 && Math.hypot(t.x - x, t.z - z) < 2.4)) return false;
    return { lilies: e < -.35, herons: e > -.9, reeds: e > -.95, stones: true, birds: true, fireflies: true }[kind] ?? e > .3;
  }

  #inside(t, place, at) {
    const dx = t.x - at.eye.x, dz = t.z - at.eye.z, off = Math.atan2(Math.sin(Math.atan2(dx, -dz) - at.yaw), Math.cos(Math.atan2(dx, -dz) - at.yaw));
    return { there: Math.hypot(t.x - at.x, t.z - at.z) < 4.5, creek: edge(t.x, t.z) < 3, water: edge(t.x, t.z) < 0, hills: edge(t.x, t.z) > 15, left: off < -.15 && off > -2, right: off > .15 && off < 2, behind: Math.abs(off) > 1.8 }[place] ?? true;
  }

  /** One more of a brought thing, standing. It's told what it is, so it can be asked and it can do things. */
  #stand(b, x, z, size, rot, seed, birth) { const t = { x, z, y: height(x, z), size, was: size, since: -99, rot, seed, birth, death: 1e9, mode: b.starts, changed: -99, n: null }; t.n = this.facts.stand(b, ++this.#count); this.things[b.name].push(t); this.dirty.add(b.name); return t; }
  #turned(b, x, z, eye, r) { const any = r() * TAU; return b.faces === 'you' ? Math.atan2(eye.x - x, eye.z - z) + (any / TAU - .5) * .3 : b.faces === 'creek' ? (bend(z) > x ? 1 : -1) * TAU / 4 : any; }
  #room(b) { let used = 0; for (const o of this.shelf.values()) used += o.triangles * this.things[o.name].filter(alive).length; return Math.max(0, Math.min(200 - this.things[b.name].filter(alive).length, Math.floor((CARRY - used) / b.triangles))); }
  /** After any change, things that act by themselves get their turn, and may set each other off, for a few rounds. */
  #settle(now, did) {
    this.facts.air(this.air); const told = new Map(); for (let round = 0; round < 4; round++) { let any = false; for (const b of this.shelf.values()) b.does.forEach((d, i) => { if (!d.itself || this.facts.waiting(d)) return; let n = 0; for (const t of this.things[b.name]) if (alive(t) && this.facts.do(t.n, i)) n++; if (n) { any = true; told.set(b.name, d.says || this.#now(b, n, d.to)); } }); if (!any) break; }
    for (const b of this.shelf.values()) for (const t of this.things[b.name]) { const m = this.facts.state(b, t.n); if (Object.hasOwn(b.states, m) && m !== t.mode) { t.mode = m; t.changed = now; this.dirty.add(b.name); } } did.push(...told.values());
  }
  #now(b, n, to) { return `The ${n === 1 ? b.name : b.plural} ${n === 1 ? 'is' : 'are'} ${to}.`; }

  /**
   * Take in a thing an agent made, and stand some of it on the set. Bringing the same name again replaces the ones that are there.
   * put: { n, where, at } or { spots: [[x, z, rot, size, seed], ...] }; still if it's being worked on and shouldn't grow in again.
   * Gives back { wrong } or { thing, stood, did }.
   */
  bring(raw, put, now, by) {
    const { thing: b, wrong } = check(raw); if (!b) return { wrong }; if (by) b.by = by; const was = this.shelf.get(b.name), still = put.still && was, last = this.script.at(-1), log = { bring: b, prev: was, words: b.name, at: put.at, added: [], cut: [], sized: [], air: { ...this.air }, facts: this.facts.now }, did = [], old = was ? this.things[b.name].filter(alive) : [];
    let spots = put.spots; if (!spots && old.length && put.n == null && !put.where) spots = old.map(t => [t.x, t.z, t.rot, t.size, t.seed]); for (const t of old) { t.death = still ? now - 9 : now; log.cut.push(t); this.facts.leave(was, t.n); } this.things[b.name] ??= []; this.shelf.set(b.name, b); this.facts.learn(b); this.fresh.add(b.name);
    if (spots) for (const [x, z, rot, size, seed] of spots.slice(0, Math.min(200, this.#room(b)))) log.added.push(this.#stand(b, x, z, size ?? 1, rot ?? this.#turned(b, x, z, put.at.eye, dice(x * 97 + z)), seed ?? .5, still ? -99 : now));
    else { const r = dice(977 * (this.script.length + 1) + b.name.length); this.#more(b, put.n ?? b.usual, put.where || b.belongs, put.at, r, now, log); }
    // the link keeps them as they came, since what's said to them later is said again later
    this.dirty.add(b.name); log.stood = log.added.map(t => [t.x, t.z, t.rot, t.size, t.seed].map(v => Math.round(v * 1e3) / 1e3)); this.#settle(now, did);
    // touching up what was just brought is all one thing to take back
    if (last?.bring?.name === b.name) { Object.assign(log, { prev: last.prev, facts: last.facts, air: last.air, cut: last.cut }); this.script.pop(); } this.script.push(log); return { thing: b, stood: log.added.length, did };
  }
  #more(b, n, place, at, r, now, log) {
    n = Math.min(n, this.#room(b)); let made = 0; for (let tries = 0; made < n && tries < Math.max(140, n * 20); tries++) { const [x, z] = this.#spot(b.name, place, at, r, 1 + tries / (n + 12) * .6, n < 3); if (!this.#fits(b.name, x, z, at.eye)) continue; const wait = Math.min(2.6, Math.hypot(x - at.x, z - at.z) * .11) + r() * .5; log.added.push(this.#stand(b, x, z, 1 + (r() * 2 - 1) * b.varies, this.#turned(b, x, z, at.eye, r), r(), now < 0 ? now : now + wait)); made++; } return [made, n];
  }

  /** What's under the dot, in words: what it is, how it is now, what you can ask of it and who brought it. */
  ask(at) {
    let best = null, near = 1; const dx = at.x - at.eye.x, dz = at.z - at.eye.z, L = dx * dx + dz * dz || 1; for (const b of this.shelf.values()) for (const t of this.things[b.name]) if (alive(t)) { const k = Math.max(0, Math.min(1, ((t.x - at.eye.x) * dx + (t.z - at.eye.z) * dz) / L)), d = Math.hypot(at.eye.x + dx * k - t.x, at.eye.z + dz * k - t.z) / (b.room + .6); if (d < near) { near = d; best = [b, t]; } }
    if (!best) return null; const [b, t] = best, can = b.does.filter(d => !d.itself && (d.from === undefined || d.from === t.mode)); return { title: cap(b.name), lines: [b.what, ...(Object.keys(b.states).length > 1 ? [`Right now: ${t.mode}.`] : [])], hint: [can.length ? `You can say: ${can.map(d => d.name).join(', ')}` : '', b.by ? `Brought by ${b.by}` : ''].filter(Boolean).join('. ') };
  }

  /** Do what was said. at: { x, z } pointed at, yaw, and eye: { x, z }. now: seconds, or -99 to have it already grown. */
  say(words, at, now) {
    const { orders, lost } = parse(words, [...this.shelf.values()]); if (orders[0]?.do === 'undo') return { did: this.undo(now) ? ['Taken back.'] : ['Nothing to take back.'], moves: [], lost: [] };
    const r = dice(977 * ++this.#turn + words.length), log = { words, at, turn: this.#turn, added: [], cut: [], sized: [], air: { ...this.air }, facts: this.facts.now }, did = [], moves = [];
    for (const o of orders) {
      const b = this.shelf.get(o.kind);
      if (o.do === 'act') {
        const d = b.does[o.does], hit = this.things[b.name].filter(t => alive(t) && this.#inside(t, o.where, at)).sort((p, q) => Math.hypot(p.x - at.x, p.z - at.z) - Math.hypot(q.x - at.x, q.z - at.z)), n = typeof o.n === 'number' ? o.n : o.n === 'few' ? 3 : 1e3; this.facts.air(this.air); let done = 0; for (const t of hit) { if (done >= n) break; if (this.facts.do(t.n, o.does)) done++; } const wait = this.facts.waiting(d);
        did.push(done ? d.says || this.#now(b, done, d.to) : !hit.length ? `There’s no ${b.name} there.` : wait ? d.wont || `Not yet: ${wait[0]} has to be ${wait[1]}.` : hit.some(t => this.facts.state(b, t.n) === d.to) ? `Already ${d.to}.` : `Not while it’s ${this.facts.state(b, hit[0].n)}.`);
      } else if (o.do === 'more' && b) {
        const [made, n] = this.#more(b, o.n === 'few' ? 3 : o.n === 'lots' ? b.usual * 3 + 2 : o.n || b.usual, o.where || b.belongs, at, r, now, log); did.push(made ? `${made === 1 ? 'One more' : 'More'} ${made === 1 ? b.name : b.plural}.` : n > 0 ? `There’s no room there for ${b.plural}.` : 'That’s all this phone should carry.');
      } else if (o.do === 'more') {
        const list = this.things[o.kind], n = Math.min(o.n === 'few' ? FEW[o.kind] || 3 : o.n === 'lots' ? USUAL[o.kind] * 2 : o.n || USUAL[o.kind], MOST[o.kind] - list.filter(t => t.death > 1e8).length), place = o.where || HOME[o.kind] || (o.kind === 'fireflies' || o.kind === 'grass' ? 'everywhere' : 'there'); let made = 0;
        for (let tries = 0; made < n && tries < Math.max(60, n * 14); tries++) {
          const [x, z] = this.#spot(o.kind, place, at, r, 1 + tries / n * .6); if (!this.#fits(o.kind, x, z, at.eye)) continue; // pointing at deep water still gets you a heron, at the nearest edge
          const base = { reeds: 1.1 + r() * 1.1, grass: .14 + r() * .3, trees: 5 + r() * 5, stones: .2 + r() * r() * .9, flowers: .3 + r() * .35, lilies: .14 + r() * .16, herons: 1.05 + r() * .2, birds: .3 + r() * .15, fireflies: .02 }[o.kind];
          const wait = Math.min(2.6, Math.hypot(x - at.x, z - at.z) * .11) + r() * .5; log.added.push(this.#add(o.kind, x, z, base, r, now < 0 ? now : now + wait)); made++; // it spreads out from where you point
        }
        did.push(made ? `${n === 1 ? 'One more' : 'More'} ${n === 1 ? { trees: 'tree', herons: 'heron', stones: 'stone', birds: 'bird', lilies: 'lily', flowers: 'flower' }[o.kind] || o.kind : o.kind}.` : n > 0 ? `There’s no room there for ${o.kind}.` : `That’s all the ${o.kind} this phone should carry.`);
      } else if (o.do === 'less') {
        const hit = this.things[o.kind].filter(t => t.death > 1e8 && this.#inside(t, o.where, at)), out = hit.filter(() => r() < o.share); for (const t of out) { const wait = r() * .7; t.death = now < 0 ? now : now + wait; log.cut.push(t); if (b) this.facts.leave(b, t.n); }
        const it = b?.plural ?? o.kind; this.dirty.add(o.kind); did.push(!out.length ? `No ${it} there to lose.` : o.share === 1 ? `Struck the ${b && out.length === 1 ? b.name : it}.` : `Fewer ${it}.`);
      } else if (o.do === 'size') {
        const hit = this.things[o.kind].filter(t => t.death > 1e8 && this.#inside(t, o.where, at)); for (const t of hit) { log.sized.push([t, t.size]); t.was = t.size; t.size *= o.by; t.since = now; } this.dirty.add(o.kind); did.push(hit.length ? `${o.by > 1 ? 'Bigger' : 'Smaller'} ${b ? hit.length === 1 ? b.name : b.plural : o.kind}.` : `No ${b?.plural ?? o.kind} there.`);
      } else if (o.do === 'light') { this.air.light = o.to; did.push({ dawn: 'Dawn.', day: 'Day.', dusk: 'Dusk.', night: 'Night.' }[o.to]); }
      else if (o.do === 'water') { this.air.water = Math.max(-.35, Math.min(.36, this.air.water + o.by * .2)); did.push(o.by > 0 ? 'Water’s up.' : 'Water’s down.'); }
      else if (o.do === 'mist' || o.do === 'wind' || o.do === 'rain') { this.air[o.do] = o.to; did.push(o.to === 0 ? { mist: 'Clear air.', wind: 'Still air.', rain: 'Rain’s off.' }[o.do] : { mist: 'Mist.', wind: 'Wind.', rain: 'Rain.' }[o.do]); }
      else moves.push(o);
    }
    if (lost.length) this.crew.push({ words, lost, at }); this.#settle(now, did);
    if (this.shelf.size && this.facts.now !== log.facts || log.added.length || log.cut.length || log.sized.length || JSON.stringify(log.air) !== JSON.stringify(this.air)) this.script.push(log);
    return { did, moves, lost };
  }

  undo(now) {
    const l = this.script.pop(); if (!l) return false;
    for (const t of l.added) t.death = now; for (const t of l.cut) { t.death = 1e9; t.birth = now; } for (const [t, s] of l.sized) { t.was = t.size; t.size = s; t.since = now; } this.air = l.air;
    this.facts.now = l.facts; if (l.bring) { this.fresh.add(l.bring.name); if (l.prev) { this.shelf.set(l.prev.name, l.prev); this.facts.learn(l.prev); } else { this.shelf.delete(l.bring.name); this.facts.forget(l.bring); } } this.#settle(now, []);
    for (const k in this.things) this.dirty.add(k); return true;
  }
  sweep(now) { for (const k in this.things) if (this.things[k].some(t => t.death + GROW < now) && !this.script.some(l => l.cut.some(t => this.things[k].includes(t)))) { this.things[k] = this.things[k].filter(t => t.death + GROW >= now); this.dirty.add(k); } }

  save() { const f = v => Math.round(v * 100) / 100; return this.script.map(({ words, at, turn, bring, stood }) => bring ? { bring, at: stood } : [words, f(at.x), f(at.z), f(at.yaw), f(at.eye.x), f(at.eye.z), turn]); }
  load(list) { for (const e of list) { if (!Array.isArray(e)) { if (e?.bring) this.bring(e.bring, { spots: (Array.isArray(e.at) ? e.at : []).filter(s => Array.isArray(s) && s.length === 5 && s.every(Number.isFinite)), at: { x: 0, z: 0, yaw: 0, eye: { x: 0, z: 99 } } }, -99); continue; } const [words, x, z, yaw, ex, ez, turn] = e; this.#turn = turn - 1; this.say(String(words).slice(0, 300), { x: +x, z: +z, yaw: +yaw, eye: { x: +ex, z: +ez } }, -99); } }
}
