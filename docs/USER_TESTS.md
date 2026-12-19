# User tests

Milestone 3 (15 December 2026) asked for a working core that at least two real
people outside the team had used. The dashboard marks it **Passed**. This file
is the record: who tried it, what they said, and what the live database shows.
Roles only, no names.

## What they used

The live link, https://mahsool.vercel.app, on the demo farm Mazra'at Al Waha:

- the visitor's page, `/en/farm/mazraat-al-waha`
- the farmer's desk in Arabic, `/ar/voice/demo-voice-mazraat-al-waha`

The farms on the live link are demo farms and are labelled as demo.

## Who tried it

**1. Electrical engineer, 25, UAE national.** He asked for:

- seasonal crops
- easier communication between the farm and the visitor, with live translation
- a price dashboard that shows the types of crops and an estimated price, so
  visitors are not overcharged

**2. Software engineer, 24, from Jordan.** He said the simulation is good and
that he would love to see the farm this way before going there in person. He
also said a visit should be cheap.

## What we learned

- The 3D farm has a practical use: it can help a visitor decide whether to make the trip.
- Visitors want to know that a price is fair. The page shows the farmer's price with nothing to compare it to.
- Pages in two languages are not enough. A visitor and a farmer also need to understand each other directly.
- The cost of a visit matters, and the visit form does not mention one.

None of these four is built yet.

## What the live database shows

Read from the three demo farms' desks on 19 December 2026. Our plan said we
would count real use only and report it even if there was little.

| | Count |
|---|---|
| Real farms on the live link | 0 |
| Orders from a real farm's customers | 0 |
| Orders saved between 14 and 19 December, other than our own check | 0 |
| Visit requests in that time | 1, at Sa'af Liwa on 15 December, still waiting for a yes. We cannot say who sent it |
| Notes sent to the farmer's desk in that time, other than our own check | 0 |

So both people looked around the live link and told us what they thought. No
order of theirs was saved, and nobody outside the team has sent a note to the
farmer's desk.

Our own check on 14 December is on Bayt Al Dabbas: one order (`MH-6TKYU`,
confirmed) and one typed Arabic note that became the Sukkari listing after a yes.

The [demo video](demo/README.md) was recorded on the live site later on 19
December, after these counts were read. It added two more things of ours, on
Mazra'at Al Waha: a typed note that became a Sukkari listing after a yes, and
the order `MH-ZVFBN` (confirmed).

## What has not been tested

- A farmer. Nobody who owns or works on a date farm has used the desk.
- Speaking to the desk on a phone. The checks so far were typed.
- An order from start to finish by someone outside the team.
- A stall QR code at a real stall.
