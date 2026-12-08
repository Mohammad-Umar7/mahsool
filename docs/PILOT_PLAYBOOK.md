# Pilot playbook

Proof is 30 of the 100 points, and Milestone 3 on **15 December** is pass or
fail: a working core, tested with at least two real people. This is how we get
there. Nothing in this file has happened yet; it is the plan.

## What counts as proof

In order of weight:

1. A real Liwa farmer sends a voice note and his listing goes live.
2. A real person orders from that farm, and the farmer accepts the order on his desk.
3. A visitor who ticked "tell me about the next harvest" exists in the database with their consent text.
4. A short message or letter from the farm saying they took part (the partnership bonus, up to 10 points).

The host page (`/en/host`) counts real farms, real orders and where the orders
came from, separately from demo data. A screenshot of that page on 15 December
is the evidence, so the numbers have to be true.

## Who to ask

- Family date farms in the Liwa crescent (Mezaira'a, Hameem and the villages between).
- Families who take a stall at the date festivals in Al Dhafra.
- Home producers of dibs (date syrup), honey and palm-frond crafts.

Start with people the team already knows: relatives, classmates from Al Dhafra,
a lecturer with family there. A warm introduction beats a cold message. Then
farms that already sell on Instagram or WhatsApp, because they already answer messages.

Two farms are enough for the milestone. Five would be a strong final.

## What to say

Short, in Arabic, by voice note if possible. For example:

> السلام عليكم. نحن طلاب جامعة نشارك في هاكاثون «تطوير» لمنطقة الظفرة. سوّينا
> خدمة مجانية لمزارع التمر: ترسل رسالة صوتية بما عندك وسعره، ويجهّز لك النظام
> صفحة للمزرعة يطلب منها الزوار بعد المهرجان. ما تحتاج تطبيق ولا تسجيل. نبغي
> نجرّبها مع مزرعتين من ليوا هذا الأسبوع، وتأخذ منك عشر دقائق. تسمح لنا؟

In English: we are students in the Tatweer hackathon for Al Dhafra; we made a
free service for date farms; you send a voice note with what you have and the
price, and it prepares a farm page visitors can order from after the festival;
no app, no sign-up; we want to try it with two Liwa farms this week; it takes ten minutes.

Be straight about three things if asked: it is a student project, it is free,
and it does not take payments (the customer pays the farm directly).

## Bringing a farm on (about ten minutes)

1. Open `/en/host` and sign in with the passcode.
2. **Bring a farm on:** farm name in Arabic and English, village, how the farmer
   is addressed (for example «بو راشد»), his phone (kept private), delivery fee.
3. Copy **the farmer's link** and send it to him, and only to him. Whoever holds
   that link speaks for the farm.
4. On the phone with him, or beside him: he opens the link, presses the
   microphone and says what he has. For example: «عندي أربعين كرتون خلاص، الكرتون بستين درهم».
5. He hears what the agent prepared and taps **نعم**. The listing is live.
6. Ask him to open **الرف** (Shelf) and tap the picture beside a listing to add
   his own photo, and one of the farm. It is optional. Until he does, the shop
   shows an illustration, and says that it is one.
7. Open **Stall QR**, save the SVG and send it to him to print for his table or his WhatsApp status.

If the microphone does not work on his phone, he can type the same sentence.

## The test with real people

For each person, write down who they are (farmer or visitor), what they were
asked to do, whether they managed without help, how long it took, and one
sentence they said. Ask before recording a screen or a voice, and before using a name.

**Farmer (at least one):**
- Add a product by voice.
- Change a price or a stock count by voice.
- Accept an order.

**Visitor (at least one, not on the team):**
- Open the farm from the QR code.
- Walk the 3D farm for a minute.
- Place an order for pickup or delivery.
- Tick "tell me when the next harvest is ready".

What we want to learn, honestly: where the agent misheard Gulf Arabic, what the
farmer expected that it did not do, and whether the visitor trusted the page enough to order.

## If something goes wrong

- **The agent misunderstands a voice note.** Nothing is published without a
  yes, so the farmer says "no" and repeats it, or types it. Note the sentence;
  it becomes a new eval scenario.
- **A farmer changes his mind.** Remove the farm's listings at his word and
  delete his data. He owes us nothing.
- **Nobody replies by 12 December.** Widen the ask to any Al Dhafra family
  business that sells to visitors (honey, crafts), which the track brief also covers.
- **We cannot reach a real farmer at all.** Then we say so in the submission.
  We do not present a demo farm, a teammate or a relative playing a farmer as a real one.

## Care with people's data

- Only collect what the order needs: a name, a phone number, an address for delivery.
- Consent text is stored with every follow; every message has an unsubscribe link.
- Farmers' and customers' details never reach the model or the public agent room.
- Delete anyone's data when they ask.
- A farmer's photo is cleaned of its location data before it is stored, but
  nobody checks what it shows. Look at a new farm's shop after he adds photos:
  no faces of people who did not agree, no car plates, no documents.

## Partnership proof

Ask one farm, or a local body that knows the farms, for two or three lines by
message, email or letter: who they are, that they tried Mahsool with us, and
the date. A photo of the QR code on a real stall table is worth more than a paragraph.
