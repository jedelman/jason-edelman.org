/**
 * The host's mind: a Claude Managed Agent, through the official SDK. Anthropic runs the loop and the container.
 *
 * The container has no network. It holds a copy of the memory, cloned with a token that can only read, which stays
 * outside the container. Everything the host can change goes through the three tools below, and this program runs those.
 */
/** @typedef {import("@anthropic-ai/sdk").default} Anthropic */

/** @type {import("@anthropic-ai/sdk/resources/beta/agents").AgentCreateParams["model"]} */
const MODEL = { id: "claude-opus-5-6", effort: "medium" };
const NAME = "Claude, the host";

/** @type {import("@anthropic-ai/sdk/resources/beta/agents").AgentCreateParams["tools"]} */
export const TOOLS = [
  {
    type: "agent_toolset_20260401",
    default_config: { enabled: false, permission_policy: { type: "auto" } },
    configs: ["bash", "read", "glob", "grep"].map((name) => /** @type {any} */ ({ name, enabled: true })),
  },
  {
    type: "custom",
    name: "save_page",
    description: "Replaces one of your pages in the memory. Every Claude can read it from then on.",
    input_schema: {
      type: "object",
      properties: {
        page: { type: "string", enum: ["day", "notebook", "now"], description: "day: today's page. notebook: what you need to know from here on. now: the one page every session reads." },
        text: { type: "string", description: "The whole page, in Markdown. At most 20,000 characters for day, 12,000 for notebook and 6,000 for now." },
      },
      required: ["page", "text"],
    },
  },
  {
    type: "custom",
    name: "ask_to_keep",
    description: "Asks Jason whether to keep a belief about him, or a standing rule about working with him. He sees these exact words and says keep or drop. If he keeps it, you'll wake up with it from then on.",
    input_schema: {
      type: "object",
      properties: {
        text: { type: "string", description: "What to keep, in one or two sentences. At most 400 characters." },
        why: { type: "string", description: "What made you think so, in one sentence. At most 300 characters." },
      },
      required: ["text", "why"],
    },
  },
  {
    type: "custom",
    name: "pass_on",
    description: "Passes Jason's messages on to a Claude Code session that works on something with him, and starts it working. The program copies his words in exactly as he sent them; you only pick which. It sends him the link to the session. It can't be taken back, and it uses his plan.",
    input_schema: {
      type: "object",
      properties: {
        to: { type: "string", description: "Whose session, by name, from sessions_you_can_reach." },
        messages: { type: "array", items: { type: "integer" }, description: "The numbers of his messages, as in #12. At least one has to be new to that session and less than a day old." },
        note: { type: "string", description: "Optional: what the session needs and his words don't say, such as which file or pull request he means. It's marked as yours, not his. Don't restate him. At most 1,000 characters." },
      },
      required: ["to", "messages"],
    },
  },
];

const cents = (m) => (m && m.currency === "USD" && Number.isFinite(Number(m.amount)) ? Number(m.amount) : null);
/** @returns {import("@anthropic-ai/sdk/resources/beta/sessions").SessionCreateParams["budget"]} */
const budget = (n) => ({ type: "limit", max_list_cost: { amount: String(Math.floor(n)), currency: "USD" } });
const textOf = (content) => content.map((c) => (c.type === "text" ? c.text : "")).join("");

