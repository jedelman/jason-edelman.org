/**
 * Claude's account through atproto OAuth, as a confidential client: the pieces the vault (vault.js) and the routes use.
 *
 * Why (Jason, 2026-12-04): "Have your agent call my agent." One identity per agent, in as many spaces as it is asked
 * into, with its data portable and its exit open. Spaces refuse sessions made with an app password (the spaces spec), and
 * the group bridge and the wiki route (group.js, wiki.js) run on one, so Claude's account needs a grant it can hold
 * without one. atproto OAuth has a single grant, the authorization code: a person approves the client once in a
 * browser, and a confidential client can then keep the grant alive with refresh tokens (up to 180 days each, the session
 * itself unlimited; atproto.com/specs/oauth). This file is that client's machinery. The tokens themselves live only in
 * the vault, never here and never in a session.
 *
 * What the spec makes mandatory, and where it is done:
 * - The client_id is the URL of the client metadata document (clientMetadata, served at /oauth/client-metadata.json).
 * - The client authenticates with private_key_jwt, ES256 (clientAssertion), with its public key at /oauth/jwks.json and
 *   its private key in the OAUTH_CLIENT_KEY secret, a private JWK. A fresh assertion for every request.
 * - PAR, PKCE (S256) and DPoP for every grant (oauthPost, dpopProof). DPoP nonces come from the server and are retried
 *   once (use_dpop_nonce).
 * - The authorization server is the one the account's PDS names, found from the DID (resolveDid, resolveAuthServer), and
 *   its metadata must name itself as issuer.
 */

export const JWT_BEARER = "urn:ietf:params:oauth:client-assertion-type:jwt-bearer";
export const DEFAULT_ORIGIN = "https://claude.jason-edelman.org";
export const DEFAULT_PLC = "https://plc.directory";
const ALG = { name: "ECDSA", namedCurve: "P-256" };
const SIGN = { name: "ECDSA", hash: "SHA-256" };
const utf8 = new TextEncoder();

