// Dawn Chorus: the fifteen biomes. One entry per Level I ecological region of North America
// (Commission for Environmental Cooperation, 1997). The words for the ground follow that report's
// description of each region's vegetation; the proportions are the game's own. See SOURCES.md.
//
// names: what the seven kinds of wild ground are called here, in the order
//        [open water, marsh, bare ground, meadow, thicket, young woods, old woods]
// mix:   the share of wild land each starts with, same order
// mild:  0 = a winter that starves, 1 = no winter to speak of
// climax: where succession stops. 4 = thicket (no trees grow here unaided), 6 = old woods
// trees: 'none' (woods cannot be planted), 'wet' (only beside water), 'any'
// look:  how the renderer draws it

const W8 = ['Open water', 'Marsh', 'Bare ground', 'Meadow', 'Thicket', 'Young woods', 'Old woods'];

export const BIOMES = {
  1: {
    name: 'Arctic Cordillera', says: 'Ice-fields and bare rock, with herbs and low shrubs in the sheltered valleys and along the coast.',
    names: ['Meltwater', 'Wet sedge', 'Rock and ice', 'Herb tundra', 'Dwarf shrub', null, null],
    mix: [0.1, 0.03, 0.55, 0.24, 0.08, 0, 0], mild: 0, chorus: 1.6, climax: 4, trees: 'none', town: 0.45, lawn: 'Graded ground',
    look: { snow: true, fall: false, evergreen: false, pal: { 2: ['#aab0b4', '#a3a8aa', '#a8aaa8', '#e4e8ec'], 3: ['#9aa878', '#93a866', '#b09a5a', '#dfe3e2'], 4: ['#7d8f5e', '#73894f', '#a5683a', '#c9c8c0'] } },
  },
  2: {
    name: 'Tundra', says: 'Treeless ground: dwarf birch, willow and heath among herbs and lichen, with sedge and moss in the wet low places.',
    names: ['Tundra pond', 'Sedge wetland', 'Gravel', 'Tundra', 'Dwarf birch and willow', null, null],
    mix: [0.17, 0.18, 0.1, 0.4, 0.15, 0, 0], mild: 0, chorus: 1.6, climax: 4, trees: 'none', town: 0.45, lawn: 'Graded ground',
    look: { snow: true, fall: false, evergreen: false, pal: { 3: ['#a5ae72', '#9bb062', '#b98f4a', '#e2e4e0'], 4: ['#7f9458', '#6f8a48', '#b0603a', '#c6c4bc'] } },
  },
  3: {
    name: 'Taiga', says: 'Lakes, bogs and open spruce woods over lichen, thinning northward into tundra.',
    names: ['Lake', 'Bog and fen', 'Bare ground', 'Sedge meadow', 'Willow and alder', 'Open spruce woods', 'Old spruce'],
    mix: [0.15, 0.15, 0.04, 0.08, 0.16, 0.34, 0.08], mild: 0, climax: 6, trees: 'any', town: 0.6,
    look: { snow: true, fall: false, evergreen: true, pal: { 5: ['#3d7a52', '#32704a', '#346c48', '#3f6a52'], 6: ['#2b6244', '#24583c', '#26563a', '#30523f'] } },
  },
  4: {
    name: 'Hudson Plain', says: 'A wet plain of sedge, moss and lichen, with black spruce and tamarack on the drier ridges.',
    names: ['Pond', 'Fen and bog', 'Bare ground', 'Sedge meadow', 'Willow thicket', 'Spruce and tamarack', 'Old spruce'],
    mix: [0.15, 0.4, 0.04, 0.1, 0.13, 0.15, 0.03], mild: 0, climax: 6, trees: 'any', town: 0.5,
    look: { snow: true, fall: false, evergreen: true, pal: { 5: ['#3d7a52', '#32704a', '#346c48', '#3f6a52'], 6: ['#2b6244', '#24583c', '#26563a', '#30523f'] } },
  },
  5: {
    name: 'Northern Forests', says: 'More than four-fifths forest: spruce, pine, fir and tamarack, with birch, aspen and maple toward the south, and bedrock showing through.',
    names: ['Lake', 'Bog', 'Bedrock', 'Clearing', 'Thicket', 'Mixed woods', 'Old forest'],
    mix: [0.16, 0.08, 0.04, 0.06, 0.12, 0.41, 0.13], mild: 0, climax: 6, trees: 'any', town: 0.8,
    look: { snow: true, fall: true, evergreen: false, pal: { 5: ['#3b8048', '#2f733c', '#b8762c', '#6d6a5c'], 6: ['#2a6640', '#225a36', '#8d5e2a', '#4c5448'] } },
  },
  6: {
    name: 'Northwestern Forested Mountains', says: 'Conifer forest on the slopes, herbs and shrubs above the trees, sagebrush in the dry valleys.',
    names: ['Mountain lake', 'Wet meadow', 'Rock and scree', 'Mountain meadow', 'Sagebrush', 'Conifer forest', 'Old growth'],
    mix: [0.05, 0.03, 0.14, 0.14, 0.14, 0.36, 0.14], mild: 0, climax: 6, trees: 'any', town: 0.8,
    look: { snow: true, fall: false, evergreen: true, pal: { 2: ['#a9a59c', '#a6a198', '#a39e95', '#dcdcda'], 4: ['#8a9a72', '#839670', '#8f9468', '#b9b9a8'], 5: ['#356f4c', '#2c6644', '#2e6242', '#3a6450'], 6: ['#265a40', '#1f5138', '#215036', '#2c4e40'] } },
  },
  7: {
    name: 'Marine West Coast Forest', says: 'Coastal rain forest of cedar, hemlock, fir and spruce, many of the trees very large and very old.',
    names: ['Inlet', 'Tidal marsh', 'Bare ground', 'Clearing', 'Thicket', 'Conifer forest', 'Old growth'],
    mix: [0.14, 0.05, 0.04, 0.06, 0.11, 0.38, 0.22], mild: 0.3, climax: 6, trees: 'any', town: 1,
    look: { snow: false, fall: false, evergreen: true, pal: { 5: ['#2f7248', '#286a40', '#2a663e', '#33644a'], 6: ['#205a3a', '#1a5034', '#1c4e32', '#264c3a'] } },
  },
  8: {
    name: 'Eastern Temperate Forests', says: 'A dense canopy of tall broadleaf trees and conifers: beech and maple, oak and hickory, pine in the south.',
    names: W8,
    mix: [0.12, 0.07, 0.07, 0.15, 0.18, 0.31, 0.1], mild: 0, climax: 6, trees: 'any', town: 1,
    look: { snow: true, fall: true, evergreen: false, pal: {} },
  },
  9: {
    name: 'Great Plains', says: 'Once grassland from edge to edge: short-grass prairie in the west, mixed-grass in the middle, tall-grass in the wetter east.',
    names: ['Pond and creek', 'Prairie marsh', 'Bare ground', 'Prairie', 'Thicket', 'Riverside woods', 'Old riverside woods'],
    mix: [0.05, 0.08, 0.07, 0.62, 0.09, 0.07, 0.02], mild: 0, climax: 6, trees: 'any', town: 0.9,
    look: { snow: true, fall: true, evergreen: false, pal: { 3: ['#a9c268', '#a5b552', '#cdb058', '#ddd3ae'] } },
  },
  10: {
    name: 'North American Deserts', says: 'Low shrubs and grasses: sagebrush in the Great Basin, creosote bush in the Mojave, cactus and paloverde in the Sonoran.',
    names: ['Spring and wash', 'Desert marsh', 'Bare desert', 'Desert grassland', 'Desert scrub', 'Riverside woods', 'Old riverside woods'],
    mix: [0.02, 0.02, 0.38, 0.12, 0.38, 0.06, 0.02], mild: 0.3, climax: 4, trees: 'wet', town: 0.8,
    look: { snow: false, fall: false, evergreen: false, pal: { 2: ['#d2b48a', '#d0b084', '#cbab80', '#cfb690'], 3: ['#bdb878', '#c2b26a', '#c9ac62', '#cdbb88'], 4: ['#8f9a62', '#8a945c', '#959058', '#9a9670'], 5: ['#5d9048', '#528a40', '#8c9a44', '#857c60'], 6: ['#477a3e', '#3f7238', '#768840', '#6d6a54'] } },
  },
  11: {
    name: 'Mediterranean California', says: 'Chaparral, a mostly evergreen shrub cover, with patches of oak woodland and grassland.',
    names: ['Open water', 'Marsh', 'Bare ground', 'Grassland', 'Chaparral', 'Oak woodland', 'Old oaks'],
    mix: [0.06, 0.04, 0.08, 0.22, 0.34, 0.2, 0.06], mild: 0.35, climax: 6, trees: 'any', town: 1.1,
    look: { snow: false, fall: false, evergreen: true, pal: { 3: ['#a8c060', '#cdb65a', '#d2b45c', '#a9bc68'], 4: ['#5f8a4a', '#56804a', '#5a7c46', '#5d8648'], 5: ['#4a7c44', '#43743e', '#46703c', '#4a7842'], 6: ['#386a3a', '#326234', '#345e32', '#386636'] } },
  },
  12: {
    name: 'Southern Semiarid Highlands', says: 'Grassland, with mesquite and acacia scrub, and oak and juniper at the foot of the sierras.',
    names: ['Open water', 'Marsh', 'Bare ground', 'Grassland', 'Mesquite scrub', 'Oak woods', 'Old oaks'],
    mix: [0.03, 0.02, 0.17, 0.36, 0.26, 0.13, 0.03], mild: 0.4, climax: 6, trees: 'any', town: 0.9,
    look: { snow: false, fall: false, evergreen: true, pal: { 2: ['#cfb48c', '#cdb086', '#c8ab82', '#ccb48e'], 3: ['#b4c06a', '#a9b85a', '#cdb260', '#cfc08c'], 4: ['#7c9858', '#739050', '#8a8c50', '#8a8a66'] } },
  },
  13: {
    name: 'Temperate Sierras', says: 'Mountain forests of pine and oak, evergreen or deciduous, with cloud forest in places.',
    names: ['Stream', 'Wet meadow', 'Rock', 'Mountain meadow', 'Scrub', 'Pine and oak forest', 'Old pine and oak'],
    mix: [0.03, 0.02, 0.09, 0.12, 0.15, 0.45, 0.14], mild: 0.45, climax: 6, trees: 'any', town: 0.9,
    look: { snow: false, fall: false, evergreen: true, pal: { 5: ['#3a7a4a', '#327244', '#356e42', '#3a724a'], 6: ['#2a643e', '#245a38', '#265836', '#2c5c3c'] } },
  },
  14: {
    name: 'Tropical Dry Forests', says: 'Low forest that drops its leaves in the dry season, four to fifteen metres tall.',
    names: ['River and lagoon', 'Marsh', 'Bare ground', 'Grassland', 'Scrub', 'Low deciduous forest', 'Old forest'],
    mix: [0.05, 0.05, 0.06, 0.12, 0.25, 0.38, 0.09], mild: 0.7, climax: 6, trees: 'any', town: 1,
    look: { snow: false, fall: false, evergreen: false, pal: { 3: ['#a6c860', '#9cc052', '#c4b25a', '#cdbd86'], 5: ['#4a9044', '#3c8438', '#8a9a48', '#9a8c6a'], 6: ['#357838', '#2b6c30', '#6f8840', '#7f765c'] } },
  },
  15: {
    name: 'Tropical Wet Forests', says: 'Evergreen and semideciduous forest thirty metres tall and more, hung with air plants.',
    names: ['River and lagoon', 'Swamp', 'Bare ground', 'Clearing', 'Second growth', 'Evergreen forest', 'Old forest'],
    mix: [0.08, 0.08, 0.02, 0.06, 0.1, 0.4, 0.26], mild: 0.85, climax: 6, trees: 'any', town: 1,
    look: { snow: false, fall: false, evergreen: true, pal: { 4: ['#4f9a48', '#48923f', '#4a8e40', '#4f9645'], 5: ['#2f8640', '#287c38', '#2a7a38', '#2e823c'], 6: ['#1f6c34', '#1a622e', '#1c602e', '#206832'] } },
  },
};

