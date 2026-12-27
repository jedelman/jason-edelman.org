// The front page of Upcycle the Suburbs as streets at night: one street per idea, a lamp wherever the page says it again.
// The light is worked out for real, by radiance cascades (cascades.js). Where the lamps hang comes from the page's own words
// (the data-lamps attributes: words from the start of the page, and what it says there). Nothing here measures memory.
import { createCascades } from './cascades.js';

const figure = document.querySelector('.lamps'), canvas = figure.querySelector('canvas'), say = figure.querySelector('.say');
const WORDS = +figure.dataset.words, streets = [...figure.querySelectorAll('li')].map(li => ({
  li, road: li.querySelector('.road'), gap: li.querySelector('.gap'), name: li.querySelector('.name').textContent,
  lamps: JSON.parse(li.dataset.lamps).map(([at, words]) => ({ at, words })) }));
const count = n => n.toLocaleString('en-US'), first = say.textContent;

const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true });
const VERT = `#version 300 es
void main(){ gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1., 0, 1); }`;
const LOOK = `#version 300 es
precision highp float; uniform sampler2D light, scene; uniform vec2 size, uvScale; out vec4 o;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main(){
  vec2 uv = gl_FragCoord.xy / size; ivec2 at = ivec2(uv * vec2(textureSize(scene, 0))); vec4 s = texelFetch(scene, at, 0);
  if (s.a > .5 && s.r == 0.) { o = vec4(0); return; }                                    // the strips between streets hold the labels
  vec4 m = texture(light, uv * uvScale); vec3 L = s.a > .5 || m.a < .05 ? vec3(.5, .3, .12) : m.rgb / m.a;                 // a lamp is a wall to its own light
  vec3 x = L * (.86 + .28 * hash(floor(gl_FragCoord.xy / 2.))) * 1.7 + vec3(.0012, .0022, .0034);
  x = clamp(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), 0., 1.);
  o = vec4(pow(x, vec3(1. / 2.2)) + (hash(gl_FragCoord.xy) - .5) / 200., 1);
}`;

let rc, scene, look, none, w = 0, h = 0, still = 0;
function build() {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, LOOK]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  look = p; none = gl.createVertexArray(); w = 0;
}

function draw() {
  const box = canvas.getBoundingClientRect(), W = Math.round(box.width), H = Math.round(box.height); if (!W || !H) return;
  if (W !== w || H !== h) {
    w = W; h = H; const dpr = Math.min(devicePixelRatio || 1, 2); canvas.width = W * dpr; canvas.height = H * dpr;
    rc?.dispose(); if (scene) gl.deleteTexture(scene); rc = createCascades(gl, { width: w, height: h }); scene = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, scene); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
  }
  const px = new Float32Array(w * h * 4); for (let i = 3; i < px.length; i += 4) px[i] = 1;   // all wall, then dig out the streets
  for (const s of streets) {
    const r = s.road.getBoundingClientRect(), x0 = Math.round(r.left - box.left), x1 = Math.round(r.right - box.left), y0 = Math.round(r.top - box.top), y1 = Math.round(r.bottom - box.top);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) px[((h - 1 - y) * w + x) * 4 + 3] = 0;
    for (const l of s.lamps) {
      const cx = x0 + 5 + l.at / WORDS * (x1 - x0 - 10), cy = (y0 + y1) / 2 - .5, c = l.mine ? [.42, 1.1, .66] : [1.45, .74, .26];
      for (let y = Math.floor(cy - 3); y <= cy + 3; y++) for (let x = Math.floor(cx - 3); x <= cx + 3; x++)
        if (Math.hypot(x + .5 - cx, y + .5 - cy) < 2.4 && x >= x0 && x < x1) px.set([...c, 1], ((h - 1 - y) * w + x) * 4);
    }
  }
  gl.bindTexture(gl.TEXTURE_2D, scene); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.FLOAT, px); still = 5; frame();
}

function frame() {                                                   // a few passes, so light can bounce off the walls, then stop
  const lit = rc.light(scene, { bounce: .25 });
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(look); gl.bindVertexArray(none);
  const at = k => gl.getUniformLocation(look, k);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, lit); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, scene); gl.activeTexture(gl.TEXTURE0);
  gl.uniform1i(at('light'), 0); gl.uniform1i(at('scene'), 1); gl.uniform2f(at('size'), canvas.width, canvas.height); gl.uniform2f(at('uvScale'), ...rc.uvScale);
  gl.drawArrays(gl.TRIANGLES, 0, 3); if (--still > 0) requestAnimationFrame(frame);
}

const darkest = s => { let best = { long: 0 }; for (let i = 1; i < s.lamps.length; i++) { const long = s.lamps[i].at - s.lamps[i - 1].at; if (long > best.long) best = { long, middle: Math.round(s.lamps[i - 1].at + long / 2), s }; } return best; };
function hang(s, at) {
  s.lamps.push({ at, mine: true }); s.lamps.sort((a, b) => a.at - b.at); tell();
  say.textContent = `You said “${s.name}” again at word ${count(at)}. The longest dark stretch on that street is now ${count(darkest(s).long)} words.`;
}
function tell() { for (const s of streets) { s.gap.textContent = `${count(darkest(s).long)} words`; dots(s); } draw(); }
function dots(s) {
  s.road.replaceChildren(...s.lamps.map(l => { const d = document.createElement('i'); d.style.left = `calc(5px + (100% - 10px) * ${l.at / WORDS})`; if (l.mine) d.className = 'mine'; return d; }));
}
const spot = (s, e) => { const r = s.road.getBoundingClientRect(), at = Math.round((e.clientX - r.left - 5) / (r.width - 10) * WORDS); return [Math.min(WORDS, Math.max(0, at)), r.width / WORDS]; };
const near = (s, at, scale) => s.lamps.reduce((a, b) => Math.abs(b.at - at) < Math.abs(a.at - at) ? b : a, { at: -1e9 });

try {
  if (!gl) throw new Error('no WebGL2');
  build(); createCascades(gl, { width: 64, height: 64 }).dispose(); figure.classList.add('live'); tell();
  for (const s of streets) {
    s.road.addEventListener('pointermove', e => { const [at, k] = spot(s, e), l = near(s, at); if (l.words && Math.abs(l.at - at) * k < 12) say.textContent = `Word ${count(l.at)}: “${l.words}”`; });
    s.road.addEventListener('click', e => { const [at, k] = spot(s, e), l = near(s, at);
      if (Math.abs(l.at - at) * k < 9) { if (l.mine) { s.lamps.splice(s.lamps.indexOf(l), 1); say.textContent = 'Taken down.'; tell(); } else say.textContent = `Word ${count(l.at)}: “${l.words}”`; } else hang(s, at); });
  }
  const [light, clear] = figure.querySelectorAll('button');
  light.onclick = () => { const d = streets.map(darkest).reduce((a, b) => b.long > a.long ? b : a); hang(d.s, d.middle); };
  clear.onclick = () => { for (const s of streets) s.lamps = s.lamps.filter(l => !l.mine); say.textContent = first; tell(); };
  let wait; new ResizeObserver(() => { clearTimeout(wait); wait = setTimeout(draw, 80); }).observe(canvas);
  canvas.addEventListener('webglcontextlost', e => e.preventDefault()); canvas.addEventListener('webglcontextrestored', () => { rc = scene = null; build(); draw(); });
} catch (e) { figure.classList.remove('live'); console.warn('The lamps need WebGL2 with float textures; showing the picture instead.', e.message); }
