// The sling. It throws acorns (Jason: "The sling fires acorns: YES ABSOLUTELY"), one a throw, out of what she'd spend at a
// hearth. v1 had no sling and nothing that flew above a blade's reach, so what it does is the design's: things in the air,
// and things out of reach. A tap throws at what she's watching, or the nearest bird; held, the camera comes in over her
// shoulder and she aims. Once the second squirrel has taught her (body.flag('sling/charge')), a longer hold charges it:
// that throw knocks a helm off and drops a bird in the middle of its dive. On the ground it's worth less than her blade.
//
// Whose it is is the world's (tool/sling heldBy her). The throw is combat.js's shot, so what an acorn does to a beast is
// what any blow does. It takes breath, as a blow does. With no acorn, or no breath to swing one, nothing's said: the cord
// cracks with nothing in it, and she looks in her empty paw. Says: sling { charged } · snap { why: 'acorns' | 'breath' } ·
// acorn { pos }, where it fetched up (there's one who can't leave it lying: captains/chatterjack.js). With her blade tied (gentle.js) it's thrown at no beast.
const WIND = 0.3, FULL = 0.95, REST = 0.36, PEEK = 0.2, DRY = 0.78; // whirled; whirled full, once she knows how; after; held this long, the camera comes in; how long she looks at nothing
const QUICK = { dmg: 5, poise: 8, knock: 1.6, stun: 1.3, speed: 21, br: 12 };
const CHARGED = { dmg: 16, poise: 45, knock: 7, stun: 2, speed: 30, br: 22, heavy: true };
const FAR = 24, SLOW = 1.5;                                    // as far as an acorn is worth throwing; how fast she walks while she whirls it
const CREAM = 0xfff4dc, WHITE = 0xffffff;

