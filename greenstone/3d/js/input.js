// Keyboard and mouse, gamepad (standard mapping), and touch, for the five verbs: move, strike, heavy, guard, roll.
// Began as jedelman/shinjuku-megadungeon's src/input.js at 11b885a (MIT, Jason Edelman); the verbs, the pointer lock and
// the menus' keys are Greenstone's. The buttons are v1's: the 2D game's hint line is where they come from.
//
// What a step reads, after poll():
//   move [x, y] (right, forward) · look [x, y] (camera, radians) · run
//   hit.<name>   true on the step a button goes down: act strike heavy roll lock sip item map menu, and for menus
//                up down left right ok back
//   held.<name>  true while it is down: guard, item (aiming a sling)
const KEYS = {
  KeyE: 'act', Enter: 'act', KeyJ: 'strike', KeyK: 'heavy', KeyF: 'heavy', KeyL: 'guard', Space: 'roll', KeyR: 'sip',
  Tab: 'lock', KeyZ: 'lock', KeyX: 'item', KeyM: 'map', KeyI: 'menu', Escape: 'menu',
};
const NAV = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Enter: 'ok', KeyE: 'ok', Space: 'ok', KeyJ: 'ok', Escape: 'back', Backspace: 'back' };
const PAD = { 0: 'act', 1: 'roll', 2: 'sip', 3: 'item', 4: 'guard', 5: 'strike', 7: 'heavy', 6: 'item', 8: 'map', 9: 'menu', 11: 'lock' };
const PADNAV = { 0: 'ok', 1: 'back', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };

// Where a finger put down is a walk: the left third, where the ring is. The rest of the picture looks (a finger put down
// nearly half way over, to look round, walked a newcomer into the pond, 12-25).
const walks = () => Math.max(innerWidth / 3, 160);
// How far a thumb turns her: half the glass is half round, however wide the glass is (on a phone held upright it was a quarter,
// and turning about took three sweeps, 12-26); a fast flick goes up to two thirds further, a slow one no further, so she can still aim.
const FLICK = (v) => { const k = Math.min(1, Math.max(0, (v - 1.3) / 2.4)); return 1 + 0.7 * k * k * (3 - 2 * k); }; // (v is widths of the glass a second)

