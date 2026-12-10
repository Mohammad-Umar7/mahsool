# Check-in 2: plan and first piece of work

Due 10 December 2026, 23:59 UAE time. Brought up to date on 10 December.

- Repository: https://github.com/Mohammad-Umar7/mahsool
- First piece of work: https://mahsool.vercel.app

## The plan, as written for the form

Mahsool gives each family date farm in Liwa, Al Dhafra an AI agent that runs its online shop, so the farm keeps selling to visitors after the festival ends.

**What we are building**

- The farmer sends a voice note in Gulf Arabic. Five agents share the work: routing what he said, listings and stock, orders and visits, harvest messages, and helping a visitor choose. Nothing goes on sale and no message goes out without the farmer's yes. Those rules are plain code, not prompts.
- A visitor scans the farm's QR code at the stall, opens the farm page (shop, a 3D walk of a date farm, visit requests), orders again from home, and can ask to hear when the next harvest is packed.
- A host page lets our team add a real farm, hand the farmer his private link and print his stall QR.

**Done so far (public repo, live link)**

Shop in Arabic and English with cart, checkout and order tracking. The farmer's voice desk with yes/no approvals. The five agents on the Claude API, with a trace of every step. Stall QR codes. The 3D farm. Farmers' own photos. Host page. 90 automated tests, and 10 of 10 scripted scenarios passed against the live model on 6 Dec.

**Not done yet**

No real farm is on it. It runs with demo farms, marked as demo everywhere. The live link is for looking around: it has no shared database yet, so an order placed there is not kept, and its agents are off until we add the API key. Both work on our own machines.

**Steps**

1. 11 Dec: shared database and agents on the live link.
2. 11 to 13 Dec: bring two real Liwa farms on. Each farmer sends a first voice note and approves his first listing.
3. 13 to 14 Dec: real visitors order from them. We fix what trips people up.
4. 15 Dec: Milestone 3. Working core tested with at least two real people; the host page counts only real orders.
5. 16 to 18 Dec: video, slides, existing-solutions note, AI tools note.
6. 19 Dec: final submission.

AI tools: Claude API in the product; Claude Code and ChatGPT images in the build ([AI_TOOLS.md](AI_TOOLS.md)).

## What is done

- Storefront in Arabic and English: farm pages, cart, checkout, order tracking, visit requests, harvest follow with consent.
- Stall QR codes that open the farm and mark where the order came from.
- A walkable 3D date farm.
- The farmer's voice desk with live steps and yes/no approvals.
- Five agents with guardrails in code and a trace of every step; a public page that shows it.
- A host page for the pilot: add a farm, farmer link, stall QR, real-order counts.
- A farmer can add his own photo of a product or of the farm from his desk. It is made smaller on his phone and its location data is removed before it is stored.
- 90 automated tests. Ten eval scenarios run against the live model (Claude Sonnet 5.5): 10 of 10 passed on 6 Dec.
- On a public address since 10 Dec: https://mahsool.vercel.app. Its pages open and show the demo farms.

## What is not done

- No real farm is on it yet.
- The agents have run live only on demo farms and scripted scenarios, never yet on a real farmer's voice note.
- The live link has no shared database, so an order placed there is not kept, and its agents are off until the API key is added there. Checked on 10 Dec; see [ARCHITECTURE.md](ARCHITECTURE.md#deploying).
- No online payment, by choice: the customer pays the farm directly.

## What slipped

The plan written on 6 December had the site deployed with a database by 8 December and the first real farm on by 10 December. Neither happened. The work on 8 December went to the look of the site on large and small screens and to farmers' photos, and nothing was built on 7 or 9 December. The dates below are the new ones.

## Plan to the final

| By | What |
|---|---|
| 11 Dec | Shared database and agents on the live link. Start contacting farms |
| 11–13 Dec | Two real farms on: farmer's link sent, first voice note, first listing approved |
| 13–14 Dec | Real visitors order. Fix what trips people up. Collect consented quotes and screen recordings |
| 15 Dec | Milestone 3: working core tested with at least two real people, with the host page as evidence |
| 16–18 Dec | Video (3 minutes), slides (8), what-already-exists note, AI tools note, partnership message |
| 19 Dec | Final submission |

## Risks

| Risk | What we do about it |
|---|---|
| Farmers do not reply in time | Start with people the team knows; widen to honey and craft producers in Al Dhafra |
| Gulf Arabic voice notes are misheard | Nothing publishes without a yes; typing always works; each miss becomes an eval |
| A serverless host loses data | It does: the first deployment showed it. A hosted Postgres goes in before any real farm |
| We overclaim | Demo data is marked as demo everywhere, and the host page counts only real orders |
