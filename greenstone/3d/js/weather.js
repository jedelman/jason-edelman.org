// The weather. Jason (2026-12-03): "Fog is good. At this latitude every clear day is appreciated." So fog is the
// default and ?clear is the rare day. The design (drafts/greenstone/design.md, "The sky"): the fog lies low in the
// vales, about as deep as the Library's walls are high, so what stands above it carries in any weather (the tower,
// the scar, the barrows, Tithe Hill, the Rookery's elms) and height is sight.
//
// The fog is a layer: its density is 1 below T0 and falls to 0 at T1. How much of it a sightline passes through is
// the line's length times the layer's mean density between the eye's height and the point's (the line's height
// changes evenly along it, so the mean is the integral of the density over that span of heights, divided by the
// span). From above the layer it's a thing with a top of its own (Jason's fourth ending-player, flying home in June: it was
// "a flat beige sheet", and "looks like sand"): the top rises and falls, so the hollows are full of it, roofs, hedge-tops
// and high ground stand out, and there are holes she sees down through. How far the sun has eaten it is LAYER.cover. A
// line near level goes through a great deal of it, so from the tower what's far off is still under it. Close to, it's
// thin: from a roof she can look down through it at what's right below. From the ground none of this is asked.
//
// fogAmount() is the same sum in JavaScript, so the viewsheds measure the fog the player sees. Both read LAYER, which is
// this week's bank: sky.js calls setAir() and the shader (through one uniform block that every material shares) and the
// sums change together. LAYER as it starts is the fog of an ordinary week, and nothing changes it on the first one.
//
// The rest of the file is what the weather does to the land: the odds (rollWeather), the map of roofs that keeps the wet
// out, the coat of snow, wet or season on the land's own materials (dress), and what falls (makeFalling).

export const CLEAR = typeof location !== 'undefined' && new URLSearchParams(location.search).has('clear');
export const HAZE = [60, 260]; // the air above the fog, and a clear day's air: the uniform fog every material already has
// The fog bank: thick to 3 paces up, gone by 6 (walls are 6). thick scales the whole bank; veil is what falls through the
// air (rain, snow) or the dark, which hides her from the crews as fog does.
export const LAYER = { t0: 3, t1: 6, near: 26, far: 95, down: [20, 46], thick: CLEAR ? 0 : 1, veil: 0, cover: 0.45, drift: [0, 0] };
const SIGMA = 0.32, BILLOW = 0.052, SWING = 1.9; // how thick a pace of it is, how many billows to a pace, and how high they stand

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const F = (y, { t0, t1 }) => { const u = Math.min(Math.max(y - t0, 0), t1 - t0); return Math.min(y, t0) + u - (u * u) / (2 * (t1 - t0)); };
const rho = (y, { t0, t1 }) => 1 - Math.min(1, Math.max(0, (y - t0) / (t1 - t0)));

// the billows: a cheap noise that comes out the same here and in the shader
const fr = (x) => x - Math.floor(x), hash = (i, j) => { let a = fr(i * 0.1031), b = fr(j * 0.1031), c = a; const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; return fr((a + b) * c); };
const puff = (x, z) => { const i = Math.floor(x), j = Math.floor(z); let u = x - i, v = z - j; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); const p = hash(i, j), q = hash(i, j + 1); return p + (hash(i + 1, j) - p) * u + (q - p) * v + (hash(i + 1, j + 1) - q - hash(i + 1, j) + p) * u * v; };
/** How high the bank's top stands over a point: below the ground there, and it's a hole. In a hollow there's always some. */
const lid = (x, z, { t1, cover = 0.45, drift = [0, 0] }) => { const u = x * BILLOW + drift[0], v = z * BILLOW + drift[1]; return Math.max(-0.9, t1 * Math.min(0.9, cover + SWING * (0.68 * puff(u, v) + 0.32 * puff(u * 2.7 + 9.1, v * 2.7 + 4.3) - 0.5))); };

/** How fogged a point looks from an eye, 0 to 1: the haze's linear fog and, unless it's clear, the bank's. */
export function fogAmount(eye, p, { clear = CLEAR, haze = HAZE, layer = LAYER, depth } = {}) {
  const dx = p[0] - eye[0], dy = p[1] - eye[1], dz = p[2] - eye[2], len = Math.hypot(dx, dy, dz);
  let f = smooth(haze[0], haze[1], depth ?? len);
  if (clear) return f;
  const thick = layer.thick ?? 1, mean = thick * (Math.abs(dy) > 0.01 ? (F(p[1], layer) - F(eye[1], layer)) / dy : rho((p[1] + eye[1]) / 2, layer));
  const inside = smooth(layer.near, layer.far, len * mean);
  const above = smooth(layer.t1, layer.t1 + 6, eye[1]), high = layer.t1 * 0.9;
  if (above <= 0 || p[1] >= high) return Math.max(f, inside);
  // One look at how high it stands, where the line of sight's as low as the middle of it; and it's taken to stand that high all along what's left of the line
  const u = Math.min(1, (layer.t1 * (layer.cover ?? 0.45) - eye[1]) / dy), deep = Math.max(0, lid(eye[0] + dx * u, eye[2] + dz * u, layer) - p[1]) / 2;
  const top = thick * (1 - Math.exp(-SIGMA * 2 * len * (deep < 1 ? deep * deep / 2 : deep - 0.5) / -dy)) * smooth(layer.down[0], layer.down[1], len);
  return Math.max(f, inside + (Math.max(inside, top) - inside) * above);
}

/** How thick the bank is along a sightline, 0 to 1. The crews see by it too (crews.js): what hides them hides her. */
export function thickness(eye, p, { clear = CLEAR, layer = LAYER } = {}) {
  if (clear) return 0;
  const dy = p[1] - eye[1];
  const mean = Math.abs(dy) > 0.01 ? (F(p[1], layer) - F(eye[1], layer)) / dy : rho((p[1] + eye[1]) / 2, layer);
  return Math.min(1, mean * (layer.thick ?? 1) + (layer.veil ?? 0));
}

