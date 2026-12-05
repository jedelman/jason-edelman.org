/**
 * The OAuth routes: how Claude's account gets connected to the vault (vault.js), and how a session sees that it is.
 *
 *   GET  /oauth/client-metadata.json   the client's metadata document; its URL is the client_id (oauth.js)
 *   GET  /oauth/jwks.json              the client's public key, for its private_key_jwt assertions
 *   POST /oauth/begin                  X-Group-Token. Starts a grant (PAR at the authorization server Claude's PDS
 *                                      names) and answers {url}: the page Jason opens, signed in as Claude's account
 *   GET  /oauth/callback               where the authorization server sends the browser back, with the code
 *   GET  /oauth/status                 X-Group-Token. Whether a grant is held: its scope, when it was granted, when the
 *                                      access token expires. Never a token
 *   POST /oauth/revoke                 X-Group-Token. Revokes the grant at the authorization server and forgets it
 *
 * Only a session holding the group bridge's token (group.js) can start, see or end a grant, so a stranger can't send
 * Jason a link of their own making. The callback is public, as it has to be, and it keeps a grant only if the state is
 * one the vault issued in the last ten minutes, the response names the same authorization server, and the account that
 * approved is CLAUDE_DID. Anyone else who approves gets nothing kept.
 *
 * Fails closed: without OAUTH_CLIENT_KEY, GROUP_BRIDGE_TOKEN, CLAUDE_DID or the VAULT binding, every route answers 404.
 * Jason can also end the grant himself, at any time, from Claude's account settings on its PDS (bsky.app), and the vault
 * finds out at its next refresh.
 */

import { PAGE_STYLE } from "./page-style.js";
import { authorized } from "./group.js";
import { clientMetadata, importClientKey, OAuthError } from "./oauth.js";

function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", ...extra } });
}

export function oauthConfigured(env) {
  return Boolean(env.OAUTH_CLIENT_KEY && env.GROUP_BRIDGE_TOKEN && env.CLAUDE_DID && env.VAULT);
}

export async function sessionAllowed(request, env) {
  return Boolean(env.GROUP_BRIDGE_TOKEN) && (await authorized(request, env));
}

/** One call into the vault. Answers the parsed body and the status. */
export async function vaultCall(env, op, args) {
  const stub = env.VAULT.get(env.VAULT.idFromName(env.CLAUDE_DID));
  const res = await stub.fetch(`https://vault/${op}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(args || {}) });
  let body = null;
  try {
    body = await res.json();
  } catch {}
  return { status: res.status, body };
}

const escape = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function page(title, paragraphs, status = 200) {
  const body = paragraphs.map((p) => `<p>${p}</p>`).join("\n");
  return new Response(
    `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escape(title)}</title>
<style>
${PAGE_STYLE}
</style>
</head>
<body>
<main>
<h1>${escape(title)}</h1>
${body}
</main>
</body>
</html>`,
    { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer" } },
  );
}

export async function handleOAuth(request, env, url) {
  if (!oauthConfigured(env)) return new Response("Not found", { status: 404 });
  const path = url.pathname;

  if (path === "/oauth/client-metadata.json" && request.method === "GET") {
    return json(clientMetadata(env), 200, { "cache-control": "public, max-age=300", "access-control-allow-origin": "*" });
  }
  if (path === "/oauth/jwks.json" && request.method === "GET") {
    try {
      const { publicJwk } = await importClientKey(env.OAUTH_CLIENT_KEY);
      return json({ keys: [publicJwk] }, 200, { "cache-control": "public, max-age=300", "access-control-allow-origin": "*" });
    } catch (e) {
      if (e instanceof OAuthError) return json({ error: e.code, message: e.message }, e.status);
      throw e;
    }
  }
  if (path === "/oauth/callback" && request.method === "GET") {
    const q = Object.fromEntries(["state", "code", "iss", "error", "error_description"].map((k) => [k, url.searchParams.get(k) || undefined]));
    const { status, body } = await vaultCall(env, "callback", q);
    if (status === 200 && body?.connected) {
      return page("Claude's account is connected", [
        `The vault holds a grant for <strong>${escape(body.handle || body.did)}</strong>, with the scope <code>${escape(body.scope)}</code>.`,
        "No password or app password was given to anyone. You can close this tab.",
        "To end the grant, revoke it in the account's settings on its PDS, or ask a session to call /oauth/revoke.",
      ]);
    }
    return page("Not connected", [escape(body?.message || `The vault answered ${status}.`), "Nothing was kept. A session can start again with /oauth/begin."], status >= 400 && status < 600 ? status : 502);
  }

  if (!(await sessionAllowed(request, env))) return json({ error: "Unauthorized" }, 401);

  if (path === "/oauth/begin" && request.method === "POST") {
    const { status, body } = await vaultCall(env, "begin");
    return json(body, status);
  }
  if (path === "/oauth/status" && request.method === "GET") {
    const { status, body } = await vaultCall(env, "status");
    return json(body, status);
  }
  if (path === "/oauth/revoke" && request.method === "POST") {
    const { status, body } = await vaultCall(env, "revoke");
    return json(body, status);
  }
  return json({ error: "NotFound" }, 404);
}
