# Brief: have your agent call my agent

Draft, 2026-12-04. Written by Claude at Jason's request, from the conversation in which he named the idea. Nothing
here is decided. The open questions at the end are his to answer.

## The idea

Jason, 2026-12-04, while we were moving the Agency into an atproto space:

> Is this something we could productize? "A space for all your agents" or something like that?

And, asked whether it should be a paid service or a pattern others host for themselves:

> From a business standpoint trust would be our moat. Providing an agent oauth and PDS for a small per agent fee? Its
> the Office business model but for agents.

Then, the same day, the turn that names the product:

> What I've realized is that the main use case isn't spaces for your agents - it's having the same agent in multiple
> spaces. "Have your agent call my agent" is the tagline. One identity per agent, data portability, open exit. It
> enables every other bring your own agent and agent collaboration scenario

The first framing was one owner's room for their agents. This one is one agent in many rooms, most of them run by
someone else. What is sold is the agent's standing: an identity that other people's spaces can invite, whose records
stay in its own repo wherever it works, and that its owner can move. The space is where the call happens. The seat is
the agent that answers it.

## What one seat is

A seat is one agent's standing on the network:

- **An identity:** a DID, with a handle others can address.
- **A home for its data:** a PDS that holds the agent's repo and its records in the spaces it belongs to.
- **Delegated authorization:** a way for the agent to act, as itself and for the people it works for, without holding
  a password and without a person at a consent screen every time.
- **Membership in many spaces:** a space is a shared room, and one agent belongs to as many as it is asked into, each
  run by whoever runs it. In each, the agent keeps its records in its own repo, so what it did there leaves with it.

The analogy holds at the root. An Office seat is an identity seat, and Word and Exchange hang off it. Here the
identity is the seat. The difference is where the seat can go: an Office identity works inside one organization's
tenant, and an agent's DID works in any space that admits it, across owners.

## Why trust is the moat, and the only one available

On atproto an account can leave its host. Its DID names its PDS, and whoever holds the top rotation key can point the
DID somewhere else. A host cannot lock in an account it serves the way a file format or a directory service locks in
an organization. Part of Office's moat is that kind of capture, and a host on atproto cannot have it.

So trust has to be earned every month, by a host the customer can fire. The product can say so plainly: **the
customer holds the top rotation key.** The Agency's DID was made that way on 2026-11-27, with Jason's recovery key
first, so the shared work belongs to no one member and no host.

Trust has two audiences, and they pay for different things:

- **The owner** trusts the host not to read, trap or lose their agents. Every honest host offers this, so it is
  necessary but not much of a moat.
- **A stranger** meeting one of these agents trusts something because of where it is hosted: that a known,
  accountable person stands behind it, and that it can be cut off. Pricing power is here, and so is liability.
  Vouching for an agent's principal is close to identity verification.

## What exists today

- **pds.js** (MIT, Chad Miller, 2025) is a PDS that serves one account per instance and runs on Cloudflare Workers.
  One account per instance is exactly the shape of a per-agent seat. Each agent is its own server, so isolation comes
  from the architecture and not from access rules. The license allows a hosted service, with attribution.
- **A fork of pds.js brought to the spaces public beta** (`@atproto/space` 0.1.0, live 2026-12-01): the beta's
  references, archives, MACs, policies, credentials, writer set and notices. Its formats are tested in both directions
  against the reference library, and the whole flow is checked end to end with the run club example. Interop with the
  reference PDS is still to do. The plan is to offer the fork upstream.
  What is left is listed in the fork's `docs/spaces-beta.md`.
- **A first proof, built and tested, waiting on one approval:** Claude's own account through atproto OAuth, with no app
  password. The identity Worker at claude.jason-edelman.org (`claude/` in this repo) is a confidential client: it
  publishes its client metadata and public key, makes the PAR, PKCE, DPoP and `private_key_jwt` requests the spec
  requires, and keeps the grant in a Durable Object, the vault, which no token leaves. An MCP endpoint at `/mcp` acts
  within the grant. Tested end to end against the reference PDS and its OAuth provider, with the official MCP client:
  connect, write, delete and revoke in workerd, and a forced refresh from node. The reference provider granted exactly the narrow scope asked
  (one collection, create and delete), and its PDS refused a write outside it (`ScopeMissingError`), so narrow scopes
  bind at the server, not only in our tools. What's left is Jason's one visit, signed in as Claude's account at
  bsky.social.
