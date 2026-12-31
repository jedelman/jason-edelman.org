// Draws the set. First the place itself, once for each eye, into a picture; then that picture bent for the lens, with the
// words laid over it at the phone's full sharpness. The creek is a real mirror: the place is drawn upside down under it.
import { LENS, glass, IPD } from '../../js/view.js';
import { SIGN } from '../../js/land.js';
import { bend, half, edge, height } from './land.js';
import { SHAPES } from './kit.js';
import { mesh, light as lamp, rgb } from './thing.js';

export const GROW = 1.7, WIDE = 1.32; // seconds to come up; how far the lens lets you see, in tangent units
const n3 = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
// sun: where it stands. warm: its light. shade: light from everywhere else. Then the sky from the sun's side round, and up.
export const LIGHTS = {
  dawn:  { sun: n3([-.55, .13, -1]), warm: [1.02, .74, .50], shade: [.60, .63, .72], hz: [.70, .72, .80], hzs: [1, .80, .60], mid: [.66, .66, .77], top: [.27, .41, .62], stars: .06, glow: 0 },
  day:   { sun: n3([.5, 1.1, -.55]), warm: [.92, .87, .74], shade: [.60, .67, .74], hz: [.76, .85, .92], hzs: [.86, .90, .92], mid: [.44, .66, .88], top: [.17, .39, .73], stars: 0, glow: 0 },
  dusk:  { sun: n3([.30, .075, -1]), warm: [1.0, .56, .30], shade: [.40, .42, .55], hz: [.37, .38, .52], hzs: [1, .66, .40], mid: [.46, .38, .52], top: [.07, .12, .26], stars: .5, glow: .7 },
  night: { sun: n3([-.34, .42, -1]), warm: [.34, .41, .56], shade: [.17, .21, .31], hz: [.065, .10, .17], hzs: [.14, .19, .29], mid: [.035, .06, .13], top: [.012, .022, .06], stars: 1, glow: 1 },
};

const BLOCK = `layout(std140) uniform U { mat4 vp; vec4 eye; vec4 air; vec4 sun; vec4 warm; vec4 shade; vec4 hz; vec4 hzs; vec4 mid; vec4 top; vec4 mark; };`; // eye.w seconds; air: water, mist, wind, rain; sun.w stars; warm.w glow
const COMMON = `#version 300 es
precision highp float; precision highp int; ${BLOCK}
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
vec3 rim(vec3 v){ float s = .5 + .5 * dot(normalize(v.xz + 1e-5), normalize(sun.xz)); return mix(hz.rgb, hzs.rgb, s * s * s); }
vec3 sky(vec3 v){
  float e = v.y / max(length(v.xz), 1e-4), az = atan(v.x, -v.z), s = max(dot(v, sun.xyz), 0.); vec3 c = mix(rim(v), mid.rgb, smoothstep(0., .34, e)); c = mix(c, top.rgb, smoothstep(.22, 1.5, e));
  c += warm.rgb * (.16 * pow(s, 9.) + .55 * pow(s, 260.) + 1.2 * smoothstep(.99972, .99986, s));
  if (sun.w > .02) { vec2 g = vec2(az, atan(e)) * 26., id = floor(g); id.x = mod(id.x + 82., 163.); float h = hash(id + 3.); if (h > .72) { vec2 j = vec2(hash(id + 11.), hash(id + 23.)) * .7 + .15, q = (fract(g) - j) / 26.; q.x *= cos(atan(e)); c += vec3(1., .97, .9) * sun.w * (h - .72) * 3.4 * smoothstep(.10, .5, e) * exp(-dot(q, q) / 2.6e-6); } }
  for (int i = 0; i < 2; i++) { float k = float(i), y = .115 - .045 * k + (.05 - .015 * k) * (.5 * sin(2. * az + 2.1 + k) + .28 * sin(5. * az + 4.8 + k * 3.) + .14 * sin(11. * az + 6.5) + .04 * sin(29. * az + k)); c = mix(mix(rim(v), shade.rgb * vec3(.34, .42, .44), .28 + .22 * k), c, smoothstep(y - .002, y + .002, e)); }
  return c;
}
vec3 far(vec3 c, vec3 p){ vec3 r = p - eye.xyz; float L = length(r), low = exp(-max(p.y + .2, 0.) * .5); return mix(c, rim(r), 1. - exp(-L * (.0045 + .02 * air.w + air.y * (.004 + .050 * low)))); }
vec3 ring(vec3 c, vec3 p){ if (mark.w < .01) return c; float d = length(p.xz - mark.xz), w = .025 + length(p - eye.xyz) * .0022; return c + vec3(1., .74, .40) * mark.w * (.75 * smoothstep(w, w * .4, abs(d - .55)) + .22 * smoothstep(.55, 0., d)); }`;

const SKY = [`${COMMON}
in vec2 p; out vec3 v; uniform mat3 uRay; void main(){ v = uRay * vec3(p, -1.); gl_Position = vec4(p, 1., 1.); }`, `${COMMON}
in vec3 v; out vec4 o; void main(){ vec3 d = normalize(v); d.y = abs(d.y); o = vec4(sky(d) + (hash(gl_FragCoord.xy * .017) - .5) / 200., 1.); }`]; // below the horizon only the creek shows it, so it's the sky upside down

