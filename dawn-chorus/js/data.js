// Dawn Chorus: the fixed facts of the game. Terrain, food, the birds, the land works.
// Natural history in the species entries is general knowledge of eastern North American birds
// (nest sites, diets, habits). Numbers such as clutch and range are scaled for play.
import { MEASURES, LIFE, AVI } from './geo/measures.js';

export const T = { WATER: 0, MARSH: 1, BARE: 2, MEADOW: 3, SCRUB: 4, WOOD: 5, OLD: 6, LAWN: 7, PAVE: 8 };
export const TERRAIN = [
  { key: 'water', name: 'Open water', note: 'Fish, and insects hatching off the surface.' },
  { key: 'marsh', name: 'Marsh', note: 'Reeds and shallows. The richest insect ground.' },
  { key: 'bare', name: 'Bare ground', note: 'Gravel and mud. Left alone, it grows over into meadow.' },
  { key: 'meadow', name: 'Meadow', note: 'Seed, insects, nectar, mice. Left alone, it grows into thicket.' },
  { key: 'scrub', name: 'Thicket', note: 'Berries and cover. Left alone, it grows into young woods.' },
  { key: 'wood', name: 'Young woods', note: 'Insects in the canopy, some mast in autumn.' },
  { key: 'old', name: 'Old woods', note: 'Big trees and standing dead ones. It cannot be planted, only kept.' },
  { key: 'lawn', name: 'Lawn', note: 'Mown short. Almost nothing lives on it.' },
  { key: 'pave', name: 'Built', note: 'Roofs and road.' },
];
export const isSprawl = (t) => t === T.LAWN || t === T.PAVE;
export const isWood = (t) => t === T.WOOD || t === T.OLD;
export const isWet = (t) => t === T.WATER || t === T.MARSH;

export const SEED = 0, INSECT = 1, FISH = 2, FRUIT = 3, PREY = 4, NECTAR = 5, NF = 6;
// Birds are food too, for the birds that hunt them, but they are not grown on the land: they are the pairs on it.
export const BIRD = 6;
export const FOODS = ['seed', 'insects', 'fish', 'fruit', 'mice', 'nectar', 'birds'];
export const FOOD_COLOR = ['#d9b44a', '#9bc46a', '#7fc4d8', '#c8506e', '#b08a6a', '#e68ad0', '#a9b3c9'];

// Food grown per tile per day, by terrain: [seed, insect, fish, fruit, prey, nectar]
export const PROD = [
  [0, 1.2, 4, 0, 0, 0],
  [1, 4, 1.5, 0, 0, 0],
  [0.3, 0.5, 0, 0, 0.3, 0],
  [3, 3.5, 0, 0, 1.7, 2],
  [1.2, 2.2, 0, 3.5, 1.1, 1],
  [1.5, 3.5, 0, 1, 0.6, 0],
  [3, 4.5, 0, 0.8, 0.7, 0],
  [0.2, 0.8, 0, 0, 0, 0],
  [0.5, 0, 0, 0, 0, 0],
];
// Season multipliers [spring, summer, autumn, winter] per food
export const SEASON_MULT = [
  [0.35, 0.9, 1.6, 0],
  [1, 1.3, 0.5, 0.06],
  [1, 1, 1, 0.55],
  [0.15, 1, 1.6, 0],
  [1, 1.2, 1, 0.6],
  [0.7, 1.3, 0.25, 0],
];
// How much of a full store survives when nothing is growing (seed heads and berries stand all winter)
export const PERSIST = [0.9, 0.08, 1, 0.8, 1, 0];
export const CAP_DAYS = 2.5;

export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const DAY = 30; // seconds of game time
export const DAYS_PER_SEASON = 3;
export const DAYS_PER_YEAR = 12;
export const YEARS = 4;

// Natural succession, in days untouched
export const SUCCESSION = { [T.BARE]: 4.5, [T.MEADOW]: 30, [T.SCRUB]: 36 };
export const NEXT_STAGE = { [T.BARE]: T.MEADOW, [T.MEADOW]: T.SCRUB, [T.SCRUB]: T.WOOD };

export const EAT = [0.8, 1.2, 1.6, 2.0, 2.5]; // food per adult per day, by size 1..5
export const LOAD = [1, 1, 1.5, 2.5, 3.5]; // food carried per trip, by size

// A voice is a list of notes: [kind, f0, f1, seconds, gapAfter]
//   w whistle, b buzz, t trill, n noise burst, h harsh
const rep = (n, notes) => { const o = []; for (let i = 0; i < n; i++) o.push(...notes); return o; };

