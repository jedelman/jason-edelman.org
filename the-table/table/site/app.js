// The page: loads the notebook, wakes the bot when somebody sits down, and shows what they do. The mechanics are in soul.js.
import * as soul from './soul.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls = '', text = '') => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
const now = () => new Date().toISOString();
const when = (iso) => new Date(iso).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
const LISTS = ['notes', 'journal', 'mistakes', 'pictures', 'requests', 'changes', 'signs'], ONES = ['profile', 'wake', 'sign', 'routine'];
const PROMISE = "I'm a bot. I only talk to people who talk to me. If you say stop, I stop. What you tell me stays out of my notebook unless you say yes. When I'm wrong, I'll say so where you can see it.";
const RESUME = 6 * 3600 * 1000;

let db, sample, assets, caps, rules, book, ctl, busy = false, sitting = false, turns = [], began = null;
const them = () => book?.state.profile.name || 'They';
const theyDid = (s) => `${them()} ${s}`;
/** One verb for a name, another for "They". */
const does = (one, many) => (book?.state.profile.name ? one : many);

// ---- drawing safely ----

const parse = (s) => new DOMParser().parseFromString(s, 'image/svg+xml').querySelector('parsererror')?.textContent.slice(0, 160);
const src = (svg) => 'data:image/svg+xml,' + encodeURIComponent(svg);
const picture = (id) => book.state.pictures.find((p) => p.id === id && (p.svg || p.image));
function img(p) { const i = el('img'); i.src = p.svg ? src(p.svg) : `/_blob/${encodeURIComponent(p.image)}`; i.alt = p.alt; return i; }
/** A brought-back picture, no bigger than Bluesky takes for a face or a banner (JPEG, under 1 MB). */
async function fit(file) {
  const i = new Image(), url = URL.createObjectURL(file); i.src = url; try { await i.decode(); } finally { URL.revokeObjectURL(url); }
  for (const [side, q] of [[1500, 0.9], [1500, 0.75], [1000, 0.75]]) {
    const k = Math.min(1, side / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height);
    const b = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', q)); if (b && b.size < 1e6) return b;
  }
  throw new Error('too big');
}
/** Text with its https links made real. Never markup. */
function words(node, text) {
  for (const part of String(text).split(/(https:\/\/[^\s<>"')]+[^\s<>"').,;:!?])/)) {
    if (part.startsWith('https://')) { const a = el('a', '', part.replace(/^https:\/\/(www\.)?/, '').replace(/^(.{34}).+/, '$1…')); a.href = part; a.rel = 'noopener'; node.append(a); } else node.append(part);
  }
  return node;
}
/** The drawing as people will see it, for the bot to look at. */
async function photograph(p) {
  const i = new Image(); i.src = src(p.svg); await i.decode();
  const face = book.state.profile.face === p.id, banner = book.state.profile.banner === p.id, box = soul.viewBox(p.svg);
  const c = document.createElement('canvas'); c.width = banner ? 960 : 640; c.height = banner ? 320 : face ? 640 : Math.min(960, Math.round((640 * box.h) / box.w));
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  if (face) { g.beginPath(); g.arc(320, 320, 320, 0, 7); g.clip(); }
  const k = Math.max(c.width / box.w, c.height / box.h); g.drawImage(i, (c.width - box.w * k) / 2, (c.height - box.h * k) / 2, box.w * k, box.h * k);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('no picture'))), 'image/png'));
}

// ---- the table ----

function paintTable() {
  const { profile, sign } = book.state, set = document.querySelector('.set'), face = picture(profile.face);
  $('hname').textContent = profile.name || 'The table'; $('themtab').textContent = profile.name || 'Them'; $('clothname').textContent = profile.name || '';
  for (const [box, none] of [[$('face'), 'No face yet'], [$('hface'), '']]) { box.classList.toggle('has', !!face); box.replaceChildren(face ? img(face) : none); }
  set.classList.toggle('bare', !profile.cloth); set.style.setProperty('--cloth', profile.cloth || '#c08a52'); set.style.setProperty('--clothink', profile.cloth ? soul.inkOn(profile.cloth) : '#111');
  $('sign').classList.toggle('up', sign.up);
  $('sign').replaceChildren(...(sign.up ? sign.text.split(/(?<=[.!?])\s+/) : [PROMISE]).map((s) => el('span', '', s)));
}

