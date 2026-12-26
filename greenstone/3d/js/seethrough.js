// From jedelman/street-smarts, public/sparrow/seethrough.js at 61da0fe (MIT, Jason Edelman). Changed here: the thinning
// is the renderer's own four samples a pixel (alpha to coverage) in place of a screen-door dither, which at 240 lines
// looked like a fault in the picture to three newcomers out of three (2026-12-24).
// See-through: whatever stands between the camera and the sparrow thins out, rather than the camera being shoved
// in front of it. The camera keeps its place on its boom (no more jumps when a wall, a curb or a porch post crosses
// the line), and the surfaces in the way turn translucent by their normals: a face turned square to the camera
// all but vanishes, one seen edge-on stays, so a wall in front of you reads as the outline of a building.
//
// Translucency is by coverage: a surface kept by half covers half of each pixel's samples, so it needs no sorting and
// keeps depth.
// It applies inside a cone from the camera to the sparrow (a clear circle on screen around you) and to anything
// almost touching the lens. Surfaces lying flat below the sparrow (a walk, a step, a floor) never thin: they're
// what you stand on, not what's in the way. Shadows aren't affected: the depth pass doesn't run this.
import * as THREE from "three";

/** Shared uniforms: main.js updates them once a frame (update below). */
export const see = {
  uSeeAt: { value: new THREE.Vector3() }, // the sparrow's head, in view space
  uSeeUp: { value: new THREE.Vector3(0, 1, 0) }, // world up, in view space
  uSeeOn: { value: 0 },
  uSeeR: { value: Math.tan(THREE.MathUtils.degToRad(17)) }, // the clear circle's angular radius
  uSeeKeep: { value: [new THREE.Vector4(), new THREE.Vector4()] }, // who else has to be seen, in view space: the middle of it, and how big it is (0: nobeast)
  uSeeSpan: { value: new THREE.Vector2() }, // and how far from the middle of it a part of it can stand
  uSeeCut: { value: 0 }, // how much of the way from the lens to her is cleared right across the picture: nearly all of it when there's no room and the lens has come in close, into a wall or past it; the near half in a fight in the open
  uSeeNear: { value: 1 }, // how much sooner a thing by the lens goes, out in the open
  uSeeHug: { value: 0 }, // she's up against a wall with the lens on the far side of it: it's cut right up to her
  uSeeRing: { value: 0 }, // in a fight under a roof: how wide a round of the floor at her feet has to be seen (where the next blow lands is drawn there). 0: none of it
  uSeeWall: { value: new THREE.Vector4(0, 0, 0, 1e3) }, // the side of the room the lens is out beyond, if it is (which way's out, in view space, and how far off): all that's out there goes, and the wall with it, as a doll's house has no front
  uSeeWhole: { value: new THREE.Vector4() }, // whoever's to be drawn whole, whatever he's in front of: a captain she's beaten, till he's had his say. Where his meshes stand, in view space, and how far apart (0: nobeast)
  uVeil: { value: 1 }, // 0 in a scene: whoever stands in front there was put there
  uOwn: { value: 0 }, // how far a beast is seen by its own light: none of it by day
};