// The thirty birds painted and written by hand. The classic land plays with these alone; a real place uses
// them wherever they are on its June list, beside every other bird there (js/atlas.js).
export const CLASSIC = [
  {
    id: 'cawr', name: 'Carolina Wren', sci: 'Thryothorus ludovicianus', group: { nest: 1, pass: 2, winter: 1, big: 5, src: 'm' }, home: 'scrub', resident: true,
    nest: 'nook', terr: [T.SCRUB, T.WOOD, T.OLD, T.PAVE], req: null, needs: 'Any nook: a thicket, a woodpile, a box, an eave.',
    diet: { [INSECT]: 1 }, winterDiet: { [INSECT]: 1, [SEED]: 0.5, [FRUIT]: 0.5 },
    range: 2, clutch: 4, broods: 2, perChick: 2, size: 2, song: 2, pts: 1, cost: 4, rarity: 1.2, winterSong: 1,
    power: 'duet', powerName: 'Duet', powerText: 'At dawn, +1 Song for each other species already singing within 2 hexes (up to 3). Put it west of your best voices.',
    fact: 'A pair sings back and forth all year and nests in nearly anything. A hard winter cuts their numbers sharply.',
    c1: '#a8582a', c2: '#7c3f1e', c3: '#a8582a',
    art: { L: 0.85, shape: 'song', tilt: -0.25, back: '#a8582a', belly: '#e8c38a', head: '#a8582a', wing: '#8a4520', tail: '#7c3f1e', beak: 'curve', beakLen: 22, beakC: '#4a3a2c', tailLen: 34, tailUp: 1.0, marks: [['eyeline', '#fff4dc'], ['wingbars', '#5a2c12'], ['throat', '#f6e7c8']], perch: 'twig' },
    voice: rep(3, [['w', 3980, 2440, 0.17, 0.02], ['w', 2880, 2770, 0.1, 0.02], ['w', 3440, 2810, 0.15, 0.04]]),
  },
  {
    id: 'noca', name: 'Northern Cardinal', sci: 'Cardinalis cardinalis', group: { nest: 2, pass: 2, winter: 2, big: 7, src: 'm' }, home: 'scrub', resident: true,
    nest: 'shrub', terr: [T.SCRUB, T.WOOD], req: null, needs: 'A thicket or the edge of young woods.',
    diet: { [SEED]: 1, [FRUIT]: 0.8, [INSECT]: 0.6 },
    range: 2, clutch: 3, broods: 2, perChick: 2, size: 2, song: 2, pts: 1, cost: 4, rarity: 1.2, winterSong: 1,
    power: 'winter', powerName: 'Winter voice', powerText: 'Sings at full strength through winter, when the rest of the chorus falls to a murmur.',
    fact: 'Both the male and the female sing, and they stay the whole year.',
    c1: '#d1262b', c2: '#a81d22', c3: '#d1262b',
    art: { L: 1, shape: 'song', tilt: -0.3, back: '#c8222a', belly: '#dd3a36', head: '#d1262b', wing: '#a51d24', tail: '#9c1b22', beak: 'cone', beakLen: 20, beakC: '#f08a2a', tailLen: 46, crest: 1, marks: [['mask', '#1c1414']], perch: 'twig' },
    voice: [['w', 1810, 2860, 0.17, 0.2], ['w', 1830, 2900, 0.17, 0.12], ['w', 3380, 2160, 0.43, 0.13], ...rep(5, [['w', 1760, 2180, 0.08, 0.06]])],
  },
  {
    id: 'cach', name: 'Carolina Chickadee', sci: 'Poecile carolinensis', group: { nest: 2, pass: 2.5, winter: 2, big: 6, src: 'm' }, home: 'wood', resident: true,
    nest: 'cavS', terr: null, req: null, needs: 'A small cavity: a woodpecker hole or a nest box.',
    diet: { [INSECT]: 1, [SEED]: 0.7, [FRUIT]: 0.3 },
    range: 2, clutch: 5, broods: 1, perChick: 1.8, size: 1, song: 1, pts: 1, cost: 6, rarity: 1, winterSong: 0.5,
    power: 'flock', powerName: 'Winter flock', powerText: 'In winter, small resident birds nesting within 2 hexes need a third less food. Others travel with the chickadees.',
    fact: 'In winter, downy woodpeckers, nuthatches and other woodland birds travel in roving flocks with chickadees.',
    c1: '#8e9499', c2: '#6f757b', c3: '#1d1f22',
    art: { L: 0.7, shape: 'song', tilt: -0.2, back: '#8e9499', belly: '#efe9dc', head: '#efe9dc', wing: '#70767c', tail: '#666c72', beak: 'thin', beakLen: 11, beakC: '#22201e', tailLen: 36, marks: [['cap', '#1b1c1f'], ['bib', '#1b1c1f'], ['flank', '#e0c9a6']], perch: 'twig' },
    voice: [['w', 7010, 6380, 0.26, 0.05], ['w', 4270, 4400, 0.3, 0.04], ['w', 6520, 6050, 0.26, 0.06], ['w', 3980, 3890, 0.3, 0]],
  },
  {
    id: 'dowo', name: 'Downy Woodpecker', sci: 'Dryobates pubescens', group: { nest: 1, pass: 1, winter: 1, big: 3, src: 'm' }, home: 'wood', resident: true,
    nest: 'excav', terr: [T.WOOD, T.OLD], req: null, needs: 'Woods. It digs its own hole.',
    diet: { [INSECT]: 1 }, winterDiet: { [INSECT]: 1, [SEED]: 0.6 },
    range: 2, clutch: 4, broods: 1, perChick: 2, size: 2, song: 1, pts: 1, cost: 7, rarity: 1, winterSong: 0.5,
    power: 'excavS', powerName: 'Carpenter', powerText: 'Digs a fresh nest hole in dead wood each spring. Each year it adds a small cavity for someone else.',
    fact: 'Woodpeckers dig the holes that bluebirds, wrens and prothonotary warblers move into afterward.',
    c1: '#1e1e1e', c2: '#f2f2ee', c3: '#c62828',
    art: { L: 0.8, shape: 'cling', tilt: -1.15, back: '#1e1e1e', belly: '#f1efe8', head: '#f1efe8', wing: '#1e1e1e', tail: '#1e1e1e', beak: 'chisel', beakLen: 16, beakC: '#3b3a38', tailLen: 34, marks: [['cap', '#1e1e1e'], ['mask', '#1e1e1e'], ['nape', '#c62828'], ['backstripe', '#f1efe8'], ['wingspots', '#f1efe8']], perch: 'trunk' },
    voice: [...rep(14, [['n', 1100, 900, 0.022, 0.018]]), ['b', 5980, 4880, 0.05, 0]],
  },
  {
    id: 'piwo', name: 'Pileated Woodpecker', sci: 'Dryocopus pileatus', group: { nest: 1, pass: 1, winter: 1, big: 2, src: 'm' }, home: 'wood', resident: true,
    nest: 'excav', terr: [T.OLD], req: null, needs: 'Old woods. Nothing younger has trees big enough.',
    diet: { [INSECT]: 1, [FRUIT]: 0.3 },
    range: 3, clutch: 3, broods: 1, perChick: 3, size: 3, song: 2, pts: 3, cost: 13, rarity: 0.55, winterSong: 0.5, spacing: 2,
    power: 'excavL', powerName: 'Master carpenter', powerText: 'Each spring it digs a large cavity. Wood ducks, owls and kestrels can only nest where one exists.',
    fact: 'It gouges rectangular holes in dead wood to reach carpenter ants, and it generally cuts a new nest cavity every year, leaving the old ones to others.',
    c1: '#17171a', c2: '#17171a', c3: '#d42a2a',
    art: { L: 1.5, shape: 'cling', tilt: -1.15, back: '#17171a', belly: '#1c1c20', head: '#f3efe6', wing: '#17171a', tail: '#111114', beak: 'chisel', beakLen: 30, beakC: '#55524e', tailLen: 44, crest: 2, crestC: '#d42a2a', neck: 16, marks: [['mask', '#17171a'], ['neckstripe', '#f3efe6'], ['malar', '#d42a2a']], perch: 'trunk' },
    voice: [['b', 2300, 2040, 0.09, 0.1], ...rep(10, [['b', 2100, 1970, 0.07, 0.055]])],
  },
  {
    id: 'blja', name: 'Blue Jay', sci: 'Cyanocitta cristata', group: { nest: 2, pass: 3, winter: 2, big: 8, src: 'm' }, home: 'wood', resident: true,
    nest: 'canopy', terr: [T.WOOD, T.OLD], req: null, needs: 'Woods, young or old.',
    diet: { [SEED]: 1, [INSECT]: 0.8, [FRUIT]: 0.6 },
    range: 3, clutch: 4, broods: 1, perChick: 2.5, size: 3, song: 1, pts: 1, cost: 6, rarity: 1, winterSong: 0.5,
    power: 'cache', powerName: 'Forgotten acorns', powerText: 'Buries acorns in autumn and lives on them through winter. The ones it forgets come up as thicket and young woods nearby. Its alarm also warns nests within 2 hexes of a cat.',
    fact: 'It gathers acorns in autumn and stores them in holes in the ground. The ones it forgets probably help the trees spread.',
    c1: '#3f73c8', c2: '#2a56a3', c3: '#3f73c8',
    art: { L: 1.2, shape: 'song', tilt: -0.3, back: '#3f73c8', belly: '#eeeae2', head: '#3f73c8', wing: '#2f62b8', tail: '#2854a6', beak: 'cone', beakLen: 20, beakC: '#1a1a1c', beakSlim: 0.7, tailLen: 60, crest: 1, marks: [['throat', '#eeeae2'], ['necklace', '#16161a'], ['wingbars', '#ffffff'], ['tailbars', '#16161a']], perch: 'twig' },
    voice: [['h', 1770, 1570, 0.41, 0.2], ['h', 1760, 1590, 0.4, 0]],
  },
  {
    id: 'woth', name: 'Wood Thrush', sci: 'Hylocichla mustelina', group: { nest: 1, pass: 1, winter: 1, big: 3, src: 'm' }, home: 'wood', resident: false,
    nest: 'canopy', terr: [T.WOOD, T.OLD], req: 'interior', needs: 'Deep woods: woods on at least four of its six sides.',
    diet: { [INSECT]: 1, [FRUIT]: 0.5 },
    range: 2, clutch: 4, broods: 2, perChick: 2, size: 2, song: 4, pts: 3, cost: 12, rarity: 0.6, rare: 1, spacing: 1,
    power: 'dusk', powerName: 'Evensong', powerText: 'Sings again at dusk for its full Song. Its nesting ground cannot be staked.',
    fact: 'It can sing two notes at once, which gives the song its flute sound. Where forest is cut into small pieces, cowbirds find more of its nests.',
    c1: '#a5642c', c2: '#8a5326', c3: '#b56a2a',
    art: { L: 1.05, shape: 'song', tilt: -0.35, back: '#a5642c', belly: '#f7f3ea', head: '#b86c2a', wing: '#8f5626', tail: '#84502a', beak: 'thin', beakLen: 20, beakC: '#5a4636', tailLen: 36, legC: '#d9a98a', marks: [['throat', '#f7f3ea'], ['spots', '#2a2018']], perch: 'ground' },
    voice: [['w', 2480, 2060, 0.21, 0.03], ['w', 3700, 3050, 0.21, 0.2], ['t', 5740, 5110, 0.4, 0]],
  },
  {
    id: 'baow', name: 'Barred Owl', sci: 'Strix varia', group: { nest: 1, pass: 1, winter: 1, big: 2, src: 'm' }, home: 'wood', resident: true,
    nest: 'cavL', terr: null, req: null, needs: 'A large cavity: a pileated hole or a big box.',
    diet: { [PREY]: 1 },
    range: 4, clutch: 2, broods: 1, perChick: 3, size: 4, song: 2, pts: 4, cost: 12, rarity: 0.55, nocturnal: true, winterSong: 1, spacing: 3,
    power: 'nighthunt', powerName: 'Night hunter', powerText: 'Hunts mice by night across 4 hexes. Fewer mice means fewer raided ground nests. It sings at dusk.',
    fact: 'Its call is the one people hear as "who cooks for you, who cooks for you-all."',
    c1: '#8b7860', c2: '#6e5d49', c3: '#b8a78e',
    art: { L: 1.6, shape: 'owl', tilt: -1.25, back: '#8b7860', belly: '#e9dfcc', head: '#a89880', wing: '#7a6851', tail: '#6e5d49', beak: 'hook', beakLen: 9, beakC: '#e2c14a', tailLen: 26, eyeC: '#17120e', marks: [['facedisk', '#d8ccb6'], ['streaks', '#6a5843'], ['wingspots', '#e9dfcc']], perch: 'twig' },
    voice: [['w', 520, 540, 0.2, 0.12], ['w', 560, 540, 0.2, 0.1], ['w', 520, 600, 0.16, 0.06], ['w', 560, 560, 0.28, 0.3], ['w', 520, 540, 0.2, 0.12], ['w', 560, 540, 0.2, 0.1], ['w', 650, 560, 0.2, 0.05], ['w', 560, 420, 0.5, 0]],
  },
  {
    id: 'rthu', name: 'Ruby-throated Hummingbird', sci: 'Archilochus colubris', group: { nest: 1, pass: 1, winter: 1, big: 3, src: 'm' }, home: 'wood', resident: false,
    nest: 'canopy', terr: [T.WOOD, T.OLD, T.SCRUB], req: null, needs: 'Woods or thicket, with flowers in reach.',
    diet: { [NECTAR]: 1, [INSECT]: 0.3 },
    range: 2, clutch: 2, broods: 1, perChick: 1.5, size: 1, song: 1, pts: 2, cost: 7, rarity: 0.8,
    power: 'pollinate', powerName: 'Pollinator', powerText: 'Every meadow or thicket it feeds at sets about half again as much seed and fruit that year.',
    fact: 'It weighs 2 to 6 grams. Some cross the Gulf of Mexico on migration; many others go around it along the Texas coast.',
    c1: '#3f9a52', c2: '#2c6e3c', c3: '#c2203a',
    art: { L: 0.5, shape: 'hummer', tilt: -0.5, back: '#3f9a52', belly: '#eef0e8', head: '#3f9a52', wing: '#4a4a50', tail: '#2a2a30', beak: 'needle', beakLen: 46, beakC: '#1a1a1c', tailLen: 30, marks: [['throat', '#c2203a']], perch: 'hover' },
    voice: rep(6, [['w', 6800, 5600, 0.03, 0.07]]),
  },
  {
    id: 'cewa', name: 'Cedar Waxwing', sci: 'Bombycilla cedrorum', group: { nest: 2, pass: 5, winter: 7.5, big: 34, src: 'm' }, home: 'scrub', resident: true,
    nest: 'canopy', terr: [T.WOOD, T.SCRUB], req: null, needs: 'Thicket or young woods, with fruit in reach.',
    diet: { [FRUIT]: 1, [INSECT]: 0.3 },
    range: 3, clutch: 4, broods: 1, perChick: 2, size: 2, song: 1, pts: 2, cost: 7, rarity: 0.8, breed: 'summer', winterSong: 0.5,
    power: 'spread', powerName: 'Berry sower', powerText: 'Each autumn it plants a thicket on bare ground or meadow within 2 hexes of where it fed.',
    fact: 'It nests late, when the berries come, and passes a berry down a row of birds on a branch until one swallows it.',
    c1: '#b4905e', c2: '#7f7a78', c3: '#c09a62',
    art: { L: 0.95, shape: 'song', tilt: -0.5, back: '#a9865a', belly: '#e7d98e', head: '#c09a62', wing: '#77777c', tail: '#5d5d63', beak: 'thin', beakLen: 14, beakC: '#1f1c1a', tailLen: 36, crest: 1, marks: [['mask', '#141214'], ['tailtip', '#f2d21f'], ['wingdot', '#d62a2a']], perch: 'twig' },
    voice: [['t', 7700, 7570, 0.4, 0.1], ['w', 7080, 7220, 0.45, 0]],
  },
  {
    id: 'eame', name: 'Eastern Meadowlark', sci: 'Sturnella magna', group: { nest: 1, pass: 1, winter: 3, big: 20, src: 'm' }, home: 'meadow', resident: true,
    nest: 'ground', terr: [T.MEADOW], req: 'open4', needs: 'Wide meadow: at least four meadow hexes together, counting its own.',
    diet: { [INSECT]: 1, [SEED]: 0.8 },
    range: 2, clutch: 4, broods: 2, perChick: 2, size: 3, song: 3, pts: 3, cost: 9, rarity: 0.8, winterSong: 0.3, spacing: 2,
    power: 'carry', powerName: 'Far-carrying', powerText: 'At dawn, +1 Song for every two meadow hexes beside it. Its song needs room to travel.',
    fact: 'It weaves a domed nest of grass on the ground, with runways leading to it. It has been declining for decades as grassland is lost.',
    c1: '#a8895a', c2: '#84683f', c3: '#f1c818',
    art: { L: 1.1, shape: 'song', tilt: -0.55, back: '#9a7c50', belly: '#f1c818', head: '#b7a27a', wing: '#84683f', tail: '#7a6240', beak: 'dagger', beakLen: 28, beakC: '#7a7468', tailLen: 26, legLen: 34, legC: '#c9a98c', marks: [['crownstripe', '#3a2c1c'], ['eyeline', '#f3ead2'], ['throat', '#f1c818'], ['vee', '#17140f'], ['backstreak', '#3f301d']], perch: 'ground' },
    voice: [['w', 3230, 3090, 0.2, 0.08], ['w', 4220, 2700, 0.44, 0.05], ['w', 4590, 2860, 0.4, 0]],
  },
  {
    id: 'bobo', name: 'Bobolink', sci: 'Dolichonyx oryzivorus', group: { nest: 2, pass: 3, winter: 7, big: 200, src: 'm' }, home: 'meadow', resident: false,
    nest: 'ground', terr: [T.MEADOW], req: 'open4', colonial: 2, needs: 'Wide meadow: at least four meadow hexes together, counting its own.',
    diet: { [INSECT]: 1, [SEED]: 0.6 },
    range: 2, clutch: 5, broods: 1, perChick: 2, size: 2, song: 3, pts: 3, cost: 11, rarity: 0.6, rare: 1,
    power: 'follow', powerName: 'Follow the leader', powerText: 'Each nest that fledges young brings one more pair the next spring. Its nesting ground cannot be staked.',
    fact: 'It winters in southern South America, nearly 9,500 km from its nesting fields, and many birds return to the same field each year.',
    c1: '#16161a', c2: '#f4f1e6', c3: '#ecd88a',
    art: { L: 0.95, shape: 'song', tilt: -0.35, back: '#16161a', belly: '#16161a', head: '#16161a', wing: '#16161a', tail: '#16161a', beak: 'cone', beakLen: 16, beakC: '#22222a', tailLen: 36, marks: [['nape', '#ecd88a'], ['backpatch', '#f4f1e6'], ['rump', '#f4f1e6']], perch: 'reed' },
    voice: [['w', 4310, 2250, 0.1, 0.06], ['w', 4450, 3140, 0.18, 0.06], ['b', 2980, 2180, 0.05, 0.05], ['b', 3610, 2810, 0.06, 0.05], ['b', 2860, 2530, 0.07, 0.04], ['w', 2110, 2160, 0.04, 0.04], ['b', 4220, 3140, 0.12, 0.05], ['w', 2110, 2270, 0.04, 0.04], ['b', 4410, 3980, 0.1, 0.02], ['w', 4550, 7900, 0.18, 0.03], ['b', 4130, 2630, 0.06, 0.03], ['w', 2700, 2650, 0.08, 0]],
  },
  {
    id: 'eabl', name: 'Eastern Bluebird', sci: 'Sialia sialis', group: { nest: 2, pass: 3, winter: 3, big: 8, src: 'm' }, home: 'meadow', resident: true,
    nest: 'cavS', terr: null, req: 'nearOpen', needs: 'A small cavity in or beside open ground (meadow, bare ground or lawn).',
    diet: { [INSECT]: 1, [FRUIT]: 0.7 },
    range: 2, clutch: 4, broods: 3, perChick: 2, size: 2, song: 2, pts: 2, cost: 7, rarity: 1, winterSong: 0.3, spacing: 1,
    power: 'broods', powerName: 'Three broods', powerText: 'Raises up to three broods between spring and the end of summer, if the insects hold out.',
    fact: 'It declined as tree cavities and wooden fence posts disappeared and starlings and house sparrows competed for the holes left. Many now nest in boxes along bluebird trails.',
    c1: '#3f7fd6', c2: '#2c63b3', c3: '#3f7fd6',
    art: { L: 0.9, shape: 'song', tilt: -0.45, back: '#3f7fd6', belly: '#f2efe8', head: '#3f7fd6', wing: '#2f6ac0', tail: '#2c63b3', beak: 'thin', beakLen: 13, beakC: '#1e1e22', tailLen: 32, marks: [['throat', '#c9682f'], ['breast', '#c9682f']], perch: 'post' },
    voice: [['w', 2860, 2110, 0.22, 0.07], ['w', 2160, 2300, 0.14, 0.03], ['w', 2300, 1970, 0.22, 0.08], ['w', 2840, 2230, 0.13, 0.04], ['w', 2200, 2480, 0.2, 0]],
  },
  {
    id: 'amke', name: 'American Kestrel', sci: 'Falco sparverius', group: { nest: 1, pass: 1, winter: 1, big: 3, src: 'm' }, home: 'meadow', resident: true,
    nest: 'cavL', terr: null, req: 'nearOpen', needs: 'A large cavity in or beside open ground.',
    diet: { [PREY]: 1, [INSECT]: 0.6 },
    range: 3, clutch: 4, broods: 1, perChick: 2.5, size: 3, song: 1, pts: 3, cost: 10, rarity: 0.6, winterSong: 0.5, spacing: 3,
    power: 'dayhunt', powerName: 'Day hunter', powerText: 'Hunts mice and grasshoppers by day across 3 hexes of open ground, which keeps ground nests from being raided.',
    fact: 'The smallest falcon in North America. It hovers over a field watching for a grasshopper, and it nests in holes it did not dig.',
    c1: '#b8602a', c2: '#5b7a9a', c3: '#5b7a9a',
    art: { L: 1.1, shape: 'raptor', tilt: -0.95, back: '#b8602a', belly: '#f0e2c8', head: '#5b7a9a', wing: '#5b7a9a', tail: '#b8602a', beak: 'hook', beakLen: 11, beakC: '#3a3a40', tailLen: 44, eyeC: '#17120e', legC: '#e8b93a', marks: [['cheek', '#f6f0e2'], ['malar2', '#17140f'], ['spots', '#2a2018'], ['tailtip', '#17140f'], ['backbars', '#2a2018']], perch: 'post' },
    voice: rep(6, [['b', 4450, 4720, 0.11, 0.055]]),
  },
  {
    id: 'kill', name: 'Killdeer', sci: 'Charadrius vociferus', group: { nest: 2, pass: 2, winter: 2, big: 15, src: 'm' }, home: 'edge', resident: false,
    nest: 'bare', terr: [T.BARE, T.LAWN], req: null, needs: 'Bare ground, gravel, even a lawn.',
    diet: { [INSECT]: 1 },
    range: 2, clutch: 4, broods: 1, perChick: 0.8, size: 2, song: 1, pts: 1, cost: 3, rarity: 1.3, precocial: true,
    power: 'lure', powerName: 'Broken wing', powerText: 'Drags a wing to lead a predator away from its own nest, which is raided a third as often. A cat that finds it is led off. It will nest on ground nobody else wants.',
    fact: 'It nests in the open on gravel, in a bare scrape, and trusts its broken-wing act. The chicks leave the nest soon after hatching and feed themselves.',
    c1: '#9a7650', c2: '#7a5c3c', c3: '#f4f0e6',
    art: { L: 1.0, shape: 'shore', tilt: -0.3, back: '#9a7650', belly: '#f7f4ec', head: '#9a7650', wing: '#85633f', tail: '#c9743a', beak: 'thin', beakLen: 17, beakC: '#1c1a18', tailLen: 40, legLen: 44, legC: '#d9b9a0', eyeC: '#17120e', eyeRing: '#d5452c', marks: [['forehead', '#f7f4ec'], ['throat', '#f7f4ec'], ['bands2', '#17140f']], perch: 'ground' },
    voice: [['w', 4250, 4560, 0.09, 0.03], ['w', 4600, 4400, 0.3, 0.16], ['w', 4250, 4560, 0.09, 0.03], ['w', 4600, 4400, 0.32, 0]],
  },
  {
    id: 'amgo', name: 'American Goldfinch', sci: 'Spinus tristis', group: { nest: 2, pass: 2, winter: 3, big: 13, src: 'm' }, home: 'meadow', resident: true,
    nest: 'shrub', terr: [T.SCRUB], req: null, needs: 'A thicket, with seed in reach.',
    diet: { [SEED]: 1 },
    range: 3, clutch: 5, broods: 1, perChick: 1.6, size: 1, song: 2, pts: 2, cost: 6, rarity: 1, breed: 'summer', winterSong: 0.3, cowbirdProof: true,
    power: 'late', powerName: 'Late nester', powerText: 'Nests in summer, when the seed is ripe, after the spring rush is over. Cowbirds lay in its nests, but their chicks do not fledge there.',
    fact: 'It waits for thistle to go to seed, lines its nest with the down, and feeds its young almost nothing but seed.',
    c1: '#f2cf1d', c2: '#1a1a1c', c3: '#f2cf1d',
    art: { L: 0.72, shape: 'song', tilt: -0.3, back: '#f2cf1d', belly: '#f5d83a', head: '#f2cf1d', wing: '#18181a', tail: '#18181a', beak: 'cone', beakLen: 12, beakC: '#e9914a', tailLen: 30, tailFork: 1, marks: [['forehead', '#18181a'], ['wingbars', '#f4f2ea']], perch: 'reed' },
    voice: [['b', 5300, 4310, 0.05, 0.05], ['w', 4730, 4970, 0.13, 0.03], ['w', 6140, 4360, 0.07, 0.03], ['w', 5840, 4550, 0.085, 0.03], ['w', 6520, 4240, 0.085, 0.03], ['w', 3090, 5110, 0.085, 0.03], ['w', 6230, 5270, 0.13, 0.03], ['w', 3190, 5300, 0.075, 0.035], ['w', 6470, 5300, 0.145, 0.03], ['w', 6420, 5160, 0.145, 0]],
  },
  {
    id: 'nobo', name: 'Northern Bobwhite', sci: 'Colinus virginianus', group: { nest: 1, pass: 2, winter: 5, big: 15, src: 'm' }, home: 'meadow', resident: true,
    nest: 'ground', terr: [T.MEADOW, T.SCRUB], req: 'burned', needs: 'Meadow or thicket that has burned in the last two years.',
    diet: { [SEED]: 1, [INSECT]: 0.8 },
    range: 2, clutch: 12, broods: 1, perChick: 0.7, size: 3, song: 2, pts: 1, cost: 9, rarity: 0.6, precocial: true, winterSong: 0.3,
    power: 'fire', powerName: 'Fire follower', powerText: 'Lays a dozen eggs, and the chicks feed themselves. Here it lives only on ground that fire has opened.',
    fact: 'It prefers the young, open growth that fire, farming and logging leave behind. It has vanished from much of the north of its range, and the causes are not well understood.',
    c1: '#9a623a', c2: '#7a4a2a', c3: '#f4eede',
    art: { L: 1.15, shape: 'quail', tilt: -0.2, back: '#955c34', belly: '#e9dcc0', head: '#7a4226', wing: '#84502c', tail: '#7f7468', beak: 'cone', beakLen: 11, beakC: '#2b2622', tailLen: 16, legLen: 20, legC: '#b99a7c', marks: [['eyeline', '#f8f4e8'], ['throat', '#f8f4e8'], ['bars', '#3a2a1c'], ['flank', '#a5552a']], perch: 'ground' },
    voice: [['w', 1500, 1560, 0.13, 0.38], ['w', 1570, 2580, 0.21, 0]],
  },
  {
    id: 'basw', name: 'Barn Swallow', sci: 'Hirundo rustica', group: { nest: 3, pass: 5, winter: 5, big: 30, src: 'm' }, home: 'edge', resident: false,
    nest: 'structure', terr: [T.PAVE], req: null, colonial: 3, needs: 'A building. It nests under the eaves of built hexes.',
    diet: { [INSECT]: 1 },
    range: 4, clutch: 4, broods: 2, perChick: 2, size: 2, song: 1, pts: 1, cost: 4, rarity: 1,
    power: 'eaves', powerName: 'Under the eaves', powerText: 'Nests on built ground, three pairs to a hex, and hunts insects 4 hexes out over water and meadow.',
    fact: 'It once nested in cliff crevices and shallow caves. Now it is rare to find its mud cup on anything people did not build.',
    c1: '#27407e', c2: '#1b2c5c', c3: '#b5562a',
    art: { L: 0.85, shape: 'swallow', tilt: -0.25, back: '#27407e', belly: '#f0c79a', head: '#27407e', wing: '#1b2c5c', tail: '#1b2c5c', beak: 'thin', beakLen: 9, beakC: '#1a1a1c', tailLen: 60, tailFork: 2, marks: [['forehead', '#b5562a'], ['throat', '#b5562a']], perch: 'wire' },
    voice: [['b', 3330, 4130, 0.05, 0.05], ['b', 3750, 4270, 0.12, 0.05], ['b', 2930, 3630, 0.12, 0.045], ['b', 3840, 3560, 0.045, 0.05], ['b', 3050, 3610, 0.11, 0.03], ['w', 4170, 4220, 0.03, 0.03], ['b', 4310, 4880, 0.115, 0.05], ['b', 4830, 4170, 0.03, 0]],
  },
  {
    id: 'rwbl', name: 'Red-winged Blackbird', sci: 'Agelaius phoeniceus', group: { nest: 4, pass: 5, winter: 7, big: 70, src: 'm' }, home: 'marsh', resident: false,
    nest: 'reed', terr: [T.MARSH], req: null, colonial: 2, needs: 'Marsh.',
    diet: { [INSECT]: 1, [SEED]: 0.6 },
    range: 2, clutch: 3, broods: 2, perChick: 2, size: 2, song: 2, pts: 1, cost: 4, rarity: 1.3,
    power: 'sentry', powerName: 'Sentry', powerText: 'Drives off anything that comes near. Nests on its hex and the six around it are raided a third as often, cats are turned back, and cowbirds get into half as many.',
    fact: 'Several will go up together after a hawk or a crow that flies over the marsh, and they scold a person who walks in.',
    c1: '#141416', c2: '#141416', c3: '#d8281e',
    art: { L: 1.0, shape: 'song', tilt: -0.4, back: '#141416', belly: '#141416', head: '#141416', wing: '#141416', tail: '#141416', beak: 'cone', beakLen: 20, beakC: '#111114', beakSlim: 0.6, tailLen: 40, marks: [['epaulet', '#d8281e', '#f0c838']], perch: 'reed' },
    voice: [['w', 2020, 1970, 0.06, 0.1], ['w', 2600, 2350, 0.06, 0.04], ['t', 3000, 3700, 0.62, 0]],
  },
  {
    id: 'mawr', name: 'Marsh Wren', sci: 'Cistothorus palustris', group: { nest: 2, pass: 1, winter: 1, big: 6, src: 'm' }, home: 'marsh', resident: false,
    nest: 'reed', terr: [T.MARSH], req: null, needs: 'Marsh.',
    diet: { [INSECT]: 1 },
    range: 2, clutch: 5, broods: 2, perChick: 1.6, size: 1, song: 2, pts: 2, cost: 7, rarity: 0.8, spacing: 1,
    power: 'night', powerName: 'Night singer', powerText: 'Sings again in the middle of the night for its full Song.',
    fact: 'A male builds many domed nests in the reeds before any female arrives, and sometimes sings all through the night.',
    c1: '#8f5b2c', c2: '#6f4420', c3: '#5a3a20',
    art: { L: 0.7, shape: 'song', tilt: -0.3, back: '#8f5b2c', belly: '#efe2c6', head: '#5f3d22', wing: '#7a4c24', tail: '#6f4420', beak: 'curve', beakLen: 18, beakC: '#3d3026', tailLen: 26, tailUp: 1.3, marks: [['eyeline', '#f6efdc'], ['backstripe', '#f2ead6'], ['tailbars', '#3a2616']], perch: 'reed' },
    voice: [['w', 2800, 2700, 0.04, 0.03], ['w', 3200, 3100, 0.04, 0.03], ['t', 3000, 4600, 0.7, 0]],
  },
  {
    id: 'gbhe', name: 'Great Blue Heron', sci: 'Ardea herodias', group: { nest: 1, pass: 1, winter: 1, big: 5, src: 'm' }, home: 'water', resident: true,
    nest: 'rookery', terr: [T.WOOD, T.OLD], req: 'nearWater1', colonial: 4, needs: 'Woods beside water or marsh.',
    diet: { [FISH]: 1, [PREY]: 0.4 },
    range: 4, clutch: 3, broods: 1, perChick: 4, size: 5, song: 1, pts: 4, cost: 12, rarity: 0.6, winterSong: 0.3, spacing: 3,
    power: 'rookery', powerName: 'Rookery', powerText: 'Each nest that fledges young brings one more pair to the same trees the next spring, up to four.',
    fact: 'Herons nest in colonies, on stick platforms usually 20 to 60 feet up in trees near water.',
    c1: '#7d93a8', c2: '#566b80', c3: '#e8edf0',
    art: { L: 2, shape: 'heron', tilt: -0.5, back: '#7d93a8', belly: '#a9b8c6', head: '#f0f2f2', wing: '#62788e', tail: '#566b80', beak: 'dagger', beakLen: 58, beakC: '#e0b03a', tailLen: 20, legLen: 110, legC: '#6c6a5a', neck: 78, eyeC: '#e8d84a', marks: [['plume', '#1d2430'], ['neckfront', '#e9ecee']], perch: 'water' },
    voice: [['h', 690, 660, 0.22, 0.25], ['h', 680, 600, 0.28, 0]],
  },
  {
    id: 'beki', name: 'Belted Kingfisher', sci: 'Megaceryle alcyon', group: { nest: 1, pass: 1, winter: 1, big: 2, src: 'm' }, home: 'water', resident: true,
    nest: 'bank', terr: [T.BARE, T.MEADOW, T.SCRUB, T.MARSH], req: 'shore', needs: 'A bank: dry ground or marsh touching open water.',
    diet: { [FISH]: 1 },
    range: 3, clutch: 6, broods: 1, perChick: 2, size: 3, song: 1, pts: 2, cost: 7, rarity: 0.8, winterSong: 0.5, spacing: 3,
    power: 'creek', powerName: 'Creek rattle', powerText: 'At dawn, +1 Song for every two open-water hexes beside it.',
    fact: 'It digs a tunnel several feet into a dirt bank and dives headfirst for fish. The female is the one with the rust belt.',
    c1: '#587a9c', c2: '#42607e', c3: '#587a9c',
    art: { L: 1.3, shape: 'song', tilt: -0.75, back: '#587a9c', belly: '#f3f1ea', head: '#587a9c', wing: '#4b6c8c', tail: '#42607e', beak: 'dagger', beakLen: 44, beakC: '#25252a', tailLen: 26, crest: 2, crestC: '#587a9c', headR: 1.3, legLen: 10, marks: [['collar', '#f3f1ea'], ['band', '#587a9c'], ['band2', '#b5562a']], perch: 'twig' },
    voice: rep(12, [['n', 3700, 2600, 0.065, 0.035]]),
  },
  {
    id: 'wodu', name: 'Wood Duck', sci: 'Aix sponsa', group: { nest: 3, pass: 3, winter: 2, big: 17, src: 'm' }, home: 'water', resident: false,
    nest: 'cavL', terr: null, req: 'nearWater2', needs: 'A large cavity within 2 hexes of water or marsh.',
    diet: { [SEED]: 1, [INSECT]: 0.8 },
    range: 2, clutch: 10, broods: 1, perChick: 0.6, size: 4, song: 1, pts: 1, cost: 10, rarity: 0.6, precocial: true,
    power: 'ducklings', powerName: 'Leap of faith', powerText: 'Lays ten eggs. A day after hatching the ducklings jump from the hole and feed themselves.',
    fact: 'Early in the 1900s it was thought to be heading for extinction, from hunting and the cutting of big trees. Legal protection and nest boxes brought it back.',
    c1: '#7a3b2a', c2: '#2c5e4a', c3: '#1f6a50',
    art: { L: 1.35, shape: 'duck', tilt: 0, back: '#3a3340', belly: '#e9d6a6', head: '#1f6a50', wing: '#2b3a66', tail: '#25222c', beak: 'duck', beakLen: 22, beakC: '#d8452a', tailLen: 30, crest: 3, crestC: '#3b2a5e', eyeC: '#d5281e', marks: [['strap', '#f6f4ee'], ['breast', '#7a2f2a'], ['flankline', '#f6f4ee']], perch: 'float' },
    voice: [['b', 1690, 3280, 0.34, 0.33], ['b', 1730, 3280, 0.36, 0]],
  },
  {
    id: 'ospr', name: 'Osprey', sci: 'Pandion haliaetus', group: { nest: 1, pass: 1, winter: 1, big: 4, src: 'm' }, home: 'water', resident: false,
    nest: 'platform', terr: null, req: 'nearWater2', needs: 'A platform or a great old tree within 2 hexes of water.',
    diet: { [FISH]: 1 },
    range: 5, clutch: 3, broods: 1, perChick: 4, size: 5, song: 1, pts: 5, cost: 14, rarity: 0.5, fidelity: 1,
    power: 'faithful', powerName: 'Faithful', powerText: 'Always comes back. As long as its platform stands, the pair returns every spring.',
    fact: 'It eats almost nothing but fish. Pesticides seriously endangered it in the mid-1900s; it came back after DDT was banned in 1972, and it nests readily on poles put up for it.',
    c1: '#4f3d2e', c2: '#3d2f24', c3: '#f6f3ea',
    art: { L: 1.7, shape: 'raptor', tilt: -0.9, back: '#4f3d2e', belly: '#f6f3ea', head: '#f6f3ea', wing: '#43342a', tail: '#5a4838', beak: 'hook', beakLen: 16, beakC: '#1e1e22', tailLen: 36, eyeC: '#f0d030', legC: '#b9c2c8', marks: [['mask', '#3b2c20'], ['necklace', '#6a5644'], ['tailbars', '#2c2018']], perch: 'post' },
    voice: [['w', 3190, 2390, 0.115, 0.2], ['w', 3300, 2320, 0.12, 0.16], ['w', 3380, 2370, 0.125, 0.12], ['w', 3380, 2370, 0.125, 0]],
  },
  {
    id: 'prow', name: 'Prothonotary Warbler', sci: 'Protonotaria citrea', group: { nest: 1, pass: 1, winter: 1, big: 4, src: 'm' }, home: 'marsh', resident: false,
    nest: 'cavS', terr: [T.WOOD, T.OLD, T.MARSH], req: 'swamp', needs: 'A small cavity in woods or marsh that touches water or marsh. A swamp.',
    diet: { [INSECT]: 1 },
    range: 2, clutch: 5, broods: 2, perChick: 1.8, size: 1, song: 3, pts: 4, cost: 14, rarity: 0.45, rare: 1,
    power: 'swamp', powerName: 'Swamp candle', powerText: 'Worth the most of any small bird, and it raises two broods. Its nesting ground cannot be staked.',
    fact: 'The only eastern warbler that nests in holes, usually low over standing water and often in the old nest of a downy woodpecker.',
    c1: '#f5b81a', c2: '#6f8396', c3: '#f7bf1c',
    art: { L: 0.78, shape: 'song', tilt: -0.3, back: '#93a340', belly: '#f6c420', head: '#f7b91a', wing: '#6f8396', tail: '#5d7082', beak: 'thin', beakLen: 17, beakC: '#1c1c20', tailLen: 28, marks: [['undertail', '#f4f2ea']], perch: 'twig' },
    voice: [['w', 5340, 6230, 0.13, 0.07], ['w', 5230, 6090, 0.16, 0.05], ...rep(4, [['w', 5330, 5700, 0.17, 0.045]])],
  },
  {
    id: 'grca', name: 'Gray Catbird', sci: 'Dumetella carolinensis', group: { nest: 1, pass: 2, winter: 1, big: 8, src: 'm' }, home: 'scrub', resident: false,
    nest: 'shrub', terr: [T.SCRUB], req: null, needs: 'A thicket.',
    diet: { [FRUIT]: 1, [INSECT]: 1 },
    range: 2, clutch: 4, broods: 2, perChick: 2, size: 2, song: 2, pts: 2, cost: 6, rarity: 1, cowbirdProof: true,
    power: 'eject', powerName: 'Knows its own eggs', powerText: 'Throws out a cowbird egg. Its nests never raise a cowbird, even at the edge of a lawn.',
    fact: 'It mews like a cat from inside a tangle. It is one of the few birds that learns to recognize a cowbird egg, and it punctures it and throws it out.',
    c1: '#6b7076', c2: '#565b61', c3: '#1e1f22',
    art: { L: 1.0, shape: 'song', tilt: -0.35, back: '#6b7076', belly: '#7d8288', head: '#6b7076', wing: '#5c6167', tail: '#2e3034', beak: 'thin', beakLen: 16, beakC: '#19191c', tailLen: 54, marks: [['cap', '#1d1e21'], ['undertail', '#8f3f24']], perch: 'twig' },
    voice: [['w', 3330, 3540, 0.21, 0.03], ['w', 2230, 2160, 0.09, 0.15], ['w', 2950, 2670, 0.22, 0.15], ['b', 3140, 2110, 0.15, 0.02], ['b', 2180, 2460, 0.06, 0]],
  },
  {
    id: 'nomo', name: 'Northern Mockingbird', sci: 'Mimus polyglottos', group: { nest: 1, pass: 1, winter: 1, big: 5, src: 'm' }, home: 'scrub', resident: true,
    nest: 'shrub', terr: [T.SCRUB], req: null, needs: 'A thicket.',
    diet: { [FRUIT]: 1, [INSECT]: 1 },
    range: 2, clutch: 4, broods: 3, perChick: 2, size: 2, song: 2, pts: 1, cost: 7, rarity: 0.8, winterSong: 0.5, spacing: 1,
    power: 'mimic', powerName: 'Mimic', powerText: 'At dawn it also sings the song of the richest other voice already heard within 2 hexes. It dives at cats: nests on its hex and the six around it cannot be raided by one.',
    fact: 'It repeats each phrase three or more times, regularly sings at night, and attacks cats that come near its nest.',
    c1: '#8f959a', c2: '#3a3d42', c3: '#8f959a',
    art: { L: 1.05, shape: 'song', tilt: -0.35, back: '#8f959a', belly: '#eceae4', head: '#8f959a', wing: '#3d4045', tail: '#34373c', beak: 'thin', beakLen: 16, beakC: '#19191c', tailLen: 62, eyeC: '#d9b13a', marks: [['wingpatch', '#f6f5f0'], ['tailedge', '#f6f5f0']], perch: 'post' },
    voice: [['b', 4450, 3700, 0.12, 0.02], ...rep(4, [['b', 4400, 3350, 0.07, 0.022]]), ['w', 3660, 4310, 0.3, 0.2], ['w', 3750, 4080, 0.3, 0.2], ['w', 3330, 3680, 0.2, 0]],
  },
  {
    id: 'baea', name: 'Bald Eagle', sci: 'Haliaeetus leucocephalus', group: { nest: 1, pass: 1, winter: 1, big: 4, src: 'm' }, home: 'water', resident: true,
    nest: 'platform', terr: null, req: 'bigWater', needs: 'A platform or a great old tree, with six hexes of open water within 3.',
    diet: { [FISH]: 1, [PREY]: 0.3 },
    range: 6, clutch: 2, broods: 1, perChick: 6, size: 5, song: 1, pts: 10, cost: 24, rarity: 0.35, minYear: 1, rare: 2, winterSong: 1, spacing: 6,
    power: 'eyrie', powerName: 'Eyrie', powerText: 'No ground within 2 hexes of its nest can be staked. It fishes 6 hexes out.',
    fact: 'Its nest is among the largest any bird builds, added to year after year. The largest on record weighed two tons when it fell.',
    c1: '#3a2c22', c2: '#2c2019', c3: '#f6f4ee',
    art: { L: 2.1, shape: 'raptor', tilt: -0.95, back: '#3a2c22', belly: '#33261d', head: '#f6f4ee', wing: '#2c2019', tail: '#f6f4ee', beak: 'hook', beakLen: 26, beakC: '#eebf2a', tailLen: 38, eyeC: '#f0d848', legC: '#eebf2a', headR: 1.05, marks: [], perch: 'post' },
    voice: [['w', 2340, 2160, 0.1, 0.045], ['w', 2440, 3050, 0.065, 0.055], ['w', 2340, 2250, 0.075, 0.075], ['w', 2300, 2340, 0.06, 0.04], ['b', 3020, 2180, 0.05, 0.11], ['b', 2230, 2060, 0.04, 0.1], ['w', 2480, 2300, 0.03, 0.1], ['w', 2480, 2390, 0.03, 0]],
  },
  // Arrive unasked, from the lawns and the roofs.
  {
    id: 'eust', name: 'European Starling', sci: 'Sturnus vulgaris', group: { nest: 4, pass: 7, winter: 9, big: 80, src: 'm' }, home: 'edge', resident: true, invader: true,
    nest: 'usurp', terr: null, req: 'nearLawn', needs: 'A woodpecker hole or a big box within 5 hexes of lawn.',
    diet: { [INSECT]: 1 }, lawnOnly: true,
    range: 5, clutch: 5, broods: 2, perChick: 1.5, size: 2, song: 0, pts: 0, cost: 0, rarity: 0,
    power: 'usurp', powerName: 'Squatter', powerText: 'Takes woodpecker holes and big boxes within 5 hexes of lawn and feeds on the lawn. Take the lawn away and it starves out. It cannot fit a small nest box.',
    fact: 'A hundred were released in New York City in 1890. It feeds by probing open ground, and it competes with native birds for nest holes.',
    c1: '#2a2a3a', c2: '#1e1e2a', c3: '#2a3a36',
    art: { L: 1.0, shape: 'song', tilt: -0.35, back: '#2a2440', belly: '#22302e', head: '#2a3a36', wing: '#3a2e22', tail: '#1c1c22', beak: 'dagger', beakLen: 22, beakC: '#e8c83a', tailLen: 20, legC: '#c98a6a', marks: [['speckle', '#e8e0c8']], perch: 'ground' },
    voice: [['w', 6700, 8040, 0.36, 0.12], ['n', 6200, 6200, 0.035, 0.1], ['w', 6190, 7920, 0.3, 0.1], ['n', 6280, 6280, 0.03, 0]],
  },
  {
    id: 'hosp', name: 'House Sparrow', sci: 'Passer domesticus', group: { nest: 3, pass: 5, winter: 5, big: 20, src: 'm' }, home: 'edge', resident: true, invader: true,
    nest: 'boxsquat', terr: null, req: 'nearPave2', needs: 'A nest box within 2 hexes of a building.',
    diet: { [SEED]: 1 }, lawnOnly: true,
    range: 2, clutch: 5, broods: 2, perChick: 1.2, size: 2, song: 0, pts: 0, cost: 0, rarity: 0,
    power: 'boxsquat', powerName: 'Box thief', powerText: 'Moves into nest boxes within 2 hexes of a building. Keep boxes away from roofs.',
    fact: 'A hundred birds from England were released in Brooklyn in 1851. It lives where people do, and it evicts native birds from their nests.',
    c1: '#8a6a4a', c2: '#6a4e34', c3: '#8a8e92',
    art: { L: 0.82, shape: 'song', tilt: -0.3, back: '#8f6238', belly: '#cfc9bc', head: '#8a4a26', wing: '#7a5230', tail: '#5e4630', beak: 'cone', beakLen: 13, beakC: '#22201e', tailLen: 30, marks: [['cap', '#878b90'], ['bib', '#1c1a18'], ['cheek', '#d8d4c8'], ['wingbars', '#f0ece0'], ['backstreak', '#2e2014']], perch: 'ground' },
    voice: [['w', 5040, 5460, 0.13, 0.2], ['b', 4240, 2860, 0.16, 0.2], ['w', 5250, 3350, 0.2, 0]],
  },
];

