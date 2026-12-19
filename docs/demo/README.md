# Demo video

**Watch:** https://youtu.be/_bunTcTWbCY (2 minutes 47 seconds, English, with subtitles)

A copy is in this folder, [mahsool-demo-720p.mp4](mahsool-demo-720p.mp4), with
its subtitles as text in [mahsool-demo.srt](mahsool-demo.srt). The YouTube
upload is the same cut at 1080p.

## What it shows

Everything on screen was recorded on the live site,
https://mahsool.vercel.app, on 19 December 2026, on the demo farm Mazra'at Al Waha.

| Time | What happens |
|---|---|
| 0:00 | The problem: a festival visitor buys once, and the farm cannot reach them again |
| 0:27 | The farmer's desk. A note in Gulf Arabic ("I packed thirty cartons of Sukkari, a kilo each, 42 dirhams"), the agents' steps as they happen, the draft listing, the farmer's yes |
| 1:12 | The visitor: the farm page, the 3D walk, the shop with the new Sukkari listing, checkout with cash on delivery |
| 1:54 | The order reaches the desk. The orders agent asks, and the farmer taps yes |
| 2:07 | The visitor's order page says confirmed |
| 2:12 | The agent room, where every step is logged |
| 2:22 | Where the project stands |

## What to know when you watch it

- **The farm is a demo farm.** Nobody in the video is a real farmer or a real
  customer. The visitor's name, phone number and address are made up.
- **The farmer's note is typed in the recording, not spoken.** Speaking it uses
  the browser's own speech recognition. We have not tested that on a farmer's phone.
- **Some waits are sped up**, and each one is marked "Sped up" on screen while it
  runs. The agents took 14 seconds to answer in this take; nine seconds of that
  wait play at 2.4 times the speed. Typing, page loads and parts of the 3D walk are sped up
  too. The exact stretches are in [`scripts/demo-video/edit.json`](../../scripts/demo-video/edit.json).
- **The narration is an AI voice** (a Microsoft Edge text-to-speech voice). There
  is no background music. The subtitles are part of the picture.
- **The recording left two things on that demo farm:** a "Sukkari dates" listing
  and the order `MH-ZVFBN`. Both are marked as demo, like everything else there.
- **The visitor figure** in the first line (about 80,000 people at the 22nd Liwa
  Dates Festival, 14 to 23 July 2026) is from the
  [Abu Dhabi Media Office](https://www.mediaoffice.abudhabi/en/arts-culture/22nd-liwa-dates-festival-attracts-record-breaking-participation-and-visitor-numbers/).

## How it was made

The scripts are in [`scripts/demo-video`](../../scripts/demo-video), as they were run:

| File | What it does |
|---|---|
| `beats.py` | The narration, line by line |
| `tts.py` | Turns each line into speech with `edge-tts` and keeps the word timings for the subtitles |
| `lib.py`, `film.py` | Open the live site in Chrome through Playwright, play a visitor and a farmer in two windows, and record the screen |
| `edit.json`, `assemble.py` | Cut the recording with ffmpeg, speed up the marked waits, add the caption bar and the voice |

They were written and run by Claude Code under the team's direction, which
[docs/AI_TOOLS.md](../AI_TOOLS.md) also says. They expect a `.data/video`
working folder, Python with `playwright`, `edge-tts` and `truststore`, and ffmpeg.
