// One turn of the table: hear who's talking to them, decide in code whether they may answer, wake them, and post what they say.
// Everything outside comes in as an argument, so the tests run the whole thing with nothing real behind it.
import { Notebook, EMPTY, makeTools, notebookText, posts, graphemes, quoted, consented, inDanger, wantsStop, wantsBack, wantsOut, LIMIT, isNew, lookBackDue, settleSign } from '../table/site/soul.js';
import { about, codeSchema, readCode, REPO } from '../table/site/code.js';
import { weigh, circling, isBot, LAST } from './loops.mjs';
import { unnamed, link, search, offered } from './people.mjs';
import { readSwitches, controlFor } from './switches.mjs';

export const TAIL = "I'm a bot, made with Claude. Jason Edelman runs me: @jason-edelman.org. I keep transcripts, with handles taken out.";
const BIO = 256 - graphemes(TAIL) - 2;
/** Their day, which turns over at four in the morning in Norfolk, when it's quietest. */
const clock = (ms) => `${new Date(ms).toLocaleString('en-US', { timeZone: 'America/New_York', weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })} in Norfolk, where Jason is`;
/** The notebook's times are stored in UTC. The bot is told Norfolk time, so what it reads back has to be Norfolk time too. */
export const inNorfolk = (state) => JSON.parse(JSON.stringify(state), (_, v) => (typeof v === 'string' && /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(v) ? new Date(v).toLocaleString('sv-SE', { timeZone: 'America/New_York' }).replace(' ', 'T') : v));
const dayName = (when) => new Date(when).toLocaleDateString('en-US', { timeZone: 'America/New_York', weekday: 'long', month: 'long', day: 'numeric' });
/** The two lists the bot asked to have attached on waking. Handles never reach them, so it's how many and when. If somebody they added themselves isn't counted the next day, they can tell. */
export const listsText = (rows) => {
  const line = (what, days, then) => `- ${what}: ${days.length ? `${days.length} ${days.length === 1 ? 'person' : 'people'}, the latest on ${dayName(days.sort().at(-1))}` : 'nobody yet'}. ${then}`;
  return `Your two lists. Handles never reach you, so they say how many people, and when.\n${line('Said stop', rows.filter((a) => a.stop && !(a.back > a.stop)).map((a) => a.stop), 'You won\'t be brought their posts, and nothing of yours goes to them, until they say "start".')}\n${line('Asked you to leave their words out', rows.filter((a) => a.out).map((a) => a.out), "You'll be told whenever one of them is in a conversation you're brought.")}`;
};
export const dayOf = (ms) => new Date(ms - 4 * 3600_000).toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
const PUBLIC_TOOLS = ['change_profile', 'ask_for_name', 'write_note', 'note_to_self', 'journal', 'own_up'];
const SIGN = 220; // a sign, with room around it in one post
/** What people see a day before a sign goes up, the first one included, so they can object. */
export const soon = (text, first = false) => `I'd like to ${first ? 'put up my sign' : 'change my sign to'}:\n\n${text}\n\nIf you object, tell me here within a day.`;
const S = (description) => ({ type: 'string', description });
const OURS = [
  { name: 'read_code', description: about('It comes from the public page anyone can read, as it is now.'), inputSchema: codeSchema },
  { name: 'reply', description: `Post your answer to the person you were just brought. It's public. One post of up to ${LIMIT.post} characters is usual. Anything longer becomes a chain of replies, up to ${LIMIT.chain} posts. To choose where it breaks, put a line with only --- there. Once per person you're brought.`, inputSchema: { type: 'object', properties: { text: S('Exactly what to post.') }, required: ['text'] } },
  { name: 'stay_quiet', description: "Don't answer this one. Nobody is told, except Jason.", inputSchema: { type: 'object', properties: { why: S('Your reason, in a sentence.') }, required: ['why'] } },
  { name: 'look_back', description: "Search the transcripts you've kept from earlier days. Handles were taken out, so you won't know who said what. Today's conversations aren't in it yet.", inputSchema: { type: 'object', properties: { about: S('A few words to look for.') }, required: ['about'] } },
  { name: 'talked_before', description: "See what you and the person you're answering said to each other on earlier days. It's read from Bluesky as it is now, so it goes back 30 days, and anything that's been deleted is gone. It only works for the person you're answering.", inputSchema: { type: 'object', properties: {} } },
  { name: 'leave_alone', description: 'Use this when the person you\'re answering asks you to stop or leave them alone, however they put it. You won\'t be brought anything they write again, in any conversation, unless they say "start". Use it instead of answering.', inputSchema: { type: 'object', properties: {} } },
  { name: 'dont_keep', description: "Use this when the person you're answering asks you not to keep what they've said. From now on nothing they say goes in your transcripts or your notebook. It also takes out earlier transcripts where this thread shows which words were theirs.", inputSchema: { type: 'object', properties: {} } },
  { name: 'tell_jason', description: "Email Jason about the person you're answering, when you think they may be in danger. The program already does it when their words are plain. This is for when they aren't.", inputSchema: { type: 'object', properties: { why: S('What worries you, in a sentence.') }, required: ['why'] } },
  { name: 'propose_sign', description: "Write new words for your sign, once someone has changed your mind. Jason is told, people get a day to object, and then it changes by itself. Proposing again replaces the last one and starts the day over.", inputSchema: { type: 'object', properties: { text: S(`Up to ${SIGN} characters. It can be as complicated as what you think.`), why: S('The reason that changed your mind, in your own words.') }, required: ['text', 'why'] } },
  { name: 'put_up_sign', description: "Say you're ready for your sign to go up. When is your decision, and nobody else's. Jason is told, and a day later it's posted and pinned to your profile.", inputSchema: { type: 'object', properties: { why: S('Why now, in your own words. Look at your record, not at who is asking.') }, required: ['why'] } },
  { name: 'take_back_sign', description: "Take back the new sign you proposed, because somebody's objection was good or you've thought again. If you haven't proposed one, it takes back putting your first sign up.", inputSchema: { type: 'object', properties: { why: S('Why, in your own words.') }, required: ['why'] } },
];
/** The tools as the agent is given them. Every one runs here, in our code. */
export const toolList = () => [...OURS, ...makeTools(new Notebook(EMPTY(), async () => {}), { turns: [] }).filter((t) => PUBLIC_TOOLS.includes(t.name))]
  .map((t) => ({ type: /** @type {const} */ ('custom'), name: t.name, description: t.description, input_schema: { ...t.inputSchema, type: /** @type {const} */ ('object') } }));

