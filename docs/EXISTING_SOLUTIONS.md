# What already exists, and what is new here

The rules ask every team to say what already exists. This is a desk search
done on 6 December 2026, not a market study. Where we could not confirm
something we say so. If you know of a service we missed, tell us and we will
add it.

## What we looked for

Something a family date farm in Liwa can use to keep selling to a visitor
after the festival, without the farmer having to run an online shop.

## What we found

**Buying dates online in the UAE is easy; buying from the family who grew them is not.**
Grocery and marketplace apps list many date brands with delivery
([Talabat](https://www.talabat.com/uae), [Desertcart](https://www.desertcart.ae/category/food-beverage/grocery/dates)).
The listings we saw are retail brands and supermarkets, not named family farms
in Liwa. We did not find a place to order directly from a particular Liwa farm.

**The festivals connect farmers and buyers in person.** The Liwa Dates
Festival, and the Liwa Date Festival and Auction, bring farmers and visitors
together in Al Dhafra and include a market where farmers sell directly
([Abu Dhabi Media Office](https://www.mediaoffice.abudhabi/en/abu-dhabi-events/liwa-date-festival-and-auction/),
[Gulf News](https://gulfnews.com/uae/people/liwa-dates-festival-celebrates-farmers-and-uaes-agricultural-legacy-1.500618281)).
That is the moment Mahsool starts from. We did not find an online channel run
by the festival that lets a visitor keep buying from the same farm afterwards;
we could not confirm that none exists.

**An online date auction for Emirati farmers was reported in 2022.** The
National described a marketplace where farmers list harvest during the peak
season and are paid within about two weeks
([The National, June 2022](https://www.thenationalnews.com/uae/environment/2022/06/30/new-marketplace-opens-to-help-emirati-farmers-go-global-and-cut-waste)).
That serves bulk sale of a harvest to trade buyers. It is a different job from
a family keeping its own visitors as customers. We have not checked whether it is still running.

**Tools that put a small seller online through chat exist elsewhere.**
[Galla](https://www.producthunt.com/products/galla/reviews?page=2) describes
getting small shopkeepers online from photos, with ordering over WhatsApp.
WhatsApp business platforms transcribe customers' voice notes. Voice services
for farmers exist too, for advice rather than selling, such as
[Farmerline's Darli](https://www.gsma.com/solutions-and-impact/connectivity-for-good/mobile-for-development/mobile-for-development-2/agronomic-advisory-enhanced-by-ai-insights-from-farmerline/),
and [FarmPhone](https://solve.mit.edu/solutions/83653) uses phone menus to
help low-literacy farmers market produce. None of these is built for Gulf
Arabic, for dates, or for Al Dhafra, and none that we found has the farmer run
a whole shop by voice.

**General shop builders** (Shopify, Zid, Salla, Instagram shops) can do the
selling part. They assume someone who will fill in forms, manage stock on a
screen and answer messages. That assumption is the gap.

## Our own earlier work

Members of this team built **Fadhal**, a prototype marketplace for visitor
experiences in Sharjah, for a tourism hackathon in October 2026. It shared one
idea with Mahsool: show a place in 3D and let the visitor keep buying
afterwards. It was a front-end demo with invented hosts and simulated payments.

Mahsool is a new build for a different place and a different problem. **No code
from that project is in this repository**; every commit here was made during
this hackathon. What carried over is what we learned: a good-looking demo with
invented data proves nothing, which is why this build has a real database, real
orders, agents with guardrails, and a host page for bringing real farms on.

## What is new here

1. **The farmer's whole interface is his voice.** No listing form, no stock
   screen, no login. He talks; agents draft; he says yes.
2. **Approval is built into the system, not the prompt.** Publishing, large
   price changes and messages to many people cannot happen without his yes,
   and what happens on "yes" is exactly the stored action he was asked about.
3. **The stall is the front door.** A QR code on the festival table opens that
   farm, and orders remember that they came from the stall, so a farm can see
   what the festival was worth after it ended.
4. **Coming back is by consent.** Only people who ticked the box hear about the
   next harvest, the farmer approves the message, and it is never reported as
   sent unless it was.
5. **Everything the agents do is visible**, step by step, on a public page.
6. **It is made for Liwa**: Gulf Arabic first, the villages of the crescent,
   the date varieties its farms sell, and a farm you can walk through that is
   drawn to look like a Liwa farm.

## What we have not proved yet

That real farmers in Liwa will use it, and that their visitors will order
again. As of this note no real farm is on the system. That is the work between
now and 15 December, and the plan for it is in [PILOT_PLAYBOOK.md](PILOT_PLAYBOOK.md).
