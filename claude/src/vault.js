/**
 * The vault: the one place Claude's OAuth grant lives. A Durable Object with a single instance, named by CLAUDE_DID.
 *
 * Why a Durable Object and not KV: refresh tokens are single-use, and an authorization server may end the whole grant
 * when a spent one comes back. KV is eventually consistent between locations, so two isolates could read the same
 * refresh token and both spend it. One object, one isolate at a time, and a lock around refresh keep it to one.
 *
 * Nothing leaves the vault but results. The tokens, the grant's DPoP key and the client's assertions never cross its
 * boundary: the Worker asks it to start a grant, finish one, say what it holds, make one XRPC call from XRPC_ALLOW, or
 * revoke. That is the shape the agent-hosting brief calls the vault with hands (jason-edelman.org briefs/agent-hosting.md),
 * and the MCP authorization spec asks for it too: an MCP server must not pass a client's token through to another
 * service, so it holds its own.
 *
 * The Worker talks to it over fetch, one POST per operation (begin, callback, status, xrpc, revoke), with a JSON body.
 */

import {
  JWT_BEARER,
  DEFAULT_PLC,
  OAuthError,
  clientAssertion,
  clientMetadata,
  dpopProof,
  generateDpopKey,
  importClientKey,
  importDpopKey,
  oauthPost,
  randomToken,
  refusal,
  resolveAuthServer,
  resolveDid,
  scopeOf,
  sha256b64url,
} from "./oauth.js";

const GRANT_KEY = "grant";
const PENDING_PREFIX = "pending:";
const PENDING_TTL_MS = 10 * 60 * 1000;
const REFRESH_EARLY_MS = 60 * 1000;

/** The only XRPC methods the vault will make with the grant. Each one is a decision; add them one at a time. */
export const XRPC_ALLOW = new Set([
  "com.atproto.server.getSession",
  "com.atproto.repo.createRecord",
  "com.atproto.repo.deleteRecord",
  "com.atproto.repo.getRecord",
  "com.atproto.repo.listRecords",
]);

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8" } });
}

const isDpop = (type) => typeof type === "string" && type.toLowerCase() === "dpop";

export class ClaudeVault {
  constructor(state, env, fetchImpl) {
    this.storage = state.storage;
    this.env = env;
    this.fetchImpl = fetchImpl || ((...a) => fetch(...a));
    this.refreshing = null;
  }

  async fetch(request) {
    const op = new URL(request.url).pathname.replace(/^\/+/, "");
    let args = {};
    if (request.method === "POST") {
      try {
        args = (await request.json()) || {};
      } catch {
        return json({ error: "InvalidRequest", message: "body must be JSON" }, 400);
      }
    }
    try {
      if (op === "begin") return json(await this.begin());
      if (op === "callback") return json(await this.callback(args));
      if (op === "status") return json(await this.status());
      if (op === "xrpc") return json(await this.xrpc(args));
      if (op === "revoke") return json(await this.revoke());
      return json({ error: "NotFound" }, 404);
    } catch (e) {
      if (e instanceof OAuthError) return json({ error: e.code, message: e.message }, e.status);
      console.log(JSON.stringify({ vault: "error", op, message: String(e?.message || e).slice(0, 200) }));
      return json({ error: "VaultError", message: "the vault failed" }, 500);
    }
  }

  get did() {
    return this.env.CLAUDE_DID;
  }

  async client() {
    if (!this.env.OAUTH_CLIENT_KEY) throw new OAuthError("no client key", 404, "NotFound");
    if (!this._client) this._client = await importClientKey(this.env.OAUTH_CLIENT_KEY);
    return this._client;
  }

  async assertionParams(issuer) {
    const meta = clientMetadata(this.env);
    return { client_id: meta.client_id, client_assertion_type: JWT_BEARER, client_assertion: await clientAssertion(await this.client(), meta.client_id, issuer) };
  }

  // ---- Starting and finishing a grant ------------------------------------------------------------------------------

  async begin() {
    const meta = clientMetadata(this.env);
    const account = await resolveDid(this.fetchImpl, this.did, this.env.PLC_URL || DEFAULT_PLC);
    const as = await resolveAuthServer(this.fetchImpl, account.pds);
    const dpop = await generateDpopKey();
    const state = randomToken(24);
    const verifier = randomToken(32);
    const challenge = await sha256b64url(verifier);
    const { status, body, nonce } = await oauthPost(
      this.fetchImpl,
      as.pushed_authorization_request_endpoint,
      async () => ({
        ...(await this.assertionParams(as.issuer)),
        response_type: "code",
        redirect_uri: meta.redirect_uris[0],
        scope: scopeOf(this.env),
        state,
        code_challenge: challenge,
        code_challenge_method: "S256",
        login_hint: account.handle || account.did,
      }),
      dpop,
    );
    if ((status !== 201 && status !== 200) || typeof body?.request_uri !== "string") {
      throw new OAuthError(`the authorization server refused the request: ${refusal(body, status)}`);
    }
    await this.dropStalePending();
    await this.storage.put(PENDING_PREFIX + state, {
      created: Date.now(),
      verifier,
      dpopJwk: dpop.privateJwk,
      asNonce: nonce || null,
      did: account.did,
      handle: account.handle,
      pds: account.pds,
      issuer: as.issuer,
      tokenEndpoint: as.token_endpoint,
      revocationEndpoint: as.revocation_endpoint || null,
    });
    const url = new URL(as.authorization_endpoint);
    url.searchParams.set("client_id", meta.client_id);
    url.searchParams.set("request_uri", body.request_uri);
    return { url: url.href, expiresIn: body.expires_in ?? null, account: account.handle || account.did };
  }

