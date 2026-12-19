"""Build the 8-slide pitch deck: HTML -> docs/PITCH_DECK.pdf (+ PNG previews in .data/deck/out)."""
import base64, io, sys
from pathlib import Path
from PIL import Image
import qrcode
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
D = ROOT / ".data" / "deck"
SHOTS = D / "shots"
FONTS = ROOT / ".data" / "video" / "fonts"
OUT = D / "out"; OUT.mkdir(exist_ok=True)

def font(name):
    return "data:font/woff2;base64," + base64.b64encode((FONTS / name).read_bytes()).decode()

def jpg(name, box=None, width=None, q=84):
    im = Image.open(SHOTS / name).convert("RGB")
    if box: im = im.crop(box)
    if width and im.width > width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    b = io.BytesIO(); im.save(b, "JPEG", quality=q, optimize=True)
    return "data:image/jpeg;base64," + base64.b64encode(b.getvalue()).decode()

def qr(url):
    q = qrcode.QRCode(border=1, box_size=12, error_correction=qrcode.constants.ERROR_CORRECT_M)
    q.add_data(url); q.make(fit=True)
    im = q.make_image(fill_color="#0d1b15", back_color="#f3ead7").convert("RGB")
    b = io.BytesIO(); im.save(b, "PNG")
    return "data:image/png;base64," + base64.b64encode(b.getvalue()).decode()

IMG = {
    "HERO": jpg("t083.png", width=1920, q=80),
    "DESK": jpg("t066.png", box=(890, 100, 1660, 628), width=1100),
    "SHOP": jpg("t097.png", box=(740, 215, 1640, 833), width=1100),
    "ORDER": jpg("t129.png", box=(290, 178, 1090, 678), width=1100),
    "ROOM": jpg("t139.png", box=(300, 215, 1310, 846), width=1300, q=86),
    "QR": qr("https://mahsool.vercel.app"),
}

