# Check-in 2: plan and first piece of work

Due 10 December 2026, 23:59 UAE time. Submitted on 10 December at 20:17.

- Repository: https://github.com/Mohammad-Umar7/mahsool
- First piece of work: https://mahsool.vercel.app

## The plan, as submitted

Saved on the Tatweer dashboard for Track 2 (Community) on 10 December 2026 at 20:17 UAE time, 1,992 of 2,000 characters.

> Mahsool is a free online shop that a family date farm in Liwa runs by voice. These farms sell at festival stalls and at the farm gate. A visitor buys once and drives home, and the sale ends there. With Mahsool the farmer sends a voice note in Gulf Arabic, and a visitor who scanned its QR code at the stall can order again from home.
>
> Five AI agents share the shop work: routing, listings and stock, orders and visits, harvest messages, and a visitor's questions. For our example voice note, "I packed thirty cartons of Sukkari, a kilo each, 42 dirhams", the result is a draft listing in Arabic and English. Nothing goes on sale and no message goes out until the farmer says yes. That rule is in code, not in a prompt.
>
> Built so far (working prototype, link below):
> - The shop in Arabic and English, with checkout and order tracking
> - The farmer's voice desk, with a yes or no on everything the agents prepare
> - Stall QR codes, and a 3D date farm a visitor can walk through
> - Farmers' own photos, with the location data removed
> - A page for our team to add a real farm and print its QR code
> - 90 automated tests, and 10 of 10 scripted scenarios passed with the live model
>
> The farms on it are demo farms. On the live link the agents are off and orders are not saved yet.
>
> Next steps:
> 1. Put a database and the agents on the live link.
> 2. Agree with two farm owners in Liwa. Print each farm's QR code for its stall.
> 3. By 15 December, test with a farmer and a visitor. The farmer sends a voice note, then approves, changes or refuses the listing. The visitor scans the code and orders.
> 4. Count real orders only and report them, even if there are few.
> 5. Have native speakers check the Arabic the agents write.
> 6. Fix what they find unclear, then submit the app, evidence and demo video by 19 December.
>
> If no farm joins in time, we will submit the user tests and a clearly labelled demo.
>
> Success means a farmer lists a product by voice without help, and a visitor orders it after going home.

AI tools are not named in the plan for lack of room. They are listed in [AI_TOOLS.md](AI_TOOLS.md): the Claude API in the product, Claude Code and ChatGPT image generation in the build.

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
| 11–14 Dec | Two real farms on: farmer's link sent, stall QR printed, first voice note, first listing approved. Native speakers check the agents' Arabic |
| By 15 Dec | A farmer and a visitor test it. Real orders counted and reported, even if few. Collect consented quotes and screen recordings |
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
