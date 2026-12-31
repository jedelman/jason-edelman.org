// What's true on the set, kept as DMML facts, and changed only by machines. The air is five machines. Each thing an agent brings
// is one more, with a copy for every one that's standing. So "the lantern is lit" is a fact that a firing made and the next
// firing can use up, and a rule like "only when the water's high" is a guard the engine holds, not an if in this file.
// The engine is Jason's own, from jedelman/dmml, the same copy Greenstone runs on.
import { World as Graph } from '../../../greenstone/3d/js/dmml.js';
import { AIR, id } from './thing.js';

const self = { kind: 'self' }, node = value => ({ kind: 'node', value }), param = value => ({ kind: 'param', value }), any = { kind: 'var', value: 'one' };
const says = (subject, predicate, value) => ({ kind: 'assert', subject, predicate, value }), become = how => [{ kind: 'retract', subject: self, hops: [], predicate: 'state' }, says(self, 'state', node(how))];
const START = { light: 'dusk', rain: 'no', mist: 'no', wind: 'breeze', water: 'usual' };
const needs = ([who, how]) => ({ negated: false, exists: { anchor: node(id(who)), hops: [...(Object.hasOwn(AIR, who) ? [] : [{ predicate: 'has', term: any }]), { predicate: 'state', term: node(id(how)) }] } }); // "bell ringing" means some bell is

export class Facts {
  constructor() { this.w = new Graph({ facts: Object.entries(START).map(([k, v]) => [k, 'state', { node: v }]) }, { machines: Object.entries(AIR).map(([k, l]) => ({ node: k, states: l.map(ident => ({ ident })), transitions: l.map(v => ({ ident: `to_${v}`, params: [], guards: [], effects: become(v) })) })) }); }
  get now() { return this.w.facts; } set now(f) { this.w.facts = f; } // every firing makes a new set of facts, so the old one is there to go back to

  air(a) { const now = { light: a.light, rain: a.rain > 0 ? 'yes' : 'no', mist: a.mist > .5 ? 'yes' : 'no', wind: a.wind === 0 ? 'still' : a.wind > 1 ? 'strong' : 'breeze', water: a.water < -.1 ? 'low' : a.water > .1 ? 'high' : 'usual' }; for (const k in now) if (this.w.one(k, 'state') !== now[k]) this.w.fire(k, `to_${now[k]}`); }
  learn(t) { const k = id(t.name), one = param('one'); this.w.machines.set(k, { node: k, states: [], transitions: [{ ident: 'stand', params: ['one'], guards: [], effects: [says(self, 'has', one), says(one, 'a', self), says(one, 'state', node(id(t.starts)))] }, { ident: 'leave', params: ['one'], guards: [], effects: [{ kind: 'retract', subject: self, hops: [], predicate: 'has', value: one }] }] }); }
  forget(t) { this.w.machines.delete(id(t.name)); }
  stand(t, n) { const k = id(t.name), one = `${k}/${n}`; this.w.machines.set(one, { node: one, states: Object.keys(t.states).map(s => ({ ident: id(s) })), transitions: t.does.map((d, i) => ({ ident: `do_${i}`, params: [], ...(d.from !== undefined ? { from: id(d.from) } : {}), to: id(d.to), guards: d.needs.map(needs), effects: become(id(d.to)) })) }); this.w.fire(k, 'stand', { one }); return one; }
  leave(t, one) { this.w.fire(id(t.name), 'leave', { one }); }
  /** Try doing number i of thing `one`. True if the engine let it. */
  do(one, i) { return this.w.fire(one, `do_${i}`).fired; }
  state(t, one) { const s = this.w.one(one, 'state'); return Object.keys(t.states).find(n => id(n) === s) ?? t.starts; }
  /** The first thing a doing is still waiting for, or null. */
  waiting(d) { return d.needs.find(([who, how]) => !(Object.hasOwn(AIR, who) ? [who] : this.w.values(id(who), 'has').map(v => v.node)).some(n => this.w.one(n, 'state') === id(how))) ?? null; }
}
