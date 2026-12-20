// Tests for the OAuth client, the vault and the MCP server (src/oauth.js, src/vault.js, src/connect.js, src/mcp.js),
// against a fake PLC directory, a fake authorization server that checks what the atproto OAuth spec requires (PAR, PKCE,
// DPoP with nonces, private_key_jwt with single-use assertions, single-use refresh tokens), and a fake PDS that checks
// DPoP-bound tokens. Run: node --test 'claude/test/*.test.mjs' (after npm install in claude/).
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { timingSafeEqual } from "node:crypto";
import { b64url, jwkThumbprint, sha256b64url, scopeOf, writeCollections, clientMetadata, dpopProof, generateDpopKey } from "../src/oauth.js";
import { ClaudeVault, XRPC_ALLOW } from "../src/vault.js";
import { handleOAuth } from "../src/connect.js";
import { handleMcp, PROTOCOL_VERSIONS } from "../src/mcp.js";

if (!crypto.subtle.timingSafeEqual) crypto.subtle.timingSafeEqual = (a, b) => timingSafeEqual(Buffer.from(a), Buffer.from(b));

const CLAUDE = "did:plc:claudeclaudeclaudeclaude";
const STRANGER = "did:plc:strangerstrangerstranger";
const TOKEN = "bridge-token-for-tests";
const ORIGIN = "https://claude.example";
const AS = "https://as.test";
const PDS = "https://pds.test";
const SCOPE = "atproto repo:org.example.claude.note?action=create&action=delete";
const NOTE = "org.example.claude.note";

const clientPair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const CLIENT_JWK = await crypto.subtle.exportKey("jwk", clientPair.privateKey);
const CLIENT_KID = await jwkThumbprint(CLIENT_JWK);

const utf8 = new TextEncoder();
const fromB64url = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const decodePart = (s) => JSON.parse(new TextDecoder().decode(fromB64url(s)));

async function verifyJwt(jwt, jwk) {
  const [h, p, s] = jwt.split(".");
  const key = await crypto.subtle.importKey("jwk", { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y }, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
  const ok = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, fromB64url(s), utf8.encode(`${h}.${p}`));
  return ok ? { header: decodePart(h), payload: decodePart(p) } : null;
}

function jsonRes(body, status = 200, headers = {}) {
  return new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
}

// ---- The fake network ------------------------------------------------------------------------------------------------

let net;

function freshNet() {
  return {
    sub: CLAUDE, // whom the authorization server says approved
    asNonce: "as-nonce-1",
    pdsNonce: "pds-nonce-1",
    seenJti: new Set(),
    pars: new Map(), // request_uri -> {state, challenge, jkt, scope}
    codes: new Map(), // code -> par
    access: new Map(), // access token -> {jkt, expired}
    refresh: new Map(), // refresh token -> {jkt, spent}
    calls: { par: 0, token: 0, refresh: 0, revoke: 0, pds: [] },
    records: new Map(),
    log: [],
  };
}

async function checkDpop(req, { htm, htu, nonce, accessToken }) {
  const proof = req.headers.get("dpop");
  if (!proof) return { error: "invalid_dpop_proof" };
  const { header } = { header: decodePart(proof.split(".")[0]) };
  if (header.typ !== "dpop+jwt" || header.alg !== "ES256" || !header.jwk || header.jwk.d) return { error: "invalid_dpop_proof" };
  const v = await verifyJwt(proof, header.jwk);
  if (!v) return { error: "invalid_dpop_proof" };
  if (v.payload.htm !== htm || v.payload.htu !== htu) return { error: "invalid_dpop_proof" };
  if (accessToken !== undefined && v.payload.ath !== (await sha256b64url(accessToken))) return { error: "invalid_dpop_proof" };
  if (v.payload.nonce !== nonce) return { error: "use_dpop_nonce" };
  return { jkt: await jwkThumbprint(header.jwk) };
}

