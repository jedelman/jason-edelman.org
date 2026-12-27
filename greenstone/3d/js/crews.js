// Tally's crews, as beasts you can read, slip past, drop on, feed, and fight.
//
// Whose they are is the world's (custom/allegiance): a beast is watched, lured, robs, is intimidated and goes home only
// by firing, and every firing here is one the planner's own `watch`, `lure` and `intimidate` would make. What this file
// owns is the frame: what each beast looks like and says, where it sits, what it can see, how it stands, how it chases,
// and when her hands are quick enough. No dice: whether she was seen, and whether the offer was out in time, is all
// there is to it (design, "Timing is the attitude").
//
// The rules a player lives by, and what shows each one:
// - They see by the fog's own sum (weather.js), so what hides them hides her. In the vales the bank is cover; Tithe Hill
//   stands clear of it, so there it's ricks and the oak. A mark grows over a beast's head as it notices.
// - Nobeast looks up. From a roof or a limb she can hold still and read a crew, and nobeast sees her until it's
//   been given a reason to.
// - Running is heard. Walking isn't, until she's close enough to touch.
// - No two are alike (FACES): each has its people, its own dress over it, and something of its own it's doing that gives
//   its motive away before she's read it. Reading it gives her its tell in words, and nothing says what the tell means.
// - Dropping among them is a threat. A bully she has read gives way to it, and goes home, unless its boss is there.
// - A hungry beast will take food from her hand, even in the middle of rushing her. It smells what she's carrying from ten
//   paces: up goes its nose, and round, and the smell can be seen going over to it.
// - It says what it has to say as it takes it, to her face; then its pot comes off, and it goes home by the road, and she can
//   watch it go (leaving). The others stand and look after it for as long as that takes.
// - Whoever she has fed sits down to Tamsin's table and cooks: what it ate is back there after her next rest.
// - They fight whoever fights them. While she hasn't raised a blade to them (or has stopped, and run), what they
//   go for is the scruff of her neck: she can roll out of it or put her guard up to it, and if it lands she's thrown out,
//   once. After that it's a shove, and they've shown her. Neither is a fall, and the world hears nothing of it.
//   Once she stands, each fights the way its motive would (HOW), and combat.js does the fighting with it.
// - A page who won't strike (Jason, 12-26) has a way with every one of them. Her lid's only a lid to a crew she hasn't struck, but for a bully she has read. What's
//   after her stops for a dish held out to it, for as long as it takes to see what it is, whether it'd have it or not; and when it has been after her a good while and got nothing for it,
//   it hasn't the breath, and goes home (blown). A bully she has read that she has stood up to with her lid till then has been shown.
// - A beaten beast sits down hurt till she rests. That's all a fight gets her: the world has nothing to say to a blow
//   except to a bully she had already read. Food moves a beast for good, so reading them stays the better road.
// - When their captain gets up to fight her they stand back and watch him do it, and show what they think of it. Once they've
//   seen that, they let her by to him: they look round as she goes, and one of them shakes its head. If she strikes one, that's a fight.
// - They wear pots, for Tally, with his tally on the front. That's how anybeast tells them from folk, at forty paces and in any light:
//   a fat straight pot with its handle sticking out, and never a brim. A beast that's left him has put it down where it stood, and it's still there.
import * as THREE from 'three';
import { thickness, fogAmount } from './weather.js';
import { makeBeast, DEMAND as D, HELD, SPECIES } from './foes.js';
import { cellX, cellZ } from './kit.js';

const PAGE = 'player/page', TALLY = 'pole/tally', YES = 'status/yes', LIBRARY = 'place/library';
export const CREWS = ['crew/edge', 'crew/hill', 'crew/mill', 'crew/culvert', 'crew/bridge', 'crew/halls', 'crew/holme', 'crew/pollard', 'crew/loft'];
export const FOODS = ['food/pasty', 'food/broth', 'food/crumble', 'food/cordial', 'food/stew1'];
const seenOf = (m) => `know/page/${m}`; // the planner's name for what the page has seen of a beast
const lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), diff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const turn = (a, b, k) => a + diff(a, b) * Math.min(1, k), Cap = (t) => t[0].toUpperCase() + t.slice(1), { sin, cos, abs, PI } = Math;

// How a crew plays.
const SIGHT = [18, 12];        // how far a beast sees, in clear air and through the thick of the bank
const CONE = cos(0.95);        // and how wide
const UP = 0.45;               // and how high: past this many radians above it, nobeast looks
const HEARD = 8;               // a run is heard this far off
const FIRST = 9, TOLD = 1.7;   // the first crew she ever meets has its back to her till she's as near as this, and has had this long to be told so
const SPEED = { 'motive/dominance': 5.1, 'motive/plunder': 5.3, 'motive/hunger': 4.7, 'motive/opportunism': 4.3, 'motive/revenge': 5.4 };
const NOTICED = 0.3, LEASH = 27;
const READ = 1.5, READ_KNOWN = 0.45; // holding still this long reads a beast; a kind she's read before, sooner
const DROP = 2.4, SHOCK = 5.5; // a drop from this high is a threat to every beast this near
const CLOSE = 4.6, OFF = 7.5;  // nearer than this, a beast that's after her squares up; further, and it's running again
const STOOD = 5;               // this long after she last raised a blade or a lid, she's running again
const PUFF = 15, AGAIN = 45;   // this long after her, with nothing to show for it, and it has no breath left; and this long before it looks up at her again (Jason, 12-26: the gentle way)
const SNATCH = 8;              // a thief this near has what she's holding out before the one she's holding it out to
const SMELT = 11, OUT = 3600, LET = 9; // a dish is smelt from this far; nobeast throws her out twice in this many seconds; and for this many after she's been thrown or shoved, they let her be

// Every sentence here is new unless it says otherwise. {who} is a beast's own name in FACES.
const WORDS = {
  robbed: '{who} has {dish} before the other can reach it.',                   // was: "The one with the sack has…"
  robs: '{who} has {dish} out of your satchel.',                               // was: "It has…"
};
const words = (t, o) => t.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '').trim();

// ---------------------------------------------------------------- the peoples they came from, and what they wear over it
const PEOPLE = {
  'people/hares': { sp: 'hare', name: 'hare', c: 0xe8e4d8, size: 1.08 }, 'people/carr': { sp: 'vole', name: 'water vole', c: 0x3f6fa8, size: 1.3 },
  'people/delvers': { sp: 'mole', name: 'mole', c: 0xa63c2a, size: 1.35 }, 'people/sleepers': { sp: 'dormouse', name: 'dormouse', c: 0xd09a30, size: 1.35 },
  'people/hedge': { sp: 'squirrel', name: 'squirrel', c: 0x4a8a3a, size: 1.25 },
};
const DUN = [0x8a7646, 0x74643e, 0x968252, 0x685a3a], GOLD = 0xd8b040, WHITE = 0xf2eee2, CHAR = 0x3a302a;
// Each beast, for the world as it's sown now: its look (foes.js, makeBeast), what it's doing before she has read it (DO),
// its tell, and its own words (kin only ever go home when it's their own crew that burnt it: custom/allegiance goHome): `food` when she holds some out, `go` when it leaves, `table` when it's sat down at
// Tamsin's, `home` when it's back among its own. `is` is the motive and the people it was written for: sown with others,
// it's dressed and spoken for by those instead (faceOf). `with` is what it says as it falls in with her, out of its own words above ('' is nothing: it gets up, and comes);
// the ones without have what's said by their kind (companions.js, KINDS), and no two of a kind are without. The two bullies who'd come over to her (custom/allegiance followStrength) are hedgehogs, since companions.js has them so.
const FACES = {
  // the mill: hungry, all but one
  mill1: { is: 'hunger/carr', by: 'the thin vole', size: 1.24, o: { thin: 0.76, helm: 'tin', scarf: 0x4a86c8, held: 'stick' }, do: 'belly',
    tell: "mutters that it's hardtack again, and looks round at the reeds", // new, after Jason's "acorn hardtack every day"
    food: "I'd forgotten it could smell of something.", table: "Nobeast's written down what I've had. I keep looking round for whoever does it." },
  mill2: { is: 'hunger/delvers', by: 'the mole in the apron', size: 1.4, o: { thin: 0.88, helm: 'iron', apron: 0xe4dcc4, held: ['ladle', 'bowl'] }, do: 'chew',
    tell: 'chews on nothing, and stops when the others stop',
    food: "Are the rest having any? No? Then nobeast's looking.", table: "I have what the one next to me has. It's a good way to eat." },
  mill3: { is: 'hunger/hares', by: 'the long hare', size: 1.14, o: { thin: 0.8, helm: 'tin', cloth: 0x685a3a, band: 0x9a2a1a, held: 'knife' }, do: 'eyeing',
    tell: "has finished its own hardtack and is watching everybeast else's",
    food: 'I was leaving anyway.', table: "I sat where I could see the door. I've stopped looking at it." },
  mill4: { is: 'dominance/carr', sp: 'hedgehog', by: 'the big hedgehog', size: 1.6, o: { fat: 1.12, scarf: 0x4a86c8, helm: 'iron', pauldron: true, sash: GOLD, held: 'hammer' }, do: 'shove',
    tell: "takes the small ones' share, and looks to the mill to see if Gnaw saw",
    food: 'Put that away. He might be looking.', go: "He's down? Then I'm with you.", table: 'I give some of mine away now. Some of it.', home: "They remember me. I'd hoped they wouldn't." },
  mill5: { is: 'hunger/delvers', with: "I'm not talking.", by: 'the old mole', size: 1.26, o: { thin: 0.84, old: 0.7, fur: 0x5a545a, helm: 'iron', shawl: 0x6a5a48, held: ['stick', 'bowl'] }, do: 'bowl',
    tell: 'eats by itself, with one arm round the bowl',
    food: 'Put it down there. Now go away.', table: "I'm not talking. I'm eating." },
  mill6: { is: 'hunger/delvers', with: '', by: 'the mole on the rope', size: 1.34, o: { thin: 0.86, helm: 'copper', belt: 0xa63c2a, breeches: 0x5a4a34, held: 'broom' }, do: 'haul',
    tell: "hauls the flour up, and never takes its eyes off the sack, and none of it's for them",
    food: "That's mine. It is mine, isn't it?" },
  mill7: { is: 'hunger/hares', with: '', by: 'the young hare', size: 0.94, o: { thin: 0.78, helm: 'copper', scarf: WHITE, held: 'stick' }, do: 'watch',
    tell: "keeps watch with one arm round its belly, and its ears go up when the wind's off the fields",
    food: "Is there enough for two? One of ours is out on the island.", table: (at) => (at('holme5') ? "It hums when it eats. It always did." : "I keep half. One of ours is still out there with the heron.") },
  // Tithe Hill
  hill1: { is: 'dominance/hedge', with: 'Right. Where are we going?', sp: 'hedgehog', by: 'the hedgehog with the cutlass', size: 1.56, o: { fat: 1.1, fur: 0x6a4a34, helm: 'copper', pauldron: true, sash: 0xb0382a, held: 'cutlass' }, do: 'shove',
    tell: 'shoves the small ones off the sacks, and looks up at the granary',
    food: 'I could just take that off you.', go: "You've done him? Right. Where are we going?", runs: "All right. All right! I'm going.", table: "I've only shoved the one. I said sorry.", home: "I grew up in this hedge. Nobeast's said anything. That's worse." },
  hill2: { is: 'plunder/hares', with: "I'll look after that.", by: 'the hare with the sack', size: 1.12, o: { fur: 0xa8a090, helm: 'iron', coat: 0x5a4a30, specs: true, off: 'sack', held: 'stick' }, do: 'weigh',
    tell: "weighs what's in its sack, and then looks at yours",
    food: "I'll look after that.", table: 'I put it all back. It took two trips.' },
  // the ash bridge
  bridge1: { is: 'opportunism/hares', with: 'Is that an offer? I take offers.', by: 'the hare with its pack on', size: 1.1, o: { helm: 'iron', cloth: 0x74643e, scarf: WHITE, pack: 0x8a6a3a, held: 'crook' }, do: 'ready',
    tell: 'stands half turned to the road',
    food: 'Is that an offer? I take offers.', go: "Well, that's him done. The hill's paying.", table: "It's warm, and nobeast's asked what I'm worth." },
  bridge2: { is: 'opportunism/sleepers', with: '', by: 'the sleek dormouse', size: 1.5, o: { fat: 1.1, helm: 'tin', coat: 0x4a3e30, sash: GOLD, held: 'knife' }, do: 'size',
    tell: 'looks over everybeast who crosses, and picks out the small ones',
    food: "You're very small, to be giving things away.", go: 'He was never going to last. I said so.', table: "I took the good chair. Somebeast brought me a cushion for it." },
  bridge3: { is: 'opportunism/carr', with: "If they're going, I'm going.", by: 'the vole at the back', size: 1.24, o: { helm: 'iron', hood: 0x54583a, held: 'spear' }, do: 'sway',
    tell: 'waits to see which way the others lean, and then leans',
    food: 'Only me? The others can see me, you know.', go: "If they're going, I'm going.", table: 'I came for one bowl. That was a while ago.' },
  // the culvert: dressed alike on purpose, all three
  culvert1: { is: 'conformity/hares', with: 'I will if they will.', by: 'the tall one in step', size: 1.2, o: { helm: 'iron', sash: GOLD, cloth: 0x74643e, held: 'stick' }, do: 'step',
    tell: 'does what the one beside it does, half a beat late',
    food: 'I will if they will.', go: 'They\'ve gone? Then why am I still stood here?', table: 'Somebeast laughed, so I did. Then I got the joke.', home: "I couldn't sleep in a pipe. You want a bit of sky." },
  culvert2: { is: 'conformity/hares', with: 'All right.', by: 'the quiet one in step', size: 1.0, o: { thin: 0.84, fur: 0xa8a090, helm: 'iron', sash: GOLD, cloth: 0x74643e, held: 'stick' }, do: 'step',
    tell: 'does what the others do, without once looking at them',
    food: 'Ask the others.', go: 'All right.', table: (_, year) => (/autumn|winter/.test(year) ? "It's loud. It's all right. It's loud." : '') }, // (it has had time to get used to it)
  culvert3: { is: 'conformity/carr', with: 'Wait for me.', by: 'the round one in step', size: 1.24, o: { fat: 1.14, helm: 'iron', sash: GOLD, cloth: 0x74643e, held: 'stick' }, do: 'step',
    tell: 'eats when the others eat, and watches them so as not to miss it',
    food: 'Is anybeast else having any?', go: 'Wait for me.', table: "Everybeast passes it along, so I pass it along. I'm good at that." },
  // the Burning's edge
  edge1: { is: 'revenge/hedge', with: "I'm still angry.", by: 'the scorched squirrel', size: 1.5, o: { fur: 0x5c3420, helm: 'iron', cloth: CHAR, scarf: 0x4a8a3a, held: 'bill' }, do: 'stare',
    tell: "stares at you and doesn't look away",
    food: "I don't eat with anybeast I mean to remember.", table: "I'm still angry. It's better with bread.", home: "I said I'd never come back to this hedge. I said a lot of things." },
  // Heronsholme: each by itself
  holme1: { is: 'antisocial/carr', with: '', by: 'the grey vole', size: 1.36, o: { old: 0.5, fur: 0x86807a, helm: 'iron', shawl: 0x5a5a4a, held: 'crook' }, do: 'apart',
    tell: 'sits the same distance from everybeast, and has measured it',
    food: 'No.', table: "I'm here. That's plenty." },
  holme2: { is: 'antisocial/hares', with: "I didn't hear you.", by: 'the hare with its ears down', size: 1.1, o: { thin: 0.88, helm: 'iron', hood: 0x4c5450, held: 'spear' }, do: 'shut',
    tell: 'keeps its ears down, so as not to be asked',
    food: 'I didn\'t hear you.', table: "Nobeast's asked me anything. It's very good." },
  holme3: { is: 'antisocial/hedge', with: "That's my side.", sp: 'shrew', by: 'the sharp shrew', size: 1.56, o: { helm: 'iron', cloth: 0x685a3a, belt: GOLD, held: 'stick' }, do: 'line',
    tell: 'has drawn a line round itself in the mud, and sits inside it',
    food: "That's my side. You're on my side.", table: 'I drew a line round my bowl. They keep reaching over it with bread.' },
  holme4: { is: 'antisocial/hares', with: "I'm still not talking to you.", by: 'the tall hare', size: 1.26, o: { helm: 'iron', pauldron: 0x8a8a88, coat: 0x4a4436, held: 'bill' }, do: 'nose',
    tell: "answers nobeast, and makes sure you've noticed",
    food: "I'm not talking to you.", table: "I'm still not talking to you. Pass the bread." },
  holme5: { is: 'antisocial/hares', with: '', by: 'the hare at the water', size: 0.98, o: { thin: 0.86, helm: 'tin', scarf: WHITE, held: 'crook' }, do: 'over',
    tell: 'answers nobeast, but it looks over the water at the mill',
    food: "Give it to the young one, at the mill.", table: (at) => (at('mill7') ? "It's got fat. Look at it." : "I came to see if the young one was eating.") },
  // the barn loft
  loft1: { is: 'dominance/hares', with: 'I was going anyway!', by: 'the hare in the straw', size: 1.3, o: { fat: 1.1, helm: 'iron', pauldron: true, coat: 0x54462e, held: 'mattock' }, do: 'rafters',
    tell: 'stands up very straight, and keeps one eye on the rafters',
    food: 'Not here. He hears everything.', runs: 'I was going anyway!', go: "He's out of the rafters? Then I'm out of the straw.", table: "I sleep with a roof I can see the whole of.", home: 'No rafters. I checked.' },
  // the great pollard
  pollard1: { is: 'kin/sleepers', by: 'the yawning dormouse', size: 1.34, o: { fat: 1.1, helm: 'iron', shawl: 0xc08a34, held: ['stick', 'glowworm'] }, do: 'yawn',
    tell: 'yawns, and talks of home, and looks toward the coppice',
    food: "Ours has hazelnuts in. It isn't the same.", table: 'If I nod off, leave me where I am.', go: 'I know that smoke. That\'s hazel. That\'s ours.', home: "They've made me up a bed. After what we did. I can't look at it." },
  pollard2: { is: 'kin/carr', with: '', by: 'the broad vole', size: 1.58, o: { fat: 1.16, fur: 0x6e4a2a, helm: 'iron', sash: 0x3f6fa8, held: 'pole' }, do: 'reeds',
    tell: 'talks of home, and moves the others aside to look at the reeds',
    food: 'I can get my own. I know where it grows.', go: 'That was home. We burnt home.', table: 'You want more cress in this. I can show them where.', home: "It was us that burnt it. I'm putting it back." },
  pollard3: { is: 'kin/delvers', with: '', by: 'the small mole', size: 1.14, o: { helm: 'copper', apron: 0xa63c2a, held: 'mattock' }, do: 'dig',
    tell: 'scratches at the floor with one foot, and looks toward the barrows',
    food: "Is that from the Delvings? No. Never mind.", table: "It's a good floor. You could get a long way down from here.", go: 'You don\'t burn the Delvings. Nobeast burns the Delvings.', home: "It's dark and it's low and it's ours, what we left of it." },
};
const DOES = { hunger: 'belly', dominance: 'shove', plunder: 'weigh', opportunism: 'size', conformity: 'step', antisocial: 'apart', revenge: 'stare', kin: 'reeds' };
/** What a beast is like: its own face, or for one the world has sown differently, its people's and its motive's. */
function faceOf(m, motive, kin, i) {
  const f = FACES[m.split('/')[1]], mo = motive.split('/')[1], pe = PEOPLE[kin] || PEOPLE['people/hedge'];
  if (f && f.is === `${mo}/${(kin || '').split('/')[1]}`) return { sp: f.sp || pe.sp, c: pe.c, ...f, o: { cloth: DUN[i % 4], ...f.o } };
  return { sp: pe.sp, c: pe.c, by: `the ${pe.name}`, size: pe.size * (mo === 'dominance' ? 1.25 : 1), do: DOES[mo] || 'apart', o: { cloth: DUN[i % 4], helm: i % 2 ? 'tin' : 'iron', sash: GOLD, held: 'stick', thin: mo === 'hunger' ? 0.8 : 1 } };
}

