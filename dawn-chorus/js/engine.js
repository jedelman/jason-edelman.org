// Which rules a land grows under. Written by pin.mjs: do not edit ENGINE, HASH or PAST by hand.
export const ENGINE = 'faa490b949f76db80e82246b832076ccf53ebc2c'; // the git commit whose engine files are the ones in js/ now
export const HASH = 'a73cea7c26cfb778c41a8b8d5686b15eede05b6299d3736a5a91603c297e92ae'; // of those files; the site will not build if they have changed since they were pinned
export const PAST = ['594ee40c4784e351f8eead1badcddbd4610f0820']; // earlier engines, each kept whole in engines/<commit>/
// The one land begun before lands were pinned (2026-12-22) says "dc-1". The first pinned engine has the same rules as
// the site had that day (45e83f7), checked by test/pin.mjs.
export const FIRST = '594ee40c4784e351f8eead1badcddbd4610f0820';

export const engineId = (s) => (!s || s === 'dc-1' ? FIRST : s);
export async function loadEngine(commit) {
  if (commit === ENGINE) return import('./replay.js');
  // only a commit in this list is ever loaded: the name comes from a public record that anyone can write
  if (!PAST.includes(commit)) throw new Error('it is kept by a newer version of the game. Reload the page.');
  return import(`../engines/${commit}/replay.js`);
}
