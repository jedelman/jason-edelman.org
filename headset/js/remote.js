// The Daydream View's remote, read over Web Bluetooth. Packet layout first worked out by mrdoob (daydream-controller.js)
// and written up at hardfault.life/p/daydream-controller. Twenty bytes; the pad and the buttons are in the last three.
const SERVICE = 0xfe55, STATE = '00000001-1000-1000-8000-00805f9b34fb';

/** The pad and buttons from one 20-byte packet. x and y are 0 to 1; both raw values are 0 when nothing touches the pad. */
export function decode(d) {
  const b = i => d.getUint8(i), k = b(18);
  const rx = (b(16) & 31) << 3 | b(17) >> 5;
  const ry = (b(17) & 31) << 3 | b(18) >> 5;
  return {
    click: !!(k & 1), home: !!(k & 2), app: !!(k & 4),
    down: !!(k & 8), up: !!(k & 16),
    touch: rx > 0 || ry > 0, x: rx / 255, y: ry / 255,
  };
}

export class Remote extends EventTarget {
  state = null; packets = 0; first = 0; last = 0; drops = 0; seen = new Set(); on = false;

  async connect() {
    const device = await navigator.bluetooth.requestDevice({
      filters: [{ name: 'Daydream controller' }, { services: [SERVICE] }], optionalServices: [SERVICE],
    });
    this.device = device;
    device.addEventListener('gattserverdisconnected', () => { this.on = false; this.drops++; this.release(); this.say('lost'); this.again(); });
    await this.listen();
  }

  async listen() {
    const server = await this.device.gatt.connect();
    const service = await server.getPrimaryService(SERVICE);
    const c = await service.getCharacteristic(STATE);
    c.addEventListener('characteristicvaluechanged', e => this.take(decode(e.target.value)));
    await c.startNotifications();
    this.on = true; this.say('found');
  }

  async again() {
    for (let i = 0; i < 6 && !this.on; i++) {
      await new Promise(r => setTimeout(r, 1000 * (i + 1)));
      try { await this.listen(); } catch { /* asleep or out of reach: try again */ }
    }
  }

  // a remote that drops out mid-press must not leave the button held down
  release() { if (this.state) this.take({ ...this.state, click: false, home: false, app: false, down: false, up: false, touch: false }, true); }

  take(s, quiet) {
    const was = this.state || {}; this.state = s;
    if (!quiet) { this.packets++; this.last = performance.now(); this.first ||= this.last; }
    for (const k of ['click', 'home', 'app', 'down', 'up']) if (s[k] !== !!was[k]) { this.seen.add(k); this.say('button', { key: k, on: s[k] }); }
    if (s.touch && was.touch) { const dx = s.x - was.x, dy = s.y - was.y; if (dx || dy) this.say('swipe', { dx, dy }); }
    if (s.touch) this.seen.add('pad'); else if (was.touch) this.say('lift');
  }

  say(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }
  get rate() { return this.packets > 1 ? 1000 * (this.packets - 1) / (this.last - this.first) : 0; }
}
