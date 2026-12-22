// Dawn Chorus: everything around the map. Top bar and sonogram ribbon, the sky tray,
// land works, the inspector, field notes, the guide, and the cards between years.

import { met, heardOut, knows, SONGS } from './lifelist.js';
import { NB } from './hex.js';
import { T, TERRAIN, isSprawl, NF, FOODS, FOOD_COLOR, SEASONS, DAY, DAYS_PER_SEASON, DAYS_PER_YEAR, YEARS, SUCCESSION, NEXT_STAGE, EAT, SPECIES, NATIVES, NEST_WORD, TOOLS, TOOL, RANKS } from './data.js';
import { SWEEP, DUSK, NIGHT } from './sim.js';
import { findPlaces, placeLabel, nestWords, COMMON_WORD, HAB_WORD, NICHE_WORD, MIN_BIRDS, nearestPlace } from './atlas.js';
import { portraitEl } from './birdart.js';
import { groupOf, company } from './groups.js';
import { takeFor, songsOf, hasSongs, loadSongs, songsAllowed } from './songs.js';
import { LIFE, LIFE_LABELS, NEIGHBOURS } from './life.js';
import { BIRD_ROBBERS, ROBBERIES, GUILD } from './nestpred.js';
import { dawnLight, TWILIGHT_FC } from './dawnlight.js';
import { dayNumber, dateOf } from './sun.js';
import { pinsOf, dayOf } from './land.js';
import { STAGES, HOW, stagesFor, fillOf, rosterOf } from './book.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const fmt = (v) => (v >= 10 ? Math.round(v).toString() : (Math.round(v * 10) / 10).toString());
const hex2rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

const ICON = {
  sow: '<path d="M5 20c0-5 1-8 3-11M12 20c0-6 0-10 0-14M19 20c0-5-1-8-3-11"/><circle cx="8" cy="7" r="1"/><circle cx="12" cy="4" r="1"/><circle cx="16" cy="7" r="1"/>',
  thicket: '<circle cx="8" cy="14" r="4.5"/><circle cx="15.5" cy="13" r="5.5"/><path d="M3 20h18"/><circle cx="14" cy="12" r=".6"/><circle cx="17" cy="15" r=".6"/><circle cx="7" cy="15" r=".6"/>',
  grove: '<path d="M12 21v-7"/><path d="M12 3c-4 0-6.5 3-6.5 6s2.500 5.500 6.500 5.500 6.500-2.500 6.500-5.500-2.500-6-6.500-6z"/><path d="M12 14l3-3M12 11l-2.500-2.500"/>',
  flood: '<path d="M3 8c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 13c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 18c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/>',
  burn: '<path d="M12 21c-4 0-6.500-2.800-6.500-6.200 0-3 2-4.800 3.200-7 .6 1.600 1.400 2.300 2.300 2.700C10.600 7.500 11.500 5 13.500 3c.3 3.500 5 5.800 5 11.500 0 3.700-2.500 6.500-6.500 6.500z"/><path d="M12 21c-1.600 0-2.700-1.200-2.700-2.800 0-1.600 1.300-2.500 2.700-4.400 1.400 1.900 2.700 2.800 2.700 4.400S13.600 21 12 21z"/>',
  boxS: '<path d="M12 21v-6"/><rect x="8" y="6" width="8" height="9" rx=".5"/><path d="M6.500 6.500L12 3l5.500 3.500"/><circle cx="12" cy="10" r="1.400"/>',
  boxL: '<path d="M12 22v-4"/><rect x="6" y="6" width="12" height="12" rx=".5"/><path d="M4.500 6.500L12 2.500l7.500 4"/><ellipse cx="12" cy="11.500" rx="2.200" ry="2.800"/>',
  platform: '<path d="M12 22V9"/><path d="M5 9h14"/><path d="M6 9c1-3 3-4 6-4s5 1 6 4"/><path d="M8 7l-2-3M16 7l2-3M12 5V2.500"/>',
  rewild: '<path d="M3 20h18"/><path d="M4 17h5M15 17h5" stroke-dasharray="1.500 2"/><path d="M12 20v-8"/><path d="M12 14c-3.500 0-5-2-5-4.500 3 0 5 1.500 5 4.500zM12 11.500c0-3 1.500-5 4.500-5.500 0 3-1.500 5.500-4.500 5.500z"/>',
  easement: '<path d="M12 3l7.800 4.500v9L12 21l-7.800-4.500v-9z" stroke-dasharray="2.500 2.500"/><path d="M12 8v8M8.500 10.500L12 8l3.500 2.500"/>',
  alarm: '<path d="M9 9v6l-4-2v-2z"/><path d="M12.500 9.500c1 1.400 1 3.600 0 5M15.500 7c2.200 2.800 2.200 7.200 0 10M18.500 4.800c3.200 4.200 3.200 10.200 0 14.400"/>',
};
const HOTKEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-'];
const SOUND_ON = '<svg viewBox="0 0 16 16"><path d="M2.500 6v4h2.500l3.500 3V3L5 6z"/><path d="M11 5.500c1.200 1.400 1.200 3.600 0 5M13 3.500c2.200 2.600 2.200 6.400 0 9"/></svg>';
const SOUND_OFF = '<svg viewBox="0 0 16 16"><path d="M2.500 6v4h2.500l3.500 3V3L5 6z"/><path d="M11 6l3.500 4M14.500 6L11 10"/></svg>';

// How a bird is seen, in words: from the middle of its eBird checklist counts in June, September and January.
const inA = (v) => v <= 1.5 ? 'alone' : v <= 2.5 ? 'in twos' : v < 6 ? `in groups of about ${Math.round(v)}` : `in flocks of about ${Math.round(v)}`;
function companyRow(def) {
  const g = groupOf(def);
  if (g.src === 'u') return '';
  const by = g.src === 'g' ? ' of the others of its genus, as it has too few of its own' : g.src === 'f' ? ' of the others of its family, as it has too few of its own' : '';
  return `<dt>Company</dt><dd>Seen ${inA(g.nest)} in June, ${inA(g.pass)} in September and ${inA(g.winter)} in January${g.big >= 20 ? `; one count in ten is ${g.big} or more` : ''}. That is the middle count on the eBird checklists${by}. A checklist covers a walk, so a count can add up birds that were never together.</dd>`;
}

// How long it sits and keeps its young, and which parent does it (data/lifehistory.json).
const WHO = { f: 'the female', m: 'the male', p: 'both parents' };
const FROM = { g: 'its genus', f: 'its family', o: 'its order' };
function nestRow(def) {
  const L = def.life;
  if (!L) return '';
  const src = L.src, rel = (k) => (FROM[src[k]] ? ` (as for ${FROM[src[k]]})` : src[k] === 'd' ? ' (a guess: no figure for it or its kin)' : '');
  const tend = def.precocial ? ['tend the brood', 'tends the brood'] : ['feed the young', 'feeds the young'];
  const care = L.sits === L.feeds ? (L.sits === 'p' ? 'both parents sit and ' + tend[0] : `${WHO[L.sits]} sits and ${tend[1]} alone`)
    : `${WHO[L.sits]} ${L.sits === 'p' ? 'sit' : 'sits'}; ${WHO[L.feeds]} ${L.feeds === 'p' ? tend[0] : tend[1]}`;
  const fl = def.precocial ? `the young leave the nest on foot and first fly at about ${Math.round(L.fl)} days` : `the young fly at about ${Math.round(L.fl)} days`;
  return `<dt>Nesting</dt><dd>Eggs for about ${Math.round(L.inc)} days${rel(0)}; ${fl}${rel(1)}. ${care[0].toUpperCase() + care.slice(1)}${rel(2)}.</dd>`;
}

// Birds that hunt birds, and birds that rob nests (data/predation.json; SOURCES.md).
const grams = (m) => (m >= 100 ? Math.round(m / 10) * 10 : Math.round(m));
// the light it first sings at (Leopold and Eynon 1961, table 5)
function dawnRow(def) {
  const L = dawnLight(def.sci);
  if (!L || def.twilight) return '';
  const r = L.fc / TWILIGHT_FC, when = r < 0.85 ? 'before civil twilight begins' : r > 1.2 ? 'after civil twilight has begun' : 'as civil twilight begins';
  return `<dt>First song</dt><dd>At about ${L.fc < 0.1 ? L.fc.toFixed(3) : L.fc.toFixed(2)} foot-candle, ${when}: the mean of ${L.n} clear May and June mornings in Wisconsin, 1945 to 1948 (Leopold and Eynon 1961). In the chorus it sings ${r < 0.85 ? 'ahead of' : r > 1.2 ? 'behind' : 'with'} the dawn line.</dd>`;
}
function huntRow(def) {
  let h = '';
  if (def.avi) {
    const A = def.avi, M = def.mass;
    const whose = A.src === 's' ? `${A.n} diet ${A.n === 1 ? 'study' : 'studies'}` : A.src === 'p' ? `${A.n} diet ${A.n === 1 ? 'study' : 'studies'}; prey sizes as for its genus` : 'as for its genus: no diet study of its own';
    h += `<dt>Hunts</dt><dd>Birds are ${A.share >= 0.95 ? 'nearly all' : `about ${Math.round(A.share * 100)}%`} of what it eats (${whose}, Avian Diet Database). Most are birds of ${grams(A.lo * M)} to ${grams(A.hi * M)} g, typically ${grams(A.med * M)} g. It catches one in about five it goes for, fewer from a flock.</dd>`;
  }
  const n = BIRD_ROBBERS[def.sci];
  if (n || def.raider) {
    const seen = n ? `On camera at nests across North America it made ${n} of ${ROBBERIES.toLocaleString('en-US')} robberies`
      : `It was not among the ${ROBBERIES.toLocaleString('en-US')} nest robberies caught on camera across North America, but jays, crows, ravens and magpies made ${GUILD.Corvid} of them`;
    h += `<dt>Robs nests</dt><dd>${seen} (DeGregorio et al. 2016). When an open nest within 2 hexes of its own is raided, it may be the robber; it does not make raids more likely.</dd>`;
  }
  return h;
}

// Whose recordings a bird sings, with their licences and a link to each.
function songsRow(def) {
  if (!songsAllowed()) return hasSongs(def) ? '<dt>Songs heard</dt><dd>Synthesized. This bird has recordings, but recorded songs are off for this land; they can be turned on where the land is chosen.</dd>' : '';
  const s = songsOf(def);
  if (!s) {
    if (!hasSongs(def)) return '';
    loadSongs(def);                                       // its file comes when it is first asked for; the credits with it
    return `<dt>Songs heard</dt><dd>Recordings from iNaturalist, credited here once this bird has sung. Until then its song is synthesized.</dd>`;
  }
  const h = (x) => String(x).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const one = (t) => {
    const who = t.by ? h(t.by) : 'public domain', lic = h(t.lic.replace(' 4.0', '').replace(' 1.0', ''));
    return /^https:\/\/www\.inaturalist\.org\/observations\/\d+$/.test(t.obs) ? `<a href="${t.obs}" target="_blank" rel="noopener">${who}</a> (${lic}, ${h(t.yr)})` : `${who} (${lic}, ${h(t.yr)})`;
  };
  return `<dt>Songs heard</dt><dd>${s.length} recording${s.length > 1 ? 's' : ''} from iNaturalist, sung in turn: ${s.map(one).join(', ')}. A few seconds of each, cut and lightly cleaned.</dd>`;
}