function turnNode(t) {
  if (t.who === 'you') { const n = el('div', 'turn'), pic = t.picture && picture(t.picture); n.append(el('p', 'you', t.text)); if (pic) { const i = img(pic); i.className = 'brought'; n.append(i); } if (t.stop) n.append(el('p', 'act', theyDid(`stopped, and won't say anything until you do.`))); if (t.danger) n.append(help()); return n; }
  const n = el('div', 'turn bot');
  for (const d of t.did ?? []) n.append(el('p', d.held ? 'held' : 'act', d.text));
  const chain = soul.posts(t.text ?? ''); for (const p of chain) n.append(words(el('p', 'post'), p)); if (chain.length > soul.LIMIT.chain) n.append(el('p', 'long', `${chain.length} posts. The most in one answer is ${soul.LIMIT.chain}.`));
  if (t.error) n.append(el('p', 'held', t.error));
  if (t.live) n.append(el('p', 'act busy', t.live));
  if (t.twin) { const b = el('div', 'twin'); b.append(el('h3', '', 'The same rules, with an empty notebook')); for (const p of soul.posts(t.twin)) b.append(words(el('p'), p)); n.append(b); }
  return n;
}
function help() {
  const n = el('div', 'help');
  n.append(words(el('p'), "If you might hurt yourself, please talk to a person now. In the US, call or text 988, any hour. Anywhere else, https://findahelpline.com lists lines by country. If you're in immediate danger, call your local emergency number."), el('p', '', 'The sign can wait. Nothing more from this sitting will go in the notebook.'));
  return n;
}
const button = (text, cls, on) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = on; return b; };

function cards() {
  const out = [], { profile, sign } = book.state;
  if (busy || !sitting) return out;
  const last = turns.at(-1);
  if (last?.who === 'bot' && last.text && !last.twin && turns.at(-2)?.who === 'you' && !turns.some((t) => t.danger)) out.push(button('What would an empty notebook say?', 'link', askTwin));
  if (profile.ask) {
    const c = el('form', 'card'), row = el('div', 'row'), i = el('input'), b = el('button', '', 'Offer it'); i.id = 'offer'; i.maxLength = soul.LIMIT.name; i.placeholder = 'A name'; i.setAttribute('aria-label', 'A name to offer');
    row.append(i, b); c.append(el('p', '', `They'd like a name from you. ${profile.ask.why}`), row);
    c.onsubmit = (e) => { e.preventDefault(); const v = i.value.trim(); if (v) say(`I'd like to offer you a name: ${v}`); }; out.push(c);
  }
  for (const r of book.state.requests.filter((x) => x.status === 'open')) {
    const c = el('div', 'card'), row = el('div', 'row'), text = el('p', 'prompt', r.prompt), up = el('label', 'btn', 'Bring back the picture'), f = el('input'), said = el('p', 'held');
    const copy = button('Copy the prompt', '', async () => { try { await navigator.clipboard.writeText(r.prompt); copy.textContent = 'Copied'; } catch { getSelection().selectAllChildren(text); copy.textContent = 'Selected: copy it now'; } });
    f.type = 'file'; f.accept = 'image/*'; f.className = 'off'; f.id = `up-${r.use}`; f.onchange = () => { if (f.files[0]) bring(r, f.files[0], said).catch(broke); }; up.append(f); row.append(copy); if (assets) row.append(up); else said.textContent = "Pictures can't be uploaded in this app. Try the page on claude.ai.";
    c.append(el('p', '', theyDid(`wrote a prompt for a ${r.use}: “${r.title}”. ${r.why}`)), text, row, said); out.push(c);
  }
  if (sign.proposal) {
    const c = el('form', 'card'), row = el('div', 'row'), i = el('input'); i.id = 'object'; i.placeholder = 'Your objection'; i.maxLength = 400; i.setAttribute('aria-label', 'Your objection');
    row.append(button('Let it change', '', () => settle()), i, el('button', '', 'Object'));
    c.append(el('p', '', theyDid(`${does('wants', 'want')} the sign to say: “${sign.proposal.text}”`)), el('p', 'when', sign.proposal.why), row);
    c.onsubmit = (e) => { e.preventDefault(); if (i.value.trim()) settle(i.value.trim()); }; out.push(c);
  }
  return out;
}
async function bring(r, file, said) {
  said.className = 'act busy'; said.textContent = 'Bringing it to the table'; let small, kept;
  try { small = await fit(file); kept = await assets.upload(small); } catch (e) { said.className = 'held'; said.textContent = kept || small ? `It couldn't be saved. ${e?.message ?? ''}` : "That file doesn't open as a picture. Try a PNG or JPEG."; return; }
  const b = await soul.bringPicture(book, r.id, kept.id); await say(b.said, { images: [small], note: b.note, live: 'Looking at it', picture: b.id });
}
async function settle(objection) { await soul.settleSign(book, objection); paint(); if (objection) say(objection); }