const GROUND = [`${COMMON}
in vec4 p; in vec3 n; uniform float uFlip; out vec3 P, N, W; out float E; void main(){ W = P = p.xyz; E = p.w; N = n; if (uFlip > .5) W.y = 2. * air.x - W.y; gl_Position = vp * vec4(W, 1.); }`, `${COMMON}
in vec3 P, N, W; in float E; uniform float uFlip; out vec4 o; void main(){
  if (P.y < air.x) discard; float a = noise(P.xz * .55), b = noise(P.xz * 4.3), c = noise(P.xz * 17.), up = P.y - air.x;
  vec3 g = mix(vec3(.25, .30, .13), vec3(.42, .41, .19), a) * (.62 + .36 * b + .22 * c), mud = vec3(.27, .21, .15) * (.7 + .4 * b); g = mix(g, vec3(.13, .20, .12) * (.75 + .5 * b), smoothstep(12., 26., E));
  g = mix(mud, g, smoothstep(.12, .42, up + (b - .5) * .2)); g *= mix(.55, 1., smoothstep(0., .10, up));
  vec3 L = shade.rgb * (.62 + .38 * N.y) + warm.rgb * max(dot(normalize(N + (vec3(b, .5, c) - .5) * .35), sun.xyz) * .85 + .10, 0.); o = vec4(ring(far(g * L * 1.25, W), W), 1.); }`];

const WATER = [`${COMMON}
in vec2 p; out vec3 P; void main(){ P = vec3(p.x, air.x, p.y); gl_Position = vp * vec4(P, 1.); }`, `${COMMON}
in vec3 P; out vec4 o;
float h(vec2 q){ float t = eye.w; return noise(q * vec2(1.7, .9) + vec2(t * .10, t * .42)) + .5 * noise(q * vec2(4.6, 3.1) + vec2(-t * .3, t * .75)) + (.25 + air.z * .3) * noise(q * 9. + vec2(t * .9, -t * .5)) + air.w * .8 * noise(q * 26. + floor(t * 14.) * 7.3); }
void main(){ vec3 r = P - eye.xyz; float L = length(r), k = (.05 + .035 * air.z + .05 * air.w) / (1. + L * .06), e = .05 + L * .004; vec2 q = P.xz; float a = h(q); vec3 v = r / L, n = normalize(vec3((a - h(q + vec2(e, 0.))) * k / e * .35, 1., (a - h(q + vec2(0., e))) * k / e * .35)), R = reflect(v, n); R.y = abs(R.y);
  float F = mix(.34, .96, pow(1. - max(dot(-v, n), 0.), 2.4)); vec3 deep = vec3(.10, .15, .14) * (shade.rgb * 1.2 + warm.rgb * .25);
  float body = 1. - F, own = .40 * F; vec3 c = deep * body + sky(R) * own + warm.rgb * .8 * pow(max(dot(R, sun.xyz), 0.), 420.); float A = body + own; vec3 f = far(vec3(0.), P), g = far(vec3(1.), P); vec3 fog = f; float clear = clamp(g.r - f.r, 0., 1.);
  o = vec4(ring(c * clear + fog, P), mix(1., A, clear)); }`];

// Everything that stands, one program: p is the shape, a and b and s are the one that's standing there.
const THING = [`${COMMON}
in vec4 p; in vec3 n; in vec4 a, b; in vec2 s; uniform float uFlip, uGive, uKind; out vec3 P, N; out vec4 K; out float Y;
void main(){
  float seed = b.y, up = clamp((eye.w - b.z) / ${GROW}, 0., 1.), out_ = clamp((eye.w - b.w) / 1.1, 0., 1.), g = up * up * (3. - 2. * up) * (1. + .22 * sin(up * 3.1416) * up) * (1. - out_ * out_), was = clamp((eye.w - s.y) / ${GROW}, 0., 1.);
  float size = mix(s.x, a.w, was * was * (3. - 2. * was)) * g; vec3 at = a.xyz, q = p.xyz; float turn = b.x, t = eye.w; K = vec4(p.w, seed, p.y, 0.);
  if (uKind == 1. && p.w > .5 && seed < .62) q *= 0.; // most lily pads have no flower
  if (uKind == 2.) { float f = t * (9. + seed * 4.) + seed * 40., r = 5. + seed * 7., w = t * (.22 + seed * .10) + seed * 6.283; q.y += (sin(f) * .75 + .15) * abs(q.x) * (abs(q.x) > .2 ? 1. : .6); at += vec3(cos(w) * r, 8. + seed * 6. + sin(t * .5 + seed * 9.) * .8, sin(w) * r); turn = -w; }
  if (uKind == 1.) at.y = air.x;
  float C = cos(turn), S = sin(turn); q *= size; vec3 m = vec3(q.x * C + q.z * S, q.y, -q.x * S + q.z * C); N = vec3(n.x * C + n.z * S, n.y, -n.x * S + n.z * C);
  float gust = .35 + .65 * noise(at.xz * .10 - vec2(t * .55, t * .2)), lean = uGive * air.z * max(p.y, 0.) * max(p.y, 0.) * size; m.x += lean * (gust * .55 + .16 * sin(t * (2.1 + seed) + seed * 40. + p.y * 1.5)); m.z += lean * .13 * sin(t * (1.6 + seed) + seed * 17.); m.y -= lean * gust * .16;
  if (uKind == 3.) m += (vec3(noise(p.xz * 40. + t * 1.3), noise(p.zy * 40. + t * 1.1), 0.) - .5) * .05 * air.z * step(.5, p.w);
  P = at + m; Y = P.y; if (uFlip > .5) { P.y = 2. * air.x - P.y; P.x += sin(P.y * 7. + P.z * 3. + t * 2.1) * .018 * (1. + air.z + air.w) * min(1., Y - air.x + .2); }
  gl_Position = g < .004 ? vec4(2., 2., 2., 1.) : vp * vec4(P, 1.);
}`, `${COMMON}
in vec3 P, N; in vec4 K; in float Y; uniform float uFlip, uKind, uLeaf; uniform vec3 uC[4]; out vec4 o;
void main(){
  if (Y < air.x) discard; int part = int(K.x + .5); vec3 c = uC[part], n = normalize(N), v = normalize(P - eye.xyz);
  if (uKind == 4. && part == 1) { float s = K.y * 5.; c = s < 1.6 ? vec3(.96, .93, .86) : s < 2.8 ? vec3(.98, .78, .30) : s < 4. ? vec3(.86, .46, .58) : vec3(.56, .48, .82); }
  c *= .80 + .40 * fract(K.y * 7.31); if (uKind == 5.) c *= .72 + .5 * noise(P.xz * 6. + P.y * 5.);
  if (dot(n, v) > 0. && uLeaf < .5) n = -n; float d = dot(n, sun.xyz), foot = uLeaf > .5 && uKind != 3. ? mix(.42, 1.05, smoothstep(0., .7, K.z)) : 1.;
  vec3 L = shade.rgb * (.68 + .32 * n.y) + warm.rgb * (uLeaf > .5 ? .28 + .42 * max(d, 0.) + .46 * pow(max(dot(v, sun.xyz), 0.), 5.) : max(d, 0.) * .9);
  o = vec4(far(c * L * foot * 1.2, P), 1.); if (uKind == 0. && uFlip < .5) o.rgb = mix(o.rgb, ring(o.rgb, P), smoothstep(.5, 0., Y - mark.y)); }`];

