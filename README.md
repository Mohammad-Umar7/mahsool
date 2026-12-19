# Mahsool · محصول

**An AI agent that runs the shop for a family date farm in Liwa, Al Dhafra.**
The farmer sends a voice note. The agent does the rest, and asks before anything goes live.

Tatweer Hackathon, Edition 2 · Track 2 (Community) · Team Last Commit

**Live:** https://mahsool.vercel.app (demo farms only: the shop, the orders and the agents work, the farms are not real yet)

**Demo video (2:47):** https://youtu.be/_bunTcTWbCY, recorded on the live site on 19 December 2026. What it shows and how it was made: [docs/demo](docs/demo/README.md)

**Pitch deck (8 slides):** [docs/PITCH_DECK.pdf](docs/PITCH_DECK.pdf)

## The problem

Family date farms in Liwa sell face to face, at festival stalls and at the farm
gate. A visitor buys once and drives home. After that the farm cannot reach
them and they cannot buy again, so the sale ends when the festival ends.

Online shops exist, but they ask the farmer to become a shopkeeper: photos,
forms, prices, stock counts, order screens. Most family farms will not do that,
and should not have to.

## The idea

The farmer never opens an app. He talks, in Gulf Arabic, the way he already
does. A small team of agents turns that into a shop, keeps it true, tells him
about each order, and brings past visitors back when the next harvest is
packed. Anything that matters waits for his yes.

```mermaid
flowchart LR
  F["Farmer<br/>voice note"] --> M["Majlis<br/>orchestrator"]
  V["Visitor<br/>scans stall QR"] --> S["Farm page<br/>3D walk, shop, visit"]
  S -->|order, visit, follow| E[("Events")]
  E --> M
  M --> T["Tajir<br/>listings"]
  M --> O["Mandoob<br/>orders and visits"]
  M --> H["Mawsim<br/>harvest news"]
  S <--> C["Mudheef<br/>concierge, read-only"]
  T & O & H --> G{"Guardrails<br/>plain code"}
  G -->|needs a yes| A["Approval<br/>the farmer taps or says yes"]
  G -->|allowed| D[("Database")]
  A --> D
  D --> S
```

## What works today

| | Where |
|---|---|
| A farm page with the family's story, today's shelf and prices in dirhams, in Arabic and English | `/en/farm/bayt-al-dabbas` |
| A 3D date farm you can walk through: grove, majlis, water tank and channels, drying mats, stall. Pick a bunch, sit in the majlis, change the time of day | "Walk the farm" on a farm page |
| A stall QR code that opens the farm and remembers that the order came from the stall | `/api/qr/<code>` → `/ar/s/<code>` |
| Cart, checkout (cash on delivery or bank transfer, no card data), an order page the customer can follow | `/en/cart`, `/en/order/<code>` |
| Visit requests, one group per slot | on the farm page |
| "Tell me when the next harvest is ready", with consent text stored and a one-tap unsubscribe | on the farm page |
| The farmer's desk: one big microphone, the agents' steps shown live, yes/no cards, orders, messages to send | `/ar/voice/<private token>` |
| The farmer's own photos: one tap on a listing, or on the farm, takes a photo with the phone or picks one. It is made smaller on the phone, its location data is removed, and the shop marks it "Farm photo" | "Shelf" on the farmer's desk |
| Five agents with their own tools, a trace of every step, and guardrails in code | `src/lib/agents` |
| A concierge on each farm page that answers visitors and suggests a basket or a visit | "Ask the host" |
| A public agent room that shows what the agents did | `/en/ops` |
| A host page for the team running the pilot: add a real farm, copy the farmer's link, print the stall QR, see real orders | `/en/host` |

## What is not there yet

We would rather say this here than have you find it.

- **No real farm is on it yet.** The three farms are demo farms. They are flagged
  as demo in the database and on screen, their customers are never messaged,
  and their orders are not counted as real anywhere. No Liwa farm had joined by
  the final submission on 19 December 2026. How we would bring one on is in
  [docs/PILOT_PLAYBOOK.md](docs/PILOT_PLAYBOOK.md).
