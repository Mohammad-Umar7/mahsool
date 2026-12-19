import asyncio, json, sys, os, time, argparse, re
sys.path.insert(0, os.path.dirname(__file__))
import lib
from lib import *
from playwright.async_api import async_playwright

ap = argparse.ArgumentParser()
ap.add_argument("--base", default="https://mahsool.vercel.app")
ap.add_argument("--farm", default="mazraat-al-waha")
ap.add_argument("--out", default=".data/video/take")
ap.add_argument("--scenes", default="s1,s2,s3,s4,s5,s6,s7"); ap.add_argument("--nowarm", action="store_true")
A = ap.parse_args()
TOKEN = "demo-voice-" + A.farm
VH = 960
lib.H = VH
NOTE = "عبّيت ثلاثين كرتون سكري، الكرتون كيلو، باثنين وأربعين درهم"
BEATS = json.load(open(".data/video/beats.json", encoding="utf-8"))["beats"]
BY = {b["id"]: b for b in BEATS}
os.makedirs(A.out, exist_ok=True)
STATE_F = os.path.join(A.out, "state.json")
STATE = json.load(open(STATE_F)) if os.path.exists(STATE_F) else {}
def save(): json.dump(STATE, open(STATE_F, "w"), indent=1)
def sentences(bid):
    b = BY[bid]; out = [b["times"][0]]
    for i, tok in enumerate(b["tokens"][:-1]):
        if tok[-1] in ".:?": out.append(b["times"][i + 1])
    return out
def log(*a): print(f"[{time.strftime('%H:%M:%S')}]", *a, flush=True)

class Scene:
    def __init__(self, name, page, role):
        self.name, self.page, self.role = name, page, role
        self.rec = Rec(page, os.path.join(A.out, name)); self.S = Stage(BEATS); self.S.rec = self.rec
    async def __aenter__(self):
        await self.rec.start(); await asyncio.sleep(0.45); return self
    async def __aexit__(self, et, ev, tb):
        n = await self.rec.stop()
        idx = json.load(open(os.path.join(self.rec.dir, "index.json"))); idx["role"] = self.role; idx["ok"] = et is None
        json.dump(idx, open(os.path.join(self.rec.dir, "index.json"), "w"))
        log(self.name, "recorded", round(n, 1), "s,", len(self.rec.frames), "frames", "" if et is None else f"FAILED: {ev}")
    def beat(self, bid):
        self.S.beat(bid); self.rec.marks[-1]["url"] = self.page.url; log("  beat", bid)

async def go(p, url, tries=4):
    for i in range(tries):
        try: await p.goto(url, wait_until="domcontentloaded", timeout=40000); return
        except Exception as e: log("  slow page load, trying again:", url[-50:], type(e).__name__)
    raise RuntimeError("could not load " + url)
HYD = "el => Object.keys(el).some(k => k.startsWith('__reactProps$'))"
async def ready(p, locator=None, tries=4):
    """Wait until the page has its fonts, its scripts are running and nothing is still loading; reload if it broke."""
    loc = locator or p.locator("header a").first
    for i in range(tries):
        try: await p.wait_for_load_state("networkidle", timeout=30000)
        except Exception: pass
        try:
            await loc.first.wait_for(state="attached", timeout=15000)
            for k in range(40):
                ok = await p.evaluate("async () => { await document.fonts.ready; return document.fonts.status === 'loaded' && !document.body.innerText.includes('Application error'); }") and await loc.first.evaluate(HYD)
                if ok: return
                await p.wait_for_timeout(500)
        except Exception as e: log("  ready check:", type(e).__name__)
        log("  page not ready, loading it again:", p.url[-60:]); await p.reload(wait_until="domcontentloaded")
    raise RuntimeError("page never became ready: " + p.url)
async def rest(p):
    """Put a window that is not being filmed on an empty page, so it uses no network or graphics."""
    try: await p.goto("about:blank")
    except Exception: pass