const VERT = "\nvarying vec3 vSeeView;";
const FRAG = `
varying vec3 vSeeView;
uniform vec3 uSeeAt, uSeeUp;
uniform float uSeeOn, uSeeR, uSeeCut, uSeeRing, uSeeNear, uSeeBuilt, uSeeHeap, uSeeHug;
uniform vec2 uSeeLens;
uniform vec4 uSeeKeep[2], uSeeWall;
float seeKept = 1.0, seeInk = 0.0;
// How far in the way of a point this is: 1 in the middle of the clear circle round it, 0 outside, beyond it, or behind the lens.
// The circle draws in as it comes up to the point (to pinch of itself), or a wall she's only standing beside has a hole in it.
float seeCone(vec3 at, float r, float soft, float gap, float pinch) {
  float tz = length(at); vec3 dir = at / max(tz, 1e-4); float along = dot(vSeeView, dir), rr = max(along, 0.0) * r * clamp((tz - along) / 2.6, pinch, 1.0);
  return (1.0 - smoothstep(rr * soft, rr, length(vSeeView - dir * along))) * (1.0 - smoothstep(tz - gap - 0.3, tz - gap, along)) * step(0.0, along);
}
// Right over her there's nothing at all. She's never looked at through anything: a wall, a desk, a friend, and it didn't matter that it was a quarter
// there or that it was only the one, she was a ghost behind it (Jason, 12-26). Her own shape, and a little round it, is left out of whatever's nearer.
float seeOver(float d) {
  vec3 v = vSeeView / max(d, 1e-4), a = uSeeAt - uSeeUp * 0.62, b = uSeeAt + uSeeUp * 0.4; float za = dot(a, v), zb = dot(b, v); vec3 p = a - v * za, q = b - v * zb - p;
  float t = clamp(-dot(p, q) / max(dot(q, q), 1e-5), 0.0, 1.0), z = mix(za, zb, t);
  return (1.0 - smoothstep(0.3, 0.4, length(p + q * t))) * (1.0 - smoothstep(z - 0.34, z - 0.24, d));
}
// Is it in front of the floor round her feet? The line of sight is run on down to the level she's standing on, to see where it comes out.
float seeFloor(float d) {
  vec3 foot = uSeeAt - uSeeUp * 0.78, dir = vSeeView / max(d, 1e-4); float dn = dot(dir, uSeeUp), t = dn < -1e-3 ? dot(foot, uSeeUp) / dn : 0.0;
  return smoothstep(0.1, 0.3, t - d) * (1.0 - smoothstep(uSeeRing * 0.85, uSeeRing * 1.1, length(dir * t - foot)));
}
`;
// How much of a surface to keep, from 1 (all of it) down: `fade` says how far it's in the way, its normal how much.
// A quarter of a wall is always left across the circle: with none, two players out of three took it for a way through,
// and walked at it (2026-12-25).
const TEST = `
if (uSeeOn > 0.5) {
  vec3 seeN = normalize(cross(dFdx(vSeeView), dFdy(vSeeView))); // the face's own normal, for any material
  bool seeLeaf = uSeeLens.y > 1.0; float seeNear = seeLeaf ? 1.0 : 1.0 + (uSeeNear - 1.0) * (1.0 + 2.0 * uSeeBuilt) + 1.2 * uSeeHeap * step(0.05, uSeeRing); // (a crown she's standing in goes right up to her, and all round; and out in the open it's sticks and posts that get in the lens, a dead tree's arms, a ramp's legs: they go two paces off; and in a fight under a roof, a bin's heap of grain)
  float seeD = length(vSeeView), seeFade = seeCone(uSeeAt, uSeeR, 0.5, seeLeaf ? -0.35 : mix(0.35, -0.05, uSeeHug), seeLeaf ? 1.0 : 0.5);
  for (int i = 0; i < 2; i++) if (uSeeKeep[i].w > 0.0) seeFade = max(seeFade, seeCone(uSeeKeep[i].xyz, (uSeeKeep[i].w + (seeLeaf ? 0.6 : 0.3)) / max(length(uSeeKeep[i].xyz), 1.0), 0.6, seeLeaf ? -0.35 : uSeeKeep[i].w, seeLeaf ? 1.0 : 0.6));
  if (uSeeRing > 0.05) seeFade = max(seeFade, seeFloor(seeD));
  float seeLens = max(1.0 - smoothstep(uSeeLens.x * seeNear, uSeeLens.y * seeNear, seeD), step(0.01, uSeeCut) * (1.0 - smoothstep(0.78 * uSeeCut, uSeeCut, dot(vSeeView, uSeeAt) / dot(uSeeAt, uSeeAt))));
  float seeFlatBelow = step(0.75, abs(dot(seeN, uSeeUp))) * step(dot(vSeeView - uSeeAt, uSeeUp), mix(0.2, -0.55, max(max(smoothstep(0.5, 0.8, uSeeCut), step(0.05, uSeeRing)), uSeeBuilt * smoothstep(0.05, 0.2, uSeeCut)))); // (the top of a bin, or a heap of grain, is no floor of hers)
  if (dot(vSeeView, uSeeWall.xyz) > uSeeWall.w && (abs(dot(seeN, uSeeUp)) < 0.75 || dot(vSeeView - uSeeAt, uSeeUp) > -0.55)) discard;
  seeFade *= 1.0 - seeFlatBelow;
  float seeFacing = abs(dot(seeN, vSeeView / max(seeD, 1e-4))), seeThin = (1.0 - seeFacing) * (1.0 - seeFacing);
  float seeKeep = mix(1.0, mix(0.3, 1.0, seeThin), seeFade);
  seeKeep = min(seeKeep, mix(1.0, mix(0.1, 1.0, seeThin), seeLens * (1.0 - seeFlatBelow))); // what's almost on the lens goes altogether
  seeKeep *= 1.0 - max(seeLens, smoothstep(0.1, 0.6, seeFade)) * uSeeBuilt * smoothstep(0.25, 0.45, abs(dot(seeN, uSeeUp))) * smoothstep(0.15, 0.4, dot(vSeeView - uSeeAt, uSeeUp)); // so does a roof or an upper floor, over her head: there's no walking into one, and a quarter of it was a grey blade right across the yard (12-26)
  if (seeLeaf) seeKeep *= (1.0 - seeLens) * (1.0 - 0.8 * seeFade); // leaves go altogether, this near the lens or in the way: a tree's crown is a place to look out of, and nobeast takes a gap in it for a door
  float seeClear = 1.0 - seeOver(seeD) * (1.0 - seeFlatBelow); seeKeep *= seeClear;
  if (seeKeep < 0.13) discard;
  seeKept = seeKeep; seeInk = seeClear * seeFade * (1.0 - seeLens) * (uSeeRing > 0.05 ? 0.45 : 1.0);
}
`;
// And what's drawn on it stays: the joints of a wall, the grain of a board, inked across what's behind it. It's a wall being looked through.
const INK = (tex) => `
#ifdef USE_MAP
  if (seeInk > 0.05) seeKept = max(seeKept, seeInk * 0.8 * (1.0 - smoothstep(0.04, 0.22, dot(${tex}(map, vMapUv).rgb, vec3(0.333)))));
#endif
`;