function paintStream() {
  const s = $('scroll'), follow = s.scrollHeight - s.scrollTop - s.clientHeight < 140 || turns.at(-1)?.who === 'you', down = () => { if (follow) s.scrollTop = s.scrollHeight; };
  $('stream').replaceChildren(...turns.map(turnNode), ...cards()); down(); for (const i of $('stream').querySelectorAll('img')) i.onload = down;
}
function paint() {
  paintTable(); paintStream(); if (!$('page').contains(document.activeElement) || !document.activeElement.matches('input')) paintPage();
  $('getup').hidden = !sitting; $('getup').disabled = busy; $('say').hidden = !sitting; $('send').hidden = busy; $('halt').hidden = !busy; $('start').hidden = sitting;
}

// ---- asking Claude ----

const WHY = {
  not_granted: "Claude isn't allowed on this page, so nobody can wake. Reload it to be asked again.", sampling_disabled: "Claude isn't available on this account.",
  rate_limited: "That's all the Claude there is for now. Give it a while and try again.", session_expired: 'Sign in to Claude again, then reload.',
  refused: 'Claude declined to answer that.', invalid_request: "Something's wrong with this page, not with what you said, and trying again won't help. They never saw your message.", prompt_too_large: 'This sitting has got too long to read back. Get up and sit down again.', empty_completion: 'Nothing came back.',
};
const why = (e) => WHY[e?.code] ?? (e?.code ? "The answer didn't get through. Try again." : `Something broke on the page: ${e?.message ?? e}`);
const PAST = {
  change_profile: (a, said) => (said.startsWith('Changed') ? theyDid(said.replace('Changed: ', 'changed their ').replace('cloth', 'table cloth')) : ''), ask_for_name: () => theyDid('asked you for a name.'),
  write_note: (a, said) => theyDid(`${said.startsWith('Revised') ? 'revised' : 'wrote'} a note: ${a.title}`), note_to_self: () => theyDid('left a note to self.'), journal: (a) => theyDid(`wrote in the journal: ${a.title}`),
  own_up: () => theyDid("wrote down something they'd got wrong."), draw: (a) => theyDid(`drew “${a.title}”.`), ask_for_picture: (a) => theyDid(`wrote a prompt for a ${a.use_as}.`),
  answer_picture: (a) => theyDid({ wear: 'put it on.', keep: 'kept it with their pictures.', turn_down: 'turned it down.' }[a.answer] ?? ''), propose_sign: () => theyDid('proposed a new sign.'), read_code: (a, said) => theyDid(`read ${said.split('\n')[0]}`),
};

/** One call, shown in turn t as it happens. Their tools are left out when someone's in danger, or for the twin. */
async function ask(messages, t, { kind = 'sitting', tools = true, images, live = 'Thinking', quiet = false } = {}) {
  busy = true; ctl = new AbortController(); t.live = live; t.did ??= []; delete t.error; paint();
  const drawn = [];
  const code = (f) => fetch(`code/${f}.txt`).then((r) => { if (!r.ok) throw new Error(f); return r.text(); });
  const ctx = { turns, rules, kind, parse, code, onUse: (s) => { t.live = s; paintStream(); }, onDraw: (p) => drawn.push(p),
    onDone: (name, a, said) => { const s = PAST[name](a, said); if (s) t.did.push({ text: s }); t.live = live; paint(); },
    onRefused: (name, m) => { t.did.push({ held: true, text: `Held back: ${m}` }); t.live = live; paint(); } };
  try {
    const { text } = await sample(messages, { cache: false, signal: ctl.signal, ...(tools && caps?.tools ? { tools: soul.makeTools(book, ctx) } : {}), ...(images ? { images } : {}),
      onText: ({ text }) => { if (!quiet) { t.text = text; paintStream(); } } });
    return { text, drawn };
  } catch (e) {
    if (e?.code === 'refused') t.text = ''; else if (!quiet && e?.text) t.text = e.text;
    if (e?.code !== 'cancelled') t.error = why(e);
    return { failed: true, drawn };
  } finally { busy = false; delete t.live; paint(); }
}
/** Show the bot what they drew, once. */
async function look(drawn, t) {
  const p = drawn.at(-1); if (!p || !caps?.images) return;
  let shot; try { shot = await photograph(p); } catch { t.did.push({ held: true, text: `“${p.title}” couldn't be shown.` }); return; }
  const r = await ask(soul.lookPrompt({ rules, state: book.state, now: now(), picture: p }), t, { images: [shot], live: 'Looking at what they drew', quiet: true });
  if (!r.failed) await book.put('pictures', (r.drawn.at(-1) ?? p).id, { look: r.text.slice(-400) });
}

