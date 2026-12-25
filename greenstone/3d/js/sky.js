// The sky, the light and the air: what the Burning colours, and what the weather and the hour will.
import * as THREE from 'three';
import { HAZE } from './weather.js';

const DARK = new THREE.Color(0x0b0907);
const BURNING = { // the Burning's phases (fire/burning), as the sky shows them: horizon, zenith, is ash falling
  haze: [0xd6cfae, 0x7d9cc4, 0], ash: [0xc8c2b0, 0x8f98a6, 1], embers: [0xd4aa84, 0x7a6476, 1], redsky: [0xbf6a50, 0x55262e, 1],
};

export function makeSky({ scene, camera, G }) {
  const horizon = new THREE.Color(0xd6cfae), zenith = new THREE.Color(0x7d9cc4);
  scene.fog = new THREE.Fog(horizon.clone(), HAZE[0], HAZE[1]);
  const hemi = new THREE.HemisphereLight(0xe2e8f2, 0x58523c, 1.7);
  const sun = new THREE.DirectionalLight(0xffe2b4, 2.3);
  sun.position.set(-60, 45, 30);
  scene.add(hemi, sun);
  const skyGeo = new THREE.SphereGeometry(420, 16, 10);
  skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(skyGeo.attributes.position.count * 3), 3));
  const dome = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  scene.add(dome);
  const ash = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 1800 }, () => (Math.random() - 0.5) * 40), 3)),
    new THREE.PointsMaterial({ color: 0x9a948a, size: 2, sizeAttenuation: false, fog: true }),
  );
  scene.add(ash);
  let falling = false, time = 0, dark = 0;
  function sync() {
    const phase = G.one('fire/burning', 'state');
    const [h, z, flakes] = BURNING[phase] || BURNING.haze;
    horizon.set(h); zenith.set(z);
    const pos = skyGeo.attributes.position, col = skyGeo.attributes.color;
    for (let i = 0; i < pos.count; i++) {
      const c = horizon.clone().lerp(zenith, Math.pow(Math.max(0, pos.getY(i) / 420), 0.6));
      col.setXYZ(i, c.r, c.g, c.b);
    }
    col.needsUpdate = true;
    falling = !!flakes;
    ash.material.color.set(phase === 'embers' ? 0xe0803a : 0x9a948a);
  }
  sync();
  return {
    hemi, sun, horizon, zenith, dome, sync,
    /** Every step, after the camera has moved. dark: 0 in the open to 1 deep below ground. lit: she carries the lantern. */
    update(dt, f) {
      time += dt; dark = f.dark;
      scene.fog.color.copy(horizon).lerp(DARK, dark);
      scene.fog.near = HAZE[0] * (1 - dark) + 0.5 * dark;
      scene.fog.far = HAZE[1] * (1 - dark) + (f.lit ? 13 : 5) * dark;
      hemi.intensity = 1.7 * (1 - 0.85 * dark); sun.intensity = 2.3 * (1 - dark);
      ash.visible = falling && dark < 0.5;
      if (ash.visible) {
        const a = ash.geometry.attributes.position;
        for (let i = 0; i < a.count; i++) {
          let y = a.getY(i) - dt * 0.6, x = a.getX(i) + dt * (0.4 + Math.sin(time + i) * 0.3);
          if (y < -20) y += 40;
          if (x > 20) x -= 40;
          a.setXY(i, x, y);
        }
        a.needsUpdate = true;
      }
      this.follow();
    },
    /** The dome and the falling ash go wherever the camera does. */
    follow() { dome.position.copy(camera.position); dome.visible = dark < 0.5; ash.position.copy(camera.position); },
  };
}