// ---------------------------------------------------------------- the air, in every shader
// One small uniform block, bound once a frame at binding 0, where every program's first block looks unless it's told
// otherwise. three.js knows nothing of it: so a material made by any part of the game, whenever it compiles, breathes the
// same air, and nothing has to be told about it.
export const LAMPS = 16;
const HIS = 8; // how many of his crew can be told from hers at once (setHis)
const AIR = new Float32Array(36 + LAMPS * 4 + HIS * 2).fill(-999, 36 + LAMPS * 4); // bank t0 t1 thick _ · span near far down0 down1 · sun xyz _ · glow rgb _ · east rgb a · sky rgb _ · top: drift x z, cover, how white · lit rgb: the light on the top of it, _ · edge rgb: the light that catches a beast's edges after dark, how red it is · the lamps nearest her: x y z, how strong · where his crew stand: x z, x z
let ubo = null, uboOf = null, installed = false;
export function setAir({ sun, glow, east, eastA, sky, lit, white = 0, edge, red = 0 }) {
  const L = LAYER;
  AIR[0] = L.t0; AIR[1] = L.t1; AIR[2] = L.thick;
  AIR[4] = L.near; AIR[5] = L.far; AIR[6] = L.down[0]; AIR[7] = L.down[1];
  AIR[8] = sun.x; AIR[9] = sun.y; AIR[10] = sun.z;
  AIR[12] = glow.r; AIR[13] = glow.g; AIR[14] = glow.b;
  AIR[16] = east.r; AIR[17] = east.g; AIR[18] = east.b; AIR[19] = eastA;
  AIR[20] = sky.r; AIR[21] = sky.g; AIR[22] = sky.b;
  AIR[24] = L.drift[0]; AIR[25] = L.drift[1]; AIR[26] = L.cover; AIR[27] = white;
  if (lit) { AIR[28] = lit.r; AIR[29] = lit.g; AIR[30] = lit.b; }
  if (edge) { AIR[32] = edge.r; AIR[33] = edge.g; AIR[34] = edge.b; }
  AIR[35] = red;
}
/** The lamps, those that are lit and no others (the shader stops at the first that isn't): x y z, how strong. */
export function setLamps(lamps) { for (let i = 0; i < LAMPS; i++) AIR.fill(0, 36 + i * 4, 40 + i * 4); lamps.forEach((l, i) => l.toArray(AIR, 36 + i * 4)); }
/** Whoever's out to hurt her, nearest first, by where each one's mesh stands (x, z): under the red sky their edges are the fires', and everybeast else's aren't. */
export function setHis(at) { for (let i = 0; i < HIS; i++) { AIR[36 + LAMPS * 4 + i * 2] = at[i]?.x ?? -999; AIR[37 + LAMPS * 4 + i * 2] = at[i]?.z ?? -999; } }
/** Send this frame's air to the graphics card. Called just before the scene is drawn. */
export function sendAir(gl) {
  if (uboOf !== gl || !gl.isBuffer(ubo)) {
    ubo = gl.createBuffer(); uboOf = gl;
    gl.bindBuffer(gl.UNIFORM_BUFFER, ubo);
    gl.bufferData(gl.UNIFORM_BUFFER, AIR.byteLength, gl.DYNAMIC_DRAW);
  } else gl.bindBuffer(gl.UNIFORM_BUFFER, ubo);
  gl.bufferSubData(gl.UNIFORM_BUFFER, 0, AIR);
  gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, ubo);
}

const AIR_BLOCK = `
layout(std140) uniform GsAir { vec4 gsBank; vec4 gsSpan; vec4 gsSun; vec4 gsGlow; vec4 gsEast; vec4 gsSky; vec4 gsTop; vec4 gsLit; vec4 gsEdge; vec4 gsLamp[ ${LAMPS} ]; vec4 gsHis[ ${HIS / 2} ]; };
`;
export const AIR_GLSL = `${AIR_BLOCK}
float gsFogF( float y ) { float w = gsBank.y - gsBank.x, u = clamp( y - gsBank.x, 0.0, w ); return min( y, gsBank.x ) + u - u * u / ( 2.0 * w ); }
float gsFogRho( float y ) { return 1.0 - clamp( ( y - gsBank.x ) / ( gsBank.y - gsBank.x ), 0.0, 1.0 ); }
// The air's colour along a line of sight: it glows round the sun, and far off the Burning reddens it low in the east.
vec3 gsAirward( vec3 c, vec3 d, float far ) {
	float s = max( dot( d, gsSun.xyz ), 0.0 ), s4 = s * s * s * s;
	c += gsGlow.rgb * ( 0.35 * s4 + 0.65 * s4 * s4 * s4 );
	float e = smoothstep( 0.35, 0.98, d.x ) * ( 1.0 - smoothstep( 0.0, 0.3, d.y ) ) * far;
	return mix( c, gsEast.rgb, gsEast.a * e );
}
// The bank from above (lid(), over this, is the same sum): billows, and the light on them.
vec3 gsPuff( vec2 p ) { // how high, and which way it leans: the lean's what the light goes by, and it costs nothing more
	vec2 i = floor( p ), f = p - i, u = f * f * ( 3.0 - 2.0 * f ); vec4 x = fract( vec4( i.x, i.x + 1.0, i.x, i.x + 1.0 ) * 0.1031 ), y = fract( vec4( i.yy, i.yy + 1.0 ) * 0.1031 ), d = x * ( 2.0 * y + x + 66.66 ) + y * 33.33, h = fract( ( x + y + 2.0 * d ) * ( x + d ) ); // its four corners at once
	h.yzw -= h.x; h.w -= h.y + h.z; return vec3( h.x + h.y * u.x + h.z * u.y + h.w * u.x * u.y, 6.0 * f * ( 1.0 - f ) * ( h.yz + h.w * u.yx ) );
}
vec2 gsSeen = vec2( 0.0 ); // how much of what's between is the top of the bank, and how far the side of the billow that's seen is turned from the light
// How much of the bank a line from the eye to a point goes through.
float gsBankOn( vec3 eye, vec3 p ) {
	float dy = p.y - eye.y, len = length( p - eye );
	float mean = gsBank.z * ( abs( dy ) > 0.01 ? ( gsFogF( p.y ) - gsFogF( eye.y ) ) / dy : gsFogRho( 0.5 * ( p.y + eye.y ) ) );
	float inside = smoothstep( gsSpan.x, gsSpan.y, len * mean );
	float above = smoothstep( gsBank.y, gsBank.y + 6.0, eye.y ), high = gsBank.y * 0.9, top = 0.0;
	// One look at it (fogAmount, over this, is the same sum).
	// (A loop of one turn, and not an if: a machine with no graphics card works out both sides of an if, and walks past a loop.)
	for ( int once = 0; once < 1 && above > 0.0 && p.y < high && gsBank.z > 0.0 && len > gsSpan.z; once ++ ) {
		vec2 q = mix( eye.xz, p.xz, min( 1.0, ( gsBank.y * gsTop.z - eye.y ) / dy ) ) * ${BILLOW} + gsTop.xy; vec3 big = gsPuff( q ), small = gsPuff( q * 2.7 + vec2( 9.1, 4.3 ) );
		float h = gsTop.z + ${SWING.toFixed(2)} * ( 0.68 * big.x + 0.32 * small.x - 0.5 ), deep = max( 0.0, gsBank.y * min( 0.9, h ) - p.y ) * 0.5; deep = deep < 1.0 ? 0.5 * deep * deep : deep - 0.5;
		gsSeen = vec2( above * min( 1.0, deep * 4.0 ), dot( 0.68 * big.yz + 0.43 * small.yz, gsSun.xz / max( length( gsSun.xz ), 0.05 ) ) * smoothstep( 1.3, 0.7, h ) * gsBank.y * ${(SWING * BILLOW * 3.5).toFixed(3)} );
		top = gsBank.z * ( 1.0 - exp( ${(SIGMA * 2).toFixed(2)} * len * deep / dy ) ) * smoothstep( gsSpan.z, gsSpan.w, len );
	}
	return mix( inside, max( inside, top ), above );
}
// The light on the top of it, where that's what's seen: brighter on the side of a billow the sun's on, and bluer on the other.
vec3 gsTopLit( vec3 c, float haze ) {
	if ( gsSeen.x <= 0.0 ) return c;
	float up = clamp( gsSeen.y * -0.45, -1.0, 1.0 );
	vec3 white = mix( c, dot( c, vec3( 0.3, 0.59, 0.11 ) ) * vec3( 0.93, 1.0, 1.12 ), gsTop.w );
	return mix( c, white * ( 1.0 + gsLit.rgb * ( 0.35 + up ) ), gsSeen.x * ( 1.0 - 0.8 * haze ) );
}
`;