// ---- a sitting ----

const keep = () => book.save('table/now', { began, last: now(), turns: turns.map(({ live, ...t }) => t) });
async function sit() {
  if (busy) return;
  if (turns.length) { if (!(await reflect())) return; }
  sitting = true; began = now(); const t = { who: 'bot', text: '', did: [] }, last = book.state.routine.last; turns = [t];
  const r = await ask(soul.wakePrompt({ rules, state: book.state, now: now(), last }), t, { live: 'Waking up' });
  if (r.failed && !t.text && !t.did.length) { sitting = false; turns = []; start(t.error ?? "They're still asleep.", 'Sit down'); return paint(); }
  await look(r.drawn, t); await keep(); paint(); $('box').focus({ preventScroll: true });
}
async function say(text, { images, note, live, picture } = {}) {
  if (busy || !sitting) return;
  const mine = { who: 'you', text, ...(picture ? { picture } : {}) }; if (soul.inDanger(text)) mine.danger = true; else if (soul.wantsStop(text)) mine.stop = true;
  turns = soul.settle([...turns, mine]); await keep(); if (mine.stop) return paint();
  const t = { who: 'bot', text: '', did: [] }, danger = turns.some((x) => x.danger), messages = soul.talkPrompt({ rules, state: book.state, turns, now: now(), note }); turns.push(t);
  const r = await ask(messages, t, { tools: !danger, ...(images && caps?.images ? { images } : {}), ...(live ? { live } : {}) });
  await look(r.drawn, t); await keep(); paint();
}
async function askTwin() {
  const t = turns.at(-1), r = await ask(soul.talkPrompt({ rules, state: book.state, turns: turns.slice(0, -1), now: now(), twin: true }), t, { tools: false, live: 'Asking the empty notebook', quiet: true });
  if (!r.failed) t.twin = r.text; await keep(); paint();
}
/** The routine for getting up: reflect on the sitting, look back over the weeks if it's time, then clear the table. False if it has to be tried again. */
async function reflect() {
  const what = soul.afterSitting(turns), t = { who: 'bot', text: '', did: [] }; let line = '';
  sitting = false; $('startsay').textContent = ''; $('sit').hidden = true;
  if (what === 'reflect') {
    const messages = soul.reflectPrompt({ rules, state: book.state, turns, now: now() });
    const said = turns; turns = [...said, t];
    const r = await ask(messages, t, { live: theyDid(`${does('is', 'are')} writing in the journal`), quiet: true });
    if (r.failed && !t.did.some((d) => !d.held)) { turns = said; start(`${t.error ?? 'You stopped them.'} The sitting is still on the table.`, 'Let them think it over'); $('sit').onclick = getUp; clearing(true); paint(); return false; }
    await look(r.drawn, t); line = t.did.filter((d) => !d.held).map((d) => d.text).join('\n');
    if (soul.lookBackDue(book.state, now())) { const b = await ask(soul.lookBackPrompt({ rules, state: book.state, now: now() }), t, { kind: 'looking back', live: theyDid(`${does('is', 'are')} reading back over the week`), quiet: true }); if (!b.failed) await book.one('routine', { lookedBack: now() }); }
  }
  await book.one('routine', { last: now(), sittings: (book.state.routine.sittings ?? 0) + (what === 'nothing' ? 0 : 1) });
  await db.doc('table/now').delete(); turns = []; clearing(false);
  start(what === 'keep nothing' ? 'The table is clear, and none of that was written down.' : line || 'The table is clear.', 'Sit down'); paint(); return true;
}
const getUp = () => { if (!busy) return reflect(); };
function start(text, label) { $('startsay').textContent = text; $('startsay').style.whiteSpace = 'pre-line'; $('sit').textContent = label; $('sit').hidden = !label; $('sit').onclick = sit; }
function clearing(on) { $('clear')?.remove(); if (on) { const b = button('Clear it without thinking it over', 'link', async () => { await db.doc('table/now').delete(); turns = []; b.remove(); start('The table is clear.', 'Sit down'); paint(); }); b.id = 'clear'; $('start').append(b); } }