// How long a bird sits and how long it keeps its young, and which parent does each: [incubation days, days to fledging,
// care, sources] from data/lifehistory.json. Care is two letters, who incubates then who feeds the young: f the female,
// m the male, p both. A bird missing from the tables has its relatives' figures, and sources says so.
export function withLife(def, v) {
  if (!v) return def;
  def.life = { inc: v[0], fl: v[1], sits: v[2][0], feeds: v[2][1], src: v[3] };
  return def;
}
// A bird that hunts birds (data/predation.json, from the Avian Diet Database): [share of its diet that is birds; prey mass at
// the 10th, 50th and 90th percentile of what it was recorded eating, as a fraction of its own mass; diet analyses; source].
// Birds take that share of its diet, and the rest of what it eats keeps its old weights.
const withBirds = (diet, share) => {
  if (!diet) return diet;
  const d = {};
  for (const f in diet) if (diet[f] * (1 - share) >= 0.05) d[f] = +(diet[f] * (1 - share)).toFixed(2);
  d[BIRD] = share;
  return d;
};
export function withAvi(def, v, mass) {
  def.mass = mass;
  if (!v) return def;
  def.avi = { share: v[0], lo: v[1], med: v[2], hi: v[3], n: v[4], src: v[5] };
  def.diet = withBirds(def.diet, v[0]);
  if (def.winterDiet) def.winterDiet = withBirds(def.winterDiet, v[0]);
  return def;
}
// The game's nest takes days, not weeks: its time is the real time's square root, scaled so a songbird's twelve days of
// eggs and twelve in the nest are the game's 0.7 and 1.1 days. The order of who is quick and who is slow is the real one;
// the spread is narrowed so an eagle's eleven weeks can still be lived in a game spring.
export const incDays = (def) => (def.life ? Math.min(1.6, Math.max(0.45, 0.7 * Math.sqrt(def.life.inc / 12))) : 0.7);
export const nestDays = (def) => (def.life ? Math.min(3.2, Math.max(0.6, 1.1 * Math.sqrt(def.life.fl / 12))) : 1.1);