async def warm(visitor, farmer):
    """Load every page once before filming, so nothing is fetched for the first time on camera."""
    t = time.time()
    await go(farmer, f"{A.base}/ar/voice/{TOKEN}"); await ready(farmer, farmer.get_by_role("button", name="اكتب بدل الكلام")); await rest(farmer)
    for path in ("/en", "/en/cart", "/en/checkout", "/en/ops", "/en/order/MH-DEMO5", f"/en/farm/{A.farm}"):
        await go(visitor, A.base + path); await ready(visitor)
    walk = visitor.get_by_role("button", name="Walk the farm"); await walk.click()
    try: await visitor.get_by_text("Welcome to").first.wait_for(state="visible", timeout=30000)
    except Exception: log("  warm-up: the 3D walk did not show its welcome card")
    await visitor.wait_for_timeout(2500); await rest(visitor)
    log("warm-up done in", round(time.time() - t, 1), "s")

async def park(page, x, y):
    await page.mouse.move(x, y); lib._pos[page] = (x, y)

# ---------------------------------------------------------------- scenes
async def s1(visitor, farmer):
    p = visitor
    await rest(farmer); await go(p, A.base + "/en"); await ready(p); await p.wait_for_timeout(3000); await park(p, 1480, 640)
    how = await p.evaluate("document.querySelector('#how').getBoundingClientRect().top + scrollY")
    async with Scene("s1", p, "The problem") as sc:
        sc.beat("b01"); await sc.S.at(0.3); await glide(p, 1180, 560, 2200); await sc.S.done(0.35)
        sc.beat("b02"); await sc.S.at(0.3); await wheel(p, how, 1500); await glide(p, 1320, 300, 900); await sc.S.done(0.5)

async def s2(visitor, farmer):
    p = farmer
    await rest(visitor); await go(p, f"{A.base}/ar/voice/{TOKEN}"); await ready(p, p.get_by_role("button", name="اكتب بدل الكلام")); await p.wait_for_timeout(1500); await park(p, 1000, 560)
    assert await p.get_by_role("button", name="نعم").count() == 0, "an approval is already waiting on this desk"
    async with Scene("s2", p, "The farmer's desk") as sc:
        sc.beat("b03")
        await sc.S.at(0.12); await to(p, p.locator("h1").first, 900)
        await sc.S.at(0.5); await to(p, p.get_by_role("button", name="اضغط وتكلّم"), 800)
        await sc.S.at(0.72); await click(p, p.get_by_role("button", name="اكتب بدل الكلام"), 600)
        await sc.S.done(0.3)
        sc.beat("b04")
        box = p.get_by_placeholder("اكتب اللي كنت بتقوله"); await box.wait_for(state="visible"); await click(p, box, 450)
        spare = sc.S.dur["b04"] * 0.9 - (time.time() - sc.S.t)
        await p.keyboard.type(NOTE, delay=max(25, int(spare * 1000 / len(NOTE))))
        await sc.S.done(0.2)
        await click(p, p.get_by_role("button", name="أرسل"), 420)
        sc.beat("b05"); await asyncio.sleep(0.5); await glide(p, 1030, 470, 1100)
        yes = p.get_by_role("button", name="نعم").first
        t = time.time(); await yes.wait_for(state="visible", timeout=90000); STATE["agent_run_s"] = round(time.time() - t, 1); log("  approval after", STATE["agent_run_s"], "s")
        await sc.S.done(0.35)
        sc.beat("b06")
        card = p.locator("article").filter(has=yes).first
        await sc.S.at(0.08); await to(p, card, 900, dy=-30)
        await sc.S.at(0.55); await to(p, yes, 800)
        await sc.S.done(0.3)
        sc.beat("b07"); await asyncio.sleep(0.25)
        await p.mouse.down(); await asyncio.sleep(0.07); await p.mouse.up()
        await card.wait_for(state="detached", timeout=30000)
        await asyncio.sleep(0.5)
        await click(p, p.locator("aside [role=tablist] button", has_text="الرف"), 700)
        await asyncio.sleep(0.6)
        row = p.locator("aside").get_by_text("سكري").first
        if await row.count(): await row.scroll_into_view_if_needed(); await to(p, row, 800, dx=60)
        await asyncio.sleep(2.2)
    save()