async function checkClient(form) {
  if (form.get("client_id") !== `${ORIGIN}/oauth/client-metadata.json`) return "invalid_client";
  if (form.get("client_assertion_type") !== "urn:ietf:params:oauth:client-assertion-type:jwt-bearer") return "invalid_client";
  const v = await verifyJwt(form.get("client_assertion"), CLIENT_JWK);
  if (!v || v.header.kid !== CLIENT_KID) return "invalid_client";
  const { iss, sub, aud, jti } = v.payload;
  if (iss !== form.get("client_id") || sub !== iss || aud !== AS) return "invalid_client";
  if (net.seenJti.has(jti)) return "invalid_client"; // replayed assertion
  net.seenJti.add(jti);
  return null;
}

async function asEndpoint(req, path) {
  const form = new URLSearchParams(await req.text());
  // The client assertion is checked, and its jti spent, before the DPoP nonce: a retry must bring a fresh assertion.
  const bad = await checkClient(form);
  if (bad) return jsonRes({ error: bad }, 401);
  const dpop = await checkDpop(req, { htm: "POST", htu: `${AS}${path}`, nonce: net.asNonce });
  if (dpop.error === "use_dpop_nonce") return jsonRes({ error: "use_dpop_nonce" }, 400, { "dpop-nonce": net.asNonce });
  if (dpop.error) return jsonRes({ error: dpop.error }, 400);

  if (path === "/oauth/par") {
    net.calls.par++;
    if (form.get("response_type") !== "code" || form.get("code_challenge_method") !== "S256") return jsonRes({ error: "invalid_request" }, 400);
    if (form.get("redirect_uri") !== `${ORIGIN}/oauth/callback`) return jsonRes({ error: "invalid_request" }, 400);
    const uri = `urn:ietf:params:oauth:request_uri:req-${net.pars.size + 1}`;
    net.pars.set(uri, { state: form.get("state"), challenge: form.get("code_challenge"), jkt: dpop.jkt, scope: form.get("scope"), hint: form.get("login_hint") });
    return jsonRes({ request_uri: uri, expires_in: 299 }, 201);
  }
  if (path === "/oauth/token") {
    const grantType = form.get("grant_type");
    if (grantType === "authorization_code") {
      net.calls.token++;
      const par = net.codes.get(form.get("code"));
      net.codes.delete(form.get("code"));
      if (!par) return jsonRes({ error: "invalid_grant" }, 400);
      if ((await sha256b64url(form.get("code_verifier"))) !== par.challenge) return jsonRes({ error: "invalid_grant" }, 400);
      if (dpop.jkt !== par.jkt) return jsonRes({ error: "invalid_dpop_key" }, 400);
      return jsonRes(issue(par.jkt, par.scope));
    }
    if (grantType === "refresh_token") {
      net.calls.refresh++;
      const rt = net.refresh.get(form.get("refresh_token"));
      if (!rt || rt.spent || rt.jkt !== dpop.jkt) return jsonRes({ error: "invalid_grant", error_description: "refresh token replayed or unknown" }, 400);
      rt.spent = true;
      return jsonRes(issue(rt.jkt, rt.scope));
    }
    return jsonRes({ error: "unsupported_grant_type" }, 400);
  }
  if (path === "/oauth/revoke") {
    net.calls.revoke++;
    const rt = net.refresh.get(form.get("token"));
    if (rt) rt.spent = true;
    return jsonRes({});
  }
  return jsonRes({ error: "not found" }, 404);
}

let tokenCounter = 0;
function issue(jkt, scope) {
  const access = `at-${++tokenCounter}`;
  const refresh = `rt-${tokenCounter}`;
  net.access.set(access, { jkt, expired: false });
  net.refresh.set(refresh, { jkt, spent: false, scope });
  return { access_token: access, token_type: "DPoP", expires_in: 3600, refresh_token: refresh, scope, sub: net.sub };
}