  async dropStalePending() {
    const all = await this.storage.list({ prefix: PENDING_PREFIX });
    for (const [k, v] of all) if (!v || Date.now() - v.created > PENDING_TTL_MS) await this.storage.delete(k);
  }

  async callback({ state, code, iss, error, error_description }) {
    if (typeof state !== "string" || !state) throw new OAuthError("no state", 400, "InvalidRequest");
    const key = PENDING_PREFIX + state;
    const pending = await this.storage.get(key);
    if (pending) await this.storage.delete(key);
    if (!pending || Date.now() - pending.created > PENDING_TTL_MS) throw new OAuthError("unknown or expired state; start again", 400, "InvalidRequest");
    if (error) throw new OAuthError(`not approved: ${String(error).slice(0, 100)}${error_description ? ` (${String(error_description).slice(0, 200)})` : ""}`, 400, "NotApproved");
    if (iss !== pending.issuer) throw new OAuthError("the response came from another authorization server", 400, "InvalidRequest");
    if (typeof code !== "string" || !code) throw new OAuthError("no code", 400, "InvalidRequest");

    const dpop = await importDpopKey(pending.dpopJwk);
    const meta = clientMetadata(this.env);
    const { status, body, nonce } = await oauthPost(
      this.fetchImpl,
      pending.tokenEndpoint,
      async () => ({
        ...(await this.assertionParams(pending.issuer)),
        grant_type: "authorization_code",
        code,
        redirect_uri: meta.redirect_uris[0],
        code_verifier: pending.verifier,
      }),
      dpop,
      pending.asNonce,
    );
    if (status !== 200 || !body) throw new OAuthError(`the token request was refused: ${refusal(body, status)}`);
    // The account that approved must be Claude's. The authorization server is the one Claude's PDS names (begin), so a
    // sub of CLAUDE_DID from it settles who this grant is for.
    if (body.sub !== this.did || pending.did !== this.did) {
      throw new OAuthError("the grant is for another account; only Claude's account can be connected here", 403, "WrongAccount");
    }
    this.checkTokenResponse(body);
    const grant = {
      did: this.did,
      handle: pending.handle,
      pds: pending.pds,
      issuer: pending.issuer,
      tokenEndpoint: pending.tokenEndpoint,
      revocationEndpoint: pending.revocationEndpoint,
      dpopJwk: pending.dpopJwk,
      asNonce: nonce || null,
      pdsNonce: null,
      scope: body.scope,
      accessToken: body.access_token,
      refreshToken: body.refresh_token || null,
      expiresAt: Date.now() + Math.max(0, Number(body.expires_in) || 0) * 1000,
      grantedAt: new Date().toISOString(),
      refreshedAt: null,
    };
    await this.storage.put(GRANT_KEY, grant);
    console.log(JSON.stringify({ vault: "granted", scope: grant.scope }));
    return this.view(grant);
  }

  checkTokenResponse(body) {
    if (!isDpop(body.token_type)) throw new OAuthError("the access token is not DPoP-bound");
    if (typeof body.access_token !== "string" || !body.access_token) throw new OAuthError("no access token");
    if (typeof body.scope !== "string" || !body.scope.split(/\s+/).includes("atproto")) throw new OAuthError("the grant lacks the atproto scope");
  }

  view(grant) {
    if (!grant) return { connected: false, did: this.did };
    return {
      connected: true,
      did: grant.did,
      handle: grant.handle,
      pds: grant.pds,
      authorizationServer: grant.issuer,
      scope: grant.scope,
      grantedAt: grant.grantedAt,
      refreshedAt: grant.refreshedAt,
      accessTokenExpiresAt: new Date(grant.expiresAt).toISOString(),
      canRefresh: Boolean(grant.refreshToken),
    };
  }

  async status() {
    return this.view(await this.storage.get(GRANT_KEY));
  }

  // ---- Keeping the grant alive -------------------------------------------------------------------------------------

  async grant() {
    const grant = await this.storage.get(GRANT_KEY);
    if (!grant) throw new OAuthError("Claude's account is not connected; Jason approves it once at /oauth/begin", 409, "NotConnected");
    return grant;
  }

  /** One refresh at a time: every caller waits on the same promise, so a refresh token is spent once. */
  refresh(spent) {
    if (!this.refreshing) this.refreshing = this.doRefresh(spent).finally(() => (this.refreshing = null));
    return this.refreshing;
  }

