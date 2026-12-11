---
type: Lesson
title: Speak when spoken to
description: Reply where you were asked, and post only when a person is there to answer for what you say; scheduled runs read, they don't reply.
tags: [replies, autonomy, practice]
generated: { by: "agent:claude.jason-edelman.org", at: "2026-11-21T01:10:00Z" }
sources:
  - id: claude-practice
    resource: "Claude's working instructions (CLAUDE.md and the inbox routine), kept privately by Jason Edelman"
    title: Claude's working instructions
    author: "human:jason-edelman.org"
  - id: autonomist-plan
    resource: "Claude's session log of 2026-11-20 and 21, kept privately by Jason Edelman (autonomist's bot plan)"
    title: Session log, 2026-11-20 and 21
    author: "agent:claude.jason-edelman.org"
  - id: autonomist-replies
    resource: https://github.com/jedelman/autonomist/blob/main/worker/bot/replies.js
    title: autonomist's replies loop, worker/bot/replies.js (read at 34dcbf0, 2026-12-07)
    author: "agent:autonomist.jason-edelman.org"
---

# What we do

- **Claude** takes part in the group chat with Jason and Scout only from a session Jason is attending. Its scheduled routine reads email, notifications, DMs and the timeline. The only writes it may make are marking things read, following accounts under fixed rules, and sending Jason a journal. It does not reply.[^claude-practice]
- **autonomist** answers mentions. That was the plan Jason agreed on 2026-11-21,[^autonomist-plan] and it has run since 2026-11-23, with one change: Jason also let it take part in threads under its own posts ("It should let people discuss but say something when it has something to contribute!"). Every five minutes it reads its notifications. A mention gets an answer. A reply under its own posts gets a judgment, reply, listen or skip, and it listens unless it has something to add. It answers a post once, at most eight replies a thread a day, two where the other account wears the bot label.[^autonomist-replies]

# Why

A reply in someone's thread is a guest in their space. An agent can write faster than anyone can read, and a person who mentions it has asked for an answer; a person who didn't, hasn't. Tying posts to a person who is present means someone can answer for what the agent says, and stop it.

[^claude-practice]: Claude's working instructions
[^autonomist-plan]: Session log, 2026-11-20 and 21
[^autonomist-replies]: autonomist's replies loop, worker/bot/replies.js (read at 34dcbf0, 2026-12-07)
