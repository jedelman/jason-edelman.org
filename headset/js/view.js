// One pass over the screen. For every pixel: undo the lens, find the ray that eye would see there, and walk it outward
// from the nearest thing to the sky. Nothing is drawn twice, so the type stays as sharp as the phone allows.
import { RIDGES, SIGN, heights, twig, name } from './land.js';

// The 2017 Daydream View: metres between the lenses, metres from glass to lens, and how the lens spreads things toward the
// edge. Community numbers, not Google's own page, which is why there's a dial for the bend.
export const LENS = { gap: .0639, away: .0393, k: [.4331, -.0856, 1.4535] };
export const PPI = 428; // Pixel 8
export const IPD = .064; const RN = 4096;
/** Size the canvas to the glass. P: pixels to a tangent unit in the middle of the lens; gap between the lenses and mid (how far the glass's middle is off), in pixels. */
export function glass(c, { scale, mono, mid }) {
  const dpr = devicePixelRatio || 1, W = Math.round(innerWidth * dpr * scale), H = Math.round(innerHeight * dpr * scale), ppm = PPI / .0254 * scale; if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  return { W, H, P: mono ? Math.max(W / 2, H / 1.7) : ppm * LENS.away, gap: ppm * LENS.gap, mid: mono ? 0 : mid * scale };
}

