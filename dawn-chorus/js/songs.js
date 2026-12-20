// The songs heard: each bird sings a rotation of real recordings, not one best. Jason, 2026-12-20: "There's no best - birds
// change their songs constantly". A pair sings a different one each dawn; the same take is played and drawn.
// The 30 painted birds' recordings are listed in js/songdata.js (SONGS), one file each in songs/. Every other bird with
// recordings is named in MORE, a few birds to a shared file, songs/b/NNN.mp3: the birds of a file are ones that share squares,
// so a place fetches little it has no use for. (One artifact may hold only 512 files; there are 1,483 such birds.) A file is
// fetched the first time one of its birds is asked for.
import { SONGS, MORE } from './songdata.js';
import { DAY } from './data.js';

const groups = MORE ? MORE.split(';').map((g) => g.split('|')) : [];
const fileOf = new Map();
groups.forEach((g, k) => { for (const sci of g) fileOf.set(sci, k); });
export const groupFile = (k) => `songs/b/${String(k).padStart(3, '0')}.mp3`;
// On a real place, which song files are fetched would say which birds live there, and so roughly where the land is. The page
// promises the location is not sent anywhere, so there recordings are fetched only if the player turns them on (main.js).
let allowed = true;
export const allowSongs = (on) => { allowed = !!on; };
export const songsAllowed = () => allowed;
const got = new Map();                       // sci -> its takes, or null while loading, or false if the file would not load
export const fileId = (sci) => sci.toLowerCase().replace(/[^a-z]+/g, '-');
export const hasSongs = (def) => !!def && (!!SONGS[def.sci] || fileOf.has(def.sci));
export const songsOf = (def) => (def && (SONGS[def.sci] || got.get(def.sci))) || null;

// the file: an ID3v2.3 tag holding one PRIV frame, owner "dawn-chorus", whose data is the JSON header
// {b: {sci: [{o, n, v, lead, by, lic, obs, yr}]}}; then every take's MP3 one after another, o and n counted from the tag's end.
// Returns a Map from each bird to its takes.
export function parsePack(ab) {
  const dv = new DataView(ab), u8 = new Uint8Array(ab);
  if (u8[0] !== 0x49 || u8[1] !== 0x44 || u8[2] !== 0x33) throw new Error('no ID3 tag');
  const base = 10 + ((u8[6] << 21) | (u8[7] << 14) | (u8[8] << 7) | u8[9]);
  if (String.fromCharCode(u8[10], u8[11], u8[12], u8[13]) !== 'PRIV') throw new Error('no PRIV frame');
  const len = dv.getUint32(14), start = 20, owner = u8.indexOf(0, start);
  const head = JSON.parse(new TextDecoder().decode(u8.subarray(owner + 1, start + len)));
  return new Map(Object.entries(head.b).map(([sci, ts]) => [sci, ts.map((t, k) => ({ f: `b/${fileId(sci)}-${k + 1}`,
    bytes: ab.slice(base + t.o, base + t.o + t.n), v: t.v, lead: t.lead, by: t.by, lic: t.lic, obs: t.obs, yr: t.yr }))]));
}
export function loadSongs(def) {
  if (!allowed || !def || !fileOf.has(def.sci) || got.has(def.sci) || typeof fetch !== 'function') return;
  const k = fileOf.get(def.sci), birds = groups[k];
  for (const sci of birds) if (!got.has(sci)) got.set(sci, null);
  fetch(groupFile(k)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
    .then((ab) => { const m = parsePack(ab); for (const sci of birds) got.set(sci, m.get(sci) || false); },
      () => { for (const sci of birds) got.set(sci, false); }); // a file that will not load leaves the synth singing
}

const pick = (def, key) => {
  if (!allowed) return null;
  const s = songsOf(def);
  if (!s) { loadSongs(def); return null; }
  return s.length ? s[((key % s.length) + s.length) % s.length] : null;
};
// the take a pair sings at one dawn: the same for the ear and for the sonogram
export const takeFor = (e) => (e.take !== undefined ? e.take : (e.take = pick(e.pair.def, e.pair.id * 31 + Math.floor(e.t / DAY))));
export const anyTake = (def) => pick(def, (Math.random() * 1e6) | 0);
