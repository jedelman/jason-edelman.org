// Everything on the glass: what she can do, her life in a fight, talk, choices, her satchel, the map, the title.
//
// Other systems call say, menu, notice, toast and boss; nothing else writes to the page. While a talk, a choice, the
// satchel or the map is open, `modal` is true and the world stands still.
//
// Two materials (index.html has their look). What the moment tells her is chalk on slate, and is wiped. What lasts is
// ink on linen. Nothing stays on the glass that isn't about to matter: her life is there in a fight and gone after it.
//
// One thing to read at a time (Jason, 12-25: "lighter on explanation, heavy on atmosphere"). What a thing says stands on
// the glass while the world goes on (look); a place's name waits till she's in it; a verb is taught in a quiet moment; and
// what anything is for is in the satchel, for a page who opens it.
import { forget } from './world.js';
import { forgetBody } from './body.js';
import { CW, CD, cellX, cellZ, noise } from './kit.js';
import * as N64 from './n64.js';

// Every sentence a player can read that this file holds, and where it's from: 'v1' (the 2D game), 'facts'
// (data/world.json), 'design' (claude-memory, drafts/greenstone/design.md), 'new' (this file's, for Jason's pass, which
// includes any line that rewords one of theirs).
const WORDS = {
  begin: ['Begin', 'v1'], goOn: ['Go on', 'new'], again: ['Start again', 'new'],
  soundOn: ['Sound: on', 'v1'], soundOff: ['Sound: off', 'v1'],
  againAsk: ['Erase your save and begin again from nothing?', 'v1'], againYes: ['Begin again from nothing', 'v1'], againCost: ['erases your save', 'v1'], againNo: ['Keep what you have', 'new'],
  more: ['continue', 'v1'], done: ['close', 'v1'], notYet: ['Not yet', 'new'],

  satchel: ['Your satchel', 'v1'], back: ['Back to the fields', 'v1'], waiting: ['The fields will wait. They are good at waiting.', 'v1'],
  hold: ['What you hold', 'new'], mercy: ['Mercy', 'v1'], table: ['The table', 'new'], seen: ["What you've seen", 'new'], set: ['Settings', 'new'],
  food: ['Food', 'new'], recipes: ['Recipes', 'new'], other: ['And', 'new'],
  acorns: ['Acorns', 'v1'], acornsFor: ["For Tamsin's pot, and for the sling.", 'new'], acornsPot: ["For Tamsin's pot.", 'new'], acornsSling: ['For the sling.', 'new'], cordial: ['Dandelion cordial', 'v1'], cordialFor: ['Sip it when you are hurt. It fills again when you rest.', 'new'],
  meal: ['What you ate at the last hearth. It lasts until you rest or fall.', 'new'],
  mercyLede: ['Old Delve can cast her again if somebeast brings the pieces home.', 'v1'], out: ['Out there.', 'v1'], carry: ["Take it to Old Delve. He's in the garden, by the bell frame.", 'new'], whole: ["That's all of her.", 'v1'],
  tableLede: ["Who's come home to Greenstone.", 'new'], with: ['With you', 'new'], home: ['At home', 'new'], mends: ['Gone home to mend.', 'new'],
  walk: ['Walk on together', 'new'], goHome: ['Go home, for now', 'new'], sits: ['Who sits down?', 'new'], nobeast: ['Nobeast', 'new'], // companions.js has the same words for the same things
  potOnce: ['Wore a pot for Tally once.', 'new'], potsOnce: ['They wore pots for Tally once.', 'new'], fromCrew: ['from', 'new'],
  seenNone: ['Nothing written here yet. Look closely at things, and ask who lives here.', 'new'], older: ['The rest', 'new'], before: ['How it was, before Mercy rang.', 'new'], read: ['Beasts you have read', 'new'], books: ['Books and paths', 'new'],
  sound: ['Sound', 'v1'], music: ['Music', 'new'], soft: ['Blows', 'new'], softs: [['As they are', 'Softer', 'Softest'], 'new'], softHow: ['How much you lose when you’re hit. Nothing else changes.', 'new'], bright: ['The dark', 'new'], brights: [['As it is', 'Lighter', 'Lightest'], 'new'], turning: ['Looking round', 'new'], turns: [['As it is', 'Faster', 'Fastest'], 'new'], invert: ['Turn looking up and down over', 'new'], shake: ['Shake when a blow lands', 'new'], shadows: ['Shadows (off runs smoother)', 'new'], on: ['on', 'v1'], off: ['off', 'v1'], how: ['Your hands', 'new'],
  lostAll: ['Nothing is being kept.', 'new'], // the browser won't let us

  mapTitle: ['The Fields about Greenstone', 'v1'], mapShut: ['Close the map', 'v1'], unwalked: ['Not yet walked.', 'v1'], mapKey: ['Flames: hearths.', 'v1'], mapStones: ["Red stones: the fox's captains.", 'v1'], mapStone: ['Red stone: {who}.', 'new'], mapStoneMany: ['Red stones: {who}.', 'new'], mapDown: ['Struck out: beaten.', 'new'], mapSent: ['Blue ring: where {who} sent you.', 'new'], mapSents: ['Blue rings: where {who} sent you.', 'new'], mapWake: ['The brightest: where you’d wake.', 'new'], mapAt: ['You are at {place}.', 'new'], mapPick: ['Choose a kindled hearth to walk to.', 'v1'], burnt: ['burnt', 'facts'],

  season: { spring: ['Spring', 'design'], summer: ['Summer', 'design'], autumn: ['Autumn', 'design'], winter: ['Winter', 'design'] },
  week: ['the {nth} week', 'new'],
  nth: ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth'],
  burning: { haze: ['There is smoke on the horizon.', 'new'], ash: ['There is ash in the east.', 'new'], embers: ["The Carr's water has gone grey, and crews prowl the hill.", 'new'], redsky: ['The night stays red.', 'new'] }, siege: ['The Library is under siege.', 'new'],

  clean: ['Clean.', 'new'], tie: ['Tie it down', 'new'], untie: ['Untie it', 'new'], // the porter's blade
  // What there is for somebeast who has come to the end of it and struck nobeast. The name's this one string, and the card, the title and the satchel all have it from here
  pacifier: ['The Pacifier', 'new'], struck: ['Nobeast was struck.', 'new'],
  gave: ['For somebeast else.', 'new'], // a dish off the table: she can't eat it herself
  // what a thing she holds is for, when neither the facts nor finds.js (WORDS.tool) says
  things: {
    'tool/blade': ['The old porter carried it.', 'v1'],
    'food/pasty': ["Short pastry, a thumb's depth of filling, steaming when it's cut.", 'v1'], 'food/broth': ['Green as a May ditch and twice as good for you.', 'v1'], 'food/crumble': ["The blackberries came off the fox's hedges, which seems only fair.", 'v1'],
    'food/cordial': ['Dandelion cordial.', 'new'], 'food/stew1': ["From the Library's larder.", 'facts'],
  },
  beasts: {
    'npc/rue': ['Keeps the Library, and the fire in it.', 'new'], 'npc/tamsin': ['Every hearth in the fields has one of her pots on it.', 'new'], 'npc/delve': ['He can cast Mercy again, piece by piece.', 'new'], 'npc/delve/cast': ['He cast Mercy again.', 'new'],
    'npc/wend': ['When he had eyes he could walk inside the hedges from here to the sea.', 'new'], 'npc/wick': ['He used to row folk to Heronsholme.', 'new'], 'npc/wick/heron': ['He could row folk over again. For nothing, now.', 'new'], /* both his own (people.js, WORDS.wick) */ 'npc/thrift': ['Likes the gap left open, to see out.', 'new'],
  },
  // Mercy's eight parts, top to bottom (v1's SHARDS and SHARD_LORE)
  parts: [
    ["Mercy's Crown", 'The top of the bell, where she hung. Still warm, somehow.', 'v1'],
    ["Mercy's Canons", 'The loops she was hung by. They have held her up for three hundred winters.', 'v1'],
    ["Mercy's Shoulder", "Her shoulder. The bellfounders say a bell's voice lives here.", 'v1'],
    ["Mercy's Waist", 'Her waist. Somebeast has scratched a tally into it: four strokes and a bar, four strokes and a bar.', 'v1'],
    ["Mercy's Sound-Bow", 'The thick ring where the clapper struck. It hums if you breathe on it.', 'v1'],
    ["Mercy's Lip", 'Her lip, the last edge before the air.', 'v1'],
    ["Mercy's Clapper", 'The tongue that struck her. Without it she could only be looked at.', 'v1'],
    ["Mercy's Inscription", 'The band of letters round her middle: I CALL ALL TO SUPPER AND ALL TO SLEEP.', 'v1'],
  ],
  verbs: { walk: ['Walk', 'v1'], run: ['Run', 'v1'], look: ['Look round', 'design'], act: ['Act', 'new'], strike: ['Strike', 'v1'], heavy: ['Heavy blow', 'v1'], guard: ['Guard', 'v1'], roll: ['Roll', 'v1'], lock: ['Lock on to a beast', 'new'], sip: ['Sip cordial', 'v1'], item: ['Sling an acorn', 'new'], map: ['Map', 'v1'], menu: ['Satchel', 'new'] },
  touchWords: { act: ['Act', 'new'], strike: ['Strike', 'v1'], heavy: ['Heavy', 'v1'], guard: ['Guard', 'v1'], roll: ['Roll', 'v1'], lock: ['Lock', 'v1'], sip: ['Sip', 'v1'], item: ['Sling', 'design'] },
  touchHow: { walk: ['Left thumb walks', 'v1'], run: ['Push the left thumb right out to run', 'new'], look: ['Right thumb looks', 'v1'] },
  touchDoes: { strike: ['Quick cuts, one after another.', 'new'], heavy: ['Slow. It gets through a helm or a shield. Held, it’s harder.', 'new'], guard: ['Hold it. Your lid takes the blow, and your breath pays.', 'new'], roll: ['Out from under a red blow.', 'new'], lock: ['Keeps your eyes on one beast.', 'new'], sip: ['Cordial. It mends you.', 'new'], item: ['A tap throws an acorn. Hold it to aim.', 'new'] },
  // each verb, in place, the first time it matters
  lessons: {
    walk: ['Walk', 'v1'], look: ['Look round', 'design'], lookMouse: ['Move the mouse to look round', 'new'], run: ['Run', 'v1'], strike: ['Strike', 'v1'], heavy: ['Swing a heavy blow', 'new'], guard: ['Hold it to guard', 'new'], roll: ['Roll from a red blow', 'new'], lock: ['Lock on to one beast', 'new'], sip: ['Sip your cordial', 'new'], map: ['Your map', 'new'], menu: ['Your satchel', 'v1'],
    walkTouch: ['Left thumb walks', 'v1'], lookTouch: ['Right thumb looks', 'v1'], runTouch: ['Push your thumb right out to run', 'new'],
  },
};
const w = (k, o) => { let s = k.split('.').reduce((a, b) => a?.[b], WORDS)?.[0] ?? ''; if (o) for (const n in o) s = s.replace(`{${n}}`, o[n]); return s; };
const cap = (s) => String(s || '').replace(/^./, (c) => c.toUpperCase());

// The buttons, as input.js reads them. A space is "and", a bar is "or".
const BUTTONS = {
  keys: { walk: 'W A S D', run: 'Shift', look: 'Q C', act: 'E', strike: 'Click|J', heavy: 'F', guard: 'Right-click|L', roll: 'Space', lock: 'Tab', sip: 'R', item: 'X', map: 'M', menu: 'I|Esc', ok: 'E', back: 'Esc' },
  pad: { walk: 'Left stick', run: 'B', look: 'Right stick', act: 'A', strike: 'RB', heavy: 'RT', guard: 'LB', roll: 'B', lock: 'R3', sip: 'X', item: 'Y', map: 'View', menu: 'Menu', ok: 'A', back: 'B' },
};
const PAGE = 'player/page', YES = 'status/yes';
const FALLBACK = { gnaw: 0, buzzard: 1, brackwater: 2, oldsmoke: 3, ninefold: 4, stillwater: 5, ratking: 6, hollowhorn: 7 }; // v1's shares, for a piece the facts haven't named

