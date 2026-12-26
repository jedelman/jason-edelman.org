// What the frame owns of her: life, breath, the flask, acorns, what she has eaten, and how the player likes things.
//
// The story isn't here. Where she is, what she holds, who follows her and what is open are the world's (world.js), and
// its log is the save. This is the rest, kept beside it: numbers the machines don't count and shouldn't.
export const KEY = 'greenstone3d-body-v1';
const NEW = () => ({
  life: 100, breath: 100, sips: 3, acorns: 0,
  hearth: 'place/library',  // where she wakes
  honey: 0,                 // honeycombs found: a sip more each
  meal: null,               // what she ate at the last hearth: { food, level }, until she rests or falls
  weeks: 0,                 // one life is one week
  flags: {},                // small things a system wants to remember: flags['finds/nook3'] = 1
  settings: { sound: 0.8, music: 0.6, invertY: false, shake: true, shadows: true },
});

export function makeBody(from, bus) {
  let s = NEW();
  try { const k = JSON.parse(localStorage.getItem(KEY)); if (k && k.from === from) s = { ...s, ...k, flags: { ...k.flags }, settings: { ...s.settings, ...k.settings } }; } catch { /* a new page */ }
  s.from = from;
  const MEAL = { 'food/pasty': 'life', 'food/broth': 'breath', 'food/crumble': 'poise', 'food/cordial': 'sips' };
  const fed = (what) => (s.meal && MEAL[s.meal.food] === what ? 1 + s.meal.level : 0); // 1 to 3 by the recipe
  const b = {
    s,
    get maxLife() { return 100 + 25 * fed('life'); },
    get maxBreath() { return 100 + 20 * fed('breath'); },
    get maxSips() { return 3 + s.honey + fed('sips'); },
    get poise() { return 10 * fed('poise'); },
    get alive() { return s.life > 0; },
    shut: false, // another window has the save (main.js)
    save() { if (!b.shut) try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* a private window */ } },
    flag(k, v) { if (v === undefined) return s.flags[k]; s.flags[k] = v; b.save(); return v; },
    acorns(n, why = '') { s.acorns = Math.max(0, s.acorns + n); bus.emit('acorns', { n, total: s.acorns, why }); b.save(); },
    heal(n) { s.life = Math.min(b.maxLife, s.life + n); },
    /** Whole again: at a hearth, or waking after a fall. */
    rest() { s.life = b.maxLife; s.breath = b.maxBreath; s.sips = b.maxSips; b.save(); },
  };
  s.life = Math.min(b.maxLife, Math.max(1, s.life)); s.breath = b.maxBreath;
  return b;
}
export function forgetBody() { try { localStorage.removeItem(KEY); } catch { /* nothing kept */ } }