// The birds in play. These three are live bindings: setRoster swaps them for a place's own list.
// drawn to scale from their measurements, like every other bird
for (const d of CLASSIC) { const v = MEASURES[d.sci]; d.art.mm = { mass: v[0], beak: v[1], bdepth: v[2], tarsus: v[3], wing: v[4], tail: v[5], hwi: v[6] }; withLife(d, LIFE[d.sci]); withAvi(d, AVI[d.sci], v[0]); }
// jays and crows rob nests: corvids made 136 of 1,764 nest robberies on camera across North America (DeGregorio et al. 2016)
for (const d of CLASSIC) if (d.id === 'blja') d.raider = true;
export let SPECIES = CLASSIC, SP = {}, NATIVES = [];
export function setRoster(list) {
  SPECIES = list; SP = {};
  SPECIES.forEach((s, i) => { s.idx = i; SP[s.id] = s; });
  NATIVES = SPECIES.filter((s) => !s.invader);
}
setRoster(CLASSIC);

// What the ground is called here. The nine kinds stay the same everywhere; a biome gives the wild ones its own words.
const TERRAIN0 = TERRAIN.map((t) => t.name);
export function setGroundNames(names, lawn) {
  TERRAIN.forEach((t, i) => { t.name = (names && names[i]) || TERRAIN0[i]; });
  if (lawn) TERRAIN[T.LAWN].name = lawn;
}

