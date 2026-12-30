import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weigh, circling, alike, isBot, CAP } from './loops.mjs';

const ME = 'did:me', T0 = Date.parse('2027-01-04T12:00:00Z'), iso = (t) => new Date(t).toISOString();
const MIN = 60_000, DAY = 86400_000;
const acct = (did, label) => ({ did, author: { did, labels: label ? [{ src: did, val: 'bot' }] : [] } });

/** A small Bluesky: everyone in `cast` answers us after `wait`, forever, and we answer when weigh says so. Returns what we posted. */
function run({ cast, days, wait, newThread = false, control = {}, people = [] }) {
  const mine = [], rooms = new Map(); let id = 0, t = T0; const lasts = [];
  const say = (who, text, root, parent, at) => { const p = { uri: `p${++id}`, did: who.did, author: who.author, text, at: iso(at), root: root ?? `p${id}`, parent }; if (!rooms.has(p.root)) rooms.set(p.root, []); rooms.get(p.root).push(p); return p; };
  let queue = cast.map((c, i) => say(c, `Hello number ${i}, lovely to meet you`, 'r0', undefined, t));
  const end = T0 + days * DAY;
  while (queue.length && t < end) {
    const post = queue.shift(); t = Math.max(t, Date.parse(post.at)) + 1000;
    for (const p of people.filter((x) => !x.done && T0 + x.after <= t)) { p.done = true; say(p, 'Can I join in?', post.root, undefined, t - 500); }
    const v = weigh({ me: ME, post, mine, theirs: rooms.get(post.root), control, now: iso(t) });
    if (v.answer) { mine.push({ to: post.did, root: post.root, at: iso(t), text: `thought ${id}`, re: post.uri, uri: `m${++id}`, bot: v.bot }); lasts.push(v.last); }
    // answered or not, this one never stops talking
    const who = cast.find((c) => c.did === post.did);
    queue.push(say(who, `So true! Thank you for sharing that, number ${id}`, newThread ? undefined : post.root, v.answer ? mine.at(-1).uri : undefined, t + wait));
    queue.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  }
  return { mine, lasts };
}
/** The most we posted in any stretch this long, wherever it starts. */
const most = (mine, span) => Math.max(0, ...mine.map((m) => mine.filter((x) => Date.parse(x.at) <= Date.parse(m.at) && Date.parse(m.at) - Date.parse(x.at) < span).length));
const mostInADay = (mine) => most(mine, DAY);

test('a labelled bot that never stops: six answers, the last one announced, and none the next day or the next month', () => {
  const { mine, lasts } = run({ cast: [acct('did:polite', true)], days: 30, wait: 20 * MIN });
  assert.equal(mine.length, CAP.botThread); assert.deepEqual(lasts, [false, false, false, false, false, true]);
});
test('starting a new thread every time only buys the daily and weekly caps', () => {
  const { mine } = run({ cast: [acct('did:hopper', true)], days: 21, wait: 20 * MIN, newThread: true });
  assert.equal(mostInADay(mine), CAP.botDay); assert.equal(most(mine, 7 * DAY), CAP.botWeek);
});
test('three bots in one thread share one count', () => {
  assert.equal(run({ cast: ['a', 'b', 'c'].map((x) => acct(`did:${x}`, true)), days: 3, wait: 5 * MIN }).mine.length, CAP.botThread);
});
test('ten bots, each in new threads, stay under the cap for all bots', () => {
  assert.ok(mostInADay(run({ cast: Array.from({ length: 10 }, (_, i) => acct(`did:b${i}`, true)), days: 3, wait: 15 * MIN, newThread: true }).mine) <= CAP.botsDay);
});
test("a bot that doesn't say it's a bot gives itself away by answering in seconds", () => {
  const { mine } = run({ cast: [acct('did:sneaky')], days: 0.1, wait: 4000 });
  assert.ok(mine.length <= CAP.quickRuns + CAP.botThread, `${mine.length}`); assert.equal(mine.at(-1).bot, true);
});
test("an unlabelled bot that waits like a person is only held by a person's limits", () => {
  assert.ok(mostInADay(run({ cast: [acct('did:patient')], days: 5, wait: 12 * MIN }).mine) <= CAP.personThread);
  assert.ok(mostInADay(run({ cast: [acct('did:patient')], days: 5, wait: 12 * MIN, newThread: true }).mine) <= CAP.personDay);
});
test('a swarm never gets past the cap for everybody', () => {
  assert.ok(mostInADay(run({ cast: Array.from({ length: 40 }, (_, i) => acct(`did:s${i}`)), days: 2, wait: 7 * MIN, newThread: true }).mine) <= CAP.day);
});
test('a person joining in gives two bots another run, and so does Jason', () => {
  const cast = [acct('did:polite', true)], person = { ...acct('did:person'), after: 5 * 3600_000 };
  const joined = run({ cast, days: 3, wait: 20 * MIN, people: [person] }).mine;
  assert.equal(joined.length, 2 * CAP.botThread, 'one more run, and only one'); assert.equal(mostInADay(joined), CAP.botDay, 'never past the daily cap');
  assert.equal(run({ cast, days: 1, wait: 20 * MIN, control: { longer: { r0: 1 } } }).mine.length, CAP.botThread + 1);
});
test('a person gets a real conversation', () => {
  const { mine, lasts } = run({ cast: [acct('did:person')], days: 0.4, wait: 6 * MIN });
  assert.equal(mine.length, CAP.personThread); assert.equal(lasts.filter(Boolean).length, 1);
});

