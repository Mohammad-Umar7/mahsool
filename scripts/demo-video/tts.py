import truststore; truststore.inject_into_ssl()
import asyncio, json, re, subprocess, sys, os
import edge_tts
sys.path.insert(0, os.path.dirname(__file__))
from beats import BEATS
VOICE = sys.argv[1] if len(sys.argv) > 1 else "en-US-AndrewMultilingualNeural"
RATE = sys.argv[2] if len(sys.argv) > 2 else "-3%"
OUT = ".data/video/audio"
norm = lambda w: re.sub(r"[^a-z0-9]", "", w.lower())
async def one(bid, text, say):
    say = say or text
    assert len(text.split()) == len(say.split()), bid
    c = edge_tts.Communicate(say, VOICE, rate=RATE, boundary="WordBoundary")
    words = []
    with open(f"{OUT}/{bid}.mp3", "wb") as f:
        async for ch in c.stream():
            if ch["type"] == "audio": f.write(ch["data"])
            elif ch["type"] == "WordBoundary": words.append({"t": ch["offset"] / 1e7, "d": ch["duration"] / 1e7, "w": ch["text"]})
    dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f"{OUT}/{bid}.mp3"]).decode().strip())
    # give every whitespace token of the spoken text a start time
    toks = say.split(); times = [None] * len(toks); p = 0
    for w in words:
        target = norm(w["w"])
        if not target: continue
        for i in range(p, min(p + 4, len(toks))):
            if target in norm(toks[i]) or norm(toks[i]) in target:
                if times[i] is None: times[i] = w["t"]
                p = i if norm(toks[i]) != target else i + 1
                break
    # fill the gaps
    last = 0.0
    for i in range(len(times)):
        if times[i] is None: times[i] = last
        last = times[i]
    end = (words[-1]["t"] + words[-1]["d"]) if words else dur
    return {"id": bid, "text": text, "dur": dur, "speech_end": end, "tokens": text.split(), "times": times, "matched": sum(1 for w in words if norm(w["w"])), "n": len(toks)}
async def main():
    out = []
    only = set(sys.argv[3].split(",")) if len(sys.argv) > 3 else None
    old = {b["id"]: b for b in json.load(open(".data/video/beats.json", encoding="utf-8"))["beats"]} if only else {}
    for bid, text, say in BEATS:
        if only and bid not in only:
            out.append(old[bid]); continue
        for attempt in range(5):
            try:
                r = await one(bid, text, say); break
            except Exception as e:
                print("  retry", bid, type(e).__name__); await asyncio.sleep(2 + attempt * 2)
        else:
            raise SystemExit("gave up on " + bid)
        out.append(r)
        print(bid, f"{r['dur']:.2f}s", f"words {r['n']}", f"boundaries {r['matched']}")
    json.dump({"voice": VOICE, "rate": RATE, "beats": out}, open(".data/video/beats.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("total speech:", round(sum(b["dur"] for b in out), 1), "s | words:", sum(b["n"] for b in out))
asyncio.run(main())
