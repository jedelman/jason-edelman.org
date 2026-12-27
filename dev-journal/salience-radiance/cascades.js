// Radiance cascades in 2D: real light, with soft shadows, for anything drawn on a flat page. WebGL2, no dependencies.
//
// Near a thing you need many places and few directions; far from it, few places and many directions. So light is
// gathered in rings. Ring 0 is dense probes looking a pixel or so in 4 directions. Each ring out has half the probes
// per side, 4x the directions and 4x the reach, so every ring costs the same number of rays. The rings are then folded
// inward, farthest first. Cost depends on the pixels, not on how many lights there are.
//
// Written from the method in Osborne & Sannikov 2024 (arXiv:2408.14425, eq. 12 and section 2.5). See README.md.
//
//   const rc = createCascades(gl, { width, height });
//   rc.light(sceneTexture, { sky: [0,0,0], sun: { color: [1,.8,.5], angle: 0.6, width: 0.05 } });
//   // rc.texture now holds the mean light arriving at each point, linear RGB, with a = 0 inside walls.
//   // Read it as: vec4 s = texture(light, uv * uvScale); vec3 L = s.rgb / max(s.a, 1e-3);
//
// The scene texture is width x height, linear RGB, and means one of two things:
//   mode 'solid' (default)  a > 0.5 is a wall. rgb is the light its surface gives off (black = a plain wall).
//   mode 'soft'             a is fog, smoke, a crowd: extinction per pixel. rgb is light given off per pixel of depth.
//                           Needs a complete mip chain: call gl.generateMipmap after drawing it.

