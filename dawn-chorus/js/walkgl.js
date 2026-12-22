// The walk, drawn: raw WebGL 2, no library. Ground, water, sky, plants, houses, and the birds, who are the field guide's
// own portraits stood up on their feet, or small bodies with beating wings when they fly. What is where comes from
// js/walkland.js and js/walkbirds.js; this file only draws it.
import { LAND_W, LAND_H, MARGIN, noise } from './walkland.js';
import { T } from './data.js';
import { cutout, layout } from './birdart.js';
import { massOf } from './walkbirds.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const hsh = (i, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7 + 17.3) * 43758.5453; return x - Math.floor(x); };
const hex = (h) => (h && h[0] === '#' && h.length === 7 ? [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255] : [0.4, 0.36, 0.3]);

// ---------- light ----------
// What the sky does as the sun climbs, by its height in degrees: overhead, horizon, the light in the shade, the sun's own.
const SKY = [
  [-14, [0.02, 0.03, 0.09], [0.05, 0.075, 0.16], [0.15, 0.19, 0.34], [0, 0, 0]],
  [-6, [0.06, 0.1, 0.27], [0.42, 0.3, 0.36], [0.22, 0.25, 0.4], [0, 0, 0]],
  [-1, [0.13, 0.22, 0.46], [0.88, 0.52, 0.38], [0.34, 0.34, 0.47], [0.3, 0.13, 0.06]],
  [3, [0.2, 0.34, 0.62], [0.98, 0.74, 0.5], [0.42, 0.42, 0.52], [0.74, 0.44, 0.22]],
  [12, [0.22, 0.44, 0.78], [0.84, 0.84, 0.8], [0.5, 0.53, 0.6], [0.66, 0.55, 0.4]],
  [35, [0.2, 0.46, 0.84], [0.72, 0.85, 0.94], [0.54, 0.58, 0.64], [0.6, 0.56, 0.46]],
  [90, [0.18, 0.44, 0.84], [0.72, 0.86, 0.95], [0.56, 0.6, 0.65], [0.6, 0.57, 0.48]],
];
export function skyAt(deg) {
  let i = 0; while (i < SKY.length - 2 && SKY[i + 1][0] < deg) i++;
  const a = SKY[i], b = SKY[i + 1], f = clamp((deg - a[0]) / (b[0] - a[0]), 0, 1), m = (k) => a[k].map((v, q) => v + (b[k][q] - v) * f);
  return { zen: m(1), hor: m(2), amb: m(3), sun: m(4) };
}