export class Input {
  constructor(el) {
    this.el = el;
    this.keys = new Set();
    this.move = [0, 0];      // x right, y forward, -1..1
    this.look = [0, 0];      // per-frame camera delta (radians-ish)
    this.run = false;
    this.hit = {}; this.held = {};
    this.any = false;        // any input this frame (title screen)
    this.mode = 'keys';
    this.playing = false;    // set by the game: a click may take the mouse, and is a strike
    this.locked = false;
    this._edge = {}; this._down = new Set(); this._pad = {}; this._rollT = 0;
    this._drag = null; this._stick = null; this._lookTouch = null; this._swept = [0, 0];
    this.turn = 1;           // hers to choose: how much quicker a thumb turns her than that

    addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Tab'].includes(e.key)) e.preventDefault();
      if (!this.keys.has(e.code)) {
        if (KEYS[e.code]) this.press(KEYS[e.code]);
        if (NAV[e.code]) this.press(NAV[e.code]);
        if (/^Digit[1-9]$/.test(e.code)) this._digit = Number(e.code.slice(5));   // a choice, by number
      }
      this.keys.add(e.code);
      this.any = true; this.mode = 'keys';
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this._down.clear(); });

    // The mouse: a click takes it (where the page allows that) and is a strike; the right button guards. Where it can't
    // be taken, a drag turns the camera and a click that doesn't move strikes.
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === el; });
    el.addEventListener('mousedown', (e) => {
      this.any = true;
      if (e.button === 2) { this._down.add('guard'); return; }
      if (e.button === 1) { e.preventDefault(); this.press('lock'); this._down.add('lock'); return; } // (held, it lets go of a lone captain)
      if (this.locked) { this.press('strike'); return; }
      this._drag = { x: e.clientX, y: e.clientY, far: 0 };
    });
    addEventListener('mouseup', (e) => {
      if (e.button === 2) { this._down.delete('guard'); return; } if (e.button === 1) { this._down.delete('lock'); return; }
      const d = this._drag; this._drag = null;
      if (!d || d.far > 5 || !this.playing) return;
      this.press('strike');
      try { const p = el.requestPointerLock?.(); p?.catch?.(() => {}); } catch { /* not allowed here: the drag still turns the camera */ }
    });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => {
      if (this.locked) { this.look[0] += e.movementX * 0.0032; this.look[1] += e.movementY * 0.0026; return; }
      const d = this._drag; if (!d) return;
      d.far += Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y);
      this.look[0] += (e.clientX - d.x) * 0.006; this.look[1] += (e.clientY - d.y) * 0.004;
      d.x = e.clientX; d.y = e.clientY;
    });

    const opt = { passive: false };
    el.addEventListener('touchstart', (e) => {
      e.preventDefault();
      this.any = true; this.mode = 'touch';
      for (const t of e.changedTouches) {
        if (t.clientX < walks() && !this._stick) this._stick = { id: t.identifier, x0: t.clientX, y0: t.clientY, x: t.clientX, y: t.clientY };
        else if (!this._lookTouch) this._lookTouch = { id: t.identifier, x: t.clientX, y: t.clientY };
      }
    }, opt);
    el.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (this._stick && t.identifier === this._stick.id) { this._stick.x = t.clientX; this._stick.y = t.clientY; }
        if (this._lookTouch && t.identifier === this._lookTouch.id) {
          this._swept[0] += t.clientX - this._lookTouch.x;
          this._swept[1] += t.clientY - this._lookTouch.y;
          this._lookTouch.x = t.clientX; this._lookTouch.y = t.clientY;
        }
      }
    }, opt);
    const end = (e) => {
      for (const t of e.changedTouches) {
        if (this._stick && t.identifier === this._stick.id) this._stick = null;
        if (this._lookTouch && t.identifier === this._lookTouch.id) this._lookTouch = null;
      }
    };
    el.addEventListener('touchend', end);
    el.addEventListener('touchcancel', end);
    // The buttons stand where a thumb comes down to turn her. One that comes down on a button and goes on across the glass turns her
    // too (it did nothing, and the sweep was for nothing, 12-26): the button's had its press, and one that's held is held still.
    const on = new Map();
    document.addEventListener('touchstart', (e) => { for (const t of e.changedTouches) if (t.target?.classList?.contains('tb')) on.set(t.identifier, { x: t.clientX, y: t.clientY, off: false }); }, { passive: true, capture: true });
    document.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        const o = on.get(t.identifier); if (!o || !this.playing) continue; if (!o.off && Math.hypot(t.clientX - o.x, t.clientY - o.y) < 16) continue;
        if (o.off) { this._swept[0] += t.clientX - o.x; this._swept[1] += t.clientY - o.y; } o.off = true; o.x = t.clientX; o.y = t.clientY;
      }
    }, { passive: true, capture: true });
    for (const name of ['touchend', 'touchcancel']) document.addEventListener(name, (e) => { for (const t of e.changedTouches) on.delete(t.identifier); }, { passive: true, capture: true });
  }

  /** A button goes down (once). Touch buttons and tests use it too. */
  press(name) { this._edge[name] = true; }
  /** A button held or let go, from a touch button or a test. */
  hold(name, on) { if (on) this._down.add(name); else this._down.delete(name); }
  pressAct() { this.press('act'); }
  /** Give the mouse back: a menu or a talk is open. */
  release() { if (document.pointerLockElement) try { document.exitPointerLock(); } catch { /* already free */ } }

  // call once per frame
  poll(dt = 1 / 60) {
    const n60 = Math.min(3, dt * 60);
    const k = this.keys;
    let mx = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    let my = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    if (k.has('KeyQ')) this.look[0] -= 0.035 * n60;
    if (k.has('KeyC')) this.look[0] += 0.035 * n60;
    const [sx, sy] = this._swept; if (sx || sy) { this.look[0] += ((sx * Math.PI * 2) / innerWidth) * FLICK(Math.abs(sx) / innerWidth / Math.max(dt, 1 / 240)) * this.turn; this.look[1] += sy * 0.005 * this.turn; this._swept = [0, 0]; }
    this.run = k.has('ShiftLeft') || k.has('ShiftRight');
    const held = {};
    for (const n of this._down) held[n] = true;
    for (const c of k) if (KEYS[c]) held[KEYS[c]] = true;

    if (this._stick) {
      const dx = this._stick.x - this._stick.x0, dy = this._stick.y - this._stick.y0;
      const r = Math.min(1, Math.hypot(dx, dy) / 60);
      const a = Math.atan2(dy, dx);
      mx = Math.cos(a) * r; my = -Math.sin(a) * r;
      this.run = r > 0.95;
    }

    for (const gp of navigator.getGamepads ? navigator.getGamepads() : []) {
      if (!gp || !gp.connected) continue;
      const dz = (v) => (Math.abs(v) < 0.18 ? 0 : (v - Math.sign(v) * 0.18) / 0.82);
      const lx = dz(gp.axes[0] || 0), ly = dz(gp.axes[1] || 0);
      const rx = dz(gp.axes[2] || 0), ry = dz(gp.axes[3] || 0);
      if (lx || ly || rx || ry || gp.buttons.some((b) => b.pressed)) { this.any = true; this.mode = 'pad'; }
      if (lx || ly) { mx = lx; my = -ly; }
      this.look[0] += rx * 0.05 * n60; this.look[1] += ry * 0.03 * n60;
      if (Math.hypot(lx, ly) > 0.97) this.run = true;
      gp.buttons.forEach((b, i) => {
        const was = this._pad[i];
        if (i === 1) { // tapped, it rolls; held, she runs
          if (b.pressed) { this._rollT += dt; if (this._rollT > 0.25) this.run = true; if (!was) this.press('back'); }
          else { if (was && this._rollT <= 0.25) this.press('roll'); this._rollT = 0; }
        } else {
          if (b.pressed && !was) { if (PAD[i]) this.press(PAD[i]); if (PADNAV[i]) this.press(PADNAV[i]); }
          if (b.pressed && PAD[i]) held[PAD[i]] = true;
        }
        this._pad[i] = b.pressed;
      });
      const up = ly < -0.6 ? 'up' : ly > 0.6 ? 'down' : lx < -0.6 ? 'left' : lx > 0.6 ? 'right' : '';
      if (up && up !== this._padDir) this.press(up);
      this._padDir = up;
    }

    const m = Math.hypot(mx, my);
    this.move = m > 1 ? [mx / m, my / m] : [mx, my];
    this.hit = this._edge; this._edge = {};
    this.held = held;
    this.act = !!this.hit.act;
    this.digit = this._digit || 0; this._digit = 0;
  }

  endFrame() {
    this.look[0] = 0; this.look[1] = 0;
    this.any = false;
  }
}
