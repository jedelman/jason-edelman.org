// Tiny textures, drawn when the page loads: 32 by 32 texels, the size the N64's 4 KB of texture memory held. Each is
// near-grey so the vertex colours do the colouring, the way the era lit and tinted its worlds.
import * as THREE from 'three';

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function make(seed, draw, w = 32, h = 32) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, rng(seed), w, h);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const grey = (v) => `rgb(${v | 0},${v | 0},${v | 0})`;
function speckle(g, r, w, h, lo, hi, n) {
  for (let i = 0; i < n; i++) { g.fillStyle = grey(lo + r() * (hi - lo)); g.fillRect((r() * w) | 0, (r() * h) | 0, 1 + (r() * 2) | 0, 1); }
}

export function makeTextures() {
  return {
    // Coursed stone: two courses of blocks, staggered, with dark mortar.
    stone: make(1, (g, r, w, h) => {
      g.fillStyle = grey(70); g.fillRect(0, 0, w, h);
      for (let row = 0; row < 4; row++) {
        const y = row * 8, off = row % 2 ? 8 : 0;
        for (let x = -off; x < w; x += 16) {
          g.fillStyle = grey(175 + r() * 50);
          g.fillRect(x + 1, y + 1, 14, 6);
        }
      }
      speckle(g, r, w, h, 120, 200, 70);
    }),
    // Flags: big irregular pavers.
    flag: make(2, (g, r, w, h) => {
      g.fillStyle = grey(80); g.fillRect(0, 0, w, h);
      [[1, 1, 14, 9], [16, 1, 15, 13], [1, 11, 9, 20], [11, 11, 4, 9], [16, 15, 15, 16], [11, 21, 4, 10]].forEach(([x, y, ww, hh]) => {
        g.fillStyle = grey(170 + r() * 55); g.fillRect(x, y, ww, hh);
      });
      speckle(g, r, w, h, 130, 210, 60);
    }),
    grass: make(3, (g, r, w, h) => {
      g.fillStyle = grey(205); g.fillRect(0, 0, w, h);
      for (let i = 0; i < 130; i++) { // short blades, lit at the tip
        const x = (r() * w) | 0, y = (r() * h) | 0, v = 178 + r() * 40, l = 2 + ((r() * 2) | 0);
        g.fillStyle = grey(v); g.fillRect(x, y, 1, l); g.fillStyle = grey(Math.min(255, v + 45)); g.fillRect(x, y - 1, 1, 1);
      }
      speckle(g, r, w, h, 180, 255, 40);
    }),
    // Leaves for the hedges and canopies: overlapping leaves, each lit along one side, over the dark between them.
    leaf: make(4, (g, r, w, h) => {
      g.fillStyle = grey(118); g.fillRect(0, 0, w, h);
      for (let i = 0; i < 74; i++) {
        const x = (r() * w) | 0, y = (r() * h) | 0, v = 165 + r() * 80 + i * 0.4;
        for (const [ox, oy] of [[0, 0], [-w, 0], [0, -h], [-w, -h]]) { // wrapped, so it tiles
          g.fillStyle = grey(v * 0.62); g.fillRect(x + ox, y + oy + 1, 5, 3);
          g.fillStyle = grey(v * 0.86); g.fillRect(x + ox, y + oy, 5, 3); g.fillRect(x + ox + 1, y + oy - 1, 3, 1);
          g.fillStyle = grey(v); g.fillRect(x + ox + 1, y + oy, 3, 1);
        }
      }
    }),
    // Planks, for the ash bridge, the hall's timbers and the shelves.
    wood: make(5, (g, r, w, h) => {
      for (let x = 0; x < w; x += 8) {
        g.fillStyle = grey(150 + r() * 60); g.fillRect(x, 0, 8, h);
        g.fillStyle = grey(90); g.fillRect(x, 0, 1, h);
        for (let i = 0; i < 6; i++) { g.fillStyle = grey(120 + r() * 40); g.fillRect(x + 2 + ((r() * 5) | 0), (r() * h) | 0, 1, 3 + ((r() * 6) | 0)); }
      }
    }),
    // Book spines on a shelf: three rows of uneven books.
    books: make(6, (g, r, w, h) => {
      g.fillStyle = grey(60); g.fillRect(0, 0, w, h);
      for (let row = 0; row < 3; row++) {
        const y = row * 11 + 1;
        for (let x = 0; x < w;) {
          const bw = 2 + ((r() * 3) | 0), bh = 7 + ((r() * 3) | 0);
          g.fillStyle = grey(110 + r() * 140); g.fillRect(x, y + (9 - bh), bw, bh);
          x += bw;
        }
      }
    }),
    // Roof slates.
    slate: make(7, (g, r, w, h) => {
      g.fillStyle = grey(70); g.fillRect(0, 0, w, h);
      for (let row = 0; row < 4; row++) for (let x = (row % 2) * 4; x < w; x += 8) {
        g.fillStyle = grey(130 + r() * 70); g.fillRect(x, row * 8, 7, 7);
      }
    }),
  };
}