// ---------------------------------------------------------------- how each fights, by its motive (combat.js, a def is data)
// A beast that has been a gleaner or a sweep all its life isn't a soldier: slow wind-ups, few blows, and most of them give
// it up before they're beaten. `quits` is how much of its life a beast has left when it sits down of its own accord.
const HOW = {
  hunger: { life: 36, speed: 2.9, poise: 10, keep: 2.3, turns: 0.1, acorns: 4, quits: 0.34, moves: [{ t: 'melee', w: 0.66, a: 0.14, r: 0.85, reach: 1.55, arc: 1.6, dmg: 9, step: 1.0, maxD: 2.3, cd: 1.5, sw: 'R', demand: D.windup }] },
  // the bully goes first: a great slow blow from over its head, or both hands
  dominance: { life: 84, speed: 3, poise: 34, keep: 1.8, turns: 0.3, acorns: 14, quits: 0, moves: [{ t: 'melee', w: 0.82, a: 0.15, r: 0.95, reach: 1.9, arc: 1.2, dmg: 21, step: 1.4, maxD: 2.7, cd: 1.5, sw: 'O', demand: D.windup }, { t: 'melee', w: 0.48, a: 0.14, r: 0.75, reach: 1.35, arc: 1.7, dmg: 8, knock: 7, step: 1.2, maxD: 1.8, cd: 2.4, sw: 'X', demand: D.guard }] },
  // the thief is quick, in and out
  plunder: { life: 48, speed: 3.9, poise: 12, keep: 2.7, turns: 0.3, hops: 0.45, acorns: 12, quits: 0.3, moves: [{ t: 'combo', maxD: 2.3, cd: 1.6, hits: [{ w: 0.42, a: 0.1, r: 0.14, reach: 1.45, arc: 1.6, dmg: 8, step: 1.0, sw: 'R', demand: D.guard }, { w: 0.18, a: 0.1, r: 0.7, reach: 1.5, arc: 1.6, dmg: 9, step: 1.2, sw: 'L', demand: D.guard }] }] },
  // these wait for her to be busy with somebeast else; left to themselves they've little to say
  opportunism: { life: 44, speed: 3.6, poise: 12, keep: 3.7, turns: 0.1, hops: 0.3, acorns: 8, quits: 0.55, moves: [{ t: 'lunge', w: 0.58, a: 0.26, r: 0.85, dash: 3.6, reach: 1.15, arc: 1.4, dmg: 14, minD: 1, maxD: 4.8, cd: 1.6, sw: 'T', demand: D.crowd, busy: true }, { t: 'melee', w: 0.7, a: 0.14, r: 0.9, reach: 1.5, arc: 1.5, dmg: 8, step: 1.2, maxD: 2.4, cd: 4.5, sw: 'R', demand: D.windup }] },
  // strikes when the one beside it has struck
  conformity: { life: 46, speed: 3, poise: 14, keep: 2.4, turns: 0.15, acorns: 6, quits: 0.2, moves: [{ t: 'melee', w: 0.62, a: 0.14, r: 0.8, reach: 1.6, arc: 1.6, dmg: 11, step: 1.1, maxD: 2.4, cd: 0.9, sw: 'R', demand: D.crowd, copies: true }] },
  // wants her out of its reach and no more than that: round it goes, and it won't follow
  antisocial: { life: 58, speed: 2.7, poise: 24, keep: 2.2, turns: 0.35, acorns: 8, quits: 0.25, leash: 8, moves: [{ t: 'melee', w: 0.84, a: 0.24, r: 1.0, reach: 1.75, arc: PI * 2, dmg: 15, step: 0.3, maxD: 2.1, cd: 2.4, sw: 'S', demand: D.windup }, { t: 'melee', w: 0.6, a: 0.13, r: 0.8, reach: 1.7, arc: 1.3, dmg: 11, step: 0.8, maxD: 2.4, cd: 1.6, sw: 'T', demand: D.windup }] },
  // doesn't stop
  revenge: { life: 98, speed: 3.9, poise: 38, keep: 1.7, turns: 0.5, acorns: 14, quits: 0, leash: 60, moves: [{ t: 'combo', maxD: 2.6, cd: 1.0, hits: [{ w: 0.5, a: 0.12, r: 0.14, reach: 1.7, arc: 1.7, dmg: 11, step: 1.2, sw: 'R', demand: D.guard }, { w: 0.24, a: 0.12, r: 0.14, reach: 1.7, arc: 1.7, dmg: 11, step: 1.2, sw: 'L', demand: D.guard }, { w: 0.44, a: 0.15, r: 0.95, reach: 1.8, arc: 1.2, dmg: 18, step: 1.6, sw: 'O', demand: D.guard }] }, { t: 'lunge', w: 0.6, a: 0.28, r: 0.85, dash: 4.6, reach: 1.2, arc: 1.4, dmg: 16, minD: 2.8, maxD: 6, cd: 3, sw: 'T', demand: D.sidestep }] },
  // stands in the doorway of what it thinks is home, and won't go far from it
  kin: { life: 54, speed: 2.9, poise: 20, keep: 2.5, turns: 0.45, acorns: 6, quits: 0.3, leash: 11, moves: [{ t: 'melee', w: 0.7, a: 0.14, r: 0.85, reach: 2.0, arc: 0.9, dmg: 12, step: 1.0, maxD: 2.8, cd: 1.6, sw: 'T', demand: D.windup }, { t: 'melee', w: 0.5, a: 0.14, r: 0.8, reach: 1.35, arc: 1.7, dmg: 6, knock: 7, step: 1.1, maxD: 1.8, cd: 2.2, sw: 'X', demand: D.guard }] },
};
// The scruff of the neck. Orange, slow and long-armed: it can be rolled, or met with a lid, and either is an answer.
const GRAB = { t: 'lunge', w: 0.6, a: 0.28, r: 0.9, dash: 3.3, reach: 1.1, arc: 1.7, dmg: 0, minD: 0, maxD: 2.9, cd: 0.5, sw: 'X', demand: D.crowd, grab: true };
// What each makes of its captain's fight: when he's struck, when she is, when he goes down
const MOOD = {
  hunger: { hit: 'lean', hurt: 'wince', won: 'cheer' }, dominance: { hit: 'jolt', hurt: 'cheer', won: 'cower' }, plunder: { hit: 'lean', hurt: 'cheer', won: 'aside' }, opportunism: { hit: 'aside', hurt: 'lean', won: 'aside' },
  conformity: { hit: 'copy', hurt: 'copy', won: 'copy' }, antisocial: { hit: '', hurt: '', won: 'lean' }, revenge: { hit: '', hurt: '', won: 'lean' }, kin: { hit: 'lean', hurt: 'wince', won: 'aside' },
};

const flat = (c) => new THREE.MeshBasicMaterial({ color: c, fog: false });
const PALE = new THREE.Color(0xf4ecd2), AMBER = new THREE.Color(0xffb030), RED = new THREE.Color(0xff3a1c);
const lam = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
const BIT = new THREE.BoxGeometry(1, 1, 1), BAG = new THREE.SphereGeometry(0.36, 7, 5); BAG.scale(1, 1.25, 1);
const DOT = new THREE.BoxGeometry(0.11, 0.11, 0.11), BAR = new THREE.BoxGeometry(0.12, 0.42, 0.12);

// The pots they wear for Tally: one of the Library's own, upside down, bigger than the head that's in it, straight in
// the side, with its long handle sticking up behind, and four strokes and a bar on the front. (Till 12-26 they were a dome
// with a gold rim, or a wide one, and a player took seven of them for folk in straw hats.) Drawn as a thing held (foes.js, HELD),
// so it's part of the beast's one mesh, and then moved from its hip to its head.
const DRUM = new THREE.CylinderGeometry(1, 1, 1, 8), BASE = new THREE.CylinderGeometry(0.7, 1, 1, 8);
const METAL = { iron: [0x4c4e5a, 0x24242c, 0xf6f2e6], tin: [0xa4adb8, 0x5a606a, 0x2a2224], copper: [0xb8522e, 0x5c2618, 0xf8ecd0] }; // the pot, its edges, and the chalk
for (const [sp, { head: [x, y, z] }] of Object.entries(SPECIES)) for (const [m, [c, dark, chalk]] of Object.entries(METAL)) HELD[`pot/${sp}/${m}`] = (P) => {
  const R = Math.max(x, z) * 1.36, H = y * 0.95 + 0.06, front = R * 0.97; P(DRUM, c, R, H, R, 0, H / 2 - 0.03, 0, 0, 0, 0, 0.25); P(BASE, c, R, 0.09, R, 0, H + 0.015, 0, 0, 0, 0, 0); P(DRUM, dark, R * 1.03, 0.03, R * 1.03, 0, -0.02, 0);
  P(BIT, dark, 0.1, 0.05, 0.12, 0, H * 0.62, -R - 0.04); P(BIT, 0xc89858, 0.062, 0.062, 0.5, 0, H * 0.62 + 0.13, -R - 0.29, 0.5); for (const s of [-1, 1]) { P(BIT, dark, 0.09, 0.04, 0.13, s * (R + 0.04), H * 0.55, 0); }
  for (let k = 0; k < 4; k++) P(BIT, chalk, 0.026, H * 0.62, 0.02, (k - 1.5) * 0.056, H * 0.46, front - Math.abs(k - 1.5) * 0.012, 0, 0, 0, 0); P(BIT, 0xd83a2a, 0.028, H * 0.98, 0.022, 0, H * 0.46, front + 0.012, 0, 0, 1.1, 0);
};

/** One beast, dressed for the crew it's in (loyal), or as its own people dress, with nothing on its head. One mesh, and a mark over it. */
function figure(face, loyal, place, more = null) {
  const { helm, sash, pauldron, pack, coat, hood, held, cloth, off, ...own } = face.o, { helm: _h, ...worn } = face.o;
  const rig = makeBeast(face.sp, { ...(loyal ? { ...worn, hip: `pot/${face.sp}/${helm || 'iron'}` } : { ...own, cloth: face.c, held: place === LIBRARY ? 'bowl' : undefined, ...more }), size: face.size });
  if (loyal) { const pot = rig.j.helm = rig.j.hip, [, y] = SPECIES[face.sp].head, k = [...face.by].reduce((n, q) => n + q.charCodeAt(0), 0); delete rig.j.hip; rig.j.head.add(pot); pot.position.set(0, y * 0.52, -0.015); pot.rotation.set(-0.1 - (k % 3) * 0.05, 0, ((k % 5) - 2) * 0.05); } // none of them on quite straight
  const g = rig.root, markM = flat(0xf4ecd2), mark = new THREE.Group(), dot = new THREE.Mesh(DOT, markM), bar = new THREE.Mesh(BAR, markM);
  rig.pose(0.016, { speed: 0 }); g.updateMatrixWorld(true);
  const eye = rig.j.head.getWorldPosition(new THREE.Vector3()).y, top = eye + (helm ? 0.42 : 0.26) * face.size;
  mark.add(dot, bar); bar.position.y = 0.36; mark.position.y = (top + 0.28) / face.size; mark.scale.setScalar(1 / face.size); mark.visible = false; g.add(mark);
  // `helm` can be asked and told whether it's on, as when it was a mesh of its own
  return { g, rig, head: rig.j.head, mark, markM, dot, bar, top, size: clamp(eye, 0.85, 1.2), helm: { get visible() { return rig.shown('helm'); }, set visible(v) { rig.show('helm', v); } } };
}

