/**
 * The host's side of one Bluesky conversation: Claude's direct messages with Jason, and no other.
 *
 * It uses the same signed-in session as the group bridge (group.js), so the app password stays in one place. There is
 * no web route to any of this. The convo is fixed by env.HOST_CONVO, and it's checked once: a direct convo whose two
 * members are Claude and env.HOST_OWNER. A direct convo's members never change.
 */
import { chat, extras, MAX_BYTES, MAX_GRAPHEMES } from "../group.js";

const utf8 = new TextEncoder();
const graphemes = (text) => [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text)].map((s) => s.segment);
const fits = (text) => graphemes(text).length <= MAX_GRAPHEMES && utf8.encode(text).length <= MAX_BYTES;

/** Cuts a long text into messages, at a paragraph if it can, then a line, then a sentence, then a word. */
export function split(text) {
  const out = [];
  let rest = text.trim();
  while (rest && !fits(rest)) {
    let head = graphemes(rest).slice(0, MAX_GRAPHEMES).join("");
    while (!fits(head)) head = head.slice(0, Math.floor(head.length * 0.9));
    const at = ["\n\n", "\n", ". ", " "].map((b) => ({ b, i: head.lastIndexOf(b) })).find(({ i }) => i > head.length / 3);
    const cut = at ? at.i + (at.b === ". " ? 1 : 0) : head.length;
    out.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) out.push(rest);
  return out;
}

/** Bluesky only makes a link tappable if it's marked, by byte position. */
export function links(text) {
  return [...text.matchAll(/https?:\/\/[^\s<>"]+/g)].map((m) => {
    let uri = m[0].replace(/[.,;:!?'’”]+$/, "");
    if (uri.endsWith(")") && !uri.includes("(")) uri = uri.slice(0, -1);
    const byteStart = utf8.encode(text.slice(0, m.index)).length;
    return { index: { byteStart, byteEnd: byteStart + utf8.encode(uri).length }, features: [{ $type: "app.bsky.richtext.facet#link", uri }] };
  });
}

function view(m) {
  if (!m?.sender?.did || String(m.$type || "").endsWith("#deletedMessageView")) return null;
  const to = m.replyTo && typeof m.replyTo.text === "string" ? { replyTo: { id: m.replyTo.id, text: m.replyTo.text } } : {};
  return { id: m.id, rev: m.rev, sender: m.sender.did, at: m.sentAt, text: m.text ?? "", ...extras(m), ...to };
}

export function dms(env, fetchImpl = fetch) {
  const convoId = env.HOST_CONVO;
  let checked = false;
  const call = async (method, opts) => {
    const r = await chat(env, fetchImpl, method, opts);
    if (!r.ok) throw Object.assign(new Error(`${method} failed (${r.status} ${r.data?.error || ""})`), { status: r.status, where: "bluesky" });
    return r.data;
  };
  const check = async () => {
    if (checked) return;
    const { convo } = await call("chat.bsky.convo.getConvo", { query: { convoId } });
    const members = (convo?.members || []).map((m) => m.did).sort().join();
    if (convo?.kind && !String(convo.kind.$type).endsWith("#directConvo")) throw Object.assign(new Error("HOST_CONVO isn't a direct conversation"), { where: "bluesky" });
    if (members !== [env.HOST_OWNER, env.CLAUDE_DID].sort().join()) throw Object.assign(new Error("HOST_CONVO isn't only Claude and its owner"), { where: "bluesky" });
    checked = true;
  };
  return {
    /** The last 50 messages, newest first. */
    async read() {
      await check();
      const data = await call("chat.bsky.convo.getMessages", { query: { convoId, limit: 50 } });
      return (data.messages || []).map(view).filter(Boolean);
    },
    /** Sends one message and returns its id. */
    async send(text) {
      await check();
      const facets = links(text);
      const sent = await call("chat.bsky.convo.sendMessage", { body: { convoId, message: { text, ...(facets.length ? { facets } : {}) } } });
      return sent.id;
    },
    /** Shows Jason his message was heard. */
    async heard(messageId) {
      await check();
      await call("chat.bsky.convo.addReaction", { body: { convoId, messageId, value: "👀" } });
    },
  };
}
