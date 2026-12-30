// What a direction means. "More reeds along the creek and make it dawn" becomes two orders. No model, only a small ear for
// a small set of things, so it answers at once. What it can't follow it says so, and that line goes to the crew.
export const KINDS = {
  reeds: /\b(reeds?|reads?|weeds?|cat ?tails?|rushes|sedges?|cord ?grass)\b/, grass: /\b(grass(es)?|meadow)\b/, trees: /\b(trees?|oaks?|willows?|woods|forest)\b/,
  stones: /\b(stones?|rocks?|boulders?)\b/, flowers: /\b(flowers?|wild ?flowers?|blooms?|blossoms?|poppies|daisies)\b/, lilies: /\b(lil(y|ies)|lotus(es)?|lily ?pads?)\b/,
  herons: /\b(herons?|egrets?|herring)\b/, birds: /\b(birds?|flock|swallows?|geese|starlings?)\b/, fireflies: /\b(fire ?fl(y|ies)|lightning bugs?)\b/,
};
const COUNT = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, twenty: 20, fifty: 50, hundred: 100 };
const LIGHT = [['dawn', /\b(dawn|sun ?rise|morning|daybreak|first light)\b/], ['day', /\b(noon|mid ?day|day ?light|day ?time|afternoon|broad day|sunny)\b/], ['dusk', /\b(dusk|sun ?set|evening|golden hour|twilight)\b/], ['night', /\b(night|midnight|moon ?light|moon ?rise|moon|stars|dark)\b/]];
const GONE = /\b(no|none|remove|clear|lose|without|get rid of|take (out|away)|strike|kill|cut)\b/, FEWER = /\b(fewer|less|thin|not so (many|much)|too (many|much))\b/;
const UP = /\b(taller|bigger|larger|longer|higher)\b/, DOWN = /\b(shorter|smaller|lower)\b/, LOTS = /\b(lots|many|much|way|loads|tons|thick|plenty)\b/;

function where(s) {
  if (/\b(there|that (spot|place|bank|side)|right here|here|in front of me)\b/.test(s)) return 'there';
  if (/\b(left)\b/.test(s)) return 'left'; if (/\b(right)\b/.test(s)) return 'right'; if (/\bbehind\b/.test(s)) return 'behind';
  if (/\b(every ?where|all over|all around)\b/.test(s)) return 'everywhere'; if (/\b(hills?|hillsides?|ridge|slopes?|distance|far)\b/.test(s)) return 'hills';
  if (/\bin(to)? the (water|creek|creak|stream|river)\b/.test(s)) return 'water'; if (/\b(creek|creak|crick|stream|river|water|banks?|shore|edge)\b/.test(s)) return 'creek';
  return null;
}
function count(s) {
  if (/\ba (whole )?(flock|patch|clump|stand|bed|field|swarm|grove|bunch|cluster|row|cloud)\b/.test(s)) return null; if (/\bpair\b/.test(s)) return 2;
  const digits = s.match(/\b\d{1,4}\b/); if (digits) return +digits[0]; if (/\ba (few|couple)\b|\bsome\b/.test(s)) return 'few'; if (/\bdozen\b/.test(s)) return 12;
  for (const w of s.split(' ')) if (Object.hasOwn(COUNT, w) && !(w === 'a' && /\ba (lot|bunch|bit|little)\b/.test(s))) return COUNT[w];
  return LOTS.test(s) ? 'lots' : null;
}

const plain = words => words.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim(), clauses = text => text.split(/\s*\b(?:and then|and|then|also|plus)\b\s*/).filter(Boolean);

// The things agents have brought teach the ear their names, and the words for what they can do. "Put out" also hears "put them out".
const ears = new WeakMap(), ear = t => { if (!ears.has(t)) { const any = l => new RegExp(`\\b(${[...new Set(l)].sort((a, b) => b.length - a.length).map(w => w.replace(/ /g, '(?: \\w+){0,3}? ')).join('|')})\\b`); ears.set(t, { name: new RegExp(`\\b(${[...new Set([t.name, t.plural, ...t.words, ...t.words.map(w => `${w}s`)])].sort((a, b) => b.length - a.length).join('|')})\\b`), many: new RegExp(`\\b(${[t.plural, ...t.words.map(w => `${w}s`)].join('|')}|them|all|every)\\b`), does: t.does.map(d => any(d.words)) }); } return ears.get(t); };
const named = (s, shelf) => shelf.map(t => [t, s.match(ear(t).name)?.[0].length || 0]).filter(([, n]) => n).sort((a, b) => b[1] - a[1])[0]?.[0], doing = (t, s) => ear(t).does.findIndex(d => d.test(s));
export const asks = words => /\bwhat ?'?s (that|this|it|there)\b|\bwhat (is|are|does) (that|this|it|those|these|there)\b/.test(plain(words));