/** Put the air into every material three.js compiles from here on. Call before the first render; calling twice is fine. */
export function installFogBank(THREE) {
  if (installed) return;
  installed = true;
  THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n\tvarying float vFogDepth;\n\tvarying float vBeast;\n\tvarying vec3 vFogWorld;\n\t#ifdef USE_SKINNING' + AIR_BLOCK + '\t#endif\n#endif';
  // the world position from the view-space one: the view matrix is a rotation and a move, so undo them in turn
  THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n\tvFogDepth = - mvPosition.z;\n\tvFogWorld = ( mvPosition.xyz - viewMatrix[ 3 ].xyz ) * mat3( viewMatrix );\n\tvBeast = 0.0;\n\t#ifdef USE_SKINNING\n\t\tvBeast = 1.0;' + `
		if ( gsEdge.a > 0.0 ) for ( int i = 0; i < ${HIS / 2}; i ++ ) { vec4 off = abs( gsHis[ i ] - modelMatrix[ 3 ].xzxz ); if ( max( off.x, off.y ) < 0.03 || max( off.z, off.w ) < 0.03 ) vBeast = 2.0; }` + '\n\t#endif\n#endif';
  THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	varying float vBeast;
	varying vec3 vFogWorld;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
	${AIR_GLSL}
#endif`;
  THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	float haze = fogFactor;
	fogFactor = max( fogFactor, gsBankOn( cameraPosition, vFogWorld ) );
	gl_FragColor.rgb = mix( gl_FragColor.rgb, gsTopLit( gsAirward( fogColor, normalize( vFogWorld - cameraPosition ), smoothstep( 50.0, 240.0, vFogDepth ) ), haze ), fogFactor );
#endif`;
  // After dark: whatever stands by a lamp has the light of it, she and the beasts as much as the ground (that's how she sees the
  // way, and who's in it); and the sky's own light, blue or red, catches the edges of anybeast's fur, so a beast can be told from
  // the ground behind it eight paces off. Neither's worked out by day (loops of one turn, for what gsBankOn says of them).
  THREE.ShaderChunk.lights_fragment_end += `
#ifdef USE_FOG
	for ( int once = 0; once < 1 && gsLamp[ 0 ].w > 0.0; once ++ ) {
		vec3 n = geometryNormal * mat3( viewMatrix ); float lit = 0.0;
		for ( int i = 0; i < ${LAMPS} && gsLamp[ i ].w > 0.0; i ++ ) { vec3 to = gsLamp[ i ].xyz - vFogWorld; float d = dot( to, to ), k = max( 0.0, 1.0 - d / 44.0 ); lit += k * k * gsLamp[ i ].w * ( 0.3 + 0.7 * max( 0.0, dot( n, to ) * inversesqrt( d + 0.05 ) ) ); }
		reflectedLight.directDiffuse += diffuseColor.rgb * vec3( 1.0, 0.66, 0.3 ) * lit;
	}
	for ( int once = 0; once < 1 && vBeast > 0.5 && gsEdge.r > 0.0; once ++ ) {
		float e = 1.0 - abs( dot( geometryNormal, geometryViewDir ) ), up = dot( geometryNormal, vec3( viewMatrix[ 1 ].xyz ) );
		float ours = vBeast < 1.5 ? gsEdge.a : 0.0; // (under the red sky: she and her friends, cold against it. His have the fires' own red)
		reflectedLight.directDiffuse += mix( gsEdge.rgb * ( 1.0 + 0.5 * gsEdge.a ), vec3( 0.8, 1.05, 1.35 ), ours ) * ( 0.12 + diffuseColor.rgb ) * smoothstep( 0.25, 0.85, e ) * ( 0.55 + 0.45 * up ) + ours * diffuseColor.rgb * vec3( 0.34, 0.46, 0.6 ) * ( 0.5 + 0.2 * up + 0.7 * max( 0.0, dot( geometryNormal * mat3( viewMatrix ), vec3( -0.92, 0.35, 0.17 ) ) ) ); // and the last of the evening, out of the west, over against the fires
	}
#endif`;
}