- **Two people outside the team have tried it, and no farmer.** Both used the
  live link and told us what they thought; neither placed an order. What they
  said and what the database shows is in [docs/USER_TESTS.md](docs/USER_TESTS.md).
- **The live link has only demo farms.** https://mahsool.vercel.app has had a
  hosted Postgres database and live agents since 14 December 2026. That day an
  order placed on it was kept, showed on its tracking page and on the farmer's
  desk, and got the order agent's message; a typed Arabic note became a draft
  listing that went on sale after a yes. From 10 to 14 December the same link
  kept nothing, because it had no database. Anyone who has the link can talk to
  the demo farms' agents.
- **No online payment.** Orders are cash on delivery or bank transfer, settled
  between the customer and the farm. No payment is simulated.
- **The agents need a Claude API key.** Without one the shop still works and
  every agent surface says "offline". Nothing pretends to think.
- **Messages are not sent by a bot.** An approved harvest message becomes a
  ready-written WhatsApp link that the farmer sends from his own phone, or an
  email if a mail provider is configured. A message is marked sent only when
  that really happened.
- **Speech to text is the browser's**, not ours. The desk says so. It works in
  browsers that have it, such as Chrome and Safari; typing always works.
- **The 3D farm is a stylised scene**, not a survey of a real farm. The page says so.
- **Most pictures are illustrations made with AI**, one per date variety or kind
  of product, not photos of a farm's own goods. Each page that shows them says
  so. A farmer can put his own photo in place of any of them from his desk, and
  those are marked "Farm photo". The demo farms have none: their desk link is
  public, so a photo picked there is shown on that device only and is not stored.
- **Nobody looks at a farmer's photo before it shows.** The code checks that the
  file is a picture and removes what a phone hides in it (the GPS position
  first of all); it does not judge what the picture is of. The desk link goes
  only to farmers the team has met, and a farm keeps one photo per product.
- **The evals have been run once.** On 6 December 2026 all ten scenarios in
  [`evals/run.ts`](evals/run.ts) passed on `claude-sonnet-5-5`
  ([`evals/results.json`](evals/results.json)). Ten scripted scenarios are a
  start, not proof that a real farmer's voice note is understood.

## The agents

| Agent | Works for | Job | Can change |
|---|---|---|---|
| **Majlis** | farmer | Hears every voice note and event, hands each job to the right agent, answers the farmer out loud | Only by handing over or recording the farmer's yes |
| **Tajir** | farmer | Listings: names in two languages, price, stock | Drafts freely; publishing and big price moves wait for a yes |
| **Mandoob** | farmer | Orders and visit requests | Asks the farmer to accept; moves an order only on his word |
| **Mawsim** | farmer | Harvest news and the message that brings visitors back | Drafts for consenting followers only; the farmer approves every send |
| **Mudheef** | visitor | Answers visitors, suggests a basket or a visit | Nothing. Every tool it holds is read-only |

Rules the agents cannot talk their way around (all in
[`src/lib/agents/guardrails.ts`](src/lib/agents/guardrails.ts) and enforced on
every tool call):

1. Nothing goes on sale without the farmer's yes.
2. A live price can move up to 25% on his word; more is asked again.
3. Harvest messages go only to followers who ticked the box, at most once every 7 days.
4. The farmer approves every message to many people.
5. A visitor's agent can read the shop, never change it.
6. The model never sees a phone number, an email or an address.
7. Demo customers are never messaged.
8. "Sent" means a provider accepted it, or the farmer sent it himself.

More in [docs/AGENTS.md](docs/AGENTS.md).

## Run it

Needs Node 20.12 or newer.

```bash
npm install
cp .env.example .env.local   # optional: add ANTHROPIC_API_KEY to bring the agents online
npm run dev
```