const VERT = `#version 300 es
void main(){ gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1., 0, 1); }`;

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp usampler2D;
`;

// Each solid pixel starts as its own nearest wall; everything else starts with none.
const SEED = HEAD + `uniform sampler2D scene; out uvec4 o;
void main(){ ivec2 c = ivec2(gl_FragCoord.xy); o = texelFetch(scene, c, 0).a > .5 ? uvec4(c, 0, 1) : uvec4(65535u); }`;

// Jump flood: ask eight neighbours, at shrinking distances, whose nearest wall is nearer.
const FLOOD = HEAD + `uniform usampler2D seeds; uniform int jump; out uvec4 o;
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy), size = textureSize(seeds, 0); uvec2 best = uvec2(65535u); float bd = 1e20;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    ivec2 q = c + ivec2(x, y) * jump;
    if (any(lessThan(q, ivec2(0))) || any(greaterThanEqual(q, size))) continue;
    uvec2 s = texelFetch(seeds, q, 0).xy; if (s.x == 65535u) continue;
    vec2 v = vec2(ivec2(s) - c); float d = dot(v, v); if (d < bd) { bd = d; best = s; }
  }
  o = uvec4(best, 0, 1);
}`;

// Walk a straight line from a to b. Returns the light met on the way, and in .a how much gets through.
const TRACE_SOLID = `
uniform usampler2D seeds; uniform sampler2D walls;
vec4 trace(vec2 a, vec2 b) {
  vec2 d = b - a; float len = length(d), t = 0.; if (len < 1e-4) return vec4(0, 0, 0, 1);
  d /= len; vec2 size = vec2(textureSize(seeds, 0)), inv = 1. / (abs(d) + 1e-9);
  for (int i = 0; i < 512; i++) {
    if (t >= len) break;
    vec2 p = a + d * t;
    if (any(lessThan(p, vec2(0))) || any(greaterThanEqual(p, size))) {      // off the page: come in, or never will
      vec2 gap = max(max(-p, p - size), 0.), toward = step(p, vec2(0)) - step(size, p);
      if ((gap.x > 0. && d.x * toward.x <= 0.) || (gap.y > 0. && d.y * toward.y <= 0.)
          || (toward.x != 0. && d.x * toward.x <= 0.) || (toward.y != 0. && d.y * toward.y <= 0.)) break;
      t += max(gap.x * inv.x, gap.y * inv.y) + 1e-3; continue;
    }
    ivec2 c = ivec2(p); uvec2 s = texelFetch(seeds, c, 0).xy;
    if (s.x == 65535u) break;                                               // no walls anywhere
    if (ivec2(s) == c) return vec4(texelFetch(walls, c, 0).rgb, 0);
    float safe = distance(vec2(s), vec2(c)) - 1.4143;                       // empty for sure this far
    if (safe > 1.) t += safe;
    else { vec2 e = (vec2(c) + step(vec2(0), d) - p) * sign(d) * inv; t += max(min(e.x, e.y), 0.) + 1e-3; }  // next pixel
  }
  return vec4(0, 0, 0, 1);
}
`;
const TRACE_SOFT = `
uniform float mip;
vec4 trace(vec2 a, vec2 b) {
  vec2 d = b - a, size = vec2(textureSize(scene, 0)); float len = length(d); if (len < 1e-4) return vec4(0, 0, 0, 1);
  int n = int(ceil(len / exp2(mip))); float ds = len / float(n), through = 1.; vec3 light = vec3(0);
  for (int i = 0; i < n && through > .002; i++) {
    vec2 p = a + d * (float(i) + .5) / float(n);
    if (any(lessThan(p, vec2(0))) || any(greaterThanEqual(p, size))) continue;
    vec4 s = textureLod(scene, p / size, mip); float T = exp(-s.a * ds);
    vec3 e = s.rgb + s.a * scatter(p);
    light += through * e * (s.a > 1e-4 ? (1. - T) / s.a : ds); through *= T;
  }
  return vec4(light, through);
}
`;

// What each wall pixel gives back: light landing on its face, square-on counting most. Sixteen short rays out from the face,
// each carried on by ring 2 of the last frame. A wall one pixel thick has two faces and no way to say which, so it gives nothing.
const GLOW = HEAD + `
uniform sampler2D scene, ring, albedo; uniform ivec2 grid; uniform float spacing, base, bounce; uniform bool tinted; out vec4 o;
${TRACE_SOLID}
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy), size = textureSize(scene, 0); vec4 self = texelFetch(scene, c, 0); o = self; if (self.a <= .5) return;
  vec2 n = vec2(0); for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
    ivec2 q = c + ivec2(x, y); if (any(lessThan(q, ivec2(0))) || any(greaterThanEqual(q, size)) || texelFetch(scene, q, 0).a <= .5) n += vec2(x, y); }
  bool open[4]; for (int i = 0; i < 4; i++) { ivec2 q = clamp(c + (i < 2 ? ivec2(1 - 2 * i, 0) : ivec2(0, 5 - 2 * i)), ivec2(0), size - 1); open[i] = texelFetch(scene, q, 0).a <= .5; }
  if (dot(n, n) < 1. || (open[0] && open[1]) || (open[2] && open[3])) return; n = normalize(n); vec2 p = vec2(c) + .5; ivec2 q = c;
  for (int i = 0; i < 3 && texelFetch(seeds, clamp(q, ivec2(0), size - 1), 0).xy == uvec2(q); i++) { p += n * .75; q = ivec2(floor(p)); }
  if (any(lessThan(q, ivec2(0))) || any(greaterThanEqual(q, size)) || texelFetch(scene, q, 0).a > .5) return;   // buried
  ivec2 probes = grid / 4; vec3 got = vec3(0); float all = 0.;
  for (int k = 0; k < 16; k++) {
    float angle = 6.28318530718 * (float(k) + .5) / 16.; vec2 d = vec2(cos(angle), sin(angle)); float w = dot(d, n); if (w <= 0.) continue;
    vec4 near = trace(p, p + d * base * 5.); all += w; got += w * near.rgb;
    if (near.a > 0.) got += w * near.a * texture(ring, (vec2(ivec2(k % 4, k / 4) * probes) + clamp(p / (spacing * 4.), vec2(.5), vec2(probes) - .5)) / vec2(grid)).rgb;
  }
  o.rgb += bounce * (tinted ? texelFetch(albedo, c, 0).rgb : vec3(1)) * got / all;
}`;

const cascade = (mode, fix) => HEAD + `
uniform sampler2D scene, upper, last, albedo;
uniform int level, levels; uniform ivec2 grid; uniform float spacing, base, bounce; uniform bool tinted;
uniform vec3 sky, sunColor; uniform vec2 sunShape; out vec4 o;
const float TAU = 6.28318530718;
vec3 scatter(vec2 p) { return bounce > 0. ? bounce * (tinted ? texture(albedo, p / vec2(textureSize(scene, 0))).rgb : vec3(1)) * texture(last, p / (vec2(grid) * spacing)).rgb : vec3(0); }
${mode === 'soft' ? TRACE_SOFT : TRACE_SOLID}
vec3 heavens(float angle) {                                                 // what a ray meets once it's off the page
  float d = abs(mod(angle - sunShape.x + TAU * .5, TAU) - TAU * .5) / sunShape.y; return sky + sunColor * exp(-d * d);
}
vec4 over(vec4 near, vec4 far) { return vec4(near.rgb + near.a * far.rgb, near.a * far.a); }
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy); int side = 1 << level; ivec2 probes = grid / side, tile = at / probes, probe = at % probes;
  float gap = spacing * float(side), pow4 = float(side * side), t0 = base * (pow4 - 1.) / 3., t1 = t0 + base * pow4;
  vec2 p = (vec2(probe) + .5) * gap; int first = (tile.x + tile.y * side) * 4; float count = 4. * pow4; vec4 sum = vec4(0);
  ivec2 up = probes / 2; vec2 u = (vec2(probe) + .5) * .5 - .5; ivec2 u0 = ivec2(floor(u)); vec2 f = u - vec2(u0);
  for (int k = 0; k < 4; k++) {
    int n = first + k; float angle = TAU * (float(n) + .5) / count; vec2 d = vec2(cos(angle), sin(angle));
    if (level == levels - 1) { sum += over(trace(p + d * t0, p + d * t1), vec4(heavens(angle), 0)); continue; }
    ivec2 slot = ivec2(n % (side * 2), n / (side * 2)) * up;
${fix ? `
    // Aim at where each of the four outer probes really begins, so near and far line up. Costs 4x the rays; no rings.
    for (int j = 0; j < 4; j++) {
      ivec2 off = ivec2(j & 1, j >> 1), q = clamp(u0 + off, ivec2(0), up - 1);
      float w = (off.x == 1 ? f.x : 1. - f.x) * (off.y == 1 ? f.y : 1. - f.y);
      vec2 end = (vec2(q) + .5) * gap * 2. + d * t1;
      sum += w * over(trace(p + d * t0, end), texelFetch(upper, slot + q, 0));
    }` : `
    vec4 near = trace(p + d * t0, p + d * t1);
    sum += near.a > 0. ? over(near, texture(upper, (vec2(slot) + clamp(u + .5, vec2(.5), vec2(up) - .5)) / vec2(grid))) : near;`}
  }
  o = sum / 4.;
  // The finished map says where it's open air (a = 1) and where it's inside a wall (0), so walls never tint what's beside them.
  if (level == 0) o = ${mode === 'soft' ? 'vec4(o.rgb, 1)' : `any(greaterThanEqual(ivec2(p), textureSize(scene, 0))) || texelFetch(scene, ivec2(p), 0).a <= .5 ? vec4(o.rgb, 1) : vec4(0)`};
}`;

function program(gl, frag) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); gl.deleteShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('cascades: ' + gl.getShaderInfoLog(s));
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('cascades: ' + gl.getProgramInfoLog(p));
  const at = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const { name } = gl.getActiveUniform(p, i); at[name] = gl.getUniformLocation(p, name); }
  return { p, at };
}

export function createCascades(gl, options) {
  const { width, height, mode = 'solid', fix = true, spacing = 1, interval = 2 } = options;
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float'))
    throw new Error('cascades: this device cannot draw to float textures');

  const base = interval * spacing, far = Math.hypot(width, height);
  let levels = 1; while (base * (4 ** levels - 1) / 3 < far) levels++;
  const pad = 2 ** (levels - 1), grid = [width, height].map(n => Math.ceil(n / spacing / pad) * pad);

  const made = [];
  const target = (w, h, inner, format, type, filter) => {
    const tex = gl.createTexture(), fb = gl.createFramebuffer(); made.push(() => { gl.deleteTexture(tex); gl.deleteFramebuffer(fb); });
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, format, type, null);
    for (const [k, v] of [['MIN_FILTER', filter], ['MAG_FILTER', filter], ['WRAP_S', gl.CLAMP_TO_EDGE], ['WRAP_T', gl.CLAMP_TO_EDGE]])
      gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb, w, h };
  };
  const light = () => target(...grid, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR);
  const flood = () => target(width, height, gl.RGBA16UI, gl.RGBA_INTEGER, gl.UNSIGNED_SHORT, gl.NEAREST);
  let work = [light(), light()], out = [light(), light()], seeds = mode === 'solid' ? [flood(), flood()] : null, glow = null;
  for (const t of out) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); }

  const P = { cascade: program(gl, cascade(mode, fix)), ...(seeds && { seed: program(gl, SEED), flood: program(gl, FLOOD), glow: program(gl, GLOW) }) };
  const vao = gl.createVertexArray();
  const draw = (prog, to, textures, set) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, to.fb); gl.viewport(0, 0, to.w, to.h); gl.useProgram(prog.p);
    let unit = 0;
    for (const name in textures) if (prog.at[name] !== undefined) {
      gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, textures[name]); gl.uniform1i(prog.at[name], unit++);
    }
    set?.(prog.at); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  return {
    levels, grid, spacing,
    /** Multiply scene uv (0..1) by this to sample the texture: the probe grid is padded past the scene's edge. */
    uvScale: [width / (grid[0] * spacing), height / (grid[1] * spacing)],
    get texture() { return out[0].tex; },
    get framebuffer() { return out[0].fb; },

    /** Light the scene. bounce: 0..1, how much light walls (or smoke) give back, one more bounce each frame. */
    light(scene, { sky = [0, 0, 0], sun = null, bounce = 0, albedo = null } = {}) {
      gl.bindVertexArray(vao); for (const c of ['BLEND', 'DEPTH_TEST', 'CULL_FACE', 'SCISSOR_TEST', 'STENCIL_TEST']) gl.disable(gl[c]);
      gl.colorMask(true, true, true, true);
      if (seeds) {
        draw(P.seed, seeds[0], { scene });
        const jumps = [1]; for (let j = 2 ** Math.ceil(Math.log2(Math.max(width, height))) / 2; j >= 1; j /= 2) jumps.push(j);
        for (const jump of jumps) { draw(P.flood, seeds[1], { seeds: seeds[0].tex }, at => gl.uniform1i(at.jump, jump)); seeds.reverse(); }
      }
      let walls = scene;
      if (seeds && bounce > 0) {                                            // work[0] still holds the last frame's ring 2
        glow ??= [0, 1].map(() => target(width, height, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.NEAREST));
        draw(P.glow, glow[1], { scene, seeds: seeds[0].tex, walls: glow[0].tex, ring: work[0].tex, albedo: albedo ?? scene }, at => {
          gl.uniform2i(at.grid, ...grid); gl.uniform1f(at.spacing, spacing); gl.uniform1f(at.base, base); gl.uniform1f(at.bounce, bounce); gl.uniform1i(at.tinted, albedo ? 1 : 0); });
        glow.reverse(); walls = glow[0].tex;
      }
      for (let level = levels - 1; level >= 0; level--) {
        const to = level ? work[0] : out[1];
        draw(P.cascade, to, { scene, upper: work[1].tex, last: out[0].tex, albedo: albedo ?? scene, ...(seeds && { seeds: seeds[0].tex, walls }) }, at => {
          gl.uniform1i(at.level, level); gl.uniform1i(at.levels, levels); gl.uniform2i(at.grid, ...grid);
          gl.uniform1f(at.spacing, spacing); gl.uniform1f(at.base, base); gl.uniform1f(at.bounce, bounce); gl.uniform1i(at.tinted, albedo ? 1 : 0);
          if (at.mip) gl.uniform1f(at.mip, Math.max(0, level - 1));
          gl.uniform3fv(at.sky, sky); gl.uniform3fv(at.sunColor, sun?.color ?? [0, 0, 0]); gl.uniform2f(at.sunShape, sun?.angle ?? 0, sun?.width ?? 1);
        });
        if (level) work.reverse();
      }
      out.reverse(); gl.bindVertexArray(null); gl.activeTexture(gl.TEXTURE0);
      return out[0].tex;
    },
    dispose() { made.forEach(f => f()); Object.values(P).forEach(x => gl.deleteProgram(x.p)); gl.deleteVertexArray(vao); },
  };
}