export const NEST_WORD = {
  nook: 'any nook', shrub: 'in a shrub', cavS: 'small cavity', cavL: 'large cavity', excav: 'digs its own hole',
  canopy: 'in the canopy', ground: 'on the ground', bare: 'a scrape on bare ground', structure: 'on a building',
  reed: 'in the reeds', rookery: 'treetop colony', bank: 'a burrow in a bank', platform: 'a platform of sticks',
  usurp: 'someone else\'s hole', boxsquat: 'someone else\'s box',
};

export const TOOLS = [
  { id: 'sow', name: 'Sow meadow', cost: 3, days: 0.5, group: 'land', text: 'Bare ground becomes meadow in half a day.' },
  { id: 'thicket', name: 'Plant thicket', cost: 5, days: 1, group: 'land', text: 'Bare ground or meadow becomes thicket in a day.' },
  { id: 'grove', name: 'Plant woods', cost: 8, days: 2, group: 'land', text: 'Bare ground, meadow or thicket becomes young woods in two days.' },
  { id: 'flood', name: 'Flood', cost: 6, days: 1, group: 'land', text: 'Open ground touching water or marsh becomes marsh. Marsh becomes open water.' },
  { id: 'burn', name: 'Burn', cost: 4, days: 0, group: 'land', text: 'Meadow or thicket burns back to fresh meadow, richer for two years. Fire spreads in summer and autumn and destroys any nest it reaches. Winter is the safe season.' },
  { id: 'boxS', name: 'Nest box', cost: 4, days: 0, group: 'build', text: 'A small cavity on a post. Starlings cannot fit, but house sparrows take boxes near buildings. On cold nights it is a roost.' },
  { id: 'boxL', name: 'Big box', cost: 6, days: 0, group: 'build', text: 'A large cavity, for wood ducks, owls and kestrels. Starlings fit it too, where there is lawn in reach.' },
  { id: 'platform', name: 'Platform', cost: 8, days: 0, group: 'build', text: 'A pole with a platform, for ospreys and eagles.' },
  { id: 'rewild', name: 'Take up lawn', cost: 6, cost2: 14, days: 1, group: 'hold', text: 'Lawn or built ground touching wild land goes back to bare ground in a day. Built ground costs more, and each one costs a little more than the last.' },
  { id: 'easement', name: 'Easement', cost: 12, days: 0, group: 'hold', text: 'This hex can never be staked. Each one costs 1 more than the last.' },
  { id: 'alarm', name: 'Alarm call', cost: 2, days: 0, group: 'hold', text: 'Every cat within 2 hexes runs home, and none comes back there for a day.' },
];
export const TOOL = {};
TOOLS.forEach((t) => { TOOL[t.id] = t; });

export const RANKS = [
  [0, 'A quiet field'],
  [300, 'A hedgerow'],
  [700, 'A covert'],
  [1200, 'A sanctuary'],
  [1800, 'A refuge'],
  [2500, 'A great flyway'],
];
