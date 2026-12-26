// The sky, the light and the air: the year, the hour, this week's weather, and what the Burning does to all of them.
//
// - The year. The world says the season (sky/greenstone) and her body counts the weeks (one life is one week), and from
//   the two comes a real sun for 51 degrees north: 15 degrees high at a midwinter noon, 62 at midsummer. East is +x and
//   south is +z, as the lattice has it.
// - The hour. A life begins in the morning, wherever she wakes. The sun crosses the sky as she goes (a day at the equinox
//   is about 25 minutes of play, a winter one 16, a summer one 35), and then it's night, which slows and waits: only
//   resting brings the morning.
// - The weather is rolled once a week (weather.js), the same roll for the same week. The weeks and the turn of the season
//   are hearths.js's; this file only reads them.
// - The Burning (fire/burning) colours the air. A place the crews burn stands a smoke over its quarter for the week it
//   burns, that shows from the Library's lawn, with the fire on its underside at night; it's thinner the week after, and
//   then there's none. Ash falls near a fire and downwind of it. At red sky there is no morning.
// - All the smoke there is is drawn here, in one draw. A hearth's is pale, thin and nearly straight, to be steered by from ninety
//   paces, and beside it there's none (hearths.js says which: chimneys). A camp's is dark, and leans (crews.js: sat).
// - After dark a lantern out of doors lights what's by it (land.js: landmarks.lanterns), so a way up is lighter than what's beside it.
// - When Mercy has been rung the smoke goes, and the night after it is the clearest there is. When she has rung the second
//   time it comes on to deep night, whatever the hour was.
// - Weeks can go by in the picture (pass): the light goes round, and by morning the week and its weather are the new one's.
//
// What anything else may use, as X.sky: hour (0 to 24), night (0 to 1), week, season, weather { kind, line, wind, rain,
// snow, thunder }, covered({ x, y, z }) (is there a roof or a tree over it), fires [{ place, x, y, z, age }] (what's burning:
// age 0 this week, 1 the week after; the Burning itself always, until the bell), show({...}) for a scene or a test that needs a certain
// light (null gives it back), pass(weeks, seconds, at) and passing (below).
import * as THREE from 'three';
import { noise } from './kit.js';
import { CLEAR, HAZE, LAYER, KINDS, AIR_GLSL, installFogBank, setAir, setLamps, setHis, sendAir, rollWeather, weekSeed, mapRoofs, makeCoat, LAMPS, dress, panes, makeFalling } from './weather.js';

// Every sentence of this file a player can read, and where it came from.
export const WORDS = {
  day: { // each once in a save, the first time it's so where she's standing (remark, below). After that the sky says it. Fog, ash and sparks are all to be seen, so nothing's said of them
    clear: 'A clear day. It won\'t last.', // new
    rain: 'Rain, and it means to stay.', // new
    frost: 'Frost. The grass is stiff with it.', // new
    snow: 'Snow in the night. It shows who has been by.', // new
    wind: 'A wind, and the leaves gone with it.', // new
    storm: 'Thunder about.', // new
  },
  redsky: 'No morning came. The sky is red.', // new
};

const RAD = Math.PI / 180, LAT = 51 * RAD, TILT = 23.44 * RAD;
const STARTS = { 'season/autumn': 36, 'season/winter': 49, 'season/spring': 62, 'season/summer': 75 }; // in weeks from midwinter: the design's wheel puts harvest at 39, the First Fire at 8, midsummer at 27
const RATE = 11.2 / (25 * 60); // hours a second: from morning to sunset at the equinox in 25 minutes
const YES = 'status/yes', DEEP = 22.8; // DEEP: the hour the night is at its deepest and nearly stands still
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, k) => a + (b - a) * k;
const C = (hex) => new THREE.Color(hex);

// The light by the sun's height in degrees: the horizon (and so the fog), the zenith, the sky's light and the ground's,
// how strong, the sun's colour and how strong. 34 is the light the land was painted by.
const KEYS = [
  [-14, C(0x2a3856), C(0x0c1430), C(0x7e98d0), C(0x3a4256), 1.45, C(0xa8c0f0), 0.95],
  [-7, C(0x524e70), C(0x1a2850), C(0x8890c0), C(0x3e3a4c), 1.35, C(0xc0a8c8), 0.35],
  [-2, C(0xc88470), C(0x40508a), C(0xcab0ba), C(0x5c4c4a), 1.95, C(0xff8a50), 0.8],
  [3, C(0xe8b27c), C(0x5f7ab0), C(0xe0ccc0), C(0x665844), 2.15, C(0xffa860), 2.2],
  [12, C(0xdfc99c), C(0x7290c0), C(0xe2dcd8), C(0x60543e), 1.9, C(0xffce90), 2.5],
  [34, C(0xd6cfae), C(0x7d9cc4), C(0xe2e8f2), C(0x58523c), 1.7, C(0xffe2b4), 2.3],
  [62, C(0xd2d6bc), C(0x5c90cc), C(0xe6eef8), C(0x5e5a3e), 1.75, C(0xfff0d0), 2.5],
];
// The year in the air and on the land, by weeks from midwinter: how it tints the horizon and the zenith, and the tone the
// grass and the leaves are drawn toward (the last number is how far). Early autumn is the land as it was painted.
const YEAR = [
  [0, C(0xd6dcff), C(0xe4eefa), [1.34, 1.2, 0.92, 0.92], [0.66, 0.54, 0.44, 0.92]],
  [8, C(0xdce4fc), C(0xeaf4fc), [1.26, 1.2, 0.84, 0.86], [0.7, 0.58, 0.42, 0.88]],
  [10, C(0xe2ecf4), C(0xf0f8ff), [1.0, 1.1, 0.58, 0.6], [0.7, 0.84, 0.4, 0.8]],
  [15, C(0xf6faf0), C(0xeaf6ff), [0.88, 1.3, 0.42, 0.7], [1.06, 1.5, 0.4, 0.8]],
  [22, C(0xfafaf0), C(0xe0f4ff), [0.74, 1.2, 0.36, 0.6], [0.66, 1.26, 0.34, 0.75]],
  [29, C(0xfffaec), C(0xe4f2ff), [1.3, 1.08, 0.4, 0.62], [0.46, 0.9, 0.26, 0.8]], // the grass bleached, and the leaves at their darkest
  [36, C(0xffffff), C(0xffffff), [1.1, 1.0, 0.4, 0], [1.3, 0.9, 0.3, 0]],
  [43, C(0xfff4ea), C(0xf6f8ff), [1.18, 0.96, 0.42, 0.25], [1.5, 0.78, 0.18, 0.5]],
  [48, C(0xe4ecf4), C(0xeef4fa), [1.14, 0.98, 0.6, 0.5], [1.0, 0.66, 0.3, 0.75]],
  [49, C(0xdae0fc), C(0xeaf4fc), [1.32, 1.18, 0.88, 0.9], [0.68, 0.55, 0.42, 0.9]], // it's winter from the first morning of it: bleached, whatever's lying
  [52, C(0xd6dcff), C(0xe4eefa), [1.34, 1.2, 0.92, 0.92], [0.66, 0.54, 0.44, 0.92]],
];
// What the Burning does (fire/burning): a wash over the horizon and the zenith; the glow low in the east and how strong;
// how much ash and how many sparks fall; how red the night is; and how lit the smoke is from under.
const wash = (now, was) => { const a = C(now), b = C(was); return new THREE.Color(a.r / b.r, a.g / b.g, a.b / b.b); };
const BURNING = {
  haze: { h: C(0xffffff), z: C(0xffffff), east: C(0x8c7460), eastA: 0.42, ash: 0, embers: 0, red: 0, fire: 0.1, dim: 1 },
  ash: { h: wash(0xc4bdab, 0xd6cfae), z: wash(0x8c94a0, 0x7d9cc4), east: C(0xa04a2a), eastA: 0.55, ash: 0.55, embers: 0, red: 0, fire: 0.45, dim: 0.9 },
  embers: { h: wash(0xcfa07c, 0xd6cfae), z: wash(0x74607a, 0x7d9cc4), east: C(0xc8501e), eastA: 0.7, ash: 0.8, embers: 0.75, red: 0, fire: 0.8, dim: 0.8 },
  redsky: { h: wash(0xbf6a50, 0xd6cfae), z: wash(0x55262e, 0x7d9cc4), east: C(0xe04818), eastA: 0.72, ash: 1, embers: 1, red: 1, fire: 1, dim: 0.8 },
  none: { h: C(0xffffff), z: C(0xffffff), east: C(0x8c7460), eastA: 0, ash: 0, embers: 0, red: 0, fire: 0, dim: 1 },
};
const RED = [0, C(0x742a20), C(0x1e0a14), C(0xc87a68), C(0x442a30), 1.6, C(0xff7a4c), 1.4]; // the red night: the light of a fire with no fire near, and enough of it that a beast can be told from the ground
const DARK = C(0x0b0907);
const FAIR = { ...KINDS.clear, haze: [110, 420], cover: 0.05 }; // the evening after the bell
// and the night that follows it, the first in a long while that isn't red: the light of a sky with nothing in the way of it
const STARLIT = [0, C(0x5a4684), C(0x100e36), C(0x9a90e0), C(0x403a60), 1.5, C(0xb8b4ff), 0.9];
// The band of the stars, by where they turn: it stands up out of the south-west and goes over to the north-east on a harvest evening, as it does.
const HARVEST = (21.5 * 15 + 38 * 7) * RAD;