const FLY = [`${COMMON}
in vec4 p; in vec4 a, b; uniform float uFlip; uniform vec3 uX, uY; out vec2 q; out float on; void main(){
  float s = b.y, t = eye.w, up = clamp((t - b.z) / ${GROW}, 0., 1.) * (1. - clamp((t - b.w) / 1.1, 0., 1.)); vec3 c = a.xyz + vec3(sin(t * .37 + s * 40.) * 1.1 + sin(t * .9 + s * 90.) * .3, .5 + fract(s * 13.7) * 1.7 + sin(t * .6 + s * 60.) * .35, cos(t * .31 + s * 70.) * 1.1);
  c.y = max(c.y, air.x + .15); if (uFlip > .5) c.y = 2. * air.x - c.y; q = p.xy; on = up * warm.w * smoothstep(.1, .9, sin(t * (.9 + s) + s * 200.)); float z = .055 + .0022 * distance(c, eye.xyz); gl_Position = on < .004 ? vec4(2., 2., 2., 1.) : vp * vec4(c + (uX * p.x + uY * p.y) * z, 1.); }`, `${COMMON}
in vec2 q; in float on; out vec4 o; void main(){ float r = dot(q, q); o = vec4((vec3(.95, .98, .45) * exp(-r * 22.) * 1.6 + vec3(.62, .85, .22) * .42 * max(0., exp(-r * 3.4) - .034)) * on, 0.); }`];

