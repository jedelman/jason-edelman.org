// A pretend Bluesky and a pretend Claude, for the tests. The Claude one stands in for the SDK, so claude.mjs runs for real.
export function world({ start = '2027-01-04T12:00:00Z', from } = {}) {
  let t = from?.t ?? Date.parse(start), n = from?.n ?? 0; const w = { posts: from?.posts ?? [], records: new Map(from?.records ?? []), down: false, failPost: false, profile: null };
  w.dump = () => ({ t, n, posts: w.posts, records: [...w.records] });
  w.now = () => t; w.pass = (ms) => { t += ms; };
  w.say = (handle, text, { to, bot = false, tag = !to } = {}) => {
    const p = { uri: `at://did:${handle}/app.bsky.feed.post/p${++n}`, cid: `c${n}`, did: `did:${handle}`, author: { did: `did:${handle}`, handle, labels: bot ? [{ src: `did:${handle}`, val: 'bot' }] : [] }, text, at: new Date(t).toISOString(), parent: to?.uri, mentionsMe: tag };
    p.root = to?.root ?? p.uri; p.rootRef = { uri: p.root, cid: 'c' }; w.posts.push(p); t += 1000; return p;
  };
  w.gone = (p) => { w.posts = w.posts.filter((x) => x !== p); };
  w.mine = () => w.posts.filter((p) => p.did === 'did:me');
  w.bsky = {
    me: async () => 'did:me',
    heard: async (since) => w.posts.filter((p) => p.did !== 'did:me' && p.at >= since && (p.mentionsMe || p.parent?.startsWith('at://did:me/'))),
    thread: async (post) => { if (w.down) throw Object.assign(new Error('502'), { status: 502 }); const at = (uri) => w.posts.find((x) => x.uri === uri), chain = []; if (!at(post.uri)) throw Object.assign(new Error('404'), { code: 'NotFound' }); for (let p = at(post.uri); p; p = at(p.parent)) chain.unshift(p); return { chain, theirs: w.posts.filter((p) => p.root === post.root && p.did !== 'did:me') }; },
    post: async (text, parent, root) => { if (w.failPost) throw new Error('the network fell over'); const to = w.posts.find((p) => p.uri === parent.uri); if (to.root !== root.uri) throw new Error('wrong root'); return w.say('me', text, { to }); },
    put: async (text, ms, parent, root) => { if (w.failPost) throw new Error('the network fell over'); const was = w.posts.find((p) => p.key === ms); if (was) { was.text = text; return was; } if (parent && (parent.uri !== root.uri)) throw new Error('wrong root'); const p = w.say('me', text, parent ? { to: w.posts.find((x) => x.uri === parent.uri) } : {}); p.key = ms; return p; },
    pin: async ({ uri }) => { w.pinned = uri; },
    save: async (path, doc) => { w.records.set(path, structuredClone(doc)); },
    load: async (empty) => { for (const [path, doc] of w.records) { const [kind, id] = path.split('/'); if (kind === 'self') empty[id] = { ...empty[id], ...structuredClone(doc) }; else empty[kind].push({ ...structuredClone(doc), id }); } return empty; },
    showProfile: async (p, tail) => { w.profile = { ...p, tail }; },
  };
  return w;
}
/** brain: a generator function (text, who) that yields [tool, input] and gets back { text, bad }. */
export function pretendClaude(w, brain) {
  const c = { sessions: [], switches: 'stopped: no\nhushed:\nlonger:', brain, heard: [], results: [], price: 5, tokens: 2000, crash: null };
  let n = 0; const id = () => `sevt_${++n}`, at = () => new Date(w.now()).toISOString();
  const step = (s) => {
    if (s.lag) { s.lag--; return; }
    if (!s.run) { const m = s.queue.shift(); if (!m) { s.status = 'idle'; return; } m.processed_at = at(); s.status = 'running'; const text = m.content[0].text; c.heard.push(text); s.run = (c.brain ?? (function* () {}))(text); s.next = undefined; }
    if (s.open) return;
    const r = s.run.next(s.next); s.next = undefined;
    s.cents += c.price; s.context += c.tokens;
    s.events.push({ id: id(), type: 'span.model_request_end', is_error: false, model_usage: { input_tokens: s.context, cache_read_input_tokens: 0, cache_creation_input_tokens: 0, output_tokens: 0 } });
    if (r.done) { if (r.value) s.events.push({ id: id(), type: 'agent.message', content: [{ type: 'text', text: r.value }], processed_at: at() }); s.events.push({ id: id(), type: 'session.status_idle', stop_reason: { type: 'end_turn' }, stop_details: c.stop ?? null, processed_at: at() }); s.run = null; c.stop = null; s.status = s.queue.length ? 'running' : 'idle'; return; }
    const e = { id: id(), type: 'agent.custom_tool_use', name: r.value[0], input: r.value[1], evaluated_permission: 'allow', processed_at: at() };
    s.open = e.id; s.events.push(e, { id: id(), type: 'session.status_idle', stop_reason: { type: 'requires_action', event_ids: [e.id] }, processed_at: at() }); s.status = 'idle';
  };
  const S = (x) => { const s = c.sessions.find((y) => y.id === x); if (!s) throw new Error('no session'); return s; };
  c.sleep = async () => { w.pass(1500); for (const s of c.sessions) if (!s.archived) step(s); };
  c.console = (text) => { const s = c.sessions.at(-1); const e = { id: id(), type: 'user.message', content: [{ type: 'text', text }], processed_at: null }; s.events.push(e); s.queue.push(e); s.status = 'running'; };
  c.made = [];
  const make = (kind) => async (p) => { c.made.push([kind, p]); return { id: `${kind}_1`, version: 1 }; }, end = (kind) => async (x) => { c.made.push([`${kind} ended`, x]); return {}; };
  c.api = { beta: {
    environments: { create: make('env'), archive: end('env') },
    agents: { create: make('agent'), archive: end('agent'), retrieve: async () => ({ version: 1 }), update: async (x, p) => { c.made.push(['agent update', p]); return { version: p.version + 1 }; } },
    memoryStores: { create: make('store'), delete: end('store'), memories: { create: async (x, p) => { c.switches = p.content; return { id: 'page_1' }; }, update: async (x, p) => { c.switches = p.content; return {}; }, list: () => (async function* () { if (c.switches === null) throw new Error('503'); yield { type: 'memory', path: '/switches.md', content: c.switches }; })() } },
    sessions: {
      create: async (p) => { const s = { id: `sesn_${c.sessions.length + 1}`, cap: Number(p.budget.max_list_cost.amount), title: p.title, events: [], queue: [], status: 'idle', cents: 0, context: 0 }; c.sessions.push(s); return s; },
      update: async (x, p) => { const cap = Number(p.budget.max_list_cost.amount); if (cap <= S(x).cents) throw new Error('400 budget'); S(x).cap = cap; },
      archive: async (x) => { if (S(x).status === 'running') throw new Error('400 running'); S(x).archived = true; },
      retrieve: async (x) => ({ status: S(x).status, archived_at: S(x).archived ? 'then' : null, usage: { list_cost: c.noPrice ? null : { amount: String(S(x).cents), currency: 'USD' }, input_tokens: 1 } }),
      events: {
        list: (x) => (async function* () { yield* [...S(x).events].reverse(); })(),
        send: async (x, { events: [e] }) => {
          const s = S(x); if (s.archived) throw new Error('400 archived');
          if (e.type === 'user.message' && s.cents >= s.cap) throw new Error('400 budget reached');
          if (e.type === 'user.interrupt') { s.run = null; s.open = null; s.queue = []; s.status = 'idle'; c.interrupted = true; return {}; }
          const row = { ...e, id: id(), processed_at: null }; s.events.push(row);
          if (e.type === 'user.message') { s.queue.push(row); s.lag = 1; } // the status stays idle for a moment, as the docs warn
          else { if (c.crash === 'answer') { s.events.pop(); c.crash = null; throw new Error('the Worker died'); } if (s.open !== e.custom_tool_use_id) throw new Error('400 no such call'); s.open = null; s.next = { text: e.content[0].text, bad: e.is_error }; c.results.push(s.next); s.lag = 1; }
          return { data: [row] };
        },
      },
    },
  } };
  return c;
}
export const memory = () => { const m = new Map(); return { m, drop: async (p, test = () => true) => { const keys = [...m].filter(([k, v]) => k.startsWith(p) && test(v)).map(([k]) => k); keys.forEach((k) => m.delete(k)); return keys.length; }, get: async (k) => structuredClone(m.get(k)), put: async (k, v) => { m.set(k, structuredClone(v)); }, list: async (p) => [...m].filter(([k]) => k.startsWith(p)).sort(([a], [b]) => (a < b ? -1 : 1)).map(([, v]) => structuredClone(v)) }; };
