/**
 * The host's day. Hear Jason's messages, wake Claude if there's something to answer, carry out what Claude asks for,
 * and send back what Claude says.
 *
 * tick() is one short step and never waits for an answer, so a "stop" is heard within seconds even while Claude is
 * thinking. Everything it needs to pick up where it left off is in one stored record. It returns how many milliseconds
 * until it would like to be called again, or null for "whenever the clock comes round".
 *
 * Everything outside (Bluesky, GitHub, Anthropic, the clock, storage) is passed in, so the tests can stand in for it.
 */
import { split } from "./dm.js";
import { KEPT, PAGES, TEACHINGS } from "./memory.js";

const TZ = "America/New_York";
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const STUCK = 15 * MINUTE;
const TOO_LITTLE = 25; // cents. Less than this isn't enough to wake up on.
const FRESH = { seen: null, floor: 0, stopped: false, queue: [], outbox: [], news: [], asks: [], nextAsk: 1, session: null, spent: {}, told: {}, retryAt: 0, fails: 0, heardAt: 0, checked: null, heard: [], nextHeard: 1, passed: [], nextPass: 1, chatLines: 0, chatAt: 0 };
const PASSES = 10; // a day. Each one is a session at work on Jason's plan.
const CHAT = "chat/host.md"; // where a session answers