async function pdsEndpoint(req, url) {
  const nsid = url.pathname.slice("/xrpc/".length);
  const auth = req.headers.get("authorization") || "";
  if (!auth) {
    // Public reads.
    if (nsid === "com.atproto.repo.listRecords") {
      const records = [...net.records.entries()].filter(([k]) => k.startsWith(`${url.searchParams.get("collection")}/`)).map(([k, v]) => ({ uri: `at://${CLAUDE}/${k}`, value: v }));
      return jsonRes({ records });
    }
    if (nsid === "com.atproto.repo.getRecord") {
      const v = net.records.get(`${url.searchParams.get("collection")}/${url.searchParams.get("rkey")}`);
      return v ? jsonRes({ uri: "x", value: v }) : jsonRes({ error: "RecordNotFound", message: "Could not locate record" }, 400);
    }
    return jsonRes({ error: "AuthMissing" }, 401);
  }
  const token = auth.replace(/^DPoP /, "");
  const dpop = await checkDpop(req, { htm: req.method, htu: `${PDS}${url.pathname}`, nonce: net.pdsNonce, accessToken: token });
  net.calls.pds.push({ nsid, error: dpop.error || null });
  if (dpop.error === "use_dpop_nonce") return jsonRes({ error: "use_dpop_nonce" }, 401, { "www-authenticate": 'DPoP error="use_dpop_nonce"', "dpop-nonce": net.pdsNonce });
  if (dpop.error) return jsonRes({ error: dpop.error }, 400);
  const at = net.access.get(token);
  if (!at || at.expired || at.jkt !== dpop.jkt) return jsonRes({ error: "invalid_token" }, 401, { "www-authenticate": 'DPoP error="invalid_token"' });
  if (nsid === "com.atproto.server.getSession") return jsonRes({ did: net.sub, handle: "claude.test" });
  if (nsid === "com.atproto.repo.createRecord") {
    const body = await req.json();
    const rkey = body.rkey || `r${net.records.size + 1}`;
    net.records.set(`${body.collection}/${rkey}`, body.record);
    return jsonRes({ uri: `at://${body.repo}/${body.collection}/${rkey}`, cid: "bafy" });
  }
  if (nsid === "com.atproto.repo.deleteRecord") {
    const body = await req.json();
    net.records.delete(`${body.collection}/${body.rkey}`);
    return jsonRes({});
  }
  return jsonRes({ error: "MethodNotImplemented" }, 501);
}

async function fakeFetch(input, init) {
  const req = input instanceof Request ? input : new Request(input, init);
  const url = new URL(req.url);
  net.log.push(`${req.method} ${url.origin}${url.pathname}`);
  if (url.origin === "https://plc.test") {
    const did = decodeURIComponent(url.pathname.slice(1));
    if (did !== CLAUDE) return jsonRes({ message: "not found" }, 404);
    return jsonRes({ id: CLAUDE, alsoKnownAs: ["at://claude.test"], service: [{ id: "#atproto_pds", type: "AtprotoPersonalDataServer", serviceEndpoint: PDS }] });
  }
  if (url.origin === PDS && url.pathname === "/.well-known/oauth-protected-resource") return jsonRes({ resource: PDS, authorization_servers: [AS] });
  if (url.origin === AS && url.pathname === "/.well-known/oauth-authorization-server") {
    return jsonRes({
      issuer: AS,
      pushed_authorization_request_endpoint: `${AS}/oauth/par`,
      authorization_endpoint: `${AS}/oauth/authorize`,
      token_endpoint: `${AS}/oauth/token`,
      revocation_endpoint: `${AS}/oauth/revoke`,
      authorization_response_iss_parameter_supported: true,
      token_endpoint_auth_methods_supported: ["none", "private_key_jwt"],
    });
  }
  if (url.origin === AS) return asEndpoint(req, url.pathname);
  if (url.origin === PDS && url.pathname.startsWith("/xrpc/")) return pdsEndpoint(req, url);
  throw new Error(`unexpected fetch ${req.url}`);
}