/** A sentence to a list of orders, plus the pieces nobody here could follow. shelf: the things agents have brought. */
export function parse(words, shelf = []) {
  const text = plain(words), orders = [], lost = []; let last = null;
  if (/^(undo|un ?do that|take (that|it) back|go back|never ?mind|put (it|that) back|scratch that)\b/.test(text)) return { orders: [{ do: 'undo' }], lost };
  for (const s of clauses(text)) {
    const mine = named(s, shelf), act = mine ? doing(mine, s) : -1, n = orders.length, gone = GONE.test(s), fewer = FEWER.test(s), kind = mine?.name ?? Object.keys(KINDS).find(k => KINDS[k].test(s)), place = where(s), size = UP.test(s) ? 1.45 : DOWN.test(s) ? .65 : 0;
    const amount = () => gone ? 0 : fewer ? .5 : LOTS.test(s) ? 2 : 1;
    if (act >= 0) orders.push({ do: 'act', kind, does: act, n: count(s) ?? (ear(mine).many.test(s) ? null : 1), where: place });
    else if (/\bup (a|the|that|this) tree\b/.test(s)) orders.push({ do: 'crane', to: 1 });
    else if (/\b(tide|flood|drain)\b/.test(s) || /\b(water|creek|creak|river|stream)\b/.test(s) && !kind && (size || /\b(raise|lower|deeper|shallower|rise|drop)\b/.test(s))) orders.push({ do: 'water', by: /\b(low|lower|drain|shallower|drop|down)\b/.test(s) ? -1 : 1 });
    else if (kind) { const o = size ? { do: 'size', kind, by: size, where: place } : gone || fewer ? { do: 'less', kind, share: gone ? 1 : .55, where: place } : { do: 'more', kind, n: count(s), where: place }; orders.push(o); }
    else if (/\b(mist|misty|fog|foggy|haze|hazy)\b/.test(s)) orders.push({ do: 'mist', to: amount() });
    else if (/\b(wind|windy|breeze|breezy|blow|gust|still|calm)\b/.test(s)) orders.push({ do: 'wind', to: /\b(still|calm)\b/.test(s) ? 0 : amount() });
    else if (/\b(rain|raining|rainy|storm|drizzle)\b/.test(s)) orders.push({ do: 'rain', to: /\bstop\b/.test(s) ? 0 : amount() });
    else if (/\b(crane up|lift me|higher|up high)\b/.test(s)) orders.push({ do: 'crane', to: 1 });
    else if (/\b(crane down|back down|set me down|lower|down)\b/.test(s)) orders.push({ do: 'crane', to: 0 });
    else { const l = LIGHT.find(([, r]) => r.test(s)); if (l) orders.push({ do: 'light', to: l[0] });
      else if (/\b(take me|walk|go|move|closer|forward)\b/.test(s)) orders.push({ do: 'walk' }); }
    if (orders.length === n && shelf.length) { // "light them", or "ring it" when only one thing here rings
      const was = shelf.find(t => t.name === last?.kind), can = was && doing(was, s) >= 0 ? [was] : shelf.filter(t => doing(t, s) >= 0); if (can.length === 1) orders.push({ do: 'act', kind: can[0].name, does: doing(can[0], s), n: count(s) ?? (/\b(it|that|this)\b/.test(s) ? 1 : null), where: place });
    }
    // "taller", "more of them", "over there too": the same thing again
    if (orders.length === n && last?.kind && (size || gone || fewer || place || /\b(more|again|them|those|it)\b/.test(s))) orders.push(size ? { do: 'size', kind: last.kind, by: size, where: place || last.where } : gone || fewer ? { do: 'less', kind: last.kind, share: gone ? 1 : .55, where: place || last.where } : { do: 'more', kind: last.kind, n: count(s), where: place || last.where });
    if (orders.length > n) last = orders.at(-1); else lost.push(s);
  }
  return { orders, lost };
}

// Who should hear it. With a crew listening, the ear only keeps what it's sure of: "more reeds" is its own, but "a stone bridge
// with ivy" isn't more stones. If a word is left over that the ear doesn't know, that piece goes to the crew.
const SMALL = new Set("a an the some any more few couple lot lots many much of pair dozen flock patch clump stand bed field swarm grove bunch cluster row cloud put place plant add give bring make made let let's lets me us i i'd we want would like need have get show please now ok okay can could you in on at to into onto up down out off by along near next beside around over all every where everywhere here there right left behind front side that this those these them they it its is are be should with for from bank banks spot tall taller big bigger little small smaller short shorter lower higher long longer high low large larger huge tiny thick thin very really bit way less fewer no none remove clear lose without rid take away strike kill cut back one two three four five six seven eight nine ten twelve twenty fifty hundred again too turn set go walk move closer forward".split(' '));
const OWN = new RegExp([...Object.values(KINDS), ...LIGHT.map(l => l[1]), GONE, FEWER, UP, DOWN, LOTS, /\b(creek|creak|crick|stream|river|water|shore|edge|hills?|hillsides?|ridge|slopes?|distance|far|tide|flood|drain|raise|deeper|shallower|rise|drop|light|time)\b/, /\b(mist|misty|fog|foggy|haze|hazy|wind|windy|breeze|breezy|blow|gust|still|calm|rain|raining|rainy|storm|drizzle|stop|crane|lift)\b/].map(r => r.source).join('|'), 'g');
export function share(words, shelf = []) {
  const text = plain(words), mine = [], crew = []; if (/^((hey|ok|okay) )?crew\b/.test(text)) return { mine: '', crew: text.replace(/^((hey|ok|okay) )?crew\b ?/, '') };
  for (const s of clauses(text)) { const sofar = [...mine, s].join(' and '), before = mine.length ? parse(mine.join(' and '), shelf).orders.length : 0, t = named(s, shelf); let left = s; if (t) for (const e of [ear(t).name, ...ear(t).does]) left = left.replace(e, ' '); left = left.replace(OWN, ' ').split(' ').filter(w => w && !SMALL.has(w) && !/^\d+$/.test(w));
    const p = parse(sofar, shelf); (p.orders.length > before && (!left.length || p.orders.at(-1).do === 'act' || p.orders[0].do === 'undo') ? mine : crew).push(s); }
  return { mine: mine.join(' and '), crew: crew.join(' and ') };
}
