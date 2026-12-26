// The game's world is DMML's world. Jason (2026-12-01): "an evolving game world, not a perfect script."
//
// Everything that changes at the scale of the story is a firing of a locked machine, run by dmml.js (the runtime
// conformance.mjs holds to dmml-hs): where the page is, what she holds, what is open. What changes at the scale of a
// frame (where her feet are, where the camera is) stays in the engine. The log of firings is the save: loading is
// replaying it onto the deployed world, so a save can't hold anything the machines didn't allow.
//
// A game begins from a log too:
// - from the deployed world itself (?from=start), the story's first moment, the page holding nothing; or
// - from data/spine-start.json (the default): the spine trail's firings up to the hedge folk plaiting the rope, as
//   dmml-hs fired them. The page is at the Library with the rope, the lantern, the hazel pole and the coracle; Mercy
//   is three of eight; the Burning is ash; it is autumn.
//
// After every firing of the page's, the world takes its turn with the planner the harness holds to run.py (planner.js):
// the Burning's phase, Hollowhorn's feasts, the crises that move the crews' beasts, Tally's crews walking and burning,
// and what each beast now puts together. Those firings join the log too, so the save replays the world's turns as
// well as the page's.
import { World } from './dmml.js';
import { Walk } from './planner.js';

export const KEY = 'greenstone.slice.log.1';
const PAGE = 'player/page';

export class GameWorld {
  constructor(worldJson, machinesJson, start, from) {
    this.w = new World(worldJson, machinesJson);
    this.from = from;
    for (const f of start) {
      const r = this.w.fire(f.machine, f.transition, f.params);
      if (!r.fired) throw new Error(`the start log was refused at ${f.machine} ${f.transition}: ${r.reason}`);
    }
    this.startLog = start; this.startLength = start.length;
    this.log = [];
    this.version = 0;
    this.heard = []; // the firings of this session, newest last, for the chronicle
    this._may = new Map();
    this.kept = canKeep(); // is what she does being saved? No, where the browser won't allow it, and once another window has the save (elsewhere)
    this.elsewhere = false;
    const saved = load();
    if (saved && saved.from === from && Array.isArray(saved.log)) {
      for (const f of saved.log) {
        if (!f || !this.w.fire(f.machine, f.transition, f.params).fired) break; // a log is only ever cut, never patched
        this.log.push(f);
      }
      if (this.log.length < saved.log.length) try { localStorage.setItem(`${KEY}.cut`, JSON.stringify(saved)); } catch { /* nothing kept */ } // the whole of it, before the next firing writes over it
    }
    this.planner = new Walk('game', { world: worldJson, machines: machinesJson }, null, { world: this.w });
    this.told = []; // the world's own lines, newest last, for the chronicle
    this.ways = [];
    for (const [k, alts] of this.w.facts) {
      const [s, p] = k.split('\u0000');
      if (p === 'a' && alts.some((v) => v.node === 'kind/way')) this.ways.push(s);
    }
  }

  /** Fire a transition. On success it joins the log and the save. */
  fire(f) {
    const r = this.w.fire(f.machine, f.transition, f.params);
    if (r.fired) {
      this.log.push(f);
      this.version++;
      this._may.clear();
      this.heard.push({ f, at: performance.now() });
      this.turn();
      if (!this.elsewhere) this.kept = save({ from: this.from, log: this.log });
    }
    return r;
  }

  /** Another window has the save now: this one stops writing, or each would wipe the other's story. */
  leave() { this.elsewhere = true; this.kept = false; }

  /** The world's turn: everything that follows from what the page just did. */
  turn() {
    const n = this.planner.firings.length, l = this.planner.log.length;
    try { this.planner.ambient(); this.planner.think(); } catch (e) { console.warn(`the world's turn stopped: ${e.message}`); }
    const at = performance.now();
    for (const pf of this.planner.firings.slice(n)) if (pf.fired) this.log.push({ machine: pf.machine, transition: pf.transition, params: pf.params });
    for (const line of this.planner.log.slice(l)) this.told.push({ line: line.trim(), at });
    if (this.planner.firings.slice(n).some((pf) => pf.fired)) { this.version++; this._may.clear(); }
  }

  /** Beasts of a crew still loyal to Tally. */
  loyal(crew) {
    const out = [];
    for (const [k, alts] of this.w.facts) {
      const [s, p] = k.split('\u0000');
      if (p === 'memberOf' && alts.some((v) => v.node === crew) && this.one(s, 'leans') === 'pole/tally') out.push(s);
    }
    return out.sort();
  }

  /** Would this firing go through? Asked of a copy of the world, so asking changes nothing. */
  may(f) {
    if (!f) return { fired: false, reason: 'no-way' };
    const key = JSON.stringify(f);
    if (this._may.has(key)) return this._may.get(key);
    const copy = new World({ facts: [] }, { machines: [] });
    copy.facts = new Map([...this.w.facts].map(([k, v]) => [k, v.slice()]));
    copy.machines = this.w.machines;
    const r = copy.fire(f.machine, f.transition, f.params);
    this._may.set(key, r);
    return r;
  }

  one(s, p) { return this.w.one(s, p); }
  at(who = PAGE) { return this.w.one(who, 'at'); }
  holds(tool, who = PAGE) { return this.w.values(tool, 'heldBy').some((v) => v.node === who); }

  /** The custom/walking firing that would take the page from here to there, by whichever way joins them. */
  walking(here, there, who = PAGE) {
    const way = (id) => ({ id, from: this.one(id, 'from'), to: this.one(id, 'to'), needs: this.one(id, 'needs'), also: this.one(id, 'needsAlso'), knowing: this.one(id, 'needsKnowing') });
    const all = this.ways.map(way);
    const fw = all.find((w) => w.from === here && w.to === there);
    const bw = all.find((w) => w.from === there && w.to === here);
    const w = fw || bw;
    if (!w) return null;
    const back = !fw;
    const params = { who, here, there, way: w.id };
    let t = back ? 'walkBack' : 'walk';
    if (w.knowing) return { machine: 'custom/walking', transition: `${t}Knowing`, params: { ...params, path: w.knowing, known: `know/${who.split('/')[1]}/${w.knowing}` } };
    if (w.needs) { params.tool = w.needs; t += 'With'; }
    if (w.also) { params.other = w.also; t += 'Both'; }
    return { machine: 'custom/walking', transition: t, params };
  }

  /** What a way between two places needs, for telling the player why not. */
  needsOf(here, there) {
    const id = this.ways.find((id) => (this.one(id, 'from') === here && this.one(id, 'to') === there) || (this.one(id, 'from') === there && this.one(id, 'to') === here));
    return id ? this.one(id, 'needs') : undefined;
  }
}

export function forget() { try { localStorage.removeItem(KEY); } catch { /* nothing kept */ } }
function load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }
function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; } } // (a private window, or a full one: this session only)
function canKeep() { try { localStorage.setItem(`${KEY}.try`, '1'); localStorage.removeItem(`${KEY}.try`); return true; } catch { return false; } }