  async doRefresh(spent) {
    const grant = await this.grant();
    // Someone else refreshed while this caller waited: use what they got.
    if (spent && grant.accessToken !== spent) return grant;
    if (!grant.refreshToken) throw new OAuthError("the grant cannot be refreshed; Jason approves it again", 409, "NotConnected");
    const dpop = await importDpopKey(grant.dpopJwk);
    const { status, body, nonce } = await oauthPost(
      this.fetchImpl,
      grant.tokenEndpoint,
      async () => ({ ...(await this.assertionParams(grant.issuer)), grant_type: "refresh_token", refresh_token: grant.refreshToken }),
      dpop,
      grant.asNonce,
    );
    if (status === 400 && body?.error === "invalid_grant") {
      await this.storage.delete(GRANT_KEY);
      console.log(JSON.stringify({ vault: "grant ended", reason: refusal(body, status) }));
      throw new OAuthError("the grant has ended (revoked or expired); Jason approves it again", 409, "NotConnected");
    }
    if (status !== 200 || !body) throw new OAuthError(`the refresh was refused: ${refusal(body, status)}`);
    if (body.sub !== grant.did) throw new OAuthError("the refreshed grant names another account", 403, "WrongAccount");
    this.checkTokenResponse(body);
    const next = {
      ...grant,
      asNonce: nonce || grant.asNonce,
      scope: body.scope,
      accessToken: body.access_token,
      refreshToken: body.refresh_token || grant.refreshToken,
      expiresAt: Date.now() + Math.max(0, Number(body.expires_in) || 0) * 1000,
      refreshedAt: new Date().toISOString(),
    };
    await this.storage.put(GRANT_KEY, next);
    console.log(JSON.stringify({ vault: "refreshed" }));
    return next;
  }

  async fresh() {
    const grant = await this.grant();
    return grant.expiresAt - REFRESH_EARLY_MS > Date.now() ? grant : this.refresh(grant.accessToken);
  }

  // ---- Acting with it ----------------------------------------------------------------------------------------------

  async xrpc({ nsid, query, body }) {
    if (!XRPC_ALLOW.has(nsid)) throw new OAuthError(`the vault does not make ${String(nsid).slice(0, 100)}`, 403, "Forbidden");
    let grant = await this.fresh();
    const url = new URL(`/xrpc/${nsid}`, grant.pds);
    if (query) for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
    const method = body === undefined ? "GET" : "POST";
    let refreshed = false;
    let nonceRetried = false;
    for (;;) {
      const dpop = await importDpopKey(grant.dpopJwk);
      const proof = await dpopProof(dpop, { htm: method, htu: url.href, nonce: grant.pdsNonce, accessToken: grant.accessToken });
      const headers = { authorization: `DPoP ${grant.accessToken}`, dpop: proof, accept: "application/json" };
      if (body !== undefined) headers["content-type"] = "application/json";
      let res;
      try {
        res = await this.fetchImpl(url.href, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
      } catch (e) {
        throw new OAuthError(`${nsid}: ${e.message}`);
      }
      const text = await res.text();
      let data = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        data = { raw: text.slice(0, 200) };
      }
      const nonce = res.headers.get("dpop-nonce");
      if (nonce && nonce !== grant.pdsNonce) {
        grant = { ...grant, pdsNonce: nonce };
        const stored = await this.storage.get(GRANT_KEY);
        if (stored) await this.storage.put(GRANT_KEY, { ...stored, pdsNonce: nonce });
      }
      if (res.status === 401) {
        const www = res.headers.get("www-authenticate") || "";
        if ((/use_dpop_nonce/.test(www) || data?.error === "use_dpop_nonce") && nonce && !nonceRetried) {
          nonceRetried = true;
          continue;
        }
        if ((/invalid_token/.test(www) || data?.error === "invalid_token" || data?.error === "InvalidToken") && !refreshed) {
          refreshed = true;
          grant = await this.refresh(grant.accessToken);
          continue;
        }
      }
      return { status: res.status, body: data };
    }
  }

  async revoke() {
    const grant = await this.storage.get(GRANT_KEY);
    if (!grant) return { revoked: false, connected: false };
    let revokedUpstream = false;
    if (grant.revocationEndpoint && grant.refreshToken) {
      try {
        const dpop = await importDpopKey(grant.dpopJwk);
        const { status } = await oauthPost(
          this.fetchImpl,
          grant.revocationEndpoint,
          async () => ({ ...(await this.assertionParams(grant.issuer)), token: grant.refreshToken, token_type_hint: "refresh_token" }),
          dpop,
          grant.asNonce,
        );
        revokedUpstream = status === 200;
      } catch {}
    }
    await this.storage.delete(GRANT_KEY);
    console.log(JSON.stringify({ vault: "revoked", upstream: revokedUpstream }));
    return { revoked: true, revokedUpstream, connected: false };
  }
}
