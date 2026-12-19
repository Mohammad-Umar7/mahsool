import asyncio, json, os, subprocess, sys, argparse, re, html, hashlib, pathlib, base64
ap = argparse.ArgumentParser(); ap.add_argument("--take", default=".data/video/take"); ap.add_argument("--name", default="mahsool-demo"); ap.add_argument("--host", default=None)
A = ap.parse_args()
ROOT = pathlib.Path(".").resolve(); V = ROOT / ".data/video"; TAKE = pathlib.Path(A.take).resolve(); OUT = V / "out"; BAND = V / "cards"; FPS = 30
BEATS = {b["id"]: b for b in json.load(open(V / "beats.json", encoding="utf-8"))["beats"]}
SCENES = ["s1", "s2", "s3", "s4", "s5", "s6", "s7"]
def run(cmd, **kw):
    r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace", **kw)
    if r.returncode != 0: print(r.stderr[-1800:]); raise SystemExit("ffmpeg failed: " + " ".join(map(str, cmd))[:300])
    return r
def probe(path, what="duration"): return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=" + what, "-of", "csv=p=0", str(path)]).decode().strip())

# 1. each scene: frames -> a 30 fps clip ---------------------------------------------------------
EDIT = json.load(open(TAKE / "edit.json")) if (TAKE / "edit.json").exists() else {}
def warper(warps):
    """Scene time -> edited time, for stretches that are sped up or cut."""
    warps = sorted(warps)
    def w(t):
        out = 0.0; prev = 0.0
        for a, b, k in warps:
            if t <= a: return out + (t - prev)
            out += a - prev
            if t < b: return out + (t - a) / k
            out += (b - a) / k; prev = b
        return out + (t - prev)
    return w
timeline = []; T = 0.0
for s in SCENES:
    d = TAKE / s; idx = json.load(open(d / "index.json")); warps = EDIT.get(s, {}).get("warps", []); w = warper(warps)
    fr = [[f, w(t)] for f, t in idx["frames"]]; n = w(idx["len"]); idx["marks"] = [dict(m, t=w(m["t"])) for m in idx["marks"]]
    fast = []
    for a, b, k in sorted(warps):
        if 1.15 < k < 20:
            if fast and w(a) - fast[-1][1] < 0.08: fast[-1][1] = w(b)
            else: fast.append([w(a), w(b)])
    lines = ["ffconcat version 1.0"]
    for i, (fn, t) in enumerate(fr):
        start = 0.0 if i == 0 else t; end = fr[i + 1][1] if i + 1 < len(fr) else n
        lines += [f"file '{(d / fn).as_posix()}'", f"duration {max(end - start, 0.001):.4f}"]
    lines.append(f"file '{(d / fr[-1][0]).as_posix()}'")
    (d / "list.txt").write_text("\n".join(lines), encoding="utf-8")
    clip = d / "clip.mp4"
    run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", str(d / "list.txt"), "-vf", f"fps={FPS},scale=1920:960:flags=lanczos,fade=t=in:st=0:d=0.16,fade=t=out:st={n - 0.16:.3f}:d=0.16,format=yuv420p", "-t", f"{n:.3f}", "-c:v", "libx264", "-preset", "veryfast", "-crf", "12", str(clip)])
    dur = probe(clip); timeline.append({"scene": s, "start": T, "dur": dur, "role": idx.get("role", ""), "marks": idx["marks"], "fast": fast}); print(s, f"{dur:.2f}s from", len(fr), "frames"); T += dur
TOTAL = T; print("total", round(TOTAL, 2), "s =", f"{int(TOTAL // 60)}:{TOTAL % 60:04.1f}")
(V / "screen.txt").write_text("\n".join(f"file '{(TAKE / s / 'clip.mp4').as_posix()}'" for s in SCENES), encoding="utf-8")

# 2. subtitles ------------------------------------------------------------------------------------
MAXC = 84
def chunks(b):
    """Subtitle lines: one sentence each; a long sentence breaks at the comma nearest its middle."""
    toks = b["tokens"]; tm = b["times"]; sents = []; cur = []
    for i, w in enumerate(toks):
        cur.append(i)
        if w[-1] in ".?!:" or i == len(toks) - 1: sents.append(cur); cur = []
    parts = []
    def split(ix):
        text = " ".join(toks[i] for i in ix)
        if len(text) <= MAXC or len(ix) < 4: parts.append(ix); return
        best = None; pos = 0
        for n, i in enumerate(ix[:-1]):
            pos += len(toks[i]) + 1; score = abs(pos - len(text) / 2) - (14 if toks[i][-1] == "," else 0)
            if min(pos, len(text) - pos) >= 18 and (best is None or score < best[0]): best = (score, n + 1)
        if best is None: parts.append(ix); return
        split(ix[:best[1]]); split(ix[best[1]:])
    for sidx in sents: split(sidx)
    res = []
    for n, ix in enumerate(parts):
        st = tm[ix[0]]; end = tm[parts[n + 1][0]] if n + 1 < len(parts) else b["speech_end"] + 0.45
        res.append((st, max(end, st + 0.8), " ".join(toks[i] for i in ix)))
    return res