export function makeSky({ scene, camera, G }) {
  installFogBank(THREE);
  const horizon = C(0xd6cfae), zenith = C(0x7d9cc4);
  scene.fog = new THREE.Fog(horizon.clone(), HAZE[0], HAZE[1]);
  const hemi = new THREE.HemisphereLight(0xe2e8f2, 0x58523c, 1.7), sun = new THREE.DirectionalLight(0xffe2b4, 2.3);
  scene.add(hemi, sun);

  // ---------------------------------------------------------------- the vault: the dome, the sun, the moon, the stars
  const vault = new THREE.Group(); scene.add(vault);
  const T = { value: 0 }, dir = new THREE.Vector3(0, 1, 0), moonDir = new THREE.Vector3(0, 1, 0), glow = C(0), eastCol = C(0), topLit = C(0), edge = C(0);
  const noiseTex = (() => { // a tile of cloud, 32 texels square, the size the era's texture memory held
    const n = 32, d = new Uint8Array(n * n * 4), v = (x, y, p, s) => { const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, w = y - yi, h = (a, b) => weekSeed(((a % p) + p) % p * 57 + ((b % p) + p) % p, s), f = (t) => t * t * (3 - 2 * t); return lerp(lerp(h(xi, yi), h(xi + 1, yi), f(u)), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), f(u)), f(w)); };
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) d.fill(255 * (0.55 * v(x / 8, y / 8, 4, 1) + 0.3 * v(x / 4, y / 4, 8, 2) + 0.15 * v(x / 2, y / 2, 16, 3)), (y * n + x) * 4, (y * n + x) * 4 + 4);
    const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
  })();
  const domeU = { uCloud: { value: noiseTex }, uZenith: { value: zenith }, uCover: { value: 0.3 }, uDrift: { value: new THREE.Vector2() }, uLit: { value: C(0xffffff) }, uShadeCol: { value: C(0x888888) }, uFlash: { value: 0 }, uMilk: { value: 0 }, uTurn: { value: new THREE.Matrix3() } };
  // Drawn after the land, at the far plane, so only the sky that shows is worked out.
  const dome = new THREE.Mesh(new THREE.SphereGeometry(420, 20, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: domeU,
    vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); gl_Position = vec4( p.xy, p.w * 0.999999, p.w ); }',
    fragmentShader: `${AIR_GLSL}
uniform sampler2D uCloud; uniform vec3 uZenith, uLit, uShadeCol; uniform float uCover, uFlash, uMilk; uniform vec2 uDrift; uniform mat3 uTurn; varying vec3 vD;
void main() {
	vec3 d = normalize( vD ); float h = max( d.y, 0.0 );
	vec3 c = mix( gsSky.rgb, uZenith, pow( h, 0.6 ) );
	if ( uMilk > 0.01 ) { // z across the band, x and y along it
		vec3 s = uTurn * d; float a = atan( s.y, s.x ) * 0.6366, q = texture2D( uCloud, vec2( a, s.z * 1.1 ) ).r, r = texture2D( uCloud, vec2( a * 3.0 + 0.3, s.z * 2.7 ) ).r;
		float z = s.z + ( q - 0.5 ) * 0.16, wide = exp( -z * z * 26.0 ), core = exp( -z * z * 170.0 ), rift = smoothstep( 0.42, 0.56, r ) * exp( -( z - 0.015 ) * ( z - 0.015 ) * 420.0 );
		c += uMilk * smoothstep( 0.0, 0.3, h ) * ( vec3( 0.045, 0.035, 0.1 ) * wide * ( 0.4 + 1.2 * q ) + vec3( 0.13, 0.12, 0.17 ) * core * smoothstep( 0.1, 0.8, r ) * 1.5 ) * ( 1.0 - 0.85 * rift );
	}
	vec2 at = d.xz / ( h + 0.16 );
	float n = 0.62 * texture2D( uCloud, at * 0.11 + uDrift ).r + 0.38 * texture2D( uCloud, at * 0.27 + uDrift * 1.7 + 0.37 ).r;
	float edge = 1.0 - 0.78 * uCover, on = smoothstep( edge - 0.06, edge + 0.14, n + 0.28 * uCover ) * smoothstep( 0.0, 0.16 + 0.4 * uCover * uCover, h );
	c = mix( c, mix( uLit, uShadeCol, smoothstep( edge, edge + 0.32, n + 0.28 * uCover ) ), on * ( 0.35 + 0.6 * uCover ) );
	c = gsAirward( c, d, 1.0 );
	// the bank, looked up through: as much of it as the line leaves by its top
	float through = gsBank.z * ( gsFogF( gsBank.y ) - gsFogF( min( cameraPosition.y, gsBank.y ) ) ) / max( d.y, 0.004 );
	c = mix( c, gsAirward( gsSky.rgb, d, 1.0 ), smoothstep( gsSpan.x, gsSpan.y, through ) );
	gl_FragColor = vec4( c + uFlash * vec3( 0.7, 0.75, 0.9 ) * ( 0.4 + n ), 1.0 );
}` }));
  dome.renderOrder = 9; dome.frustumCulled = false; vault.add(dome);
  const disc = (r, tex) => { const m = new THREE.Mesh(tex ? new THREE.PlaneGeometry(r * 2, r * 2) : new THREE.CircleGeometry(r, 11), new THREE.MeshBasicMaterial({ map: tex || null, fog: false, transparent: true, depthWrite: false })); m.renderOrder = -6; m.frustumCulled = false; vault.add(m); return m; };
  const sunDisc = disc(15);
  const moonPix = new Uint8Array(32 * 32 * 4), moonTex = new THREE.DataTexture(moonPix, 32, 32); moonTex.colorSpace = THREE.SRGBColorSpace; moonTex.magFilter = THREE.NearestFilter;
  const moonDisc = disc(17, moonTex);
  const POLE = new THREE.Vector3(0, Math.sin(LAT), -Math.cos(LAT)); // the stars turn about the north, 51 degrees up
  const BAND = (() => { // the band's own axes among the stars: z is the way out of it, the rest lies along it
    const z = new THREE.Vector3(-0.62, 0.42, -0.66).normalize().applyAxisAngle(POLE, HARVEST), x = new THREE.Vector3().crossVectors(POLE, z).normalize(), y = new THREE.Vector3().crossVectors(z, x);
    return { x, y, z, m: new THREE.Matrix4().makeBasis(x, y, z).transpose() };
  })();
  const FEW = 330, MANY = 1500; // an ordinary night's, and all there are: the faint ones, most of them in the band, want a clear one
  const stars = (() => {
    const n = MANY, p = new Float32Array(n * 3), s = new Float32Array(n), v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const u = weekSeed(i, 11) * 2 - 1, a = weekSeed(i, 12) * Math.PI * 2, r = Math.sqrt(1 - u * u), b = weekSeed(i, 13), few = i < FEW;
      v.set(r * Math.cos(a), u, r * Math.sin(a));
      if (!few && i % 5 < 3) { const off = (weekSeed(i, 14) + weekSeed(i, 15) + weekSeed(i, 16) - 1.5) * 0.36; v.set(0, 0, 0).addScaledVector(BAND.x, Math.cos(a)).addScaledVector(BAND.y, Math.sin(a)).addScaledVector(BAND.z, off).normalize(); }
      p.set([v.x * 400, v.y * 400, v.z * 400], i * 3); s[i] = few ? b * b * b : 0.16 * b * b;
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('size', new THREE.BufferAttribute(s, 1));
    const m = new THREE.Points(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uOn: { value: 0 }, uTime: T },
      vertexShader: 'attribute float size; uniform float uOn, uTime; varying float vA; varying float vK; void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); float h = normalize( w.xyz - cameraPosition ).y; vK = fract( position.x * 0.37 + position.z * 0.11 ); vA = uOn * smoothstep( 0.02, 0.35, h ) * ( 0.35 + size ) * ( 0.85 + 0.15 * sin( uTime * 2.0 + size * 90.0 + position.x ) ); vec4 p = projectionMatrix * viewMatrix * w; gl_Position = vec4( p.xy, p.w * 0.99999, p.w ); gl_PointSize = 1.0 + 1.6 * size; }',
      fragmentShader: 'varying float vA; varying float vK; void main() { if ( vA < 0.02 ) discard; gl_FragColor = vec4( mix( mix( vec3( 1.0, 0.84, 0.68 ), vec3( 0.86, 0.9, 1.0 ), smoothstep( 0.0, 0.3, vK ) ), vec3( 0.7, 0.8, 1.0 ), smoothstep( 0.75, 1.0, vK ) ) * vA, 1.0 ); }' }));
    m.renderOrder = -7; m.frustumCulled = false; vault.add(m); return m;
  })();
  function drawMoon(phase) { // phase: 0 new, 0.5 full, waxing on its west side as it does in the north
    const lit = Math.cos(phase * 2 * Math.PI);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const u = (x - 15.5) / 14, v = (y - 15.5) / 14, r = Math.hypot(u, v), k = (y * 32 + x) * 4, w = Math.sqrt(Math.max(0, 1 - v * v)), side = phase < 0.5 ? u > lit * w : u < -lit * w;
      const sea = weekSeed((x >> 2) * 9 + (y >> 2), 21) > 0.66 ? 0.82 : 1, l = side ? sea : 0.4;
      moonPix[k] = 244 * l; moonPix[k + 1] = 240 * l; moonPix[k + 2] = 222 * l; moonPix[k + 3] = r < 1 ? (side ? 255 : 26) : 0; // the dark of it lets the sky through
    }
    moonTex.needsUpdate = true;
  }

  // ---------------------------------------------------------------- lightning, far off, over the high ground
  const bolt = (() => {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9 * 18), 3));
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xf2f4ff, fog: false, transparent: true, side: THREE.DoubleSide, depthWrite: false })); m.visible = false; m.frustumCulled = false; m.renderOrder = -5; vault.add(m);
    return { m, next: 9, t: 9, d: 0.5, told: true, strike() {
      const a = Math.random() * Math.PI * 2, p = geo.attributes.position; let x = 0, y = 190;
      for (let i = 0; i < 9; i++) { const x2 = x + (Math.random() - 0.5) * 34, y2 = y - 22, w = 2.4 - i * 0.2, w2 = 2.2 - i * 0.2; p.array.set([x - w, y, 0, x + w, y, 0, x2 + w2, y2, 0, x - w, y, 0, x2 + w2, y2, 0, x2 - w2, y2, 0], i * 18); x = x2; y = y2; }
      p.needsUpdate = true; m.position.set(Math.cos(a) * 330, 0, Math.sin(a) * 330); m.rotation.y = -a - Math.PI / 2; this.t = 0; this.told = false; this.d = Math.random(); this.next = 9 + Math.random() * 16;
    } };
  })();

  // One that falls, on a clear night: a scratch of light, gone in a second. Often, on the night after the bell.
  const falls = (() => {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); m.visible = false; m.frustumCulled = false; m.renderOrder = -6; vault.add(m);
    const a = new THREE.Vector3(), b = new THREE.Vector3(), to = new THREE.Vector3(), out = new THREE.Vector3(); let t = 9, next = 6, len = 1;
    return { step(dt, often) { // often: seconds between them, about; 0 for none
      t += dt; if (often && (next -= dt) <= 0) { // anywhere up there, coming down out of the band
        const w = Math.random() * Math.PI * 2, h = 0.25 + Math.random() * 0.7; a.set(Math.cos(w), h, Math.sin(w)).normalize(); to.set(Math.random() - 0.5, -0.45 - Math.random() * 0.5, Math.random() - 0.5).normalize(); len = 0.5 + Math.random() * 0.9; t = 0; next = often * (0.4 + 1.2 * Math.random());
      }
      m.visible = t < 0.9; if (!m.visible) return;
      const k = t / 0.9, head = Math.min(1, k * 1.7) * len * 0.42, tail = Math.max(0, head - 0.2 * (1 - k)), p = geo.attributes.position;
      b.copy(a).addScaledVector(to, tail).normalize().multiplyScalar(390); out.copy(a).addScaledVector(to, head).normalize().multiplyScalar(390); const wide = new THREE.Vector3().crossVectors(out, to).normalize().multiplyScalar(0.9);
      p.setXYZ(0, b.x, b.y, b.z); p.setXYZ(1, out.x + wide.x, out.y + wide.y, out.z + wide.z); p.setXYZ(2, out.x - wide.x, out.y - wide.y, out.z - wide.z); p.needsUpdate = true;
      m.material.opacity = 0.95 * (1 - k) ** 1.5;
    } };
  })();

  // ---------------------------------------------------------------- smoke, all of it: over what has burnt, dark and wide, and
  // over every hearth with a fire in it, pale and thin and nearly straight, so a fire can be steered by
  const MISTS = [[-136, -20, 5], [-137, -11, 6], [-143, -19, 6], [-147, -13, 7], [-139, -21, 5], [-149, -20, 8], [-144, -7, 6], [-151, -5, 7], [-136, -43, 6], [-141, -39, 7], [-133, -47, 6], [-143, -46, 8]], BEAMS = [[-37, 35.5, 0.9, 9], [-43, 37, 1.3, 9], [-141, -16.5, 0.9, 10], [-145, -11, 1.3, 10]];
  const SMOKE = 1000, smokeGeo = new THREE.InstancedBufferGeometry();
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(Float32Array.from([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); smokeGeo.setIndex([0, 1, 2, 0, 2, 3]);
  const smokeAt = new THREE.InstancedBufferAttribute(new Float32Array(SMOKE * 4), 4), smokeOf = new THREE.InstancedBufferAttribute(new Float32Array(SMOKE * 4), 4); // where it rises from and when; how high, how wide, how thick, how much fire's under it (2: it's not a puff but the fire's own light. 3: a lamp's, and 3.4 one that's never out. 4: mist, lying. 5: sun, coming down through leaves. -1: a hearth's)
  smokeGeo.setAttribute('base', smokeAt); smokeGeo.setAttribute('kind', smokeOf); smokeGeo.instanceCount = 0;
  const puffTex = (() => { const n = 32, d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const r = Math.hypot(x - 15.5, y - 15.5) / 15.5, k = (y * n + x) * 4, q = noiseTex.image.data[k] / 255; d.fill(255 * (0.45 + 0.55 * q), k, k + 3); d[k + 3] = 255 * clamp((1 - r) * 2.2 * (0.45 + q) - 0.05); } const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
  const smokeU = { uTime: T, uPuff: { value: puffTex }, uWind: { value: new THREE.Vector2(-1, 0) }, uCol: { value: C(0x3a3430) }, uTop: { value: C(0x8a8078) }, uFire: { value: C(0xff5a1c) }, uFireA: { value: 0 }, uAmt: { value: 1 }, uFar: { value: 0.72 }, uGlow: { value: 0 }, uPale: { value: C(0xffffff) }, uNight: { value: 0 }, uLamp: { value: 0 }, uMist: { value: 0 }, uBeam: { value: C(0) } };
  const smoke = new THREE.Mesh(smokeGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: smokeU,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, // so a puff covers and a glow adds, in the one draw
    vertexShader: `${AIR_GLSL}
attribute vec4 base; attribute vec4 kind; uniform float uTime, uGlow, uLamp, uMist; uniform vec2 uWind; uniform vec3 uBeam; varying vec2 vUv; varying vec3 vP; varying vec3 vL; varying float vG; varying float vBank;
void main() {
	gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 ); if ( kind.w > 4.5 ? uBeam.r < 0.02 : kind.w > 3.5 ? uMist < 0.02 : kind.w > 3.2 ? distance( base.xyz, cameraPosition ) > 60.0 : kind.w > 2.5 ? uLamp < 0.02 : kind.w > 1.5 && uGlow < 0.12 ) return; // no light by day, and nothing spent on it
	float life = fract( base.w + uTime * 0.021 ), k = fract( base.w * 13.7 ), tall = step( 0.1, kind.w ), pale = step( kind.w, -0.5 );
	vec3 p = base.xyz + vec3( 0.0, kind.x * pow( life, 1.45 ), 0.0 ); // slow off the ground, so it's a column there and not a string of beads
	p.xz += uWind * kind.x * mix( life * life * 0.5, pow( life, 1.6 ) * 0.95, tall ) * ( 1.0 - 0.55 * pale ) + vec2( sin( life * 9.0 + k * 20.0 ), cos( life * 7.0 + k * 31.0 ) ) * kind.y * mix( 0.5, 0.36, tall ) * life;
	float w = kind.y * ( 0.36 + 1.5 * life ), a = k * 6.28 + uTime * 0.05 * ( k - 0.5 );
	if ( kind.w > 1.5 ) { life = 0.2; p = base.xyz; a = 0.0; w = kind.y * ( 0.94 + 0.06 * sin( uTime * 5.0 + base.x ) * sin( uTime * 3.1 + base.z ) ); }
	if ( kind.w > 3.5 ) { // mist lies where it's put and goes to and fro; a beam leans to the sun
		vec3 up = kind.w > 4.5 ? normalize( vec3( gsSun.xz * 0.7, 1.0 ).xzy ) : vec3( 0.0, 1.0, 0.0 ), side = normalize( cross( base.xyz - cameraPosition, up ) );
		vP = base.xyz + ( kind.w > 4.5 ? vec3( 0.0 ) : vec3( 1.6 * sin( uTime * 0.06 + k * 6.28 ), 0.0, 1.6 * cos( uTime * 0.047 + k * 9.0 ) ) ) + up * kind.x * ( kind.w > 4.5 ? 1.0 : 0.75 + 0.6 * k ) * ( position.y * 0.5 + 0.5 ) + side * kind.y * position.x;
		vUv = position.xy * 0.5 + 0.5; vL = vec3( k, kind.z, kind.w ); vG = 0.0; vBank = 0.0; gl_Position = projectionMatrix * viewMatrix * vec4( vP, 1.0 ); return;
	}
	float far = distance( p, cameraPosition ); if ( kind.w > 1.5 ) vBank = gsBankOn( cameraPosition, p ); if ( kind.w > 2.5 ) w *= 1.0 + 0.9 * vBank + far * 0.012; // a lamp's: wider in the fog
	if ( pale > 0.5 ) a *= 0.12; // drawn up long and hardly turning, so they run into one another: a thread, and not beads on one
	vec2 q = position.xy * w * vec2( 1.0, 1.0 + 1.5 * pale ); q = vec2( q.x * cos( a ) - q.y * sin( a ), q.x * sin( a ) + q.y * cos( a ) );
	vUv = position.xy * 0.5 + 0.5; vP = p; vL = vec3( life, abs( kind.z ) * smoothstep( 0.0, 0.05, life ) * ( 1.0 - smoothstep( 0.55, 1.0, life ) ), kind.w );
	if ( kind.z < 0.0 ) { float n = kind.y < 1.75 ? 18.0 : 26.0; vL.y *= smoothstep( n, n * 2.1, distance( base.xyz, cameraPosition ) ); } // over a captain's ground, or a camp: it's there from anywhere but there
	if ( kind.w > 1.5 && kind.w < 2.5 && q.y < 0.0 ) q.y *= mix( 0.22, 0.8, smoothstep( 0.1, 0.7, ( cameraPosition.y - p.y ) / far ) ); // a fire's light lies along the ground, and is only round from above
	vec3 at = p + vec3( q, 0.0 ) * mat3( viewMatrix ); vG = at.y - base.y;
	if ( kind.w < 1.5 ) vBank = gsBankOn( cameraPosition, at ); // asked at a puff's four corners and not in every point of it: so the foot of it goes down into the bank
	vec4 v = viewMatrix * vec4( p, 1.0 ) + vec4( q, 0.0, 0.0 ); gl_Position = projectionMatrix * v;
	// It's in front of whatever stands in it (the ground and the treetops would cut it like paper): a light always, and smoke when it's looked down on
	float near = kind.w > 2.5 ? 0.7 : min( kind.w > 1.5 ? 0.7 * w : ( 0.6 * w + 1.9 * max( 0.0, w + base.y - p.y ) ) * step( 0.7, kind.w ) * smoothstep( 18.0, 28.0, cameraPosition.y ), max( 0.0, far - 14.0 ) );
	if ( near > 0.0 ) { vec4 n = projectionMatrix * vec4( v.xyz * ( 1.0 - near / length( v.xyz ) ), 1.0 ); gl_Position.z = n.z / n.w * gl_Position.w; }
}`,
    fragmentShader: `${AIR_GLSL}
uniform sampler2D uPuff; uniform vec3 uCol, uTop, uFire, uPale; uniform float uFireA, uAmt, uFar, uGlow, uNight, uLamp, uMist; uniform vec3 uBeam; varying vec2 vUv; varying vec3 vP; varying vec3 vL; varying float vG; varying float vBank;
void main() {
	if ( vL.z > 3.5 ) {
		float d = distance( vP, cameraPosition ), x = 1.0 - 4.0 * ( vUv.x - 0.5 ) * ( vUv.x - 0.5 );
		if ( vL.z > 4.5 ) { gl_FragColor = vec4( uBeam * vL.y * x * x * smoothstep( 0.0, 0.3, vUv.y ) * ( 1.0 - smoothstep( 0.45, 1.0, vUv.y ) ) * ( 0.7 + 0.5 * texture2D( uPuff, vec2( vUv.x * 0.5 + 0.25, vUv.y * 0.2 + 0.4 ) ).r ) * smoothstep( 2.5, 8.0, d ), 0.0 ); return; }
		float t = texture2D( uPuff, vUv * vec2( 0.75, 0.3 ) + vec2( 0.12, 0.1 + 0.6 * vL.x ) ).r, a = ( 0.25 + t ) * vL.y * uMist * x * smoothstep( 0.0, 0.45, vUv.y ) * ( 1.0 - smoothstep( 0.1, 1.9 * t - 0.6, vUv.y ) ) * smoothstep( 4.0, 13.0, d ); // its top's as ragged as wool
		if ( a < 0.02 ) discard;
		gl_FragColor = vec4( uPale * 0.8 * a, a ); return;
	}
	if ( vL.z > 2.5 ) { // a lamp, after dark
		float g = max( 0.0, 1.0 - 2.0 * length( vUv - 0.5 ) ); g *= g * vL.y * ( vL.z > 3.2 ? 1.0 : uLamp ) * ( 1.0 - 0.6 * vBank ) * smoothstep( 1.5, 5.0, distance( vP, cameraPosition ) );
		if ( g < 0.01 ) discard;
		gl_FragColor = vec4( ( vL.z > 3.2 ? vec3( 1.0, 0.36, 0.07 ) : vec3( 1.0, 0.56, 0.2 ) ) * g, 0.0 ); return;
	}
	if ( vL.z > 1.5 ) {
		float g = max( 0.0, 1.0 - 2.0 * length( vUv - 0.5 ) ); g = pow( g, 2.4 ) * ( 0.5 + 0.7 * texture2D( uPuff, vUv * 0.6 + 0.2 ).r ) * vL.y * ( uGlow - 0.1 ) * uAmt * ( 1.0 - 0.6 * vBank ) * ( 1.0 - 0.45 * smoothstep( 12.0, 30.0, cameraPosition.y ) ) * smoothstep( 40.0, 95.0, distance( vP, cameraPosition ) ); // from near by it's the air that's lit, and a sheet of light would cut the walls
		if ( g < 0.01 ) discard;
		gl_FragColor = vec4( mix( uFire * vec3( 0.75, 0.5, 0.7 ), uFire, g ) * g, 0.0 ); return;
	}
	vec4 t = texture2D( uPuff, vUv ); float a = t.a * vL.y * uAmt, d = distance( vP, cameraPosition );
	if ( vL.z < -0.5 ) { // a hearth's: as light as the sky it stands in, and lit from under at the foot of it
		a = min( 0.9, t.a * vL.y * ( 1.0 + 1.1 * uNight * smoothstep( 22.0, 55.0, d ) ) ) * ( 1.0 - 0.92 * vBank ) * smoothstep( 3.0, 30.0, d );
		if ( a < 0.02 ) discard;
		vec3 c = uPale * ( 0.72 + 0.4 * t.r ) * ( 1.12 - 0.3 * vUv.x ) + uFire * exp( -vL.x * 16.0 ) * ( 0.12 + 0.3 * uNight );
		c = mix( c, gsAirward( gsSky.rgb, normalize( vP - cameraPosition ), smoothstep( 50.0, 240.0, d ) ), 0.6 * smoothstep( 70.0, 330.0, d ) );
		gl_FragColor = vec4( c * a, a ); return;
	}
	float up = smoothstep( 20.0, 28.0, cameraPosition.y ) * step( 0.7, vL.z ); // over a burning place, under a jackdaw: it thins as she comes to it, and stands clear of the treetops, or they cut it like paper
	a *= ( 1.0 - 0.92 * vBank ) * smoothstep( 1.5 + 10.0 * up, 9.0 + 46.0 * up, d ) * smoothstep( -0.3, 0.3 + 1.4 * vL.z + 12.0 * up * ( 1.0 - smoothstep( 60.0, 110.0, d ) ), vG );
	if ( a < 0.02 ) discard;
	vec3 c = mix( uCol, uTop, smoothstep( 0.05, 0.8, vL.x ) ) * ( 0.7 + 0.5 * t.r );
	c += uFire * ( uFireA * ( exp( -vL.x * 14.0 ) + 0.12 * ( 1.0 - vUv.y ) ) + vL.z * uGlow * ( 0.12 + 0.88 * smoothstep( 10.0, 100.0, d ) ) * exp( -vL.x * 5.5 ) * ( 1.3 - 0.8 * vUv.y ) ) * t.r;
	c = mix( c, gsAirward( gsSky.rgb, normalize( vP - cameraPosition ), smoothstep( 50.0, 240.0, d ) ), uFar * smoothstep( 50.0, 330.0, d ) );
	gl_FragColor = vec4( c * a, a );
}` }));
  smoke.frustumCulled = false; smoke.renderOrder = -4; smoke.visible = false; scene.add(smoke);

  // ---------------------------------------------------------------- the coat, what falls, and her tracks in the snow
  const coat = makeCoat(THREE), falling = makeFalling(THREE, coat); scene.add(falling.group);
  const TRACKS = 160, tracks = new THREE.InstancedMesh(new THREE.CircleGeometry(0.13, 6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x7486a6, transparent: true, opacity: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }), TRACKS);
  tracks.count = 0; tracks.visible = false; tracks.frustumCulled = false; scene.add(tracks);
  let trackN = 0; const m4 = new THREE.Matrix4(), quat = new THREE.Quaternion(), tm = new THREE.Matrix4(), up = new THREE.Vector3(), side = new THREE.Vector3(), ahead = new THREE.Vector3();

  // ---------------------------------------------------------------- the state
  let X = null, renderer = null, roofs = null, time = 0, dark = 0, ready = false;
  let hour = 8, week = 0, season = 'season/autumn', kind = CLEAR ? 'clear' : 'fog', phase = 'haze', rung = false, night = 0, alt = 30, grey = 0, drifted = 0; // drifted: how far the bank's top has gone along on the wind
  let shown = null, dirty = false, tell = -1, saveT = 0, toldDusk = false, toldNight = false, snap = true, fair = false, asleep = false, starry = 0;
  const Q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
  // ?weather=rain (or auto, the week's own), ?hour=17.5 for a look at one. ?manual keeps the ordinary fog unless it's asked.
  const askedKind = KINDS[Q.get('weather')] ? Q.get('weather') : null, fixed = CLEAR ? 'clear' : askedKind || (Q.has('manual') && Q.get('weather') !== 'auto' ? 'fog' : null);
  const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)'); // no flash, then, and no light going round
  if (Q.has('hour')) hour = clamp(+Q.get('hour') || 0, 0, 24);
  const cur = { h: C(0xffffff), z: C(0xffffff), east: C(0x8c7460), eastA: 0.42, ash: 0, embers: 0, red: 0, fire: 0.1, dim: 1 };
  const air = { t0: 3, t1: 6, near: 26, far: 95, d0: 20, d1: 46, thick: 1, h0: HAZE[0], h1: HAZE[1], veil: 0, gloom: 0, cover: 0.3, sun: 1, shade: 0.6, wind: 0.8 };
  const wind = { x: -0.8, z: 0 }, want = {}, weather = { kind, line: '', wind, rain: 0, snow: 0, thunder: false };
  const light = C(0xffffff), sunCol = C(0xffffff), groundCol = C(0), skyCol = C(0), tmp = C(0), tmp2 = C(0), yearH = C(0xffffff), yearZ = C(0xffffff), slate = C(0);
  const emit = (name, data) => X?.bus?.emit(name, data);

  /** The year's week, 0 to 52 from midwinter: the season is the world's, and the week within it is hers. */
  const yearWeek = () => (STARTS[season] + ((week % 13) + 13) % 13) % 52;
  const decl = () => -TILT * Math.cos((yearWeek() / 52) * 2 * Math.PI);
  const halfDay = () => Math.acos(clamp(-Math.tan(LAT) * Math.tan(decl()), -1, 1)) / (15 * RAD); // hours from noon to sunset
  const morning = () => 12 - halfDay() + 0.95;
  const evening = () => 12 + halfDay() - 1.9; // gold still, with a few minutes of it to come before the sun goes
  /** Where the sun (or, with its own declination, the moon) stands: x east, y up, z south. */
  function place(out, h, d) {
    const H = (h - 12) * 15 * RAD;
    out.set(-Math.cos(d) * Math.sin(H), Math.sin(LAT) * Math.sin(d) + Math.cos(LAT) * Math.cos(d) * Math.cos(H), -(Math.cos(LAT) * Math.sin(d) - Math.sin(LAT) * Math.cos(d) * Math.cos(H)));
    return out;
  }

  /** The moon by the week: 0 new, 0.5 full. On the night after the bell it's a paring, and gone early, and leaves it to the stars. */
  const moonPhase = () => (rung && fair ? 0.09 : (week * 7 / 29.53 + 0.36) % 1);

  // ---------------------------------------------------------------- the year's turn, and each new day
  function rollWeek() {
    const first = season === 'season/winter' && week % 13 === 0; // (a season's thirteen weeks: hearths.js)
    kind = shown?.weather || (first && !CLEAR && !askedKind && fixed ? 'snow' : fixed) || (rung && fair ? 'clear' : phase === 'redsky' && !rung ? 'fog' : rollWeather(week, season, first));
    const a = weekSeed(week, 3), k = shown?.weather ? KINDS[kind] : KINDS[kind];
    // The wind is mostly out of the east (which is how the ash gets here); some weeks it goes round.
    const t = Math.PI + (a < 0.8 ? (a - 0.4) * 1.6 : (a - 0.9) * 26); wind.dx = Math.cos(t); wind.dz = Math.sin(t); wind.v = k.wind;
    drawMoon(moonPhase());
    weather.kind = kind; weather.thunder = !!k.thunder;
    weather.line = rung && fair ? '' : phase === 'redsky' && !rung ? WORDS.redsky : WORDS.day[kind] || '';
    seasonTone();
  }
  function seasonTone() {
    const w = yearWeek(), was = coat.uBare.value, bare = coat.uBare.value = w >= 49 || w < 10 ? 1 : w > 44 ? (w - 44) * 0.11 : w < 13 ? (13 - w) * 0.2 : 0; let i = 0; // the crowns: thin by the end of autumn, bare all winter, and back in three weeks of spring
    coat.uMay.value = sm(10, 12, w) * (1 - sm(17, 20, w)); coat.uStrew.value.set(w >= 36 && w < 49 ? 0.35 + 0.65 * sm(36, 45, w) : 0, sm(11, 14, w) * (1 - sm(20, 24, w)));
    if (X) for (const m of [X.mats.leaf, X.mats.fringe]) if (m?.userData.year) m.map = m.userData.year[season] || m.userData.year.rest;
    if ((bare === 1) !== (was === 1)) { for (const c of shade.lands) c.geometry.setDrawRange(0, bare === 1 ? c.userData.bare : Infinity); shade.primed = false; coat.uRoof.value = null; } // a bare tree throws a bare tree's shadow, and keeps nothing off the ground
    while (i < YEAR.length - 2 && YEAR[i + 1][0] <= w) i++;
    const a = YEAR[i], b = YEAR[i + 1], k = (w - a[0]) / (b[0] - a[0]);
    yearH.lerpColors(a[1], b[1], k); yearZ.lerpColors(a[2], b[2], k);
    const mix = (out, p, q) => out.set(lerp(p[0], q[0], k), lerp(p[1], q[1], k), lerp(p[2], q[2], k), lerp(p[3], q[3], k));
    mix(coat.grass.value, a[3], b[3]); mix(coat.leaf.value, a[4], b[4]);
  }
  function newDay() {
    turnWeek(); snap = true; dawn();
  }
  function dawn() {
    sweep = null; toldDusk = toldNight = false; hour = morning(); // by the new week's sun
    X?.body?.flag('sky/hour', hour);
  }
  /** The week is another one: its weather, its moon, and what of last week's fires is still alight. */
  function turnWeek() {
    dirty = false; fair = false; tell = 0.7; saying = null; tracks.count = 0; trackN = 0;
    week = X?.body?.s.weeks || 0; rollWeek(); if (X) { blacken(); raiseSmoke(); }
  }
  // She has rung: the only wholly clear evening anyone is promised. It's kept with her week, so a reload finds it again.
  function evenfall() {
    const at = shown || !X ? undefined : X.body.flag('sky/bell');
    fair = at === undefined || at === week || (asleep && X.body.flag('sky/sleep') === week);
    if (at !== undefined) return;
    // Out of a red night the hour can simply be evening: the red hides the change. Any other hour goes there in six seconds.
    if (X && ready && !shown && phase !== 'redsky') { sweep = evening(); sweepBy = Math.max(0.5, Math.abs(sweep - hour)) / 6; } else hour = evening();
    if (X && !shown) X.body.flag('sky/bell', week);
  }
  // And the second time, for sleep: it's night by the time the last of them has gone up, whatever hour she rang at, and clear.
  function nightfall() {
    if (!X || (X.body.flag('sky/sleep') ?? -1) >= 0) return;
    X.body.flag('sky/sleep', week); fair = true;
    if (hour > 5 && hour < DEEP) { sweep = DEEP; sweepBy = Math.max(0.3, DEEP - hour) / 24; }
  }

  // ---------------------------------------------------------------- weeks going by in the picture
  let gone = null; // { t, secs, from, turns, k, at, ok, over }: while she sleeps by a fire
  /** weeks go by in about so many seconds: the sun goes down and round, the stars turn, and the light comes up on another
   *  week. at() is called once, in the middle of the last night of them, and is where the weeks are counted (hearths.js's
   *  rest), so whatever changes changes in the dark. The promise is kept when it's morning. It's never quicker than a
   *  night a second. At red sky, and for whoever asked for less motion, the light doesn't go round: it sinks and comes back. */
  function pass(weeks = 1, seconds = 2, at = null) {
    if (gone) through();
    const from = hour % 24, turns = (weeks > 1 && !red() ? 2 : 1) + (from > 16 ? 1 : 0); // begun at evening, there's another day of the week to see yet
    toldDusk = toldNight = true; sweep = null; saying = null;
    return new Promise((ok) => { gone = { t: 0, secs: Math.max(seconds, turns), from, turns, k: 0, at, ok, over: false }; });
  }
  /** How far into the night of it she is: 0, up to 1 in the middle of the last night, and back to 0 by morning. A fire burns low by it. */
  const passing = () => (gone ? sm(0, 1, gone.k < 0.6 ? gone.k / 0.6 : (1 - gone.k) / 0.4) : 0);
  function midnight() {
    if (gone.over) return;
    gone.over = true;
    try { gone.at?.(); } finally { if (G.version !== version) api.sync(); if (dirty || (X?.body?.s.weeks || 0) !== week) turnWeek(); snap = true; }
  }
  function through() { const g = gone; midnight(); gone = null; dawn(); g.ok(); }
  function passBy(dt) {
    gone.t += dt; const k = gone.k = clamp(gone.t / gone.secs);
    if (k >= 1) { through(); return; }
    if (k >= 0.6) midnight();
    if (calm?.matches) hour = gone.over ? morning() : gone.from;
    else hour = k < 0.6 ? (gone.from + (24 * gone.turns - gone.from) * (k / 0.6) ** 1.3) % 24 : morning() * (1 - ((1 - k) / 0.4) ** 2); // slow to go and slow to come, and never held at the dark
  }

  // ---------------------------------------------------------------- shadows: a small map of the sun's round her
  const SH = 512, REACH = 17, LAYER_SHADOW = 5;
  const shade = { on: true, why: '', lands: [], cells: 0, n: 0, slow: 0, target: null, cam: new THREE.OrthographicCamera(-REACH, REACH, REACH, -REACH, 1, 150), mat: null, busy: false, primed: false, eye: new THREE.Vector3(), t: 0, dir: new THREE.Vector3(0, 1, 0), last: 0, avg: 16 };
  shade.cam.layers.set(LAYER_SHADOW);
  function makeShadows(lib, mats) {
    shade.target = new THREE.WebGLRenderTarget(SH, SH, { depthBuffer: true, generateMipmaps: false });
    const d = shade.target.depthTexture = new THREE.DepthTexture(SH, SH); d.compareFunction = THREE.LessEqualCompare; d.magFilter = d.minFilter = THREE.LinearFilter;
    coat.uShade.value = d;
    shade.mat = new THREE.MeshBasicMaterial({ colorWrite: false, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 });
    // The land's walls, trees and roofs again, cut into squares of 16 paces so only the near ones are drawn: positions alone.
    const casts = new Set([mats.stone, mats.wood, mats.slate, mats.leaf]), some = new Set((lib.changes || []).flatMap((t) => t.meshes)); // (the crowns go in at the end of each square, so that winter can leave them off)
    // What's only there at some turn of the world has squares of its own, and casts when it's there.
    for (const [meshes, turn] of [[lib.meshes.filter((m) => !some.has(m)), null], ...(lib.changes || []).map((t) => [t.meshes, t])]) {
      const cells = new Map();
      for (const m of meshes) if (casts.has(m.material)) {
        const p = m.geometry.attributes.position.array, crown = m.geometry.attributes.crown?.array;
        for (let i = 0; i < p.length; i += 9) {
          const k = `${Math.floor((p[i] + p[i + 3] + p[i + 6]) / 48)},${Math.floor((p[i + 2] + p[i + 5] + p[i + 8]) / 48)}`;
          let c = cells.get(k); if (!c) cells.set(k, (c = [[], []]));
          const to = c[crown?.[i / 3] ? 1 : 0]; for (let j = 0; j < 9; j++) to.push(p[i + j]);
        }
      }
      for (const [a, crown] of cells.values()) {
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(a.concat(crown), 3));
        const m = new THREE.Mesh(geo, shade.mat); m.layers.set(LAYER_SHADOW); m.matrixAutoUpdate = false; scene.add(m);
        m.userData.bare = a.length / 3; if (coat.uBare.value === 1) geo.setDrawRange(0, m.userData.bare); shade.lands.push(m); if (turn) { m.userData.turn = turn; m.visible = turn.on; }
      }
      shade.cells += cells.size;
    }
  }
  // Beasts cast too, the near ones: once a second, whatever has come within a few paces of her is put on the shadows' layer.
  const wp = new THREE.Vector3(), landMeshes = new Set();
  const cast = (o, on) => { if (o.isMesh && o.material?.isMeshLambertMaterial && !o.material.transparent && o.geometry.attributes.position.count < 6000) on ? o.layers.enable(LAYER_SHADOW) : o.layers.disable(LAYER_SHADOW); for (const c of o.children) cast(c, on); };
  function nearCasters() {
    const P = X.P.pos, each = (o) => { if (landMeshes.has(o) || o === vault || o === falling.group || o.isLight || (o.layers.mask & 1) === 0) return; if (o.children.length > 14 || (o === X.crews?.layer)) { for (const c of o.children) each(c); return; } if (!o.visible) return; o.getWorldPosition(wp); cast(o, wp.distanceTo(P) < 15); };
    for (const o of scene.children) each(o);
  }
  const focus = new THREE.Vector3(), ex = new THREE.Vector3(), ey = new THREE.Vector3(), ez = new THREE.Vector3();
  function castShadows(r) {
    // Drawn once whatever the light: a shadow sampler with no depth texture behind it, and WebGL won't draw the land at all.
    if (!shade.target || (coat.uShadeK.value.x <= 0 && shade.primed)) return;
    if (shade.n++ % 2 && shade.primed && shade.eye.distanceToSquared(camera.position) < 4) return; // every other frame, unless the camera has jumped
    shade.primed = true; shade.eye.copy(camera.position);
    const c = shade.cam, a = Math.asin(clamp(sun.position.y / sun.position.length(), 0.05, 1)), up = REACH * Math.sin(a) + 7 * Math.cos(a);
    ez.copy(sun.position).normalize(); ex.set(ez.z, 0, -ez.x).normalize(); ey.crossVectors(ez, ex);
    camera.getWorldDirection(focus).setY(0); if (focus.lengthSq() < 1e-6) focus.set(0, 0, 1);
    focus.normalize().multiplyScalar(12).add(camera.position);
    const P = X.P.pos; focus.y = Math.hypot(P.x - focus.x, P.z - focus.z) < 24 ? P.y + 1 : X.lib.height(focus.x, focus.z) + 1;
    // moved a whole texel at a time, so the edges of the shadows don't crawl as she walks
    const tx = (2 * REACH) / SH, ty = (2 * up) / SH, u = Math.round(focus.dot(ex) / tx) * tx, v = Math.round(focus.dot(ey) / ty) * ty, w = focus.dot(ez);
    c.top = up; c.bottom = -up; c.updateProjectionMatrix();
    c.position.set(0, 0, 0).addScaledVector(ex, u).addScaledVector(ey, v).addScaledVector(ez, w + 90);
    c.matrixWorldAutoUpdate = false; c.matrixWorld.makeBasis(ex, ey, ez).setPosition(c.position); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    coat.uShadeM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const was = r.getRenderTarget(), over = scene.overrideMaterial, au = scene.matrixWorldAutoUpdate;
    shade.busy = true; scene.overrideMaterial = shade.mat; scene.matrixWorldAutoUpdate = false;
    r.setRenderTarget(shade.target); r.render(scene, c); r.setRenderTarget(was);
    scene.overrideMaterial = over; scene.matrixWorldAutoUpdate = au; shade.busy = false;
  }
  // The frame's own clock says whether this phone can afford them: if a second and a half goes by under 40 frames a
  // second with the shadows on, they go, and if it's still slow after that, half of what's falling goes too.
  function watchFrames() {
    const now = performance.now(), d = now - shade.last; shade.last = now;
    if (d > 250 || d <= 0 || Q.has('manual')) return;
    shade.avg += (d - shade.avg) * 0.04; shade.slow = shade.avg > 25 ? shade.slow + 1 : 0;
    if (shade.slow > 60) { shade.slow = 0; shade.avg = 16; if (shade.on) { shade.on = false; shade.why = 'slow'; } else falling.thin = 0.45; }
  }

  // ---------------------------------------------------------------- meeting the rest of the game
  let lantern = null, waterMesh = null, waterWas = null, landSmoke = null;
  // The ground the crews have burnt goes black, and over the weeks it comes up green. The world keeps that it burnt; her body
  // keeps the week she first knew of it. (The Burning itself was built burnt.)
  let blackAs = '', since = {}; // since: how many weeks ago each of them burnt
  function blacken() {
    const at = {}; for (const [k, v] of G.w.facts) if (k.startsWith('place/') && k.endsWith('\u0000burnt') && k !== 'place/burning\u0000burnt') { const p = k.split('\u0000')[0], f = `sky/burnt/${p.slice(6)}`; let w = X.body.flag(f); if (w === undefined || w === null || w === 0) { w = week + 1; X.body.flag(f, w); } at[p] = Math.max(0, week + 1 - w); }
    since = at;
    const now = JSON.stringify(at); if (now === blackAs) return; blackAs = now;
    const glyphs = {}; for (const p in at) for (const c of X.world.places[p]?.glyphs || '') glyphs[c] = at[p];
    coat.uChar.value.lay((x, z) => glyphs[X.lib.cell(x, z).glyph] ?? -1, noise);
  }
  /** main.js may hand X over; if it doesn't, the first frame finds it. */
  function join(x) {
    if (X || !x?.body || !x.lib) return;
    X = x; week = shown?.week ?? (X.body.s.weeks || 0);
    if (!Q.has('hour') && shown?.hour === undefined) hour = X.body.flag('sky/hour') ?? morning();
    asleep = G.one('mercy/bell', 'calledToSleep') === YES;
    if (rung) evenfall();
    for (const m of X.lib.meshes) landMeshes.add(m);
    const M = X.mats;
    for (const [name, m] of Object.entries(M)) if (['stone', 'flag', 'grass', 'leaf', 'wood', 'slate'].includes(name)) dress(m, coat, name);
    { const L = X.lib.landmarks; panes(THREE, M.ember, X.lib.meshes, [...L.lanterns, ...L.lamps], coat); }
    lantern = X.lantern || scene.children.find((o) => o.isPointLight && o.color.getHex() === 0xffc878) || null;
    waterMesh = X.lib.meshes.find((m) => m.material === M.water); landSmoke = X.lib.meshes.find((m) => m.material === M.smoke);
    for (const m of X.lib.meshes) if (m.material === M.water) m.renderOrder = -5; // before the smoke, or the water's painted over it and what stands in the water cuts it out like paper
    if (landSmoke) landSmoke.visible = false; // the Burning's still smoke, before there was any that moved
    makeShadows(X.lib, M);
    X.bus.on('rest', () => (dirty = true)); X.bus.on('wake', () => (dirty = true)); X.bus.on('planted', () => blacken()); // (what she's planted greens it that minute)
    X.bus.on('step', track);
    X.sys.sky ||= { line: () => (saying && !atGate() ? saying.text : ''), still: (dt) => tick(dt, false) };
    api.sync(); rollWeek(); snap = true;
    emit('weather', { kind, line: weather.line, week, season, first: true });
  }
  /** Is there a roof, or a tree, over this point? What the rain and the snow go by, so it's free to ask. */
  const covered = (p) => !!roofs && roofs.at(p.x, p.z) - 0.7 > p.y;
  function track() { // where she has trodden the snow down
    if (!X || !(coat.uLie.value.x > 0.4) || dark > 0) return;
    const P = X.P.pos; if (covered(P)) return;
    const f = X.P.face, H = X.lib.height, dx = Math.sin(f), dz = Math.cos(f);
    up.set(H(P.x - 0.4, P.z) - H(P.x + 0.4, P.z), 0.8, H(P.x, P.z - 0.4) - H(P.x, P.z + 0.4)).normalize(); // laid to the slope
    side.set(dz, 0, -dx).addScaledVector(up, -(dz * up.x - dx * up.z)).normalize(); ahead.crossVectors(side, up);
    for (let k = 0; k < 2; k++) { // both feet, one half a stride behind the other
      const s = k ? 0.12 : -0.12, b = -0.6 * k;
      tm.makeBasis(side, up, ahead).setPosition(P.x + side.x * s + ahead.x * b, P.y + 0.05 + side.y * s + ahead.y * b, P.z + side.z * s + ahead.z * b);
      tracks.setMatrixAt(trackN, tm); trackN = (trackN + 1) % TRACKS; tracks.count = Math.min(TRACKS, Math.max(tracks.count, trackN));
    }
    tracks.instanceMatrix.needsUpdate = true;
  }
  /** The lamps out of doors, or, when she's below ground, the ones down there with her (landmarks.deep): the nearest sixteen to her light what's by them (weather.js). The farther ones and the last of the row are
   *  fainter, so none of them comes on or goes out as she walks. The land's lanterns; the Library's own (landmarks.lamps), where there's no
   *  lantern by; and in each gate, for the four that hang there, two in the middle of the way (landmarks.lanterns: nothing's hung there, so
   *  there's no ring round them in the fog). */
  let lamps = null, deep = null, below = false, lamplit = 0; const LIT = Array.from({ length: LAMPS }, () => new THREE.Vector4(0, -999, 0, 0)), far2 = (l) => (l.x - X.P.pos.x) ** 2 + (l.z - X.P.pos.z) ** 2;
  const L_ = () => X.lib.landmarks || {}, hung = (l) => !(X.lib.gates || []).some((g) => Math.hypot(l.x - g.p.x, l.z - g.p.z) < 3.4);
  /** Is she by the lamps of a room: below the ground, or up under a roof that has its own (the barn's loft, the Granary)? */
  const roomed = () => dark > 0.5 || (covered(X.P.pos) && L_().deep?.some((l) => far2(l) < 120 && l.y > X.P.pos.y && l.y < X.P.pos.y + 6)) || false;
  function nearLamps() { hers(); below = roomed(); const L = L_().lanterns || []; lamps ||= [...L, ...(L_().lamps || []).filter((b) => !L.some((l) => l.distanceTo(b) < 3.6))]; deep ||= [...(L_().deep || [])]; const y = X.P.pos.y; if (below) deep.sort((a, b) => far2(a) + 9 * (a.y - y) ** 2 - far2(b) - 9 * (b.y - y) ** 2); else lamps.sort((a, b) => far2(a) - far2(b)); }
  function lightLamps(how) {
    if (X && dark > 0.5 && !below) nearLamps(); // (at once, going in: she'd be unlit for the first second in every room)
    const row = below ? deep : lamps, end = Math.min(3000, row?.[LAMPS] ? far2(row[LAMPS]) : 3000);
    LIT.forEach((l, i) => { const at = how > 0.02 && row?.[i], w = at ? how * sm(end, end * 0.6, far2(at)) : 0; if (w > 0) l.set(at.x, at.y, at.z, w); else l.set(0, -999, 0, 0); });
  }
  // Of those, the ones whose light can fall on anything in the picture (it reaches six and two-thirds paces): the rest cost as much and show nothing.
  const frustum = new THREE.Frustum(), ball = new THREE.Sphere(new THREE.Vector3(), 6.7), inView = [];
  // Mercy, once she's hung in the tower (library.js, tower.bell): the sun on her shoulder, as a star that's there from the fields, and her lamp after dark.
  let aloft = null; const herLamp = new THREE.Vector4(0, -999, 0, 0), toCam = new THREE.Vector3(), toSun = new THREE.Vector3();
  const glint = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3)), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uCol: { value: new THREE.Color() }, uK: { value: 0 } },
    vertexShader: 'void main() { vec4 v = modelViewMatrix * vec4( position, 1.0 ); gl_Position = projectionMatrix * v; gl_PointSize = clamp( 3.4 * 216.0 / -v.z, 9.0, 21.0 ); }',
    fragmentShader: 'uniform vec3 uCol; uniform float uK; void main() { vec2 d = abs( gl_PointCoord - 0.5 ) * 2.0; float a = pow( max( 0.0, 1.0 - 1.7 * length( d ) ), 2.0 ) * 1.6 + 0.8 * max( 0.0, 1.0 - d.x - 9.0 * d.y ) + 0.8 * max( 0.0, 1.0 - d.y - 9.0 * d.x ); if ( a * uK < 0.02 ) discard; gl_FragColor = vec4( uCol * a * uK, 1.0 ); }' }));
  glint.frustumCulled = false; glint.visible = false; glint.renderOrder = 5; scene.add(glint);
  /** Has the land turned (a crown burnt, a barn put up)? Then so have the roofs and the shadows. */
  let turnAs = null; function turned() { let n = 0; for (const t of X.lib.changes || []) n = (Math.imul(n, 31) + (t.on ? 1 : 2)) | 0; if (n === turnAs) return; coat.uRoof.value = null; turnAs = n; shade.primed = false; for (const m of shade.lands) if (m.userData.turn) m.visible = m.userData.turn.on; }
  function hers() { // is she up there? asked with the lamps
    turned();
    const b = X.lib.tower?.bell, w = X.body.s.weeks || 0, up = (b?.up(rung, w - (X.body.flag('sky/bell') ?? w)) && b) || null; if (up !== aloft) { aloft = up; hearthsAs = 0; }
  }
  function shine(cam, sunlight, how) {
    herLamp.w = aloft ? how * 1.3 : 0; if (herLamp.w) herLamp.set(aloft.lamp.x, aloft.lamp.y, aloft.lamp.z, herLamp.w);
    if (!(glint.visible = !!aloft && sunlight > 0.05)) return;
    const b = aloft.at, k = aloft.scale; toCam.copy(cam.position).sub(b); const d = toCam.length(), f = scene.fog; toCam.setY(0).normalize(); toSun.copy(dir).setY(0).normalize();
    toSun.lerp(toCam, 1.15).normalize(); // on the side of her between the sun and whoever's looking, and never quite at her edge
    glint.position.set(b.x + toSun.x * 1.08 * k, b.y - 1.9 * k, b.z + toSun.z * 1.08 * k); glint.updateMatrixWorld();
    const s = Math.sin((cam.position.x + cam.position.z) * 1.7 + cam.position.y * 2.3) * 0.5 + Math.sin(time * 0.9) * 0.2 + Math.sin(time * 2.3) * 0.12; // it goes and comes as she walks
    glint.material.uniforms.uK.value = sunlight * (0.72 + 0.4 * s) * (1 - 0.75 * sm(f.near, f.far, d)); glint.material.uniforms.uCol.value.copy(pal[6]).lerp(tmp.setRGB(1, 0.9, 0.6), 0.4);
  }
  // Who's out to hurt her, asked now and then; where they stand, at every picture.
  let his = []; const hisAt = Array.from({ length: 8 }, () => ({ x: -999, z: -999 }));
  function whose() {
    his.length = 0; if (!red()) return;
    const P = X.P.pos, add = (root) => root.traverse((o) => { if (o.isSkinnedMesh) his.push({ o, d: o.getWorldPosition(wp).distanceToSquared(P) }); });
    for (const f of X.sys.combat?.foes || []) if (f.alive && f.rig) add(f.rig.root);
    for (const b of X.crews?.layer?.children || []) if (b.userData.loyal && b.visible) add(b);
    his.sort((a, b) => a.d - b.d); his.length = Math.min(8, his.length);
  }
  function hisSeen() { for (let i = 0; i < 8; i++) { const e = his[i]?.o.matrixWorld.elements; hisAt[i].x = e ? e[12] : -999; hisAt[i].z = e ? e[14] : -999; } setHis(hisAt); }
  function lampsSeen(cam) { frustum.setFromProjectionMatrix(m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); inView.length = 0; for (const l of LIT) if (l.w > 0) { ball.center.set(l.x, l.y, l.z); if (frustum.intersectsSphere(ball)) inView.push(l); } if (herLamp.w > 0) { ball.center.set(herLamp.x, herLamp.y, herLamp.z); if (frustum.intersectsSphere(ball)) { if (inView.length === LAMPS) inView.pop(); inView.push(herLamp); } } setLamps(inView); }
  // What's burning. The Burning has a column over every cell of it, always. A place the crews have lit has one great smoke
  // this week, tall enough to be seen over the Library's wall from the lawn, and a lesser one by it; next week, a thin one.
  const fires = [], BANKED = new Set(['place/lammas', 'place/springhead']);
  let hearthsAs = 0; const hearthKey = () => { let k = X?.sys?.hearths ? 1 : 0; for (const c of X?.sys?.hearths?.chimneys || []) k += 7 + c.x * 3 + c.z; for (const id of X?.crews?.sat || []) k += 1000 * id.length; return k; }; // (they're lit after the sky's made, and one by one)
  function raiseSmoke() {
    if (!X) return;
    let n = 0; const rows = X.world.rows; fires.length = 0;
    const column = (x, z, s, puffs, high, wide, thick, heat, y = X.lib.height(x, z)) => {
      for (let p = 0; p < puffs && n < SMOKE; p++, n++) {
        smokeAt.setXYZW(n, x + (weekSeed(n, 34) - 0.5) * wide * 0.4, y, z + (weekSeed(n, 35) - 0.5) * wide * 0.4, (p + weekSeed(s, 36)) / puffs);
        smokeOf.setXYZW(n, high, wide, thick, heat);
      }
    };
    const glow = (x, y, z, wide, how, of = 2) => { if (n < SMOKE) { smokeAt.setXYZW(n, x, y, z, 0.2); smokeOf.setXYZW(n++, 0, wide, how, of); } };
    for (const l of [...(L_().lanterns || []).filter(hung), ...(L_().lamps || [])]) glow(l.x, l.y, l.z, 1.05, 0.45, 3); // every lamp out of doors has a little light round it, that carries in fog
    if (aloft) glow(aloft.lamp.x, aloft.lamp.y, aloft.lamp.z, 2.4, 0.7, 3);
    for (const w of L_().warmHoles || []) { glow(w.x, w.y + 0.5, w.z, 1.9, 0.5, 3.4); if (w.y > 10) glow(w.x, w.y + 5.6, w.z, 3.6, 0.3, 3.4); } // and there's a fire at the bottom of a warm well, day and night: seen on the air over it, and up in the Granary's rafters
    // Three places that were flat at every hour: mist that lies in the Mistwood and over the flowers of the Glow, and sun coming down through the leaves
    const lie = (x, z, tall, wide, how, of) => { if (n < SMOKE) { smokeAt.setXYZW(n, x, X.lib.height(x, z) - 0.15, z, weekSeed(n, 38)); smokeOf.setXYZW(n++, tall, wide, how, of); } };
    for (const [x, z, w] of MISTS) lie(x, z, 1.7 + 0.1 * w, w, 0.4, 4);
    for (const [x, z, w, h] of BEAMS) lie(x, z, h, w, 1, 5);
    // The hearths': every one with a fire in it (hearths.js says which, and where it comes out), and the mill's chimney, where
    // somebeast always has one. And from two there's a thread before she has ever been: they're banked, and they're the two near a
    // hard fight (Lammas Field's, past Gnaw's yard, and the Springhead's, under the Granary).
    const L = X.lib, H = X.sys?.hearths, M = L.landmarks?.millChimney; if (M) column(M.x, M.z, 202, 16, 24, 0.85, 0.42, -1, M.y + 0.1);
    for (const [i, c] of (H?.chimneys || []).entries()) column(c.x, c.z, 210 + i, 22, 36, 0.95, 0.58, -1, c.y);
    for (const h of H?.list || []) if (!h.lit && BANKED.has(h.place)) column(h.pos.x, h.pos.z, 205, 16, 24, 0.75, 0.4, -1, Math.max(h.pos.y, L.height(h.pos.x, h.pos.z)) + 0.9);
    // and a crew's camp, while they're sat at it (crews.js): dark, and it leans; near it she can see the fire
    for (const [i, id] of (X.crews?.sat || []).entries()) { const c = L.camps[id]; column(c.x, c.z, 240 + i, 22, 34, 1.7, -0.72, 0.5, L.height(c.x, c.z) + 1); }
    hearthsAs = hearthKey();
    for (const [k, alts] of G.w.facts) {
      if (!k.startsWith('place/') || !k.endsWith('\u0000burnt') || !alts.some((v) => v.node === YES)) continue;
      const id = k.slice(0, -6), glyphs = X.world.places[id]?.glyphs; if (!glyphs) continue;
      const cells = []; for (let r = 0; r < 8; r++) for (let c = 0; c < 16; c++) if (glyphs.includes(rows[r][c])) cells.push([c, r]);
      if (!cells.length) continue;
      const ar = X.lib.arenas?.[id]?.center, clear = (x, z) => !ar || Math.hypot(x - ar.x, z - ar.z) >= 15; // a captain fights here: nothing stands between her and him
      if (id === 'place/burning') {
        for (const [c, r] of cells) {
          const s = c * 31 + r * 7, x = (c - 8 + 0.25 + 0.5 * weekSeed(s, 31)) * 24, z = (r - 3.5 + 0.25 + 0.5 * weekSeed(s, 32)) * 18, big = 0.75 + 0.6 * weekSeed(s, 33);
          if (clear(x, z)) column(x, z, s, 20, 62 * big, 5.4 * big, 0.8, 0);
        }
        fires.push({ place: id, x: 180, y: 0, z: 0, age: 0 }); continue;
      }
      const age = since[id] ?? 0; if (age > 1) continue;
      // over the middle of the place, or as near to it as leaves her room at the hearth and a captain his
      const mx = cells.reduce((a, [c]) => a + (c - 7.5) * 24, 0) / cells.length, mz = cells.reduce((a, [, r]) => a + (r - 3) * 18, 0) / cells.length, an = X.lib.anchors[id], room = []; let i = 0;
      for (const [c, r] of cells) for (const [u, v] of [[0.2, 0.2], [0.8, 0.2], [0.5, 0.5], [0.2, 0.8], [0.8, 0.8]]) { const x = (c - 8 + u) * 24, z = (r - 3.5 + v) * 18; room.push({ x, z, d: Math.hypot(x - mx, z - mz) + (clear(x, z) ? 0 : 200) + (an && Math.hypot(x - an.x, z - an.z) < 10 ? 60 : 0) + weekSeed(i++, 37) }); }
      room.sort((a, b) => a.d - b.d);
      const [p] = room, q = room.find((o) => Math.hypot(o.x - p.x, o.z - p.z) > 13 && o.d < 200), s = cells[0][0] * 31 + cells[0][1] * 7, y = X.lib.height(p.x, p.z), his = p.d < 200 ? 1 : -1; // no room but his: then it's a smoke for far off
      const far = clamp(Math.hypot(p.x - X.lib.tower.x, p.z - X.lib.tower.z) / 100, 0.42, 1); // the same height up the sky from the Library, near or far
      if (age === 0) { column(p.x, p.z, s, 40, 128 * far, (his > 0 ? 11 : 7) * far, 0.86 * his, 1); if (q) column(q.x, q.z, s + 3, 18, 84 * far, 6.5 * far, 0.7, 0.8); glow(p.x, Math.max(y, 0) + 5 * far, p.z, 40 * far, 1); }
      else { column(p.x, p.z, s, 20, 64 * far, 4.2 * far, 0.4 * his, 0.25); glow(p.x, Math.max(y, 0) + 2, p.z, 16 * far, 0.5); }
      fires.push({ place: id, x: p.x, y, z: p.z, age });
    }
    smokeGeo.instanceCount = n; smokeAt.needsUpdate = smokeOf.needsUpdate = true;
  }
  // Ash comes down near a fire and downwind of it, thickest under the smoke; sparks only close by. The rest of the air has what the Burning gives it.
  const HOW = { haze: 0.3, ash: 0.75, embers: 1, redsky: 1 }, under = { ash: 0, embers: 0 };
  function ashfall() {
    under.ash = under.embers = 0; if (rung || !X) return;
    const P = X.P.pos;
    for (const f of fires) {
      const old = f.place === 'place/burning', how = old ? HOW[phase] : f.age ? 0.4 : 1, x = P.x - (old ? 172 : f.x), z = old ? 0 : P.z - f.z, d = Math.hypot(x, z), along = x * wind.dx + z * wind.dz, off = Math.abs(x * wind.dz - z * wind.dx);
      under.ash = Math.max(under.ash, how * sm(old ? 60 : 75, 22, d), along > 0 ? 0.75 * how * sm(165, 70, along) * sm(old ? 60 : 34, 12, off) : 0);
      if (!f.age) under.embers = Math.max(under.embers, how * 0.9 * sm(46, 16, d));
    }
  }
  function greyWater(k) { // the Carr's water, drawn with the pond's: only its own quads change
    if (!waterMesh || !X) return;
    const col = waterMesh.geometry.attributes.color, pos = waterMesh.geometry.attributes.position; waterWas ||= col.array.slice();
    for (let i = 0; i < pos.count; i += 6) {
      const g = X.lib.cell((pos.getX(i) + pos.getX(i + 2)) / 2, (pos.getZ(i) + pos.getZ(i + 2)) / 2).glyph, on = g === 'k' || g === 'n';
      for (let j = i; j < i + 6; j++) { const a = j * 3; for (let c = 0; c < 3; c++) col.array[a + c] = on ? lerp(waterWas[a + c], 0.3, k) : waterWas[a + c]; }
    }
    col.needsUpdate = true;
  }

  // ---------------------------------------------------------------- the light, from all of that
  const pal = [0, C(0), C(0), C(0), C(0), 0, C(0), 0];
  function palette(a) {
    let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] <= a) i++;
    const p = KEYS[i], q = KEYS[i + 1], k = clamp((a - p[0]) / (q[0] - p[0]));
    for (const j of [1, 2, 3, 4, 6]) pal[j].lerpColors(p[j], q[j], k);
    pal[5] = lerp(p[5], q[5], k); pal[7] = lerp(p[7], q[7], k);
  }
  const grown = (c, k) => { const l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11; slate.setRGB(l * 0.9, l * 0.97, l * 1.05); return c.lerp(slate, k); };
  function compute(dt, going = true) {
    const B = rung && !shown?.phase ? BURNING.none : BURNING[phase] || BURNING.haze, K = fair && !shown?.weather && !CLEAR ? FAIR : KINDS[kind];
    const kb = snap ? 1 : 1 - Math.exp(-dt / 4), ka = snap ? 1 : 1 - Math.exp(-dt / 3);
    cur.h.lerp(B.h, kb); cur.z.lerp(B.z, kb); cur.east.lerp(B.east, kb);
    for (const k of ['eastA', 'ash', 'embers', 'red', 'fire', 'dim']) cur[k] += (B[k] - cur[k]) * kb;
    const D = K.down || [20, 46], set = (k, v) => (air[k] += (v - air[k]) * ka);
    if (K.t1) { if (air.thick < 0.02 || snap) { air.t0 = K.t0; air.t1 = K.t1; air.near = K.near; air.far = K.far; air.d0 = D[0]; air.d1 = D[1]; } set('t0', K.t0); set('t1', K.t1); set('near', K.near); set('far', K.far); set('d0', D[0]); set('d1', D[1]); }
    set('thick', K.thick); set('h0', K.haze[0]); set('h1', K.haze[1]);
    for (const k of ['veil', 'gloom', 'cover', 'sun', 'shade', 'wind']) set(k, K[k]);
    const place_ = X ? G.at() : '', inCarr = (place_ === 'place/carr' || place_ === 'place/pollard') && (phase === 'embers' || phase === 'redsky') && !rung ? 1 : 0;
    grey += (inCarr - grey) * (snap ? 1 : 1 - Math.exp(-dt / 2));

    // where the sun is, and what hour that makes it
    const d = decl(); place(dir, hour, d); alt = Math.asin(clamp(dir.y, -1, 1)) / RAD;
    const phaseM = moonPhase(); place(moonDir, hour + 12 + (0.5 - phaseM) * 5, -d * 0.8);
    const red = cur.red < 0.01 ? 0 : cur.red, a = lerp(alt, -14, red); night = Math.max(sm(-1, -9, alt), red);
    palette(a);
    for (const j of [1, 2, 3, 4, 6]) pal[j].lerp(RED[j], red);
    pal[5] = lerp(pal[5], RED[5], red); pal[7] = lerp(pal[7], RED[7], red);
    const kr = 1 - red; starry = fair && !red ? sm(-5, -13, alt) : 0;
    for (const j of [1, 2, 3, 4, 6]) pal[j].lerp(STARLIT[j], starry);
    pal[5] = lerp(pal[5], STARLIT[5], starry); pal[7] = lerp(pal[7], STARLIT[7], starry);
    tmp.copy(cur.h).lerp(tmp2.setRGB(1, 1, 1), red); pal[1].multiply(tmp).multiply(tmp2.copy(yearH).lerp(slate.setRGB(1, 1, 1), 0.15 + 0.85 * red));
    tmp.copy(cur.z).lerp(tmp2.setRGB(1, 1, 1), red); pal[2].multiply(tmp).multiply(tmp2.copy(yearZ)); pal[3].multiply(tmp2.copy(yearH).lerp(slate.setRGB(1, 1, 1), 0.4 + 0.6 * red));
    const g = air.gloom * kr;
    grown(pal[1], g); grown(pal[2], g); pal[2].lerp(pal[1], g * 0.75); pal[1].multiplyScalar(1 - 0.3 * g); pal[2].multiplyScalar(1 - 0.38 * g);
    grown(pal[3], g * 0.8); grown(pal[3], grey * 0.9); grown(pal[1], grey * 0.85); grown(pal[6], grey * 0.8);
    const day = 1 - night;
    const sunk = gone && (calm?.matches || red > 0.5) ? 1 - 0.88 * passing() : 1;
    horizon.copy(pal[1]).multiplyScalar(sunk); zenith.copy(pal[2]).multiplyScalar(sunk);

    const D_ = 1 - dark;
    scene.fog.color.copy(horizon).lerp(DARK, dark);
    const dusk = 1 - 0.18 * night;
    scene.fog.near = air.h0 * dusk * D_ + 0.5 * dark;
    const by = below && deep?.[0] && far2(deep[0]) < 170 && Math.abs(deep[0].y - X.P.pos.y) < 7 ? 1 : 0; lamplit += (by - lamplit) * (snap ? 1 : 1 - Math.exp(-dt / 0.6)); // a room with a lamp burning in it can be seen across, lantern or no
    scene.fog.far = air.h1 * dusk * D_ + Math.max(lit ? 13 : 5, 5 + (lit ? 9 : 6.5) * lamplit) * dark;
    hemi.color.copy(pal[3]); hemi.groundColor.copy(pal[4]);
    if (coat.uLie.value.x > 0) hemi.groundColor.lerp(tmp.setRGB(0.5, 0.55, 0.65).multiplyScalar(0.25 + 0.75 * day), coat.uLie.value.x * 0.6); // snow throws the light back up
    hemi.intensity = (pal[5] * lerp(1, cur.dim, 0.5) * (1 + 0.1 * g) + flash * 0.9) * (1 - 0.78 * dark) * sunk;
    // the sun, and after it the moon: one light, handed over while neither is strong
    const useMoon = alt < -4 || red > 0.5, L = useMoon ? moonDir : dir;
    sun.position.set(L.x, Math.max(L.y, useMoon ? 0.35 : 0.075), L.z).multiplyScalar(100);
    if (red > 0.5) sun.position.set(80, 30, -14); // the red comes from the east, off the fires
    const strength = red > 0.5 ? red : useMoon ? sm(-4, -10, alt) * (0.55 + 0.45 * Math.sin(phaseM * Math.PI)) : sm(-3.5, 3, alt) ;
    sun.color.copy(pal[6]); sun.intensity = pal[7] * strength * lerp(1, air.sun, useMoon ? 0.6 : 1) * lerp(1, cur.dim, 0.7) * D_ * sunk;

    // the air itself: the glow round the sun, the east
    const low = 1 - sm(4, 40, Math.abs(alt)) * 0.72, g2 = (1 - 0.92 * g) * kr * D_ * sm(-7, 1, alt);
    glow.copy(pal[6]).multiplyScalar(0.42 * low * g2 * (0.6 + 0.4 * air.sun));
    if (night > 0.5 && !red) glow.set(0x2a3450).multiplyScalar(0.5 * night * D_ * (1 - g));
    glow.multiplyScalar(sunk); eastCol.copy(cur.east).multiplyScalar(lerp(1, 0.6, night * kr) * sunk); grown(eastCol, grey * 0.6);
    LAYER.t0 = air.t0; LAYER.t1 = air.t1; LAYER.near = air.near; LAYER.far = air.far; LAYER.down[0] = air.d0; LAYER.down[1] = air.d1;
    LAYER.thick = CLEAR ? 0 : air.thick; LAYER.veil = clamp(Math.max(air.veil, 0.4 * night * (lit ? 0.4 : 1)), 0, 1);
    // From above, the bank has a top (weather.js): deep at sunrise, and by noon in summer the sun's through it to the grass.
    const high = sm(8, 58, alt) * (1 - g) * day; LAYER.cover = 0.44 - 0.4 * high + 0.08 * night - 0.1 * starry;
    LAYER.drift[0] = -wind.dx * drifted; LAYER.drift[1] = -wind.dz * drifted;
    lightLamps(below ? 0.7 * Math.max(dark, 0.6 + 0.4 * night) : Math.max(0.85 * night, red) * D_);
    topLit.copy(pal[6]).multiplyScalar(0.36 * strength * lerp(1, air.sun, 0.7) * sunk * D_ * (0.55 + 0.45 * low));
    setAir({ sun: useMoon ? moonDir : dir, glow, east: eastCol, eastA: cur.eastA * (0.55 + 0.45 * night) * D_ * (1 - 0.6 * g), sky: horizon, lit: topLit, white: 0.75 * kr,
      edge: edge.copy(pal[6]).multiplyScalar(lerp(0.68, 1, red) * night * D_ * (1 - 0.5 * g) * sunk), red: red * D_ * (1 - 0.35 * lamplit) }); // (in a room with lamps it's their light, and less of the evening's)
    coat.uDusk.value = red * D_; coat.uDay.value = sm(0.5, 1.05, hemi.intensity * (0.21 * hemi.color.r + 0.72 * hemi.color.g + 0.07 * hemi.color.b));

    // the vault
    const seen = dark < 0.5, clearer = 1 - air.cover;
    vault.visible = seen;
    domeU.uCover.value = air.cover; domeU.uFlash.value = flash * 0.55;
    domeU.uLit.value.copy(pal[1]).lerp(tmp.copy(pal[6]).multiplyScalar(0.9), 0.4 * day * (1 - g)).multiplyScalar(1 + 0.12 * day);
    domeU.uShadeCol.value.copy(pal[1]).lerp(pal[2], 0.5).multiplyScalar(0.86 - 0.3 * g);
    sunDisc.visible = seen && alt > -4 && air.gloom < 0.6 && red < 0.5;
    if (sunDisc.visible) { sunDisc.position.copy(dir).multiplyScalar(395); sunDisc.lookAt(vault.position); sunDisc.material.color.copy(pal[6]).multiplyScalar(1.25); sunDisc.material.opacity = (1 - air.gloom) * (phase === 'haze' || rung ? 1 : 0.8); }
    moonDisc.visible = seen && alt < 2 && air.gloom < 0.6 && moonDir.y > -0.05;
    if (moonDisc.visible) { moonDisc.position.copy(moonDir).multiplyScalar(392); moonDisc.lookAt(vault.position); moonDisc.material.color.setRGB(1.1, 1.1, 1.05).lerp(tmp.setRGB(1.2, 0.3, 0.16), red).multiplyScalar(0.4 + 0.6 * Math.max(night, red)); moonDisc.material.opacity = Math.max(sm(2, -5, alt), red); }
    stars.visible = seen && night > 0.05 && red < 0.95;
    if (stars.visible) { stars.quaternion.setFromAxisAngle(POLE, -(hour * 15 + (fair ? 38 : yearWeek()) * 7) * RAD); stars.material.uniforms.uOn.value = night * clamp(clearer * 1.3) * kr * (1 + 0.5 * starry); }
    // the band of them, and the faint ones: on a clear night, and as it never otherwise is on the night after the bell
    const clearNight = seen && !red ? night * (fair ? 1 : kind === 'clear' || CLEAR ? 0.4 : kind === 'frost' ? 0.2 : 0) * sm(-6, -14, alt) : 0;
    domeU.uMilk.value = clearNight; stars.geometry.setDrawRange(0, clearNight > 0.02 ? MANY : FEW);
    if (clearNight > 0.01) domeU.uTurn.value.setFromMatrix4(m4.makeRotationFromQuaternion(quat.copy(stars.quaternion).invert()).premultiply(BAND.m));

    // smoke
    smoke.visible = seen && smokeGeo.instanceCount > 0;
    smokeU.uAmt.value += ((rung && !shown?.phase ? 0 : 1) - smokeU.uAmt.value) * (snap ? 1 : 1 - Math.exp(-dt / 6));
    smokeU.uLamp.value = Math.max(night, 0.4 * g);
    smokeU.uMist.value = kr * (kind === 'fog' ? 1 : kind === 'clear' || kind === 'frost' ? 0.35 + 0.4 * low : 0.25); // more of it in fog, and early and late
    smokeU.uBeam.value.copy(pal[6]).multiplyScalar(kr * day * strength * 0.2 * lerp(1, air.sun, 0.6) * (1 - g));
    const lum = lerp(1, 0.42, night) * (1 - 0.35 * g); // dark against any sky, and lit by whatever the sky is
    smokeU.uCol.value.setRGB(0.05, 0.042, 0.038).multiply(pal[3]).multiplyScalar(lum); smokeU.uTop.value.setRGB(0.21, 0.185, 0.17).multiply(pal[3]).multiplyScalar(lum * lum).lerp(tmp.copy(horizon).multiplyScalar(0.55), 0.3);
    smokeU.uPale.value.copy(horizon).multiplyScalar(0.6).add(tmp.copy(pal[3]).multiplyScalar(0.3 * pal[5])).add(tmp.copy(pal[6]).multiplyScalar(0.12 * pal[7] * strength)).lerp(tmp.setRGB(0.4, 0.33, 0.33), 0.85 * red) /* under a red sky it's the one thing that isn't */; smokeU.uNight.value = Math.max(night, 0.6 * g);
    smokeU.uFireA.value = cur.fire * (0.5 + 0.7 * night); smokeU.uGlow.value = (0.1 + 0.9 * sm(7, -7, alt)) * kr + 0.3 * red; smokeU.uFar.value = 0.5 + 0.25 * g;
    const speed = Math.min(1.8, 0.35 + air.wind * 0.22); smokeU.uWind.value.set(wind.dx * speed, wind.dz * speed);

    // the land
    const lie = coat.uLie.value, KL = KINDS[kind], ks = snap ? 1 : 1 - Math.exp(-dt / 20);
    // Winter's in every kind of day it has: what fell is still about in patches, there's frost till the sun's on it, and in the fog the rime stays all day.
    const cold = season === 'season/winter' && !KL.wet;
    lie.x += ((KL.lying || (cold ? 0.38 : season === 'season/winter' ? 0.15 : 0)) - lie.x) * ks; lie.y = (KL.frost && !fair) || cold ? 1 - (kind === 'fog' ? 0.5 : 0.8) * sm(9.5, 13, hour) * day : 0; lie.z += ((KL.wet ? 1 : 0) - lie.z) * ks;
    if (X) { const w = X.mats.water; w.color.setRGB(1, 1, 1).lerp(tmp.setRGB(1.7, 1.75, 1.85), Math.max(lie.x, lie.y) * 0.45); }
    coat.uSway.value.set(wind.dx * 0.012 * (1 + air.wind), wind.dz * 0.012 * (1 + air.wind), time, 0);
    tracks.visible = lie.x > 0.4 && seen && tracks.count > 0;
    const set_ = X?.body.s.settings.shadows, s = set_ === false || !shade.on ? 0 : air.shade * (useMoon ? 0.55 : 1) * (red > 0.5 ? 0.8 : 1) * sm(0, 0.35, strength) * D_;
    coat.uShadeK.value.x = s > 0.05 ? s : 0;
    if (lantern && lit) { // main.js lights it for the dark below; at night it's held out in front of her
      const n = 4.2 * night * D_; lantern.intensity = Math.max(5 * dark, n); lantern.distance = 10 + 5 * night * D_;
      if (going && n > 5 * dark) { lantern.position.x += Math.sin(X.P.face) * 0.9; lantern.position.z += Math.cos(X.P.face) * 0.9; }
    }
    light.copy(pal[3]).multiplyScalar(0.5 + 0.35 * day); if (red > 0.3) light.setRGB(0.9, 0.5, 0.42);
    snap = false;
  }

  // ---------------------------------------------------------------- what's said of it
  // Each of these is said once in a save, the first time it's so, and only when she's out in it: not below ground, nor
  // under a roof, nor by a line that isn't so this season. A minute and a half goes by between one and the next.
  let saying = null, sayNext = 0, lookT = 0; // saying: { text, for, by }
  const DUE = [
    ['redsky', () => WORDS.redsky, () => red()],
    ...Object.keys(WORDS.day).map((k) => [k, () => WORDS.day[k], () => k === kind && !fair && !red() && (k !== 'clear' || night < 0.2) && (k !== 'wind' || season === 'season/autumn') && (k !== 'rain' || weather.rain > 0.3) && (k !== 'frost' || coat.uLie.value.y > 0.5)]),
  ];
  const atGate = () => X.G.at() === 'place/library' && X.lib.gates.some((g) => Math.hypot(X.P.pos.x - g.p.x, X.P.pos.z - g.p.z) < 8); // it says what's beyond it (main.js), and that comes first
  function remark(dt, going) {
    if (tell > 0 && (tell -= dt) <= 0) emit('weather', { kind, line: weather.line, week, season });
    // The line waits its turn on the reading strip: only the time it's really there to be read counts.
    if (saying) { if ((saying.by -= going && !atGate() ? dt : 0) <= 0) saying = null; else if (strip && !strip.hidden && strip.textContent === saying.text && (saying.for -= dt) <= 0) saying = null; return; }
    sayNext -= going ? dt : 0;
    if (!going || tell > 0 || sayNext > 0 || (lookT -= dt) > 0 || shown || gone) return;
    lookT = 1; const P = X.P;
    if (dark > 0.05 || P.mode !== 'walk' || covered(P.pos) || X.lib.indoors?.(P.pos) || atGate()) return;
    const d = DUE.find(([k, , so]) => !X.body.flag(`sky/said/${k}`) && so()); if (!d) return;
    X.body.flag(`sky/said/${d[0]}`, 1); saying = { text: d[1](), for: 6, by: 40 }; sayNext = 90;
  }

  let lit = false, flash = 0, casterT = 0, version = -1, sweep = null, sweepBy = 1; // sweep: the hour the light is on its way to, once the bell has rung, and by how much of an hour a second
  const strip = typeof document !== 'undefined' ? document.getElementById('read') : null;
  const show = (o) => { shown = o; if (o && Q.has('hour') === false && o.hour !== undefined) hour = o.hour; api.sync(); if (o?.hour !== undefined && !Q.has('hour')) hour = o.hour; if (o?.season) season = o.season; if (o?.week !== undefined) week = o.week; rollWeek(); snap = true; compute(0); api.follow(); };
  const api = {
    hemi, sun, horizon, zenith, dome, weather, coat, falling, shadows: shade, lamps: { all: LIT, seen: inView }, join, show, covered, pass, WORDS,
    get fires() { return rung ? [] : fires; },
    get passing() { return passing(); },
    get hour() { return red() ? 23 : hour % 24; }, set hour(h) { if (h < hour - 1) toldDusk = toldNight = false; hour = h; },
    /** Frost on the grass, 0 to 1. */ get rime() { return coat.uLie.value.y; },
    get night() { return night; }, get week() { return week; }, get season() { return season; }, get altitude() { return alt; }, get morning() { return morning(); }, get dusk() { return 12 + halfDay(); },
    sync() {
      version = G.version;
      const was = phase, wasRung = rung;
      phase = shown?.phase || G.one('fire/burning', 'state') || 'haze'; season = shown?.season || G.one('sky/greenstone', 'season') || 'season/autumn';
      rung = shown?.rung ?? G.one('mercy/bell', 'state') === 'rung';
      if (rung && !wasRung) { evenfall(); toldDusk = toldNight = false; rollWeek(); }
      const awake = !asleep; asleep = G.one('mercy/bell', 'calledToSleep') === YES;
      if (asleep && awake && X && ready) { nightfall(); toldDusk = toldNight = false; rollWeek(); }
      if (phase !== was) { rollWeek(); greyWater((phase === 'embers' || phase === 'redsky') && !rung ? 0.8 : 0); }
      if (X) { seasonTone(); blacken(); raiseSmoke(); }
    },
    /** Every step, after the camera has moved. dark: 0 in the open to 1 deep below ground. lit: she carries the lantern. */
    update(dt, f) {
      if (!X && typeof window !== 'undefined' && window.__gs) join(window.__gs.X);
      dark = f.dark; lit = f.lit; tick(dt, true);
    },
    /** The sky goes wherever the camera does. */
    follow() { vault.position.copy(camera.position); },
  };
  // going: the world is running. While a talk or a fire holds it still the rain goes on falling and only the hour waits.
  const mouth = new THREE.Vector3();
  function tick(dt, going) {
    time += dt; T.value = time; ready = true;
    if (X) {
      if (G.version !== version) api.sync();
      const w = X.body.s.weeks || 0;
      if (gone) passBy(dt);
      else if (shown?.week === undefined && (dirty || w !== week)) newDay();
      else if (sweep !== null) { const d = sweep - hour, by = dt * sweepBy; if (Math.abs(d) <= by) { hour = sweep; sweep = null; } else hour += Math.sign(d) * by; }
      else if (going && shown?.hour === undefined) hour += dt * RATE * (hour > 21 ? clamp((27 - hour) / 6, 0.015, 1) : 1); // the small hours wait for her
      remark(dt, going);
      if ((saveT += dt) > 20 && X.sys.story?.scene !== 'lull') { saveT = 0; X.body.flag('sky/hour', hour); }
      if ((casterT += dt) > 0.8) { casterT = 0; nearLamps(); whose(); if (hearthKey() !== hearthsAs) raiseSmoke(); if (coat.uShadeK.value.x > 0) nearCasters(); }
    }
    // thunder: a flash, and then the sound of it, later the farther off it was
    flash = 0;
    if (weather.thunder && dark < 0.5) {
      bolt.t += dt; if (bolt.t > bolt.next) bolt.strike();
      if (calm?.matches) flash = 0; // the thunder, and none of the flash
      else flash = bolt.t < 0.09 ? 1 : bolt.t < 0.16 ? 0.35 : bolt.t < 0.42 ? 0.7 * (1 - (bolt.t - 0.16) / 0.26) : 0;
      flash *= 1 - 0.5 * bolt.d;
      if (!bolt.told && bolt.t > 0.35 + bolt.d * 2.6) { bolt.told = true; emit('thunder', { far: bolt.d }); }
    }
    bolt.m.visible = flash > 0.3;
    compute(dt, going);
    if (X && !toldDusk && alt < 3 && hour > 12 && !red()) { toldDusk = true; emit('dusk', { hour }); }
    if (X && !toldNight && night > 0.85) { toldNight = true; emit('night', { hour, red: red() }); }
    // what's in the air, coming and going a little as a shower does
    const K = KINDS[kind], swell = 0.68 + 0.32 * Math.sin(time * 0.021 + week) * Math.sin(time * 0.0077 + 2), out = dark < 0.5;
    wind.x = wind.dx * air.wind; wind.z = wind.dz * air.wind;
    weather.rain = want.rain = want.splash = fair ? 0 : Math.min(1, (K.rain || 0) * swell); weather.snow = want.snow = fair ? 0 : (K.snow || 0) * swell;
    ashfall(); want.ash = Math.max(cur.ash, under.ash) * (K.rain ? 0.3 : 1); want.embers = Math.max(cur.embers, under.embers) * (K.rain ? 0.2 : 1); want.leaves = gone && season === 'season/autumn' ? 1 : K.leaves && season !== 'season/winter' ? (season === 'season/autumn' ? 1 : 0.35) : kind === 'storm' ? 0.4 : 0;
    falling.update(dt, time, want, wind, light, out);
    if (X) { // her breath smokes, any day in winter and any morning there's frost; not under the ground or a roof, where it's milder
      const j = X.page?.rig?.j?.head, cold = out && !covered(X.P.pos) && (season === 'season/winter' || coat.uLie.value.y > 0.5), P = X.P, f = P.face;
      if (cold && j) { j.getWorldPosition(mouth); mouth.x += Math.sin(f) * 0.34; mouth.z += Math.cos(f) * 0.34; }
      falling.breathe(dt, mouth, f, clamp(1.15 - X.body.s.breath / (X.body.maxBreath || 100) + (X.running ? 0.35 : 0)), cold && j ? 1 : 0, wind, light);
    }
    falls.step(dt, !out || calm?.matches || red() || air.cover > 0.35 || alt > -9 ? 0 : fair ? 13 : 80);
    const haste = gone && !calm?.matches ? 60 : 1; // clouds go over like the weeks do
    domeU.uDrift.value.x = (domeU.uDrift.value.x - wind.dx * dt * (0.0012 + 0.0009 * air.wind) * haste) % 1; domeU.uDrift.value.y = (domeU.uDrift.value.y - wind.dz * dt * (0.0012 + 0.0009 * air.wind) * haste) % 1;
    drifted = (drifted + dt * (0.006 + 0.005 * air.wind) * haste) % 4096;
    api.follow();
  }
  const red = () => phase === 'redsky' && !rung;
  scene.onBeforeRender = (r, _, cam) => {
    if (shade.busy) return;
    if (!X && window.__gs) join(window.__gs.X);
    if (X && !coat.uRoof.value) {
      if (!renderer) { renderer = r; r.domElement.addEventListener('webglcontextrestored', () => { coat.uRoof.value = null; shade.primed = false; }); } // both are pictures, and a lost context loses them
      const away = new Set((X.lib.changes || []).filter((t) => !t.on).flatMap((t) => t.meshes)); // (a roof that's burnt off keeps nothing out)
      roofs?.free(); roofs = mapRoofs(THREE, r, X.lib.meshes.filter((m) => !away.has(m) && m.material !== X.mats.smoke && m.material !== X.mats.ember && m.material !== X.mats.fringe), coat.uBare.value); coat.uRoof.value = roofs.texture;
    }
    if (!ready) compute(0);
    watchFrames(); castShadows(r); if (X) shine(cam, !red() && dark < 0.5 ? sm(-2, 4, alt) * (1 - 0.95 * air.gloom) * (kind === 'fog' ? 0.8 : 1) : 0, Math.max(0.85 * night, red()) * (1 - dark)); lampsSeen(cam); hisSeen();
    sendAir(r.getContext());
  };
  phase = G.one('fire/burning', 'state') || 'haze'; api.sync(); rollWeek(); compute(0);
  return api;
}
