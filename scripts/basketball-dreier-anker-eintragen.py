#!/usr/bin/env python3
"""Traegt die Messung von scripts/miss-basketball-dreier-anker.mjs (--json=datei) in die drei Kalibrierungsdateien ein.

Python statt Node, weil die Dateien mit Python geschrieben sind (Gleitkommazahlen wie 57.0 bleiben erhalten, die Diffs klein).
Aufruf: python3 scripts/basketball-dreier-anker-eintragen.py <anker.json>
"""
import json
import statistics
import sys

aus = json.load(open(sys.argv[1]))
N, SAAT0 = aus["spieleJeVariante"], aus["saat0"]
gr = sorted(aus["groessen"].keys(), key=int)


def r3(x):
    return round(x, 3)


med = statistics.median


def lade(f):
    return json.load(open(f))


def speichere(f, o, indent, nl):
    open(f, "w").write(json.dumps(o, indent=indent, ensure_ascii=False) + nl)


# ---- E1-Anker ----
eF = "data/generated/ergebnis-skala-kalibrierung.json"
es = lade(eF)
b = es["disziplinen"]["basketball"]


def baue(feld, art):
    fg = {}
    for k in gr:
        m = aus["groessen"][k].get(feld)
        if not m:
            continue
        l = b["duell"].get("feldgroessen", {}).get(k, {})
        fg[k] = {"knoten": m["knoten"], "n": m["n"], "lP5": l.get("lP5", b["duell"]["lP5"]),
                 "lP50": l.get("lP50", b["duell"]["lP50"]), "lP95": l.get("lP95", b["duell"]["lP95"])}
    alle = [aus["groessen"][k][feld]["knoten"] for k in gr]
    knoten = [r3(med([kn[i] for kn in alle])) for i in range(len(alle[0]))]
    return {"margeQuelle": "marge", "knoten": knoten, "lP5": b["duell"]["lP5"], "lP50": b["duell"]["lP50"], "lP95": b["duell"]["lP95"],
            "n": sum(aus["groessen"][k][feld]["n"] for k in gr), "feldgroessen": fg,
            "abgeleitet": f"29.11. Basketball-Dreier-Shootout (docs/design/basketball-dreier-bau-29-11.md): aus dem Motor gemessen, scripts/miss-basketball-dreier-anker.mjs {N} (Kader-Familie live-save, Saatstrom {SAAT0}, OLY_FORM_MODUS=echt): {art}; Leistungs-Anker lP5/lP50/lP95 aus duell (Regel defense) uebernommen, die C2-Anker legen die PP beider Formate auf dieselbe Skala"}


b["duellDreier"] = baue("e1Team", "Punkte-Marge (Team-Score)")
b["duellDreierSolo"] = baue("e1Solo", "Marge in gewonnenen Duellen (Solo-Duelle)")
es.setdefault("basketballQuellen", {})["dreier"] = f"29.11. Basketball-Dreier-Shootout (docs/design/basketball-dreier-bau-29-11.md): aus dem Motor gemessen, scripts/miss-basketball-dreier-anker.mjs {N} (Kader-Familie live-save, Saatstrom {SAAT0}, OLY_FORM_MODUS=echt)"
speichere(eF, es, 2, "\n")

# ---- C2-Anker ----
pF = "data/generated/pp-skala-kalibrierung.json"
ps = lade(pF)
feld = {k: {**aus["groessen"][k]["c2"], "zellen": 1} for k in gr}
rTop = round(med([aus["groessen"][k]["c2"]["rTop"] for k in gr]), 2)
rMed = round(med([aus["groessen"][k]["c2"]["rMed"] for k in gr]), 2)
ps["disziplinen"]["basketballDreier"] = {
    "feldgroessen": feld, "rTop": rTop, "rMed": rMed, "faktor": round(5 / rTop, 4), "medianTagesbester": rTop,
    "zellen": len(gr), "zellenRoh": len(gr), "zensiert": 0,
    "abgeleitet": f"29.11. Basketball-Dreier-Shootout (docs/design/basketball-dreier-bau-29-11.md): aus dem Motor gemessen, scripts/miss-basketball-dreier-anker.mjs {N} (Kader-Familie live-save, Saatstrom {SAAT0}, OLY_FORM_MODUS=echt): je Feldgroesse rTop = Median der Tagesbesten aus 16 Duellen, rMed = Median aller Einsaetze, Modus roh mit der Dreier-Referenz (basketball-pps-referenz.json feldgroessenDreier)"}
speichere(pF, ps, 2, "\n")

# ---- PPS-Referenz ----
rF = "data/generated/basketball-pps-referenz.json"
rf = lade(rF)
rf["feldgroessenDreier"] = {k: {"n": int(k), **aus["groessen"][k]["referenz"]} for k in gr}
rf["dreierHinweis"] = f"29.11. Basketball-Dreier-Shootout: Spielerwert ¼ Treffer-Punkte + ¾ Wurfguete (docs/design/basketball-dreier-bau-29-11.md), aus dem Motor gezogen mit scripts/miss-basketball-dreier-anker.mjs {N} (Kader-Familie live-save, Saatstrom {SAAT0})."
speichere(rF, rf, 1, "")
print("eingetragen:", rTop, rMed)
