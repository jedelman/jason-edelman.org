// Taking people's handles off, and searching what's kept. "Anonymous" would promise too much: a public post can be found by its words
// for as long as it's up, and people say their own names. So the promise is exactly what this does: handles come out.
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const WHO = /(?:https?:\/\/)?(?:www\.)?bsky\.app\/profile\/\S+|(?:at:\/\/)?did:(?:plc|web):[\w.:%/-]+|(?<![\w.])@[a-z0-9-]+(?:\.[a-z0-9-]+)+|(?<![\w.@-])[a-z0-9.-]+\.bsky\.social\b/gi;
/** `handles`: everyone in the thread, so theirs come out even when written without the @. */
export const unnamed = (text, handles = []) => handles.filter((h) => h?.includes('.')).reduce((s, h) => s.replace(new RegExp(`(?<![\\w.-])@?${h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-])`, 'gi'), '@someone'), String(text).replace(EMAIL, '[an email address]').replace(WHO, '@someone'));
export const link = (uri) => uri.replace(/^at:\/\/([^/]+)\/app\.bsky\.feed\.post\/(.+)$/, 'https://bsky.app/profile/$1/post/$2');

const words = (s) => String(s).toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) ?? [];
/** The kept conversations that share the most words with `about`, best first, newest first when it's a tie. */
export function search(kept, about, most = 3) {
  const want = [...new Set(words(about))];
  return kept.map((k, i) => { const has = new Set(k.turns.flatMap((t) => words(t.text))); return { k, i, n: want.filter((w) => has.has(w)).length }; })
    .filter((x) => x.n > 0).sort((a, b) => b.n - a.n || b.i - a.i).slice(0, most).map((x) => x.k);
}

/** Somebody can say yes before they're asked: "you can put that in your notebook". It has to be a whole plain sentence that names the notebook, and it only covers the post it's in. */
const OK = /\b(you can|you may|you could|feel free|go ahead|please (put|write|add|keep|save|quote)|i'?m (happy|fine|ok|okay|glad) (for you|with you|if you|to have you)|yes)\b/i;
const NOT_SO = /\b(no|not|never|nobody|none|without|unless|except|but|once|when|after|until|pretend|joking|\w+n'?t|said|says|told|thinks?)\b/i;
const plain = (x) => (String(x).toLowerCase().replace(/[\u2018\u2019]/g, "'").match(/[\p{L}\p{N}']+/gu) ?? []).join(' ');
export function offered(yes, text) {
  const want = plain(yes); if (!want) return false;
  return (String(text).replace(/[\u2018\u2019]/g, "'").match(/[^.!?\n]+[.!?]*/g) ?? []).some((s) => {
    const rest = s.replace(/\bif you(('d| would)? like|('d| would)? love| want| wish)( to)?\b/i, '');
    return ` ${plain(s)} `.includes(` ${want} `) && /\bnotebook\b/i.test(want) && OK.test(want) && !NOT_SO.test(rest) && !/\bif\b/i.test(rest) && !s.includes('?');
  });
}