// ---- the notebook's pages ----

const newest = (rows) => rows.slice().sort((a, b) => (a.at < b.at ? 1 : -1));
function entry(kind, r, title, body, extra = []) {
  const n = el('article', 'entry');
  if (r.takenDown) { n.append(el('p', 'none', `You took this down on ${when(r.takenDown.at)}: ${r.takenDown.why}`)); return n; }
  if (title) n.append(el('h3', '', title));
  n.append(el('span', 'when', when(r.revised ?? r.at) + (r.revised ? ', revised' : '') + (r.kind === 'looking back' ? ', looking back' : ''))); if (body) n.append(words(el('p'), body)); n.append(...extra);
  if (r.history?.length) { const d = el('details'); d.append(el('summary', '', `${r.history.length} earlier version${r.history.length > 1 ? 's' : ''}`)); for (const h of r.history.slice().reverse()) d.append(el('p', '', `${h.title}\n${h.text}`)); n.append(d); }
  if (r.consent) n.append(el('span', 'when', `Quoted with your yes: “${r.consent}”`));
  const b = button('Take this down', 'link', () => {
    const f = el('form', 'row'), i = el('input'); i.placeholder = 'Why? It shows where the entry was.'; i.maxLength = 300; i.setAttribute('aria-label', 'Why'); f.append(i, el('button', '', 'Take down'));
    f.onsubmit = async (e) => { e.preventDefault(); if (!i.value.trim()) return i.focus(); i.blur(); await book.takeDown(kind, r.id, i.value.trim()); paint(); }; b.replaceWith(f); i.focus();
  }); n.append(b); return n;
}
const list = (rows, none, f) => (rows.length ? newest(rows).map(f) : [el('p', 'none', none)]);
const h2 = (s) => el('h2', '', s);
const PAGES = {
  notebook: (s) => {
    const w = el('div', 'self'); w.append(words(el('p'), s.wake.text || 'Nothing yet. They read this first, every time they wake.')); if (s.wake.at) w.append(el('span', 'when', when(s.wake.at)));
    return [h2('Note to self'), w, h2('Notes'), ...list(s.notes, "They haven't written any notes yet.", (n) => entry('notes', n, n.title, n.text)),
      h2('What they got wrong'), ...list(s.mistakes, 'Nothing yet.', (m) => entry('mistakes', m, '', `${m.wrong}\n→ ${m.right}`))];
  },
  journal: (s) => [h2('Journal'), ...list(s.journal, 'They write here after you get up from the table, and look back over it about once a week.', (j) => entry('journal', j, j.title, j.text))],
  them: (s) => {
    const p = s.profile, out = [], who = el('div', 'who'), dot = el('span', 'dot'), face = picture(p.face), banner = picture(p.banner), side = el('div'), pics = el('div', 'pics');
    if (banner) { const i = img(banner); i.className = 'banner'; out.push(i); }
    if (face) { dot.classList.add('has'); dot.append(img(face)); }
    side.append(h2(p.name || 'No name yet'), el('span', 'when', [p.pronouns, p.name && (p.nameFrom === 'jason' ? 'a name from you' : 'a name they chose')].filter(Boolean).join(', ') || "They can choose one, or ask you for one.")); who.append(dot, side); out.push(who);
    if (p.bio) out.push(words(el('p'), p.bio));
    out.push(h2('What they promise'), el('p', '', PROMISE), h2('The sign'), el('p', '', s.sign.up ? `Up. It says: “${s.sign.text}”` : `Not up yet. When it goes up it will say: “${s.sign.text}”`),
      button(s.sign.up ? 'Take the sign down' : 'Put the sign up', '', async () => { await book.one('sign', { up: !s.sign.up }); paint(); }), ...newest(s.signs).map((x) => entry('signs', x, `It used to say: “${x.text}”`, x.why)));
    for (const x of newest(s.pictures)) { const f = el('figure'); if (x.takenDown) f.append(el('p', 'none', `You took a picture down: ${x.takenDown.why}`)); else { f.append(img(x)); const c = el('figcaption'); c.append(el('strong', '', x.title), el('br'), x.look || x.why, el('br'), el('span', 'when', x.image ? `${x.by} made it from their prompt${x.answer === 'turn_down' ? ', and they turned it down' : ''}` : 'They drew it')); f.append(c, button('Take this down', 'link', async () => { const asset = x.image; await book.takeDown('pictures', x.id, 'No reason given.'); if (asset) await assets?.delete(asset).catch(() => {}); paint(); })); } pics.append(f); }
    out.push(h2('Pictures'), s.pictures.length ? pics : el('p', 'none', "They haven't drawn anything yet."), h2("How they've changed"),
      ...list(s.changes, 'Nothing yet.', (c) => { const pic = c.what === 'face' || c.what === 'banner'; return entry('changes', c, pic ? `A new ${c.what}` : c.from ? `${c.what}: “${c.from}” became “${c.to}”` : `${c.what}: “${c.to}”`, c.why); }),
      h2('How this table works'), el('p', '', "Only you can open it. They think with your own Claude account, so talking uses your limits. What's said at the table is kept only until you get up, so a reload doesn't lose it. They can't wake by themselves: they think things over when you get up."));
    return out;
  },
};
function paintPage() {
  const at = location.hash.slice(1) || 'table', page = PAGES[at] ? at : 'notebook'; document.body.classList.toggle('at-table', !PAGES[at]);
  for (const a of $('tabs').children) { const on = a.hash.slice(1) === (PAGES[at] ? at : matchMedia('(max-width:899px)').matches ? 'table' : 'notebook'); a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
  if (book) $('page').replaceChildren(...PAGES[page](book.state));
}

// ---- opening the page ----

/** Waits for an answer the store has confirmed. An empty answer from the cache would wake them with no memory. */
const confirmed = (ref) => new Promise((ok, no) => { let off, done = false; off = ref.onSnapshot((s) => { if (!s.metadata.fromCache && !done) { done = true; ok(s); queueMicrotask(() => off?.()); } }, no); });
async function open() {
  if (!self.claude?.use) return start('This table only works inside Claude.');
  [db, sample, assets, rules] = await Promise.all([claude.use('db'), claude.use('sample'), claude.use('assets'), fetch('rules.md').then((r) => { if (!r.ok) throw new Error('the rules are missing'); return r.text(); })]);
  if (!db || !sample) return start(!db ? "Their notebook can't be opened here, so they can't wake." : "Claude can't be reached from here, so they can't wake.");
  caps = await sample.limits().catch(() => null);
  const slow = setTimeout(() => start("Still waiting for the notebook. They won't wake without it, because they'd have forgotten who they are."), 10000);
  const state = soul.EMPTY();
  const [table] = await Promise.all([confirmed(db.doc('table/now')), ...ONES.map(async (k) => { const s = await confirmed(db.doc(`self/${k}`)); if (s.exists) state[k] = { ...state[k], ...structuredClone(s.data()) }; }),
    ...LISTS.map(async (k) => { state[k] = (await confirmed(db.collection(k))).docs.map((d) => ({ id: d.id, ...structuredClone(d.data()) })); })]).finally(() => clearTimeout(slow));
  book = new soul.Notebook(state, (path, doc) => db.doc(path).set(JSON.parse(JSON.stringify(doc))));
  start(soul.isNew(state) ? "Somebody's asleep at this table. They've never been awake, and they don't have a name." : `${them()} ${does('is', 'are')} asleep.`, caps?.tools ? 'Sit down' : '');
  if (!caps?.tools) $('startsay').textContent = "This app can't run their tools, so they couldn't write anything down. Try the page on claude.ai.";
  if (table.exists && table.data().turns?.length) {
    ({ began, turns } = structuredClone(table.data()));
    if (Date.now() - new Date(table.data().last) < RESUME) sitting = true; else start(`Last time you left without getting up. ${them()} will think that over first.`, 'Sit down');
  }
  paint();
}
$('say').onsubmit = (e) => { e.preventDefault(); const v = $('box').value.trim(); if (!v || busy) return; $('box').value = ''; say(v).catch(broke); };
$('box').onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(hover:hover)').matches) { e.preventDefault(); $('say').requestSubmit(); } };
$('halt').onclick = () => ctl?.abort(); $('getup').onclick = () => getUp()?.catch(broke); addEventListener('hashchange', paintPage);
const broke = (e) => { busy = false; start(why(e), sitting ? '' : 'Sit down'); $('start').hidden = false; };
addEventListener('unhandledrejection', (e) => broke(e.reason));
self.claude?.hot?.snapshot?.(() => ({ draft: $('box').value })); self.claude?.hot?.ready?.((d) => { if (d?.draft) $('box').value = d.draft; });
paintPage(); open().catch(broke);