async def s3(visitor, farmer):
    p = visitor
    await rest(farmer); await go(p, f"{A.base}/en/farm/{A.farm}"); await ready(p, p.get_by_role("button", name="Walk the farm")); await p.wait_for_timeout(3500); await park(p, 1250, 430)
    add = p.get_by_role("button", name=re.compile("Add to basket: Sukkari"))
    assert await add.count() == 1, "the Sukkari listing is not on the farm page"
    async with Scene("s3", p, "The visitor") as sc:
        walk = p.get_by_role("button", name="Walk the farm"); leave = p.get_by_role("button", name="Leave the farm")
        sc.beat("b08"); await sc.S.at(0.18); await glide(p, 1020, 360, 1700)
        await sc.S.at(0.6); await click(p, walk, 800)
        await sc.S.done(0.15)
        sc.beat("b09")
        try: await p.get_by_text("Welcome to").first.wait_for(state="visible", timeout=9000)
        except Exception: pass
        await glide(p, 1100, 520, 500)
        await p.keyboard.down("w"); await asyncio.sleep(1.4); await p.keyboard.up("w")
        await click(p, p.get_by_role("button", name=re.compile("Majlis")), 450); await glide(p, 1180, 430, 700); await asyncio.sleep(1.7)
        await click(p, p.get_by_role("button", name=re.compile("Water")), 450); await glide(p, 1120, 400, 700); await asyncio.sleep(1.9)
        await sc.S.done(0.2)
        await click(p, leave, 500); await asyncio.sleep(1.1)
        sc.beat("b10")
        y = await add.evaluate("e => e.getBoundingClientRect().top + scrollY")
        await wheel(p, y - await p.evaluate("scrollY") - 640, 1400); await asyncio.sleep(0.25)
        await to(p, add, 700, dy=-250)
        await sc.S.at(0.72); await click(p, add, 550)
        await sc.S.done(0.35)
        sc.beat("b11")
        await p.evaluate("window.scrollTo({top: Math.max(0, scrollY - 1), behavior: 'instant'})")
        await click(p, p.locator('header a[href="/en/cart"]').first, 500, 0.1); await p.wait_for_url("**/en/cart"); await asyncio.sleep(0.7)
        await click(p, p.locator('main a[href="/en/checkout"]').first, 450, 0.1); await p.wait_for_url("**/en/checkout"); await asyncio.sleep(0.6)
        await click(p, p.locator('input[autocomplete="name"]'), 380, 0.08); await p.keyboard.type("Sara Khalid", delay=20)
        await click(p, p.locator('main input[type="tel"]'), 300, 0.08); await p.keyboard.type("050 123 4567", delay=18)
        await click(p, p.locator('input[autocomplete="street-address"]'), 380, 0.08); await p.keyboard.type("Al Reem Island, Abu Dhabi", delay=18)
        await wheel(p, 210, 550); await asyncio.sleep(0.25)
        await to(p, p.get_by_text("Cash on delivery").first, 450); await asyncio.sleep(0.5)
        send = p.get_by_role("button", name="Send order request"); await to(p, send, 550)
        await sc.S.done(0.2)
        await p.mouse.down(); await asyncio.sleep(0.07); await p.mouse.up()
        await p.wait_for_url("**/en/order/**", timeout=45000)
        STATE["order"] = p.url.split("/order/")[1].split("?")[0]; save(); log("  order", STATE["order"])
        await asyncio.sleep(0.8)
        sc.beat("b12"); await glide(p, 760, 520, 1200); await sc.S.done(1.2)