// What agents bring: the same standing and growing, but in metres, up to eight colors, a piece that turns or swings, and glow.
const PLACE = `uniform float uFlip, uGive, uTall, uFloat; const float GROWS = ${GROW};
float grown(vec4 b){ float up = clamp((eye.w - b.z) / GROWS, 0., 1.), out_ = clamp((eye.w - b.w) / 1.1, 0., 1.); return up * up * (3. - 2. * up) * (1. - out_ * out_); }
vec3 place(vec3 q, vec4 a, vec4 b, vec4 s){
  float g = grown(b), was = clamp((eye.w - s.y) / GROWS, 0., 1.), t = eye.w, y = max(q.y, 0.) / uTall; q *= mix(s.x, a.w, was * was * (3. - 2. * was)); q.y *= g; vec3 at = a.xyz;
  if (uFloat > .5) { at.y = air.x + sin(t * .9 + b.y * 30.) * .018 * (1. + air.z); float r = sin(t * .7 + b.y * 17.) * .02 * (1. + air.z); q.xy += vec2(-q.y, q.x) * r; }
  float C = cos(b.x), S = sin(b.x); vec3 m = vec3(q.x * C + q.z * S, q.y, -q.x * S + q.z * C); float gust = .35 + .65 * noise(at.xz * .10 - vec2(t * .55, t * .2)), lean = uGive * air.z * y * y * uTall * .35;
  m.x += lean * (gust * .6 + .3 * sin(t * 1.7 + b.y * 40.)); m.z += lean * .2 * sin(t * 1.3 + b.y * 17.); return at + m;
}`;
const PROP = [`${COMMON}
${PLACE}
in vec4 p; in vec3 n; in vec4 a, b, s; uniform vec4 uPivot; uniform vec3 uAxis; uniform float uSwing; out vec3 P, N, Q; flat out int part; out float Y, on;
vec3 about(vec3 v, float r){ float c = cos(r), k = sin(r); return v * c + cross(uAxis, v) * k + uAxis * dot(uAxis, v) * (1. - c); }
void main(){
  vec3 q = p.xyz, m = n; part = int(p.w + .5); on = smoothstep(0., 1.1, eye.w - s.z); if (part > 7) { part -= 8; float T = eye.w - s.z, r = uPivot.w * T + uSwing * sin(T * 2.1 + b.y * 6.) * min(1., T); q = about(q - uPivot.xyz, r) + uPivot.xyz; m = about(n, r); }
  Q = q; float C = cos(b.x), S = sin(b.x); N = vec3(m.x * C + m.z * S, m.y, -m.x * S + m.z * C); P = place(q, a, b, s); Y = P.y; if (uFlip > .5) { P.y = 2. * air.x - P.y; P.x += sin(P.y * 7. + P.z * 3. + eye.w * 2.1) * .018 * (1. + air.z + air.w) * min(1., Y - air.x + .2); }
  gl_Position = grown(b) < .004 ? vec4(2., 2., 2., 1.) : vp * vec4(P, 1.);
}`, `${COMMON}
in vec3 P, N, Q; flat in int part; in float Y, on; uniform float uFlip; uniform vec3 uC[8]; uniform vec4 uG[8]; out vec4 o;
void main(){
  if (Y < air.x) discard; vec3 n = normalize(N), v = normalize(P - eye.xyz); if (dot(n, v) > 0.) n = -n; vec3 c = uC[part] * (.80 + .22 * noise(Q.xy * 5. + Q.z * 7.) + .16 * noise(vec2(Q.x + Q.z, Q.y * .6) * 23.)) * mix(.74, 1., smoothstep(0., .6, Q.y));
  vec3 L = shade.rgb * (.68 + .32 * n.y) + warm.rgb * max(dot(n, sun.xyz), 0.) * .9; c = mix(c * L * 1.2, uG[part].rgb * (1.05 + .10 * sin(eye.w * 3.1 + P.x * 5.)), uG[part].a * on); o = vec4(far(c, P), 1.);
}`];
const HALO = [`${COMMON}
${PLACE}
in vec4 p; in vec4 a, b, s; uniform vec3 uX, uY, uAt; uniform float uSize; out vec2 q; out float on; void main(){
  vec3 c = place(uAt, a, b, s); if (uFlip > .5) c.y = 2. * air.x - c.y; c += normalize(eye.xyz - c) * uSize; q = p.xy; on = grown(b) * smoothstep(0., 1.1, eye.w - s.z) * (.16 + .84 * warm.w); gl_Position = on < .004 ? vec4(2., 2., 2., 1.) : vp * vec4(c + (uX * p.x + uY * p.y) * (uSize * 5. + .25), 1.); }`, `${COMMON}
in vec2 q; in float on; uniform vec3 uColor; out vec4 o; void main(){ float r = dot(q, q); o = vec4(uColor * (.34 * max(0., exp(-r * 4.2) - .015) + .30 * exp(-r * 22.)) * on, 0.); }`];
const POOL = [GROUND[0], `${COMMON}
in vec3 P, N, W; in float E; uniform vec4 uLamp[8]; uniform vec3 uHue[8]; out vec4 o; void main(){ // lamplight on the ground, over the ground that's already there
  if (P.y < air.x) discard; vec3 sum = vec3(0.); for (int i = 0; i < 8; i++) { vec3 d = uLamp[i].xyz - P; float r = dot(d, d) / (uLamp[i].w * uLamp[i].w + 1e-4); if (r < 1.) sum += uHue[i] * (1. - r) * (1. - r) * (.35 + .65 * max(dot(normalize(d), N), 0.)); }
  vec3 g = mix(vec3(.25, .30, .13), vec3(.42, .41, .19), noise(P.xz * .55)) * (.62 + .36 * noise(P.xz * 4.3) + .22 * noise(P.xz * 17.)); sum /= 1. + .75 * max(sum.r, max(sum.g, sum.b)); g = mix(g, vec3(dot(g, vec3(.34))), .35); o = vec4(sum * g * 1.25 * (.2 + .8 * warm.w), 0.); }`]; // each lamp more counts for less

const RAIN = [`${COMMON}
in vec4 a; in float p; out float f; void main(){ vec3 c = vec3(a.x, 0., a.z) * 14.; c.xz = eye.xz + mod(c.xz - eye.xz, 14.) - 7.; float y = mod(a.y * 9. - eye.w * (8. + a.w * 2.), 9.) - 3.; vec3 P = vec3(c.x + air.z * p * .10, eye.y + y + p * .34, c.z); f = a.w; gl_Position = vp * vec4(P, 1.); }`, `${COMMON}
in float f; out vec4 o; void main(){ o = vec4((shade.rgb + .15) * .30 * min(air.w, 1.), 0.); }`];

