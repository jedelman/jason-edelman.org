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

/** A sentence to a list of orders, plus the pieces nobody here could follow. */
export function parse(words) {
  const text = words.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim(), orders = [], lost = []; let last = null;
  if (/^(undo|un ?do that|take (that|it) back|go back|never ?mind|put (it|that) back|scratch that)\b/.test(text)) return { orders: [{ do: 'undo' }], lost };
  for (const s of text.split(/\s*\b(?:and then|and|then|also|plus)\b\s*/).filter(Boolean)) {
    const n = orders.length, gone = GONE.test(s), fewer = FEWER.test(s), kind = Object.keys(KINDS).find(k => KINDS[k].test(s)), place = where(s), size = UP.test(s) ? 1.45 : DOWN.test(s) ? .65 : 0;
    const amount = () => gone ? 0 : fewer ? .5 : LOTS.test(s) ? 2 : 1;
    if (/\bup (a|the|that|this) tree\b/.test(s)) orders.push({ do: 'crane', to: 1 });
    else if (/\b(tide|flood|drain)\b/.test(s) || /\b(water|creek|creak|river|stream)\b/.test(s) && !kind && (size || /\b(raise|lower|deeper|shallower|rise|drop)\b/.test(s))) orders.push({ do: 'water', by: /\b(low|lower|drain|shallower|drop|down)\b/.test(s) ? -1 : 1 });
    else if (kind) { const o = size ? { do: 'size', kind, by: size, where: place } : gone || fewer ? { do: 'less', kind, share: gone ? 1 : .55, where: place } : { do: 'more', kind, n: count(s), where: place }; orders.push(o); }
    else if (/\b(mist|misty|fog|foggy|haze|hazy)\b/.test(s)) orders.push({ do: 'mist', to: amount() });
    else if (/\b(wind|windy|breeze|breezy|blow|gust|still|calm)\b/.test(s)) orders.push({ do: 'wind', to: /\b(still|calm)\b/.test(s) ? 0 : amount() });
    else if (/\b(rain|raining|rainy|storm|drizzle)\b/.test(s)) orders.push({ do: 'rain', to: /\bstop\b/.test(s) ? 0 : amount() });
    else if (/\b(crane up|lift me|higher|up high)\b/.test(s)) orders.push({ do: 'crane', to: 1 });
    else if (/\b(crane down|back down|set me down|lower|down)\b/.test(s)) orders.push({ do: 'crane', to: 0 });
    else { const l = LIGHT.find(([, r]) => r.test(s)); if (l) orders.push({ do: 'light', to: l[0] });
      else if (/\b(take me|walk|go|move|closer|forward)\b/.test(s)) orders.push({ do: 'walk' }); }
    // "taller", "more of them", "over there too": the same thing again
    if (orders.length === n && last?.kind && (size || gone || fewer || place || /\b(more|again|them|those|it)\b/.test(s))) orders.push(size ? { do: 'size', kind: last.kind, by: size, where: place || last.where } : gone || fewer ? { do: 'less', kind: last.kind, share: gone ? 1 : .55, where: place || last.where } : { do: 'more', kind: last.kind, n: count(s), where: place || last.where });
    if (orders.length > n) last = orders.at(-1); else lost.push(s);
  }
  return { orders, lost };
}