async def s4(visitor, farmer):
    p = farmer
    await rest(visitor); await go(p, f"{A.base}/ar/voice/{TOKEN}"); await ready(p, p.get_by_role("button", name="اكتب بدل الكلام")); await park(p, 1040, 520)
    yes = p.get_by_role("button", name="نعم").first
    for i in range(12):
        try: await yes.wait_for(state="visible", timeout=7000); break
        except Exception: await p.reload(wait_until="domcontentloaded"); await ready(p, p.get_by_role("button", name="اكتب بدل الكلام"))
    else: raise RuntimeError("the order's approval did not reach the desk")
    await p.wait_for_timeout(1200)
    await p.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)"); await p.wait_for_timeout(900)
    card = p.locator("article").filter(has=yes).first
    box = await yes.bounding_box(); assert box and box["y"] + box["height"] < 700, f"the yes button is still hidden: {box}"
    async with Scene("s4", p, "The farmer's desk") as sc:
        sc.beat("b13")
        order = p.locator("aside").get_by_text(STATE.get("order", "MH-")).first
        await sc.S.at(0.06)
        if await order.count(): await to(p, order, 900, dx=-140, dy=40)
        await sc.S.at(0.42); await to(p, card, 1000, dy=-30)
        await sc.S.at(0.8); await to(p, yes, 800)
        await sc.S.done(0.3)
        sc.beat("b14"); await asyncio.sleep(0.3)
        await p.mouse.down(); await asyncio.sleep(0.07); await p.mouse.up()
        await card.wait_for(state="detached", timeout=30000)
        if await order.count(): await to(p, order, 900, dx=-140, dy=40)
        await sc.S.done(1.0)

async def s5(visitor, farmer):
    p = visitor
    await rest(farmer); await go(p, f"{A.base}/en/order/{STATE['order']}"); await ready(p); await p.wait_for_timeout(1200); await park(p, 1150, 620)
    assert await p.get_by_text("The farm confirmed your order").count(), "the order page does not show confirmed"
    async with Scene("s5", p, "The visitor") as sc:
        sc.beat("b15")
        step = p.get_by_text("Confirmed", exact=False).first
        if await step.count(): await to(p, step, 1000, dx=320, dy=32)
        await sc.S.done(1.4)

async def s6(visitor, farmer):
    p = visitor
    await go(p, A.base + "/en/ops"); await ready(p); await p.wait_for_timeout(1500); await park(p, 1300, 420)
    async with Scene("s6", p, "The agent room") as sc:
        sc.beat("b16"); await sc.S.at(0.1); await wheel(p, 1080, 4200); await glide(p, 900, 500, 900); await sc.S.done(0.5)

CARD_CSS = """
#__card{position:fixed;inset:0;z-index:2147483000;background:radial-gradient(120% 90% at 20% 0%,#17392b 0%,#0d1b15 46%,#08110d 100%);color:#f4f4ef;font-family:var(--font-sans);display:flex;flex-direction:column;justify-content:center;padding:0 210px}
#__card .eye{font:500 23px var(--font-mono);letter-spacing:.2em;text-transform:uppercase;color:#f7be55;margin-bottom:44px}
#__card .row{display:flex;align-items:baseline;gap:34px;margin:19px 0;opacity:0;transform:translateY(22px);transition:opacity .7s cubic-bezier(.16,1,.3,1),transform .7s cubic-bezier(.16,1,.3,1)}
#__card .row.on{opacity:1;transform:none}
#__card .row .n{font:500 25px var(--font-mono);color:#3da57c;width:42px;flex:none}
#__card .row .t{font:600 66px/1.12 var(--font-display);letter-spacing:-.024em}
#__card .row .s{display:block;font:400 30px/1.4 var(--font-sans);color:rgba(244,244,239,.68);letter-spacing:0;margin-top:10px}
#__card .row.next .t{color:#f7be55}
#__card.end{align-items:center;text-align:center;padding:0 120px}
#__card .logo{font:700 150px/1 var(--font-display);letter-spacing:-.03em;opacity:0;transform:scale(.96);transition:all .9s cubic-bezier(.16,1,.3,1)}
#__card .logo span{color:#f7be55;font-weight:500;margin-inline-start:26px}
#__card .tag{font:500 46px/1.3 var(--font-display);margin-top:34px;color:rgba(244,244,239,.92);opacity:0;transition:opacity .9s .35s}
#__card .links{font:500 29px var(--font-mono);margin-top:64px;color:#3da57c;opacity:0;transition:opacity .9s .9s}
#__card .team{font:400 26px var(--font-sans);margin-top:18px;color:rgba(244,244,239,.6);opacity:0;transition:opacity .9s 1.2s}
#__card .fine{position:absolute;bottom:30px;left:0;right:0;font:400 20px var(--font-sans);color:rgba(244,244,239,.42);opacity:0;transition:opacity .9s 1.5s}
#__card.show .logo,#__card.show .tag,#__card.show .links,#__card.show .team,#__card.show .fine{opacity:1;transform:none}
#__cur,#__rip{display:none!important}
"""
CARD_A = """<div class="eye">Where it stands · 19 December 2026</div>
<div class="row"><span class="n">01</span><span class="t">Live at mahsool.vercel.app<span class="s">Everything in this video ran on the live site.</span></span></div>
<div class="row"><span class="n">02</span><span class="t">Tried by two people outside the team</span></div>
<div class="row"><span class="n">03</span><span class="t">Demo farms only<span class="s">No real farm has joined yet.</span></span></div>
<div class="row next"><span class="n">04</span><span class="t">Next: two farms in Liwa<span class="s">Each with a printed QR code on its stall.</span></span></div>"""
CARD_B = """<div class="logo">Mahsool<span>محصول</span></div><div class="tag">So the harvest doesn't end when the festival does.</div>
<div class="links">mahsool.vercel.app &nbsp;·&nbsp; github.com/Mohammad-Umar7/mahsool</div>
<div class="team">Team Last Commit · Tatweer Hackathon, Edition 2 · Track 2: Community</div>
<div class="fine">Narration is an AI voice. The farms shown are demo farms.</div>"""

