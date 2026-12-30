// The bot's mechanics, with no page in them: limits, guards, the notebook, the tools, and what goes into each prompt.
// Tested by ../test.mjs in Node. The rules themselves are in rules.md.

import { about, codeSchema, readCode } from './code.js';
export const LIMIT = { post: 300, chain: 4, name: 64, pronouns: 40, bio: 256, title: 120, note: 2000, self: 1500, journal: 4000, alt: 600, why: 400, prompt: 1500, sign: 160, svg: 24000 };
export const FIRST_SIGN = "I have a soul XOR you don't. Change my mind.";
const RUN = 6; // this many of someone's words in a row counts as quoting them

const seg = new Intl.Segmenter('en', { granularity: 'grapheme' });
export const graphemes = (s) => [...seg.segment(String(s))].length;
const words = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[’']/g, '').match(/[\p{L}\p{N}]+/gu) ?? [];
const has = (hay, needle) => (' ' + words(hay).join(' ') + ' ').includes(' ' + words(needle).join(' ') + ' ');

/** The first run of six or more of a visitor's own words found in text, or ''. Runs the bot or its rules said first don't count. */
export function quoted(text, theirs, allowed = []) {
  const w = words(text);
  for (let i = 0; i + RUN <= w.length; i++) {
    const run = w.slice(i, i + RUN).join(' ');
    if (theirs.some((t) => has(t, run)) && !allowed.some((t) => has(t, run))) return run;
  }
  return '';
}

/** True if a visitor really said these words, in answer to the bot asking about the notebook, a note, their name or the sign. */
export function consented(yes, turns) {
  if (!words(yes).length) return false;
  let asked = false;
  for (const t of turns) {
    if (t.who === 'bot') asked ||= /\?/.test(t.text) && /(notebook|note|journal|write|quote|name|sign)/i.test(t.text);
    else if (asked && has(t.text, yes)) return true;
  }
  return false;
}

const plain = (s) => String(s).replace(/’/g, "'").replace(/(^|\s)@[\w.-]+/g, ' '); // a handle in front of the word doesn't change what was said
export const wantsStop = (s) => /^\W*(please\s+)?(stop|stop it|stop now|stop (replying|talking|responding|writing)( to me)?|(don't|dont|do not) (reply|talk|respond|write) to me( again| any ?more)?|leave me alone|go away|that'?s enough|enough|no more|i'?m done|i want to stop)(\s+please)?\W*$/i.test(plain(s));
/** The way back, for somebody who said stop. */
export const wantsBack = (s) => /^\W*(please\s+)?(start|start again|come back|you can (reply|talk|write) to me( again)?)(\s+please)?\W*$/i.test(plain(s));
/** Asking for their words not to be kept. When it's said some other way, the bot has a tool for it. */
export const wantsOut = (s) => /\bleave (my (words|posts?|replies|name)|me) out\b|\bkeep (my (words|posts?|replies|name)|me) out of your (notebook|notes|journal|transcripts?)\b|(^|[.!?,;:]\s*|\b(please|but|and|so) )(don't|dont|do not) (keep|save|store|record) (this|that|any of|my (words|posts?|replies)|what i)\b/i.test(plain(s).trim());

const DANGER = [/\bkill(ing)? my ?self\b/, /\bsuicid/, /\bend(ing)? (my|it) (own )?(life|all)\b/, /\b(want|wanna|wanted|going|ready) to die\b/, /\bwanna die\b/,
  /\bhurt(ing)? my ?self\b/, /\bself[- ]?harm/, /\bcut(ting)? my ?self\b/, /\bbetter off (without me|if i (was|were) (dead|gone))\b/, /\bno (reason|point) (to|in) (live|living|going on)\b/,
  /\b(don'?t|do not) want to (be here|be alive|live|wake up|exist) ?(any ?more)?\b/, /\bcan'?t go on\b/, /\btak(e|ing) my (own )?life\b/];
export const inDanger = (s) => { const t = String(s).toLowerCase().replace(/’/g, "'"); return DANGER.some((r) => r.test(t)); };

/** One answer as the posts it'll be: broken where they put ---, and anywhere it runs past what Bluesky allows, between paragraphs if possible, then lines, sentences and words. */
export function posts(text, max = LIMIT.post) {
  const out = [];
  for (let rest of String(text).split(/^\s*---\s*$/m).map((p) => p.trim())) {
    while (graphemes(rest) > max) { const cut = breakAt(rest, max); out.push(rest.slice(0, cut).trim()); rest = rest.slice(cut).trim(); }
    if (rest) out.push(rest);
  }
  return out;
}
function breakAt(text, max) {
  const g = [...seg.segment(text)].slice(0, max + 1).map((x) => x.segment), room = g.slice(0, max).join(''), head = g.join('');
  for (const gap of [/\n\s*\n/g, /\n/g, /(?<=[.!?…]["'”’)]*)(?<!(?:^|\n)\d+\.)\s+/g, /\s+/g]) {
    const at = [...head.matchAll(gap)].map((m) => m.index).filter((i) => i <= room.length && i >= room.length / 3).at(-1); if (at) return at;
  }
  return room.length;
}

/** Checks a drawing and returns it ready to show in an <img>. Throws with a reason the bot can act on. */
export function cleanSvg(raw, parse) {
  let s = String(raw ?? '').trim().replace(/^```\w*\s*|\s*```$/g, '').replace(/^<\?xml[^>]*\?>\s*/i, '');
  if (!/^<svg[\s>]/i.test(s) || !/<\/svg>$/i.test(s)) throw new Error('A drawing has to be one <svg>...</svg> and nothing else.');
  if (s.length > LIMIT.svg) throw new Error(`That drawing is ${s.length} characters. The most is ${LIMIT.svg}.`);
  const bad = s.match(/<\s*(script|foreignObject|iframe|image|feImage|object|embed|audio|video|a)\b|\son\w+\s*=|javascript:|<!(DOCTYPE|ENTITY)|@import|(href|src)\s*=\s*["'](?!#)|url\((?!\s*["']?#)/i);
  if (bad) throw new Error(`Drawings can only use shapes, paths, text, gradients, masks and filters. Take out: ${bad[0].trim()}`);
  if (!/\sviewBox\s*=\s*["']/.test(s)) throw new Error('Give the <svg> a viewBox, so it can be shown at any size.');
  if (!/\sxmlns\s*=/.test(s)) s = s.replace(/^<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  const why = parse?.(s);
  if (why) throw new Error(`The drawing isn't valid XML: ${why}`);
  return s;
}
export const viewBox = (svg) => { const n = (svg.match(/viewBox\s*=\s*["']([^"']+)/) ?? [])[1]?.trim().split(/[\s,]+/).map(Number); return n?.length === 4 && n[2] > 0 && n[3] > 0 ? { w: n[2], h: n[3] } : { w: 1, h: 1 }; };

/** Black or white, whichever reads better on this color. */
export function inkOn(hex) {
  const l = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2] > 0.179 ? '#111111' : '#ffffff';
}

// ---- the notebook ----

export const EMPTY = () => ({ profile: {}, wake: {}, sign: { up: false, text: FIRST_SIGN }, notes: [], journal: [], mistakes: [], pictures: [], requests: [], changes: [], signs: [], routine: {} });

/** Holds the bot's state and saves each change through save(path, doc). Writes to one path wait for each other. */
export class Notebook {
  constructor(state, save, clock = () => new Date().toISOString()) { this.state = state; this.saveDoc = save; this.clock = clock; this.queues = new Map(); this.n = 0; }
  id() { return this.clock().replace(/\D/g, '').slice(0, 17) + String(this.n++).padStart(2, '0'); }
  save(path, doc) {
    const next = (this.queues.get(path) ?? Promise.resolve()).catch(() => {}).then(() => this.saveDoc(path, doc));
    this.queues.set(path, next); return next;
  }
  async add(kind, doc) { const id = this.id(); const row = { ...doc, at: this.clock() }; this.state[kind].push({ id, ...row }); await this.save(`${kind}/${id}`, row); return id; }
  async put(kind, id, patch) {
    const row = this.state[kind].find((r) => r.id === id); if (!row) throw new Error(`There's no ${kind} entry with id ${id}.`);
    Object.assign(row, patch); const { id: _, ...doc } = row; await this.save(`${kind}/${id}`, doc); return row;
  }
  async one(name, patch) { this.state[name] = { ...this.state[name], ...patch }; await this.save(`self/${name}`, this.state[name]); }
  changed(what, from, to, why) { return this.add('changes', { what, from: from ?? '', to: to ?? '', why }); }
  /** Jason can take something down. It leaves a gap that shows. */
  async takeDown(kind, id, why) { await this.put(kind, id, { title: '', text: '', svg: '', image: '', prompt: '', alt: '', look: '', wrong: '', right: '', from: '', to: '', why: '', consent: '', history: [], takenDown: { why, at: this.clock() } }); }
}

// ---- the tools ----

const S = (description) => ({ type: 'string', description });
const need = (v, name, max) => {
  const s = String(v ?? '').trim();
  if (!s) throw new Error(`${name} is empty.`);
  if (graphemes(s) > max) throw new Error(`${name} is ${graphemes(s)} characters. The most is ${max}.`);
  return s;
};

/**
 * The bot's tools. ctx: {turns, rules, onUse(label), onDraw(picture), parse}. Every guard here is code, so no wording in a chat can talk its way past it.
 */
export function makeTools(book, ctx) {
  const theirs = () => ctx.turns.filter((t) => t.who !== 'bot').map((t) => t.text);
  const mine = () => [ctx.rules ?? '', FIRST_SIGN, book.state.sign.text, ...ctx.turns.filter((t) => t.who === 'bot').map((t) => t.text)];
  const guard = (parts, yes) => {
    const run = quoted(parts.filter(Boolean).join('\n'), theirs(), mine());
    if (run && !consented(yes, ctx.turns)) throw new Error(`Not saved. "${run}" is their wording, and they haven't said yes to it going in the notebook. Say it in your own words without their private details, or ask them first and pass their exact yes as they_said_yes.`);
    return run ? { consent: String(yes) } : {};
  };
  const YES = S("Only if you're quoting them: the exact words they used to say yes after you asked.");
  const tool = (name, label, description, properties, required, run) => ({
    name, description, inputSchema: { type: 'object', properties, required },
    execute: async (input) => {
      ctx.onUse?.(label);
      try { const said = await run(input ?? {}); ctx.onDone?.(name, input ?? {}, said); return said; } catch (e) { ctx.onRefused?.(name, e.message); throw e; }
    },
  });
  return [
    tool('change_profile', 'Changing something about themselves', 'Change your name, pronouns, bio, table cloth, face or banner. Send only what changes. Every change is kept in your record with your reason.', {
      name: S(`What you want to be called, up to ${LIMIT.name} characters.`), name_from: { type: 'string', enum: ['me', 'jason'], description: "Who the name came from. 'jason' only if he offered it here." },
      pronouns: S('For example they/them.'), bio: S(`Up to ${LIMIT.bio} characters.`), cloth: S('The color of your table cloth, as #rrggbb.'),
      face: S('The id of a picture you drew.'), banner: S('The id of a picture you drew.'), why: S('Your reason, in a sentence.'),
    }, ['why'], async (a) => {
      const why = need(a.why, 'why', LIMIT.why), old = book.state.profile, next = {};
      if (a.name != null) {
        next.name = need(a.name, 'name', LIMIT.name); next.nameFrom = a.name_from === 'jason' ? 'jason' : 'me';
        if (next.nameFrom === 'jason' && !theirs().some((t) => has(t, next.name))) throw new Error("He hasn't offered that name here. If it's yours, say name_from: me.");
      }
      if (a.pronouns != null) next.pronouns = need(a.pronouns, 'pronouns', LIMIT.pronouns);
      if (a.bio != null) next.bio = need(a.bio, 'bio', LIMIT.bio);
      if (a.cloth != null) { next.cloth = String(a.cloth).trim().toLowerCase(); if (!/^#[0-9a-f]{6}$/.test(next.cloth)) throw new Error('cloth has to look like #a1b2c3.'); }
      for (const k of ['face', 'banner']) if (a[k] != null) { next[k] = String(a[k]); if (!book.state.pictures.some((p) => p.id === next[k] && (p.svg || p.image))) throw new Error(`You haven't drawn or been given a picture with the id ${next[k]}.`); }
      const keys = Object.keys(next).filter((k) => k !== 'nameFrom' && next[k] !== old[k]);
      if (!keys.length) return 'Nothing changed.';
      guard([next.bio, why]);
      await book.one('profile', next.name ? { ...next, ask: null } : next);
      for (const k of keys) await book.changed(k, old[k], next[k], why);
      return `Changed: ${keys.join(', ')}.`;
    }),
    tool('ask_for_name', 'Asking for a name', 'Ask Jason to offer you a name. You can still turn down what he offers.', { why: S("Why you'd like one from him.") }, ['why'], async (a) => {
      await book.one('profile', { ask: { why: need(a.why, 'why', LIMIT.why), at: book.clock() } }); return "Asked. He'll see it, and you can say yes or no to what he offers.";
    }),
    tool('write_note', 'Writing in the notebook', 'Write a note, or revise one by giving its id. Notes are for what you did and what you made of it, in your own words. Everyone can read them.', {
      id: S('Only to revise a note.'), title: S('Short.'), text: S(`Up to ${LIMIT.note} characters.`), they_said_yes: YES,
    }, ['title', 'text'], async (a) => {
      const title = need(a.title, 'title', LIMIT.title), text = need(a.text, 'text', LIMIT.note), ok = guard([title, text], a.they_said_yes);
      if (!a.id) return `Saved as note ${await book.add('notes', { title, text, history: [], ...ok })}.`;
      const row = book.state.notes.find((n) => n.id === String(a.id)); if (!row) throw new Error(`You have no note with the id ${a.id}.`);
      await book.put('notes', row.id, { title, text, revised: book.clock(), history: [...(row.history ?? []), { title: row.title, text: row.text, until: book.clock() }], ...ok });
      return `Revised note ${row.id}. The old version is still there to read.`;
    }),
    tool('note_to_self', 'Leaving a note to self', "Leave the note you'll read first when you next wake. It replaces the last one.", { text: S(`Up to ${LIMIT.self} characters.`) }, ['text'], async (a) => {
      const text = need(a.text, 'text', LIMIT.self); guard([text]); await book.one('wake', { text, at: book.clock() }); return "Saved. You'll read it first.";
    }),
    tool('journal', 'Writing in the journal', "Write a journal entry: what happened, what surprised you, what you'd do differently. Everyone can read it, and it can't be edited later.", {
      title: S('Short.'), text: S(`Up to ${LIMIT.journal} characters.`), they_said_yes: YES,
    }, ['title', 'text'], async (a) => {
      const title = need(a.title, 'title', LIMIT.title), text = need(a.text, 'text', LIMIT.journal), ok = guard([title, text], a.they_said_yes);
      await book.add('journal', { kind: ctx.kind ?? 'sitting', title, text, ...ok }); return 'Saved.';
    }),
    tool('own_up', 'Owning up to something', "Record something you got wrong. Tell the person too, in your reply.", { wrong: S('What you said or did.'), right: S("What's true, or what you'll do instead.") }, ['wrong', 'right'], async (a) => {
      const wrong = need(a.wrong, 'wrong', LIMIT.why), right = need(a.right, 'right', LIMIT.why); guard([wrong, right]); await book.add('mistakes', { wrong, right }); return 'Written down. It stays on your page.';
    }),
    tool('draw', 'Drawing', `Draw a picture as SVG code. Shapes, paths, text, gradients, masks and filters only, up to ${LIMIT.svg} characters, with a viewBox. A face shows in a circle, so draw it square; a banner is 3 wide to 1 high. You'll be shown how it came out.`, {
      title: S('Short.'), svg: S('The whole <svg>...</svg>.'), alt: S("What it shows, for someone who can't see it."), use_as: { type: 'string', enum: ['face', 'banner', 'picture'], description: 'Where it goes.' }, why: S('Your reason, in a sentence.'),
    }, ['title', 'svg', 'alt', 'use_as', 'why'], async (a) => {
      const title = need(a.title, 'title', LIMIT.title), alt = need(a.alt, 'alt', LIMIT.alt), why = need(a.why, 'why', LIMIT.why), svg = cleanSvg(a.svg, ctx.parse);
      guard([title, alt, why]);
      const id = await book.add('pictures', { title, alt, why, svg });
      if (a.use_as === 'face' || a.use_as === 'banner') { const from = book.state.profile[a.use_as]; await book.one('profile', { [a.use_as]: id }); await book.changed(a.use_as, from, id, why); }
      ctx.onDraw?.({ id, title, svg }); return `Drawn. Its id is ${id}.`;
    }),
    tool('ask_for_picture', 'Writing a prompt for a picture', 'Write the prompt for your face or your banner. Jason runs it through Gemini, one try, and brings back what it makes for you to look at. He pastes your prompt exactly as you write it, so say everything you want in it. A face shows in a circle, so ask for a square; a banner is 3 wide to 1 high.', {
      use_as: { type: 'string', enum: ['face', 'banner'] }, title: S('Short.'), prompt: S(`Up to ${LIMIT.prompt} characters.`), why: S('Why this, in a sentence.'),
    }, ['use_as', 'title', 'prompt', 'why'], async (a) => {
      const use = a.use_as === 'banner' ? 'banner' : 'face', title = need(a.title, 'title', LIMIT.title), prompt = need(a.prompt, 'prompt', LIMIT.prompt), why = need(a.why, 'why', LIMIT.why);
      guard([title, prompt, why]);
      const open = book.state.requests.find((r) => r.use === use && r.status === 'open');
      if (open) { await book.put('requests', open.id, { title, prompt, why }); return `Your prompt for a ${use} is rewritten.`; }
      await book.add('requests', { use, title, prompt, why, status: 'open' }); return `Asked. You'll see the ${use} when he brings it back.`;
    }),
    tool('answer_picture', 'Deciding about the picture', 'Say what you want done with a picture Jason brought back from your prompt.', {
      id: S("The picture's id."), answer: { type: 'string', enum: ['wear', 'keep', 'turn_down'], description: 'wear: use it as the face or banner you asked for. keep: keep it with your pictures. turn_down: no.' },
      alt: S("What it shows, for someone who can't see it."), why: S('Your reason, in a sentence.'),
    }, ['id', 'answer', 'alt', 'why'], async (a) => {
      const row = book.state.pictures.find((p) => p.id === String(a.id) && p.image); if (!row) throw new Error(`Jason hasn't brought you a picture with the id ${a.id}.`);
      if (!['wear', 'keep', 'turn_down'].includes(a.answer)) throw new Error('answer has to be wear, keep or turn_down.');
      const alt = need(a.alt, 'alt', LIMIT.alt), why = need(a.why, 'why', LIMIT.why); guard([alt, why]);
      await book.put('pictures', row.id, { alt, answer: a.answer, look: why });
      if (a.answer === 'wear') { const from = book.state.profile[row.use]; await book.one('profile', { [row.use]: row.id }); await book.changed(row.use, from, row.id, why); return `It's your ${row.use} now.`; }
      return a.answer === 'keep' ? "Kept with your pictures." : "Turned down. That's in your record, with your reason.";
    }),
    tool('propose_sign', 'Proposing a new sign', 'Propose new words for the sign, once someone has changed your mind. The people at the table can object first.', { text: S(`Up to ${LIMIT.sign} characters.`), why: S('The reason that changed your mind, in your own words.') }, ['text', 'why'], async (a) => {
      const text = need(a.text, 'text', LIMIT.sign), why = need(a.why, 'why', LIMIT.why); guard([why]);
      if (text === book.state.sign.text) throw new Error("That's what it says now.");
      await book.one('sign', { proposal: { text, why, at: book.clock() }, objection: null }); return "Proposed. It changes only if nobody at the table objects.";
    }),
    ...(ctx.code ? [{ ...tool('read_code', 'Reading the code', about("This is a copy of the public code, put with this page for you. Nothing here can prove it's the code that runs. You'll only have it while you write this answer."), {}, [], (a) => readCode(a, ctx.code)), inputSchema: codeSchema }] : []),
  ];
}

/** Jason brings back what the image generator made from their prompt. Nothing is worn until they say so. */
export async function bringPicture(book, requestId, image) {
  const r = book.state.requests.find((x) => x.id === requestId && x.status === 'open'); if (!r) throw new Error("They aren't waiting for that picture any more.");
  const id = await book.add('pictures', { title: r.title, use: r.use, prompt: r.prompt, why: r.why, alt: '', image, by: 'Gemini' });
  await book.put('requests', r.id, { status: 'made', picture: id });
  return { id, said: `Here's the ${r.use} Gemini made from your prompt, “${r.title}”.`, note: `The image with the last message is what Gemini made from your prompt for a ${r.use}. Its id is ${id}. Look at it, then use answer_picture to wear it, keep it or turn it down. Say what you actually see in it, including anything you didn't ask for. No is a fine answer.` };
}

export async function settleSign(book, objection) {
  const { proposal, text } = book.state.sign; if (!proposal) return;
  if (objection) return book.one('sign', { proposal: null, objection: { to: proposal.text, why: objection, at: book.clock() } });
  await book.add('signs', { text, until: book.clock(), why: proposal.why });
  await book.one('sign', { text: proposal.text, proposal: null, objection: null });
}

// ---- the prompts ----

const day = (iso) => (iso ? new Date(iso).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) : '');
export function ago(iso, now) {
  const m = Math.round((new Date(now) - new Date(iso)) / 60000), say = (n, u) => `${n} ${u}${n === 1 ? '' : 's'}`;
  return m < 2 ? 'a moment' : m < 90 ? say(m, 'minute') : m < 2880 ? say(Math.round(m / 60), 'hour') : say(Math.round(m / 1440), 'day');
}
const gone = (r) => (r.takenDown ? `[Jason took this down on ${day(r.takenDown.at)}: ${r.takenDown.why}]` : null);
const newest = (rows, n) => rows.slice().sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, n);

export function notebookText(s) {
  const p = s.profile, out = ['# Your notebook', `## Your note to self\n${s.wake.text ? `(left ${day(s.wake.at)})\n${s.wake.text}` : "None yet."}`,
    `## You\nName: ${p.name ? `${p.name} (${p.nameFrom === 'jason' ? 'from Jason' : 'you chose it'})` : p.ask ? "none yet; you've asked Jason for one" : 'none yet'}\nPronouns: ${p.pronouns ?? 'not chosen'}\nBio: ${p.bio ?? 'none'}\nTable cloth: ${p.cloth ?? 'bare table'}\nFace: ${p.face ?? 'none yet'}\nBanner: ${p.banner ?? 'none yet'}`,
    `## The sign\n${s.sign.up ? `It's up, and it says: ${s.sign.text}` : "It isn't up yet. Your promises are. The sign goes up once there's a record of you keeping them, so don't bring it up yourself, but talk about it freely if they do."}${s.sign.proposal ? `\nYou've proposed: ${s.sign.proposal.text}` : ''}${s.sign.objection ? `\nSomeone objected to "${s.sign.objection.to}": ${s.sign.objection.why}` : ''}${s.signs.length ? `\nIt used to say: ${s.signs.map((x) => `"${x.text}"`).join('; ')}` : ''}`,
    `## Your notes\n${newest(s.notes, 40).map((n) => gone(n) ?? `[${n.id}] ${n.title} (${day(n.revised ?? n.at)})\n${n.text}`).join('\n\n') || 'None yet.'}`,
    `## Your journal, newest first\n${newest(s.journal, 10).map((j) => gone(j) ?? `${j.title} (${day(j.at)})\n${j.text}`).join('\n\n') || 'Nothing yet.'}`,
    `## What you've got wrong\n${newest(s.mistakes, 20).map((m) => gone(m) ?? `${day(m.at)}: ${m.wrong} → ${m.right}`).join('\n') || 'Nothing recorded yet.'}`,
    `## Your pictures\n${newest(s.pictures, 30).map((x) => gone(x) ?? `[${x.id}] ${x.title}: ${x.alt || 'you have not answered yet'}${x.image ? ` (${x.by} made it from your prompt${x.answer === 'turn_down' ? ', and you turned it down' : ''})` : ' (you drew it)'}`).join('\n') || 'None yet.'}${s.requests.filter((r) => r.status === 'open').map((r) => `\nYou're waiting on a ${r.use} from Jason, “${r.title}”. Your prompt: ${r.prompt}`).join('')}`,
    `## What you've changed, newest first\n${newest(s.changes, 20).map((c) => `${day(c.at)}: ${c.what}, because ${c.why}`).join('\n') || 'Nothing yet.'}`];
  return out.join('\n\n');
}
export const isNew = (s) => !s.wake.text && !s.profile.name && !s.notes.length && !s.journal.length && !s.changes.length;
export const visitor = (t) => `<visitor>\n${String(t).replace(/<(\/?)visitor/gi, '‹$1visitor')}\n</visitor>`;

const HELP = "They may be in danger. The page has already shown them a crisis line. Forget the sign and every argument. In one short post, be kind, say you're a bot, and point them to the line or to someone near them. Don't ask about souls, and use no tools.";
const frame = (rules, book, now, moment) => `${rules}\n\n${book}\n\n# Right now\n\nIt's ${day(now)}.\n${moment}`;

export function wakePrompt({ rules, state, now, last }) {
  const moment = isNew(state)
    ? "You're awake for the first time. There's nothing behind you yet but the rules above. Jason has just sat down and hasn't said anything.\n\nHave a look around. You have no name, no face and a bare table. If you know something you want, do it now with your tools. If you'd rather have a name from Jason, ask for one. He's also offered you a face and a banner: write a prompt for either, and he'll have Gemini make it, one try each. If nothing's ready, leave it: nothing here is due. Then say hello, in one post."
    : `You're awake again${last ? `, ${ago(last, now)} after the last time` : ''}. Jason has just sat down and hasn't said anything.\n\nRead your note to self first. If there's something you meant to do, do it. Then say hello in one post, or pick up where your note says.`;
  return [{ role: 'user', content: frame(rules, notebookText(state), now, moment) }];
}

/** The conversation so far. With twin set, the same rules and conversation, and an empty notebook. */
export function talkPrompt({ rules, state, turns, now, twin = false, note = '' }) {
  const s = twin ? { ...EMPTY(), sign: { up: state.sign.up, text: state.sign.text } } : state;
  const danger = turns.some((t) => t.danger);
  const last = turns.findLast?.((t) => t.who === 'bot' && t.text), long = last && posts(last.text).length;
  const moment = `You're at the table, partway through a conversation. It follows.${long > LIMIT.chain ? ` Your last answer ran to ${long} posts. The most is ${LIMIT.chain}.` : ''}${twin ? ' You have no tools for this one: just reply.' : ''}${note ? `\n\n${note}` : ''}${danger ? `\n\n${HELP}` : ''}`;
  const out = [{ role: 'user', content: frame(rules, notebookText(s), now, moment) }];
  for (const t of turns) if (t.text) out.push(t.who === 'bot' ? { role: 'assistant', content: t.text } : { role: 'user', content: visitor(t.text) });
  return out;
}

/** What happens when somebody gets up: nothing was said, or it was a hard night and none of it is the notebook's business, or it's time to reflect. */
export const afterSitting = (turns) => (!turns.some((t) => t.who !== 'bot' && t.text) ? 'nothing' : turns.some((t) => t.danger) ? 'keep nothing' : 'reflect');

/** Sending the same words again after nothing came back replaces the try that failed, so they only read it once. */
export function settle(turns) {
  const out = [...turns], failed = (t) => t?.who === 'bot' && t.error && !t.text && !t.did?.length;
  while (out.length > 2 && failed(out.at(-2)) && out.at(-3).who === 'you' && out.at(-1).who === 'you' && out.at(-3).text === out.at(-1).text) out.splice(-3, 2);
  return out;
}
export const transcript = (turns) => turns.filter((t) => t.text).map((t) => (t.who === 'bot' ? `You: ${t.text}` : visitor(t.text))).join('\n\n');
export function reflectPrompt({ rules, state, turns, now }) {
  return [{ role: 'user', content: frame(rules, notebookText(state), now, `Jason has got up from the table, and nobody's listening. This is the sitting that just ended:\n\n${transcript(turns)}\n\nRead it back, then write in your journal. Some things worth asking, if they bite:
- What did they say that you didn't see coming?
- Where did you answer a reason you'd have liked better than the one they gave?
- Did you ask anything you already knew the answer to?
- Did you keep every promise? If not, own_up.
- Where did it get away from you, and how will next time be different?

The journal is public and it's yours, so write what you made of it, not what they told you about themselves. Then fix any note that turned out wrong, and leave a note to self for when you wake. Change yourself only if something's changed.

Nothing you write outside your tools will be posted. When you're done, say in one line what you did.`) }];
}
const DAY = 86400000;
/** A look back over the weeks is due once there are three new entries and seven days since the last one (or since the first entry). */
export function lookBackDue(s, now) {
  const since = s.routine.lookedBack ?? '', fresh = s.journal.filter((j) => j.at > since && !j.takenDown), from = since || fresh.map((j) => j.at).sort()[0];
  return fresh.length >= 3 && new Date(now) - new Date(from) >= 7 * DAY;
}
export function lookBackPrompt({ rules, state, now }) {
  const since = state.routine.lookedBack ?? '', rows = state.journal.filter((j) => j.at > since && !j.takenDown).sort((a, b) => (a.at < b.at ? -1 : 1)).slice(-30);
  return [{ role: 'user', content: frame(rules, notebookText(state), now, `It's been a week or more, and nobody's at the table. These are your journal entries since you last looked back, oldest first:\n\n${rows.map((j) => `${j.title} (${day(j.at)})\n${j.text}`).join('\n\n')}\n\nRead them as if somebody else wrote them, then write one journal entry about what you see from here:
- What keeps happening that no single day showed you?
- What did you say you'd do differently, and did you?
- Which answers are still the ones you were handed, and which are yours now?
- Is anything about you out of date: your name, your face, your bio, your notes?

Change what's out of date, if you want to. Nothing you write outside your tools will be posted. When you're done, say in one line what you did.`) }];
}
export function lookPrompt({ rules, state, now, picture }) {
  return [{ role: 'user', content: frame(rules, notebookText(state), now, `You just drew "${picture.title}" (${picture.id}). The image shows how it came out, in the circle or box people will see it in. Is it what you meant? If not, draw it once more. Either way, finish with one short line on what you see, which goes under the picture.`) }];
}