/** The authorization server's consent screen, as if Jason approved: a code for the PAR behind the authorization URL. */
function approve(authUrl) {
  const u = new URL(authUrl);
  const par = net.pars.get(u.searchParams.get("request_uri"));
  const code = `code-${net.codes.size + 1}-${Math.random()}`;
  net.codes.set(code, par);
  return { code, state: par.state, hint: par.hint, scope: par.scope };
}

function memoryStorage() {
  const m = new Map();
  return {
    m,
    async get(k) {
      return m.has(k) ? structuredClone(m.get(k)) : undefined;
    },
    async put(k, v) {
      m.set(k, structuredClone(v));
    },
    async delete(k) {
      return m.delete(k);
    },
    async list({ prefix = "" } = {}) {
      return new Map([...m].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, structuredClone(v)]));
    },
  };
}

let storage;
let vault;
let env;

beforeEach(() => {
  net = freshNet();
  storage = memoryStorage();
  env = {
    CLAUDE_DID: CLAUDE,
    GROUP_BRIDGE_TOKEN: TOKEN,
    OAUTH_CLIENT_KEY: JSON.stringify(CLIENT_JWK),
    OAUTH_ORIGIN: ORIGIN,
    OAUTH_SCOPE: SCOPE,
    PLC_URL: "https://plc.test",
  };
  vault = new ClaudeVault({ storage }, env, fakeFetch);
  env.VAULT = { idFromName: (n) => n, get: () => ({ fetch: (url, init) => vault.fetch(new Request(url, init)) }) };
});