const TIPS = {
  offer: (o) => `${{ pair: `A pair of ${plural(o.def.name)} is`, few: `A few ${plural(o.def.name)} are`, flock: `A flock of ${plural(o.def.name)} is` }[company(o.n)]} passing over. Pick it from the list, then choose one of the lit hexes. It is gone when its bar runs out.`,
  settle: () => 'They will build, lay, and feed their young from the land in reach. Select a nest to see how the pair is doing.',
  chorus: (c) => `The dawn chorus: ${fmt(c.total)} Song from ${c.voices} ${c.voices === 1 ? 'voice' : 'voices'}. A second pair of one species sings half what the first does, a third a third. A new kind of bird is worth more than another of the same.`,
  stake: () => 'The town has staked a hex. When the ring around the flag runs out it becomes lawn, unless a native pair is nesting on it. Then it holds for good.',
  held: () => 'Held. A staked hex with a nest on it stays wild, and it counts at the end.',
  developed: () => 'That hex is lawn now. Lawn brings cowbirds, starlings and nest raiders closer, and in time it is built on. Lawn that touches wild land can be taken up again.',
  cat: () => 'Cats come out from built ground toward dusk and take low nests. An alarm call sends them home. Blackbirds, killdeer and mockingbirds drive them off their neighbours too.',
  winter: () => 'Winter. The migrants are gone. Residents stay and have to eat every day: seed, fruit left on the thicket, whatever they cached.',
  succeed: () => 'Left alone, the land grows up: bare ground to meadow, meadow to thicket, thicket to woods. Fire sets it back.',
  cavity: () => 'A woodpecker has dug a hole. Next year it digs a new one, and the old one is open to birds that cannot dig their own.',
  depart: () => 'The migrants have left for the winter. Pairs that raised young here are the likeliest to come back in spring.',
  nosite: (d) => `Nowhere for a ${d.name} to nest yet. ${d.needs}`,
  gather: (n) => `Dusk. ${n} young of the year, of the birds that flock, are gathering over the marsh, as they will every evening until the migrants leave. Each one fledged from a nest on this land.`,
  guestsHere: (e) => `Winter guests are in: ${nameSome(e.defs, 4)}. They do not nest and earn no Song. Each comes to ground that suits it, so what the land holds decides who you see. ${e.of} kinds winter in this country; the guide keeps the ones you have seen.`,
  passageHere: (e) => `Passing through at dawn: ${nameSome(e.defs, 3)}. Migrants stop where there is food to spare, and the guide keeps the ones you have seen.`,
  guests: () => 'Winter guests are down from the north: ducks rafting on open water, geese on the meadows and lawns. They do not nest and earn no Song. Open water and open ground are what bring them.',
  ghost: () => 'The numbers on the lit hexes are the Song that pair would sing for there at a spring dawn. A second number is what its voice would add to neighbours that sing after it.',
};
const nameSome = (defs, n) => defs.slice(0, n).map((d) => d.name).join(', ') + (defs.length > n ? ` and ${defs.length - n} more` : '');
function plural(name) { return /s$|x$|ch$/.test(name) ? name + 'es' : /y$/.test(name) && !/[aeiou]y$/.test(name) ? name : name + 's'; }