// ---------------------------------------------------------------- the kinds of day, and how often each comes
// thick to down: the bank. haze: the air above it. veil: how far what's in the air hides her. gloom: 0 the season's own
// light, 1 slate. cover: cloud. sun, shade: how strong the sun and its shadows are. wind: paces a second.
export const KINDS = {
  fog: { t0: 3, t1: 6, near: 26, far: 95, down: [20, 46], thick: 1, haze: HAZE, veil: 0, gloom: 0, cover: 0.3, sun: 1, shade: 0.62, wind: 0.8 },
  clear: { thick: 0, haze: HAZE, veil: 0, gloom: 0, cover: 0.12, sun: 1.12, shade: 0.9, wind: 1.2 },
  rain: { t0: 2.5, t1: 9, near: 30, far: 120, down: [24, 70], thick: 0.5, haze: [28, 185], veil: 0.35, gloom: 0.72, cover: 1, sun: 0.35, shade: 0.12, wind: 2.6, rain: 1, wet: 1 },
  frost: { t0: 0.8, t1: 2.4, near: 14, far: 80, down: [24, 60], thick: 0.55, haze: [75, 280], veil: 0, gloom: 0, cover: 0.06, sun: 1.05, shade: 0.9, wind: 0.3, frost: 1 },
  snow: { thick: 0, haze: [16, 150], veil: 0.45, gloom: 0.32, cover: 1, sun: 0.55, shade: 0.25, wind: 0.9, snow: 1, lying: 1 },
  wind: { thick: 0, haze: [58, 250], veil: 0, gloom: 0.12, cover: 0.62, sun: 1, shade: 0.85, wind: 7, leaves: 1 },
  storm: { t0: 2, t1: 8, near: 30, far: 130, down: [24, 70], thick: 0.3, haze: [24, 170], veil: 0.4, gloom: 1, cover: 1, sun: 0.22, shade: 0.08, wind: 5, rain: 1.5, wet: 1, thunder: 1 },
};
export const ODDS = { // in a hundred weeks of each season. Fog is most of them (Jason, 12-03)
  'season/spring': { fog: 52, rain: 22, wind: 12, frost: 4, clear: 8, storm: 2 },
  'season/summer': { fog: 50, rain: 14, storm: 14, clear: 14, wind: 8 },
  'season/autumn': { fog: 58, rain: 17, wind: 15, frost: 5, clear: 5 },
  'season/winter': { fog: 51, snow: 21, frost: 15, rain: 6, wind: 4, clear: 3 },
};
/** The same number, 0 to 1, for the same week, always: a reload meets the weather it left. */
export function weekSeed(week, salt = 0) {
  let n = Math.imul((week | 0) + 7919 * (salt + 1), 374761393) ^ 0x6d2b79f5;
  n = Math.imul(n ^ (n >>> 15), 1274126177); n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
  return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
}
/** A week's weather. (225 is the seed of the only year there is so far.) The first week is fog: the day the story opens on, and the one the checks know. */
export function rollWeather(week, season, first = false) {
  if (!(week > 0)) return 'fog';
  if (first && season === 'season/winter') return 'snow'; // the week it turns to winter, it snows: she has slept into it, and it's what she wakes to
  const odds = ODDS[season] || ODDS['season/autumn'];
  let r = weekSeed(week, 225) * Object.values(odds).reduce((a, b) => a + b, 0);
  for (const [kind, n] of Object.entries(odds)) if ((r -= n) < 0) return kind;
  return 'fog';
}

// ---------------------------------------------------------------- the map of roofs
// The land seen once from straight above, its height packed into two bytes a texel. A thing falling through the air, or a
// patch of ground, is under a roof if the map says something stands higher there. One picture at the start, and then no
// raycast is ever needed to keep the rain out of a room.
const ROOF = { x0: -217, x1: 219, z0: -88, z1: 108, low: -12, span: 64, w: 1024, h: 460 };
const g = (v) => (Number.isInteger(v) ? v.toFixed(1) : String(v));
const ROOF_GLSL = `
uniform sampler2D uRoof;
float gsRoof( vec2 p ) {
	vec2 t = texture2D( uRoof, vec2( ( p.x - ${g(ROOF.x0)} ) / ${g(ROOF.x1 - ROOF.x0)}, 1.0 - ( p.y - ${g(ROOF.z0)} ) / ${g(ROOF.z1 - ROOF.z0)} ) ).rg;
	return ( t.r * 65280.0 + t.g * 255.0 ) / 65535.0 * ${g(ROOF.span)} + ${g(ROOF.low)};
}
`;
export function mapRoofs(THREE, renderer, meshes, bare = 0) { // bare: how many of the crowns are, and let the sky through

  const target = new THREE.WebGLRenderTarget(ROOF.w, ROOF.h, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
  const pack = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uBare: { value: bare } }, vertexShader: 'attribute float crown; uniform float uBare; varying float vY; void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; if ( crown > 0.0 && crown <= uBare ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); }',
    fragmentShader: `varying float vY; void main() { float v = clamp( ( vY - ${g(ROOF.low)} ) / ${g(ROOF.span)}, 0.0, 1.0 ) * 65535.0, hi = floor( v / 256.0 ); gl_FragColor = vec4( hi / 255.0, ( v - hi * 256.0 ) / 255.0, 0.0, 1.0 ); }`,
  });
  const above = new THREE.Scene(), w = ROOF.x1 - ROOF.x0, d = ROOF.z1 - ROOF.z0;
  for (const m of meshes) above.add(new THREE.Mesh(m.geometry, pack));
  const cam = new THREE.OrthographicCamera(-w / 2, w / 2, d / 2, -d / 2, 1, 200);
  cam.up.set(0, 0, -1); cam.position.set((ROOF.x0 + ROOF.x1) / 2, 100, (ROOF.z0 + ROOF.z1) / 2); cam.lookAt(cam.position.x, 0, cam.position.z);
  const was = renderer.getRenderTarget(), clear = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
  renderer.setRenderTarget(target); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(above, cam);
  // and the same for the game to ask of, read back this once: how high whatever stands over a point is
  const px = new Uint8Array(ROOF.w * ROOF.h * 4), high = new Uint16Array(ROOF.w * ROOF.h);
  renderer.readRenderTargetPixels(target, 0, 0, ROOF.w, ROOF.h, px);
  for (let i = 0; i < high.length; i++) high[i] = px[i * 4] * 256 + px[i * 4 + 1];
  renderer.setRenderTarget(was); renderer.setClearColor(clear, alpha);
  pack.dispose();
  const at = (x, z) => { const i = Math.floor(((x - ROOF.x0) / w) * ROOF.w), j = Math.floor((1 - (z - ROOF.z0) / d) * ROOF.h); return i < 0 || j < 0 || i >= ROOF.w || j >= ROOF.h ? ROOF.low : (high[j * ROOF.w + i] / 65535) * ROOF.span + ROOF.low; };
  return { texture: target.texture, at, free: () => target.dispose() };
}

// ---------------------------------------------------------------- the coat the weather and the season put on the land
/** What every dressed material and every falling thing shares. sky.js changes the values; nothing else holds a copy. */
/** Where Tally's crews have burnt, seen from above: how black (r), and how far the green has come back through it (g). The voles:
 *  "They come up green in a month, my mother used to say." */
