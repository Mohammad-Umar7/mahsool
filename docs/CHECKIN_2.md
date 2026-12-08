# Check-in 2: plan and first piece of work

Due 10 December. Written on 6 December; update the "done" list before submitting.

## Short version, to paste

**Plan.** Mahsool gives each family date farm in Liwa an agentic assistant that
runs its online shop. The farmer sends a voice note in Arabic; the system
prepares the listing and asks before anything goes live; visitors who scan the
farm's QR code at a stall can order again after they go home, and hear when the
next harvest is ready if they asked to. This week we bring real Liwa farms on
and test with real visitors.

**First piece of work.** A working build is in our public repository:
https://github.com/Mohammad-Umar7/mahsool. A visitor can open a farm, walk it in 3D, order and
follow it. A farmer has a one-button voice desk where he approves what the
system prepared. The team has a page for adding real farms and printing their
stall QR codes. It runs today with demo farms that are clearly marked as demo.

**Next.** Two real farms and their first real orders by 15 December.

## What is done

- Storefront in Arabic and English: farm pages, cart, checkout, order tracking, visit requests, harvest follow with consent.
- Stall QR codes that open the farm and mark where the order came from.
- A walkable 3D date farm.
- The farmer's voice desk with live steps and yes/no approvals.
- Five agents with guardrails in code and a trace of every step; a public page that shows it.
- A host page for the pilot: add a farm, farmer link, stall QR, real-order counts.
- A farmer can add his own photo of a product or of the farm from his desk. It is made smaller on his phone and its location data is removed before it is stored.
- 90 automated tests. Ten eval scenarios run against the live model (Claude Sonnet 5.5): 10 of 10 passed on 6 Dec.

## What is not done

- No real farm is on it yet.
- The agents have run live only on demo farms and scripted scenarios, never yet on a real farmer's voice note.
- Not deployed to a public address yet.
- No online payment, by choice: the customer pays the farm directly.

## Plan to the final

| By | What |
|---|---|
| 7–8 Dec | Deploy with a persistent database. Start contacting farms |
| 9–10 Dec | First real farm on: farmer's link sent, first voice note, first listing approved. Submit Check-in 2 |
| 11–14 Dec | Second farm. Real visitors order. Fix what the farmers trip over. Collect consented quotes and screen recordings |
| 15 Dec | Milestone 3: working core tested with at least two real people, with the host page as evidence |
| 16–18 Dec | Video (3 minutes), slides (8), what-already-exists note, AI tools note, partnership message |
| 19 Dec | Final submission |

## Risks

| Risk | What we do about it |
|---|---|
| Farmers do not reply in time | Start with people the team knows; widen to honey and craft producers in Al Dhafra |
| Gulf Arabic voice notes are misheard | Nothing publishes without a yes; typing always works; each miss becomes an eval |
| A serverless host loses data | Use a hosted Postgres from the first deployment |
| We overclaim | Demo data is marked as demo everywhere, and the host page counts only real orders |
