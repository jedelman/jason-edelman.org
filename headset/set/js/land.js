// The ground: a creek winding away from you down a valley. Metres; -z is ahead when you arrive, and the water stands at 0.
export const TAU = Math.PI * 2;
export function dice(seed) { let s = (seed >>> 0) ^ 0x9e3779b9; const f = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; for (let i = 0; i < 6; i++) f(); return f; }
export const bend = z => 6 * Math.sin(z * .05 + .4) + 2.6 * Math.sin(z * .117 + 1.9);
const lean = z => Math.hypot(1, .3 * Math.cos(z * .05 + .4) + .3042 * Math.cos(z * .117 + 1.9));
export const half = z => 2.5 + .7 * Math.sin(z * .083);
/** How far from the water's edge: negative is in the creek. */
export const edge = (x, z) => Math.abs(x - bend(z)) / lean(z) - half(z);
/** A point beside the creek at z, on side -1 or 1, e metres out from the edge. */
export const bank = (z, side, e) => bend(z) + side * (half(z) + e) * lean(z);

export function height(x, z) {
  const e = edge(x, z); if (e < 0) return -.7 * Math.min(1, -e / 1.6);
  const field = Math.min(1, e / 6) * (.22 * Math.sin(x * .31 + z * .17) + .16 * Math.sin(z * .43 - x * .11) + .35), r = Math.max(0, e - 14) / 32;
  return .4 * (1 - Math.exp(-e * .9)) + field + 12 * (1 - Math.exp(-r * r)) * (.72 + .34 * Math.sin(x * .05 + 1) * Math.cos(z * .043) + .10 * Math.sin(x * .17 + z * .13));
}
