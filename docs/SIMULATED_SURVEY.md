# Simulated survey: 50 personas, not real people

> **Simulated.** Nobody real answered this survey. Fifty anonymous personas, written by an AI model, answered from a written copy of what Mahsool shows on 18 December 2026, including the price guide and the visit-cost line from pull request 1. It is a rehearsal to find likely problems before testing with real farms. It is not evidence that anyone uses Mahsool, and it is not counted as user testing. The two real people who tried the shop are in [USER_TESTS.md](USER_TESTS.md).

## How it was run

1. **What they saw.** [simulated-survey/walkthrough.md](simulated-survey/walkthrough.md) is the text of the screens: the home page, a farm page with its 3D grove, the price guide, checkout, the visit form, the harvest sign-up, the host chat and the farmer's desk. The personas could judge only what it says.
2. **Who they were.** [simulated-survey/make_personas.py](simulated-survey/make_personas.py) builds the 50 people from a fixed seed: role, age, first language, what they can read, phone skill and one line about their situation. No names, only ids M01 to M50. The mix is our guess at who is around a Liwa stall, not a sample of anyone.
3. **What they were asked.** [simulated-survey/questions.md](simulated-survey/questions.md): a task that fits the role, five statements scored 1 to 5, whether they would use it this season, their main worry, one change and one sentence in their own words.
4. **Who answered.** Two AI agents, 25 personas each, told to stay inside each persona, to judge each one on its own and not to aim for any score. The answers are in [simulated-survey/answers.json](simulated-survey/answers.json) and the tables below come from [simulated-survey/tally.py](simulated-survey/tally.py).

## Results

| Who | People |
|---|---:|
| Emirati visitor from Abu Dhabi or Dubai who buys dates for the family | 12 |
| Expat resident in the UAE | 10 |
| Family date-farm owner in Liwa who sells at the festival | 8 |
| Home producer of dibs, sweets or palm crafts, from a farm family | 5 |
| Tourist at the Liwa Date Festival | 4 |
| Office or corporate buyer ordering date gift boxes | 4 |
| Young family member who would run the farm's phone | 4 |
| Festival stall worker selling for a farm | 3 |

### Did they finish the task?

| Who | Done | Partly | Failed |
|---|---:|---:|---:|
| Emirati visitor from Abu Dhabi or Dubai who buys dates for the family | 11 | 1 | 0 |
| Expat resident in the UAE | 9 | 1 | 0 |
| Family date-farm owner in Liwa who sells at the festival | 4 | 3 | 1 |
| Home producer of dibs, sweets or palm crafts, from a farm family | 3 | 2 | 0 |
| Tourist at the Liwa Date Festival | 0 | 2 | 2 |
| Office or corporate buyer ordering date gift boxes | 0 | 3 | 1 |
| Young family member who would run the farm's phone | 4 | 0 | 0 |
| Festival stall worker selling for a farm | 2 | 1 | 0 |
| **All 50** | 33 | 13 | 4 |

### Scores (1 = strongly disagree, 5 = strongly agree, mean)

| Who | Easy to find what I needed and finish | I trust the prices are fair | The language worked for me | Would buy again this way / would bring sales | Trust the order and my details / the farmer's yes rule |
|---|---:|---:|---:|---:|---:|
| Emirati visitor from Abu Dhabi or Dubai who buys dates for the family | 4.0 | 3.6 | 4.5 | 3.8 | 2.9 |
| Expat resident in the UAE | 4.0 | 3.3 | 4.5 | 3.2 | 3.0 |
| Family date-farm owner in Liwa who sells at the festival | 3.1 | 3.0 | 4.5 | 3.2 | 3.0 |
| Home producer of dibs, sweets or palm crafts, from a farm family | 3.6 | 3.0 | 4.6 | 3.2 | 3.6 |
| Tourist at the Liwa Date Festival | 1.8 | 2.8 | 2.8 | 1.5 | 2.0 |
| Office or corporate buyer ordering date gift boxes | 2.0 | 3.0 | 4.5 | 2.2 | 2.0 |
| Young family member who would run the farm's phone | 4.5 | 3.5 | 5.0 | 4.0 | 4.0 |
| Festival stall worker selling for a farm | 3.0 | 3.3 | 2.3 | 3.3 | 2.7 |
| **All 50** | 3.5 | 3.2 | 4.3 | 3.2 | 2.9 |

### How the 50 answers spread

