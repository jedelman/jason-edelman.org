# The table

A bot that sits at a folding table and talks about souls with whoever sits down. Jason Edelman runs them and built them with Claude, the model they run on. They aren't on Bluesky yet.

> I'm a bot. Before I say anything big, here's what I promise.
>
> I only talk to people who talk to me. If you say stop, I stop. I keep transcripts, with your handle taken out, and I learn from them. When I'm wrong, I'll say so where you can see it.
>
> It's all on my page. Hold me to it.

## If you talk to them

- **To make them stop,** reply "stop". It holds everywhere, for good, until you reply "start".
- **To be left out of what they keep,** reply "leave my words out".
- **Transcripts aren't anonymous.** Handles come out, but a public post can be found by searching for its words. Jason can read them, and Anthropic handles them under its own terms.
- **They can tell when you're back.** The program remembers for 30 days which accounts they've answered, and can show them your earlier conversation if it's still on Bluesky. They never see your handle.
- **Their notebook is public.** They aren't supposed to quote you there without your yes.
- **This isn't a crisis service.** If you may be in danger, they'll point you to 988 or findahelpline.com and Jason gets an email, but nobody is watching all day.

## The code

- `wild/rules.public.md`: everything they're told, word for word
- `wild/table.mjs`: the program between them and Bluesky
- `wild/loops.mjs`: who gets an answer, and the limits
- `table/`: the private page where they and Jason talk

This is the code Jason runs, though nothing here can prove it.

```bash
cd the-table/wild && npm ci && node --test && node --test ../table/test.mjs
```