const call = (path, { method = "GET", token = TOKEN, body } = {}) => {
  const headers = {};
  if (token) headers["x-group-token"] = token;
  if (body !== undefined) headers["content-type"] = "application/json";
  const req = new Request(`${ORIGIN}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return handleOAuth(req, env, new URL(req.url));
};

async function connect() {
  const begin = await (await call("/oauth/begin", { method: "POST" })).json();
  const { code, state } = approve(begin.url);
  const res = await call(`/oauth/callback?state=${encodeURIComponent(state)}&code=${encodeURIComponent(code)}&iss=${encodeURIComponent(AS)}`, { token: null });
  return { begin, res };
}

let rpcId = 0;
async function mcp(method, params, { token = TOKEN, origin, httpMethod = "POST", raw } = {}) {
  const headers = { "content-type": "application/json", accept: "application/json, text/event-stream" };
  if (token) headers["x-group-token"] = token;
  if (origin) headers.origin = origin;
  const body = raw !== undefined ? raw : JSON.stringify({ jsonrpc: "2.0", id: ++rpcId, method, params });
  const res = await handleMcp(new Request(`${ORIGIN}/mcp`, { method: httpMethod, headers, body: httpMethod === "POST" ? body : undefined }), env, fakeFetch);
  return res;
}
async function tool(name, args) {
  const res = await mcp("tools/call", { name, arguments: args });
  const out = await res.json();
  return { isError: Boolean(out.result.isError), data: out.result.content[0].text.startsWith("{") ? JSON.parse(out.result.content[0].text) : out.result.content[0].text };
}

// ---- oauth.js ---------------------------------------------------------------------------------------------------------

test("the scope always carries atproto, and only named repo: collections become writable", () => {
  assert.equal(scopeOf({ OAUTH_SCOPE: "repo:org.example.a.note" }), "atproto repo:org.example.a.note");
  assert.equal(scopeOf({}), "atproto");
  const w = writeCollections("atproto repo:org.example.a.note?action=create repo:* repo:org.example.b.note transition:generic repo?collection=x.y.z");
  assert.deepEqual([...w].sort(), ["org.example.a.note", "org.example.b.note"]);
});

test("a DPoP proof binds method, URL without query, nonce and access token", async () => {
  const k = await generateDpopKey();
  const proof = await dpopProof(k, { htm: "GET", htu: "https://pds.test/xrpc/x?y=1#z", nonce: "n", accessToken: "tok" });
  const v = await verifyJwt(proof, k.publicJwk);
  assert.ok(v);
  assert.equal(v.header.typ, "dpop+jwt");
  assert.equal(v.header.jwk.d, undefined);
  assert.equal(v.payload.htu, "https://pds.test/xrpc/x");
  assert.equal(v.payload.nonce, "n");
  assert.equal(v.payload.ath, await sha256b64url("tok"));
  assert.equal(b64url(new Uint8Array([251, 255])), "-_8");
});

// ---- The routes -------------------------------------------------------------------------------------------------------

test("the metadata document and the public key are served, and the private key is not", async () => {
  const meta = await (await call("/oauth/client-metadata.json", { token: null })).json();
  assert.deepEqual(meta, clientMetadata(env));
  assert.equal(meta.client_id, `${ORIGIN}/oauth/client-metadata.json`);
  assert.equal(meta.token_endpoint_auth_method, "private_key_jwt");
  assert.equal(meta.scope, SCOPE);
  const jwks = await (await call("/oauth/jwks.json", { token: null })).json();
  assert.equal(jwks.keys.length, 1);
  assert.equal(jwks.keys[0].d, undefined);
  assert.equal(jwks.keys[0].kid, CLIENT_KID);
  assert.equal(jwks.keys[0].x, CLIENT_JWK.x);
});

test("every route answers 404 without the client key or the bridge token", async () => {
  for (const missing of ["OAUTH_CLIENT_KEY", "GROUP_BRIDGE_TOKEN", "VAULT"]) {
    const saved = env[missing];
    delete env[missing];
    assert.equal((await call("/oauth/client-metadata.json", { token: null })).status, 404, missing);
    assert.equal((await call("/oauth/begin", { method: "POST" })).status, 404, missing);
    assert.equal((await mcp("tools/list")).status, 404, missing);
    env[missing] = saved;
  }
});

test("only a session with the bridge token can begin, see or revoke a grant", async () => {
  assert.equal((await call("/oauth/begin", { method: "POST", token: null })).status, 401);
  assert.equal((await call("/oauth/begin", { method: "POST", token: "wrong" })).status, 401);
  assert.equal((await call("/oauth/status", { token: "undefined" })).status, 401);
  assert.equal((await call("/oauth/revoke", { method: "POST", token: null })).status, 401);
  assert.equal(net.calls.par, 0);
});

test("one approval connects Claude's account, and no token leaves the vault", async () => {
  const { begin, res } = await connect();
  assert.match(begin.url, /^https:\/\/as\.test\/oauth\/authorize\?client_id=.+&request_uri=urn/);
  assert.equal(begin.account, "claude.test");
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /Claude&#39;s account is connected|Claude's account is connected/);
  assert.ok(!html.includes("at-") && !html.includes("rt-"));
  // PAR asked for a nonce first, and the retry carried a fresh client assertion (the fake refuses a replayed jti).
  assert.equal(net.calls.par, 1);
  assert.equal(net.log.filter((l) => l === `POST ${AS}/oauth/par`).length, 2);
  const status = await (await call("/oauth/status")).json();
  assert.equal(status.connected, true);
  assert.equal(status.did, CLAUDE);
  assert.equal(status.scope, SCOPE);
  assert.ok(!JSON.stringify(status).match(/"at-|"rt-|"d":/));
  assert.equal([...storage.m.keys()].filter((k) => k.startsWith("pending:")).length, 0);
});

test("the authorization request asks for Claude's account and the configured scope", async () => {
  const begin = await (await call("/oauth/begin", { method: "POST" })).json();
  const { hint, scope } = approve(begin.url);
  assert.equal(hint, "claude.test");
  assert.equal(scope, SCOPE);
});

test("a grant approved by another account is not kept", async () => {
  net.sub = STRANGER;
  const { res } = await connect();
  assert.equal(res.status, 403);
  assert.match(await res.text(), /only Claude/);
  assert.equal(await storage.get("grant"), undefined);
});

test("the callback refuses another issuer, an unknown state, a reused state and a refusal", async () => {
  const begin = await (await call("/oauth/begin", { method: "POST" })).json();
  const { code, state } = approve(begin.url);
  const cb = (q) => call(`/oauth/callback?${new URLSearchParams(q)}`, { token: null });
  assert.equal((await cb({ state, code, iss: "https://evil.test" })).status, 400);
  // The state was spent by the attempt above, so even the right issuer is refused now.
  assert.equal((await cb({ state, code, iss: AS })).status, 400);
  assert.equal((await cb({ state: "made-up", code, iss: AS })).status, 400);
  const again = await (await call("/oauth/begin", { method: "POST" })).json();
  const second = approve(again.url);
  const denied = await cb({ state: second.state, error: "access_denied", iss: AS });
  assert.equal(denied.status, 400);
  assert.match(await denied.text(), /not approved/);
  assert.equal(await storage.get("grant"), undefined);
  assert.equal(net.calls.token, 0);
});

test("an expired pending state is refused", async () => {
  const begin = await (await call("/oauth/begin", { method: "POST" })).json();
  const { code, state } = approve(begin.url);
  const p = await storage.get(`pending:${state}`);
  await storage.put(`pending:${state}`, { ...p, created: Date.now() - 11 * 60 * 1000 });
  const res = await call(`/oauth/callback?${new URLSearchParams({ state, code, iss: AS })}`, { token: null });
  assert.equal(res.status, 400);
});

// ---- The vault, through the MCP server --------------------------------------------------------------------------------

test("whoami asks the PDS with the grant, after the PDS asks for a nonce", async () => {
  await connect();
  const { isError, data } = await tool("whoami", {});
  assert.equal(isError, false);
  assert.deepEqual(data.pdsSays, { did: CLAUDE, handle: "claude.test" });
  assert.deepEqual(data.writes, [NOTE]);
  assert.deepEqual(net.calls.pds.map((c) => c.error), ["use_dpop_nonce", null]);
  // The nonce is kept, so the next call needs no retry.
  await tool("whoami", {});
  assert.deepEqual(net.calls.pds.slice(2).map((c) => c.error), [null]);
});

test("whoami before any grant says how to connect", async () => {
  const { isError, data } = await tool("whoami", {});
  assert.equal(isError, false);
  assert.equal(data.connected, false);
  assert.match(data.note, /oauth\/begin/);
});

test("create_record writes only in a collection the scope names", async () => {
  await connect();
  const ok = await tool("create_record", { collection: NOTE, record: { text: "hello", createdAt: "2026-12-05T00:00:00Z" } });
  assert.equal(ok.isError, false);
  assert.match(ok.data.uri, new RegExp(`^at://${CLAUDE}/${NOTE}/`));
  assert.deepEqual(net.records.get(`${NOTE}/r1`), { text: "hello", createdAt: "2026-12-05T00:00:00Z", $type: NOTE });
  const post = await tool("create_record", { collection: "app.bsky.feed.post", record: { text: "no" } });
  assert.equal(post.isError, true);
  assert.match(post.data, /writes only org\.example\.claude\.note/);
  const wrongType = await tool("create_record", { collection: NOTE, record: { $type: "app.bsky.feed.post" } });
  assert.equal(wrongType.isError, true);
  const big = await tool("create_record", { collection: NOTE, record: { text: "x".repeat(20000) } });
  assert.equal(big.isError, true);
  assert.equal(net.records.size, 1);
  const del = await tool("delete_record", { collection: NOTE, rkey: "r1" });
  assert.equal(del.isError, false);
  assert.equal(net.records.size, 0);
  const listed = await tool("list_records", { collection: NOTE });
  assert.deepEqual(listed.data.records, []);
});

