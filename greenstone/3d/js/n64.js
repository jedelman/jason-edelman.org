// The N64 look (Jason, 2026-12-01: "Honestly I'm imagining N64, my golden era"). It is a period of hardware, not
// any one game's art:
// - 240 lines, drawn into a small target with 4x multisampling (the console's coverage anti-aliasing), then
//   stretched to the screen with bilinear filtering, which is where the era's softness comes from.
// - Perspective-correct texturing and a depth buffer: no PS1 wobble, no affine warp. That's the N64's difference.
// - Tiny textures (32 by 32: the texture memory held 4 KB) read with the console's three-point filter, which blends
//   three texels instead of four, so the texels smear into soft triangles.
// - 16-bit colour: each channel cut to 5 bits with an ordered dither, then a small horizontal blur, after the video
//   interface's dedither filter, smooths the dither back out.
// - Vertex colours and a short linear fog that is the draw distance. Fog colour and sky meet at the horizon.
// Built after jedelman/shinjuku-megadungeon's src/ps1.js (the low-res target and blit), with its PS1 parts removed.
import * as THREE from 'three';

export const LINES = 240;
/** How much the dark is lifted, hers to choose (ui.js, 'Brightness'): 0 none, 0.5, 1. */
export const LIFT = { value: 0 };

// The three-point filter, from the N64's texture unit: of the four texels around a sample, use the triangle of three
// on the sample's side of the diagonal. Textures are set to NearestFilter so each texel arrives unblended.
const THREE_POINT = /* glsl */ `
uniform vec2 uTexSize;
vec4 n64Tex(sampler2D tex, vec2 uv) {
  vec2 p = uv * uTexSize - 0.5;
  vec2 f = fract(p);
  vec2 base = (floor(p) + 0.5) / uTexSize;
  vec2 dx = vec2(1.0 / uTexSize.x, 0.0), dy = vec2(0.0, 1.0 / uTexSize.y);
  vec4 a = texture2D(tex, base);
  vec4 b = texture2D(tex, base + dx);
  vec4 c = texture2D(tex, base + dy);
  vec4 d = texture2D(tex, base + dx + dy);
  return (f.x + f.y <= 1.0) ? a + f.x * (b - a) + f.y * (c - a) : d + (1.0 - f.x) * (c - d) + (1.0 - f.y) * (b - d);
}
`;

/** Give a material with a map the three-point filter (idempotent; chains any onBeforeCompile it already has). */
export function n64ify(material) {
  if (!material.map || material.userData.n64) return material;
  material.userData.n64 = true;
  const size = new THREE.Vector2(material.map.image.width, material.map.image.height);
  const prev = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = function (shader, renderer) {
    if (prev) prev.call(this, shader, renderer);
    shader.uniforms.uTexSize = { value: size };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${THREE_POINT}`)
      .replace('#include <map_fragment>', '#ifdef USE_MAP\n  diffuseColor *= n64Tex(map, vMapUv);\n#endif');
  };
  material.customProgramCacheKey = () => `${key}|n64`;
  material.needsUpdate = true;
  return material;
}

const BLIT = /* glsl */ `
uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uLift;
varying vec2 vUv;
float bayer(vec2 p) {
  int x = int(mod(p.x, 4.0)), y = int(mod(p.y, 4.0));
  int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return (float(m[x + y * 4]) + 0.5) / 16.0 - 0.5;
}
// One tap of the framebuffer as the console held it: 5 bits a channel, dithered on its own pixel grid.
vec3 tap(vec2 uv) {
  vec3 c = linearToOutputTexel(vec4(texture2D(uTex, uv).rgb, 1.0)).rgb;
  // Brightness, if she has asked for it: what's between black and a third comes up, most at a tenth; black stays black, and nothing over half moves. The hue's kept.
  if (uLift > 0.0) { float l = dot(c, vec3(0.3, 0.59, 0.11)), k = l / 0.11; c *= 1.0 + uLift * 0.13 * k * k * exp(2.0 - 2.0 * k) / max(l, 0.004); }
  c += bayer(floor(uv * uRes)) / 31.0;
  return floor(c * 31.0 + 0.5) / 31.0;
}
void main() {
  vec2 dx = vec2(0.6 / uRes.x, 0.0);
  vec3 c = tap(vUv) * 0.5 + tap(vUv - dx) * 0.25 + tap(vUv + dx) * 0.25;   // the video interface's soft dedither
  gl_FragColor = vec4(c, 1.0);
}
`;

export class N64Renderer {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.r.setPixelRatio(1);
    this.res = new THREE.Vector2(320, LINES);
    this.target = new THREE.WebGLRenderTarget(320, LINES, {
      samples: 4, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true,
    });
    this.blit = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: BLIT,
        uniforms: { uTex: { value: this.target.texture }, uRes: { value: this.res }, uLift: LIFT },
        depthTest: false, depthWrite: false,
      }),
    );
    this.blit.frustumCulled = false;
    this.blitScene = new THREE.Scene();
    this.blitScene.add(this.blit);
    this.blitCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  resize(w, h, camera) {
    this.r.setSize(w, h, false);
    const lw = Math.max(240, Math.round((LINES * w) / h));
    this.target.setSize(lw, LINES);
    this.res.set(lw, LINES);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  /** The programs for the first picture, made while the page is left free to move (the driver does it off to one side, where it can). Resolves when they're ready, or it's been long enough. */
  warm(scene, camera, most = 4000) {
    if (!this.r.extensions.has('KHR_parallel_shader_compile')) return Promise.resolve(); // it'd only be the same wait, sooner
    camera.updateMatrixWorld(); const F = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)), inIt = (o) => !o.isMesh || !o.frustumCulled || F.intersectsObject(o);
    scene.updateMatrixWorld();
    this.r.setRenderTarget(this.target); // (what they're made for is part of what they are)
    scene.onBeforeRender(this.r, scene, camera, this.target); // the sky has its own additions to make to them, on the first picture
    const seen = { traverse: (f) => scene.traverseVisible((o) => inIt(o) && f(o)), traverseVisible() {} }, made = this.r.compileAsync(seen, camera, scene); this.r.setRenderTarget(null);
    return Promise.race([made, new Promise((go) => setTimeout(go, most))]).catch(() => {});
  }

  render(scene, camera, clear) {
    this.r.setRenderTarget(this.target);
    this.r.setClearColor(clear, 1);
    this.r.clear();
    this.r.render(scene, camera);
    this.r.setRenderTarget(null);
    this.r.render(this.blitScene, this.blitCam);
  }
}