const $ = (id) => document.getElementById(id);
const el = (tag, cls = '', text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seen = new WeakMap(); // the last thing written to an element, so a step that changes nothing touches nothing
const put = (n, k, v) => { let m = seen.get(n); if (!m) seen.set(n, (m = {})); if (m[k] === v) return false; m[k] = v; if (k[0] === '#') return true; if (k === 'text') n.textContent = v; else if (k === 'html') n.innerHTML = v; else if (k === 'hidden') n.hidden = v; else n.style[k] = v; return true; };

export function makeUI(X) {
  const { input, G, body, bus, THREE } = X;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  if (still.matches && !body.flag('shake/asked')) { body.s.settings.shake = false; body.flag('shake/asked', 1); }
  let talk = null, menu = null, book = null, map = null, titled = !X.Q.has('play'), black = 0, age = 0, time = 0;
  let notice = null, noticeT = 0, toastText = '', toastT = 0, look = null, card = null, cardT = 9, bossAt = -9, again = null, offered = '', offerT = 9, offering = '';
  const noticeQ = [], toastQ = [], asked = new Set(); // asked: the lists she's had since she sat down by this fire
  const settings = body.s.settings;
  const over = $('over'), tick = (what) => bus.emit('ui', { what });
  const mode = () => (input.mode === 'touch' || input.mode === 'pad' ? input.mode : 'keys');
  if (matchMedia('(pointer: coarse) and (hover: none)').matches) input.mode = 'touch';

  const ui = {
    get modal() { return !!(talk || menu || book || map || back?.held); },
    /** The button for a verb, on the device in hand: 'E', 'A', or the word on the touch button. */
    hint: (verb) => (mode() === 'touch' ? w(`touchWords.${verb}`) : (BUTTONS[mode()][verb] || '').split('|')[0]),
    /** Somebeast speaks. lines: strings, or functions run when they're reached. Resolves when it's over. */
    say(who, lines) { return new Promise((done) => { talk?.done(); if (!ui.modal) noticeT = 0; /* a name still up from a moment ago would lie over their face */ opening(); talk = { who, lines: [...lines], i: 0, done, node: talkNode(), age: 0 }; over.append(talk.node); shown(); step(); }); },
    /** What a thing she's looking at says: its words stand on the glass and the world goes on. They go when she walks on (at
     *  once, if it's to something else she could do), when she presses act or back, when a fight starts, or when she's had long
     *  enough. Resolves when they start to go. */
    look(text, { id = '' } = {}) {
      look?.gone(); if (!text) { look = null; return Promise.resolve(); }
      X.sys.murmur?.still?.();
      return new Promise((done) => { const n = String(text).split(/\s+/).length, p = X.P.pos; look = { text, id, by: offered, t: 0, a: 0, out: false, hold: 7 + n * 0.55, x: p.x, z: p.z, gone() { if (!this.out) { this.out = true; done(); } } }; put($('look'), 'text', text); });
    },
    /** She has a thing's words in front of her: nothing else should want reading (companions.js asks). */
    get looking() { return !!look && !look.out; },
    /** A list to choose from. opts: [{ label, small, cost, disabled, on, sure, go }]. Resolves with the choice, or null if left.
     *  sure: 'Thirteen weeks?' asks once more before that one's taken, with the way back under her finger; and what has one to ask,
     *  even if it's '' today, is always the last of the list, under a rule of its own. on: it's the one she has. */
    menu(title, opts, { lede = '' } = {}) {
      return new Promise((done) => {
        if (menu) { const m = menu; menu = null; m.node.remove(); m.done(null); }
        opening(); noticeT = 0; noticeQ.length = 0; // what was up when she sat down doesn't hang about behind it
        const last = (o) => 'sure' in o, fire = !!X.sys.hearths?.sitting; opts = [...opts.filter((o) => !last(o)), ...opts.filter(last)];
        menu = { title: cap(title), lede, opts, sel: Math.max(0, opts.findIndex((o) => !o.disabled)), done, age: 0, fire };
        if (fire) { // by a fire, a list that comes back while she's still sat there starts on its way out: the press that woke it isn't also another week (player-morning lost two so). Once she has been up, it starts at the top again
          const n = opts.length - 1 - opts.filter(last).length; if (asked.has(title) && !opts[n].disabled) menu.sel = n;
          asked.add(title);
        }
        menu.node = menuNode(menu); over.append(menu.node); shown(); mark(menu.rows, menu.sel);
      });
    },
    /** Large words in the middle of the screen: a captain down, a piece of Mercy found. '' wipes what's there. A captain's
     *  own name, as it gets up, goes with its life at the edge of the screen, where it isn't in front of the captain. */
    notice(big, small = '', { red = false } = {}) {
      if (!big) { noticeT = 0; noticeQ.length = 0; return; }
      if (red && ui._boss && time - bossAt < 0.6) { card = { big, small }; cardT = 0; return; }
      const n = { big, small, red, t: Math.max(red ? 2.8 : small ? 4.2 : 3, (big.length + small.length) / 17) };
      if (notice && noticeT > 0 && notice.t - noticeT < 1.6) noticeQ.push(n); else showNotice(n);
    },
    /** One line, for something small. */
    toast(text, t = 4) { if (!text) { toastT = 0; toastQ.length = 0; } else if (toastT > 0 && toastText !== text && toastAge < 1.2) toastQ.push([text, t]); else { toastText = text; toastT = t; toastAge = 0; } },
    /** A captain's name and life along the foot of the screen; null takes it away. The name goes after a breath or two. */
    boss(b) { if (b && b !== ui._boss) { bossAt = time; card = null; cardT = 0; } ui._boss = b; if (b) meet(b.id || b.node || b.def?.id); },
    /** What she holds, Mercy, the table, what she's seen, the settings. tab: hold, mercy, table, seen or set. Resolves when shut. */
    satchel(tab, { only = false } = {}) { return new Promise((done) => { if (book) shutBook(); opening(); noticeT = 0; noticeQ.length = 0; book = { tab: tab || book?.tab || (lead() ? 'hold' : lastTab) /* where she's been sent is the first thing in it */, only, done, zone: 'tabs', rows: [], age: 0 }; book.node = bookNode(); over.append(book.node); shown(); showTab(book.tab); tick('open'); }); },
    settings() { return ui.satchel('set'); },
    /** The table by itself, and every bowl on it: story.js puts it in front of her once, at the end. Resolves when shut. */
    table() { return ui.satchel('table', { only: true }); },
    /** The map. choose: places to pick one of (kindled hearths, say); resolves with the one picked, or null. */
    map({ choose = null, title = '' } = {}) { return new Promise((done) => { if (map) shutMap(null); opening(); noticeT = 0; noticeQ.length = 0; map = makeMap(X, { choose, title, done, still: still.matches }); over.append(map.node); shown(); map.open(); tick('open'); }); },
    /** Where the faces are that nothing should be written across: whoever she's locked on to, and a captain on his own ground, on
     *  his feet or sat where he fell. [left, top, right, bottom] on the screen (murmur.js asks, and the large words do). whole: in a
     *  fight it's all of them that has to be seen: a blow doesn't start at the face. hers: and all of her, out of one. */
    faces(whole = false, hers = false, more = []) {
      const out = [], add = (p, up, rig, all = whole, side = all ? 0.45 : 0.8) => {
        v.set(p.x, p.y + up * 1.08, p.z).project(X.camera); if (v.z >= 1 || Math.abs(v.x) > (rig ? 3 : 1.3)) return; const x = (v.x * 0.5 + 0.5) * innerWidth, y = (0.5 - v.y * 0.5) * innerHeight; // (the middle of a big one can be off the side with half of him in the picture)
        v.set(p.x, p.y + (all ? 0 : up * 0.55), p.z).project(X.camera); const d = (0.5 - v.y * 0.5) * innerHeight - y, r = d * side; if (d > 4) out.push([x - r, y, x + r, y + d]);
        const j = rig?.j; if (!(d > 4) || !j?.head) return; const b = out[out.length - 1], spread = (q, h) => { // and wherever the rest of him has got to: his head put forward, or a snake's coils
          v.setFromMatrixPosition(q.matrixWorld).project(X.camera); if (v.z >= 1) return; const x = (v.x * 0.5 + 0.5) * innerWidth, y = (0.5 - v.y * 0.5) * innerHeight; b[0] = Math.min(b[0], x - h); b[1] = Math.min(b[1], y - h); b[2] = Math.max(b[2], x + h); if (whole) b[3] = Math.max(b[3], y + h);
        };
        const h = (d / up) * 0.3; if (/^(snake|ninefold)$/.test(rig.kind)) { for (const n in j) spread(j[n], h); } else if (whole) spread(j.head, h);
      };
      const top = (f) => (whole ? Math.max(tall(f), +f.over || 0) : tall(f)); // over: what's drawn over his head, Tally's strokes for one, is as much of him as his head is
      X.camera.updateMatrixWorld(); const k = X.lock, b = ui._boss; if (whole || hers) add(X.P.pos, 1.7, null, true, 0.27); if (k?.pos) add(k.pos, top(k), k.rig); if (b?.pos && b !== k && b.alive !== false) add(b.pos, top(b), b.rig);
      for (const c of X.sys.captains?.all?.values() || []) if (c.foe) { if (c.foe !== k && c.foe !== b && c.foe.pos.distanceTo(X.P.pos) < 14) add(c.foe.pos, top(c.foe), c.foe.rig); } else if (c.rest?.root.visible && c.restPos && c.restAt === c.place && Math.hypot(c.restPos.x - X.P.pos.x, c.restPos.z - X.P.pos.z) < 14) add(c.restPos, (c.rest.height || 1.4) * 0.8, c.rest);
      for (const b of more) if (b.pos.distanceTo(X.P.pos) < 14) add(b.pos, b.f.top);
      return out;
    },
    /** Something of a system's for the map: where her dropped satchel lies, a sapling. pos null takes it off. */
    pin(id, pos, kind = 'satchel') { if (pos) pins.set(id, { pos, kind }); else pins.delete(id); },
    close() { const t = talk, m = menu; talk = menu = null; t?.node.remove(); m?.node.remove(); t?.done(); m?.done(null); if (map) shutMap(null); if (book) shutBook(); goOn(); shown(); },
    /** For tests: what's open. */
    get state() {
      return { look: look && !look.out ? look.text : '', place: placeA > 0 ? placeShown : '', card: cardUp && ui._boss ? $('boss').children[0].textContent : '', talk: talk && { who: talk.who, line: talk.lines[talk.i], top: talk.node.classList.contains('top') }, menu: menu && { title: menu.title, sel: menu.sel, opts: menu.opts.map((o) => o.label) },
        toast: toastT > 0 ? toastText : '', notice: noticeT > 0 ? { big: notice.big, small: notice.small, red: notice.red } : null, satchel: book && { tab: book.tab, zone: book.zone, sel: book.sel ?? -1 }, back: back && !back.out ? $('back').innerText : '', map: map && { places: map.places(), sel: map.sel }, teach: taught, title: titled };
    },
    update,
    /** A step while the title is up: main.js calls it until the game begins. */
    title() { lift(); if (titled) stepTitle(); },
  };
  let toastAge = 0, noticeOff = 0, lastTab = 'hold'; ui.signs = true; // it draws X.daw's name (main.js leaves it off the button)

  // ---------------------------------------------------------------- opening and shutting, and the mouse
  let had = false, letGo = 0, shutAt = -9;
  const release = input.release.bind(input);
  input.release = () => { letGo = performance.now(); release(); }; // so a mouse let go on purpose isn't read as Escape
  // The press that ends a talk isn't also the press that begins it again: what she was offered before it opened isn't
  // offered again for a moment, unless she has moved.
  const same = () => again && again.t > 0 && Math.hypot(X.P.pos.x - again.x, X.P.pos.z - again.z) < 0.6;
  function opening() { if (!ui.modal && !titled) { again = { text: offered, x: X.P.pos.x, z: X.P.pos.z, t: 0 }; look?.gone(); } if (!ui.modal) had = input.locked || had && performance.now() - letGo < 400; input.release(); }
  function shown() {
    const open = ui.modal;
    over.hidden = !open;
    if (open) return; shutAt = performance.now(); if (again) again.t = 0.8;
    document.activeElement?.blur?.();
    if (had && mode() === 'keys') take();
    had = false;
  }
  function take() { try { input.el.requestPointerLock?.()?.catch?.(() => {}); } catch { /* not allowed here: a drag still turns the camera */ } }
  // Escape gives the mouse back before the page hears a key, so losing the mouse while she's walking opens the satchel.
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && !titled && !ui.modal && performance.now() - letGo > 400) { ui.satchel(); had = true; } });
  // The choices are real buttons with the focus on them, for a screen reader; input.js already hears Enter and Space.
  over.addEventListener('keydown', (e) => { if (e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter') e.preventDefault(); });
  over.addEventListener('keyup', (e) => { if (e.code === 'Space') e.preventDefault(); });
  addEventListener('keydown', (e) => {
    if (e.code !== 'Tab') return;
    if (ui.modal) { e.preventDefault(); input.press(book && !menu ? (e.shiftKey ? 'tabBack' : 'tabOn') : e.shiftKey ? 'up' : 'down'); }
  }, true);
  over.addEventListener('touchstart', () => { input.mode = 'touch'; }, { passive: true });
  over.addEventListener('click', () => { if (talk && !menu && talk.age > 0.15) page(); });

  const mark = (rows, sel, focus = true) => rows.forEach((r, i) => { r.classList.toggle('sel', i === sel); if (i === sel) { if (focus) r.focus({ preventScroll: true }); r.scrollIntoView({ block: 'nearest' }); } });
  const caps = (verb, m = mode()) => {
    const s = el('span', 'caps'), names = m === 'touch' ? '' : BUTTONS[m][verb] || '';
    names.split('|').forEach((alt, i) => { if (!alt) return; if (i) s.append(el('span', '', 'or')); (m === 'keys' ? alt.split(' ') : [alt]).forEach((k) => s.append(el('kbd', m === 'pad' ? 'pad' : '', k))); });
    return s;
  };

  // ---------------------------------------------------------------- talk
  function talkNode() {
    const n = el('div', 'linen'); n.id = 'talk'; n.setAttribute('role', 'dialog'); n.setAttribute('aria-live', 'polite'); n.tabIndex = -1;
    n.append(el('div', 'who'), el('div', 'line'), el('div', 'more'));
    return n;
  }
  function step() {
    while (talk && talk.i < talk.lines.length && typeof talk.lines[talk.i] === 'function') { const f = talk.lines[talk.i++]; f(); }
    if (!talk) return;
    if (talk.i >= talk.lines.length) { const t = talk; talk = null; t.node.remove(); shown(); t.done(); return; }
    const [who, line, more] = talk.node.children, text = String(talk.lines[talk.i]);
    put(who, 'text', cap(talk.who)); put(who, 'hidden', !talk.who);
    put(line, 'text', text); line.classList.toggle('long', text.length > 190);
    more.replaceChildren(caps('ok'), el('span', '', talk.lines.slice(talk.i + 1).some((l) => typeof l !== 'function') ? w('more') : w('done')));
    talk.node.scrollTop = 0; talk.node.setAttribute('aria-label', [talk.who, text].filter(Boolean).join(': ')); if (document.activeElement !== talk.node) talk.node.focus({ preventScroll: true });
    // The strip lies along the foot of the screen, unless that's where the speaker's head is.
    const y = headY(talk.who); talk.node.classList.toggle('top', y !== null && y > innerHeight - talk.node.offsetHeight - 6);
  }
  /** She turns away before it's done. What was hers to be given still is; the rest goes unsaid. */
  function quit() {
    const t = talk; if (!t) return; tick('back');
    while (talk === t && t.i < t.lines.length) { const l = t.lines[t.i++]; if (typeof l === 'function') l(); }
    if (talk !== t) return; talk = null; t.node.remove(); shown(); t.done('left');
  }
  function page() { if (!talk) return; tick('ok'); talk.i++; talk.age = 0; talk.born = performance.now(); step(); }
  const byName = (name) => { for (const [k, alts] of G.w.facts) if (k.endsWith('\u0000name') && alts.some((v) => v.str === name)) return k.split('\u0000')[0]; return null; };
  const v = new THREE.Vector3();
  function headY(who) {
    if (!who || !X.P || !X.lib || X.speaker?.(who)) return null; // (main.js has the lens on its face, in the upper half: the words go under it)
    const id = byName(who), p = id && (X.sys.people?.where?.(id) || X.sys.combat?.foes?.find((f) => f.id === id)?.pos || X.lib.spots?.[id]?.pos);
    if (!p || Math.hypot(p.x - X.P.pos.x, p.z - X.P.pos.z) > 14) return null;
    X.camera.updateMatrixWorld(); v.set(p.x, p.y + 0.35, p.z).project(X.camera); // its chest: a head just over the edge of the page isn't enough
    return v.z < 1 ? (0.5 - v.y / 2) * innerHeight : null;
  }

  // ---------------------------------------------------------------- a list to choose from
  function rowNode(o, i, pick, hover) {
    const b = el('button', 'row'); b.type = 'button'; b.tabIndex = -1;
    const left = el('span', '', o.label); if (o.small) left.append(el('small', '', o.small)); b.append(left);
    if (o.on) { b.classList.add('on'); b.setAttribute('aria-pressed', 'true'); b.insertAdjacentHTML('beforeend', ART.bowl); } else if (o.cost !== undefined && o.cost !== '' && o.cost !== null) { const c = el('span', 'cost', String(o.cost)); if (/^\d+$/.test(String(o.cost))) c.insertAdjacentHTML('beforeend', ART.acorn); b.append(c); }
    if (o.side) b.append(o.side); if ('sure' in o) b.classList.add('apart');
    if (o.disabled) b.setAttribute('aria-disabled', 'true');
    b.addEventListener('click', (e) => { e.stopPropagation(); pick(i, e); });
    b.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) hover(i); });
    return b;
  }
  function menuNode(m) {
    const n = el('div', m.fire ? 'linen fire' : 'linen'); n.id = 'menu'; n.setAttribute('role', 'dialog'); n.setAttribute('aria-label', m.title);
    n.append(el('h2', '', m.title)); if (m.lede) n.append(el('p', 'lede', m.lede));
    const box = el('div', 'rows'); n.append(box);
    m.rows = m.opts.map((o, i) => rowNode(o, i, (k) => { if (!m.fire || m.age > 0.3) choose(k); } /* a second tap isn't an answer to what the first one brought */, (k) => { if (menu === m && !o.disabled && m.sel !== k) { m.sel = k; mark(m.rows, k); } }));
    box.append(...m.rows); n.addEventListener('click', (e) => e.stopPropagation());
    return n;
  }
  /** The same slip of linen with something else on it. */
  function swap(m, on) { Object.assign(m, { lede: '', ...on, age: 0, born: undefined }); const n = menuNode(m); m.node.replaceWith(n); m.node = n; mark(m.rows, m.sel); }
  function unsure(m) { const was = m.was; m.was = null; swap(m, was); tick('back'); }
  function choose(i) {
    const m = menu, o = m?.opts[i]; if (!o || o.disabled) return; if (o.back) return unsure(m);
    if (o.sure) { m.was = { title: m.title, lede: m.lede, opts: m.opts, sel: i }; const { sure, ...it } = o; swap(m, { title: cap(sure), opts: [{ ...it, small: '' }, { label: w('notYet'), back: true }], sel: 1 }); tick('move'); return; } // (the way back lies where the last row was)
    menu = null; m.node.remove(); shown(); tick('ok'); o.go?.(); m.done(o);
  }
  /** A list keeps off whoever she's asking, and off her if it can: in its own place, or drawn in to one side of them, or lower. */
  function aside(m) {
    if (innerHeight > innerWidth) return; const K = X.sys.companions, P = X.P.pos, T = m.title.toLowerCase(), all = [...[...(K?.all?.values() || [])].map((b) => [b.pos, b.rig, K.name?.(b.id)]), ...(X.sys.people?.cast || []).map((b) => [b.at?.pos, b.rig, b.label])].filter(([pos, rig]) => pos && rig?.root.visible && pos.distanceTo(P) < 6);
    const it = all.find((q) => q[2]?.toLowerCase() === T) || all.sort((a, b) => a[0].distanceTo(P) - b[0].distanceTo(P))[0], faces = ui.faces(false, true, it ? [{ pos: it[0], f: { top: it[1].height || 1.3 } }] : []), n = m.node;
    let best = '', least = 1e9; for (const cls of ['', ' slim', ' slim other', ' low', ' slim low', ' slim other low']) {
      n.className = `linen${cls}`; const r = n.getBoundingClientRect(), k = faces.reduce((a, q, i) => a + (it && i === faces.length - 1 ? 3 : 1) * Math.max(0, Math.min(r.right, q[2]) - Math.max(r.left, q[0])) * Math.max(0, Math.min(r.bottom, q[3]) - Math.max(r.top, q[1])) / ((q[2] - q[0]) * (q[3] - q[1])), 0);
      if (k < least - 0.08) { least = k; best = cls; } if (!k) break;
    }
    n.className = `linen${best}`;
  }
  function leave() { const m = menu; if (m.was) return unsure(m); menu = null; m.node.remove(); shown(); tick('back'); m.done(null); }
  function stepMenu(hit) {
    const n = menu.opts.length, go = (d) => { let s = menu.sel; for (let k = 0; k < n; k++) { s = (s + d + n) % n; if (!menu.opts[s].disabled) break; } if (s !== menu.sel) { menu.sel = s; tick('move'); } mark(menu.rows, menu.sel); };
    if (hit.up) go(-1);
    if (hit.down) go(1);
    if (input.digit && menu.opts[input.digit - 1]) choose(input.digit - 1);
    else if ((hit.ok || hit.act || hit.strike) && menu.age > (X.sys.hearths?.sitting ? 0.35 : 0.1)) choose(menu.sel); // one press, one answer
    else if ((hit.back || hit.menu) && menu.age > 0.1) leave();
  }

  // ---------------------------------------------------------------- what the facts say she holds, knows and has met
  const every = (fn) => { for (const [k, alts] of G.w.facts) { const i = k.indexOf('\u0000'); fn(k.slice(0, i), k.slice(i + 1), alts); } };
  const has = (alts, node) => alts.some((a) => a.node === node);
  const line = (id) => (id === 'tool/blade' && X.sys.gentle?.clean ? w('clean') : '') || G.one(id, 'line') || G.one(id, 'text') || X.sys.finds?.WORDS?.tool?.[id]?.[1] || w(`things.${id}`); // (a recipe with no words of its own is its name, and no more)
  const nameOf = (id) => cap(id.startsWith('food/') ? X.crews.dish(id) : X.thing(id));
  function pieces() {
    const out = [];
    every((s, p, alts) => { if (p === 'isPiece' && has(alts, YES)) out.push(s); });
    return out.sort().map((id) => {
      const name = G.one(id, 'name') || '', by = G.one(id, 'heldBy');
      let i = WORDS.parts.findIndex(([n]) => name && n.toLowerCase().includes(name.toLowerCase().replace(/^(mercy's|the|her) /, '')));
      if (i < 0) i = FALLBACK[id.split('/')[1]] ?? -1;
      return { id, i, by, state: by === 'npc/delve' ? 'given' : by === PAGE ? 'found' : 'lost', text: G.one(id, 'line') || G.one(id, 'text') || '' };
    });
  }
  const bellNow = () => { const st = Array(8).fill('lost'); for (const p of pieces()) if (p.i >= 0) st[p.i] = p.state; const m = G.one('mercy/bell', 'state'), whole = m === 'cast' || m === 'rung'; if (whole) st.fill('given'); return { st, whole }; };
  function knows() {
    const out = new Set();
    every((s, p, alts) => { if (p === 'holder' && has(alts, PAGE)) { const of = G.one(s, 'of'); if (of) out.add(of); } });
    return out;
  }
  const flask = () => { let h = ''; for (let k = 0; k < body.maxSips; k++) h += bottle(k < body.s.sips); return h; };

  // ---------------------------------------------------------------- the satchel
  const rung = () => G.one('mercy/bell', 'state') === 'rung', slept = () => G.one('mercy/bell', 'calledToSleep') === YES, YARD = 'place/library';
  /** She has a page for Mercy when she has heard who can mend her, from him or from Rue, or has found some of her. A menu isn't where she hears of it. */
  const ofDelve = () => ['delve/met', 'delve/first', 'rue/delve'].some((k) => body.flag(`said/${k}`)) || bellNow().whole || pieces().some((p) => p.state === 'given'), ofMercy = () => ofDelve() || pieces().some((p) => p.state !== 'lost');
  const pages = () => ['hold', ...(ofMercy() ? ['mercy'] : []), 'table', 'seen', 'set']; let TABS = pages();
  /** The week, and what the fox is about. Once Mercy has rung he isn't about anything. */
  const theWeek = () => { const s = String(G.one('sky/greenstone', 'season') || '').split('/').pop(), n = X.sys.hearths?.week?.n || (body.s.weeks || 0) + 1; return `${w(`season.${s}`)}${s ? ', ' : ''}${w('week', { nth: WORDS.nth[n - 1] || `${n}th` })}.`; };
  function when() {
    const out = [theWeek()];
    if (!rung()) out.push(w(`burning.${G.one('fire/burning', 'state')}`)); if (G.one('mercy/bell', 'state') === 'cast' && G.one('captain/tally', 'beaten') !== YES) out.push(w('siege')); // his crews are at the gates from the casting till he's down (story.js)
    return out.filter(Boolean).join(' ');
  }
  function bookNode() {
    const n = el('div', 'linen'); n.id = 'book'; n.setAttribute('role', 'dialog'); n.setAttribute('aria-label', w('satchel'));
    TABS = pages(); if (!TABS.includes(book.tab)) book.tab = 'hold';
    const head = el('header'), h = el('div'); h.append(el('h2', '', w(book.only ? 'table' : 'satchel')), el('p', '', when())); if (book.only) n.setAttribute('aria-label', w('table'));
    const x = el('button', 'shut', w('done')); x.tabIndex = -1; x.addEventListener('click', shutBook); x.setAttribute('aria-label', w('back'));
    head.append(h, x);
    const tabs = el('div'); tabs.id = 'tabs'; tabs.setAttribute('role', 'tablist'); tabs.hidden = book.only;
    book.tabs = TABS.map((t) => { const b = el('button', 'tab', w(t)); b.setAttribute('role', 'tab'); b.tabIndex = -1; b.addEventListener('click', () => { showTab(t); tick('move'); }); tabs.append(b); return b; });
    book.tale = el('div'); book.tale.id = 'tale'; book.tale.tabIndex = -1; book.tale.setAttribute('role', 'tabpanel');
    n.append(head, tabs, book.tale);
    return n;
  }
  function shutBook() { const b = book; if (!b) return; book = null; b.node.remove(); shown(); tick('back'); b.done(null); }
  function showTab(t) {
    book.tab = t; if (!book.only) lastTab = t; book.rows = []; book.sel = -1; book.zone = 'tabs';
    book.tabs.forEach((b, i) => { b.setAttribute('aria-selected', String(TABS[i] === t)); if (TABS[i] === t) { b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest', inline: 'center' }); } });
    book.tale.replaceChildren(...PAGES[t]()); book.tale.scrollTop = 0;
  }
  /** The same page again, after something on it has changed, with the finger where it was. */
  function refresh(keep) { if (!book) return; const at = book.tale.scrollTop; showTab(book.tab); book.tale.scrollTop = at; if (keep >= 0 && book.rows.length) pickRow(Math.min(keep, book.rows.length - 1)); }
  const entry = (art, name, text, more) => { const li = el('li'); li.insertAdjacentHTML('beforeend', art); const d = el('div'); d.append(el('b', '', name)); if (text) d.append(el('span', '', text)); if (more) d.append(more); li.append(d); return li; };
  const list = (cls, items) => { const u = el('ul', cls); u.append(...items); return u; };
  /** The last thing somebeast told her to go and see, in the words they said it in (people.js keeps it), or null when there's nothing left of it. */
  const leads = () => { const S = X.sys.people; return (S?.leads?.() || [S?.lead?.()]).filter((l) => l?.text).slice(0, G.holds('tool/blade', 'npc/wend') ? 1 : 2).map((l) => ({ text: l.text, who: cap(l.name || (l.who && X.named(l.who)) || '') })); }, lead = () => leads()[0] || null; // (and the one before it, if there's still something there: the map has a ring for each)
  // ---------------------------------------------------------------- coming back to it
  // A save opened again, on another day: where she is, the week, how much of Mercy's home, and where she'd been told to go and by
  // whom, chalked over the place itself, and the world waiting under it (a player opened hers and had nothing to go on, 12-26).
  // It's gone at a touch, or as soon as she'd be off. Never on the first morning: she hasn't anything to have forgotten.
  let back = null, due = false;
  /** Her lead; or if she hasn't one, what Rue would say if she asked her now, since that's who she'd ask. */
  function bound() {
    const l = lead(), S = X.sys.people; if (l || !S?.next || rung()) return l; const f = S.facts(), it = f.left?.[0]; if (f.unarmed) return null; // (she hasn't been given her blade: Rue would send her to Wend, and has)
    const to = S.next(), text = (S.WORDS?.rue?.[to] || []).slice(1).join(' ').replace('{it}', cap(it?.name)).replace('{place}', it ? X.placeName(it.place) : ''); return text && !/[={]/.test(text) ? { text, who: cap(G.one('npc/rue', 'name') || 'Rue') } : null;
  }
  function comeBack() {
    const l = bound(); if (!l && !rung() && !ofMercy()) return; const n = $('back'), pic = el('div', 'bell'), say = el('div', 'say'), { st, whole } = bellNow(); say.append(el('h2', '', cap(X.placeName(G.at()))), el('p', '', theWeek()));
    if (l) { const q = el('blockquote'); q.append(el('p', '', l.text)); if (l.who) q.append(el('cite', '', l.who)); say.append(q); } if (ofMercy()) pic.innerHTML = bell(st, whole, 'chalk'); n.replaceChildren(...(ofMercy() ? [pic] : []), say); n.hidden = false; back = { t: 0, a: 0, held: false, out: false };
  }
  function goOn() { if (!back || back.out) return; back.out = true; back.held = false; shutAt = performance.now(); }
  $('back').addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') input.mode = 'touch'; if (!back || back.t < 0.4) return; goOn(); if (e.pointerType === 'mouse') take(); });
  function stepBack(dt, hit) {
    if (due) { due = false; comeBack(); } // (not at the word go: finds.js hasn't laid out what's lying about yet, and Rue sent her past a piece she'd left at her own feet)
    if (!back) return; const n = $('back'); back.t += dt; if (!back.out && back.t > 0.12) back.held = true; // (a moment of the world first, so there's a picture to lay it over)
    if (X.sys.story?.scene || talk || menu || book || map) goOn(); else if (!back.out && back.t > 0.5 && (input.any || Object.keys(hit).length || Math.hypot(...input.move) > 0.3 || back.t > (X.Q.has('manual') ? 4 : 1e9))) goOn(); // (the tests have nobeast to touch it)
    back.a = clamp(back.a + (back.out ? -dt / (still.matches ? 0.01 : 0.7) : dt / 0.6)); put(n, 'opacity', (back.a * back.a * (3 - 2 * back.a)).toFixed(2)); put(n, 'pointerEvents', back.out ? 'none' : 'auto'); if (back.out && back.a <= 0) { back = null; n.hidden = true; }
  }

  /** Something to press that's part of an entry. */
  const press = (word, go) => { const b = el('button', 'go', word), i = book.rows.length; b.type = 'button'; b.tabIndex = -1; b.move = () => { tick('ok'); go(i); }; b.last = true; b.addEventListener('click', (e) => { e.stopPropagation(); b.move(); }); book.rows.push(b); return b; };
  /** The blade's own: tied down with a bit of red round the hilt, or not. What comes of that is gentle.js's. */
  const tied = () => !!X.sys.gentle?.tied, knot = () => X.sys.gentle && press(w(tied() ? 'untie' : 'tie'), (i) => { X.sys.gentle.tied = !tied(); X.sys.sound?.cue?.('knot', { off: !tied() }); refresh(i); });

  const PAGES = {
    hold() {
      const to = leads(), said = to.length && el('blockquote', 'lead'); for (const l of to) { said.append(el('p', '', l.text)); if (l.who) said.append(el('cite', '', l.who)); }
      const held = []; every((s, p, alts) => { if (p === 'heldBy' && has(alts, PAGE) && !s.startsWith('piece/') && !s.startsWith('satchel/')) held.push(s); });
      const order = ['tool/blade', 'tool/lid', 'tool/sling', 'tool/lantern', 'tool/billhook', 'tool/pole', 'tool/mattock', 'tool/rope', 'tool/coracle', 'tool/call'], rank = (id) => (order.indexOf(id) + 1 || 99), kind = (k) => held.filter((id) => id.startsWith(k)).sort((a, b) => rank(a) - rank(b));
      let gave = false; const thing = (id) => { const dish = id.startsWith('food/') && !gave; if (dish) gave = true; return entry(id === 'tool/blade' && tied() ? BOUND : art(id), nameOf(id), dish ? `${line(id)} ${w('gave')}` : line(id), id === 'tool/blade' && knot()); }, out = [];
      const fl = el('div', 'sips'); fl.innerHTML = `${flask()}`;
      const carried = [...kind('tool/').map(thing), entry(ART.flask, w('cordial'), w('cordialFor'), fl)];
      if (body.s.acorns || body.flag('acorns')) carried.push(entry(ART.acorn, `${w('acorns')}: ${body.s.acorns}`, rung() ? (G.holds('tool/sling') ? w('acornsSling') : '') : w(G.holds('tool/sling') ? 'acornsFor' : 'acornsPot'))); // nobeast pays at a pot once Mercy has rung
      const comb = X.sys.finds?.WORDS?.honey; if (body.s.honey && comb) carried.push(entry(ART.comb, body.s.honey > 1 ? `${comb[0]}: ${body.s.honey}` : comb[0], comb[1]));
      if (said) out.push(said); out.push(list('things', carried));
      const food = kind('food/'); if (food.length || body.s.meal) { out.push(el('h3', '', w('food')), list('things', [...food.map(thing), ...(body.s.meal ? [entry(art(body.s.meal.food), nameOf(body.s.meal.food), w('meal'))] : [])])); }
      const rec = [...knows()].filter((id) => id.startsWith('recipe/')); if (rec.length) out.push(el('h3', '', w('recipes')), list('things', rec.map((id) => entry(ART.recipe, nameOf(id), line(id)))));
      const rest = held.filter((id) => !/^(tool|food)\//.test(id)); if (rest.length) out.push(el('h3', '', w('other')), list('things', rest.map(thing)));
      return out;
    },
    mercy() {
      const him = ofDelve(); let told = !him; const { st, whole } = bellNow(), by = pieces(), box = el('div', 'mercy'), pic = el('div'); pic.innerHTML = bell(st, whole, 'ink');
      const items = [1, 0, 2, 3, 7, 4, 5, 6].filter((i) => st[i] !== 'lost').map((i) => { // top to bottom, as she hangs. The ones she hasn't seen are a dotted line in the drawing, and no more
        const p = by.find((q) => q.i === i), li = el('li', st[i]); li.append(el('b', '', WORDS.parts[i][0]));
        li.append(el('span', '', (p?.text || WORDS.parts[i][1]) + (st[i] === 'found' && !told ? ((told = true), ` ${w('carry')}`) : ''))); return li;
      });
      if (st.includes('lost')) { const li = el('li', 'lost'); if (items.length) li.append(el('b', '', w('older'))); li.append(el('span', '', w('out'))); items.push(li); }
      box.append(pic, list('', items)); return him ? [el('p', '', whole || st.every((q) => q === 'given') ? w('whole') : w('mercyLede')), el('br'), box] : [box];
    },
    // Everybeast with a bowl at the Library: who lives there, who has come over, and whoever walks with her, out or at home.
    // Whoever's with her can be sent home from here, and one who's sitting where she is can be asked along (companions.js).
    table() {
      const K = X.sys.companions, at = new Set(), guests = {}, along = [].concat(K?.who?.() || []), hurt = Object.keys(body.flag('company/hurt') || {}).filter((id) => K?.can?.(id)), ended = rung(), guest = (s) => (guests[G.one(s, 'leftCrew') || G.one(s, 'memberOf') || ''] ||= []).push(s);
      every((s, p, alts) => {
        if (p === 'follows' && has(alts, PAGE)) { if (!K || K.can(s)) at.add(s); else if (s.startsWith('member/') && (!G.at(s) || G.at(s) === YARD)) guest(s); }
        if (p !== 'at' || !has(alts, YARD)) return;
        if (/^(npc|captain|squirrel|folk)\//.test(s)) at.add(s);
        else if (s.startsWith('member/') && G.one(s, 'follows') !== PAGE && G.one(s, 'leans') !== 'pole/tally') guest(s);
      });
      for (const id of along) at.add(id);
      const n = at.size + Object.values(guests).reduce((a, g) => a + g.length, 0), row = el('div', 'bowls'); row.innerHTML = ART.bowl.repeat(Math.min(n + 1, 60)); // hers too
      const called = (id) => cap(K?.name?.(id) || (X.named(id) === id.split('/').pop() ? G.one(id, 'name') || X.named(id) : X.named(id)));
      const about = (id) => G.one(id, 'line') || (id === 'npc/delve' && (ended || G.one('mercy/bell', 'state') === 'cast') ? w('beasts.npc/delve/cast') : id === 'npc/wick' && G.one('captain/stillwater', 'beaten') === YES ? w('beasts.npc/wick/heron') : w(`beasts.${id}`));
      const free = (id) => K?.can?.(id) && !ended && !along.includes(id) && !hurt.includes(id) && G.at() === YARD && !breathing() && (id !== 'npc/wick' || !!body.flag('said/wick/first') || !!body.flag(`company/knows/${id}`));
      const send = (id) => (i) => { K.stay(id); refresh(i); };
      const ask = (id) => (i) => { if (along.length < (K.slots || 1)) { K.join(id); refresh(i); return; } ui.menu(w('sits'), [{ label: w('nobeast') }, ...along.map((o) => ({ label: called(o), go: () => { K.stay(o); K.join(id); } }))]).then(() => refresh(i)); }; // nobeast is sent home by a press meant for another
      const bowl = (id) => { const li = entry(ART.bowl, called(id), book.only ? '' : along.includes(id) ? K.about?.(id) || about(id) : hurt.includes(id) ? w('mends') : about(id) || (id.startsWith('member/') ? w('potOnce') : '')); const b = book.only ? null : along.includes(id) ? press(w('goHome'), send(id)) : free(id) ? press(w('walk'), ask(id)) : null; if (b) li.lastChild.append(b); return li; };
      const out = [el('p', '', w('tableLede')), el('br'), row], home = [...at].filter((id) => !along.includes(id)).sort((a, b) => a.startsWith('member') - b.startsWith('member') || a.startsWith('captain') - b.startsWith('captain') || a.localeCompare(b));
      if (along.length) out.push(el('h3', '', w('with')), list('things', along.map(bowl)), el('h3', '', w('home')));
      // the last page has everybeast on it by what it's called, and no crews: whoever walked with her to the end of it first
      const by = (id) => (id.startsWith('member/') && X.crews.beast(id).by ? cap(X.crews.beast(id).by) : called(id)), mates = book.only ? (body.flag('company') || []).filter((id) => home.includes(id)) : [];
      const items = book.only ? [...mates, ...home.filter((id) => !mates.includes(id)), ...Object.values(guests).flat().sort()].map((id) => entry(ART.bowl, by(id))) : home.map(bowl);
      if (!book.only) for (const [crew, g] of Object.entries(guests)) items.push(entry(ART.bowl, cap(`${w('fromCrew')} ${crew ? X.named(crew) : ''}`), g.length > 1 ? w('potsOnce') : w('potOnce')));
      out.push(list(book.only ? 'things names' : 'things', items));
      return out;
    },
    // What she has seen, in the words she saw it in, the newest first and a few of them; the rest is a press away. What it asks, it
    // asks for itself: there was a list of the questions here, and of what answered them (Jason took it out, 12-26). A deep fact is
    // never said (design, "Depth"), here or anywhere.
    seen() {
      const k = knows(), bell = new Set([...(rung() ? ['fact/mercysupper', 'fact/supperfeast', 'fact/mercybroken'] : []), ...(slept() ? ['fact/rangforsleep'] : [])].filter((id) => G.one(id, 'text'))), text = (id) => G.one(id, 'text') || '', layer = (id) => Number(G.one(id, 'layer') ?? 0), out = [], at = new Map(), all = !!book.all; let n = 0, more = false;
      for (const f of [...(G.startLog || []), ...G.log]) { n++; for (const p in f.params) if (k.has(f.params[p]) && !at.has(f.params[p])) at.set(f.params[p], n); } for (const id of bell) at.set(id, ++n); // the world's log says when she came to know each; and the bell's own are the last of all
      const late = (a, b) => (at.get(b) || 0) - (at.get(a) || 0), few = (l, m) => { if (all || l.length <= m) return l; more = true; return l.slice(0, m); };
      const saw = [...new Set([...k, ...bell])].filter((id) => /^(detail|fact|sign)\//.test(id) && id !== 'detail/squirrelcache' && layer(id) < 3 && text(id)).sort(late);
      if (rung()) out.push(el('p', '', w('before')), el('br'));
      if (saw.length) out.push(list('seen', few(saw, 7).map((id) => el('li', '', text(id)))));
      if (G.one(PAGE, 'struckNobeast') === YES && body.flag('story/pacifier')) out.push(list('seen', [el('li', '', `${w('pacifier')}. ${w('struck')}`)]));
      if (more) { const b = rowNode({ label: w('older') }, 0, () => b.move(), () => {}); b.last = true; b.move = () => { const y = book.tale.scrollTop; book.all = true; tick('ok'); showTab('seen'); book.tale.scrollTop = y; }; b.classList.add('rest'); book.rows = [b]; out.push(b); }
      const read = [...k].filter((id) => id.startsWith('member/')).sort().map((id) => { const b = X.crews.beast(id), tell = b.says('tell'); return cap(tell ? `${b.by} ${tell}.` : b.by); }); if (read.length) out.push(el('h3', '', w('read')), list('seen', [...new Set(read)].map((t) => el('li', '', t)))); // what she saw it do, in the words she saw it in (crews.js); one with none of its own has only its name
      const books = [...k].filter((id) => /^(book|path)\//.test(id)); if (books.length) out.push(el('h3', '', w('books')), list('things', books.map((id) => entry(ART.book, nameOf(id), G.one(id, 'line') || G.one(id, 'text') || ''))));
      return out.length ? out : [el('p', '', w('seenNone'))];
    },
    set() {
      const out = [el('p', '', w(G.kept === false ? 'lostAll' : 'waiting')), el('br')], box = el('div', 'set'); out.push(box);
      const slide = (key) => { const s = el('span', 'slide'); const draw = () => { s.replaceChildren(...Array.from({ length: 10 }, (_, i) => el('i', i < Math.round(settings[key] * 10) ? 'on' : ''))); }; draw(); return { side: s, move: (d) => { settings[key] = clamp(Math.round(settings[key] * 10 + d) / 10); draw(); saveSettings(key); }, aria: () => Math.round(settings[key] * 10) }; };
      const either = (key, no, yes) => { const s = el('span', 'cost', w(settings[key] ? yes : no)); return { side: s, move: () => { settings[key] = !settings[key]; s.textContent = w(settings[key] ? yes : no); saveSettings(key); } }; }, flip = (key) => either(key, 'off', 'on');
      // one of three, 0, 1 or 2: a press goes on to the next and round again, and the stick goes either way and stops. (`true` is a save from when Blows had the one softer step, a half: the last is the nearer.)
      const step = (key, names, small) => { const at = () => (settings[key] === true ? 2 : Math.min(2, Number(settings[key]) || 0)), s = el('span', 'cost', w(names)[at()]); return { side: s, small, move: (d, pressed) => { settings[key] = pressed ? (at() + 1) % 3 : clamp(at() + d, 0, 2); s.textContent = w(names)[at()]; light(); saveSettings(key); } }; };
      const rows = [['sound', slide('sound')], ['music', slide('music')], ['soft', step('soft', 'softs', w('softHow'))], ...(N64.LIFT ? [['bright', step('bright', 'brights')]] : []), ...(mode() === 'touch' ? [['turning', step('turn', 'turns')]] : []), ['invert', flip('invertY')], ['shake', flip('shake')], ['shadows', flip('shadows')], ['again', { move: startAgain, small: w('againCost') }]];
      book.rows = rows.map(([key, r], i) => {
        const b = rowNode({ label: w(key), small: r.small, side: r.side }, i, (k, e) => { pickRow(k); if (r.aria) { const q = r.side.getBoundingClientRect(), n = Math.ceil((e.clientX - q.x) / q.width * 10); r.move(e.clientX >= q.x - 24 && e.clientX <= q.right + 24 ? clamp(n, 0, 10) - r.aria() : settings[key] >= 1 ? -10 : 1); } else r.move(1, true); }, (k) => { if (book.sel !== k) pickRow(k, false); });
        b.move = r.move; b.slides = !!r.aria; b.last = key === 'again'; return b;
      });
      box.append(...book.rows);
      const m = mode(), touch = m === 'touch', dl = el('dl', 'keys'); // by touch, the buttons have their names on them, and here's what each is for
      for (const verb of Object.keys(touch ? WORDS.touchDoes : WORDS.verbs)) {
        if (verb === 'item' && !G.holds('tool/sling') || /strike|heavy|lock/.test(verb) && !G.holds('tool/blade') || verb === 'guard' && !G.holds('tool/lid') || touch && verb === 'roll' && !holdsBlade) continue;
        const dt = el('dt'), b = touch && el('span', 'caps'); b && b.append(el('kbd', 'pad', w(`touchWords.${verb}`))); dt.append(b || caps(verb)); dl.append(dt, el('dd', '', w(`${touch ? 'touchDoes' : 'verbs'}.${verb}`)));
      }

      out.push(el('h3', '', w('how')), ...(touch ? [list('seen', Object.keys(WORDS.touchHow).map((k) => el('li', '', `${w(`touchHow.${k}`)}.`)))] : []), dl);
      return out;
    },
  };
  function pickRow(i, scroll = true) { book.zone = i < 0 ? 'tabs' : 'rows'; book.sel = i; if (scroll) mark(book.rows, i); else mark(book.rows, i, true); if (i < 0) { book.rows.forEach((r) => r.classList.remove('sel')); book.tabs[TABS.indexOf(book.tab)].focus({ preventScroll: true }); if (book.tab === 'set') book.tale.scrollTop = 0; } }
  /** What there is to press, if it's come into the page: till then a press down is for reading on. */
  const inPage = (r) => { const a = r.getBoundingClientRect(), b = book.tale.getBoundingClientRect(); return a.bottom <= b.bottom + 2 && a.top >= b.top - 2; };
  /** How much the darkest of the picture is lifted: off, or a little, or a little more (n64.js, LIFT). */
  function light() { if (N64.LIFT) N64.LIFT.value = Math.min(2, Number(settings.bright) || 0) / 2; } light();
  function saveSettings(key) { body.save(); bus.emit('settings', { key, ...settings }); tick('move'); }
  function stepBook(hit) {
    const i = TABS.indexOf(book.tab), turn = (d) => { showTab(TABS[(i + d + TABS.length) % TABS.length]); tick('move'); }, row = book.zone === 'rows' ? book.rows[book.sel] : null;
    if (hit.menu && book.age > 0.25) return shutBook();
    if (hit.map && !book.only) { shutBook(); ui.map(); return; }
    if (hit.back && book.age > 0.25) return row ? pickRow(-1) : shutBook();
    if (book.only) { if (hit.down) book.tale.scrollBy({ top: 110 }); else if (hit.up) book.tale.scrollBy({ top: -110 }); else if ((hit.ok || hit.act) && book.age > 1) shutBook(); return; }
    if (hit.tabOn || (mode() === 'pad' && hit.strike)) return turn(1);
    if (hit.tabBack || (mode() === 'pad' && hit.guard)) return turn(-1);
    if (row) {
      if (hit.up) { pickRow(book.sel - 1); tick('move'); }
      else if (hit.down) { if (book.sel < book.rows.length - 1) { pickRow(book.sel + 1); tick('move'); } else book.tale.scrollBy({ top: 160 }); }
      else if ((hit.left || hit.right) && !row.last) row.move(hit.right ? 1 : -1);
      else if ((hit.ok || hit.act) && !row.slides) row.move(1, true);
      return;
    }
    if (hit.left) turn(-1);
    else if (hit.right) turn(1);
    else if (hit.down || hit.ok || hit.act) { const r = book.rows.findIndex(inPage); if (r >= 0) { pickRow(r); tick('move'); } else if (hit.down) book.tale.scrollBy({ top: 110 }); else if (book.rows.length) pickRow(0); }
    else if (hit.up) book.tale.scrollBy({ top: -110 });
  }
  function startAgain() {
    ui.menu(w('again'), [{ label: w('againNo') }, { label: w('againYes'), small: w('againCost'), go: () => { forget(); forgetBody(); try { sessionStorage.setItem('greenstone3d.go', '1'); } catch { /* it will show the title */ } location.reload(); } }], { lede: w('againAsk') });
  }

  // ---------------------------------------------------------------- the map: where she's been, kept with the save
  const pins = new Map();
  const cells = () => String(body.flag('map') || '').padEnd(128, '0').slice(0, 128);
  function learn(list, how) { let s = cells(), was = s; for (const [c, r] of list) { if (c < 0 || r < 0 || c > 15 || r > 7) continue; const i = r * 16 + c; if (s[i] === '0' || (how === '1' && s[i] === '2')) s = s.slice(0, i) + how + s.slice(i + 1); } if (s !== was) body.flag('map', s); }
  const around = (x, z, far) => { const out = []; for (let r = 0; r < 8; r++) for (let c = 0; c < 16; c++) if (Math.hypot((cellX(c + 0.5) - x) / CW, (cellZ(r + 0.5) - z) / CD) < far) out.push([c, r]); return out; };
  const been = (id) => { const b = body.flag('been') || {}; if (!b[id]) body.flag('been', { ...b, [id]: 1 }); };
  function meet(id) { if (typeof id === 'string' && id.startsWith('captain/') && !body.flag(`met/${id}`)) body.flag(`met/${id}`, 1); }
  /** Somebeast has said where one of them is (people.js keeps who said it, and the last way Rue pointed): he's on the map from then on, met or not. */
  function told() { meet(X.sys.people?.lead?.()?.about); const to = body.flag('said/rue/hint'), id = to === 'granary' ? 'tally' : to; if (X.sys.captains?.all?.has(id)) meet(`captain/${id}`); }
  let mapT = 0, figured = false, home = false;
  function wander(dt) {
    if ((mapT -= dt) > 0 || !X.lib) return; mapT = 0.4;
    const P = X.P, here = G.at(), x = P.pos.x, z = P.pos.z, c = Math.floor(x / CW + 8), r = Math.floor(z / CD + 3.5), rows = X.world.rows, g = (c, r) => rows[r]?.[c];
    if (P.mode === 'fall') return;
    been(here); told();
    if (!home) { // the first step: she lives in the Library, so she knows it; and a log from before this map still says where she's walked
      home = true; const all = (id) => { const out = []; rows.forEach((row, r) => [...row].forEach((ch, c) => { if (X.world.places[id]?.glyphs?.includes(ch)) out.push([c, r]); })); return out; };
      learn(all('place/library'), '1'); been('place/library');
      for (const f of [...(G.startLog || []), ...G.log]) if (f.machine === 'custom/walking' && f.params.there) { const id = f.params.there, at = all(id); if (!(body.flag('been') || {})[id]) learn([...at.slice(0, 1), ...at.slice(at.length >> 1, (at.length >> 1) + 1)], '1'); been(id); }
    }
    for (const [k, alts] of G.w.facts) if (k.startsWith('captain/') && !k.startsWith('captain/tally') && k.endsWith('\u0000at') && has(alts, here)) meet(k.split('\u0000')[0]);
    const under = X.world.places[here]?.level === 'level/below', high = here === 'place/tower' && P.pos.y > X.lib.tower.top - 2;
    if (P.mode === 'fly') learn(around(x, z, 1.7), '2'); // seen from the sky
    else if (high) learn(around(x, z, 2.7), '2');
    else if (!under) learn([[c, r], [c - 1, r], [c + 1, r], [c, r - 1], [c, r + 1]].filter(([a, b]) => g(a, b) && g(a, b) === g(c, r)), '1');
    // "Reaching a chalk figure fills in your map of the land around it" (detail/mapfill), and one seen from the air counts, or looked at from the edge of it
    const f = X.lib.landmarks?.figure; if (f && !figured && (Math.hypot(f.x - x, f.z - z) < (P.mode === 'fly' ? 34 : 13) || G.one('know/page/detail/chalkfigure', 'holder'))) { figured = true; learn(around(f.x, f.z, 3.1), '2'); }
  }
  function shutMap(place) { const m = map; map = null; m.node.remove(); m.gone(); shown(); tick(place ? 'ok' : 'back'); m.done(place); }

  // ---------------------------------------------------------------- the glass, while she's about
  let L = 1, B = 1, barsT = 0, sips = body.s.sips, bottles = '', vitT = 0, vit = 0, breT = 0, bre = 0, acT = 0, acN = 0, bellT = 0, bellSig = '', hurtT = 0, fight = false, wind = 0, red = 0, version = -1, holdsBlade = false, holdsLid = false, holdsSling = false;
  $('acorns').innerHTML = `${ART.acorn}<span></span><b></b>`;
  bus.on('fight', (e) => { fight = !!e.on; });
  bus.on('hurt', (e) => { if (e.dmg > 0) hurtT = Math.max(hurtT, clamp(e.dmg / 26, 0.4, 1)); });
  bus.on('acorns', (e) => {
    if (!e.n) return; const took = /^(tithe|magpie)$/.test(e.why); acN = acT > 0 && acN > 0 === e.n > 0 ? acN + e.n : e.n; acT = took ? 3.6 : 2.8; if (!body.flag('acorns')) body.flag('acorns', 1);
    const n = $('acorns'); n.classList.toggle('taken', took); n.classList.remove('none'); if (took) anew(n); // somebeast has had some off her: it's the count itself that says so, and nothing's written across the fight
  });
  bus.on('snap', ({ why }) => { if (why !== 'acorns') return; acN = 0; acT = 2.2; const n = $('acorns'); n.classList.add('taken', 'none'); anew(n); }); // nothing in the pouch: the count says so, and shakes
  bus.on('fired', ({ f }) => { const th = f.params?.thing; if (f.machine === 'custom/taking' && f.params.who === PAGE && String(th).startsWith('food/') && X.crews) ui.toast(`${nameOf(th)}. ${w('gave')}`, 3.6); }); // what it is, and that it isn't for her
  bus.on('begin', (e) => { titled = false; $('title').hidden = true; $('glass').hidden = false; if (!still.matches && !X.Q.has('manual')) black = 1; if (!e?.fresh) due = true; });
  bus.on('windup', (e) => { wind = 1.6; if (e.red) red = 2.2; });
  const breathing = () => X.sys.combat?.inFight ?? fight;
  // A guard, a roll or a blow she hadn't the breath for (combat.js says 'winded'). Three players in four fell on an empty bar
  // they weren't looking at, and one thought her lid was broken: so it jumps and goes red, and over her own head too.
  let gaspT = 0; const anew = (n) => { n.style.animation = 'none'; void n.offsetWidth; n.style.animation = ''; };
  bus.on('winded', () => { if (gaspT > 0.45) return; gaspT = 0.95; breT = Math.max(breT, 2); $('breath').classList.add('winded'); $('gasp').hidden = false; anew($('breath')); anew($('gasp').firstElementChild); });
  function gasping(dt) {
    if (!gaspT) return; gaspT = Math.max(0, gaspT - dt); const on = gaspT > 0 && !ui.modal && body.s.life > 0 && !(noticeT > 0.4);
    if (!on) { gaspT = 0; $('breath').classList.remove('winded'); $('gasp').hidden = true; return; }
    v.set(X.P.pos.x, X.P.pos.y + 1.62, X.P.pos.z).project(X.camera); if (v.z < 1) $('gasp').style.transform = `translate3d(${((v.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px,${Math.max(24, (0.5 - v.y * 0.5) * innerHeight).toFixed(1)}px,0)`;
    $('gasp').firstElementChild.firstElementChild.style.transform = `scaleX(${Math.max(0.06, B).toFixed(3)})`;
  }
  function hers(dt) {
    const s = body.s, l = s.life / body.maxLife, b = clamp(s.breath / body.maxBreath), fighting = breathing(), low = mode() === 'touch' && !menu && !X.sys.hearths?.sitting, tallish = innerHeight > innerWidth;
    // under her thumbs' own fight, as wide as there's room for between them; and a bar that's to be read on a phone doesn't start at half its length
    const wide = low ? Math.min(300, tallish ? innerWidth - 200 : Math.max(150, innerWidth - Math.max(innerWidth * 0.3, 172) - 340)) : Math.min(innerWidth * 0.44, 300), grown = (n, full) => (low ? 0.5 + 0.5 * n / full : n / full);
    if (put($('vital'), '#low', low)) $('vital').classList.toggle('low', low);
    if (Math.abs(l - L) > 0.001 || sips !== s.sips) vitT = 3;
    if (fighting) { vitT = Math.max(vitT, 1.6); breT = Math.max(breT, 1.2); } else if (l < 0.34) vitT = Math.max(vitT, 1);
    if (b < 0.45 && b < B + 0.001) breT = Math.max(breT, 0.8); // out of a fight, running or climbing, her breath shows by itself, and only when it's going
    L = l; B = b;
    const paying = !!menu?.opts.some((o) => /^\d+$/.test(String(o.cost ?? '')));
    vitT = Math.max(0, vitT - dt); const want = vitT > 0 && !ui.modal && !(low && look && !fighting) ? (fighting ? 1 : 0.88) : paying ? 0.9 : 0; vit += clamp(want - vit, -dt * 0.9, dt * 6);
    breT = Math.max(0, breT - dt); bre += clamp((breT > 0 && !ui.modal ? 0.9 : 0) - bre, -dt * 0.9, dt * 5);
    barsT = vit + bre > 0 ? 0.6 : Math.max(0, barsT - dt); if (put($('vital'), '#up', low && barsT > 0)) document.body.classList.toggle('vital', low && barsT > 0); // (till they've faded: what she can do stands over them, and comes down when they've gone)
    const op = vit.toFixed(2); put($('life'), 'opacity', op); put($('breath'), 'opacity', bre.toFixed(2)); put($('flask'), 'opacity', op);
    if (vit > 0 || bre > 0) {
      const k = clamp(l), W = Math.round(wide * grown(body.maxLife, 175));
      put($('life'), 'width', `${W}px`); put($('breath'), 'width', `${Math.round(wide * 0.82 * grown(body.maxBreath, 160))}px`);
      const [, spent, rush, flame] = $('life').children;
      put(rush, 'transform', `scaleX(${k.toFixed(3)})`); put(spent, 'transform', `scaleX(${k.toFixed(3)})`); put(flame, 'transform', `translateX(${(W * k).toFixed(1)}px) scale(${(0.72 + 0.4 * k + (still.matches ? 0 : Math.sin(time * 13) * 0.05)).toFixed(3)})`); put(flame, 'opacity', k > 0 ? '1' : '0');
      $('life').classList.toggle('low', k < 0.34);
      put($('breath').firstElementChild, 'transform', `scaleX(${b.toFixed(3)})`); $('breath').classList.toggle('out', b < 0.18);
      const full = `${s.sips}/${body.maxSips}`; if (bottles !== full) { bottles = full; $('flask').innerHTML = flask(); }
    }
    sips = s.sips;
    acT = Math.max(0, acT - dt);
    put($('acorns'), 'opacity', acT > 0 || paying ? '1' : '0');
    if (acT > 0 || paying) { const [, n, d] = $('acorns').children; put(n, 'text', String(s.acorns)); put(d, 'text', acT > 0.4 && acN && (acN > 0 || $('acorns').classList.contains('taken')) ? `${acN > 0 ? '+' : '−'}${Math.abs(acN)}` : ''); }
    if (!ui._boss) bellT = Math.max(0, bellT - dt); put($('bell'), 'opacity', bellT > 0 && !book && !ui._boss ? '1' : '0'); // it waits its turn
    // hurt at the edges of the screen: a flash that fades, and a rim that stays while she's low
    hurtT = Math.max(0, hurtT - dt * 1.7); put($('hurt'), 'opacity', (s.life > 0 ? Math.max(hurtT * 0.95, l < 0.3 ? 0.34 : 0) : 0).toFixed(2));
  }

  // what's marked on the land itself: who she's locked on to, and the life of a beast that's been hit
  const left = (f, least) => Math.max(least, clamp((f.life ?? 1) / (f.maxLife || f.life || 1))).toFixed(3); // whoever is still on its feet has a sliver to show for it
  const bars = Array.from({ length: 8 }, () => { const n = el('div', 'foe'); n.append(el('i')); n.hidden = true; $('marks').append(n); return n; });
  const hitAt = new WeakMap();
  // A blow wound up by a beast that isn't in the picture is marked at the edge it's coming over (a phone held upright sees 29 degrees across)
  const edges = Array.from({ length: 2 }, () => { const n = el('div', 'edge'); n.hidden = true; $('marks').append(n); return { n, foe: null, t: 0, red: false }; });
  bus.on('windup', (e) => { if (!e.foe?.pos) return; const o = edges.find((q) => q.foe === e.foe) || edges.reduce((a, q) => (q.t < a.t ? q : a)); o.foe = e.foe; o.red = !!e.red; o.t = e.move?.w || e.move?.hits?.[0]?.w || 0.9; });
  function edging(dt) {
    for (const o of edges) {
      o.t = Math.max(0, o.t - dt); const f = o.foe, on = o.t > 0 && f?.alive && !ui.modal && !(v.set(f.pos.x, f.pos.y + tall(f) * 0.5, f.pos.z).project(X.camera).z < 1 && Math.abs(v.x) < 0.97);
      put(o.n, 'hidden', !on); if (!on) continue;
      const left = v.z < 1 ? v.x < 0 : v.x > 0, y = clamp(v.z < 1 ? 0.5 - v.y / 2 : 0.5, 0.25, 0.62) * innerHeight;
      o.n.classList.toggle('red', o.red); put(o.n, 'transform', `translate3d(${left ? 6 : innerWidth - 30}px,${y.toFixed(0)}px,0) scaleX(${left ? 1 : -1})`);
    }
  }
  const CARD = 3.4; let cardUp = false; // seconds a captain's name stays
  const tall = (f) => f.tall ?? f.height ?? f.def?.height ?? 1.25 * (typeof f.size === 'number' ? Math.max(0.8, f.size) : f.def?.size ?? 1);
  const onScreen = (p, up) => { v.set(p.x, p.y + up, p.z).project(X.camera); return v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.1; };
  function marks(dt) {
    X.camera.updateMatrixWorld();
    const lock = $('lock'), k = X.lock, on = !ui.modal && k?.pos && onScreen(k.pos, tall(k) * 0.55);
    put(lock, 'hidden', !on);
    if (on) put(lock, 'transform', `translate3d(${((v.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px,${((0.5 - v.y * 0.5) * innerHeight).toFixed(1)}px,0)`);
    edging(dt); gasping(dt); let n = 0;
    if (!ui.modal) for (const f of X.sys.combat?.foes || []) {
      let h = hitAt.get(f); if (!h) hitAt.set(f, (h = { life: f.life, t: 0 }));
      if (f.life < h.life) h.t = 4; h.life = f.life; h.t -= dt;
      if (h.t <= 0 || f === ui._boss || n >= bars.length || f.alive === false || !onScreen(f.pos, tall(f) + 0.35)) continue;
      const b = bars[n++]; put(b, 'hidden', false);
      put(b, 'transform', `translate3d(${((v.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px,${((0.5 - v.y * 0.5) * innerHeight).toFixed(1)}px,0)`);
      put(b, 'opacity', clamp(h.t).toFixed(2)); put(b.firstElementChild, 'transform', `scaleX(${left(f, 0.1)})`);
    }
    while (n < bars.length) put(bars[n++], 'hidden', true);
    const b = ui._boss, box = $('boss'), show = !!b && !ui.modal && b.alive !== false; cardUp = false; put(box, 'hidden', !show); document.body.classList.toggle('bossed', show && mode() !== 'touch');
    if (show) {
      const [name, title, bar] = box.children, d = b.def || b, k = `scaleX(${left(b, 0.018)})`;
      // his first words to her, over his head, and then his name: one thing to read at a time
      cardUp = cardT < CARD && !(noticeT > 0.4) && !(X.sys.murmur?.now && time - bossAt < 9);
      if (cardUp) cardT += dt;
      if (cardT < CARD) { put(name, 'text', card?.big || b.name || d.name || ''); put(title, 'text', card?.small || b.title || d.title || ''); }
      const up = cardUp ? '1' : '0'; put(name, 'opacity', up); put(title, 'opacity', up); put(bar.children[0], 'transform', k); put(bar.children[1], 'transform', k);
    }
  }

  /** The large words go across nobody's face, and nothing that's to be read or pressed: a little under the top third, or up over a
   *  head that's there, or under it. */
  function clearOf(box = $('notice'), faces = ui.faces()) {
    if (X.sys.finds?.lifting) { box.style.top = innerHeight > innerWidth ? '17vh' : '7vh'; if (notice) notice.up = true; return; } // what she has got hold of is all the middle of it, and finds.js leaves room over that
    const R = document.createRange(), hits = (list) => (box.children.length ? [...box.children] : [box]).reduce((n, c) => { if (!c.textContent) return n; R.selectNodeContents(c); const r = R.getBoundingClientRect(); return n + list.filter((q) => r.left < q[2] && r.right > q[0] && r.top < q[3] && r.bottom > q[1]).length; }, 0);
    const at = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }, things = [...(pad.hidden ? [] : pad.children), $('life'), $('breath'), $('flask'), $('acorns'), $('boss').children[2], $('prompt')].filter((e) => !e.hidden && !e.parentElement.hidden && e.style.opacity !== '0' && e.style.opacity !== '0.00').map(at); let best = '', least = 1e9;
    for (const top of ['', '11vh', '6vh', '20vh', '34vh', '44vh', '54vh', '62vh', '2vh']) { box.style.top = top; const n = hits(faces) + hits(things) * 3; if (n < least) { least = n; best = top; } if (!n) return; } box.style.top = best;
  }
  /** What's at the foot (what she could do, what a crew's about, a card, a lesson) isn't laid across her, nor whoever she's fighting. Asked
   *  every step, for they don't stand still: it's where it is till one of them's there, and then lower, or to a side; or by touch, up. */
  let footAt = '', footSig = '';
  function footing(sig) {
    const n = $('foot'), up = [...n.children].filter((c) => !c.hidden && c.style.opacity !== '0.00'), set = (c) => { if (c !== footAt) { if (footAt) n.classList.remove(footAt); if (c) n.classList.add(c); footAt = c; } };
    const home = ui._boss && !cardUp ? 'low' : ''; if (!up.length || sig !== footSig) set(home); footSig = sig; // (once a captain's name has gone from there, a box is as near the edge as it can be)
    if (!up.length) return;
    const P = X.P.pos, near = (X.sys.combat?.foes || []).filter((f) => f.alive && f !== X.lock && f !== ui._boss && f.pos.distanceTo(P) < 4).map((f) => ({ pos: f.pos, f: { top: tall(f) } })), faces = ui.faces(true, true, near);
    const from = footAt, over = () => { if (footAt === 'high' && from !== 'high') for (const w of [$('still'), $('notice')]) if (!w.hidden && w.textContent && +w.style.opacity > 0.05) clearOf(w, faces); }; // (words that were up there make room)
    const hits = () => up.reduce((k, c) => { const r = c.getBoundingClientRect(); return k + faces.reduce((a, q, i) => a + (r.left < q[2] + 4 && r.right > q[0] - 4 && r.top < q[3] + 4 && r.bottom > q[1] - 4 ? (i ? 1 : 3) : 0), 0); }, 0);
    let least = hits(), best = footAt; if (!least) return;
    for (const c of [home, home ? '' : 'low', ...(mode() === 'touch' ? ['high'] : ['right', 'left', 'high'])]) { if (c === footAt) continue; const was = footAt; set(c); const k = hits(); if (k < least) { least = k; best = c; } if (!k) return over(); set(was); }
    set(best); over();
  }
  function showNotice(n) { notice = n; noticeT = n.t; n.placed = false; const box = $('notice'); box.classList.toggle('red', !!n.red); box.children[0].textContent = cap(n.big); box.children[1].textContent = n.small || ''; }

  // ---------------------------------------------------------------- each verb, in place, the first time it matters
  const learnt = (id) => !!body.flag(`taught/${id}`), did = (id) => { if (body.flag(`taught/${id}`) !== 1) body.flag(`taught/${id}`, 1); }; // (2: she's been told it for long enough, and hasn't done it)
  bus.on('swing', (e) => { if (holdsBlade) did(e.heavy ? 'heavy' : 'strike'); }); bus.on('guard', () => did('guard')); bus.on('parry', () => did('guard')); bus.on('roll', () => did('roll')); bus.on('sip', () => did('sip')); bus.on('sling', () => did('item'));
  /** She has beaten one of the fox's captains: she has fought, and in a captain's fight she's told nothing. A save from before these
   *  were kept, or one that starts there, says so too, and then she has done all of it. */
  let proved = false; const FOUGHT = ['strike', 'heavy', 'guard', 'roll', 'lock', 'sip'], knowing = () => proved && !!(X.sys.captains?.fighting || ui._boss);
  function prove(first) { if (proved) return; proved = [...(X.sys.captains?.all?.keys() || [])].some((id) => G.one(`captain/${id}`, 'beaten') === YES); if (proved && first) for (const id of FOUGHT) if (!learnt(id)) did(id); }
  let paces = 0, looked = 0, run = 0, idle = 0, guardT = 0, lesson = null, away = false, handed = false;
  bus.on('place', (e) => { if (e.to !== 'place/library') away = true; });
  bus.on('fired', ({ f }) => { if (f.machine === 'custom/taking' || f.machine === 'custom/giving') handed = true; });
  let fights = 0; bus.on('fight', (e) => { if (!e.on) fights++; });
  /** Is one of the fox's in front of her: on the glass, near enough to matter, and not the other side of a wall? Asked a few times a second. */
  let foeT = 0, foe_ = 99; const eyeH = new THREE.Vector3(), eyeB = new THREE.Vector3();
  function ahead(near = 16) {
    if (time < foeT) return foe_ < near; foeT = time + 0.25; X.camera.updateMatrixWorld(); const P = X.P.pos; eyeH.set(P.x, P.y + 1.3, P.z);
    foe_ = 99; for (const b of [...(X.crews.beasts?.values() || []), ...(X.sys.combat?.foes || [])]) {
      const d = b.pos ? b.pos.distanceTo(P) : 99; if (b.loyal === false || b.alive === false || b.mind || b.resident || /^(leave|hurt)$/.test(b.mode) || d > 16 || d >= foe_) continue; // (nor one that's at her acorns, or that she has fed: gentle.js)
      v.set(b.pos.x, b.pos.y + 1, b.pos.z).project(X.camera); if (v.z > 1 || Math.abs(v.x) > 0.8 || Math.abs(v.y) > 0.9) continue;
      eyeB.set(b.pos.x, b.pos.y + 1, b.pos.z); if (X.clearTo(eyeH, eyeB) > eyeH.distanceTo(eyeB) - 0.7) foe_ = d;
    }
    return foe_ < near;
  }
  const swings = () => holdsBlade && !X.sys.gentle?.tied; // (tied down, a press of it's only a paw to the hilt, and she isn't told to)
  const LESSONS = [ // first come, first shown; `want` is when it matters, which for a fighting one is when there's somebeast before her to fight, and a verb she has used is never taught
    { id: 'walk', want: () => idle > 1.2 },
    { id: 'look', want: () => paces > 3 },
    { id: 'sip', want: () => L < 0.6 && body.s.sips > 0 },
    { id: 'strike', want: () => swings() && (ahead() || pressed() === 'strike') },
    { id: 'guard', want: () => holdsLid && (pressed() === 'guard' || ((learnt('strike') || !swings()) && ahead())) },
    { id: 'roll', want: () => pressed() === 'roll' },
    { id: 'run', want: () => away && paces > 40 && X.speed > 1 },
    { id: 'heavy', want: () => swings() && fights > 0 && ahead(8) }, // (these two are for one that's near enough to try it on)
    { id: 'lock', want: () => holdsBlade && fights > 0 && ahead(8) },
    { id: 'map', want: () => away && paces > 60 },
    { id: 'menu', want: () => handed },
  ];
  // Each is shown once: till she has done it, or for LONG if she doesn't. In a fight there's only the one that would help that
  // moment (a red blow drawn back, and what to do about one), whoever's talking, and her thumbs have the button lit instead of
  // words. Out of one, never beside something else to read, and with a good quiet between one and the next. Walking is the one
  // that waits for her, and the one that may come before the first thing she could press. Once a box is up it stays LEAST,
  // though she passes something to press; after two of those it's put by for a while; and it goes when it has stopped being
  // true (she's whole again, and needn't sip).
  const LONG = 9, BETWEEN = 12, LEAST = 1.5, PRESS = { sip: 1, guard: 1, roll: 2 }, // the more pressing takes the other's place at once
    stands = (q) => /^(walk|run)$/.test(q.id) || q.want();
  let gap = 0, clearT = 0, upT = 0, cuts = 0, calmT = 0; const shownT = {};
  bus.on('died', () => { for (const id in PRESS) if (body.flag(`taught/${id}`) === 2) { body.flag(`taught/${id}`, 0); shownT[id] = 0; } }); // she was told, and never did it, and she's down: she's told again
  function teach(dt, clear, idleHere, soon, clash) { // soon: a place's name is about to come, and a box can wait for it. clash: blows are being struck, and there's room for a word
    const sp = X.speed || 0, turned = Math.abs(input.look[0]) + Math.abs(input.look[1]);
    paces += sp * dt; idle = sp < 0.3 && paces < 1.2 ? idle + dt : 0; looked += Math.min(turned, 0.2); wind = Math.max(0, wind - dt); red = Math.max(0, red - dt);
    if (paces > 1.2) did('walk'); if (looked > 0.4) did('look'); if (X.running) { if ((run += dt) > 0.2) did('run'); } if (X.lock) did('lock');
    if (holdsLid && input.held.guard) { if ((guardT += dt) > 0.2) did('guard'); }
    clearT = clear ? clearT + dt : 0; calmT = idleHere ? calmT + dt : 0; gap = Math.max(0, gap - dt);
    const now = clash && pressed(), urgent = now && LESSONS.find((q) => q.id === now && !learnt(now) && q.want()); // what the moment wants
    const putBy = () => { lesson = null; gap = BETWEEN; cuts = clearT = 0; };
    if (lesson && (learnt(lesson.id) || knowing() || (!stands(lesson) && !(clash && upT < LEAST)))) putBy();
    let next = null; const up = !!lesson && upT > 0;
    if (urgent && !(up && lesson !== urgent && upT < LEAST && (PRESS[urgent.id] || 0) <= (PRESS[lesson.id] || 0))) next = urgent; else if (clash && up && upT < LEAST) next = lesson;
    else if (calmT > 1.2 && !soon && !learnt('walk') && idle > 5) next = LESSONS[0]; // she has pressed what there was to press and hasn't found her feet
    else if (up && (clear || (idleHere && upT < LEAST))) next = lesson;
    else if (clear && !soon && clearT > 1.2 && gap <= 0) next = lesson || LESSONS.find((q) => !learnt(q.id) && q.want()) || null;
    if (next) { upT = up && next === lesson ? upT + dt : dt; lesson = next; if (next.id !== 'walk' && (shownT[next.id] = (shownT[next.id] || 0) + dt) > LONG) { body.flag(`taught/${next.id}`, 2); next = null; putBy(); } }
    else if (up && ++cuts > 1) putBy();
    if (!next) upT = 0; else if (upT < 3) X.hush?.(1); // and nobeast begins to speak just as it comes up
    const m = mode(), key = next && `${next.id} ${m} ${input.locked}`;
    if (put($('teach'), '#key', key)) {
      $('teach').hidden = !next;
      if (next) {
        const mouse = next.id === 'look' && input.locked && m === 'keys';
        $('teach').replaceChildren(...(m === 'touch' || mouse ? [] : [caps(next.id)]), el('span', '', mouse ? w('lessons.lookMouse') : (m === 'touch' && w(`lessons.${next.id}Touch`)) || w(`lessons.${next.id}`)));
      }
    }
    taught = next?.id || '';
    return !!next;
  }
  let taught = '';
  /** The button to light under her thumb: the lesson that's up, or in a fight the one that would help now and she hasn't used. */
  const pressed = () => (!breathing() || knowing() ? '' : L < 0.45 && body.s.sips > 0 && !learnt('sip') ? 'sip' : red > 0 && !learnt('roll') ? 'roll' : wind > 0 && holdsLid && !learnt('guard') ? 'guard' : !learnt('strike') && swings() ? 'strike' : ''), lit = () => (breathing() ? pressed() : taught);

  // ---------------------------------------------------------------- her thumbs
  const pad = $('touch'), stick = el('div', 'rest'), TB = {}; stick.id = 'stick'; stick.append(el('i')); pad.append(stick); const HOLDS = ['guard', 'item', 'heavy', 'lock']; // the ones that go on for as long as the thumb's down
  for (const verb of ['act', 'strike', 'heavy', 'guard', 'roll', 'sip', 'lock', 'item']) {
    const b = el('div', 'tb', w(`touchWords.${verb}`)), holds = HOLDS.includes(verb); b.id = `tb-${verb}`; b.setAttribute('role', 'button'); b.hidden = true; pad.append(b); TB[verb] = b;
    b.addEventListener('touchstart', (e) => { e.preventDefault(); input.mode = 'touch'; b.classList.add('on'); input.press(verb); if (holds) input.hold(verb, true); }, { passive: false });
    for (const end of ['touchend', 'touchcancel']) b.addEventListener(end, () => { b.classList.remove('on'); if (holds) input.hold(verb, false); });
    b.addEventListener('click', () => input.press(verb)); // a mouse on a touch screen, or a switch
  }
  for (const [id, verb, pic] of [['tc-map', 'map', ART.map], ['tc-satchel', 'menu', ART.satchel]]) {
    const b = el('button', 'tc'); b.id = id; b.tabIndex = -1; b.setAttribute('aria-label', w(`verbs.${verb}`)); b.innerHTML = pic; pad.append(b);
    b.addEventListener('touchstart', (e) => { e.preventDefault(); input.mode = 'touch'; input.press(verb); }, { passive: false }); b.addEventListener('click', () => input.press(verb));
  }
  $('prompt').addEventListener('touchstart', (e) => { e.preventDefault(); input.mode = 'touch'; input.press('act'); }, { passive: false });
  $('prompt').addEventListener('click', () => input.press('act'));
  // By a fire there are no buttons over the picture. A tap anywhere is the press that brings back what there is to do there,
  // and a thumb pushed anywhere on the left gets her up, as it would walk her.
  let tap = null; const byFire = () => ((!!X.paused && !!X.sys.hearths?.sitting) || !!X.sys.finds?.lifting /* nor over what she's holding up */) && !ui.modal;
  input.el.addEventListener('touchstart', (e) => { const c = e.changedTouches[0]; tap = byFire() && c ? { x: c.clientX, y: c.clientY, at: performance.now() } : null; }, { passive: true });
  input.el.addEventListener('touchend', (e) => { const c = e.changedTouches[0], d = tap; tap = null; if (d && c && byFire() && performance.now() - d.at < 400 && Math.hypot(c.clientX - d.x, c.clientY - d.y) < 14) input.press('act'); }, { passive: true });
  // The page put by in the middle of a fight: the world waits till she's back.
  const awayNow = () => { if (!titled && !ui.modal && body.s.life > 0 && breathing() && !X.sys.story?.scene) ui.satchel(); };
  addEventListener('blur', awayNow); document.addEventListener('visibilitychange', () => { if (document.hidden) awayNow(); });
  function thumbs(p, sits) {
    const on = mode() === 'touch' && !ui.modal && body.s.life > 0; document.body.classList.toggle('touch', mode() === 'touch'); put(pad, 'hidden', !on); pad.classList.toggle('away', sits || !!X.sys.finds?.lifting); document.body.classList.toggle('sits', sits);
    if (!on) { if (input._down.size) for (const verb of HOLDS) if (TB[verb].classList.contains('on')) { TB[verb].classList.remove('on'); input.hold(verb, false); } return; }
    document.body.classList.toggle('armed', holdsBlade || holdsLid);
    const go = !!p?.go, word = go ? p.text.split(' ')[0] : w('touchWords.act');
    put(TB.act, 'hidden', !go); put(TB.act, 'text', word.length < 8 ? word : w('touchWords.act'));
    put(TB.strike, 'hidden', !holdsBlade); put(TB.heavy, 'hidden', !holdsBlade); put(TB.roll, 'hidden', !holdsBlade); put(TB.lock, 'hidden', !(holdsBlade && (X.lock || breathing()))); put(TB.guard, 'hidden', !holdsLid);
    put(TB.sip, 'hidden', !(body.s.sips > 0 && body.s.life < body.maxLife - 0.5)); put(TB.item, 'hidden', !holdsSling);
    const now = lit(); for (const verb in TB) { TB[verb].classList.toggle('want', now === verb); TB[verb].classList.toggle('used', learnt(verb)); } TB.act.classList.toggle('news', go && !!p.news); $('tc-map').classList.toggle('want', now === 'map'); $('tc-satchel').classList.toggle('want', now === 'menu'); pad.classList.toggle('calm', !breathing());
    const s = input._stick, x = s ? s.x0 : 88 + (parseFloat(getComputedStyle(pad).paddingLeft) || 0), y = s ? s.y0 : innerHeight - 104, dx = s ? s.x - s.x0 : 0, dy = s ? s.y - s.y0 : 0, d = Math.hypot(dx, dy) || 1, far = Math.min(d, 60) / d;
    put(stick, 'transform', `translate3d(${x}px,${y}px,0)`); put(stick.firstElementChild, 'transform', `translate3d(${(dx * far).toFixed(1)}px,${(dy * far).toFixed(1)}px,0)`); stick.classList.toggle('rest', !s);
  }

  // ---------------------------------------------------------------- the title: the name, and the land behind it
  // Somebeast came to the end of it in this browser and struck nobeast: the blade's under the name from then on. It's kept beside the saves and
  // not in one, so it's there when they've been begun again; and with nowhere to keep it, it isn't kept, and nothing else is different.
  const MARK = 'greenstone3d-pacifier', marked = () => { try { return !!localStorage.getItem(MARK); } catch { return false; } };
  /** The last card of all. */
  ui.pacifier = () => { try { localStorage.setItem(MARK, '1'); } catch { /* a private window */ } ui.notice(w('pacifier'), w('struck')); };
  const title = $('title'), rows = title.querySelector('.rows'); if (titled && marked()) { const m = el('div'); m.id = 'mark'; m.setAttribute('role', 'img'); m.setAttribute('aria-label', w('pacifier')); m.innerHTML = LEVEL; title.querySelector('h1').append(m); } let menuRows = null, tsel = 0, tt = 0;
  $('glass').hidden = titled;
  const loud = () => settings.sound > 0 || settings.music > 0;
  function setLoud(on) { if (on) { settings.sound = settings.soundWas || 0.8; settings.music = settings.musicWas || 0.6; } else { settings.soundWas = settings.sound; settings.musicWas = settings.music; settings.sound = settings.music = 0; } saveSettings('sound'); }
  function begin(e) { X.begin(); if (e?.pointerType === 'mouse' || e?.detail > 0 && mode() === 'keys') take(); }
  function titleRows() {
    const old = G.log.length > 0, opts = [{ label: w(old ? 'goOn' : 'begin'), go: begin }]; if (old) opts.push({ label: w('again'), small: w('againCost'), go: startAgain });
    opts.push({ label: w(loud() ? 'soundOn' : 'soundOff'), go: () => { setLoud(!loud()); titleRows(); } });
    menuRows = opts.map((o, i) => { const b = rowNode(o, i, () => {}, (k) => { if (k !== tsel) { tsel = k; mark(menuRows, k); } }); b.tabIndex = 0; b.go = o.go; return b; });
    rows.replaceChildren(...menuRows); rows.hidden = false; mark(menuRows, tsel);
  }
  title.addEventListener('touchstart', (e) => { if (titled) { input.mode = 'touch'; e.stopPropagation(); } }, { capture: true, passive: true });
  title.addEventListener('click', (e) => { if (!titled) return; e.stopPropagation(); const i = menuRows?.indexOf(e.target.closest?.('.row')) ?? -1; if (i >= 0) { tsel = i; tick('ok'); menuRows[i].go(e); } }, true);
  addEventListener('keydown', (e) => { // the title's keys
    if (!titled) return;
    e.stopImmediatePropagation();
    const k = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Enter: 'ok', NumpadEnter: 'ok', Space: 'ok', KeyE: 'ok', Escape: 'back', Tab: e.shiftKey ? 'up' : 'down' }[e.code];
    if (!k || e.repeat || e.target.tagName === 'A' && k === 'ok') return;
    e.preventDefault(); input.mode = 'keys'; input.press(k);
    dispatchEvent(new Event('pointerup')); // sound.js wakes on the first press it hears, and this one stops here
  }, true);
  addEventListener('keyup', (e) => { if (titled && e.code === 'Space') e.preventDefault(); }, true);
  const eye = new THREE.Vector3(), at = new THREE.Vector3();
  /** The light she has been waiting by (index.html) goes over into the first picture, as soon as one's been drawn. */
  const wait = $('wait'); let drawn = 0; if (X.Q.has('manual')) wait.hidden = true;
  function lift() { if (wait.hidden || drawn > 1) return; if (++drawn === 2) { wait.classList.add('gone'); setTimeout(() => { wait.hidden = true; }, 1700); } }
  function stepTitle() {
    if (!menuRows) {
      title.querySelector('.line').hidden = false; titleRows();
      let go = null; try { go = sessionStorage.getItem('greenstone3d.go'); sessionStorage.removeItem('greenstone3d.go'); } catch { /* a private window */ }
      if (go) { begin(); return; }
    }
    if (menu) { menu.age += 1 / 60; stepMenu(input.hit); }
    else if (input.hit.up || input.hit.down) { tsel = (tsel + (input.hit.up ? -1 : 1) + menuRows.length) % menuRows.length; mark(menuRows, tsel); tick('move'); }
    else if (input.hit.ok || input.hit.act) { tick('ok'); menuRows[tsel].go(); }
    if (!titled) return;
    // The Library's tower out of the fog, seen from the south-east over the Holloway, the camera going round it very slowly.
    tt += still.matches ? 0 : 1 / 60;
    const tall = innerHeight > innerWidth, a = 0.98 + Math.sin(tt * 0.035) * 0.16, far = tall ? 92 : 74; T.set(X.lib.tower.x, 0, X.lib.tower.z);
    eye.set(T.x + Math.sin(a) * far, 21, T.z + Math.cos(a) * far); at.set(T.x, tall ? 13 : 12, T.z);
    if (!tall) { const side = 17; at.x -= Math.cos(a) * side; at.z += Math.sin(a) * side; } // the tower to the right of the name
    X.camera.position.copy(eye); X.camera.lookAt(at); X.sky.follow();
  }
  const T = new THREE.Vector3(), poll = input.poll.bind(input);
  input.poll = (dt) => {
    poll(dt); const h = input.hit;
    if (input.mode === 'pad' && performance.now() - shutAt < 350) delete h.roll; // B let go after shutting a page isn't a roll
    if (ui.modal || titled) return;
    if (X.sys.finds?.lifting) { if (h.act || h.ok || h.back || h.strike || h.heavy || h.roll) { X.sys.finds.putBy(); for (const k of ['act', 'ok', 'back', 'strike', 'heavy', 'roll', 'menu']) delete h[k]; } } // enough of what she's holding up
    if (look && !look.out && look.t > 0.25 && (h.act || h.back)) { look.gone(); if (h.back) { delete h.menu; shutAt = performance.now(); } delete h.act; } // read, and put by
    else if (h.act && same() && (!offering || offering === again.text)) { delete h.act; again.t = Math.max(again.t, 0.4); }
    input.act = !!h.act;
  };

  // ---------------------------------------------------------------- every step, last
  // A place's name: a moment after she has come into it, once a visit, and not for one she was in a few minutes ago. It
  // waits for quiet, and if there isn't any it doesn't come at all. If something else to read comes up while it's there, it
  // goes; and if it was hardly up, it comes again when that's done with, and after a talk not for a good breath. One she has
  // never had waits a good while longer for it: they came at her as she got to the Barrows, and she never heard what it's called.
  const NAME = { wait: 1.7, up: 1.5, stay: 2, down: 1.8, again: 240, late: 14, first: 75, after: 3 }, called = new Set();
  let placeShown = '', placeT = 99, placeA = 0, placeAge = 0; const leftAt = new Map();
  function naming(dt, h, quiet, held) {
    if (h.place !== placeShown && !(h.fade > 0.5) && !steps(X)) {
      if (called.has(placeShown)) leftAt.set(placeShown, time);
      const was = leftAt.get(h.place); placeShown = h.place; placeAge = 0; placeT = was !== undefined && time - was < NAME.again || !h.place ? 99 : 0;
    }
    if (!held) placeAge += dt;
    if (quiet) placeT += dt; else if (placeT < NAME.wait + NAME.up) placeT = held ? -NAME.after : Math.min(placeT, 0); else placeT = 99;
    if (placeT < NAME.wait && placeAge > (called.has(h.place) ? NAME.late : NAME.first)) placeT = 99; if (placeT > NAME.wait + NAME.up && placeT < 90) called.add(h.place);
    const t = placeT - NAME.wait; let want = t < 0 || !quiet ? 0 : clamp(Math.min(t / NAME.up, (NAME.up + NAME.stay + NAME.down - t) / NAME.down));
    if (want > 0 && placeA === 0) { put($('place'), 'text', cap(h.place)); X.hush?.(NAME.up + NAME.stay + NAME.down); }
    placeA = clamp(want, placeA - dt * 2.5, placeA + dt * 2.5); put($('place'), 'opacity', (placeA * placeA * (3 - 2 * placeA)).toFixed(2)); if (!want && !placeA) put($('place'), 'text', ''); // (what's gone from the glass is gone from the page, or a screen reader finds it there)
  }
  // The line at the foot: what a beast is about, what a gate leads to. It has its time and goes, though she's still standing
  // there, and it isn't back till she has been away. (By a fire hearths.js times its own.)
  const reads = new Map(); let readA = 0;
  function reading(dt, text, sits) {
    if (X.sys?.murmur?.now) text = ''; // somebeast is speaking: one thing to read at a time, and hers can wait
    if (STILL.test(text) && watching()) text = ''; // she is
    let m = null; if (text) { m = reads.get(text) || { t: 0, at: -99 }; reads.set(text, m); if (time - m.at > (sits ? 1 : 30)) m.t = 0; m.at = time; m.t += dt; if (m.t > 4.5 + text.split(' ').length * 0.4) m = null; }
    if (m) { put($('read'), 'text', text); X.hush?.(1.5); } readA = clamp(readA + (m ? (m.t > 0.15 ? dt / 0.4 : 0) : -dt / 0.6)); put($('read'), 'hidden', readA <= 0); put($('read'), 'opacity', readA.toFixed(2));
    return m ? text : '';
  }
  // How a crew is read (crews.js's line, 'Hold still, unseen...') is the cleverest thing she can do, and it was a few small words
  // between her thumbs for two seconds. Till it has once been taken in it stands large, up where the beasts are, and stays though she stirs.
  const STILL = /^Hold still, unseen/, noticed = () => [...(X.crews.beasts?.values() || [])].some((b) => b.loyal && (b.aware > 0.6 || b.mode === 'chase')), TAKEN = 6, GIST = 2.2; let stillT = 0, stillUp = 0, stillOff = 0;
  /** She's holding still and she's watching: it has said what it had to. */
  const watching = () => (X.crews.focus?.read || 0) > 0.12;
  /** Is it up? It has the glass to itself. Gone at once if she's seen or it comes to blows, and then it's still to be said; and gone
   *  as soon as she's doing it, if it's been up long enough to read. */
  function stilling(dt, text, off) {
    const n = $('still'); if (body.flag('read/still')) { if (!n.hidden) n.hidden = true; return false; }
    if (off || (stillUp > 0 && noticed())) stillUp = stillT = 0; else if (text && !STILL.test(text) || (stillUp > 0 && watching())) stillUp = Math.min(stillUp, Math.max(0, GIST - stillT)); // she's at it already: what she reads comes next
    else if (STILL.test(text)) { put(n, 'text', text); if (n.hidden || stillUp <= 0) { n.hidden = false; clearOf(n, ui.faces(false, true, [...(X.crews.beasts?.values() || [])])); } stillUp = Math.max(stillUp, TAKEN - stillT, 1.2); }
    if (stillUp > 0) { stillUp -= dt; stillT += dt; X.hush?.(4); if (stillT > TAKEN + 3 || (stillUp <= 0 && stillT >= GIST - 0.1)) { stillUp = 0; body.flag('read/still', 1); } }
    stillOff = stillUp > 0 ? 0 : stillOff + dt; if (stillOff > 0.6 && !n.hidden) { n.hidden = true; put(n, 'text', ''); }
    put(n, 'opacity', stillUp > 0 ? '1' : '0'); return stillUp > 0;
  }
  function stepLook(dt, held, next) {
    const l = look; if (!l) return;
    if (dt > 0) {
      l.t += dt; const far = Math.hypot(X.P.pos.x - l.x, X.P.pos.z - l.z), on = !!next?.go && next.text !== l.by; // a step away, and there's another thing to do
      if (held || breathing() || far > 7 || (l.t > 1.6 && (far > 3 || (on && far > 1.2))) || l.t > l.hold) l.gone();
      l.a = clamp(l.a + (l.out ? -dt / (held || noticeT > 0.4 ? 0.15 : next ? 0.3 : 0.9) : dt / 0.5)); if (!l.out) X.hush?.(3);
    }
    put($('look'), 'opacity', (l.a * l.a * (3 - 2 * l.a)).toFixed(2)); if (l.out && l.a <= 0) { look = null; put($('look'), 'text', ''); }
  }
  /** By a jackdaw: the name of the place it would take her to, in the air over the place itself, as she comes round to it (main.js has X.daw). */
  const sign = el('div'); sign.id = 'sign'; sign.setAttribute('role', 'status'); sign.hidden = true; $('glass').append(sign);
  function signs(held) {
    const d = X.daw, on = !!d && d.k > 0.05 && !held && !!d.over && (v.copy(d.over).project(X.camera).z < 1); put(sign, 'hidden', !on); if (!on) { put(sign, 'text', ''); return; }
    const x = (v.x * 0.5 + 0.5) * innerWidth, y = (0.5 - v.y * 0.5) * innerHeight; put(sign, 'text', d.name); put(sign, 'opacity', clamp(d.k).toFixed(2));
    const half = sign.offsetWidth / 2 + 12; put(sign, 'transform', `translate3d(${clamp(x, half, innerWidth - half).toFixed(1)}px,${clamp(y, 34, innerHeight * 0.7).toFixed(1)}px,0) translate(-50%,-50%)`);
  }
  /** h: what main.js gathered { prompt, read, place, chron, fade }. */
  function update(dt, h) {
    lift();
    const hit = input.hit; time += dt; age += dt;
    for (const m of [talk, menu, book, map]) if (m) { m.born ??= performance.now(); m.age = Math.max(m.age + dt, (performance.now() - m.born) / 1000); } // by the clock, so a slow phone isn't slower to answer
    const was = !!back?.held; stepBack(dt, hit);
    if (was || back?.held) { /* and what sent it away doesn't do anything else */ }
    else if (menu) stepMenu(hit);
    else if (talk) { if (talk.age > 0.25 && (hit.back || hit.menu)) quit(); else if (talk.age > 0.08 && (hit.act || hit.ok || hit.strike || hit.roll)) page(); }
    else if (map) { if ((hit.map || hit.back || hit.menu) && map.age > 0.25) shutMap(null); else { const p = map.step(dt, input); if (p) shutMap(p); } }
    else if (book) stepBook(hit);
    else if (body.s.life > 0 && h.fade < 0.2) { if (hit.menu) ui.satchel(); else if (hit.map) { did('map'); ui.map(); } }
    if (book) did('menu');

    if (asked.size && !X.sys.hearths?.sitting) asked.clear();
    if (G.version !== version) {
      prove(version < 0); version = G.version; holdsBlade = G.holds('tool/blade'); holdsLid = G.holds('tool/lid'); holdsSling = G.holds('tool/sling');
      const b = bellNow(), sig = b.st.join() + b.whole; if (sig !== bellSig) { if (bellSig) bellT = 5; bellSig = sig; $('bell').innerHTML = bell(b.st, b.whole, 'chalk'); }
    }
    const held = ui.modal, fighting = breathing(), idleNow = !held && !fighting && h.fade < 0.2;
    if (!held) wander(dt);
    const sits = !!X.paused || !!X.sys.hearths?.sitting; // by a fire, where there's nothing to press and nothing to learn
    hers(dt); marks(held ? 0 : dt); stepLook(dt, held, h.prompt); const looking = !!look && (!look.out || look.a > 0.3) || !!X.sys.finds?.regarding || !!X.sys.finds?.lifting; if (X.sys.finds?.lifting) X.hush?.(2);

    if (noticeT > 0.4) X.hush?.(2); // nobeast starts to speak over a gift's name
    if (noticeT > 0.4) look?.gone(); const large = noticeT > 0.4 && !held && !look; // a small thing waits for a large one, or for what she's reading
    const his = /^captain\//.test(X.sys.murmur?.now?.who || ''); // and for a captain, till he's done speaking
    if (!looking && !large && !his) { toastAge += dt; toastT = Math.max(0, toastT - dt); } if (toastQ.length && (toastT === 0 || toastAge > 1.4)) { [toastText, toastT] = toastQ.shift(); toastAge = 0; }
    if (!held && !(look && noticeT > 0.4)) noticeT = Math.max(0, noticeT - dt); if (noticeQ.length && !held && (noticeT === 0 || notice.t - noticeT > 1.8)) showNotice(noticeQ.shift());
    if (notice?.up && noticeT > 0.4 && !X.sys.finds?.lifting) noticeT = 0.4; // the name of what she held up goes with it
    if (large && !notice.placed) { notice.placed = true; clearOf(); } put($('notice'), 'opacity', large ? '1' : '0'); if (large) noticeOff = 0; else if (noticeT <= 0 && (noticeOff += dt) > 0.6 && $('notice').textContent) for (const c of $('notice').children) c.textContent = '';

    // what she could do here. While she's reading a thing, or something large is up, it can wait; in a fight only what she can
    // press is worth the room
    let p = held || looking || look || (large && !fighting) ? null : h.prompt; if (p && !p.go && (fighting || !p.text)) p = null;
    if (!held) { if (again) again.t = Math.max(0, again.t - dt); if (p && same() && p.text === again.text) p = null; offering = h.prompt?.text || ''; if (offering) { offered = offering; offerT = 0; } else if ((offerT += dt) > 1.5) offered = ''; }
    const P = $('prompt'), key = p ? `${p.go ? mode() : ''}|${p.text}|${p.news ? 'news' : ''}` : '';
    if (put(P, '#key', key)) { P.hidden = !p; P.classList.toggle('why', !p?.go); P.classList.toggle('first', !learnt('act')); P.classList.toggle('news', !!p?.go && !!p.news); if (p) P.replaceChildren(...(p.go && mode() !== 'touch' ? [caps('act')] : []), el('span', '', p.text)); }
    if (p?.go && hit.act) did('act');
    put($('toast'), 'text', toastText); put($('toast'), 'hidden', !(toastT > 0) || held || !!look || large || his);
    const line = (h.read || '').trim(), first = stilling(held ? 0 : dt, line, held || fighting || looking || large || !!X.sys.murmur?.now?.big);
    const read = reading(dt, held || fighting || looking || large || first || toastT > 0 ? '' : line, sits);
    const busy = looking || large || first || !!read || toastT > 0, told = busy || !!X.sys.murmur?.now;
    naming(dt, h, idleNow && !told && !ui._boss && !sits && !taught && !X.crews?.giving, held || sits || !!X.hushed);
    // the chronicle: what the world has just done, out of her sight (main.js chooses). One thing, and nothing beside it
    const news = held || fighting || told || placeA > 0 ? [] : h.chron.slice(-1), box = $('chron');
    if (put(box, '#key', news.map((c) => c.text).join('\n'))) box.replaceChildren(...news.map((c) => el('div', '', c.text)));
    news.forEach((c, i) => put(box.children[i], 'opacity', c.opacity.toFixed(2)));
    const calm = idleNow && !told && !news.length && placeA === 0 && !titled && !sits && body.s.life > 0;
    if (teach(held || X.hushed ? 0 : dt, calm && !p, calm, placeT < NAME.wait, fighting && !held && !busy && !p && body.s.life > 0 && mode() !== 'touch') && p) P.hidden = true; else if (p) P.hidden = false;
    footing(`${key}|${taught}`); signs(held); if (menu && !menu.fire && menu.age < 0.5) aside(menu);
    thumbs(p, sits); X.sys.murmur?.lay?.(dt); // and last, somebeast's words, in what room is left
    black = Math.max(0, black - dt * 1.1); put($('fade'), 'opacity', Math.max(h.fade, black).toFixed(2));
  }
  return ui;

  // ---------------------------------------------------------------- (hoisted) the pieces of the map that need the state above
  function makeMap(X, o) { return inkMap(X, { ...o, cells, pins, been: (id) => !!(body.flag('been') || {})[id], met: (id) => !!body.flag(`met/${id}`), w, still: o.still, shut: () => shutMap(null), pick: (p) => shutMap(p), tick }); }
}

// ================================================================= drawn things: ink on linen, or chalk on the glass
const INK = '#241d2b';
const pic = (body, box = '0 0 48 48') => `<svg viewBox="${box}" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const bottle = (full) => `<svg viewBox="0 0 17 21" aria-hidden="true"><path d="M6.500 2h4v4l3.600 5.800a4.900 4.900 0 0 1-4.200 7.400H7a4.900 4.900 0 0 1-4.200-7.400L6.500 6z" fill="${full ? '#f2b632' : 'rgba(20,16,12,.55)'}" stroke="#17120d" stroke-width="1.800"/>${full ? '<path d="M4.600 13.500h7.800" stroke="#fff3c4" stroke-width="1.500"/>' : '<path d="M6.500 2h4v4l3.600 5.800a4.900 4.900 0 0 1-4.200 7.400H7a4.900 4.900 0 0 1-4.200-7.400L6.500 6z" fill="none" stroke="#cfc6ae" stroke-width=".700"/>'}</svg>`;
const ART = {
  acorn: '<svg viewBox="0 0 20 22" aria-hidden="true"><path d="M10 7c4.600 0 7.400 2.800 6.200 7.300C15.200 18 12.600 21 10 21s-5.200-3-6.200-6.700C2.600 9.800 5.400 7 10 7z" fill="#c67a30" stroke="#17120d" stroke-width="1.400"/><path d="M2.600 8.400C3 4.600 6.200 2.600 10 2.600s7 2 7.400 5.800c-2.300-.9-4.800-1.300-7.400-1.300s-5.100.4-7.400 1.300z" fill="#7a5226" stroke="#17120d" stroke-width="1.400"/><path d="M10 2.600V.900" stroke="#17120d" stroke-width="1.700" stroke-linecap="round"/></svg>',
  blade: pic('<path d="M41 5 20 30l-4-3.500L37 4z" fill="#dfe3e6"/><path d="M38 7 18.500 28.500" stroke-width="1.300"/><path d="m12 24 11 9.500" stroke-width="4"/><path d="M16.500 29.500 8 39.500" stroke="#7c4f26" stroke-width="5.500"/><circle cx="6.500" cy="41.500" r="2.600" fill="#f2b632"/>'),
  lid: pic('<ellipse cx="24" cy="27" rx="19" ry="14" fill="#b9bfc4"/><ellipse cx="24" cy="25" rx="13" ry="8.500" fill="#d7dbdd" stroke-width="1.500"/><path d="M20 21c0-6 8-6 8 0" fill="#7c4f26"/><path d="M13 34c3 2 7 3 11 3" stroke-width="1.300"/>'),
  sling: pic('<path d="M7 6c2 14 7 21 14 25M41 7c-3 13-8 20-14 24" stroke="#7c4f26" stroke-width="3"/><path d="M17 30c4-3 10-3 14 0-2 6-12 6-14 0z" fill="#a9682c"/><path d="M24 24c3 0 4.500 2 4 5h-8c-.500-3 1-5 4-5z" fill="#c67a30"/><circle cx="7" cy="6" r="2.200" fill="#a9682c"/>'),
  lantern: pic('<path d="M18 9c0-7 12-7 12 0" /><path d="M14 13h20l3 27H11z" fill="#c9d96b"/><path d="M12 13h24M10 40h28" stroke="#7c4f26" stroke-width="4"/><path d="M19 14l-2 25M29 14l2 25" stroke="#7c4f26"/><ellipse cx="24" cy="28" rx="4" ry="6" fill="#fffbd0"/>'),
  billhook: pic('<path d="M22 26 34 9c2-4 7-4 8 0 1 5-3 6-5 4L27 30z" fill="#dfe3e6"/><path d="M24.500 28 9 42" stroke="#7c4f26" stroke-width="6"/><path d="m19 28 7 6" stroke-width="3.500"/>'),
  pole: pic('<path d="M42 4 6 44" stroke-width="6.500"/><path d="M42 4 6 44" stroke="#b98a4a" stroke-width="3"/><path d="m32 13 3 3M21 25l3 3M12 35l3 3" stroke-width="1.600"/><path d="M33 15c4 1 6 4 6 7-3 0-6-3-6-7z" fill="#8fc043" stroke-width="1.600"/>'),
  mattock: pic('<path d="M25 15 13 43" stroke="#7c4f26" stroke-width="5"/><path d="M6 10c9-5 22-3 36 8-3 1-5 3-7 5-8-8-17-9-27-7z" fill="#9aa2a8"/>'),
  coracle: pic('<path d="M4 21c4 23 36 23 40 0z" fill="#8a5a2b"/><ellipse cx="24" cy="21" rx="20" ry="6" fill="#d8b77a"/><path d="M12 27c1 5 4 8 7 10M24 28v11M36 27c-1 5-4 8-7 10" stroke-width="1.500"/><path d="M30 4 21 24" stroke="#7c4f26" stroke-width="3"/><path d="M32 2c3 0 5 3 3 7l-6-2z" fill="#7c4f26"/>'),
  rope: pic('<ellipse cx="23" cy="25" rx="17" ry="13" stroke-width="7.500"/><ellipse cx="23" cy="25" rx="17" ry="13" stroke="#9fb04a" stroke-width="4"/><ellipse cx="23" cy="25" rx="9" ry="6" stroke-width="7"/><ellipse cx="23" cy="25" rx="9" ry="6" stroke="#9fb04a" stroke-width="3.600"/><path d="M37 32c4 3 6 7 5 12" stroke-width="7"/><path d="M37 32c4 3 6 7 5 12" stroke="#9fb04a" stroke-width="3.600"/>'),
  call: pic('<path d="M8 43C12 24 22 9 42 5 41 24 29 36 13 38z" fill="#3b3b46"/><path d="M6 45C14 30 24 19 38 9" stroke="#cfd3d6" stroke-width="1.800"/><path d="m22 21-3 11M28 15l-1 13M17 28l-2 9" stroke="#cfd3d6" stroke-width="1.300"/>'),
  book: pic('<path d="M24 12C18 7 10 7 4 9v29c6-2 14-2 20 3 6-5 14-5 20-3V9c-6-2-14-2-20 3z" fill="#f8f0dc"/><path d="M24 12v29" /><path d="M9 16c4-1 8 0 11 2M9 22c4-1 8 0 11 2M9 28c4-1 8 0 11 2M39 16c-4-1-8 0-11 2M39 22c-4-1-8 0-11 2" stroke-width="1.300"/>'),
  flask: pic('<path d="M19 5h10v10l9 14c4 8-1 14-8 14H18c-7 0-12-6-8-14l9-14z" fill="#f8f0dc"/><path d="M13 27h22l3 5c1 6-3 9-8 9H18c-5 0-9-3-8-9z" fill="#f2b632" stroke-width="1.300"/><path d="M18 5h12" stroke="#7c4f26" stroke-width="4.500"/>'),
  pasty: pic('<path d="M4 33C6 16 42 16 44 33c-8 5-32 5-40 0z" fill="#dba24c"/><path d="M6 30c2-3 4-3 5 0 1-4 4-4 5 0 1-4 5-4 6 0 1-4 5-4 6 0 1-4 5-4 6 0 1-3 4-3 6 0" stroke-width="1.600"/><path d="M19 14c-2-3 2-4 0-8M28 14c-2-3 2-4 0-8" stroke="#7b6a58" stroke-width="1.500"/>'),
  broth: pic('<path d="M5 23h38c0 12-8 19-19 19S5 35 5 23z" fill="#8a5a2b"/><ellipse cx="24" cy="23" rx="19" ry="5" fill="#8fc043"/><path d="M18 14c-2-3 2-5 0-9M29 14c-2-3 2-5 0-9" stroke="#7b6a58" stroke-width="1.500"/>'),
  crumble: pic('<path d="M5 25h38l-5 15H10z" fill="#c9c2b0"/><path d="M5 25c2-7 8-5 10-8 4-4 9 0 12-2 5-2 8 3 11 4 3 2 5 3 5 6z" fill="#d9a95a"/><circle cx="17" cy="21" r="1.800" fill="#5a2a5a"/><circle cx="28" cy="20" r="1.800" fill="#5a2a5a"/>'),
  recipe: pic('<path d="M10 6h24l5 5v31H10z" fill="#f8f0dc"/><path d="M34 6v6h5M16 18h16M16 24h16M16 30h10" stroke-width="1.600"/>'),
  bag: pic('<path d="M15 15C4 25 5 43 24 43s20-18 9-28z" fill="#b99b66"/><path d="M13 15h22M17 15c-3-4 0-9 7-9s10 5 7 9" stroke="#7c4f26" stroke-width="3"/>'),
  comb: pic('<path d="M9 12 24 5l15 7v22l-15 9-15-9z" fill="#f2b632"/><path d="m24 14 6 3.500v7L24 28l-6-3.500v-7zM18 24.500 11 28M30 24.500l7 3.500M24 28v8M18 17.500 11 14M30 17.500l7-3.500M24 14V7" stroke-width="1.500"/>'),
  bowl: pic('<path d="M7 20h32c0 10-6 16-16 16S7 30 7 20z" fill="#a9682c"/><ellipse cx="23" cy="20" rx="16" ry="4.500" fill="#f0dfa6"/><path d="M18 13c-2-3 2-4 0-8M28 13c-2-3 2-4 0-8" stroke="#7b6a58" stroke-width="1.500"/>', '0 0 46 40'),
  map: '<svg viewBox="0 0 30 30" fill="none" stroke="#f5f1e4" stroke-width="2.200" stroke-linejoin="round" aria-hidden="true"><path d="M3 7l8-3 8 3 8-3v19l-8 3-8-3-8 3zM11 4v19M19 7v19"/></svg>',
  satchel: '<svg viewBox="0 0 30 30" fill="none" stroke="#f5f1e4" stroke-width="2.200" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M5 11h20v14H5zM5 11c0 7 20 7 20 0M10 11c0-9 10-9 10 0M15 16v4"/></svg>',
};
// The blade tied down, a rag round the hilt and the ends of it hanging; and the same laid level, to go under the name on the title
const RAG = '#c23a22', BOUND = pic('<path d="M41 5 20 30l-4-3.500L37 4z" fill="#dfe3e6"/><path d="M38 7 18.500 28.500" stroke-width="1.300"/><path d="m12 24 11 9.500" stroke-width="4"/><path d="M16.500 29.500 8 39.500" stroke="#7c4f26" stroke-width="5.500"/><circle cx="6.500" cy="41.500" r="2.600" fill="#f2b632"/><path d="M12 36c4 0 7 2 7.500 6.500l3.500-1.500c1 1.500 1.500 2.500 1.500 4C27 38.500 22 33 14 32z" fill="' + RAG + '" stroke-width="1.700"/><path d="M8.500 31.500l7.500 6.200" stroke-width="9"/><path d="M8.500 31.500l7.500 6.200" stroke="' + RAG + '" stroke-width="5.400"/><path d="M7.500 35l5 4.200M11 30.500l5.500 4.500" stroke="#8f2415" stroke-width="1"/>');
const LEVEL = pic('<path d="M39 13.300h74l9.500 3.700-9.500 3.700H39z" fill="#dfe3e6"/><path d="M43 17h68" stroke-width="1"/><path d="M37 7.500v19" stroke-width="6"/><path d="M37 8.500v17" stroke="#b98a3a" stroke-width="2.800"/><path d="M12 17h22" stroke-width="9.500"/><path d="M12 17h22" stroke="#7c4f26" stroke-width="6"/><circle cx="8" cy="17" r="3.700" fill="#f2b632"/><path d="M22 18c-1 7-7 9-6.500 18l4.500-3 3 4.500c2.500-6 4-11 4-19z" fill="' + RAG + '" stroke-width="1.800"/><path d="M25 18c1 5 6 7 6.500 12.500l3.500-1.500 2 2.500C37 24 32 21 29 17z" fill="' + RAG + '" stroke-width="1.800"/><path d="M20.500 13v8M25.500 13v8" stroke-width="8.400"/><path d="M20.500 13v8M25.500 13v8" stroke="' + RAG + '" stroke-width="4.800"/><path d="M23 13.500v7" stroke="#8f2415" stroke-width="1.200"/>', '0 0 126 40');
const art = (id) => ART[{ stew1: 'broth', cordial: 'flask' }[id.split('/')[1]] || id.split('/')[1]] || (id.startsWith('book/') ? ART.book : ART.bag);

// Mercy, in the eight parts she broke into: canons, crown, shoulder, waist, the band of letters, sound-bow, lip, clapper.
// Each is lost (a dotted line), found (bright, in her satchel) or given (bronze, with Old Delve). kind: 'ink' or 'chalk'.
const PROFILE = [[0, 1.7], [0.3, 1.68], [0.52, 1.5], [0.58, 1.1], [0.66, 0.6], [0.86, 0.18], [1, 0]].map(([r, h]) => [r * 48, 26 + (1.7 - h) * 56]);
const half = (y) => { for (let i = 1; i < PROFILE.length; i++) { const [a, p] = PROFILE[i - 1], [b, q] = PROFILE[i]; if (y <= q) return a + ((b - a) * Math.max(0, y - p)) / (q - p); } return 48; };
function bell(st, whole, kind) {
  const n = (x) => x.toFixed(1), chalk = kind === 'chalk';
  const cut = (y, smooth) => Array.from({ length: 9 }, (_, i) => { const t = i / 4 - 1; return [60 + t * half(y), y + (5 * (1 - t * t) * (y - 22)) / 100 + (smooth || i % 8 === 0 ? 0 : (((i * 7 + Math.round(y) * 3) % 5) - 2) * 1.2)]; });
  const side = (a, b, s) => { const out = []; for (let y = a + 1; y < b; y += 2) out.push([60 + s * half(y), y]); return out; };
  const piece = (a, b) => { const pts = [...cut(a, whole || a === 26), ...side(a, b, 1), ...cut(b, whole || b > 120).reverse(), ...side(a, b, -1).reverse()]; return `M${pts.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}Z`; };
  const fill = { given: whole ? '#e0a93a' : '#b96f2c', found: '#ffd257' }, line = chalk ? '#17120d' : INK, faint = chalk ? 'rgba(245,241,228,.85)' : '#7b6a58';
  const path = (pts) => `M${pts.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}`, gone = (i, a, b, below) => `${chalk ? `<path d="${piece(a, b)}" fill="rgba(20,16,12,.42)" stroke="none"/>` : ''}<path d="${path(side(a, b, 1))}${path(side(a, b, -1))}${below === undefined || st[below] === 'lost' ? path(cut(b, b > 120)) : ''}" fill="none" stroke="${faint}" stroke-width="1.300" stroke-dasharray="2.500 3"/>`;
  const draw = (i, a, b, below, extra = '') => (st[i] === 'lost' ? gone(i, a, b, below) : `<path d="${piece(a, b)}" fill="${fill[st[i]]}" stroke="${line}" stroke-width="${whole ? 1.2 : 2.2}"/>${extra}`);
  const loops = 'M50 27C38 8 56 4 60 14 64 4 82 8 70 27', shine = (a, b) => `<path d="M${n(60 - half((a + b) / 2) * 0.62)} ${a + 4}L${n(60 - half(b - 2) * 0.62)} ${b - 2}" stroke="rgba(255,250,225,.6)" stroke-width="4" fill="none"/>`;
  const clap = 'M57 116h6v9a7.500 7.500 0 1 1-6 0z';
  return `<svg viewBox="8 2 104 142" stroke-linejoin="round" stroke-linecap="round" role="img" aria-label="Mercy">${st[6] === 'lost' ? `<path d="${clap}" fill="none" stroke="${faint}" stroke-width="1.300" stroke-dasharray="2.500 3"/>` : `<path d="${clap}" fill="${fill[st[6]]}" stroke="${line}" stroke-width="${whole ? 1.2 : 2.2}"/>`}
    ${st[1] === 'lost' ? `<path d="${loops}" fill="none" stroke="${faint}" stroke-width="1.300" stroke-dasharray="2.500 3"/>` : `<path d="${loops}" fill="none" stroke="${line}" stroke-width="9"/><path d="${loops}" fill="none" stroke="${fill[st[1]]}" stroke-width="5"/>`}
    ${draw(0, 26, 41, 2)}${draw(2, 41, 58, 3, shine(41, 58))}${draw(3, 58, 82, 7, shine(58, 82))}${draw(7, 82, 94, 4, `<path d="M${n(60 - half(88) + 5)} 90.500Q60 96 ${n(60 + half(88) - 5)} 90.500" fill="none" stroke="${line}" stroke-width="4.500" stroke-dasharray="1.800 2.300" stroke-linecap="butt"/>`)}${draw(4, 94, 111, 5, shine(94, 111))}${draw(5, 111, 121)}</svg>`;
}

// ================================================================= the map: the land itself, inked on linen
// Read from the land's own heights and water (X.lib) and the lattice's places, so it agrees with what's under her feet.
// Only what she has walked, or seen from the sky, is drawn; the rest is bare linen.
const LAND = { L: '#d9c48c', F: '#c3c765', l: '#dcc25a', M: '#c9b979', p: '#9fc0c4', m: '#7f9c55', c: '#93ab52', e: '#7d9a48', R: '#cfc6a4', H: '#bdbd72', T: '#c9b979', f: '#c0c06e', a: '#c5ad7a', h: '#b89a6a', r: '#bcb487', b: '#b3bf7c', g: '#a9c274', k: '#9fb377', n: '#8fae6c', i: '#a8c07c', B: '#8f8478' };
const PLACE_SIZE = { 'place/library': 21, 'place/mistwood': 21, 'place/lammas': 21, 'place/fields': 20, 'place/hedge': 19, 'place/carr': 20, 'place/hill': 20, 'place/barrows': 18, 'place/rookery': 18, 'place/ridge': 18, 'place/burning': 18 };
/** On the Granary's steps. The ledger has them for the barn's, because its way in is from there; but she's stood at the Granary's own doors. */
const steps = ({ G, P, lib }) => { const a = lib.landmarks?.barn, b = lib.landmarks?.granary, d = (q) => Math.hypot(P.pos.x - q.x, P.pos.z - q.z); return !!a && !!b && G.at() === 'place/barn' && d(b) < d(a); };
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function inkMap(X, o) {
  const { G, lib, world, P } = X, node = el('div', 'linen'), canvas = el('canvas'), tip = el('div'), head = el('div', 'head');
  node.id = 'map'; canvas.id = 'mapc'; tip.id = 'maptip'; node.setAttribute('role', 'dialog'); node.setAttribute('aria-label', o.w('mapTitle'));
  const x = el('button', 'shut', o.w('mapShut')); x.tabIndex = -1; x.addEventListener('click', (e) => { e.stopPropagation(); o.shut(); });
  head.append(el('h2', '', o.title || o.w('mapTitle')), x); node.append(canvas, head, tip);
  const W = 16 * CW, H = 8 * CD, X0 = cellX(0), Z0 = cellZ(0), known = o.cells(), glyph = (c, r) => world.rows[r]?.[c], at = (c, r) => (c < 0 || r < 0 || c > 15 || r > 7 ? '0' : known[r * 16 + c]);
  const c2d = canvas.getContext('2d'), choices = (o.choose || []).filter((p) => lib.anchors[p]);
  let s = 3, least = 3, inkS = 3, dpr = 1, ox = 0, oy = 0, land = null, dirty = true, gone = false;
  /** The captains she's met or been told of, each on his own ground, though he's gone from it to the Library's table. (lib.spots has their seats there, which is where every stone used to be drawn, one on another behind the hearth.) Once Mercy has rung, the ones who are down are nobeast's captains. */
  const stones = () => [...(X.sys.captains?.all?.values() || [])].filter((c) => o.met(`captain/${c.id}`) || G.one(`captain/${c.id}`, 'beaten') === YES).map((c) => ({ id: `captain/${c.id}`, x: c.arena.foe.x + (c.id === 'chatterjack' ? 9 : 0), z: c.arena.foe.z, down: G.one(`captain/${c.id}`, 'beaten') === YES })).filter((c) => !c.down || G.one('mercy/bell', 'state') !== 'rung'); // Chatterjack and Tally have one ground between them
  /** Red stones, in the key: by name, till she's heard whose captains they are. Nobeast has said a word to her of a fox, the first time she opens this. */
  const red = () => { const up = stones().filter((q) => !q.down); if (!up.length) return ''; if (G.one('know/page/fact/grubbing', 'holder')) return o.w('mapStones'); const n = up.map((q) => X.named(q.id)); return o.w(n[1] ? 'mapStoneMany' : 'mapStone', { who: n[1] ? `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}` : n[0] }); };
  /** Where she's been told to go: the last thing and the one before it, if there's still something there, the newest first. Till she has
   *  her blade there's only Wend, whoever else has had a word with her since (a page went to the mill with nothing in her paws, 12-26). */
  const sents = () => {
    const S = X.sys.people; if (choices.length || !S) return []; const out = []; for (const l of S.leads?.() || [S.lead?.()]) { const q = l && sent(l); if (q && !out.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 9)) out.push(q); if (out.length > 1 || (out.length && G.holds('tool/blade', 'npc/wend'))) break; } return out;
  };
  const senders = (to) => { const who = [...new Set(to.map((q) => q.who))]; return to.length ? o.w(to.length > 1 ? 'mapSents' : 'mapSent', { who: who.join(' and ') }) : ''; };
  /** Where one of them is: { x, z, who, text }, or null. Somebeast told her, so it's on her map whether or not she's walked there. */
  const sent = (l) => {
    const S = X.sys.people, F = X.sys.finds, id = l?.about; if (!id) return null;
    const its = { 'mercy/bell': 'mercy/frame', 'tool/rope': 'folk/hedge', 'tool/coracle': 'folk/carr' }[id] || id, L = { 'book/ledger': F?.shelf, 'sign/springhead': lib.landmarks?.pollard, 'path/mistwood': lib.lectern, 'tool/call': lib.tower, 'detail/chalkfigure': lib.landmarks?.figure }[id];
    const p = stones().find((q) => q.id === id) || L || (l.to === 'left' && F?.left?.find((t) => t.id === id)?.pos) || S.where?.(its) || lib.spots?.[its]?.pos || (id.startsWith('place/') && hearthOf(id)) || null; return p && { x: p.x, z: p.z, who: l.name || cap(X.named(l.who)), text: l.text };
  };
  /** The Library's own, that she's spoken to, each where they stand: she lives there, and went round it eight times looking for Delve (12-26). */
  const kin = () => (choices.length ? [] : (X.sys.people?.cast || []).filter((b) => b.id.startsWith('npc/') && b.at && !b.lent && G.at(b.id) === 'place/library' && X.body.flag(`said/${b.talk}/first`)).map((b) => ({ x: b.at.pos.x, z: b.at.pos.z, name: b.label || cap(X.named(b.id)) })));
  /** How burnt a place still is: 1 the week it happens, and green again in a month (weather.js has the ground itself by the same count). */
  const char = (id) => { if (G.one(id, 'burnt') !== YES) return 0; if (id === 'place/burning' || id === 'place/ashbridge') return 1; const at = X.body.flag(`sky/burnt/${id.slice(6)}`), w = at ? (X.body.s.weeks || 0) + 1 - at : 0; return clamp((5 - w) / 4); };
  const hearthOf = (p) => X.sys.hearths?.list?.find((h) => h.place === p)?.pos || lib.spots?.[`hearth/${p.split('/')[1]}`]?.pos || (p === 'place/library' ? lib.hearth : lib.anchors[p]);
  /** Where a hearth's flame is drawn. The Springhead's is under the Granary, down the well: it's drawn there, and not on the hill over its head. */
  const well = (p) => p === 'place/springhead' && lib.landmarks?.granary, flameAt = (p) => { const a = hearthOf(p), b = well(p); return b ? { x: b.x, z: b.z + 14 } : a; };
  /** Which of them she'd wake at (hearths.js): that one's burning up. Nothing's said of it while there's only the one it could be. */
  const wakes = () => { const at = X.sys.hearths?.wakeAt?.() || ''; return at && places.some((p) => p.id !== at && (p.id === 'place/library' || G.one(p.id, 'kindled') === YES)) ? at : ''; };
  const places = Object.values(world.places), surface = (p) => p.level === 'level/surface' && p.glyphs;
  const cellsOf = (p) => { const out = []; for (let r = 0; r < 8; r++) for (let c = 0; c < 16; c++) if (p.glyphs.includes(glyph(c, r)) && at(c, r) !== '0') out.push([c, r]); return out; };
  const shows = (p) => (surface(p) ? cellsOf(p).length > 0 : o.been(p.id));
  const map = { node, age: 0, sel: Math.max(0, choices.indexOf('place/library')), done: o.done, places: () => places.filter(shows).map((p) => p.id), step, open, gone: () => { gone = true; removeEventListener('resize', fit); } };

  // how well she knows a point: 1 well inside a cell she's walked or seen, 0 past its ragged edge
  function mask(x, z) {
    const cc = (x - X0) / CW, rr = (z - Z0) / CD, c0 = Math.floor(cc), r0 = Math.floor(rr); let best = 0;
    for (let r = r0 - 1; r <= r0 + 1; r++) for (let c = c0 - 1; c <= c0 + 1; c++) if (at(c, r) !== '0') {
      const dx = Math.max(0, c - cc, cc - c - 1) * CW, dz = Math.max(0, r - rr, rr - r - 1) * CD; best = Math.max(best, 1 - Math.hypot(dx, dz) / 9);
    }
    const edge = Math.min(x - X0, X0 + W - x, z - Z0, Z0 + H - z); // the world's own edge, left ragged too
    return clamp(Math.min(best, edge / 4 + 0.35) * 1.5 - 0.42 + (noise(x * 0.22, z * 0.22) - 0.5) * 0.7);
  }
  function paintLand() {
    const cv = document.createElement('canvas'); inkS = Math.min(s, 4.8); cv.width = Math.round(W * inkS * dpr); cv.height = Math.round(H * inkS * dpr);
    const g = cv.getContext('2d'), k = inkS * dpr, Xp = (x) => (x - X0) * k, Zp = (z) => (z - Z0) * k;
    // the washes: colour laid thin over the linen, a sample every pace, then drawn up soft
    const small = document.createElement('canvas'); small.width = W; small.height = H; const sg = small.getContext('2d'), im = sg.createImageData(W, H), heights = new Float32Array(W * H), know = new Float32Array(W * H), burnt = {};
    for (const p of places) { const k = char(p.id); if (k > 0) for (const ch of p.glyphs || '') burnt[ch] = k; }
    const tint = Object.fromEntries(Object.entries(LAND).map(([ch, h]) => [ch, rgb(h)])), wet = rgb('#7fb3c4'), soot = rgb('#6d6058');
    for (const ch in burnt) tint[ch] = (tint[ch] || tint.F).map((c, i) => c + (soot[i] - c) * burnt[ch]);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = X0 + i + 0.5, z = Z0 + j + 0.5; know[j * W + i] = mask(x, z); heights[j * W + i] = know[j * W + i] > 0 ? lib.height(x, z) : 0; }
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const n = j * W + i, m = know[n]; if (m <= 0) continue;
      const x = X0 + i + 0.5, z = Z0 + j + 0.5, wob = (noise(x * 0.13, z * 0.13) - 0.5) * 9, wob2 = (noise(z * 0.13 + 40, x * 0.13) - 0.5) * 9;
      const ch = glyph(clamp(Math.floor((x + wob - X0) / CW), 0, 15), clamp(Math.floor((z + wob2 - Z0) / CD), 0, 7)), wy = lib.waterAt(x, z), water = wy !== null && heights[n] < wy - 0.12;
      const c = water ? wet : tint[ch] || tint.F, lit = clamp((heights[n] - heights[n + (i < W - 1 ? 1 : 0)] + heights[n] - heights[n + (j < H - 1 ? W : 0)]) * 0.16, -0.2, 0.2);
      const f = 1 + lit * (water ? 0 : 1) - (noise(x * 0.5, z * 0.5) - 0.5) * 0.1;
      im.data[n * 4] = c[0] * f; im.data[n * 4 + 1] = c[1] * f; im.data[n * 4 + 2] = c[2] * f; im.data[n * 4 + 3] = 255 * Math.min(1, m * 1.5) * 0.86;
    }
    sg.putImageData(im, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(small, 0, 0, cv.width, cv.height);
    g.lineCap = g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = INK;
    const kn = (x, z) => { const i = Math.floor(x - X0), j = Math.floor(z - Z0); return i < 0 || j < 0 || i >= W || j >= H ? 0 : know[j * W + i]; }, ht = (x, z) => heights[clamp(Math.floor(z - Z0), 0, H - 1) * W + clamp(Math.floor(x - X0), 0, W - 1)];
    // the water's edge, traced through the samples and drawn with a pen
    const shore = (i, j) => { const x = X0 + i + 0.5, z = Z0 + j + 0.5, wy = lib.waterAt(x, z); return wy === null ? -1 : wy - 0.12 - heights[j * W + i]; };
    g.beginPath(); g.lineWidth = 1.5 * dpr;
    for (let j = 0; j < H - 2; j += 2) for (let i = 0; i < W - 2; i += 2) {
      if (know[j * W + i] < 0.4) continue;
      const a = shore(i, j), b = shore(i + 2, j), c = shore(i + 2, j + 2), d = shore(i, j + 2), pts = [], e = (p, q, x0, y0, x1, y1) => { if (p > 0 !== q > 0) { const t = p / (p - q); pts.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]); } };
      e(a, b, i, j, i + 2, j); e(b, c, i + 2, j, i + 2, j + 2); e(c, d, i + 2, j + 2, i, j + 2); e(d, a, i, j + 2, i, j);
      if (pts.length >= 2) { g.moveTo((pts[0][0] + 0.5) * k, (pts[0][1] + 0.5) * k); g.lineTo((pts[1][0] + 0.5) * k, (pts[1][1] + 0.5) * k); }
    }
    g.stroke();
    // then what stands on it: slopes hatched the way they fall, trees, reeds, furrows, char
    const R = (a, b) => noise(a * 13.7 + 3, b * 9.1 + 7), line = (...p) => { g.beginPath(); p.forEach(([x, z], i) => (i ? g.lineTo(Xp(x), Zp(z)) : g.moveTo(Xp(x), Zp(z)))); g.stroke(); };
    const tree = (x, z, h, green) => { g.lineWidth = 1.2 * dpr; line([x, z], [x, z - h * 0.5]); g.beginPath(); g.arc(Xp(x), Zp(z - h), h * 0.52 * k, 0, 7); g.fillStyle = green; g.fill(); g.stroke(); g.fillStyle = INK; };
    const step = 4.2;
    for (let z = Z0 + 3; z < Z0 + H - 2; z += step) for (let x = X0 + 3; x < X0 + W - 2; x += step) {
      const u = x + (R(x, z) - 0.5) * 3.4, t = z + (R(z, x) - 0.5) * 3.4, q = R(x + 9, z + 5); if (kn(u, t) < 0.55) continue;
      const wy = lib.waterAt(u, t), y = ht(u, t), ch = glyph(Math.floor((u - X0) / CW), Math.floor((t - Z0) / CD)); g.globalAlpha = 0.8;
      if (wy !== null && y < wy - 0.12) { if (q > 0.5) { g.lineWidth = 1.1 * dpr; g.beginPath(); g.moveTo(Xp(u - 1.6), Zp(t)); g.quadraticCurveTo(Xp(u - 0.8), Zp(t - 0.7), Xp(u), Zp(t)); g.quadraticCurveTo(Xp(u + 0.8), Zp(t + 0.7), Xp(u + 1.6), Zp(t)); g.stroke(); } continue; }
      const gx = (ht(u + 1.5, t) - ht(u - 1.5, t)) / 3, gz = (ht(u, t + 1.5) - ht(u, t - 1.5)) / 3, sl = Math.hypot(gx, gz);
      if (sl > 0.3) { const n = Math.min(3.4, 1.4 + sl * 1.3); g.lineWidth = Math.min(2.4, 0.9 + sl * 0.7) * dpr; for (const d of [-1.1, 0.1, 1.3]) { const a = u - (gz / sl) * d, b = t + (gx / sl) * d; line([a, b], [a - (gx / sl) * n, b - (gz / sl) * n]); } continue; }
      if (burnt[ch] > q) { g.lineWidth = 1.7 * dpr; if (q > 0.35) { line([u, t], [u + 0.3, t - 1.6 - q]); if (q > 0.6) line([u - 0.7, t - 0.2], [u + 0.9, t - 0.1]); } continue; }
      if ('mc'.includes(ch) && q > 0.2) tree(u, t, 2.2 + q * 1.5, ch === 'c' ? '#9fb648' : '#6f8f45');
      else if (ch === 'e') { g.lineWidth = 1.4 * dpr; g.fillStyle = '#5f8238'; g.beginPath(); for (const d of [-1.4, 0.2, 1.7]) { g.moveTo(Xp(u + d + 1.1), Zp(t)); g.arc(Xp(u + d), Zp(t), 1.1 * k, 0, 7); } g.fill(); g.stroke(); g.fillStyle = INK; }
      else if (ch === 'r' && q > 0.5) { g.lineWidth = 1.4 * dpr; line([u, t], [u, t - 2.6], [u - 1.2, t - 4]); line([u, t - 1.8], [u + 1.3, t - 3.6]); }
      else if ('kn'.includes(ch) && q > 0.4) { g.lineWidth = 1.2 * dpr; for (const d of [-0.8, 0, 0.8]) line([u + d, t], [u + d * 1.5, t - 2 - q]); }
      else if (ch === 'l') { g.lineWidth = 1 * dpr; g.globalAlpha = 0.5; line([u - 1.7, t], [u + 1.7, t - 0.25]); }
      else if ('Ffgb'.includes(ch) && q > 0.6) { g.lineWidth = 1.1 * dpr; g.globalAlpha = 0.65; line([u - 0.8, t - 1.1], [u - 0.2, t], [u, t - 1.5]); line([u + 0.2, t], [u + 0.9, t - 1.1]); }
      else if (ch === 'R' && q > 0.72) { g.lineWidth = 1.3 * dpr; line([u - 1, t], [u - 0.4, t - 1.1], [u + 0.7, t - 0.9], [u + 1.1, t]); }
    }
    g.globalAlpha = 1;
    // what's been built, from the land's own landmarks
    const box = (x0, z0, x1, z1, fill, lw = 2) => { g.lineWidth = lw * dpr; g.beginPath(); g.rect(Xp(x0), Zp(z0), (x1 - x0) * k, (z1 - z0) * k); if (fill) { g.fillStyle = fill; g.fill(); g.fillStyle = INK; } g.stroke(); };
    const house = (x, z, w, h, roof) => { if (kn(x, z) < 0.4) return; box(x - w / 2, z - h * 0.55, x + w / 2, z + h * 0.4, '#efe3c6', 1.8); g.beginPath(); g.moveTo(Xp(x - w / 2 - 0.8), Zp(z - h * 0.55)); g.lineTo(Xp(x), Zp(z - h * 1.25)); g.lineTo(Xp(x + w / 2 + 0.8), Zp(z - h * 0.55)); g.closePath(); g.fillStyle = roof; g.fill(); g.stroke(); g.fillStyle = INK; };
    const lm = lib.landmarks || {}, road = (pts, m = 0.4) => { if (!pts.every(([x, z]) => kn(x, z) > m)) return; g.lineWidth = 4 * dpr; g.strokeStyle = 'rgba(240,228,200,.6)'; line(...pts); g.setLineDash([5 * dpr, 4 * dpr]); g.lineWidth = 1.8 * dpr; g.strokeStyle = '#7c4f26'; line(...pts); g.setLineDash([]); g.strokeStyle = INK; };
    if (lm.millLane?.a) road([[lm.millLane.a.x, lm.millLane.a.z], [lm.millLane.b.x, lm.millLane.b.z]]);
    if (lm.causeway) road([[lm.causeway.x0, lm.causeway.z], [cellX(15), lm.causeway.z]]);
    if (G.one('know/page/path/mistwood', 'holder') === PAGE) road([[cellX(3) + 2, cellZ(3.5)], [cellX(2.5), cellZ(3.5) - 3], [cellX(2) + 4, 1.6], [cellX(2) - 7, 1.6]], -1); // out of the book in the stacks: from the brambles in to the coppice, whether or not she's been
    const vault = lib.bank?.vault; if (vault && lib.holloway?.bridge) road([[lib.holloway.bridge.x1 + 1, lib.holloway.bridge.z], [vault.from.x, vault.from.z + 1], [vault.to.x, vault.to.z - 3]]); // the one way up the bank to Tithe Hill
    const Lb = lib.library, br = lib.holloway?.bridge;
    if (Lb && kn((Lb.x0 + Lb.x1) / 2, (Lb.z0 + Lb.z1) / 2) > 0) {
      g.lineWidth = 4.5 * dpr; g.strokeRect(Xp(Lb.x0), Zp(Lb.z0), (Lb.x1 - Lb.x0) * k, (Lb.z1 - Lb.z0) * k); g.strokeStyle = '#d9c48c'; g.lineWidth = 1.6 * dpr; g.strokeRect(Xp(Lb.x0), Zp(Lb.z0), (Lb.x1 - Lb.x0) * k, (Lb.z1 - Lb.z0) * k); g.strokeStyle = INK;
      for (const q of lib.gates || []) { g.fillStyle = '#d9c48c'; g.fillRect(Xp(q.p.x) - 5 * dpr, Zp(q.p.z) - 5 * dpr, 10 * dpr, 10 * dpr); g.fillStyle = INK; }
      house(lib.hearth.x, lib.hearth.z - 2, 11, 6, '#5e6a78');
      const t = lib.tower; box(t.x - 3, t.z - 12, t.x + 3, t.z + 1, '#e4d6b2'); g.beginPath(); for (let i = -3; i <= 3; i += 2) g.rect(Xp(t.x + i - 0.6), Zp(t.z - 13.4), 1.2 * k, 1.5 * k); g.fill();
    }
    if (br && kn((br.x0 + br.x1) / 2, br.z) > 0.4) { g.lineWidth = 6 * dpr; line([br.x0, br.z], [br.x1, br.z]); g.strokeStyle = G.one('place/ashbridge', 'burnt') === YES ? '#6d6058' : '#b98a4a'; g.lineWidth = 2.6 * dpr; line([br.x0, br.z], [br.x1, br.z]); g.strokeStyle = INK; }
    const mill = lib.anchors['place/mill']; if (mill) { house(mill.x + 6, mill.z - 3, 8, 6, '#5e6a78'); if (kn(mill.x + 6, mill.z) > 0.4) { g.lineWidth = 1.5 * dpr; g.beginPath(); g.arc(Xp(mill.x + 11.5), Zp(mill.z - 2), 2.6 * k, 0, 7); g.stroke(); for (let a = 0; a < 3.1; a += 0.79) line([mill.x + 11.5 + Math.cos(a) * 2.6, mill.z - 2 + Math.sin(a) * 2.6], [mill.x + 11.5 - Math.cos(a) * 2.6, mill.z - 2 - Math.sin(a) * 2.6]); } }
    if (lm.barn) house(lm.barn.x, lm.barn.z, 12, 7, '#8a5a34');
    if (lm.granary) { const { x, z } = lm.granary; house(x, z, 10, 6, '#8a5a34'); if (kn(x, z) > 0.4) { g.lineWidth = 1.8 * dpr; for (const d of [-4, -1.3, 1.3, 4]) line([x + d, z + 2.4], [x + d, z + 4.2]); } }
    if (lm.pollard && kn(lm.pollard.x, lm.pollard.z) > 0.4) { const { x, z } = lm.pollard; g.lineWidth = 5 * dpr; line([x, z + 2], [x, z - 3]); g.lineWidth = 1.6 * dpr; g.fillStyle = '#7f9c55'; g.beginPath(); for (const [a, b, c] of [[-2.6, -4.6, 2.5], [2.6, -4.8, 2.5], [0, -6.6, 3]]) { g.moveTo(Xp(x + a + c), Zp(z + b)); g.arc(Xp(x + a), Zp(z + b), c * k, 0, 7); } g.fill(); g.stroke(); g.fillStyle = INK; }
    if (lm.figure && kn(lm.figure.x, lm.figure.z) > 0.5) { // the chalk hare, running, as it's cut
      const { x, z } = lm.figure, u = 1.35, q = (a, b) => [Xp(x + a * u), Zp(z + b * u)]; g.fillStyle = '#fbf7ea'; g.lineWidth = 1.4 * dpr; g.beginPath(); g.moveTo(...q(-6, 0.6)); g.quadraticCurveTo(...q(-4, -2.4), ...q(0, -1.7)); g.quadraticCurveTo(...q(2.6, -1.2), ...q(4, -2.3)); g.lineTo(...q(1.6, -4.6)); g.lineTo(...q(4.7, -3.2)); g.quadraticCurveTo(...q(7, -2.6), ...q(6.4, -1.3)); g.quadraticCurveTo(...q(4.8, -0.4), ...q(4, 0.3)); g.lineTo(...q(7, 2.2)); g.lineTo(...q(2.6, 0.9)); g.quadraticCurveTo(...q(-1, 1.6), ...q(-3, 0.8)); g.lineTo(...q(-7.4, 2.7)); g.closePath(); g.fill(); g.stroke(); g.fillStyle = INK;
    }
    return cv;
  }

  // names, hearths, captains and her: drawn over the land at the size they're read at
  const names = () => {
    const out = [];
    for (const p of places) {
      if (!shows(p)) continue;
      const name = cap(p.name.replace(/^the /, 'The ')), size = PLACE_SIZE[p.id] || (surface(p) ? 16 : 14.5); let x, z;
      if (surface(p)) { const cs = cellsOf(p); x = cs.reduce((a, [c]) => a + cellX(c + 0.5), 0) / cs.length; z = cs.reduce((a, [, r]) => a + cellZ(r + 0.5), 0) / cs.length; if (p.id === 'place/library' && lib.library && lib.tower) { x = (lib.library.x0 + lib.tower.x - 4) / 2; z = lib.library.z0 + 9; } } else { const a = well(p.id) ? flameAt(p.id) : lib.anchors[p.id]; if (!a) continue; x = a.x; z = a.z + 5; }
      out.push({ name, size, x, z, faint: surface(p) && !o.been(p.id), below: !surface(p) });
    }
    return out.sort((a, b) => b.size - a.size);
  };
  function draw() {
    dirty = false; const w = canvas.width, h = canvas.height, g = c2d; if (!land) land = paintLand();
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.drawImage(land, Math.round(ox * dpr), Math.round(oy * dpr), Math.round(W * s * dpr), Math.round(H * s * dpr)); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const Xs = (x) => ox + (x - X0) * s, Zs = (z) => oy + (z - Z0) * s, u = clamp(s / 3.3, 0.9, 1.35), inked = Math.min(parseFloat(getComputedStyle(document.documentElement).fontSize) / 16, Math.max(1, Math.min(innerWidth, innerHeight) / 330));
    g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const taken = [[-99, innerHeight - foot(), innerWidth + 99, innerHeight + 99], ...[...head.children].map((n) => { const q = n.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom]; })], stand = (q, a, b, c, d) => q && taken.push([Xs(q.x + a), Zs(q.z + b), Xs(q.x + c), Zs(q.z + d)]); // a name keeps off what's been built
    stand(lib.tower, -4, -14, 4, 1); stand(lib.hearth, -6, -9, 6, 1); stand(lib.landmarks?.barn, -6, -9, 6, 3); stand(lib.landmarks?.granary, -5, -7, 5, 4); stand(lib.landmarks?.pollard, -5, -9, 5, 2);
    // and off a way through, or the word is what she sees where the gap is
    for (const q of [...(lib.gates || []).map((a) => a.p), ...(lib.crossings || []).filter((a) => !/loft|springhead/.test(a.way)).map((a) => a.foot)]) stand(q, -4, -3, 4, 3); stand(lib.bank?.vault?.from, -6, -7, 44, 1);
    if (G.one('know/page/path/mistwood', 'holder') === PAGE) stand({ x: cellX(2.5), z: 1 }, -15, -5, 12, 4); // nor off the path in the book
    stand(lib.landmarks?.millLane?.b, -3, -16, 8, 2); { const a = lib.landmarks?.archRidge; if (a) stand({ x: (a.x0 + a.x1) / 2, z: a.z }, -14, -3, 14, 3); }
    // the hearths
    for (const p of places) if ((G.one(p.id, 'hearth') === YES || p.id === 'place/library') && shows(p)) {
      const a = flameAt(p.id); if (!a) continue; const x = Xs(a.x), y = Zs(a.z), deep = p.level === 'level/below', lit = p.id === 'place/library' || G.one(p.id, 'kindled') === YES, r = (deep ? 6.2 : 7.5) * u;
      if (deep) { // underground: a hollow in the dark with the fire in it, and the well's shaft up out of it, if that's the way up
        const top = y - r * 2.1, b = well(p.id); g.fillStyle = '#4a3f47'; g.strokeStyle = INK; g.lineWidth = 1.6;
        if (b) { const y0 = Zs(b.z + 3.2), wide = r * 0.42; g.beginPath(); g.rect(x - wide, y0, wide * 2, top + r * 0.5 - y0); g.fill(); g.stroke(); }
        g.beginPath(); g.moveTo(x - r * 2.1, y + r * 1.25); g.bezierCurveTo(x - r * 2.2, y - r * 1.2, x - r * 1.1, top, x, top); g.bezierCurveTo(x + r * 1.1, top, x + r * 2.2, y - r * 1.2, x + r * 2.1, y + r * 1.25); g.closePath(); g.fill(); g.stroke(); taken.push([x - r * 2.2, Math.min(top, b ? Zs(b.z) : top), x + r * 2.2, y + r * 1.3]);
      }
      if (lit && wakes() === p.id && !choices.length) { // where she'd wake: it throws a light, and sparks
        const f = g.createRadialGradient(x, y - r * 0.2, r * 0.4, x, y - r * 0.2, r * 3.1); f.addColorStop(0, 'rgba(255,196,84,.95)'); f.addColorStop(0.45, 'rgba(255,176,64,.5)'); f.addColorStop(1, 'rgba(255,170,60,0)'); g.fillStyle = f; g.beginPath(); g.arc(x, y - r * 0.2, r * 3.1, 0, 7); g.fill();
        g.strokeStyle = '#b8481a'; g.lineWidth = 1.7; g.beginPath(); for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.62; g.moveTo(x + Math.cos(a) * r * 1.95, y - r * 0.35 + Math.sin(a) * r * 2.05); g.lineTo(x + Math.cos(a) * r * 2.5, y - r * 0.35 + Math.sin(a) * r * 2.6); } g.stroke();
      }
      g.beginPath(); g.moveTo(x, y - r * 1.7); g.bezierCurveTo(x + r * 0.4, y - r * 0.8, x + r * 1.2, y - r * 0.3, x + r * 0.8, y + r * 0.5); g.quadraticCurveTo(x, y + r * 1.3, x - r * 0.8, y + r * 0.5); g.bezierCurveTo(x - r * 1.2, y - r * 0.3, x - r * 0.3, y - r * 0.6, x, y - r * 1.7); g.closePath();
      g.fillStyle = lit ? '#ef7a22' : 'rgba(248,240,220,.85)'; g.fill(); g.lineWidth = 1.8; g.strokeStyle = INK; g.stroke(); if (lit) { g.beginPath(); g.ellipse(x, y + r * 0.35, r * 0.34, r * 0.55, 0, 0, 7); g.fillStyle = '#ffe27a'; g.fill(); }
      taken.push([x - r, y - r * 1.7, x + r, y + r]);
      if (choices[map.sel] === p.id) { g.beginPath(); g.arc(x, y - r * 0.2, r * 2.3, 0, 7); g.setLineDash([7, 4]); g.lineWidth = 3; g.strokeStyle = '#a32f1d'; g.stroke(); g.setLineDash([]); }
    }
    // the captains: a red stone, struck through once he's down
    for (const { x: sx, z, down } of stones()) {
      const x = Xs(sx), y = Zs(z) + 2, r = (down ? 5 : 7.5) * u; // one who's down is only where he was: small, and gone pale
      g.beginPath(); g.moveTo(x, y - r * 1.3); g.lineTo(x + r, y); g.lineTo(x, y + r * 1.3); g.lineTo(x - r, y); g.closePath(); if (!down) { g.lineWidth = 5; g.strokeStyle = 'rgba(248,240,220,.85)'; g.stroke(); } g.fillStyle = down ? '#dfc4a8' : '#c23a22'; g.fill(); g.lineWidth = down ? 1 : 1.8; g.strokeStyle = down ? '#7b6a58' : INK; g.stroke();
      if (down) { g.beginPath(); g.moveTo(x - r * 1.5, y + r); g.lineTo(x + r * 1.5, y - r); g.lineWidth = 1.5; g.stroke(); }
      taken.push([x - r * 1.3, y - r * 1.3, x + r * 1.3, y + r * 1.3]);
    }
    // the Library's own, a dot of ink each
    const own = kin(); for (const q of own) { const x = Xs(q.x), y = Zs(q.z), r = 2.6 * u; g.beginPath(); g.arc(x, y, r, 0, 7); g.lineWidth = 3; g.strokeStyle = 'rgba(248,240,220,.9)'; g.stroke(); g.fillStyle = INK; g.fill(); taken.push([x - r - 1, y - r - 1, x + r + 1, y + r + 1]); }
    // and a ring round where she's been sent, and a fainter one round where she'd been sent before that
    for (const [i, to] of [...sents().entries()].reverse()) { const x = Xs(to.x), y = Zs(to.z) + (stones().some((q) => q.x === to.x && q.z === to.z) ? 2 : 0), r = (i ? 11 : 13) * u; for (const [wide, ink] of i ? [[4.5, 'rgba(248,240,220,.6)'], [1.8, 'rgba(42,93,148,.62)']] : [[6.5, 'rgba(248,240,220,.9)'], [3.4, '#2a5d94']]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.lineWidth = wide; g.strokeStyle = ink; g.stroke(); } taken.push([x - r, y - r, x + r, y + r]); }
    const lost = X.sys.hearths?.satchel, marks = [...o.pins.values()]; if (lost) marks.push({ pos: lost, kind: 'satchel' }); for (const t of X.sys.hearths?.saplings || []) if (t.state === 'sapling') marks.push({ pos: t.pos, kind: 'sapling' });
    for (const { pos, kind } of marks) { const x = Xs(pos.x), y = Zs(pos.z), r = 5.5 * u; g.beginPath(); if (kind === 'satchel') { bagAt(g, x, y, 7.5 * u); taken.push([x - r * 1.6, y - r * 1.8, x + r * 1.6, y + r * 1.5]); continue; } if (kind === 'sapling') { g.moveTo(x, y + r); g.lineTo(x, y - r); g.stroke(); g.beginPath(); g.arc(x, y - r * 1.3, r, 0, 7); g.fillStyle = '#6fa03a'; } g.fill(); g.lineWidth = 1.6; g.strokeStyle = INK; g.stroke(); }
    // her: which way she faces
    const me = [Xs(P.pos.x), Zs(P.pos.z)]; taken.push([me[0] - 11, me[1] - 11, me[0] + 11, me[1] + 11]);
    // the names, the big ones first, each moved off what's already there
    for (const n of [...(lost ? [{ name: o.w('satchel'), x: lost.x, z: lost.z + 5.5, size: 13, below: true }] : []), ...names(), ...own.map((q) => ({ name: q.name, x: q.x, z: q.z + 4, size: 12.5, below: true }))]) {
      const size = Math.round(n.size * u * inked), lines = n.name.length > 13 && !n.below ? split(n.name) : [n.name]; g.font = `${size}px "IM Fell English SC", Georgia, serif`;
      const tw = Math.max(...lines.map((t) => g.measureText(t).width)), th = size * lines.length; let x = clamp(Xs(n.x), Math.min(Xs(X0) + tw / 2 + 4, Xs(n.x) + 60), Math.max(Xs(X0 + W) - tw / 2 - 4, Xs(n.x) - 60)), y = Zs(n.z), ok = null;
      const beside = tw / 2 + 24 * u, air = s < 2.6 && (n.below || n.faint) ? 9 : 2; // drawn small, the lesser names have room about them and in their own place, or they wait till it's drawn closer
      for (const [d, side] of [[0, 0], [-0.8, 0], [0.8, 0], [-1.5, 0], [1.5, 0], [0, 1], [0, -1], [-1.6, -1], [-1.6, 1], [2.2, 0], [-2.2, 0], [3, 0]]) { const xx = x + side * beside, yy = y + d * size, b = [xx - tw / 2 - air, yy - th / 2 - air / 3, xx + tw / 2 + air, yy + th / 2 + air / 3]; if (side && (air > 2 || b[0] < Xs(X0) || b[2] > Xs(X0 + W))) continue; if (!taken.some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1])) { x = xx; ok = yy; taken.push(b); break; } }
      if (ok === null) continue;
      g.globalAlpha = n.faint ? 0.72 : 1;
      lines.forEach((t, i) => { const yy = ok + (i - (lines.length - 1) / 2) * size * 0.95; g.lineWidth = 5; g.strokeStyle = 'rgba(240,228,200,.9)'; g.strokeText(t, x, yy); g.fillStyle = n.below ? '#5a4738' : INK; g.fillText(t, x, yy); });
      g.globalAlpha = 1;
    }
    g.save(); g.translate(...me); g.rotate(-P.face + Math.PI); g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath(); g.lineWidth = 5; g.strokeStyle = '#f8f0dc'; g.stroke(); g.fillStyle = '#a32f1d'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = INK; g.stroke(); g.restore();
  }
  /** Her dropped satchel, as a satchel: the flap, the strap and the toggle. */
  function bagAt(g, x, y, r) {
    g.beginPath(); g.moveTo(x - r * 0.62, y - r * 0.5); g.bezierCurveTo(x - r * 0.6, y - r * 1.7, x + r * 0.6, y - r * 1.7, x + r * 0.62, y - r * 0.5); g.lineWidth = 2.2; g.strokeStyle = '#7c4f26'; g.stroke();
    g.beginPath(); g.moveTo(x - r, y - r * 0.5); g.lineTo(x + r, y - r * 0.5); g.lineTo(x + r * 0.86, y + r * 0.85); g.lineTo(x - r * 0.86, y + r * 0.85); g.closePath(); g.fillStyle = '#c08a44'; g.fill(); g.lineWidth = 1.7; g.strokeStyle = INK; g.stroke();
    g.beginPath(); g.moveTo(x - r, y - r * 0.5); g.quadraticCurveTo(x, y + r * 0.75, x + r, y - r * 0.5); g.stroke(); g.beginPath(); g.arc(x, y + r * 0.2, r * 0.16, 0, 7); g.fillStyle = INK; g.fill();
  }
  const split = (t) => { const k = t.split(' '), m = Math.ceil(k.length / 2); return [k.slice(0, m).join(' '), k.slice(m).join(' ')].filter(Boolean); };
  const top = () => head.offsetHeight + 4, foot = () => tip.offsetHeight;
  const clampPan = () => { const w = innerWidth, h = innerHeight, t = top(), f = foot(), mw = W * s, mh = H * s; ox = mw <= w ? (w - mw) / 2 : clamp(ox, w - mw - 12, 12); oy = mh <= h - t - f ? t + (h - t - f - mh) / 2 : clamp(oy, h - f - mh, t); };
  function fit() {
    if (gone) return; const w = innerWidth, h = innerHeight, d = Math.min(2, devicePixelRatio || 1), all = Math.min((w - 16) / W, (h - top() - foot()) / H), n = h > w ? Math.max(all, Math.min((0.7 * h) / H, 3.7)) : all; // held upright, a phone gets a map wider than itself, to drag
    if (n !== s || d !== dpr) land = null; s = n; least = all; dpr = d; canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); centre(P.pos.x, P.pos.z);
  }
  function centre(x, z) { ox = innerWidth / 2 - (x - X0) * s; oy = innerHeight / 2 - (z - Z0) * s; clampPan(); dirty = true; }
  const here = () => (choices.length ? cap(X.placeName(choices[map.sel])) : [o.w('mapAt', { place: X.placeName(steps(X) ? 'place/granary' : G.at()) }), o.w('mapKey'), wakes() ? o.w('mapWake') : '', red(), stones().some((q) => q.down) ? o.w('mapDown') : '', senders(sents())].filter(Boolean).join(' ')); // no word of a stone till there's one to see
  function open() { tip.textContent = choices.length ? o.w('mapPick') : here(); fit(); addEventListener('resize', fit); if (choices.length) { const a = lib.anchors[choices[map.sel]]; centre(a.x, a.z); } draw(); document.fonts?.load?.('20px "IM Fell English SC"').then(() => { dirty = true; }, () => {}); document.fonts?.ready.then(() => { dirty = true; }); if (!gone) requestAnimationFrame(function f() { if (gone) return; if (dirty) draw(); requestAnimationFrame(f); }); }
  function step(dt, input) {
    const hit = input.hit;
    if (choices.length) {
      const d = hit.left || hit.up ? -1 : hit.right || hit.down ? 1 : 0;
      if (d) { map.sel = (map.sel + d + choices.length) % choices.length; const a = flameAt(choices[map.sel]); centre(a.x, a.z); tip.textContent = here(); o.tick('move'); }
      if ((hit.ok || hit.act) && map.age > 0.1) return choices[map.sel];
    } else if (input.move[0] || input.move[1]) { ox -= input.move[0] * dt * 620; oy += input.move[1] * dt * 620; clampPan(); dirty = true; }
    return null;
  }
  // dragging it about, drawing it closer with two fingers, and asking it what a place is
  let drag = null, moved = 0, pinch = null; const tips = new Map();
  const span = () => { const [a, b] = [...tips.values()]; return { d: Math.max(24, Math.hypot(a[0] - b[0], a[1] - b[1])), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; };
  /** Two fingers: what was between them stays between them. The land's inked afresh when they lift, and till then it's the old ink, drawn out. */
  function stretch() {
    const q = span(), n = clamp(s * q.d / pinch.d, least, Math.max(6.5, least)); ox = q.x - (pinch.x - ox) * n / s; oy = q.y - (pinch.y - oy) * n / s; s = n; pinch = q; clampPan(); dirty = true;
  }
  function lift(e) { tips.delete(e.pointerId); if (!pinch) return; if (tips.size > 1) pinch = span(); if (tips.size === 1) drag = [...tips.values()][0]; if (tips.size < 2) { pinch = null; const k = Math.min(s, 4.8) / inkS; if (k > 1.15 || k < 0.87) { land = null; dirty = true; } } }
  const stoneAt = (e) => stones().find((q) => Math.hypot(ox + (q.x - X0) * s - e.clientX, oy + (q.z - Z0) * s + 2 - e.clientY) < 15);
  const nigh = (e, p, far) => p && Math.hypot(ox + (p.x - X0) * s - e.clientX, oy + (p.z - Z0) * s - e.clientY) < far;
  const says = (e, q) => { const c = stoneAt(e), b = kin().find((p) => nigh(e, p, 9)), t = sents().find((p) => nigh(e, p, 18)); return b ? b.name : t ? t.text : c ? cap(X.named(c.id)) : !q ? here() : at(q.c, q.r) === '0' ? o.w('unwalked') : `${cap(q.p?.name || '')}${q.p && char(q.p.id) > 0.5 ? `, ${o.w('burnt')}` : ''}`; };
  const placeAt = (e) => { const c = Math.floor((e.clientX - ox) / s / CW), r = Math.floor((e.clientY - oy) / s / CD); return c < 0 || r < 0 || c > 15 || r > 7 ? null : { c, r, p: places.find((p) => surface(p) && p.glyphs.includes(glyph(c, r))) }; };
  canvas.addEventListener('pointerdown', (e) => { if (!tips.size) moved = 0; tips.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture?.(e.pointerId); if (tips.size === 2) { pinch = span(); drag = null; moved = 99; } else if (!pinch) drag = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointermove', (e) => {
    if (tips.has(e.pointerId)) tips.set(e.pointerId, [e.clientX, e.clientY]); if (pinch) return stretch();
    if (drag) { const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; moved += Math.abs(dx) + Math.abs(dy); ox += dx; oy += dy; drag = [e.clientX, e.clientY]; clampPan(); dirty = true; return; }
    if (!choices.length) tip.textContent = says(e, placeAt(e));
  });
  canvas.addEventListener('pointerup', (e) => {
    const was = pinch ? null : drag; drag = null; lift(e); if (!was || moved > 8) return;
    if (choices.length) { let best = -1, bd = 48; choices.forEach((p, i) => { const a = flameAt(p), d = Math.hypot(ox + (a.x - X0) * s - e.clientX, oy + (a.z - Z0) * s - e.clientY); if (d < bd) { bd = d; best = i; } }); if (best >= 0) { if (best === map.sel || e.pointerType === 'mouse') o.pick(choices[best]); else { map.sel = best; tip.textContent = here(); dirty = true; } } return; }
    tip.textContent = says(e, placeAt(e));
  });
  canvas.addEventListener('pointercancel', (e) => { drag = null; lift(e); });
  return map;
}