const COMMON = `
precision highp float;
uniform vec3 uCam, uSun, uSunC, uAmb, uZen, uHor, uNZen, uNHor, uNAmb; uniform float uLine, uLineK, uTime, uFog;
float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h1(i), h1(i+vec2(1,0)), f.x), mix(h1(i+vec2(0,1)), h1(i+vec2(1,1)), f.x), f.y); }
float litAt(float x){ return mix(1., smoothstep(uLine - 50., uLine + 16., x), uLineK); }
vec3 skyC(vec3 d){
  float L = mix(1., clamp(litAt(uCam.x) * .75 + .35 * smoothstep(-.4, .9, d.x), 0., 1.), uLineK);
  float u = pow(1. - max(d.y, 0.), 3.2);
  vec3 c = mix(mix(uNZen, uNHor, u), mix(uZen, uHor, u), L);
  vec2 sf = normalize(uSun.xz + vec2(1e-4)), df = normalize(d.xz + vec2(1e-4));
  float low = 1. - smoothstep(.02, .5, uSun.y), g = pow(max(dot(sf, df), 0.), 5.) * pow(1. - max(d.y, 0.), 6.);
  c += vec3(.55, .25, .05) * g * low * step(-.2, uSun.y) * .55;
  return c;
}
vec3 haze(vec3 c, vec3 p){ vec3 v = p - uCam; float d = length(v); return mix(c, skyC(normalize(vec3(v.x, max(v.y, 0.) * .4 + d * .02, v.z))), 1. - exp(-pow(d * uFog, 1.7))); }
vec3 lightOn(vec3 n, float x){ float L = litAt(x); float k = max(dot(n, uSun), 0.); float edge = uLineK * exp(-pow((x - uLine - 6.) / 22., 2.));
  return mix(uNAmb, uAmb * (.82 + .18 * n.y) + uSunC * k * 1.15, L) + vec3(.75, .5, .18) * edge; }
`;
const PROG = {
  ground: [`layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; uniform mat4 uVP; out vec3 vP, vN, vC;
    void main(){ vP = aP; vN = aN; vC = aC; gl_Position = uVP * vec4(aP, 1.); }`,
  `in vec3 vP, vN, vC; out vec4 o;
    void main(){ float d = distance(vP, uCam); float n = vn(vP.xz * .55) * .5 + vn(vP.xz * 2.7) * .3 + vn(vP.xz * 11.) * .2 * exp(-d * .03);
      vec3 c = vC * (.8 + .4 * n); c = mix(c, c * vec3(1.06, 1., .86), vn(vP.xz * .09)); c *= mix(.7, 1., smoothstep(-.15, .5, vP.y + (n - .5) * .3));
      o = vec4(haze(c * lightOn(normalize(vN), vP.x), vP), 1.); }`],
  water: [`layout(location=0) in vec3 aP; uniform mat4 uVP; out vec3 vP; out float vD; void main(){ vD = -aP.y; vP = vec3(aP.x, 0., aP.z); gl_Position = uVP * vec4(vP, 1.); }`,
  `in vec3 vP; in float vD; out vec4 o;
    void main(){ if (vD < 0.) discard; vec3 v = normalize(vP - uCam); float d = distance(vP, uCam);
      vec2 q = vP.xz; float a = .05 * exp(-d * .004);
      float e = .15; float h0 = vn(q * .8 + uTime * .35) + .5 * vn(q * 2.6 - uTime * .6); float hx = vn((q + vec2(e, 0.)) * .8 + uTime * .35) + .5 * vn((q + vec2(e, 0.)) * 2.6 - uTime * .6); float hz = vn((q + vec2(0., e)) * .8 + uTime * .35) + .5 * vn((q + vec2(0., e)) * 2.6 - uTime * .6);
      vec3 n = normalize(vec3((h0 - hx) * a / e * 3., 1., (h0 - hz) * a / e * 3.));
      vec3 r = reflect(v, n); r.y = abs(r.y); float fr = .06 + .8 * pow(1. - max(dot(-v, n), 0.), 4.);
      vec3 deep = mix(vec3(.16, .34, .36), vec3(.05, .17, .25), smoothstep(.1, 1.5, vD)) * lightOn(vec3(0, 1, 0), vP.x);
      vec3 c = mix(deep, skyC(r), clamp(fr + .12, 0., 1.));
      c += uSunC * pow(max(dot(r, uSun), 0.), 180.) * 2.4 * litAt(vP.x);
      o = vec4(haze(c, vP), smoothstep(0., .45, vD) * .55 + .4); }`],
  // plants and houses: a shared shape, placed, sized and coloured per instance. aP.w says what it is made of:
  // 0 painted, 1 bark, 2 wall, 3 window, 4 crown, 5 blade, 6 berry, 7 leaf
  thing: [`layout(location=0) in vec4 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 iP; layout(location=3) in vec4 iS; layout(location=4) in vec3 iC;
    uniform mat4 uVP; uniform float uTime, uNear; uniform vec3 uCam; out vec3 vP, vN, vC, vO; out float vM;
    void main(){ float c = cos(iP.w), s = sin(iP.w); vec3 p = vec3(aP.x * iS.x, aP.y * iS.y, aP.z * iS.x); vec3 n = normalize(vec3(aN.x / iS.x, aN.y / iS.y, aN.z / iS.x));
      float grow = 1.; if (uNear > 0.) { grow = 1. - smoothstep(uNear * .72, uNear, distance(iP.xz, uCam.xz)); p *= grow; }
      p = vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c); n = vec3(n.x * c + n.z * s, n.y, -n.x * s + n.z * c);
      float w = aP.w > 3.5 ? 1. : .25; float amp = aP.w > 4.5 && aP.w < 5.5 ? .1 : .012; float b = p.y * p.y / max(iS.y, .3);
      p.x += (sin(uTime * 1.4 + iP.x * .21 + iP.z * .13) + .4 * sin(uTime * 3.7 + iS.z)) * amp * b * w; p.z += cos(uTime * 1.1 + iP.x * .17 + iS.z) * amp * .6 * b * w;
      vP = p + iP.xyz; vN = n; vC = iC; vM = aP.w; vO = aP.xyz * vec3(iS.x, iS.y, iS.x) + iS.z; gl_Position = uVP * vec4(vP, 1.); }`,
  `in vec3 vP, vN, vC, vO; in float vM; uniform float uDark; out vec4 o;
    void main(){ vec3 n = normalize(vN), v = normalize(uCam - vP); vec3 c = vC; float glow = 0.; int m = int(vM + .5);
      if (m == 1) { c = mix(vec3(.36, .28, .21), vC, .18) * (.75 + .5 * vn(vec2(vO.x * 9. + vO.z * 9., vO.y * 1.6))); }
      else if (m == 2) { c = vec3(.86, .83, .76) * (.94 + .06 * step(.5, fract(vO.y * 4.))); c = mix(c, vC, .12); }
      else if (m == 3) { c = vec3(.16, .2, .27); glow = uDark * step(.42, h1(floor(vP.xz * .4))); }
      else if (m == 4) { float d = distance(vP, uCam); float f = vn(vO.xz * 3.1 + vO.y * 2.3) * .6 + vn(vO.xy * 7.3 + vO.z * 5.) * .4; float e = abs(dot(n, v));
        f = f * .6 + .4 * vn(vO.xz * 14. + vO.y * 11.); if (d < 90. && e < .62 && f > .3 + e * .9) discard; c *= .74 + .6 * f; c *= .9 + .2 * n.y; if (gl_FrontFacing == false) { c *= .7; } }
      else if (m == 7) { c *= .74 + .56 * h1(floor(vO.xz * 2.7) + floor(vO.y * 2.7)); c *= .92 + .2 * n.y; }
      else if (m == 5) { c *= .72 + .5 * clamp(vO.y - floor(vO.y), 0., 1.); n = vec3(0., 1., 0.); }
      else if (m == 6) { c = vec3(.75, .13, .2); }
      vec3 l = lightOn(n, vP.x); if (m == 4 || m == 7) l += uSunC * .28 * litAt(vP.x) * pow(max(dot(-v, uSun), 0.), 3.);
      c = mix(c * l, vec3(1., .74, .36), glow); o = vec4(haze(c, vP), 1.); }`],
  bird: [`layout(location=0) in vec2 aQ; uniform mat4 uVP; uniform vec3 uP, uR; uniform vec4 uBox; out vec2 vT; out vec3 vP;
    void main(){ vT = vec2(uBox.w > 0. ? aQ.x : 1. - aQ.x, aQ.y); vec3 p = uP + uR * (aQ.x * uBox.x - (uBox.w > 0. ? uBox.y : uBox.x - uBox.y)); p.y += uBox.z - aQ.y * uBox.x; vP = p; gl_Position = uVP * vec4(p, 1.); }`,
  `in vec2 vT; in vec3 vP; uniform sampler2D uTex; uniform float uInk; out vec4 o;
    void main(){ vec4 t = texture(uTex, vT); if (t.a < .06) discard; vec3 c = t.rgb / max(t.a, .01);
      vec3 l = lightOn(vec3(0., .55, 0.), vP.x) + uSunC * .42 * litAt(vP.x); o = vec4(haze(c * l, vP), t.a) ; o.rgb *= o.a; }`],
  wing: [`layout(location=0) in vec4 aP; layout(location=1) in vec3 aC; uniform mat4 uVP; uniform vec3 uP, uF; uniform vec3 uK; out vec3 vP, vC; out float vS;
    void main(){ vec3 p = aP.xyz; float s = sign(p.z); if (aP.w > 0.) { float r = aP.w, a = uK.x * (r > .55 ? 1.0 : .8); float l = abs(p.z); p.z = s * l * cos(a); p.y += l * sin(a) - (r > .55 ? l * sin(a) * .15 : 0.); }
      p *= uK.y; float cb = cos(uK.z), sb = sin(uK.z); p = vec3(p.x, p.y * cb - p.z * sb, p.y * sb + p.z * cb);
      vec3 r = normalize(cross(uF, vec3(0, 1, 0))), u = cross(r, uF); vP = uP + uF * p.x + u * p.y + r * p.z; vC = aC; vS = aP.y; gl_Position = uVP * vec4(vP, 1.); }`,
  `in vec3 vP, vC; in float vS; out vec4 o; void main(){ vec3 n = normalize(cross(dFdx(vP), dFdy(vP))); if (dot(n, uCam - vP) < 0.) n = -n;
      vec3 l = lightOn(n, vP.x) + uAmb * .16; o = vec4(haze(vC * l, vP), 1.); }`],
  sky: [`layout(location=0) in vec2 aQ; uniform mat3 uBasis; uniform vec2 uLens; out vec3 vD; void main(){ vec2 q = aQ * 2. - 1.; vD = uBasis * vec3(q * uLens, 1.); gl_Position = vec4(q, .99999, 1.); }`,
  `in vec3 vD; uniform float uStars; out vec4 o;
    void main(){ vec3 d = normalize(vD); vec3 c = skyC(d); float L = litAt(uCam.x);
      if (d.y > 0. && uStars > 0.) { vec2 q = d.xz / (1. + d.y) * 95.; vec2 i = floor(q); float s = h1(i), m = h1(i + 7.3); vec2 f = fract(q) - .5 - (vec2(h1(i + 3.1), h1(i + 5.7)) - .5) * .6; c += mix(vec3(.75, .84, 1.), vec3(1., .9, .75), m) * step(.955, s) * smoothstep(.05 + .12 * m * m, 0., length(f)) * (.5 + m) * uStars * smoothstep(0., .22, d.y) * (.75 + .25 * sin(uTime * 2.4 + s * 900.)); }
      float sd = dot(d, uSun); c += (uSunC + vec3(.25, .12, .02)) * (smoothstep(.9997, .99984, sd) * 1.6 + pow(max(sd, 0.), 350.) * .5 + pow(max(sd, 0.), 24.) * .14) * step(-.06, uSun.y) * L;
      if (d.y > .015) { vec2 p = d.xz / (d.y + .12) * 1.5 + uTime * .006; float n = vn(p) * .5 + vn(p * 2.1 + 3.) * .3 + vn(p * 4.7) * .2; float k = smoothstep(.52, .86, n) * smoothstep(.015, .2, d.y) * .5;
        vec3 cl = mix(uNHor * 1.15, uHor * .55 + uSunC * .5 + uAmb * .35, mix(1., clamp(L + .4 * d.x, 0., 1.), uLineK)); c = mix(c, cl, k); }
      o = vec4(c, 1.); }`],
  // the dawn line itself: a curtain of light, standing where the map draws it
  dawn: [`layout(location=0) in vec2 aQ; uniform mat4 uVP; uniform float uLine; uniform vec3 uCam; out vec3 vP; void main(){ vP = vec3(uLine, aQ.y * 120. - 4., uCam.z + (aQ.x - .5) * 1800.); gl_Position = uVP * vec4(vP, 1.); }`,
  `in vec3 vP; out vec4 o; void main(){ float d = distance(vP, uCam); float n = vn(vec2(vP.z * .05, vP.y * .02 - uTime * .12)) * .6 + vn(vec2(vP.z * .3 + uTime * .1, vP.y * .06)) * .4;
      float a = exp(-max(vP.y, 0.) / 34.) * (.16 + .34 * n) * smoothstep(1., 24., d) * exp(-d * .0011); o = vec4(vec3(1., .74, .34) * a, 0.); }`],
  spark: [`layout(location=0) in vec4 aP; uniform mat4 uVP; uniform float uPx; out float vA; out vec3 vP; void main(){ vP = aP.xyz; gl_Position = uVP * vec4(vP, 1.); gl_PointSize = clamp(uPx / gl_Position.w, 1.5, 40.); vA = aP.w; }`,
  `in float vA; uniform vec3 uC; out vec4 o; void main(){ float r = length(gl_PointCoord - .5) * 2.; o = vec4(uC * vA * pow(max(1. - r, 0.), 2.), 0.); }`],
};