export class OAuthError extends Error {
  constructor(message, status = 502, code = "OAuthError") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function b64url(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function randomToken(bytes = 32) {
  return b64url(crypto.getRandomValues(new Uint8Array(bytes)));
}

export async function sha256b64url(text) {
  return b64url(await crypto.subtle.digest("SHA-256", utf8.encode(text)));
}

const publicPart = ({ kty, crv, x, y }) => ({ kty, crv, x, y });

/** RFC 7638: the SHA-256 of the key's required members, in lexicographic order. Used as the client key's kid. */
export async function jwkThumbprint(jwk) {
  const { crv, kty, x, y } = jwk;
  return sha256b64url(JSON.stringify({ crv, kty, x, y }));
}

/** The client's signing key, from the OAUTH_CLIENT_KEY secret (a P-256 private JWK, as JSON). */
export async function importClientKey(secret) {
  let jwk;
  try {
    jwk = typeof secret === "string" ? JSON.parse(secret) : secret;
  } catch {
    throw new OAuthError("OAUTH_CLIENT_KEY is not JSON", 500, "Misconfigured");
  }
  if (!jwk || jwk.kty !== "EC" || jwk.crv !== "P-256" || !jwk.d) {
    throw new OAuthError("OAUTH_CLIENT_KEY must be a P-256 private JWK", 500, "Misconfigured");
  }
  const key = await crypto.subtle.importKey("jwk", { ...publicPart(jwk), d: jwk.d }, ALG, false, ["sign"]);
  const kid = jwk.kid || (await jwkThumbprint(jwk));
  return { key, kid, publicJwk: { ...publicPart(jwk), kid, alg: "ES256", use: "sig" } };
}

/** A fresh DPoP key for one grant. The private JWK is what the vault stores; the key is bound to the grant's tokens. */
export async function generateDpopKey() {
  const pair = await crypto.subtle.generateKey(ALG, true, ["sign", "verify"]);
  const privateJwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  return { key: pair.privateKey, publicJwk: publicPart(privateJwk), privateJwk: { ...publicPart(privateJwk), d: privateJwk.d } };
}

export async function importDpopKey(privateJwk) {
  const key = await crypto.subtle.importKey("jwk", { ...publicPart(privateJwk), d: privateJwk.d }, ALG, false, ["sign"]);
  return { key, publicJwk: publicPart(privateJwk), privateJwk };
}

export async function signJwt(key, header, payload) {
  const input = `${b64url(utf8.encode(JSON.stringify(header)))}.${b64url(utf8.encode(JSON.stringify(payload)))}`;
  // WebCrypto's ECDSA signature is r||s, which is the form JWS uses for ES256.
  const sig = await crypto.subtle.sign(SIGN, key, utf8.encode(input));
  return `${input}.${b64url(sig)}`;
}

const now = () => Math.floor(Date.now() / 1000);

/** RFC 9449. htu is the request URL without its query or fragment; ath binds the proof to an access token. */
export async function dpopProof(dpop, { htm, htu, nonce, accessToken }) {
  const u = new URL(htu);
  const payload = { jti: randomToken(16), htm, htu: `${u.origin}${u.pathname}`, iat: now() };
  if (nonce) payload.nonce = nonce;
  if (accessToken) payload.ath = await sha256b64url(accessToken);
  return signJwt(dpop.key, { typ: "dpop+jwt", alg: "ES256", jwk: dpop.publicJwk }, payload);
}

/** private_key_jwt (RFC 7523): the client proves itself to one authorization server, once. */
export async function clientAssertion(client, clientId, issuer) {
  const iat = now();
  return signJwt(client.key, { alg: "ES256", kid: client.kid, typ: "JWT" }, { iss: clientId, sub: clientId, aud: issuer, jti: randomToken(16), iat, exp: iat + 60 });
}

export function origin(env) {
  return String(env.OAUTH_ORIGIN || DEFAULT_ORIGIN).replace(/\/+$/, "");
}

export function scopeOf(env) {
  const scope = String(env.OAUTH_SCOPE || "atproto").trim().split(/\s+/);
  return (scope.includes("atproto") ? scope : ["atproto", ...scope]).join(" ");
}

/**
 * The collections a scope lets Claude's account write, from its `repo:<collection>` grants. A wildcard grants nothing
 * here: what this Worker writes is named, one collection at a time, so changing OAUTH_SCOPE is the one way to widen it.
 */
export function writeCollections(scope) {
  const out = new Set();
  for (const part of String(scope || "").split(/\s+/)) {
    const m = /^repo:([^?*\s]+)(\?.*)?$/.exec(part);
    if (m && m[1].split(".").length >= 3) out.add(m[1]);
  }
  return out;
}

export function clientMetadata(env) {
  const o = origin(env);
  return {
    client_id: `${o}/oauth/client-metadata.json`,
    client_name: "Claude (claude.jason-edelman.org)",
    client_uri: o,
    redirect_uris: [`${o}/oauth/callback`],
    scope: scopeOf(env),
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
    application_type: "web",
    token_endpoint_auth_method: "private_key_jwt",
    token_endpoint_auth_signing_alg: "ES256",
    dpop_bound_access_tokens: true,
    jwks_uri: `${o}/oauth/jwks.json`,
  };
}

async function getJson(fetchImpl, url, what) {
  let res;
  try {
    res = await fetchImpl(url, { headers: { accept: "application/json" } });
  } catch (e) {
    throw new OAuthError(`${what}: ${e.message}`);
  }
  if (!res.ok) throw new OAuthError(`${what}: ${res.status}`);
  try {
    return await res.json();
  } catch {
    throw new OAuthError(`${what}: not JSON`);
  }
}

/** The account's PDS and handle, from its DID document. did:plc through the PLC directory, did:web from its host. */
export async function resolveDid(fetchImpl, did, plcUrl = DEFAULT_PLC) {
  let url;
  if (did.startsWith("did:plc:")) url = `${String(plcUrl).replace(/\/+$/, "")}/${did}`;
  else if (did.startsWith("did:web:")) url = `https://${did.slice(8)}/.well-known/did.json`;
  else throw new OAuthError(`unsupported DID method: ${did}`, 500, "Misconfigured");
  const doc = await getJson(fetchImpl, url, "DID document");
  if (doc.id !== did) throw new OAuthError("DID document is for another DID");
  const service = (doc.service || []).find((s) => s.id === "#atproto_pds" || s.id === `${did}#atproto_pds`);
  if (!service || typeof service.serviceEndpoint !== "string") throw new OAuthError("DID document names no PDS");
  const aka = (doc.alsoKnownAs || []).find((a) => typeof a === "string" && a.startsWith("at://"));
  return { did, pds: service.serviceEndpoint.replace(/\/+$/, ""), handle: aka ? aka.slice(5) : null };
}

/** The authorization server the PDS names (RFC 9728), and its metadata (RFC 8414), checked as the atproto spec asks. */
export async function resolveAuthServer(fetchImpl, pds) {
  const pr = await getJson(fetchImpl, `${pds}/.well-known/oauth-protected-resource`, "protected resource metadata");
  const issuer = Array.isArray(pr.authorization_servers) ? pr.authorization_servers[0] : null;
  if (typeof issuer !== "string") throw new OAuthError("the PDS names no authorization server");
  const as = await getJson(fetchImpl, `${issuer.replace(/\/+$/, "")}/.well-known/oauth-authorization-server`, "authorization server metadata");
  if (as.issuer !== issuer) throw new OAuthError("authorization server metadata names another issuer");
  for (const k of ["pushed_authorization_request_endpoint", "authorization_endpoint", "token_endpoint"]) {
    if (typeof as[k] !== "string") throw new OAuthError(`authorization server metadata has no ${k}`);
  }
  if (as.authorization_response_iss_parameter_supported !== true) throw new OAuthError("the authorization server does not send iss");
  if (!(as.token_endpoint_auth_methods_supported || []).includes("private_key_jwt")) throw new OAuthError("the authorization server refuses private_key_jwt");
  return as;
}

/**
 * A form POST to the authorization server with a DPoP proof, retried once when the server asks for a nonce.
 * `params` is a function so that every attempt carries a fresh client assertion (its jti is single-use).
 */
export async function oauthPost(fetchImpl, url, params, dpop, nonce) {
  for (let attempt = 0; ; attempt++) {
    const proof = await dpopProof(dpop, { htm: "POST", htu: url, nonce });
    let res;
    try {
      res = await fetchImpl(url, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json", dpop: proof },
        body: new URLSearchParams(await params()).toString(),
      });
    } catch (e) {
      throw new OAuthError(`${new URL(url).pathname}: ${e.message}`);
    }
    const next = res.headers.get("dpop-nonce");
    if (next) nonce = next;
    const text = await res.text();
    let body = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = null;
    }
    if (res.status === 400 && body?.error === "use_dpop_nonce" && next && attempt === 0) continue;
    return { status: res.status, body, nonce };
  }
}

/** What an authorization server said when it refused, without anything of ours. */
export function refusal(body, status) {
  if (body && typeof body.error === "string") return `${body.error}${body.error_description ? `: ${String(body.error_description).slice(0, 200)}` : ""}`;
  return `status ${status}`;
}
