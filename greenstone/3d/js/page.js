// The page: a library page, a mouse, in v1's colours (greenstone/index.html, SPECIES.mouse: fur, cream tunic, red belt,
// round ears, a bald tail). She's built as every beast here is (foes.js, makeBeast), so a blow she strikes and a blow
// struck at her are drawn by the same joints. Her gait is driven by distance, so her feet plant instead of skating
// (after jedelman/shinjuku-megadungeon's kitten, src/kitten.js). Faces +z.
//
// What she carries is the world's: combat.js reads it (tool/blade, tool/lid, the Sound-Bow piece) and says so in `gear`.
// At rest the blade hangs at her hip and the lid on her back; when there's a fight on they're in her hands.
import { makeBeast } from './foes.js';

export function makePage() {
  const rig = makeBeast('mouse', { belt: 0x9e2a1f, held: ['blade', 'billhook', 'pole', 'flask'], hip: 'blade', shield: ['lid', 'shard'], shadow: false });
  const hands = ['blade', 'billhook', 'pole', 'flask'], gear = { blade: false, lid: false, shard: false };
  const s2 = { speed: 0, run: 0, act: null, armed: false, jolt: 0 }, act2 = { a: null };
  const page = {
    root: rig.root, rig, gear, height: rig.height,
    /** What's in her hand now, or null. */ hand: undefined,
    /**
     * pose(dt, s): s.speed (paces/s along the ground), s.run (0..1), s.air (falling), s.rope ('climb' | 'slide' | null),
     * s.act: what she's doing (combat.js, pose()): { a, st, k, armed, hand, jolt }, or null.
     */
    pose(dt, s) {
      const act = s.act;
      s2.speed = s.speed; s2.run = s.run; s2.jolt = act?.jolt || 0; s2.armed = !!act?.armed; s2.act = act;
      if (s.rope) { act2.a = s.rope; s2.act = act2; s2.armed = false; } else if (s.air && act?.a !== 'carried' && act?.a !== 'down') { act2.a = 'fall'; s2.act = act2; }
      const hand = s.rope ? null : act?.hand !== undefined ? act.hand : s2.armed && gear.blade ? 'blade' : null;
      if (hand !== page.hand) { page.hand = hand; rig.held = hand; for (const h of hands) rig.show(h, h === hand); }
      rig.show('hip', gear.blade && hand !== 'blade');
      rig.show('shield_shard', gear.shard); rig.show('shield_lid', gear.lid && !gear.shard);
      rig.pose(dt, s2);
    },
  };
  return page;
}
