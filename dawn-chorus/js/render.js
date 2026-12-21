// Dawn Chorus: the map. The land is painted once into its own canvas and repainted when it
// changes or the season turns; everything that moves is drawn over it each frame.

import { N, NB, RING, col, cx, cy, S, SQ3, WORLD_W, WORLD_H } from './hex.js';
import { T, isSprawl, isWood, DAY, DAYS_PER_SEASON, EAT, SPECIES } from './data.js';
import { SWEEP, DUSK, NIGHT } from './sim.js';
import { portrait } from './birdart.js';
import { groupOf, flocks } from './groups.js';
import { robberShort } from './nestpred.js';

const LS = 1.6;
const hsh = (i, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7 + 17.3) * 43758.5453; return x - Math.floor(x); };
const hex2rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const shade = (c, k) => [Math.min(255, c[0] * k), Math.min(255, c[1] * k), Math.min(255, c[2] * k)];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (f) => f * f * (3 - 2 * f);

// base colour per terrain, per season
const PAL0 = [
  ['#3f86a0', '#3a829f', '#3d7b92', '#527f90'],
  ['#74a060', '#5f9650', '#a39a55', '#b3aa86'],
  ['#b9a17e', '#b79c76', '#ae9472', '#cbc3b2'],
  ['#9fc662', '#8fb84a', '#c7aa4c', '#d6cea8'],
  ['#62a04c', '#4f8f40', '#ab743c', '#8f7f6c'],
  ['#418846', '#2f7838', '#c0742c', '#74695c'],
  ['#2d6e3c', '#235f32', '#9a5c28', '#5b534a'],
  ['#86d650', '#7fd048', '#8ccb52', '#a9c98c'],
  ['#8d8f93', '#8d8f93', '#8a8c90', '#9a9ca0'],
].map((r) => r.map(hex2rgb));
const AUTUMN = ['#c8782a', '#dba42c', '#b5472a', '#8f8a3a', '#d9882e'].map(hex2rgb);
const ROOFS = ['#b5654a', '#5f6b78', '#c2a878', '#7a5a4a', '#8a9a8a'];
const SIZE = [5, 6.5, 8.5, 11.5, 15];
const NEST_OFF = {
  ground: [-8, 9], bare: [0, 7], shrub: [8, 2], canopy: [-6, -9], reed: [7, 5], cavS: [11, -5], cavL: [-11, -6],
  platform: [0, -12], bank: [2, 11], structure: [5, -4], rookery: [1, -7], excav: [5, -11], nook: [-9, 5],
};