CSS = """
@font-face{font-family:Alexandria;src:url('%(alex_l)s');font-weight:100 900}
@font-face{font-family:Alexandria;src:url('%(alex_a)s');font-weight:100 900;unicode-range:U+0600-06FF,U+0750-077F,U+FB50-FDFF,U+FE70-FEFF}
@font-face{font-family:Readex;src:url('%(read_l)s');font-weight:160 700}
@font-face{font-family:Readex;src:url('%(read_a)s');font-weight:160 700;unicode-range:U+0600-06FF,U+0750-077F,U+FB50-FDFF,U+FE70-FEFF}
@font-face{font-family:Plex;src:url('%(plex)s');font-weight:500}
@page{size:1920px 1080px;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:#0d1b15;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.slide{width:1920px;height:1080px;position:relative;overflow:hidden;break-after:page;page-break-after:always;
  background:radial-gradient(1200px 700px at 88%% -10%%,#1b4431 0%%,rgba(27,68,49,0) 60%%),#0d1b15;
  color:#f3ead7;font-family:Readex,sans-serif;font-weight:300;padding:78px 110px 0}
.kicker{font-family:Plex,monospace;font-weight:500;font-size:19px;letter-spacing:.24em;text-transform:uppercase;color:#f7be55}
h1{font-family:Alexandria,sans-serif;font-weight:700;font-size:62px;line-height:1.1;letter-spacing:-.012em;margin-top:20px;max-width:1560px}
h2{font-family:Alexandria,sans-serif;font-weight:600;font-size:27px;line-height:1.2;color:#f7be55}
p,li{font-size:25px;line-height:1.42}
b,strong{font-weight:600;color:#fff8e8}
.muted{color:#a8b9ac}
.small{font-size:19px;line-height:1.45;color:#a8b9ac}
.foot{position:absolute;left:110px;right:110px;bottom:38px;display:flex;justify-content:space-between;align-items:baseline;
  font-size:17px;color:#8fa295;border-top:1px solid rgba(243,234,215,.13);padding-top:16px}
.foot .brand{font-family:Alexandria,sans-serif;font-weight:600;color:#f3ead7;font-size:19px}
.foot .brand span{color:#f7be55;margin-left:8px}
.foot .n{font-family:Plex,monospace;letter-spacing:.1em}
.grid{display:grid;gap:40px;margin-top:44px}
.panel{background:rgba(23,57,43,.62);border:1px solid rgba(243,234,215,.13);border-radius:22px;padding:30px 34px}
ul{list-style:none}
ul.dots li{position:relative;padding-left:30px;margin-top:14px}
ul.dots li:before{content:"";position:absolute;left:2px;top:.62em;width:10px;height:10px;border-radius:50%%;background:#f7be55}
ul.dots.green li:before{background:#7fc79a}
ol.steps{list-style:none;counter-reset:s}
ol.steps li{counter-increment:s;position:relative;padding-left:62px;margin-top:20px}
ol.steps li:before{content:counter(s);position:absolute;left:0;top:-2px;width:42px;height:42px;border-radius:50%%;background:#f7be55;color:#0d1b15;
  font-family:Alexandria,sans-serif;font-weight:700;font-size:21px;display:flex;align-items:center;justify-content:center}
a{color:#f7be55;text-decoration:none}
.mono{font-family:Plex,monospace;font-weight:500}
.ar{font-family:Readex,sans-serif;direction:rtl;unicode-bidi:isolate}

/* 1 */
.s1{padding:0;background:#0d1b15}
.s1 .bg{position:absolute;inset:0;background:url('%(HERO)s') center/cover}
.s1 .shade{position:absolute;inset:0;background:linear-gradient(90deg,rgba(13,27,21,.96) 0%%,rgba(13,27,21,.86) 42%%,rgba(13,27,21,.30) 78%%,rgba(13,27,21,.10) 100%%),linear-gradient(0deg,rgba(13,27,21,.85) 0%%,rgba(13,27,21,0) 34%%)}
.s1 .in{position:absolute;left:110px;top:104px;width:1100px}
.s1 .name{font-family:Alexandria,sans-serif;font-weight:800;font-size:164px;line-height:1;letter-spacing:-.03em;margin-top:56px;display:flex;align-items:baseline;gap:34px}
.s1 .name .ar{font-weight:700;font-size:118px;color:#f7be55;letter-spacing:0}
.s1 .tag{font-family:Alexandria,sans-serif;font-weight:600;font-size:52px;line-height:1.14;margin-top:44px;max-width:1150px;white-space:nowrap}
.s1 .sub{font-size:29px;color:#cfd9c9;margin-top:22px}
.s1 .links{position:absolute;left:110px;bottom:92px;display:grid;grid-template-columns:auto auto;column-gap:26px;row-gap:10px;font-size:25px;align-items:baseline}
.s1 .links .k{font-family:Plex,monospace;font-size:17px;letter-spacing:.2em;color:#a8b9ac}
.s1 .team{position:absolute;right:110px;bottom:92px;text-align:right;font-size:22px;color:#e9e0cc;text-shadow:0 1px 12px rgba(0,0,0,.6)}
.s1 .team b{display:block;font-family:Alexandria,sans-serif;font-size:30px}
.s1 .credit{position:absolute;right:110px;bottom:40px;font-size:15px;color:#c8d2c4;text-shadow:0 1px 8px rgba(0,0,0,.7)}

/* 2 */
.s2 .grid{grid-template-columns:560px 1fr;gap:64px}
.stat{padding:28px 0 26px;border-bottom:1px solid rgba(243,234,215,.14)}
.stat:first-child{padding-top:4px}
.stat .num{font-family:Alexandria,sans-serif;font-weight:800;font-size:104px;line-height:1;color:#f7be55;letter-spacing:-.02em}
.stat .lab{font-size:25px;color:#dfe6d8;margin-top:8px}
.pt{margin-top:38px}
.s2 p{font-size:28px}
.s2 h2{font-size:31px}
.pt:first-child{margin-top:0}
.pt h2{margin-bottom:8px}
.note{margin-top:44px;padding:22px 28px;border-left:4px solid #f7be55;background:rgba(247,190,85,.08);border-radius:0 14px 14px 0;font-size:23px;line-height:1.4;color:#e9e0cc}

/* 3 */
.s3 .grid{grid-template-columns:repeat(3,1fr);gap:36px;margin-top:38px}
.card{background:rgba(23,57,43,.62);border:1px solid rgba(243,234,215,.13);border-radius:24px;overflow:hidden}
.card .im{height:338px;background-size:cover;background-position:center;border-bottom:1px solid rgba(243,234,215,.13)}
.card .tx{padding:24px 28px 26px}
.card .step{font-family:Plex,monospace;font-size:17px;letter-spacing:.2em;color:#f7be55}
.card h2{color:#fff8e8;font-size:28px;margin:8px 0 10px}
.card p{font-size:22px;line-height:1.42;color:#dfe6d8}
.card .q{display:block;font-size:22px;color:#f7be55;margin-bottom:8px;line-height:1.5}
.cap{margin-top:20px;font-size:17px;color:#8fa295}

/* 4 */
.s4 .grid{grid-template-columns:1fr 800px;gap:48px;margin-top:36px}
.agents{width:100%%;border-collapse:collapse}
.agents td{padding:17px 0;border-bottom:1px solid rgba(243,234,215,.13);vertical-align:top;font-size:23px;line-height:1.38}
.agents tr:last-child td{border-bottom:0}
.agents td.a{width:190px;font-family:Alexandria,sans-serif;font-weight:700;font-size:27px;color:#f7be55;padding-right:18px}
.agents td.a small{display:block;font-family:Plex,monospace;font-weight:500;font-size:14px;letter-spacing:.14em;color:#8fa295;margin-top:3px;text-transform:uppercase}
.rules li{font-size:21.5px;margin-top:10px}
.room{margin-top:20px;border-radius:16px;overflow:hidden;border:1px solid rgba(243,234,215,.2);height:300px;background:url('%(ROOM)s') top left/cover}
.tech{margin-top:22px;font-family:Plex,monospace;font-size:17px;letter-spacing:.04em;color:#a8b9ac}

/* 5 */
.s5 .grid{grid-template-columns:1fr 1fr;gap:44px;margin-top:36px}
.s5 li{font-size:25px}
.s5 .panel{padding:34px 38px 38px}
.s5 ul.dots li{margin-top:20px}
.s5 ol.steps li{margin-top:20px;padding-left:56px}
.s5 ol.steps li:before{width:38px;height:38px;font-size:19px}

/* 6 */
.s6 .grid{grid-template-columns:1fr 1fr 1fr;gap:32px;margin-top:36px}
.s6 li{font-size:24px;margin-top:16px}
.s6 .panel{padding:32px 32px 34px}
.s6 .warn{border:2px solid rgba(247,190,85,.75);background:rgba(247,190,85,.07)}
.s6 .foot2{margin-top:18px;padding-top:16px;border-top:1px solid rgba(243,234,215,.13);font-size:20.5px;line-height:1.45;color:#c5d0c2}

/* 7 */
.s7 .grid{grid-template-columns:1fr 1fr;gap:44px;margin-top:36px}
.s7 li{font-size:25.5px;margin-top:19px}
.s7 .panel{padding:34px 38px 40px}
.s7 .tagl{font-size:18px;color:#8fa295;margin-top:6px}

/* 8 */
.s8 .grid{grid-template-columns:1fr 1fr 470px;gap:34px;margin-top:38px}
.s8 li{font-size:23.5px}
.s8 .ask{margin-top:22px;padding:20px 24px;border-radius:16px;background:#f7be55;color:#0d1b15;font-size:23px;line-height:1.38;font-weight:400}
.s8 .ask b{color:#0d1b15;font-family:Alexandria,sans-serif;font-weight:700;display:block;margin-bottom:4px}
.s8 .qr{width:210px;height:210px;border-radius:14px;display:block;margin-bottom:18px}
.s8 .lk{font-size:19.5px;line-height:1.3;margin-top:14px;white-space:nowrap}
.s8 .lk .k{display:block;font-family:Plex,monospace;font-size:14px;letter-spacing:.2em;color:#8fa295;margin-bottom:2px}
.close{position:absolute;left:110px;bottom:104px;font-family:Alexandria,sans-serif;font-weight:600;font-size:30px;color:#f3ead7}
.close span{color:#f7be55}
"""

