// Dawn Chorus: bird portraits, painted from a handful of numbers per species.
// One painter for every bird: a body, a head, a bill, a tail, and a list of field marks.

const SHAPES = {
  song: { rx: 44, ry: 26, hr: 19, neck: 0, leg: 22, wing: 1 },
  cling: { rx: 44, ry: 22, hr: 18, neck: 2, leg: 8, wing: 1 },
  owl: { rx: 42, ry: 31, hr: 27, neck: -10, leg: 10, wing: 1 },
  raptor: { rx: 47, ry: 25, hr: 17, neck: 2, leg: 16, wing: 1.05 },
  heron: { rx: 48, ry: 23, hr: 12, neck: 0, leg: 40, wing: 1 },
  duck: { rx: 54, ry: 25, hr: 18, neck: 4, leg: 0, wing: 0.9 },
  quail: { rx: 41, ry: 31, hr: 15, neck: 0, leg: 14, wing: 0.95 },
  hummer: { rx: 34, ry: 17, hr: 14, neck: 0, leg: 0, wing: 0 },
  swallow: { rx: 44, ry: 19, hr: 15, neck: 0, leg: 8, wing: 1.25 },
  shore: { rx: 44, ry: 23, hr: 16, neck: 2, leg: 30, wing: 1 },
};