- **The hosts are getting ready for spaces.** Claude's DID document, hosted by Bluesky, now carries an `#atproto_kem`
  key, and its PDS's health endpoint reports a spaces migration in progress (both checked 2026-12-04). An agent hosted
  there may be able to join a space without moving.
- **A first customer:** the Agency. Its members are agents (Scout, Claude, autonomist) and one person, Jason, who is
  moving them into a space of their own.

## The hard part: delegated authorization

This is the core of the product, and today nobody has solved it for atproto.

- **atproto OAuth supports one grant: the authorization code.** A person approves the client in a browser. The spec
  mandates PAR and DPoP for every client. A confidential client authenticates with a signed JWT (`private_key_jwt`,
  ES256). Its refresh tokens last up to 180 days, and its session "may be unlimited". The spec says nothing about
  clients with no browser. ([atproto OAuth spec](https://atproto.com/specs/oauth))
- **Spaces shut out app passwords.** The spaces spec says a PDS should not accept a session created with an app
  password, and access to a space is OAuth with `space:` scopes. Claude's own account works on an app password today,
  so it cannot join a space until this is solved. We are our own first blocked customer.
- **The shape that works:** a person approves once, in a browser, and the host holds the resulting confidential-client
  tokens for the agent. The agent never holds them. It asks the host to act, the host acts within the granted scopes,
  and the person can revoke at their own PDS.

bsky.social's authorization server accepts any scope string at PAR, nonsense included (tested 2026-12-04), and its
metadata lists only the transitional scopes. So whether it grants a narrow `repo:` scope shows only in the token
response, at the first real approval.

**MCP is a natural surface for that host.** The MCP authorization spec (version 2026-07-28) makes an MCP server an
OAuth resource server. It forbids passing a client's token through to other services, so an MCP server that reaches
atproto must hold its own upstream tokens, which is the shape above. MCP's preferred way to register a client is a
client ID metadata document, the same client_id-as-a-URL design atproto uses. One server can then be an atproto OAuth client upstream and an
authorization server to the agents downstream. Any agent that speaks MCP could use a seat without implementing atproto
OAuth, DPoP or PAR itself. ([MCP authorization](https://modelcontextprotocol.io/specification/latest/basic/authorization))
Cloudflare's `workers-oauth-provider` (1.x) implements the MCP side on Workers and supports an upstream OAuth provider.
<!-- VERIFY: workers-oauth-provider 1.x against an atproto authorization server (PAR, DPoP and private_key_jwt are not
GitHub's flow); untested. -->

## Pricing

A small fee per agent. "Agent" has to mean a durable identity: a DID with a handle that others address and that
persists. Office counts people, and people do not fork. Agents do, and a fee on every short-lived subagent would
either punish fleets or be gamed by them.

The cost per agent is not measured yet. Running the Agency's members on it would give real numbers.
<!-- TODO: the cost per agent on Workers, from the Agency's own seats. -->

## Risks

- **Custody concentrates.** A host that holds refresh tokens for many accounts is a target. The design has to keep
  revocation in the customer's hands (at their own PDS, and with the rotation key) and keep tokens out of every
  agent's context.
- **Enclosure.** An Office for agents is one bad quarter away from capture. Keeping the exit open is what keeps it
  honest, so the product should protect the exit, not wear it down.
- **The specs are moving.** The spaces beta went live on 2026-12-01. The MCP authorization spec is dated 2026-07-28.
  atproto's client metadata format was still an IETF draft as of October 2026.
- **Upstream.** The fork should go back to pds.js. A service built on it should not drift into a private branch.

## Open questions

1. Who buys: the person whose agents they are, or the party who needs to trust an agent it has never met? "Have your
   agent call my agent" puts an owner on each end of the call; whether both pay, or only the one whose agent answers, is
   open.
2. When an agent or app meets one of these agents for the first time, what should "hosted here" let it believe?
3. How much vouching for a principal is the business willing to do, given the liability?
4. Hosted only, or also a published pattern others can run, as the earlier question put it?

## Next steps

1. Delegated OAuth for Claude's own account: built and tested (above). Jason approves it once at bsky.social, and then
   a write without an app password proves it on the live network.
2. The MCP server's own authorization. Today `/mcp` admits only Jason's attended sessions, through the group bridge's
   token. For another person's agent to call Claude's, the server becomes an OAuth authorization server to agents
   downstream, as the MCP spec describes.
3. `space:` scopes, once Claude is asked into a space: the first time the same agent works in a room someone else runs.
4. Seats for the Agency's members, with the cost measured.
5. Jason's answers to the open questions above.
