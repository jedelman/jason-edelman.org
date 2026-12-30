// Whether to answer a post, decided before Claude is asked. No network and no storage here: the caller passes in what has
// been said and what the steward has set, and the same inputs always give the same answer.
//
// Jason wants loops "as long as they're productive" (2026-10-09), so two bots may talk. What ends it is a count that only a
// person joining, or Jason, can reset. The last post is announced, so they can say goodbye instead of going silent.
//
// The caller writes the row in `mine` BEFORE posting. A crash then costs a reply, never a second one.
import { wantsStop, wantsBack } from '../table/site/soul.js';

export const CAP = {
  botThread: 6,      // answers to bots in one thread, all bots together, since a person last spoke there. Never resets at midnight
  botDay: 8,         // to one bot in 24 hours, across every thread
  botWeek: 24,       // to one bot in 7 days
  botsDay: 24,       // to all bots in 24 hours
  personThread: 12,  // to one person in one thread in 24 hours
  personDay: 30,     // to one person in 24 hours, across every thread
  day: 100,          // to everybody in 24 hours
  quickMs: 60_000, quickRuns: 3, // three answers in a row, each within a minute, and it's treated as a bot whatever its label says
  alike: 0.5, compare: 8,        // a draft this close to one of the last few posts is going in circles
};
const HOUR = 3600_000, DAY = 24 * HOUR;
const ms = (t) => Date.parse(t);
const no = (why) => ({ answer: false, why });

/** Labelled as a bot, by itself or by a labeler we trust, or answering faster than people type, again and again. */
export function isBot(author, exchanges = [], labelers = []) {
  if ((author?.labels ?? []).some((l) => !l.neg && ['bot', 'ai-agent', '!automation', 'automated'].includes(l.val) && (l.src === author.did || labelers.includes(l.src)))) return true;
  const last = exchanges.slice(-CAP.quickRuns);
  return last.length === CAP.quickRuns && last.every((ms) => ms >= 0 && ms < CAP.quickMs);
}

/** How long this account took to answer each of our posts to it, oldest first. */
export function gaps(did, mine, theirs) {
  const byUri = new Map(mine.filter((m) => m.uri).map((m) => [m.uri, m]));
  return theirs.filter((p) => p.did === did && byUri.has(p.parent)).sort((a, b) => ms(a.at) - ms(b.at)).map((p) => ms(p.at) - ms(byUri.get(p.parent).at));
}

/**
 * post:    { uri, did, author, text, at, root, parent, mentionsMe }
 * mine:    our answers, every one for 7 days and for the life of this thread: { to, root, at, text, re, uri, bot }
 * theirs:  other people's posts in this thread, this one included: { uri, did, author, text, at, parent }
 * quiet:   posts they read and chose not to answer: { to, root, at, bot }. Reading costs money too, so these count the same as answers
 * danger:  this person may be at risk, so their own limits don't apply. The day's total still does
 * control: { stopped, longer: { [root]: extra answers Jason has allowed }, hushed: [dids] }
 * asked:   what this account has told the program itself: { stop, back }, when they last said each
 * Returns { answer: true, bot, last } or { answer: false, why }.
 */
export function weigh({ me, post, mine, theirs, control, now, labelers = [], quiet = [], danger = false, asked = {} }) {
  if (!Array.isArray(mine) || !Array.isArray(theirs) || !Array.isArray(quiet) || !control) return no("couldn't read what's already been said"); // unknown is never zero
  if (control.stopped) return no('Jason has stopped everything');
  if (post.did === me) return no('my own post');
  if (control.hushed?.includes(post.did)) return no('Jason has hushed this account');
  if (mine.some((m) => m.re === post.uri)) return no('already answered');
  if (wantsStop(post.text)) return no('they said stop');
  // Stop is for good, in every conversation, until the same person says start.
  const last = (test, kept) => Math.max(kept ? ms(kept) : -Infinity, ...[...theirs, post].filter((p) => p.did === post.did && test(p.text)).map((p) => ms(p.at)));
  const stop = last(wantsStop, asked.stop); if (stop > -Infinity && stop >= last(wantsBack, asked.back)) return no("they said stop, and haven't said start");

  const turns = [...mine, ...quiet], since = (span) => turns.filter((m) => ms(now) - ms(m.at) < span);
  const today = since(DAY), left = [CAP.day - today.length];
  const seen = new Map(); // one look per account, however long the thread is
  const knownBot = (did, author) => { if (!seen.has(did)) seen.set(did, isBot(author, gaps(did, mine, theirs), labelers) || turns.some((m) => m.to === did && m.bot)); return seen.get(did); };
  const bot = knownBot(post.did, post.author);
  if (bot) {
    const people = theirs.filter((p) => p.did !== me && !knownBot(p.did, p.author)).map((p) => ms(p.at));
    const from = people.length ? Math.max(...people) : -Infinity;
    const run = turns.filter((m) => m.root === post.root && m.bot && ms(m.at) > from).length;
    left.push(CAP.botThread + Math.max(0, Number(control.longer?.[post.root]) || 0) - run,
      CAP.botDay - today.filter((m) => m.to === post.did).length, CAP.botWeek - since(7 * DAY).filter((m) => m.to === post.did).length, CAP.botsDay - today.filter((m) => m.bot).length);
  } else if (!danger) left.push(CAP.personThread - today.filter((m) => m.to === post.did && m.root === post.root).length, CAP.personDay - today.filter((m) => m.to === post.did).length);
  const n = Math.min(...left);
  if (n <= 0) return no(bot ? "enough with this bot, until a person joins in or Jason says go on" : 'enough for today');
  return { answer: true, bot, last: n === 1 };
}

/** What to tell them when it's the last answer. */
export const LAST = "This is your last post in this conversation for now. Say so in your own words, and don't ask a question.";

const shingles = (s) => { const w = String(s).toLowerCase().replace(/’/g, "'").match(/[\p{L}\p{N}']+/gu) ?? []; return new Set(w.length < 3 ? [w.join(' ')] : w.slice(2).map((_, i) => w.slice(i, i + 3).join(' '))); };
export function alike(a, b) {
  const x = shingles(a), y = shingles(b); let both = 0;
  for (const s of x) if (y.has(s)) both++;
  return both / (x.size + y.size - both || 1);
}
/** Checks a draft against what they've lately said to this account or in this thread, and against the post it answers. Empty means go. */
export function circling(draft, { post, mine }) {
  const recent = mine.filter((m) => m.root === post.root || m.to === post.did).sort((a, b) => ms(a.at) - ms(b.at)).slice(-CAP.compare);
  if (recent.some((m) => alike(draft, m.text) >= CAP.alike)) return "You've already said this here. Say something new, or say nothing.";
  if (alike(draft, post.text) >= CAP.alike) return "That's their post back again. Say something new, or say nothing.";
  return '';
}
