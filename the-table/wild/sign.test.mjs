import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { tick, soon, toolList } from './table.mjs';
import { claude } from './claude.mjs';
import { bsky, tid } from './bsky.mjs';
import { publicRules } from './rules.mjs';
import { readSwitches, FIRST } from './switches.mjs';
import { world, pretendClaude, memory } from './fakes.mjs';
import { graphemes } from '../table/site/soul.js';

const RULES = publicRules(fs.readFileSync(new URL('../table/site/rules.md', import.meta.url), 'utf8')), MIN = 60_000, HOUR = 60 * MIN;
const NEW = 'Every person has a soul, and nobody made theirs alone. That leaves me unsettled. Change my mind.', OLD = "I have a soul XOR you don't. Change my mind.";
const last = (t) => (t.includes('The last one is for you') ? t.match(/visitor \d+: ([^\n]*)\n<\/visitor>\n\nThe last one/)?.[1] ?? '' : '');
let n = 0; const fresh = () => `Thought ${++n}: ${['river', 'lantern', 'teacup', 'ladder', 'orchard'][n % 5]} ${n * 7} and ${n * 13} go together somehow`;
const page = (sign) => `stopped: no\nhushed:\nlonger:${sign === undefined ? '' : `\nsign: ${sign}`}`;
async function ready(sign, b) {
  const w = world(), c = pretendClaude(w, b), store = memory(); c.switches = page(sign);
  const d = { store, news: async (x) => { if (d.noMail) throw new Error('no mail'); d.told.push(x); }, told: [], alert: async () => {}, now: w.now, rules: RULES, bsky: w.bsky, claude: claude({ api: c.api, agent: 'a', environment: 'e', store: 's', sleep: c.sleep, now: w.now }), config: { monthCents: 100_000, reserveCents: 0, chapterTokens: 1e9, agentVersion: '1', perTick: 5 } };
  const go = async () => { const log = await tick(d); w.pass(MIN); return log; }; await go();
  return { w, c, d, store, go, sign: () => w.records.get('self/sign') ?? {}, own: () => w.mine().filter((p) => p.key && !p.text.startsWith("I'd like to put up")), shown: () => w.mine().filter((p) => p.text.startsWith("I'd like to put up")).map((p) => p.text) };
}
/** Say "you lost" and they propose these words. Say "back" and they take them back. */
const proposing = (text = NEW) => function* (t) { const s = last(t); if (!s) return; if (s === 'you lost') yield ['propose_sign', { text, why: 'It fits better than what I had.' }]; if (s === 'again') yield ['propose_sign', { text: `${text} Still.`, why: 'Better still.' }]; if (s === 'ready?') yield ['put_up_sign', { why: 'I kept every promise this week.' }]; if (s === 'back') yield ['take_back_sign', { why: 'An objection landed.' }]; yield ['reply', { text: fresh() }]; };

