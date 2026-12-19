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
| **Claude Code** (Anthropic's coding agent, running Claude Fable 5.2) | Most of the code, tests and documents in this repository, written under the team's direction; also checking pages in a browser and searching the web for the existing-solutions note. It also made the demo video (the narration text, the scripts in [`scripts/demo-video`](../scripts/demo-video) that record the live site and cut the film, the subtitles) and laid out the [pitch deck](PITCH_DECK.pdf) as a web page printed to PDF ([`scripts/pitch-deck/build.py`](../scripts/pitch-deck/build.py)) |
| **ChatGPT's image generation** (OpenAI) | The 18 pictures in [`src/assets/pictures`](../src/assets/pictures): one for each date variety or kind of product, and three scenes for the demo farms. Made on 8 December 2026 from descriptions we wrote, then resized to 1200 by 800 WebP |
| **Microsoft Edge text-to-speech** (through the `edge-tts` library, the voice called Andrew) | The narration of the [demo video](demo/README.md). It is a synthetic voice: nobody's voice was recorded or copied. The video's closing card and its YouTube description say so |
| **Google's speech recognition** (through the `SpeechRecognition` library) | One check on 19 December 2026: turning the narration back into text to look for dropped words |

The pictures are illustrations. None is a photo of a real farm or of a farm's
own goods, and every page that shows them says so. A real farm is never given
an invented view of its land: only the demo farms have scenes, and a real
farm's card shows an illustration of what it sells
([`src/lib/domain/pictures.ts`](../src/lib/domain/pictures.ts)).

A farmer can replace any illustration with his own photo from his desk. His
photo is marked "Farm photo" on the shop, so a visitor can always tell the two
apart, and the note under the pictures changes to say which is which.

The team chose the problem, the track, the idea and its limits, and directs
the work. The commits are made under a team member's git identity; this file
and the README are where the AI's part is declared.

## Not made by AI

- **Farmers' photos:** a photo added from the desk is the farmer's own. No model
  sees it or changes it. Plain code makes it smaller in his browser and removes
  the data a phone hides in the file
  ([`src/lib/photos/jpeg.ts`](../src/lib/photos/jpeg.ts)).
- **The 3D farm:** there are no texture or model files in the repository. The
  scene and its textures are drawn by code at run time. So is the picture a
  product gets when no illustration fits it.
- **The demo farms:** their names, stories and numbers were written for the
  demonstration and are flagged as demo in the database and on screen. They are
  not presented as real farms.
- **Reviews, testimonials, usage numbers:** there are none in the product. The
  host page counts real orders separately from demo ones, and today that count is zero.
- **Fonts:** Alexandria, Readex Pro and IBM Plex Mono, open-source typefaces served from the app.
