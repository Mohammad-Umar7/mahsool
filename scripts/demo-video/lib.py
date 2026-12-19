import asyncio, base64, json, os, time
W, H = 1920, 1080
CHROME_ARGS = ["--window-size=1936,1180", "--window-position=0,0", "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding",
               "--disable-background-timer-throttling", "--force-device-scale-factor=1", "--hide-scrollbars", "--mute-audio", "--disable-features=CalculateNativeWinOcclusion"]

INIT_JS = r"""
(() => {
  if (window.top !== window) return;
  const make = () => {
    if (document.getElementById('__cur')) return;
    const st = document.createElement('style');
    st.textContent = `
      #__cur{position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;width:30px;height:30px;transform:translate(-100px,-100px);will-change:transform;filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))}
      #__rip{position:fixed;left:0;top:0;z-index:2147483646;pointer-events:none;width:56px;height:56px;margin:-28px 0 0 -28px;border-radius:50%;border:3px solid rgba(242,166,35,.95);background:rgba(242,166,35,.22);opacity:0;transform:translate(-100px,-100px) scale(.3)}
      #__rip.go{animation:__rip .55s ease-out}
      @keyframes __rip{0%{opacity:.95;scale:.35}100%{opacity:0;scale:1.25}}
      #__chip{position:fixed;left:26px;top:22px;z-index:2147483645;pointer-events:none;font:600 15px/1.2 ui-sans-serif,system-ui,'Segoe UI',sans-serif;color:#fff;background:rgba(20,22,20,.86);border-radius:14px;padding:11px 15px 12px;max-width:236px;box-shadow:0 8px 24px rgba(0,0,0,.18);letter-spacing:.02em;direction:ltr;text-align:left}
      #__chip b{display:block;font-size:12.5px;letter-spacing:.14em;text-transform:uppercase;color:#f2a623;margin-bottom:5px}
      #__chip span{display:block;font:500 12.5px/1.35 ui-monospace,Consolas,monospace;color:rgba(255,255,255,.82);word-break:break-all;letter-spacing:0}
      html{scrollbar-width:none} ::-webkit-scrollbar{display:none}
      nextjs-portal{display:none!important}
    `;
    document.documentElement.appendChild(st);
    const c = document.createElement('div'); c.id = '__cur';
    c.innerHTML = '<svg viewBox="0 0 24 24" width="30" height="30"><path d="M4 2.5 L4 19.5 L8.6 15.4 L11.6 22 L14.4 20.8 L11.5 14.3 L17.8 14.3 Z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    const r = document.createElement('div'); r.id = '__rip';
    document.documentElement.appendChild(r); document.documentElement.appendChild(c);
    const put = (x, y) => { c.style.transform = `translate(${x - 4}px,${y - 2}px)`; r.style.transform = `translate(${x}px,${y}px)`; try { sessionStorage.__cx = x; sessionStorage.__cy = y; } catch (e) {} };
    try { if (sessionStorage.__cx) put(+sessionStorage.__cx, +sessionStorage.__cy); } catch (e) {}
    window.addEventListener('mousemove', e => put(e.clientX, e.clientY), true);
    window.addEventListener('mousedown', e => { r.classList.remove('go'); void r.offsetWidth; r.classList.add('go'); }, true);
    const chip = document.createElement('div'); chip.id = '__chip'; document.documentElement.appendChild(chip);
    const draw = () => { let role = ''; try { role = sessionStorage.__role || ''; } catch (e) {} if (!role) { chip.style.display = 'none'; return; } chip.style.display = 'block';
      const u = location.host + location.pathname; const html = '<b>' + role + '</b><span>' + u + '</span>'; if (chip.__h !== html) { chip.innerHTML = html; chip.__h = html; } };
    window.__chip = draw; draw(); setInterval(draw, 250);
  };
  if (document.documentElement && document.body) make(); else document.addEventListener('DOMContentLoaded', make);
  new MutationObserver(() => { if (document.body && !document.getElementById('__cur')) make(); }).observe(document, { childList: true, subtree: true });
})();
"""

