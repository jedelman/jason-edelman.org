// Gnaw, Foreman of the Mill. A rat, half as big again, with a stolen cleaver: v1's fight, at this world's distances.
import { makeBeast, DEMAND as D } from '../foes.js';

export default (X) => ({
  title: 'Foreman of the Mill', // v1
  def: {
    life: 390, speed: 3.4, r: 0.72, size: 2.1, poise: 78, keep: 2.2, acorns: 420, sight: 14,
    rig: () => makeBeast('rat', { held: 'cutlass', fat: 1.3, cloth: 0x6a4a2a, apron: 0xb8a888, shadow: false }),
    moves: [
      { t: 'melee', w: 0.6, a: 0.14, r: 0.7, reach: 2.5, arc: 1.9, dmg: 22, step: 1.6, maxD: 3.2, cd: 0.7, sw: 'R', demand: D.windup },
      { t: 'combo', maxD: 3.2, cd: 1.6, hits: [
        { w: 0.5, a: 0.12, r: 0.14, reach: 2.5, arc: 1.9, dmg: 18, step: 1.4, sw: 'R', demand: D.guard }, { w: 0.24, a: 0.12, r: 0.14, reach: 2.5, arc: 1.9, dmg: 18, step: 1.4, sw: 'L', demand: D.guard },
        { w: 0.34, a: 0.14, r: 0.95, reach: 2.7, arc: 1.1, dmg: 26, step: 2, sw: 'T', demand: D.guard }] },
      { t: 'lunge', w: 0.72, a: 0.3, r: 0.9, dash: 6.5, reach: 1.8, arc: 1.5, dmg: 28, minD: 3.4, maxD: 9, cd: 2.2, sw: 'O', demand: D.sidestep },
      { t: 'melee', w: 0.8, a: 0.25, r: 0.95, reach: 2.8, arc: Math.PI * 2, dmg: 22, step: 0, maxD: 2.6, cd: 3, phase: 2, sw: 'S', demand: D.reach },
    ],
  },
});
