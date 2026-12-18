"""
Builds the anonymous personas for the simulated surveys of Liwa Waterline and
Mahsool, from a fixed seed so the same people come out every time.

    python make_personas.py <folder>

writes liwa_personas.json and mahsool_personas.json into <folder>. These are
made-up people for a rehearsal, not real respondents.
"""
import json, random, sys
random.seed(20261218)

def build(spec, prefix):
    people = []
    for seg, label, n, ages, langs, phone, situations in spec:
        for i in range(n):
            lang = random.choice(langs)
            people.append({
                "segment": seg,
                "who": label,
                "age": random.randint(*ages),
                "first_language": lang[0],
                "reads": lang[1],
                "phone_skill": random.choices(["low", "medium", "high"], weights=phone)[0],
                "situation": random.choice(situations),
            })
    random.shuffle(people)
    for i, p in enumerate(people, 1):
        p["id"] = f"{prefix}{i:02d}"
    return people

AR = ("Arabic (Emirati)", "Arabic")
liwa = [
  ("owner", "Liwa date-farm owner, Emirati, decides on watering", 10, (35, 65), [AR, AR, ("Arabic (Emirati)", "Arabic and English")], (2, 5, 3),
   ["owns about 300 palms on 3 blocks, visits the farm on weekends", "lives in Abu Dhabi, the farm is run by two workers", "worried the well water is getting saltier", "pays for diesel and pump repairs, wants fewer hours", "inherited the farm, trusts the old routine"]),
  ("owner_elder", "Older Liwa farm owner, 60+, little phone use", 4, (60, 78), [AR], (7, 3, 0),
   ["his son handles WhatsApp for him", "has watered by habit for 40 years", "reads Arabic slowly, prefers voice notes"]),
  ("operator_ur", "Pump operator on a Liwa farm, from Pakistan, speaks Urdu", 8, (24, 55), [("Urdu", "Urdu, a little English"), ("Punjabi", "Urdu"), ("Urdu", "Urdu")], (3, 6, 1),
   ["opens and closes the valves alone every morning", "has a cheap Android phone with WhatsApp", "walks the rows to check the basins", "gets orders from the owner by voice note"]),
  ("operator_other", "Pump operator on a Liwa farm, not an Urdu or Arabic reader", 6, (22, 50), [("Pashto", "Pashto, some spoken Urdu"), ("Bengali", "Bengali"), ("Malayalam", "Malayalam, some English"), ("Hindi", "Hindi, some spoken Urdu")], (4, 5, 1),
   ["new on the farm, the owner speaks to him in broken Arabic", "can read numbers and the clock, little else", "shares a phone with another worker", "has worked on three farms in Liwa"]),
  ("manager", "Farm manager or agronomist on a larger Liwa farm", 5, (28, 55), [("Arabic (Egyptian)", "Arabic and English"), ("Arabic (Sudanese)", "Arabic and English"), ("Urdu", "Urdu and English"), ("English", "English")], (0, 3, 7),
   ["manages 2,000 palms and 6 workers", "already uses soil moisture probes on one block", "reports water use to the owner monthly"]),
  ("family", "Young family member who handles the farm's phone and WhatsApp", 6, (18, 30), [("Arabic (Emirati)", "Arabic and English")], (0, 2, 8),
   ["sends the workers their instructions for his father", "studies in Abu Dhabi, helps on weekends", "set up the farm's WhatsApp group"]),
  ("extension", "Agriculture extension or municipality staff in Al Dhafra", 4, (30, 55), [("Arabic (Emirati)", "Arabic and English"), ("Arabic (Jordanian)", "Arabic and English")], (0, 3, 7),
   ["visits farms about water use and salinity", "runs awareness sessions for farm owners", "needs evidence before recommending a tool"]),
  ("oasis", "Caretaker or regular user of a falaj-fed oasis in Al Ain, not a Liwa pump farm", 3, (40, 70), [AR, ("Urdu", "Urdu")], (5, 4, 1),
   ["sees the falaj opened and closed by an operator", "the water arrives by channel, not a pump", "helps at the mosque next to the oasis"]),
  ("student", "University student in agriculture, environment or engineering", 4, (19, 25), [("Arabic (Emirati)", "Arabic and English"), ("English", "English")], (0, 1, 9),
   ["did a course project on groundwater", "family has a small farm in Liwa", "interested in AI and sustainability"]),
]
mahsool = [
  ("visitor_uae", "Emirati visitor from Abu Dhabi or Dubai who buys dates for the family", 12, (22, 65), [AR, ("Arabic (Emirati)", "Arabic and English")], (1, 4, 5),
   ["visits the Liwa Date Festival every year", "buys Khalas in bulk for Ramadan", "wants to buy from the same farm again", "takes the family to farms in winter"]),
  ("visitor_expat", "Expat resident in the UAE", 10, (25, 55), [("English", "English"), ("Arabic (Egyptian)", "Arabic and English"), ("Hindi", "English"), ("Malayalam", "English"), ("Urdu", "Urdu and English"), ("Tagalog", "English")], (0, 4, 6),
   ["buys dates as gifts for colleagues", "has never been to Liwa", "shops online for most things", "worried about paying too much as a foreigner"]),
  ("tourist", "Tourist at the Liwa Date Festival", 4, (25, 60), [("English", "English"), ("German", "German and English"), ("Russian", "Russian, little English"), ("Chinese (Mandarin)", "Chinese, little English")], (0, 4, 6),
   ["in the UAE for one week", "wants an authentic farm visit", "cannot carry much luggage home"]),
  ("farmer", "Family date-farm owner in Liwa who sells at the festival", 8, (35, 70), [AR], (4, 4, 2),
   ["sells 2 tonnes a season, mostly at the stall", "his workers pack the boxes", "has never sold online", "a buyer once asked for a delivery he could not arrange"]),
  ("producer", "Home producer of dibs, sweets or palm crafts, from a farm family", 5, (25, 60), [AR, ("Arabic (Emirati)", "Arabic and English")], (2, 5, 3),
   ["makes dibs and maamoul at home", "weaves palm-frond baskets", "sells through Instagram and family contacts"]),
  ("family_helper", "Young family member who would run the farm's phone", 4, (17, 28), [("Arabic (Emirati)", "Arabic and English")], (0, 2, 8),
   ["answers WhatsApp for his father's farm", "studies business at university"]),
  ("stall", "Festival stall worker selling for a farm", 3, (22, 45), [("Urdu", "Urdu"), ("Arabic (Sudanese)", "Arabic"), ("Bengali", "Bengali, some spoken Arabic")], (3, 6, 1),
   ["stands at the stall 12 hours a day", "is asked by visitors if they can order later"]),
  ("gift_buyer", "Office or corporate buyer ordering date gift boxes", 4, (28, 50), [("English", "English"), ("Arabic (Emirati)", "Arabic and English")], (0, 3, 7),
   ["orders 50 to 200 gift boxes before Eid", "needs an invoice and delivery to an office", "compares prices between suppliers"]),
]
json.dump(build(liwa, "L"), open(sys.argv[1] + "/liwa_personas.json", "w", encoding="utf8"), ensure_ascii=False, indent=1)
json.dump(build(mahsool, "M"), open(sys.argv[1] + "/mahsool_personas.json", "w", encoding="utf8"), ensure_ascii=False, indent=1)