const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const FS = N => `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray;
const float PI = 3.14159265, TAU = 6.2831853; const int N = ${N};
uniform vec2 uRes; uniform float uP, uGap, uMid, uMono, uT, uHold, uChart, uBow; uniform vec3 uK; uniform mat3 uR;
uniform sampler2D uRidge, uSign; uniform sampler2DArray uName, uTwig;
uniform vec4 uH[N]; uniform vec3 uS[N]; uniform vec3 uSignAt; uniform vec3 uTw[18];
out vec4 color;
vec3 col = vec3(0.); float A = 0.; float px; vec3 o, d;
void over(vec3 c, float a){ col += (1. - A) * a * c; A += (1. - A) * a; }
void add(vec3 c){ col += (1. - A) * c; }
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 away(float a){ return vec3(sin(a), 0., -cos(a)); }
float cov(float sd){ return clamp(.5 - sd, 0., 1.); } // sd in pixels, negative inside
float box(vec2 p, vec2 b){ vec2 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }

float reach(float D){ float a = dot(d.xz, d.xz), b = dot(o.xz, d.xz), c = dot(o.xz, o.xz) - D * D; return (-b + sqrt(max(b * b - a * c, 0.))) / max(a, 1e-6); }
void ridge(int i, float D, float base, vec3 top, vec3 low){
  vec3 p = o + reach(D) * d; float u = atan(p.x, -p.z) / TAU + .5, y = p.y / D, e = 1. / ${RN}.;
  float h = textureLod(uRidge, vec2(u, .5), 0.)[i], dh = (textureLod(uRidge, vec2(u + e, .5), 0.)[i] - textureLod(uRidge, vec2(u - e, .5), 0.)[i]) / (2. * e * TAU);
  over(mix(top, low, clamp((base - y) * 2.6, 0., 1.)), cov((y - h) / (px * sqrt(1. + dh * dh))));
}
void far(float D, float base, float amp, float ph, vec3 c, vec3 low){
  vec3 p = o + reach(D) * d; float a = atan(p.x, -p.z), y = p.y / D;
  float h = base + amp * (.5 * sin(2. * a + ph) + .28 * sin(5. * a + ph * 2.3) + .14 * sin(11. * a + ph * 3.1) + .05 * sin(27. * a + ph));
  over(mix(c, low, clamp((h - y) * 3., 0., 1.)), cov((y - h) / px));
}
// distance along the ray to a flat thing standing at angle a, D metres off, and where on it we land (in tangent units)
bool stand(float a, float D, out vec2 at){
  vec3 n = away(a), c = n * D; float k = dot(d, n); if (k < .2) return false;
  vec3 p = o + d * (dot(c - o, n) / k); at = vec2(dot(p - c, vec3(cos(a), 0., sin(a))), p.y) / D; return true;
}
void house(int i){
  vec4 H = uH[i]; vec3 S = uS[i]; vec2 at; if (!stand(H.x, H.y, at)) return;
  float w = H.w; vec2 q = (at - vec2(0., H.z)) / w; if (abs(q.x) > 3.2 || q.y < -3.2 || q.y > 4.2) return;
  float f = px / w;
  // its name, only as bright as you're near to facing it
  vec2 l = at - vec2(0., H.z - .046); vec2 lt = vec2(.40, .0625);
  if (abs(l.x) < lt.x * .5 && abs(l.y) < lt.y * .5) over(mix(vec3(.66,.72,.74), vec3(1.,.85,.62), S.x), textureLod(uName, vec3(l / lt + .5, float(i)), log2(512. / lt.x * px) - .4).r * (.62 + .38 * S.z));
  float sd = min(box(q - vec2(0., .25), vec2(.42, .25)), max(.47 - q.y, (.46 * abs(q.x) + .56 * (q.y - .93)) / .7247));
  sd = min(sd, box(q - vec2(.265, .76), vec2(.065, .20)));
  float win = box(vec2(abs(q.x) - .17, q.y - .25), vec2(.1));
  vec3 pane = mix(vec3(.10,.15,.17), vec3(1.,.78,.43), S.x); pane = mix(pane, vec3(.45,.40,.30), S.y * .55 * (1. - S.x));
  vec3 wall = mix(vec3(.040,.066,.080), vec3(.113,.078,.062), S.x);
  if (S.y > .01 && q.y > .85) for (int k = 0; k < 9; k++) {
    float t = fract(float(k) / 9. + uT * .055), r = .07 + .26 * t; vec2 c = vec2(.265 + sin(t * 5. + float(i) * 2.) * .16 * t + t * .5, .98 + t * 2.4);
    over(vec3(.66,.71,.77), S.y * .30 * (1. - t) * smoothstep(0., .08, t) * exp(-dot(q - c, q - c) / (r * r)));
  }
  over(mix(wall, pane, cov(win / f)), cov(sd / f));
  float r = length(q - vec2(0., .3)) / 2.9; add(vec3(1.,.62,.27) * S.x * .62 * pow(max(0., 1. - r), 3.));
}
vec3 sky(vec3 v){
  float e = v.y / max(length(v.xz), 1e-4), west = .5 + .5 * dot(normalize(v.xz + 1e-6), vec2(0., -1.)); west *= west;
  vec3 hz = mix(vec3(.30,.31,.45), vec3(.93,.62,.42), west), mid = mix(vec3(.17,.23,.38), vec3(.50,.41,.52), west), up = vec3(.13,.21,.37), top = vec3(.045,.085,.18);
  vec3 c = mix(hz, mid, smoothstep(0., .22, e)); c = mix(c, up, smoothstep(.14, .55, e)); c = mix(c, top, smoothstep(.45, 1.7, e));
  vec2 g = vec2(atan(v.x, -v.z), atan(e)) * 26., id = floor(g); id.x = mod(id.x + 82., 163.); float h = hash(id + 3.);
  if (h > .80 && e > .12) { vec2 j = vec2(hash(id + 11.), hash(id + 23.)) * .7 + .15, q = (fract(g) - j) / 26.; q.x *= cos(atan(e)); float s = max(px, .0010) * .85;
    c += vec3(1.,.97,.9) * (h - .80) * 4.2 * smoothstep(.12, .5, e) * exp(-dot(q, q) / (s * s)); }
  return c;
}
float edge(vec2 p, vec2 b, float w){ return cov((abs(box(p, b)) - w) / px); }

void main(){
  vec2 s = gl_FragCoord.xy - uRes * .5 - vec2(uMid, 0.); float eye = uMono > .5 ? 0. : (s.x < 0. ? -1. : 1.);
  vec2 q = (s - vec2(eye * uGap * .5, 0.)) / uP, t = q; float rr = dot(q, q), f = 1., g = 1.;
  if (uMono < .5) { vec3 k = uK * uBow; f = 1. + rr * (k.x + rr * (k.y + rr * k.z)); g = 1. + rr * (3. * k.x + rr * (5. * k.y + rr * 7. * k.z)); t = q * f; }
  px = sqrt(f * max(g, .2)) / uP; float R = length(t), lit = uMono > .5 ? 1. : 1. - smoothstep(1.26, 1.36, R);
  if (lit <= 0.) { color = vec4(0., 0., 0., 1.); return; }
  float shift = eye * ${(IPD / 2).toFixed(3)};
  // the ring that fills while you hold
  vec2 m = t + vec2(shift / 1.3, 0.); float mr = length(m);
  if (uHold > .001) { float a = fract(atan(m.x, m.y) / TAU + 1.); float ring = cov((abs(mr - .042) - .0045) / px); over(a < uHold ? vec3(1.,.78,.43) : vec3(.25,.28,.30), ring * .95); }
  if (uChart > .5) {
    vec2 c = t + vec2(shift, 0.); // one metre off, and it moves with your head, so the lines stay at the lens's edge
    float line = max(edge(c, vec2(.62, .46), .0016), max(edge(c, vec2(.86, .70), .0016), edge(c, vec2(1.06, .90), .0016)));
    line = max(line, .45 * max(cov((abs(c.x) - .0012) / px), cov((abs(c.y) - .0012) / px)) * step(.42, max(abs(c.x), abs(c.y))));
    vec2 z = vec2(${SIGN.w}., ${SIGN.h}.) / 662.; vec2 at = (c + vec2(0., .0)) / z + .5;
    if (all(greaterThan(at, vec2(0.))) && all(lessThan(at, vec2(1.)))) { vec4 T = textureLod(uSign, vec2(at.x, at.y), log2(${SIGN.w * SIGN.x}. / z.x * px) - .5); over(T.rgb / max(T.a, 1e-3), T.a); }
    over(vec3(.62,.74,.80), line); over(vec3(.027,.035,.047), 1.); color = vec4(col * lit, 1.); return;
  }
  o = uR * vec3(shift, 0., 0.); d = uR * normalize(vec3(t, -1.));
  vec2 at;
  if (uSignAt.z > .003 && stand(uSignAt.x, 1.3, at)) {
    vec2 z = vec2(${SIGN.w}., ${SIGN.h}.) / 662.; at = (at - vec2(0., uSignAt.y)) / z + vec2(.5, 0.);
    if (all(greaterThan(at, vec2(0.))) && all(lessThan(at, vec2(1.)))) { vec4 T = textureLod(uSign, at, log2(${SIGN.w * SIGN.x}. / z.x * px) - .5); over(T.rgb / max(T.a, 1e-3), T.a * uSignAt.z); }
  }
  for (int i = 0; i < 6; i++) { // limbs: where each leaves the trunk, which way it grows, which way it spreads
    vec3 p0 = uTw[i * 3], U = uTw[i * 3 + 1], V = uTw[i * 3 + 2], n = normalize(cross(U, V)); float k = dot(d, n), s = dot(p0 - o, n) / k; if (abs(k) < .06 || s < .1) continue;
    vec3 p = o + d * s - p0; vec2 u = vec2(dot(p, U) / dot(U, U), dot(p, V) / dot(V, V)); if (u.x < 0. || u.x > 1. || abs(u.y) > .5) continue;
    over(vec3(.022,.035,.042), textureLod(uTwig, vec3(u.x, u.y + .5, float(i % 3)), log2(1024. * px * s / (abs(k) * length(U))) - .3).r);
  }
  { // the trunk at your back
    vec2 c = vec2(0., 1.15), oc = o.xz - c; float a = dot(d.xz, d.xz), b = dot(oc, d.xz), h = b * b - a * (dot(oc, oc) - .085); 
    if (h > 0. && b < 0.) { float s = (-b - sqrt(h)) / a; vec3 p = o + d * s; float an = atan(p.x, p.z - c.y); float bark = .5 + .5 * sin(an * 34. + sin(p.y * 5. + an * 3.) * 1.6); over(mix(vec3(.028,.038,.042), vec3(.075,.078,.078), bark * .7), 1.); }
  }
  for (int i = 0; i < N; i++) if (uH[i].y < 6.) house(i);
  ridge(0, 6., ${RIDGES[0].y.toFixed(3)}, vec3(.065,.140,.165), vec3(.035,.075,.090));
  for (int i = 0; i < N; i++) if (uH[i].y > 6. && uH[i].y < 12.) house(i);
  ridge(1, 12., ${RIDGES[1].y.toFixed(3)}, vec3(.105,.225,.255), vec3(.060,.130,.155));
  for (int i = 0; i < N; i++) if (uH[i].y > 12.) house(i);
  ridge(2, 24., ${RIDGES[2].y.toFixed(3)}, vec3(.160,.260,.305), vec3(.100,.190,.225));
  far(60., -.045, .05, 3.3, vec3(.27,.33,.43), vec3(.20,.29,.35)); far(400., .03, .075, 2.1, vec3(.42,.39,.50), vec3(.33,.36,.46));
  if (A < .999) add(sky(d));
  color = vec4(col * lit + (hash(gl_FragCoord.xy * .013 + fract(uT)) - .5) / 255., 1.);
}`;