// Leaves cut out: eight tiles of 32 texels, four across and two high (kit.js, TILES). Coloured, where the others are grey,
// because a haw is red whatever green the hedge is.
const FRINGE = {
  spray: (g, r) => leaves(g, r, 34, () => grey(170 + r() * 85)),
  sprig: (g, r) => leaves(g, r, 17, () => grey(180 + r() * 75), 4),
  berry: (g, r) => { leaves(g, r, 24, () => grey(160 + r() * 85)); for (let i = 0; i < 9; i++) { const x = 5 + r() * 21, y = 5 + r() * 18; g.fillStyle = '#8a1a10'; g.fillRect(x | 0, y | 0, 3, 3); g.fillStyle = '#ff5a34'; g.fillRect(x | 0, y | 0, 2, 2); } },
  blossom: (g, r) => { leaves(g, r, 20, () => grey(165 + r() * 70)); for (let i = 0; i < 13; i++) { const x = 4 + r() * 23, y = 4 + r() * 19; g.fillStyle = '#fff6e8'; g.fillRect(x | 0, y | 0, 3, 3); g.fillStyle = '#e8a0a8'; g.fillRect((x | 0) + 1, (y | 0) + 1, 1, 1); } },
  grass: (g, r) => blades(g, r, 15, 12, 27, 1.6),
  reed: (g, r) => { blades(g, r, 9, 20, 30, 1.2); for (const x of [8, 15, 23]) { const y = 3 + ((r() * 5) | 0); g.fillStyle = '#7a4a28'; g.fillRect(x, y, 2, 7); g.fillStyle = '#b07a48'; g.fillRect(x, y, 1, 6); } },
  fern: (g, r) => { for (const [x1, y1] of [[2, 11], [9, 3], [16, 1], [23, 3], [30, 11]]) for (let t = 0; t <= 1; t += 0.055) { const x = 16 + (x1 - 16) * t, y = 31 - (31 - y1) * Math.sin(t * 1.45), w = 5 * (1 - t) * Math.min(1, t * 5) + 1; g.fillStyle = grey(150 + 95 * t); g.fillRect((x - w / 2) | 0, y | 0, Math.max(1, w | 0), 1); } },
  flower: (g, r) => { blades(g, r, 10, 10, 20, 1.2); for (let i = 0; i < 9; i++) { const x = 3 + ((r() * 25) | 0), y = 3 + ((r() * 14) | 0); g.fillStyle = grey(190); g.fillRect(x + 1, y + 3, 1, 28 - y); g.fillStyle = ['#ffffff', '#ffe25a', '#f0a0ff', '#ff7a6a'][i % 4]; g.fillRect(x, y, 3, 3); g.fillStyle = '#ffd040'; g.fillRect(x + 1, y + 1, 1, 1); } },
};
function leaves(g, r, n, tone, size = 5) { // a bunch, thick in the middle and ragged at the edge
  g.fillStyle = grey(120); for (let i = 0; i < 5; i++) { const a = r() * 6.28; for (let t = 0; t < 11; t++) g.fillRect((16 + Math.cos(a) * t) | 0, (17 + Math.sin(a) * t) | 0, 1, 1); }
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * 12.5, x = (16 + Math.cos(a) * d - size / 2) | 0, y = (16 + Math.sin(a) * d * 0.92 - 1.5) | 0;
    g.fillStyle = grey(105); g.fillRect(x, y + 2, size, 2); g.fillStyle = tone(); g.fillRect(x, y, size, 2); g.fillRect(x + 1, y - 1, size - 2, 4);
  }
}
function blades(g, r, n, lo, hi, w) {
  for (let i = 0; i < n; i++) { const x = 4 + r() * 24, l = lo + r() * (hi - lo), bend = (r() - 0.5) * 9, v = 150 + r() * 70; for (let t = 0; t < l; t++) { g.fillStyle = grey(v + (t / l) * 45); g.fillRect((x + bend * (t / l) * (t / l)) | 0, 31 - t, t < l * 0.65 ? Math.ceil(w) : 1, 1); } }
}
// The same eight by season: in the bare weeks twigs where there were leaves, with the haws left on them and the dead grass
// pale; in spring the may out where the haws will be, and more in flower.
const twigs = (g, r, n, v = 150) => { // up and out from the foot of the card, each with a shoot or two
  for (let i = 0; i < n; i++) {
    let x = 12 + r() * 8, y = 31, a = -1.57 + ((i + 0.5) / n - 0.5) * 2.5 + (r() - 0.5) * 0.3; const l = 17 + r() * 11, at = [];
    for (let t = 0; t < l; t++) { a += (r() - 0.5) * 0.34; x += Math.cos(a); y += Math.sin(a); g.fillStyle = grey(v + 60 * (t / l)); g.fillRect(x | 0, y | 0, t < l * 0.6 ? 2 : 1, 1); if (t > 6 && t % 6 === 0) at.push([x, y, a]); }
    for (const [sx, sy, sa] of at) { const b = sa + (r() < 0.5 ? -0.8 : 0.8); g.fillStyle = grey(v + 55); for (let t = 1; t < 6; t++) g.fillRect((sx + Math.cos(b) * t) | 0, (sy + Math.sin(b) * t) | 0, 1, 1); }
  }
}, dots = (g, r, n, y1, ...cols) => { for (let i = 0; i < n; i++) { const x = (3 + r() * 24) | 0, y = (3 + r() * y1) | 0; g.fillStyle = cols[0]; g.fillRect(x, y, 3, 3); g.fillStyle = cols[1]; g.fillRect(x + 1, y + 1, 1, 1); } };
const BY = {
  winter: {
    spray: (g, r) => twigs(g, r, 7), sprig: (g, r) => twigs(g, r, 5), blossom: (g, r) => twigs(g, r, 6), berry: (g, r) => { twigs(g, r, 6); for (let i = 0; i < 9; i++) { const x = (4 + r() * 22) | 0, y = (4 + r() * 18) | 0; g.fillStyle = '#7a1810'; g.fillRect(x, y, 2, 3); g.fillStyle = '#e84a2c'; g.fillRect(x, y, 2, 2); } },
    grass: (g, r) => blades(g, r, 11, 8, 22, 1.2), flower: (g, r) => { blades(g, r, 7, 8, 16, 1.2); for (let i = 0; i < 5; i++) { const x = 5 + ((r() * 21) | 0), y = 6 + ((r() * 12) | 0); g.fillStyle = grey(190); g.fillRect(x, y + 3, 1, 28 - y); g.fillStyle = grey(125); g.fillRect(x, y, 2, 3); g.fillRect(x, y - 1, 1, 1); } }, // seed heads
  },
  spring: {
    berry: (g, r) => { leaves(g, r, 26, () => grey(170 + r() * 85)); dots(g, r, 17, 21, '#fffaf0', '#f0c8c0'); }, blossom: (g, r) => { leaves(g, r, 16, () => grey(165 + r() * 70)); dots(g, r, 22, 21, '#fff6e8', '#e8a0a8'); },
    flower: (g, r) => { blades(g, r, 12, 10, 20, 1.2); for (let i = 0; i < 13; i++) { const x = 3 + ((r() * 25) | 0), y = 3 + ((r() * 15) | 0); g.fillStyle = grey(190); g.fillRect(x + 1, y + 3, 1, 28 - y); g.fillStyle = ['#fff6a0', '#ffffff', '#ffe25a', '#c8b0ff'][i % 4]; g.fillRect(x, y, 3, 3); g.fillStyle = '#ffd040'; g.fillRect(x + 1, y + 1, 1, 1); } },
  },
};
/** The tangle a hedge or a bush is when its leaves have gone: stems over the dark between them, and a few leaves left. */
export const makeTangle = () => make(14, (g, r, w, h) => {
  g.fillStyle = grey(74); g.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) {
    let x = r() * w, y = r() * h; const a = -1.57 + (r() - 0.5) * 2.2, v = 118 + r() * 105, l = 7 + r() * 11;
    for (let t = 0; t < l; t++) { x += Math.cos(a) + (r() - 0.5) * 0.4; y += Math.sin(a); g.fillStyle = grey(v); g.fillRect(((x % w) + w) % w | 0, ((y % h) + h) % h | 0, 1, 1); }
  }
  for (let i = 0; i < 9; i++) { g.fillStyle = grey(190 + r() * 60); g.fillRect((r() * 29) | 0, (r() * 30) | 0, 3, 2); }
});
export function makeFringe(season) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64;
  const g = c.getContext('2d');
  Object.values({ ...FRINGE, ...BY[season] }).forEach((draw, i) => { const x = (i % 4) * 32, y = i < 4 ? 0 : 32; g.save(); g.beginPath(); g.rect(x + 1, y + 1, 30, 31); g.clip(); g.translate(x, y); draw(g, rng(40 + i)); g.restore(); });
  // the clear texels take their neighbours' colour, so the filter doesn't draw a dark line round every leaf
  const d = g.getImageData(0, 0, 128, 64), px = d.data;
  for (let k = 0; k < px.length; k += 4) if (px[k + 3] < 128) { px[k] = px[k + 1] = px[k + 2] = 175; px[k + 3] = 0; } else px[k + 3] = 255;
  // from the bytes, not the canvas: a canvas keeps no colour where it's clear
  const flip = new Uint8Array(px.length); for (let y = 0; y < 64; y++) flip.set(px.subarray(y * 512, y * 512 + 512), (63 - y) * 512);
  const t = new THREE.DataTexture(flip, 128, 64); t.magFilter = t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  return t;
}
/** Anything that isn't stone, planks or leaves: cloth, sacking, fired clay, bread. Nearly plain, with a loose weave in it. */
export const makePlain = () => make(13, (g, r, w, h) => {
  g.fillStyle = grey(226); g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y++) for (let x = (y % 2); x < w; x += 2) { g.fillStyle = grey(212 + r() * 26); g.fillRect(x, y, 1, 1); }
  speckle(g, r, w, h, 170, 255, 50);
});
/** Water: long soft ripples, laid over the colour of what's under it. */
export const makeRipple = () => make(12, (g, r, w, h) => {
  g.fillStyle = grey(212); g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) { const x = (r() * w) | 0, y = (r() * h) | 0, l = 5 + ((r() * 10) | 0), v = r() < 0.4 ? 255 : 176 + r() * 40; g.fillStyle = grey(v); g.fillRect(x, y, l, 1); g.fillRect(x - w, y, l, 1); }
});
