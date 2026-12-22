// The light each bird first sings at. Leopold and Eynon (1961), The Condor 63:269, table 5: the light, in foot-candles,
// at the first daybreak song of 20 species in southern Wisconsin, 1945 to 1948, by month. Here are the clear and
// partly cloudy mornings of May and June, the height of the song season: [N, mean] for each month.
// Leopold's meter read down to 0.012 foot-candle and songs below that were entered as 0.012, so the earliest singers'
// values are upper bounds: Field Sparrow, Yellowthroat, Robin, Song Sparrow and a few others sang in less light still.
export const DAWN_LIGHT = {
  'Phasianus colchicus':     { name: 'Ring-necked Pheasant', may: [5, 0.031], jun: [4, 0.105] },
  'Zenaida macroura':        { name: 'Mourning Dove', may: [18, 0.023], jun: [18, 0.037] },
  'Myiarchus crinitus':      { name: 'Great Crested Flycatcher', may: [6, 0.061], jun: [4, 0.166] },
  'Contopus virens':         { name: 'Eastern Wood-Pewee', may: [2, 0.014], jun: [2, 0.018] },
  'Troglodytes aedon':       { name: 'House Wren', may: [19, 0.039], jun: [19, 0.055] },
  'Dumetella carolinensis':  { name: 'Catbird', may: [9, 0.013], jun: [15, 0.018] },
  'Toxostoma rufum':         { name: 'Brown Thrasher', may: [8, 0.022], jun: [3, 0.095] },
  'Turdus migratorius':      { name: 'Robin', may: [19, 0.015], jun: [17, 0.016] },
  'Sialia sialis':           { name: 'Eastern Bluebird', may: [8, 0.019], jun: [5, 0.016] },
  'Vireo gilvus':            { name: 'Warbling Vireo', may: [3, 2.4], jun: [2, 0.375] },
  'Geothlypis trichas':      { name: 'Yellowthroat', may: [5, 0.012], jun: [1, 0.012] },
  'Sturnella magna':         { name: 'Eastern Meadowlark', may: [4, 0.056], jun: [1, 0.05] },
  'Agelaius phoeniceus':     { name: 'Redwinged Blackbird', may: [3, 0.8], jun: null },
  'Icterus galbula':         { name: 'Baltimore Oriole', may: [7, 0.191], jun: [7, 0.161] },
  'Cardinalis cardinalis':   { name: 'Cardinal', may: [12, 0.033], jun: [15, 0.034] },
  'Passerina cyanea':        { name: 'Indigo Bunting', may: [4, 0.014], jun: [4, 0.022] },
  'Pipilo erythrophthalmus': { name: 'Rufous-sided Towhee', may: [7, 0.014], jun: [4, 0.022] },
  'Spizella passerina':      { name: 'Chipping Sparrow', may: [7, 0.027], jun: [3, 0.019] },
  'Spizella pusilla':        { name: 'Field Sparrow', may: [9, 0.012], jun: [4, 0.015] },
  'Melospiza melodia':       { name: 'Song Sparrow', may: [8, 0.014], jun: [4, 0.014] },
};
// the light at the beginning of civil twilight on clear mornings at Madison: 21 of Leopold's readings fell on that
// minute, and they averaged 0.029 foot-candle (Leopold and Eynon 1961, p. 280)
export const TWILIGHT_FC = 0.029;
// A species' dawn light: the mean of the May and June means on a log scale, weighted by mornings.
export function dawnLight(sci) {
  const r = DAWN_LIGHT[sci];
  if (!r) return null;
  let n = 0, s = 0;
  for (const m of [r.may, r.jun]) if (m) { n += m[0]; s += m[0] * Math.log10(m[1]); }
  return { fc: 10 ** (s / n), n };
}
// How far ahead of the dawn line a bird sings, as a share of the land's width. The line is the beginning of civil
// twilight; a bird that sings at a tenth of that light sings a tenth of the land ahead of it (the game's own scale,
// the same lead it gives a nightjar), one that waits for ten times the light sings that far behind. A bird that is not
// in the table sings as the line reaches it.
export function dawnLead(sci) {
  const L = dawnLight(sci);
  if (!L) return 0;
  // rounded, so that a last-bit difference in Math.log10 between browsers cannot reorder a replayed chorus
  return Math.round(1e4 * Math.max(-0.2, Math.min(0.09, 0.1 * Math.log10(TWILIGHT_FC / L.fc)))) / 1e4;
}