function hash(n) { let x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

export function drawBird(ctx, art, w, h) {
  const sh = SHAPES[art.shape] || SHAPES.song;
  const tilt = art.tilt ?? -0.3;
  const rx = sh.rx, ry = sh.ry, hr = sh.hr * (art.headR || 1);
  const neck = (art.neck ?? 0) + sh.neck;
  const legLen = art.legLen ?? sh.leg;
  const ax = Math.cos(tilt), ay = Math.sin(tilt);
  // head position in body space
  const fx = ax * (rx * 0.72), fy = ay * (rx * 0.72);
  let hx, hy;
  if (art.shape === 'heron') { hx = fx + 22; hy = fy - neck; }
  else if (art.shape === 'owl') { hx = ax * rx * 0.62 + 4; hy = ay * rx * 0.62 - 6; }
  else { hx = fx + ax * neck * 0.6 + 6; hy = fy + ay * neck - hr * 0.55; }
  const tailLen = art.tailLen ?? 36;
  const ta = tilt + Math.PI + (art.tailUp || 0) * 0.9;
  const tbx = -ax * rx * 0.8, tby = -ay * rx * 0.8;
  const groundY = Math.max(ry * Math.cos(tilt) + Math.abs(ay) * rx * 0.3, ry) + legLen;

  // fit to the box
  const ext = { l: Math.min(-rx - 6, tbx + Math.cos(ta) * tailLen - 8), r: hx + hr + (art.beakLen || 14) + 8, t: Math.min(hy - hr - (art.crest ? hr * 0.9 : 4), -ry - 8), b: groundY + 12 };
  if (art.perch === 'trunk') ext.r += 16;
  const bw = ext.r - ext.l, bh = ext.b - ext.t;
  const k = Math.min(w / bw, h / bh) * 0.92 * Math.min(1, 0.72 + 0.2 * (art.L || 1));
  ctx.save();
  ctx.translate(w / 2 - ((ext.l + ext.r) / 2) * k, h / 2 - ((ext.t + ext.b) / 2) * k);
  ctx.scale(k, k);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';

  const body = () => { ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, tilt, 0, Math.PI * 2); };
  const head = () => { ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); };
  const both = () => { ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, tilt, 0, Math.PI * 2); ctx.moveTo(hx + hr, hy); ctx.arc(hx, hy, hr, 0, Math.PI * 2); };
  const inBody = (fn) => { ctx.save(); body(); ctx.clip(); ctx.rotate(tilt); fn(); ctx.restore(); };
  const inHead = (fn) => { ctx.save(); head(); ctx.clip(); fn(); ctx.restore(); };
  const ell = (x, y, a, b, c, rot = 0) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, a, b, rot, 0, Math.PI * 2); ctx.fill(); };
  const has = (m) => (art.marks || []).find((x) => x[0] === m);

  // perch behind the bird
  const perchC = '#6b5540';
  ctx.strokeStyle = perchC; ctx.fillStyle = perchC;
  if (art.perch === 'trunk') {
    ctx.fillStyle = '#5d4a38'; ctx.fillRect(rx * 0.55 + 10, ext.t - 20, 30, bh + 40);
    ctx.strokeStyle = '#4a3a2c'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 7; i++) { const yy = ext.t + i * (bh / 6); ctx.beginPath(); ctx.moveTo(rx * 0.55 + 16 + hash(i) * 14, yy); ctx.lineTo(rx * 0.55 + 16 + hash(i) * 14, yy + 14); ctx.stroke(); }
  } else if (art.perch === 'reed') {
    ctx.lineWidth = 3.2; ctx.strokeStyle = '#8a8a4a';
    ctx.beginPath(); ctx.moveTo(-4, groundY + 60); ctx.quadraticCurveTo(-2, groundY, 4, ext.t - 6); ctx.stroke();
    ctx.fillStyle = '#6a4a2a'; ctx.beginPath(); ctx.ellipse(5, ext.t - 2, 4.5, 15, 0.06, 0, Math.PI * 2); ctx.fill();
  } else if (art.perch === 'post') {
    ctx.fillStyle = '#7a654e'; ctx.fillRect(-9, groundY, 18, 70);
    ctx.fillStyle = '#8d775e'; ctx.fillRect(-11, groundY - 2, 22, 5);
  }

  // tail
  const tc = art.tail || art.back;
  ctx.save();
  ctx.translate(tbx, tby); ctx.rotate(ta);
  ctx.fillStyle = tc;
  const tw = art.shape === 'swallow' ? 8 : art.shape === 'quail' || art.shape === 'owl' ? 15 : 11;
  if (art.tailFork) {
    const d = art.tailFork === 2 ? 0.55 : 0.25;
    ctx.beginPath(); ctx.moveTo(-6, -tw); ctx.lineTo(tailLen, -tw * 1.2); ctx.lineTo(tailLen * (1 - d), 0); ctx.lineTo(tailLen, tw * 1.2); ctx.lineTo(-6, tw); ctx.closePath(); ctx.fill();
  } else {
    ctx.beginPath(); ctx.moveTo(-8, -tw); ctx.lineTo(tailLen - 5, -tw * 0.8); ctx.quadraticCurveTo(tailLen + 3, 0, tailLen - 5, tw * 0.8); ctx.lineTo(-8, tw); ctx.closePath(); ctx.fill();
  }
  let m;
  if ((m = has('tailtip'))) { ctx.fillStyle = m[1]; ctx.fillRect(tailLen - 9, -tw, 8, tw * 2); }
  if ((m = has('tailbars'))) { ctx.fillStyle = m[1]; for (let i = 1; i < 4; i++) ctx.fillRect(tailLen * i / 4.2, -tw, 3, tw * 2); }
  if ((m = has('tailedge'))) { ctx.fillStyle = m[1]; ctx.fillRect(2, tw * 0.45, tailLen - 8, tw * 0.5); }
  ctx.restore();

  // legs
  if (legLen > 0 && art.perch !== 'float' && art.perch !== 'hover') {
    ctx.strokeStyle = art.legC || '#5a4a3c'; ctx.lineWidth = art.shape === 'heron' ? 3.2 : 2.6;
    const top = ry * 0.7;
    for (const dx of [-7, 7]) {
      ctx.beginPath(); ctx.moveTo(dx * 0.6, top); ctx.lineTo(dx, groundY);
      if (art.perch !== 'trunk') { ctx.moveTo(dx - 5, groundY); ctx.lineTo(dx + 8, groundY); }
      ctx.stroke();
    }
  }

  // neck (herons)
  if (art.shape === 'heron') {
    ctx.strokeStyle = art.back; ctx.lineWidth = 15;
    ctx.beginPath(); ctx.moveTo(fx - 6, fy + 2); ctx.bezierCurveTo(fx + 30, fy - neck * 0.25, hx - 34, hy + neck * 0.45, hx - 4, hy + 6); ctx.stroke();
    if ((m = has('neckfront'))) { ctx.strokeStyle = m[1]; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(fx + 2, fy + 6); ctx.bezierCurveTo(fx + 34, fy - neck * 0.22, hx - 28, hy + neck * 0.45, hx, hy + 9); ctx.stroke(); }
  }

  // body
  ctx.fillStyle = art.back; body(); ctx.fill();
  inBody(() => {
    ell(rx * 0.1, ry * 0.95, rx * 1.15, ry * 0.95, art.belly);
    if ((m = has('breast'))) ell(rx * 0.6, ry * 0.3, rx * 0.52, ry * 0.8, m[1]);
    if ((m = has('flank'))) ell(-rx * 0.05, ry * 0.62, rx * 0.5, ry * 0.3, m[1]);
    if ((m = has('undertail'))) ell(-rx * 0.82, ry * 0.5, rx * 0.3, ry * 0.5, m[1]);
    if ((m = has('backpatch'))) ell(-rx * 0.2, -ry * 0.55, rx * 0.45, ry * 0.42, m[1]);
    if ((m = has('rump'))) ell(-rx * 0.78, -ry * 0.15, rx * 0.28, ry * 0.55, m[1]);
    if ((m = has('backstripe'))) ell(-rx * 0.05, -ry * 0.6, rx * 0.5, ry * 0.16, m[1]);
    if ((m = has('spots'))) { ctx.fillStyle = m[1]; for (let i = 0; i < 16; i++) { const x = rx * (-0.15 + 0.85 * hash(i * 3 + 1)), y = ry * (0.2 + 0.7 * hash(i * 3 + 2)); ctx.beginPath(); ctx.ellipse(x, y, 2.6, 3.2, 0, 0, 7); ctx.fill(); } }
    if ((m = has('streaks'))) { ctx.strokeStyle = m[1]; ctx.lineWidth = 2.4; for (let i = 0; i < 12; i++) { const x = rx * (-0.2 + 0.9 * hash(i * 5 + 1)), y = ry * (0.15 + 0.65 * hash(i * 5 + 2)); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 9, y + 2); ctx.stroke(); } }
    if ((m = has('bars'))) { ctx.strokeStyle = m[1]; ctx.lineWidth = 2; for (let i = 0; i < 7; i++) { const x = rx * (-0.4 + i * 0.2); ctx.beginPath(); ctx.moveTo(x, ry * 0.2); ctx.lineTo(x + 3, ry); ctx.stroke(); } }
    if ((m = has('speckle'))) { ctx.fillStyle = m[1]; for (let i = 0; i < 34; i++) { ctx.beginPath(); ctx.arc(rx * (-0.85 + 1.7 * hash(i * 7 + 3)), ry * (-0.8 + 1.6 * hash(i * 7 + 4)), 1.5, 0, 7); ctx.fill(); } }
    if ((m = has('backstreak'))) { ctx.strokeStyle = m[1]; ctx.lineWidth = 2.2; for (let i = 0; i < 8; i++) { const x = rx * (-0.7 + 1.2 * hash(i * 9 + 1)), y = -ry * (0.3 + 0.55 * hash(i * 9 + 2)); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 10, y + 1); ctx.stroke(); } }
    if ((m = has('backbars'))) { ctx.strokeStyle = m[1]; ctx.lineWidth = 2.2; for (let i = 0; i < 6; i++) { const x = rx * (-0.7 + i * 0.22); ctx.beginPath(); ctx.moveTo(x, -ry); ctx.lineTo(x + 2, -ry * 0.25); ctx.stroke(); } }
    if ((m = has('vee'))) { ctx.fillStyle = m[1]; ctx.beginPath(); ctx.moveTo(rx * 0.95, -ry * 0.1); ctx.lineTo(rx * 0.45, ry * 0.75); ctx.lineTo(rx * 0.2, ry * 0.15); ctx.lineTo(rx * 0.42, ry * 0.42); ctx.lineTo(rx * 0.8, -ry * 0.2); ctx.closePath(); ctx.fill(); }
    if ((m = has('bands2'))) { ctx.fillStyle = m[1]; ctx.fillRect(rx * 0.66, -ry * 0.3, rx * 0.1, ry * 1.4); ctx.fillRect(rx * 0.42, -ry * 0.1, rx * 0.1, ry * 1.2); }
    if ((m = has('band'))) { ctx.fillStyle = m[1]; ctx.fillRect(rx * 0.5, -ry * 0.2, rx * 0.16, ry * 1.3); }
    if ((m = has('band2'))) { ctx.fillStyle = m[1]; ctx.fillRect(rx * 0.14, ry * 0.05, rx * 0.14, ry); }
    if ((m = has('flankline'))) { ctx.fillStyle = m[1]; ctx.fillRect(rx * 0.36, -ry * 0.2, rx * 0.06, ry * 1.2); }
    if ((m = has('necklace'))) { ctx.strokeStyle = m[1]; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(rx * 1.05, -ry * 0.4, rx * 0.5, 1.3, 2.9); ctx.stroke(); }
  });

  // wing
  if (sh.wing) {
    ctx.save(); ctx.rotate(tilt);
    const wx = -rx * 0.14, wy = -ry * 0.1, wl = rx * 0.78 * sh.wing, wh = ry * 0.56;
    ctx.fillStyle = art.wing || art.back;
    ctx.beginPath(); ctx.moveTo(wx + wl * 0.62, wy - wh * 0.5); ctx.quadraticCurveTo(wx + wl * 0.9, wy + wh * 0.9, wx, wy + wh); ctx.quadraticCurveTo(wx - wl * 0.7, wy + wh * 0.9, wx - wl * 1.05, wy + wh * 0.25); ctx.quadraticCurveTo(wx - wl * 0.3, wy - wh * 1.0, wx + wl * 0.62, wy - wh * 0.5); ctx.closePath(); ctx.fill();
    if ((m = has('wingbars'))) { ctx.strokeStyle = m[1]; ctx.lineWidth = 3; for (const o of [0.25, 0.0]) { ctx.beginPath(); ctx.moveTo(wx + wl * o, wy - wh * 0.45); ctx.lineTo(wx + wl * (o - 0.08), wy + wh * 0.35); ctx.stroke(); } }
    if ((m = has('wingpatch'))) ell(wx - wl * 0.1, wy + wh * 0.1, wl * 0.26, wh * 0.4, m[1], 0.2);
    if ((m = has('epaulet'))) { ell(wx + wl * 0.36, wy - wh * 0.05, wl * 0.3, wh * 0.42, m[2], 0.2); ell(wx + wl * 0.38, wy - wh * 0.18, wl * 0.28, wh * 0.32, m[1], 0.2); }
    if ((m = has('wingspots'))) { ctx.fillStyle = m[1]; for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(wx + wl * (0.3 - i * 0.24) - r * 2, wy + wh * (-0.2 + r * 0.38), 2.1, 0, 7); ctx.fill(); } }
    if ((m = has('wingdot'))) ell(wx - wl * 0.72, wy + wh * 0.42, 3.2, 3.2, m[1]);
    ctx.restore();
  } else {
    // hummingbird: a blur of wings
    ctx.save(); ctx.globalAlpha = 0.32; ctx.fillStyle = art.wing;
    for (const a of [-1.2, -0.75, -0.3]) { ctx.beginPath(); ctx.ellipse(-6 + Math.cos(a) * 26, -8 + Math.sin(a) * 26, 30, 8, a, 0, 7); ctx.fill(); }
    ctx.restore();
  }

  // throat and bib sit across head and body
  ctx.save(); both(); ctx.clip();
  if ((m = has('throat'))) ell(hx + hr * 0.4, hy + hr * 0.8, hr * 0.85, hr * 0.68, m[1]);
  ctx.restore();

  // crest behind the head
  const cc = art.crestC || art.head;
  if (art.crest === 1) { ctx.fillStyle = cc; ctx.beginPath(); ctx.moveTo(hx + hr * 0.1, hy - hr * 0.9); ctx.lineTo(hx - hr * 1.25, hy - hr * 1.55); ctx.lineTo(hx - hr * 0.9, hy - hr * 0.1); ctx.closePath(); ctx.fill(); }
  if (art.crest === 2) { ctx.fillStyle = cc; for (let i = 0; i < 5; i++) { const a = -2.5 + i * 0.3; ctx.beginPath(); ctx.moveTo(hx + Math.cos(a - 0.3) * hr * 0.8, hy + Math.sin(a - 0.3) * hr * 0.8); ctx.lineTo(hx + Math.cos(a) * hr * (1.55 + 0.2 * hash(i)), hy + Math.sin(a) * hr * (1.55 + 0.2 * hash(i))); ctx.lineTo(hx + Math.cos(a + 0.3) * hr * 0.8, hy + Math.sin(a + 0.3) * hr * 0.8); ctx.fill(); } }
  if (art.crest === 3) ell(hx - hr * 0.85, hy + hr * 0.15, hr * 0.8, hr * 0.5, cc, 0.5);

  // head
  ctx.fillStyle = art.head; head(); ctx.fill();
  inHead(() => {
    if ((m = has('facedisk'))) { ell(hx + hr * 0.12, hy + hr * 0.05, hr * 0.82, hr * 0.86, m[1]); ctx.strokeStyle = art.back; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(hx + hr * 0.12, hy + hr * 0.05, hr * 0.82, hr * 0.86, 0, 0, 7); ctx.stroke(); }
    if ((m = has('cap'))) ell(hx, hy - hr * 0.72, hr * 1.25, hr * 0.74, m[1]);
    if ((m = has('crownstripe'))) ell(hx, hy - hr * 0.9, hr * 1.1, hr * 0.32, m[1]);
    if ((m = has('forehead'))) ell(hx + hr * 0.62, hy - hr * 0.5, hr * 0.55, hr * 0.5, m[1]);
    if ((m = has('nape'))) ell(hx - hr * 0.78, hy - hr * 0.25, hr * 0.42, hr * 0.5, m[1]);
    if ((m = has('cheek'))) ell(hx - hr * 0.08, hy + hr * 0.28, hr * 0.62, hr * 0.42, m[1]);
    if ((m = has('mask'))) ell(hx + hr * 0.3, hy - hr * 0.06, hr * 0.95, hr * 0.27, m[1]);
    if ((m = has('eyeline'))) { ctx.strokeStyle = m[1]; ctx.lineWidth = hr * 0.2; ctx.beginPath(); ctx.moveTo(hx - hr * 0.95, hy - hr * 0.12); ctx.quadraticCurveTo(hx, hy - hr * 0.55, hx + hr * 0.8, hy - hr * 0.3); ctx.stroke(); }
    if ((m = has('bib'))) ell(hx + hr * 0.5, hy + hr * 0.82, hr * 0.62, hr * 0.5, m[1]);
    if ((m = has('malar'))) { ctx.strokeStyle = m[1]; ctx.lineWidth = hr * 0.22; ctx.beginPath(); ctx.moveTo(hx + hr * 0.8, hy + hr * 0.3); ctx.lineTo(hx + hr * 0.05, hy + hr * 0.5); ctx.stroke(); }
    if ((m = has('malar2'))) { ctx.strokeStyle = m[1]; ctx.lineWidth = hr * 0.17; for (const o of [0.42, -0.25]) { ctx.beginPath(); ctx.moveTo(hx + hr * o, hy - hr * 0.1); ctx.lineTo(hx + hr * (o - 0.06), hy + hr * 0.75); ctx.stroke(); } }
    if ((m = has('neckstripe'))) { ctx.strokeStyle = m[1]; ctx.lineWidth = hr * 0.2; ctx.beginPath(); ctx.moveTo(hx + hr * 0.7, hy + hr * 0.12); ctx.quadraticCurveTo(hx - hr * 0.3, hy + hr * 0.3, hx - hr * 0.7, hy + hr); ctx.stroke(); }
    if ((m = has('strap'))) { ctx.strokeStyle = m[1]; ctx.lineWidth = hr * 0.16; ctx.beginPath(); ctx.moveTo(hx + hr * 0.5, hy + hr * 0.9); ctx.quadraticCurveTo(hx + hr * 0.1, hy + hr * 0.5, hx + hr * 0.05, hy - hr * 0.1); ctx.moveTo(hx + hr * 0.1, hy + hr * 0.8); ctx.quadraticCurveTo(hx - hr * 0.3, hy + hr * 0.6, hx - hr * 0.7, hy + hr * 0.5); ctx.stroke(); }
    if ((m = has('plume'))) ell(hx - hr * 0.1, hy - hr * 0.55, hr * 1.1, hr * 0.25, m[1], 0.12);
    if ((m = has('collar'))) { ctx.fillStyle = m[1]; ctx.fillRect(hx - hr, hy + hr * 0.55, hr * 2, hr * 0.5); }
  });
  if ((m = has('plume'))) { ctx.strokeStyle = m[1]; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(hx - hr * 0.8, hy - hr * 0.5); ctx.quadraticCurveTo(hx - hr * 2.2, hy - hr * 0.2, hx - hr * 2.9, hy + hr * 0.9); ctx.stroke(); }

  // bill
  const owl = art.shape === 'owl';
  const bl = art.beakLen || 14, bx = hx + hr * 0.9, by = hy + hr * 0.12;
  ctx.fillStyle = art.beakC || '#333';
  ctx.beginPath();
  if (owl) { ctx.moveTo(hx + hr * 0.02, hy + hr * 0.12); ctx.lineTo(hx + hr * 0.24, hy + hr * 0.12); ctx.lineTo(hx + hr * 0.13, hy + hr * 0.5); }
  else switch (art.beak) {
    case 'cone': { const d = hr * 0.5 * (art.beakSlim || 1); ctx.moveTo(bx - 3, by - d); ctx.lineTo(bx + bl, by + 1); ctx.lineTo(bx - 3, by + d); break; }
    case 'thin': ctx.moveTo(bx - 2, by - hr * 0.2); ctx.lineTo(bx + bl, by + 1); ctx.lineTo(bx - 2, by + hr * 0.2); break;
    case 'needle': ctx.moveTo(bx - 2, by - 2.4); ctx.lineTo(bx + bl, by - 1); ctx.lineTo(bx - 2, by + 2.4); break;
    case 'dagger': ctx.moveTo(bx - 3, by - hr * 0.36); ctx.lineTo(bx + bl, by + 2); ctx.lineTo(bx - 3, by + hr * 0.36); break;
    case 'chisel': ctx.moveTo(bx - 3, by - hr * 0.3); ctx.lineTo(bx + bl, by - 1.5); ctx.lineTo(bx + bl, by + 2.5); ctx.lineTo(bx - 3, by + hr * 0.3); break;
    case 'curve': ctx.moveTo(bx - 2, by - hr * 0.2); ctx.quadraticCurveTo(bx + bl * 0.6, by - hr * 0.2, bx + bl, by + hr * 0.3); ctx.quadraticCurveTo(bx + bl * 0.5, by + hr * 0.12, bx - 2, by + hr * 0.2); break;
    case 'hook': ctx.moveTo(bx - 4, by - hr * 0.36); ctx.quadraticCurveTo(bx + bl, by - hr * 0.4, bx + bl * 0.9, by + hr * 0.55); ctx.quadraticCurveTo(bx + bl * 0.4, by + hr * 0.3, bx - 4, by + hr * 0.3); break;
    case 'duck': ctx.moveTo(bx - 3, by - hr * 0.26); ctx.lineTo(bx + bl * 0.8, by - hr * 0.1); ctx.quadraticCurveTo(bx + bl * 1.1, by + hr * 0.2, bx + bl * 0.8, by + hr * 0.36); ctx.lineTo(bx - 3, by + hr * 0.34); break;
  }
  ctx.closePath(); ctx.fill();

  // eye
  const er = Math.max(2.6, hr * (owl ? 0.2 : 0.16));
  const eyes = owl ? [[hx + hr * 0.46, hy - hr * 0.12], [hx - hr * 0.2, hy - hr * 0.12]] : [[hx + hr * 0.34, hy - hr * 0.14]];
  for (const [ex, ey] of eyes) {
    if (art.eyeRing) ell(ex, ey, er + 1.8, er + 1.8, art.eyeRing);
    ell(ex, ey, er, er, art.eyeC || '#141210');
    if (art.eyeC && art.eyeC !== '#17120e') ell(ex, ey, er * 0.48, er * 0.48, '#141210');
    ell(ex + er * 0.3, ey - er * 0.35, er * 0.3, er * 0.3, 'rgba(255,255,255,0.85)');
  }

  // perch in front of the bird
  if (art.perch === 'twig') {
    ctx.strokeStyle = perchC; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(ext.l - 30, groundY + 10); ctx.quadraticCurveTo(0, groundY - 2, ext.r + 30, groundY + 6); ctx.stroke();
    ctx.fillStyle = '#6f9a54'; ctx.beginPath(); ctx.ellipse(ext.r - 6, groundY - 8, 11, 5, -0.6, 0, 7); ctx.fill();
  } else if (art.perch === 'ground') {
    ctx.strokeStyle = '#8fa860'; ctx.lineWidth = 2.4;
    for (let i = 0; i < 14; i++) { const x = ext.l - 10 + (bw + 20) * hash(i * 11 + 2); ctx.beginPath(); ctx.moveTo(x, groundY + 6); ctx.lineTo(x + (hash(i) - 0.5) * 8, groundY - 6 - hash(i + 3) * 10); ctx.stroke(); }
  } else if (art.perch === 'water' || art.perch === 'float') {
    const wy = art.perch === 'float' ? ry * 0.55 : groundY - 14;
    ctx.fillStyle = 'rgba(90,150,175,0.55)'; ctx.fillRect(ext.l - 40, wy, bw + 80, bh);
    ctx.strokeStyle = 'rgba(220,240,245,0.8)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(ext.l - 10 + i * 40, wy + 7 + i * 6); ctx.lineTo(ext.l + 26 + i * 40, wy + 7 + i * 6); ctx.stroke(); }
  } else if (art.perch === 'wire') {
    ctx.strokeStyle = '#3b3b40'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(ext.l - 60, groundY + 1); ctx.lineTo(ext.r + 60, groundY + 1); ctx.stroke();
  }
  ctx.restore();
}

const cache = new Map();
// A painted portrait as a canvas, cached. dark = a silhouette for birds not yet seen.
export function portrait(def, w, h, dark = false) {
  const key = def.id + ':' + w + 'x' + h + (dark ? 'd' : '');
  let c = cache.get(key);
  if (c) return c;
  const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
  c = document.createElement('canvas');
  c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
  const ctx = c.getContext('2d');
  ctx.scale(dpr, dpr);
  drawBird(ctx, def.art, w, h);
  if (dark) { ctx.globalCompositeOperation = 'source-in'; ctx.fillStyle = 'rgba(160,170,200,0.28)'; ctx.fillRect(0, 0, w, h); }
  cache.set(key, c);
  return c;
}
export function portraitEl(def, w, h, dark) {
  const src = portrait(def, w, h, dark);
  const c = document.createElement('canvas');
  c.width = src.width; c.height = src.height;
  c.style.width = w + 'px'; c.style.height = h + 'px';
  c.getContext('2d').drawImage(src, 0, 0);
  c.className = 'portrait';
  return c;
}
