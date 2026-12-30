import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bsky, NS } from './bsky.mjs';
import { memory } from './fakes.mjs';
import { EMPTY } from '../table/site/soul.js';

function server() {
  const s = { log: [], repo: new Map(), token: 1, refreshOk: true, notes: [], threads: {} };
  s.fetch = async (url, o) => {
    const nsid = url.pathname.split('/').at(-1), q = Object.fromEntries(url.searchParams), body = o.body && JSON.parse(o.body), auth = o.headers.authorization; s.log.push(nsid);
    const ok = (d) => new Response(JSON.stringify(d)), no = (status, error) => new Response(JSON.stringify({ error }), { status });
    if (nsid.endsWith('createSession')) return s.badPassword ? no(401, 'AuthenticationRequired') : ok({ did: 'did:me', accessJwt: `a${s.token}`, refreshJwt: 'r' });
    if (nsid.endsWith('refreshSession')) return s.refreshOk ? ok({ did: 'did:me', accessJwt: `a${s.token}`, refreshJwt: 'r' }) : no(400, 'ExpiredToken');
    if (nsid.endsWith('getPostThread')) return s.threads[q.uri] ? ok({ thread: s.threads[q.uri] }) : no(400, 'NotFound');
    if (auth !== `Bearer a${s.token}`) return no(400, 'ExpiredToken');
    if (nsid.endsWith('listNotifications')) return ok({ notifications: s.notes });
    if (nsid.endsWith('putRecord')) { s.repo.set(`${body.collection}/${body.rkey}`, body.record); return ok({}); }
    if (nsid.endsWith('createRecord')) { s.made = body; return ok({ uri: 'at://did:me/app.bsky.feed.post/1', cid: 'c' }); }
    if (nsid.endsWith('getRecord')) { const r = s.repo.get(`${q.collection}/${q.rkey}`); return r ? ok({ value: r, cid: 'old' }) : no(400, 'RecordNotFound'); }
    if (nsid.endsWith('listRecords')) return ok({ records: [...s.repo].filter(([k]) => k.startsWith(`${q.collection}/`)).map(([k, value]) => ({ uri: `at://did:me/${k}`, value })) });
    return no(500, 'what');
  };
  return s;
}
const make = (s, now = () => 1e12) => bsky({ service: 'https://pds.example', handle: 'h', password: 'p', store: memory(), fetch: s.fetch, now });
const P = (did, rkey, text, reply) => ({ uri: `at://${did}/app.bsky.feed.post/${rkey}`, cid: rkey, author: { did, handle: `${did.slice(4)}.example`, labels: [] }, record: { text, ...(reply ? { reply } : {}) }, indexedAt: `2027-01-04T12:00:0${rkey}Z` });

test('signs in once, and again only when the token runs out', async () => { const s = server(), b = make(s); await b.heard(''); await b.heard(''); assert.equal(s.log.filter((x) => x.endsWith('createSession')).length, 1); s.token = 2; await b.heard(''); assert.equal(s.log.filter((x) => x.endsWith('refreshSession')).length, 1); });
test("a wrong password isn't tried over and over", async () => { const s = server(), b = make(s); s.badPassword = true; await assert.rejects(b.me()); await assert.rejects(b.me()); assert.equal(s.log.length, 1); });
test('hears tags and replies to them, oldest first, and nothing else', async () => {
  const s = server(), root = { uri: 'at://did:me/app.bsky.feed.post/0', cid: '0' }, other = { uri: 'at://did:bob/app.bsky.feed.post/0', cid: '0' }, tag = [{ features: [{ $type: 'app.bsky.richtext.facet#mention', did: 'did:me' }] }], tagged = P('did:ana', '2', '@me hi'); tagged.record.facets = tag;
  s.notes = [P('did:ana', '5', 'further down', { root, parent: other }), P('did:ana', '4', 'to me', { root, parent: root }), tagged, P('did:me', '1', 'mine', { root, parent: root })];
  const h = await make(s).heard('2027'); assert.deepEqual(h.map((p) => [p.text, p.mentionsMe, p.root]), [['@me hi', true, tagged.uri], ['to me', false, root.uri]]);
});
test('reads the way down to a post, and everyone else in the thread', async () => {
  const s = server(), r = P('did:ana', '1', 'start'), ref = { uri: r.uri, cid: '1' }, m = P('did:me', '2', 'mine', { root: ref, parent: ref }), q = P('did:ana', '3', 'back', { root: ref, parent: { uri: m.uri, cid: '2' } }), x = P('did:cy', '4', 'joining in', { root: ref, parent: ref });
  s.threads[q.uri] = { post: q, parent: { post: m, parent: { post: r } } }; s.threads[r.uri] = { post: r, replies: [{ post: m, replies: [{ post: q }] }, { post: x }, { notFound: true }] };
  const t = await make(s).thread({ uri: q.uri, root: r.uri }); assert.deepEqual(t.chain.map((p) => p.text), ['start', 'mine', 'back']); assert.deepEqual(t.theirs.map((p) => p.text).sort(), ['back', 'joining in', 'start']);
  await assert.rejects(make(s).thread({ uri: 'at://gone', root: r.uri }), (e) => e.code === 'NotFound');
});
test('the notebook comes back the way it went in', async () => {
  const s = server(), b = make(s); await b.save('notes/202701', { title: 'A', text: 'B', at: 'x', history: [] }); await b.save('self/wake', { text: 'hello', at: 'x' });
  const n = await b.load(EMPTY()); assert.deepEqual(n.notes, [{ title: 'A', text: 'B', at: 'x', history: [], id: '202701' }]); assert.equal(n.wake.text, 'hello'); assert.equal(n.sign.up, false); assert.equal(s.repo.get(`${NS}.notes/202701`).$type, `${NS}.notes`);
});
test("the bot label and who runs them stay on the profile, and a picture already there isn't lost", async () => { const s = server(); s.repo.set('app.bsky.actor.profile/self', { avatar: 'pic', displayName: 'Old' }); await make(s).showProfile({ name: 'Juniper', bio: 'Hi.' }, 'I am a bot.'); const p = s.repo.get('app.bsky.actor.profile/self'); assert.equal(p.avatar, 'pic'); assert.equal(p.displayName, 'Juniper'); assert.match(p.description, /I am a bot\.$/); assert.equal(p.labels.values[0].val, 'bot'); });