const LENS = new THREE.Vector2(0.35, 0.9);
/** Make a material see-through; material.userData.lens = Vector2(gone, whole) says how near the lens it starts to go (idempotent; chains any onBeforeCompile it already has). */
export function seeThrough(material) {
  if (!material || material.userData.see) return material;
  material.userData.see = true;
  if (!material.transparent) material.alphaToCoverage = true;
  const prev = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = function (shader, renderer) {
    if (prev) prev.call(this, shader, renderer);
    Object.assign(shader.uniforms, see, { uSeeLens: { value: this.userData.lens || LENS }, uSeeBuilt: { value: this.userData.built || 0 }, uSeeHeap: { value: this.userData.heap || 0 } });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>${VERT}`)
      .replace("#include <project_vertex>", "#include <project_vertex>\nvSeeView = mvPosition.xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>${FRAG}`)
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>${TEST}`)
      .replace("#include <dithering_fragment>", `#include <dithering_fragment>${INK(shader.fragmentShader.includes("n64Tex(") ? "n64Tex" : "texture2D")}gl_FragColor.a *= seeKept;`);
  };
  // Programs are cached by this key: keep the material's own (its onBeforeCompile's source) and mark ours.
  material.customProgramCacheKey = () => `${key}|see17`;
  material.needsUpdate = true;
  return material;
}

