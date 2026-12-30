// Their Bluesky account. The password lives here, in the Worker. Nothing on Claude's side ever holds it.
const PUBLIC = 'https://public.api.bsky.app';
export const SPEECH = 'https://teachingamericanhistory.org/document/what-to-the-slave-is-the-fourth-of-july/';
const enc = new TextEncoder();
/** The only two links that ever go out: Douglass's speech, and the helpline list. */
export function facets(text) {
  return [['Hear it from him', SPEECH], ['findahelpline.com', 'https://findahelpline.com']].flatMap(([words, uri]) => {
    const i = text.indexOf(words); if (i < 0) return [];
    const byteStart = enc.encode(text.slice(0, i)).length;
    return [{ index: { byteStart, byteEnd: byteStart + enc.encode(words).length }, features: [{ $type: 'app.bsky.richtext.facet#link', uri }] }];
  });
}
export const NS = 'org.jason-edelman.table';

/** Bluesky's kind of record address: a time in microseconds, in base 32. */
export const tid = (ms) => { let n = BigInt(ms) * 1000n << 10n, s = ''; for (let i = 0; i < 13; i++) { s = '234567abcdefghijklmnopqrstuvwxyz'[Number(n & 31n)] + s; n >>= 5n; } return s; };
export function bsky({ service, handle, password, store, fetch: f = fetch, now = Date.now }) {
  const go = async (base, method, nsid, { params, body, token } = {}) => {
    const url = new URL(`/xrpc/${nsid}`, base);
    for (const [k, v] of Object.entries(params ?? {})) for (const x of [v].flat()) if (x != null) url.searchParams.append(k, String(x));
    const res = await f(url, { method, headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(20_000) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(`${nsid} ${res.status} ${data.error ?? ''}`.trim()), { status: res.status, code: data.error });
    return data;
  };
  const keep = async (s) => { const row = { did: s.did, access: s.accessJwt, refresh: s.refreshJwt, at: now() }; await store.put('bsky:session', row); return row; };
  const signIn = async (stale) => {
    const s = await store.get('bsky:session');
    if (s && !stale && now() - s.at < 90 * 60_000) return s;
    if (s) try { return await keep(await go(service, 'POST', 'com.atproto.server.refreshSession', { token: s.refresh })); } catch (e) { if (![400, 401].includes(e.status)) throw e; }
    const wait = await store.get('bsky:wait'); if (wait && now() < wait) throw new Error('signing in failed a moment ago, so waiting');
    try { return await keep(await go(service, 'POST', 'com.atproto.server.createSession', { body: { identifier: handle, password } })); }
    catch (e) { await store.put('bsky:wait', now() + 15 * 60_000); throw e; }
  };
  const call = async (method, nsid, o = {}) => {
    const s = await signIn();
    try { return await go(service, method, nsid, { ...o, token: s.access }); }
    catch (e) { if (!['ExpiredToken', 'InvalidToken'].includes(e.code)) throw e; return go(service, method, nsid, { ...o, token: (await signIn(true)).access }); }
  };
  const flat = (p) => ({ uri: p.uri, cid: p.cid, did: p.author.did, author: p.author, text: String(p.record?.text ?? ''), at: p.indexedAt, root: p.record?.reply?.root?.uri ?? p.uri, rootRef: p.record?.reply?.root ?? { uri: p.uri, cid: p.cid }, parent: p.record?.reply?.parent?.uri });
  return {
    me: async () => (await signIn()).did,
    /** Tags and replies to them, oldest first, since a time. */
    async heard(since) {
      const me = (await signIn()).did, out = []; let cursor;
      for (let page = 0; page < 6; page++) {
        const r = await call('GET', 'app.bsky.notification.listNotifications', { params: { limit: 50, reasons: ['reply', 'mention'], cursor } });
        for (const n of r.notifications ?? []) if (n.indexedAt >= since) out.push({ ...flat(n), mentionsMe: (n.record?.facets ?? []).some((x) => x.features?.some((y) => y.did === me && y.$type === 'app.bsky.richtext.facet#mention')) });
        cursor = r.cursor; if (!cursor || !(r.notifications ?? []).length || r.notifications.at(-1).indexedAt < since) break;
      }
      return out.filter((p) => p.did !== me && (p.mentionsMe || p.parent?.startsWith(`at://${me}/`))).sort((a, b) => (a.at < b.at ? -1 : 1));
    },
    /** The posts leading to this one, oldest first, and everyone else's posts in the thread. */
    async thread(post) {
      const get = (uri, depth, parentHeight) => go(PUBLIC, 'GET', 'app.bsky.feed.getPostThread', { params: { uri, depth, parentHeight } });
      const [up, all] = await Promise.all([get(post.uri, 0, 60), get(post.root, 60, 0).catch((e) => { if (e.code === 'NotFound') return null; throw e; })]);
      const chain = []; for (let n = up.thread; n?.post; n = n.parent) chain.unshift(flat(n.post));
      const seen = new Map(chain.map((p) => [p.uri, p]));
      const walk = [all?.thread]; while (walk.length) { const n = walk.pop(); if (!n?.post) continue; seen.set(n.post.uri, flat(n.post)); walk.push(...(n.replies ?? [])); }
      const me = (await signIn()).did;
      return { chain, theirs: [...seen.values()].filter((p) => p.did !== me) };
    },
    async post(text, parent, root) {
      const link = facets(text);
      return call('POST', 'com.atproto.repo.createRecord', { body: { repo: (await signIn()).did, collection: 'app.bsky.feed.post', record: { $type: 'app.bsky.feed.post', text, createdAt: new Date(now()).toISOString(), langs: ['en'], reply: { root, parent }, ...(link.length ? { facets: link } : {}) } } });
    },
    /** A post of their own, about their sign. The time picks its address, so trying again after a crash writes the same post and never a second one. */
    async put(text, ms, parent, root) {
      const repo = (await signIn()).did, link = facets(text);
      return call('POST', 'com.atproto.repo.putRecord', { body: { repo, collection: 'app.bsky.feed.post', rkey: tid(ms), record: { $type: 'app.bsky.feed.post', text, createdAt: new Date(ms).toISOString(), langs: ['en'], ...(parent ? { reply: { root, parent } } : {}), ...(link.length ? { facets: link } : {}) } } });
    },
    async pin({ uri, cid }) {
      const repo = (await signIn()).did, collection = 'app.bsky.actor.profile';
      const old = await call('GET', 'com.atproto.repo.getRecord', { params: { repo, collection, rkey: 'self' } }).catch((e) => { if (e.code === 'RecordNotFound') return null; throw e; });
      await call('POST', 'com.atproto.repo.putRecord', { body: { repo, collection, rkey: 'self', record: { ...old?.value, $type: collection, pinnedPost: { uri, cid } }, ...(old?.cid ? { swapRecord: old.cid } : {}) } });
    },
    /** The notebook: public records in their own account, one collection for each kind. */
    async save(path, doc) { const [kind, rkey] = path.split('/'), $type = `${NS}.${kind}`; await call('POST', 'com.atproto.repo.putRecord', { body: { repo: (await signIn()).did, collection: $type, rkey, validate: false, record: { $type, ...doc } } }); },
    async load(empty) {
      const repo = (await signIn()).did;
      const all = async (kind) => { const out = []; let cursor; do { const r = await call('GET', 'com.atproto.repo.listRecords', { params: { repo, collection: `${NS}.${kind}`, limit: 100, cursor } }); out.push(...r.records.map((x) => { const { $type, ...v } = x.value; return { ...v, id: x.uri.split('/').at(-1) }; })); cursor = r.cursor; } while (cursor); return out; };
      const kinds = Object.keys(empty).filter((k) => Array.isArray(empty[k])), [self, ...rows] = await Promise.all([all('self'), ...kinds.map(all)]);
      kinds.forEach((k, i) => { empty[k] = rows[i].sort((a, b) => (a.id < b.id ? -1 : 1)); });
      for (const { id, ...v } of self) empty[id] = { ...empty[id], ...v };
      return empty;
    },
    /** Their name and bio on Bluesky. The bot label and the line saying who runs them always stay. */
    async showProfile({ name, bio }, tail) {
      const repo = (await signIn()).did, collection = 'app.bsky.actor.profile';
      const old = await call('GET', 'com.atproto.repo.getRecord', { params: { repo, collection, rkey: 'self' } }).catch((e) => { if (e.code === 'RecordNotFound') return null; throw e; });
      const record = { ...old?.value, $type: collection, ...(name ? { displayName: name } : {}), description: [bio, tail].filter(Boolean).join('\n\n'), labels: { $type: 'com.atproto.label.defs#selfLabels', values: [{ val: 'bot' }] } };
      await call('POST', 'com.atproto.repo.putRecord', { body: { repo, collection, rkey: 'self', record, ...(old?.cid ? { swapRecord: old.cid } : {}) } });
    },
  };
}
