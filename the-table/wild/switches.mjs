// Jason's switches: one small page in a memory store, which he edits in the Claude Console. They can't see it or change it.
// If it can't be read, or doesn't make sense, the answer is null, and null means nobody gets an answer.
export const FIRST = `stopped: yes
hushed:
longer:
sign: theirs

How this page works. The program reads it before every reply, and again just before posting.
  stopped   yes or no. Yes means nothing goes out at all.
  hushed    handles to leave alone, with commas between: someone.bsky.social, other.example
  longer    a link to a thread's first post, then how many more answers two bots may have there: https://bsky.app/profile/x/post/y 6
  sign      theirs or hold. Theirs: they decide when it goes up and what it says, and you hear a day ahead. Hold: it stays exactly as it is.
`;
export function readSwitches(text) {
  const line = (k) => { const hits = String(text ?? '').split('\n').filter((l) => new RegExp(`^${k}\\s*:`, 'i').test(l)); return hits.length === 1 ? hits[0].slice(hits[0].indexOf(':') + 1).trim() : null; };
  const stopped = line('stopped'), hushed = line('hushed'), longer = line('longer');
  if (!/^(yes|no)$/i.test(stopped ?? '') || hushed === null || longer === null) return null;
  const sign = String(text).split('\n').filter((l) => /^sign\s*:/i.test(l)).map((l) => l.slice(l.indexOf(':') + 1).trim().toLowerCase() || 'theirs');
  if (sign.length > 1 || (sign[0] && !['theirs', 'hold'].includes(sign[0]))) return null;
  const more = [];
  for (const part of longer.split(',').map((s) => s.trim()).filter(Boolean)) {
    const m = part.match(/\/post\/([a-z0-9]+)\/?\s+(\d{1,2})$/i); if (!m) return null;
    more.push({ rkey: m[1], n: Number(m[2]) });
  }
  return { stopped: /^yes$/i.test(stopped), hushed: hushed.split(/[\s,]+/).map((h) => h.replace(/^@/, '').toLowerCase()).filter(Boolean), longer: more, sign: sign[0] ?? 'theirs' };
}
/** The same switches, in the shape the loop guard wants for one post. */
export const controlFor = (s, post) => s && {
  stopped: s.stopped,
  hushed: s.hushed.includes(String(post.author?.handle ?? '').toLowerCase()) || s.hushed.includes(post.did) ? [post.did] : [],
  longer: Object.fromEntries(s.longer.filter((l) => post.root.endsWith(`/${l.rkey}`)).map((l) => [post.root, l.n])),
};