// ---------------------------------------------------------------- beasts
// A beast that stands between the lens and her, or that the lens is in, thins the same way, but the whole of it at once:
// a friend with a round hole in him is worse than a friend who's in the way. It's worked out for each corner of him from
// where he stands (his mesh's own origin, on the ground between his feet), so beasts can share a material and nobody has
// to be told who's in front of whom. Something that isn't where its origin is (Ninefold's coils, the Rat King's ring)
// goes by the clear circle too. Whoever she's locked on to, and whoever's winding up a blow, is never less than half
// there, and whoever's in front of *them* thins as well. Her own isn't ever touched. And a captain she has beaten is whole, every part of him, till
// he's done with: at 'Spare Hollowhorn' there was nothing of him but two orange eyes and a necklace of pots (12-26).
const VEIL_VERT = `
varying vec3 vSeeView; varying float vVeil;
uniform vec3 uSeeAt, uSeeUp; uniform float uSeeOn, uVeil, uTall; uniform vec4 uSeeKeep[2], uFeet, uRoot, uSeeWhole; uniform vec2 uSeeSpan;
// Is a beast standing at o (h high, r wide) in the way of a point of this size? However near to it: Chatterjack comes down right on top of her, and he was all there was of her (12-26).
float veilOver(vec3 at, float wide, float drop, vec3 o, float h, float r) {
  vec3 A = at - uSeeUp * dot(at, uSeeUp), B = o - uSeeUp * dot(o, uSeeUp); float L = max(length(A), 0.05), t = dot(B, A) / (L * L), y = dot(at, uSeeUp) * clamp(t, 0.0, 1.0), f = dot(o, uSeeUp);
  float side = length(B - A * clamp(t, 0.0, 1.0)), rr = r + wide * clamp(t, 0.0, 1.0);
  return (1.0 - smoothstep(rr, rr + 0.3, side)) * (1.0 - smoothstep(L - 0.3, L - 0.1, t * L)) * step(-0.3, t * L)
    * (1.0 - smoothstep(h, h + 0.35, y - drop * clamp(t, 0.0, 1.0) - f)) * smoothstep(-0.7, -0.2, y - f);
}
`;
const VEIL = `
vSeeView = mvPosition.xyz; vVeil = 1.0;
if (uSeeOn > 0.5 && uVeil > 0.5) {
  vec3 o = (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float z = length(uFeet.w > 0.5 ? modelViewMatrix[2].xyz : modelViewMatrix[1].xyz), h = uTall * z, r = 0.3 * z, hers = 0.0, keep = 0.0;
  #ifndef USE_SKINNING
    if (uRoot.w > 0.0) { o = uRoot.xyz; h = uRoot.w; r = 0.3 * h / uTall; } else o -= uFeet.w > 0.5 ? uSeeUp * uFeet.y * z + modelViewMatrix[2].xyz * uFeet.z : uSeeUp * h * 0.6; // something in its hand, or on its head, or its eyes: it goes just as whoever has it goes
  #endif
  for (int i = 0; i < 2; i++) if (uSeeKeep[i].w > 0.0) { if (length(o + uSeeUp * uSeeKeep[i].w * 1.1 - uSeeKeep[i].xyz) < (i == 0 ? uSeeSpan.x : uSeeSpan.y)) keep = 1.0; else hers = max(hers, 0.8 * veilOver(uSeeKeep[i].xyz, uSeeKeep[i].w * 0.6, uSeeKeep[i].w * 0.5, o, h, r)); }
  hers = max(hers, veilOver(uSeeAt, 0.3, 0.6, o, h, r));
  vec3 aside = o - uSeeUp * dot(o, uSeeUp); if (dot(aside, uSeeAt) > 0.0) hers = max(hers, 1.0 - smoothstep(1.1, 1.8, length(aside) - r)); // and one that stands right up against the lens, whatever's behind it (the hedgehog on the steps was the whole picture, and so was the fox himself, 12-26)
  vVeil = mix(1.0, mix(0.27, 0.6, keep), hers); if (uSeeWhole.w > 0.0) { vec3 w = o - uSeeWhole.xyz; float u = dot(w, uSeeUp); if (abs(u) < 3.0 && length(w - uSeeUp * u) < uSeeWhole.w) vVeil = 2.0; } // (his horns and his eyes with him, that are up over where he stands)
}
`;
const VEIL_TEST = `
if (uSeeOn > 0.5 && vVeil < 1.5) {
  float k = vVeil; if (uVeil > 0.5 && uLong > 0.0) k = min(k, mix(1.0, 0.4, seeCone(uSeeAt, uSeeR * uLong, 0.55, 0.45, 1.0)));
  k *= smoothstep(uSeeLens.x, uSeeLens.y, length(vSeeView)); // the lens is in it, or nearly
  if (uVeil > 0.5) k *= 1.0 - seeOver(length(vSeeView));
  if (k < 0.13) discard;
  seeKept = k;
}
`;
// And a beast has a little light of its own to be seen by, where the sky gives next to none: under the ground, and at night.
// Black on black, she was hit by things she couldn't see (12-26). It's a floor and not a lamp: its own colours, never darker
// than this however deep the dark or the fog, and a thin edge to tell it from what's behind it, of its own colour and a little
// cold (all cold, it was blue ribbon round a red squirrel; and the Ninefold, whose coils turn whole faces to it, gets hardly
// any). Where a lamp's on it, the lamp has it; and by day there's none of this, to the last pixel (a loop of one turn: weather.js says why).
const OWN = `
for (int once = 0; once < 1 && uOwn > 0.0; once++) {
  float edge = 1.0 - abs(dot(normal, normalize(vViewPosition))), up = 0.5 + 0.5 * dot(normal, uSeeUp);
  vec3 hue = mix(vec3(0.55, 0.8, 1.0), diffuseColor.rgb / max(max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), 0.08), 0.7);
  vec3 own = diffuseColor.rgb * (0.07 + 0.09 * up) + vec3(0.0039, 0.0056, 0.007) + hue * uEdge * smoothstep(0.5, 0.95, edge) * (0.35 + 0.65 * up);
#ifdef USE_FOG
  if (vBeast > 1.5) own *= 0.6; // (under the red sky, his crew: they've the fires' light on them and no more, and she and her friends stand out from them; weather.js knows who's whose)
#endif
  gl_FragColor.rgb = max(gl_FragColor.rgb, uOwn * (1.0 - smoothstep(10.0, 26.0, length(vViewPosition))) * own);
}
`;
const lit = (material, long) => {
  if (!material.isMeshLambertMaterial || material.userData.lit) return; material.userData.lit = true;
  const prev = material.onBeforeCompile, key = material.customProgramCacheKey;
  material.onBeforeCompile = function (shader, renderer) {
    prev.call(this, shader, renderer); shader.uniforms.uOwn = see.uOwn; shader.uniforms.uEdge = long ? FAINT : THIN;
    shader.fragmentShader = `uniform float uOwn, uEdge;\n${shader.fragmentShader.replace("#include <fog_fragment>", `#include <fog_fragment>${OWN}`)}`;
  };
  material.customProgramCacheKey = () => `${key.call(material)}|own4`; material.needsUpdate = true;
};
const NEAR = new THREE.Vector2(0.55, 1.35), THIN = { value: 0.24 }, FAINT = { value: 0.06 };
/** A beast's material: it thins when it's in the way. userData.veil = { tall, long, off } says how high it is at size 1, how much of the clear circle cuts it as well (0 for a beast that stands where its origin is), and off for hers. */
export function veil(material, o = {}) {
  if (!material || material.userData.veil) return material;
  if (material.userData.see) { material.userData.veil = { ...o, root: null }; lit(material, o.long); return material; } // it's a wall as well, and thins as one
  const own = (material.userData.veil = { tall: 1.3, long: 0, ...o });
  material.userData.plain = [material.onBeforeCompile, material.customProgramCacheKey]; // (as it was, for another to wear)
  if (!material.transparent) material.alphaToCoverage = true;
  const prev = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = function (shader, renderer) {
    if (prev) prev.call(this, shader, renderer);
    Object.assign(shader.uniforms, see, { uSeeOn: own.off ? NONE : see.uSeeOn, uSeeLens: { value: NEAR }, uTall: { value: own.tall }, uLong: { value: own.long }, uFeet: { value: own.feet || NOFEET }, uRoot: own.root || NOROOT });
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>${VEIL_VERT}`).replace("#include <project_vertex>", `#include <project_vertex>${VEIL}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>${FRAG}varying float vVeil; uniform float uVeil, uLong;\n`)
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>${VEIL_TEST}`)
      .replace("#include <dithering_fragment>", "#include <dithering_fragment>\ngl_FragColor.a *= seeKept;");
  };
  material.customProgramCacheKey = () => `${key}|veil8`;
  material.needsUpdate = true;
  lit(material, own.long);
  return material;
}
const NONE = { value: 0 }, NOFEET = new THREE.Vector4(0, 0, 0, 0), NOROOT = { value: NOFEET }; // (root: where whoever has it stands, in view space, and how high it is: main.js keeps it. feet: how far down from it, and back, the beast it's part of stands. Eyes that shine have a material of their own, and must go just when he does)

/** Materials that are drawn to depth (not a decal or a glow laid over something): the ones worth thinning. */
export function solid(material) {
  if (!material) return false;
  if (material.blending === THREE.AdditiveBlending) return false;
  return !material.transparent || material.alphaTest > 0;
}

const _v = new THREE.Vector3();
/** Once a frame, after the camera has moved: where the sparrow is, seen from it, and how much of the way to her is cleared (0 to 1), how much of the floor round her feet, and how much sooner what's by the lens goes, whether she's right up against what's in the way, and the side of the room the lens is out beyond: { on, out, at }, which way's out and a point on it. */
export function update(camera, head, on, cut = 0, ring = 0, near = 1, hug = 0, wall = null) {
  see.uSeeOn.value = on ? 1 : 0; see.uSeeCut.value = cut; see.uSeeRing.value = ring; see.uSeeNear.value = near; see.uSeeHug.value = hug;
  if (!on) return;
  camera.updateMatrixWorld();
  see.uSeeAt.value.copy(head).applyMatrix4(camera.matrixWorldInverse);
  see.uSeeUp.value.copy(_v.set(0, 1, 0)).transformDirection(camera.matrixWorldInverse);
  if (wall?.on) { const off = _v.copy(wall.at).sub(camera.position).dot(wall.out); _v.copy(wall.out).transformDirection(camera.matrixWorldInverse); see.uSeeWall.value.set(_v.x, _v.y, _v.z, off); } else see.uSeeWall.value.set(0, 0, 0, 1e3);
}
/** Who else has to be seen: up to two of { pos, tall, r }, whether beasts thin at all, and the sky's light (a HemisphereLight), for how much of their own they need, and who's whole ({ at, r }: about where the meshes of him stand). Just before the picture's drawn. */
export function mind(camera, beasts, on = true, sky = null, whole = null) {
  if (whole) { _v.copy(whole.at).applyMatrix4(camera.matrixWorldInverse); see.uSeeWhole.value.set(_v.x, _v.y, _v.z, whole.r); } else see.uSeeWhole.value.w = 0;
  see.uVeil.value = on ? 1 : 0; if (sky) { const c = sky.color; see.uOwn.value = (1 - THREE.MathUtils.smoothstep((0.21 * c.r + 0.72 * c.g + 0.07 * c.b) * sky.intensity, 0.3, 0.72)) * (1 + 0.6 * THREE.MathUtils.smoothstep(c.r / (c.g + 0.01), 1.8, 2.8)); } // (day's 1.2 or more, and a clear night 0.42)
  for (let i = 0; i < 2; i++) {
    const b = beasts[i], v = see.uSeeKeep.value[i]; if (!b) { v.w = 0; continue; }
    _v.set(b.pos.x, b.pos.y + (b.tall || 1) * 0.55, b.pos.z).applyMatrix4(camera.matrixWorldInverse); v.set(_v.x, _v.y, _v.z, Math.max(0.45, (b.tall || 1) * 0.5));
    see.uSeeSpan.value.setComponent(i, Math.max(0.5, (b.r || 0) * 1.5));
  }
}