const CHAR = { x0: -192, z0: -63, w: 384, d: 144, nx: 128, nz: 64 };
export function charMap(THREE) {
  const px = new Uint8Array(CHAR.nx * CHAR.nz * 4), t = new THREE.DataTexture(px, CHAR.nx, CHAR.nz); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  /** black(x, z): weeks since the ground there burnt, or -1. noise: kit.js's, to fray the edges. */
  t.lay = (black, noise) => {
    for (let j = 0; j < CHAR.nz; j++) for (let i = 0; i < CHAR.nx; i++) {
      const x = CHAR.x0 + ((i + 0.5) / CHAR.nx) * CHAR.w, z = CHAR.z0 + ((j + 0.5) / CHAR.nz) * CHAR.d, n = noise(x * 0.21 + 40, z * 0.21), m = noise(x * 0.17, z * 0.17 + 70), w = black(x + (n - 0.5) * 9, z + (m - 0.5) * 9), k = (j * CHAR.nx + i) * 4;
      px[k] = w < 0 ? 0 : 255 * Math.max(0.35, 1 - w * 0.12); px[k + 1] = w < 0 ? 0 : 255 * Math.min(1, Math.max(0, w - 1) / 4);
    }
    t.needsUpdate = true;
  };
  return t;
}
export function makeCoat(THREE) {
  return {
    uRoof: { value: null }, uChar: { value: charMap(THREE) },
    uLie: { value: new THREE.Vector4() },            // snow lying, frost, wet, _
    uSway: { value: new THREE.Vector4() },           // the wind in the leaves: x, z, time, _
    uShade: { value: null }, uShadeM: { value: new THREE.Matrix4() }, uShadeK: { value: new THREE.Vector2(0, 0.0012) }, // the sun's shadows round her: the map, where it lies, how strong and its bias
    uDay: { value: 0 },                              // how far it's daylight, for the lamps left burning in it
    uDusk: { value: 0 },                             // how far the land sinks under the red sky
    uBare: { value: 0 },                             // how many of the crowns have lost their leaves: 0 none, 1 all
    uMay: { value: 0 },                              // the blossom, in spring, a grove here and a grove there
    uStrew: { value: new THREE.Vector2() },          // what lies on the grass: leaves in autumn, daisies in spring
    grass: { value: new THREE.Vector4(1, 1, 1, 0) }, leaf: { value: new THREE.Vector4(1, 1, 1, 0) }, // the season's tone, and how far it goes
    lights: THREE.ShaderChunk.lights_fragment_begin, // three's own loop over the lights, which the shadows go into
  };
}
/** The lamps out of doors, which burn all day: by daylight a pane of horn with a small flame low in it, and not a lit square. `at` is where they hang. */
export function panes(THREE, mat, meshes, at, coat) {
  const near = new Map(), key_ = (x, z) => `${Math.floor(x / 4)},${Math.floor(z / 4)}`; for (const p of at) for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) { const k = key_(p.x + i * 4, p.z + j * 4); if (!near.has(k)) near.set(k, []); near.get(k).push(p); }
  for (const m of meshes) if (m.material === mat) {
    const P = m.geometry.attributes.position, a = new Float32Array(P.count);
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); for (const p of near.get(key_(x, z)) || []) if (Math.abs(p.x - x) < 0.28 && Math.abs(p.z - z) < 0.28 && Math.abs(p.y - y) < 0.34) { a[i] = y > p.y ? 1 : 0.3; break; } }
    m.geometry.setAttribute('pane', new THREE.BufferAttribute(a, 1));
  }
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = function (shader, renderer) {
    prev?.call(this, shader, renderer); shader.uniforms.uDay = coat.uDay;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float pane;\nuniform float uDay;')
      .replace('#include <color_vertex>', '#include <color_vertex>\n\tvColor.rgb = mix( vColor.rgb, vColor.rgb * vec3( 0.36, 0.38, 0.6 ), pane * uDay );');
  };
  mat.customProgramCacheKey = () => `${key}|panes`; mat.needsUpdate = true;
}
/** Dress one of the land's materials: the season's tone (in the vertex shader, so it costs nothing a pixel), snow, frost
 * and wet on what lies open to the sky, and the sun's shadows. Chains whatever the material already does to its shader. */