export default function make(X) {
  const { THREE, scene, camera, G, P, C, lib, body, bus, input, Q } = X;
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), TAU = Math.PI * 2;
  const diff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), TRY = Q.has('dummies') || Q.has('arms'); // the practice ground arms her here too
  // Her blade tied down (Jason, 12-26), nor does she throw at anybeast: it comes down before its feet, and it looks round to see what that was. (Whatever else she throws at, she throws at.)
  const tied = () => !!X.sys.gentle?.tied, looks = { f: null, t: 0, p: new THREE.Vector3() };
  let mine = false, state = null, t = 0, face = 0, full = false, peek = 0, whirl = 0, wish = 0, target = null, led = false, pitch = 0;
  const from = V(), to = V(), dir = V(), eye = V(), look = V(), last = V(), vel = V(), hand = V(), q0 = new THREE.Quaternion();

  // the sling itself: a cord and a pouch with an acorn in it, turning over her head, and the blur it makes. Two calls, and only while it's up
  const part = (geo, c, ...at) => { const g = geo.toNonIndexed(), n = g.attributes.position.count, col = new THREE.Color(c), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([col.r, col.g, col.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.translate(...at); return g; };
  const join = (list) => { const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) { const n = list.reduce((s, q) => s + q.attributes[k].array.length, 0), a = new Float32Array(n); let i = 0; for (const q of list) { a.set(q.attributes[k].array, i); i += q.attributes[k].array.length; } g.setAttribute(k, new THREE.BufferAttribute(a, 3)); } return g; };
  const cord = new THREE.Mesh(join([part(new THREE.BoxGeometry(0.035, 0.035, 0.62), 0xd8c49a, 0, 0, 0.31), part(new THREE.SphereGeometry(0.11, 6, 4), 0x7a5230, 0, 0, 0.64), part(new THREE.SphereGeometry(0.09, 6, 4), 0xc08a3c, 0, 0.05, 0.66)]), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })), ACORN = new THREE.SphereGeometry(0.09, 6, 4).toNonIndexed().attributes.position.count, CORD = cord.geometry.attributes.position.count; // the acorn's the last of it, so it can be left out
  const blur = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.74, 18), new THREE.MeshBasicMaterial({ color: CREAM, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); blur.rotation.x = -Math.PI / 2;
  // where it will go: four small ticks round the beast she has found, or a dot where the acorn would land
  const tick = [], box = (w, h, x, y) => tick.push(part(new THREE.PlaneGeometry(w, h), WHITE, x, y, 0));
  for (const s of [-1, 1]) for (const u of [-1, 1]) { box(0.34, 0.1, s * 0.83, u); box(0.1, 0.34, s, u * 0.83); }
  const mat = new THREE.MeshBasicMaterial({ color: CREAM, depthTest: false, transparent: true, fog: false }), ticks = new THREE.Mesh(join(tick), mat), dot = new THREE.Mesh(new THREE.CircleGeometry(0.42, 6), mat);
  for (const m of [cord, blur, ticks, dot]) { m.visible = false; m.frustumCulled = false; scene.add(m); } ticks.renderOrder = dot.renderOrder = 20;

  const combat = () => X.sys.combat, taught = () => !!body.flag('sling/charge');
  const middle = (f, v) => v.set(f.pos.x, f.pos.y + f.tall * 0.5, f.pos.z), good = (f) => f?.alive && !f.calm && Math.hypot(f.pos.x - P.pos.x, f.pos.z - P.pos.z) < FAR;
  const diving = (f) => f?.mv?.m.t === 'dive' && f.mv.stage === 2;
  const big = (f) => f?.boss && (f.alt || 0) > 1.2; // a great bird on the wing: three thrown one after another bring it down, or two charged, and then it has set its wings for a while
  const el = () => 0.42 - C.pitch; // over her shoulder the camera looks up as well as down: that's where the birds are

  /** What an acorn thrown now would be for: what she's watching; or the beast nearest the middle of the picture; or, for a tap, the nearest, and a bird first. */
  function find() {
    if (good(X.lock)) return X.lock;
    if (led && good(target)) return target; // the one she began on, till she looks about for another
    const aim = !led; let best = null, bs = aim ? 0.24 : 1e9;
    const yaw = Math.atan2(-Math.sin(C.yaw), -Math.cos(C.yaw)), up = el();
    for (const f of combat().foes) {
      if (!good(f)) continue; const dx = f.pos.x - P.pos.x, dz = f.pos.z - P.pos.z, d = Math.hypot(dx, dz), a = Math.abs(diff(yaw, Math.atan2(dx, dz)));
      if (aim ? a > 0.5 : a > 1.3) continue;
      const s = aim ? Math.hypot(a, (Math.atan2(f.pos.y + f.tall * 0.5 - P.pos.y - 1.3, d) - up) * 0.8) : d * (1 + a) * ((f.alt || 0) > 1 ? 0.35 : 1);
      if (s < bs) { bs = s; best = f; }
    }
    return best && !X.solidBetween(from.set(P.pos.x, P.pos.y + 1.3, P.pos.z), middle(best, to)) ? best : null;
  }
  /** Where it goes: ahead of a beast that's moving, or out along the way she's looking. */
  function aimAt(speed) {
    from.set(P.pos.x + Math.sin(face) * 0.35, P.pos.y + 1.3, P.pos.z + Math.cos(face) * 0.35);
    if (target && tied()) { const f = target, a = Math.atan2(P.pos.x - f.pos.x, P.pos.z - f.pos.z), r = f.r + 0.55; to.set(f.pos.x + Math.sin(a) * r, f.ground, f.pos.z + Math.cos(a) * r); }
    else if (target) { middle(target, to); const T = Math.min(0.9, from.distanceTo(to) / speed); to.addScaledVector(vel, T); }
    else { const u = peek > 0.3 ? el() : 0.08; to.set(P.pos.x - Math.sin(C.yaw) * Math.cos(u) * FAR, P.pos.y + 1.3 + Math.sin(u) * FAR, P.pos.z - Math.cos(C.yaw) * Math.cos(u) * FAR); }
    return dir.subVectors(to, from).normalize();
  }
  function start() {
    const why = body.s.acorns < 1 && !TRY ? 'acorns' : body.s.breath <= 0 || combat().me?.spent ? 'breath' : null;
    state = why ? 'dry' : 'whirl'; cord.geometry.setDrawRange(0, why ? CORD - ACORN : Infinity); if (why) { t = 0; face = P.face; full = false; target = null; bus.emit('snap', { why }); return; }
    t = 0; full = false; face = P.face; whirl = 0; target = null; vel.set(0, 0, 0); led = true; if (!peek) pitch = C.pitch;
  }
  function stop() { if (!state) return; state = null; X.page.hand = undefined; /* page.js puts back what she had in it */ }
  function loose() {
    const c = combat(), K = full ? CHARGED : QUICK, f = target; aimAt(K.speed);
    if (!TRY) body.acorns(-1, 'sling');
    // A plain acorn stings a bird that's already falling on her, and doesn't stop it. A charged one does.
    if (tied()) c.fx.shot({ kind: 'acorn', side: 'air', pos: from, vel: dir.clone().multiplyScalar(K.speed), dmg: 0, life: 2, onEnd: (p) => { c.fx.burst(p, full ? 12 : 7, 0xb8a888, { speed: full ? 3.2 : 2.2, size: 0.08, up: 1.4, life: 0.4 }); X.sys.sound?.cue?.('thud', {}, p); bus.emit('acorn', { pos: p }); if (f?.alive && f.pos.distanceTo(p) < f.r + 3) { looks.f = f; looks.t = full ? 1.3 : 0.9; looks.p.copy(p); f.jolt = 1; } } });
    else c.fx.shot({ kind: 'acorn', side: 'page', by: 'sling', pos: from, vel: dir.clone().multiplyScalar(K.speed), dmg: K.dmg, heavy: K.heavy, knock: K.knock, stun: K.stun, life: 2, onEnd: (p) => bus.emit('acorn', { pos: p }), get poise() { return !full && diving(f) ? 0.01 : big(f) ? (f.firm > 0 ? 0.01 : full ? 50 : 26) : K.poise; } });
    body.s.breath = Math.max(-10, body.s.breath - K.br); if (c.me) { c.me.wait = Math.max(c.me.wait, 0.6); c.me.drawn = X.time; }
    if (full) { c.fx.flash(from, WHITE, { size: 0.8, t: 0.12 }); X.shake = Math.max(X.shake, 0.1); }
    bus.emit('sling', { charged: full }); state = 'thrown'; t = 0;
  }

  /** Over her shoulder, eased in and out over main.js's own camera. */
  function view(cam) {
    const k = peek * peek * (3 - 2 * peek), u = el(), s = Math.sin(C.yaw), c = Math.cos(C.yaw), a = Math.cos(u), rise = Math.sin(u);
    look.set(P.pos.x + c * 0.62, P.pos.y + 1.42, P.pos.z - s * 0.62); eye.set(look.x + s * a * 2.7, look.y - rise * 1.5 + 0.25, look.z + c * a * 2.7);
    const far = X.clearTo(look, eye), L = look.distanceTo(eye); if (far < L) eye.lerpVectors(look, eye, Math.max(0.15, (far - 0.3) / L));
    const g = lib.height(eye.x, eye.z); if (P.pos.y > g - 0.6 && eye.y < g + 0.35) eye.y = g + 0.35;
    q0.copy(cam.quaternion); hand.copy(cam.position); cam.position.copy(eye); cam.lookAt(eye.x - s * a, eye.y + rise, eye.z - c * a);
    if (k < 1) { cam.position.lerpVectors(hand, eye, k); q0.slerp(cam.quaternion, k); cam.quaternion.copy(q0); }
  }

  return {
    /** She has it, and could throw it now. */ get ready() { return mine && !state && body.s.breath > 0 && !combat()?.me?.spent; }, get aiming() { return state === 'whirl'; }, get charged() { return full; }, get target() { return target; },
    sync() { mine = TRY || G.holds('tool/sling'); },
    update(dt) {
      const c = combat(), can = mine && c && P.mode === 'walk' && body.alive && !c.busy;
      if (mine && input.hit.item) wish = 0.4; else wish -= dt; if (!state && can && wish > 0) { wish = 0; start(); } // pressed in the middle of a blow, it's what she does next
      if (state) {
        t += dt; if (!can) stop(); // a blow, a roll or her guard up, and the acorn stays in the pouch
        else {
          if (state === 'whirl') {
            if (t > PEEK && Math.abs(input.look[0]) + Math.abs(input.look[1]) > 0.004) led = false;
            const was = target; target = find();
            if (target) { if (target === was && dt > 0) { vel.lerp(look.subVectors(target.pos, last).divideScalar(dt), Math.min(1, dt * 10)); if (vel.length() > 14) vel.setLength(14); } else vel.set(0, 0, 0); last.copy(target.pos); }
            const go = target ? Math.atan2(target.pos.x - P.pos.x, target.pos.z - P.pos.z) : Math.atan2(-Math.sin(C.yaw), -Math.cos(C.yaw));
            face += diff(face, go) * (1 - Math.exp(-16 * dt)); whirl += dt * (9 + 13 * clamp(t / FULL));
            if (taught() && !full && t >= FULL && input.held.item) { full = true; c.fx.flash(hand.set(P.pos.x, P.pos.y + 1.95, P.pos.z), WHITE, { size: 0.7, t: 0.16 }); bus.emit('charged'); }
            if (t >= WIND && !input.held.item && Math.abs(diff(face, go)) < 0.5) loose();
          } else if (t >= (state === 'dry' ? DRY : REST)) stop();
          if (state === 'dry') face = P.face; if (state) { P.face = face; P.faceV = 0; const v = Math.hypot(P.vel.x, P.vel.z); if (v > SLOW && P.grounded && state !== 'dry') { P.vel.x *= SLOW / v; P.vel.z *= SLOW / v; } }
        }
      }
      if (looks.f) { const f = looks.f; looks.t -= dt; if (looks.t <= 0 || !f.alive || f.stun > 0) looks.f = null; else if (!f.mv) { f.face += diff(f.face, Math.atan2(looks.p.x - f.pos.x, looks.p.z - f.pos.z)) * Math.min(1, dt * 12); f.cd = Math.max(f.cd, looks.t); f.vel.x *= Math.exp(-8 * dt); f.vel.z *= Math.exp(-8 * dt); } }
      const inHand = state === 'whirl' && t > PEEK && input.held.item && !X.lock;
      const was = peek; peek = clamp(peek + (inHand ? dt * 5 : state === 'thrown' && peek > 0 ? 0 : -dt * 4)); if (was && !peek) C.pitch = pitch;
      if (peek > 0 && !X.view) X.view = view; else if (!peek && X.view === view) X.view = null;
      if (peek > 0) {
        C.lookT = 0; // she's looking: the camera doesn't come round behind her
        if (inHand && led && target) { // it finds the beast for her, until she turns it herself
          const k = Math.min(1, dt * 7), dx = target.pos.x - P.pos.x, dz = target.pos.z - P.pos.z;
          C.yaw += diff(C.yaw, Math.atan2(-dx, -dz)) * k; C.pitch += (0.42 - clamp(Math.atan2(target.pos.y + target.tall * 0.5 - P.pos.y - 1.4, Math.hypot(dx, dz)), -0.6, 0.8) - C.pitch) * k;
        } else if (!inHand) C.pitch += (pitch - C.pitch) * Math.min(1, dt * 9); // and as high behind her as it was
      }
    },
    still() { stop(); peek = 0; if (X.view === view) X.view = null; },
    draw() {
      const up = state === 'whirl', rig = X.page.rig, j = rig?.j;
      if (state && j) { // over whatever page.js has her doing: the arm up and turning, and then thrown forward
        for (const h of ['blade', 'billhook', 'pole', 'flask']) rig.show(h, false);
        if (state === 'dry') { // up, and over, and it cracks like a wet cloth; and then the other paw, open, with nothing in it
          const k = clamp(t / 0.08), c = clamp((t - 0.08) / 0.07), e = 1 - clamp((t - DRY + 0.14) / 0.14), h = clamp((t - 0.17) / 0.1) * e;
          j.armR.rotation.set((-2.7 * k + 2.2 * c) * e, 0, 0.15); j.foreR.rotation.x = -0.3 * e; j.armL.rotation.set(-1.05 * h, 0, 0.12 * h); j.foreL.rotation.x = -0.85 * h; j.handL?.rotation.set(0.5 * h, 0, 0); j.head.rotation.x += 0.5 * h; j.chest.rotation.x += 0.1 * h;
          cord.visible = t < DRY - 0.12; blur.visible = ticks.visible = dot.visible = false; if (!cord.visible) return;
          rig.root.updateMatrixWorld(true); j.handR.getWorldPosition(hand); cord.position.copy(hand); cord.rotation.set(c < 1 ? -1.2 + 1.9 * c : 1.12 - 0.3 * Math.exp(-9 * (t - 0.15)), P.face, 0); return;
        }
        const a = whirl, k = clamp(t / 0.09), e = up ? 1 : 1 - clamp((t - 0.16) / 0.2);
        j.armR.rotation.set(up ? -2.75 + Math.sin(a) * 0.16 : -2.75 + 1.75 * k * e, 0, up ? 0.12 + Math.cos(a) * 0.16 : 0.1); j.foreR.rotation.x = up ? -0.25 : -0.1; j.handR.rotation.set(0, 0, 0);
        j.armL.rotation.set(-1.25 * e, 0, 0.3); j.foreL.rotation.x = -0.35; j.chest.rotation.y += up ? -0.35 : 0.45 * k * e; j.chest.rotation.x += up ? -0.1 : 0.25 * k * e; j.head.rotation.y -= up ? -0.3 : 0.4 * k * e;
      }
      cord.visible = !!state && (up || t < 0.2); blur.visible = up && t > 0.12;
      if (cord.visible) {
        rig.root.updateMatrixWorld(true); j.handR.getWorldPosition(hand); cord.position.copy(hand);
        if (up) { cord.rotation.set(0.08, whirl, 0); blur.position.set(hand.x, hand.y + 0.02, hand.z); blur.material.opacity = (full ? 0.75 : 0.18 + 0.25 * clamp(t / FULL)) * (0.85 + 0.15 * Math.sin(whirl * 3)); blur.material.color.setHex(full ? WHITE : CREAM); blur.scale.setScalar(full ? 1.12 : 1); }
        else cord.rotation.set(0.5, P.face, 0);
      }
      const mark = up && t > 0.1, on = mark && !!target; ticks.visible = on; dot.visible = mark && !on && peek > 0.3;
      if (on) { middle(target, to); ticks.position.copy(to); ticks.quaternion.copy(camera.quaternion); ticks.scale.setScalar(Math.max(Math.min(1, target.tall * 0.6), camera.position.distanceTo(to) * 0.045) * (full ? 1 : 1.35 - 0.35 * clamp(t / WIND))); }
      else if (dot.visible) { aimAt(QUICK.speed); const d = Math.min(FAR, X.clearTo(from, to)); dot.position.copy(from).addScaledVector(dir, d - 0.2); dot.quaternion.copy(camera.quaternion); dot.scale.setScalar(camera.position.distanceTo(dot.position) * 0.03); }
      mat.color.setHex(full ? WHITE : CREAM);
    },
  };
}