Open http://localhost:3000. With no `DATABASE_URL` the app keeps a local
Postgres (PGlite) in `./.data` and seeds the demo farms on first start.

| Command | What it does |
|---|---|
| `npm run dev` | The app, on port 3000 |
| `npm test` | 94 tests: the shop, the guardrails, the agent loop, the agents working together, the farmer's desk, the picture library, farmers' photos |
| `npm run typecheck` / `npm run lint` | TypeScript strict, ESLint |
| `npm run evals` | Ten scenarios against the real model, checked in the database. Needs a key and spends tokens |
| `npm run db:seed` | Put the demo farms back as they were. Real farms are untouched |

**If the agents say they could not reach the model** and the server log shows a
certificate error, an antivirus or office proxy on the computer is re-signing
HTTPS. Start with `npm run dev:system-ca` (and `npm run evals:system-ca`), which
lets Node trust the same certificate store the browsers use. Needs Node 22.15
or newer. A deployed server does not need it.

Things to try:

- **As a visitor:** open a farm, walk it, add dates to the cart, place an order, ask the host a question.
- **As the farmer of a demo farm:** open `/ar/voice/demo-voice-bayt-al-dabbas`
  (this demo link is public on purpose, so it shows no customer's phone or
  address) and say or type
  `عندي أربعين كرتون خلاص، الكرتون بستين درهم`. Under **Shelf**, add a photo to
  a listing: on this open demo desk it is previewed on your device only.
- **As the pilot team:** set `HOST_PASSCODE`, open `/en/host`, add a farm, and
  send the farmer his private link.

## How it is built

Next.js 15 (App Router) · React 19 · TypeScript strict · Tailwind 4 · Motion ·
three.js (no wrapper) · Drizzle ORM on Postgres (PGlite locally) · Zod ·
Claude API through `@anthropic-ai/sdk` · Vitest.

The agent loop is ours: a small runtime in
[`src/lib/agents/runtime.ts`](src/lib/agents/runtime.ts) that calls the Claude
Messages API, validates every tool input, runs the guardrails, and writes each
step down. The model sits behind a one-method interface, which is what lets
the same orchestration run under test with no network.

More in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Documents

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how the pieces fit
- [docs/AGENTS.md](docs/AGENTS.md): the agents, their tools, the guardrails, the evals
- [docs/EXISTING_SOLUTIONS.md](docs/EXISTING_SOLUTIONS.md): what already exists, and what is new here
- [docs/AI_TOOLS.md](docs/AI_TOOLS.md): which AI tools were used, and for what
- [docs/USER_TESTS.md](docs/USER_TESTS.md): who tried it for Milestone 3, what they said, what the database shows
- [docs/demo](docs/demo/README.md): the demo video, its subtitles, and what to know when you watch it
- [docs/PITCH_DECK.pdf](docs/PITCH_DECK.pdf): the pitch deck, 8 slides
- [docs/PILOT_PLAYBOOK.md](docs/PILOT_PLAYBOOK.md): bringing a real farm on and testing with real people
- [docs/CHECKIN_2.md](docs/CHECKIN_2.md): plan and first piece of work

## AI use

Stated plainly, as the hackathon rules ask:

- **In the product:** the agents run on Anthropic's Claude through the Claude API.
- **In the build:** most of the code in this repository was written with
  Claude Code, Anthropic's coding agent, working under the team's direction.
  The commits are made under a team member's git identity. The product and
  farm illustrations were made with ChatGPT's image generation. A photo a
  farmer adds is his own, and no AI changes it. The demo video was recorded
  and cut by Claude Code with the scripts in `scripts/demo-video`, and its
  narration is an AI voice.
- **Not AI:** the demo farms' text and numbers were written for the demo and are
  flagged as demo. No screenshot, review, order or farmer on this site is
  presented as real unless it is.

Details in [docs/AI_TOOLS.md](docs/AI_TOOLS.md).

## Licence

MIT. See [LICENSE](LICENSE).