const LENS_ = [`#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`, `#version 300 es
precision highp float; uniform vec2 uRes, uWide; uniform float uP, uGap, uMid, uMono, uHold, uFade, uDot, uT; uniform vec3 uK; uniform vec2 uCard; uniform sampler2D uSet, uSign; out vec4 color; const float TAU = 6.2831853;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main(){
  vec2 s = gl_FragCoord.xy - uRes * .5 - vec2(uMid, 0.); float eye = uMono > .5 ? 0. : (s.x < 0. ? -1. : 1.); vec2 q = (s - vec2(eye * uGap * .5, 0.)) / uP, t = q; float rr = dot(q, q), f = 1., g = 1.;
  if (uMono < .5) { f = 1. + rr * (uK.x + rr * (uK.y + rr * uK.z)); g = 1. + rr * (3. * uK.x + rr * (5. * uK.y + rr * 7. * uK.z)); t = q * f; }
  float px = sqrt(f * max(g, .2)) / uP, lit = uMono > .5 ? 1. : 1. - smoothstep(1.24, 1.32, length(t)); vec2 at = t / uWide * .5 + .5; if (lit <= 0. || any(lessThan(at, vec2(0.))) || any(greaterThan(at, vec2(1.)))) { color = vec4(0., 0., 0., 1.); return; }
  if (uMono < .5) at.x = at.x * .5 + (eye > 0. ? .5 : 0.); vec3 c = textureLod(uSet, at, 0.).rgb * uFade; float shift = eye * ${(IPD / 2).toFixed(3)};
  vec2 m = t + vec2(shift / 6., 0.); float r = length(m); c = mix(c, vec3(1., .93, .80), uDot * clamp(.5 - (r - .0045) / px, 0., 1.)); // what you're facing
  if (uHold > .001) { float a = fract(atan(m.x, m.y) / TAU + 1.); c = mix(c, a < uHold ? vec3(1., .78, .43) : vec3(.25, .28, .30), .95 * clamp(.5 - (abs(r - .042) - .0045) / px, 0., 1.)); }
  if (uCard.y > .003) { vec2 z = vec2(${SIGN.w}., ${SIGN.h}.) / 662., w = (t + vec2(shift / 1.3, 0.) - vec2(0., uCard.x)) / z + vec2(.5, 0.); if (all(greaterThan(w, vec2(0.))) && all(lessThan(w, vec2(1.)))) { vec4 T = textureLod(uSign, w, log2(${SIGN.w * SIGN.x}. / z.x * px) - .5) * uCard.y; c = c * (1. - T.a) + T.rgb; } }
  color = vec4(c * lit + (hash(gl_FragCoord.xy * .013 + fract(uT)) - .5) / 255., 1.);
}`];

const LOOK = { // how much each gives in the wind, whether light comes through it, and the color of each part
  grass: { give: .55, leaf: 1, c: [[.42, .47, .20]] }, reeds: { give: .42, leaf: 1, c: [[.50, .53, .26], [.25, .185, .125], [.40, .50, .22]] }, trees: { kind: 3, give: .012, leaf: 1, c: [[.20, .16, .13], [.24, .33, .14]] },
  stones: { kind: 5, give: 0, leaf: 0, c: [[.46, .46, .45]] }, flowers: { kind: 4, give: .5, leaf: 1, c: [[.30, .44, .18], [1, 1, 1], [.90, .68, .22]] }, lilies: { kind: 1, give: 0, leaf: 0, c: [[.22, .40, .20], [.96, .84, .88]] },
  herons: { kind: 6, give: 0, leaf: 0, c: [[.46, .53, .62], [.42, .34, .20], [.84, .85, .86], [.12, .14, .18]] }, birds: { kind: 2, give: 0, leaf: 0, c: [[.16, .15, .17], [.20, .19, .21]] },
};
const pads = (l, n) => { const o = new Float32Array(n); o.set(l.flat()); return o; };
const pad = c => { const o = c.flat(); while (o.length < 12) o.push(0); return o; }, Z = [-112, 62];

