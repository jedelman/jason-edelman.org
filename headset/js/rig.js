// The headset itself, for any page that wants to be looked at in it: the remote, the voice, the glass, and getting in and out.
// The page gives act (what the hands do), keys, start(), tick(now, dt) and report(), and draws into its own canvas.
import { Remote } from './remote.js';
import { Talk } from './talk.js';

const $ = id => document.getElementById(id), ask = new URLSearchParams(location.search);
const note = (id, t, good) => { const e = $(id); e.textContent = t; e.dataset.good = good ? 'yes' : ''; };

export function rig({ act, keys, start, tick, report }) {
  const remote = new Remote(), talk = new Talk(), canvas = $('view'), stats = { frames: [], slow: 0, viewport: '', pads: [] };
  let frame = 0, last = 0, since = 0, count = 0, wake, wheel = 0, was = '';
  const r = { remote, talk, canvas, mode: null, scale: +ask.get('test') || 1, middle, say: report };

  // ── hands ──
  remote.addEventListener('button', ({ detail: { key, on } }) => r.mode ? act[key]?.(on) : note('pair-note', 'Connected, and I can feel the buttons.', true));
  remote.addEventListener('swipe', ({ detail: { dx, dy } }) => r.mode && act.swipe(dx, dy));
  remote.addEventListener('lift', () => r.mode && act.lift());
  canvas.addEventListener('pointerdown', e => { if (r.mode === 'headset' && e.pointerType !== 'mouse') return; e.preventDefault(); if (e.button === 0) act.click(true); else act.app(true); });
  addEventListener('pointerup', e => { if (r.mode === 'screen' || r.mode && e.pointerType === 'mouse') { act.lift(); (e.button === 0 ? act.click : act.app)(false); } });
  canvas.addEventListener('pointermove', e => { if (r.mode !== 'screen' || !(e.buttons & 1)) return; if (Math.hypot(e.movementX, e.movementY) > 3) act.slip(); act.swipe(e.movementX / innerWidth * 1.6, e.movementY / innerWidth * 1.6); });
  canvas.addEventListener('wheel', e => { e.preventDefault(); wheel += e.deltaY; if (Math.abs(wheel) >= 60) { act.step(Math.sign(wheel)); wheel = 0; } }, { passive: false });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  // the headset has two pads that rest on the glass: take their touches, note where they are, do nothing else with them
  for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) canvas.addEventListener(type, e => { if (r.mode !== 'headset') return; e.preventDefault(); if (type === 'touchstart') for (const t of e.changedTouches) { stats.pads.push([Math.round(t.clientX * devicePixelRatio), Math.round(t.clientY * devicePixelRatio)]); if (stats.pads.length > 6) stats.pads.shift(); } }, { passive: false });
  for (const [type, on] of [['keydown', true], ['keyup', false]]) addEventListener(type, e => { if (!r.mode || e.target.tagName === 'INPUT' || e.repeat && typeof keys[e.key] !== 'function') return; const k = keys[e.key]; if (typeof k === 'function') { if (on) { e.preventDefault(); k(); } } else if (k) { e.preventDefault(); act[k](on); } if (e.key === 'Escape' && on && r.mode === 'screen') stop(); });

  // ── the glass ──
  // if the browser keeps clear of the camera hole, the page's middle isn't the glass's middle
  function middle() { const wide = Math.max(screen.width, screen.height) * devicePixelRatio, miss = wide - innerWidth * devicePixelRatio; return miss > 2 && miss < 300 ? (screen.orientation?.type === 'landscape-secondary' ? 1 : -1) * miss / 2 : 0; }
  // frames a second, second by second; if the phone can't keep up, draw a little coarser
  function pace(now) { count++; if (!since) { since = now; count = 0; } if (now - since < 1000) return; const f = count * 1000 / (now - since); since = now; count = 0; stats.frames.push(f); if (f >= 50) stats.slow = 0; if (f < 50 && r.mode === 'headset' && stats.frames.length > 2 && ++stats.slow >= 2 && r.scale > .6) { r.scale *= .88; stats.slow = 0; } }
  function loop(now) { frame = requestAnimationFrame(loop); const dt = Math.max(.001, Math.min(.1, (now - last) / 1000)); last = now; tick(now, dt); pace(now); } // the first frame can be stamped before go() was

  // ── in and out ──
  async function go(m) {
    try { start(canvas); } catch (e) { $('trouble').textContent = e.message; $('trouble').hidden = false; return; }
    r.mode = m; document.body.dataset.mode = m; last = performance.now(); since = 0; stats.frames = []; stats.slow = 0;
    if (m === 'headset') {
      try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation.lock('landscape'); } catch { /* it still draws, just with the browser's bars */ }
      try { wake = await navigator.wakeLock.request('screen'); } catch { /* the remote may keep it awake */ }
    }
    cancelAnimationFrame(frame); frame = requestAnimationFrame(loop); if (m === 'screen') canvas.focus();
  }
  function stop() {
    if (!r.mode) return; stats.viewport = `${Math.round(innerWidth * devicePixelRatio)} x ${Math.round(innerHeight * devicePixelRatio)}`;
    was = r.mode; r.mode = null; cancelAnimationFrame(frame); delete document.body.dataset.mode; wake?.release(); wake = null; act.click(false); talk.end(); tell(); $('after').scrollIntoView();
  }
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && r.mode === 'headset') stop(); });
  talk.addEventListener('done', () => { if (!r.mode && was) setTimeout(tell); }); // words that landed after you came out

  function tell() {
    const f = stats.frames.slice(1).sort((a, b) => a - b), mid = f[f.length >> 1], g = canvas.getContext('webgl2'), dbg = g?.getExtension('WEBGL_debug_renderer_info');
    $('result').value = [...report(),
      `The rig, ${new Date().toLocaleString()} (${was})`,
      `Frames a second: ${mid ? `${mid.toFixed(0)} usual, ${f[0].toFixed(0)} worst` : 'too short to say'}, drawn at ${Math.round(r.scale * 100)}%`,
      `Remote: ${remote.packets ? `${remote.rate.toFixed(0)} readings a second, dropped ${remote.drops} times, used ${[...remote.seen].join(', ') || 'nothing'}` : 'not connected'}`,
      `Voice: ${talk.tries ? `heard ${talk.heard} of ${talk.tries}, first one took ${talk.wait ?? '?'} ms to start listening` : 'not tried'}`,
      `Glass: ${Math.max(screen.width, screen.height) * devicePixelRatio} wide, page ${stats.viewport}, ${screen.orientation?.type}`,
      `Touches: ${stats.pads.map(p => p.join(',')).join('  ') || 'none'}`,
      `Graphics: ${dbg ? g.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown'}`,
    ].join('\n'); $('copy').textContent = 'Copy this'; $('after').hidden = false;
  }

  // ── the front page ──
  $('pair').onclick = async () => {
    if (!navigator.bluetooth) return note('pair-note', 'This browser can’t reach Bluetooth. Chrome on Android can.');
    note('pair-note', 'Looking…'); try { await remote.connect(); } catch (e) { note('pair-note', e.name === 'NotFoundError' ? 'Nothing picked. Hold the bottom button until the light pulses, then try again.' : `It wouldn’t connect: ${e.message}`); }
  };
  remote.addEventListener('found', () => note('pair-note', 'Connected.', true));
  remote.addEventListener('lost', () => note('pair-note', 'It dropped out. Trying to get it back…'));
  $('hear').onclick = async () => { if (!talk.can) return note('hear-note', 'This browser can’t turn speech into words. Chrome can.'); try { await talk.allow(); note('hear-note', 'Allowed.', true); } catch { note('hear-note', 'The microphone is blocked for this page.'); } };
  $('go').onclick = () => go('headset'); $('peek').onclick = () => go('screen'); $('leave').onclick = stop;
  $('copy').onclick = async () => { try { await navigator.clipboard.writeText($('result').value); } catch { $('result').select(); document.execCommand('copy'); } $('copy').textContent = 'Copied'; };
  addEventListener('hashchange', () => location.reload());
  return r;
}

/** What came in the link after the #, which a browser never sends to a server; and the same thing the other way. */
export function unpack(hash) { try { const raw = atob(hash.replace(/^#/, '').replace(/-/g, '+').replace(/_/g, '/')); return JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, c => c.charCodeAt(0)))); } catch { return null; } }
export function pack(v) { let s = ''; for (const b of new TextEncoder().encode(JSON.stringify(v))) s += String.fromCharCode(b); return '#' + btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
