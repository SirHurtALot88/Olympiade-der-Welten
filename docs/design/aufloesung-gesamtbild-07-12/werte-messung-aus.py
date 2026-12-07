#!/usr/bin/env python3
"""Wertet die Rohmessung von scripts/miss-figurgroesse-07-12.mjs aus (docs/design/aufloesung-gesamtbild-07-12.md).
Aufruf: /usr/bin/python3 werte-messung-aus.py <roh-messung.json>   -> schreibt messung.json daneben und druckt die Tabellen."""
import json, os, re, statistics, sys
from PIL import Image
HIER = os.path.dirname(os.path.abspath(__file__)); WURZEL = os.path.abspath(os.path.join(HIER, "..", "..", ".."))
roh = json.load(open(sys.argv[1]))
index = json.load(open(os.path.join(WURZEL, "data/generated/figuren-sprites.json")))
kader = json.load(open(os.path.join(WURZEL, "data/generated/kaderfamilie-live-save.json")))["varianten"]
slug = lambda n: re.sub(r"[^a-z0-9]+", "-", n.lower()).strip("-")
groesse = {}
for v in kader:
    for s in ("heim", "gast"):
        for p in v[s]: groesse.setdefault(slug(p["n"]), p["groesse"])
for n in ("greenkraut", "lilithara", "a-kalya", "enforcer", "abyssalfin", "drop-dead"): groesse[n] = 5   # Heimteam der Messung
gf = lambda g: 0.8 + (g - 1) / 9 * 0.5
_h = {}
def koerper(s):
    if s not in _h:
        im = Image.open(os.path.join(WURZEL, "public/sprites/figuren", s, "south.png")).convert("RGBA"); b = im.getbbox(); _h[s] = b[3] - b[1]
    return _h[s]
aus = {"figurhoehe": {}, "kulisse": {}, "leinwand": {}}
for e in roh:
    d, b = e["d"], str(e["breite"])
    figs = {}
    kul = []
    for q in e["quellen"]:
        m = re.match(r"/sprites/figuren/([^/]+)/", q["src"])
        if m and not m.group(1).startswith("__"):
            s = m.group(1); f = statistics.median(q["faktor"])
            figs[s] = max(figs.get(s, 0), f)
        elif re.match(r"/sprites/(kulissen|arena)/", q["src"]) and not q.get("muster"):
            kul.append((q["sw"] * q["sh"] * q["faktor"][1] ** 2, q["src"], q["faktor"], q["sw"], q["sh"]))
    if not figs: continue
    z = aus["figurhoehe"].setdefault(d, {}).setdefault(b, {"figuren": {}})
    for s, f in figs.items():
        z["figuren"][s] = {"canvas": index.get(s, {}).get("canvas"), "faktor": round(f, 3), "hoehe": round(f * koerper(s), 1), "groesse": groesse.get(s)}
    kul.sort(reverse=True)
    if kul:
        k = aus["kulisse"].setdefault(d, {}).setdefault(b, {})
        k["gross"] = {"src": kul[0][1], "faktor": kul[0][2][1], "quelle": [kul[0][3], kul[0][4]]}
        rest = [x[2][1] for x in kul[1:] if x[3] * x[4] < 400 * 400]
        if rest: k["requisiten"] = [round(min(rest), 2), round(statistics.median(rest), 2), round(max(rest), 2), len(rest)]
    aus["leinwand"][b] = e["puffer"]
for d, jb in aus["figurhoehe"].items():
    for b, z in jb.items():
        h5 = [v["hoehe"] / gf(v["groesse"]) * gf(5) for v in z["figuren"].values() if v["groesse"]]
        z["hoehe_groesse5"] = round(statistics.median(h5), 1)
        z["hoehe_groesse5_min"] = round(min(h5), 1); z["hoehe_groesse5_max"] = round(max(h5), 1)
        z["spanne"] = [round(min(v["hoehe"] for v in z["figuren"].values()), 1), round(max(v["hoehe"] for v in z["figuren"].values()), 1)]
        z["faktor80"] = [round(min(v["faktor"] for v in z["figuren"].values() if v["canvas"] == 80), 2), round(max(v["faktor"] for v in z["figuren"].values() if v["canvas"] == 80), 2)] if any(v["canvas"] == 80 for v in z["figuren"].values()) else None
        for c in (128, 168):
            l = [v["faktor"] for v in z["figuren"].values() if v["canvas"] == c]
            z["faktor%d" % c] = round(statistics.median(l), 2) if l else None
json.dump(aus, open(os.path.join(HIER, "messung.json"), "w"), indent=1, ensure_ascii=False)
print("| Disziplin | Höhe 1920 (Median, kleinste–größte bei Größe 5) | Spanne roh | ×80 | ×128 | ×168 | Höhe 2560 | ×80 | ×128 | ×168 | Kulisse ×1920 / ×2560 | Requisiten ×1920 |")
for d, jb in aus["figurhoehe"].items():
    a, c = jb.get("1920"), jb.get("2560")
    k = aus["kulisse"].get(d, {})
    f = lambda x: "–" if x is None else (("%.2f–%.2f" % tuple(x)) if isinstance(x, list) else "%.2f" % x)
    print("|", d, "|", a and "%s (%s–%s)" % (a["hoehe_groesse5"], a["hoehe_groesse5_min"], a["hoehe_groesse5_max"]), "|", a and "%s–%s" % tuple(a["spanne"]), "|", a and f(a["faktor80"]), "|", a and f(a["faktor128"]), "|", a and f(a["faktor168"]), "|",
          c and "%s (%s–%s)" % (c["hoehe_groesse5"], c["hoehe_groesse5_min"], c["hoehe_groesse5_max"]), "|", c and f(c["faktor80"]), "|", c and f(c["faktor128"]), "|", c and f(c["faktor168"]), "|",
          " / ".join("%.2f (%s, %dx%d)" % (k[b]["gross"]["faktor"], os.path.basename(k[b]["gross"]["src"]), *k[b]["gross"]["quelle"]) if b in k else "–" for b in ("1920", "2560")), "|", k.get("1920", {}).get("requisiten"), "|")