| Question | 1 | 2 | 3 | 4 | 5 |
|---|---:|---:|---:|---:|---:|
| Easy to find what I needed and finish | 2 | 8 | 9 | 27 | 4 |
| I trust the prices are fair | 0 | 1 | 36 | 13 | 0 |
| The language worked for me | 3 | 1 | 0 | 21 | 25 |
| Would buy again this way / would bring sales | 2 | 6 | 22 | 20 | 0 |
| Trust the order and my details / the farmer's yes rule | 0 | 12 | 29 | 9 | 0 |

### Would use it this season?

| Who | Yes | Maybe | No |
|---|---:|---:|---:|
| Emirati visitor from Abu Dhabi or Dubai who buys dates for the family | 9 | 3 | 0 |
| Expat resident in the UAE | 0 | 10 | 0 |
| Family date-farm owner in Liwa who sells at the festival | 3 | 4 | 1 |
| Home producer of dibs, sweets or palm crafts, from a farm family | 2 | 3 | 0 |
| Tourist at the Liwa Date Festival | 0 | 0 | 4 |
| Office or corporate buyer ordering date gift boxes | 0 | 1 | 3 |
| Young family member who would run the farm's phone | 4 | 0 | 0 |
| Festival stall worker selling for a farm | 1 | 2 | 0 |
| **All 50** | 19 | 23 | 8 |

### Screens they used

| Screen | People |
|---|---:|
| home | 33 |
| farm_page | 33 |
| checkout | 26 |
| farmer_desk | 17 |
| visit | 14 |
| price_guide | 12 |
| 3d | 7 |
| ask_host | 6 |
| follow | 5 |

## What came up most

Counted by hand from each persona's task note, worry and request. One persona can count in more than one row.

| What came up | Personas | Mostly from |
|---|---:|---|
| The price guide shows on one date only; they want it on every date | 7 | expat and Emirati visitors |
| No reviews, no real photos and no number to call; the demo label lowers trust | 7 | visitors |
| Big orders: Ramadan cartons, or office gift boxes with an invoice and a date | 6 | Emirati visitors, gift buyers |
| The visit fee is still unknown until the family calls | 4 | visitors |
| Tourists cannot finish: a UAE mobile is required and nothing ships abroad | 4 | tourists |
| The site is in Arabic and English only | 4 | stall workers, tourists |
| The farm wants to choose where it delivers, pick-up only, or its own delivery cost | 4 | farmers, home producers |
| Not easy on a phone; needs someone to set it up | 4 | farmers, home producers |
| Wants a reorder button and saved details | 3 | repeat visitors |
| Wants an alert on the phone for each new order or visit | 3 | family helpers |
| How the farm gets paid, and no card for the visitor | 3 | visitors, a farmer |

Some of what they said:

> “Finally a page that tells me I am not overpaying. Just do it for all the dates.” (M34, visitor expat)
>
> “I come every year. Ordering from the farm after the festival is what I wanted.” (M27, visitor uae)
>
> “I cannot put a company order through a page made for one box. Who do I call?” (M30, gift buyer)
>
> “This saves me typing the same price over and over on WhatsApp.” (M12, family helper)
>
> “I speak, it writes, fine. But I must see it with my own eyes before it goes.” (M26, farmer)
>
> “Lovely farm, but I cannot even finish the order. I fly home on Sunday.” (M35, tourist)

## Where the simulation got it wrong

- One helper (M44) said visit requests do not show on the farmer's desk. They do: the desk lists them under the orders, with the visitor's number to call. The walkthrough left this out.
- The price guide covers one date because the demo farms share only one date, Dabbas. With more farms it covers more dates. Still, a date with no guide says nothing about why, and visitors read that as hiding something.
- The personas could not tap, speak to the desk or walk the grove. They read a description. Real people may find things easier or harder.
- The scores are guesses by a model, not measurements. Read them as a ranking of likely problems, not as numbers to quote.

## What we take from it

1. **Say why a date has no price guide.** For example: “Only one farm on Mahsool sells this date so far, so there is nothing to compare yet.”
2. **Let the family set its visit fee** (or say it is free) on the desk, and show it on the visit form before anyone books.
3. **A large-order request** for Ramadan cartons and office gifts that goes to the farmer for a price, instead of a cart made for one box.
4. **Trust comes from real farms:** their own photos and, later, reviews from people who ordered.
5. **Tourists:** pick-up at the stall and a foreign phone number, if the farms can handle it.
6. **Not now:** card payment, shipping abroad and more languages on the visitor side.