export function dress(mat, coat, what) {
  if (mat.userData.dressed) return mat;
  mat.userData.dressed = true;
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey, toned = what === 'grass' || what === 'leaf', burns = { grass: 1, leaf: 0.94, wood: 0.7 }[what];
  mat.onBeforeCompile = function (shader, renderer) {
    prev?.call(this, shader, renderer);
    for (const k of ['uRoof', 'uLie', 'uSway', 'uShade', 'uShadeM', 'uShadeK', 'uDusk']) shader.uniforms[k] = coat[k];
    if (toned) shader.uniforms.uTone = coat[what]; if (what === 'leaf') { shader.uniforms.uBare = coat.uBare; shader.uniforms.uMay = coat.uMay; } if (what === 'grass') shader.uniforms.uStrew = coat.uStrew; if (burns) shader.uniforms.uChar = coat.uChar;
    // Grass and leaves turn with the year; the chalk, the char and the bare earth drawn with the same grass don't.
    // (The may's on a grove here and there, and on the Library's own trees.)
    if (toned) shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec4 uTone, uSway;')
      .replace('#include <color_vertex>', `#include <color_vertex>
	{ vec3 c = vColor.rgb; float l = dot( c, vec3( 0.3, 0.59, 0.11 ) );
	float green = ${what === 'leaf' ? '1.0' : 'smoothstep( 0.8, 1.02, c.g / max( c.r, 1e-3 ) ) * smoothstep( 0.02, 0.06, l ) * smoothstep( 0.2, 0.45, 1.0 - c.b / max( c.g, 1e-3 ) )'};
	vColor.rgb = mix( c, l * uTone.rgb, uTone.a * green );${what === 'leaf' ? `
	if ( crown > 0.0 && uMay > 0.0 ) vColor.rgb = mix( vColor.rgb, ( 1.0 + 2.2 * l ) * vec3( 1.0, 0.83, 0.82 ), 0.92 * uMay * max( smoothstep( 0.42, 0.6, sin( position.x * 0.23 + 0.8 ) * sin( position.z * 0.27 + 0.5 ) ), step( length( position.xz * vec2( 0.021, 0.03 ) ), 1.0 ) ) );` : ''} }`);
    // The crowns lose their leaves (library.js, crowns, says which these are, and which go first): the limbs are there under them, and the sprays at the end of them are twigs by then.
    if (what === 'leaf') shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float crown;\nuniform float uBare, uMay;').replace('#include <project_vertex>', '#include <project_vertex>\n\tif ( crown > 0.0 && crown <= uBare ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );');
    if (what === 'leaf') shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
	transformed.xz += uSway.xy * ( 0.6 + 0.4 * sin( uSway.z * 0.7 + position.x * 0.13 ) ) * sin( uSway.z * 2.3 + position.x * 0.9 + position.z * 0.7 + position.y * 0.5 );`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <fog_pars_fragment>', `#include <fog_pars_fragment>
uniform vec4 uLie;
uniform highp sampler2DShadow uShade;
uniform mat4 uShadeM;
uniform vec2 uShadeK;
uniform float uDusk;
${burns ? 'uniform sampler2D uChar;' : ''}${toned ? ' uniform vec4 uTone;' : ''}${what === 'grass' ? '\nuniform vec2 uStrew;' : ''}
float gsHash( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
float gsDrift( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f *= f * ( 3.0 - 2.0 * f ); return mix( mix( gsHash( i ), gsHash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( gsHash( i + vec2( 0.0, 1.0 ) ), gsHash( i + 1.0 ), f.x ), f.y ); }
${ROOF_GLSL}
float gsShade() {
	if ( uShadeK.x <= 0.0 ) return 1.0;
	vec3 s = ( uShadeM * vec4( vFogWorld, 1.0 ) ).xyz;
	vec2 e = abs( s.xy * 2.0 - 1.0 );
	float k = uShadeK.x * ( 1.0 - smoothstep( 0.78, 1.0, max( e.x, e.y ) ) );
	return k <= 0.0 ? 1.0 : mix( 1.0, textureLod( uShade, vec3( s.xy, s.z - uShadeK.y ), 0.0 ), k );
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
	vec3 gsN = normalize( cross( dFdx( vFogWorld ), dFdy( vFogWorld ) ) );${burns ? `
	vec2 burnt = texture2D( uChar, vec2( ( vFogWorld.x - ${g(CHAR.x0)} ) / ${g(CHAR.w)}, ( vFogWorld.z - ${g(CHAR.z0)} ) / ${g(CHAR.d)} ) ).rg;
	if ( burnt.r > 0.02 && vFogWorld.y > -2.0 ) {
		vec2 p = vFogWorld.xz + vFogWorld.y * vec2( 0.7, 0.5 ); float h = gsDrift( p * 0.55 ) * 0.62 + gsDrift( p * 2.3 ) * 0.38, l = dot( diffuseColor.rgb, vec3( 0.33 ) );
		diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.024, 0.02, 0.018 ) + l * ( 0.1 + 0.22 * smoothstep( 0.6, 0.74, h ) ), smoothstep( 0.1, 0.55, burnt.r + ( h - 0.5 ) * 0.4 ) * ${g(burns)} * min( 1.0, 0.4 + burnt.r ) );
		${what === 'wood' ? '' : `vec3 up = vec3( 0.055, 0.12, 0.018 ) * ( 0.6 + 3.0 * l ); up = mix( up, dot( up, vec3( 0.3, 0.59, 0.11 ) ) * uTone.rgb, smoothstep( 0.6, 0.92, uTone.a ) ); // (what comes up through it goes over in winter with the rest)
		diffuseColor.rgb = mix( diffuseColor.rgb, up, smoothstep( 0.0, 0.16, h - mix( 0.86, 0.3, burnt.g ) ) * step( 0.01, burnt.g ) * ${what === 'leaf' ? '0.4' : '0.8'} );`}
	}` : ''}${what === 'grass' ? `
	// leaves, thick under whatever let them fall and a few blown anywhere; or daisies, in companies, where the grass is open and green
	if ( uStrew.x + uStrew.y > 0.0 && vFogDepth < 34.0 && vFogWorld.y > -1.6 && gsN.y > 0.5 ) {
		vec2 p = vFogWorld.xz * 6.0, i = floor( p ), f = abs( fract( p ) - 0.5 ); float h = gsHash( i ), k = gsHash( i + 17.0 ), under = smoothstep( 1.8, 3.6, gsRoof( vFogWorld.xz ) - vFogWorld.y ), lots = gsDrift( vFogWorld.xz * 0.4 ), far = smoothstep( 14.0, 32.0, vFogDepth );
		vec3 c = mix( vec3( 0.36, 0.09, 0.02 ), vec3( 0.7, 0.36, 0.05 ), k ); float n = uStrew.x * ( 0.05 + 0.42 * under ) * ( 0.3 + 1.4 * lots ), on = step( h, n ) * step( f.x + f.y, 0.3 + 0.18 * k );
		if ( uStrew.y > 0.0 ) { c = max( f.x, f.y ) < 0.12 ? vec3( 0.85, 0.5, 0.03 ) : vec3( 0.86, 0.86, 0.8 ); n = uStrew.y * 0.2 * smoothstep( 0.42, 0.75, lots ) * ( 1.0 - under ) * step( diffuseColor.r, diffuseColor.g ); on = step( h, n ) * step( max( f.x, f.y ), 0.33 ); }
		diffuseColor.rgb = mix( diffuseColor.rgb, c, mix( on, n * 0.4, far ) );
	}` : ''}
	if ( uLie.x + uLie.y + uLie.z > 0.0 ) {
		float open = step( gsRoof( vFogWorld.xz ) - 0.7, vFogWorld.y ) * smoothstep( 0.35, 0.8, gsN.y ), l = dot( diffuseColor.rgb, vec3( 0.33 ) );
		diffuseColor.rgb *= 1.0 - 0.3 * uLie.z * open;
		float rime = ${what === 'leaf' ? 'step( gsRoof( vFogWorld.xz ) - 2.5, vFogWorld.y ) * ( 0.4 + 0.6 * smoothstep( 0.0, 0.7, gsN.y ) )' : 'open'}, snow = uLie.x * open; // (rime's on every side of a twig)
		diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.62, 0.7, 0.76 ) * ${what === 'leaf' ? '( 0.1 + 4.0 * l )' : '( 0.45 + 1.5 * l )'}, uLie.y * rime * ${what === 'leaf' ? '0.6' : '0.55'} );
		// not enough of it to cover: it lies in patches, with ragged edges
		if ( snow > 0.0 && uLie.x < 0.98 ) { vec2 p = floor( vFogWorld.xz * 9.0 ) / 9.0; float h = gsDrift( p * 0.19 + 7.0 ) * 0.6 + gsDrift( p * 0.9 ) * 0.26 + gsHash( p ) * 0.14; snow = open * smoothstep( h - 0.02, h + 0.02, uLie.x * 1.04 ); }
		diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.8, 0.86, 0.95 ) * ( 0.88 + 0.6 * l ), snow );
	}`)
      // Under the red sky what isn't by a lamp or in the fires' own light goes back into the dark, and a beast stands out before it.
      .replace('#include <lights_fragment_end>', 'reflectedLight.indirectDiffuse *= 1.0 - uDusk * vec3( 0.45, 0.5, 0.38 );\n#include <lights_fragment_end>')
      .replace('#include <lights_fragment_begin>', () => coat.lights.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n\t\tdirectLight.color *= gsShade();'));
  };
  mat.customProgramCacheKey = function () { return `${key.call(this)}|air-${toned || burns ? what : 'plain'}`; };
  mat.needsUpdate = true;
  return mat;
}

// ---------------------------------------------------------------- what falls
// Rain, snow, ash, embers and leaves: each one buffer that never changes, moved by its vertex shader. A box of them goes
// wherever the camera does, each wrapping round as it leaves a side, so a few hundred fill the whole sky. What the map of
// roofs says is indoors isn't drawn. No work on the processor but one offset a frame each.
const FALL_VERT = `
uniform vec3 uBox, uOff;
uniform float uTime, uAmt, uPx;
attribute vec3 seed;
${ROOF_GLSL}
vec3 gsWhere() { return mod( seed * uBox + uOff - cameraPosition, uBox ) - 0.5 * uBox + cameraPosition; }
`;
export function makeFalling(THREE, coat) {
  const group = new THREE.Group(), all = {};
  const rng = (() => { let a = 20261225; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();
  const add = (name, obj, box, vel, u) => {
    obj.frustumCulled = false; obj.visible = false; obj.renderOrder = 3; group.add(obj);
    all[name] = { obj, box, vel, amt: 0, off: new THREE.Vector3(), u: obj.material.uniforms };
    Object.assign(obj.material.uniforms, { uRoof: coat.uRoof, uBox: { value: box }, uOff: { value: all[name].off }, uTime: { value: 0 }, uAmt: { value: 0 }, uPx: { value: 216 } }, u);
  };
  const seeds = (n, per = 1) => { const a = new Float32Array(n * per * 3); for (let i = 0; i < n; i++) { const s = [rng(), rng(), rng()]; for (let k = 0; k < per; k++) a.set(s, (i * per + k) * 3); } return new THREE.BufferAttribute(a, 3); };
  const mat = (vertexShader, fragmentShader, o = {}) => new THREE.ShaderMaterial({ uniforms: {}, vertexShader: FALL_VERT + vertexShader, fragmentShader, transparent: true, depthWrite: false, ...o });
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

  { // rain: a streak each, one line of the screen wide
    const N = 900, geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
    geo.setAttribute('seed', seeds(N, 2));
    geo.setAttribute('end', new THREE.BufferAttribute(Float32Array.from({ length: N * 2 }, (_, i) => i % 2), 1));
    add('rain', new THREE.LineSegments(geo, mat(`uniform vec3 uVel; attribute float end; varying float vA;
void main() {
	vec3 p = gsWhere(); float d = distance( p, cameraPosition );
	vA = uAmt * ( 0.5 + 0.5 * end ) * smoothstep( 13.0, 6.0, d ) * step( gsRoof( p.xz ), p.y ) * step( fract( seed.x * 91.7 ), uAmt );
	p -= uVel * 0.034 * end;
	gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
}`, 'uniform vec3 uColor; varying float vA; void main() { if ( vA < 0.02 ) discard; gl_FragColor = vec4( uColor, vA * 0.46 ); }')), V3(22, 14, 22), V3(0, -19, 0), { uVel: { value: V3(0, -19, 0) }, uColor: { value: new THREE.Color(0xc8d4dc) } });
  }
  { // where it lands: a small star of water, gone in a tenth of a second
    const N = 130, geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); geo.setAttribute('seed', seeds(N));
    add('splash', new THREE.Points(geo, mat(`varying float vA;
void main() {
	float life = fract( uTime * 3.1 + seed.y * 7.0 ), turn = floor( uTime * 3.1 + seed.y * 7.0 );
	vec2 at = fract( seed.xz + vec2( turn * 0.618, turn * 0.414 ) ) * 18.0 - 9.0 + cameraPosition.xz + normalize( ( vec4( 0.0, 0.0, -1.0, 0.0 ) * viewMatrix ).xz + 1e-4 ) * 6.0;
	vec3 p = vec3( at.x, gsRoof( at ) + 0.05, at.y );
	vec4 v = viewMatrix * vec4( p, 1.0 );
	vA = uAmt * ( 1.0 - life ) * step( life, 0.55 );
	gl_Position = projectionMatrix * v; gl_PointSize = clamp( ( 0.05 + 0.12 * life ) * uPx / -v.z, 1.0, 5.0 );
}`, 'uniform vec3 uColor; varying float vA; void main() { vec2 q = gl_PointCoord - 0.5; if ( vA < 0.02 || q.y > 0.1 && abs( q.x ) < 0.25 ) discard; gl_FragColor = vec4( uColor, vA * 0.5 ); }')), V3(1, 1, 1), V3(0, 0, 0), { uColor: { value: new THREE.Color(0xd4e0e6) } });
  }
  // snow, ash and embers are points of one shader: how they sway, how big they are and whether they burn is all that differs
  const FLECK = `uniform float uSize, uWaver; varying float vA; varying float vS;
void main() {
	vec3 p = gsWhere(); float t = uTime * ( 0.6 + seed.y ) + seed.x * 40.0;
	p.xz += vec2( sin( t ), cos( t * 0.83 ) ) * uWaver;
	vec4 v = viewMatrix * vec4( p, 1.0 ); float d = length( v.xyz );
	vS = fract( seed.z * 57.3 + seed.x * 11.0 );
	vA = smoothstep( 0.5 * uBox.x, 0.32 * uBox.x, d ) * step( gsRoof( p.xz ) - 0.05, p.y ) * step( vS, uAmt );
	gl_Position = projectionMatrix * v; gl_PointSize = clamp( uSize * ( 0.6 + 0.8 * vS ) * uPx / d, 1.0, 6.0 );
}`;
  const points = (n) => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('seed', seeds(n)); return geo; };
  add('snow', new THREE.Points(points(1700), mat(FLECK, 'uniform vec3 uColor; varying float vA; varying float vS; void main() { if ( vA < 0.05 || length( gl_PointCoord - 0.5 ) > 0.55 ) discard; gl_FragColor = vec4( uColor * ( 0.85 + 0.15 * vS ), min( 1.0, vA ) * 0.92 ); }')),
    V3(23, 13, 23), V3(0, -1.5, 0), { uSize: { value: 0.085 }, uWaver: { value: 0.35 }, uColor: { value: new THREE.Color(0xf2f6fa) } });
  add('ash', new THREE.Points(points(620), mat(FLECK, 'uniform vec3 uColor; varying float vA; varying float vS; void main() { if ( vA < 0.05 || abs( gl_PointCoord.y - 0.5 ) > 0.2 + 0.3 * vS ) discard; gl_FragColor = vec4( uColor * ( 0.45 + 0.75 * vS ), min( 1.0, vA ) * 0.85 ); }')),
    V3(32, 18, 32), V3(0, -0.55, 0), { uSize: { value: 0.055 }, uWaver: { value: 0.7 }, uColor: { value: new THREE.Color(0xa8a29a) } });
  add('embers', new THREE.Points(points(110), mat(FLECK, 'uniform float uTime; varying float vA; varying float vS; void main() { if ( vA < 0.05 ) discard; float f = 0.55 + 0.45 * sin( uTime * ( 5.0 + 9.0 * vS ) + vS * 60.0 ); gl_FragColor = vec4( mix( vec3( 1.0, 0.16, 0.02 ), vec3( 1.0, 0.55, 0.12 ), f ) * ( 0.7 + f ), min( 1.0, vA ) * f ); }', { blending: THREE.AdditiveBlending })),
    V3(30, 14, 30), V3(0, 0.45, 0), { uSize: { value: 0.05 }, uWaver: { value: 1.3 } });
  { // leaves, in a wind: small turning squares
    const N = 90, geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(Float32Array.from([-1, -0.6, 0, 1, -0.6, 0, 1, 0.6, 0, -1, 0.6, 0]), 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
    const s = seeds(N); geo.setAttribute('seed', new THREE.InstancedBufferAttribute(s.array, 3)); geo.instanceCount = N;
    add('leaves', new THREE.Mesh(geo, mat(`varying float vA; varying vec2 vS;
void main() {
	vec3 p = gsWhere(); float t = uTime * ( 2.0 + 3.0 * seed.y ) + seed.x * 40.0;
	p.y += sin( t * 0.6 ) * 0.7; p.z += cos( t * 0.45 ) * 0.6;
	float d = distance( p, cameraPosition ), a = t * 1.3, b = t * 0.9 + seed.z * 6.0;
	vA = smoothstep( 0.5 * uBox.x, 0.35 * uBox.x, d ) * step( gsRoof( p.xz ) + 0.1, p.y ) * step( fract( seed.z * 31.7 ), uAmt ) * step( 1.2, d );
	vec3 q = position * 0.085; q = vec3( q.x * cos( a ), q.y * cos( b ) + q.x * sin( a ) * sin( b ), q.x * sin( a ) + q.y * sin( b ) );
	vS = vec2( fract( seed.x * 17.0 ), 0.75 + 0.35 * cos( a ) );
	gl_Position = projectionMatrix * viewMatrix * vec4( p + q * step( 0.02, vA ), 1.0 );
}`, 'uniform vec3 uColor, uColor2; varying float vA; varying vec2 vS; void main() { if ( vA < 0.3 ) discard; gl_FragColor = vec4( mix( uColor, uColor2, vS.x ) * vS.y, 1.0 ); }', { side: THREE.DoubleSide, transparent: false, depthWrite: true })), V3(30, 9, 30), V3(-6, -0.7, 0), { uColor: { value: new THREE.Color(0xb8702a) }, uColor2: { value: new THREE.Color(0x8a8a3a) } });
  }

  // Breath, on a cold day: a few soft puffs, each let go at her mouth and left behind her.
  const BR = 14, brGeo = new THREE.BufferGeometry(), brAt = new THREE.BufferAttribute(new Float32Array(BR * 3), 3), brIs = new THREE.BufferAttribute(new Float32Array(BR * 2), 2), brLife = new Float32Array(BR).fill(9), brWay = Array.from({ length: BR }, () => new THREE.Vector3());
  brGeo.setAttribute('position', brAt); brGeo.setAttribute('is', brIs);
  const breath = new THREE.Points(brGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uColor: { value: new THREE.Color() } },
    vertexShader: 'attribute vec2 is; varying float vA; void main() { vec4 v = viewMatrix * vec4( position, 1.0 ); vA = is.x; gl_Position = projectionMatrix * v; gl_PointSize = clamp( is.y * 216.0 / -v.z, 1.0, 26.0 ); }',
    fragmentShader: 'uniform vec3 uColor; varying float vA; void main() { float d = length( gl_PointCoord - 0.5 ) * 2.0, a = vA * ( 1.0 - d * d ); if ( a < 0.01 ) discard; gl_FragColor = vec4( uColor, a ); }' }));
  breath.frustumCulled = false; breath.visible = false; breath.renderOrder = 4; group.add(breath);
  let brN = 0, brT = 0, brOut = 0;
  /** at: her mouth; face: which way she's looking; hard: 0 at rest to 1 out of breath; cold: 0 to 1. */
  function breathe(dt, at, face, hard, cold, wind, light) {
    brT -= dt; if (brT < 0 && cold > 0) { brT = 2.6 - 1.7 * hard; brOut = 0.5; }
    if (brOut > 0) { const was = Math.floor(brOut / 0.1); brOut -= dt; if (Math.floor(brOut / 0.1) !== was && cold > 0) { const i = brN++ % BR; brLife[i] = 0; brAt.setXYZ(i, at.x, at.y, at.z); brWay[i].set(Math.sin(face) * 0.75, 0.1, Math.cos(face) * 0.75); } }
    let any = false;
    for (let i = 0; i < BR; i++) {
      const t = (brLife[i] += dt) / 1.5, w = brWay[i]; if (t >= 1) { brIs.array[i * 2] = 0; continue; } any = true; w.multiplyScalar(Math.exp(-2.6 * dt));
      brAt.setXYZ(i, brAt.getX(i) + (w.x + wind.x * 0.25) * dt, brAt.getY(i) + (w.y + 0.16) * dt, brAt.getZ(i) + (w.z + wind.z * 0.25) * dt); brIs.setXY(i, 0.72 * Math.min(1, t * 9) * (1 - t) ** 1.2, 0.14 + 0.46 * Math.sqrt(t));
    }
    if ((breath.visible = any)) { brAt.needsUpdate = brIs.needsUpdate = true; breath.material.uniforms.uColor.value.setRGB(0.92, 0.95, 1).multiply(light); }
  }

  const mod = (a, n) => ((a % n) + n) % n;
  return {
    group, all, breathe, thin: 1, // thin: fewer of everything, for a slow phone
    /** want: how much of each there should be, 0 to 1. wind: x and z, paces a second. light: how lit the air is. */
    update(dt, time, want, wind, light, out) {
      for (const name in all) {
        const f = all[name], w = out ? (want[name] || 0) * this.thin : 0;
        f.amt += (w - f.amt) * Math.min(1, dt * (out ? 0.8 : 6));
        f.obj.visible = f.amt > 0.02;
        if (!f.obj.visible) continue;
        const carried = name === 'rain' ? 1.1 : name === 'leaves' ? 0 : 0.55, v = f.vel;
        const vx = name === 'leaves' ? wind.x : v.x + wind.x * carried, vz = name === 'leaves' ? wind.z : v.z + wind.z * carried;
        // kept inside the box: the shader only ever needs where in it each one is, and a small number stays exact
        f.off.set(mod(f.off.x + vx * dt, f.box.x), mod(f.off.y + v.y * dt, f.box.y), mod(f.off.z + vz * dt, f.box.z));
        f.u.uTime.value = time; f.u.uAmt.value = f.amt;
        if (f.u.uVel) f.u.uVel.value.set(vx, v.y, vz);
        if (f.u.uColor) { f.base ||= f.u.uColor.value.clone(); f.u.uColor.value.copy(f.base).multiply(light); }
        if (f.u.uColor2) { f.base2 ||= f.u.uColor2.value.clone(); f.u.uColor2.value.copy(f.base2).multiply(light); }
      }
    },
  };
}