class Rec:
    """Records one page as JPEG frames with their times, through Chrome's screencast."""
    def __init__(self, page, outdir):
        self.page, self.dir, self.frames, self.marks = page, outdir, [], []
        os.makedirs(outdir, exist_ok=True)
        for f in os.listdir(outdir):
            if f.endswith(".jpg") or f == "index.json": os.remove(os.path.join(outdir, f))
    async def start(self):
        await self.page.bring_to_front()
        self.cdp = await self.page.context.new_cdp_session(self.page)
        self.cdp.on("Page.screencastFrame", self._on)
        self.t0 = time.time()
        await self.cdp.send("Page.startScreencast", {"format": "jpeg", "quality": 92, "maxWidth": W, "maxHeight": H, "everyNthFrame": 1})
    def _on(self, ev):
        fn = f"{len(self.frames):06d}.jpg"
        with open(os.path.join(self.dir, fn), "wb") as f: f.write(base64.b64decode(ev["data"]))
        self.frames.append([fn, time.time() - self.t0])
        asyncio.ensure_future(self.cdp.send("Page.screencastFrameAck", {"sessionId": ev["sessionId"]}))
    def mark(self, bid):
        self.marks.append({"id": bid, "t": time.time() - self.t0}); self._beat = time.time()
    async def stop(self):
        await asyncio.sleep(0.15)
        await self.cdp.send("Page.stopScreencast")
        self.len = time.time() - self.t0
        json.dump({"len": self.len, "frames": self.frames, "marks": self.marks}, open(os.path.join(self.dir, "index.json"), "w"))
        await self.cdp.detach()
        return self.len

class Stage:
    def __init__(self, beats): self.dur = {b["id"]: b["dur"] for b in beats}; self.rec = None; self.t = 0
    def beat(self, bid): self.rec.mark(bid); self.t = time.time(); self.bid = bid
    async def at(self, frac):
        """Wait until this fraction of the current line has been spoken."""
        left = self.t + self.dur[self.bid] * frac - time.time()
        if left > 0: await asyncio.sleep(left)
    async def done(self, extra=0.35):
        left = self.t + self.dur[self.bid] + extra - time.time()
        if left > 0: await asyncio.sleep(left)

_pos = {}
async def glide(page, x, y, ms=650):
    """Move the pointer along an eased path."""
    x0, y0 = _pos.get(page, (W * 0.62, H * 0.58)); n = max(8, int(ms / 16))
    for i in range(1, n + 1):
        k = i / n; e = k * k * (3 - 2 * k)
        await page.mouse.move(x0 + (x - x0) * e, y0 + (y - y0) * e); await asyncio.sleep(ms / 1000 / n)
    _pos[page] = (x, y)
async def to(page, locator, ms=650, dx=0, dy=0):
    box = await locator.bounding_box()
    if not box: raise RuntimeError("not on screen: " + str(locator))
    x, y = box["x"] + box["width"] / 2 + dx, box["y"] + box["height"] / 2 + dy
    await glide(page, x, y, ms); return x, y
async def click(page, locator, ms=650, pause=0.18):
    await locator.scroll_into_view_if_needed()
    x, y = await to(page, locator, ms); await asyncio.sleep(pause)
    await page.mouse.down(); await asyncio.sleep(0.07); await page.mouse.up()
async def wheel(page, dy, ms=900):
    n = max(6, int(ms / 16)); acc = 0
    for i in range(1, n + 1):
        k = i / n; e = k * k * (3 - 2 * k); want = dy * e; step = want - acc; acc = want
        await page.mouse.wheel(0, step); await asyncio.sleep(ms / 1000 / n)
async def role(page, text):
    await page.evaluate("t => { try { sessionStorage.__role = t; } catch (e) {} window.__chip && window.__chip(); }", text)