// ---------- shapes ----------
function shape() { const v = []; return { v, tri(a, b, c, m, na, nb, nc) { if (!na) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; na = nb = nc = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; } for (const [p, n] of [[a, na], [b, nb], [c, nc]]) { const l = Math.hypot(...n) || 1; v.push(p[0], p[1], p[2], m, n[0] / l, n[1] / l, n[2] / l); } } }; }
function ico(sub) {
  const t = (1 + Math.sqrt(5)) / 2; let V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map((p) => { const l = Math.hypot(...p); return p.map((x) => x / l); });
  let F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let s = 0; s < sub; s++) { const G = [], mid = (a, b) => { const p = [0, 1, 2].map((k) => V[a][k] + V[b][k]), l = Math.hypot(...p); V.push(p.map((x) => x / l)); return V.length - 1; }; for (const [a, b, c] of F) { const x = mid(a, b), y = mid(b, c), z = mid(c, a); G.push([a, x, z], [b, y, x], [c, z, y], [x, y, z]); } F = G; }
  return { V, F };
}
const ICO = [ico(0), ico(1), ico(2)];
function blob(s, x, y, z, rx, ry, rz, m, sub, rough = 0, seed = 0) {
  const { V, F } = ICO[sub], P = V.map((p) => { const k = 1 + rough * (noise(p[0] * 2.2 + seed * 7 + 20, p[1] * 2.2 + p[2] * 3.1 + 20) - 0.5) * 2; return [x + p[0] * rx * k, y + p[1] * ry * k, z + p[2] * rz * k]; });
  for (const [a, b, c] of F) s.tri(P[a], P[b], P[c], m, V[a], V[b], V[c]);
}
// a spray of leaves standing off a crown, so its edge is leaves and not a lump
function leaves(s, x, y, z, rx, ry, rz, n, size, seed) {
  for (let k = 0; k < n; k++) {
    const v = 1 - (2 * (k + 0.5)) / n, a = k * 2.39996 + seed, r = Math.sqrt(1 - v * v), d = [Math.cos(a) * r, v, Math.sin(a) * r], out = 0.9 + 0.22 * hsh(k + seed * 13, 2);
    const c = [x + d[0] * rx * out, y + d[1] * ry * out, z + d[2] * rz * out], t = hsh(k + seed * 7, 3) * 6.283, u = [Math.cos(t), 0.4 * Math.sin(t * 2), Math.sin(t)], w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], q = ry / rx;
    for (let e = 0; e < 3; e++) { const b = (e - 1) * 0.9, cu = Math.cos(b), sn = Math.sin(b), f = [u[0] * cu + w[0] * sn, u[1] * cu + w[1] * sn, u[2] * cu + w[2] * sn], g = [-u[0] * sn + w[0] * cu, -u[1] * sn + w[1] * cu, -u[2] * sn + w[2] * cu], L = size * (0.8 + 0.5 * hsh(k * 3 + e, 4)), B = size * 0.36;
      s.tri([c[0] - g[0] * B, c[1] - g[1] * B * q, c[2] - g[2] * B], [c[0] + g[0] * B, c[1] + g[1] * B * q, c[2] + g[2] * B], [c[0] + f[0] * L + d[0] * L * 0.4, c[1] + (f[1] * L + d[1] * L * 0.4) * q, c[2] + f[2] * L + d[2] * L * 0.4], 7, d, d, d); }
  }
}
function tube(s, p, q, r0, r1, m, n = 6) {
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d) || 1, u = Math.abs(d[1] / l) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  let a = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]]; const al = Math.hypot(...a); a = a.map((x) => x / al);
  const b = [(d[1] * a[2] - d[2] * a[1]) / l, (d[2] * a[0] - d[0] * a[2]) / l, (d[0] * a[1] - d[1] * a[0]) / l];
  const at = (o, r, k) => { const an = (k / n) * 6.2832, c = Math.cos(an), e = Math.sin(an); return [[o[0] + (a[0] * c + b[0] * e) * r, o[1] + (a[1] * c + b[1] * e) * r, o[2] + (a[2] * c + b[2] * e) * r], [a[0] * c + b[0] * e, a[1] * c + b[1] * e, a[2] * c + b[2] * e]]; };
  for (let k = 0; k < n; k++) { const [A, na] = at(p, r0, k), [B, nb] = at(p, r0, k + 1), [C, nc] = at(q, r1, k), [D, nd] = at(q, r1, k + 1); s.tri(A, C, B, m, na, nc, nb); s.tri(B, C, D, m, nb, nc, nd); }
}
function box(s, x0, y0, z0, x1, y1, z1, m) {
  const p = (a, b, c) => [a ? x1 : x0, b ? y1 : y0, c ? z1 : z0];
  for (const [a, b, c, d] of [[[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]]) { const A = p(...a), B = p(...b), C = p(...c), D = p(...d); s.tri(A, B, C, m); s.tri(A, C, D, m); }
}
function limbs(s, y0, m, n, r = 0.05) { // a bare crown: limbs and what they carry
  for (let k = 0; k < n; k++) { const a = k * 2.4, y = y0 + (0.42 * k) / n, up = 0.3 - (0.1 * k) / n, l = 0.85 - (0.4 * k) / n, q = [Math.cos(a) * l, y + up, Math.sin(a) * l]; tube(s, [0, y, 0], q, r, r * 0.35, m, 4);
    for (const e of [0.7, -0.7]) { const f = 0.55, b = [q[0] * f, y + up * f, q[2] * f]; tube(s, b, [b[0] + Math.cos(a + e) * 0.42, b[1] + 0.17, b[2] + Math.sin(a + e) * 0.42], r * 0.4, r * 0.15, m, 3); } }
}
const SHAPES = {
  tree(lod) { const s = shape(); tube(s, [0, -0.04, 0], [0, 0.55, 0], 0.1, 0.055, 1, lod ? 4 : 8);
    if (lod > 1) { blob(s, 0, 0.62, 0, 1, 0.4, 1, 4, 1, 0.22, 1); return s; }
    if (lod) { blob(s, 0, 0.74, 0, 0.67, 0.245, 0.67, 4, 1, 0.24, 1); leaves(s, 0, 0.74, 0, 0.66, 0.24, 0.66, 44, 0.13, 1); for (let k = 0; k < 5; k++) { const X = Math.cos(k * 1.257) * 0.5, Y = 0.54 + hsh(k) * 0.12, Z = Math.sin(k * 1.257) * 0.5; blob(s, X, Y, Z, 0.47, 0.18, 0.47, 4, 0, 0.2, k + 2); leaves(s, X, Y, Z, 0.44, 0.17, 0.44, 20, 0.13, k + 2); } return s; }
    for (let k = 0; k < 3; k++) tube(s, [0, 0.3 + k * 0.07, 0], [Math.cos(k * 2.1) * 0.6, 0.55 + k * 0.05, Math.sin(k * 2.1) * 0.6], 0.045, 0.02, 1, 4);
    blob(s, 0, 0.74, 0, 0.66, 0.24, 0.66, 4, 2, 0.24, 1); leaves(s, 0, 0.74, 0, 0.67, 0.245, 0.67, 150, 0.085, 1); for (let k = 0; k < 5; k++) { const X = Math.cos(k * 1.257) * 0.5, Y = 0.54 + hsh(k) * 0.12, Z = Math.sin(k * 1.257) * 0.5; blob(s, X, Y, Z, 0.45, 0.17, 0.45, 4, 1, 0.26, k + 2); leaves(s, X, Y, Z, 0.46, 0.175, 0.46, 80, 0.085, k + 2); } return s; },
  bare(lod) { const s = shape(); tube(s, [0, -0.04, 0], [0, 0.95, 0], 0.09, 0.02, 1, lod ? 3 : 7); limbs(s, 0.34, 1, lod ? 5 : 11, 0.045); return s; },
  fir(lod) { const s = shape(); tube(s, [0, -0.04, 0], [0, 0.4, 0], 0.13, 0.08, 1, lod ? 4 : 7); const n = lod ? 3 : 6;
    for (let k = 0; k < n; k++) { const y0 = 0.13 + (k * 0.8) / n, y1 = Math.min(1, y0 + 1.25 / n + 0.12), r = 1 - (0.86 * k) / n, g = lod ? 6 : 11; for (let q = 0; q < g; q++) { const a = (q / g) * 6.2832, b = ((q + 1) / g) * 6.2832, w = (i) => r * (0.84 + 0.3 * hsh(k * 19 + (i % g), 4)); const A = [Math.cos(a) * w(q), y0 - 0.02 * (q % 2), Math.sin(a) * w(q)], B = [Math.cos(b) * w(q + 1), y0 - 0.02 * ((q + 1) % 2), Math.sin(b) * w(q + 1)]; s.tri(A, [0, y1, 0], B, 4, [Math.cos(a), 0.5, Math.sin(a)], [0, 1, 0], [Math.cos(b), 0.5, Math.sin(b)]); } } return s; },
  snag() { const s = shape(); tube(s, [0, -0.03, 0], [0.12, 1, 0.05], 0.62, 0.2, 0, 7); for (let k = 0; k < 5; k++) { const a = k * 2.2, y = 0.45 + k * 0.1; tube(s, [0.06, y, 0.02], [Math.cos(a) * (2.6 - k * 0.3), y + 0.1, Math.sin(a) * (2.6 - k * 0.3)], 0.16, 0.05, 0, 4); } return s; },
  shrub(lod) { const s = shape(); if (lod > 1) { blob(s, 0, 0.45, 0, 1, 0.52, 1, 4, 0, 0.2); return s; } if (lod) { blob(s, 0, 0.48, 0, 0.66, 0.42, 0.66, 4, 0, 0.2, 3); leaves(s, 0, 0.5, 0, 0.6, 0.4, 0.6, 26, 0.18, 3); for (let k = 0; k < 4; k++) { const X = Math.cos(k * 1.6) * 0.5, Z = Math.sin(k * 1.6) * 0.5; blob(s, X, 0.32, Z, 0.45, 0.32, 0.45, 4, 0, 0.2, k + 5); leaves(s, X, 0.32, Z, 0.42, 0.3, 0.42, 14, 0.18, k + 5); } return s; } blob(s, 0, 0.5, 0, 0.6, 0.4, 0.6, 4, 1, 0.3, 3); leaves(s, 0, 0.52, 0, 0.62, 0.42, 0.62, 110, 0.12, 3); for (let k = 0; k < 4; k++) { const X = Math.cos(k * 1.6) * 0.5, Z = Math.sin(k * 1.6) * 0.5; blob(s, X, 0.32, Z, 0.42, 0.3, 0.42, 4, 1, 0.3, k + 5); leaves(s, X, 0.33, Z, 0.44, 0.31, 0.44, 64, 0.12, k + 5); } return s; },
  berry() { const s = shape(); for (let k = 0; k < 14; k++) { const a = k * 2.4, y = 0.3 + 0.55 * hsh(k, 2), r = Math.sqrt(Math.max(0.05, 1 - ((y - 0.45) / 0.55) ** 2)) * 0.95; blob(s, Math.cos(a) * r, y, Math.sin(a) * r, 0.055, 0.05, 0.055, 6, 0); } return s; },
  reed(lod) { const s = shape(), n = lod ? 4 : 9; for (let k = 0; k < n; k++) { const a = k * 2.4, r = 0.15 + 0.8 * hsh(k, 5), x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.65 + 0.35 * hsh(k, 6), w = lod ? 0.09 : 0.045, c = Math.cos(a * 1.7) * w, e = Math.sin(a * 1.7) * w; s.tri([x - c, -0.2, z - e], [x + c, -0.2, z + e], [x * 1.25, h, z * 1.25], 5); if (!lod && k % 3 === 0) tube(s, [x * 1.18, h * 0.78, z * 1.18], [x * 1.23, h * 0.93, z * 1.23], 0.05, 0.05, 1, 5); } return s; },
  rock() { const s = shape(); blob(s, 0, 0.35, 0, 1, 0.62, 0.8, 0, 1, 0.35, 2); return s; },
  house() { const s = shape(); box(s, -0.9, -0.2, -0.68, 0.9, 0.6, 0.68, 2); const R = [[-1, 0.58, 0.8], [1, 0.58, 0.8], [1, 1, 0], [-1, 1, 0], [-1, 0.58, -0.8], [1, 0.58, -0.8]]; s.tri(R[0], R[1], R[2], 0); s.tri(R[0], R[2], R[3], 0); s.tri(R[5], R[4], R[3], 0); s.tri(R[5], R[3], R[2], 0); s.tri([0.9, 0.6, 0.68], [0.9, 0.6, -0.68], [0.9, 0.96, 0], 2); s.tri([-0.9, 0.6, -0.68], [-0.9, 0.6, 0.68], [-0.9, 0.96, 0], 2);
    for (const z of [-0.69, 0.69]) for (const x of [-0.6, -0.1, 0.42]) box(s, x, 0.25, Math.min(z, z * 1.01), x + 0.2, 0.47, Math.max(z, z * 1.01), 3); for (const x of [-0.91, 0.91]) box(s, Math.min(x, x * 1.01), 0.25, -0.15, Math.max(x, x * 1.01), 0.47, 0.15, 3); return s; },
  box() { const s = shape(); tube(s, [0, 0, 0], [0, 0.85, 0], 0.09, 0.09, 1, 5); box(s, -0.3, 0.8, -0.3, 0.3, 1, 0.3, 0); box(s, -0.08, 0.89, 0.3, 0.08, 0.94, 0.31, 3); return s; },
  platform() { const s = shape(); tube(s, [0, 0, 0], [0, 0.97, 0], 0.11, 0.09, 1, 6); for (let k = 0; k < 14; k++) { const a = k * 1.3; tube(s, [Math.cos(a) * 0.9, 0.97 + 0.02 * (k % 3), Math.sin(a) * 0.9], [Math.cos(a + 2.4) * 0.8, 0.99, Math.sin(a + 2.4) * 0.8], 0.05, 0.04, 1, 3); } return s; },
  flag() { const s = shape(); tube(s, [0, 0, 0], [0, 1, 0], 0.04, 0.04, 1, 5); s.tri([0, 0.98, 0], [0, 0.66, 0], [0.8, 0.84, 0.1], 0); s.tri([0, 0.98, 0], [0.8, 0.84, 0.1], [0, 0.66, 0], 0); return s; },
  grass() { const s = shape(); for (let k = 0; k < 6; k++) { const a = k * 2.4, x = Math.cos(a) * 0.35, z = Math.sin(a) * 0.35, c = Math.cos(a * 2.3) * 0.075, e = Math.sin(a * 2.3) * 0.075, h = 0.6 + 0.4 * hsh(k, 8); s.tri([x - c, -0.05, z - e], [x + c, -0.05, z + e], [x * 2.4, h, z * 2.4], 5); } return s; },
  bloom() { const s = shape(); tube(s, [0, -0.05, 0], [0, 0.93, 0], 0.03, 0.02, 5, 3); for (let k = 0; k < 6; k++) { const a = k * 1.047; s.tri([0, 0.97, 0], [Math.cos(a) * 0.36, 1, Math.sin(a) * 0.36], [Math.cos(a + 0.8) * 0.36, 1, Math.sin(a + 0.8) * 0.36], 0, [0, 1, 0], [0, 1, 0], [0, 1, 0]); } return s; },
};
SHAPES.bigbox = SHAPES.box;
const FLOWERS = ['#ffffff', '#f4d23a', '#b98ae0', '#f29ac0'].map(hex), FALLFLOWERS = ['#e8c22e', '#c98a2a', '#b98ae0'].map(hex);

export function createStage(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const progs = {};
  for (const [k, [vs, fs]] of Object.entries(PROG)) {
    const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`${k}: ${gl.getShaderInfoLog(s)}`); return s; };
    const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, '#version 300 es\nprecision highp float;\n' + vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, '#version 300 es\n' + COMMON + fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`${k}: ${gl.getProgramInfoLog(p)}`);
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = [gl.getUniformLocation(p, a.name), a.type]; }
    progs[k] = { p, u };
  }
  const set = (pr, o) => { for (const k in o) { const u = pr.u[k]; if (!u) continue; const v = o[k]; switch (u[1]) { case gl.FLOAT: gl.uniform1f(u[0], v); break; case gl.FLOAT_VEC2: gl.uniform2fv(u[0], v); break; case gl.FLOAT_VEC3: gl.uniform3fv(u[0], v); break; case gl.FLOAT_VEC4: gl.uniform4fv(u[0], v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u[0], false, v); break; case gl.FLOAT_MAT3: gl.uniformMatrix3fv(u[0], false, v); break; default: gl.uniform1i(u[0], v); } } };
  const buf = (data, target = gl.ARRAY_BUFFER, use = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, use); return b; };
  const attr = (i, n, stride, off, div = 0) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, off); gl.vertexAttribDivisor(i, div); };

  // a shape and the buffer its instances are written to
  const kinds = {};
  function kind(name, lod) {
    const id = name + lod; if (kinds[id]) return kinds[id];
    const v = new Float32Array(SHAPES[name](lod).v), vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    buf(v); attr(0, 4, 28, 0); attr(1, 3, 28, 16);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib); attr(2, 4, 44, 0, 1); attr(3, 4, 44, 16, 1); attr(4, 3, 44, 32, 1);
    gl.bindVertexArray(null);
    return (kinds[id] = { vao, ib, nv: v.length / 7, a: new Float32Array(44 * 64), n: 0, cap: 0 });
  }
  const push = (k, x, y, z, rot, w, h, ph, c) => { if ((k.n + 1) * 11 > k.a.length) { const b = new Float32Array(k.a.length * 2); b.set(k.a); k.a = b; } const o = k.n++ * 11, a = k.a; a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = rot; a[o + 4] = w; a[o + 5] = h; a[o + 6] = ph; a[o + 7] = 0; a[o + 8] = c[0]; a[o + 9] = c[1]; a[o + 10] = c[2]; };
  const send = (k) => { gl.bindBuffer(gl.ARRAY_BUFFER, k.ib); if (k.n * 11 > k.cap) { k.cap = k.a.length; gl.bufferData(gl.ARRAY_BUFFER, k.a, gl.DYNAMIC_DRAW); } else if (k.n) gl.bufferSubData(gl.ARRAY_BUFFER, 0, k.a, 0, k.n * 11); };

  const quadVao = gl.createVertexArray(); gl.bindVertexArray(quadVao); buf(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1])); attr(0, 2, 8, 0);
  const sparkVao = gl.createVertexArray(), sparkBuf = gl.createBuffer(); gl.bindVertexArray(sparkVao); gl.bindBuffer(gl.ARRAY_BUFFER, sparkBuf); attr(0, 4, 16, 0); gl.bindVertexArray(null);

  // ---------- the ground ----------
  let land = null, ground = null;
  function setLand(L) {
    land = L;
    const { nxv, nzv, CELL, hgt, col } = L, n = nxv * nzv, v = new Float32Array(n * 9);
    for (let j = 0; j < nzv; j++) for (let i = 0; i < nxv; i++) {
      const o = j * nxv + i, hl = hgt[i ? o - 1 : o], hr = hgt[i < nxv - 1 ? o + 1 : o], hu = hgt[j ? o - nxv : o], hd = hgt[j < nzv - 1 ? o + nxv : o], l = Math.hypot(hl - hr, 2 * CELL, hu - hd);
      v.set([i * CELL - MARGIN, hgt[o], j * CELL - MARGIN, (hl - hr) / l, (2 * CELL) / l, (hu - hd) / l, col[o * 3], col[o * 3 + 1], col[o * 3 + 2]], o * 9);
    }
    const dry = new Uint32Array((nxv - 1) * (nzv - 1) * 6), wet = []; let k = 0;
    const B = 36, blocks = [];
    for (let bj = 0; bj < nzv - 1; bj += B) for (let bi = 0; bi < nxv - 1; bi += B) { const from = k;
    for (let j = bj; j < Math.min(nzv - 1, bj + B); j++) for (let i = bi; i < Math.min(nxv - 1, bi + B); i++) { const a = j * nxv + i, q = [a, a + nxv, a + 1, a + 1, a + nxv, a + nxv + 1]; for (const x of q) dry[k++] = x; if (Math.min(hgt[a], hgt[a + 1], hgt[a + nxv], hgt[a + nxv + 1]) < 0) wet.push(...q); }
    blocks.push([(bi + B / 2) * CELL - MARGIN, (bj + B / 2) * CELL - MARGIN, from, k - from]); }
    if (ground) { gl.deleteBuffer(ground.vb); gl.deleteBuffer(ground.ib); gl.deleteBuffer(ground.wb); gl.deleteVertexArray(ground.vao); gl.deleteVertexArray(ground.wvao); }
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const vb = buf(v); attr(0, 3, 36, 0); attr(1, 3, 36, 12); attr(2, 3, 36, 24); const ib = buf(dry, gl.ELEMENT_ARRAY_BUFFER);
    const wvao = gl.createVertexArray(); gl.bindVertexArray(wvao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); attr(0, 3, 36, 0); const wb = buf(new Uint32Array(wet), gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null);
    ground = { vao, wvao, vb, ib, wb, n: dry.length, nw: wet.length, blocks };
    sorted = null; grassAt = null;
  }

  // ---------- which plants are drawn, and how finely ----------
  let sorted = null, grassAt = null, grassR = 34, detail = globalThis.matchMedia && matchMedia('(pointer: coarse)').matches ? 0.6 : 1;
  const eachKind = (fn) => { for (const id in kinds) fn(kinds[id], id); };
  function sortPlants(cam, fx, fz) {
    if (sorted && Math.hypot(sorted.x - cam[0], sorted.z - cam[2]) < 4 && sorted.fx * fx + sorted.fz * fz > 0.985) return;
    sorted = { x: cam[0], z: cam[2], fx, fz };
    eachKind((k, id) => { if (!/^(grass|bloom)/.test(id)) k.n = 0; });
    const CH = land.CH;
    for (const l of land.chunks.values()) {
      const cx = (Math.floor((l[0].x + 2000) / CH) + 0.5) * CH - 2000, cz = (Math.floor((l[0].z + 2000) / CH) + 0.5) * CH - 2000, dx = cx - cam[0], dz = cz - cam[2], d = Math.hypot(dx, dz);
      if (d > 760 || (d > 70 && (dx * fx + dz * fz) / d < 0.36)) continue; // too far, or behind
      const far = d > 125 * detail ? 2 : d > 48 * detail ? 1 : 0;
      for (const p of l) {
        if (d > 420 && (p.k === 'reed' || p.k === 'rock' || (p.k === 'shrub' && p.h < 1.3))) continue;
        push(kind(p.k, p.k === 'tree' || p.k === 'shrub' ? far : ['bare', 'fir', 'reed'].includes(p.k) ? Math.min(1, far) : 0), p.x, p.y, p.z, p.rot, p.w, p.h, p.x % 7, p.c);
        if (p.berry && d < 90) push(kind('berry', 0), p.x, p.y, p.z, p.rot, p.w, p.h, 0, p.c);
      }
    }
    eachKind((k, id) => { if (!/^(grass|bloom)/.test(id)) send(k); });
  }
  function sortGrass(cam) {
    if (grassAt && Math.hypot(grassAt[0] - cam[0], grassAt[1] - cam[2]) < 1.5) return;
    grassAt = [cam[0], cam[2]];
    const g = kind('grass', 0), b = kind('bloom', 0); g.n = b.n = 0;
    const D = 0.62, r = Math.ceil(grassR / D), i0 = Math.round(cam[0] / D), j0 = Math.round(cam[2] / D);
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      if (i * i + j * j > r * r) continue;
      const a = i0 + i, c = j0 + j, id = a * 131.7 + c * 77.3, x = (a + hsh(id, 1) - 0.5) * D, z = (c + hsh(id, 2) - 0.5) * D, t = land.groundAt(x, z), q = hsh(id, 3), y = land.heightAt(x, z);
      if (y < -0.12 || t === T.WATER || t === T.PAVE) continue;
      const wood = t === T.WOOD || t === T.OLD, share = t === T.MEADOW ? 0.95 : t === T.MARSH ? 0.8 : t === T.SCRUB ? 0.6 : wood ? 0.3 : t === T.LAWN ? 0.7 : 0.07;
      if (q > share || (land.snow && q > share * 0.35)) continue;
      const h = (t === T.MEADOW ? 0.42 + hsh(id, 4) * 0.5 : t === T.MARSH ? 0.5 + hsh(id, 4) * 0.5 : t === T.LAWN ? 0.09 : 0.2 + hsh(id, 4) * 0.25) * (land.biome <= 2 ? 0.45 : 1), cl = land.colour(t), s = 0.82 + hsh(id, 5) * 0.42;
      push(g, x, y, z, hsh(id, 6) * 6.28, t === T.LAWN ? 0.3 : 0.34, h, id % 7, [cl[0] * s, cl[1] * s, cl[2] * s]);
      if (!land.winter && (t === T.MEADOW ? hsh(id, 7) < (land.summer ? 0.16 : 0.08) : wood && land.season === 0 && hsh(id, 7) < 0.05)) { const fl = land.autumn ? FALLFLOWERS : FLOWERS; push(b, x + 0.1, y, z, hsh(id, 8) * 6, 0.16, h * 1.12, id % 7, fl[Math.floor(noise(x / 7, z / 7) * 3.99 * fl.length / 4 + hsh(id, 9) * 0.6) % fl.length]); }
    }
    send(g); send(b);
  }

  // ---------- the birds ----------
  const looks = new Map();
  function lookOf(def, twig = false) {
    const id = twig ? def.id + ':twig' : def; let k = looks.get(id); if (k) return k;
    const c = cutout(def, 256, !twig), tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c.canvas); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const m = c.mm / 1000;
    looks.set(id, (k = { tex, size: 256 * m, footX: c.footX * m, footY: c.footY * m, front: (c.front - c.footX) * m, fly: twig ? null : flier(def) }));
    return k;
  }
  // the bird on the wing, at its measured lengths: body, neck, bill, tail, and two wings that hinge at the shoulder.
  // The folded wing is measured from the bend to the tip; the spread wing's inner half is the game's own guess.
  function flier(def) {
    const a = def.art, G = layout(a), mm = 1 / G.u / 1000, L = G.rx * mm, rh = Math.max(G.ry * 0.82 * mm, L * 0.3), v = [];
    const back = hex(a.back), belly = hex(a.belly), wing = hex(a.wing || a.back), head = hex(a.head), tail = hex(a.tail || a.back), bill = hex(a.beakC || '#333333');
    const tri = (p, q, r, c, w = 0) => { for (const x of [p, q, r]) v.push(x[0], x[1], x[2], x[3] ?? w, c[0], c[1], c[2]); };
    const ball = (x, y, rx, ry, rz, top, bot) => { const { V, F } = ICO[1]; for (const f of F) { const P = f.map((k) => [x + V[k][0] * rx, y + V[k][1] * ry, V[k][2] * rz, 0]); tri(P[0], P[1], P[2], (V[f[0]][1] + V[f[1]][1] + V[f[2]][1]) / 3 > -0.12 ? top : bot); } };
    ball(0, 0, L, rh, rh, back, belly);
    const hr = G.hr * mm, nk = Math.min(G.neckL * mm, L * 2.4), tucked = a.shape === 'heron' ? 0.35 : 1, hx = L * 0.85 + nk * tucked + hr * 0.5, bl = G.bill * mm;
    if (nk > hr) ball(L * 0.8 + (nk * tucked) / 2, rh * 0.15, (nk * tucked) / 2 + hr, hr * 0.62, hr * 0.62, a.neckC ? hex(a.neckC) : back, belly);
    ball(hx, rh * 0.2, hr, hr * 0.95, hr * 0.92, head, head);
    for (let k = 0; k < 4; k++) { const an = k * 1.5708, b = hr * 0.24, f = (q) => [hx + hr * 0.8, rh * 0.15 + Math.sin(q) * b, Math.cos(q) * b]; tri(f(an), f(an + 1.5708), [hx + hr * 0.8 + bl, rh * 0.12, 0], bill); }
    const tl = G.tail * mm, tw = Math.max(L * 0.28, tl * 0.24), fk = a.tailFork ? 0.62 : 0.97;
    tri([-L * 0.75, 0, -tw * 0.5], [-L * 0.75, 0, tw * 0.5], [-L * 0.8 - tl * fk, 0, 0], tail); tri([-L * 0.75, 0, tw * 0.5], [-L * 0.8 - tl, 0, tw], [-L * 0.8 - tl * fk, 0, 0], tail); tri([-L * 0.75, 0, -tw * 0.5], [-L * 0.8 - tl * fk, 0, 0], [-L * 0.8 - tl, 0, -tw], tail);
    if (['heron', 'stork', 'ibis', 'crane', 'flamingo', 'shore'].includes(a.shape)) { const c = hex(a.legC || '#5a4a3c'), l = G.tars * mm * 1.15; tri([-L * 0.7, -rh * 0.3, -0.004], [-L * 0.7, -rh * 0.3, 0.004], [-L * 0.8 - tl * 0.6 - l, -rh * 0.2, 0], c); }
    const W = G.wingL * mm, arm = W * 0.72, ch = Math.max(W * 0.36, L * 0.5), tip = a.shape === 'raptor' || a.shape === 'crane' ? 0.6 : 0.22, dark = wing.map((x) => x * 0.8);
    for (const s of [-1, 1]) {
      const z0 = rh * 0.5 * s, z1 = (rh * 0.5 + arm) * s, z2 = (rh * 0.5 + arm + W * 0.86) * s, y = rh * 0.45, x = L * 0.45;
      const A = [x, y, z0, 0.2], B = [x + ch * 0.12, y, z1, 0.5], C = [x - ch, y, z0, 0.2], D = [x - ch * 0.9, y, z1, 0.5], E = [x - ch * 0.55, y, z2, 1], F = [x - ch * (0.55 + tip), y, z2 * 0.96, 1];
      tri(A, B, C, wing); tri(B, D, C, wing); tri(B, E, D, dark); tri(E, F, D, dark);
    }
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao); buf(new Float32Array(v)); attr(0, 4, 28, 0); attr(1, 3, 28, 16); gl.bindVertexArray(null);
    return { vao, n: v.length / 7 };
  }

  // ---------- one frame ----------
  // cam: { x, y, z, yaw, pitch, fov }. sky: { sun: [dir], deg, line (metres or null) }. birds: js/walkbirds.js's list, plus
  // whatever is flying over. sparks: Float32Array of x, y, z, brightness.
  let W = 0, H = 0, scale = 1, slow = 0, fast = 0;
  function resize() {
    const dpr = Math.min(1.6, window.devicePixelRatio || 1) * scale, w = Math.max(2, Math.round(canvas.clientWidth * dpr)), h = Math.max(2, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } W = w; H = h;
  }
  // a slow machine gets a coarser picture and shorter grass country, not a slideshow
  function pace(ms) { if (ms > 30) { slow++; fast = 0; } else { slow = Math.max(0, slow - 1); if (ms < 14) fast++; } if (slow > 45) { slow = 0; if (detail > 0.4) { detail -= 0.2; sorted = null; } else if (scale > 0.5) scale *= 0.8; else if (grassR > 16) { grassR -= 6; grassAt = null; } } }
  function mat(cam) {
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch), f = [sy * cp, sp, -cy * cp], r = [cy, 0, sy], u = [-sy * sp, cp, cy * sp], t = Math.tan(cam.fov / 2), as = W / H, n = 0.12, F = 1900, e = [cam.x, cam.y, cam.z], dot = (a) => a[0] * e[0] + a[1] * e[1] + a[2] * e[2], q = 1 / (t * as), p = 1 / t, z = (F + n) / (n - F), zz = (2 * F * n) / (n - F);
    const V = [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r), -dot(u), dot(f), 1], O = new Float32Array(16);
    for (let c = 0; c < 4; c++) { O[c * 4] = V[c * 4] * q; O[c * 4 + 1] = V[c * 4 + 1] * p; O[c * 4 + 2] = V[c * 4 + 2] * z + V[c * 4 + 3] * zz; O[c * 4 + 3] = -V[c * 4 + 2]; }
    return { vp: O, f, r, u, lens: [t * as, t] };
  }
  function draw(cam, sky, birds, sparks, time) {
    resize(); if (!land || gl.isContextLost()) return null;
    const m = mat(cam), e = [cam.x, cam.y, cam.z], day = skyAt(sky.deg), night = skyAt(-9), dark = clamp((2 - sky.deg) / 8, 0, 1);
    const line = sky.line == null ? -1e5 : sky.line, on = sky.line == null ? 0 : 1;
    const sh = { uVP: m.vp, uCam: e, uSun: sky.sun, uSunC: day.sun, uAmb: day.amb, uZen: day.zen, uHor: day.hor, uNZen: night.zen, uNHor: night.hor, uNAmb: night.amb, uLine: line, uLineK: on, uTime: time, uFog: land.biome === 10 ? 0.0011 : 0.0019 };
    const use = (k, o) => { const p = progs[k]; gl.useProgram(p.p); set(p, sh); if (o) set(p, o); return p; };
    sortPlants(e, m.f[0] / Math.hypot(m.f[0], m.f[2]), m.f[2] / Math.hypot(m.f[0], m.f[2])); sortGrass(e);
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    use('ground'); gl.bindVertexArray(ground.vao); ground.seen = 0;
    for (const [x, z, o, n] of ground.blocks) { const dx = x - cam.x, dz = z - cam.z, d = Math.hypot(dx, dz); if (d > 150 && (dx * m.f[0] + dz * m.f[2]) / d < 0.15 && Math.abs(cam.pitch) < 0.9) continue; ground.seen += n; gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_INT, o * 4); }
    const there = on ? clamp((cam.x - line + 50) / 66, 0, 1) : 1, gloom = Math.max(dark, 1 - there);
    use('thing', { uDark: gloom, uNear: 0 });
    eachKind((k, id) => { if (!k.n) return; const n = /^(grass|bloom)/.test(id) ? grassR : 0; set(progs.thing, { uNear: n }); gl.bindVertexArray(k.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, k.nv, k.n); });
    // birds on the wing are solid
    const seen = birds.map((b) => ({ b, d: Math.hypot(b.x - cam.x, b.y - cam.y, b.z - cam.z) })).filter((q) => { const b = q.b, dx = b.x - cam.x, dy = b.y - cam.y, dz = b.z - cam.z; return q.d < 420 && dx * m.f[0] + dy * m.f[1] + dz * m.f[2] > -1; }).sort((p, q) => q.d - p.d);
    use('wing');
    for (const { b } of seen) { if (!b.fly) continue; const k = lookOf(b.def), rate = clamp(34 * Math.pow(massOf(b.def), -0.27), 2.6, 60) * (b.style === 'hover' ? 2.4 : 1), fl = b.flap > 0.5 ? Math.sin(time * rate * 1.6 + b.seed) * 0.95 + 0.12 : b.flap > 0.05 ? -1.25 : 0.16;
      const vy = b.to && !b.foot ? clamp((b.to.y - b.from.y) / (b.dur * 9), -0.5, 0.5) * 0.7 : 0, n = Math.hypot(1, vy); set(progs.wing, { uP: [b.x, b.y, b.z], uF: [b.hx / n, vy / n, b.hz / n], uK: [fl, b.E * b.scale, b.bank || 0] }); gl.bindVertexArray(k.fly.vao); gl.drawArrays(gl.TRIANGLES, 0, k.fly.n); }
    use('sky', { uBasis: [m.r[0], m.r[1], m.r[2], m.u[0], m.u[1], m.u[2], m.f[0], m.f[1], m.f[2]], uLens: m.lens, uStars: gloom * gloom }); gl.bindVertexArray(quadVao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    if (ground.nw) { use('water'); gl.bindVertexArray(ground.wvao); gl.drawElements(gl.TRIANGLES, ground.nw, gl.UNSIGNED_INT, 0); }
    gl.depthMask(true); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    use('bird', { uTex: 0, uR: m.r }); gl.bindVertexArray(quadVao); gl.activeTexture(gl.TEXTURE0);
    for (const { b, d } of seen) { if (b.fly || d > 330) continue; const twig = b.at && b.at.twig && !b.to && b.def.art.perch === 'twig', k = lookOf(b.def, twig), z = b.E * b.scale, face = b.hx * m.r[0] + b.hz * m.r[2]; if (Math.abs(face) > 0.12) b.face = face > 0 ? 1 : -1; const s = b.face || 1;
      let x = b.x, zz = b.z, y = b.y; if (b.at && b.at.trunk != null && !b.to) { const q = s * (b.at.trunk + k.front * z) * 0.88; x -= m.r[0] * q; zz -= m.r[2] * q; const l = 0.4; x -= m.f[0] * l * 0.2; zz -= m.f[2] * l * 0.2; }
      b.px = x; b.pz = zz; // where it was drawn: what the walker looks at
      if (b.foot && !b.swim) y += Math.abs(Math.sin(b.walk)) * (b.hop ? 0.05 : 0.012) * z; if (b.song > 0) y += Math.abs(Math.sin(time * 11)) * 0.008 * z;
      set(progs.bird, { uP: [x, y, zz], uBox: [k.size * z, k.footX * z, k.footY * z, s] }); gl.bindTexture(gl.TEXTURE_2D, k.tex); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE);
    if (on) { use('dawn'); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    if (sparks && sparks.length) { use('spark', { uPx: H * 0.26, uC: [0.85, 1, 0.35] }); gl.bindVertexArray(sparkVao); gl.bindBuffer(gl.ARRAY_BUFFER, sparkBuf); gl.bufferData(gl.ARRAY_BUFFER, sparks, gl.DYNAMIC_DRAW); gl.drawArrays(gl.POINTS, 0, sparks.length / 4); }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null);
    return m;
  }
  function dispose() { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
  return { gl, setLand, draw, pace, dispose, get scale() { return scale; }, get detail() { return detail; }, get triangles() { let n = ground ? (ground.seen || 0) / 3 : 0; eachKind((k) => { n += (k.n * k.nv) / 3; }); return Math.round(n); } };
}
export { LAND_W, LAND_H };