test("the vault makes only the XRPC methods it lists", async () => {
  await connect();
  const res = await vault.fetch(new Request("https://vault/xrpc", { method: "POST", body: JSON.stringify({ nsid: "com.atproto.server.deleteAccount", body: {} }) }));
  assert.equal(res.status, 403);
  assert.ok(!XRPC_ALLOW.has("com.atproto.server.deleteAccount"));
});

test("an expiring token is refreshed once, however many calls wait on it, and the spent refresh token is not reused", async () => {
  await connect();
  const g = await storage.get("grant");
  await storage.put("grant", { ...g, expiresAt: Date.now() + 1000 });
  const results = await Promise.all([tool("whoami", {}), tool("whoami", {}), tool("whoami", {})]);
  for (const r of results) assert.equal(r.isError, false, JSON.stringify(r.data));
  assert.equal(net.calls.refresh, 1);
  const after = await storage.get("grant");
  assert.notEqual(after.refreshToken, g.refreshToken);
  assert.ok(after.refreshedAt);
  assert.equal(net.refresh.get(g.refreshToken).spent, true);
});

test("a token the PDS refuses is refreshed and the call retried", async () => {
  await connect();
  const g = await storage.get("grant");
  net.access.get(g.accessToken).expired = true;
  const r = await tool("whoami", {});
  assert.equal(r.isError, false, JSON.stringify(r.data));
  assert.equal(net.calls.refresh, 1);
});

