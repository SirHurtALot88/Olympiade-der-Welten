#!/usr/bin/env python3
"""Traegt die Messung von scripts/miss-gewichtheben-schicht-anker.mjs (--json=datei) in die drei Kalibrierungsdateien ein.

Python statt Node, weil die Dateien mit Python geschrieben sind (Gleitkommazahlen wie 57.0 bleiben erhalten, die Diffs klein).
Aufruf: python3 scripts/gewichtheben-schicht-anker-eintragen.py <anker.json>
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


QUELLE = f"scripts/miss-gewichtheben-schicht-anker.mjs {N} (Kader-Familie live-save, Saatstrom {SAAT0}, OLY_FORM_MODUS=echt)"

# `"format": "seil"` in der Messung (Tauziehen, 30.12.): eigene Schluessel, nur Team.
SEIL = aus.get("format") == "seil"
SUFFIX = "Seil" if SEIL else "Schicht"
if SEIL:
    QUELLE += " --format=seil"

# ---- E1-Anker ----
eF = "data/generated/ergebnis-skala-kalibrierung.json"
es = lade(eF)
b = es["disziplinen"]["gewichtheben"]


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
            "abgeleitet": f"29.11. Gewichtheben Die Schicht (docs/design/gewichtheben-schicht-bau-29-11.md): aus dem Motor gemessen, {QUELLE}: {art}; Leistungs-Anker lP5/lP50/lP95 aus duell (Hantel-Duell) uebernommen, die C2-Anker legen die PP beider Formate auf dieselbe Skala"}


if SEIL:
    e = baue("e1Team", "Marge in gewonnenen Zuegen")
    e["abgeleitet"] = f"30.12. Tauziehen (docs/regeln/tauziehen.md): aus dem Motor gemessen, {QUELLE}: Marge in gewonnenen Zuegen"
    b["duellSeil"] = e
else:
    b["duellSchicht"] = baue("e1Team", "Marge in Silo-kg (Team-Score)")
    b["duellSchichtSolo"] = baue("e1Solo", "Marge in gewonnenen Slot-Duellen (Solo-Duelle)")
speichere(eF, es, 2, "\n")

# ---- C2-Anker ----
pF = "data/generated/pp-skala-kalibrierung.json"
ps = lade(pF)
feld = {k: {**aus["groessen"][k]["c2"], "zellen": 1} for k in gr}
rTop = round(med([aus["groessen"][k]["c2"]["rTop"] for k in gr]), 2)
rMed = round(med([aus["groessen"][k]["c2"]["rMed"] for k in gr]), 2)
ps["disziplinen"]["gewichtheben" + SUFFIX] = {
    "feldgroessen": feld, "rTop": rTop, "rMed": rMed, "faktor": round(5 / rTop, 4), "medianTagesbester": rTop,
    "zellen": len(gr), "zellenRoh": len(gr), "zensiert": 0,
    "abgeleitet": f"{SUFFIX}: aus dem Motor gemessen, {QUELLE}: je Feldgroesse rTop = Median der Tagesbesten aus 16 Duellen, rMed = Median aller Einsaetze, Modus roh mit der Format-Referenz (gewichtheben-pps-referenz.json feldgroessen{SUFFIX})"}
speichere(pF, ps, 2, "\n")

# ---- PPS-Referenz ----
rF = "data/generated/gewichtheben-pps-referenz.json"
rf = lade(rF)
rf["feldgroessen" + SUFFIX] = {k: {"n": int(k), **aus["groessen"][k]["referenz"]} for k in gr}
rf[SUFFIX.lower() + "Hinweis"] = (f"30.12. Tauziehen: Spielerwert = Zugarbeit (u.summe), aus dem Motor gezogen mit {QUELLE}." if SEIL else f"29.11. Gewichtheben Die Schicht: Spielerwert = Tragenote (u.summe, round(Note x 10)), docs/design/gewichtheben-schicht-bau-29-11.md, aus dem Motor gezogen mit {QUELLE}.")
speichere(rF, rf, 1, "")
print("eingetragen:", rTop, rMed)
