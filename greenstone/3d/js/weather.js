// The weather. Jason (2026-12-03): "Fog is good. At this latitude every clear day is appreciated." So fog is the
// default and ?clear is the rare day. The design (drafts/greenstone/design.md, "The sky"): the fog lies low in the
// vales, about as deep as the Library's walls are high, so what stands above it carries in any weather (the tower,
// the scar, the barrows, Tithe Hill, the Rookery's elms) and height is sight.
//
// The fog is a layer: its density is 1 below T0 and falls to 0 at T1. How much of it a sightline passes through is
// the line's length times the layer's mean density between the eye's height and the point's (the line's height
// changes evenly along it, so the mean is the integral of the density over that span of heights, divided by the
// span). Seen from above the layer, its top reads as a surface, the way a fog bank looks from a hill. Close to, it's
// thin: from a roof she can look down through it at what's right below, and not at what's across the field.
//
// fogAmount() is the same sum in JavaScript, so the viewsheds measure the fog the player sees.

export const CLEAR = typeof location !== 'undefined' && new URLSearchParams(location.search).has('clear');
export const HAZE = [60, 260]; // the air above the fog, and a clear day's air: the uniform fog every material already has
export const LAYER = { t0: 3, t1: 6, near: 26, far: 95, down: [20, 46] }; // the fog bank: thick to 3 paces up, gone by 6 (walls are 6)

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const F = (y, { t0, t1 }) => { const u = Math.min(Math.max(y - t0, 0), t1 - t0); return Math.min(y, t0) + u - (u * u) / (2 * (t1 - t0)); };
const rho = (y, { t0, t1 }) => 1 - Math.min(1, Math.max(0, (y - t0) / (t1 - t0)));

/** How fogged a point looks from an eye, 0 to 1: the haze's linear fog and, unless it's clear, the bank's. */
export function fogAmount(eye, p, { clear = CLEAR, haze = HAZE, layer = LAYER, depth } = {}) {
  const dx = p[0] - eye[0], dy = p[1] - eye[1], dz = p[2] - eye[2], len = Math.hypot(dx, dy, dz);
  let f = smooth(haze[0], haze[1], depth ?? len);
  if (clear) return f;
  const mean = Math.abs(dy) > 0.01 ? (F(p[1], layer) - F(eye[1], layer)) / dy : rho((p[1] + eye[1]) / 2, layer);
  const inside = smooth(layer.near, layer.far, len * mean);
  const top = 0.9 * smooth(0, 2.5, (layer.t0 + layer.t1) / 2 - p[1]) * smooth(layer.down[0], layer.down[1], len);
  const above = smooth(layer.t1, layer.t1 + 6, eye[1]);
  return Math.max(f, inside + (Math.max(inside, top) - inside) * above);
}

/** How thick the bank is along a sightline, 0 to 1. The crews see by it too (crews.js): what hides them hides her. */
export function thickness(eye, p, { clear = CLEAR, layer = LAYER } = {}) {
  if (clear) return 0;
  const dy = p[1] - eye[1];
  return Math.abs(dy) > 0.01 ? (F(p[1], layer) - F(eye[1], layer)) / dy : rho((p[1] + eye[1]) / 2, layer);
}

/** Put the fog bank into every material three.js compiles from here on. Call before the first render. */
export function installFogBank(THREE, layer = LAYER) {
  const n = (v) => (Number.isInteger(v) ? v.toFixed(1) : String(v));
  const T0 = n(layer.t0), T1 = n(layer.t1), W = n(layer.t1 - layer.t0);
  THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n\tvarying float vFogDepth;\n\tvarying vec3 vFogWorld;\n#endif';
  // the world position from the view-space one: the view matrix is a rotation and a move, so undo them in turn
  THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n\tvFogDepth = - mvPosition.z;\n\tvFogWorld = ( mvPosition.xyz - viewMatrix[ 3 ].xyz ) * mat3( viewMatrix );\n#endif';
  THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	varying vec3 vFogWorld;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
	float gsFogF( float y ) { float u = clamp( y - ${T0}, 0.0, ${W} ); return min( y, ${T0} ) + u - u * u / ( 2.0 * ${W} ); }
	float gsFogRho( float y ) { return 1.0 - clamp( ( y - ${T0} ) / ${W}, 0.0, 1.0 ); }
#endif`;
  THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	float gsDy = vFogWorld.y - cameraPosition.y;
	float gsMean = abs( gsDy ) > 0.01 ? ( gsFogF( vFogWorld.y ) - gsFogF( cameraPosition.y ) ) / gsDy : gsFogRho( 0.5 * ( vFogWorld.y + cameraPosition.y ) );
	float gsLen = length( vFogWorld - cameraPosition );
	float gsInside = smoothstep( ${n(layer.near)}, ${n(layer.far)}, gsLen * gsMean );
	float gsTop = 0.9 * smoothstep( 0.0, 2.5, ${n((layer.t0 + layer.t1) / 2)} - vFogWorld.y ) * smoothstep( ${n(layer.down[0])}, ${n(layer.down[1])}, gsLen );
	float gsAbove = smoothstep( ${T1}, ${n(layer.t1 + 6)}, cameraPosition.y );
	fogFactor = max( fogFactor, mix( gsInside, max( gsInside, gsTop ), gsAbove ) );
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`;
}