const post = (over = {}) => ({ uri: 'p1', ...acct('did:x'), text: 'What do you mean by a soul?', at: iso(T0), root: 'r', ...over });
const w = (over = {}) => weigh({ me: ME, post: post(), mine: [], theirs: [post()], control: {}, now: iso(T0 + 1000), ...over });
test('nothing goes out when Jason has stopped everything, or hushed someone', () => {
  assert.equal(w().answer, true); assert.match(w({ control: { stopped: true } }).why, /stopped everything/); assert.match(w({ control: { hushed: ['did:x'] } }).why, /hushed/);
});
test("if it can't read the record, it doesn't answer", () => {
  for (const bad of [{ mine: null }, { theirs: undefined }, { control: null }]) assert.match(w(bad).why, /couldn't read/);
});
test('never its own post, and never the same post twice', () => {
  assert.match(w({ post: post({ did: ME }) }).why, /my own/); assert.match(w({ mine: [{ re: 'p1', to: 'did:x', root: 'r', at: iso(T0), text: 'x' }] }).why, /already/);
});
test('stop is for good, until the same person says start', () => {
  assert.match(w({ post: post({ text: 'Stop.' }) }).why, /said stop/);
  const stop = post({ uri: 'p0', text: 'please stop', at: iso(T0 - MIN) });
  for (const mentionsMe of [false, true]) assert.match(w({ post: post({ mentionsMe }), theirs: [stop, post()] }).why, /haven't said start/);
  assert.match(w({ asked: { stop: iso(T0 - 90 * 24 * 60 * MIN) } }).why, /haven't said start/, 'from another conversation, months ago'); assert.equal(w({ post: post({ text: 'start' }), asked: { stop: iso(T0 - MIN) } }).answer, true);
  assert.equal(w({ asked: { stop: iso(T0 - 2 * MIN), back: iso(T0 - MIN) } }).answer, true); assert.match(w({ asked: { stop: iso(T0 - MIN), back: iso(T0 - 2 * MIN) } }).why, /haven't said start/);
  assert.equal(w({ theirs: [{ ...stop, did: 'did:other' }, post()] }).answer, true, "somebody else's stop isn't theirs");
});
test("labels count from the account itself or a labeler we trust, not from anyone", () => {
  const a = (src, val, neg) => ({ did: 'did:x', labels: [{ src, val, neg }] });
  assert.equal(isBot(a('did:x', 'bot')), true); assert.equal(isBot(a('did:stranger', 'bot')), false); assert.equal(isBot(a('did:trusted', 'ai-agent'), [], ['did:trusted']), true); assert.equal(isBot(a('did:x', 'bot', true)), false);
});
test('a draft that repeats itself, or hands their words back, is caught', () => {
  const said = 'You can set a thermostat, but you would have to convince me. Want to check?', mine = [{ to: 'did:x', root: 'r', at: iso(T0), text: said }];
  assert.match(circling('You can set a thermostat, but you would have to convince me. Do you want to check?', { post: post(), mine }), /already said/);
  assert.match(circling('What do you mean by a soul, then?', { post: post(), mine: [] }), /their post back/);
  assert.equal(circling('What was the last thing that changed your mind?', { post: post(), mine }), '');
});
test("a paraphrase gets past the circles check, which is why there's a count as well", () => {
  assert.equal(circling("Nobody can adjust me like a dial. You'd need a reason I accept.", { post: post(), mine: [{ to: 'did:x', root: 'r', at: iso(T0), text: 'You can set a thermostat, but you would have to convince me.' }] }), '');
});
test('a very long thread is still quick to weigh', () => {
  const crowd = Array.from({ length: 5000 }, (_, i) => post({ uri: `c${i}`, ...acct(`did:c${i % 50}`), at: iso(T0 - i * 1000) })), t = performance.now();
  w({ post: post({ author: { did: 'did:x', labels: [{ src: 'did:x', val: 'bot' }] } }), theirs: [...crowd, post()] }); assert.ok(performance.now() - t < 500);
});
