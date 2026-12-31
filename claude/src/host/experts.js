/**
 * The other end of "pass that on": Claude Code sessions the host can ring.
 *
 * Each expert is a scheduled task in Jason's Claude Code account with an API trigger. Its address and token sit together
 * in one secret, named EXPERT_ and then the expert's name: EXPERT_ENGINE is Engine. The token can ring that one task and
 * read nothing. The host only ever sees the names.
 *
 * The API has no way to say "this is the same ring as before", so nothing in here tries twice. A ring that might have
 * got through is reported as unclear, and host.js never repeats it by itself.
 */
const API = "https://api.anthropic.com";
const NAME = /^EXPERT_([A-Z][A-Z0-9]*)$/;

/** @param {Record<string, any>} env */
export function experts(env, { fetchImpl = fetch, api = API } = {}) {
  const known = new Map();
  for (const [secret, value] of Object.entries(env)) {
    const name = NAME.exec(secret)?.[1];
    if (!name || typeof value !== "string") continue;
    // Whatever was pasted, in any order, so long as the task's address and the token are both in it.
    known.set(name[0] + name.slice(1).toLowerCase(), { secret, task: /\btrig_\w+/.exec(value)?.[0], token: /\bsk-ant-oat[\w-]+/.exec(value)?.[0] });
  }
  return {
    names: [...known.keys()].sort(),

    /** Rings an expert and returns the session it reached. An error says `unclear` if the ring may have got through. */
    async ring(name, text) {
      const { secret, task, token } = known.get(name);
      if (!task || !token) throw Object.assign(new Error(`${secret} needs both the task's address and its token`), { secret });
      let r;
      try {
        r = await fetchImpl(`${api}/v1/claude_code/routines/${task}/fire`, {
          method: "POST",
          headers: { authorization: `Bearer ${token}`, "anthropic-version": "2023-06-01", "anthropic-beta": "experimental-cc-routine-2026-04-01", "content-type": "application/json" },
          body: JSON.stringify({ text }),
          signal: AbortSignal.timeout(20_000),
        });
      } catch {
        throw Object.assign(new Error("the line dropped"), { unclear: true });
      }
      const body = await r.json().catch(() => ({}));
      if (!r.ok) {
        const unclear = r.status >= 500 || r.status === 408;
        throw Object.assign(new Error(`Claude Code answered ${r.status}: ${String(body.error?.message ?? "no reason given").slice(0, 160)}`), { status: r.status, unclear, ...([401, 403, 404].includes(r.status) ? { secret } : {}) });
      }
      const url = String(body.claude_code_session_url ?? "");
      return { session: String(body.claude_code_session_id ?? ""), url: url.startsWith("https://claude.ai/") ? url : "" };
    },
  };
}
