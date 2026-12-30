// The Worker makes its own agent, empty environment and switches page the first time it runs with a key, and updates the agent when the rules change.
// That way the key only ever lives in the Worker. Each id is written down as soon as it exists.
/** @typedef {import('@anthropic-ai/sdk').default} Anthropic */
/** @param {{ api: Anthropic, store: any, name: string, system: string, tools: any[], switches: string, model?: { id: string, effort: 'low' | 'medium' | 'high' } }} o */
export async function install({ api, store, name, system, tools, switches, model = { id: 'claude-opus-5-6', effort: 'medium' } }) {
  const { beta } = api, made = (await store.get('made')) ?? {}, keep = async (more) => { Object.assign(made, more); await store.put('made', made); };
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([model, system, tools]))), print = [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
  if (!made.environment) await keep({ environment: (await beta.environments.create({ name, config: { type: 'cloud', networking: { type: 'limited', allowed_hosts: [] } } })).id });
  if (!made.agent) { const a = await beta.agents.create({ name, model, system, tools }); await keep({ agent: a.id, version: String(a.version), print }); }
  else if (made.print !== print) { const old = await beta.agents.retrieve(made.agent), a = await beta.agents.update(made.agent, { version: old.version, model, system, tools }); await keep({ version: String(a.version), print }); }
  if (!made.store) await keep({ store: (await beta.memoryStores.create({ name: `${name}: switches`, description: `Jason's switches for ${name}. The agent can't see this.` })).id });
  if (!made.page) await keep({ page: (await beta.memoryStores.memories.create(made.store, { path: '/switches.md', content: switches })).id });
  return made;
}
