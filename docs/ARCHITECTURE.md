# How Mahsool is built

One Next.js application. No separate backend, no queue service, no vector
store. Everything the agents know comes from the database through tools.

## The shape of it

```
Browser                      Server (Next.js route handlers)            Outside
───────                      ───────────────────────────────            ───────
Farm page, cart, order  ──►  /api/orders, /api/visits, /api/follows ─┐
3D farm (three.js)                                                    │  events
"Ask the host"          ──►  /api/concierge ──► Mudheef (read-only)   ▼
                                                                  ┌────────┐
Farmer's desk           ──►  /api/voice/<token>/say ──► Majlis ──►│ agent  │──► Claude API
 (mic, yes/no cards)    ◄──  stream of steps (NDJSON)             │ runtime│
                        ──►  /api/voice/<token>/approvals/<id>    └───┬────┘
                                                                      │ tools + guardrails
Agent room              ◄──  /api/agents/runs                         ▼
Host page               ──►  /api/host/*                          Postgres
                             /api/agents/tick  (cron)             (PGlite locally)
```

## Folders

| Path | What is in it |
|---|---|
| `src/app/[locale]/…` | Pages, Arabic and English under one route segment. Arabic is right-to-left throughout |
| `src/app/api/…` | Route handlers. Thin: validate with Zod, call a query or the orchestrator, answer |
| `src/lib/db` | Drizzle schema (19 tables), migrations carried inside the bundle, queries, demo seed |
| `src/lib/photos` | Farmers' own photos: the check that cleans a JPEG, storage, the upload and public routes' shared code |
| `src/lib/agents` | Runtime, orchestrator, the five agent specs, tools, guardrails, approvals, outbox, trace |
| `src/lib/domain` | What is true about Liwa and dates regardless of software: villages, varieties, privacy rules |
| `src/three` | The walkable farm: engine, terrain, palms, structures, sky, sound |
| `src/components` | UI by area: `shop`, `voice`, `ops`, `host`, `home`, `ui` |
| `tests` | Vitest. The agent tests run the real orchestration with a scripted model |
| `evals` | Scenarios run against the real model |

## Data

Postgres through Drizzle. With `DATABASE_URL` set it uses that server; without
it, PGlite (Postgres compiled to WASM) keeps a folder in `./.data`, so the
project runs with nothing installed. Tests and evals each get a fresh
in-memory database. Migrations are embedded in the bundle and applied on first
use, because serverless hosts do not reliably ship loose `.sql` files.

Tables, in four groups:

- **The shop:** `farms`, `products`, `photos`, `harvest_updates`, `guides`
- **People and what they did:** `customers`, `follows`, `orders`, `order_items`, `order_events`, `visits`
- **The farmer's side:** `farmer_messages`, `farm_memory`, `approvals`, `outbox`
- **The agents:** `events`, `agent_runs`, `agent_steps`, `concierge_threads`

Money is stored as integer fils. Stock is taken inside the same transaction
that creates the order, so two people cannot both buy the last box.

Every farm, customer and order carries an `is_demo` flag. An order placed on a
demo farm is a demo order, whoever placed it, and the host page counts only
orders received by real farms.

## Events

Things that happen become rows in `events`: `order.created`,
`visit.requested`, `farmer.message`, `approval.decided`, `harvest.announced`.
Three things drain them:

1. The request that caused the event, after it has answered (`after()` from
   `next/server`), so a new order reaches the farmer without anyone pressing a button.
2. `/api/agents/tick`, for a cron job. With `CRON_SECRET` set it accepts only that bearer token.
3. The host page's "work through waiting events".

An event is claimed before it is handled, so two workers cannot take the same one.
When there is no model, events simply wait.

## The agent runtime

[`src/lib/agents/runtime.ts`](../src/lib/agents/runtime.ts) is a plain loop
over the Claude Messages API:

1. Send the system prompt, the tool list and the conversation.
2. For each tool the model asks for: look it up, validate the input against its
   Zod schema, check the audience (a visitor's run may only use read tools),
   run it, record the result.
3. Hand every result back in one message and repeat, up to the agent's step limit.

A tool that changes something first asks the guardrails. A verdict is one of
`allow`, `needs_approval` or `block`, and is written into the trace whichever it is.

**Approvals are data, not conversation.** When a rule says "ask the farmer",
the tool stores the exact action (`publish_listing` for product X,
`price_change` to N fils, `confirm_order` for order Y) and a question in both
languages. When the farmer taps yes or says yes, ordinary code applies that
stored action. The model never gets to re-interpret what was approved, and a
question that no longer applies (the farmer already confirmed the order another
way) is retired automatically.

**The model call** uses adaptive thinking with a summarised display, an effort
level per agent, a cached system block, and server-side refusal fallback on the
models that support it. The default model is `claude-sonnet-5-5`; `MAHSOOL_MODEL`
changes it. The model sits behind a one-method interface
(`complete(request)`), so tests swap in a scripted model and exercise the same
loop, tools and guardrails with no network.

## Privacy

- Tools never return a phone number, an email or an address to the model.
  Customers appear as a first name, an initial and an emirate.
- Everything written to the trace passes through a redactor that scrubs phone
  numbers and emails first.
- The public agent room shows the free text of a run only when the farm is a
  demo farm. For a real farm it shows the steps, not the words. The host sees the words.
- The farmer's desk is the one screen with real contact details, because he
  needs them to deliver. It is reachable only through the farm's private link.
  The demo farms' desk links are public so anyone can try them, so a demo desk
  never carries a phone number, an address or a full name.
- Consent text is stored with each follow, and every message carries an unsubscribe link.

## The farmer's desk

`/ar/voice/<token>`: the token is a long random string per farm. There is no
account and no password, which is the point; the cost is that whoever holds the
link speaks for the farm, and the host page says so next to the copy button.

The page posts what was said to `/say`, which streams one JSON line per agent
step while the run is in flight, then a final line with the reply and any
questions. The browser's Web Speech API turns speech into text and reads the
reply aloud; the page says that the browser does this, not Mahsool. One run per
farm at a time.

## Farmers' photos

The shop starts with an illustration for every product. From the **Shelf** tab
of his desk a farmer can put his own photo on a product, or on the farm's
card. It is optional, and it is one tap: the phone offers its camera or its gallery.

1. **In the browser** the photo is drawn again on a canvas, at most 1280 pixels
   on its longest side, and saved as a JPEG of a few hundred kilobytes
   ([`shrink-photo.ts`](../src/components/voice/shrink-photo.ts)). A farmer in
   the dunes is on mobile data; a camera original is several megabytes.
2. **On the server** the upload is read with a hard limit of 900 KB, then
   [`cleanJpeg`](../src/lib/photos/jpeg.ts) walks the file's structure. It
   accepts only the kinds of JPEG every browser draws, between 160 and 2560
   pixels a side, and it rebuilds the file without EXIF (where a phone writes the GPS
   position), comments, colour profiles, thumbnails, or anything after the end
   of the image. The picture's own data is copied byte for byte, so the
   pixels do not change.
3. **In the database** the cleaned picture is one row in `photos`, as base64
   text, and the product (or the farm) points at it. A new photo is a new row
   with a new id and the old row is deleted in the same transaction, so a farm
   holds at most one photo per product and one of itself. For a pilot that is
   a few megabytes in the one database we already back up. When it stops being
   small, only [`store.ts`](../src/lib/photos/store.ts) has to change.
4. **To the visitor** it is served from `/api/photos/<id>` as `image/jpeg` with
   `nosniff` and a content security policy that lets nothing in it run. The id
   is random and the row never changes, so browsers keep it for a year.

Who may add one: whoever holds the farm's desk link, as for everything else on
the desk, and only for that farm's own products. The demo farms' links are
public, so a demo farm stores nothing: the server refuses before it reads the
file, and the desk shows the photo on that device only and says so. The pilot
team, signed in on the host page, is the one exception, for showing the feature.

What the code does not do: look at the picture. It knows the file is a clean
JPEG, not what it is a photo of. Nobody reviews it before it shows.

A shop card picks its picture in [`pictures.ts`](../src/lib/domain/pictures.ts):
the farmer's own photo first, then a demo farm's scene, then an illustration.
A photo carries a "Farm photo" label, and the note under the pictures changes
with it, so the page never calls a real photo an illustration or the reverse.

## The 3D farm

Plain three.js, loaded only in the browser after the page is usable; it stops
drawing when scrolled away or when the tab is hidden. Every
farm has a seed, and the seed decides its layout, so a farm always looks like
itself. Terrain, palm trunks and fronds, the areesh majlis, the water tank and
channels, drying mats and the stall are built in code; textures are drawn on
canvases, so there are no model or image files to download. Low-power devices
get a lighter version. The home page shows the same farm from the air.

It is a stylised scene, not a survey of the real farm, and the page says so.

## Deploying

Any Node host works. For a serverless host such as Vercel:

- Set `DATABASE_URL` to a Postgres database. Without it the data lives in
  memory and is lost on restart. On Vercel it is worse than that: the site is
  split into several functions and each has its own memory. On 10 December
  2026 an order placed on the first deployment got its code back from
  `/api/orders`, and then neither `/en/order/<code>` nor the desk's
  `/api/voice/<token>/state` could see it. The same order on one local process
  showed up in both.
- Set `ANTHROPIC_API_KEY`, `HOST_PASSCODE`, `MAHSOOL_SECRET`, `CRON_SECRET` and `NEXT_PUBLIC_SITE_URL`.
- Point a cron job at `/api/agents/tick` as a safety net for events that were not handled in-request.

The live site, https://mahsool.vercel.app, is set up this way since 14 December
2026. Its functions run in Frankfurt ([`vercel.json`](../vercel.json)) next to a
Neon Postgres database in the same region, connected from Vercel's Storage page,
which sets `DATABASE_URL`. Vercel calls `/api/agents/tick` once a day. On start
a server takes a lock before it applies a migration, so two servers starting
together do not both apply it. The order test that failed on 10 December passes
now: the tracking page and the desk both show the order.