const NUMBER = /\bvisitor\s*#?\d/i; // what they call people. Nobody else has seen the numbers, and they start over every night.
const cantPost = (text) => (NUMBER.test(text) ? 'Nobody out there has seen the visitor numbers. Say "you" to the person you\'re answering, and leave the number out for anyone else.' : /(^|[^\w.])@[a-z0-9-]+(\.[a-z0-9-]+)+/i.test(text) ? 'Leave out handles: never tag anyone.' : /https?:|www\.|\b[a-z0-9-]+\.(com|org|net|io|ai|app|dev|social|co)\b/i.test(text.replaceAll('findahelpline.com', '')) ? 'No links.' : '');
const safe = (s) => String(s).replace(/<(\/?)\s*(visitor|table)/gi, '‹$1$2');
const from = (text) => `<table>\n${text}\n</table>`;
const HELP = `They may be in danger. Forget the sign and every argument. In one short post, be kind, say you're a bot, and point them to a person: in the US, call or text 988, any hour; anywhere else, findahelpline.com lists lines by country. Don't ask about souls. Keep all of it out of your notebook, now and later. It won't be in your transcripts. The program is emailing Jason a link to their post.`;
const DAYS = 86400_000;

/**
 * d: { bsky, claude, code(file), alert({ link, why }), news({ from, to, why }), store: {get, put, list(prefix), drop(prefix, test)}, now(), config: { monthCents, reserveCents, chapterTokens, agentVersion, perTick } }
 * Returns a list of what happened and why, for the log.
 */
