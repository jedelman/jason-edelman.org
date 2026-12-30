# Headset test

Can a phone in an old Google Daydream View, worn lying down, be a place to work from? Two rooms, one remote:

- **Houses at dusk** (`/headset/`): direct a swarm of coding sessions. Each session is a house in a valley. Lit wants you, smoking
  is working, dark is done, and whoever wants you stands closest.
- **The set** (`/headset/set/`): build a place from inside it. You stand beside a creek and say what should be there.

There's no head tracking in either: the picture is fixed to your face and the thumb turns it.

## Houses at dusk

One thumb, on the Daydream remote:

- **Swipe the pad:** go to the next house.
- **Hold the middle button:** talk to that house. It keeps listening through pauses until you let go.
- **Hold the pad down:** yes, keep that. Speech never counts as a yes.
- **Press the bottom button:** talk to everyone.

What was said, and the rig's measurements, are on the page afterwards to copy. The page itself sends nothing, though Chrome turns
speech into words on Google's servers.

### Whose houses

They come in the link, after the `#`, as base64url JSON: `[[name, state, line], ...]`, where state is 0 (wants you), 1 (working) or
2 (done). Browsers don't send that part to a server, but anyone who has the link can read it, so never commit or post one with real
sessions in it. With no list there are three practice houses, one of which checks the lens.

## The set

- **Swipe the pad:** look around. The small dot in the middle is where you're pointing.
- **Hold the middle button:** say what you want. "There" is where the dot is when you let go.
- **Hold the pad down:** go stand where you're looking. It cuts to black and back, because gliding there while lying still would turn
  a stomach.
- **Press the bottom button:** take the last direction back.

"More reeds along the creek and make it dawn" is two orders, and both happen at once. `set/js/direct.js` is the ear: a short list of
things, amounts, places and kinds of weather, matched by plain rules, with no model and no server. What it can't follow goes on a
list for the crew, with the spot, to copy afterwards.

**The set is the list of sentences that made it,** each with where you stood and pointed. Saying them again in order builds the same
place, so that list is what's kept, and it rides in the address after the `#`. Changing how `world.js` or `land.js` rolls its dice
changes what old links build.

### The crew: agents that build here

Ask for something the set can't grow and an agent can make it, while you stand there. On the computer that has the agent:

    node headset/crew.mjs                          # Claude, through its ACP adapter (npx fetches it)
    node headset/crew.mjs -- some-agent --acp      # any other agent that speaks ACP

It prints a link. Open it on that computer, or on a phone over USB after `adb reverse tcp:8791 tcp:8791`.

**The page is the client in the [Agent Client Protocol](https://agentclientprotocol.com).** What you say is the agent's prompt. The page
also lends the agent its hands, over the same line ([MCP-over-ACP](https://agentclientprotocol.com/rfds/mcp-over-acp), still a proposal):
`look`, `bring`, `change`, `direct` and `see`, which gives it a picture of what you see. So an agent that has never been here needs
nothing installed. It does have to take tools that way. Claude's adapter does; no other agent has been tried.

**A thing is data, never code** (`set/js/thing.js`): a shape made of boxes, tubes, balls and rings, and then what it is. Its names teach
the ear, so "more lanterns" and "light them" work afterwards with no agent there. It knows where it belongs, how it can be, what it can
do and what that needs: a waterwheel wants water, a lantern lights itself at night. "What's that?" reads it back to you.

**What's true is kept in [DMML](https://github.com/jedelman/dmml)** (`set/js/facts.js`), on the same copy of the engine that Greenstone
uses. The weather is a few machines, every standing thing is one more, and every change is a firing. So one thing can wait on another,
and taking something back puts the facts back too.

What the ear is sure of, it does itself. A piece with a word it doesn't know goes to the crew. "Crew, …" sends them the whole sentence.
What the crew brings is kept in the link with everything else, and the bottom button takes it back.

**What an agent can touch.** The set's own tools only touch the set, so they don't ask. Claude gets no others: no files, no shell, none
of your settings or connectors. Another agent keeps whatever tools it came with, and works in an empty folder; if it asks permission,
the question comes up in front of you. Holding the pad is yes and the bottom button is no. Speech never answers. `crew.mjs` listens on
its own computer only, wants the key in the link, and refuses pages it didn't serve. Each page gets its own agent, and closing the page
stops it.

`?set=mill` opens a set kept in `set/sets/`.

## How it works

Plain modules, WebGL2, no dependencies, no build step.

- `js/view.js`: one shader pass that undoes the lens for each pixel and draws both eyes. The lens numbers (`LENS`) come from
  other owners of the headset, not from Google, and are unconfirmed; the Lines house has a dial for them.
- `js/rig.js`: what both rooms share: hands, glass, getting in and out, and the measurements.
- `js/remote.js`: the Daydream remote over Web Bluetooth. The packet layout was worked out by mrdoob and written up at
  hardfault.life; `daydream-node` (MIT) agrees with it on the bits used here.
- `js/talk.js`: the browser's speech recognizer. `js/land.js`: the shapes and signs. `js/main.js`: the rest.
- `set/js/land.js` is the ground, `kit.js` the shapes, `world.js` what stands where, and `stage.js` draws it: once per eye into a
  picture, then bent for the lens. `set/js/crew.js` is the ACP client, `hands.js` the agent's tools. The creek's reflection is the place drawn upside down. If the phone falls under 50 frames a
  second the picture gets coarser, and the words stay sharp.

It needs Chrome on Android for the remote. On any other screen, "Look at it on this screen" works with a mouse or finger.

## Checks

    node headset/test/check.mjs                  # packets and land
    node headset/test/set.mjs                    # what a direction means and does
    node headset/test/look.mjs [folder] [link]   # the houses, with a pretend remote and voice; needs Playwright
    node headset/test/onset.mjs [folder] [link]  # the set, likewise
    node headset/test/things.mjs                 # what a brought thing means, and who hears what
    node headset/test/crew.mjs [folder]          # the whole way in, with a pretend agent; needs Playwright

None of them is a phone in a headset. The pages are served but nothing on the site links to them, and they're kept out of the sitemap.
