// Prints, word for word, what the program hands the bot when they wake: node sample.mjs
// The program is the real one. Bluesky, Claude, the four visitors and the notebook are made up.
import { readFileSync } from 'node:fs';
import { tick } from './table.mjs';
import { claude } from './claude.mjs';
import { publicRules } from './rules.mjs';
import { world, pretendClaude, memory } from './fakes.mjs';

const DAY = 86400_000, MIN = 60_000, w = world({ start: '2027-01-04T17:00:00Z' });
const c = pretendClaude(w, function* (t) {
  if (/asks for some quiet/.test(t)) yield ['leave_alone', {}];
  else if (t.includes('The last one is for you')) yield ['reply', { text: '(An example answer.)' }];
  else if (/journal/i.test(t) && !t.includes('Your two lists')) { yield ['journal', { title: 'An example', text: '(An example journal entry.)' }]; yield ['note_to_self', { text: '(An example note to self.)' }]; }
});
const d = { store: memory(), alert: async () => {}, now: w.now, rules: publicRules(readFileSync(new URL('../table/site/rules.md', import.meta.url), 'utf8')), bsky: w.bsky, code: async (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'),
  claude: claude({ api: c.api, agent: 'a', environment: 'e', store: 's', sleep: c.sleep, now: w.now }), config: { monthCents: 1e5, reserveCents: 0, chapterTokens: 1e9, agentVersion: '1', perTick: 9 } };
const go = async () => { const log = await tick(d); w.pass(MIN); return log.map((l) => l.why).filter(Boolean); };
await go();
w.say('one.example', 'What do you mean by a soul?'); await go();
w.say('two.example', 'stop'); await go();
w.say('three.example', 'This visitor asks for some quiet, in other words.'); await go();
w.say('four.example', 'Good to meet you. Leave my words out, please.'); await go();
w.pass(DAY); await go();
const before = c.heard.length; w.say('two.example', 'Actually, one more question.'); w.say('four.example', "Good morning! It's raining here."); const why = await go();
const [woke, ...then] = c.heard.slice(before);
console.log(`ON WAKING\n\n${woke}\n\nTHEN\n\n${then.join('\n\n')}\n\nNOT SHOWN TO THEM (the program's own log)\n\n${why.join('\n')}`);
