// The real sun at a place: when civil twilight begins, sunrise, solar noon. The sunrise equation (the low-precision
// form used by the NOAA solar calculator, good to a minute or two at these latitudes). Times are milliseconds since
// the epoch, UTC. Used only to map the real clock onto the sim's days, never inside a replay.
const RAD = Math.PI / 180, J2000 = 2451545.0, MS_DAY = 86400000;
const julian = (ms) => ms / MS_DAY + 2440587.5;
const fromJulian = (j) => (j - 2440587.5) * MS_DAY;

// The date at a place by its own sun (longitude, not time zone): 'YYYY-MM-DD' for a moment.
export function localDate(ms, lon) {
  const d = new Date(ms + (lon / 15) * 3600000);
  return d.toISOString().slice(0, 10);
}
export const dayNumber = (date) => Math.round(Date.parse(date + 'T00:00:00Z') / MS_DAY);
export const dateOf = (n) => new Date(n * MS_DAY).toISOString().slice(0, 10);

// Solar events on a local date: { noon, dawn (civil twilight begins), rise, set, dusk } in ms. dawn and rise are null
// where the sun never gets that high or never gets that low (the polar summer and winter); see dayStart.
export function sunOn(date, lat, lon) {
  const n = dayNumber(date) + 2440587.5 + 0.5 - J2000 + 0.0008; // days from J2000 to that date's noon, UTC
  const Js = Math.round(n) - lon / 360;
  const M = ((357.5291 + 0.98560028 * Js) % 360 + 360) % 360;
  const C = 1.9148 * Math.sin(M * RAD) + 0.02 * Math.sin(2 * M * RAD) + 0.0003 * Math.sin(3 * M * RAD);
  const L = (M + C + 180 + 102.9372) % 360;
  const Jt = J2000 + Js + 0.0053 * Math.sin(M * RAD) - 0.0069 * Math.sin(2 * L * RAD);
  const sd = Math.sin(L * RAD) * Math.sin(23.4397 * RAD), cd = Math.cos(Math.asin(sd));
  const at = (h) => {
    const c = (Math.sin(h * RAD) - Math.sin(lat * RAD) * sd) / (Math.cos(lat * RAD) * cd);
    if (c < -1 || c > 1) return null;
    const w = Math.acos(c) / RAD / 360;
    return [fromJulian(Jt - w), fromJulian(Jt + w)];
  };
  const r = at(-0.833), t = at(-6);
  return { noon: fromJulian(Jt), dawn: t && t[0], rise: r && r[0], set: r && r[1], dusk: t && t[1] };
}

// The real moment a sim day begins: 45 minutes before civil twilight, so that the dawn line, which crosses the land
// in the first fifth of a sim day, is over the middle of the land as civil twilight begins (Leopold and Eynon's line:
// js/dawnlight.js). Where there is no civil twilight that day, the same hour before solar noon as the year's nearest
// ordinary dawn would give is not known, so the day starts 7 hours before solar noon (the game's choice).
export const CHORUS_MS = 90 * 60000; // the dawn line takes an hour and a half to cross, real time
export function dayStart(date, lat, lon) {
  const s = sunOn(date, lat, lon);
  return (s.dawn ?? s.noon - 7 * 3600000) - CHORUS_MS / 2;
}

// Where the sun stands at a moment: height above the horizon and compass bearing, in radians (bearing from north,
// clockwise). The same low-precision solar position as sunOn. Drawn in the walk (js/walkgl.js); never in a replay.
export function sunAt(ms, lat, lon) {
  const d = julian(ms) - J2000;
  const M = ((357.5291 + 0.98560028 * d) % 360 + 360) % 360;
  const C = 1.9148 * Math.sin(M * RAD) + 0.02 * Math.sin(2 * M * RAD) + 0.0003 * Math.sin(3 * M * RAD);
  const L = ((M + C + 180 + 102.9372) % 360) * RAD, e = 23.4397 * RAD;
  const dec = Math.asin(Math.sin(L) * Math.sin(e)), ra = Math.atan2(Math.sin(L) * Math.cos(e), Math.cos(L));
  const H = (280.16 + 360.9856235 * d + lon) * RAD - ra, la = lat * RAD;
  const alt = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(la) - Math.tan(dec) * Math.cos(la)) + Math.PI;
  return { alt, az: (az + 2 * Math.PI) % (2 * Math.PI) };
}