/** The host's day runs from 4 am to 4 am where Jason is, so a late night is one day. */
export const dayOf = (ms) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(ms - 4 * HOUR);
const clock = (ms) => new Date(ms).toLocaleString("en-US", { timeZone: TZ, weekday: "long", month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
const short = (ms) => new Date(ms).toLocaleString("en-US", { timeZone: TZ, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const dollars = (cents) => `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`;

const JOURNAL = /^📓 Journal/;
const SECRET = /sk-ant-[\w-]{8,}|gh[pousr]_\w{20,}|github_pat_\w{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----/;

/** "keep 2", "drop 2", or a plain yes or no sent as a reply to the question itself. */
export function verdict(message, asks) {
  const text = message.text.trim().toLowerCase().replace(/[.!\s]+$/, "");
  const named = /^(keep|drop) #?(\d+)$/.exec(text);
  if (named) return { ask: asks.find((a) => a.n === Number(named[2])), keep: named[1] === "keep" };
  const ask = message.replyTo && asks.find((a) => message.replyTo.text.startsWith(`May I keep this? (${a.n})`));
  if (ask && /^(keep|yes|drop|no)( it| that| this)?$/.test(text)) return { ask, keep: /^(keep|yes)/.test(text) };
  return null;
}

/** "yes 1, 3" under a journal belongs to the routine that wrote the journal. */
const forTheJournal = (message, before) =>
  /^yes\b[\s\d,&]*(and\s*\d+)?[.!\s]*$/i.test(message.text.trim()) && /\d/.test(message.text) && JOURNAL.test(message.replyTo?.text ?? before?.text ?? "");

const describe = (m) =>
  [
    m.replyTo ? `(replying to: "${m.replyTo.text.slice(0, 300)}")` : "",
    m.text,
    ...(m.links ?? []).map((l) => `(link: ${l})`),
    m.quote ? `(he attached a post by ${m.quote.author ?? "someone"}, ${m.quote.uri}: "${m.quote.text ?? ""}")` : "",
    m.embed ? "(he attached something you can't see)" : "",
  ].filter(Boolean).join("\n");

/**
 * @param {{ store: any, dm: any, agent: any, memory: any, experts: { names: string[], ring(name: string, text: string): Promise<{ session: string, url: string }> }, now: () => number, log?: (row: object) => void,
 *   config: { owner: string, me: string, monthCents: number, dayCents: number, reserveCents: number, chapterTokens: number } }} d
 */
export async function tick(d) {
  const { store, dm, agent, memory, experts, config, log = () => {} } = d;
  const s = { ...structuredClone(FRESH), ...((await store.get("state")) ?? {}) };
  const save = () => store.put("state", s);
  const now = d.now();
  const today = dayOf(now);
  const month = today.slice(0, 7);
  const tell = (text) => s.outbox.push(...split(text));
  let recent = [];

  /** Says something once, then not again for `ms`. */
  const once = (key, ms, text) => {
    if (now - (s.told[key] ?? -Infinity) < ms) return;
    s.told[key] = now;
    tell(text);
  };

  const hour = Number(new Date(now).toLocaleString("en-US", { timeZone: TZ, hour: "numeric", hourCycle: "h23" }));
  const flush = async () => {
    if (hour < 9 && now - s.heardAt > HOUR) return; // nothing it has to say is worth waking him for
    while (s.outbox.length) {
      await dm.send(s.outbox[0]);
      s.outbox.shift();
      await save();
    }
  };

  // ---- Hearing him ------------------------------------------------------------------------------------------------

  async function listen() {
    // A message is known by its id. Its rev won't do: a reaction gives it a new one, and the host reacts to what it hears.
    const time = (m) => Date.parse(m.at);
    const messages = (await dm.read()).sort((a, b) => time(b) - time(a)); // newest first
    const first = !s.seen && s.cursor === undefined;
    // The first time, what's already there has been said to somebody else. Before ids, the host kept a rev as its cursor.
    s.seen ??= messages.filter((m) => first || m.rev <= s.cursor).map((m) => m.id);
    delete s.cursor;
    const isNew = (m) => !s.seen.includes(m.id) && time(m) >= s.floor;
    const fresh = messages.filter(isNew).reverse();
    recent = messages.filter((m) => !isNew(m)).slice(0, 30).reverse();
    // Nothing older than the oldest message in view can be new, so the list of ids stays short.
    if (messages.length) s.floor = Math.max(s.floor, time(messages.at(-1)));
    s.seen = [...new Set([...messages.filter((m) => !fresh.includes(m)).map((m) => m.id), ...s.seen])].slice(0, 200);
    for (const m of fresh) {
      const before = messages.slice(messages.indexOf(m) + 1).find((x) => x.sender === config.me);
      s.seen.unshift(m.id);
      if (m.sender !== config.owner) continue;
      const word = m.text.trim().toLowerCase().replace(/[.!\s]+$/, "");
      if (word === "stop") {
        s.stopped = true;
        s.queue = [];
        s.outbox = [];
        if (s.session?.busy) {
          s.session.mute = true;
          await agent.interrupt(s.session.id).catch((e) => log({ why: "couldn't interrupt", error: String(e.message).slice(0, 200) }));
        }
        tell("Stopped. Say \"start\" when you want me back.");
        continue;
      }
      if (word === "start" && s.stopped) {
        s.stopped = false;
        tell("I'm back.");
        continue;
      }
      if (s.stopped || forTheJournal(m, before)) continue;
      const v = verdict(m, s.asks);
      if (v) {
        await settle(v);
        continue;
      }
      const text = describe(m);
      if (!text) continue;
      const said = { n: s.nextHeard++, id: m.id, at: Date.parse(m.at) || now, text };
      s.queue.push(said);
      s.heard = [...s.heard, said].slice(-60);
      s.heardAt = now;
      await dm.heard(m.id).catch(() => {}); // a courtesy; the answer matters more
    }
  }

  /** What Jason keeps goes into the memory word for word. Claude has no tool that can write that file. */
  async function settle({ ask, keep }) {
    if (!ask) return tell("I don't have an open question with that number.");
    if (keep) {
      try {
        const old = (await memory.read(KEPT)) ?? "# Kept\n\nWhat Jason said yes to, word for word. The program writes this file, not Claude.\n";
        await memory.write(KEPT, `${old.trimEnd()}\n- (${today}) ${ask.text}\n`, "Host: Jason kept something");
      } catch (e) {
        log({ why: "couldn't keep", error: String(e.message).slice(0, 200) });
        return tell(`I couldn't save that just now (${String(e.message).slice(0, 120)}). It's still open, so say "keep ${ask.n}" again in a while.`);
      }
    }
    s.asks = s.asks.filter((a) => a.n !== ask.n);
    s.news.push(`Jason said ${keep ? "keep" : "drop"} to: "${ask.text}"`);
    tell(keep ? "Kept." : "Dropped.");
  }

  // ---- What Claude can do -----------------------------------------------------------------------------------------

  async function use(name, input, call) {
    if (SECRET.test(JSON.stringify(input))) return { bad: true, text: "Not done: that has something in it that looks like a key or token." };
    if (name === "pass_on") return passOn(input ?? {}, call);
    const text = String(input?.text ?? "").trim();
    if (!text) return { bad: true, text: "There's no text in that." };
    if (name === "save_page") {
      const page = Object.hasOwn(PAGES, input.page) ? PAGES[input.page] : null;
      if (!page) return { bad: true, text: "There's no page by that name. They're day, notebook and now." };
      if (text.length > page.most) return { bad: true, text: `Not saved: that's ${text.length} characters, and this page holds ${page.most}. Cut it and save again.` };
      const path = page.path(s.session.day);
      try {
        await memory.write(path, `${text}\n`, `Host: ${input.page === "day" ? `the day, ${s.session.day}` : input.page}`);
      } catch (e) {
        log({ why: "couldn't save a page", error: String(e.message).slice(0, 200) });
        once("save", 12 * HOUR, `I couldn't save a page to the memory (${String(e.message).slice(0, 120)}). If it keeps happening, the GitHub token that writes has probably expired.`);
        return { bad: true, text: `Not saved: ${String(e.message).slice(0, 160)}. Jason has been told.` };
      }
      return { text: `Saved ${path}.` };
    }
    if (name === "ask_to_keep") {
      if (s.session.kind === "sleep") return { bad: true, text: "Not now, it's the middle of the night. Note it in your notebook as a question, and ask tomorrow." };
      if (s.asks.length >= 3) return { bad: true, text: "Three questions are open already. Wait until he has answered one." };
      const why = String(input.why ?? "").trim();
      if (text.length > 400 || why.length > 300) return { bad: true, text: "Too long. 400 characters for what to keep, 300 for why." };
      const ask = { n: s.nextAsk++, text, why };
      s.asks.push(ask);
      tell(`May I keep this? (${ask.n})\n\n"${text}"\n\n${why}\n\nSay "keep ${ask.n}" or "drop ${ask.n}".`);
      return { text: "Asked. You'll hear when he answers. Until then it isn't a rule." };
    }
    return { bad: true, text: "There's no such tool." };
  }

  // ---- Passing his words on ---------------------------------------------------------------------------------------

  /** Rings an expert with Jason's messages, copied from what he sent. Claude picks them by number and never types them. */
  async function passOn({ to, messages, note }, call) {
    const no = (text) => ({ bad: true, text: `Not passed on: ${text}` });
    const cut = s.passed.find((p) => p.call === call);
    if (cut) return unclear(cut); // the program stopped mid-ring, and this is the same request again
    if (s.session.mute || s.session.kind !== "dm") return no("Jason isn't in this conversation right now. Raise it with him next time.");
    if (!experts.names.includes(to)) return no(experts.names.length ? `the ones you can reach are ${experts.names.join(", ")}.` : "nobody can be reached yet. Jason has to set up the first one.");
    const words = [...new Set(Array.isArray(messages) ? messages : [])].map((n) => s.heard.find((m) => m.n === n));
    if (!words.length || words.includes(undefined)) return no("name his messages by the numbers they came with. If a message has no number, it's too old to pass on.");
    if (words.some((m) => SECRET.test(m.text))) return no("something in his message looks like a key or token.");
    const had = new Set(s.passed.filter((p) => p.to === to && p.how !== "failed").flatMap((p) => p.messages));
    if (!words.some((m) => !had.has(m.n) && now - m.at < 24 * HOUR)) return no(`${to} has had those already, or they're more than a day old. It takes a new message from Jason.`);
    if (s.passed.filter((p) => p.day === today && p.how !== "failed").length >= PASSES) return no(`that's ${PASSES} today, which is the limit.`);
    const own = String(note ?? "").trim();
    if (own.length > 1000) return no(`your note is ${own.length} characters, and it can be 1,000.`);

    const pass = { n: s.nextPass++, call, to, day: today, at: now, messages: words.map((m) => m.n), how: "ringing", url: "" };
    s.passed = [...s.passed, pass].slice(-40);
    await save(); // on the record before the ring, so it can't ring twice
    const letter = [
      `Message ${pass.n}, to ${to}.`,
      ...words.sort((a, b) => a.at - b.at).map((m) => `Jason, by direct message, ${short(m.at)}:\n\n${m.text}`),
      // Marked line by line, so nothing in the note can pass for Jason.
      ...(own ? [`From the host, who is Claude and not Jason:\n\n${own.split("\n").map((l) => `> ${l}`).join("\n")}`] : []),
      `Answer in ${CHAT}, naming message ${pass.n}.`,
    ].join("\n\n");
    try {
      const { session, url } = await experts.ring(to, letter);
      Object.assign(pass, { how: "sent", url });
      log({ why: "passed on", to, session });
      tell(`Passed on to ${to}, word for word.${url ? ` ${url}` : " It got through, but no link came back."}`);
      return { text: `Passed on as message ${pass.n}. Jason has been sent the link, so don't repeat it. An answer will come to him from ${CHAT}.` };
    } catch (e) {
      log({ why: "couldn't pass on", to, error: String(e.message).slice(0, 200), unclear: Boolean(e.unclear) });
      if (e.unclear) return unclear(pass);
      pass.how = "failed";
      if (e.secret) once(`expert:${to}`, 12 * HOUR, `I can't reach ${to}: ${String(e.message).slice(0, 200)}. It's ${e.secret} in the Worker's settings.`);
      return no(`${String(e.message).slice(0, 200)}. Nothing was sent.`);
    }
  }

  function unclear(pass) {
    if (pass.how === "ringing") {
      pass.how = "unclear";
      tell(`I tried to pass that on to ${pass.to}, but lost the line partway, so I don't know if it got there. I won't send it twice by myself. If there's nothing new at https://claude.ai/code, tell me to send it again.`);
    }
    return { bad: true, text: `Message ${pass.n} may or may not have reached ${pass.to}. Jason has been told. Don't send it again unless he says so.` };
  }

  /** What sessions write in the chat file goes to Jason as they wrote it. No model reads it on the way. */
  async function answers() {
    const last = s.passed.findLast((p) => p.how !== "failed");
    if (!last || now - last.at > 3 * 24 * HOUR || now - s.chatAt < 55_000) return;
    s.chatAt = now;
    const lines = ((await memory.read(CHAT)) ?? "").split("\n").map((l) => /^- \d{4}-\d\d-\d\d \d\d:\d\d UTC · ([\w-]+): (.+)$/.exec(l)).filter(Boolean);
    const fresh = lines.slice(s.chatLines);
    s.chatLines = lines.length;
    for (const [, who, text] of fresh.slice(0, 5)) {
      if (SECRET.test(text)) tell(`${who} wrote something in ${CHAT} that looks like it holds a key or token, so I didn't copy it here.`);
      else tell(`${who}: ${text.replace(/^@Host[,:]? /, "")}`);
      s.news.push(`${who} wrote in ${CHAT}, and Jason has been sent it: "${SECRET.test(text) ? "(hidden)" : text}"`);
    }
    if (fresh.length > 5) tell(`And ${fresh.length - 5} more in ${CHAT}.`);
  }

  // ---- A session, from waking to sleeping -------------------------------------------------------------------------

  const spentToday = () => (s.spent.day === today ? s.spent.dayCents : 0);
  const spentMonth = () => (s.spent.month === month ? s.spent.monthCents : 0);
  const left = () => Math.min(config.dayCents - spentToday(), config.monthCents - config.reserveCents - spentMonth());

  async function count() {
    const x = s.session;
    const cents = await agent.spent(x.id);
    if (cents === null) return log({ why: "couldn't read the cost" });
    const more = Math.max(0, cents - x.cents);
    s.spent = { day: today, dayCents: spentToday() + more, month, monthCents: spentMonth() + more };
    x.cents = Math.max(x.cents, cents);
  }

  async function speak(text, kind, batch = []) {
    const x = s.session;
    if (x.greeted) {
      // If the line drops after this, the next tick can look for these words before saying them again.
      x.saying = { text, kind, batch };
      await save();
    }
    await said(await agent.say(x.id, text), kind, batch);
  }

  /** It got through. This and the shorter queue are saved together, so his message can't be both sent and waiting. */
  async function said(id, kind, batch) {
    Object.assign(s.session, { asked: id, busy: true, greeted: true, since: now, kind, batch, mute: false, saying: null, done: {} });
    s.queue = s.queue.slice(batch.length);
    if (batch.length) s.news = [];
    await save();
  }

  const heardFrom = (x) =>
    agent.since(x.id, x.anchor).catch((e) => {
      if (e.status === 404) return [{ kind: "dead" }]; // deleted in the Console
      throw e;
    });

  /** The last thing said may have arrived even though the call failed. */
  async function arrived() {
    const { saying } = s.session;
    const e = (await heardFrom(s.session)).findLast((x) => x.kind === "said" && x.text === saying.text);
    if (e) await said(e.id, saying.kind, saying.batch);
    else s.session.saying = null;
    return Boolean(e);
  }

  /** Sees how a session is getting on. Runs what it asks for, and sends what it says once it has finished. */
  async function pump() {
    const x = s.session;
    const events = await heardFrom(x);
    for (const e of events) if (e.kind === "size") x.context = e.tokens;

    if (events.some((e) => e.kind === "dead")) {
      const again = x.batch?.length && !x.batch[0].again;
      if (again) s.queue.unshift(...x.batch.map((m) => ({ ...m, again: true })));
      else if (x.kind === "dm" && x.busy) tell("I lost my place twice on that one. Say it again, maybe a different way?");
      log({ why: "the session ended by itself" });
      s.session = null;
      return;
    }
    if (!x.busy) return;

    x.done ??= {};
    const answered = new Set(events.filter((e) => e.kind === "answered").map((e) => e.call));
    let worked = false;
    for (const e of events) {
      if ((e.kind !== "tool" && e.kind !== "theirs") || answered.has(e.id)) continue;
      if (e.may === "ask") await agent.refuse(x.id, e.id);
      else if (e.kind === "tool" && e.may === "allow") {
        x.done[e.id] ??= await use(e.name, e.input, e.id); // once, even if telling Claude about it has to be tried again
        await save(); // a question to Jason is on the record before Claude hears that it was asked
        await agent.answer(x.id, e.id, x.done[e.id]);
      } else continue;
      worked = true;
    }
    if (worked) return;

    const asked = events.findIndex((e) => e.id === x.asked);
    const spoke = events.findLastIndex((e) => e.kind === "said" || e.kind === "answered");
    const rest = events.findLastIndex((e) => e.kind === "rest");
    const quiet = asked >= 0 && rest > spoke && events[rest].why !== "requires_action";
    if (!quiet) {
      if (now - x.since < STUCK) return;
      if (!x.nudged) {
        Object.assign(x, { nudged: true, mute: true, since: now - STUCK + 2 * MINUTE });
        await agent.interrupt(x.id);
        if (x.kind === "dm") tell("I got stuck on that and had to stop. Say it again, maybe a smaller piece of it?");
      } else {
        log({ why: "gave up on a stuck session" });
        await agent.close(x.id).catch(() => {});
        s.session = null;
      }
      return;
    }

    const why = events[rest].why;
    const words = events.slice(asked).filter((e) => e.kind === "words" && e.text.trim()).map((e) => e.text.trim()).join("\n\n");
    await count();
    Object.assign(x, { busy: false, anchor: events.at(-1).id, asked: null, batch: [], nudged: false });
    if (x.kind === "dm" && !x.mute) {
      if (SECRET.test(words)) tell("I was about to send you something that looks like a key or token, so I didn't.");
      else if (words) tell(words);
      if (why === "budget_reached") {
        x.broke = true;
        tell(`That's the ${dollars(config.dayCents)} I can spend in a day. I'll be back after 4 am.`);
      } else if (why === "refusal") tell("A safety filter stopped me partway through that one.");
      else if (why === "retries_exhausted") tell("Anthropic's side kept failing, so I couldn't finish that. Say it again in a while.");
      else if (!words) tell("I read that and came back without an answer. Say it again?");
    }
    if (why === "retries_exhausted") s.session = null;
    log({ why: x.kind === "dm" ? "answered" : "put the day away", stop: why, cents: x.cents, context: x.context });
  }

  async function wake() {
    const print = await agent.ready();
    const [teachings, kept, notebook, page, changes, days] = await Promise.all([
      memory.read(TEACHINGS), memory.read(KEPT), memory.read(PAGES.notebook.path()), memory.read(PAGES.now.path()), memory.since(PAGES.now.path()), memory.days(3),
    ]);
    // A token that can't see the repository gets the same answer as a missing file, and this file is never missing.
    if (teachings === null) throw Object.assign(new Error(`GitHub has no ${TEACHINGS}`), { status: 404, where: "github", secret: "HOST_GITHUB_READ" });
    const id = await agent.open(`The host, ${today}`, left());
    s.session = { id, print, day: today, busy: false, anchor: null, asked: null, cents: 0, context: 0 };
    await save();
    const part = (name, text) => `<${name}>\n${text?.trim() || "(nothing yet)"}\n</${name}>`;
    const number = (m) => s.heard.find((h) => h.id === m.id)?.n;
    const line = (m) => `[${number(m) ? `#${number(m)}, ` : ""}${short(Date.parse(m.at))}] ${m.sender === config.me ? "You" : "Jason"}: ${JOURNAL.test(m.text) ? `${m.text.slice(0, 200)}...` : m.text}`;
    return [
      `It's ${clock(now)} in Norfolk, where Jason is. You've just woken up. These are your pages, as the memory has them now.`,
      part("now", page),
      part("changed_since_now_was_written", changes.commits.length ? `Written ${short(Date.parse(changes.at))}. Since then, newest first:\n${changes.commits.map((c) => `- ${c}`).join("\n")}` : "nothing"),
      part("teachings", teachings),
      part("kept", kept),
      part("notebook", notebook),
      ...days.map((day) => part(`day_${day.day}`, day.text)),
      part("recent_messages", recent.map(line).join("\n")),
      part("sessions_you_can_reach", experts.names.join(", ")),
      part("passed_on", s.passed.slice(-8).map((p) => `Message ${p.n} to ${p.to}, ${short(p.at)}: his ${p.messages.map((n) => `#${n}`).join(", ")}. ${{ sent: "It got there.", failed: "It wasn't sent.", ringing: "It may or may not have got there.", unclear: "It may or may not have got there." }[p.how]} ${p.url}`.trim()).join("\n")),
    ].join("\n\n");
  }

  const BEDTIME = `This day is ending, and you won't remember it. Nothing you say now is sent to Jason; only your pages last.

1. In /workspace/claude-memory, run git pull, then look at what other sessions did since the "now" page was written.
2. Save the day page: what was said, his exact words where they matter, what was decided, what's open.
3. Save the notebook: what you'll need from here on. Fix anything that turned out wrong, and cut what's stale.
4. Save the now page. Check each line against the repository first, and leave out what you couldn't check.`;

  async function work() {
    if (s.session?.saying && (await arrived())) return;
    if (s.session) await pump();
    if (s.session?.busy) return;

    if (s.checked !== today) {
      // Once a day, and free: find out that a key or token has died before he needs an answer.
      await agent.check();
      await memory.check();
      s.checked = today;
    }

    if (s.session && !s.session.greeted) {
      // It was opened, and then his message didn't go through. It never got its pages, so start over with a fresh one.
      await agent.close(s.session.id).catch(() => {});
      s.session = null;
    }
    const x = s.session;
    if (x) {
      const old = x.day !== today || x.context > config.chapterTokens || x.print !== (await agent.ready());
      if (old && !x.slept) {
        x.slept = true;
        await agent.allow(x.id, x.cents + config.reserveCents);
        return speak(BEDTIME, "sleep");
      }
      if (old) {
        await agent.close(x.id).catch((e) => log({ why: "couldn't close a session", error: String(e.message).slice(0, 200) }));
        s.session = null;
      }
    }

    if (!s.queue.length) return;
    if (left() < TOO_LITTLE || s.session?.broke) {
      const monthGone = config.monthCents - config.reserveCents - spentMonth() < TOO_LITTLE;
      if (monthGone) once(`month:${month}`, 40 * 24 * HOUR, `I've used this month's ${dollars(config.monthCents)}, so I can't answer until the 1st unless you raise HOST_MONTH_DOLLARS.`);
      else once(`day:${today}`, 24 * HOUR, `I've used the ${dollars(config.dayCents)} I can spend in a day. I'll be back after 4 am.`);
      s.queue = [];
      return;
    }

    const opening = s.session ? null : await wake();
    const batch = s.queue;
    const news = s.news.length ? `${s.news.join("\n")}\n\n` : "";
    const lines = batch.map((m) => `[${m.n ? `#${m.n}, ` : ""}${short(m.at)}] ${m.text}`).join("\n\n");
    await speak(`${opening ? `${opening}\n\n` : ""}${news}Jason says:\n\n${lines}`, "dm", batch);
  }

  /** Something outside failed. Silence is the one thing it must never answer him with. */
  function trouble(e) {
    const status = e.status ?? 0;
    const lasting = status >= 400 && status < 500 && ![408, 409, 429].includes(status);
    s.fails += 1;
    s.retryAt = now + (lasting ? 10 * MINUTE : s.fails === 1 ? 10_000 : Math.min(s.fails - 1, 10) * MINUTE);
    const what = String(e.message ?? e).replace(SECRET, "(hidden)").slice(0, 200);
    log({ error: what, where: e.where ?? "here", status, fails: s.fails });
    if (!lasting && s.fails < 3) return;
    const waiting = s.queue.length ? " Your message is safe, and I'll answer it when this works." : "";
    if (e.where === "anthropic") once("anthropic", 12 * HOUR, `I can't wake up. Anthropic said: ${what}${[401, 403].includes(status) ? "\n\nMy key has probably expired. It's HOST_ANTHROPIC_KEY in the Worker's settings." : ""}${waiting}`);
    else if (e.where === "github") once("github", 12 * HOUR, `I can't get at my memory, and I won't answer without it. ${what}.${[401, 403, 404].includes(status) ? `\n\nThe token has probably expired. It's ${e.secret} in the Worker's settings.` : ""}${waiting}`);
    else once("other", 12 * HOUR, `Something's wrong with me: ${what}${waiting}`);
  }

  try {
    await flush();
    await listen();
    await save();
  } catch (e) {
    // Without Bluesky there's nobody to hear and no way to say so. The log has it, and the next tick tries again.
    log({ error: String(e.message ?? e).slice(0, 200), where: e.where ?? "here" });
    await save();
    return null;
  }
  if (!s.stopped) await answers().catch((e) => log({ why: "couldn't read the chat", error: String(e.message).slice(0, 200) }));
  if (!s.stopped && now >= s.retryAt) {
    try {
      await work();
      s.fails = 0;
    } catch (e) {
      trouble(e);
    }
  }
  await save();
  try {
    await flush();
  } catch (e) {
    log({ error: String(e.message ?? e).slice(0, 200), where: "bluesky" });
    return 15_000;
  }
  if (s.stopped) return null;
  if (s.retryAt > now) return s.retryAt - now;
  if (s.session?.busy) return 3_000;
  return now - s.heardAt < 10 * MINUTE ? 8_000 : null;
}
