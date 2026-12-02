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
      g.fillStyle = grey(185); g.fillRect(0, 0, w, h);
      speckle(g, r, w, h, 120, 255, 260);
    }),
    // Leaves for the hedges and canopies.
    leaf: make(4, (g, r, w, h) => {
      g.fillStyle = grey(120); g.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) { g.fillStyle = grey(150 + r() * 105); g.fillRect((r() * w) | 0, (r() * h) | 0, 2, 2); }
      speckle(g, r, w, h, 60, 110, 50);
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