export function makeCrews({ scene, lib, G, P, C, floorBelow, colliders, regionOf, placeName, name, clear, onCaught, X: given }) {
  const layer = new THREE.Group(); scene.add(layer);
  const beasts = new Map(); // member -> what the frame knows of it
  const learned = new Set(); // motives she has read, so the next of the kind is quicker
  const crossed = new Set(); // crews she has struck one of, after they'd let her by. Till she rests, or falls
  const awed = new Set();    // crews who have just seen her put their captain down: they've no wish to be next. Till she rests
  let note = '', noteT = 0, focus = null, asleep = false, shake = 0, time = 0, stoodT = -99, struckT = -99, grabbed = null, looked = { m: null, t: -99 }, watching = null, sitter = null, sore = null, soreT = 0, outT = -1e9, sat = false, smell = null, shookT = -99, threw = null;
  const tell = (text, t = 4.5) => { note = text; noteT = t; };
  const X = () => given || globalThis.__gs?.X, combat = () => X()?.sys?.combat;
  const motiveOf = (m) => G.one(m, 'motive'), prop = (m, p) => G.one(motiveOf(m), p) === YES;
  /** One that only does as the others do, and is hungry with it: it'll be the first to go, for a pasty, where the world allows that (custom/allegiance lureAlso). */
  const also = (m) => { const q = G.one(m, 'also'); return ALSO && q && G.one(q, 'takesBribes') === YES && prop(m, 'followsCrowd') ? q : null; }, ALSO = !![...(G.w.machines?.values?.() || [])].some((k) => k.node === 'custom/allegiance' && k.transitions.some((t) => t.ident === 'lureAlso'));
  const takes_ = (m) => prop(m, 'takesBribes') || !!also(m), apart = (b) => watching === 'ratking' && !!also(b.m); // apart: it stands by the wall while the King fights her, and it can still smell what she's got
  const watched = (m) => G.one(seenOf(m), 'of') === m;
  const says = (b, k) => { let t = b.face_[k]; if (typeof t === 'function') t = t((o) => [...beasts.values()].some((x) => x.m === `member/${o}` && x.mode === 'guest' && x.place === b.place), G.one('sky/greenstone', 'season') || 'season/autumn'); return t || ''; };
  /** It says it itself, over its own head, and nothing stops. big: it's what it says as it takes the food, and there's nothing larger on the glass. Gives back whether it got said. */
  const voice = (b, k, big = false) => { const t = says(b, k); return !!t && X()?.murmur?.({ id: `${b.m}/${k}`, who: b.m, text: t, r: 18, up: b.f.top + (big ? 0.12 : 0.35), through: true, over: true, big }) !== false; };
  const giving = () => !!sitter || [...beasts.values()].some((b) => b.fed && !b.fed.done && b.mode === 'leave'); // one's got its paws round the last thing she held out, and is telling her: that first
  const talking = () => { const w = X()?.sys?.murmur?.now?.who; return w && beasts.has(w) ? w : null; }; // one of them has the word: nothing else down there wants reading
  const flag = (k, v) => X()?.body?.flag?.(`crews/${k}`, v), rung = () => G.one('mercy/bell', 'state') === 'rung';
  const by = (b) => Cap(b.face_.by);
  // every beast of a crew, and every beast whose last crew it was: leaving retracts memberOf and asserts leftCrew, and
  // one that drifts to another crew has both
  const members = (crew) => {
    const out = new Set();
    for (const [k, alts] of G.w.facts) {
      const [s, p] = k.split('\u0000');
      if (!s.startsWith('member/') || !alts.some((v) => v.node === crew)) continue;
      if (p === 'memberOf' || (p === 'leftCrew' && !G.one(s, 'memberOf'))) out.add(s);
    }
    return [...out].sort();
  };
  const ground = (x, y, z) => { const h = floorBelow(x, y + 1.4, z, 7); return h ? h.point.y : y; };
  const held = () => FOODS.filter((f) => G.holds(f));
  const eye = new THREE.Vector3(), her = new THREE.Vector3(), probe = new THREE.Vector3(), step = new THREE.Vector3();
  const line_ = (() => { // the end of the hoist's rope, under the eaves on the yard side: the mill's roof runs from its ridge down to its walls (land.js)
    const h = lib.hooks.find((k) => k.place === 'place/mill'), r = lib.camps['place/mill']?.ridge; return h && r ? { x: h.hold.x, z: r.z - 5.55, eave: r.y - 3.32, wall: r.z - 4.75, top: r.y + 0.06 } : null;
  })();
  const ray = new THREE.Raycaster().ray, dir = new THREE.Vector3();
  const blocked = (a, b) => { // is there anything solid between two points
    dir.subVectors(b, a); const L = dir.length(); if (L < 0.01) return false; dir.divideScalar(L);
    ray.origin.copy(a); ray.direction.copy(dir);
    return colliders().some((bvh) => bvh.raycastFirst(ray, THREE.DoubleSide, 0, L));
  };

  // ---------------------------------------------------------------- who stands where, from the world
  /** Room to stand about a place: round a captain's ground, outside it where the land allows and against its walls where it
   *  doesn't, and never in the way in; or, where there's no captain, anywhere about its middle that's dry. from: a point to
   *  be on the near side of. n of them, as far apart as they'll go. */
  const clearAt = (x, y, z, a, R) => { eye.set(x, y + 0.7, z); return ![0, 1, 2, 3].some((q) => blocked(eye, probe.set(x + sin(q * PI / 2 + a) * R, y + 0.7, z + cos(q * PI / 2 + a) * R))); };
  function rim(place, n, from = null) {
    const A = lib.arenas[place], c = A ? A.center : lib.anchors[place], floor = A ? A.floor : c.y, out = [], c0 = new THREE.Vector3(c.x, floor + 0.7, c.z), E = A?.entry, way = E ? Math.atan2(E.x - c.x, E.z - c.z) : 0;
    const from_ = A ? A.r + (G.one(place, 'level') === 'level/below' ? -0.3 : 1.8) : 2.4, to_ = A ? 3.6 : 9; // a ring drawn in till there's room, or let out. Underground it starts inside the walls: what's in them is holes, and nobeast can be read in one
    for (let k = 0; k < 28; k++) {
      const a = (k / 28) * PI * 2, sx = sin(a), sz = cos(a);
      if ((E && abs(diff(a, way)) < 0.42) || (from && abs(diff(a, Math.atan2(from.x - c.x, from.z - c.z))) > 1.5)) continue;
      for (let r = from_; A ? r > to_ : r < to_; r += A ? -0.4 : 0.5) {
        const x = c.x + sx * r, z = c.z + sz * r, h = floorBelow(x, floor + 1.6, z, 3);
        if (!h || abs(h.point.y - floor) > 0.9 || abs(h.face.normal.y) < 0.8) continue;
        const y = h.point.y, w = lib.waterAt(x, z, y); if (w !== null && y - w < 0.14) continue;
        if (regionOf(probe.set(x, y + 0.3, z)) !== place || (A && Math.hypot(x - A.foe.x, z - A.foe.z) < 2.6)) continue;
        eye.set(x, y + 0.7, z); if ((A && blocked(c0, eye)) || !clearAt(x, y, z, a, 0.55)) continue;
        out.push({ x, y, z, a, d: E ? Math.hypot(x - E.x, z - E.z) : r }); break;
      }
    }
    if (!out.length) return out;
    const off = out.filter((p) => p.d > 4.4), got = [(off.length ? off : out).reduce((p, q) => (q.d < p.d ? q : p))]; // the first where she'll meet it, coming in, and none of them on the doorstep
    while (got.length < n && got.length < out.length) { let best = null, bd = -1; for (const p of out) { const d = Math.min(p.d + 1, ...got.map((q) => Math.hypot(p.x - q.x, p.z - q.z))); if (d > bd) { bd = d; best = p; } } got.push(best); }
    return got;
  }
  const rims = new Map(); // place -> its seats, worked out once
  const homeOf = (people) => { const out = []; for (const [k, alts] of G.w.facts) { const [s, p] = k.split('\u0000'); if (p === 'homeOf' && alts.some((v) => v.node === people)) out.push(s); } return out.sort()[0]; };
  const toward = (b, p, d = 0) => (p ? diff(b.homeFace, Math.atan2(p.x - b.home.x, p.z - b.home.z)) : d);
  function seat(b, crew, i, n, j) {
    const camp = lib.camps[b.place], a = lib.anchors[b.place], A = lib.arenas[b.place];
    b.camp = camp || null; b.walk = null;
    if (camp) {
      b.centre = camp;
      const drifts = b.motive === 'motive/opportunism', walker = drifts ? i === 0 : i === n - 1 && b.motive === 'motive/hunger';
      if (walker) { b.walk = camp.walk; b.leg = 0; b.wait = 0; b.home.set(camp.walk[0][0], 0, camp.walk[0][1]); b.homeFace = PI; }
      else if (b.face_.do === 'haul' && line_) { b.home.set(line_.x, 0, line_.z); b.homeFace = 0; b.hauls = true; } // under the eaves, on the end of the hoist's rope
      else { // round the fire and looking into it; the ones that drift keep to the edge, half turned away
        const rope = b.place === 'place/mill' && line_ ? 1 : 0, sitting = b.motive === 'motive/hunger' ? n - 1 - rope : 2, k = b.motive === 'motive/plunder' ? 1 : i - (rope && i > 4 ? 1 : 0); // (one of the mill's is up on the hoist's rope)
        const t = camp.back + rope * 0.05 + (drifts ? (i % 2 ? 1.5 : -1.5) : (k - (sitting - 1) / 2) * (sitting > 2 ? 0.72 - rope * 0.1 : 1.5)), r = drifts ? 3.9 : 1.9 + (i % 2) * 0.35;
        b.home.set(camp.x + cos(t) * r, 0, camp.z + sin(t) * r);
        b.homeFace = drifts ? camp.drift + i * 0.5 : Math.atan2(camp.x - b.home.x, camp.z - b.home.z);
      }
      b.home.y = lib.height(b.home.x, b.home.z);
    } else {
      if (!rims.has(b.place)) rims.set(b.place, rim(b.place, 7));
      const s = rims.get(b.place)[j];
      if (s) { // round its captain's ground, looking in, or out at the way in
        b.home.copy(s); b.centre = A ? A.center : a; b.homeFace = A && !(j % 2) ? Math.atan2(A.entry.x - s.x, A.entry.z - s.z) : Math.atan2(b.centre.x - s.x, b.centre.z - s.z);
      } else { // nowhere of anybeast's: a ring about the place, each looking out
        const t = (j / 7) * PI * 2 + CREWS.indexOf(crew), r = 2.6 + (j % 2) * 0.6;
        b.home.set(a.x + cos(t) * r, a.y, a.z + sin(t) * r); b.homeFace = Math.atan2(cos(t), sin(t)); b.centre = { x: a.x, z: a.z };
      }
    }
    b.home.y = ground(b.home.x, b.home.y, b.home.z);
    const boss = G.one(crew, 'bossedBy'), at = lib.anchors[G.one(boss, 'at')], home = homeOf(b.kin);
    b.boss = toward(b, G.one(boss, 'at') === b.place && A ? A.foe : at); // which way its boss is, from where it sits
    b.toHome = home === b.place ? 0.7 : toward(b, lib.anchors[home], 0.7); // and its home
  }
  const drop = (b) => { if (b.foe) disengage(b, 'idle'); layer.remove(b.g); b.f.rig.mesh.material.dispose(); beasts.delete(b.m); };
  function sync() {
    let j = {};
    for (const crew of CREWS) {
      const at = G.one(crew, 'at'), all = members(crew), boss = G.one(crew, 'bossedBy'), easy = G.one(boss, 'sparedBy') === PAGE;
      all.forEach((m, i) => {
        const loyal = G.one(m, 'leans') === TALLY, place = loyal ? at : G.one(m, 'at');
        let b = beasts.get(m); const n = loyal ? (j[place] = (j[place] ?? -1) + 1) : 0;
        if (b && b.mode === 'leave') return;
        let was = null;
        if (b && b.place === G.at() && !b.late && b.mode !== 'guest' && (b.loyal && !loyal || b.place !== place)) { // the world has moved it while she's by: she sees it go
          if (b.foe) disengage(b, 'idle');
          const line = says(b, b.runs ? 'runs' : 'go'), kind = G.one(b.m, 'motive'); b.follows = !loyal && G.one(m, 'follows') === PAGE;
          if (!place && !b.follows) b.runs = true; // something had it, or nearly: nobeast here says what
          else if (line && !b.told && !(loyal && kind !== 'motive/opportunism')) // (a crew with a job to do elsewhere hasn't anything to say about it)
            voice(b, b.runs ? 'runs' : 'go');
          if (place === b.place) was = { pos: b.pos.clone(), face: b.face }; // it's home already: it only has to stop
          else { b.loyal = loyal; b.g.userData.loyal = loyal; b.mode = 'leave'; b.t = 0; b.aware = 0; b.to = place || LIBRARY; b.out = false; b.leg = 0; b.pot = !loyal && b.f.helm.visible; b.stoop = b.unseen = b.stuck = 0; b.road = road(b); return; } // (leaving has the rest)
        }
        if (b && b.loyal === loyal && b.place === place) { b.easy = easy; b.boss_ = (boss || '').split('/')[1]; return; }
        if (b) drop(b);
        if (!lib.anchors[place]) return;
        const motive = motiveOf(m), kin = G.one(m, 'kin'), kind = all.filter((x) => motiveOf(x) === motive), face_ = faceOf(m, motive, kin, i);
        b = { m, crew, motive, mo: motive.split('/')[1], kin, loyal, place, face_, f: figure(face_, loyal, place), home: new THREE.Vector3(), homeFace: 0, face: 0, mode: 'idle', aware: 0, read: 0, t: 0, phase: i * 1.7, look: 0, last: new THREE.Vector3(), sees: false, speed: 0, live: loyal, easy, boss_: (boss || '').split('/')[1], k: 0, helds: [].concat(face_.o.held || []) };
        b.g = b.f.g;
        if (loyal) seat(b, crew, lib.camps[place] ? kind.indexOf(m) : i, lib.camps[place] ? kind.length : all.length, n);
        else { guest(b); if (was) { b.home.copy(was.pos); b.homeFace = was.face; } }
        b.f.helm.visible = loyal; // a beast that has left Tally has put its pot down
        b.pos = b.g.position; b.pos.copy(b.home); b.face = b.homeFace; b.g.rotation.y = b.face;
        b.g.userData = { member: m, crew, loyal };
        if (loyal && time > 0 && place === G.at()) { b.late = true; b.g.visible = false; } // sent here while she's here: it's on its way, and here by the next time she comes (the fire crew stepped out of the air at the Rat King's fall)
        layer.add(b.g); beasts.set(m, b);
      });
    }
    for (const b of beasts.values()) if (G.one(b.m, 'eatenBy')) drop(b); // its captain's had it, and it's on no crew's roll to be looked at above
    for (const d of dishes) d.g.visible = G.one(d.id, 'at') === LIBRARY;
    list();
  }
  // The ones that left: at the Library they sit to Tamsin's table; at home they stand among their own people.
  function guest(b) {
    const others = [...beasts.values()].filter((x) => !x.loyal && x.place === b.place && x.mode === 'guest').length, T = lib.table, folk = lib.spots?.[`folk/${(b.kin || '').split('/')[1]}`]?.pos;
    const a = folk && regionOf(folk) === b.place ? folk : lib.anchors[b.place];
    b.mode = 'guest';
    if (b.place === LIBRARY && others < 4) { b.home.set(T.x + 1.25, 0, T.z - T.len / 2 + 0.7 + others * 0.95); b.homeFace = -PI / 2; }
    else { const t = others * 2.4 + 0.8, r = 2.4 + others * 0.35; b.home.set(a.x + cos(t) * r, a.y, a.z + sin(t) * r); b.homeFace = Math.atan2(-cos(t), -sin(t)) + 0.6; }
    b.home.y = ground(b.home.x, b.home.y, b.home.z); b.centre = b.home; b.toHome = b.boss = 0;
  }

  // ---------------------------------------------------------------- Tamsin's table: the larder's dishes, and Tamsin
  const dishes = FOODS.map((id, i) => {
    const g = new THREE.Group(), T = lib.table, put = (geo, c, y, sx = 1) => { const o = new THREE.Mesh(geo, lam(c)); o.position.y = y; o.scale.x = sx; g.add(o); return o; };
    put(new THREE.CylinderGeometry(0.2, 0.16, 0.05, 8), 0xb8ae98, 0.03);
    if (id === 'food/pasty') put(new THREE.SphereGeometry(0.15, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), 0xc89048, 0.05, 1.5);
    else if (id === 'food/crumble') put(new THREE.CylinderGeometry(0.16, 0.14, 0.12, 8), 0xb0602c, 0.1);
    else if (id === 'food/cordial') put(new THREE.CylinderGeometry(0.06, 0.09, 0.3, 6), 0x8a2a44, 0.18);
    else if (id === 'food/broth') put(new THREE.CylinderGeometry(0.07, 0.1, 0.26, 6), 0xc8a04a, 0.16);
    else put(new THREE.CylinderGeometry(0.17, 0.11, 0.14, 8), 0x7a4a28, 0.1);
    g.position.set(T.x + 0.1 * (i % 2 ? 1 : -1), T.y, T.z - T.len / 2 + 0.5 + i * (T.len - 1) / (FOODS.length - 1));
    layer.add(g);
    return { id, g };
  });
  const tamsin = (() => { // a hedgehog, as in the 2D game, made as every other beast is
    const rig = makeBeast('hedgehog', { size: 1.18, apron: 0xe8dcc0, held: 'ladle' }), g = rig.root;
    g.position.set(lib.table.x + 0.4, 0, lib.table.z + lib.table.len / 2 + 0.9); g.rotation.y = 2.2; layer.add(g); rig.pose(0.016, { speed: 0 });
    return { g, rig, greeted: false, sent: false };
  })();

  // ---------------------------------------------------------------- the mill's hoist. A hungry beast at the fire hauls a sack of flour on a line that goes up over the roof, so the way her own rope will go is drawn in the air before she has one
  const hoist = (() => {
    const h = lib.hooks.find((k) => k.place === 'place/mill'), r = lib.camps['place/mill']?.ridge; if (!h || !r) return null;
    const x = h.hold.x, y0 = lib.height(x, line_.z), wheel = h.hold.z - 0.5, V = (a, b, c) => new THREE.Vector3(a, b, c), cord = lam(0xe0c480);
    const all = new THREE.Group(); layer.add(all); const at = [V(x, y0 + 1.25, line_.z + 0.42), V(x, line_.eave, line_.wall), V(x, line_.top, r.z), V(x, h.hold.y + 0.16, wheel)], up = V(0, 1, 0); // hand, eave, ridge, wheel
    const seg = (a, b, w = 0.05) => { const o = new THREE.Mesh(BIT, cord); o.position.lerpVectors(a, b, 0.5); o.scale.set(w, a.distanceTo(b), w); o.quaternion.setFromUnitVectors(up, V(0, 0, 0).subVectors(b, a).normalize()); all.add(o); return o; };
    for (let k = 0; k < 3; k++) seg(at[k], at[k + 1]);
    const drop = seg(at[3], at[2]), sack = new THREE.Mesh(BAG, lam(0xe8d8ae)), rag = new THREE.Mesh(BIT, new THREE.MeshLambertMaterial({ color: 0xe8382c, side: THREE.DoubleSide })); drop.quaternion.identity(); rag.scale.set(0.5, 0.05, 0.34); all.add(sack, rag);
    const slope = at[2].distanceTo(at[1]); let lift = 0.3, was = 0, c = 0, pace = 1, rest = 0;
    return { at, all, get c() { return c; }, /** Three heaves, a hold, and it runs back, and a breather, never the same twice. The red rag on the line climbs the roof as the sack goes up behind it. */
      step(t, dt, on) {
        if (rest > 0) { if ((rest -= dt) <= 0) c = 0; } else if ((c += dt * pace) > 9.4) { rest = 0.5 + Math.random() * 7; pace = 0.86 + Math.random() * 0.3; }
        const want = !on ? 0.3 : c < 3.6 ? Math.floor(c / 1.2 + 0.72) / 3 : c < 6 ? 1 : 0; lift += (want - lift) * Math.min(1, dt * (want < lift ? 1.6 : 5));
        const y = h.foot.y + 0.75 + lift * 3.1, sway = sin(t * 1.7) * 0.05 + (lift - was) * 2; was = lift;
        sack.position.set(x + sway, y, wheel); sack.rotation.set(0, t * 0.12, sway); drop.position.set(x + sway * 0.5, (h.hold.y + y + 0.4) / 2, wheel); drop.scale.y = h.hold.y - y - 0.4;
        rag.position.lerpVectors(at[1], at[2], clamp(0.12 + lift * 0.8)); rag.position.x += 0.26; rag.position.y += 0.1; rag.rotation.set(-0.62, sin(t * 3) * 0.3, 0.2 + sin(t * 5) * 0.12);
        return on && c < 3.6 ? (c % 1.2) / 1.2 : on && c < 6 ? 1 : 0; // how far through a heave
      }, slope };
  })();

  // ---------------------------------------------------------------- what she's carrying, on the air: a wisp of it goes over to whichever hungry nose is nearest
  const wisp = (() => {
    const N = 7, mat = new THREE.MeshBasicMaterial({ color: 0xfff0cc, transparent: true, opacity: 0.5, depthWrite: false }), m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, N), o = new THREE.Object3D(); m.frustumCulled = false; m.visible = false; layer.add(m); let up = 0;
    return (t, dt, b) => { // from her satchel to its nose, thin at both ends
      up = clamp(up + (b ? dt : -dt) * 1.2); if (!(m.visible = up > 0)) return; if (b) wisp.to = b; b = wisp.to; mat.opacity = 0.5 * up; const x = P.pos.x - sin(P.face) * 0.25, z = P.pos.z - cos(P.face) * 0.25, y = P.pos.y + 0.75, h = b.pos.y + (b.f.top - 0.3) * (b.sits ? 0.75 : 1), L = Math.hypot(b.pos.x - x, b.pos.z - z) || 1, sx = (b.pos.z - z) / L, sz = -(b.pos.x - x) / L;
      for (let i = 0; i < N; i++) { const k = (t * 0.26 + i / N) % 1, w = sin(k * PI), q = sin(k * 7 + t * 1.3) * 0.22 * w, r = 0.05 + 0.1 * w * (0.7 + 0.3 * sin(i * 2.4)); o.position.set(lerp(x, b.pos.x, k * 0.96) + sx * q, lerp(y, h, k) + w * 0.5, lerp(z, b.pos.z, k * 0.96) + sz * q); o.scale.set(r * 1.6, r, r * 1.6).multiplyScalar(w); o.rotation.y = i + t; o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.instanceMatrix.needsUpdate = true;
    };
  })();

  // ---------------------------------------------------------------- what she's looking at: a pointer and a ring
  const pointer = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.28, 4), flat(0xf4ecd2)); pointer.rotation.x = PI; scene.add(pointer);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.78, 28, 1), new THREE.MeshBasicMaterial({ color: 0xffd070, side: THREE.DoubleSide, fog: false, transparent: true, depthWrite: false })); ring.rotation.x = -PI / 2; scene.add(ring);
  const burst = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 24, 1), new THREE.MeshBasicMaterial({ color: 0xf4ecd2, side: THREE.DoubleSide, transparent: true, opacity: 0, depthWrite: false })); burst.rotation.x = -PI / 2; burst.visible = false; scene.add(burst);

  // ---------------------------------------------------------------- the pots they've put down. They stay where they were put, the right way up, with whatever it carried across them; and she'll find them there again
  const left = (() => {
    const geo = (() => { const pos = [], nor = [], col = [], c = new THREE.Color(), part = (g, hex, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)), q = g.toNonIndexed().applyMatrix4(m); q.computeVertexNormals(); pos.push(...q.attributes.position.array); nor.push(...q.attributes.normal.array); c.setHex(hex); for (let i = 0; i < q.attributes.position.count; i++) col.push(c.r, c.g, c.b); };
      part(DRUM, 0x5c5e6a, 0.27, 0.24, 0.27, 0, 0.14, 0); part(DRUM, 0x24242c, 0.28, 0.03, 0.28, 0, 0.27, 0); part(DRUM, 0x121216, 0.235, 0.02, 0.235, 0, 0.281, 0); part(BIT, 0xc89858, 0.06, 0.06, 0.5, 0, 0.2, -0.5, -0.3); for (let k = 0; k < 4; k++) part(BIT, 0xf6f2e6, 0.026, 0.16, 0.02, (k - 1.5) * 0.056, 0.14, 0.255 - abs(k - 1.5) * 0.01); part(BIT, 0xd83a2a, 0.028, 0.24, 0.022, 0, 0.14, 0.27, 0, 0, 1.1); part(BIT, 0x8a7a54, 0.05, 1.15, 0.05, 0.38, 0.17, 0.05, 1.28, 0.35, 0);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g; })();
    const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), 40), o = new THREE.Object3D(); m.count = 0; m.frustumCulled = false; layer.add(m); let was = null, t = 0;
    return { m, step(dt) { // drawn while she's anywhere near one
      if ((t -= dt) > 0) return; t = 0.5; const all = Object.values(flag('pots') || {}), k = all.map((p) => p.join()).join(';'); m.visible = all.some(([x, , z]) => Math.hypot(x - P.pos.x, z - P.pos.z) < 55); if (k === was) return; was = k; m.count = Math.min(40, all.length);
      all.slice(0, 40).forEach(([x, y, z, a], i) => { o.position.set(x, y, z); o.rotation.set(0, a, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true;
    }, now() { t = 0; } };
  })();
  /** It goes down here: before its feet, or where it's said. */
  function pot(id, x, y, z, a) { flag('pots', { ...(flag('pots') || {}), [id]: [x, y, z, a].map((n) => +n.toFixed(2)) }); left.now(); }
  const DOOR = [[-13.9, 13.65, 3.0], [-14.5, 13.45, 3.4], [-14.15, 12.95, 3.2]]; // on the edge of the flags, on the table's side of the path
  /** When she's been away and comes home, the first few who've come in to eat have their pots by the hall's door. (Rue's always said so.) */
  let home_ = true; // (and when she's come back to a world she left)
  function byDoor() {
    home_ = false; if (G.at() !== LIBRARY) return; const had = flag('pots') || {}, on = DOOR.map(([x, z]) => Object.keys(had).find((k) => Math.hypot(had[k][0] - x, had[k][2] - z) < 0.1)); let i = 0;
    for (const b of beasts.values()) { const id = b.m.split('/')[1]; if (b.mode !== 'guest' || b.place !== LIBRARY || on.includes(id)) continue; while (on[i]) i++; if (i > 2) break; on[i] = id; pot(id, DOOR[i][0], 0, DOOR[i][1], DOOR[i][2]); }
  }
  function lay(b) { let a = b.face + (b.fed ? 0.9 : 0), x = b.pos.x + sin(a) * 0.62, z = b.pos.z + cos(a) * 0.62, y = ground(x, b.pos.y, z); if (abs(y - b.pos.y) > 0.4) { x = b.pos.x; z = b.pos.z; y = b.pos.y; } pot(b.m.split('/')[1], x, y, z, b.face); }

  // ---------------------------------------------------------------- senses
  const here_ = [], near = () => here_; // the crews' beasts where she is, gathered once a step
  function list() { const at = G.at(); here_.length = 0; for (const b of beasts.values()) if (b.loyal && b.place === at && b.mode !== 'leave' && !b.late) here_.push(b); }
  const reachable = () => { const h = lib.hooks.find((k) => k.place === G.at()); return !h || P.pos.y < h.high; };
  const up_ = (b) => b.mode === 'chase' || b.mode === 'fight'; // it's after her
  /** Nobeast of its crew has had a blow from her since she last rested. What's here for a page who won't strike is for her, and a fight's a fight. */
  const cut = new Set(), soft = (b) => !cut.has(b.crew) && !crossed.has(b.crew);
  /** Would it go for her: not once Mercy has rung, nor while its captain is fighting her or has just lost to her, nor when she let him off, nor while she's lying where
   *  she was thrown: that's one falling, and they'd not cross the yard to make it two. */
  const minds = (b) => b.loyal && !sore && !b.easy && !b.done && b.mode !== 'hurt' && !(b.nay > time) && !(b.had > time) && !watching && !awed.has(b.crew) && !rung();
  /** She's stood in their captain's yard once, and they've seen what he'll do: they let her through to him. Not if she's struck one of them since. */
  const lets = (b) => b.loyal && !!b.boss_ && !crossed.has(b.crew) && !!X()?.body?.flag?.(`captains/met/${b.boss_}`);
  const hostile = (b) => minds(b) && !lets(b);
  /** What a beast makes of a body standing at p: how far, how far it can see through what lies between, and whether it does. */
  function sight(b, p) {
    her.set(p.x, p.y + 0.7, p.z); eye.set(b.pos.x, b.pos.y + 1.0 * b.f.size, b.pos.z);
    const dx = her.x - eye.x, dz = her.z - eye.z, flat = Math.hypot(dx, dz), d = Math.hypot(flat, her.y - eye.y);
    const range = lerp(SIGHT[0], SIGHT[1], thickness(eye.toArray(), her.toArray(), { clear })) * (b.mo === 'antisocial' ? 0.55 : 1); // the ones by themselves don't look up for much
    const f = b.face + b.look, ahead = flat < 0.01 ? 1 : (sin(f) * dx + cos(f) * dz) / flat;
    const above = Math.atan2(her.y - eye.y, flat) > UP;
    const sees = d < range && (up_(b) || (ahead > CONE && !above) || (flat < 1.5 && abs(her.y - eye.y) < 1.4)) && !blocked(eye, her);
    return { d, flat, range, above, sees };
  }
  /** The first crew she ever comes on has its supper to look at. Nobeast looks up till she's near, and has been told to hold still, and hasn't: she's to have the time to stop. */
  let told = 0; const fresh = () => !flag('met') && (flag('read') || 0) < 3, unminded = (flat, speed) => fresh() && (flat > FIRST || (flat > 2.2 && (told < TOLD || speed < 0.4)));
  /** She's at it with one of Tally's posts (story.js), and that's the post's business: the crews on the hill and by the bridge stay by their own fires, unless she comes in among them. */
  let postT = -99; const posted = (b) => time - postT < 4 && Math.hypot(P.pos.x - b.pos.x, P.pos.z - b.pos.z) > 5 && Math.hypot(P.pos.x - b.centre.x, P.pos.z - b.centre.z) > 7;
  function sense(b, dt, speed, running) {
    const { d, flat, range, above, sees: could } = sight(b, P.pos), deaf = (!up_(b) && unminded(flat, speed)) || posted(b), sees = could && !deaf;
    b.sees = sees; if (could && deaf && !focus && flat < FIRST) told += dt / 3; // (she's this near, and looking the other way: that's told her enough)
    const hears = !deaf && running && P.grounded && flat < HEARD && !above;
    if (sees) b.aware = Math.min(1, b.aware + dt * (0.35 + 2.1 * (1 - d / range)) * (speed > 0.5 ? 1 : 0.6));
    else if (hears) b.aware = Math.min(1, b.aware + dt * 0.8);
    else b.aware = Math.max(0, b.aware - dt * (up_(b) ? 0.16 : 0.28));
    if (sees || hears) b.last.copy(P.pos);
  }
  const rouse = (from) => { if (from.mo === 'antisocial') return; for (const o of near()) if (o !== from && o.mo !== 'antisocial' && hostile(o) && !up_(o) && !posted(o) && o.mode !== 'flinch' && o.pos.distanceTo(from.pos) < 9) { o.aware = Math.max(o.aware, 0.75); o.last.copy(from.last); } };

  // ---------------------------------------------------------------- feet: along the ground, round what's solid, never off their own ground
  function walk(b, tx, tz, v, dt) {
    const want = Math.atan2(tx - b.pos.x, tz - b.pos.z), L = Math.hypot(tx - b.pos.x, tz - b.pos.z);
    if (L < 0.15) { b.speed = 0; return true; }
    for (const off of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9]) {
      const a = want + off * (b.side || 1), s = Math.min(L, v * dt);
      step.set(b.pos.x + sin(a) * s, b.pos.y, b.pos.z + cos(a) * s);
      eye.set(b.pos.x, b.pos.y + 0.6, b.pos.z); probe.set(b.pos.x + sin(a) * 0.8, b.pos.y + 0.6, b.pos.z + cos(a) * 0.8);
      if (blocked(eye, probe)) continue;
      const y = ground(step.x, b.pos.y, step.z);
      step.y = y;
      if (abs(y - b.pos.y) > 0.6 || (b.mode !== 'leave' && b.loyal && regionOf(step) !== b.place)) continue;
      if (off) b.side = Math.sign(off) * (b.side || 1); // keep going round the same way
      b.pos.copy(step); b.face = turn(b.face, a, dt * 9); b.speed = v;
      return false;
    }
    b.speed = 0;
    return false;
  }

  // ---------------------------------------------------------------- the fight. combat.js does it, with the beast itself: the same body, handed over where it stands and handed back
  /** She has stood up to it: a blow of hers, or her lid up. (To a crew she hasn't struck, a lid's only a lid, and they come at her round it as they did: all but a bully she's read. That's what he's for.) */
  let lidT = -99; const stood = (b) => time - stoodT < STOOD || (time - lidT < STOOD && (!b || !soft(b) || (b.mo === 'dominance' && watched(b.m))));
  const busy = () => { const me = combat().me; return me.st === 'attack' || me.st === 'stagger' || me.st === 'drink' || me.spent || combat().press.n > 0; };
  /** What combat needs to know of it. Every blow waits on her having stood up to them; till then there's only the grab. */
  function fighter(b) {
    const h = HOW[b.mo] || HOW.hunger, k = G.one(b.m, 'tough') === YES ? 1.25 : 1, alone = () => !near().some((o) => o !== b && o.mode === 'fight');
    const helm = b.mo === 'dominance' && ['embers', 'redsky'].includes(G.one('fire/burning', 'state')); // the Burning does the upgrading: by then a bully's pot turns a light blow (foes.js, LINEAGE)
    return { ...h, name: by(b), life: Math.round(h.life * k), r: 0.36 + 0.05 * b.face_.size, leash: h.leash || 24, demand: D.crowd, armor: helm ? 'helm' : null, rig: () => b.f.rig,
      moves: [{ ...GRAB, when: () => !stood(b) }, ...h.moves.map((m) => ({ ...m, when: (f, d) => stood(b) && (!m.busy || busy() || abs(diff(P.face, Math.atan2(f.pos.x - P.pos.x, f.pos.z - P.pos.z))) > 1.5) && (!m.copies || time - struckT < 1.7 || alone()) }))] };
  }
  /** It has been after her a good while and got nothing for it. It stands and gets its breath, and it's off home; and it's some time before it looks up at her again, and the
   *  second time it's done with her till she has slept. (A bully she has read, that she's stood up to with her lid till it had no more in it, has been shown what it needed showing.) */
  function blown(b) {
    if (b.foe) disengage(b, 'flinch'); b.mode = 'flinch'; b.t = 0; b.stun = 3.8; b.mood = 'calm'; b.away = undefined; b.after = null; b.aware = b.puff = 0; b.had = time + (b.weary ? 1e6 : AGAIN); b.weary = true;
    b.re = { k: 'puff', t: 0, T: 3.6 }; X()?.sys?.sound?.cue?.('puffed', { size: b.f.size }, b.pos);
    if (stood() && prop(b.m, 'intimidated') && watched(b.m)) { const f = threat(b); if (G.may(f).fired) { b.runs = true; G.fire(f); flag('moved/motive/dominance', 1); } }
  }
  function engage(b) {
    const c = combat(); if (!c || b.foe) return;
    const def = b.def || (b.def = fighter(b)), foe = c.spawn(def, b.pos, { id: b.m, node: b.m, place: b.place, group: b.crew, face: b.face, onDown: () => { b.felled = true; } });
    layer.add(b.g); // combat hangs what it's given in the scene: this one stays with its crew
    foe.home.copy(b.home); foe.homeFace = b.homeFace; if (b.life) foe.life = Math.min(b.life, foe.maxLife);
    foe.on = true; foe.target = P; foe.go('approach'); foe.cd = (b.mo === 'dominance' ? 0.1 : 0.3 + (b.phase % 0.9)) + (stood(b) || flag('thrown') ? 0 : 2); /* till she's been thrown out once, they come round her and have a look first */ foe.vel.set(sin(b.face) * b.speed, 0, cos(b.face) * b.speed); // it comes on without a check in its stride
    b.foe = foe; b.mode = 'fight'; b.t = 0; b.felled = false; b.f.mark.visible = false; if (b.f.rig.shadow) b.f.rig.shadow.visible = false;
  }
  function disengage(b, mode) {
    const foe = b.foe; if (!foe) return; b.foe = null; b.face = foe.face; b.life = foe.alive ? foe.life : 0; b.speed = 0;
    foe.remove(); b.f.rig.glow(0, 0); b.g.visible = true; if (b.f.rig.shadow) b.f.rig.shadow.visible = true; if (foe.armor === null && b.def.armor) b.f.rig.show('helm', b.loyal);
    b.mode = mode; b.t = 0;
    if (b.camp && mode === 'hurt') { const x = b.pos.x - b.camp.x, z = b.pos.z - b.camp.z, L = Math.hypot(x, z) || 1; if (L < 1.3) { b.pos.x += (x / L) * (1.3 - L); b.pos.z += (z / L) * (1.3 - L); } } // not in the fire
  }
  function fight(b, d) {
    const foe = b.foe, up = Math.abs(P.pos.y - b.pos.y) > 2;
    if (b.felled) { if (foe.t > 1.5) { disengage(b, 'hurt'); beaten(b); } return; }
    if (b.quit) { b.quit = false; disengage(b, 'hurt'); sat = true; beaten(b); return; }
    if (!hostile(b)) { disengage(b, 'back'); b.aware = 0; return; }
    if (P.mode === 'walk' && !up && d < 2.9 && !stood(b) && !b.nays && !(foe.mv?.st === 'a') && !takes_(b.m) && held().length && says(b, 'food')) { refused(b, true); return; } // she has something with her, and it isn't having any: it says so, before it lays a paw on her (she held out stew to the big hedgehog, and was up the lane, 12-26)
    if (P.mode === 'walk' && !up && d < 3.2 && !stood(b) && soft(b) && !foe.mv && !(b.nosed > time) && takes_(b.m) && held().length) { b.nosed = time + 14; disengage(b, 'flinch'); b.t = 0; b.stun = 2.8; b.mood = 'angry'; b.away = undefined; b.after = null; b.re = { k: 'look', t: 0, T: 2.7, at: P.pos }; X()?.sys?.sound?.cue?.('rumble', {}, b.pos); return; } // and one that would have some smells it, and stops, and she could hold it out
    if (P.mode !== 'walk' || up) { if (foe.last > 1) disengage(b, 'chase'); return; }
    if (!foe.on || foe.state === 'home' || foe.state === 'idle') { disengage(b, 'back'); b.aware = 0.1; return; }
    if (d > OFF && !foe.mv) { disengage(b, 'chase'); b.aware = 1; b.last.copy(P.pos); return; } // she's off: it's a chase again
    const h = HOW[b.mo] || HOW.hunger; const at_ = stood(b); foe.def.speed = at_ ? h.speed : SPEED[b.motive] || 4.5; foe.def.keep = at_ ? h.keep : 1; b.aware = 1; b.last.copy(P.pos);
  }
  /** One of them is sitting down. The ones that follow a crowd follow that too, the ones out for themselves have seen enough,
   *  and a bully she had read, with its boss out of the way, has been shown what it needed showing. */
  function beaten(b) {
    b.life = 0; b.done = true; const mates = near().filter((o) => o !== b && o.crew === b.crew), left = mates.filter((o) => o.mode !== 'hurt' && !o.done);
    for (const o of left) if (o.mo === 'opportunism' || (o.mo === 'conformity' && left.length <= mates.length / 2)) { o.done = true; if (o.foe) disengage(o, 'back'); else if (o.mode === 'chase') o.mode = 'back'; o.aware = 0; }
    if (prop(b.m, 'intimidated') && watched(b.m)) { const f = threat(b); if (G.may(f).fired) { b.runs = true; G.fire(f); flag('moved/motive/dominance', 1); return; } }
  }
  const mine = (foe) => (foe ? beasts.get(foe.id) : null);
  /** They get up again when she rests. And whoever was on the road home is there. */
  function mend(all) { for (const b of [...beasts.values()]) if (b.mode === 'leave') { if (b.pot) lay(b); gone(b); } if (G.one('mercy/bell', 'calledToSleep') === 'status/yes') return; for (const b of beasts.values()) { if (b.foe) disengage(b, 'idle'); if (!b.loyal || b.mode === 'leave' || (b.mode === 'hurt' && !all)) continue; b.mode = 'idle'; b.aware = 0; b.felled = b.quit = false; b.pos.copy(b.home); b.puff = 0; if (all) { b.life = b.nays = b.had = 0; b.done = b.weary = false; } } if (all) cut.clear(); crossed.clear(); if (all) { awed.clear(); sat = false; } }
  let bound = false;
  function bind() { // the bus is there once the systems are
    const bus = X()?.bus; if (!bus || bound) return; bound = true;
    bus.on('struck', ({ foe }) => { const b = mine(foe); if (b) cut.add(b.crew); }); bus.on('guard', ({ foe }) => { const b = mine(foe); if (b) b.puff = (b.puff || 0) + 1; });
    bus.on('hurt', ({ foe }) => { const b = mine(foe); if (b && !foe.mv?.m.grab) b.puff = Math.max(0, (b.puff || 0) - 2); if (b && foe.mv?.m.grab) grabbed = b; else if (watching && foe) for (const o of near()) react(o, 'hurt'); });
    bus.on('swing', () => { // she has struck at one that was only sitting there: it's a fight, from that blow on
      stoodT = time; if (watching || rung()) return;
      for (const b of near()) { const d = Math.hypot(b.pos.x - P.pos.x, b.pos.z - P.pos.z); if (b.foe || b.mode === 'hurt' || d > 2.6 || abs(b.pos.y - P.pos.y) > 1.4 || abs(diff(P.face, Math.atan2(b.pos.x - P.pos.x, b.pos.z - P.pos.z))) > 1.1) continue; sore = null; b.done = b.easy = false; awed.delete(b.crew); crossed.add(b.crew); b.aware = 1; b.last.copy(P.pos); engage(b); rouse(b); }
    });
    bus.on('windup', ({ foe }) => { const b = mine(foe); if (b && b.mo !== 'conformity') struckT = time; });
    bus.on('hit', ({ foe }) => { const b = mine(foe); if (b) { const q = (HOW[b.mo] || HOW.hunger).quits; if (foe.alive && foe.life < foe.maxLife * q) b.quit = true; } else if (watching && foe.boss) for (const o of near()) react(o, 'hit'); });
    bus.on('died', () => calm()); bus.on('rest', () => { mend(true); again(); }); bus.on('wake', () => { mend(false); again(); });
    bus.on('place', ({ to: at }) => { home_ = at === LIBRARY; }); bus.on('wake', () => { home_ = G.at() === LIBRARY; });
    bus.on('captain', ({ id, on, won }) => captain(id, on, won));
    bus.on('spared', ({ id }) => { for (const b of near()) if (G.one(b.crew, 'bossedBy') === `captain/${id}`) react(b, 'spared'); });
    bus.on('turned', ({ id }) => { for (const b of near()) if (G.one(b.crew, 'bossedBy') === `captain/${id}`) react(b, 'won'); });
  }

  // ---------------------------------------------------------------- their captain's fight: they get out of it, and watch
  function captain(id, on, won) {
    const place = G.at();
    if (on) {
      watching = id; const all = near(), far = all.filter((b) => b.camp); if (far.length) { const s = lib.arenas[place] ? rim(place, far.length, far[0].camp) : []; far.forEach((b, i) => { b.spot = s[i] || null; }); }
      for (const b of all) { if (b.foe) disengage(b, 'watch'); if (b.mode !== 'hurt') { b.mode = 'watch'; b.t = 0; b.aware = 0; } }
    } else {
      watching = null;
      if (won) for (const c of CREWS) if (G.one(c, 'bossedBy') === `captain/${id}`) awed.add(c); // all of his, wherever they stood: some come running to where he fell
      for (const b of near()) { if (b.mode === 'watch') { b.mode = 'back'; b.t = 0; b.aware = 0; } react(b, won ? 'won' : 'lost'); if (won && G.one(b.crew, 'bossedBy') === `captain/${id}`) awed.add(b.crew); }
    }
  }
  const copied = { k: '', t: -9 };
  function react(b, what) {
    if (b.re || b.mode === 'hurt') return; let k = what === 'spared' ? 'lean' : what === 'lost' ? (b.mo === 'dominance' || b.mo === 'plunder' ? 'cheer' : '') : (MOOD[b.mo] || MOOD.kin)[what];
    if (k === 'copy') k = time - copied.t < 1.5 ? copied.k : what === 'hurt' ? 'cheer' : ''; // whatever the last one did
    else if (k) { copied.k = k; copied.t = time; }
    if (k) b.re = { k, t: -(b.phase % 0.45) - (b.mo === 'conformity' ? 0.4 : 0), T: k === 'cower' ? 2.4 : k === 'cheer' ? 1.3 : 0.9 };
  }

  // ---------------------------------------------------------------- what each does
  function live(b, dt, speed, running) {
    b.t += dt; const inPlace = b.place === G.at();
    if (b.mode !== 'flinch' && b.loyal && !asleep && inPlace && b.mode !== 'leave' && hostile(b)) sense(b, dt, speed, running); else { b.sees = false; if (b.mode !== 'fight') b.aware = Math.max(0, b.aware - dt); }
    const dx = P.pos.x - b.pos.x, dz = P.pos.z - b.pos.z, d = Math.hypot(dx, dz), level = abs(P.pos.y - b.pos.y) < 1.3;
    const go = (mode) => { b.mode = mode; b.t = 0; };
    if ((b.mode === 'fight' || (b.mode === 'chase' && b.speed > 0)) && inPlace && soft(b)) { b.puff = (b.puff || 0) + dt; if (b.puff > PUFF + (b.phase % 4) && !b.foe?.mv && !b.felled) { blown(b); return; } } else if (b.puff > 0) b.puff = Math.max(0, b.puff - dt * 0.4);
    if (b.mode === 'fight') { if (inPlace) fight(b, d); else { disengage(b, 'back'); b.aware = 0; } return; }
    b.speed = 0;
    if (b.mode === 'idle' || b.mode === 'back') {
      if (b.nay > time) { if (!b.sits) b.face = turn(b.face, Math.atan2(dx, dz), dt * 6); return; } // it's telling her no
      if (b.aware >= 1 && inPlace && X()?.body?.alive !== false) { go('chase'); if (!flag('met')) flag('met', 1); rouse(b); return; } // (not when she's lying there already)
      if (b.aware > NOTICED && inPlace) { // it turns to look, and if it's surer, comes to see
        b.look = 0; b.face = turn(b.face, Math.atan2(b.last.x - b.pos.x, b.last.z - b.pos.z), dt * 4);
        if (b.aware > 0.62 && b.t > 0.6 && b.mo !== 'antisocial') walk(b, b.last.x, b.last.z, 1.7, dt);
        return;
      }
      const by_ = b.eyes = inPlace && d < 9 && !asleep && lets(b) && minds(b); // she's going by, and they let her. It turns to see her go, unless it's sitting down
      if (by_ && d < 6.5 && b.mode === 'idle' && !b.re && time - shookT > 40) { shookT = time; b.re = { k: 'no', t: -0.3, T: 1.7 }; } // and the first she comes to shakes its head
      if (by_ && !b.hauls && (!b.sits || b.re) && b.pos.distanceTo(b.home) < 0.5 || by_ && b.walk) { b.mode = 'idle'; if (!b.sits) b.face = turn(b.face, Math.atan2(dx, dz), dt * 2.4); return; }
      if (b.walk) { // the one that keeps watch, to and fro
        if (b.wait > 0) { b.wait -= dt; b.look = sin(time * 1.3) * 0.9; if (b.wait <= 0) { b.leg = 1 - b.leg; b.look = 0; } }
        else if (walk(b, b.walk[b.leg][0], b.walk[b.leg][1], 1.5, dt)) b.wait = 2.6;
      } else if (b.pos.distanceTo(b.home) > 0.3) { if (b.t > 14) b.pos.copy(b.home); walk(b, b.home.x, b.home.z, 2.2, dt); } // (shut out by something, it gets there in the end)
      else { // and the first she ever comes on have their backs to her, whichever way she comes, till she's nearly there
        const w = Math.atan2(dx, dz), off = diff(w, b.homeFace), shy = d < 30 && inPlace && unminded(d, speed) && !b.sits && !b.hauls && abs(off) < 1.8;
        b.mode = 'idle'; b.face = turn(b.face, shy ? w + (off < 0 ? -1.8 : 1.8) : b.homeFace, dt * (shy ? 1.2 : 3));
      }
    } else if (b.mode === 'chase') {
      const lost = !b.sees && b.aware < 0.25, far = Math.hypot(b.pos.x - b.centre.x, b.pos.z - b.centre.z) > (b.mo === 'kin' ? 12 : b.mo === 'antisocial' ? 9 : LEASH);
      if (lost || far || !inPlace || P.mode === 'fly' || !hostile(b) || posted(b)) { b.aware = Math.min(b.aware, 0.2); b.mode = 'back'; b.t = 0; return; }
      if (!reachable()) { // under her, looking up: it can't climb, and it won't wait for ever
        if (d > 3.2 + (b.phase % 1.5)) walk(b, b.last.x, b.last.z, SPEED[b.motive] || 4.5, dt); else b.face = turn(b.face, Math.atan2(dx, dz), dt * 6);
        b.aware = Math.max(0, b.aware - dt * 0.3);
        return;
      }
      if (b.mo === 'opportunism' && d < 5 && b.t < 5 && !near().some((o) => o !== b && o.mode === 'fight')) { b.face = turn(b.face, Math.atan2(dx, dz), dt * 6); return; } // it waits for somebeast else to go first
      if (d < CLOSE && level && b.sees && P.mode === 'walk') { b.speed = SPEED[b.motive] || 4.5; engage(b); if (b.foe) return; }
      const T = b.sees ? P.pos : b.last;
      walk(b, T.x, T.z, SPEED[b.motive] || 4.5, dt);
    } else if (b.mode === 'flinch') {
      if (b.owes) { if (time > b.owes || voice(b, 'food')) b.owes = 0; }
      if (b.t < 0.3 && b.away !== undefined) { step.set(b.pos.x + sin(b.away) * dt * 5, b.pos.y, b.pos.z + cos(b.away) * dt * 5); step.y = ground(step.x, b.pos.y, step.z); if (abs(step.y - b.pos.y) < 0.6 && regionOf(step) === b.place) b.pos.copy(step); }
      else if (b.after) { if (b.after.mode === 'leave' || b.after.mode === 'bolt' || b.after.fed) b.face = turn(b.face, Math.atan2(b.after.pos.x - b.pos.x, b.after.pos.z - b.pos.z), dt * 5); else b.after = null; } else if (b.nay > time) b.face = turn(b.face, Math.atan2(dx, dz), dt * 8);
      if (b.t > b.stun) { b.away = undefined; b.after = null; if (b.mood === 'calm' || !hostile(b)) { b.mode = 'back'; b.aware = 0; } else { go('chase'); b.aware = 1; b.last.copy(P.pos); } }
    } else if (b.mode === 'watch') {
      if (!watching) { go('back'); return; }
      const s = b.spot, A = lib.arenas[b.place]?.center, f = X()?.sys?.captains?.foe?.(watching);
      if (s && b.t < 14 && Math.hypot(s.x - b.pos.x, s.z - b.pos.z) > 0.3) { // round the edge of it, not across
        const a0 = A ? Math.atan2(b.pos.x - A.x, b.pos.z - A.z) : 0, a1 = A ? Math.atan2(s.x - A.x, s.z - A.z) : 0, w = diff(a0, a1), R = A ? Math.max(Math.hypot(b.pos.x - A.x, b.pos.z - A.z), Math.hypot(s.x - A.x, s.z - A.z)) : 0;
        if (A && abs(w) > 0.8) walk(b, A.x + sin(a0 + Math.sign(w) * 0.6) * R, A.z + cos(a0 + Math.sign(w) * 0.6) * R, 3.6, dt); else walk(b, s.x, s.z, 3.4, dt); return;
      }
      const t = b.mo === 'antisocial' ? null : f?.pos || A; if (t) b.face = turn(b.face, Math.atan2(t.x - b.pos.x, t.z - b.pos.z), dt * 5);
    } else if (b.mode === 'bolt') bolting(b, dt, d, dx, dz);
    else if (b.mode === 'leave') leaving(b, dt, d, dx, dz);
  }
  // ---------------------------------------------------------------- one that's going home
  const GATE = (k) => { const g = lib.gates?.[k]?.p; return g ? [g.x, g.z] : [0, 0]; }; // the Library's: east, west and south
  // The way home from each place, as she can stand and see them take it: out of the camp, and along the road to a gate, where its own feet will take it that far;
  // or to the water's edge, or the brow. (What they do about the water when nobeast's looking is their own business.)
  const ROAD = [[72, 0], [60, -1.2], [51.4, -1.2], GATE(0)], WAY = {
    'place/mill': [[cellX(7.65) - 1, cellZ(6) + 1.8], [cellX(7.65), cellZ(6) - 1.5], GATE(2)], 'place/ashbridge': ROAD,
    'place/hill': [[78.6, -35.5], [78.6, -32.5], [78, -20], [78, -11.6], [78, -8.2]], 'place/culvert': [[71, 52.6], [68.6, 52.6], [51.8, 34.6], [51.6, 30.4], [49.5, 25], [49.5, 21.8], [45.6, 20.8]],
    'place/burning': [[170.8, 21.4], [171.8, 2.4]], 'place/heron': [[13, 67], [16.4, 64.6]], 'place/pollard': [[127.6, 52.2]], 'place/barnloft': [[102, -21.6], [102, -14]],
  }, OUTFALL = [[84, 52.2], [88.4, 54.6], [92.4, 56], [104.6, 56.8], [106.4, 60]]; // (and while the grate's shut, out by the water to the Carr)
  /** In at the gate, and to its place at the table: by the door, for those that sit indoors. The hall's open on one side only, the north. (Till 12-26 it went straight
   *  for the table from the gate, and stood on the far side of the wall from it with its soup.) */
  function yard(b, [x, z]) {
    const H = lib.hall, q = X()?.sys?.companions?.seatOf?.(b.m), hx = (H.x0 + H.x1) / 2, y0 = H.z0 - 2, south = x < 20, up = [-1.6, 18.5], out = south ? [[-1.6, 23.6]] : z > 10 ? [[36.8, 20.5], [32, 15.8], [17, 16], [4, y0 + 0.4]] : [[42, 0], [31.4, 4.8], [22.6, 4.4], [15, 10.6], [4, y0]];
    if (q && q.x > H.x1) return [...out, ...(south ? [] : [[H.x1 + 2.5, y0 + 1]]), [H.x1 + 2.3, q.z], [q.x, q.z]]; // out under its east wall
    if (q && q.z > H.z1) return [...out, ...(south ? [] : [up, [-1.6, 23.6]]), [H.x1 + 2, H.z1 + 1.4], [q.x, H.z1 + 1.9], [q.x, q.z]]; // or round the back of it
    const front = [...out, ...(south ? [up] : []), [H.x1 + 0.6, y0], [hx + 1, y0]];
    if (q && q.x < H.x0) return [...front, [H.x0 - 0.4, y0 + 0.2], [H.x0 - 2.2, H.z0], [Math.min(q.x, H.x0 - 1.7), q.z], [q.x, q.z]];
    return [...front, ...(q?.what === 'bench' && q.x < lib.table.x ? [] : [[hx, H.z0 + 1.4]]), ...(q ? [q.what !== 'bench' ? [q.x > hx ? hx + 1.9 : hx - 1.7, H.z1 - 2.7] : q.x < lib.table.x ? [q.x, H.z0 + 0.4] : [lib.table.x + 2.3, q.z], [q.x, q.z]] : [])]; // (the bench behind the table's got to round the end of it)
  }
  function road(b) { // the points of it, from where it stands
    const E = !b.camp && lib.arenas[b.place]?.entry, a = lib.anchors[b.place], home = lib.anchors[b.to] || a, out = [];
    if (b.to === b.place) return [[home.x, home.z]];
    const W = b.place === 'place/culvert' && G.one('way/holloway/culvert', 'passable') !== YES ? OUTFALL : WAY[b.place];
    if (E && W !== OUTFALL) out.push([E.x, E.z]); // out by the way in, if it was in somewhere
    if (W) out.push(...W); else out.push([a.x, a.z], [home.x, home.z]);
    b.yard = b.to !== LIBRARY; return out;
  }
  /** What it has to say comes first, to her face, and nobeast's in a hurry; then the pot comes off and goes down where it's standing; and then it's the road
   *  home, for as long as she cares to watch. One that's been frightened off just runs. */
  function leaving(b, dt, d, dx, dz) {
    const to_ = Math.atan2(dx, dz), f = b.fed, comp = X()?.sys?.companions, rest = b.follows && b.t < 4.6, waits = b.follows && !b.pot && b.t < 75 && d < 15 && G.at() === b.place;
    if (b.follows && comp?.where?.(b.m)) { if (b.pot) lay(b); return gone(b); } // companions.js has it from here, on the spot
    if (f && !f.done) {
      b.face = turn(b.face, to_, dt * 8);
      if (d > 1.7 && b.t < 1.4) walk(b, P.pos.x, P.pos.z, 3, dt); // it comes and takes it
      if (!f.got && (d < 1.9 || b.t > 0.5)) { f.got = true; f.dish = inPaw(b, f.food); }
      if (!f.up && b.t > 0.45) { const w = talking(), o = w && w !== b.m ? beasts.get(w) : null; if (!(o?.fed && !o.fed.done)) { f.up = !says(b, 'food') || voice(b, 'food', true); if (f.up) f.t = 0; } if (b.t > 12) f.done = true; } // if there's a name up, or a captain's talking, it waits for that. And they don't talk over each other
      else if (f.up && (f.t += dt) > f.stay) f.done = true;
      if (f.dish && f.up) eaten(f); // there and then, before her
      if (f.done && f.dish) { f.dish.removeFromParent(); f.dish = null; }
      return;
    }
    if (rest) { if (d > 1.9) walk(b, P.pos.x, P.pos.z, 3.6, dt); else b.face = turn(b.face, to_, dt * 6); return; }
    if (b.pot) { // off with it
      if (b.runs) { b.pot = false; b.f.helm.visible = false; lay(b); }
      else { b.stoop += dt / 1.1; if (b.stoop > 0.45 && b.f.helm.visible) { b.f.helm.visible = false; lay(b); } if (b.stoop >= 1) { b.pot = false; b.stoop = 0; } return; }
    }
    if (waits) { if (d > 4.5) walk(b, P.pos.x, P.pos.z, 3, dt); else b.face = turn(b.face, to_, dt * 6); return; } // it has said it's with her: it waits to hear if she'll have it (companions.js, offers)
    if (b.loyal && b.t < 0.7) return;
    const W = b.road; if (!b.yard && b.leg >= W.length - 1) { b.yard = true; const at = W.at(-1); if (Math.abs(at[0]) < 49 && Math.abs(at[1]) < 28) W.push(...yard(b, at)); }
    const q = W[Math.min(b.leg, W.length - 1)], v = b.runs ? 5.6 : f ? 2.5 : 3.1, end = b.leg >= W.length;
    if (!end) {
      const x = b.pos.x, z = b.pos.z; if (walk(b, q[0], q[1], v, dt) || Math.hypot(q[0] - b.pos.x, q[1] - b.pos.z) < 0.9) b.leg++;
      b.stuck = Math.hypot(b.pos.x - x, b.pos.z - z) < v * dt * 0.3 ? b.stuck + dt : Math.max(0, b.stuck - dt); if (b.stuck > 2) { b.stuck = 0; b.leg++; }
    } else b.face = turn(b.face, to_, dt * 2); // as far as it goes from here with her looking on: it waits till she isn't
    b.seenT = (b.seenT || 0) - dt; if (b.seenT <= 0) { b.seenT = 0.25; eye.set(b.pos.x, b.pos.y + 1, b.pos.z).sub(C.pos); const L = eye.length() || 1, on = (-sin(C.yaw) * eye.x - cos(C.yaw) * eye.z) / L; b.shown = L < 60 && on > 0.35 && !blocked(her.copy(C.pos), eye.set(b.pos.x, b.pos.y + 1.1, b.pos.z)); }
    b.unseen = b.shown ? 0 : b.unseen + dt;
    if ((end && b.to === LIBRARY && G.at() === LIBRARY) || d > 60 || (b.unseen > (end ? 0.3 : 1.2) && (d > 20 || b.unseen > 7 || end))) gone(b);
  }
  function gone(b) { layer.remove(b.g); b.f.rig.mesh.material.dispose(); beasts.delete(b.m); sync(); }
  // Robbed, and it's to be seen: in it comes, and it's in its paws, and it's off with it, as far as it'll go; round it turns, and it's gone into the sack. (Till
  // 12-26 it said "I'll look after that," and the stew was gone: "I never knew whether I'd given it, lost it or been robbed.")
  function snatch(t, food) { if (t.foe) disengage(t, 'bolt'); t.mode = 'bolt'; t.t = 0; t.aware = 0; t.away = undefined; t.after = null; t.re = null; t.loot = { food, dish: null, leg: 'in', t: 0 }; }
  /** Which way it goes: where she's looking, as near as there's room and nothing between, so that she sees it go. */
  function open(b) {
    const f = Math.atan2(-sin(C.yaw), -cos(C.yaw)); let best = f, bs = 1e9;
    for (let k = -6; k <= 6; k++) { const a = f + k * 0.26; let s = abs(k) * 0.3; for (const r of [3, 6]) { const x = b.pos.x + sin(a) * r, z = b.pos.z + cos(a) * r, y = floorBelow(x, b.pos.y + 1.4, z, 4)?.point.y; if (y === undefined || abs(y - b.pos.y) > r * 0.4) { s += 5; break; } if (blocked(her.set(P.pos.x, P.pos.y + 1.1, P.pos.z), eye.set(x, y + 0.9, z))) s += 2; } if (s < bs) { bs = s; best = a; } }
    return best;
  }
  function bolting(b, dt, d, dx, dz) {
    const q = b.loot; q.t += dt; b.aware = 0;
    if (q.leg === 'in') { if (d > 1.15 && q.t < 0.9) { walk(b, P.pos.x, P.pos.z, 10, dt); return; } q.dish = inPaw(b, q.food); q.dish?.scale.setScalar(1.35); voice(b, 'food'); X()?.sys?.sound?.cue?.('foeswing', {}, b.pos); q.leg = 'off'; q.t = 0; q.from = P.pos.clone(); q.way = open(b); return; }
    if (q.leg === 'off') { // whichever way there's room, and the way it's been going first
      if (q.t < 2.1 && Math.hypot(b.pos.x - q.from.x, b.pos.z - q.from.z) < 9.5) { const x = b.pos.x, z = b.pos.z; walk(b, b.pos.x + sin(q.way) * 3, b.pos.z + cos(q.way) * 3, 5.8, dt); if (Math.hypot(b.pos.x - x, b.pos.z - z) < dt * 2) q.way += (b.side || 1) * dt * 7; return; }
      q.leg = 'look'; q.t = 0; return;
    }
    b.face = turn(b.face, Math.atan2(dx, dz), dt * 7); if (q.t < 1.5) return;
    if (q.dish && q.t > 1.9) { q.dish.removeFromParent(); q.dish = null; } // into the sack
    if (q.t > 2.5) { b.loot = null; b.mode = 'back'; b.t = 0; }
  }
  /** What she gave it, in its paws; and it goes, a quarter at a time. */
  function inPaw(b, food) { const d = dishes.find((q) => q.id === food); if (!d) return null; const g = d.g.clone(), to = b.f.rig.j.handR; g.visible = true; if (to) g.position.set(0, -0.05, 0.1); else { const x = b.pos.x + sin(b.face) * 0.62, z = b.pos.z + cos(b.face) * 0.62; g.position.set(x, ground(x, b.pos.y, z), z); } g.scale.setScalar(0.85); (to || scene).add(g); return g; } // (one with no paws has it on the ground before it)
  function eaten(f) { const n = Math.floor(clamp(f.t / f.stay) * 4); if (n === (f.n || 0)) return; f.n = n; f.dish.scale.setScalar(0.85 * (1 - n * 0.16)); eye.setFromMatrixPosition(f.dish.matrixWorld); combat()?.fx?.burst?.(eye, 3, 0xd8a050, { up: 1, speed: 0.7, size: 0.03, g: 7, life: 0.5 }); }
  /** Anybeast else that has taken food from her (gentle.js: a wild one). It has the picture one of the crews has, its face and hers and the dish, for `stay` seconds or till she does something else;
   *  its pose is its own maker's. pos is where it is, and may move; face, the way it's turned; dish, the food's name. Gives back whether it could. */
  function portrait({ pos, tall, face = 0, rig, dish: food, stay = 4 }) {
    if (!rig || giving() || P.mode !== 'walk' || pos.distanceTo(P.pos) > 4.5) return false;
    const b = sitter = { pos, face, mode: 'leave', f: { rig, top: tall || rig.height }, fed: { food, stay, up: true, got: true, t: 0, dish: null } }; b.fed.dish = inPaw(b, food); return true;
  }
  function sits(dt) { const f = sitter.fed; f.t += dt; if (f.dish) eaten(f); if (f.t < f.stay && P.mode === 'walk' && X()?.body?.alive !== false && sitter.f.rig.root.parent && sitter.pos.distanceTo(P.pos) < 5.5) return; f.done = true; f.dish?.removeFromParent(); sitter = null; }
  /** Caught. The thief takes what she carries and is satisfied; anybeast else throws her out, once, and after that shoves her off and lets her be a while. */
  function caught(b) {
    if (outT < 0 && flag('thrown')) outT = 0; // the once was in an earlier sitting
    const food = held()[0], aim = b.face, out = time - outT > OUT; if (b.foe) disengage(b, 'back');
    if (food && prop(b.m, 'robs') && G.one(b.m, 'sated') !== YES && G.fire(robbery(b.m, food)).fired) { snatch(b, food); tell(words(WORDS.robs, { who: by(b), dish: dish(food) })); return; }
    const me = combat()?.me; if (out) P.vel.set(sin(aim) * 6, 6.5, cos(aim) * 6); else if (me) { me.kx = sin(aim) * 9; me.kz = cos(aim) * 9; } calm();
    b.mode = 'flinch'; b.t = 0; b.stun = 1.1; b.away = undefined; b.mood = 'calm'; b.re = { k: 'throw', t: 0, T: 0.7 }; soreT = time;
    if (!out) { sore = P.pos.clone(); return; }
    b.stun = 3.2; threw = { b, t: 0 }; // and it stands there, looking after her
    outT = time; flag('thrown', 1); sore = new THREE.Vector3(0, -99, 0); onCaught(b);
  }
  const calm = () => { for (const b of beasts.values()) if (b.loyal && b.mode !== 'leave' && b.mode !== 'hurt' && b !== threw?.b) { if (b.foe) disengage(b, b.felled ? 'hurt' : 'back'); if (b.mode === 'hurt') { b.done = true; continue; } b.aware = 0; b.mode = 'back'; b.t = 0; } };

  // ---------------------------------------------------------------- the firings, as the planner makes them
  const base = (m) => ({ who: PAGE, member: m, crew: G.one(m, 'memberOf'), place: G.at() });
  const robbery = (m, food) => ({ machine: 'custom/allegiance', transition: 'rob', params: { ...base(m), motive: motiveOf(m), food } });
  const threat = (b) => ({ machine: 'custom/allegiance', transition: 'intimidate', params: { ...base(b.m), motive: b.motive, boss: G.one(b.crew, 'bossedBy'), seen: seenOf(b.m), people: b.kin, home: homeOf(b.kin) } });
  const dish = (f) => (G.one(f, 'name') || f).replace(/ from (Tamsin's pot|the Library's larder)$/, '');
  /** What she sees it do. It doesn't stay up for ever, and nobeast says what it means. */
  const reading = (b) => (time - looked.t < 6 ? `${b.face_.tell ? `${by(b)} ${b.face_.tell}` : `It ${G.one(b.m, 'tell')}`}.` : '');
  function watch(b) {
    if (!G.fire({ machine: 'custom/allegiance', transition: 'watch', params: { ...base(b.m), seen: seenOf(b.m) } }).fired) return;
    learned.add(b.motive); flag('read', (flag('read') || 0) + 1);
    looked = { m: b.m, t: time }; note = ''; noteT = 0;
  }
  /** Whoever she has fed is at Tamsin's table by now, and the table's where dishes come from: what each of them ate, it has made again. (The world's to allow: custom/allegiance cook.) */
  function again() {
    for (const f of FOODS) { const m = G.one(f, 'eatenBy'); if (m && G.one(m, 'at') === LIBRARY) G.fire({ machine: 'custom/allegiance', transition: 'cook', params: { member: m, food: f } }); }
  }
  /** She has come down from a height of `h`. Among a crew, that's a threat. */
  function landed(h) {
    const close = near().filter((b) => b.mode !== 'hurt' && b.mode !== 'watch' && Math.hypot(b.pos.x - P.pos.x, b.pos.z - P.pos.z) < SHOCK && abs(b.pos.y - P.pos.y) < 2);
    if (h < DROP || !close.length || !minds(close[0])) return;
    shake = 0.35; burst.visible = true; burst.position.copy(P.pos).setY(P.pos.y + 0.08); burst.userData.t = 0;
    for (const b of close) { if (b.foe) disengage(b, 'flinch'); b.mode = 'flinch'; b.t = 0; b.stun = 1.7 + (b.phase % 0.6); b.mood = 'angry'; b.away = Math.atan2(b.pos.x - P.pos.x, b.pos.z - P.pos.z); b.aware = 0.9; }
    const bully = close.find((b) => prop(b.m, 'intimidated') && watched(b.m)); // (one she hasn't read flinches with the rest)
    if (bully) {
      const f = threat(bully); bully.runs = true;
      if (G.fire(f).fired) {
        flag('moved/motive/dominance', 1); // (it says what it says as it goes: sync)
        for (const b of close) if (b !== bully) b.stun += 1.6; // and the rest watch the biggest of them run
      } else { bully.runs = false; tell(`It won't break with ${name(f.params.boss)} there to see.`); }
    }
  }
  /** An offer the world would allow: food in her satchel, and a beast near enough to take it. One she hasn't read she reads
   *  as she holds it out: they're face to face. Whoever's before her at arm's length can be offered it, whatever it's about
   *  and whether it wants it or not: one that doesn't says so, and the world hears nothing. (Till 12-26 that was only one she
   *  had read, that wasn't up: she stood nose to nose with the big hedgehog with a pasty, and there was nothing to press.)
   *  A hungry one comes for it from further, and from any side. It's for the one she's turned to; and that one looks at it. */
  const ARM = 3, asks = { b: null, t: -9 };
  function offer() {
    const food = held()[0]; if (!food || P.mode !== 'walk' || (watching && watching !== 'ratking') || rung() || giving()) return null;
    let b = null, bs = 1e9, L = 0; const text = `Hold out ${dish(food)}`;
    for (const o of near()) {
      const d = o.pos.distanceTo(P.pos), a = abs(diff(P.face, Math.atan2(o.pos.x - P.pos.x, o.pos.z - P.pos.z))), takes = takes_(o.m); if (abs(o.pos.y - P.pos.y) >= 1.6 || (watching && !apart(o))) continue;
      const runs = up_(o) && soft(o) ? 3 : 0; // (one that's after her can see it from further off: it's looking at nothing else)
      if (takes ? d > (watched(o.m) ? 5 : 3.4) + runs : d > ARM + runs || (a > 1.3 && d > 0.7) || o.nay > time || (o.nays && up_(o) && !soft(o)) || !says(o, 'food')) continue; // (one that's after her has said no once: that's its answer, if she's struck one of them. If she hasn't, it'll stop and look again)
      const s = d + a * 0.9 + (takes ? 0 : 0.8) - (o === asks.b && time - asks.t < 0.5 ? 0.3 : 0); if (s < bs) { b = o; bs = s; L = d; }
    }
    if (!b) return null; asks.b = b; asks.t = time;
    const rank = L < ARM && abs(diff(P.face, Math.atan2(b.pos.x - P.pos.x, b.pos.z - P.pos.z))) < 1 ? 1.35 : 0.8, takes = takes_(b.m); // (at arm's length it comes before a fire, or a thing to look at beside him)
    const thief = near().find((o) => prop(o.m, 'robs') && G.one(o.m, 'sated') !== YES && o.mode !== 'hurt' && o.mode !== 'bolt' && (o === b || (o.pos.distanceTo(P.pos) < SNATCH && abs(o.pos.y - P.pos.y) < 2 && !blocked(her.set(P.pos.x, P.pos.y + 0.8, P.pos.z), eye.set(o.pos.x, o.pos.y + 0.8, o.pos.z))))); // (near enough to be there first, and to be seen to be)
    if (!takes && b !== thief) return { text, rank, go: () => refused(b), to: b };
    const f = thief ? robbery(thief.m, food) : { machine: 'custom/allegiance', transition: also(b.m) ? 'lureAlso' : 'lure', params: { ...base(b.m), motive: also(b.m) || b.motive, food, seen: seenOf(b.m) } }, p = { text, rank, go: 'offer', f, food, to: b, thief };
    if (takes && !watched(b.m)) return { ...p, f: null, go: () => { watch(b); looked.t = -99; if (G.fire(f).fired) offered(p); } };
    return G.may(f).fired ? p : null;
  }
  /** It isn't having any. If it was after her it stops where it is and looks at what's in her paws; it says so, and shakes its head; and it's a moment before it minds her again. */
  function refused(b, unasked = false) {
    if (!unasked) X()?.sys?.combat?.act?.('offer', 1); b.nays = (b.nays || 0) + 1; b.nay = time + (stood(b) ? 2.4 : up_(b) && b.nays > 1 ? 3 : 7);
    if (up_(b) && soft(b) && b.nays > 4) b.had = Math.max(b.had || 0, time + AGAIN); // (held out to it five times: it goes home to get away from it)
    if (up_(b)) { if (b.foe) disengage(b, 'flinch'); b.mode = 'flinch'; b.t = 0; b.stun = 2.5; b.mood = 'angry'; b.away = undefined; b.after = null; }
    b.aware = Math.min(b.aware, 0.2); b.face = Math.atan2(P.pos.x - b.pos.x, P.pos.z - b.pos.z); b.re = { k: 'no', t: -0.45, T: 1.5 }; b.owes = b.nays < 3 && G.one(b.m, 'sated') !== YES && !voice(b, 'food') ? time + 3 : 0; // (somebeast else is talking: it waits for that)
  }
  function offered(p) {
    X()?.sys?.combat?.act?.('offer', 0.9);
    if (p.thief) {
      const t = p.thief; if (p.to.foe) disengage(p.to, 'flinch');
      if (t !== p.to) { p.to.mode = 'flinch'; p.to.t = 0; p.to.stun = 4; p.to.mood = 'angry'; p.to.away = undefined; p.to.after = t; } // it looks after it
      snatch(t, p.food); tell(words(t !== p.to ? WORDS.robbed : WORDS.robs, { who: by(t), dish: dish(p.food) }), 4);
    } else {
      const n = (says(p.to, 'food') || '').split(/\s+/).length, stay = watching ? 1.2 : 1.6 + n * 0.36; p.to.runs = false; p.to.told = true; p.to.fed = { food: p.food, stay, up: false }; flag(`moved/${p.to.motive}`, 1); // (what it says, it says as it takes it: leaving)
      for (const b of near()) if (b !== p.to && b.mode !== 'hurt') { if (b.foe) disengage(b, 'flinch'); b.mode = 'flinch'; b.t = 0; b.stun = stay + 4.2 + (b.phase % 0.9); b.mood = 'angry'; b.away = undefined; b.after = p.to; } // they stand and look after it
    }
  }
  /** A dish on Tamsin's table, if she's by it, or Tamsin, if she's nearer. What she's turned to is what she gets, and a dish that's before her comes before a chat. */
  function larder() {
    if (G.at() !== 'place/library') return null;
    let best = null, bd = 2.1;
    for (const d of dishes) { if (!d.g.visible) continue; const L = Math.hypot(d.g.position.x - P.pos.x, d.g.position.z - P.pos.z); if (L < bd) { bd = L; best = d; } }
    const off = (g) => abs(diff(P.face, Math.atan2(g.position.x - P.pos.x, g.position.z - P.pos.z))), squarely = (d) => Math.hypot(d.g.position.x - P.pos.x, d.g.position.z - P.pos.z) + off(d.g) * 1.6;
    for (const d of dishes) if (d.g.visible && best && Math.hypot(d.g.position.x - P.pos.x, d.g.position.z - P.pos.z) < 2.1 && squarely(d) < squarely(best)) best = d; // (of two in reach, the one she's turned to)
    const td = Math.hypot(tamsin.g.position.x - P.pos.x, tamsin.g.position.z - P.pos.z), a = best ? off(best.g) : 9; if (best) bd = Math.hypot(best.g.position.x - P.pos.x, best.g.position.z - P.pos.z);
    if (td < 2 && td < bd && !(a < 0.7 && a < off(tamsin.g))) return { text: 'Talk to Tamsin', go: 'talk' };
    if (!best || (X()?.sys?.companions?.faced?.() ?? 9) < a - 0.1) return null; // she's turned to somebeast at the table, and not to what's on it
    const f = { machine: 'custom/taking', transition: 'take', params: { who: PAGE, place: 'place/library', thing: best.id } };
    return G.may(f).fired ? { text: `Take ${dish(best.id)}`, go: 'take', f, d: bd, at: best.g.position.clone().setY(P.pos.y + 0.8) } : null;
  }

  // ---------------------------------------------------------------- how each stands. The rig (foes.js) has the poses; what makes one beast itself is laid over them
  const V = { speed: 0, run: 0, act: null, look: undefined, up: 0, lean: 0, alt: 0, armed: true, jolt: 0 }, A = { a: null, st: undefined, k: 0, back: false, side: 0 };
  const as = (a, st, k = 0) => { A.a = a; A.st = st; A.k = clamp(k); V.act = A; };
  const to = (o, ax, v, k) => { if (o) o.rotation[ax] += (v - o.rotation[ax]) * k; };
  const arms = (j, k, lx, lz, le, rx = lx, rz = -lz, re = le) => { to(j.armL, 'x', lx, k); to(j.armL, 'z', lz, k); to(j.foreL, 'x', le, k); to(j.armR, 'x', rx, k); to(j.armR, 'z', rz, k); to(j.foreR, 'x', re, k); };
  const bend = (j, k, chest, head = 0) => { j.chest.rotation.x += chest * k; j.head.rotation.x += head * k; };
  const hug = (j, k) => arms(j, k, -0.75, -0.5, -1.7), folded = (j, k) => arms(j, k, -1.0, -0.62, -1.75);
  const nb = (b) => { if (!b.nb || !beasts.has(b.nb.m) || b.nb.mode === 'leave') { b.nb = null; let bd = 5; for (const o of near()) { const L = o === b ? 9 : o.home.distanceTo(b.home); if (L < bd) { bd = L; b.nb = o; } } } return b.nb; };
  const ang = (b, p) => (p ? clamp(diff(b.face, Math.atan2(p.x - b.pos.x, p.z - b.pos.z)), -1.1, 1.1) : 0);
  let heave = 0; // how hard the one on the hoist's rope is pulling, 0 to 1
  // What each does with itself till it notices her: v sets the pose, j moves the joints after it. t is its own time.
  const DO = {
    belly: { v(b, t) { V.look = sin(t * 0.45) > 0.5 ? clamp(b.toHome, -1.1, 1.1) : sin(t * 0.7) * 0.25; }, j(j, k, t) { hug(j, k); bend(j, k, 0.3 + sin(t * 1.1) * 0.05, 0.12); } }, // both arms round it, and a look toward the water
    chew: { v() { as('sit'); }, j(j, k) { const on = (time % 8) < 5.4; arms(j, k, -0.7, -0.3, -1.5); bend(j, k, 0.1, on ? abs(sin(time * 5)) * 0.16 : 0.02); } },
    eyeing: { v(b, t) { as('sit'); V.look = ang(b, nb(b)?.pos); V.lean = -Math.sign(V.look) * 0.1; }, j(j, k, t) { bend(j, k, 0.18, 0.1); if (j.earL) { j.earL.rotation.x -= 0.25 * k; j.earR.rotation.x -= 0.25 * k; } } },
    shove: { v(b, t) { const s = t % 5.6, o = nb(b); if (s < 0.4) as('X', 'w', s / 0.4); else if (s < 0.58) { as('X', 'a', (s - 0.4) / 0.18); if (o && !o.re && o.mode === 'idle' && G.at() === b.place) o.re = { k: 'jolt', t: 0, T: 0.6 }; } else if (s < 1.2) as('X', 'r', (s - 0.58) / 0.62); V.look = s < 1.3 ? ang(b, o?.pos) : clamp(b.boss + sin(t * 0.8) * 0.15, -1.1, 1.1); if (s > 1.3) V.up = 0.12; }, j(j, k, t) { if (t % 5.6 > 1.6) { arms(j, k, 0.25, 0.5, -1.5, 0.12, -0.12, -0.2); bend(j, k, -0.12); } } }, // a paw on its hip
    bowl: { hold: 'bowl', v() { as('sit'); }, j(j, k, t) { const s = clamp(sin(t * 1.5) * 1.6), up = s * s; arms(j, k, -0.95, -0.55, -1.5, -0.7 - up * 0.75, 0.3, -1.1 - up * 0.95); bend(j, k, 0.22, 0.14 - up * 0.2); } }, // one arm round it, and the other going
    haul: { hold: 'none', v() { V.up = 0.5; V.speed = 0; }, j(j, k, t) { const p = heave, q = p < 1 ? sin(p * PI) : 0.6; arms(j, k, -2.75 + q * 1.35, 0.05, -0.35 - q * 0.9, -2.45 + q * 1.35, 0.05, -0.35 - q * 0.9); j.hips.rotation.x -= 0.22 * q * k; bend(j, k, -0.1 + 0.2 * q); j.hips.position.y -= 0.07 * q * k; } },
    watch: { v(b) { V.look = b.look; }, j(j, k) { to(j.armL, 'x', -0.75, k); to(j.armL, 'z', -0.5, k); to(j.foreL, 'x', -1.7, k); } },
    weigh: { v(b, t) { V.look = sin(t * 0.4) > 0.6 ? 0 : 0.55; }, j(j, k, t) { const w = sin(t * 2.6) * 0.3; arms(j, k, -1.25 + w, 0.15, -0.75, -0.9 - w * 0.6, -0.1, -1.2); bend(j, k, 0.16, 0.18); } }, // up and down, and a look at yours
    ready: { v(b, t) { V.look = sin(t * 0.6) > 0.2 ? 0.9 : -0.3; }, j(j, k, t) { const q = (t % 2.6) < 1.3 ? abs(sin(t * 6)) : 0; j.legR.rotation.x -= 0.25 * q * k; j.shinR.rotation.x += 0.3 * q * k; } }, // a foot going
    size: { v(b, t) { V.look = sin(t * 0.5) * 0.7; V.lean = 0.07; }, j(j, k, t) { folded(j, k); bend(j, k, -0.1, 0.16 * Math.max(0, sin(t * 1.9)) - 0.06); } },
    sway: { v(b, t) { V.lean = sin(t * 0.9) * 0.16; V.look = sin(t * 0.9 - 0.9) * 0.9; }, j() {} },
    step: { v(b) { const o = nb(b), c = (time - (b.phase / 1.7) * 0.42 + 6) % 3.4; V.look = c > 2.2 ? ang(b, o?.pos) : 0; b.c = c; }, j(j, k, t, b) { const c = b.c, q = c < 0.7 ? sin((c / 0.7) * PI) : c < 1.4 ? sin(((c - 0.7) / 0.7) * PI) : 0; to(j.armR, 'x', -0.35 - q * 1.6, k); to(j.foreR, 'x', -0.9, k); if (c < 0.7) { j.legL.rotation.x -= 0.6 * q * k; j.shinL.rotation.x += 0.8 * q * k; } else { j.legR.rotation.x -= 0.6 * q * k; j.shinR.rotation.x += 0.8 * q * k; } } }, // the stick up, and a stamp: one, two, and all three of them
    apart: { v(b, t) { as('sit'); V.look = sin(t * 0.2) * 0.3; }, j(j, k) { arms(j, k, -1.15, -0.35, -0.8); bend(j, k, 0.25, 0.3); } },
    shut: { v() { as('sit'); }, j(j, k) { arms(j, k, -1.15, -0.35, -0.8); bend(j, k, 0.4, 0.45); if (j.earL) { to(j.earL, 'z', -1.15, k); to(j.earR, 'z', 1.15, k); } } },
    line: { v(b, t) { V.look = sin(t * 0.3) * 0.6; }, j(j, k, t) { const q = sin(t * 0.7); arms(j, k, -0.3, 0.2, -0.6, -0.55 + q * 0.12, -0.25 + q * 0.4, -0.25); bend(j, k, 0.42, 0.1); } }, // the point of its stick along the ground
    nose: { v(b) { V.up = 0.34; V.look = P.pos.distanceTo(b.pos) < 12 && G.at() === b.place ? -Math.sign(ang(b, P.pos) || 1) * 1.0 : 0.4; }, j(j, k) { to(j.armL, 'x', -1.0, k); to(j.armL, 'z', -0.62, k); to(j.foreL, 'x', -1.75, k); bend(j, k, -0.12); } }, // the other way, whichever way she is
    over: { v(b, t) { as('sit'); V.look = ang(b, lib.anchors['place/mill']) + sin(t * 0.4) * 0.12; }, j(j, k, t) { arms(j, k, -1.05, -0.4, -0.9); bend(j, k, 0.12, 0.05 + Math.max(0, sin(t * 0.8)) * 0.12); } },
    rafters: { v(b, t) { const q = sin(t * 0.7) > 0.35; V.up = q ? 0.6 : 0.05; V.look = q ? clamp(b.boss, -1.1, 1.1) : 0; }, j(j, k) { arms(j, k, 0.05, 0.05, -0.05); bend(j, k, -0.14); } },
    yawn: { hold: 'glowworm', v(b, t) { const q = clamp(sin(t * 0.8) * 2 - 1); V.up = q * 0.55; V.look = q > 0.2 ? 0 : clamp(b.toHome, -1, 1); }, j(j, k, t) { const q = clamp(sin(t * 0.8) * 2 - 1); to(j.armL, 'x', -0.2 - q * 1.7, k); to(j.armL, 'z', -0.25 * q, k); to(j.foreL, 'x', -0.3 - q * 1.8, k); bend(j, k, 0.2 * (1 - q) - 0.2 * q, 0.22 * (1 - q)); } },
    reeds: { v(b, t) { V.look = clamp(b.toHome + sin(t * 0.5) * 0.12, -1.1, 1.1); V.up = 0.1; }, j(j, k, t) { const q = Math.max(0, sin(t * 0.9)); arms(j, k * 0.8, -0.5, 0.35 + q * 0.6, -1.1); } }, // elbows out
    dig: { v(b, t) { V.look = clamp(b.toHome, -1.1, 1.1); }, j(j, k, t) { const q = (t % 4) < 2.2 ? sin(t * 11) : 0; j.legR.rotation.x += (q * 0.5 - 0.1) * k; j.shinR.rotation.x += 0.35 * k; bend(j, k, 0.12); } },
    stare: { v(b, t, dt) { if (G.at() === b.place) b.face = turn(b.face, Math.atan2(P.pos.x - b.pos.x, P.pos.z - b.pos.z), dt * 2); }, j(j, k) { arms(j, k, 0.1, 0.16, -0.3); bend(j, k, 0.1, -0.14); } }, // and doesn't look away
  };
  /** What's in its paws: a beast can carry two things, one for sitting about with and one for her. */
  const hold = (b, what) => { if (b.holds === what || !b.loyal) return; b.holds = what; for (const h of b.helds) b.f.rig.show(h, h === what); };
  function pose(b, dt) {
    const f = b.f, r = f.rig, t = time + b.phase, D_ = DO[b.face_.do] || DO.apart, here = G.at() === b.place;
    if (b.mode === 'fight') return; // combat has it
    const eyed = b.nay > time || (asks.b === b && time - asks.t < 0.3); // she's holding something out to it, or could be: it looks at that, whatever it was about
    V.speed = b.speed / r.size; V.run = clamp((V.speed - 2) / 2.4); V.act = null; V.look = 0; V.up = V.lean = 0; let own = 0, sad = 0, eat = -1, sniff = 0;
    if (b.mode === 'idle' && b.speed < 0.2 && b.aware <= NOTICED) {
      own = 1; D_.v(b, t, dt);
      if (gaze && b.camp && b.mo === 'hunger' && !b.hauls && !b.walk) { V.look = ang(b, hoist.at[2]); V.up = 0.5; } // the flour, on its way up
      b.sits = A.a === 'sit' && V.act === A;
      if (b.eyes) V.look = ang(b, P.pos);
      if (b === smell) { own = 0; V.look = clamp(diff(b.face + (b.twist || 0), Math.atan2(P.pos.x - b.pos.x, P.pos.z - b.pos.z)), -1.1, 1.1); V.up = 0.3 + (t % 2.4 < 1.1 ? abs(sin(t * 9)) * 0.22 : 0); sniff = 1; } // round comes its nose, and it sniffs, with a paw on its belly
    } else if (b.mode === 'idle' || b.mode === 'back') { if (b.speed < 0.2 && b.aware > NOTICED) V.up = -0.05; }
    else if (b.mode === 'watch' && b.speed < 0.2 && b === smell) { V.look = clamp(diff(b.face + (b.twist || 0), Math.atan2(P.pos.x - b.pos.x, P.pos.z - b.pos.z)), -1.1, 1.1); V.up = 0.3; sniff = 1; }
    else if (b.mode === 'watch' && b.speed < 0.2) { own = b.mo === 'antisocial' ? 1 : 0; if (own) as('sit'); else V.look = sin(t * 0.7) * 0.2; }
    else if (b.mode === 'hurt') { as(b.mo === 'revenge' ? 'kneel' : 'sit'); sad = 1; V.look = (b.mo === 'revenge' && here) || b === smell ? ang(b, P.pos) : sin(t * 0.4) * 0.3; if (b === smell) V.up = 0.3; } // (hurt, and it can smell what she's got)
    else if (b.mode === 'flinch') { if (b.away !== undefined) as('stagger', undefined, b.t / 1.4); else V.look = b.after ? 0 : sin(t * 0.9) * 0.5; }
    else if (b.mode === 'chase' && !reachable()) { as('wave'); V.up = 0.55; } // a fist shaken up at her
    else if (b.mode === 'guest') {
      eat = b.place === LIBRARY ? clamp(sin(t * 1.3) * 1.7) : 0;
      if (here && Math.hypot(P.pos.x - b.pos.x, P.pos.z - b.pos.z) < (X()?.sys?.people?.noticing ? 26 : 5)) { V.look = ang(b, P.pos); eat = 0; } // it stops eating and looks at who's come in
    }
    else if (b.mode === 'leave' && b.pot && b.stoop > 0) V.up = -0.1;
    if (eyed && b.mode !== 'watch' && b.away === undefined) { if (own) { own = 0; if (b.sits) as('sit'); else V.act = null; } V.look = ang(b, P.pos); V.up = 0.06; }
    const e = b.re; // something has just happened
    if (e) {
      e.t += dt; if (e.t > e.T) b.re = null;
      else if (e.t >= 0) { own = 0; const k = e.t / e.T;
        if (e.k === 'cheer') { as('C', 'a', 1); V.look = 0; } else if (e.k === 'cower' || e.k === 'wince') as('cower'); else if (e.k === 'jolt') as('stagger', undefined, k); else if (e.k === 'throw') as('X', k < 0.4 ? 'a' : 'r', k < 0.4 ? k / 0.4 : (k - 0.4) / 0.6);
        else if (e.k === 'no') V.look = clamp(ang(b, P.pos) + sin(e.t * 9) * 0.5, -1.1, 1.1); else if (e.k === 'aside') V.look = clamp(b.toHome || 0.9, -1.1, 1.1); else if (e.k === 'lean') V.up = -0.12; else if (e.k === 'look') V.look = ang(b, e.at); else if (e.k === 'eat') as('drink'); else if (e.k === 'puff') V.look = 0; } // (look: at something of their captain's; eat: gnaw.js has put it in its hand)
    }
    if (b.loyal) hold(b, b.re?.k === 'eat' || b.loot?.dish ? 'none' : own && b.mode === 'idle' && D_.hold ? D_.hold : b.helds[0]); else if (b.mode === 'leave' && b.holds !== 'none') { b.holds = 'none'; for (const h of b.helds) r.show(h, false); }
    if (!b.walk || b.mode !== 'idle') b.look = b.mode === 'idle' && b.aware <= NOTICED ? clamp(V.look, -0.2, 0.2) : 0; // (what it takes in turns less far than its head does: it's minding its own business)
    r.pose(dt, V); b.k += ((own && b.mode === 'idle' ? 1 : 0) - b.k) * Math.min(1, dt * 8);
    if (b.k > 0.02 && (!b.re || b.re.t < 0)) D_.j(r.j, b.k, t, b);
    if (e?.k === 'puff' && b.re && r.j.foreL) { const k = Math.min(1, e.t * 4, (e.T - e.t) * 2.5), h = sin(e.t * 7.5) * 0.07; bend(r.j, k, 0.62 + h, -0.12 - h); arms(r.j, k, -0.95 - h, -0.12, -0.18); } // its paws on its knees, and heaving
    if (sniff) { to(r.j.armL, 'x', -0.75, 1); to(r.j.armL, 'z', -0.5, 1); to(r.j.foreL, 'x', -1.7 + sin(t * 3) * 0.12, 1); bend(r.j, 1, -0.06); }
    if (sad) { hug(r.j, 0.85); bend(r.j, 1, 0.22, 0.3 + sin(t * 1.6) * 0.04); }
    if (eyed && !sad) bend(r.j, clamp((3.4 - Math.hypot(P.pos.x - b.pos.x, P.pos.z - b.pos.z)) / 1.2), 0.1, 0.2 * (r.size > 1.3 ? 1 : 0.5)); // down, at her paws
    if (b.loot) { const q = b.loot; if (q.leg === 'in') arms(r.j, 0.9, -0.5, -0.1, -0.6, -1.35, -0.1, -0.25); else if (q.dish) { arms(r.j, 0.95, 0.55, -0.35, -0.3, -1.25, -0.25, -0.7); bend(r.j, 1, q.leg === 'off' ? 0.25 : 0.05); } } // held out before it, and the sack flying out behind
    if (b.mode === 'leave' && b.fed && !b.fed.done && !b.stoop) { const q = b.fed.up && !b.fed.done ? clamp(sin(t * 1.9) * 1.8 - 0.7) : 0; if (b.fed.got) { arms(r.j, 0.9, -1.0, -0.25, -1.15, -1.0 - q * 0.5, 0.25, -1.1 - q * 0.85); bend(r.j, 1, 0.08, 0.1); } else arms(r.j, 0.9, -0.5, -0.1, -0.6, -1.35, -0.1, -0.25); } // a paw out for it, and then both round it
    if (b.stoop > 0) { const q = sin(Math.min(1, b.stoop) * PI); bend(r.j, 1, 0.95 * q, 0.2 * q); r.j.hips.position.y -= 0.12 * q; if (b.stoop < 0.5) arms(r.j, q, -1.9 + 0.9 * b.stoop, 0.1, -0.9); else arms(r.j, q, -0.9, 0.1, -0.3); } // both paws up to it, and down
    if (eat >= 0) { r.j.hips.position.y -= b.place === LIBRARY ? 0.1 : 0; arms(r.j, 0.9, -0.95, -0.2, -1.05, -0.85 - eat * 0.6, 0.2, -1.1 - eat * 0.9); bend(r.j, 1, 0.12, V.look ? 0 : 0.14); }
    if (e?.k === 'cheer' && e.t >= 0) r.j.hips.position.y += abs(sin(e.t * 9)) * 0.14;
    b.lean_ = lerp(b.lean_ || 0, sniff && also(b.m) ? 0.55 : 0, Math.min(1, dt * 2)); if (b.lean_ > 0.01) r.j.hips.position.z += b.lean_; // out of the line of the other two, by half a pace
    b.twist = lerp(b.twist || 0, sniff ? clamp(diff(b.face, Math.atan2(P.pos.x - b.pos.x, P.pos.z - b.pos.z)), -1.8, 1.8) : 0, Math.min(1, dt * 2.6)); // (its nose turns it round, with its eyes half shut: what it can see is still by the way it sat)
    b.g.rotation.y = b.face + b.twist;
    const shown = b.loyal && b.mode !== 'leave' && b.mode !== 'hurt' && b.mode !== 'watch' && (b.aware > 0.08 || b.mode === 'chase'), hot = b.mode === 'chase' ? 1 : b.aware;
    f.mark.visible = shown;
    if (shown) {
      if (hot < 0.5) f.markM.color.lerpColors(PALE, AMBER, hot * 2); else f.markM.color.lerpColors(AMBER, RED, (hot - 0.5) * 2);
      f.mark.scale.setScalar(clamp((f.mark.getWorldPosition(eye).distanceTo(C.pos) - 1.6) / 9, 0, 1) / b.face_.size); // no bigger on the glass for being near, and gone before it's on the lens: that close, its body says it
      f.bar.scale.y = Math.max(0.05, hot); f.bar.position.y = 0.13 + 0.21 * f.bar.scale.y; f.mark.rotation.y = time * 2 - b.face;
    }
  }

  // ---------------------------------------------------------------- after the bell. His fires still burn, and one or two of those who used to sit at them for him still do: it's where the pot is
  const HOBS = [['place/hillfoot', 'member/bridge', 1], ['place/mill', 'member/mill', 2], ['place/hill', 'member/hill', 1]], hobs = []; // (whoever was there to begin with, wherever Tally sent them after. The pot at the foot of the hill is the ash bridge's: they'd only to cross over)
  let hobK = '', hobT = 0;
  /** Which of them it is: of those who've come home, whoever's turn it is this week. (If it's walking with her, there's nobeast there: it's here.) */
  function turns() {
    const wk = X()?.body?.s?.weeks || 0; if (!rung() || (G.one('mercy/bell', 'calledToSleep') !== YES && !(wk > (X()?.body?.flag?.('people/rang') ?? 1e9)))) return [];
    return HOBS.flatMap(([place, who, n]) => { if (!lib.camps[place] && !X()?.sys?.hearths?.lit?.(place)) return []; const all = [...beasts.keys()].filter((m) => m.startsWith(who) && G.at(m) === LIBRARY && G.one(m, 'leans') === 'pole/common' && !G.one(m, 'eatenBy')).sort(); return all.slice(0, n).map((_, k) => ({ m: all[(wk + k) % all.length], place, k, n: Math.min(n, all.length) })); });
  }
  /** Where it's to be: at the pot, on the side nobeast sits down; or at the fire, where it always was. */
  function hob({ m, place, k, n }) {
    const H = X()?.sys?.hearths, c = lib.camps[place], pot_ = !c && H?.lit?.(place) && H.where(place); if (!c && !pot_) return null; let x, z, y;
    if (c) { const t = c.back + (k - (n - 1) / 2) * 0.95; x = c.x + cos(t) * 2.0; z = c.z + sin(t) * 2.0; } else {
      const taken = [1, -1].map((s) => H.seat(place, s)?.pos || H.seat(place, s)).filter(Boolean); let bs = -1; for (let i = 0; i < 16; i++) { const a = i * PI / 8, u = pot_.x + sin(a) * 1.42, v = pot_.z + cos(a) * 1.42, s = Math.min(9, ...taken.map((q) => Math.hypot(q.x - u, q.z - v))); if (s > bs && abs(ground(u, pot_.y, v) - pot_.y) < 0.35) { bs = s; x = u; z = v; } } if (bs < 0) return null; }
    y = ground(x, (c ? lib.height(x, z) : pot_.y), z); const f = faceOf(m, motiveOf(m), G.one(m, 'kin'), 0), r = figure(f, false, place, { held: c ? 'bowl' : 'ladle' }).rig, face = Math.atan2((c || pot_).x - x, (c || pot_).z - z);
    r.root.position.set(x, y, z); r.root.rotation.y = face; layer.add(r.root); return { m, r, c, face, pos: r.root.position, t: k * 2.3, up: 0 };
  }
  function fires(dt) {
    if ((hobT -= dt) <= 0) { hobT = 0.5; const on = turns().filter((q) => { if (X()?.sys?.companions?.beside?.(q.m)) return false; const a = lib.camps[q.place] || X()?.sys?.hearths?.where?.(q.place); return a && Math.hypot(a.x - P.pos.x, a.z - P.pos.z) < 75; }), k = on.map((q) => q.m).join(); if (k !== hobK) { hobK = k; for (const h of hobs) { layer.remove(h.r.root); h.r.mesh.material.dispose(); } hobs.length = 0; hobs.push(...on.map(hob).filter(Boolean)); } }
    for (const h of hobs) { // they go on with it, and they look up
      const d = Math.hypot(P.pos.x - h.pos.x, P.pos.z - h.pos.z), a = diff(h.face, Math.atan2(P.pos.x - h.pos.x, P.pos.z - h.pos.z)), see = d < 9 && !asleep && !blocked(her.set(P.pos.x, P.pos.y + 1, P.pos.z), eye.set(h.pos.x, h.pos.y + 1, h.pos.z)); if (d > 45 && h.posed) continue; h.posed = true;
      h.t += dt; h.up = clamp(h.up + (see ? dt * 2.2 : -dt * 0.8)); V.speed = V.run = V.lean = 0; V.up = 0.08 * h.up; V.look = clamp(a, -1.2, 1.2) * h.up; as(h.c ? 'sit' : 'stir'); if (!h.c && h.up > 0.5) V.act = null; // (the ladle stops)
      h.r.pose(dt, V); if (h.c) DO.bowl.j(h.r.j, 1 - h.up * 0.35, h.up > 0.5 ? 0 : time + h.t); else if (h.up > 0.5) arms(h.r.j, 0.8, -0.15, 0.1, -0.4, -0.75, 0.05, -0.7);
    }
  }

  let gaze = false, heaves = -1;
  /** One frame. `still` is whether she's holding still on her feet; `aim` is the way the camera looks. */
  function update(dt, { speed, running }) {
    bind(); time += dt; if (home_) byDoor(); if (!talking()) noteT = Math.max(0, noteT - dt); shake = Math.max(0, shake - dt);
    const here = G.at(), me = combat()?.me; list();
    if (combat()?.foes.some((f) => f.alive && f.on && f.group?.startsWith('siege/'))) postT = time;
    if (me?.st === 'attack') stoodT = time; if (me?.guard) lidT = time; // a lid up is standing up to them as much as a blade is
    if (sore && P.mode === 'walk') { if (sore.y < -90) sore.copy(P.pos); else if (sore.distanceTo(P.pos) > 3 && time - soreT > LET) sore = null; } // up on her feet and off again
    if (grabbed) { const b = grabbed; grabbed = null; if (P.mode === 'walk') caught(b); }
    if (threw && ((threw.t += dt) > 2.6 || beasts.get(threw.b.m) !== threw.b || X()?.input?.look?.[0])) threw = null; // who had her by the scruff: she's looking at it by the time she's down, whichever side it came from
    if (threw) { const q = threw.b, w = Math.atan2(P.pos.x - q.pos.x, P.pos.z - q.pos.z), off = diff(C.yaw, w); q.face = turn(q.face, w, dt * 6); if (abs(off) > 0.4) { C.yaw += off * Math.min(1, dt * 4.5); C.lookT = 0; } }
    // the nearest hungry one that isn't after her smells what she has with her
    const has = P.mode === 'walk' && (!watching || watching === 'ratking') && !asleep && !stood() && !rung() && held().length > 0; let sd = has ? SMELT : 0; const had = smell; smell = null;
    if (has) for (const b of near()) { if (!takes_(b.m) || b.hauls || (watching && !apart(b)) || (b.mode !== 'idle' && b.mode !== 'back' && b.mode !== 'hurt' && !(watching && b.mode === 'watch')) || b.aware > NOTICED || abs(b.pos.y - P.pos.y) > 4) continue; const d = Math.hypot(b.pos.x - P.pos.x, b.pos.z - P.pos.z) - (b === had ? 1.5 : 0); if (d >= sd) continue; if (b.airT === undefined || time - b.airT > 0.4) { b.airT = time; b.air = !blocked(her.set(P.pos.x, P.pos.y + 1, P.pos.z), eye.set(b.pos.x, b.pos.y + 1.1, b.pos.z)); } if (b.air) { sd = d; smell = b; } }
    if (smell && smell !== had) smell.nose = 0;
    if (smell && (smell.nose += dt) % 7 < dt) X()?.sys?.sound?.cue?.('rumble', {}, smell.pos); // and its belly's heard
    wisp(time, dt, smell); if (sitter) sits(dt);
    for (const b of [...beasts.values()]) {
      if (b.loot && b.mode !== 'bolt') { b.loot.dish?.removeFromParent(); b.loot = null; }
      if (b.late) { if (b.place === here) continue; b.late = false; b.g.visible = true; }
      const far = Math.hypot(b.pos.x - P.pos.x, b.pos.z - P.pos.z);
      if (b.place === here || b.mode === 'leave' || (far < 60 && b.mode !== 'idle' && b.mode !== 'guest')) live(b, dt, speed, running);
      else if (b.mode !== 'idle' && b.mode !== 'guest' && b.mode !== 'hurt') { if (b.foe) disengage(b, 'idle'); b.mode = 'idle'; b.aware = 0; b.pos.copy(b.home); b.face = b.homeFace; }
      if (far < 75 || b.k === 0) pose(b, dt);
      if (!b.foe && b.far !== (b.far = far > 90)) { b.f.rig.mesh.visible = !b.far; if (b.f.rig.shadow) b.f.rig.shadow.visible = !b.far; } // two pixels high out there
    }
    // the beast she's looking at: the nearest to where the camera points, that she can truly see
    const lastFocus = focus;
    focus = null;
    if (P.mode === 'walk' && !asleep && !watching && X()?.body?.alive !== false && !(combat()?.inFight && time - Math.max(stoodT, lidT) < 3)) {
      her.set(P.pos.x, P.pos.y + 1, P.pos.z);
      const fx = -sin(C.yaw), fz = -cos(C.yaw), soon = fresh() ? 1 : 0; let best = -9; // (the first time, what's round the corner is told her a step or two before she's round it)
      for (const b of near()) {
        if (b.mode === 'leave' || b.mode === 'fight' || b.mode === 'hurt') continue; // (one that's sitting where she put it has nothing more to show her. If it'd take what she's carrying, the smell of it goes over: wisp)
        const dx = b.pos.x - P.pos.x, dz = b.pos.z - P.pos.z, d = Math.hypot(dx, dz), up = P.pos.y - b.pos.y > 3;
        if (d > 24) continue;
        const facing = (dx * fx + dz * fz) / Math.max(0.01, d), s = facing - (watched(b.m) ? 1 : 0) - d * 0.006 + (b === lastFocus ? 0.06 : 0);
        if (facing < (up ? 0.35 : 0.75) || s < best) continue; // the ones she hasn't read come first
        eye.set(b.pos.x, b.pos.y + 1, b.pos.z);
        her.set(P.pos.x, P.pos.y + 1, P.pos.z); if (up) { const k = Math.min(1.1, d) / Math.max(0.01, d); her.x += dx * k; her.z += dz * k; } // from a height she leans out to look
        if (fogAmount(her.toArray(), eye.toArray(), { clear, haze: [60, 260] }) > 0.6 || (blocked(her, eye) && !(soon && d < 16 && !blocked(her, probe.set(her.x + P.vel.x * soon, her.y, her.z + P.vel.z * soon)) && !blocked(probe, eye)))) continue;
        best = s; focus = b;
      }
      const f = focus, still = P.grounded && speed < 0.4;
      if (f && !watched(f.m) && f.mode !== 'chase' && f.mode !== 'flinch' && f.mode !== 'hurt' && f.aware < 0.6) {
        if (still) f.read += dt / (learned.has(f.motive) || near().some((o) => o.motive === f.motive && watched(o.m)) ? READ_KNOWN : READ); else f.read = Math.max(0, f.read - dt);
        if (f.read >= 1) { watch(f); f.read = 0; }
      }
      for (const b of near()) if (b !== f) b.read = Math.max(0, b.read - dt * 0.7);
    }
    if (focus && !watched(focus.m) && fresh()) told += dt;
    // It's marked where there's something in looking: it can be read from here and she's stopped to, or it's new to her that they can be; or it has just been read, or would take what she has
    pointer.visible = ring.visible = !!focus && (watched(focus.m) ? time - looked.t < 6 || focus.m !== looked.m || (held().length > 0 && takes_(focus.m)) || !!line() : (flag('read') || 0) <= 2 || (speed < 0.4 && !up_(focus) && focus.mode !== 'flinch' && focus.aware < 0.6));
    if (focus && focus.m !== looked.m) looked = { m: focus.m, t: time }; // what it does is news again when she turns to it
    else if (!focus && time - looked.t > 30) looked = { m: null, t: -99 };
    if (focus) {
      pointer.position.set(focus.pos.x, focus.pos.y + focus.f.top + (focus.f.mark.visible ? 1.15 : 0.3) + sin(time * 4) * 0.05, focus.pos.z); pointer.rotation.y = time * 2;
      pointer.material.color.set(watched(focus.m) ? 0xffd070 : 0xf4ecd2);
      ring.position.set(focus.pos.x, focus.pos.y + 0.1, focus.pos.z);
      ring.geometry.setDrawRange(0, Math.round(28 * (watched(focus.m) ? 1 : clamp(focus.read))) * 6);
      ring.material.opacity = watched(focus.m) ? 0.4 : 0.9;
    }
    if (burst.visible) { burst.userData.t += dt; const k = burst.userData.t / 0.5; burst.scale.setScalar(1 + k * SHOCK); burst.material.opacity = 0.7 * (1 - k); if (k >= 1) burst.visible = false; }
    // the sack on the mill's hoist, while there's a beast on the end of the rope with nothing else on its mind, and nobeast overhead to be looked up at
    const off = hoist ? Math.hypot(hoist.at[2].x - P.pos.x, hoist.at[2].z - P.pos.z) : 0; if (hoist) hoist.all.visible = off < 90;
    if (hoist && off < 70) {
      let m = null; for (const b of beasts.values()) if (b.hauls && b.loyal && b.place === 'place/mill' && b.mode === 'idle' && b.aware <= NOTICED && b.pos.distanceTo(b.home) < 0.5) m = b;
      const on = !!m && P.pos.y - m.pos.y < 3;
      heave = hoist.step(time, dt, on); gaze = on && hoist.c > 2 && hoist.c < 6;
      const n = on ? Math.floor((time % 9.5) / 1.2) : -1; if (n !== heaves) { heaves = n; if (n >= 0 && n < 3) X()?.sys?.sound?.cue?.('creak', {}, hoist.at[2]); } // and it creaks, up at the ridge
    }
    // Tamsin minds the pot, and looks up when she comes by (her words are the 2D game's)
    const td = Math.hypot(tamsin.g.position.x - P.pos.x, tamsin.g.position.z - P.pos.z), by_ = here === LIBRARY && td < (X()?.sys?.people?.noticing ? 26 : 6);
    if (here === LIBRARY || td < 40) { if (by_) tamsin.g.rotation.y = turn(tamsin.g.rotation.y, Math.atan2(P.pos.x - tamsin.g.position.x, P.pos.z - tamsin.g.position.z), dt * 2.5); as(td < 3 ? 'talk' : 'stir'); V.speed = V.run = V.up = V.lean = V.look = 0; if (td < 3) V.act = null; tamsin.rig.pose(dt, V); }
    left.step(dt); fires(dt);
  }
  /** The line under the picture: what she's just read or done, or what holding still would tell her. */
  function line() {
    if (talking()) return '';
    if (noteT > 0) return note;
    if (!focus) return '';
    if (!watched(focus.m)) return near().some(up_) || focus.mode === 'hurt' || focus.aware > 0.6 || (flag('read') || 0) > 2 ? '' : `Hold still, unseen, and watch ${near().length === 1 ? `the ${focus.face_.sp}` : 'them'}`; // (till she has the way of it)
    if (prop(focus.m, 'intimidated') && P.pos.y - focus.pos.y > 3 && time - looked.t > 5 && !flag('moved/motive/dominance')) return 'Drop in beside it.';
    return reading(focus);
  }
  /** Overheard: one that has left Tally, at Tamsin's table or home again, on what that's like. */
  function murmur() {
    const at = G.at(), out = []; if (asleep || P.mode !== 'walk' || G.one('mercy/bell', 'calledToSleep') === YES) return out; // (and at the last, they sleep: story.js has where)
    for (const b of beasts.values()) if (b.mode === 'guest' && b.place === at) { const k = at === LIBRARY ? 'table' : 'home', t = says(b, k); if (t && !X()?.sys?.companions?.worn?.(t)) out.push({ id: `${b.m}/${k}`, who: b.m, text: t, r: 4.5, up: b.f.top + 0.35 }); }
    return out;
  }
  /** Where she comes to, thrown out of a place: outside the way in to a captain's ground, if there is one. (main.js asks) */
  function outside(place) {
    const R = lib.arenas[place]; if (!R || lib.camps[place]) return null;
    const c = R.center, e = R.entry, L = Math.hypot(e.x - c.x, e.z - c.z) || 1;
    for (let r = R.r + 3; r > R.r + 0.4; r -= 0.5) { const x = c.x + ((e.x - c.x) / L) * r, z = c.z + ((e.z - c.z) / L) * r, h = floorBelow(x, R.floor + 1.8, z, 4); if (h && regionOf(probe.set(x, h.point.y + 0.3, z)) === place) return new THREE.Vector3(x, h.point.y, z); }
    return null;
  }
  return {
    get sat() { const on = turns().map((q) => q.place); return Object.keys(lib.camps).filter((p) => { for (const b of beasts.values()) if (b.loyal && b.place === p) return true; return on.includes(p); }); }, // the camps with a crew at them: sky.js puts the smoke up
    layer, beasts, sync, update, landed, sight, offer, offered, larder, murmur, tell, line, calm, held, dish, outside, portrait,
    /** Where a crew's beast is standing, if it's to be seen (murmur.js says things over heads). */
    where: (m) => { const b = beasts.get(m); return b && b.g.visible ? b.pos : null; },
    /** A crew's beast as itself, with its pot off, for anything else that draws one or speaks of it (a companion, the
     *  supper): `by` is what it's called, says('table') its line, make({ held: 'bow' }) a rig of it, carrying that. */
    beast: (m) => { const f = faceOf(m, motiveOf(m), G.one(m, 'kin'), 0); return { by: f.by, sp: f.sp, size: f.size, with: f.with, says: (k) => (typeof f[k] === 'function' ? f[k]((o) => G.at(`member/${o}`) === LIBRARY && G.one(`member/${o}`, 'leans') !== TALLY, G.one('sky/greenstone', 'season') || 'season/autumn') : f[k]) || '', make: (more) => figure(f, false, LIBRARY, more).rig }; },
    /** The ones who are out at his old fires this week, so aren't at home. */ get out() { return turns().map((q) => q.m); },
    /** Where whichever of them here would come for her are, if they knew. */ get about() { return near().filter((b) => hostile(b) && b.mode !== 'leave' && b.mode !== 'hurt' && b.g.visible).map((b) => b.pos); },
    get focus() { return focus; }, get shake() { return shake; }, get chased() { return near().some(up_); }, get watching() { return watching; }, /** The one that's eating what she held out, there before her, or null: nobeast walks in between (companions.js; and main.js has a picture of it). */ get giving() { if (sitter) return sitter; for (const b of beasts.values()) if (b.fed && !b.fed.done && b.mode === 'leave' && b.pos.distanceTo(P.pos) < 5) return b; return null; },
    /** She has stood up to them, a moment ago: till then it's only a chase, and company draws no blood over it. */ get fought() { return stood(); },
    set asleep(v) { asleep = v; if (v) calm(); }, get asleep() { return asleep; },
  };
}
