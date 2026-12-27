// Which way the head is facing, from the phone's motion sensors. World: y up, -z straight ahead.
export const mul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const inv = q => [-q[0], -q[1], -q[2], q[3]];
export const turn = (x, y, z, r) => { const s = Math.sin(r / 2); return [x * s, y * s, z * s, Math.cos(r / 2)]; };
/** Turn a vector by a quaternion. */
export const spin = (q, v) => { const p = mul(mul(q, [...v, 0]), inv(q)); return [p[0], p[1], p[2]]; };
const FLAT = turn(1, 0, 0, -Math.PI / 2); // the sensors' z-up world to our y-up one

/** Alpha, beta and gamma in degrees, plus the screen's own turn, as one quaternion in our world. */
export function fromAngles(a, b, g, screen) {
  const r = Math.PI / 180, q = mul(mul(turn(0, 0, 1, a * r), turn(1, 0, 0, b * r)), turn(0, 1, 0, g * r));
  return mul(FLAT, mul(q, turn(0, 0, 1, -screen * r)));
}

export class Head {
  q = [0, 0, 0, 1]; yaw = 0; fix = 0; live = false; readings = 0; kind = 'none'; w = [0, 0, 0]; t = 0; #calm = 0; settled = false;

  start() {
    if (this.kind !== 'none') return;
    const angles = () => { this.kind = 'orientation events';
      addEventListener('deviceorientation', e => { if (e.alpha !== null) this.take(fromAngles(e.alpha, e.beta, e.gamma, screen.orientation?.angle || 0)); }); };
    if (!('RelativeOrientationSensor' in window)) return angles();
    try {
      const s = new RelativeOrientationSensor({ frequency: 60, referenceFrame: 'screen' }); this.kind = 'orientation sensor';
      s.addEventListener('reading', () => this.take(mul(FLAT, s.quaternion)));
      s.addEventListener('error', () => { s.stop(); if (!this.live) angles(); });
      s.start();
    } catch { angles(); }
  }

  take(raw) {
    const q = this.fix ? mul(raw, turn(0, 0, 1, this.fix * Math.PI / 2)) : raw, now = performance.now(), dt = (now - this.t) / 1000;
    if (this.live && dt > 0.002 && dt < 0.2) {
      // how fast the head is turning, in its own frame, smoothed a little
      let d = mul(inv(this.q), q); if (d[3] < 0) d = d.map(v => -v);
      for (let i = 0; i < 3; i++) this.w[i] += (2 * d[i] / dt - this.w[i]) * 0.5;
      this.watch(dt);
    }
    this.q = q; this.t = now; this.live = true; this.readings++;
  }

  // the first time the phone is upright and still for a second, that's "in front"
  watch(dt) {
    if (this.settled || !this.armed) return;
    const f = spin(this.q, [0, 0, -1]), still = Math.hypot(...this.w) < 0.35 && Math.abs(f[1]) < 0.55;
    this.#calm = still ? this.#calm + dt : 0;
    if (this.#calm < 1) return;
    // The phone is sideways in the headset, so up is up. If this browser thinks otherwise, it's a quarter turn out: take it back.
    const up = k => spin(mul(this.q, turn(0, 0, 1, k * Math.PI / 2)), [0, 1, 0])[1]; let best = 0; for (const k of [1, 2, 3]) if (up(k) > up(best) + .1) best = k;
    if (best) { this.fix = (this.fix + best) % 4; this.q = mul(this.q, turn(0, 0, 1, best * Math.PI / 2)); this.w = [0, 0, 0]; }
    this.settled = true; this.center();
  }

  center() { const f = spin(this.q, [0, 0, -1]); if (Math.hypot(f[0], f[2]) > 0.2) this.yaw = Math.atan2(f[0], -f[2]); }

  /** The pose a moment from now, when the picture will actually be on the glass. */
  now(ahead = 0.022) {
    const t = Math.min(0.05, (performance.now() - this.t) / 1000 + ahead), s = Math.hypot(...this.w);
    const q = this.live && s > 0.02 ? mul(this.q, turn(this.w[0] / s, this.w[1] / s, this.w[2] / s, s * t)) : this.q;
    return mul(turn(0, 1, 0, this.yaw), q);
  }
}