FOOT = """<div class="foot"><div><span class="brand">Mahsool<span class="ar">محصول</span></span>
&nbsp;&nbsp;·&nbsp;&nbsp;Team Last Commit&nbsp;&nbsp;·&nbsp;&nbsp;Tatweer Hackathon, Edition 2&nbsp;&nbsp;·&nbsp;&nbsp;Track 2: Community</div><div class="n">%d / 8</div></div>"""

SLIDES = [
# 1
"""<section class="slide s1"><div class="bg"></div><div class="shade"></div>
<div class="in">
  <div class="kicker">Tatweer Hackathon · Edition 2 · Track 2: Community</div>
  <div class="name">Mahsool <span class="ar">محصول</span></div>
  <div class="tag">A shop a Liwa date farmer runs by voice.</div>
  <div class="sub">So the harvest doesn't end when the festival does.</div>
</div>
<div class="links">
  <span class="k">LIVE</span><a href="https://mahsool.vercel.app">mahsool.vercel.app</a>
  <span class="k">VIDEO</span><a href="https://youtu.be/_bunTcTWbCY">youtu.be/_bunTcTWbCY</a>
  <span class="k">CODE</span><a href="https://github.com/Mohammad-Umar7/mahsool">github.com/Mohammad-Umar7/mahsool</a>
</div>
<div class="team"><b>Team Last Commit</b>Pitch deck · 19 December 2026</div>
<div class="credit">Picture: the 3D farm on the live site, drawn by code. It is a stylised scene, not a real farm.</div>
</section>""",
# 2
"""<section class="slide s2">
<div class="kicker">The problem</div>
<h1>A visitor buys once. Then the sale ends.</h1>
<div class="grid">
  <div>
    <div class="stat"><div class="num">≈ 80,000</div><div class="lab">visitors at the 22nd Liwa Dates Festival, 14 to 23 July 2026</div></div>
    <div class="stat"><div class="num">465+</div><div class="lab">Emirati farmers took part</div></div>
    <div class="stat"><div class="num">97</div><div class="lab">outlets in its Rutab Market</div></div>
    <div class="small" style="margin-top:16px">Source: <a href="https://www.mediaoffice.abudhabi/en/arts-culture/22nd-liwa-dates-festival-attracts-record-breaking-participation-and-visitor-numbers/">Abu Dhabi Media Office</a>, July 2026</div>
  </div>
  <div>
    <div class="pt"><h2>Selling is face to face</h2><p>Family date farms in Liwa sell at festival stalls and at the farm gate.</p></div>
    <div class="pt"><h2>Then the visitor drives home</h2><p>After that the farm cannot reach them, and they cannot buy from that farm again. The income stays seasonal.</p></div>
    <div class="pt"><h2>Online shops ask for a shopkeeper</h2><p>Photos, forms, stock counts, order screens. That takes time and skills a small family farm often does not have.</p></div>
    <div class="note">What we do not know yet: how many of those visitors would order again. We have not measured it.</div>
  </div>
</div>
%(F2)s</section>""",
# 3
"""<section class="slide s3">
<div class="kicker">The idea</div>
<h1>The farmer talks. Agents run the shop. Nothing happens without his yes.</h1>
<div class="grid">
  <div class="card"><div class="im" style="background-image:url('%(DESK)s')"></div><div class="tx">
    <div class="step">1 · THE FARMER</div><h2>He says, or types, what he packed</h2>
    <p><span class="q ar">«عبّيت ثلاثين كرتون سكري، الكرتون كيلو، باثنين وأربعين درهم»</span>The agents draft the listing in Arabic and English and ask him. He taps yes, and it is on sale.</p></div></div>
  <div class="card"><div class="im" style="background-image:url('%(SHOP)s')"></div><div class="tx">
    <div class="step">2 · THE VISITOR</div><h2>They scan the QR code on the stall</h2>
    <p>It opens that farm's page, in Arabic or English: the family's story, a 3D farm to walk through, and today's shelf with prices in dirhams.</p></div></div>
  <div class="card"><div class="im" style="background-image:url('%(ORDER)s')"></div><div class="tx">
    <div class="step">3 · AFTER THE FESTIVAL</div><h2>They order again from home</h2>
    <p>Cash on delivery or bank transfer. No card details and no account. The farmer accepts the order on his desk, and the visitor's page follows it.</p></div></div>
</div>
<div class="cap">Screens from the live site, recorded on 19 December 2026 on a demo farm. The product pictures are AI illustrations and the shop says so.</div>
%(F3)s</section>""",
# 4
"""<section class="slide s4">
<div class="kicker">How it works</div>
<h1>Five agents share the work. The rules are code, not prompts.</h1>
<div class="grid">
  <div>
    <table class="agents">
      <tr><td class="a">Majlis<small>the router</small></td><td>Hears every note and every event, hands each job to the right agent, and answers the farmer.</td></tr>
      <tr><td class="a">Tajir<small>listings</small></td><td>Names in two languages, price, stock. Drafts freely. Publishing and big price moves wait for a yes.</td></tr>
      <tr><td class="a">Mandoob<small>orders</small></td><td>Orders and visit requests. Moves an order only on the farmer's word.</td></tr>
      <tr><td class="a">Mawsim<small>harvest news</small></td><td>Drafts the message that brings past visitors back. The farmer approves every send.</td></tr>
      <tr><td class="a">Mudheef<small>for visitors</small></td><td>Answers visitors and suggests a basket or a visit. Every tool it holds is read-only.</td></tr>
    </table>
    <div class="tech">Claude API (claude-sonnet-5-5) · our own small agent runtime · Next.js · Postgres · 94 automated tests</div>
  </div>
  <div>
    <div class="panel" style="padding:24px 30px 26px">
      <h2>Checked in code on every tool call</h2>
      <ul class="dots rules">
        <li>Nothing goes on sale without the farmer's yes.</li>
        <li>A live price moves up to 25% on his word. More is asked again.</li>
        <li>Harvest messages go only to people who ticked the box, at most once every 7 days.</li>
        <li>The model never sees a phone number, an email or an address.</li>
      </ul>
    </div>
    <div class="room"></div>
    <div class="cap" style="margin-top:10px">The public agent room on the live site: the order from the demo video, step by step.</div>
  </div>
</div>
%(F4)s</section>""",
# 5
"""<section class="slide s5">
<div class="kicker">What already exists</div>
<h1>Buying dates online is easy. Buying from the family who grew them is not.</h1>
<div class="grid">
  <div class="panel">
    <h2>What we found</h2>
    <div class="small" style="margin-top:4px">A desk search on 6 December 2026, not a market study.</div>
    <ul class="dots">
      <li>Delivery apps and marketplaces list date brands and supermarkets. We found no place to order from a particular Liwa farm.</li>
      <li>The festivals bring farmer and buyer together in person. We found no festival channel for buying from the same farm afterwards, and could not confirm that none exists.</li>
      <li>An online date auction for Emirati farmers was reported in 2022. It sells a harvest in bulk to trade buyers.</li>
      <li>Shop builders such as Shopify, Zid and Salla assume someone who fills in forms and manages stock on a screen.</li>
    </ul>
  </div>
  <div class="panel">
    <h2>What is new here</h2>
    <ol class="steps">
      <li><b>The farmer's whole interface is his voice.</b> No listing form, no stock screen, no login.</li>
      <li><b>Approval is part of the system.</b> Publishing, big price changes and messages to many people wait for his yes.</li>
      <li><b>The stall is the front door.</b> Orders remember that they came from its QR code.</li>
      <li><b>Coming back is by consent,</b> and the farmer approves every message.</li>
      <li><b>Everything the agents do is public,</b> step by step.</li>
      <li><b>Made for Liwa:</b> Gulf Arabic first, its date varieties, a farm you can walk.</li>
    </ol>
  </div>
</div>
<div class="cap">Sources and links: docs/EXISTING_SOLUTIONS.md in the repository.</div>
%(F5)s</section>""",
# 6
"""<section class="slide s6">
<div class="kicker">Proof</div>
<h1>What works today, who tried it, and what we have not proved.</h1>
<div class="grid">
  <div class="panel">
    <h2>Working on the live link</h2>
    <ul class="dots green">
      <li>The shop, checkout and order tracking, kept in a database</li>
      <li>The farmer's desk, with a yes or no on everything the agents prepare</li>
      <li>Stall QR codes, farmers' own photos, and a page to add a real farm</li>
      <li>94 automated tests</li>
    </ul>
    <div class="foot2">In the demo video, recorded on the live site on 19 December: an Arabic note became a listing after a yes, and order MH-ZVFBN was placed, accepted on the desk and confirmed. The agents answered in 14 seconds.</div>
  </div>
  <div class="panel">
    <h2>Two people outside the team</h2>
    <ul class="dots green">
      <li>An electrical engineer, 25, and a software engineer, 24.</li>
      <li>They asked for seasonal crops, live translation between farm and visitor, and a way to see that a price is fair.</li>
      <li>One said the 3D farm would help him decide whether to make the trip, and that a visit should be cheap.</li>
    </ul>
    <div class="foot2">None of what they asked for is built yet. The record is in docs/USER_TESTS.md.</div>
  </div>
  <div class="panel warn">
    <h2>Not proved</h2>
    <ul class="dots">
      <li><b>No real farm has joined.</b> The farms on the site are demo farms and are labelled as demo.</li>
      <li><b>No farmer has tried it.</b></li>
      <li><b>Neither tester placed an order.</b></li>
      <li><b>Speaking the note on a farmer's own phone is not tested.</b> In the video the note is typed.</li>
    </ul>
  </div>
</div>
%(F6)s</section>""",
# 7
"""<section class="slide s7">
<div class="kicker">Impact on Al Dhafra · Sustainability</div>
<h1>One stall visit becomes a customer the farm can reach.</h1>
<div class="grid">
  <div class="panel">
    <h2>What should change for a farm family</h2>
    <div class="tagl">What we expect. None of it is measured yet.</div>
    <ul class="dots">
      <li>A festival sale can repeat: the visitor can order again from the same farm, from home.</li>
      <li>Nothing new to learn. The farmer talks in Gulf Arabic, as he already does.</li>
      <li>The farm can see what the stall was worth, because orders remember the QR code they came from.</li>
      <li>When the next harvest is packed, visitors who asked can be told, and can ask to visit the farm in Liwa.</li>
      <li>The same shop fits home producers of date syrup, honey and palm-frond crafts.</li>
    </ul>
  </div>
  <div class="panel">
    <h2>What keeps it running</h2>
    <div class="tagl">As it stands on 19 December 2026.</div>
    <ul class="dots">
      <li><b>Free for a farm.</b> No fee and no commission. Mahsool handles no money: the customer pays the farm.</li>
      <li><b>Hosting is on free plans today</b> (Vercel and Neon Postgres).</li>
      <li><b>The model is the cost that grows with use.</b> An agent run in the demo video used about 6,000 to 7,000 tokens.</li>
      <li><b>If the model is off, the shop still sells.</b> The agents say they are offline.</li>
      <li><b>Open source,</b> MIT licence. A new farm is added from one page.</li>
      <li><b>Not settled:</b> who pays the model bill once real farms use it.</li>
    </ul>
  </div>
</div>
%(F7)s</section>""",
# 8
"""<section class="slide s8">
<div class="kicker">Next</div>
<h1>Two farms in Liwa, each with a printed QR code on its stall.</h1>
<div class="grid">
  <div class="panel">
    <h2>The next four steps</h2>
    <ol class="steps">
      <li>Bring on two family farms from the Liwa crescent, through people the team knows.</li>
      <li>Sit beside each farmer for his first voice note, on his own phone.</li>
      <li>Print the stall QR code and count the orders that come from it.</li>
      <li>Send the first harvest message to visitors who ticked the box, after the farmer's yes.</li>
    </ol>
  </div>
  <div>
    <div class="panel">
      <h2>What will count as proof</h2>
      <ul class="dots green">
        <li>A Liwa farmer sends a voice note and his listing goes live.</li>
        <li>A real person orders, and the farmer accepts on his desk.</li>
        <li>A visitor asks for harvest news, with their consent stored.</li>
      </ul>
    </div>
    <div class="ask"><b>What would help us most</b>An introduction to two family farms or stall holders in Al Dhafra.</div>
  </div>
  <div class="panel">
    <img class="qr" src="%(QR)s" alt="QR code for mahsool.vercel.app">
    <div class="lk"><span class="k">LIVE</span><a href="https://mahsool.vercel.app">mahsool.vercel.app</a></div>
    <div class="lk"><span class="k">VIDEO · 2:47</span><a href="https://youtu.be/_bunTcTWbCY">youtu.be/_bunTcTWbCY</a></div>
    <div class="lk"><span class="k">CODE</span><a href="https://github.com/Mohammad-Umar7/mahsool">github.com/Mohammad-Umar7/mahsool</a></div>
  </div>
</div>
<div class="close">Mahsool. <span>So the harvest doesn't end when the festival does.</span></div>
%(F8)s</section>""",
]

