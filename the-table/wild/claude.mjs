// Their one session with Claude, through the official SDK. One is live at a time, so there's only ever one to watch in the Console.
/** @typedef {import('@anthropic-ai/sdk').default} Anthropic */

const cents = (m) => { const n = Number(m?.amount); return m && m.currency === 'USD' && Number.isFinite(n) ? n : null; };

/** @param {{ api: Anthropic, agent: string, environment: string, store: string, sleep?: (ms: number) => Promise<unknown>, now?: () => number }} o */
export function claude({ api, agent, environment, store, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), now = Date.now }) {
  const sessions = api.beta.sessions;
  return {
    async switches() {
      for await (const m of api.beta.memoryStores.memories.list(store, { path_prefix: '/', view: 'full' })) if (m.type === 'memory' && m.path === '/switches.md') return m.content ?? null;
      return null;
    },
    /** Opens a session with a hard dollar limit that Anthropic enforces. */
    async open(title, capCents) {
      const s = await sessions.create({ agent, environment_id: environment, title, budget: { type: 'limit', max_list_cost: { amount: String(Math.floor(capCents)), currency: 'USD' } } });
      return s.id;
    },
    /** Lets a session spend a little more. Used so they can write their last journal entry when a month's money has run out. */
    async allow(id, capCents) { await sessions.update(id, { budget: { type: 'limit', max_list_cost: { amount: String(Math.ceil(capCents)), currency: 'USD' } } }); },
    async close(id) { await sessions.archive(id); },
    async interrupt(id) { await sessions.events.send(id, { events: [{ type: 'user.interrupt' }] }); },
    /** What it has cost in cents, or null if that can't be read. */
    async look(id) {
      let s; try { s = await sessions.retrieve(id); } catch (e) { if (e?.status === 404) return { status: 'gone', cents: null }; throw e; }
      return { status: s.archived_at ? 'gone' : s.status, cents: cents(s.usage?.list_cost) ?? (s.usage?.input_tokens ? null : 0) };
    },
    async say(id, text) { const r = await sessions.events.send(id, { events: [{ type: 'user.message', content: [{ type: 'text', text }] }] }); const m = r.data?.[0]?.id; if (!m) throw new Error('the message went out without an id'); return m; },
    async answer(id, call, text, bad) { await sessions.events.send(id, { events: [{ type: 'user.custom_tool_result', custom_tool_use_id: call, content: [{ type: 'text', text }], is_error: bad }] }); },
    /** Everything since the event we last dealt with, oldest first. */
    async since(id, anchor) {
      const out = [];
      for await (const e of sessions.events.list(id, { order: 'desc', limit: 100 })) { if (e.id === anchor) break; out.push(e); }
      return out.reverse();
    },
    /**
     * Answers their tool calls until the session is quiet. If `message` is given, waits until that message has been dealt with.
     * onTool(name, input, callId) returns { text, bad }.
     */
    async settle(id, { anchor, message, ours, onTool, onJason, ms = 240_000 }) {
      const done = new Set(), end = now() + ms; let context = null, read = 0, wait = 1000;
      for (;;) {
        const events = await this.since(id, anchor);
        for (const e of events) if (e.type === 'user.custom_tool_result') done.add(e.custom_tool_use_id);
        for (; read < events.length; read++) {
          const e = events[read];
          if (e.type === 'user.message' && !ours.has(e.id)) await onJason(e.content.map((c) => (c.type === 'text' ? c.text : '')).join('\n'));
          if (e.type === 'span.model_request_end' && !e.is_error) { const u = e.model_usage; context = u.input_tokens + u.cache_read_input_tokens + u.cache_creation_input_tokens + u.output_tokens; }
        }
        for (const e of events) if (e.type === 'agent.custom_tool_use' && !done.has(e.id) && (e.evaluated_permission ?? 'allow') === 'allow') {
          const r = await onTool(e.name, e.input, e.id); await this.answer(id, e.id, r.text, r.bad); done.add(e.id);
        }
        const open = events.some((e) => e.type === 'agent.custom_tool_use' && !done.has(e.id));
        // Done means the last thing on the record is them stopping, after everything anyone has said to them. The status alone lags behind.
        const spoke = events.findLastIndex((e) => e.type.startsWith('user.')), rest = events.findLastIndex((e) => e.type === 'session.status_idle'), stop = events[rest];
        const heard = (!message || events.some((e) => e.id === message)) && (spoke < 0 || (rest > spoke && stop?.type === 'session.status_idle' && stop.stop_reason.type !== 'requires_action'));
        const late = now() > end, dead = events.some((e) => e.type === 'session.status_terminated');
        if (!late && !dead && (open || !heard)) { await sleep(wait); wait = Math.min(wait + 500, 4000); continue; }
        const { status, cents: spent } = await this.look(id);
        if (dead || status === 'terminated' || status === 'gone') return { quiet: false, over: true, anchor, context, cents: spent };
        const after = heard && !open && status === 'idle' ? await this.since(id, anchor) : null;
        if (after && after.length === events.length) return { quiet: true, over: false, anchor: events.at(-1)?.id ?? anchor, context, cents: spent, stop: stop?.type === 'session.status_idle' ? (stop.stop_details?.type ?? stop.stop_reason.type) : 'end_turn' };
        if (late) return { quiet: false, over: false, anchor, context, cents: spent };
        await sleep(wait);
      }
    },
  };
}
