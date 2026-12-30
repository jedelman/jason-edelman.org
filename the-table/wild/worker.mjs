// The Cloudflare Worker around it. One durable object holds the table, so there's never more than one of them awake.
// It does nothing at all until it has an Anthropic key, an account, and an address to email when somebody may be in danger. With TRIAL set it only rehearses,
// against a pretend Bluesky.
import { DurableObject } from 'cloudflare:workers';
import Anthropic from '@anthropic-ai/sdk';
import { tick, toolList } from './table.mjs';
import { claude } from './claude.mjs';
import { bsky } from './bsky.mjs';
import { install } from './install.mjs';
import { trial, PLANS } from './trial.mjs';
import { publicRules } from './rules.mjs';
import { FIRST } from './switches.mjs';
import { RAW } from '../table/site/code.js';
import rulesMd from '../table/site/rules.md';

const number = (v, fallback) => { const n = Number(v); return v !== undefined && v !== '' && Number.isFinite(n) && n >= 0 ? n : fallback; };
/** Their code, from the public repo: the copy everybody else can read. */
const code = async (file) => { const r = await fetch(RAW + file, { signal: AbortSignal.timeout(10_000) }); if (!r.ok) throw new Error(`${r.status}`); return r.text(); };
export class Table extends DurableObject {
  busy = false;
  async tick() {
    const { env } = this, s = this.ctx.storage; if (this.busy || !env.ANTHROPIC_API_KEY) return; this.busy = true;
    const shelf = (p) => ({ get: (k) => s.get(p + k), put: (k, v) => s.put(p + k, v), list: async (prefix) => [...(await s.list({ prefix: p + prefix })).values()],
      drop: async (prefix, test = () => true) => { const keys = [...(await s.list({ prefix: p + prefix }))].filter(([, v]) => test(v)).map(([k]) => k); for (let i = 0; i < keys.length; i += 128) await s.delete(keys.slice(i, i + 128)); return keys.length; } });
    const mail = (subject, text) => env.MAIL.send({ to: env.ALERT_TO, from: { email: 'table@jason-edelman.org', name: 'The table' }, subject, text });
    const api = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }), rules = publicRules(rulesMd);
    try {
      if (env.TRIAL) {
        if ((await s.get(`trial:${env.TRIAL}:trial`))?.done) return; // rehearsed already
        const until = Date.now() + 8 * 60_000; let t;
        do { t = await trial({ api, store: shelf(`trial:${env.TRIAL}:`), rules, code, ...PLANS[env.TRIAL] }); await env.RESULTS.put(`trial:${env.TRIAL}`, JSON.stringify({ ...t, world: undefined }, null, 1)); } while (!t.done && Date.now() < until);
        return;
      }
      if (!env.HANDLE || !env.APP_PASSWORD || !env.ALERT_TO) return;
      const store = shelf(''), made = await install({ api, store, name: 'The table', system: rules, tools: toolList(), switches: FIRST });
      const log = await tick({
        store, now: Date.now, rules, code,
        alert: ({ link, why }) => mail('Someone who talked to the bot may be in danger', `Please look at their post yourself:\n${link}\n\nWhy this was sent: ${why}\n\nThe bot is told to answer kindly and point them to 988 or findahelpline.com. It can't do more than that.`),
        news: ({ from, to, why }) => mail(from ? 'They want to change the sign' : "They're ready to put their sign up", `${from ? `It says now:\n${from}\n\nThey'd like it to say` : 'It will say'}:\n${to}\n\nWhy: ${why}\n\nThat happens by itself in a day. To stop it, write "sign: hold" on the switches page in the Claude Console. Or go and talk to them about it.`),
        bsky: bsky({ service: env.PDS, handle: env.HANDLE, password: env.APP_PASSWORD, store }),
        claude: claude({ api, agent: made.agent, environment: made.environment, store: made.store }),
        config: { monthCents: number(env.MONTH_DOLLARS, 0) * 100, reserveCents: 100, chapterTokens: number(env.STRETCH_TOKENS, 60_000), agentVersion: made.version, perTick: number(env.PER_TICK, 3) },
      });
      for (const row of log) console.log(JSON.stringify(row));
    } catch (e) {
      const error = String(e?.message ?? e).slice(0, 300); console.log(JSON.stringify({ error }));
      if (env.TRIAL) await env.RESULTS.put(`trial:${env.TRIAL}:error`, JSON.stringify({ at: new Date().toISOString(), error }));
    } finally { this.busy = false; }
  }
}
export default {
  async scheduled(_, env) { await env.TABLE.get(env.TABLE.idFromName('table')).tick(); },
  fetch: () => new Response('Nobody lives at this address.', { status: 404 }),
};
