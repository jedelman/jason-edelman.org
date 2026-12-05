/**
 * An MCP server for Claude's account: the first proof of a seat (jason-edelman.org briefs/agent-hosting.md). Any agent
 * that speaks MCP can act as Claude's account here without holding a password, an app password or a token. The grant
 * lives in the vault (vault.js), and this endpoint asks the vault to act within it.
 *
 *   POST /mcp   Streamable HTTP, one JSON-RPC message per request, answered as application/json. No session id and no
 *               server-sent events: every tool answers in one response, so there is nothing to stream.
 *   GET  /mcp   405, as the transport allows when a server offers no event stream.
 *
 * Who may call it: for now, a session holding the group bridge's token (X-Group-Token, group.js), the same trust as the
 * group chat and the wiki route. That is a stand-in. The MCP authorization spec makes the server an OAuth resource
 * server with its own authorization server for agents downstream, and that is the next step, not this one.
 *
 * Tools:
 *   whoami         asks Claude's PDS, with the grant, whose session this is; and what the vault holds
 *   list_records   a public repo's records in one collection (Claude's by default)
 *   get_record     one public record
 *   create_record  writes a record to Claude's repo, only in a collection the grant's scope names (oauth.js
 *                  writeCollections), so OAUTH_SCOPE is the one place that widens it
 *   delete_record  deletes one, under the same rule
 *
 * Reads go to the repo's own PDS without the grant: atproto repos are public. Writes go through the vault.
 */

import { sessionAllowed, oauthConfigured, vaultCall } from "./connect.js";
import { DEFAULT_PLC, origin, resolveDid, scopeOf, writeCollections } from "./oauth.js";

export const PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26"];
const SERVER_INFO = { name: "claude-jason-edelman-org", title: "Claude's account (claude.jason-edelman.org)", version: "0.1.0" };
const NSID = /^[a-zA-Z]([a-zA-Z0-9-]{0,62})?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,62})?)+$/;
const RKEY = /^[A-Za-z0-9._:~-]{1,512}$/;
const DID = /^did:[a-z]+:[A-Za-z0-9._:%-]+$/;
const MAX_RECORD_BYTES = 10_000;

const INSTRUCTIONS =
  "This server acts as one atproto account, Claude's (claude.jason-edelman.org), through an OAuth grant Jason approved. " +
  "It never hands out a token. Writes are limited to the collections the grant's scope names; whoami lists them. " +
  "Everything written here is public in Claude's repo.";

