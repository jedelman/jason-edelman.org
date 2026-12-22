// A running sim's state, written out plainly so that another version of the game can take it up (js/land.js).
// pack() turns a web of objects into a flat list, keeping which objects are the same object; unpack() builds it again.
// Birds are written by their scientific names, because a bird's own id (its row in the data) can move between versions.

const TYPED = { Uint8Array, Uint16Array, Int16Array, Float32Array };

// nameOf: Map from a bird's definition to its scientific name
export function pack(root, nameOf) {
  const heap = [], seen = new Map();
  const enc = (v) => {
    if (v === null || typeof v === 'string' || typeof v === 'boolean') return v;
    if (v === undefined) return ['x', 'undefined'];
    if (typeof v === 'number') return Number.isFinite(v) && !Object.is(v, -0) ? v : ['x', Object.is(v, -0) ? '-0' : String(v)];
    if (typeof v !== 'object') throw new Error(`A sim's state cannot hold a ${typeof v}.`);
    if (seen.has(v)) return ['r', seen.get(v)];
    const i = heap.length; seen.set(v, i); heap.push(null);
    if (nameOf.has(v)) heap[i] = { d: nameOf.get(v) };
    else if (ArrayBuffer.isView(v)) heap[i] = { t: v.constructor.name, v: Array.from(v) };
    else if (Array.isArray(v)) heap[i] = { a: Array.from(v, enc) };
    else if (v instanceof Map) heap[i] = { m: [...v].map(([k, x]) => [enc(k), enc(x)]) };
    else if (v instanceof Set) heap[i] = { s: [...v].map(enc) };
    else heap[i] = { o: Object.entries(v).map(([k, x]) => [k, enc(x)]) };
    return ['r', i];
  };
  const r = enc(root);
  return { root: r, heap };
}

// birds: Map from scientific name to this version's definition. ids: Map from a bird's old id to its new one (null: this
// version has no such bird). Whatever belongs to a bird this version does not have is left out of the lists it was in.
export function unpack({ root, heap }, birds, ids) {
  const GONE = Symbol('gone');
  const isRef = (v) => Array.isArray(v) && v[0] === 'r';
  const lost = (v) => isRef(v) && heap[v[1]].d !== undefined && !birds.has(heap[v[1]].d);
  const shells = heap.map((n) => {
    if (n.d !== undefined) return birds.has(n.d) ? birds.get(n.d) : GONE;
    if (n.t) return TYPED[n.t].from(n.v);
    if (n.a) return [];
    if (n.m) return new Map();
    if (n.s) return new Set();
    return n.o.some(([, v]) => lost(v)) ? GONE : {};
  });
  const id = (s) => (ids.has(s) ? ids.get(s) : s);
  const dec = (v) => {
    if (typeof v === 'string') return id(v) ?? '';
    if (!Array.isArray(v)) return v;
    return v[0] === 'r' ? shells[v[1]] : v[1] === 'undefined' ? undefined : Number(v[1]);
  };
  const key = (k) => (typeof k === 'string' ? id(k) : dec(k));
  heap.forEach((n, i) => {
    const s = shells[i];
    if (s === GONE || n.t || n.d !== undefined) return;
    if (n.a) { for (const v of n.a) { const x = dec(v); if (x !== GONE) s.push(x); } } else if (n.s) { for (const v of n.s) { const x = dec(v); if (x !== GONE) s.add(x); } } else {
      for (const [k, v] of n.m || n.o) {
        const kk = key(k); let x = dec(v);
        if (kk === null || kk === GONE) continue;
        if (x === GONE) x = null;
        if (n.m) s.set(kk, x); else s[kk] = x;
      }
    }
  });
  return dec(root);
}
