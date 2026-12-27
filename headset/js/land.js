// The shapes: ridge lines, twigs, names and signs. Lengths are in tangent units (1 = 45 degrees off centre) unless said.
export const TAU = Math.PI * 2;
export function dice(seed) { let s = seed >>> 0; const f = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; for (let i = 0; i < 5; i++) f(); return f; }

// The three near ridges: distance in metres, height, sway, and trees (how many, how tall).
export const RIDGES = [{ d: 6, y: -.50, a: .040, n: 110, h: .17, s: 64 }, { d: 12, y: -.27, a: .045, n: 230, h: .10, s: 58 }, { d: 24, y: -.13, a: .055, n: 420, h: .05, s: 47 }];

const ground = RIDGES.map(r => { const f = dice(r.s), p = [...Array(6)].map(() => f() * TAU);
  return a => r.y + r.a * (.5 * Math.sin(3 * a + p[0]) + .28 * Math.sin(7 * a + p[1]) + .14 * Math.sin(15 * a + p[2]) + .06 * Math.sin(34 * a + p[3])); });
/** How high ridge i stands, looking along a. */
export const crest = (i, a) => ground[i](a);

/** All the ridge lines, trees and all, as heights round the full circle: one row of N, a channel a ridge. */
export function heights(N, houses) {
  const out = new Float32Array(N * 4);
  RIDGES.forEach((r, c) => {
    for (let i = 0; i < N; i++) out[i * 4 + c] = ground[c]((i + .5) / N * TAU - Math.PI);
    const f = dice(r.s + 900);
    for (let k = 0; k < r.n; k++) {
      const a = f() * TAU - Math.PI, h = r.h * (.55 + f() * .7), w = h * .20;
      // keep trees off the houses and their names, on this ridge and the ones behind it
      if (houses.some(o => o.ridge >= c && Math.abs(a - o.az) < o.w * .8 + .10 + w)) continue;
      const mid = Math.round((a + Math.PI) / TAU * N), n = Math.ceil(w / TAU * N), base = ground[c](a);
      for (let j = -n; j <= n; j++) {
        const u = Math.abs(j) / n, step = 1 - u, tier = step * 4, y = base + h * Math.min(1, (Math.floor(tier) + (tier % 1) * .55 + .45 * (tier % 1 > .5 ? 1 : 0)) / 4) - h * .04;
        const at = ((mid + j) % N + N) % N * 4 + c; if (y > out[at]) out[at] = y;
      }
    }
  });
  return out;
}

const paper = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/** A bare limb, white on clear, growing in from the middle of the left side. */
export function twig(seed, S = 1024) {
  const c = paper(S, S), g = c.getContext('2d'), f = dice(seed); g.strokeStyle = '#fff'; g.lineCap = 'round';
  const grow = (x, y, a, len, w, n) => {
    if (!n || len < S * .012) return;
    const X = x + Math.cos(a) * len, Y = y + Math.sin(a) * len, m = (f() - .5) * len * .25;
    g.lineWidth = Math.max(1.6, w); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + X) / 2 + m, (y + Y) / 2 - m, X, Y); g.stroke();
    grow(X, Y, a + (f() - .5) * .55, len * .82, w * .72, n - 1);
    if (f() < .88) grow(x + (X - x) * .7, y + (Y - y) * .7, a + (f() < .5 ? -1 : 1) * (.5 + f() * .5), len * .64, w * .5, n - 1);
  };
  grow(-10, S * .5, 0, S * .25, S * .036, 8); return c;
}

const SANS = 'system-ui, Roboto, "DejaVu Sans", sans-serif', MONO = '"Roboto Mono", "JetBrains Mono", "DejaVu Sans Mono", monospace';

/** A house's name. */
export function name(t, W = 512, H = 80) {
  const c = paper(W, H), g = c.getContext('2d'); g.font = `500 ${H * .52}px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(t, W / 2, H / 2); return c;
}

// A sign is laid out in phone pixels at the middle of the lens, then drawn at twice that. ROW_E is the smallest type that
// read comfortably through these lenses in the first test (2026-12-27), so nothing on a sign is smaller.
export const ROW_E = 17, SIGN = { w: 620, h: 440, x: 2 };
export function sign(c, { title, lines = [], code, from = 0, hint, tint = '#ffc66e' }) {
  const g = c.getContext('2d'), { w, h, x } = SIGN; c.width = w * x; c.height = h * x; g.scale(x, x);
  const px = 25, lead = 36, pad = 28; let rows = [];
  g.font = `400 ${px}px ${SANS}`;
  for (const l of lines) { let r = ''; for (const word of l.split(' ')) { const t = r ? `${r} ${word}` : word; if (g.measureText(t).width > w - pad * 2 && r) { rows.push(r); r = word; } else r = t; } rows.push(r); }
  const show = 9, body = code ? show * 25 + 10 : rows.length * lead, tall = pad + 26 + 14 + body + (hint ? 40 : 8) + pad * .6, top = h - tall;
  g.fillStyle = 'rgba(8,13,17,.86)'; g.beginPath(); g.roundRect(0, top, w, tall, 20); g.fill();
  g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = tint; g.font = `700 21px ${SANS}`; g.fillText(title, w / 2, top + pad + 8);
  let y = top + pad + 26 + 14 + 16;
  if (code) {
    g.textAlign = 'left'; g.font = `500 ${ROW_E}px ${MONO}`; g.letterSpacing = '.01px'; // any spacing at all turns ligatures off, so => stays two characters
    const at = Math.max(0, Math.min(code.length - show, Math.round(from)));
    for (let i = 0; i < show; i++) { const t = code[at + i]; if (t === undefined) break; g.fillStyle = t[0] === '+' ? '#a8dfa0' : t[0] === '-' ? '#f0a79a' : '#e9e2d2'; g.fillText(t, pad + 10, y + i * 25 - 4); }
    if (code.length > show) { const H = show * 25, k = show / code.length; g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(w - 18, y - 16, 4, H); g.fillStyle = tint; g.fillRect(w - 18, y - 16 + H * (at / code.length), 4, H * k); }
    g.letterSpacing = '0px';
  } else { g.fillStyle = '#f6eedd'; g.font = `400 ${px}px ${SANS}`; rows.forEach((r, i) => g.fillText(r, w / 2, y + i * lead)); }
  if (hint) { g.textAlign = 'center'; g.fillStyle = '#b7c4c8'; g.font = `400 ${ROW_E + 1}px ${SANS}`; g.fillText(hint, w / 2, h - pad * .6 - 14); }
  return c;
}