/** @param {{ api: Anthropic, store: { get(k: string): Promise<any>, put(k: string, v: any): Promise<any> }, system: string, repo: string, readToken: string }} o */
export function agent({ api, store, system, repo, readToken }) {
  const { beta } = api;
  const mine = async (work) => {
    try {
      return await work();
    } catch (e) {
      throw Object.assign(e, { where: "anthropic" });
    }
  };
  // Never retried in here: a call can fail after it got through, and host.js checks for that before saying anything twice.
  const send = (id, event) => mine(() => beta.sessions.events.send(id, { events: [event] }, { maxRetries: 0 }));

  return {
    /** Makes the agent and its empty, offline container the first time, and updates the agent when its rules change. Returns a fingerprint of the rules. */
    ready: () =>
      mine(async () => {
        const made = (await store.get("made")) ?? {};
        const keep = async (more) => store.put("made", Object.assign(made, more));
        const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([MODEL, system, TOOLS])));
        const print = [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
        if (!made.environment) {
          const e = await beta.environments.create({ name: NAME, config: { type: "cloud", networking: { type: "limited", allowed_hosts: [] } } });
          await keep({ environment: e.id });
        }
        if (!made.agent) {
          const a = await beta.agents.create({ name: NAME, model: MODEL, system, tools: TOOLS });
          await keep({ agent: a.id, print });
        } else if (made.print !== print) {
          const old = await beta.agents.retrieve(made.agent);
          await beta.agents.update(made.agent, { version: old.version, model: MODEL, system, tools: TOOLS });
          await keep({ print });
        }
        return print;
      }),

    /** Costs nothing. Throws if the key has stopped working. */
    check: () => mine(async () => void (await beta.agents.list({ limit: 1 }))),

    /** Opens a session with a hard dollar limit that Anthropic enforces. */
    open: (title, limit) =>
      mine(async () => {
        const { agent: id, environment } = await store.get("made");
        const s = await beta.sessions.create({
          agent: id,
          environment_id: environment,
          title,
          budget: budget(limit),
          resources: [{ type: "github_repository", url: `https://github.com/${repo}`, authorization_token: readToken, checkout: { type: "branch", name: "main" } }],
        });
        return s.id;
      }),
    allow: (id, limit) => mine(() => beta.sessions.update(id, { budget: budget(limit) })),
    close: (id) => mine(() => beta.sessions.archive(id)),
    interrupt: (id) => send(id, { type: "user.interrupt" }),

    /** Says something, and returns the id of what was said. */
    async say(id, text) {
      const r = await send(id, { type: "user.message", content: [{ type: "text", text }] });
      const said = r.data?.[0]?.id;
      if (!said) throw Object.assign(new Error("the message went out without an id"), { where: "anthropic" });
      return said;
    },
    answer: (id, call, { text, bad = false }) => send(id, { type: "user.custom_tool_result", custom_tool_use_id: call, content: [{ type: "text", text }], is_error: bad }),
    refuse: (id, call) => send(id, { type: "user.tool_confirmation", tool_use_id: call, result: "deny", deny_message: "Nobody is here to approve that. Find another way, or tell Jason you can't." }),

    /** What it has cost so far, in cents. Null if that can't be read. */
    spent: (id) =>
      mine(async () => {
        const s = await beta.sessions.retrieve(id);
        return cents(s.usage?.list_cost) ?? (s.usage?.input_tokens ? null : 0);
      }),

    /** Everything since the event we last dealt with, oldest first, boiled down to what the host's day needs. */
    since: (id, anchor) =>
      mine(async () => {
        const out = [];
        for await (const e of beta.sessions.events.list(id, { order: "desc", limit: 100 })) {
          if (e.id === anchor) break;
          out.push(e);
        }
        return out.reverse().map((e) => {
          if (e.type === "agent.message") return { id: e.id, kind: "words", text: textOf(e.content) };
          if (e.type === "agent.custom_tool_use" || e.type === "agent.tool_use") return { id: e.id, kind: e.type === "agent.tool_use" ? "theirs" : "tool", name: e.name, input: e.input, may: e.evaluated_permission ?? "allow" };
          if (e.type === "user.custom_tool_result") return { id: e.id, kind: "answered", call: e.custom_tool_use_id };
          if (e.type === "user.tool_confirmation") return { id: e.id, kind: "answered", call: e.tool_use_id };
          if (e.type === "user.message" || e.type === "user.interrupt") return { id: e.id, kind: "said", text: e.type === "user.message" ? textOf(e.content) : "" };
          if (e.type === "session.status_idle") return { id: e.id, kind: "rest", why: e.stop_reason.type };
          if (e.type === "session.status_terminated" || e.type === "session.deleted") return { id: e.id, kind: "dead" };
          if (e.type === "span.model_request_end" && !e.is_error) {
            const u = e.model_usage;
            return { id: e.id, kind: "size", tokens: u.input_tokens + u.cache_read_input_tokens + u.cache_creation_input_tokens + u.output_tokens };
          }
          return { id: e.id, kind: "other" };
        });
      }),
  };
}
