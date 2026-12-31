// What a thing is, when an agent brings one: its shape, what it's called, where it belongs and what it can do. It's all data.
// Nothing in it runs here, and it's checked before it's let in, whether it came from an agent or in a link. What it can do
// becomes a small DMML machine (facts.js), so a lantern is lit because a fact says so, not because a picture changed.
import { Kit } from './kit.js';
import { KINDS } from './direct.js';

export const PLACES = ['there', 'creek', 'water', 'hills', 'everywhere'];
/** What the air and the creek can be, for a thing that minds. */
export const AIR = { light: ['dawn', 'day', 'dusk', 'night'], rain: ['no', 'yes'], mist: ['no', 'yes'], wind: ['still', 'breeze', 'strong'], water: ['low', 'usual', 'high'] };
const MOST = { parts: 80, triangles: 6000, colors: 8, states: 6, does: 10 }, AXES = { x: 0, y: 1, z: 2 };
export const id = name => name.replace(/ /g, '_');

/** Look a thing over. Gives back { thing, wrong }: a clean copy, or what's wrong with it in words an agent can act on. */
export function check(raw) {
  const wrong = [], bad = t => { if (wrong.length < 12) wrong.push(t); }, isObj = v => !!v && typeof v === 'object' && !Array.isArray(v); if (!isObj(raw)) return { wrong: ['A thing is an object.'] };
  const num = (v, lo, hi, or, what) => { if (v === undefined || v === null) return or; if (typeof v !== 'number' || !Number.isFinite(v)) { bad(`${what} should be a number.`); return or; } if (v < lo || v > hi) bad(`${what} is ${v}; it has to be from ${lo} to ${hi}.`); return Math.round(v * 1e4) / 1e4; };
  const near = (v, lo, hi, or, what) => typeof v === 'number' && Number.isFinite(v) ? num(Math.max(lo, Math.min(hi, v)), lo, hi, or, what) : num(v, lo, hi, or, what); // where a little too much isn't worth sending back
  const vec = (v, n, lo, hi, or, what) => { if (v === undefined && or) return or; if (!Array.isArray(v) || v.length !== n) { bad(`${what} should be ${n} numbers.`); return or || Array(n).fill(0); } return v.map((x, i) => num(x, lo, hi, 0, `${what}[${i}]`)); };
  const word = (v, what) => { const t = String(v ?? '').toLowerCase().replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim(); if (!t || t.length > 28) bad(`${what} should be a word or two in plain letters.`); return t.slice(0, 28); };
  const text = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, n), hex = (v, what) => { if (!/^#[0-9a-f]{6}$/i.test(v)) { bad(`${what} should look like #a1b2c3.`); return '#888888'; } return v.toLowerCase(); };
  const some = (v, n, what) => { if (v === undefined) return []; if (!Array.isArray(v)) { bad(`${what} should be a list.`); return []; } if (v.length > n) bad(`${what} has ${v.length}; the most is ${n}.`); return v.slice(0, n); }, pick = (v, from, or, what) => { if (v === undefined) return or; if (!from.includes(v)) { bad(`${what} is “${text(v, 20)}”; it can be ${from.join(', ')}.`); return or; } return v; };

  const name = word(raw.name, 'name'); if (Object.hasOwn(KINDS, name) || Object.hasOwn(KINDS, `${name}s`) || Object.hasOwn(AIR, name)) bad(`The set already has its own ${name}. Call yours something else.`); if (['constructor', 'prototype'].includes(name)) bad('Pick another name.');
  const t = { name, plural: raw.plural ? word(raw.plural, 'plural') : `${name}s`, words: some(raw.words, 10, 'words').map((w, i) => word(w, `words[${i}]`)), what: text(raw.what, 180), by: text(raw.by, 40) }; if (!t.what) bad('what is missing: one plain sentence on what this thing is.');
  Object.assign(t, { belongs: pick(raw.belongs, PLACES, 'there', 'belongs'), faces: pick(raw.faces, ['you', 'creek', 'any'], 'any', 'faces'), usual: Math.round(near(raw.usual, 1, 40, 1, 'usual')), varies: near(raw.varies, 0, .5, 0, 'varies'), gives: near(raw.gives, 0, 1, 0, 'gives'), floats: raw.floats === true });

  if (!isObj(raw.colors) || !Object.keys(raw.colors).length) bad('colors is missing: name each color, like { "stone": "#8a857a" }.'); const colors = Object.entries(isObj(raw.colors) ? raw.colors : {}); if (colors.length > MOST.colors) bad(`colors has ${colors.length}; the most is ${MOST.colors}.`);
  t.colors = Object.fromEntries(colors.slice(0, MOST.colors).map(([k, v]) => [text(k, 24), hex(v, `colors.${text(k, 24)}`)])); const hue = Object.keys(t.colors);
  if (raw.states !== undefined && !isObj(raw.states)) bad('states should be an object, a name for each.'); const states = Object.entries(isObj(raw.states) && Object.keys(raw.states).length ? raw.states : { here: {} }); if (states.length > MOST.states) bad(`states has ${states.length}; the most is ${MOST.states}.`);
  t.states = Object.fromEntries(states.slice(0, MOST.states).map(([k, v]) => { const n = word(k, `states.${text(k, 20)}`), s = {}; v = isObj(v) ? v : {}; if (v.glow !== undefined) { s.glow = {}; for (const [c, h] of Object.entries(isObj(v.glow) ? v.glow : {}).slice(0, 8)) { if (!hue.includes(c)) bad(`states.${n}.glow names “${text(c, 24)}”, which isn’t in colors.`); else s.glow[c] = hex(h, `states.${n}.glow.${c}`); } } if (v.turns !== undefined) s.turns = near(v.turns, -3, 3, 0, `states.${n}.turns`); if (v.swings !== undefined) s.swings = near(v.swings, 0, 60, 0, `states.${n}.swings`); return [n, s]; }));
  const named = Object.keys(t.states); t.starts = raw.starts === undefined ? named[0] : pick(word(raw.starts, 'starts'), named, named[0], 'starts'); const known = (v, what) => { const s = word(v, what); if (!named.includes(s)) bad(`${what} is “${s}”, which isn’t one of the states: ${named.join(', ')}.`); return s; };
  if (raw.moves !== undefined) t.moves = { at: vec(raw.moves?.at, 3, -15, 15, null, 'moves.at'), axis: pick(raw.moves?.axis, ['x', 'y', 'z'], 'x', 'moves.axis') };

  const parts = some(raw.parts, MOST.parts, 'parts'); if (!parts.length) bad('parts is missing: a thing needs a shape.');
  t.parts = parts.map((p, i) => {
    const w = `parts[${i}]`, o = {}; if (!isObj(p)) { bad(`${w} should be an object.`); return { shape: 'ball', at: [0, 0, 0], size: [.1, .1, .1], color: hue[0] }; } o.shape = pick(p.shape, ['box', 'tube', 'ball', 'ring'], 'box', `${w}.shape`); if (p.shape === undefined) bad(`${w}.shape is missing: box, tube, ball or ring.`);
    o.color = p.color ?? hue[0]; if (!hue.includes(o.color)) { bad(`${w}.color is “${text(p.color, 24)}”, which isn’t in colors.`); o.color = hue[0]; }
    if (o.shape === 'tube') { o.path = some(p.path, 12, `${w}.path`).map((v, j) => vec(v, 3, -15, 15, null, `${w}.path[${j}]`)); if (o.path.length < 2) bad(`${w}.path needs two points or more.`); for (let j = 1; j < o.path.length; j++) if (Math.hypot(...o.path[j].map((v, k) => v - o.path[j - 1][k])) < .002) bad(`${w}.path[${j}] is the same point as the one before.`); o.thick = Array.isArray(p.thick) ? p.thick.map((v, j) => num(v, 0, 5, .03, `${w}.thick[${j}]`)) : num(p.thick, .002, 5, .03, `${w}.thick`); if (Array.isArray(o.thick) && o.thick.length !== o.path.length) bad(`${w}.thick needs one number for each point of the path, or just one number.`); o.sides = Math.round(near(p.sides, 3, 16, 6, `${w}.sides`)); }
    else { o.at = vec(p.at, 3, -15, 15, null, `${w}.at`); if (o.shape === 'ring') { o.radius = num(p.radius, .01, 10, .5, `${w}.radius`); o.thick = num(p.thick, .002, 3, .03, `${w}.thick`); o.axis = pick(p.axis, ['x', 'y', 'z'], 'y', `${w}.axis`); } else o.size = vec(p.size, 3, .002, 24, null, `${w}.size`); if (p.turn !== undefined) o.turn = vec(p.turn, 3, -360, 360, null, `${w}.turn`); if (o.shape === 'box' && p.top !== undefined) o.top = vec(p.top, 2, 0, 2, null, `${w}.top`); }
    if (p.around !== undefined) o.around = { n: Math.round(near(p.around?.n, 2, 40, 2, `${w}.around.n`)), axis: pick(p.around?.axis, ['x', 'y', 'z'], 'y', `${w}.around.axis`), at: vec(p.around?.at, 3, -15, 15, [0, 0, 0], `${w}.around.at`) }; if (p.row !== undefined) o.row = { n: Math.round(near(p.row?.n, 2, 40, 2, `${w}.row.n`)), step: vec(p.row?.step, 3, -10, 10, null, `${w}.row.step`) };
    if (p.moves === true) { o.moves = true; if (!t.moves) bad(`${w} moves, but the thing has no moves: say where it turns, like { "at": [0, 1, 0], "axis": "x" }.`); } if (p.only !== undefined) o.only = some(p.only, MOST.states, `${w}.only`).map((s, j) => known(s, `${w}.only[${j}]`)); return o;
  });

  t.does = some(raw.does, MOST.does, 'does').map((d, i) => {
    const w = `does[${i}]`, o = {}; if (!isObj(d)) { bad(`${w} should be an object.`); return { name: 'x', words: [], to: named[0], needs: [] }; } o.name = word(d.name, `${w}.name`); o.words = [...new Set([o.name, ...some(d.words, 8, `${w}.words`).map((x, j) => word(x, `${w}.words[${j}]`))])]; if (d.from !== undefined) o.from = known(d.from, `${w}.from`); o.to = known(d.to, `${w}.to`);
    o.needs = some(d.needs, 4, `${w}.needs`).map((n, j) => { const [who, how] = Array.isArray(n) ? n : []; const a = word(who, `${w}.needs[${j}][0]`), b = word(how, `${w}.needs[${j}][1]`); if (Object.hasOwn(AIR, a) && !AIR[a].includes(b)) bad(`${w}.needs says ${a} is “${b}”; ${a} can be ${AIR[a].join(', ')}.`); return [a, b]; });
    if (d.itself === true) { o.itself = true; if (!o.needs.length) bad(`${w} happens by itself, so it needs something to wait for in needs.`); if (o.from === o.to || o.from === undefined) bad(`${w} happens by itself, so it needs a from that isn’t its to.`); } if (d.says) o.says = text(d.says, 90); if (d.wont) o.wont = text(d.wont, 90); return o;
  });
  if (wrong.length) return { wrong };
  const n = Math.max(...named.map(s => mesh(t, s).length / 21)); if (n > MOST.triangles) return { wrong: [`That’s ${n} triangles; the most is ${MOST.triangles}. Fewer sides, or fewer copies.`] }; if (!n) return { wrong: [`Nothing shows when it’s ${named.find(s => !mesh(t, s).length)}.`] };
  const box = extent(mesh(t, t.starts)); t.room = num(raw.room, .1, 12, Math.round(Math.max(.15, Math.min(12, box.wide)) * 1e4) / 1e4, 'room'); t.tall = Math.max(.05, box.top); t.triangles = n; return wrong.length ? { wrong } : { thing: t, wrong };
}

/** The shape of a thing in one of its states, in metres: x y z part nx ny nz. Part is its color, plus 8 if it's the piece that moves. */
export function mesh(t, state) {
  const k = new Kit(), hue = Object.keys(t.colors), spin = (v, axis, a) => { const [i, j] = axis === 'x' ? [1, 2] : axis === 'y' ? [2, 0] : [0, 1], c = Math.cos(a), s = Math.sin(a), o = [...v]; o[i] = v[i] * c - v[j] * s; o[j] = v[i] * s + v[j] * c; return o; };
  for (const p of t.parts) {
    if (p.only && !p.only.includes(state)) continue; const part = hue.indexOf(p.color) + (p.moves ? 8 : 0), from = k.v.length, c = p.at;
    if (p.shape === 'box') k.box([0, 0, 0], p.size.map(v => v / 2), part, p.top); else if (p.shape === 'ball') { const big = Math.max(...p.size), rows = big > 1 ? 10 : big > .25 ? 7 : 5; k.ball([0, 0, 0], p.size.map(v => v / 2), part, rows, Math.round(rows * 1.6)); }
    else if (p.shape === 'ring') { const n = p.radius > .6 ? 24 : 14, pts = Array.from({ length: n + 1 }, (_, i) => { const a = i / n * Math.PI * 2; return { x: [0, Math.cos(a), Math.sin(a)], y: [Math.cos(a), 0, Math.sin(a)], z: [Math.cos(a), Math.sin(a), 0] }[p.axis].map(v => v * p.radius); }); k.tube(pts, pts.map(() => p.thick), 5, part); }
    else { const r = p.path.map((_, i) => Array.isArray(p.thick) ? p.thick[i] : p.thick), cap = (a, b) => { const d = a.map((v, i) => v - b[i]), l = Math.hypot(...d); return a.map((v, i) => v + d[i] / l * .001); }; k.tube([cap(p.path[0], p.path[1]), ...p.path, cap(p.path.at(-1), p.path.at(-2))], [0, ...r, 0], p.sides, part); } // closed at both ends
    const each = f => { for (let i = from; i < k.v.length; i += 7) { const [q, n] = f(k.v.slice(i, i + 3), k.v.slice(i + 4, i + 7)); k.v.splice(i, 3, ...q); k.v.splice(i + 4, 3, ...n); } };
    if (p.turn) each((q, n) => { for (const [i, a] of ['x', 'y', 'z'].entries()) { const by = p.turn[i] * Math.PI / 180; q = spin(q, a, by); n = spin(n, a, by); } return [q, n]; }); if (c) each((q, n) => [q.map((v, i) => v + c[i]), n]);
    const copy = f => { const one = k.v.slice(from); return i => { for (let j = 0; j < one.length; j += 7) { const [q, n] = f(one.slice(j, j + 3), one.slice(j + 4, j + 7), i); k.v.push(...q, one[j + 3], ...n); } }; };
    if (p.around) { const { n, axis, at } = p.around, more = copy((q, m, i) => { const a = i / n * Math.PI * 2; return [spin(q.map((v, j) => v - at[j]), axis, a).map((v, j) => v + at[j]), spin(m, axis, a)]; }); for (let i = 1; i < n; i++) more(i); }
    if (p.row) { const { n, step } = p.row, more = copy((q, m, i) => [q.map((v, j) => v + step[j] * i), m]); for (let i = 1; i < n; i++) more(i); }
  }
  return k.done;
}
function extent(v) { let wide = 0, top = 0; for (let i = 0; i < v.length; i += 7) { wide = Math.max(wide, Math.hypot(v[i], v[i + 2])); top = Math.max(top, v[i + 1]); } return { wide, top }; }
/** Where a glowing thing's light comes from: the middle of its glowing parts, their color, and how far they reach. */
export function light(t, state) {
  const glow = t.states[state].glow, hue = Object.keys(t.colors); if (!glow || !Object.keys(glow).length) return null; const v = mesh(t, state), lit = new Set(Object.keys(glow).map(c => hue.indexOf(c))), lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; let c = [0, 0, 0], n = 0;
  for (let i = 0; i < v.length; i += 7) if (lit.has(v[i + 3] % 8)) { for (let j = 0; j < 3; j++) { lo[j] = Math.min(lo[j], v[i + j]); hi[j] = Math.max(hi[j], v[i + j]); } const h = rgb(glow[hue[v[i + 3] % 8]]); c = c.map((x, j) => x + h[j]); n++; } return n ? { at: lo.map((x, j) => (x + hi[j]) / 2), size: Math.max(.05, Math.hypot(...lo.map((x, j) => hi[j] - x)) / 2), color: c.map(x => x / n) } : null;
}
export const rgb = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255));
