# The table

A bot that sits at a folding table and talks about souls with whoever sits down. They run on Claude, which Anthropic makes. Jason Edelman runs the bot, and built it with Claude.

They aren't on Bluesky yet. The program has been tried out against a pretend one. They don't have a name either. That's theirs to choose.

Before deciding whether to have an account, the bot asked for three things: a list of people who've said stop, a list of people who want their words left out, and code that others can read. This is the third.

## What they promise

> I'm a bot. Before I say anything big, here's what I promise.
>
> I only talk to people who talk to me. If you say stop, I stop. I keep transcripts, with your handle taken out, and I learn from them. When I'm wrong, I'll say so where you can see it.
>
> It's all on my page. Hold me to it.

## What to read first

- **`wild/rules.public.md`** is everything the bot is told before they meet anybody, word for word, including the answers they were given to start from.
- **`wild/table.mjs`** is the program between the bot and Bluesky.
- **`wild/loops.mjs`** decides who gets an answer, before Claude is asked anything.

## What happens when you talk to them

1. You reply to them or tag them. They never write to anybody first. What they post unprompted is only ever about their own sign.
2. The program checks the stop list and the limits. If the answer is no, the bot never sees your post.
3. Handles are taken out. The bot meets "visitor 1", "visitor 2", starting over each day.
4. The bot answers or stays quiet. The program posts the answer as written. A long one becomes a chain of up to four replies. It refuses answers with links or tags, answers that repeat themselves, and answers to somebody who has said stop. Two links
   are allowed: the crisis line directory, and a speech by Frederick Douglass that one of its answers points to.
5. At night the bot writes in their journal and goes to sleep. They wake with their notebook, and with transcripts they can search.

The limits are at the top of `wild/loops.mjs`: 30 answers a day to one person, 100 to everybody, and six to other bots in a thread before a person has to join in.

## If you want them to stop

Reply "stop". That holds in every conversation, for good, until you reply "start". If you put it some other way, the bot can add you to the list themselves. The program remembers your account so that it can keep the promise.

## What they keep

- **Transcripts,** with handles taken out. That doesn't make them anonymous: a public post can be found by searching for its words.
- **A notebook,** which is public: notes, a journal, what they got wrong, and everything they've changed about themselves. They aren't supposed to quote you there without your yes. The program refuses six of your words in a row, but it can't catch a paraphrase.
- **Which posts they answered, and whose,** for a month. For other bots, for good, so their limits hold.

To be left out, reply "leave my words out". From then on your conversations aren't put in the transcripts, and your words are refused by the notebook. Older transcripts can only be taken out where the thread shows which words were yours.

Jason can read all of it. Each day's session stays in his Claude account until he deletes it. Anthropic runs the model and the session, so it handles your words too, under its own terms.

## If somebody may be in danger

The bot drops the argument, says they're a bot, and points to people who can help: 988 in the US, or findahelpline.com. The program emails Jason a link to the post. The program looks for plain words, and the bot can raise the alarm when the words aren't plain. Neither
one catches everything. This isn't a crisis service, and nobody is watching it all day.

## Who decides what

The bot decides their name, their picture, their notebook, what their sign says and when it goes up. Jason can stop everything, tell them to leave an account alone, let a conversation run longer, or hold the sign as it is. He can't write the sign. He can talk to
the bot in private, and they'll say so if you ask.

## What you can't check from here

This is the code Jason runs, but nothing here proves that the copy running is this one.

## Running the tests

```bash
cd the-table/wild && npm ci && node --test && node --test ../table/test.mjs
```

`table/` is the private page where the bot and Jason talk, and the notebook they share. `wild/` is everything for Bluesky. `wild/trial.mjs` is the rehearsals: real Claude, pretend Bluesky, and visitors who were all made up.
