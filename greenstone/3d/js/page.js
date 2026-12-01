// The page: a library page, a mouse, in v1's colours (greenstone/index.html, SPECIES.mouse: fur, cream tunic, red
// belt, round ears, a bald tail), with the pot lid on her back and a short blade at her hip.
//
// Built the way the era built characters: rigid low-poly segments on a joint hierarchy, flat-lit by vertex colour,
// no skin. The gait follows jedelman/shinjuku-megadungeon's kitten (src/kitten.js): the stride cycle advances by
// distance travelled over stride length, so feet plant instead of skating, and walk blends into run by speed. Here
// the cycle is computed rather than played from AnimationMixer clips; a biped needs only a few joints. Faces +z.
import * as THREE from 'three';

const FUR = 0xa08670, CLOTH = 0xe4d8b8, PINK = 0xe0a49a, BELT = 0x9e2a1f, DARK = 0x1e1a18;

function mat(hex) {
  return new THREE.MeshLambertMaterial({ color: hex, flatShading: true });
}
function part(geo, hex, parent, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat(hex));
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
function joint(parent, x, y, z) {
  const j = new THREE.Group();
  j.position.set(x, y, z);
  parent.add(j);
  return j;
}

export function makePage() {
  const root = new THREE.Group();
  const hips = joint(root, 0, 0.44, 0);
  // the body: a tunic over the hips and chest, a belt
  const chest = joint(hips, 0, 0.02, 0);
  part(new THREE.CylinderGeometry(0.16, 0.22, 0.38, 7), CLOTH, chest, 0, 0.17, 0);
  part(new THREE.TorusGeometry(0.2, 0.035, 4, 8), BELT, chest, 0, 0.05, 0).rotation.x = Math.PI / 2;
  // the pot lid on her back, and the blade at her hip
  const lid = part(new THREE.CylinderGeometry(0.19, 0.19, 0.04, 9), 0x8a8a88, chest, 0, 0.2, -0.2);
  lid.rotation.x = Math.PI / 2;
  part(new THREE.SphereGeometry(0.04, 5, 3), 0x5a5a58, chest, 0, 0.2, -0.24);
  const blade = part(new THREE.BoxGeometry(0.05, 0.36, 0.08), 0x6a5038, chest, -0.21, -0.02, 0.04);
  blade.rotation.z = 0.35;
  // the head
  const neck = joint(chest, 0, 0.4, 0);
  const head = joint(neck, 0, 0.12, 0.02);
  part(new THREE.SphereGeometry(0.17, 8, 6), FUR, head, 0, 0, 0);
  const snout = part(new THREE.ConeGeometry(0.09, 0.2, 6), FUR, head, 0, -0.03, 0.17);
  snout.rotation.x = Math.PI / 2;
  part(new THREE.SphereGeometry(0.035, 5, 3), PINK, head, 0, -0.03, 0.28);
  for (const s of [-1, 1]) {
    part(new THREE.SphereGeometry(0.03, 5, 3), DARK, head, s * 0.075, 0.04, 0.13);
    const ear = joint(head, s * 0.12, 0.13, -0.02);
    const e = part(new THREE.CylinderGeometry(0.1, 0.1, 0.025, 9), FUR, ear, 0, 0.04, 0);
    e.rotation.x = Math.PI / 2;
    const inner = part(new THREE.CylinderGeometry(0.065, 0.065, 0.026, 9), PINK, ear, 0, 0.04, 0.004);
    inner.rotation.x = Math.PI / 2;
    ear.rotation.z = -s * 0.35;
  }
  // arms and legs, each a joint with a segment hanging from it
  const limb = (parent, x, y, len, r, hex, endHex) => {
    const j = joint(parent, x, y, 0);
    part(new THREE.CylinderGeometry(r, r * 0.85, len, 5), hex, j, 0, -len / 2, 0);
    part(new THREE.SphereGeometry(r * 1.25, 5, 3), endHex, j, 0, -len, 0.02);
    return j;
  };
  const armL = limb(chest, 0.2, 0.32, 0.3, 0.045, CLOTH, FUR), armR = limb(chest, -0.2, 0.32, 0.3, 0.045, CLOTH, FUR);
  const legs = [-1, 1].map((s) => {
    const thigh = joint(hips, s * 0.1, 0, 0);
    part(new THREE.CylinderGeometry(0.06, 0.05, 0.22, 5), FUR, thigh, 0, -0.11, 0);
    const shin = joint(thigh, 0, -0.22, 0);
    part(new THREE.CylinderGeometry(0.045, 0.04, 0.2, 5), FUR, shin, 0, -0.1, 0);
    part(new THREE.BoxGeometry(0.1, 0.05, 0.18), PINK, shin, 0, -0.2, 0.04);
    return { thigh, shin };
  });
  // the tail: a bald chain, curling behind
  const tail = [];
  let t = joint(hips, 0, 0.04, -0.18);
  for (let i = 0; i < 6; i++) {
    part(new THREE.CylinderGeometry(0.022 - i * 0.003, 0.025 - i * 0.003, 0.14, 4), PINK, t, 0, 0, -0.07).rotation.x = Math.PI / 2;
    tail.push(t);
    t = joint(t, 0, 0, -0.14);
  }

  let phase = 0, time = 0, look = 0;
  return {
    root,
    /**
     * pose(dt, s): s.speed (paces/s along the ground), s.run (0..1), s.air (falling), s.rope ('climb' | 'slide' | null).
     */
    pose(dt, s) {
      time += dt;
      const sp = s.speed;
      const stride = 0.55 + 0.5 * s.run;
      phase += (sp * dt) / stride * Math.PI;
      const amp = Math.min(1, sp / 2.2) * (0.55 + 0.35 * s.run);
      const sw = Math.sin(phase);
      if (s.rope) {
        const c = s.rope === 'climb' ? Math.sin(time * 9) : 0;
        armL.rotation.set(-2.9 + c * 0.3, 0, 0); armR.rotation.set(-2.9 - c * 0.3, 0, 0);
        for (const [i, l] of legs.entries()) { l.thigh.rotation.x = -0.5 + (i ? c : -c) * 0.4; l.shin.rotation.x = 0.6; }
        hips.position.y = 0.44; chest.rotation.x = 0;
      } else if (s.air) {
        armL.rotation.set(-1.6, 0, 0.4); armR.rotation.set(-1.6, 0, -0.4);
        for (const l of legs) { l.thigh.rotation.x = -0.6; l.shin.rotation.x = 0.9; }
        chest.rotation.x = 0.1;
      } else {
        for (const [i, l] of legs.entries()) {
          const a = (i ? -1 : 1) * sw;
          l.thigh.rotation.x = -a * amp;
          l.shin.rotation.x = Math.max(0, (i ? 1 : -1) * Math.cos(phase)) * amp * 1.3;
        }
        armL.rotation.set(sw * amp * 0.9, 0, 0.12); armR.rotation.set(-sw * amp * 0.9, 0, -0.12);
        hips.position.y = 0.44 + Math.abs(Math.cos(phase)) * 0.05 * amp - 0.02 * amp;
        chest.rotation.x = 0.1 * s.run + 0.04 * amp;
        const breathe = sp < 0.1 ? Math.sin(time * 2.2) * 0.012 : 0;
        chest.scale.set(1 + breathe, 1 + breathe, 1 + breathe);
      }
      // idle: she looks about now and then
      if (sp < 0.1 && !s.rope) look += (Math.sin(time * 0.37) * Math.sin(time * 0.11) * 0.7 - look) * Math.min(1, dt * 2);
      else look += (0 - look) * Math.min(1, dt * 6);
      neck.rotation.y = look;
      tail.forEach((j, i) => {
        j.rotation.y = Math.sin(time * 2.4 - i * 0.6) * (0.12 + 0.1 * amp);
        j.rotation.x = 0.18 - i * 0.02 + (s.air ? -0.2 : 0);
      });
    },
  };
}