// The land the game shipped with first: one imagined piece of the eastern seaboard near 40 degrees north.
export const CLASSIC_LAND = { classic: true, biome: 8, name: 'Eastern Temperate Forests', names: W8, mild: 0, climax: 6, trees: 'any', town: 1, look: BIOMES[8].look };

// Regions outside Canada, the United States and Mexico come from RESOLVE Ecoregions 2017, which sorts them into
// fourteen world biomes. Each borrows the nearest of the fifteen recipes above; these are the words and shares that
// differ. They are the game's own, not from the CEC report.
const WORLD_BIOME = {
  'Tropical & Subtropical Moist Broadleaf Forests': { says: 'Broadleaf forest of the wet tropics, green the year round.' },
  'Tropical & Subtropical Dry Broadleaf Forests': { says: 'Broadleaf forest of the tropics with a long dry season, when many of the trees stand bare.' },
  'Tropical & Subtropical Coniferous Forests': { says: 'Pine forest of the tropics and subtropics, with oak where it climbs into the mountains.',
    names: ['Stream', 'Wet meadow', 'Rock', 'Grassy clearing', 'Scrub', 'Pine forest', 'Old pine forest'], mild: 0.7 },
  'Tropical & Subtropical Grasslands, Savannas & Shrublands': { says: 'Open country of the tropics: grass and low shrubs, with few trees.',
    names: ['Stream and pond', 'Marsh', 'Bare ground', 'Grassland', 'Shrubland', 'Low woods', 'Old woods'], mix: [0.04, 0.04, 0.12, 0.3, 0.34, 0.13, 0.03] },
  'Flooded Grasslands & Savannas': { says: 'Grassland under water for much of the year, with swamp forest on the higher ground.',
    names: ['Open water', 'Marsh', 'Bare ground', 'Wet grassland', 'Scrub', 'Swamp forest', 'Old swamp forest'], mix: [0.18, 0.4, 0.02, 0.15, 0.1, 0.12, 0.03] },
  'Montane Grasslands & Shrublands': { says: 'Grass and shrubs above the forest, on high tropical mountains.',
    names: ['Stream', 'Bog', 'Rock', 'Mountain grassland', 'Mountain shrubs', 'Mountain woods', 'Old mountain woods'], mix: [0.03, 0.05, 0.15, 0.35, 0.3, 0.1, 0.02], mild: 0.5 },
  'Deserts & Xeric Shrublands': { says: 'Dry shrubland of thorn and cactus.',
    names: ['Pond and lagoon', 'Marsh', 'Bare ground', 'Dry grassland', 'Thorn and cactus scrub', 'Dry woods', 'Old dry woods'], mild: 0.8 },
  Mangroves: { says: 'Mangrove forest along a tropical shore, standing in salt water.',
    names: ['Lagoon', 'Mangrove swamp', 'Mudflat', 'Salt meadow', 'Mangrove scrub', 'Mangrove forest', 'Old mangrove forest'], mix: [0.25, 0.25, 0.06, 0.06, 0.12, 0.2, 0.06] },
};

// The recipe for a place: its biome, with the cold deserts given their own words, and the side the big water lies on.
export function landFor(eco, coast) {
  const b = BIOMES[eco.l1] || BIOMES[8];
  const land = { ...b, biome: eco.l1, names: b.names.slice(), look: { ...b.look }, coast: coast || null };
  if (eco.src === 'resolve') {
    const w = WORLD_BIOME[eco.l1name];
    land.name = eco.l1name; land.own = true;
    if (w) Object.assign(land, w, { names: (w.names || b.names).slice() });
    if (eco.lat < 35) { land.look.snow = false; land.look.fall = false; land.mild = Math.max(land.mild, 0.7); } // no winter to speak of
    return land;
  }
  if (eco.l1 === 10 && eco.code.startsWith('10.1')) { land.names[4] = 'Sagebrush'; land.look.snow = true; land.mild = 0.1; }
  if (eco.l1 === 9 && eco.lat < 30) { land.look.snow = false; land.mild = 0.4; }
  if (eco.l1 === 8 && eco.lat < 32) { land.look.snow = false; land.mild = 0.35; }
  if (eco.l1 === 15 && eco.lat > 24) land.mild = 0.7; // southern Florida
  return land;
}