events = []   # (time, kind, value)
subs = []
for sc in timeline:
    events.append((sc["start"], "role", sc["role"]))
    for a, b in sc["fast"]: events.append((sc["start"] + a, "fast", "1")); events.append((sc["start"] + b, "fast", ""))
    for i, m in enumerate(sc["marks"]):
        g = sc["start"] + m["t"]; url = m.get("url") or ""
        url = "" if sc["scene"] == "s7" else re.sub(r"^https?://", "", url).split("?")[0]
        if A.host: url = re.sub(r"^[^/]+", A.host, url)
        events.append((g - 0.05 if i else sc["start"], "url", url))
        for st, en, text in chunks(BEATS[m["id"]]): subs.append((g + st, g + en, text))
subs.sort()
for i, (st, en, text) in enumerate(subs):
    if i + 1 < len(subs): en = min(en, subs[i + 1][0])
    events.append((st, "sub", text)); events.append((en, "sub_end", text))
order = {"role": 0, "url": 1, "fast": 1, "sub_end": 2, "sub": 3}
events.sort(key=lambda e: (round(e[0], 3), order[e[1]]))
states = []; cur = {"role": "", "url": "", "sub": "", "fast": ""}
for t, kind, val in events:
    if kind == "sub_end":
        if cur["sub"] != val: continue
        cur["sub"] = ""
    else: cur[kind] = val
    t = max(0.0, min(t, TOTAL))
    if states and abs(states[-1][0] - t) < 1e-3: states[-1] = (t, dict(cur))
    else: states.append((t, dict(cur)))
(V / "out").mkdir(exist_ok=True); BAND.mkdir(exist_ok=True)
srt = []
for i, (st, en, text) in enumerate(subs):
    f = lambda x: f"{int(x // 3600):02d}:{int(x % 3600 // 60):02d}:{int(x % 60):02d},{int(round(x % 1 * 1000)) % 1000:03d}"
    srt.append(f"{i + 1}\n{f(st)} --> {f(en if i + 1 == len(subs) else min(en, subs[i + 1][0]))}\n{text}\n")
(OUT / f"{A.name}.srt").write_text("\n".join(srt), encoding="utf-8")
print(len(subs), "subtitle lines,", len(states), "caption-bar states; longest line:", max(len(x[2]) for x in subs))

# 3. caption bar pictures ------------------------------------------------------------------------
def font(name): return "data:font/woff2;base64," + base64.b64encode((V / "fonts" / name).read_bytes()).decode()
CSS = f"""
@font-face{{font-family:Alexandria;src:url('{font("alexandria-latin-wght-normal.woff2")}');font-weight:100 900}}
@font-face{{font-family:Alexandria;src:url('{font("alexandria-arabic-wght-normal.woff2")}');font-weight:100 900;unicode-range:U+0600-06FF,U+0750-077F,U+FB50-FDFF,U+FE70-FEFF}}
@font-face{{font-family:Readex;src:url('{font("readex-pro-latin-wght-normal.woff2")}');font-weight:160 700}}
@font-face{{font-family:Plex;src:url('{font("ibm-plex-mono-latin-500-normal.woff2")}');font-weight:500}}
*{{box-sizing:border-box}} html,body{{margin:0}}
body{{width:1920px;height:120px;background:#0a120e;color:#f4f4ef;display:grid;grid-template-columns:352px 1fr 352px;align-items:center;border-top:1px solid rgba(255,255,255,.09);overflow:hidden}}
.l{{padding-left:34px;font:500 12.5px/1.5 Plex,monospace;color:rgba(244,244,239,.5);white-space:nowrap;overflow:hidden}}
.l b{{display:block;font:500 14.5px/1 Plex,monospace;letter-spacing:.17em;text-transform:uppercase;color:#f7be55;margin-bottom:9px}}
.l span{{display:block;overflow:hidden;text-overflow:ellipsis;max-width:312px}}
.c{{text-align:center;font:500 35px/1.26 Readex,sans-serif;letter-spacing:-.008em;text-wrap:balance;padding:0 6px;color:#fbfbf7}}
.r{{padding-right:36px;text-align:right;font:700 27px/1 Alexandria,sans-serif;letter-spacing:-.02em}}
.r i{{font-style:normal;font-weight:500;color:#f7be55;margin-left:11px}}
.r small{{display:block;font:500 12px/1 Plex,monospace;letter-spacing:.14em;text-transform:uppercase;color:rgba(244,244,239,.42);margin-top:10px}}
.r small.f{{color:#f7be55}}
"""
def page_html(st):
    url = st["url"]; host, _, path = url.partition("/")
    left = f"<b>{html.escape(st['role'])}</b>" + (f"<span>{html.escape(host)}</span><span>/{html.escape(path)}</span>" if url else "")
    return f"<!doctype html><meta charset=utf-8><style>{CSS}</style><div class=l>{left}</div><div class=c>{html.escape(st['sub'])}</div><div class=r>Mahsool<i>محصول</i>{'<small class=f>▶▶ Sped up</small>' if st.get('fast') else '<small>Tatweer Hackathon · Edition 2</small>'}</div>"
