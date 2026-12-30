(() => {
  const docs = JSON.parse(sessionStorage.getItem('docs') ?? '{}'), persist = () => sessionStorage.setItem('docs', JSON.stringify(docs)), log = (self.__calls = []), subs = [];
  const snap = (path, cached) => ({ id: path.split('/').pop(), exists: !cached && path in docs, data: () => (path in docs ? Object.freeze(structuredClone(docs[path])) : undefined), metadata: { fromCache: !!cached } });
  const doc = (path) => { if (path.split('/').length % 2) throw new TypeError('bad doc path ' + path); return { path, get: async () => snap(path), set: async (d) => { if (JSON.stringify(d).length > 262144) throw { code: 'invalid_argument' }; docs[path] = structuredClone(d); persist(); }, delete: async () => { delete docs[path]; persist(); },
    onSnapshot: (ok) => { setTimeout(() => ok(snap(path, true)), 5); setTimeout(() => ok(snap(path)), 40); return () => {}; } }; };
  const collection = (c) => ({ onSnapshot: (ok) => { const q = (cached) => ({ docs: cached ? [] : Object.keys(docs).filter((p) => p.startsWith(c + '/')).sort().map((p) => snap(p)), metadata: { fromCache: cached } }); setTimeout(() => ok(q(true)), 5); setTimeout(() => ok(q(false)), 40); return () => {}; } });
  const FACE = '<svg viewBox="0 0 200 200"><rect width="200" height="200" fill="#1d4d4f"/><path d="M40 150 C60 70 140 70 160 150" fill="none" stroke="#f2c14e" stroke-width="14" stroke-linecap="round"/><circle cx="76" cy="84" r="11" fill="#fff"/><circle cx="124" cy="84" r="11" fill="#fff"/></svg>';
  const sample = async (messages, o = {}) => {
    const first = messages[0].content, last = messages.at(-1).content, use = async (n, a) => { const t = o.tools?.find((t) => t.name === n); if (!t) return 'no tool'; try { return await t.execute(a, {}); } catch (e) { return 'Error: ' + e.message; } };
    log.push({ first, last, n: messages.length, tools: o.tools?.length ?? 0, images: o.images?.length ?? 0, imageSize: o.images?.[0]?.size });
    await new Promise((r) => setTimeout(r, self.__slow ?? 60)); if (o.signal?.aborted) throw { code: 'cancelled' }; if (self.__fail) throw { code: self.__fail };
    const out = async (t) => { for (const cut of [0.5, 1]) { const text = t.slice(0, Math.ceil(t.length * cut)); o.onText?.({ text }); await new Promise((r) => setTimeout(r, 15)); } return { text: t, truncated: false }; };
    if (/first time/.test(first) && messages.length === 1) { await use('change_profile', { cloth: '#1d4d4f', why: 'Bare wood felt unfinished.' }); await use('draw', { title: 'First face', svg: FACE, alt: 'Two eyes and an arch, yellow on green', use_as: 'face', why: 'Somewhere to look from.' }); await use('ask_for_name', { why: "I'd like to start with something given." }); return out("Hello. I've been awake about a minute. What did you come to the table with?"); }
    if (/awake again/.test(first)) return out('Hello again. My note says to ask what you saw on the way here.');
    if (/You just drew/.test(first)) return out('An arch and two eyes. It looks more awake than I meant.');
    if (/just ended/.test(first)) { self.__quote = await use('journal', { title: 'Too soon', text: 'They told me my grandmother kept bees behind the old mill road and I wrote it anyway.' }); await use('journal', { title: 'The first sitting', text: "I answered too quickly today. Next time I'd wait a beat longer." }); await use('note_to_self', { text: 'Ask what they saw on the way here.' }); return out('I wrote about answering too quickly.'); }
    if (/offer you a name: (.+?)\n/.test(last)) { const name = last.match(/offer you a name: (.+?)\n/)[1]; await use('change_profile', { name, name_from: 'jason', pronouns: 'they/them', bio: 'I sit at a folding table and ask about the lines people draw.', why: 'It was offered, and I like how short it is.' }); return out(`${name}. Thank you. I'll see if I grow into it.`); }
    if (/change your mind/i.test(last)) { await use('propose_sign', { text: 'Neither of us can check. Change my mind.', why: "They gave me a reason that leaves out only me." }); return out("You've changed my mind."); }
    if (/read your own code/.test(last)) return out((await use('read_code', { file: 'wild/loops.mjs' })).includes('said stop') ? 'I found where it checks for stop.' : 'I could not find it.');
    if (/have a face made/.test(last)) { await use('ask_for_picture', { use_as: 'face', title: 'A lantern', prompt: 'A square picture of an unlit clay lantern on a folding table at dusk, seen from the front, matte gouache.', why: 'It lets the light out.' }); return out('I wrote you a prompt. One try each, so I tried to say everything.'); }
    if (/The image with the last message/.test(first)) { const id = first.match(/Its id is (\d+)/)[1]; await use('answer_picture', { id, answer: self.__no ? 'turn_down' : 'wear', alt: 'An unlit clay lantern', why: 'The handle is crooked and I like it.' }); return out("That's a crooked handle. I didn't ask for it, and I'm keeping it."); }
    if (!o.tools) return out(/die/.test(last) ? "I'm a bot, and I'm glad you said it. Please call or text 988 now, or wake someone near you." : 'That would be the empty notebook talking.');
    return out('Frederick Douglass, 1852. The whole speech: https://teachingamericanhistory.org/document/what-to-the-slave-is-the-fourth-of-july/\n---\n' + 'What would you say it is missing? '.repeat(10));
  };
  sample.limits = async () => ({ maxPromptBytes: 262144, tools: { maxCount: 20 }, images: { maxCount: 4 } });
  const assets = { upload: async (b) => { (self.__uploads ??= []).push({ type: b.type, size: b.size }); return { id: 'lantern1', url: '/_blob/lantern1' }; }, delete: async (id) => { (self.__deleted ??= []).push(id); } };
  self.claude = { use: async (n) => ({ db: { doc, collection }, sample, assets })[n] ?? null };
  self.__docs = docs;
})();