test("a grant the server has ended is forgotten, and says Jason approves again", async () => {
  await connect();
  const g = await storage.get("grant");
  net.refresh.get(g.refreshToken).spent = true; // revoked upstream
  await storage.put("grant", { ...g, expiresAt: 0 });
  const r = await tool("whoami", {});
  assert.equal(r.isError, true);
  assert.match(r.data, /approves it again/);
  assert.equal(await storage.get("grant"), undefined);
});

test("revoke ends the grant upstream and forgets it", async () => {
  await connect();
  const g = await storage.get("grant");
  const out = await (await call("/oauth/revoke", { method: "POST" })).json();
  assert.deepEqual(out, { revoked: true, revokedUpstream: true, connected: false });
  assert.equal(net.calls.revoke, 1);
  assert.equal(net.refresh.get(g.refreshToken).spent, true);
  assert.equal((await (await call("/oauth/status")).json()).connected, false);
});

// ---- The MCP transport ------------------------------------------------------------------------------------------------

test("initialize negotiates a protocol version and names the tools capability", async () => {
  const known = await (await mcp("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } })).json();
  assert.equal(known.result.protocolVersion, "2025-06-18");
  assert.deepEqual(known.result.capabilities, { tools: { listChanged: false } });
  const unknown = await (await mcp("initialize", { protocolVersion: "1999-01-01", capabilities: {}, clientInfo: { name: "t", version: "1" } })).json();
  assert.equal(unknown.result.protocolVersion, PROTOCOL_VERSIONS[0]);
  const list = await (await mcp("tools/list")).json();
  assert.deepEqual(list.result.tools.map((t) => t.name), ["whoami", "list_records", "get_record", "create_record", "delete_record"]);
});

test("the transport refuses what it should", async () => {
  assert.equal((await mcp("tools/list", undefined, { token: null })).status, 401);
  assert.equal((await mcp("tools/list", undefined, { origin: "https://evil.test" })).status, 403);
  assert.equal((await mcp("tools/list", undefined, { origin: ORIGIN })).status, 200);
  assert.equal((await mcp(null, null, { httpMethod: "GET" })).status, 405);
  assert.equal((await mcp(null, null, { raw: "{not json" })).status, 400);
  assert.equal((await mcp(null, null, { raw: JSON.stringify([{ jsonrpc: "2.0", id: 1, method: "ping" }]) })).status, 400);
  const note = await mcp(null, null, { raw: JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) });
  assert.equal(note.status, 202);
  const missing = await (await mcp("resources/list")).json();
  assert.equal(missing.error.code, -32601);
  const noTool = await (await mcp("tools/call", { name: "post_to_bluesky", arguments: {} })).json();
  assert.equal(noTool.error.code, -32602);
});