export function createUI(G) {
  const S = G.state;
  const seenTips = new Set();
  const learned = [];
  let offersKey = '', inspectKey = '', lastInspect = 0, lastSong = -1, lastScore = -1, lastClock = '', lastGoal = '', toolsKey = '';
  let bannerT = 0, guideSel = null, guideTab = 'birds';

  // ---------- top bar ----------
  const yearbar = $('yearbar');
  for (let i = 0; i < DAYS_PER_YEAR; i++) yearbar.appendChild(el('i'));
  const speedBtns = { 0: $('sp0'), 1: $('sp1'), 2: $('sp2'), 4: $('sp4') };
  for (const k in speedBtns) speedBtns[k].addEventListener('click', () => { G.do.setSpeed(+k); });
  $('mute').addEventListener('click', () => G.do.toggleMute());
  $('guideBtn').addEventListener('click', () => openGuide());
  $('walkBtn').addEventListener('click', () => G.do.walk());
  $('watch').addEventListener('click', () => G.do.watchToday());
  $('acct').addEventListener('click', () => accountCard());
  function syncSpeed() {
    for (const k in speedBtns) speedBtns[k].classList.toggle('on', (G.paused ? 0 : G.speed) === +k);
    $('mute').innerHTML = G.audio.muted ? SOUND_OFF : SOUND_ON;
    $('mute').setAttribute('aria-pressed', G.audio.muted ? 'true' : 'false');
  }

  // ---------- the sonogram ribbon ----------
  const ribbon = $('ribbon'), rctx = ribbon.getContext('2d');
  const ink = document.createElement('canvas'), ictx = ink.getContext('2d');
  let rW = 0, rH = 0, rDpr = 1, rDay = -1, sung = [];
  const fy = (f) => rH - 3 - (Math.log(Math.max(600, Math.min(10000, f)) / 600) / Math.log(10000 / 600)) * (rH - 6);
  function ribbonSize() {
    const b = ribbon.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(40, Math.round(b.width)), h = Math.max(16, Math.round(b.height));
    if (w === rW && h === rH && dpr === rDpr) return;
    rW = w; rH = h; rDpr = dpr;
    ribbon.width = ink.width = Math.round(w * dpr); ribbon.height = ink.height = Math.round(h * dpr);
    ictx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const s of sung) inkVoice(s);
  }
  function inkVoice(s) {
    const pps = rW / DAY, c = hex2rgb(s.def.c1 === '#141416' || s.def.c1 === '#16161a' ? s.def.c3 : s.def.c1);
    const col = `rgba(${(c[0] * 0.45 + 255 * 0.55) | 0},${(c[1] * 0.45 + 236 * 0.55) | 0},${(c[2] * 0.45 + 190 * 0.55) | 0},`;
    let x = s.d * rW;
    const a = Math.min(1, 0.45 + s.v * 0.14);
    ictx.lineCap = 'round';
    for (const [kind, f0, f1, dur, gap] of s.voice || s.def.voice) {
      const w = Math.max(1.2, dur * pps);
      if (kind === 'w') {
        ictx.strokeStyle = col + a + ')'; ictx.lineWidth = 1.5;
        ictx.beginPath(); ictx.moveTo(x, fy(f0)); ictx.lineTo(x + w, fy(f1)); ictx.stroke();
        ictx.strokeStyle = col + a * 0.25 + ')'; ictx.lineWidth = 1;
        ictx.beginPath(); ictx.moveTo(x, fy(f0 * 2)); ictx.lineTo(x + w, fy(f1 * 2)); ictx.stroke();
      } else if (kind === 't') {
        ictx.strokeStyle = col + a + ')'; ictx.lineWidth = 1.1; ictx.beginPath();
        const n = Math.max(2, Math.round(w / 1.6));
        for (let k = 0; k <= n; k++) { const f = (f0 + (f1 - f0) * (k / n)) * (k % 2 ? 1.1 : 0.9); k ? ictx.lineTo(x + (w * k) / n, fy(f)) : ictx.moveTo(x, fy(f)); }
        ictx.stroke();
      } else if (kind === 'b') {
        ictx.strokeStyle = col + a * 0.55 + ')'; ictx.lineWidth = 3.4;
        ictx.beginPath(); ictx.moveTo(x, fy(f0)); ictx.lineTo(x + w, fy(f1)); ictx.stroke();
        ictx.strokeStyle = col + a * 0.3 + ')'; ictx.lineWidth = 1;
        for (const m of [0.86, 1.16]) { ictx.beginPath(); ictx.moveTo(x, fy(f0 * m)); ictx.lineTo(x + w, fy(f1 * m)); ictx.stroke(); }
      } else if (kind === 'h') {
        ictx.lineWidth = 1.2;
        for (const [m, al] of [[1, 0.8], [2, 0.6], [3, 0.4], [4, 0.2]]) { ictx.strokeStyle = col + a * al + ')'; ictx.beginPath(); ictx.moveTo(x, fy(f0 * m)); ictx.lineTo(x + w, fy(f1 * m)); ictx.stroke(); }
      } else {
        ictx.fillStyle = col + a * 0.5 + ')';
        const y0 = fy(Math.max(f0, f1) * 1.3), y1 = fy(Math.min(f0, f1) * 0.75), n = Math.max(4, Math.round(w * 2.2));
        for (let k = 0; k < n; k++) ictx.fillRect(x + Math.random() * w, y0 + Math.random() * (y1 - y0), 1, 1);
      }
      x += (dur + gap) * pps;
    }
  }
  function drawRibbon() {
    ribbonSize();
    const sim = G.sim, d = sim.tod(), day = sim.dayIdx();
    if (day !== rDay) { rDay = day; sung = []; ictx.clearRect(0, 0, rW, rH); }
    const c = rctx;
    c.setTransform(rDpr, 0, 0, rDpr, 0, 0);
    const g = c.createLinearGradient(0, 0, rW, 0);
    g.addColorStop(0, '#3a2c3c'); g.addColorStop(SWEEP * 0.55, '#6a4a3a'); g.addColorStop(SWEEP, '#3d3a3c');
    g.addColorStop(SWEEP + 0.04, '#1b2334'); g.addColorStop(DUSK - 0.08, '#1b2334'); g.addColorStop(DUSK, '#3a2a36');
    g.addColorStop(NIGHT, '#0d1222'); g.addColorStop(1, '#090d19');
    c.fillStyle = g; c.fillRect(0, 0, rW, rH);
    c.strokeStyle = 'rgba(255,255,255,0.05)'; c.lineWidth = 1;
    for (const f of [1000, 2000, 4000, 8000]) { const y = Math.round(fy(f)) + 0.5; c.beginPath(); c.moveTo(0, y); c.lineTo(rW, y); c.stroke(); }
    if (rH > 34) {
      c.font = '500 8.5px "IBM Plex Mono", ui-monospace, monospace'; c.fillStyle = 'rgba(236,232,220,0.42)';
      c.fillText('DAWN', 5, rH - 5); c.fillText('DAY', SWEEP * rW + 6, rH - 5); c.fillText('DUSK', (DUSK - 0.03) * rW, rH - 5); c.fillText('NIGHT', NIGHT * rW + 6, rH - 5);
    }
    c.drawImage(ink, 0, 0, rW, rH);
    const x = d * rW;
    const pg = c.createLinearGradient(x - 26, 0, x, 0);
    pg.addColorStop(0, 'rgba(255,226,166,0)'); pg.addColorStop(1, 'rgba(255,226,166,0.2)');
    c.fillStyle = pg; c.fillRect(x - 26, 0, 26, rH);
    c.fillStyle = '#ffe2a6'; c.fillRect(Math.round(x), 0, 1.5, rH);
  }

  // ---------- flocks overhead ----------
  const offersEl = $('offers');
  const offerEls = new Map();
  function needLine(o, sites) {
    if (!sites) return 'No site yet. ' + o.def.needs;
    return o.def.needs;
  }
  function refreshOffers(force) {
    const sim = G.sim;
    const key = sim.offers.map((o) => o.id).join(',') + '|' + sim.siteVersion + '|' + (S.offer ? S.offer.id : 0) + '|' + Math.floor(sim.song);
    if (key !== offersKey || force) {
      offersKey = key;
      const keep = new Set();
      for (const o of sim.offers) {
        keep.add(o.id);
        let b = offerEls.get(o.id);
        if (!b) {
          b = el('button', 'offer'); b.type = 'button';
          b.appendChild(portraitEl(o.def, 62, 50));
          b.appendChild(el('div', 'o-main', `<div class="o-name">${o.def.name}</div><div class="o-need"></div>`));
          b.appendChild(el('div', 'o-cost', '<span></span><small>Song</small>'));
          b.appendChild(el('div', 'o-ttl', '<i></i>'));
          b.addEventListener('click', () => G.do.selectOffer(o));
          b.addEventListener('dblclick', () => G.do.callBest(o));
          b.querySelector('canvas').style.cssText = '';
          offerEls.set(o.id, b); offersEl.appendChild(b);
        }
        const sites = sim.validSites(o.def).length, cost = sim.offerCost(o.def);
        b.classList.toggle('cant', !sites);
        b.classList.toggle('poor', sim.song < cost);
        b.classList.toggle('sel', S.offer === o);
        b.querySelector('.o-need').textContent = needLine(o, sites);
        b.querySelector('.o-cost span').textContent = cost;
        b.setAttribute('aria-label', `${o.def.name}, ${cost} Song${sites ? '' : ', no nest site yet'}`);
        b._o = o;
      }
      for (const [id, b] of offerEls) if (!keep.has(id)) { b.remove(); offerEls.delete(id); }
    }
    for (const [, b] of offerEls) {
      const o = b._o, left = Math.max(0, (o.t1 - sim.t) / (o.t1 - o.t0));
      b.lastChild.firstChild.style.transform = `scaleX(${left.toFixed(3)})`;
      b.classList.toggle('late', left < 0.28);
    }
  }

  // ---------- land works ----------
  const toolsEl = $('tools');
  const toolEls = {};
  {
    let group = null, gEl = null;
    TOOLS.forEach((t, i) => {
      if (t.group !== group) { group = t.group; gEl = el('div', 'tool-group'); gEl.setAttribute('role', 'group'); gEl.setAttribute('aria-label', group === 'land' ? 'Change the land' : group === 'build' ? 'Build' : 'Hold'); toolsEl.appendChild(gEl); }
      const b = el('button', 'tool', `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[t.id]}</svg><span class="t-name">${t.name}</span><span class="t-cost num">${t.cost}</span><span class="t-key">${HOTKEYS[i]}</span>`);
      b.type = 'button'; b.title = `${t.name} (${HOTKEYS[i]}). ${t.text}`; b.setAttribute('aria-label', `${t.name}, ${t.cost} Song`);
      b.addEventListener('click', () => G.do.selectTool(S.tool === t.id ? null : t.id));
      toolEls[t.id] = b; gEl.appendChild(b);
    });
  }
  function toolCost(t) {
    const sim = G.sim;
    if (t.id === 'easement') return t.cost + sim.easements;
    if (t.id === 'rewild') return t.cost + Math.floor(sim.stats.rewilded / 3);
    return t.cost;
  }
  function refreshTools() {
    const sim = G.sim, key = S.tool + '|' + Math.floor(sim.song) + '|' + sim.easements + '|' + sim.stats.rewilded + '|' + (sim.land ? sim.land.biome + sim.land.trees : '');
    if (key === toolsKey) return;
    toolsKey = key;
    for (const t of TOOLS) {
      const b = toolEls[t.id], c = toolCost(t);
      b.classList.toggle('on', S.tool === t.id);
      b.classList.toggle('poor', sim.song < c);
      if (t.id === 'grove') { const none = sim.land && sim.land.trees === 'none'; b.disabled = !!none; b.title = none ? 'No trees grow in this country.' : `${t.name}. ${t.text}`; }
      b.setAttribute('aria-pressed', S.tool === t.id ? 'true' : 'false');
      b.querySelector('.t-cost').textContent = c + (t.id === 'rewild' ? '+' : '');
    }
  }

  // ---------- inspector ----------
  const inspect = $('inspect'), side = $('side');
  // the panel is rebuilt a few times a second; hold off while a press is in progress so no click is lost
  let inspectTouch = 0;
  inspect.addEventListener('pointerdown', () => { inspectTouch = performance.now(); });
  const foodChips = (diet) => Object.keys(diet).map((f) => `<i class="food" style="--c:${FOOD_COLOR[f]}">${FOODS[f]}</i>`).join('');
  const closeBtn = () => { const b = el('button', 'i-close', '&times;'); b.type = 'button'; b.setAttribute('aria-label', 'Close'); b.addEventListener('click', () => G.do.cancel()); return b; };
  function head(def, dark) {
    const h = el('div', 'i-head');
    const p = portraitEl(def, 96, 78, dark); p.style.cssText = ''; h.appendChild(p);
    h.appendChild(el('div', '', `<div class="i-name">${def.name}</div><div class="i-sci">${def.sci}</div>`));
    h.appendChild(closeBtn());
    return h;
  }
  function pairState(p) {
    const sim = G.sim, def = p.def;
    switch (p.st) {
      case 'arrive': return 'Coming down';
      case 'build': return 'Building';
      case 'incubate': return `On ${p.eggs} ${p.eggs === 1 ? 'egg' : 'eggs'}`;
      case 'nestling': return `Feeding ${p.chicks} ${p.chicks === 1 ? 'chick' : 'chicks'}`;
    }
    if (sim.season() === 3) return 'Wintering';
    if (p.broods >= def.broods) return 'Done nesting this year';
    const yd = sim.yearDay();
    if (def.breed === 'summer' && yd < 3) return 'Waiting for summer';
    if (yd >= (def.breed === 'summer' ? 4.9 : 4.4)) return 'Done nesting this year';
    return p.need > EAT[def.size - 1] * 1.5 ? 'Too hungry to nest' : 'Between broods';
  }
  function showPair(p) {
    const sim = G.sim, def = p.def;
    inspect.replaceChildren(head(def));
    const eat = EAT[def.size - 1], hunger = Math.max(0, Math.min(1, p.need / (eat * 4.4)));
    let h = `<div class="i-state"><b>${pairState(p)}</b>${def.invader ? ' <span class="i-warn">· not native</span>' : ''}</div>`;
    if (p.st === 'nestling') {
      const need = p.chicks * def.perChick * (def.precocial ? 1 : 1.3), fr = Math.min(1, p.fed / need);
      h += `<div class="i-row" style="border:0;padding-bottom:0"><span>Chicks fed</span><b>${Math.round(fr * 100)}%</b></div><div class="meter gold"><i style="width:${fr * 100}%"></i></div>`;
    }
    h += `<div class="i-row" style="border:0;padding-bottom:0;margin-top:6px"><span>Hunger</span><b>${hunger > 0.75 ? 'starving' : hunger > 0.45 ? 'hungry' : 'fed'}</b></div><div class="meter${hunger > 0.6 ? ' hot' : ''}"><i style="width:${hunger * 100}%"></i></div>`;
    if (p.limit >= 0) h += `<p class="i-p i-warn">Short of ${FOODS[p.limit]} within ${def.range} ${def.range === 1 ? 'hex' : 'hexes'}.</p>`;
    if (p.cow) h += '<p class="i-p i-warn">There is a cowbird egg in this nest.</p>';
    h += '<div class="i-rows">';
    h += `<div class="i-row"><span>Nest</span><b>${def.nestWord || NEST_WORD[p.slot] || NEST_WORD[def.nest] || def.nest}${p.hole === 'box' ? ' (box)' : ''}</b></div>`;
    h += `<div class="i-row"><span>Broods this year</span><b>${p.broods} of ${def.broods}</b></div>`;
    h += `<div class="i-row"><span>Fledged</span><b>${p.fledgedYear} this year · ${p.fledgedTotal} in all</b></div>`;
    if (!def.invader) h += `<div class="i-row"><span>Last sang</span><b>${p.lastVal ? '+' + fmt(p.lastVal) + ' Song' : 'not yet'}</b></div>`;
    h += '</div>';
    h += `<div class="tags">${foodChips(sim.season() === 3 && def.winterDiet ? def.winterDiet : def.diet)}</div>`;
    if (def.powerName) h += `<p class="i-p"><b>${def.powerName}.</b> ${def.powerText}</p>`;
    inspect.appendChild(el('div', '', h));
  }
  function showOffer(o) {
    const sim = G.sim, def = o.def, sites = sim.validSites(def).length, cost = sim.offerCost(def);
    inspect.replaceChildren(head(def));
    let h = `<div class="i-state"><b>Passing overhead</b> · ${o.n === 2 ? 'a pair' : `${o.n} birds`}</div>`;
    h += `<p class="i-p${sites ? '' : ' i-warn'}"><b>${sites ? 'Needs' : 'No site yet'}.</b> ${def.needs}</p>`;
    const wrap = el('div', '', h);
    const b = el('button', 'act', sites ? `Call down to the best site · ${cost} Song` : 'Nowhere to nest yet');
    b.type = 'button'; b.disabled = !sites || sim.song < cost;
    if (sites && sim.song < cost) b.textContent = `Takes ${cost} Song`;
    b.addEventListener('click', () => G.do.callBest(o));
    wrap.appendChild(b);
    if (sites) wrap.appendChild(el('p', 'i-p', 'Or choose one of the lit hexes yourself.'));
    let r = '<div class="i-rows">';
    r += `<div class="i-row"><span>Nest</span><b>${def.nestWord || NEST_WORD[def.nest] || def.nest}</b></div>`;
    r += `<div class="i-row"><span>Feeds within</span><b>${def.range} ${def.range === 1 ? 'hex' : 'hexes'}</b></div>`;
    r += `<div class="i-row"><span>Clutch</span><b>${def.clutch} eggs · ${def.broods} ${def.broods === 1 ? 'brood' : 'broods'}</b></div>`;
    r += `<div class="i-row"><span>Sings</span><b>${fmt(def.song)} Song at dawn</b></div>`;
    r += `<div class="i-row"><span>${def.resident ? 'Stays all year' : 'Leaves in autumn'}</span><b>${sites} ${sites === 1 ? 'site' : 'sites'} open</b></div>`;
    r += '</div>';
    r += `<div class="tags">${foodChips(def.diet)}</div>`;
    if (def.powerName) r += `<p class="i-p"><b>${def.powerName}.</b> ${def.powerText}</p>`;
    r += `<p class="i-fact">${def.fact}</p>`;
    wrap.appendChild(el('div', '', r));
    inspect.appendChild(wrap);
  }
  function showTool(id) {
    const t = TOOL[id];
    const h = el('div', 'i-head');
    h.appendChild(el('div', 'tool on', `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[id]}</svg>`));
    h.appendChild(el('div', '', `<div class="i-name">${t.name}</div><div class="i-sci">${toolCost(t)} Song${t.days ? ` · ${t.days === 0.5 ? 'half a day' : t.days === 1 ? 'a day' : t.days + ' days'}` : ''}</div>`));
    h.appendChild(closeBtn());
    inspect.replaceChildren(h, el('p', 'i-p', t.text), el('p', 'i-p', 'Choose a hex. Esc puts the tool down.'));
  }
  function showTile(i) {
    const sim = G.sim, t = sim.terr[i], ter = TERRAIN[t];
    const h0 = el('div', 'i-head');
    h0.appendChild(el('div', '', `<div class="i-name">${ter.name}</div><div class="i-sci">${ter.note}</div>`));
    h0.style.gridTemplateColumns = '1fr auto';
    h0.appendChild(closeBtn());
    inspect.replaceChildren(h0);
    let h = '';
    if (sim.stake[i]) h += `<p class="i-p i-warn"><b>Staked.</b> ${fmt(Math.max(0, (sim.stake[i] - sim.t) / DAY))} days until it is cleared. A native pair nesting here will hold it.</p>`;
    if (sim.ease[i]) h += '<p class="i-p i-good"><b>Under easement.</b> It cannot be staked.</p>';
    else if (sim.isSanct(i) && !isSprawl(t)) h += '<p class="i-p i-good">Inside a sanctuary. It cannot be staked while the rare bird stays.</p>';
    if (sim.work[i]) h += `<p class="i-p">Work under way: ${fmt(Math.max(0, (sim.work[i].t1 - sim.t) / DAY))} days left.</p>`;
    if (sim.grows(i) >= 0 && !sim.work[i]) h += `<p class="i-p">Grows into ${TERRAIN[NEXT_STAGE[t]].name.toLowerCase()} in about ${Math.max(1, Math.round(SUCCESSION[t] - sim.age[i]))} days if left alone.</p>`;
    const cav = [];
    if (sim.cavS[i]) cav.push(`${sim.cavS[i]} small ${sim.cavS[i] === 1 ? 'hole' : 'holes'}`);
    if (sim.cavL[i]) cav.push(`${sim.cavL[i]} large ${sim.cavL[i] === 1 ? 'hole' : 'holes'}`);
    if (sim.boxS[i]) cav.push(`${sim.boxS[i]} nest ${sim.boxS[i] === 1 ? 'box' : 'boxes'}`);
    if (sim.boxL[i]) cav.push('a big box');
    if (sim.plat[i]) cav.push('a platform');
    if (cav.length) h += `<p class="i-p"><b>Here.</b> ${cav.join(', ')}.</p>`;
    let foods = '';
    for (let f = 0; f < NF; f++) {
      const cap = sim.capOf(i, f, sim.season()), v = sim.food[i * NF + f];
      if (cap < 0.3 && v < 0.3) continue;
      foods += `<span>${FOODS[f]}</span><div class="meter"><i style="width:${Math.min(100, (v / Math.max(cap, v, 0.1)) * 100)}%;background:${FOOD_COLOR[f]}"></i></div>`;
    }
    if (foods) h += `<div class="foods">${foods}</div>`;
    const wrap = el('div', '', h);
    const here = sim.pairsAt[i];
    if (here.length) {
      const list = el('div', 'pair-list');
      for (const p of here) {
        const b = el('button', '', `<span>${p.def.name}</span><span>${pairState(p)}</span>`); b.type = 'button';
        b.addEventListener('click', () => G.do.selectPair(p));
        list.appendChild(b);
      }
      wrap.appendChild(list);
    }
    if (!isSprawl(t)) {
      const can = NATIVES.filter((d) => sim.canNest(d, i)).map((d) => d.name);
      wrap.appendChild(el('p', 'i-p', can.length ? `<b>Could nest here now.</b> ${can.join(', ')}.` : 'Nothing could nest on this hex as it stands.'));
    }
    inspect.appendChild(wrap);
  }
  function refreshInspector(force) {
    const now = performance.now();
    const sim = G.sim;
    if (S.selPair && S.selPair.gone) S.selPair = null;
    if (S.offer && !sim.offers.includes(S.offer)) { S.offer = null; S.valid = null; }
    const what = S.offer ? 'o' + S.offer.id : S.tool ? 't' + S.tool : S.selPair ? 'p' + S.selPair.id : S.selTile >= 0 ? 'h' + S.selTile : '';
    if (!force && what === inspectKey && now - lastInspect < 400) return;
    if (!force && what === inspectKey && (now - inspectTouch < 700 || inspect.contains(document.activeElement))) return;
    const scroll = inspect.scrollTop;
    lastInspect = now; inspectKey = what;
    if (S.offer) showOffer(S.offer);
    else if (S.tool) showTool(S.tool);
    else if (S.selPair) showPair(S.selPair);
    else if (S.selTile >= 0) showTile(S.selTile);
    else inspect.replaceChildren();
    inspect.scrollTop = scroll;
    side.classList.toggle('has-sel', !!what);
    $('app').classList.toggle('sheet', !!what);
  }

  // ---------- notes, toasts, banner ----------
  const toasts = $('toasts'), logList = $('logList'), banner = $('banner');
  // the real date of a kept land's current day, e.g. "20 April"
  const keptDate = () => new Date(Date.parse(dateOf(dayNumber(G.keep.land.firstDay) + G.sim.dayIdx()) + 'T12:00:00Z')).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  function when() { const sim = G.sim; if (G.keep) return keptDate(); return `${SEASONS[sim.season()]}, year ${Math.min(YEARS + 1, sim.year() + 1)}`; }
  function toast(text, kind = 'info', tile = -1, life = 7) {
    const b = el('button', 'toast ' + kind); b.type = 'button'; b.textContent = text;
    b.addEventListener('click', () => { if (tile >= 0) G.do.focusTile(tile); b.remove(); });
    toasts.appendChild(b);
    while (toasts.children.length > 3) toasts.firstChild.remove();
    setTimeout(() => { b.classList.add('out'); setTimeout(() => b.remove(), 600); }, life * 1000);
  }
  function log(text, kind, tile = -1) {
    const li = el('li', kind);
    li.appendChild(el('span', 'when', when()));
    if (tile >= 0) { const b = el('button'); b.type = 'button'; b.textContent = text; b.addEventListener('click', () => G.do.focusTile(tile)); li.appendChild(b); }
    else li.appendChild(document.createTextNode(text));
    logList.prepend(li);
    while (logList.children.length > 40) logList.lastChild.remove();
  }
  function tip(id, arg, tile = -1) {
    if (seenTips.has(id)) return false;
    seenTips.add(id);
    const text = TIPS[id](arg);
    learned.push(text);
    toast(text, 'tip', tile, 15);
    log(text, 'tip', tile);
    return true;
  }
  // a message that stays up while the land is being opened (null takes it down)
  function busy(text) {
    if (!text) { banner.classList.remove('show', 'busy'); return; }
    banner.innerHTML = `<div class="b-small">${text}</div>`;
    clearTimeout(bannerT); banner.classList.add('show', 'busy');
  }
  function keepCaught() { showBanner('Now', 'From here the land keeps the real clock', 4); }
  function showBanner(big, small, secs = 3.2) {
    banner.classList.remove('busy');
    banner.innerHTML = `<div class="b-big">${big}</div>${small ? `<div class="b-small">${small}</div>` : ''}`;
    banner.classList.add('show');
    clearTimeout(bannerT);
    bannerT = setTimeout(() => banner.classList.remove('show'), secs * 1000);
  }

  // ---------- overlays ----------
  const overlay = $('overlay');
  let overlayKind = '';
  function openOverlay(kind, node, clear) {
    overlayKind = kind;
    overlay.replaceChildren(node);
    overlay.hidden = false;
    overlay.classList.toggle('clear', !!clear);
    G.do.hold(true);
    const f = node.querySelector('[data-focus]') || node.querySelector('button');
    // a framed page may not take focus before the person has touched it
    if (f && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) f.focus({ preventScroll: true });
  }
  function closeOverlay() {
    if (overlay.hidden) return;
    overlay.hidden = true; overlay.replaceChildren(); overlayKind = '';
    G.do.hold(false);
    $('map').focus({ preventScroll: true });
  }
  const btn = (label, cls, fn) => { const b = el('button', 'act ' + (cls || '')); b.type = 'button'; b.textContent = label; b.addEventListener('click', fn); return b; };

  // ---------- where the land is ----------
  const esc = (t) => String(t).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const num = (n) => Number(n).toLocaleString('en-US');
  function placeLine(pl) {
    if (!pl) return '<b>The classic land.</b> One imagined piece of the eastern seaboard, and the thirty birds painted by hand.';
    const e = pl.eco, c = pl.cell;
    let h = `<b>${esc(pl.label)}.</b> ${esc(e.name)}${e.src === 'resolve' ? ` (${esc(e.l1name.toLowerCase())})` : `, in the ${esc(e.l1name)}`}. `;
    if (!c) return h + 'No bird list reaches this far.';
    h += `${pl.species.length} birds nest here`;
    const more = [pl.winter.length ? `${pl.winter.length} more come for the winter` : '', pl.passing.length ? `${pl.passing.length} pass through or stray in` : ''].filter(Boolean);
    if (more.length) h += (more.length > 1 ? ', ' : ' and ') + more.join(' and ');
    h += '.';
    if (c.from) h += ' The nesting birds are borrowed from the nearest square of the map that has enough June records.';
    if (!pl.playable) h += ` That is too few to play (it takes ${MIN_BIRDS}). Try a town nearby.`;
    return h;
  }
  function syncPlace() {
    const v = G.keep && G.keep.visit;
    const w = $('where'); if (w) w.textContent = v && !v.wild ? `${v.name}'s land, ${G.place ? G.place.label : ''}` : G.place ? G.place.label : '';
    document.body.classList.toggle('visiting', !!v);
    document.title = G.place ? `Dawn Chorus: ${G.place.label}` : 'Dawn Chorus';
  }
  // ---------- the account ----------
  let myHandle = null, saveState = '';
  async function syncAccount(state) {
    if (state) saveState = state;
    const b = $('acct');
    b.hidden = !G.do.canSignIn();
    if (!G.me) { myHandle = null; b.textContent = 'Sign in'; b.title = 'Sign in with Bluesky to keep your land in your own account'; return; }
    if (!myHandle) {
      b.textContent = 'Signed in';
      myHandle = await G.do.handleOf(G.me).catch(() => null); // the name is a nicety
    }
    b.textContent = myHandle ? '@' + myHandle : 'Signed in';
    b.title = saveState === 'unsaved' ? 'Your last change is not yet in your account' : 'Your land is kept in your Bluesky account';
  }
  function accountCard() {
    const c = el('div', 'card');
    if (!G.me) {
      c.innerHTML = `<p class="kicker">Your land, in your own account</p><h1 class="small">Sign in with Bluesky</h1><hr class="dawnrule">
        <p>Signed in, the land you keep is saved in your own Bluesky account, so it follows you to any browser, and other keepers can visit it.</p>
        <p class="dim">The record is public, like a post: anyone can see its square of the map (about 25 km across), its birds, and what you did there. This game can write only its own Dawn Chorus records in your account, nothing else.</p>
        <form class="where-row" id="signForm"><input id="handleIn" type="text" autocomplete="username" spellcheck="false" autocapitalize="none" placeholder="alice.bsky.social" aria-label="Your Bluesky handle"><button type="submit" class="act">Sign in</button></form>
        <p class="where-now" id="signNow" aria-live="polite"></p>`;
      const row = el('div', 'btns'); row.appendChild(btn('Not now', 'ghost', () => closeOverlay())); c.appendChild(row);
      openOverlay('account', c);
      const f = c.querySelector('#signForm'), inp = c.querySelector('#handleIn'), now = c.querySelector('#signNow');
      inp.addEventListener('keydown', (e) => e.stopPropagation());
      f.addEventListener('submit', async (e) => {
        e.preventDefault(); now.classList.remove('bad'); now.textContent = 'Going to your account\u2026';
        try { await G.do.signIn(inp.value); } catch (err) { now.textContent = err.message; now.classList.add('bad'); }
      });
      inp.focus({ preventScroll: true });
      return;
    }
    c.innerHTML = `<p class="kicker">Signed in</p><h1 class="small">${esc(myHandle ? '@' + myHandle : G.me)}</h1><hr class="dawnrule">
      <p class="dim">${G.saved ? 'The land you keep is saved in your account.' : 'Keep a land and it will be saved in your account.'}</p>
      <h2 class="lands-h">Other keepers' lands</h2><ul class="lands" id="landList"><li class="dim">Looking\u2026</li></ul>`;
    const row = el('div', 'btns');
    if (G.keep && G.keep.visit && G.saved) row.appendChild(btn('Back to your land', '', async () => { closeOverlay(); await G.do.openKept(); }));
    row.appendChild(btn('Sign out', 'ghost', async () => { await G.do.signOut(); closeOverlay(); }));
    row.appendChild(btn('Close', 'ghost', () => closeOverlay()));
    c.appendChild(row);
    openOverlay('account', c);
    const list = c.querySelector('#landList');
    G.do.lands().then(async (all) => {
      const others = all.filter((x) => x.did !== G.me);
      list.replaceChildren();
      if (!others.length) { list.appendChild(el('li', 'dim', 'No one else keeps a land yet.')); return; }
      for (const x of others) {
        const li = el('li'), mid = { lat: (x.land.cell.lat4 + 0.5) / 4, lon: (x.land.cell.lon4 + 0.5) / 4 };
        const near = await nearestPlace(mid.lat, mid.lon);
        const s = x.land.summary;
        li.innerHTML = `<b>${esc(x.handle ? '@' + x.handle : 'A keeper')}</b> <span class="dim">${esc(near ? 'near ' + placeLabel(near) : `${mid.lat.toFixed(1)}, ${mid.lon.toFixed(1)}`)}${s ? ` \u00b7 ${num(s.voices)} pairs of ${num(s.species.length)} species` : ''}</span>`;
        li.appendChild(btn('Visit', 'ghost', async () => { closeOverlay(); G.do.begin(!G.audio.muted); await G.do.visit(x); }));
        list.appendChild(li);
      }
    }).catch((err) => { list.replaceChildren(el('li', 'bad', `The list of lands could not be read: ${esc(err.message)}`)); });
  }

  function intro() {
    const c = el('div', 'card');
    c.innerHTML = `<p class="kicker">Four years on one piece of land</p><h1>Dawn Chorus</h1><hr class="dawnrule">
      <p class="lede">Each dawn a line of light crosses the land from the east, and every nesting pair sings as it is touched.</p>
      <p>What they sing is Song, and Song is what you spend. Flocks pass overhead. Call one down and a pair will settle, if the land has what that bird needs. Shape the land so more of them can stay.</p>
      <p>The towns are growing, along the west road and out from the crossroads. On the fifth spring, morning shows what held.</p>`;
    const box = el('div', 'where');
    box.innerHTML = `<h2>Where is your land?</h2>
      <p class="dim">Name a place anywhere in North America, from Greenland and Alaska to Panama, the Caribbean and Hawaii. The land becomes that country: its kind of ground, the birds that nest there, the ones that come for the winter and the ones that pass through.</p>
      <div class="where-row"><input id="placeIn" type="text" inputmode="search" autocomplete="off" spellcheck="false" placeholder="A town, or 36.85, -76.29" aria-label="A place name, or a latitude and longitude"><button type="button" class="act ghost" id="geoBtn">Use my location</button></div>
      <ul class="sugg" id="sugg" hidden></ul>
      <p class="where-now" id="whereNow" aria-live="polite"></p>
      <p class="dim where-note">Your location is not sent anywhere. The maps and bird lists came with this page.</p>
      <label class="where-songs dim"><input type="checkbox" id="songsBox"> On a real place, sing recorded songs. Each bird's recordings are fetched from this site when it first sings, so the birds asked for hint at where the land is. Left off, nothing is fetched and the songs are synthesized.</label>`;
    c.appendChild(box);
    c.appendChild(el('p', 'dim', 'Drag to move. Scroll or pinch to zoom: from far off every bird is a point of its own colour, and up close each one is itself. Space pauses. The birds sing real recordings, or synthesized songs where there are none, so sound is worth having on.'));
    const row = el('div', 'btns');
    const go = btn('Begin', '', () => { G.do.begin(true); closeOverlay(); }); go.dataset.focus = '1';
    row.appendChild(go);
    row.appendChild(btn('Begin without sound', 'ghost', () => { G.do.begin(false); closeOverlay(); }));
    const classic = btn('The classic land', 'ghost', () => { G.do.setPlace(null); show(null); });
    row.appendChild(classic);
    c.appendChild(row);
    // the real calendar: one dawn a day at the real sunrise, through the real year
    const kbox = el('div', 'keepbox');
    kbox.innerHTML = `<h2>Or keep a land, day by day</h2>
      <p class="dim">One dawn a day, at the real sunrise where the land is, through the real year. Birds arrive in their own spring, and the young you raise leave about the first of October. The land goes on while you are away: when you come back, this morning's chorus plays through to now. It is kept in this browser, on a square of the map about 25 km across.</p>`;
    const krow = el('div', 'btns');
    // a framed page may not show confirm(), so replacing a kept land takes a second click instead
    const keep = btn('Keep a land here', '', async () => {
      if (G.saved && keep.dataset.sure !== '1') { keep.dataset.sure = '1'; keep.textContent = 'Replace your land with one here?'; return; }
      G.do.begin(true); closeOverlay(); await G.do.keepHere();
    });
    krow.appendChild(keep);
    if (G.saved) krow.appendChild(btn('Back to your land', '', async () => { G.do.begin(true); closeOverlay(); await G.do.openKept(); }));
    if (G.do.canSignIn()) krow.appendChild(btn(G.me ? 'Other keepers\u2019 lands' : 'Sign in with Bluesky', 'ghost', () => accountCard()));
    kbox.appendChild(krow);
    c.appendChild(kbox);
    openOverlay('intro', c);

    const input = box.querySelector('#placeIn'), sugg = box.querySelector('#sugg'), now = box.querySelector('#whereNow'), geo = box.querySelector('#geoBtn');
    const songsBox = box.querySelector('#songsBox');
    songsBox.checked = !!G.songsHere;
    songsBox.addEventListener('change', () => G.do.setSongsHere(songsBox.checked));
    // a frame that forbids location (the artifact viewer does) gets no button for it
    let canLocate = !!navigator.geolocation && !window.claude;
    try { const fp = document.featurePolicy || document.permissionsPolicy; if (fp && fp.allowsFeature && !fp.allowsFeature('geolocation')) canLocate = false; } catch (err) { /* older browsers have no policy to ask */ }
    if (!canLocate) geo.hidden = true;
    let ticket = 0;
    const say = (html, bad) => { now.innerHTML = html; now.classList.toggle('bad', !!bad); };
    const show = (pl) => { say(placeLine(pl), pl && !pl.playable); classic.hidden = !G.place; keep.disabled = !G.place; keep.title = G.place ? '' : 'Choose a place first'; };
    async function choose(lat, lon, label) {
      const my = ++ticket;
      sugg.hidden = true; say('Reading the map\u2026');
      let pl = null;
      try { pl = await G.do.placeAt(lat, lon, label); } catch (err) { if (my === ticket) say('The map tables did not load. Check the connection and try again.', true); return; }
      if (my !== ticket) return;
      if (!pl) { say('That is off this map, which runs from Greenland and Alaska to Panama, with the Caribbean, Bermuda and Hawaii.', true); return; }
      if (pl.playable) G.do.setPlace(pl);
      show(pl);
    }
    async function suggest() {
      const my = ++ticket, q = input.value;
      let found = [];
      try { found = await findPlaces(q); } catch (err) { say('The place names did not load. A latitude and longitude will still work.', true); return; }
      if (my !== ticket) return;
      sugg.replaceChildren();
      for (const p of found) {
        const li = el('li'), b = el('button'); b.type = 'button';
        b.textContent = p.typed ? `Latitude ${p.lat}, longitude ${p.lon}` : placeLabel(p);
        b.addEventListener('click', () => { input.value = p.typed ? p.name : placeLabel(p); choose(p.lat, p.lon, p.typed ? null : placeLabel(p)); });
        li.appendChild(b); sugg.appendChild(li);
      }
      sugg.hidden = !found.length;
      if (!found.length && q.trim().length >= 3) say('No place of that name on this map. Try the nearest town, or a latitude and longitude.', true);
    }
    let timer = 0;
    input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(suggest, 140); });
    input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') { const first = sugg.querySelector('button'); if (first && !sugg.hidden) first.click(); else suggest().then(() => { const f = sugg.querySelector('button'); if (f) f.click(); }); }
    });
    geo.addEventListener('click', () => {
      if (!navigator.geolocation) { say('This browser has no location service. Type a place name instead.', true); return; }
      say('Asking the device where it is\u2026');
      navigator.geolocation.getCurrentPosition(
        async (pos) => { const { latitude: la, longitude: lo } = pos.coords; const near = await nearestPlace(la, lo); choose(la, lo, near ? `Near ${placeLabel(near)}` : 'Where you are'); },
        (err) => say(err && err.code === 1 ? 'Location was not allowed. Type a place name instead.' : 'The device could not say where it is. Type a place name instead.', true),
        { enableHighAccuracy: false, timeout: 12000, maximumAge: 3600000 },
      );
    });
    show(G.place);
    // a place carried in the address (?at=36.85,-76.29) or remembered from last time
    let want = null;
    try {
      const at = new URLSearchParams(location.search).get('at');
      const m = at && /^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(at);
      if (m) want = { lat: +m[1], lon: +m[2], label: null };
      else if (!G.place) want = JSON.parse(localStorage.getItem('dawnchorus.place') || 'null');
    } catch (err) { /* no address, no storage */ }
    if (want && Number.isFinite(want.lat) && Number.isFinite(want.lon) && !G.place) choose(want.lat, want.lon, want.label);
  }

  function yearCard(e) {
    const sim = G.sim, y = e.year, g = e.goal, st = e.stats, next = sim.goals[y + 1];
    const c = el('div', 'card');
    let h = `<p class="kicker">The year turns</p><h1 class="small">Year ${y + 1}</h1><hr class="dawnrule"><div class="tally">`;
    h += `<div><span>Young fledged</span><b>${st.fledged}</b></div>`;
    h += `<div><span>Most species in one dawn</span><b>${st.maxVoices}</b></div>`;
    h += `<div><span>Best dawn</span><b>${fmt(st.maxChorus)} Song</b></div>`;
    h += `<div><span>Staked hexes held</span><b>${st.held}</b></div>`;
    h += `<div><span>Resident pairs through the winter</span><b>${e.wintered}</b></div>`;
    h += `<div><span>Wild land</span><b>${e.wild} of ${G.wild0} hexes</b></div></div>`;
    h += `<div class="goalbox${g.done ? ' met' : ''}"><small>${g.done ? `Goal met · +${g.pts}` : 'Goal missed'}</small>${g.text}${g.done ? '' : ` (${g.got} of ${g.need})`}</div>`;
    if (next) h += `<div class="goalbox"><small>Year ${y + 2}</small>${next.text}</div>`;
    h += `<p class="dim">${y + 1 < YEARS ? 'Spring. The migrants are coming back, most surely the pairs that raised young here.' : 'One more dawn.'}</p>`;
    c.innerHTML = h;
    const row = el('div', 'btns');
    const go = btn(y + 1 < YEARS ? `Begin year ${y + 2}` : 'Watch the fifth spring', '', () => closeOverlay()); go.dataset.focus = '1';
    row.appendChild(go); c.appendChild(row);
    openOverlay('year', c);
  }

  function finalCard() {
    const sim = G.sim, f = sim.final;
    if (!f) return;
    let best = 0;
    try { best = +(localStorage.getItem('dawnchorus.best') ?? localStorage.getItem('dawnline.best')) || 0; if (f.total > best) localStorage.setItem('dawnchorus.best', String(f.total)); } catch (e) { /* storage may be unavailable */ }
    const c = el('div', 'card');
    const p = f.parts;
    let h = `<p class="kicker">The fifth spring</p><h1 class="small">Morning shows what held</h1><hr class="dawnrule"><div class="tally reveal">`;
    h += `<div><span>Young fledged, ${f.fledged} in four years</span><b>${p.fledged}</b></div>`;
    h += `<div><span>Year goals</span><b>${p.goals}</b></div>`;
    h += `<div><span>Staked hexes held, ${sim.stats.held} &times; 3</span><b>${p.held}</b></div>`;
    h += `<div><span>Voices at the last dawn, ${f.voices} &times; 2</span><b>${p.voices}</b></div>`;
    h += `<div><span>Species nesting, ${f.species} &times; 6</span><b>${p.species}</b></div>`;
    h += `<div><span>Rare species, ${p.rare / 10} &times; 10</span><b>${p.rare}</b></div>`;
    h += `<div class="total"><span>All told</span><b>${f.total}</b></div></div>`;
    h += `<p class="rank">${f.rank}</p>`;
    const nextRank = RANKS.find(([min]) => min > f.total);
    h += `<p class="dim">${f.pairs} native pairs on ${f.wild} wild hexes, of ${G.wild0} at the start. The last dawn was worth ${fmt(f.chorus)} Song.${nextRank ? ` ${nextRank[1]} begins at ${nextRank[0]}.` : ''}${best && best >= f.total ? ` Your best is ${best}.` : best ? ` Your best was ${best}.` : ''} Land number ${f.seed}.</p>`;
    if (G.place && G.place.winter.length + G.place.passing.length) h += `<p class="dim">${sim.guestSeen.size} of the ${num(G.place.winter.length + G.place.passing.length)} birds that winter here or pass through were seen in the four years. They are in the guide.</p>`;
    c.innerHTML = h;
    const row = el('div', 'btns');
    const w = btn('Watch the four years', '', () => { closeOverlay(); G.do.lapse(finalCard); }); w.dataset.focus = '1';
    row.appendChild(w);
    row.appendChild(btn('New land', 'ghost', () => { closeOverlay(); G.do.newGame(); }));
    row.appendChild(btn('This land again', 'ghost', () => { closeOverlay(); G.do.newGame(f.seed); }));
    row.appendChild(btn('Another place', 'ghost', () => { closeOverlay(); G.do.newGame(); intro(); }));
    row.appendChild(btn('Look at the land', 'ghost', () => { closeOverlay(); toast('Open the guide to see the results again.', 'info', -1, 8); }));
    c.appendChild(row);
    openOverlay('final', c);
  }

  // ---------- field guide ----------
  const srcLine = (src, lead = 'Checked against') => '<p class="i-src">' + lead + ' ' + src.map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${n}</a>`).join(', ') + '.</p>';
  function speciesDetail(def, known) {
    const sim = G.sim, st = sim.stats.bySp[def.id] || { pairs: 0, fledged: 0 };
    const d = el('div', 'g-detail');
    const p = portraitEl(def, 288, 234, !known); p.style.cssText = ''; d.appendChild(p);
    if (!known) { d.appendChild(el('div', '', '<div class="i-name" style="margin-top:12px">Not yet seen</div><p class="i-p">It has not passed over this land. Some birds only come when the land is ready for them, and a few not before the second or third year.</p>')); return d; }
    let h = `<div class="i-name" style="margin-top:12px">${def.name}</div><div class="i-sci">${def.sci}</div>`;
    if (def.guest) {
      const where = { water: 'open water', marsh: 'marsh and the water\u2019s edge', open: 'open ground', scrub: 'thicket and meadow', wood: 'woods and thicket' }[def.haunt];
      h += `<p class="i-p"><b>${def.guest === 'winter' ? 'A winter guest' : def.placed ? 'A bird from the checklist' : def.listed ? 'A bird from the country\u2019s list' : def.old ? 'A bird from the old records' : def.stray ? 'A stray' : def.beyond ? 'A bird from beyond the checklist' : 'A bird of passage'}.</b> ${def.guest === 'winter'
        ? `It is on this square\u2019s list in January and not in June. In the game it comes to ${where} in winter, nests nowhere on the land and earns no Song.`
        : def.placed ? `The bird records hold none of it anywhere on the map. The checklist of North American birds lists it on this record: ${esc(def.placed)}. This square takes in a place that record names, and in the game it may turn up, once in a long while, among the migrants at a spring or autumn dawn.`
        : def.listed ? `${esc(def.listed)}\u2019s own bird list names it, but no open record since 1950 puts it on this square or anywhere else in ${esc(def.listed)}. No one has found it a regular territory here; it is here on the list\u2019s word. ${def.listedSquares > 1 ? `Its chance is spread over all ${def.listedSquares} squares of the country, so on any one` : 'In the game'} it may turn up, once in a long while, among the migrants at a spring or autumn dawn.`
        : def.old ? 'The records since 2005 hold none of it anywhere on the map. It is here on the strength of an older record or a museum skin from this part of the map, and in the game it may turn up, once in a long while, among the migrants at a spring or autumn dawn.'
        : def.scarce ? 'It is on no square\u2019s list. A few records put it in this part of the map, and in the game it may turn up among the migrants at a spring or autumn dawn.'
        : def.stray ? 'It has been recorded in this part of the map, and the AOS checklist counts it an accidental on this continent. In the game it may turn up among the migrants at a spring or autumn dawn.'
        : def.beyond ? 'The checklist of North American birds does not count it, but people have recorded it in this part of the map: a stray from far off, a bird at the edge of its range, or an escape from a cage, a park or a zoo. The records do not say which. In the game it may turn up among the migrants at a spring or autumn dawn.'
          : 'It has been recorded in this part of the map, but is on neither the June list nor the January one: a migrant going through, or a bird that seldom comes. In the game it may turn up among the migrants at a spring or autumn dawn.'}</p>`;
      h += `<div class="i-rows"><div class="i-row"><span>${def.guest === 'winter' ? 'In January' : 'Over the year'}</span><b>${COMMON_WORD[def.cls]}</b></div></div>`;
      if (def.gen) {
        const d = def.data;
        h += '<h3 class="i-life-h">What the tables say</h3><p class="i-life-note">This bird is drawn and voiced from measurements, not painted by hand, so the picture is a sketch and not a field mark.</p><dl class="i-life">';
        if (def.kin) h += `<dt>A stand-in</dt><dd>${def.beyond ? 'The trait table has no row for this bird under its own name.' : 'The trait table holds only birds thought to survive, and it has no row for this one.'} The figures and the sketch are those of a living relative, the ${esc(def.kin)}.</dd>`;
        h += `<dt>Weight</dt><dd>About ${d.mass >= 100 ? Math.round(d.mass) : d.mass} g.</dd>`;
        if (HAB_WORD[d.hab]) h += `<dt>Country</dt><dd>${HAB_WORD[d.hab][0].toUpperCase() + HAB_WORD[d.hab].slice(1)}.</dd>`;
        if (NICHE_WORD[d.niche]) h += `<dt>Food</dt><dd>Mostly ${NICHE_WORD[d.niche]}.</dd>`;
        h += nestRow(def); h += huntRow(def); h += dawnRow(def); h += companyRow(def); h += songsRow(def);
        h += `<dt>Voice</dt><dd>Pitched near ${num(Math.round(d.hz / 10) * 10)} Hz, ${d.measured ? 'the measured peak of its song' : def.order === 'Passeriformes' ? 'the usual pitch for a songbird of its weight' : 'scaled from its weight'}. The pattern of notes is the game\u2019s own.</dd>`;
        h += '</dl>' + srcLine([['AVONET', 'https://doi.org/10.1111/ele.13898'], ['eBird counts', 'https://doi.org/10.15468/aomfnb'], ['song frequencies', 'https://doi.org/10.5061/dryad.n2z34tmzr'], ['GBIF', 'https://www.gbif.org/dataset/4fa7b334-ce0d-4e88-aaae-2e0c138d049e'], ['AOS checklist', 'https://checklist.americanornithology.org/']]);
      } else h += `<p class="i-fact">${def.fact}</p>`;
      d.appendChild(el('div', '', h));
      return d;
    }
    h += `<p class="i-p"><b>${def.invader ? 'Where it turns up' : 'Needs'}.</b> ${def.needs}</p><div class="i-rows">`;
    h += `<div class="i-row"><span>Nest</span><b>${def.nestWord || NEST_WORD[def.nest] || def.nest}</b></div>`;
    h += `<div class="i-row"><span>Feeds within</span><b>${def.range} ${def.range === 1 ? 'hex' : 'hexes'}</b></div>`;
    h += `<div class="i-row"><span>Clutch</span><b>${def.clutch} eggs · ${def.broods} ${def.broods === 1 ? 'brood' : 'broods'}</b></div>`;
    if (!def.invader) h += `<div class="i-row"><span>Dawn song</span><b>${fmt(def.song)}</b></div><div class="i-row"><span>Each fledgling</span><b>${def.pts} ${def.pts === 1 ? 'point' : 'points'}</b></div>`;
    h += `<div class="i-row"><span>${def.resident ? 'Resident' : 'Migrant'}</span><b>${st.pairs} ${st.pairs === 1 ? 'pair' : 'pairs'} now · ${st.fledged} fledged</b></div></div>`;
    h += `<div class="tags">${foodChips(def.diet)}</div>`;
    if (def.powerName) h += `<p class="i-p"><b>${def.powerName}.</b> ${def.powerText}</p>`;
    h += `<p class="i-fact">${def.fact}</p>`;
    const life = LIFE[def.id];
    if (def.gen) {
      const d = def.data, cell = G.place && G.place.cell;
      h += '<h3 class="i-life-h">What the tables say</h3><p class="i-life-note">This bird is drawn and voiced from measurements, not painted by hand. Its shape follows its bill, leg, wing and tail lengths; its colours are its family\u2019s, so the picture is a sketch and not a field mark.</p><dl class="i-life">';
      h += `<dt>Weight</dt><dd>About ${d.mass >= 100 ? Math.round(d.mass) : d.mass} g.</dd>`;
      if (HAB_WORD[d.hab]) h += `<dt>Country</dt><dd>${HAB_WORD[d.hab][0].toUpperCase() + HAB_WORD[d.hab].slice(1)}.</dd>`;
      if (NICHE_WORD[d.niche]) h += `<dt>Food</dt><dd>Mostly ${NICHE_WORD[d.niche]}.</dd>`;
      h += nestRow(def); h += huntRow(def); h += dawnRow(def); h += companyRow(def); h += songsRow(def);
      const nw = nestWords(d.nest);
      h += `<dt>Nest</dt><dd>${nw || 'Not in the nest table. The game gives it the site its family and country suggest.'}</dd>`;
      h += `<dt>Eggs</dt><dd>${d.clutch ? `About ${d.clutch} to a clutch${d.inferred.includes('c') ? ' (the middle figure for its family; none is recorded for the species)' : ''}` : 'No clutch size on record; the game assumes four'}${d.broods ? `, ${d.broods} ${d.broods === 1 ? 'clutch' : 'clutches'} a year${d.inferred.includes('b') ? ' (family figure)' : ''}` : ''}.</dd>`;
      h += `<dt>Here in June</dt><dd>${COMMON_WORD[def.cls]} on this square\u2019s June list${cell && cell.january ? (def.resident ? ', and still on the list in January' : ', and gone from it by January') : ''}.${d.introduced ? ' Introduced to North America.' : ''}</dd>`;
      h += `<dt>Voice</dt><dd>Pitched near ${num(Math.round(d.hz / 10) * 10)} Hz, ${d.measured ? 'the measured peak of its song' : def.order === 'Passeriformes' ? 'the usual pitch for a songbird of its weight' : 'scaled from its weight'}. The pattern of notes is the game\u2019s own, not a recording of the bird.</dd>`;
      if (def.name.includes(' / ')) h += '<dt>Two names</dt><dd>The records do not tell these species apart, so they share one entry, as a birder writes a slash between two birds that cannot be separated in the field.</dd>';
      if (def.also) h += `<dt>Also here</dt><dd>The records file ${esc(def.also.join(' and '))} with this bird, so any seen here ${def.also.length > 1 ? 'are' : 'is'} counted as it.</dd>`;
      h += '</dl>' + srcLine([['AVONET', 'https://doi.org/10.1111/ele.13898'], ['eBird counts', 'https://doi.org/10.15468/aomfnb'], ['Nest traits database', 'https://doi.org/10.5281/zenodo.10128906'], ['Amniote life-history database', 'https://doi.org/10.1890/15-0846R.1'], ['song frequencies', 'https://doi.org/10.5061/dryad.n2z34tmzr'], ['GBIF', 'https://www.gbif.org/dataset/4fa7b334-ce0d-4e88-aaae-2e0c138d049e']]);
    } else if (life) {
      h += '<h3 class="i-life-h">The bird itself</h3><p class="i-life-note">The numbers above are the game\u2019s. These are the bird\u2019s.</p><dl class="i-life">';
      for (const [k, label] of LIFE_LABELS) if (life[k]) h += `<dt>${label}</dt><dd>${life[k]}</dd>`;
      h += nestRow(def); h += huntRow(def); h += dawnRow(def); h += companyRow(def); h += songsRow(def);
      h += '</dl>' + srcLine([...life.src, ...(def.group ? [['eBird counts', 'https://doi.org/10.15468/aomfnb']] : [])]);
    }
    d.appendChild(el('div', '', h));
    return d;
  }
  // ---------- the field guide that fills itself in (js/book.js) ----------
  // when an event happened, in the land's own terms: a real date on a kept land, a season and year otherwise
  function dateAt(t) {
    const day = Math.floor(t / DAY);
    if (G.keep) return new Date(Date.parse(dateOf(dayNumber(G.keep.land.firstDay) + day) + 'T12:00:00Z')).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
    return `${SEASONS[Math.floor(day / DAYS_PER_SEASON) % 4].toLowerCase()} of year ${Math.floor(day / DAYS_PER_YEAR) + 1}`;
  }
  const sections = () => rosterOf(SPECIES, G.place);
  const rosterSize = () => sections().reduce((n, s) => n + s.defs.length, 0);
  const pageOf = (def) => G.book.pages.get(def.id);
  // which part of a page a row of the tables belongs to: seen (the bird itself), heard, nested, fledged
  const ROW_STAGE = { 'First song': 'heard', 'Songs heard': 'heard', Voice: 'heard', Nesting: 'nested', Nest: 'nested', Eggs: 'nested', Company: 'nested',
    Hunts: 'fledged', 'Robs nests': 'fledged', Lives: 'fledged', Eats: 'fledged', 'Its year': 'fledged', 'With people': 'fledged', 'From study': 'fledged' };
  const PART = {
    heard: ['Song', 'Its song fills in when it sings at dawn on your land.'],
    nested: ['Nest', 'Its nest fills in when a pair lays eggs on your land.'],
    fledged: ['The whole bird', 'The rest of its page fills in when a pair raises young here.'],
  };
  const sectionOf = (def) => (def.guest === 'winter' ? 'winter' : def.guest ? 'passing' : def.invader ? 'intro' : 'nest');
  function hintFor(def) {
    const common = def.cls != null ? COMMON_WORD[def.cls] : '';
    switch (sectionOf(def)) {
      case 'winter': return `It winters on this square${common ? `: ${common.toLowerCase()} on its January list` : ''}. A winter here may bring it.`;
      case 'passing': return 'It passes through this part of the map, or strays into it. A spring or autumn dawn may bring it, once in a while.';
      case 'intro': return `A bird brought to this continent from another. ${def.needs || ''}`;
      default: return `${common ? `${common} on this square\u2019s June list. ` : ''}<b>It needs:</b> ${def.needs}`;
    }
  }
  // js/lifelist.js: the birds met on foot
  const metLine = (def) => { const m = met(def); return m ? `Met on foot ${new Date(m.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}, ${esc(m.where)}.${knows(def) ? ' You know its song.' : heardOut(def) ? ` Its song: heard out ${heardOut(def)} of ${SONGS} times.` : ''}` : ''; };
  function pageDetail(def) {
    const pg = pageOf(def);
    if (!pg) {
      const d = el('div', 'g-detail');
      const p = portraitEl(def, 288, 234, true); p.style.cssText = ''; d.appendChild(p);
      d.appendChild(el('div', '', `<div class="i-name" style="margin-top:12px">Not yet seen</div><p class="i-p">${hintFor(def)}</p>`));
      if (metLine(def)) d.appendChild(el('p', 'i-first', metLine(def)));
      return d;
    }
    const d = speciesDetail(def, true);
    // first seen, under the name
    const sci = d.querySelector('.i-sci');
    if (sci) sci.insertAdjacentElement('afterend', el('p', 'i-first', `First seen ${dateAt(pg.seen)}, ${HOW[pg.how] || 'on the land'}.${metLine(def) ? ' ' + metLine(def) : ''}`));
    const stages = stagesFor(def);
    if (stages.length === 1) return d; // a guest's page is whole once it is seen
    // gather the rows of the tables by the part of the page they belong to
    const dl = d.querySelector('dl.i-life'), parts = { heard: [], nested: [], fledged: [] };
    if (dl) {
      for (const dt of [...dl.querySelectorAll('dt')]) {
        const dd = dt.nextElementSibling, k = ROW_STAGE[dt.textContent];
        if (k) { parts[k].push(dt, dd); dt.remove(); dd && dd.remove(); }
      }
    }
    const fact = d.querySelector('.i-fact'); if (fact) { parts.fledged.push(fact); fact.remove(); }
    const src = d.querySelector('.i-src'); if (src) src.remove();
    const host = d.lastElementChild;
    for (const k of stages.slice(1)) {
      const box = el('div', 'g-part' + (pg[k] != null ? '' : ' locked'));
      box.appendChild(el('h3', 'i-life-h', PART[k][0] + (pg[k] != null ? `<small>${dateAt(pg[k])}</small>` : '')));
      if (pg[k] == null) box.appendChild(el('p', 'i-life-note', PART[k][1]));
      else if (!parts[k].length) box.appendChild(el('p', 'i-life-note', 'Nothing more on record for this part.'));
      else { const l = el('dl', 'i-life'); for (const n of parts[k]) (n.tagName === 'DT' || n.tagName === 'DD' ? l : box).appendChild(n); if (l.children.length) box.insertBefore(l, box.children[1] || null); }
      host.appendChild(box);
    }
    if (src && fillOf(pg) === 1) host.appendChild(src);
    return d;
  }
  // a small picture drawn only when it scrolls into view: a place can have hundreds of birds
  let lazy = null;
  function lazyPortrait(holder, def, w, h, dark) {
    holder.dataset.w = w; holder.dataset.h = h; holder._def = def; holder._dark = dark;
    if (!lazy) lazy = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { const n = e.target; lazy.unobserve(n); const p = portraitEl(n._def, +n.dataset.w, +n.dataset.h, n._dark); p.style.cssText = ''; n.replaceWith(p); } }, { rootMargin: '200px' });
    lazy.observe(holder);
  }
  function pips(def, pg) {
    return '<i class="pips">' + stagesFor(def).map((s) => `<b class="${pg && pg[s] != null ? 'on' : ''}" title="${s}"></b>`).join('') + '</i>';
  }
  // the box in the side column: how full the guide is, and the newest pages
  let bookKey = '';
  function refreshBook() {
    const n = rosterSize(), c = G.book.counts, key = `${c.seen}|${c.heard}|${c.nested}|${c.fledged}|${n}`;
    if (key === bookKey) return;
    bookKey = key;
    $('guideBtn').innerHTML = `Guide <b>${c.seen}</b><span class="of">/${n}</span>`;
    const box = $('bookBox');
    box.replaceChildren();
    const head = el('button', 'bk-head'); head.type = 'button';
    head.innerHTML = `<h2>Field guide</h2><b>${c.seen}</b> <span>of ${n} birds of this place</span><span class="bk-bar"><i style="width:${(c.seen / Math.max(1, n)) * 100}%"></i></span>`;
    head.addEventListener('click', () => openGuide('birds'));
    box.appendChild(head);
    const recent = [...G.book.pages.values()].sort((a, b) => Math.max(b.seen, b.heard ?? -1, b.nested ?? -1, b.fledged ?? -1) - Math.max(a.seen, a.heard ?? -1, a.nested ?? -1, a.fledged ?? -1)).slice(0, 6);
    if (!recent.length) { box.appendChild(el('p', 'dim bk-none', 'Empty for now. Every bird that shows itself on the land gets a page.')); return; }
    const row = el('div', 'bk-recent');
    for (const pg of recent) {
      const b = el('button', 'bk-sp'); b.type = 'button'; b.title = pg.def.name;
      const p = portraitEl(pg.def, 56, 44, false); p.style.cssText = ''; b.appendChild(p);
      b.insertAdjacentHTML('beforeend', pips(pg.def, pg));
      b.addEventListener('click', () => { guideSel = pg.def; openGuide('birds'); });
      row.appendChild(b);
    }
    box.appendChild(row);
  }
  // a new page, or a page filling in: a card for a new bird, a line for the rest
  const foundQ = [];
  let foundT = 0, foundBusy = false;
  function found(marks) {
    for (const m of marks) foundQ.push(m);
    if (!foundBusy) nextFound();
  }
  function nextFound() {
    const m = foundQ.shift();
    if (!m) { foundBusy = false; return; }
    foundBusy = true;
    const card = $('found');
    if (m.stage === 'seen') {
      card.replaceChildren();
      const p = portraitEl(m.def, 120, 96, false); p.style.cssText = ''; card.appendChild(p);
      card.appendChild(el('div', 'f-text', `<small>New in your field guide</small><b>${esc(m.def.name)}</b><span>${esc(HOW[m.how] || '')}</span>`));
      card.onclick = () => { guideSel = m.def; openGuide('birds'); };
      card.classList.add('show');
      G.audio.cue('find');
      // and the bird itself, once, if the guide is not running through a backlog
      if (G.audio.on && foundQ.length < 3 && !m.def.invader) setTimeout(() => G.audio.sing(m.def, 0, 0.6, { force: true }), 380);
      clearTimeout(foundT);
      foundT = setTimeout(() => { card.classList.remove('show'); setTimeout(nextFound, 450); }, foundQ.length > 4 ? 1600 : 4200);
    } else {
      log(`${m.def.name}: ${PART[m.stage][0].toLowerCase()} added to your field guide.`, 'good');
      setTimeout(nextFound, 0);
    }
  }
  // back after a while: what came while the keeper was away (the book is rebuilt from the replay, so count it)
  function whileAway(land, book) {
    const key = `dawnchorus.bookSeen.${land.seed}.${land.firstDay}`;
    let before = null; try { before = JSON.parse(localStorage.getItem(key)); } catch (e) { /* storage may be unavailable */ }
    const now = book.counts.seen;
    try { localStorage.setItem(key, JSON.stringify(now)); } catch (e) { /* storage may be unavailable */ }
    if (before == null || now <= before) return;
    const fresh = [...book.pages.values()].sort((a, b) => b.seen - a.seen).slice(0, now - before).map((pg) => pg.def);
    toast(`While you were away, ${now - before} new ${now - before === 1 ? 'bird' : 'birds'} for your field guide: ${nameSome(fresh, 3)}.`, 'good', -1, 10);
  }

  function openGuide(tab, def) {
    if (overlayKind && overlayKind !== 'guide') return;
    if (def) guideSel = def;
    if (tab) guideTab = tab;
    const sim = G.sim;
    const c = el('div', 'card wide');
    const top = el('div', 'g-top');
    const secs = sections(), all = secs.flatMap((x) => x.defs), known = (d) => !!pageOf(d);
    const cn = G.book.counts;
    top.appendChild(el('h1', 'small', G.keep && G.keep.visit && !G.keep.visit.wild ? `${esc(G.keep.visit.name)}\u2019s field guide` : 'Field guide'));
    top.appendChild(el('span', 'num g-count', `<b>${cn.seen}</b> of ${all.length} birds of this place <small>${cn.heard} heard singing \u00b7 ${cn.nested} nesting \u00b7 ${cn.fledged} raised young</small>`));
    const tabs = el('div', 'tabs');
    for (const [id, name] of [['birds', 'Birds'], ['land', 'Land'], ['notes', 'Notes']]) {
      const b = el('button', guideTab === id ? 'on' : ''); b.type = 'button'; b.textContent = name;
      b.addEventListener('click', () => openGuide(id)); tabs.appendChild(b);
    }
    top.appendChild(tabs);
    const x = el('button', 'i-close', '&times;'); x.type = 'button'; x.setAttribute('aria-label', 'Close the guide'); x.addEventListener('click', closeOverlay); x.dataset.focus = '1';
    top.appendChild(x);
    c.appendChild(top);
    if (guideTab === 'birds') {
      const body = el('div', 'g-body'), grid = el('div', 'g-grid'), left = el('div', 'g-left');
      if (!guideSel || !all.includes(guideSel)) guideSel = all.filter(known).sort((x, y) => pageOf(y).seen - pageOf(x).seen)[0] || all[0];
      let detail = pageDetail(guideSel);
      const tiles = [];
      for (const sec of secs) {
        const got = sec.defs.filter(known).length;
        const hd = el('h3', 'g-sec', `${sec.name} <span>${got} of ${sec.defs.length}</span>`); grid.appendChild(hd);
        for (const d of sec.defs) {
          const pg = pageOf(d);
          const b = el('button', 'g-sp' + (pg ? '' : ' unseen') + (d === guideSel ? ' sel' : '')); b.type = 'button';
          const ph = el('i', 'g-ph'); b.appendChild(ph); lazyPortrait(ph, d, 92, 74, !pg);
          b.appendChild(el('span', '', pg ? esc(d.name) : '?'));
          b.appendChild(el('small', '', pg ? pips(d, pg) : (d.cls != null ? COMMON_WORD[d.cls].toLowerCase() : '&nbsp;')));
          b.addEventListener('click', () => {
            guideSel = d;
            for (const o of grid.querySelectorAll('.g-sp.sel')) o.classList.remove('sel');
            b.classList.add('sel');
            const nd = pageDetail(d); detail.replaceWith(nd); detail = nd;
            if (window.innerWidth <= 760) nd.scrollIntoView({ block: 'start', behavior: 'smooth' });
          });
          tiles.push([b, d, hd]); grid.appendChild(b);
        }
      }
      // find a bird by name (only birds already seen have names), or show only the pages still empty
      const bar = el('div', 'g-bar'), find = el('input', 'g-find'); find.type = 'search'; find.placeholder = 'Find a bird you have seen'; find.setAttribute('aria-label', 'Find a bird by name');
      const only = el('select', 'g-only'); only.setAttribute('aria-label', 'Which pages to show');
      only.innerHTML = '<option value="all">Every page</option><option value="seen">Seen</option><option value="empty">Not yet seen</option><option value="part">Still filling in</option>';
      const apply = () => {
        const q = find.value.trim().toLowerCase(), w = only.value, shown = new Set();
        for (const [b, d, hd] of tiles) {
          const pg = pageOf(d);
          const ok = (!q || (pg && d.name.toLowerCase().includes(q))) && (w === 'all' || (w === 'seen' ? !!pg : w === 'empty' ? !pg : pg && fillOf(pg) < 1));
          b.hidden = !ok; if (ok) shown.add(hd);
        }
        for (const hd of grid.querySelectorAll('.g-sec')) hd.hidden = !shown.has(hd);
      };
      find.addEventListener('keydown', (e) => e.stopPropagation());
      find.addEventListener('input', apply); only.addEventListener('change', apply);
      bar.appendChild(find); bar.appendChild(only);
      left.appendChild(bar); left.appendChild(grid); body.appendChild(left);
      body.appendChild(detail); c.appendChild(body);
      requestAnimationFrame(() => { const sel = grid.querySelector('.g-sp.sel'); if (sel) sel.scrollIntoView({ block: 'nearest' }); });
    } else if (guideTab === 'land') {
      const body = el('div', 'g-body single g-ref');
      let h = '';
      if (G.keep) {
        const day = (t) => new Date(Date.parse(dateOf(dayNumber(G.keep.land.firstDay) + dayOf(t)) + 'T12:00:00Z')).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
        const link = (c) => `<a href="https://github.com/jedelman/jason-edelman.org/tree/${esc(c)}/dawn-chorus" target="_blank" rel="noopener">${esc(c.slice(0, 7))}</a>`;
        h += `<h3>The rules this land grew under</h3><dl><dt>Versions of the game</dt><dd>${pinsOf(G.keep.land).map((p) => `${link(p.commit)} from ${day(p.t)}`).join(', then ')}. When the game changes, a land takes up the new rules from that day on. What has already happened on it stays as it was.</dd></dl>`;
      }
      if (G.place) {
        const pl = G.place, e = pl.eco, cl = pl.cell, sq = `${Math.abs(cl.lat)}\u00b0${cl.lat < 0 ? 'S' : 'N'} ${Math.abs(cl.lon)}\u00b0${cl.lon < 0 ? 'W' : 'E'}`;
        const names = (a) => a.map((d) => esc(d.name)).join(', ');
        h += `<h3>This place</h3><dl><dt>${esc(pl.label)}</dt><dd>${e.src === 'resolve'
          ? `${esc(e.name)}, which the RESOLVE map of the world\u2019s ecoregions puts among the ${esc(e.l1name.toLowerCase())}.`
          : `${esc(e.name)} (${e.code}), part of ${esc(e.l2name)}, in the ${esc(e.l1name)}.`} ${esc(pl.land.says)}${pl.land.own ? ' The words for the ground here are the game\u2019s own.' : ''}</dd>`;
        const nc = cl.from && cl.src ? cl.src : cl;
        h += `<dt>The birds that nest</dt><dd>${pl.species.length} species, from ${num(nc.n)} June records in the one-degree square whose south-west corner is ${sq}${cl.from ? `. They are borrowed, because this place\u2019s own square has too few June records: the list is from the square at ${esc(cl.from)}` : ''}. ${pl.species.filter((d) => d.painted).length} of them are painted by hand; the rest are drawn from measurements.`;
        if (nc.january) h += ` A bird counts as staying the winter when it is still on the square\u2019s list in January (${num(nc.january)} records).`;
        h += `<details><summary>All ${pl.species.length} by name</summary>${names(pl.species.slice().sort((a, b) => (a.name < b.name ? -1 : 1)))}.</details></dd>`;
        if (pl.parasites.length) h += `<dt>Lays in other birds\u2019 nests</dt><dd>${names(pl.parasites)}. ${pl.parasites.length > 1 ? 'They build' : 'It builds'} no nest, so ${pl.parasites.length > 1 ? 'they are' : 'it is'} in the game as the eggs that turn up in open nests near lawn and roofs.</dd>`;
        if (pl.winter.length) h += `<dt>Winter guests</dt><dd>${pl.winter.length} species on the January list and not the June one${cl.lentWinter ? ' (borrowed with the nesting birds)' : ''}. ${G.keep ? 'They come and go through the winter, to ground that suits them: a common bird may stay for months, a stray a day or two.' : 'Some of them come each winter, to ground that suits them.'}<details><summary>All ${pl.winter.length} by name</summary>${names(pl.winter)}.</details></dd>`;
        if (pl.passing.length) {
          const strays = pl.passing.filter((d) => d.stray).length;
          h += `<dt>Passing through, and strays</dt><dd>${pl.passing.length} species recorded in this part of the map in some month, and on neither list${cl.lentPassing ? ' (borrowed with the nesting birds)' : ''}: migrants going through, birds that seldom come${strays ? `, and ${strays} that the AOS checklist counts as accidental on the continent` : ''}. A few turn up at a spring or autumn dawn when the land has food to spare.<details><summary>All ${pl.passing.length} by name</summary>${names(pl.passing)}.</details></dd>`;
        }
        h += `<dt>What the lists are</dt><dd>Every bird reported here since 2005, mostly by people keeping eBird checklists. The June list is nearly all breeding birds, with a few late migrants and summering strays; a bird is left off it below three in ten thousand records. The January list is read the same way. Everything else recorded even once, in any month, is a visitor, counted over a block two degrees on a side. The lists miss birds that are hard to find, and thin where few people go.</dd></dl>`
          + srcLine([e.src === 'resolve' ? ['RESOLVE Ecoregions 2017', 'https://ecoregions.appspot.com/'] : ['CEC Ecological Regions of North America', 'https://www.epa.gov/eco-research/ecoregions-north-america'], ['GBIF occurrence records', 'https://www.gbif.org/'], ['eBird Observation Dataset', 'https://doi.org/10.15468/aomfnb'], ['AOS Checklist of North and Middle American Birds', 'https://checklist.americanornithology.org/']], 'Made from')
          + '<p class="i-src">Place names from <a href="https://www.geonames.org/" target="_blank" rel="noopener noreferrer">GeoNames</a> (CC BY 4.0). Measurements from <a href="https://doi.org/10.1111/ele.13898" target="_blank" rel="noopener noreferrer">AVONET</a>, nest sites from <a href="https://doi.org/10.1038/s41597-023-02837-1" target="_blank" rel="noopener noreferrer">Chia et al. 2023</a> (CC BY 4.0), clutches from the <a href="https://doi.org/10.1890/15-0846R.1" target="_blank" rel="noopener noreferrer">Amniote database</a>.</p>';
      }
      h += '<h3>Ground</h3><dl>' + TERRAIN.filter((t, i) => !G.place || i > 6 || G.place.land.mix[i] > 0 || G.place.land.trees !== 'none').map((t) => `<dt>${t.name}</dt><dd>${t.note}</dd>`).join('') + '</dl>';
      h += '<h3>Works</h3><dl>' + TOOLS.map((t) => `<dt>${t.name}</dt><dd>${t.text}</dd>`).join('') + '</dl>';
      h += '<h3>Things to watch for</h3><dl>'
        + '<dt>The young of the year</dt><dd>Fledged young stay near the nest. Migrants take theirs south in autumn; residents keep theirs until spring.</dd>'
        + '<dt>The gathering</dt><dd>From midsummer until the migrants leave, the young of the birds that flock after nesting gather over the widest marsh each evening: swallows, blackbirds, waxwings and their like. Wrens, thrushes, owls and the others that keep to themselves stay home. The flock is as large as the number of those young you fledged.</dd>'
        + '<dt>Leaving and coming back</dt><dd>Flocks overhead move up the land in spring and summer and down it in autumn and winter. Your own migrants leave by the south edge and return by it.</dd>'
        + (G.place ? '<dt>Winter guests</dt><dd>Each winter some of this country&rsquo;s winter birds come to ground that suits them. They do not nest and earn no Song.</dd>' : '<dt>Winter guests</dt><dd>Ducks raft on open water and geese graze meadow and lawn. They do not nest and earn no Song.</dd>')
        + '<dt>Lights at night</dt><dd>Every nest shows as a light in its bird&rsquo;s colour until the dawn line reaches it.</dd>'
        + '<dt>The years in a minute</dt><dd>The land keeps a record of every dawn. Play it back from the top of this page, or after the last dawn.</dd></dl>';
      h += '<h3>What takes a nest</h3><dl>'
        + '<dt>Where the nest is</dt><dd>Most nests that fail are found by a predator. An open nest is found about three times as often as a nest in a hole or a box, whether it is on the ground, in a shrub or in the canopy. Burrows, colonies and the big stick nests on platforms are found least.</dd>'
        + '<dt>The edge</dt><dd>An open nest that touches lawn or built ground is found half again as often. Holes and boxes are not affected.</dd>'
        + '<dt>A guard</dt><dd>Nests on a red-winged blackbird&rsquo;s hex and the six around it are found a third as often. A killdeer does the same for its own nest and no other.</dd>'
        + '<dt>Cowbirds</dt><dd>Lawn or built ground within 2 hexes lets cowbirds reach an open nest. They reach half as many beside red-winged blackbirds.</dd>'
        + '<dt>Starlings</dt><dd>They need lawn within 5 hexes. They take woodpecker holes and big boxes, and cannot get into a small box.</dd>'
        + '<dt>Cats</dt><dd>A cat hunts near the house it came from, most of all in the first hex or two.</dd></dl>';
      h += `<h3>Neighbours</h3>${G.place ? '<p class="i-life-note">These are about the thirty painted birds, and hold wherever those birds are on the list.</p>' : ''}<dl>` + NEIGHBOURS.map(([n, t, src]) => `<dt>${n}</dt><dd>${t}${srcLine(src)}</dd>`).join('') + '</dl>';
      h += '<h3>The score</h3><dl><dt>Young fledged</dt><dd>Each fledgling is worth its species&rsquo; points. Harder birds are worth more.</dd><dt>Year goals</dt><dd>One each year: 10, 15, 20 and 25 points.</dd><dt>At the last dawn</dt><dd>3 for every staked hex held, 2 for every voice in the chorus, 6 for every species nesting, 10 more for each rare one.</dd></dl>';
      if (learned.length) h += '<h3>What the land has shown you</h3><ol>' + learned.map((t) => `<li>${t}</li>`).join('') + '</ol>';
      body.innerHTML = h;
      if (sim.final) { const b = btn('See the results again', 'ghost', () => { closeOverlay(); finalCard(); }); b.style.width = 'auto'; body.prepend(b); }
      else if (sim.history.length > 3) { const b = btn('Watch the land so far', 'ghost', () => { closeOverlay(); G.do.lapse(); }); b.style.width = 'auto'; body.prepend(b); }
      c.appendChild(body);
    } else {
      const body = el('div', 'g-body single g-ref');
      const notes = sim.notes.slice().reverse();
      body.innerHTML = notes.length ? '<ol style="list-style:none;padding:0">' + notes.map((n) => `<li><span class="num" style="color:var(--text-3);font-size:10.5px;letter-spacing:.08em;text-transform:uppercase">${SEASONS[Math.floor(n.day / DAYS_PER_SEASON) % 4]}, year ${Math.floor(n.day / DAYS_PER_YEAR) + 1}</span><br>${n.text}</li>`).join('') + '</ol>' : '<p class="dim">Nothing written down yet.</p>';
      c.appendChild(body);
    }
    openOverlay('guide', c);
  }

  // ---------- what the sim says ----------
  function onEvent(e) {
    const sim = G.sim;
    switch (e.type) {
      case 'note': toast(e.text, e.kind, e.tile, e.kind === 'bad' || e.kind === 'warn' ? 9 : 7); log(e.text, e.kind, e.tile); break;
      case 'sing': {
        // draw what is heard: the pair's recording for this dawn, or the synth while that recording is still loading
        const take = takeFor(e), heard = take && (!G.audio.on || G.audio.ready(take));
        const s = { d: (((e.t + 1e-6) / DAY) % 1), def: e.pair.def, v: e.v, voice: heard ? take.v : e.pair.def.voice };
        if (sim.dayIdx() !== rDay) { rDay = sim.dayIdx(); sung = []; ictx.clearRect(0, 0, rW, rH); }
        sung.push(s); if (rW) inkVoice(s);
        break;
      }
      case 'chorus':
        if (e.total > 0) { $('song').parentElement.classList.remove('pulse'); void $('song').offsetWidth; $('song').parentElement.classList.add('pulse'); }
        if (sim.finalPhase) break;
        if (!tip('chorus', e) && e.total >= 1) toast(`Dawn chorus: +${fmt(e.total)} Song, ${e.voices} voices, ${e.species} species.${e.passage ? ` Migrants passing through left ${e.passage} more.` : ''}`, 'good', -1, 6);
        break;
      case 'offer': if (sim.t > 2) tip('offer', e.offer); break;
      case 'settle': if (e.from === 'call') tip('settle', null, e.tile); break;
      case 'stake': tip('stake', null, e.tile); break;
      case 'held': tip('held', null, e.tile); break;
      case 'developed': tip('developed', null, e.tile); break;
      case 'raid': if (e.by === 'cat') tip('cat', null, e.tile); break;
      case 'succeed': tip('succeed', null, e.tile); break;
      case 'cavity': if (!e.snag) tip('cavity', null, e.tile); break;
      case 'season':
        if (e.final) { showBanner('The fifth spring', 'Listen to who comes back', 5); break; }
        if (sim.t > 1) showBanner(SEASONS[e.season], `Year ${e.year + 1}`);
        if (e.season === 3 && !tip('winter') && !sim.guests) tip('guests');
        break;
      case 'guests': if (!tip('guestsHere', e)) toast(`Winter guests: ${nameSome(e.defs, 3)}.`, 'info', -1, 6); break;
      case 'passage': if (e.defs && !tip('passageHere', e)) toast(`Passing through: ${nameSome(e.defs, 3)}.`, 'info', -1, 6); break;
      case 'yearEnd': if (e.year < YEARS) yearCard(e); break;
      case 'over': setTimeout(finalCard, 2600); break;
    }
  }

  // ---------- every frame ----------
  let lapseDay = -1;
  function lapseFrame(li) {
    if (li.day === lapseDay) return;
    lapseDay = li.day;
    const y = Math.floor(li.day / 12), se = Math.floor(li.day / 3) % 4;
    banner.innerHTML = `<div class="b-big">${y >= 4 ? 'The fifth spring' : `Year ${y + 1} &middot; ${SEASONS[se]}`}</div><div class="b-small">${li.pairs} pairs &middot; ${li.species} species &middot; ${li.fledged} fledged</div>`;
    clearTimeout(bannerT); banner.classList.add('show', 'lapse');
  }
  function lapseEnd() { lapseDay = -1; banner.classList.remove('show', 'lapse'); }
  function frame() {
    const li = G.r.lapseInfo();
    if (li) { lapseFrame(li); return; }
    const sim = G.sim;
    const song = Math.floor(sim.song);
    if (song !== lastSong) { lastSong = song; $('song').textContent = song; }
    if (sim.score !== lastScore) { lastScore = sim.score; $('score').textContent = sim.score; }
    const day = sim.dayIdx(), yd = day % DAYS_PER_YEAR, se = sim.season(), yr = sim.year();
    const ck = day + '|' + (sim.finalPhase ? 1 : 0);
    if (ck !== lastClock) {
      lastClock = ck;
      $('season').textContent = sim.finalPhase ? 'Fifth spring' : SEASONS[se];
      if (G.keep) {
        const yk = Math.max(0, Math.min(DAYS_PER_YEAR - 1, Math.floor(sim.yearDay())));
        $('daytxt').innerHTML = `<span class="long">${keptDate()} · year ${yr + 1}</span><span class="short">${keptDate()}</span>`;
        [...yearbar.children].forEach((n, i) => { n.className = i < yk ? 'past' : i === yk ? 'now' : ''; });
      } else $('daytxt').innerHTML = sim.finalPhase ? '<span class="long">the last dawn</span>' : `<span class="long">Year ${yr + 1} · day ${(yd % DAYS_PER_SEASON) + 1}/${DAYS_PER_SEASON}</span><span class="short">Y${yr + 1}</span>`;
      if (!G.keep) [...yearbar.children].forEach((n, i) => { n.className = sim.finalPhase ? 'past' : i < yd ? 'past' : i === yd ? 'now' : ''; });
    }
    const g = sim.finalPhase ? null : sim.goals[yr];
    let gk = '';
    if (g) { const got = Math.min(g.need, sim.goalProgress(g)); gk = yr + '|' + got; if (gk !== lastGoal) { const goal = $('goal'); goal.className = got >= g.need ? 'done' : ''; goal.innerHTML = `<span class="g-year">Year ${yr + 1}</span><span class="g-text">${g.text}</span><span class="g-bar"><i style="width:${(got / g.need) * 100}%"></i></span><span class="g-num">${got}/${g.need}</span>`; } }
    else if (lastGoal !== '') $('goal').innerHTML = '';
    lastGoal = gk;
    drawRibbon();
    refreshBook();
    refreshOffers();
    refreshTools();
    refreshInspector();
  }

  function reset() {
    bookKey = ''; foundQ.length = 0; clearTimeout(foundT); foundBusy = false; $('found').classList.remove('show');
    offersKey = inspectKey = toolsKey = lastClock = ''; lastGoal = 'x'; lastSong = lastScore = -1;
    for (const [, b] of offerEls) b.remove();
    offerEls.clear(); sung = []; rDay = -1; if (rW) ictx.clearRect(0, 0, rW, rH);
    toasts.replaceChildren(); logList.replaceChildren(); seenTips.clear(); learned.length = 0; guideSel = null;
    banner.classList.remove('show');
  }

  syncSpeed();
  return {
    frame, onEvent, reset, syncSpeed, busy, keepCaught, syncAccount, found, whileAway, syncKeep: () => { syncPlace(); if (overlayKind === 'intro') intro(); }, accountCard, syncPlace, toast, tip, intro, openGuide, closeOverlay, refreshInspector, refreshOffers, finalCard, lapseEnd,
    get overlay() { return overlayKind; },
    pad() {
      const cs = getComputedStyle(document.documentElement), px = (v) => parseFloat(cs.getPropertyValue(v)) || 0;
      const phone = window.innerWidth <= 760;
      return { l: phone ? 0 : px('--sky-w') * 0.45, r: px('--side-w'), t: px('--top-h') + (phone ? 72 : 0), b: px('--tools-h') };
    },
  };
}