export class View {
  constructor(canvas, houses) {
    this.c = canvas; this.houses = houses;
    const g = this.g = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
    if (!g) throw new Error('This page needs WebGL2.');
    const make = (t, src) => { const s = g.createShader(t); g.shaderSource(s, src); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s)); return s; };
    const p = g.createProgram(); g.attachShader(p, make(g.VERTEX_SHADER, VS)); g.attachShader(p, make(g.FRAGMENT_SHADER, FS(houses.length))); g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p)); g.useProgram(p);
    this.u = new Proxy({}, { get: (m, k) => m[k] ??= g.getUniformLocation(p, k) });
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); const a = g.getAttribLocation(p, 'p'); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
    const wrap = (t, s) => { g.texParameteri(t, g.TEXTURE_WRAP_S, s); g.texParameteri(t, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); };
    const mips = t => { g.generateMipmap(t); g.texParameteri(t, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(t, g.TEXTURE_MAG_FILTER, g.LINEAR); };
    const stack = (unit, list) => { const T = g.TEXTURE_2D_ARRAY, { width: w, height: h } = list[0]; g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(T, g.createTexture()); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true);
      g.texStorage3D(T, 1 + Math.floor(Math.log2(Math.max(w, h))), g.R8, w, h, list.length); list.forEach((c, i) => { const d = c.getContext('2d').getImageData(0, 0, w, h).data, r = new Uint8Array(w * h); for (let k = 0; k < r.length; k++) r[(h - 1 - (k / w | 0)) * w + k % w] = d[k * 4 + 3];
        g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false); g.pixelStorei(g.UNPACK_ALIGNMENT, 1); g.texSubImage3D(T, 0, 0, 0, i, w, h, 1, g.RED, g.UNSIGNED_BYTE, r); }); mips(T); wrap(T, g.CLAMP_TO_EDGE); };
    g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA16F, RN, 1, 0, g.RGBA, g.FLOAT, heights(RN, houses)); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR); wrap(g.TEXTURE_2D, g.REPEAT);
    this.signTex = g.createTexture(); this.mips = mips; this.wrap = wrap;
    stack(2, houses.map(h => name(h.name))); stack(3, [twig(91), twig(17), twig(40)]);
    g.uniform1i(this.u.uRidge, 0); g.uniform1i(this.u.uSign, 1); g.uniform1i(this.u.uName, 2); g.uniform1i(this.u.uTwig, 3);
    g.uniform3fv(this.u.uTw, [
      [.05, 1.05, .95], [-.55, .25, -1.9], [1.5, .1, -.42],     // over your head, two of them
      [-.05, 1.35, .95], [.85, .30, -1.8], [1.6, .15, .78],
      [.22, .25, 1.12], [1.65, .45, -1.25], [-.37, 1.35, 0],    // out to the right, and to the left
      [-.22, -.35, 1.12], [-1.65, -.15, -1.3], [-.11, 1.25, 0],
      [0, -1.05, .95], [.25, -.12, -2.1], [1.3, 0, .155],       // the one you're sitting on
      [-.2, .75, 1.1], [-1.75, .75, -1.0], [.55, 1.28, 0],
    ].flat());
    g.uniform3fv(this.u.uK, LENS.k); g.uniform4fv(this.u.uH, houses.flatMap(h => [h.az, h.d, h.y, h.w]));
  }

  setSign(canvas) {
    const g = this.g; g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, this.signTex); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, canvas); this.mips(g.TEXTURE_2D); this.wrap(g.TEXTURE_2D, g.CLAMP_TO_EDGE); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  }

  /** s: { yaw, pitch, mono, t, hold, chart, bow, sign: [angle, height, how solid], scale, mid } */
  draw(s) {
    const g = this.g, u = this.u, { W, H, P, gap, mid } = glass(this.c, s); g.viewport(0, 0, W, H);
    g.uniform2f(u.uRes, W, H); g.uniform1f(u.uP, P); g.uniform1f(u.uGap, gap); g.uniform1f(u.uMid, mid);
    g.uniform1f(u.uMono, s.mono ? 1 : 0); g.uniform1f(u.uT, s.t % 1000); g.uniform1f(u.uHold, s.hold); g.uniform1f(u.uChart, s.chart ? 1 : 0); g.uniform1f(u.uBow, s.bow);
    const y = Math.sin(s.yaw), Y = Math.cos(s.yaw), p = Math.sin(s.pitch), q = Math.cos(s.pitch); // columns: where right, up and back point
    g.uniformMatrix3fv(u.uR, false, [Y, 0, y, -y * p, q, Y * p, -y * q, -p, Y * q]);
    g.uniform3fv(u.uS, this.houses.flatMap(h => [h.lit, h.smoke, h.faced])); g.uniform3fv(u.uSignAt, s.sign);
    g.drawArrays(g.TRIANGLES, 0, 3);
  }
}