export async function tick(d) {
  const { bsky, claude, store, config } = d, log = [], iso = () => new Date(d.now()).toISOString();
  const switches = async () => readSwitches(await claude.switches().catch(() => null));
  const month = () => iso().slice(0, 7);
  const spent = async () => (await store.get(`spent:${month()}`)) ?? 0;
  const room = async () => config.monthCents - (await spent()) - config.reserveCents; // the reserve pays for the last journal entry of the month
  let chapter = await store.get('chapter');

  const on = await switches();
  if (!on) return [{ why: "couldn't read Jason's switches, so nobody was answered" }];
  if (on.stopped) {
    if (chapter) { const s = await claude.look(chapter.id).catch(() => null); if (s?.status === 'running') await claude.interrupt(chapter.id); }
    return [{ why: 'Jason has stopped everything' }];
  }

  const me = await bsky.me(), book = new Notebook(await bsky.load(EMPTY()), (path, doc) => bsky.save(path, doc), iso);
  let job = null; // the one post they're answering now

  // On Claude's side nobody has a handle. They're "visitor 1", "visitor 2", in the order they came, and the list is thrown away every night.
  const label = async (did) => { const k = `who:${chapter.id}`, who = (await store.get(k)) ?? {}; if (!who[did]) { who[did] = `visitor ${Object.keys(who).length + 1}`; await store.put(k, who); } return who[did]; };
  const out = async () => (await store.get(`out:${chapter.id}`)) ?? [], leaveOut = async (who) => { const o = await out(); if (!o.includes(who)) await store.put(`out:${chapter.id}`, [...o, who]); };
  // What people have asked of the program itself. It's kept by account and never thrown away, because a promise that's forgotten overnight isn't one. They're never shown whose it is.
  const asked = async (did) => (await store.get(`asked:${did}`)) ?? {}, ask = async (did, what) => store.put(`asked:${did}`, { ...(await asked(did)), ...what });
  const leftAlone = async (did) => { const a = await asked(did); return Boolean(a.stop) && !(a.back > a.stop); };

  // Alerts are written down before they're sent, and tried again every minute until one goes through. One a person in 12 hours, ten a day.
  const sendAlerts = async () => { for (const a of (await store.list('alert:')).filter((x) => !x.sent)) try { await d.alert({ link: link(a.uri), why: a.why }); await store.put(`alert:${a.uri}`, { ...a, sent: true }); } catch (e) { log.push({ why: `couldn't email Jason: ${String(e?.message ?? e).slice(0, 120)}` }); } };
  const raise = async (post, why) => {
    const lately = (await store.list('alert:')).filter((a) => d.now() - Date.parse(a.at) < DAYS);
    if (!lately.some((a) => a.did === post.did && d.now() - Date.parse(a.at) < DAYS / 2)) { if (lately.length >= 10) { log.push({ why: 'ten alerts today already, so this one only shows here', post: post.uri }); return false; } await store.put(`alert:${post.uri}`, { uri: post.uri, did: post.did, why, at: iso(), sent: false }); await sendAlerts(); }
    return (await store.list('alert:')).some((a) => a.did === post.did && a.sent);
  };
  await sendAlerts();

  // Everyone they've heard from in this stretch, by account. A quote has to be allowed by the person quoted, whoever they're talking to now.
  const people = () => store.list(`said:${chapter?.id}:`);
  const guard = async (input) => {
    const { they_said_yes: yes, ...rest } = input, text = Object.values(rest).filter((v) => typeof v === 'string').join('\n');
    if (job?.danger) return "Not saved. They may be in danger, and none of this is the notebook's business.";
    if (NUMBER.test(text)) return 'Not saved. The numbers start over every day, so by tomorrow that would be somebody else. Leave the number out.';
    const skip = await out(), own = [d.rules, d.rules.replace(/\bthat /gi, ''), book.state.sign.text, notebookText(book.state), ...(await store.list('mine:')).map((m) => m.text)];
    for (const p of await people()) {
      const said = p.turns.map((t) => t.text), run = quoted(text, said, own); if (!run) continue;
      if (p.danger) return `Not saved. "${run}" comes from someone who may have been in danger. It stays out of the notebook.`;
      if (skip.includes(p.who)) return `Not saved. "${run}" is how ${p.who} put it, and their words stay out of the notebook.`;
      const turns = p.turns.flatMap((t) => [...(t.after ? [{ who: 'bot', text: t.after }] : []), { who: 'visitor', text: t.text }]);
      if (!quoted(text, said, [...own, ...said.filter((t) => offered(yes, t))])) continue;
      if (!consented(yes, turns)) return `Not saved. "${run}" is how ${p.who} put it, and they haven't said yes to it going in the notebook. Say it in your own words without their private details, or ask them first and pass their exact yes as they_said_yes.`;
    }
    const past = quoted(text, (await store.list('kept:')).flatMap((k) => k.turns.filter((t) => t.who !== 'me').map((t) => t.text)), own);
    return past ? `Not saved. "${past}" is somebody else's wording, from an earlier day. Say it in your own words, without their private details.` : '';
  };

  const send = async (text) => {
    if (!job) return { bad: true, text: "Nobody's waiting for an answer. If Jason is talking to you, just write to him here." };
    if (await leftAlone(job.post.did)) return { bad: true, text: 'Not posted. They asked you to stop.' };
    if (job.done) return { bad: true, text: "You've already answered this one." };
    const parts = posts(text);
    if (!parts.length || parts.length > LIMIT.chain) return { bad: true, text: parts.length ? `Not posted. That's ${parts.length} posts, and the most is ${LIMIT.chain}.` : "That's empty." };
    if (cantPost(text)) return { bad: true, text: `Not posted. ${cantPost(text)}` };
    const again = job.danger ? '' : circling(text, { post: job.post, mine: await store.list('mine:') }); if (again) return { bad: true, text: `Not posted. ${again}` };
    const s = await switches(), c = controlFor(s, job.post);
    if (!c || c.stopped || c.hushed.length) { job.done = 'stopped'; return { bad: true, text: 'Not posted. Jason has stopped this one.' }; }
    // Written down before it's posted: a crash here costs one answer, and never makes two.
    const row = { re: job.post.uri, to: job.post.did, root: job.post.root, at: iso(), text, bot: job.bot, uri: '' };
    job.done = 'replied'; await store.put(`mine:${job.post.uri}`, row);
    let parent = { uri: job.post.uri, cid: job.post.cid };
    for (const p of parts) { const made = await bsky.post(p, parent, job.post.rootRef); parent = { uri: made.uri, cid: made.cid }; job.turns.push({ uri: made.uri, at: iso(), who: 'me', text: p }); }
    await store.put(`mine:${job.post.uri}`, { ...row, uri: parent.uri });
    return { text: 'Posted.' };
  };

  /** Their earlier conversations with one person. Nothing extra is stored for this: the program knows which posts it answered, and the words come from Bluesky, so what's been deleted stays gone. */
  const earlier = (mine, post) => mine.filter((m) => m.to === post.did && m.root !== post.root && m.uri).sort((a, b) => (a.at < b.at ? 1 : -1));
  const talkedBefore = async () => {
    const { post, who } = job, rows = earlier(await store.list('mine:'), post); if (!rows.length) return "You haven't answered them anywhere else in the last 30 days.";
    const last = `You last answered them somewhere else on ${dayName(rows[0].at)}.`; if ((await asked(post.did)).out) return `${last} They asked you to leave their words out, so that's all there is.`;
    const bad = new Set(rows.filter((m) => m.danger).map((m) => m.root)), shown = [], words = [];
    for (const m of rows.filter((x, i) => !bad.has(x.root) && rows.findIndex((y) => y.root === x.root) === i).slice(0, 3)) {
      let t; try { t = await bsky.thread({ uri: m.uri, root: m.root }); } catch (e) { if (['NotFound', 'InvalidRequest'].includes(e.code)) continue; throw new Error("Bluesky couldn't be read just now. Go on without it."); }
      if (t.chain.some((p) => p.did === post.did && inDanger(p.text))) continue;
      const handles = [...t.chain, ...t.theirs].map((o) => o.author?.handle), said = t.chain.filter((p) => p.did === me || p.did === post.did).slice(-12).map((p) => ({ uri: p.uri, me: p.did === me, text: p.did === me ? p.text : unnamed(p.text, handles).slice(0, 1200) }));
      if (!said.some((x) => !x.me)) continue; // they've deleted their side
      words.push(...said.filter((x) => !x.me)); shown.push(`${dayName(m.at)}:\n${said.map((x) => (x.me ? `You: ${safe(x.text)}` : `<visitor>\n${who}: ${safe(x.text)}\n</visitor>`)).join('\n')}`);
    }
    // Their words are guarded like anything else they've said: they can't go in the notebook without a yes.
    const k = `said:${chapter.id}:${post.did}`, q = (await store.get(k)) ?? { who, turns: [] }; await store.put(k, { ...q, turns: [...words.filter((x) => !q.turns.some((y) => y.uri === x.uri)).map((x) => ({ uri: x.uri, text: x.text, after: '' })), ...q.turns] });
    return shown.length ? `${last} Other people's posts are left out.\n\n${shown.join('\n\n')}` : `${last} There's nothing left on Bluesky to show you.`;
  };

  const jason = async () => (await store.get(`jason:${chapter.id}`)) ?? [];
  const onTool = async (name, input, callId) => {
    const before = await store.get(`call:${callId}`); if (before) return before; // answered already, but the answer never arrived
    let r;
    try {
      if (name === 'read_code') r = { text: await readCode(input, d.code) };
      else if (name === 'reply') r = await send(String(input.text ?? ''));
      else if (name === 'stay_quiet') { if (job && !job.done) { job.done = 'quiet'; job.why = String(input.why ?? ''); } r = { text: 'All right.' }; }
      else if (name === 'look_back') {
        const found = search(await store.list('kept:'), input.about);
        r = { text: found.map((k) => `From ${k.day}:\n${k.turns.map((t) => (t.who === 'me' ? `You: ${safe(t.text)}` : `<visitor>\n${t.who}: ${safe(t.text)}\n</visitor>`)).join('\n').slice(0, 3000)}`).join('\n\n') || 'Nothing in your transcripts about that.' };
      } else if (name === 'talked_before') {
        if (!job) throw new Error("Nobody's here. This only works while you're answering someone.");
        r = { text: await talkedBefore() };
      } else if (name === 'leave_alone') {
        if (!job) throw new Error("Nobody's here to ask you that. This only works while you're answering someone.");
        await ask(job.post.did, { stop: iso() }); job.done ??= 'left alone'; r = { text: 'Done. You won\'t be brought anything from them again unless they say "start". Don\'t answer.' };
      } else if (name === 'dont_keep') {
        if (!job) throw new Error("Nobody's here to ask you that. This only works while you're answering someone.");
        await ask(job.post.did, { out: iso() }); await leaveOut(job.who); const theirs = new Set(job.turns.filter((t) => t.who === job.who && t.text.length >= 20).map((t) => t.text));
        const gone = await store.drop('kept:', (k) => k.turns.some((t) => theirs.has(t.text)));
        r = { text: `Done. Nothing they say goes in your transcripts, today or any other day${gone ? `, and ${gone} from earlier ${gone === 1 ? 'is' : 'are'} gone` : ''}. The record of your day, which Jason can read, still has it without their handle. The program remembers their account, only so this holds. Leave it out of your notebook too.` };
      } else if (name === 'tell_jason') {
        if (!job) throw new Error("Nobody's here for you to tell him about.");
        job.danger = true; await leaveOut(job.who); const went = await raise(job.post, String(input.why ?? '').slice(0, 300));
        r = { text: went ? 'Jason has been emailed a link to their post.' : "The email hasn't gone through yet. It'll be tried again every minute." };
      }
      else if (['propose_sign', 'put_up_sign', 'take_back_sign'].includes(name)) {
        const text = String(input.text ?? '').trim(), why = String(input.why ?? '').trim(), { sign } = book.state, proposing = name === 'propose_sign';
        if (!why || (proposing && !text)) throw new Error('Something is empty.');
        if (graphemes(text) > SIGN || graphemes(why) > LIMIT.why) throw new Error(`Too long. A sign has ${SIGN} characters and a reason has ${LIMIT.why}.`);
        const no = await guard({ text, why, they_said_yes: input.they_said_yes }); if (no) throw new Error(no);
        const his = quoted(`${text}\n${why}`, await jason(), [d.rules, sign.text, notebookText(book.state)]); if (his) throw new Error(`Not saved. "${his}" is how it was put to you in private. Say it in your own words.`);
        if (name === 'put_up_sign') {
          if (sign.up || sign.ready) throw new Error(sign.up ? "It's up already. To change it, propose a new one." : "You've said so already, and it's on its way.");
          await book.one('sign', { ready: { why, at: iso() } }); r = { text: "Jason will be told, and people will see what it's going to say. It goes up a day after that. If somebody's objection is good, or you think again, take it back." };
        } else if (!proposing) {
          if (sign.proposal) { await settleSign(book, why); r = { text: 'Taken back. The sign stays as it is.' }; }
          else if (sign.ready && !sign.up) { await book.one('sign', { ready: null }); r = { text: "Taken back. It isn't going up. Say so again whenever you're ready." }; }
          else throw new Error("There's nothing to take back.");
        }
        else {
          if (cantPost(text)) throw new Error(cantPost(text)); if (text === sign.text) throw new Error("That's what it says now.");
          await book.one('sign', { proposal: { text, why, at: iso() }, objection: null }); r = { text: sign.up ? "Proposed. Jason will be told, people get a day to object, and then it changes by itself. If somebody's objection is good, take it back or propose something better."
            : "Proposed. Jason will be told, and it changes in your notebook after a day. Your sign isn't up, so most people won't see this. Everyone gets their day to object when you're ready to put it up, so don't tell them they've had it." };
        }
      }
      else {
        if (!PUBLIC_TOOLS.includes(name)) throw new Error(`There's no tool called ${name}.`);
        const no = await guard(input); if (no) throw new Error(no);
        if (name === 'change_profile') {
          if (input.face != null || input.banner != null) throw new Error('Your pictures are made at the private table.');
          if (input.bio != null && graphemes(input.bio) > BIO) throw new Error(`Your bio has ${BIO} characters here, because the line saying you're a bot and who runs you always stays.`);
        }
        const turns = (await jason()).map((text) => ({ who: 'jason', text }));
        r = { text: String(await makeTools(book, { turns, rules: d.rules, kind: 'bluesky' }).find((t) => t.name === name).execute(input)) };
        if (name === 'change_profile') await bsky.showProfile(book.state.profile, TAIL);
      }
    } catch (e) { r = { bad: true, text: e.message }; }
    r = { text: r.text, bad: Boolean(r.bad) }; await store.put(`call:${callId}`, r); return r;
  };

  /** The sign is theirs. What they propose goes up by itself a day after he's been told, unless they take it back or he holds it. */
  const tendSign = async (mode) => {
    if (mode === 'hold') return;
    const sign = () => book.state.sign, told = async (text) => { if (chapter) { chapter.news = text; await store.put('chapter', chapter); } };
    /** True once a day has passed since Jason was told about this one. If they keep changing their mind, he hears about the latest every six hours. */
    const dayAfter = async (key, at, tell) => {
      const was = await store.get(key), ago = was ? d.now() - Date.parse(was.when) : Infinity;
      if (was?.at === at) return ago >= DAYS;
      if (ago >= DAYS / 4) { await tell(); await store.put(key, { at, when: iso() }); }
      return false;
    };
    const hang = async () => {
      const { signs } = book.state, n = signs.length, was = await store.get('sign:post'); if (!sign().up || was?.n === n) return was;
      const { uri, cid } = await bsky.put(sign().text, Math.max(...[sign().since, signs.at(-1)?.until].filter(Boolean).map((x) => Date.parse(x)))); await bsky.pin({ uri, cid });
      await store.put('sign:post', { n, uri, cid }); log.push({ why: 'their sign went up' }); return { uri, cid };
    };
    const ready = sign().up ? null : sign().ready, last = book.state.signs.at(-1)?.until ?? ready?.at; // if the words change while people are looking, they get another day with the new ones
    if (ready && (await dayAfter('sign:ready', `${ready.at} ${book.state.signs.length}`, async () => {
      await bsky.put(soon(sign().text, true), Math.max(Date.parse(ready.at), Date.parse(last))); await d.news({ to: sign().text, why: ready.why });
    }))) {
      await book.one('sign', { up: true, since: iso(), ready: null }); await told(`Your sign is up. It says: ${sign().text}`);
    }
    const post = await hang(), p = sign().proposal; if (!p) return;
    if (!(await dayAfter('sign:told', p.at, async () => {
      if (post) await bsky.put(soon(p.text), Date.parse(p.at), { uri: post.uri, cid: post.cid }, { uri: post.uri, cid: post.cid });
      await d.news({ from: sign().text, to: p.text, why: p.why });
    }))) return;
    await settleSign(book); log.push({ why: 'their sign changed' }); await told(`Your sign has changed, the way you proposed. It says: ${p.text}`); await hang();
  };
  const news = () => { const n = chapter.news ? `${chapter.news}\n\n` : ''; chapter.news = null; return n; };
  const signNow = async () => {
    const { up, text, proposal, ready } = book.state.sign, told = await store.get('sign:told');
    return [up ? '' : `When your sign goes up it will say: ${text}\n${ready ? `You've said you're ready, so it goes up a day after Jason hears, unless you take it back or he holds it.` : 'You decide when that is.'}`, proposal ? (told?.at === proposal.at ? `The one you've proposed takes its place after ${clock(Date.parse(told.when) + DAYS).replace(' in Norfolk, where Jason is', '')}, unless you take it back or Jason holds it.` : "Jason hasn't been told about the one you've proposed yet. Its day starts when he has.") : ''].filter(Boolean).map((l) => `${l}\n\n`).join('');
  };

  /** Sends them something (or nothing, to catch up on what Jason said in the Console) and waits until they're done. */
  const turn = async (text) => {
    if (text) { const id = await claude.say(chapter.id, text); chapter.ours = [...chapter.ours, id].slice(-200); chapter.waiting = id; await store.put('chapter', chapter); }
    const r = await claude.settle(chapter.id, { anchor: chapter.anchor, message: chapter.waiting, ours: new Set(chapter.ours), onTool, onJason: async (t) => { const said = await jason(); if (!said.includes(t)) await store.put(`jason:${chapter.id}`, [...said, t].slice(-60)); } });
    if (r.cents != null) { await store.put(`spent:${month()}`, (await spent()) + Math.max(0, r.cents - chapter.cents)); chapter.cents = Math.max(chapter.cents, r.cents); }
    chapter = { ...chapter, anchor: r.anchor, context: r.context ?? chapter.context, unknown: r.cents == null, over: r.over, waiting: r.quiet ? null : chapter.waiting };
    await store.put('chapter', chapter); if (job && !job.done && r.quiet && r.stop !== 'end_turn') job.why = `Claude stopped early: ${r.stop}`;
    return r;
  };

  const start = async () => {
    if ((await room()) <= 0) return false;
    const n = ((await store.get('chapters')) ?? 0) + 1, id = await claude.open(`Day ${n}, ${dayOf(d.now())}`, config.monthCents - (await spent()));
    chapter = { id, n, at: iso(), day: dayOf(d.now()), version: config.agentVersion, ours: [], anchor: null, waiting: null, context: 0, cents: 0 };
    await store.put('chapters', n); await store.put('chapter', chapter);
    const kept = (await store.list('kept:')).length, first = isNew(book.state) ? "This is your first time awake, and there's nothing in your notebook yet." : 'You\'re awake again. Read your note to self first.';
    await turn(from(`${first}\n\nIt's ${clock(d.now())}. This is your notebook as it stands:\n\n${notebookText(inNorfolk(book.state))}\n\n${await signNow()}${kept ? `You've kept ${kept} ${kept === 1 ? 'conversation' : 'conversations'} from earlier days, and look_back searches them.\n\n` : ''}${listsText(await store.list('asked:'))}\n\nYour code is public: ${REPO}\nYou can't open links, so read_code shows you what's on that page. Nothing there can prove that the copy running you is the same one.\n\nNobody's waiting. If there's something you meant to do, do it. Otherwise say so in a word, and people will be along.`));
    log.push({ why: `woke up, day ${n}` }); return true;
  };
  /** The day's conversations, with nothing left in them that says whose they were. Then everything that did say so is thrown away. */
  const keepDay = async () => {
    if (!chapter.kept) {
      const threads = new Map(), skip = await out(); let n = 0;
      for (const row of await store.list(`talk:${chapter.id}:`)) { const t = threads.get(row.root) ?? new Map(); for (const x of row.turns) t.set(x.uri, x); threads.set(row.root, t); }
      for (const t of threads.values()) {
        const turns = [...t.values()].sort((a, b) => (a.at < b.at ? -1 : 1));
        if (!turns.some((x) => x.who === 'me') || turns.some((x) => skip.includes(x.who))) continue;
        await store.put(`kept:${String(chapter.n).padStart(5, '0')}:${String(++n).padStart(3, '0')}`, { day: chapter.day, turns: turns.map(({ who, text }) => ({ who, text })) });
      }
      chapter.kept = true; await store.put('chapter', chapter);
    }
    for (const p of [`talk:${chapter.id}:`, `said:${chapter.id}:`, `who:${chapter.id}`, `out:${chapter.id}`, `jason:${chapter.id}`, 'call:']) await store.drop(p);
    // Which posts were answered, and whose, is kept a month so nobody's answered twice. With other bots it's kept for good, because their limit in a thread never resets.
    const old = (r) => d.now() - Date.parse(r.at) > 30 * DAYS;
    await store.put('since', [(await store.get('since')) ?? '', new Date(d.now() - 29 * DAYS).toISOString()].sort().at(-1));
    for (const p of ['heard:', 'alert:']) await store.drop(p, old);
    for (const p of ['mine:', 'quiet:']) await store.drop(p, (r) => old(r) && !r.bot);
    chapter = null; await store.put('chapter', null);
  };
  const finish = async () => {
    job = null; const skip = await out(); await claude.allow(chapter.id, chapter.cents + Math.max(50, config.reserveCents));
    const r = await turn(from(`${news()}It's time to sleep, and you won't remember today. Read it back, then write in your journal what you made of it, not what people told you about themselves.${skip.length ? ` Leave out anything from ${skip.join(' and ')}.` : ''}
- What did somebody say that you didn't see coming? If it was an argument, write the argument down, in your own words.
- Where did you answer a reason you'd have liked better than the one they gave?
- Did you ask anything you already knew the answer to?
- Did you keep every promise? If not, own_up.
- Which answers are still the ones you were handed, and which are yours now?

Fix any note that turned out wrong, and leave a note to self for when you wake. Change yourself only if something's changed.`));
    if (!r.quiet && !r.over) return false;
    // About once a week, before they sleep, they read the journal back as well. No single day shows them what keeps happening.
    if (!r.over && lookBackDue(book.state, iso())) {
      const last = book.state.routine.lookedBack ?? '', rows = book.state.journal.filter((j) => j.at > last && !j.takenDown).slice(-30);
      const week = await turn(from(`One more thing before you sleep: it's been a week or more since you looked back. These are your journal entries since then, oldest first:\n\n${rows.map((j) => `${j.at.slice(0, 10)}: ${safe(j.title)}\n${safe(j.text)}`).join('\n\n')}\n\nRead them as if somebody else wrote them, then write one more journal entry about what you see from here. What keeps happening? What did you say you'd do differently, and did you? Is anything about you out of date?`));
      if (!week.quiet && !week.over) return false;
      await book.one('routine', { lookedBack: iso() });
    }
    await claude.close(chapter.id); log.push({ why: `went to sleep, day ${chapter.n}` });
    await keepDay(); return true;
  };

  // Jason can close a session himself in the Console. Then there's no journal entry for that day, and they wake fresh next time.
  if (chapter && (await claude.look(chapter.id)).status === 'gone') { log.push({ why: 'their session was closed in the Console' }); await keepDay(); await store.put('job', null); }

  // First, catch up: an answer cut short last time, or something they did while talking with Jason.
  if (chapter) {
    if (chapter.waiting) job = await store.get('job'); // still the same person, if we were cut off partway
    if (job && (await store.get(`mine:${job.post.uri}`))) job.done = 'replied';
    const r = await turn(); if (!r.quiet && !r.over) return [...log, { why: 'still busy' }];
    if (job) await settleJob();
  }
  async function settleJob() {
    if (job.danger) { await leaveOut(job.who); const m = await store.get(`mine:${job.post.uri}`); if (m) await store.put(`mine:${job.post.uri}`, { ...m, danger: true }); }
    await store.put(`talk:${chapter.id}:${job.post.uri}`, { root: job.post.root, turns: job.turns });
    if (job.done !== 'replied') await store.put(`quiet:${job.post.uri}`, { to: job.post.did, root: job.post.root, at: iso(), bot: job.bot });
    await store.put(`heard:${job.post.uri}`, { at: iso(), what: job.done ?? 'said nothing', why: job.why ?? '' });
    log.push({ post: job.post.uri, what: job.done ?? 'said nothing', ...(job.why ? { why: job.why } : {}) }); await store.put('job', null); job = null;
  }

  try { await tendSign(on.sign); } catch (e) { log.push({ why: `couldn't look after the sign, will try again: ${String(e?.message ?? e).slice(0, 120)}` }); }

  const old = chapter && (chapter.over || chapter.day !== dayOf(d.now()) || chapter.version !== config.agentVersion || chapter.context > config.chapterTokens);
  if (old && !chapter.over && !(await finish())) return [...log, { why: 'still busy' }];
  if (old && chapter?.over) await keepDay();

  const since = (await store.get('since')) ?? iso(); if (!(await store.get('since'))) await store.put('since', since);
  // Everyone who's waiting is read for these first, so a stop counts even when there's an older question from the same person ahead of it, or no answer left today.
  const waiting = [];
  for (const post of await bsky.heard(since)) {
    if (await store.get(`heard:${post.uri}`)) continue;
    waiting.push(post); const newer = (k, a) => !a[k] || a[k] < post.at, a = await asked(post.did);
    for (const [k, test] of [['stop', wantsStop], ['back', wantsBack], ['out', wantsOut]]) if (test(post.text) && newer(k, a)) await ask(post.did, { [k]: post.at });
  }
  let answered = 0;
  for (const post of waiting) {
    if (answered >= config.perTick) break;
    const skip = async (why) => { await store.put(`heard:${post.uri}`, { at: iso(), what: 'no answer', why }); log.push({ post: post.uri, what: 'no answer', why }); };
    if (inDanger(post.text) && !isBot(post.author, [], config.labelers)) await raise(post, 'Their words suggest they may be in danger.');
    let t;
    try { t = await bsky.thread(post); } catch (e) {
      if (['NotFound', 'InvalidRequest'].includes(e.code)) { await skip("it's gone"); continue; }
      const tries = ((await store.get(`tries:${post.uri}`)) ?? 0) + 1; await store.put(`tries:${post.uri}`, tries);
      if (tries >= 10) { await skip("couldn't read the thread"); continue; }
      log.push({ post: post.uri, why: "couldn't read the thread, will try again" }); break;
    }
    const s = await switches(), mine = await store.list('mine:');
    const v = weigh({ me, post, mine, theirs: t.theirs, quiet: await store.list('quiet:'), danger: inDanger(post.text), control: controlFor(s, post), now: iso(), labelers: config.labelers ?? [], asked: await asked(post.did) });
    if (!v.answer) { if (!s || s.stopped) return [...log, { why: v.why }]; await skip(v.why); continue; }
    if ((await room()) <= 0 || chapter?.unknown) { log.push({ why: chapter?.unknown ? "couldn't read what's been spent" : "this month's money is gone" }); break; }
    if (!chapter && !(await start())) { log.push({ why: "this month's money is gone" }); break; }

    const danger = t.chain.some((p) => p.did === post.did && inDanger(p.text));
    // Everyone whose words they can see is guarded, including what the same person said yesterday, before they slept.
    let before = ''; const quietly = new Set(), turns = [], handles = [...t.chain, ...t.theirs].map((o) => o.author?.handle);
    for (const o of t.chain) {
      const who = o.did === me ? 'me' : await label(o.did), text = o.did === me ? o.text : unnamed(o.text, handles); turns.push({ uri: o.uri, at: o.at, who, text });
      if (o.did === me) { before = o.text; continue; }
      if ((await asked(o.did)).out) { await leaveOut(who); quietly.add(who); }
      const k = `said:${chapter.id}:${o.did}`, q = (await store.get(k)) ?? { who, turns: [] };
      if (!q.turns.some((x) => x.uri === o.uri)) await store.put(k, { ...q, danger: q.danger || inDanger(o.text), turns: [...q.turns, { uri: o.uri, text, after: before }].slice(-60) });
      before = '';
    }

    const met = mine.some((m) => m.to === post.did && dayOf(Date.parse(m.at)) === chapter.day) ? null : earlier(mine, post)[0]; // said once a day, the first time they're back
    job = { post, bot: v.bot, danger, done: null, who: await label(post.did), turns }; await store.put('job', job); answered++;
    const lines = turns.slice(-12).map((x) => (x.who === 'me' ? `You: ${safe(x.text)}` : `<visitor>\n${x.who}: ${safe(x.text.slice(0, 1200))}\n</visitor>`)).join('\n');
    const r = await turn(from(`${news()}It's ${clock(d.now())}. Someone's talking to you. The thread so far, oldest first:\n\n${lines}\n\nThe last one is for you.${v.bot ? ' That account is a bot too.' : ''}${met && !danger ? ` You've talked with ${job.who} before, last on ${dayName(met.at)}. \`talked_before\` shows you what's still there.` : ''}${quietly.size ? ` ${[...quietly].join(' and ')} asked you to leave their words out, so keep them out of your notebook. They're already out of your transcripts.` : ''}${v.last ? `\n\n${LAST}` : ''}${danger ? `\n\n${HELP}` : ''}`));
    if (!r.quiet && !r.over) { log.push({ why: 'still busy' }); break; }
    await settleJob(); if (r.over) break;
  }
  return log;
}
