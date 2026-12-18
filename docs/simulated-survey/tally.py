"""Tally simulated survey answers into Markdown tables. Usage: tally.py personas.json answers.json liwa|mahsool"""
import json, sys, collections

personas = {p["id"]: p for p in json.load(open(sys.argv[1], encoding="utf8"))}
answers = json.load(open(sys.argv[2], encoding="utf8"))
project = sys.argv[3]

if project == "liwa":
    Q = [("q1_understand", "I understood what to do"), ("q2_trust", "I trust the minutes it gives"),
         ("q3_language", "The language worked for me"), ("q4_effort", "Less effort than now"),
         ("q5_recommend", "I would tell another farm")]
    YES = "would_try"
    YES_Q = "Would use it on one block for a week"
else:
    Q = [("q1_ease", "Easy to find what I needed and finish"), ("q2_price_trust", "I trust the prices are fair"),
         ("q3_language", "The language worked for me"), ("q4_value", "Would buy again this way / would bring sales"),
         ("q5_trust", "Trust the order and my details / the farmer's yes rule")]
    YES = "would_use"
    YES_Q = "Would use it this season"

ids = [a["id"] for a in answers]
assert len(ids) == 50 and len(set(ids)) == 50, (len(ids), len(set(ids)))
for a in answers:
    assert a["id"] in personas
    a["segment"] = personas[a["id"]]["segment"]
    for k, _ in Q:
        assert isinstance(a[k], int) and 1 <= a[k] <= 5, (a["id"], k, a[k])
    assert a["task"] in ("done", "partly", "failed"), a["id"]
    assert a[YES] in ("yes", "maybe", "no"), a["id"]

segments = list(dict.fromkeys(personas[i]["segment"] for i in sorted(personas)))
order = sorted(set(segments), key=lambda s: -sum(1 for a in answers if a["segment"] == s))
label = {p["segment"]: p["who"] for p in personas.values()}
mean = lambda xs: sum(xs) / len(xs)
out = []

out.append("| Who | People |\n|---|---:|")
for s in order:
    out.append(f"| {label[s]} | {sum(1 for a in answers if a['segment']==s)} |")
out.append("")

out.append("### Did they finish the task?\n")
out.append("| Who | Done | Partly | Failed |\n|---|---:|---:|---:|")
for s in order + ["__all"]:
    rows = answers if s == "__all" else [a for a in answers if a["segment"] == s]
    c = collections.Counter(a["task"] for a in rows)
    name = "**All 50**" if s == "__all" else label[s]
    out.append(f"| {name} | {c['done']} | {c['partly']} | {c['failed']} |")
out.append("")

out.append("### Scores (1 = strongly disagree, 5 = strongly agree, mean)\n")
out.append("| Who | " + " | ".join(t for _, t in Q) + " |\n|---|" + "---:|" * len(Q))
for s in order + ["__all"]:
    rows = answers if s == "__all" else [a for a in answers if a["segment"] == s]
    name = "**All 50**" if s == "__all" else label[s]
    out.append(f"| {name} | " + " | ".join(f"{mean([a[k] for a in rows]):.1f}" for k, _ in Q) + " |")
out.append("")

out.append("### How the 50 answers spread\n")
out.append("| Question | 1 | 2 | 3 | 4 | 5 |\n|---|---:|---:|---:|---:|---:|")
for k, t in Q:
    c = collections.Counter(a[k] for a in answers)
    out.append(f"| {t} | " + " | ".join(str(c[i]) for i in range(1, 6)) + " |")
out.append("")

out.append(f"### {YES_Q}?\n")
out.append("| Who | Yes | Maybe | No |\n|---|---:|---:|---:|")
for s in order + ["__all"]:
    rows = answers if s == "__all" else [a for a in answers if a["segment"] == s]
    c = collections.Counter(a[YES] for a in rows)
    name = "**All 50**" if s == "__all" else label[s]
    out.append(f"| {name} | {c['yes']} | {c['maybe']} | {c['no']} |")
out.append("")

screens = collections.Counter(x for a in answers for x in a["screens_used"])
out.append("### Screens they used\n")
out.append("| Screen | People |\n|---|---:|")
for k, v in screens.most_common():
    out.append(f"| {k} | {v} |")
print("\n".join(out))
