# AI tools used

The rules ask teams to list their AI tools. Here is all of it.

## In the product

| Tool | Used for |
|---|---|
| **Claude** (Anthropic), through the Claude API, default model `claude-sonnet-5-5` | The five agents: understanding the farmer's voice note, drafting listings in Arabic and English, deciding which agent handles what, drafting order and harvest messages, answering visitors |
| **The browser's Web Speech API** | Turning the farmer's speech into text, and reading the agent's reply aloud. This is the browser's own feature, not ours, and the farmer's desk says so. Depending on the browser, recognition may run on the browser maker's servers |

What the AI in the product does **not** decide: whether something goes on sale,
whether a large price change applies, whether a message is sent, who may be
messaged, what a customer's contact details are. Those are plain code and the
farmer's yes.

Without an API key the agents are offline and every screen says so.

## In the build

| Tool | Used for |
|---|---|
| **Claude Code** (Anthropic's coding agent, running Claude Fable 5.2) | Most of the code, tests and documents in this repository, written under the team's direction; also checking pages in a browser and searching the web for the existing-solutions note |

The team chose the problem, the track, the idea and its limits, and directs
the work. The commits are made under a team member's git identity; this file
and the README are where the AI's part is declared.

## Not made by AI

- **Pictures and 3D:** there are no image, texture or model files in the
  repository. The farm scene, its textures and the product pictures are drawn
  by code at run time.
- **The demo farms:** their names, stories and numbers were written for the
  demonstration and are flagged as demo in the database and on screen. They are
  not presented as real farms.
- **Reviews, testimonials, usage numbers:** there are none in the product. The
  host page counts real orders separately from demo ones, and today that count is zero.
- **Fonts:** Alexandria, Readex Pro and IBM Plex Mono, open-source typefaces served from the app.