export function createRenderer(canvas, sim) {
  // how this land looks: a biome may bring its own ground colours, evergreen woods, and no snow
  const skin = (sim.land && sim.land.look) || {};
  const PAL = PAL0.map((row, t) => (skin.pal && skin.pal[t] ? skin.pal[t].map(hex2rgb) : row));
  const SNOW = skin.snow !== false, FALL = skin.fall !== false, EVERGREEN = !!skin.evergreen;
  const ctx = canvas.getContext('2d');
  const land = document.createElement('canvas');
  land.width = Math.ceil(WORLD_W * LS); land.height = Math.ceil(WORLD_H * LS);
  const lc = land.getContext('2d');
  const view = { x: WORLD_W / 2, y: WORLD_H / 2, z: 1, tx: WORLD_W / 2, ty: WORLD_H / 2, tz: 1, minZ: 0.4, w: 800, h: 600 };
  let dpr = 1;
  const fx = [], notes = [], floats = [], rings = [], smoke = [];
  const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  const grain = document.createElement('canvas');
  grain.width = grain.height = 256;
  {
    const g = grain.getContext('2d'), im = g.createImageData(256, 256);
    for (let i = 0; i < 256 * 256; i++) { const v = 200 + hsh(i, 3) * 55; im.data[i * 4] = v; im.data[i * 4 + 1] = v * 0.99; im.data[i * 4 + 2] = v * 0.95; im.data[i * 4 + 3] = 255; }
    g.putImageData(im, 0, 0);
  }

  function hexPath(c, x, y, r) {
    c.beginPath();
    for (let k = 0; k < 6; k++) { const a = (Math.PI / 3) * k - Math.PI / 2; const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; k ? c.lineTo(px, py) : c.moveTo(px, py); }
    c.closePath();
  }

  // ---------- painting the land ----------
  function seasonBlend() {
    const s = sim.yearDay() / DAYS_PER_SEASON, se = Math.floor(s) % 4, fr = s - Math.floor(s);
    const f = fr > 0.7 ? smooth((fr - 0.7) / 0.3) : 0;
    return [se, (se + 1) % 4, Math.round(f * 6) / 6];
  }
  function baseColor(i, se, nx, f) {
    const t = sim.terr[i];
    let c = mix(PAL[t][se], PAL[t][nx], f);
    if (t === T.MEADOW && sim.t - sim.burnT[i] < 24 * DAY && se !== 3) c = mix(c, [96, 190, 70], 0.28);
    if (!isSprawl(t)) c = shade(c, 0.95 + hsh(i, 1) * 0.1);
    return c;
  }

  // Paint the land inside one rectangle of the world. Everything in it is redrawn from nothing,
  // in the same order every time, so a patch matches the land around it.
  const cols = new Array(N);
  function paintRegion(rx0, ry0, rx1, ry1) {
    const [se, nx, f] = seasonBlend();
    const c = lc, M = S * 1.5 + 10;
    const ids = [];
    for (let i = 0; i < N; i++) { const x = cx(i), y = cy(i); if (x > rx0 - M && x < rx1 + M && y > ry0 - M && y < ry1 + M) ids.push(i); }
    c.setTransform(LS, 0, 0, LS, 0, 0);
    c.save();
    c.beginPath(); c.rect(rx0, ry0, rx1 - rx0, ry1 - ry0); c.clip();
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#18202e'; c.fillRect(rx0, ry0, rx1 - rx0, ry1 - ry0);
    for (const i of ids) cols[i] = baseColor(i, se, nx, f);
    for (const i of ids) { c.fillStyle = rgb(cols[i]); hexPath(c, cx(i), cy(i), S * 1.03); c.fill(); }
    // soft, overlapping washes so wild land has no straight edges
    for (const t of [T.WATER, T.MARSH, T.BARE, T.MEADOW, T.SCRUB, T.WOOD, T.OLD]) {
      for (const i of ids) {
        if (sim.terr[i] !== t) continue;
        const x = cx(i) + (hsh(i, 5) - 0.5) * 5, y = cy(i) + (hsh(i, 6) - 0.5) * 5, r = S * (1.2 + hsh(i, 7) * 0.16);
        const g = c.createRadialGradient(x, y, r * 0.5, x, y, r);
        g.addColorStop(0, rgb(cols[i])); g.addColorStop(1, rgb(cols[i], 0));
        c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
      }
    }
    // deep water
    for (const i of ids) {
      if (sim.terr[i] !== T.WATER || NB[i].length < 6 || !NB[i].every((j) => sim.terr[j] === T.WATER)) continue;
      const g = c.createRadialGradient(cx(i), cy(i), 2, cx(i), cy(i), S * 1.3);
      g.addColorStop(0, 'rgba(24,70,100,0.5)'); g.addColorStop(1, 'rgba(24,70,100,0)');
      c.fillStyle = g; c.beginPath(); c.arc(cx(i), cy(i), S * 1.3, 0, 7); c.fill();
    }
    // lawn and built ground keep their hard edges
    for (const i of ids) {
      const t = sim.terr[i];
      if (!isSprawl(t)) continue;
      const x = cx(i), y = cy(i);
      c.save(); hexPath(c, x, y, S * 1.0); c.clip();
      c.fillStyle = rgb(cols[i]); c.fillRect(x - S, y - S, 2 * S, 2 * S);
      if (t === T.LAWN) {
        c.translate(x, y); c.rotate((Math.floor(hsh(i, 2) * 3) * Math.PI) / 3 + 0.5);
        c.fillStyle = 'rgba(255,255,255,0.13)';
        for (let k = -6; k < 6; k += 2) c.fillRect(-S * 1.2, k * 5.2, S * 2.4, 5.2);
      } else if (col(i) <= 1) {
        c.fillStyle = '#6c6e73'; c.fillRect(x - S, y - S, 2 * S, 2 * S);
        if (col(i) === 0) { c.strokeStyle = 'rgba(240,220,150,0.7)'; c.lineWidth = 1.4; c.setLineDash([6, 6]); c.beginPath(); c.moveTo(x + 9, y - S); c.lineTo(x + 9, y + S); c.stroke(); c.setLineDash([]); }
        else { c.fillStyle = '#9a9c9f'; c.fillRect(x - 3, y - S, 8, 2 * S); }
      }
      c.restore();
      c.strokeStyle = t === T.LAWN ? 'rgba(40,90,30,0.28)' : 'rgba(40,40,46,0.35)'; c.lineWidth = 0.8; hexPath(c, x, y, S * 0.99); c.stroke();
      if (t === T.PAVE && col(i) !== 0) {
        const n = col(i) === 1 ? 1 : 2;
        for (let k = 0; k < n; k++) {
          const hx = x + (hsh(i, 20 + k) - 0.5) * 22 + (col(i) === 1 ? 10 : 0), hy = y + (k ? 10 : -9) + (hsh(i, 22 + k) - 0.5) * 6;
          const w = 14 + hsh(i, 24 + k) * 6, h = 10 + hsh(i, 26 + k) * 4, a = (hsh(i, 28 + k) - 0.5) * 0.5;
          c.save(); c.translate(hx, hy); c.rotate(a);
          c.fillStyle = 'rgba(0,0,0,0.28)'; c.fillRect(-w / 2 + 2, -h / 2 + 3, w, h);
          const roof = ROOFS[Math.floor(hsh(i, 30 + k) * ROOFS.length)];
          c.fillStyle = roof; c.fillRect(-w / 2, -h / 2, w, h);
          c.fillStyle = 'rgba(255,255,255,0.16)'; c.fillRect(-w / 2, -h / 2, w, h / 2);
          c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 0.6; c.strokeRect(-w / 2, -h / 2, w, h);
          c.restore();
        }
      }
    }
    // what grows on it
    const winter = se === 3 && f < 0.5 || nx === 3 && f >= 0.5;
    const autumn = se === 2 && f < 0.5 || nx === 2 && f >= 0.5;
    const summer = se === 1 && f < 0.5 || nx === 1 && f >= 0.5;
    const dot = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
    for (const i of ids) {
      const t = sim.terr[i], x = cx(i), y = cy(i), base = cols[i];
      const rx = (k) => x + (hsh(i, k) - 0.5) * S * 1.5, ry = (k) => y + (hsh(i, k + 50) - 0.5) * S * 1.35;
      if (t === T.WATER) {
        c.strokeStyle = 'rgba(255,255,255,0.10)'; c.lineWidth = 1;
        for (let k = 0; k < 2; k++) { const px = rx(k), py = ry(k); c.beginPath(); c.moveTo(px - 6, py); c.quadraticCurveTo(px, py - 2, px + 6, py); c.stroke(); }
      } else if (t === T.MARSH) {
        for (let k = 0; k < 2; k++) { c.fillStyle = winter ? 'rgba(150,180,190,0.55)' : 'rgba(60,128,150,0.6)'; c.beginPath(); c.ellipse(rx(k), ry(k), 7 + hsh(i, k + 9) * 5, 4 + hsh(i, k + 8) * 3, hsh(i, k) * 3, 0, 7); c.fill(); }
        c.lineWidth = 1.1;
        for (let k = 2; k < 16; k++) {
          const px = rx(k), py = ry(k), hgt = 6 + hsh(i, k + 3) * 5;
          c.strokeStyle = rgb(shade(base, winter || autumn ? 0.8 : 0.72)); c.beginPath(); c.moveTo(px, py); c.lineTo(px + (hsh(i, k + 4) - 0.5) * 3, py - hgt); c.stroke();
          if (k % 3 === 0) dot(px + (hsh(i, k + 4) - 0.5) * 3, py - hgt, 1.2, '#6a4a2c');
        }
      } else if (t === T.BARE) {
        for (let k = 0; k < 8; k++) dot(rx(k), ry(k), 0.8 + hsh(i, k + 3) * 1.1, rgb(shade(base, k % 2 ? 0.82 : 1.12)));
        c.strokeStyle = 'rgba(120,140,70,0.7)'; c.lineWidth = 1;
        for (let k = 8; k < 11; k++) { const px = rx(k), py = ry(k); c.beginPath(); c.moveTo(px, py); c.lineTo(px + 1, py - 4); c.stroke(); }
      } else if (t === T.MEADOW) {
        c.lineWidth = 1;
        for (let k = 0; k < 18; k++) {
          const px = rx(k), py = ry(k);
          c.strokeStyle = rgb(shade(base, k % 3 === 0 ? 1.14 : 0.84)); c.beginPath(); c.moveTo(px, py); c.lineTo(px + (hsh(i, k + 7) - 0.5) * 3, py - 3.5 - hsh(i, k + 8) * 3); c.stroke();
        }
        if (!winter) {
          const nfl = summer ? 8 : autumn ? 4 : 3, fc = autumn ? ['#e8c22e', '#c98a2a'] : ['#ffffff', '#f4d23a', '#b98ae0', '#f29ac0'];
          for (let k = 20; k < 20 + nfl; k++) dot(rx(k), ry(k), 1.15, fc[Math.floor(hsh(i, k + 2) * fc.length)]);
        }
        if (sim.t - sim.burnT[i] < 2.5 * DAY) for (let k = 30; k < 44; k++) dot(rx(k), ry(k), 1 + hsh(i, k) * 1.2, 'rgba(30,24,20,0.6)');
        if (sim.age[i] > 22) for (let k = 60; k < 63; k++) { dot(rx(k), ry(k), 3.2, rgb(shade(PAL[T.SCRUB][se], 0.9))); }
      } else if (t === T.SCRUB) {
        for (let k = 0; k < 9; k++) {
          const px = rx(k), py = ry(k), r = 4.2 + hsh(i, k + 5) * 3;
          dot(px + 1.5, py + 2, r, 'rgba(0,0,0,0.16)');
          dot(px, py, r, rgb(shade(base, 0.86 + hsh(i, k + 6) * 0.16)));
          dot(px + r * 0.25, py - r * 0.3, r * 0.55, rgb(shade(base, 1.12)));
          if ((autumn || winter) && k % 2 === 0) { dot(px - 1.5, py + 1, 0.9, '#d2304a'); dot(px + 2, py - 1, 0.9, '#d2304a'); }
          else if (summer && k % 4 === 0) dot(px, py + 1, 0.9, '#7a3a8a');
        }
        if (sim.age[i] > 27) for (let k = 60; k < 62; k++) dot(rx(k), ry(k), 5.5, rgb(shade(PAL[T.WOOD][se], 0.95)));
      } else if (isWood(t)) {
        const old = t === T.OLD, n = old ? 5 : 8;
        for (let k = 0; k < n; k++) {
          const px = rx(k), py = ry(k), r = old ? 10.5 + hsh(i, k + 5) * 4.5 : 6.5 + hsh(i, k + 5) * 3.5;
          let col = shade(base, 0.86 + hsh(i, k + 6) * 0.22);
          if (autumn && FALL) col = shade(AUTUMN[Math.floor(hsh(i, k + 9) * AUTUMN.length)], old ? 0.82 : 1);
          dot(px + 2.5, py + 3.5, r, 'rgba(0,0,0,0.22)');
          if (winter && !EVERGREEN) {
            dot(px, py, r, rgb(shade(base, 0.9), 0.55));
            c.strokeStyle = rgb(shade(base, 0.6), 0.8); c.lineWidth = 0.9;
            for (let b = 0; b < 5; b++) { const a = b * 1.26 + hsh(i, k) * 2; c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(a) * r * 0.9, py + Math.sin(a) * r * 0.9); c.stroke(); }
          } else {
            dot(px, py, r, rgb(col));
            dot(px + r * 0.22, py - r * 0.26, r * 0.62, rgb(shade(col, 1.13)));
            dot(px + r * 0.36, py - r * 0.4, r * 0.28, rgb(shade(col, 1.24)));
          }
        }
        if (old) {
          const px = rx(40), py = ry(40);
          c.strokeStyle = '#cfc8b8'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(px, py + 4); c.lineTo(px, py - 5); c.moveTo(px, py - 2); c.lineTo(px + 4, py - 5); c.moveTo(px, py); c.lineTo(px - 4, py - 3); c.stroke();
        }
      }
      if (winter && SNOW && !isSprawl(t) && t !== T.WATER) for (let k = 70; k < 74; k++) { c.fillStyle = 'rgba(255,255,255,0.42)'; c.beginPath(); c.ellipse(rx(k), ry(k), 5 + hsh(i, k) * 6, 3 + hsh(i, k + 1) * 3, hsh(i, k + 2) * 3, 0, 7); c.fill(); }
      if (winter && SNOW && t === T.LAWN) { c.fillStyle = 'rgba(255,255,255,0.3)'; hexPath(c, x, y, S * 0.98); c.fill(); }
    }
    // paper
    c.globalCompositeOperation = 'multiply'; c.globalAlpha = 0.55;
    const pat = c.createPattern(grain, 'repeat'); c.fillStyle = pat; c.fillRect(rx0, ry0, rx1 - rx0, ry1 - ry0);
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    c.restore();
  }
  // what a hex looks like, as a number: when it changes, the hex and its surroundings are repainted
  const look = (i) => {
    const t = sim.terr[i]; let k = t;
    if (t === T.MEADOW) k += 16 * (sim.age[i] > 22) + 32 * (sim.t - sim.burnT[i] < 2.5 * DAY) + 64 * (sim.t - sim.burnT[i] < 24 * DAY);
    else if (t === T.SCRUB) k += 16 * (sim.age[i] > 27);
    return k;
  };
  const shown = new Uint8Array(N), queue = [];
  let seasonKey = '', landV = -1, lastDiff = 0;
  function queueAll() {
    queue.length = 0;
    const bands = 24, w = WORLD_W / bands;
    for (let b = bands - 1; b >= 0; b--) queue.push([b * w, 0, (b + 1) * w, WORLD_H]); // east to west, the way the light comes
  }
  function diffLand() {
    let n = 0; const changed = [];
    for (let i = 0; i < N; i++) { const k = look(i); if (k !== shown[i]) { shown[i] = k; changed.push(i); n++; } }
    if (n > 140) { queueAll(); return; }
    const R = S * 1.5 + 8;
    for (const i of changed) queue.push([Math.max(0, cx(i) - R), Math.max(0, cy(i) - R), Math.min(WORLD_W, cx(i) + R), Math.min(WORLD_H, cy(i) + R)]);
  }
  function paintQueued(budgetMs) {
    const t0 = performance.now();
    while (queue.length && performance.now() - t0 < budgetMs) { const q = queue.shift(); paintRegion(q[0], q[1], q[2], q[3]); }
  }
  function paintLand() {
    for (let i = 0; i < N; i++) shown[i] = look(i);
    queue.length = 0; landV = sim.landVersion;
    const sb = seasonBlend(); seasonKey = sb[0] + ':' + sb[2];
    paintRegion(0, 0, WORLD_W, WORLD_H);
  }


  // ---------- where things are ----------
  function nestPos(p) {
    if (p._nv === sim.siteVersion) return p;
    const o = NEST_OFF[p.slot] || [0, 0];
    const same = sim.pairsAt[p.tile].filter((q) => q.slot === p.slot);
    const k = same.indexOf(p);
    const a = k * 2.3 + 0.6, r = k > 0 ? 7.5 : 0;
    p._nx = cx(p.tile) + o[0] + Math.cos(a) * r; p._ny = cy(p.tile) + o[1] + Math.sin(a) * r * 0.8;
    p._nv = sim.siteVersion;
    return p;
  }
  // [x, y, height, heading, flying, away]: away is a parent gone from the nest while its mate raises the young alone
  const out = [0, 0, 0, 0, false, false];
  function agentPos(p, k, t) {
    const a = p.ad[k];
    nestPos(p);
    const nx = p._nx + (k ? 3.5 : -3), ny = p._ny + (k ? -2 : 1.5);
    out[5] = a.ph === 5;
    if (a.ph === 0 || a.ph === 5) { out[0] = nx; out[1] = ny; out[2] = 0; out[3] = k ? 0.4 : 2.6; out[4] = false; return out; }
    if (a.ph === 4) {
      const f = smooth(clamp((t - a.t0) / (a.t1 - a.t0), 0, 1));
      const sx = p._ax ?? nx + (hsh(p.id, k) - 0.5) * 300, sy = p._ay ?? WORLD_H + 70;
      const ex = sx + (nx - sx) * f, ey = sy + (ny - sy) * f + Math.sin(f * Math.PI) * -20;
      out[0] = ex; out[1] = ey; out[2] = 1 - f; out[3] = Math.atan2(ny - sy, nx - sx); out[4] = true; return out;
    }
    const tx = cx(a.to) + (hsh(p.id * 3 + a.to, k) - 0.5) * 30, ty = cy(a.to) + (hsh(p.id * 5 + a.to, k + 1) - 0.5) * 26;
    if (a.ph === 2) { out[0] = tx + Math.sin(t * 9 + p.id) * 1.6; out[1] = ty; out[2] = 0; out[3] = Math.sin(t * 3 + p.id) * 2; out[4] = false; return out; }
    let f = clamp((t - a.t0) / Math.max(0.01, a.t1 - a.t0), 0, 1);
    f = smooth(f);
    const fx0 = a.ph === 1 ? nx : tx, fy0 = a.ph === 1 ? ny : ty, tx1 = a.ph === 1 ? tx : nx, ty1 = a.ph === 1 ? ty : ny;
    const dx = tx1 - fx0, dy = ty1 - fy0;
    if (a.walk) { // on foot with the brood: a straight walk, at a waddle
      out[0] = fx0 + dx * f; out[1] = fy0 + dy * f + Math.abs(Math.sin(t * 7 + p.id)) * -0.8; out[2] = 0; out[3] = Math.atan2(dy, dx); out[4] = false; return out;
    }
    const arc = Math.sin(f * Math.PI);
    const side = (hsh(p.id, k + 3) - 0.5) * 0.3;
    out[0] = fx0 + dx * f - dy * side * arc; out[1] = fy0 + dy * f + dx * side * arc;
    out[2] = arc; out[3] = Math.atan2(dy + dx * side * Math.cos(f * Math.PI), dx - dy * side * Math.cos(f * Math.PI)); out[4] = true;
    return out;
  }
  function flockPos(o, t) {
    const f = clamp((t - o.t0) / (o.t1 - o.t0), 0, 1);
    // up the flyway in spring and summer, down it in autumn and winter
    const y = o.dir > 0 ? WORLD_H + 70 - (WORLD_H + 140) * f : -70 + (WORLD_H + 140) * f;
    const x = (o.y0 + (o.y1 - o.y0) * f) * WORLD_W + Math.sin(f * 9 + o.id) * 26;
    return [x, y, (o.dir > 0 ? -1 : 1) * Math.PI / 2 + 0.1 * Math.cos(f * 9 + o.id)];
  }

  function sprite(x, y, heading, def, flying, t, seed, scale = 1) {
    const l = SIZE[def.size - 1] * scale;
    ctx.save(); ctx.translate(x, y);
    if (flying) {
      ctx.rotate(heading);
      const rate = def.size === 1 ? 26 : def.size >= 4 ? 7 : 15;
      const fl = Math.sin(t * rate + seed * 7);
      const span = l * (0.55 + 0.5 * Math.abs(fl)) * (def.size >= 4 ? 1.25 : 1);
      ctx.fillStyle = def.c2;
      ctx.beginPath(); ctx.moveTo(l * 0.28, 0); ctx.quadraticCurveTo(l * 0.12, -span * 0.55, -l * 0.42, -span); ctx.quadraticCurveTo(-l * 0.2, -span * 0.4, -l * 0.12, 0);
      ctx.quadraticCurveTo(-l * 0.2, span * 0.4, -l * 0.42, span); ctx.quadraticCurveTo(l * 0.12, span * 0.55, l * 0.28, 0); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-l * 0.3, 0); ctx.lineTo(-l * 0.72, -l * 0.13); ctx.lineTo(-l * 0.72, l * 0.13); ctx.closePath(); ctx.fill();
      ctx.fillStyle = def.c1; ctx.beginPath(); ctx.ellipse(0, 0, l * 0.46, l * 0.17, 0, 0, 7); ctx.fill();
      ctx.fillStyle = def.c3; ctx.beginPath(); ctx.arc(l * 0.4, 0, l * 0.15, 0, 7); ctx.fill();
    } else {
      const side = Math.cos(heading) >= 0 ? 1 : -1;
      ctx.fillStyle = def.c1; ctx.beginPath(); ctx.ellipse(0, 0, l * 0.3, l * 0.36, side * 0.4, 0, 7); ctx.fill();
      ctx.fillStyle = def.c2; ctx.beginPath(); ctx.ellipse(-side * l * 0.08, l * 0.06, l * 0.17, l * 0.26, side * 0.5, 0, 7); ctx.fill();
      ctx.fillStyle = def.c3; ctx.beginPath(); ctx.arc(side * l * 0.2, -l * 0.32, l * 0.18, 0, 7); ctx.fill();
    }
    ctx.restore();
  }

  // ---------- events from the sim become things to see ----------
  function onEvent(e) {
    const t = sim.t;
    switch (e.type) {
      case 'sing': {
        const p = nestPos(e.pair);
        notes.push({ x: p._nx, y: p._ny, t0: t, life: 2.6, c: e.pair.def.c1, c3: e.pair.def.c3, v: e.v, dx: (hsh(e.pair.id, t) - 0.5) * 14 });
        rings.push({ x: p._nx, y: p._ny, t0: t, life: 1.1, c: '#ffe2a0', r: 16 + e.v * 3 });
        break;
      }
      case 'fledge': {
        const p = nestPos(e.pair);
        floats.push({ x: p._nx, y: p._ny - 8, t0: t, life: 2.8, text: `+${e.pts}`, c: '#bfeee4', big: true });
        rings.push({ x: p._nx, y: p._ny, t0: t, life: 1.4, c: '#bfeee4', r: 26 });
        break;
      }
      case 'raid': case 'fail': {
        const p = nestPos(e.pair);
        rings.push({ x: p._nx, y: p._ny, t0: t, life: 1.6, c: '#ff6a5a', r: 20 });
        floats.push({ x: p._nx, y: p._ny - 8, t0: t, life: 2.6, text: e.type === 'fail' ? 'starved' : e.by === 'cat' ? 'cat' : e.by === 'mice' ? 'mice' : e.by === 'fire' ? 'fire' : e.by === 'hawk' ? 'taken' : e.by === 'predator' && e.who ? robberShort(e.who.name) : 'raided', c: '#ff9a8a' });
        break;
      }
      case 'offerGone':
        if (e.taken && e.pair) { const fp = flockPos(e.offer, t); e.pair._ax = fp[0]; e.pair._ay = fp[1]; fx.push({ kind: 'flockout', o: e.offer, t0: t, life: Math.max(1, e.offer.t1 - t), tEnd: e.offer.t1 }); }
        break;
      case 'lost': {
        const p = e.pair; if (p._nx == null) break;
        if (e.reason === 'depart') for (let k = 0, n = 2 + Math.min(p.fledgedYear || 0, YOUNG_MAX); k < n; k++) fx.push({ kind: 'leave', x: p._nx, y: p._ny, tx: p._nx + (hsh(p.id, k) - 0.5) * 260, ty: WORLD_H + 90, t0: t + hsh(p.id, k + 4) * 5, life: 5 + (WORLD_H - p._ny) / 130, def: p.def, seed: p.id + k });
        else { rings.push({ x: p._nx, y: p._ny, t0: t, life: 2, c: '#9aa0b8', r: 22 }); for (let k = 0; k < 2; k++) fx.push({ kind: 'leave', x: p._nx, y: p._ny, tx: p._nx + (hsh(p.id, k) - 0.5) * 500, ty: -90, t0: t, life: 7, def: p.def, seed: p.id + k }); }
        break;
      }
      case 'held': rings.push({ x: cx(e.tile), y: cy(e.tile), t0: t, life: 2.4, c: '#ffe08a', r: 44 }); floats.push({ x: cx(e.tile), y: cy(e.tile) - 12, t0: t, life: 3.2, text: 'held', c: '#ffe08a', big: true }); break;
      case 'developed': rings.push({ x: cx(e.tile), y: cy(e.tile), t0: t, life: 2.4, c: '#ff6a5a', r: 44 }); floats.push({ x: cx(e.tile), y: cy(e.tile) - 12, t0: t, life: 3.2, text: 'lost', c: '#ff9a8a', big: true }); break;
      case 'stoop': if (e.hit && e.what === 'adult') { rings.push({ x: cx(e.tile), y: cy(e.tile), t0: t, life: 1.4, c: '#c9d0e0', r: 18 }); floats.push({ x: cx(e.tile), y: cy(e.tile) - 10, t0: t, life: 2.6, text: 'taken', c: '#d6dceb' }); } break;
      case 'stake': rings.push({ x: cx(e.tile), y: cy(e.tile), t0: t, life: 2, c: '#ff9a3a', r: 40 }); break;
      case 'mob': rings.push({ x: cx(e.tile), y: cy(e.tile), t0: t, life: 1.5, c: '#ffe08a', r: 26 }); for (let k = 0; k < 3; k++) fx.push({ kind: 'mob', x: cx(e.tile), y: cy(e.tile), t0: t, life: 2.2, def: e.pair.def, seed: e.pair.id + k, a: k * 2.1 }); break;
      case 'act': if (e.cost) floats.push({ x: cx(e.tile), y: cy(e.tile) - 10, t0: t, life: 1.8, text: `−${e.cost}`, c: '#ffd9a0' }); break;
      case 'cavity': floats.push({ x: cx(e.tile), y: cy(e.tile) - 10, t0: t, life: 2.6, text: e.snag ? 'snag' : e.big ? 'new large hole' : 'new hole', c: '#e8dcc0' }); break;
      case 'sprout': case 'succeed': rings.push({ x: cx(e.tile), y: cy(e.tile), t0: t, life: 2, c: '#9fe08a', r: 34 }); break;
      case 'passage': fx.push({ kind: 'passage', t0: t, life: 16, seed: t, n: 30 + e.v * 14, south: sim.season() >= 2, defs: e.defs || null }); break;
      case 'over': raise('lift'); break;
      case 'pollinate': rings.push({ x: cx(e.tile), y: cy(e.tile), t0: t, life: 1.6, c: '#f2a6dc', r: 22 }); break;
    }
  }


  // ---------- the young of the year, and every bird as a mote from far off ----------
  const FAR = 0.6, CLOSE = 1.75, YOUNG_MAX = 6;
  const mbuf = new Float32Array(3 * 9000);
  const motes = new Map();
  function mote(def) {
    let c = motes.get(def.id);
    if (!c) {
      let best = null, bs = -1;
      for (const h of [def.c1, def.c2, def.c3]) { const v = hex2rgb(h), mxv = Math.max(v[0], v[1], v[2]), sc = (mxv - Math.min(v[0], v[1], v[2])) * 1.2 + mxv * 0.6; if (sc > bs) { bs = sc; best = v; } }
      c = rgb(mix(best, [255, 255, 255], 0.22)); motes.set(def.id, c);
    }
    return c;
  }
  const yo = [0, 0, 0, false], pA = [0, 0], pB = [0, 0];
  // Young that left the nest on their first day follow the parent that raises them (ad[1]), in a line when it walks and
  // gathered round it when it stops. A wood duck's brood, a killdeer's, a quail's.
  const BROOD_MAX = 9, bro = [0, 0];
  function broodOn(p) { return p.def.precocial && p.st === 'nestling' && p.chicks > 0 && p.ad[1].ph !== 5; }
  function chickPos(p, j, t) {
    const a = agentPos(p, 1, t), x = a[0], y = a[1], h = a[3], walking = p.ad[1].walk && (p.ad[1].ph === 1 || p.ad[1].ph === 3);
    if (walking) { const d = 7 + j * 4.2; bro[0] = x - Math.cos(h) * d + Math.sin(t * 6 + j) * 0.6; bro[1] = y - Math.sin(h) * d * 0.8 + Math.abs(Math.sin(t * 9 + j * 1.7)) * -0.7; }
    else { const g = j * 2.4 + p.id, r = 4 + (j % 3) * 2.2 + Math.sin(t * 0.9 + j) * 0.8; bro[0] = x + Math.cos(g) * r; bro[1] = y + 2 + Math.sin(g) * r * 0.6; }
    return bro;
  }
  function youngPos(p, j, t) {
    const seed = p.id * 31 + j * 7, per = 7 + hsh(seed, 2) * 6, u = (t + hsh(seed, 3) * per) / per, k = Math.floor(u), f = u - k;
    const perch = (n, o) => { const a = hsh(seed, n * 2 + 11) * 6.283, r = 13 + hsh(seed, n * 2 + 12) * 30; o[0] = p._nx + Math.cos(a) * r; o[1] = p._ny + Math.sin(a) * r * 0.8; };
    perch(k, pB);
    const fl = 1.1 / per;
    if (f < fl) { perch(k - 1, pA); const g = smooth(f / fl); yo[0] = pA[0] + (pB[0] - pA[0]) * g; yo[1] = pA[1] + (pB[1] - pA[1]) * g - Math.sin(g * Math.PI) * 5; yo[2] = Math.atan2(pB[1] - pA[1], pB[0] - pA[0]); yo[3] = true; }
    else { yo[0] = pB[0]; yo[1] = pB[1] + Math.abs(Math.sin(t * 2.2 + seed)) * -1.2; yo[2] = hsh(seed, k) > 0.5 ? 0 : 3; yo[3] = false; }
    return yo;
  }

  // ---------- the gathering: the year's young over the marsh at dusk, and the last lifting ----------
  const MAXB = 900, CELL = 30, GW = Math.ceil(WORLD_W / CELL) + 8, GH = Math.ceil(WORLD_H / CELL) + 8;
  const flock = {
    mode: 'off', n: 0, alpha: 0, x: new Float32Array(MAXB), y: new Float32Array(MAXB), vx: new Float32Array(MAXB), vy: new Float32Array(MAXB),
    def: new Array(MAXB), cx: 0, cy: 0, last: 0, t0: 0, head: new Int16Array(GW * GH), next: new Int16Array(MAXB), day: -1,
  };
  function roost() {
    let best = -1, bs = -1;
    for (let i = 0; i < N; i++) {
      if (sim.terr[i] !== T.MARSH && sim.terr[i] !== T.WATER) continue;
      let s = 0; for (let dd = 0; dd <= 2; dd++) for (const j of RING[i][dd]) s += sim.terr[j] === T.MARSH ? 2 : sim.terr[j] === T.WATER ? 1 : 0;
      if (s > bs) { bs = s; best = i; }
    }
    return best;
  }
  const flockers = (p) => !p.def.invader && !p.def.nocturnal && p.def.size <= 3 && flocks(p.def); // wrens and thrushes keep to themselves
  function youngAbroad() { let n = 0; for (const p of sim.pairs) if (flockers(p)) n += p.fledgedYear; return n; }
  function raise(mode) {
    const lift = mode === 'lift';
    const list = [], ws = []; let tot = 0;
    for (const p of sim.pairs) {
      if (p.def.invader) continue;
      const w = lift ? 2 + Math.min(8, sim.stats.bySp[p.sp].fledged / Math.max(1, sim.stats.bySp[p.sp].pairs)) : flockers(p) ? p.fledgedYear : 0;
      if (w > 0) { list.push(p); ws.push(w); tot += w; }
    }
    if (!list.length) return;
    const n = Math.min(MAXB, Math.round(tot)), per = n / tot;
    let k = 0;
    for (let q = 0; q < list.length && k < n; q++) {
      const p = nestPos(list[q]); let m = Math.max(1, Math.round(ws[q] * per));
      while (m-- > 0 && k < n) {
        flock.x[k] = p._nx + (hsh(k, 1) - 0.5) * 30; flock.y[k] = p._ny + (hsh(k, 2) - 0.5) * 30;
        const a = hsh(k, 3) * 6.283; flock.vx[k] = Math.cos(a) * 40; flock.vy[k] = Math.sin(a) * 40; flock.def[k] = p.def; k++;
      }
    }
    flock.n = k; flock.mode = mode; flock.alpha = 0; flock.t0 = flock.last = lift ? performance.now() / 1000 : sim.t;
    if (lift) { flock.cx = WORLD_W / 2; flock.cy = WORLD_H / 2; }
    else { const r = roost(); flock.cx = r >= 0 ? cx(r) : WORLD_W / 2; flock.cy = r >= 0 ? cy(r) : WORLD_H / 2; }
  }
  function flockStep(t, d) {
    if (reduce) { flock.mode = 'off'; return; } // people who ask for less motion get none of this
    if (flock.mode !== 'lift') {
      const yd = sim.yearDay(), day = sim.dayIdx();
      const want = !sim.over && !sim.finalPhase && yd >= 4 && yd < 8.74 && d >= 0.46 && d < 0.8;
      if (want && flock.mode === 'off' && flock.day !== day && youngAbroad() >= 12) { flock.day = day; raise('gather'); }
      else if (!want && flock.mode === 'gather') flock.mode = 'off';
    }
    if (flock.mode === 'off') return;
    const lift = flock.mode === 'lift', clock = lift ? performance.now() / 1000 : t;
    const dt = Math.min(0.06, clock - flock.last); flock.last = clock;
    const age = clock - flock.t0, settle = !lift && d >= 0.765;
    flock.alpha = settle ? clamp((0.8 - d) / 0.03, 0, 1) : clamp(age / 2.5, 0, 1);
    if (dt <= 0) return;
    const { x, y, vx, vy, head, next, n } = flock;
    head.fill(-1);
    for (let i = 0; i < n; i++) { const c = (((y[i] / CELL) | 0) + 4) * GW + ((x[i] / CELL) | 0) + 4; if (c >= 0 && c < head.length) { next[i] = head[c]; head[c] = i; } else next[i] = -1; }
    const R1 = lift ? Math.min(WORLD_W, WORLD_H) * 0.3 : 105, sp = lift ? 0.13 : 0.5, turn = 6.283 / sp;
    const vmax0 = settle ? 60 : lift ? 190 : 125, vmin = settle ? 14 : 55;
    for (let i = 0; i < n; i++) {
      let sx = 0, sy = 0, ax = 0, ay = 0, px = 0, py = 0, m = 0;
      const gx = ((x[i] / CELL) | 0) + 4, gy = ((y[i] / CELL) | 0) + 4;
      for (let oy = -1; oy <= 1 && m < 10; oy++) for (let ox = -1; ox <= 1 && m < 10; ox++) {
        const c = (gy + oy) * GW + gx + ox; if (c < 0 || c >= head.length) continue;
        for (let j = head[c]; j >= 0 && m < 10; j = next[j]) {
          if (j === i) continue;
          const dx = x[j] - x[i], dy = y[j] - y[i], dd = dx * dx + dy * dy;
          if (dd > 900) continue;
          m++; px += dx; py += dy; ax += vx[j]; ay += vy[j];
          if (dd < 110) { const inv = 1 / (dd + 4); sx -= dx * inv; sy -= dy * inv; }
        }
      }
      // each bird leans toward its own place in the turning shape
      const a2 = (age - hsh(i, 9) * (lift ? turn : 3.2)) * sp, rr = lift ? 0.45 + hsh(i, 8) * 1.25 : 0.8 + hsh(i, 8) * 0.4;
      const tx = flock.cx + Math.cos(a2) * R1 * rr * (lift ? 1.55 : 1) + Math.cos(a2 * 2.7 + 1) * R1 * 0.3;
      const ty = flock.cy + Math.sin(a2) * R1 * rr * (lift ? 0.9 : 0.62) + Math.sin(a2 * 1.9) * R1 * 0.26;
      const dxT = (settle ? flock.cx + (hsh(i, 5) - 0.5) * 90 : tx) - x[i], dyT = (settle ? flock.cy + (hsh(i, 6) - 0.5) * 70 : ty) - y[i], dT = Math.hypot(dxT, dyT) + 1;
      const farOff = dT > 240, pull = settle ? 150 : farOff ? 420 : lift ? 130 : 95, vmax = farOff ? (lift ? 300 : 400) : vmax0;
      let fx2 = (dxT / dT) * pull, fy2 = (dyT / dT) * pull;
      if (m) { fx2 += (px / m) * 0.9 + (ax / m - vx[i]) * 1.5 + sx * 420; fy2 += (py / m) * 0.9 + (ay / m - vy[i]) * 1.5 + sy * 420; }
      vx[i] += fx2 * dt; vy[i] += fy2 * dt;
      if (settle) { vx[i] *= 1 - 1.6 * dt; vy[i] *= 1 - 1.6 * dt; }
      const v = Math.hypot(vx[i], vy[i]) + 0.001, lim = v > vmax ? vmax / v : v < vmin ? vmin / v : 1;
      vx[i] *= lim; vy[i] *= lim; x[i] += vx[i] * dt; y[i] += vy[i] * dt;
    }
  }
  function flockDraw(t, z, dark) {
    if (flock.mode === 'off' || flock.alpha <= 0.01) return;
    const { x, y, vx, vy, n } = flock, lift = flock.mode === 'lift', sz = Math.max(3.1, (lift ? 3.4 : 2.8) / z), clock = lift ? performance.now() / 1000 : t;
    const one = (i) => {
      const v = Math.hypot(vx[i], vy[i]) + 0.001, ux = vx[i] / v, uy = vy[i] / v, w = sz * (0.45 + 0.55 * Math.abs(Math.sin(clock * 13 + i * 1.7)));
      ctx.moveTo(x[i] + ux * sz, y[i] + uy * sz); ctx.lineTo(x[i] - ux * sz * 0.5 - uy * w, y[i] - uy * sz * 0.5 + ux * w);
      ctx.lineTo(x[i] - ux * sz * 0.15, y[i] - uy * sz * 0.15); ctx.lineTo(x[i] - ux * sz * 0.5 + uy * w, y[i] - uy * sz * 0.5 - ux * w); ctx.closePath();
    };
    ctx.globalAlpha = flock.alpha * 0.25; ctx.fillStyle = '#000'; ctx.beginPath();
    for (let i = 0; i < n; i += 2) { ctx.moveTo(x[i] + 14 + sz, y[i] + 22); ctx.arc(x[i] + 14, y[i] + 22, sz * 0.55, 0, 7); }
    ctx.fill();
    ctx.globalAlpha = flock.alpha;
    if (lift) {
      let cur = null;
      for (let i = 0; i < n; i++) { const df = flock.def[i]; if (df !== cur) { if (cur) ctx.fill(); cur = df; ctx.fillStyle = mote(df); ctx.beginPath(); } one(i); }
      if (cur) ctx.fill();
    } else {
      ctx.fillStyle = rgb(mix([22, 24, 38], [255, 226, 176], smooth(clamp(dark * 1.5, 0, 1))), 0.92); ctx.beginPath();
      for (let i = 0; i < n; i++) one(i);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // ---------- winter guests: ducks rafting on open water, geese on meadow and lawn ----------
  function drawGuests(t, z, vis) {
    const yd = sim.yearDay();
    const a = yd >= 8.3 ? clamp((yd - 8.3) / 0.5, 0, 1) * clamp((12 - yd) / 0.4, 0, 1) : 0;
    if (a <= 0 || sim.finalPhase) return;
    const yr = sim.year(), k = Math.max(1, 0.75 / z);
    ctx.globalAlpha = a;
    if (sim.guests) {
      // a real place: this winter's guests, each kind in its own colours on ground that suits it
      for (const w of sim.wintering) {
        const afloat = w.def.haunt === 'water' || (w.def.haunt === 'marsh' && sim.terr[w.tiles[0]] === T.WATER);
        for (let f = 0; f < w.tiles.length; f++) {
          const i = w.tiles[f], x0 = cx(i), y0 = cy(i);
          if (!vis(x0, y0)) continue;
          const n = w.ns ? w.ns[f] : w.n, sp = Math.sqrt(Math.max(1, n / 6)); // a big flock spreads over more ground
          for (let q = 0; q < n; q++) {
            const sd = i * 13 + q * 7 + f;
            const drift = afloat ? 5 : 0, hop = afloat ? 0 : Math.max(0, Math.sin(t * 1.3 + sd)) * 1.5;
            const x = x0 + (hsh(sd, 210) - 0.5) * 40 * sp + Math.sin(t * 0.13 + sd) * drift, y = y0 + (hsh(sd, 230) - 0.5) * 30 * sp + Math.cos(t * 0.11 + sd * 2) * drift * 0.6 - hop;
            if (afloat) { ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(x - 6 * k, y + 2 * k, 5 * k, 0.6 * k); }
            else { ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.beginPath(); ctx.ellipse(x + 1, y + 3 * k, 3.4 * k, 1.2 * k, 0, 0, 7); ctx.fill(); }
            sprite(x, y, hsh(sd, 250) > 0.5 ? 0 : Math.PI, w.def, false, t, sd, 0.8 * k);
          }
        }
      }
      ctx.globalAlpha = 1;
      return;
    }
    for (let i = 0; i < N; i++) {
      const tt = sim.terr[i];
      if (tt !== T.WATER && tt !== T.MEADOW && tt !== T.LAWN) continue;
      const x0 = cx(i), y0 = cy(i);
      if (!vis(x0, y0)) continue;
      if (tt === T.WATER) {
        if (hsh(i, 200 + yr) > 0.2 || NB[i].length < 6 || !NB[i].every((j) => sim.terr[j] === T.WATER || sim.terr[j] === T.MARSH)) continue;
        const n = 4 + Math.floor(hsh(i, 201) * 6);
        for (let q = 0; q < n; q++) {
          const x = x0 + (hsh(i, q + 210) - 0.5) * 34 + Math.sin(t * 0.13 + q + i) * 5, y = y0 + (hsh(i, q + 230) - 0.5) * 26 + Math.cos(t * 0.11 + q * 2) * 3;
          ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(x - 5 * k, y + 1.4 * k, 4 * k, 0.6 * k);
          ctx.fillStyle = q % 3 ? '#3b3530' : '#6b5a48'; ctx.beginPath(); ctx.ellipse(x, y, 3 * k, 1.7 * k, 0, 0, 7); ctx.fill();
          ctx.fillStyle = q % 3 ? '#e8e4d8' : '#8a7660'; ctx.beginPath(); ctx.ellipse(x - 0.4 * k, y + 0.2 * k, 1.5 * k, 0.9 * k, 0, 0, 7); ctx.fill();
          ctx.fillStyle = q % 3 ? '#1f4a3a' : '#5a4a3c'; ctx.beginPath(); ctx.arc(x + 2.6 * k, y - 0.9 * k, 1.1 * k, 0, 7); ctx.fill();
        }
      } else {
        if (hsh(i, 300 + yr) > 0.07 || NB[i].some((j) => sim.terr[j] === T.PAVE)) continue;
        const n = 6 + Math.floor(hsh(i, 301) * 7);
        for (let q = 0; q < n; q++) {
          const x = x0 + (hsh(i, q + 310) - 0.5) * 44, y = y0 + (hsh(i, q + 330) - 0.5) * 34, peck = Math.sin(t * 1.1 + q * 1.9 + i) > 0.2 ? 1 : 0, s = hsh(i, q + 350) > 0.5 ? 1 : -1;
          ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.beginPath(); ctx.ellipse(x + 1, y + 2.2 * k, 3.6 * k, 1.2 * k, 0, 0, 7); ctx.fill();
          ctx.fillStyle = '#7d7468'; ctx.beginPath(); ctx.ellipse(x, y, 3.6 * k, 2.1 * k, 0, 0, 7); ctx.fill();
          ctx.fillStyle = '#f1ece0'; ctx.beginPath(); ctx.arc(x - s * 2.8 * k, y + 0.3 * k, 1.1 * k, 0, 7); ctx.fill();
          ctx.strokeStyle = '#1c1c20'; ctx.lineWidth = 1.2 * k; ctx.beginPath(); ctx.moveTo(x + s * 2.4 * k, y - 0.6 * k); ctx.lineTo(x + s * (peck ? 4.6 : 3.2) * k, y + (peck ? 1.6 : -3.4) * k); ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  // ---------- the years in a minute ----------
  let lapse = null;
  const LZ = 0.5, lcv = document.createElement('canvas');
  lcv.width = Math.ceil(WORLD_W * LZ); lcv.height = Math.ceil(WORLD_H * LZ);
  const glows = new Map();
  function glow(def) {
    let g = glows.get(def.id);
    if (!g) {
      g = document.createElement('canvas'); g.width = g.height = 48;
      const c = g.getContext('2d'), gr = c.createRadialGradient(24, 24, 0, 24, 24, 24), col = mote(def).replace('rgba(', '').replace(',1)', '');
      gr.addColorStop(0, `rgba(${col},0.55)`); gr.addColorStop(0.35, `rgba(${col},0.16)`); gr.addColorStop(1, `rgba(${col},0)`);
      c.fillStyle = gr; c.fillRect(0, 0, 48, 48); glows.set(def.id, g);
    }
    return g;
  }
  function startLapse(onEnd) {
    if (sim.history.length < 2) return false;
    lapse = { t0: performance.now(), dur: Math.max(14000, sim.history.length * 700), k: -1, onEnd, species: SPECIES, info: null, save: [view.tx, view.ty, view.tz] };
    return true;
  }
  function stopLapse() {
    if (!lapse) return;
    const l = lapse; lapse = null;
    [view.tx, view.ty, view.tz] = l.save; view.x = view.tx; view.y = view.ty; view.z = view.tz;
    if (l.onEnd) l.onEnd();
  }
  function drawLapse() {
    const Hs = sim.history, now = performance.now(), f = clamp((now - lapse.t0) / lapse.dur, 0, 1);
    const u = f * (Hs.length - 1), k = Math.min(Hs.length - 1, Math.floor(u)), fr = u - k, snap = Hs[k], se = Math.floor(snap.day / DAYS_PER_SEASON) % 4;
    if (k !== lapse.k) {
      lapse.k = k;
      const c = lcv.getContext('2d');
      c.setTransform(LZ, 0, 0, LZ, 0, 0); c.fillStyle = '#18202e'; c.fillRect(0, 0, WORLD_W, WORLD_H);
      for (let i = 0; i < N; i++) { const tt = snap.terr[i]; c.fillStyle = rgb(isSprawl(tt) ? PAL[tt][se] : shade(PAL[tt][se], 0.95 + hsh(i, 1) * 0.1)); hexPath(c, cx(i), cy(i), S * 1.04); c.fill(); }
      const seen = new Set(); for (let q = 1; q < snap.pairs.length; q += 2) if (!lapse.species[snap.pairs[q]].invader) seen.add(snap.pairs[q]);
      lapse.info = { day: snap.day, pairs: snap.pairs.length / 2, species: seen.size, fledged: snap.fledged, young: snap.young, f: 0 };
    }
    lapse.info.f = f;
    const zz = Math.min((view.w - 32) / WORLD_W, (view.h - pad.t - 96) / WORLD_H);
    view.x = WORLD_W / 2; view.y = WORLD_H / 2 + (96 - pad.t) / 2 / zz - 40 / zz; view.z = zz;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0f1420'; ctx.fillRect(0, 0, view.w, view.h);
    ctx.translate(view.w / 2, view.h / 2); ctx.scale(zz, zz); ctx.translate(-view.x, -view.y);
    ctx.drawImage(lcv, 0, 0, WORLD_W, WORLD_H);
    ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgb(150,156,190)'; ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    ctx.globalCompositeOperation = 'lighter';
    const prev = k > 0 ? Hs[k - 1].pairs.length / 2 : 0, ps = snap.pairs, gs = 34 / Math.max(0.4, zz) * 0.5;
    for (let q = 0; q < ps.length; q += 2) {
      const i = ps[q], def = lapse.species[ps[q + 1]], x = cx(i) + (hsh(q, i) - 0.5) * 22, y = cy(i) + (hsh(q + 1, i) - 0.5) * 18;
      const born = q / 2 >= prev ? 1 + (1 - fr) * 1.6 : 1;
      ctx.drawImage(glow(def), x - gs * born, y - gs * born, gs * 2 * born, gs * 2 * born);
    }
    ctx.globalCompositeOperation = 'source-over';
    const r = 1.6 / zz, yn = ps.length ? Math.min(6, Math.round(snap.young / (ps.length / 2))) : 0;
    for (let q = 0; q < ps.length; q += 2) {
      const i = ps[q], x = cx(i) + (hsh(q, i) - 0.5) * 22, y = cy(i) + (hsh(q + 1, i) - 0.5) * 18;
      ctx.fillStyle = mote(lapse.species[ps[q + 1]]); ctx.beginPath(); ctx.arc(x, y, r, 0, 7);
      for (let j = 0; j < yn; j++) { const a = hsh(q + j, 5) * 6.283 + now / 900, rd = 9 + hsh(q, j + 6) * 16; ctx.moveTo(x + Math.cos(a) * rd + r * 0.6, y + Math.sin(a) * rd * 0.8); ctx.arc(x + Math.cos(a) * rd, y + Math.sin(a) * rd * 0.8, r * 0.6, 0, 7); }
      ctx.fill();
    }
    if (now - lapse.t0 > lapse.dur + 2600) stopLapse();
  }

  // ---------- one frame ----------
  let pad = { l: 0, r: 0, t: 0, b: 0 };
  const fitZ = () => Math.min((view.w - pad.l - pad.r) / WORLD_W, (view.h - pad.t - pad.b) / WORLD_H);
  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(50, Math.round(r.width)), h = Math.max(50, Math.round(r.height));
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    view.w = w; view.h = h;
    view.minZ = Math.max(0.14, Math.min(fitZ() * 0.9, 0.8));
  }
  function fit(p) {
    if (p) pad = p;
    resize();
    const phone = view.w < 760;
    view.tz = view.z = phone ? Math.max(fitZ(), (view.h - pad.t - pad.b) / WORLD_H) : Math.max(fitZ(), 0.3);
    view.tx = view.x = WORLD_W / 2 + (pad.r - pad.l) / 2 / view.z;
    view.ty = view.y = WORLD_H / 2 + (pad.b - pad.t) / 2 / view.z;
    if (phone) { // a phone starts over the east, where the first birds are
      const start = sim.pairs[0]; if (start) { view.tx = view.x = cx(start.tile); view.ty = view.y = cy(start.tile); }
    }
  }
  const toWorld = (sx, sy) => [(sx - view.w / 2) / view.z + view.x, (sy - view.h / 2) / view.z + view.y];
  const toScreen = (wx, wy) => [(wx - view.x) * view.z + view.w / 2, (wy - view.y) * view.z + view.h / 2];
  function clampView() {
    view.tz = clamp(view.tz, view.minZ, 3.2);
    const z = view.tz;
    // keep the land inside the space the panels leave
    const x0 = pad.l / z, x1 = pad.r / z, y0 = pad.t / z, y1 = pad.b / z, hw = view.w / 2 / z, hh = view.h / 2 / z;
    const loX = hw - x0 - 40 / z, hiX = WORLD_W - hw + x1 + 40 / z, loY = hh - y0 - 40 / z, hiY = WORLD_H - hh + y1 + 40 / z;
    view.tx = loX > hiX ? (loX + hiX) / 2 : clamp(view.tx, loX, hiX);
    view.ty = loY > hiY ? (loY + hiY) / 2 : clamp(view.ty, loY, hiY);
  }

  function nightAmount(d) {
    if (d < SWEEP) return 1; // the line itself lifts it
    if (d < DUSK - 0.06) return 0;
    if (d < NIGHT) return smooth((d - (DUSK - 0.06)) / (NIGHT - DUSK + 0.06));
    return 1;
  }

  function draw(ui, realDt) {
    resize();
    if (lapse) { drawLapse(); return; }
    const t = sim.t, d = sim.tod();
    const k = reduce ? 1 : 1 - Math.pow(0.001, realDt);
    clampView();
    view.x += (view.tx - view.x) * k; view.y += (view.ty - view.y) * k; view.z += (view.tz - view.z) * k;
    const [se, , f] = seasonBlend();
    const now = performance.now();
    if (se + ':' + f !== seasonKey) { seasonKey = se + ':' + f; for (let i = 0; i < N; i++) shown[i] = look(i); queueAll(); }
    else if (sim.landVersion !== landV || now - lastDiff > 1500) { landV = sim.landVersion; lastDiff = now; diffLand(); }
    if (queue.length) paintQueued(7);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0f1420'; ctx.fillRect(0, 0, view.w, view.h);
    ctx.translate(view.w / 2, view.h / 2); ctx.scale(view.z, view.z); ctx.translate(-view.x, -view.y);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(land, 0, 0, WORLD_W, WORLD_H);
    const z = view.z;
    const [vx0, vy0] = toWorld(0, 0), [vx1, vy1] = toWorld(view.w, view.h);
    const vis = (x, y, m = 40) => x > vx0 - m && x < vx1 + m && y > vy0 - m && y < vy1 + m;

    // water glints
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1;
    for (let i = 0; i < N; i++) {
      if (sim.terr[i] !== T.WATER) continue;
      const x = cx(i), y = cy(i); if (!vis(x, y)) continue;
      const ph = (t * 0.25 + hsh(i, 9)) % 1, px = x - 14 + hsh(i, 4) * 28 + ph * 8, py = y - 10 + hsh(i, 5) * 20;
      ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.9;
      ctx.beginPath(); ctx.moveTo(px - 5, py); ctx.quadraticCurveTo(px, py - 1.6, px + 5, py); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // works, fire, structures, marks on the land
    for (let i = 0; i < N; i++) {
      const x = cx(i), y = cy(i); if (!vis(x, y)) continue;
      const w = sim.work[i];
      if (w) {
        const pr = clamp((t - w.t0) / (w.t1 - w.t0), 0, 1);
        ctx.save(); hexPath(ctx, x, y, S * 0.96); ctx.clip();
        ctx.strokeStyle = 'rgba(255,240,200,0.4)'; ctx.lineWidth = 1.4;
        for (let q = -S * 2; q < S * 2; q += 7) { ctx.beginPath(); ctx.moveTo(x + q, y - S); ctx.lineTo(x + q + S, y + S); ctx.stroke(); }
        ctx.restore();
        ctx.strokeStyle = '#ffe9b8'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(x, y, 9, -Math.PI / 2, -Math.PI / 2 + pr * 6.283); ctx.stroke();
      }
      if (sim.fire[i] > t) {
        for (let q = 0; q < 9; q++) {
          const px = x + (hsh(i, q) - 0.5) * 40, py = y + (hsh(i, q + 9) - 0.5) * 34, fl = 0.5 + 0.5 * Math.sin(t * 14 + q * 2.1);
          ctx.fillStyle = `rgba(255,${(120 + fl * 110) | 0},40,0.85)`; ctx.beginPath(); ctx.ellipse(px, py - fl * 4, 3 + fl * 3, 5 + fl * 5, 0, 0, 7); ctx.fill();
        }
        if (Math.random() < 0.5) smoke.push({ x: x + (Math.random() - 0.5) * 30, y, t0: t, life: 3 });
      }
      if (sim.cavS[i] || sim.cavL[i]) {
        for (let q = 0; q < sim.cavS[i]; q++) { ctx.fillStyle = '#1a1410'; ctx.beginPath(); ctx.ellipse(x + 11 + q * 4.5, y - 5 + q * 3, 1.5, 1.9, 0, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(240,225,190,0.75)'; ctx.lineWidth = 0.6; ctx.stroke(); }
        for (let q = 0; q < sim.cavL[i]; q++) { ctx.fillStyle = '#1a1410'; ctx.beginPath(); ctx.ellipse(x - 11 - q * 5, y - 6 + q * 3, 2.3, 3, 0, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(240,225,190,0.75)'; ctx.lineWidth = 0.7; ctx.stroke(); }
      }
      for (let q = 0; q < sim.boxS[i]; q++) { const bx = x + 14 - q * 7, by = y - 2 + q * 5; ctx.strokeStyle = '#5a4630'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(bx, by + 8); ctx.lineTo(bx, by); ctx.stroke(); ctx.fillStyle = '#e2cda2'; ctx.fillRect(bx - 2.6, by - 5, 5.2, 6); ctx.fillStyle = '#7a6040'; ctx.fillRect(bx - 3.2, by - 6, 6.4, 1.4); ctx.fillStyle = '#2a2018'; ctx.beginPath(); ctx.arc(bx, by - 2.6, 1, 0, 7); ctx.fill(); }
      if (sim.boxL[i]) { const bx = x - 13, by = y - 3; ctx.strokeStyle = '#5a4630'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(bx, by + 9); ctx.lineTo(bx, by); ctx.stroke(); ctx.fillStyle = '#d8bf90'; ctx.fillRect(bx - 3.6, by - 8, 7.2, 9); ctx.fillStyle = '#7a6040'; ctx.fillRect(bx - 4.4, by - 9.4, 8.8, 1.8); ctx.fillStyle = '#2a2018'; ctx.beginPath(); ctx.ellipse(bx, by - 4, 1.6, 2, 0, 0, 7); ctx.fill(); }
      if (sim.plat[i]) { const bx = x, by = y - 10; ctx.strokeStyle = '#4e3e2c'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(bx, by + 16); ctx.lineTo(bx, by); ctx.stroke(); ctx.fillStyle = '#6a5238'; ctx.beginPath(); ctx.ellipse(bx, by - 1, 7.5, 3.4, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#8a7252'; ctx.lineWidth = 0.8; ctx.stroke(); }
      if (sim.ease[i]) {
        ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.1; ctx.setLineDash([3, 4]); hexPath(ctx, x, y, S * 0.9); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#f4efe0'; for (const a of [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6]) ctx.fillRect(x + Math.cos(a) * S * 0.9 - 1, y + Math.sin(a) * S * 0.9 - 3, 2, 5);
      }
      if (sim.stake[i]) {
        const left = clamp((sim.stake[i] - t) / (sim.stake[i] - sim.stake0[i]), 0, 1), pulse = 0.55 + 0.45 * Math.sin(t * (left < 0.3 ? 9 : 4));
        ctx.strokeStyle = `rgba(255,140,50,${0.5 + pulse * 0.5})`; ctx.lineWidth = 2.2; hexPath(ctx, x, y, S * 0.93); ctx.stroke();
        ctx.fillStyle = 'rgba(255,140,50,0.10)'; ctx.fill();
        ctx.strokeStyle = '#3a2a1c'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x - 1, y + 9); ctx.lineTo(x - 1, y - 9); ctx.stroke();
        ctx.fillStyle = '#ff8a2a'; ctx.beginPath(); ctx.moveTo(x - 1, y - 9); ctx.lineTo(x + 9, y - 6); ctx.lineTo(x - 1, y - 2.5); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#ffd9a8'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(x, y, S * 0.62, -Math.PI / 2, -Math.PI / 2 + left * 6.283); ctx.stroke();
      }
    }
    if (ui.showHold) for (let i = 0; i < N; i++) { if (!sim.isSanct(i) || isSprawl(sim.terr[i])) continue; ctx.fillStyle = 'rgba(255,224,138,0.16)'; hexPath(ctx, cx(i), cy(i), S * 0.95); ctx.fill(); }

    // highlights under the birds
    if (ui.valid) {
      const pulse = 0.6 + 0.4 * Math.sin(performance.now() / 260);
      const Y = ui.yield; let mx = 0;
      if (Y) for (const i of ui.valid) { const y = Y.get(i); if (y && y.v + y.gift > mx) mx = y.v + y.gift; }
      for (const i of ui.valid) {
        const y = Y && Y.get(i), w = y && mx ? (y.v + y.gift) / mx : 0.6;
        hexPath(ctx, cx(i), cy(i), S * 0.94); ctx.fillStyle = `rgba(255,214,110,${0.05 + 0.34 * w * w + 0.06 * pulse})`; ctx.fill();
        ctx.strokeStyle = `rgba(255,224,140,${0.25 + 0.6 * w * w + 0.15 * pulse})`; ctx.lineWidth = (w > 0.98 ? 2.6 : 1.4) / Math.min(1, z * 1.4); ctx.stroke();
      }
      if (Y && z >= 0.62) {
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const fs = Math.max(8.5, 9.5 / z);
        for (const i of ui.valid) {
          const y = Y.get(i); if (!y || !vis(cx(i), cy(i))) continue;
          const num = (v) => (v >= 10 ? v.toFixed(0) : v.toFixed(1).replace('.0', ''));
          ctx.font = `600 ${fs}px "IBM Plex Mono", ui-monospace, monospace`;
          ctx.strokeStyle = 'rgba(10,14,26,0.8)'; ctx.lineWidth = 2.6; ctx.fillStyle = '#fff2c8';
          const txt = '+' + num(y.v) + (y.gift ? ' +' + num(y.gift) : '');
          ctx.strokeText(txt, cx(i), cy(i) + 15); ctx.fillText(txt, cx(i), cy(i) + 15);
        }
        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      }
    }
    const sel = ui.selPair && !ui.selPair.gone ? ui.selPair : null;
    if (sel) {
      ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1;
      for (const j of RING[sel.tile][sel.def.range] || []) { hexPath(ctx, cx(j), cy(j), S * 0.5); ctx.stroke(); }
      nestPos(sel);
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(sel._nx, sel._ny, 9, 0, 7); ctx.stroke();
    }

    // nests
    for (const p of sim.pairs) {
      nestPos(p); if (!vis(p._nx, p._ny)) continue;
      const def = p.def, x = p._nx, y = p._ny;
      if (p.st === 'arrive') continue;
      ctx.fillStyle = 'rgba(48,34,22,0.78)'; ctx.beginPath(); ctx.arc(x, y, 4.3, 0, 7); ctx.fill();
      const hungry = p.need > EAT[def.size - 1] * 2.6;
      ctx.strokeStyle = def.invader ? '#b8b8c8' : hungry ? '#ff7a5a' : def.c1 === '#141416' || def.c1 === '#16161a' || def.c1 === '#17171a' || def.c1 === '#1e1e1e' ? def.c3 : def.c1;
      ctx.lineWidth = 1.5; ctx.stroke();
      const n = p.eggs || (p.def.precocial ? 0 : p.chicks);
      if (n || (p.chicks && p.def.precocial)) {
        const m = Math.min(n, 7), col = p.eggs ? '#c8ece6' : '#f4d24a';
        for (let q = 0; q < m; q++) { const a = (q / m) * 6.283 + 0.4, r = m > 1 ? 2 : 0; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, m > 4 ? 0.85 : 1.05, 0, 7); ctx.fill(); }
        if (p.chicks) { const need = p.chicks * def.perChick * (def.precocial ? 1 : 1.3), fr = clamp(p.fed / need, 0, 1); ctx.strokeStyle = '#f4d24a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y, 6.2, -Math.PI / 2, -Math.PI / 2 + fr * 6.283); ctx.stroke(); }
      } else if (p.st === 'build') { ctx.strokeStyle = '#d8c8a0'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 3.6); ctx.stroke(); }
    }

    // cats
    for (const c of sim.cats) {
      if (c.ph === 0) continue;
      const hx = cx(c.home), hy = cy(c.home);
      let x, y;
      if (c.ph === 1) { const fr = clamp((t - c.t0) / (c.t1 - c.t0), 0, 1); x = hx + (cx(c.to) - hx) * fr; y = hy + (cy(c.to) - hy) * fr; }
      else if (c.ph === 2) { x = cx(c.tile) + Math.sin(t * 1.3 + c.id) * 8; y = cy(c.tile) + Math.cos(t * 1.1 + c.id) * 6; }
      else { const fr = clamp((t - c.t0) / (c.t1 - c.t0), 0, 1), fx0 = hx + (cx(c.from) - hx) * (c.fromFrac ?? 1), fy0 = hy + (cy(c.from) - hy) * (c.fromFrac ?? 1); x = fx0 + (hx - fx0) * fr; y = fy0 + (hy - fy0) * fr; }
      c._x = x; c._y = y;
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(x + 1, y + 3, 6, 2.4, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#2b2622'; ctx.beginPath(); ctx.ellipse(x, y, 5.4, 3, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 5, y - 1.6, 2.5, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + 3.6, y - 3.2); ctx.lineTo(x + 4.2, y - 5.6); ctx.lineTo(x + 5.2, y - 3.6); ctx.moveTo(x + 5.6, y - 3.6); ctx.lineTo(x + 6.6, y - 5.4); ctx.lineTo(x + 7, y - 3); ctx.fill();
      ctx.strokeStyle = '#2b2622'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x - 5, y); ctx.quadraticCurveTo(x - 9, y - 1, x - 8, y - 5 + Math.sin(t * 3 + c.id) * 1.5); ctx.stroke();
    }

    // shadows, then birds
    const dark = nightAmount(d);
    drawGuests(t, z, vis);
    flockStep(t, d);
    const youngShown = flock.mode === 'gather' ? 1 - flock.alpha : 1;
    if (z < FAR) {
      // from far off every bird is a mote of its own colour
      let nb = 0; const r0 = 2.0 / z;
      const put = (x, y, r) => { if (nb + 3 > mbuf.length) return; mbuf[nb++] = x; mbuf[nb++] = y; mbuf[nb++] = r; };
      for (const p of sim.pairs) {
        nestPos(p); p._m0 = nb;
        if (vis(p._nx, p._ny, 260)) {
          const rr = r0 * (0.78 + p.def.size * 0.11);
          for (let q = 0; q < 2; q++) { const a = agentPos(p, q, t); if (!a[5]) put(a[0], a[1] - a[2] * 4, rr); }
          if (broodOn(p)) for (let j = 0, n = Math.min(p.chicks, BROOD_MAX); j < n; j++) { const c = chickPos(p, j, t); put(c[0], c[1], r0 * 0.4); }
          const n = youngShown > 0.5 ? Math.min(p.fledgedYear, YOUNG_MAX) : 0;
          for (let j = 0; j < n; j++) { const y = youngPos(p, j, t); put(y[0], y[1], r0 * 0.62); }
        }
        p._m1 = nb;
      }
      ctx.fillStyle = 'rgba(10,14,26,0.55)'; ctx.beginPath();
      for (let k = 0; k < nb; k += 3) { const r = mbuf[k + 2] + 0.9 / z; ctx.moveTo(mbuf[k] + r, mbuf[k + 1]); ctx.arc(mbuf[k], mbuf[k + 1], r, 0, 7); }
      ctx.fill();
      for (const p of sim.pairs) {
        if (p._m1 === p._m0) continue;
        ctx.fillStyle = mote(p.def); ctx.beginPath();
        for (let k = p._m0; k < p._m1; k += 3) { ctx.moveTo(mbuf[k] + mbuf[k + 2], mbuf[k + 1]); ctx.arc(mbuf[k], mbuf[k + 1], mbuf[k + 2], 0, 7); }
        ctx.fill();
      }
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.20)';
      for (const p of sim.pairs) {
        for (let q = 0; q < 2; q++) {
          const a = agentPos(p, q, t);
          if (!a[4] || a[5] || !vis(a[0], a[1])) continue;
          const alt = a[2] * 10 + 5, l = SIZE[p.def.size - 1];
          ctx.beginPath(); ctx.ellipse(a[0] + alt * 0.6, a[1] + alt, l * 0.5, l * 0.24, 0, 0, 7); ctx.fill();
        }
      }
      for (const p of sim.pairs) {
        if (p.fledgedYear && youngShown > 0.02 && vis(p._nx, p._ny, 60)) {
          ctx.globalAlpha = youngShown;
          for (let j = 0, n = Math.min(p.fledgedYear, YOUNG_MAX); j < n; j++) { const y = youngPos(p, j, t); sprite(y[0], y[1], y[2], p.def, y[3], t * 1.4, p.id * 3 + j, 0.72); }
          ctx.globalAlpha = 1;
        }
        if (broodOn(p) && vis(p._nx, p._ny, 120)) {
          const l = SIZE[p.def.size - 1] * 0.17 + 0.7;
          for (let j = 0, n = Math.min(p.chicks, BROOD_MAX); j < n; j++) {
            const c = chickPos(p, j, t);
            ctx.fillStyle = 'rgba(20,16,10,0.55)'; ctx.beginPath(); ctx.ellipse(c[0], c[1], l + 0.5, l * 0.75 + 0.5, 0, 0, 7); ctx.fill();
            // down: the parent's back colour above, its belly below, a round head
            ctx.fillStyle = p.def.art ? p.def.art.belly : p.def.c2; ctx.beginPath(); ctx.ellipse(c[0], c[1], l, l * 0.75, 0, 0, 7); ctx.fill();
            ctx.fillStyle = p.def.art ? p.def.art.back : p.def.c1; ctx.beginPath(); ctx.ellipse(c[0] - l * 0.1, c[1] - l * 0.25, l * 0.85, l * 0.5, 0, 0, 7); ctx.fill();
            ctx.beginPath(); ctx.arc(c[0] + l * 0.6, c[1] - l * 0.45, l * 0.5, 0, 7); ctx.fill();
          }
        }
        for (let q = 0; q < 2; q++) {
          const a = agentPos(p, q, t);
          if (a[5] || !vis(a[0], a[1])) continue;
          if (z >= CLOSE && !a[4]) {
            // close enough to see who it is: the painted bird, standing where the sprite stood
            const w = SIZE[p.def.size - 1] * 2.9, im = portrait(p.def, 96, 96), flip = q ? -1 : 1;
            ctx.save(); ctx.translate(a[0], a[1] + w * 0.12); ctx.scale(flip, 1); ctx.drawImage(im, -w / 2, -w * 0.78, w, w); ctx.restore();
          } else sprite(a[0], a[1] - a[2] * 4, a[3], p.def, a[4], t, p.id + q, 1);
        }
      }
    }
    // short-lived birds: fledglings, leavers, mobbers
    for (let q = fx.length - 1; q >= 0; q--) {
      const e = fx[q], age = t - e.t0;
      if (age > e.life) { fx.splice(q, 1); continue; }
      if (age < 0) continue;
      if (e.kind === 'leave') {
        const fr = smooth(clamp(age / e.life, 0, 1)), lx = e.x + (e.tx - e.x) * fr, ly = e.y + (e.ty - e.y) * fr - Math.sin(fr * 3.14) * 30;
        if (z < FAR) { const r = 1.5 / z; ctx.fillStyle = 'rgba(10,14,26,0.55)'; ctx.beginPath(); ctx.arc(lx, ly, r + 0.7 / z, 0, 7); ctx.fill(); ctx.fillStyle = mote(e.def); ctx.beginPath(); ctx.arc(lx, ly, r, 0, 7); ctx.fill(); }
        else sprite(lx, ly, Math.atan2(e.ty - e.y, e.tx - e.x), e.def, true, t, e.seed, 1);
      } else if (e.kind === 'mob') {
        const a = e.a + age * 7; sprite(e.x + Math.cos(a) * 9, e.y + Math.sin(a) * 7 - 4, a + 1.57, e.def, true, t * 1.6, e.seed, 1);
      } else if (e.kind === 'flockout') {
        const o = e.o; if (t < o.t1) drawFlock(o, t, false, 0.8);
      } else if (e.kind === 'passage') {
        const fr = age / e.life;
        ctx.fillStyle = 'rgba(30,30,40,0.55)';
        if (e.defs) {
          // a real place: a company of each kind of migrant, drawn as itself
          for (let g = 0; g < e.defs.length; g++) {
            // each kind in the company it keeps in September: one thrush, a few bluebirds, a stream of swallows
            const per = Math.max(1, Math.min(12, Math.round(groupOf(e.defs[g]).pass * (0.7 + 0.6 * hsh(e.seed, g + 30)))));
            const def = e.defs[g], gx = WORLD_W * (0.12 + 0.76 * hsh(e.seed, g)), u = fr * 1.25 - 0.25 * hsh(e.seed, g + 9);
            if (u < 0 || u > 1) continue;
            const yy = (WORLD_H + 80) * u - 40, y0 = e.south ? yy : WORLD_H - yy, fs = Math.max(1, 0.62 / z);
            for (let b = 0; b < per; b++) {
              const x = gx + (hsh(e.seed, g * 20 + b + 80) - 0.5) * 110 + Math.sin(u * 7 + b) * 18, y = y0 + (hsh(e.seed, g * 20 + b + 40) - 0.5) * 80;
              if (vis(x, y, 60)) sprite(x, y, e.south ? 1.57 : -1.57, def, true, t, g * 20 + b, fs);
            }
          }
          continue;
        }
        for (let b = 0; b < e.n; b++) {
          // loose companies of small birds, moving the way the season sends them
          const g = b % 7, gx = WORLD_W * (0.1 + 0.8 * hsh(e.seed, g)), u = fr * 1.25 - 0.25 * hsh(e.seed, g + 9);
          if (u < 0 || u > 1) continue;
          const yy = (WORLD_H + 80) * u - 40, y = (e.south ? yy : WORLD_H - yy) + (hsh(e.seed, b + 40) - 0.5) * 90, x = gx + (hsh(e.seed, b + 80) - 0.5) * 110 + Math.sin(u * 7 + b) * 22;
          const k2 = Math.max(1, 0.7 / z), w = (2.4 + Math.sin(t * 16 + b) * 1.6) * k2, dy = e.south ? -1 : 1;
          ctx.beginPath(); ctx.moveTo(x - 3.4 * k2, y + w * 0.5 * dy); ctx.lineTo(x, y - 1 * k2 * dy); ctx.lineTo(x + 3.4 * k2, y + w * 0.5 * dy); ctx.lineTo(x, y + 0.6 * k2 * dy); ctx.fill();
        }
      }
    }
    // flocks passing overhead
    function drawFlock(o, tt, selected, alpha) {
      const [x, y, h] = flockPos(o, tt);
      if (!vis(x, y, 120)) return;
      const def = o.def, n = o.n, fs = Math.max(1, 0.62 / z); // a flock stays readable from far off
      ctx.globalAlpha = alpha * clamp((o.t1 - tt) / 1.5, 0, 1) * clamp((tt - o.t0) / 1, 0, 1);
      for (let pass = 0; pass < 2; pass++) {
        for (let b = 0; b < n; b++) {
          // big birds fly in a V; a pair flies side by side; small birds go in a loose, shifting cloud
          let ox, oy;
          if (def.size >= 4 || n <= 2) {
            const rowk = Math.ceil(b / 2), side = b % 2 ? 1 : -1;
            ox = (-rowk * (7 + def.size * 2.2) + Math.sin(tt * 1.3 + b) * 2) * fs; oy = (side * rowk * (6 + def.size * 1.8) + Math.cos(tt * 1.7 + b * 2) * 2) * fs;
          } else {
            const r = (8 + Math.sqrt(n) * 7 + def.size * 2) * fs;
            ox = ((hsh(o.id, b * 2 + 300) - 0.5) * 2 * r + Math.sin(tt * 1.1 + b * 1.7) * 4 * fs) - (b === 0 ? 0 : 4 * fs);
            oy = (hsh(o.id, b * 2 + 301) - 0.5) * 1.6 * r + Math.cos(tt * 1.4 + b * 2.3) * 4 * fs;
          }
          const bx = x + Math.cos(h) * ox - Math.sin(h) * oy, by = y + Math.sin(h) * ox + Math.cos(h) * oy;
          if (pass === 0) { ctx.fillStyle = 'rgba(0,0,0,0.16)'; const l = SIZE[def.size - 1] * fs; ctx.beginPath(); ctx.ellipse(bx + 16, by + 26, l * 0.55, l * 0.26, 0, 0, 7); ctx.fill(); }
          else sprite(bx, by, h, def, true, tt, o.id + b, 1.12 * fs);
        }
      }
      ctx.globalAlpha = 1;
      if (selected) { ctx.strokeStyle = 'rgba(255,224,140,0.9)'; ctx.lineWidth = 1.6; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(x - 14 * Math.cos(h), y - 14 * Math.sin(h), 30 + def.size * 4, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
    }
    for (const o of sim.offers) drawFlock(o, t, ui.offer === o, 1);

    // smoke
    for (let q = smoke.length - 1; q >= 0; q--) {
      const s = smoke[q], age = t - s.t0; if (age > s.life) { smoke.splice(q, 1); continue; }
      ctx.fillStyle = `rgba(60,56,52,${0.28 * (1 - age / s.life)})`; ctx.beginPath(); ctx.arc(s.x + age * 6, s.y - age * 16, 5 + age * 5, 0, 7); ctx.fill();
    }

    // the light: night lifts at the dawn line, which crosses from the east
    const NIGHTC = [70, 82, 150];
    ctx.globalCompositeOperation = 'multiply';
    if (d < SWEEP) {
      const x = sim.dawnX();
      const g = ctx.createLinearGradient(x - 150, 0, x + 300, 0);
      g.addColorStop(0, rgb(NIGHTC)); g.addColorStop(0.3, 'rgb(150,120,160)'); g.addColorStop(0.36, 'rgb(255,196,140)'); g.addColorStop(0.5, 'rgb(255,232,196)'); g.addColorStop(1, 'rgb(255,255,255)');
      ctx.fillStyle = g; ctx.fillRect(vx0 - 10, vy0 - 10, vx1 - vx0 + 20, vy1 - vy0 + 20);
    } else if (dark > 0) {
      const warm = d < NIGHT ? Math.sin(Math.min(1, dark * 1.6) * Math.PI) : 0;
      let c = mix([255, 255, 255], NIGHTC, dark);
      c = mix(c, [255, 170, 120], warm * 0.35);
      ctx.fillStyle = rgb(c); ctx.fillRect(vx0 - 10, vy0 - 10, vx1 - vx0 + 20, vy1 - vy0 + 20);
    } else if (d > 0.5) {
      const a = smooth(clamp((d - 0.5) / (DUSK - 0.06 - 0.5), 0, 1)) * 0.18;
      ctx.fillStyle = rgb(mix([255, 255, 255], [255, 214, 160], a * 3)); ctx.fillRect(vx0 - 10, vy0 - 10, vx1 - vx0 + 20, vy1 - vy0 + 20);
    }
    ctx.globalCompositeOperation = 'source-over';
    if (d < SWEEP) {
      const x = sim.dawnX();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(x - 26, 0, x + 60, 0);
      g.addColorStop(0, 'rgba(255,200,120,0)'); g.addColorStop(0.3, 'rgba(255,214,150,0.5)'); g.addColorStop(1, 'rgba(255,214,150,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 26, vy0 - 10, 86, vy1 - vy0 + 20);
      ctx.globalCompositeOperation = 'source-over';
    }
    flockDraw(t, z, dark); // over the light, so the flock still shows as the land darkens
    // lit windows and fireflies belong to the dark
    const isDark = (x) => (d < SWEEP ? x < sim.dawnX() - 40 : dark > 0.5);
    if (d < SWEEP || dark > 0.5) {
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < N; i++) {
        const tt = sim.terr[i], x = cx(i), y = cy(i);
        if (!vis(x, y) || !isDark(x)) continue;
        if (tt === T.PAVE && col(i) > 1) {
          ctx.fillStyle = 'rgba(255,196,110,0.9)';
          for (let q = 0; q < 2; q++) if (hsh(i, 80 + q + Math.floor(t / 40)) > 0.35) ctx.fillRect(x + (hsh(i, 20 + q) - 0.5) * 22 - 1.5, y + (q ? 10 : -9) - 1, 3, 2.2);
        } else if (se === 1 && (tt === T.MEADOW || tt === T.MARSH)) {
          for (let q = 0; q < 2; q++) {
            const ph = (t * 0.5 + hsh(i, q + 60) * 9) % 3; if (ph > 0.5) continue;
            ctx.fillStyle = `rgba(210,255,120,${Math.sin(ph * 6.283)})`; ctx.beginPath(); ctx.arc(x + Math.sin(t * 0.7 + i + q) * 14, y + Math.cos(t * 0.5 + i * 2 + q) * 12, 1.3, 0, 7); ctx.fill();
          }
        }
      }
      const gsz = Math.max(20, 15 / z);
      for (const p of sim.pairs) { if (p.def.invader || !vis(p._nx, p._ny) || !isDark(p._nx)) continue; ctx.drawImage(glow(p.def), p._nx - gsz, p._ny - gsz, gsz * 2, gsz * 2); }
      for (const c of sim.cats) if (c.ph && c._x != null && isDark(c._x)) { ctx.fillStyle = 'rgba(170,255,140,0.95)'; ctx.fillRect(c._x + 4.2, c._y - 2.3, 0.9, 0.9); ctx.fillRect(c._x + 5.8, c._y - 2.3, 0.9, 0.9); }
      ctx.globalCompositeOperation = 'source-over';
    }

    // song: rings and notes
    for (let q = rings.length - 1; q >= 0; q--) {
      const r = rings[q], age = t - r.t0; if (age > r.life) { rings.splice(q, 1); continue; }
      const fr = age / r.life;
      ctx.globalAlpha = (1 - fr) * 0.85; ctx.strokeStyle = r.c; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(r.x, r.y, 4 + r.r * smooth(fr), 0, 7); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (let q = notes.length - 1; q >= 0; q--) {
      const nn = notes[q], age = t - nn.t0; if (age > nn.life) { notes.splice(q, 1); continue; }
      const fr = age / nn.life, x = nn.x + nn.dx * fr + Math.sin(age * 4 + nn.dx) * 3, y = nn.y - 8 - fr * 30;
      ctx.globalAlpha = 1 - fr * fr;
      ctx.fillStyle = '#fff2c8'; ctx.strokeStyle = '#fff2c8'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(x, y, 2.6, 2, -0.4, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + 2.3, y - 0.4); ctx.lineTo(x + 2.3, y - 9); ctx.quadraticCurveTo(x + 6, y - 8, x + 5.4, y - 4.6); ctx.stroke();
      if (z > 0.7) { ctx.font = '600 7.5px "IBM Plex Mono", ui-monospace, monospace'; ctx.fillStyle = '#ffe9b0'; ctx.fillText('+' + (nn.v >= 10 ? nn.v.toFixed(0) : nn.v.toFixed(1).replace('.0', '')), x + 8, y - 3); }
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (let q = floats.length - 1; q >= 0; q--) {
      const fl = floats[q], age = t - fl.t0; if (age > fl.life) { floats.splice(q, 1); continue; }
      const fr = age / fl.life;
      ctx.globalAlpha = 1 - fr * fr; ctx.fillStyle = fl.c;
      ctx.font = `${fl.big ? 600 : 500} ${fl.big ? 11 : 8.5}px "IBM Plex Mono", ui-monospace, monospace`;
      ctx.strokeStyle = 'rgba(10,14,26,0.7)'; ctx.lineWidth = 2.4; ctx.strokeText(fl.text, fl.x, fl.y - fr * 18); ctx.fillText(fl.text, fl.x, fl.y - fr * 18);
    }
    ctx.globalAlpha = 1; ctx.textAlign = 'left';

    // what the hand is doing
    if (sel) {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 0.8; ctx.setLineDash([2, 3]);
      for (let q = 0; q < 2; q++) { const a = sel.ad[q]; if (a.ph === 1 || a.ph === 2 || a.ph === 3) { ctx.beginPath(); ctx.moveTo(sel._nx, sel._ny); ctx.lineTo(cx(a.to), cy(a.to)); ctx.stroke(); } }
      ctx.setLineDash([]);
    }
    if (ui.selTile >= 0) { ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.6; hexPath(ctx, cx(ui.selTile), cy(ui.selTile), S * 0.97); ctx.stroke(); }
    if (ui.hover >= 0) {
      ctx.strokeStyle = ui.hoverOk === false ? 'rgba(255,120,100,0.95)' : ui.hoverOk === true ? 'rgba(160,255,170,0.95)' : 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1.8; hexPath(ctx, cx(ui.hover), cy(ui.hover), S * 0.97); ctx.stroke();
      if (ui.tool === 'alarm') { ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(cx(ui.hover), cy(ui.hover), S * SQ3 * 2.3, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
    }
    for (const a of sim.alarms) { ctx.strokeStyle = 'rgba(255,224,140,0.5)'; ctx.lineWidth = 1.2; ctx.setLineDash([3, 5]); ctx.beginPath(); ctx.arc(cx(a.tile), cy(a.tile), S * SQ3 * 2.3, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
  }

  function pickPair(wx, wy) {
    let best = null, bd = 13 * 13;
    for (const p of sim.pairs) { nestPos(p); const dx = p._nx - wx, dy = p._ny - wy, dd = dx * dx + dy * dy; if (dd < bd) { bd = dd; best = p; } }
    return best;
  }
  function pickFlock(wx, wy) {
    let best = null, bd = 46 * 46;
    for (const o of sim.offers) { const [x, y] = flockPos(o, sim.t); const dx = x - wx, dy = y - wy, dd = dx * dx + dy * dy; if (dd < bd) { bd = dd; best = o; } }
    return best;
  }
  function focus(tile, zoom) { view.tx = cx(tile); view.ty = cy(tile); if (zoom) view.tz = Math.max(view.tz, zoom); }

  paintLand();
  return { draw, onEvent, view, fit, resize, toWorld, toScreen, pickPair, pickFlock, focus, nestPos, repaint: () => queueAll(), startLapse, stopLapse, lapseInfo: () => (lapse ? lapse.info : null), flock };
}
