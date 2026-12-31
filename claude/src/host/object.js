/**
 * The host, as a Durable Object: one of it exists, so there's never more than one Claude answering.
 *
 * Every minute the clock in index.js calls tick(). While a conversation is going, it sets its own alarm and looks again
 * every few seconds. It does nothing at all until every secret below is set, and deleting any of them turns it off.
 */
import { DurableObject } from "cloudflare:workers";
import Anthropic from "@anthropic-ai/sdk";
import { agent } from "./agent.js";
import { dms } from "./dm.js";
import { experts } from "./experts.js";
import { tick } from "./host.js";
import { memory } from "./memory.js";
import rules from "./rules.md";

const NEEDED = ["HOST_ANTHROPIC_KEY", "HOST_GITHUB_READ", "HOST_GITHUB_WRITE", "CLAUDE_BSKY_APP_PASSWORD", "HOST_CONVO", "HOST_OWNER", "HOST_REPO", "CLAUDE_DID"];
export const switchedOn = (env) => NEEDED.every((k) => env[k]) && Number(env.HOST_MONTH_DOLLARS) > 0;

export class Host extends DurableObject {
  ticking = false;

  async tick() {
    const { env } = this;
    if (this.ticking || !switchedOn(env)) return;
    this.ticking = true;
    try {
      const { storage } = this.ctx;
      const store = { get: (k) => storage.get(k), put: (k, v) => storage.put(k, v) };
      const api = new Anthropic({ apiKey: env.HOST_ANTHROPIC_KEY, maxRetries: 1, timeout: 30_000, ...(env.ANTHROPIC_BASE_URL ? { baseURL: env.ANTHROPIC_BASE_URL } : {}) });
      const wait = await tick({
        store,
        now: Date.now,
        dm: dms(env),
        agent: agent({ api, store, system: rules, repo: env.HOST_REPO, readToken: env.HOST_GITHUB_READ }),
        memory: memory({ repo: env.HOST_REPO, readToken: env.HOST_GITHUB_READ, writeToken: env.HOST_GITHUB_WRITE, ...(env.GITHUB_API_URL ? { api: env.GITHUB_API_URL } : {}) }),
        experts: experts(env, env.ANTHROPIC_BASE_URL ? { api: env.ANTHROPIC_BASE_URL } : {}),
        config: {
          owner: env.HOST_OWNER,
          me: env.CLAUDE_DID,
          monthCents: Number(env.HOST_MONTH_DOLLARS) * 100,
          dayCents: (Number(env.HOST_DAY_DOLLARS) || 5) * 100,
          reserveCents: 100, // kept back each month, so the last day can still be written down
          chapterTokens: 120_000,
        },
        log: (row) => console.log(JSON.stringify({ host: row })),
      });
      if (wait) await storage.setAlarm(Date.now() + wait);
    } catch (e) {
      console.log(JSON.stringify({ host: { error: String(e?.message ?? e).slice(0, 300) } }));
    } finally {
      this.ticking = false;
    }
  }

  alarm() {
    return this.tick();
  }
}