def main():
    vals = dict(IMG)
    vals.update(alex_l=font("alexandria-latin-wght-normal.woff2"), alex_a=font("alexandria-arabic-wght-normal.woff2"),
                read_l=font("readex-pro-latin-wght-normal.woff2"), read_a=font("readex-pro-arabic-wght-normal.woff2"),
                plex=font("ibm-plex-mono-latin-500-normal.woff2"))
    for i in range(2, 9): vals["F%d" % i] = FOOT % i
    body = "\n".join(s.replace("%", "%%").replace("%%(", "%(") % vals if "%(" in s else s for s in SLIDES)
    html = "<!doctype html><html lang='en'><head><meta charset='utf-8'><title>Mahsool: pitch deck</title><style>" + (CSS % vals) + "</style></head><body>" + body + "</body></html>"
    (D / "deck.html").write_text(html, encoding="utf-8")
    pdf = ROOT / "docs" / "PITCH_DECK.pdf"
    with sync_playwright() as p:
        b = p.chromium.launch(channel="chrome", headless=True)
        pg = b.new_page(viewport={"width": 1920, "height": 1080})
        failed = []
        pg.on("requestfailed", lambda r: failed.append(r.url[:80]))
        pg.goto((D / "deck.html").as_uri()); pg.wait_for_load_state("networkidle")
        pg.evaluate("document.fonts.ready")
        bad = pg.evaluate("[...document.fonts].filter(f => f.status !== 'loaded' && f.status !== 'unloaded').map(f => f.family + ':' + f.status)")
        over = pg.evaluate("""[...document.querySelectorAll('.slide')].map((s, i) => { const foot = s.querySelector('.foot'); const lim = foot ? foot.getBoundingClientRect().top - s.getBoundingClientRect().top : 1080;
            let worst = 0; s.querySelectorAll('.grid, .cap, .close, .in').forEach(e => { const r = e.getBoundingClientRect(); worst = Math.max(worst, r.bottom - s.getBoundingClientRect().top); });
            return {slide: i + 1, bottom: Math.round(worst), limit: Math.round(lim)}; })""")
        for i, el in enumerate(pg.query_selector_all(".slide"), 1):
            el.screenshot(path=str(OUT / ("slide%d.png" % i)))
        pg.pdf(path=str(pdf), width="1920px", height="1080px", print_background=True, prefer_css_page_size=True)
        b.close()
    print("fonts not loaded:", bad, "| failed:", failed)
    for o in over: print(o, "OVERFLOW" if o["bottom"] > o["limit"] - 8 else "")
    print("pdf", pdf.stat().st_size)

if __name__ == "__main__":
    sys.exit(main())