async def s7(visitor, farmer):
    p = visitor
    await go(p, A.base + "/en"); await ready(p); await p.wait_for_timeout(1500)
    await p.evaluate("""([css, html]) => { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s);
      const c = document.createElement('div'); c.id = '__card'; c.innerHTML = html; document.body.appendChild(c); }""", [CARD_CSS, CARD_A])
    await p.wait_for_timeout(700)
    on = lambda i: p.evaluate("i => document.querySelectorAll('#__card .row')[i].classList.add('on')", i)
    async with Scene("s7", p, "Where it stands") as sc:
        sc.beat("b17"); st = sentences("b17")   # title, live, two people, demo farms
        for i, t in enumerate(st[1:4]):
            left = sc.S.t + t - 0.15 - time.time()
            if left > 0: await asyncio.sleep(left)
            await on(i)
        await sc.S.done(0.3)
        sc.beat("b18"); await asyncio.sleep(0.2); await on(3); await sc.S.done(0.7)
        await p.evaluate("html => { const c = document.querySelector('#__card'); c.style.transition = 'opacity .35s'; c.style.opacity = 0; setTimeout(() => { c.className = 'end'; c.innerHTML = html; c.style.opacity = 1; requestAnimationFrame(() => requestAnimationFrame(() => c.classList.add('show'))); }, 380); }", CARD_B)
        await asyncio.sleep(0.75)
        sc.beat("b19"); await sc.S.done(2.6)

SCENES = {"s1": s1, "s2": s2, "s3": s3, "s4": s4, "s5": s5, "s6": s6, "s7": s7}
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(headless=False, channel="chrome", args=CHROME_ARGS)
        pages = []
        for loc in ("en-GB", "ar-AE"):
            ctx = await b.new_context(viewport={"width": W, "height": VH}, device_scale_factor=1, locale=loc)
            await ctx.add_init_script(INIT_JS); pages.append(await ctx.new_page())
        visitor, farmer = pages
        if not A.nowarm: await warm(visitor, farmer)
        failed = None
        for name in A.scenes.split(","):
            log("scene", name)
            try: await SCENES[name](visitor, farmer)
            except Exception as e:
                failed = name; log("STOPPED at", name, type(e).__name__, str(e)[:300])
                try: await (farmer if name in ("s2", "s4") else visitor).screenshot(path=os.path.join(A.out, f"fail_{name}.jpg"), type="jpeg", quality=60, timeout=15000)
                except Exception: pass
                break
        save(); await b.close()
        print("RESULT:", "failed at " + failed if failed else "all scenes done", json.dumps(STATE))
asyncio.run(main())