async def render():
    from playwright.async_api import async_playwright
    made = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True); pg = await b.new_page(viewport={"width": 1920, "height": 120}, device_scale_factor=1)
        for t, st in states:
            key = hashlib.md5(json.dumps(st, sort_keys=True).encode()).hexdigest()[:12]
            if key not in made:
                f = BAND / f"{key}.html"; f.write_text(page_html(st), encoding="utf-8")
                await pg.goto(f.as_uri()); await pg.evaluate("document.fonts.ready"); await pg.wait_for_timeout(60)
                bad = await pg.evaluate("[...document.fonts].filter(f => f.status === 'error').map(f => f.family)")
                assert not bad, f"caption fonts failed to load: {bad}"
                h = await pg.evaluate("document.querySelector('.c').scrollHeight")
                if h > 100: print("  caption too tall:", st["sub"])
                await pg.screenshot(path=str(BAND / f"{key}.png")); made[key] = True; f.unlink()
            st["_png"] = key
        await b.close()
    return len(made)
print("rendered", asyncio.run(render()), "caption-bar pictures")
lines = ["ffconcat version 1.0"]
for i, (t, st) in enumerate(states):
    start = 0.0 if i == 0 else t; end = states[i + 1][0] if i + 1 < len(states) else TOTAL
    if end - start <= 0: continue
    lines += [f"file '{(BAND / (st['_png'] + '.png')).as_posix()}'", f"duration {end - start:.4f}"]
lines.append(f"file '{(BAND / (states[-1][1]['_png'] + '.png')).as_posix()}'")
(V / "band.txt").write_text("\n".join(lines), encoding="utf-8")

# 4. voice ------------------------------------------------------------------------------------------
ins = []; filt = []; n = 0
for sc in timeline:
    for m in sc["marks"]:
        ins += ["-i", str(V / "audio" / f"{m['id']}.mp3")]; ms = int(round((sc["start"] + m["t"]) * 1000))
        filt.append(f"[{n}:a]aresample=48000,adelay={ms}:all=1[a{n}]"); n += 1
filt.append("".join(f"[a{i}]" for i in range(n)) + f"amix=inputs={n}:normalize=0:dropout_transition=0,highpass=f=70,loudnorm=I=-16:TP=-1.5:LRA=9,apad,atrim=0:{TOTAL:.3f},aformat=channel_layouts=stereo[a]")
run(["ffmpeg", "-y", "-v", "error", *ins, "-filter_complex", ";".join(filt), "-map", "[a]", "-ar", "48000", "-c:a", "pcm_s16le", str(V / "voice.wav")])
print("voice track", round(probe(V / "voice.wav"), 2), "s")

# 5. master ----------------------------------------------------------------------------------------
master = OUT / f"{A.name}-master.mp4"
vf = f"[0:v]setsar=1[s];[1:v]fps={FPS},format=yuv420p,setsar=1[b];[s][b]vstack=inputs=2,fade=t=in:st=0:d=0.5,fade=t=out:st={TOTAL - 0.7:.2f}:d=0.7,format=yuv420p[v]"
run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", str(V / "screen.txt"), "-f", "concat", "-safe", "0", "-i", str(V / "band.txt"), "-i", str(V / "voice.wav"),
     "-filter_complex", vf, "-map", "[v]", "-map", "2:a", "-t", f"{TOTAL:.3f}", "-r", str(FPS), "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", str(master)])
print("master:", master.name, round(os.path.getsize(master) / 1e6, 1), "MB,", round(probe(master), 2), "s")
json.dump({"total": TOTAL, "timeline": timeline, "subs": subs}, open(OUT / f"{A.name}-timeline.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