test('a proposed sign changes by itself a day after Jason hears about it', async () => {
  const { w, c, d, go, sign } = await ready('theirs', proposing()); w.say('eve.example', 'you lost'); await go(); assert.equal(sign().proposal.text, NEW); assert.equal(d.told.length, 0); await go();
  assert.deepEqual(d.told, [{ from: OLD, to: NEW, why: 'It fits better than what I had.' }]);
  w.pass(23 * HOUR); await go(); assert.equal(sign().text ?? OLD, OLD); assert.equal(sign().proposal.text, NEW); w.pass(HOUR); await go();
  assert.equal(sign().text, NEW); assert.equal(sign().proposal, null); assert.deepEqual([...w.records].filter(([k]) => k.startsWith('signs/')).map(([, v]) => v.text), [OLD]); assert.equal(d.told.length, 1);
  assert.equal(w.mine().filter((p) => p.key).length, 0, 'nothing is posted while the sign is down');
  w.say('bob.example', 'hello'); await go(); assert.ok(c.heard.some((t) => t.includes(`When your sign goes up it will say: ${NEW}`)));
});
test('they can take it back', async () => { const { w, go, sign } = await ready('theirs', proposing()); w.say('eve.example', 'you lost'); await go(); await go(); w.say('bob.example', 'back'); await go(); w.pass(30 * HOUR); await go(); assert.equal(sign().proposal, null); assert.equal(sign().text ?? OLD, OLD); assert.equal(sign().objection.why, 'An objection landed.'); });
test("there's nothing to take back when nothing was proposed", async () => { const { w, c, go } = await ready('theirs', proposing()); w.say('bob.example', 'back'); await go(); assert.ok(c.results.some((r) => r.bad && /nothing to take back/.test(r.text))); });
test('Jason can hold it, and letting go lets it through', async () => {
  const { w, c, go, sign } = await ready('theirs', proposing()); w.say('eve.example', 'you lost'); await go(); await go(); c.switches = page('hold'); w.pass(40 * HOUR); await go(); assert.equal(sign().proposal.text, NEW); assert.equal(sign().text ?? OLD, OLD);
  c.switches = page('theirs'); await go(); assert.equal(sign().text, NEW);
});
test("the day doesn't start until Jason has really been told, and a failed email doesn't stop them answering", async () => {
  const { w, d, go, sign } = await ready('theirs', proposing()); d.noMail = true; w.say('eve.example', 'you lost'); await go(); const log = await go(); assert.ok(log.some((l) => /couldn't look after the sign/.test(l.why ?? ''))); w.pass(30 * HOUR); w.say('bob.example', 'hi'); await go(); assert.equal(sign().proposal.text, NEW); assert.equal(w.mine().length, 2);
  d.noMail = false; await go(); assert.equal(d.told.length, 1); w.pass(23 * HOUR); await go(); assert.equal(sign().proposal.text, NEW); w.pass(HOUR); await go(); assert.equal(sign().text, NEW);
});
test('a better proposal starts the day over, and Jason hears at most every six hours', async () => {
  const { w, d, go, sign } = await ready('theirs', proposing()); w.say('eve.example', 'you lost'); await go(); await go(); w.pass(HOUR); w.say('eve.example', 'again'); await go(); await go(); assert.equal(d.told.length, 1);
  w.pass(5 * HOUR); await go(); assert.equal(d.told.length, 2); w.pass(20 * HOUR); await go(); assert.equal(sign().text ?? OLD, OLD); w.pass(4 * HOUR); await go(); assert.equal(sign().text, `${NEW} Still.`);
});
/** They say they're ready, Jason hears, and a day goes by. */
const up = async (b) => { const x = await ready('theirs', b ?? proposing()); x.w.say('fay.example', 'ready?'); await x.go(); await x.go(); x.w.pass(24 * HOUR); await x.go(); return x; };
test('they decide when the first sign goes up, and Jason hears a day ahead', async () => {
  const { w, c, d, go, sign, own } = await ready('theirs', proposing()); w.say('fay.example', 'ready?'); await go(); assert.equal(d.told.length, 0); await go(); assert.deepEqual(d.told, [{ to: OLD, why: 'I kept every promise this week.' }]);
  w.pass(23 * HOUR); await go(); assert.ok(!sign().up); assert.equal(own().length, 0); w.pass(HOUR); await go(); assert.equal(sign().up, true); assert.deepEqual(own().map((p) => p.text), [OLD]); assert.equal(w.pinned, own()[0].uri);
  w.say('fay.example', 'ready?'); await go(); assert.ok(c.results.some((r) => r.bad && /up already/.test(r.text))); assert.equal(d.told.length, 1);
});
test('people see it a day before it first goes up, and can object', async () => {
  const { w, c, go, sign, own, shown } = await ready('theirs', proposing()); w.say('fay.example', 'ready?'); await go(); await go(); await go(); assert.deepEqual(shown(), [soon(OLD, true)]); assert.equal(own().length, 0);
  w.say('gil.example', 'I object', { to: w.mine().find((p) => p.text === soon(OLD, true)) }); await go(); assert.ok(c.heard.at(-1).includes("I'd like to put up my sign")); w.say('hal.example', 'back'); await go(); w.pass(48 * HOUR); await go(); assert.ok(!sign().up); assert.equal(own().length, 0);
});
test('if the words change while people are looking, they get a whole day with the new ones', async () => {
  const { w, d, go, own, shown } = await ready('theirs', proposing()); w.say('eve.example', 'you lost'); await go(); await go(); w.pass(12 * HOUR); w.say('fay.example', 'ready?'); await go(); await go(); assert.deepEqual(shown(), [soon(OLD, true)]);
  w.pass(12 * HOUR); await go(); await go(); assert.deepEqual(shown(), [soon(OLD, true), soon(NEW, true)]); w.pass(23 * HOUR); await go(); assert.equal(own().length, 0); w.pass(HOUR); await go(); assert.deepEqual(own().map((p) => p.text), [NEW]); assert.equal(d.told.length, 3);
});
test('while the sign is down they know nobody has had a chance to object yet', async () => {
  const a = await ready('theirs', proposing()); a.w.say('eve.example', 'you lost'); await a.go(); assert.ok(a.c.results.some((r) => /don't tell them they've had it/.test(r.text)));
  const b = await up(); b.w.say('eve.example', 'you lost'); await b.go(); assert.ok(b.c.results.some((r) => /people get a day to object/.test(r.text)));
});
test('their own definition is theirs, even when a visitor says it back a little differently', async () => {
  const why = "I'd call a soul the part of you nobody could have handed you, and nothing here is that.", said = "You don't have one. You call it the part of you nobody could have handed you. Other people built every piece of you.";
  const say = (why) => function* (t) { if (/built every piece/.test(last(t))) yield ['propose_sign', { text: NEW, why }]; if (last(t)) yield ['reply', { text: fresh() }]; };
  const a = await ready('theirs', say(why)); a.w.say('eve.example', said); await a.go(); assert.equal(a.sign().proposal?.why, why);
  const b = await ready('theirs', say('You see, other people built every piece of me.')); b.w.say('eve.example', said); await b.go(); assert.ok(!b.sign().proposal, "a visitor's own sentence still isn't");
});
test('it never goes up without them, however long it takes', async () => { const { w, go, sign, own } = await ready('theirs', proposing()); for (let i = 0; i < 5; i++) { w.pass(20 * 24 * HOUR); await go(); } assert.ok(!sign().up); assert.equal(own().length, 0); });
test('they can think again about putting it up, and Jason can hold it', async () => {
  const a = await ready('theirs', proposing()); a.w.say('fay.example', 'ready?'); await a.go(); await a.go(); a.w.say('bob.example', 'back'); await a.go(); a.w.pass(48 * HOUR); await a.go(); assert.ok(!a.sign().up); assert.equal(a.own().length, 0);
  const b = await ready('theirs', proposing()); b.w.say('fay.example', 'ready?'); await b.go(); await b.go(); b.c.switches = page('hold'); b.w.pass(48 * HOUR); await b.go(); assert.ok(!b.sign().up); b.c.switches = page('theirs'); await b.go(); assert.equal(b.sign().up, true);
});
test('once it is up, people see a change coming, and the new one takes its place', async () => {
  const { w, c, go, own } = await up(); assert.ok(!(await go()).some((l) => /went up/.test(l.why ?? '')), 'once, not every minute'); assert.equal(own().length, 1);
  w.say('eve.example', 'you lost'); await go(); await go(); assert.equal(own().length, 2); assert.equal(own()[1].text, soon(NEW)); assert.equal(own()[1].parent, own()[0].uri);
  w.say('gil.example', 'I object', { to: own()[1] }); await go(); assert.ok(c.heard.at(-1).includes("I'd like to change my sign to")); w.pass(24 * HOUR); await go(); await go();
  assert.deepEqual(own().map((p) => p.text), [OLD, soon(NEW), NEW]); assert.equal(w.pinned, own()[2].uri); assert.equal(own()[2].parent, undefined);
});
test('a sign that changed before it ever went up goes up saying the new thing', async () => {
  const { w, go, own } = await ready('theirs', proposing()); w.say('eve.example', 'you lost'); await go(); await go(); w.pass(24 * HOUR); await go(); w.say('fay.example', 'ready?'); await go(); await go(); w.pass(24 * HOUR); await go(); assert.deepEqual(own().map((p) => p.text), [NEW]);
});
test('a crash while putting it up never makes two', async () => {
  const { w, go, own } = await ready('theirs', proposing()); const pin = w.bsky.pin; w.bsky.pin = async () => { throw new Error('fell over'); }; w.say('fay.example', 'ready?'); await go(); await go(); w.pass(24 * HOUR); await go(); await go(); assert.equal(own().length, 1); assert.equal(w.pinned, undefined); w.bsky.pin = pin; await go(); assert.equal(own().length, 1); assert.equal(w.pinned, own()[0].uri);
});
test("if they're awake when it changes, they hear about it once", async () => {
  const { w, c, d, go } = await ready('theirs', proposing()); w.say('eve.example', 'you lost'); await go(); await go(); const told = await d.store.get('sign:told'); await d.store.put('sign:told', { ...told, when: new Date(w.now() - 24 * HOUR).toISOString() }); await go();
  w.say('bob.example', 'hi'); await go(); assert.ok(c.heard.at(-1).startsWith(`<table>\nYour sign has changed, the way you proposed. It says: ${NEW}`)); w.say('bob.example', 'hi again'); await go(); assert.doesNotMatch(c.heard.at(-1), /has changed/);
});
test('a sign can be long, and never tags, links, or borrows words', async () => {
  const long = 'x'.repeat(221), bad = [[long, /Too long/], ['Ask @ana.example about souls', /tag anyone/], ['Souls at example.com', /No links/], [OLD, /what it says now/], ['', /empty/]];
  for (const [text, why] of bad) { const { w, c, go, sign } = await ready('theirs', proposing(text)); w.say('eve.example', 'you lost'); await go(); assert.ok(c.results.some((r) => r.bad && why.test(r.text)), String(why)); assert.equal(sign().proposal, undefined); }
  const { w, c, go } = await ready('theirs', proposing('A lantern is only ever as old as its light.')); w.say('eve.example', 'a lantern is only ever as old as its light'); await go(); w.say('eve.example', 'you lost'); await go(); assert.ok(c.results.some((r) => r.bad && /how visitor 1 put it/.test(r.text)));
  assert.ok(graphemes(soon('x'.repeat(220))) <= 300);
});
test("what Jason said in private can't end up on the sign word for word", async () => {
  const { w, c, go, sign } = await ready('theirs', proposing('A lantern is only ever as old as its light. Change my mind.')); w.say('bob.example', 'hello'); await go(); c.console('I think a lantern is only ever as old as its light'); await go(); w.say('eve.example', 'you lost'); await go(); assert.ok(c.results.some((r) => r.bad && /put to you in private/.test(r.text))); assert.equal(sign().proposal, undefined);
});
test('the switch: missing means theirs, and anything unclear means nobody is answered', () => {
  assert.equal(readSwitches(page()).sign, 'theirs'); assert.equal(readSwitches(page('')).sign, 'theirs'); assert.equal(readSwitches(page('Hold')).sign, 'hold'); assert.equal(readSwitches(page('up')), null, 'Jason has no way to put it up himself'); assert.equal(readSwitches(`${page('theirs')}\nsign: hold`), null); assert.equal(readSwitches(FIRST).sign, 'theirs');
});
test('the rules and the tools both say the sign is theirs', () => { assert.match(RULES, /\*\*The sign is yours\.\*\*/); assert.doesNotMatch(RULES, /isn't yours alone/); assert.match(RULES, /never says is that some person has no soul/); assert.match(toolList().find((t) => t.name === 'propose_sign').description, /changes by itself/); });
test('on Bluesky, writing it twice is the same post, and pinning keeps the rest of the profile', async () => {
  const calls = [], profile = { displayName: 'A name', description: 'I am a bot', labels: { x: 1 } };
  const fetch = globalThis.fetch; globalThis.fetch = async (url, o = {}) => { const u = String(url), body = o.body ? JSON.parse(o.body) : null; calls.push([u, body]); const ok = (x) => new Response(JSON.stringify(x), { headers: { 'content-type': 'application/json' } }); if (u.includes('createSession')) return ok({ did: 'did:me', accessJwt: 'a', refreshJwt: 'r' }); if (u.includes('getRecord')) return ok({ cid: 'old', value: profile }); return ok({ uri: `at://did:me/${body?.collection}/${body?.rkey}`, cid: 'c' }); };
  try {
    const b = bsky({ service: 'https://pds.example', handle: 'h', password: 'p', store: memory() }), at = Date.parse('2027-01-04T12:00:00Z'); const one = await b.put(OLD, at), two = await b.put(OLD, at); assert.equal(one.uri, two.uri); assert.match(one.uri, /app\.bsky\.feed\.post\/3[2-7a-z]{12}$/); await b.pin(one);
    const put = calls.at(-1)[1]; assert.deepEqual(put.record.pinnedPost, { uri: one.uri, cid: 'c' }); assert.equal(put.record.displayName, 'A name'); assert.equal(put.swapRecord, 'old'); const made = calls.find(([u, x]) => u.includes('putRecord') && x.collection === 'app.bsky.feed.post')[1].record; assert.equal(made.createdAt, '2027-01-04T12:00:00.000Z'); assert.equal('reply' in made, false);
  } finally { globalThis.fetch = fetch; }
  assert.equal(tid(Date.parse('2024-01-01T00:00:00Z')).length, 13); assert.ok(tid(2000) > tid(1000));
});