export class Stage {
  constructor(canvas) {
    this.c = canvas; const g = this.g = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' }); if (!g) throw new Error('This page needs WebGL2.');
    const make = (t, src) => { const s = g.createShader(t); g.shaderSource(s, src); g.compileShader(s); return s; };
    const prog = ([v, f]) => { const p = g.createProgram(), vs = make(g.VERTEX_SHADER, v), fs = make(g.FRAGMENT_SHADER, f); g.attachShader(p, vs); g.attachShader(p, fs); ['p', 'n', 'a', 'b', 's'].forEach((k, i) => g.bindAttribLocation(p, i, k)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error([g.getShaderInfoLog(vs), g.getShaderInfoLog(fs), g.getProgramInfoLog(p)].filter(Boolean).join('\n'));
      const b = g.getUniformBlockIndex(p, 'U'); if (b !== g.INVALID_INDEX) g.uniformBlockBinding(p, b, 0); return { p, u: new Proxy({}, { get: (m, k) => k in m ? m[k] : m[k] = g.getUniformLocation(p, k) }) }; };
    this.sky = prog(SKY); this.ground = prog(GROUND); this.water = prog(WATER); this.thing = prog(THING); this.fly = prog(FLY); this.rain = prog(RAIN); this.prop = prog(PROP); this.halo = prog(HALO); this.pool = prog(POOL); this.shelf = new Map(); this.lens = prog(LENS_);
    this.ubo = g.createBuffer(); g.bindBuffer(g.UNIFORM_BUFFER, this.ubo); g.bufferData(g.UNIFORM_BUFFER, 56 * 4, g.DYNAMIC_DRAW); g.bindBufferBase(g.UNIFORM_BUFFER, 0, this.ubo); this.block = new Float32Array(56);
    const vao = (...sets) => { const v = g.createVertexArray(); g.bindVertexArray(v); for (const [data, stride, ...at] of sets) { g.bindBuffer(g.ARRAY_BUFFER, data instanceof WebGLBuffer ? data : g.createBuffer()); if (!(data instanceof WebGLBuffer)) g.bufferData(g.ARRAY_BUFFER, data, g.STATIC_DRAW); for (const [loc, n, off, div] of at) { g.enableVertexAttribArray(loc); g.vertexAttribPointer(loc, n, g.FLOAT, false, stride * 4, off * 4); if (div) g.vertexAttribDivisor(loc, div); } } return v; };
    this.full = vao([new Float32Array([-1, -1, 3, -1, -1, 3]), 2, [0, 2, 0]]);

    // the ground follows the creek: fine at the water's edge, coarse up the hills
    const rows = 230, cols = 84, V = new Float32Array((rows + 1) * (cols + 1) * 7), I = new Uint32Array(rows * cols * 6); let v = 0, i = 0;
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) { const k = c / cols * 2 - 1, z = Z[0] + (Z[1] - Z[0]) * r / rows, x = bend(z) + Math.sign(k) * (9 * Math.abs(k) + 63 * Math.abs(k) ** 3.2), e = .08; V.set([x, height(x, z), z, edge(x, z), ...n3([height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)])], v); v += 7; }
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const a = r * (cols + 1) + c, b = a + cols + 1; I.set([a, b, a + 1, a + 1, b, b + 1], i); i += 6; }
    this.groundVao = vao([V, 7, [0, 4, 0], [1, 3, 4]]); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, I, g.STATIC_DRAW); this.groundN = I.length;
    const w = []; for (let r = 0; r < 200; r++) { const at = (k, s) => { const z = Z[0] + (Z[1] - Z[0]) * k / 200; return [bend(z) + s * (half(z) + 4) * 1.12, z]; }; w.push(...at(r, -1), ...at(r, 1), ...at(r + 1, 1), ...at(r, -1), ...at(r + 1, 1), ...at(r + 1, -1)); }
    this.waterVao = vao([new Float32Array(w), 2, [0, 2, 0]]); this.waterN = w.length / 2;

    this.kinds = {}; for (const [k, shapes] of Object.entries(SHAPES)) this.kinds[k] = shapes.map(s => { const buf = g.createBuffer(); return { buf, n: 0, verts: s.length / 7, vao: vao([s, 7, [0, 4, 0], [1, 3, 4]], [buf, 10, [2, 4, 0, 1], [3, 4, 4, 1], [4, 2, 8, 1]]) }; });
    this.vao = vao; this.quad = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, this.quad); g.bufferData(g.ARRAY_BUFFER, SHAPES.fireflies[0], g.STATIC_DRAW);
    const drops = []; for (let i = 0; i < 900; i++) { const d = [Math.random(), Math.random(), Math.random(), Math.random()]; drops.push(...d, 0, ...d, 1); } this.rainVao = vao([new Float32Array(drops), 5, [2, 4, 0], [0, 1, 16 / 4]]);
    g.bindVertexArray(null); this.signTex = g.createTexture(); this.set = g.createTexture(); this.most = Math.min(4, g.getParameter(g.MAX_SAMPLES));
  }

  /** Learn a thing an agent brought: a shape, colors and glow for each of its states. */
  shelve(t) {
    const g = this.g; for (const l of Object.values(this.shelf.get(t.name)?.looks ?? {})) { g.deleteBuffer(l.buf); g.deleteVertexArray(l.vao); g.deleteVertexArray(l.spark); }
    const hue = Object.keys(t.colors), looks = Object.fromEntries(Object.entries(t.states).map(([n, s]) => { const v = mesh(t, n), buf = g.createBuffer(), each = [[2, 4, 0, 1], [3, 4, 4, 1], [4, 4, 8, 1]], glow = new Float32Array(32), colors = new Float32Array(24); hue.forEach((c, i) => { colors.set(rgb(t.colors[c]), i * 3); if (s.glow?.[c]) glow.set([...rgb(s.glow[c]), 1], i * 4); });
      return [n, { buf, n: 0, list: [], verts: v.length / 7, vao: this.vao([v, 7, [0, 4, 0], [1, 3, 4]], [buf, 12, ...each]), spark: this.vao([this.quad, 7, [0, 4, 0]], [buf, 12, ...each]), colors, glow, turns: (s.turns || 0) * Math.PI * 2, swings: (s.swings || 0) * Math.PI / 180, lamp: lamp(t, n) }]; })); g.bindVertexArray(null); this.shelf.set(t.name, { t, looks });
  }
  /** Put this list of things on the set in place of the last one of its kind. */
  load(kind, list) { const own = this.shelf.get(kind); if (own) { const g = this.g; for (const [n, l] of Object.entries(own.looks)) { const mine = l.list = list.filter(t => (Object.hasOwn(own.looks, t.mode) ? t.mode : own.t.starts) === n), d = new Float32Array(mine.length * 12); mine.forEach((t, j) => d.set([t.x, t.y, t.z, t.size, t.rot, t.seed, t.birth, t.death, t.was, t.since, t.changed, 0], j * 12)); g.bindBuffer(g.ARRAY_BUFFER, l.buf); g.bufferData(g.ARRAY_BUFFER, d, g.DYNAMIC_DRAW); l.n = mine.length; } return; } if (!this.kinds[kind]) return; const g = this.g, kits = this.kinds[kind]; kits.forEach((k, i) => { const mine = kits.length > 1 ? list.filter(t => Math.floor(t.seed * kits.length) === i) : list, d = new Float32Array(mine.length * 10); mine.forEach((t, j) => d.set([t.x, t.y, t.z, t.size, t.rot, t.seed, t.birth, t.death, t.was, t.since], j * 10)); g.bindBuffer(g.ARRAY_BUFFER, k.buf); g.bufferData(g.ARRAY_BUFFER, d, g.DYNAMIC_DRAW); k.n = mine.length; }); }
  setSign(canvas) { const g = this.g; g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, this.signTex); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, canvas); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); }

  #room(w, h) { // the picture both eyes are drawn into
    if (this.w === w && this.h === h) return; const g = this.g; this.w = w; this.h = h; this.rough ??= g.createFramebuffer(); this.clean ??= g.createFramebuffer(); this.rc ??= g.createRenderbuffer(); this.rd ??= g.createRenderbuffer();
    g.bindRenderbuffer(g.RENDERBUFFER, this.rc); g.renderbufferStorageMultisample(g.RENDERBUFFER, this.most, g.RGBA8, w, h); g.bindRenderbuffer(g.RENDERBUFFER, this.rd); g.renderbufferStorageMultisample(g.RENDERBUFFER, this.most, g.DEPTH_COMPONENT24, w, h);
    g.bindFramebuffer(g.FRAMEBUFFER, this.rough); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.RENDERBUFFER, this.rc); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, this.rd);
    g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, this.set); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, null); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v);
    g.bindFramebuffer(g.FRAMEBUFFER, this.clean); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, this.set, 0);
  }

  #things(flip) {
    const g = this.g, { p, u } = this.thing; g.useProgram(p); g.uniform1f(u.uFlip, flip);
    for (const [k, l] of Object.entries(LOOK)) { if (flip && (k === 'grass' || k === 'flowers' || k === 'lilies')) continue; g.uniform1f(u.uKind, l.kind || 0); g.uniform1f(u.uGive, l.give); g.uniform1f(u.uLeaf, l.leaf); g.uniform3fv(u.uC, pad(l.c)); for (const m of this.kinds[k]) if (m.n) { g.bindVertexArray(m.vao); g.drawArraysInstanced(g.TRIANGLES, 0, m.verts, m.n); } }
  }
  #props(flip) {
    if (!this.shelf.size) return; const g = this.g, { p, u } = this.prop; g.useProgram(p); g.uniform1f(u.uFlip, flip);
    for (const { t, looks } of this.shelf.values()) for (const l of Object.values(looks)) if (l.n) { this.#way(u, t); g.uniform3fv(u.uC, l.colors); g.uniform4fv(u.uG, l.glow); g.uniform4f(u.uPivot, ...(t.moves?.at ?? [0, 0, 0]), l.turns); g.uniform3f(u.uAxis, ...{ x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }[t.moves?.axis ?? 'x']); g.uniform1f(u.uSwing, l.swings); g.bindVertexArray(l.vao); g.drawArraysInstanced(g.TRIANGLES, 0, l.verts, l.n); }
  }
  #way(u, t) { const g = this.g; g.uniform1f(u.uGive, t.gives); g.uniform1f(u.uTall, t.tall); g.uniform1f(u.uFloat, t.floats ? 1 : 0); }
  /** The air around whatever glows. Where two overlap they don't burn out. */
  #halos(flip, x, y) {
    const lit = [...this.shelf.values()].flatMap(({ t, looks }) => Object.values(looks).filter(l => l.n && l.lamp).map(l => [t, l])); if (!lit.length) return; const g = this.g, { p, u } = this.halo; g.useProgram(p); g.uniform1f(u.uFlip, flip); g.uniform3fv(u.uX, x); g.uniform3fv(u.uY, y); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_COLOR); g.depthMask(false);
    for (const [t, l] of lit) { this.#way(u, t); g.uniform3f(u.uAt, ...l.lamp.at); g.uniform1f(u.uSize, Math.min(3, l.lamp.size)); g.uniform3f(u.uColor, ...l.lamp.color); g.bindVertexArray(l.spark); g.drawArraysInstanced(g.TRIANGLES, 0, 6, l.n); } g.depthMask(true); g.disable(g.BLEND);
  }
  /** The eight lamps that matter most from here, and their light on the ground. */
  #lamps(eye, now, water) {
    const all = []; for (const { t, looks } of this.shelf.values()) for (const l of Object.values(looks)) if (l.n && l.lamp) for (const o of l.list) { const on = Math.min(1, Math.max(0, (now - Math.max(o.changed, o.birth)) / 1.1)) * Math.min(1, Math.max(0, 1 - (now - o.death) / 1.1)); if (on > 0) { const [x, y, z] = l.lamp.at.map(v => v * o.size), c = Math.cos(o.rot), k = Math.sin(o.rot); all.push({ at: [o.x + x * c + z * k, (t.floats ? water : o.y) + y, o.z - x * k + z * c], reach: Math.min(14, 2.2 + l.lamp.size * 9), hue: l.lamp.color.map(v => v * on * 1.5), d: Math.hypot(o.x - eye[0], o.z - eye[2]) }); } }
    return all.sort((a, b) => a.d - b.d).slice(0, 8);
  }
  #flies(flip, x, y) { const g = this.g, m = this.kinds.fireflies[0]; if (!m.n) return; g.useProgram(this.fly.p); g.uniform1f(this.fly.u.uFlip, flip); g.uniform3fv(this.fly.u.uX, x); g.uniform3fv(this.fly.u.uY, y); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); g.depthMask(false); g.bindVertexArray(m.vao); g.drawArraysInstanced(g.TRIANGLES, 0, m.verts, m.n); g.depthMask(true); g.disable(g.BLEND); }

  /** s: { eye, yaw, pitch, mono, t, light, air, mark: [x, y, z, strength], hold, fade, dot, card: [height, how solid], fine: the glass, coarse: the set, mid } */
  draw(s) {
    const g = this.g, { W, H, P, gap, mid } = glass(this.c, { scale: s.fine, mono: s.mono, mid: s.mid }), wide = s.mono ? [W / 2 / P, H / 2 / P] : [WIDE, WIDE], fit = v => Math.max(16, Math.round(v * P * 2 * s.coarse)), w = fit(wide[0]), h = fit(wide[1]); this.#room(s.mono ? w : w * 2, h);
    const y = Math.sin(s.yaw), Y = Math.cos(s.yaw), p = Math.sin(s.pitch), q = Math.cos(s.pitch), X = [Y, 0, y], U = [-y * p, q, Y * p], B = [-y * q, -p, Y * q], n = .12, f = 260, b = this.block, L = s.light;
    b.set([...s.eye, s.t], 16); b.set([s.air.water, s.air.mist, s.air.wind, s.air.rain], 20); b.set([...L.sun, L.stars * (1 - .9 * Math.min(1, s.air.rain))], 24); b.set([...L.warm, L.glow], 28); b.set([...L.shade, 0], 32); b.set([...L.hz, 0], 36); b.set([...L.hzs, 0], 40); b.set([...L.mid, 0], 44); b.set([...L.top, 0], 48); b.set(s.mark, 52); const lamps = this.shelf.size ? this.#lamps(s.eye, s.t, s.air.water) : [];
    g.bindFramebuffer(g.FRAMEBUFFER, this.rough); g.enable(g.DEPTH_TEST); g.enable(g.SCISSOR_TEST);
    for (const e of s.mono ? [0] : [-1, 1]) {
      const left = e > 0 ? w : 0; g.viewport(left, 0, w, h); g.scissor(left, 0, w, h);
      const o = s.eye.map((v, i) => v + X[i] * e * IPD / 2), dot = a => -(a[0] * o[0] + a[1] * o[1] + a[2] * o[2]), [tx, ty] = wide, c = (f + n) / (n - f), d = 2 * f * n / (n - f), T = [dot(X), dot(U), dot(B)];
      for (let i = 0; i < 3; i++) b.set([X[i] / tx, U[i] / ty, B[i] * c, -B[i]], i * 4); b.set([T[0] / tx, T[1] / ty, T[2] * c + d, -T[2]], 12); b.set(o, 16); g.bufferSubData(g.UNIFORM_BUFFER, 0, b);
      g.clear(g.DEPTH_BUFFER_BIT); g.disable(g.DEPTH_TEST); g.useProgram(this.sky.p); g.uniformMatrix3fv(this.sky.u.uRay, false, [...X.map(v => v * tx), ...U.map(v => v * ty), ...B]); g.bindVertexArray(this.full); g.drawArrays(g.TRIANGLES, 0, 3); g.enable(g.DEPTH_TEST);
      const ground = flip => { g.useProgram(this.ground.p); g.uniform1f(this.ground.u.uFlip, flip); g.bindVertexArray(this.groundVao); g.drawElements(g.TRIANGLES, this.groundN, g.UNSIGNED_INT, 0); };
      ground(1); this.#things(1); this.#props(1); this.#flies(1, X, U); this.#halos(1, X, U); g.clear(g.DEPTH_BUFFER_BIT);
      ground(0); if (lamps.length) { const { p: lp, u: lu } = this.pool; g.useProgram(lp); g.uniform1f(lu.uFlip, 0); g.uniform4fv(lu.uLamp, pads(lamps.map(l => [...l.at, l.reach]), 32)); g.uniform3fv(lu.uHue, pads(lamps.map(l => l.hue), 24)); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); g.depthFunc(g.LEQUAL); g.depthMask(false); g.bindVertexArray(this.groundVao); g.drawElements(g.TRIANGLES, this.groundN, g.UNSIGNED_INT, 0); g.depthMask(true); g.depthFunc(g.LESS); g.disable(g.BLEND); }
      this.#things(0); this.#props(0); // then the creek over its own reflection, wherever nothing stands in front
      g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.useProgram(this.water.p); g.bindVertexArray(this.waterVao); g.drawArrays(g.TRIANGLES, 0, this.waterN); g.disable(g.BLEND); this.#flies(0, X, U); this.#halos(0, X, U);
      if (s.air.rain > .02) { g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); g.depthMask(false); g.useProgram(this.rain.p); g.bindVertexArray(this.rainVao); g.drawArrays(g.LINES, 0, 1800); g.depthMask(true); g.disable(g.BLEND); }
    }
    g.disable(g.SCISSOR_TEST); g.disable(g.DEPTH_TEST); g.bindFramebuffer(g.READ_FRAMEBUFFER, this.rough); g.bindFramebuffer(g.DRAW_FRAMEBUFFER, this.clean); g.blitFramebuffer(0, 0, this.w, this.h, 0, 0, this.w, this.h, g.COLOR_BUFFER_BIT, g.NEAREST); g.invalidateFramebuffer(g.READ_FRAMEBUFFER, [g.COLOR_ATTACHMENT0, g.DEPTH_ATTACHMENT]);
    g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, W, H); const { p: lp, u } = this.lens; g.useProgram(lp); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, this.set); g.uniform1i(u.uSet, 0); g.uniform1i(u.uSign, 1);
    g.uniform2f(u.uRes, W, H); g.uniform2f(u.uWide, ...wide); g.uniform1f(u.uP, P); g.uniform1f(u.uGap, gap); g.uniform1f(u.uMid, mid); g.uniform1f(u.uMono, s.mono ? 1 : 0); g.uniform1f(u.uHold, s.hold); g.uniform1f(u.uFade, s.fade); g.uniform1f(u.uDot, s.dot); g.uniform1f(u.uT, s.t % 1000); g.uniform3fv(u.uK, LENS.k); g.uniform2f(u.uCard, ...s.card); g.bindVertexArray(this.full); g.drawArrays(g.TRIANGLES, 0, 3); g.bindVertexArray(null);
  }
}
