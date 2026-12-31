// The set as a place agents come to work. The page is the client in the Agent Client Protocol (ACP): what you say is the
// agent's prompt, and what it wants to ask you comes up in front of you. It also lends the agent its hands. ACP lets a client
// serve tools down the same line (the MCP-over-ACP proposal), so an agent that has never seen this place is given `look`,
// `bring`, `direct` and `see` when it arrives, and needs nothing installed. Any agent that takes tools that way can join.
const MCP = '2026-07-28';

export class Crew extends EventTarget {
  name = 'The crew'; ready = false; busy = 0; asking = null; #id = 0; #waits = new Map(); #said = ''; #line = Promise.resolve();

  /** where: the socket. tools: [{ name, description, inputSchema, run(args) }]. rules: what to know about working here. */
  constructor(where, tools, rules) { super(); this.where = where; this.tools = tools; this.rules = rules; this.serverId = `set:${Math.random().toString(36).slice(2, 10)}`; }
  #tell(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }
  #send(m) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify({ jsonrpc: '2.0', ...m })); }
  #call(method, params) { return new Promise((yes, no) => { const id = ++this.#id; this.#waits.set(id, [yes, no]); this.#send({ id, method, params }); }); }

  /** Connect, shake hands and open a session. Says what went wrong in plain words if it can't. */
  async join() {
    const hello = await new Promise((yes, no) => {
      const ws = this.ws = new WebSocket(this.where); this.hello = yes; ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } this.#hear(m); };
      ws.onerror = () => no(new Error('Nobody’s answering. Is the crew’s program running?')); ws.onclose = () => { const was = this.ready; this.ready = false; this.busy = 0; this.asking = null; no(new Error('The crew’s program hung up.')); for (const [, w] of this.#waits.values()) w(new Error('The crew dropped out.')); this.#waits.clear(); if (was) this.#tell('lost'); };
    });
    const me = await this.#call('initialize', { protocolVersion: 1, clientCapabilities: {}, clientInfo: { name: 'the-set', title: 'The set', version: '1' } }), can = me.agentCapabilities ?? {}; this.name = me.agentInfo?.title || me.agentInfo?.name || hello.agent || this.name;
    if (!can.mcpCapabilities?.acp) { this.ws.close(); throw new Error(`${this.name} can’t take tools from the place it’s in yet, so it can’t build here.`); }
    // _meta is for Claude's adapter: no files, no shell, none of the person's own settings or connectors. Other agents ignore it.
    const own = can.sessionCapabilities?.systemPrompt, s = await this.#call('session/new', { cwd: hello.cwd, mcpServers: [{ type: 'acp', name: 'set', serverId: this.serverId }], ...(own ? { systemPrompt: { mode: own.mode?.override ? 'override' : 'append', content: [{ type: 'text', text: this.rules }] } } : {}), _meta: { claudeCode: { options: { tools: [], settingSources: [], strictMcpConfig: true } } } });
    this.session = s.sessionId; this.#told = !!own; const ask = s.modes?.availableModes?.find(m => m.id === 'default'); if (ask && s.modes.currentModeId !== ask.id) await this.#call('session/set_mode', { sessionId: this.session, modeId: ask.id }); this.ready = true; return this;
  }
  #told = false;

  /** Ask for something. Asks wait their turn. Resolves to what the agent said when it finished. */
  ask(words) {
    this.busy++; const turn = this.#line.then(async () => { this.#said = ''; const text = this.#told ? words : `${this.rules}\n\n${words}`; this.#told = true; const { stopReason } = await this.#call('session/prompt', { sessionId: this.session, prompt: [{ type: 'text', text }] }); return { said: this.#said.trim(), why: stopReason }; });
    this.#line = turn.catch(() => {}); return turn.finally(() => { this.busy = Math.max(0, this.busy - 1); });
  }
  /** Your answer to what it asked. Only a held pad says yes; nothing spoken gets here. */
  answer(yes) { const a = this.asking; if (!a) return; this.asking = null; const o = a.options.find(o => o.kind === (yes ? 'allow_once' : 'reject_once')); this.#send({ id: a.id, result: { outcome: o ? { outcome: 'selected', optionId: o.optionId } : { outcome: 'cancelled' } } }); this.#tell('answered', yes); }

  #hear(m) {
    if (m.method === undefined) { const w = this.#waits.get(m.id); this.#waits.delete(m.id); return w && (m.error ? w[1](new Error(m.error.message || 'The crew couldn’t do that.')) : w[0](m.result)); }
    const p = m.params ?? {}, back = r => this.#send({ id: m.id, ...r });
    if (m.method === '_crew/hello') return this.hello(p);
    if (m.method === 'session/update') { const u = p.update ?? {}; if (u.sessionUpdate === 'agent_message_chunk' && u.content?.type === 'text') this.#said += u.content.text; else if (u.sessionUpdate === 'tool_call') { this.#said = ''; this.#tell('working', String(u.title ?? '')); } return; } // only what it says after its last bit of work is worth reading in there
    if (m.method === 'session/request_permission') {
      const t = p.toolCall ?? {}, options = p.options ?? [], what = String(t.title ?? 'do something'), ours = this.tools.some(x => [`mcp__set__${x.name}`].includes(t.name ?? t._meta?.claudeCode?.toolName ?? what)); if (this.asking) this.answer(false); this.asking = { id: m.id, options, what };
      return ours ? this.answer(true) : this.#tell('asks', what); // the set's own tools only touch the set, and the bottom button takes any of it back
    }
    if (m.method === 'mcp/message') return p.serverId === this.serverId ? this.#serve(p).then(r => back({ result: r })) : back({ error: { code: -32002, message: 'No such server.' } });
    if (m.id !== undefined) back({ error: { code: -32601, message: `The set doesn’t do ${m.method}.` } });
  }

  async #serve({ method, params }) {
    const done = r => ({ result: { resultType: 'complete', ...r } }), about = { ttlMs: 0, cacheScope: 'private' };
    if (method === 'server/discover') return done({ ...about, supportedVersions: [MCP], capabilities: { tools: {} }, serverInfo: { name: 'the-set', title: 'The set', version: '1' }, instructions: this.rules });
    if (method === 'tools/list') return done({ ...about, tools: this.tools.map(({ run, ...t }) => t) }); if (method !== 'tools/call') return { error: { code: -32601, message: `No ${method} here.` } };
    const t = this.tools.find(t => t.name === params?.name); if (!t) return { error: { code: -32602, message: 'No such tool.' } };
    try { const r = await t.run(params.arguments ?? {}); return done({ content: [r.image ? { type: 'image', data: r.image, mimeType: 'image/jpeg' } : { type: 'text', text: typeof r === 'string' ? r : JSON.stringify(r) }], isError: !!r.wrong }); } catch (e) { return done({ content: [{ type: 'text', text: `That broke something on the set: ${e.message}` }], isError: true }); }
  }
}
