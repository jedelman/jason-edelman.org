// The field guide that fills itself in. Every bird on this place's lists has a page; a page fills in as the bird
// shows itself on the land: first seen, then heard singing at dawn, then nesting, then raising young. The book holds
// no state of its own: it is read off the sim's events, so a kept land's book comes out the same from its replay.

export const STAGES = ['seen', 'heard', 'nested', 'fledged'];
// how a bird was first seen, in words for its page ("first seen 12 April, flying over")
export const HOW = { overhead: 'flying over', settled: 'coming down to nest', winter: 'a winter guest', passing: 'passing through', hunting: 'hunting over the land' };

export function createBook() {
  return { pages: new Map(), counts: { seen: 0, heard: 0, nested: 0, fledged: 0 } };
}

// Read one event. Returns what it added to the book: [{ def, stage, t, how }], empty if nothing new.
export function observe(book, e) {
  const out = [];
  const mark = (def, stage, how) => {
    if (!def || def.id == null) return;
    let pg = book.pages.get(def.id);
    if (!pg) { pg = { def }; book.pages.set(def.id, pg); }
    // each part of a page fills in on its own, and any of them means the bird has been seen
    const st = stagesFor(def);
    if (!st.includes(stage)) return;
    const fill = (s) => { if (pg[s] != null) return; pg[s] = e.t; book.counts[s]++; if (s === 'seen') pg.how = how; out.push({ def, stage: s, t: e.t, how: pg.how }); };
    fill('seen'); fill(stage);
  };
  switch (e.type) {
    case 'offer': mark(e.offer.def, 'seen', 'overhead'); break;
    case 'settle': mark(e.pair.def, 'seen', 'settled'); break;
    case 'guests': for (const d of e.defs || []) mark(d, 'seen', 'winter'); break;
    case 'passage': for (const d of e.defs || []) mark(d, 'seen', 'passing'); break;
    case 'stoop': mark(e.pair.def, 'seen', 'hunting'); break;
    case 'sing': mark(e.pair.def, 'heard', 'settled'); break;
    case 'lay': mark(e.pair.def, 'nested', 'settled'); break;
    case 'fledge': mark(e.pair.def, 'fledged', 'settled'); break;
  }
  return out;
}
// the stages a bird's page has: a guest only visits; a brought-in bird is not heard in the chorus
export const stagesFor = (def) => (def.guest ? ['seen'] : def.invader ? ['seen', 'nested', 'fledged'] : STAGES);
// how much of a page is filled in: 0 to 1
export const fillOf = (pg) => (!pg ? 0 : stagesFor(pg.def).filter((s) => pg[s] != null).length / stagesFor(pg.def).length);

// Every bird that could have a page on this land, in sections: the nesting birds, the introduced ones, the winter
// guests, and the birds passing through or straying in.
export function rosterOf(species, place) {
  const nest = species.filter((d) => !d.invader), intro = species.filter((d) => d.invader);
  return [
    { id: 'nest', name: 'Nesting here', defs: nest },
    { id: 'intro', name: 'Brought here', defs: intro },
    ...(place ? [{ id: 'winter', name: 'Winter guests', defs: place.winter }, { id: 'passing', name: 'Passing through, and strays', defs: place.passing }] : []),
  ].filter((s) => s.defs.length);
}