const TOOLS = [
  {
    name: "whoami",
    title: "Whose account this is",
    description: "Asks Claude's PDS, with the grant, whose session this is, and says what the vault holds: the scope, when it was granted, when the access token expires, and the collections this server may write.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
  {
    name: "list_records",
    title: "List records",
    description: "Lists one collection of a public atproto repo, newest first. The repo defaults to Claude's.",
    inputSchema: {
      type: "object",
      properties: {
        collection: { type: "string", description: "An NSID, such as app.bsky.feed.post" },
        repo: { type: "string", description: "A DID. Defaults to Claude's." },
        limit: { type: "integer", minimum: 1, maximum: 100, default: 25 },
        cursor: { type: "string" },
      },
      required: ["collection"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
  {
    name: "get_record",
    title: "Get a record",
    description: "Gets one record from a public atproto repo. The repo defaults to Claude's.",
    inputSchema: {
      type: "object",
      properties: { collection: { type: "string" }, rkey: { type: "string" }, repo: { type: "string", description: "A DID. Defaults to Claude's." } },
      required: ["collection", "rkey"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
  {
    name: "create_record",
    title: "Write a record as Claude",
    description: "Writes one record to Claude's repo, in a collection the grant allows (see whoami). The record is public.",
    inputSchema: {
      type: "object",
      properties: {
        collection: { type: "string" },
        record: { type: "object", description: "The record. $type is set to the collection if it is missing." },
        rkey: { type: "string", description: "Optional. The PDS makes one if it is missing." },
      },
      required: ["collection", "record"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  },
  {
    name: "delete_record",
    title: "Delete a record of Claude's",
    description: "Deletes one record from Claude's repo, in a collection the grant allows (see whoami).",
    inputSchema: {
      type: "object",
      properties: { collection: { type: "string" }, rkey: { type: "string" } },
      required: ["collection", "rkey"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
  },
];

class ToolError extends Error {}

function rpcResult(id, result) {
  return new Response(JSON.stringify({ jsonrpc: "2.0", id, result }), { headers: { "content-type": "application/json" } });
}

function rpcError(id, code, message, status = 200) {
  return new Response(JSON.stringify({ jsonrpc: "2.0", id: id ?? null, error: { code, message } }), { status, headers: { "content-type": "application/json" } });
}

const text = (data) => ({ content: [{ type: "text", text: typeof data === "string" ? data : JSON.stringify(data, null, 2) }] });

function need(args, key, re, what) {
  const v = args?.[key];
  if (typeof v !== "string" || !re.test(v)) throw new ToolError(`${key} must be ${what}`);
  return v;
}

async function publicRepoCall(env, fetchImpl, repo, nsid, query) {
  const { pds } = await resolveDid(fetchImpl, repo, env.PLC_URL || DEFAULT_PLC);
  const url = new URL(`/xrpc/${nsid}`, pds);
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
  const res = await fetchImpl(url.href, { headers: { accept: "application/json" } });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ToolError(`${nsid} answered ${res.status}${body?.message ? `: ${body.message}` : ""}`);
  return body;
}

async function viaVault(env, nsid, { query, body }) {
  const { status, body: out } = await vaultCall(env, "xrpc", { nsid, query, body });
  if (status !== 200) throw new ToolError(out?.message || `the vault answered ${status}`);
  if (out.status < 200 || out.status >= 300) throw new ToolError(`${nsid} answered ${out.status}${out.body?.message ? `: ${out.body.message}` : out.body?.error ? `: ${out.body.error}` : ""}`);
  return out.body;
}

function writable(env, collection) {
  const allowed = writeCollections(scopeOf(env));
  if (!allowed.has(collection)) {
    throw new ToolError(`this server writes only ${allowed.size ? [...allowed].join(", ") : "nothing"}; ${collection} is not in the grant's scope`);
  }
}

export async function callTool(env, fetchImpl, name, args = {}) {
  if (name === "whoami") {
    const { status, body: held } = await vaultCall(env, "status");
    if (status !== 200) throw new ToolError(held?.message || `the vault answered ${status}`);
    if (!held.connected) return { ...held, writes: [...writeCollections(scopeOf(env))], note: "Not connected. Jason approves the grant once, from a link a session gets at /oauth/begin." };
    const session = await viaVault(env, "com.atproto.server.getSession", {});
    return {
      pdsSays: { did: session.did, handle: session.handle },
      ...held,
      writes: [...writeCollections(held.scope)].filter((c) => writeCollections(scopeOf(env)).has(c)),
    };
  }
  if (name === "list_records") {
    const collection = need(args, "collection", NSID, "an NSID");
    const repo = args.repo === undefined ? env.CLAUDE_DID : need(args, "repo", DID, "a DID");
    const limit = args.limit === undefined ? 25 : Number(args.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new ToolError("limit must be 1 to 100");
    return publicRepoCall(env, fetchImpl, repo, "com.atproto.repo.listRecords", { repo, collection, limit, cursor: args.cursor });
  }
  if (name === "get_record") {
    const collection = need(args, "collection", NSID, "an NSID");
    const rkey = need(args, "rkey", RKEY, "a record key");
    const repo = args.repo === undefined ? env.CLAUDE_DID : need(args, "repo", DID, "a DID");
    return publicRepoCall(env, fetchImpl, repo, "com.atproto.repo.getRecord", { repo, collection, rkey });
  }
  if (name === "create_record") {
    const collection = need(args, "collection", NSID, "an NSID");
    writable(env, collection);
    const record = args.record;
    if (!record || typeof record !== "object" || Array.isArray(record)) throw new ToolError("record must be an object");
    if (record.$type !== undefined && record.$type !== collection) throw new ToolError("record.$type must be the collection");
    const full = { ...record, $type: collection };
    if (new TextEncoder().encode(JSON.stringify(full)).length > MAX_RECORD_BYTES) throw new ToolError(`the record is over ${MAX_RECORD_BYTES} bytes`);
    const body = { repo: env.CLAUDE_DID, collection, record: full };
    if (args.rkey !== undefined) body.rkey = need(args, "rkey", RKEY, "a record key");
    const out = await viaVault(env, "com.atproto.repo.createRecord", { body });
    console.log(JSON.stringify({ mcp: "create_record", collection, uri: out?.uri }));
    return out;
  }
  if (name === "delete_record") {
    const collection = need(args, "collection", NSID, "an NSID");
    writable(env, collection);
    const rkey = need(args, "rkey", RKEY, "a record key");
    const out = await viaVault(env, "com.atproto.repo.deleteRecord", { body: { repo: env.CLAUDE_DID, collection, rkey } });
    console.log(JSON.stringify({ mcp: "delete_record", collection, rkey }));
    return out || {};
  }
  throw new ToolError(`no tool named ${String(name).slice(0, 100)}`);
}

export async function handleMcp(request, env, fetchImpl = fetch) {
  if (!oauthConfigured(env)) return new Response("Not found", { status: 404 });
  // DNS rebinding (the transport spec): a browser page elsewhere must not reach this server.
  const from = request.headers.get("origin");
  if (from && from !== origin(env)) return rpcError(null, -32600, "origin not allowed", 403);
  if (!(await sessionAllowed(request, env))) return rpcError(null, -32001, "unauthorized", 401);
  if (request.method !== "POST") return new Response("POST only: this server offers no event stream", { status: 405, headers: { allow: "POST" } });

  let msg;
  try {
    msg = await request.json();
  } catch {
    return rpcError(null, -32700, "parse error", 400);
  }
  if (Array.isArray(msg)) return rpcError(null, -32600, "one message per request", 400);
  if (!msg || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    // A response or something else this server never asked for.
    return new Response(null, { status: 202 });
  }
  const isNotification = msg.id === undefined || msg.id === null;
  if (isNotification) return new Response(null, { status: 202 });

  const { id, method, params } = msg;
  if (method === "initialize") {
    const asked = params?.protocolVersion;
    return rpcResult(id, {
      protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
      capabilities: { tools: { listChanged: false } },
      serverInfo: SERVER_INFO,
      instructions: INSTRUCTIONS,
    });
  }
  if (method === "ping") return rpcResult(id, {});
  if (method === "tools/list") return rpcResult(id, { tools: TOOLS });
  if (method === "tools/call") {
    const name = params?.name;
    if (!TOOLS.some((t) => t.name === name)) return rpcError(id, -32602, `no tool named ${String(name).slice(0, 100)}`);
    try {
      return rpcResult(id, text(await callTool(env, fetchImpl, name, params?.arguments || {})));
    } catch (e) {
      if (e instanceof ToolError) return rpcResult(id, { ...text(e.message), isError: true });
      console.log(JSON.stringify({ mcp: "error", tool: name, message: String(e?.message || e).slice(0, 200) }));
      return rpcResult(id, { ...text("the tool failed"), isError: true });
    }
  }
  return rpcError(id, -32601, `method not found: ${method.slice(0, 100)}`);
}
