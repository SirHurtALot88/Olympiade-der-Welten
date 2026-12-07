#!/usr/bin/env python3
"""Schreibt data/generated/figuren-eingebackenes-blut.json aus der Blut-QS (07.12.).

    python3 -I docs/design/blut-qs-07-12/liste-schreiben.py

Quellen: docs/design/blut-qs-07-12/befund.txt (Sichtpruefung, je Zeile "<Kat> <slug> <streifen> <richtung[/...]>: <Befund>"),
docs/design/blut-qs-07-12/scan-ergebnis.json (automatische Rotzaehlung) und docs/design/blut-qs-07-12/alt/ (was ersetzt ist).

Das Blut-Effektsystem liest die Liste: solange ein Eintrag `offen` ist (oder ein Tod mit `erlaubt`), traegt der Streifen
eigenes Blut, und das Spiel setzt dort keinen zusaetzlichen Blut-Effekt.

status:
  offen      eingebackenes Blut / roter Treffer-Effekt ist noch im Streifen
  repariert  Streifen ist ersetzt (alter Stand unter docs/design/blut-qs-07-12/alt/)
  belassen   bewusst nicht ersetzt (Grund in `befund`), Blut/Effekt bleibt im Streifen
  erlaubt    Tod mit Blut in passender Farbe (Regel erlaubt Blut im Tod)
"""
import json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
D = os.path.join(ROOT, "docs", "design", "blut-qs-07-12")
OUT = os.path.join(ROOT, "data", "generated", "figuren-eingebackenes-blut.json")

KAT = {"A": "blut-angriff-treffer", "B": "roter-treffer-effekt", "T": "tod-blutfarbe", "T?": "tod-grenzfall",
       "E": "tod-blut-erlaubt"}
BELASSEN = {  # B-Befunde, die bewusst bleiben
    "the-dark-lady": "Blutmagie ist ihr Markenzeichen (Eigenheit), stilisiert, kein Spritzer aus einer Wunde",
    "small-red-machine": "rote Funken an roter Ruestung, kein Blut",
    "vx-88": "roter Funke am Roboter, kein Blut",
    "lava-golem": "Lava aus dem Maul, kein Blut",
}


def ersetzt(slug, datei):
    return os.path.exists(os.path.join(D, "alt", slug, datei))


eintraege, gesehen = {}, set()
for zeile in open(os.path.join(D, "befund.txt"), encoding="utf-8"):
    m = re.match(r"^(A|B|E|T\??) (\S+) (\S+) ([a-z/]+): (.*)$", zeile.strip())
    if not m:
        continue
    kat, slug, art, richtungen, befund = m.groups()
    if art == "angriff" and slug == "the-dark-lady":
        richtungen = "east/south/north"
    for r in richtungen.split("/"):
        datei = f"{art}-{r}.png"
        if not os.path.exists(os.path.join(ROOT, "public", "sprites", "figuren", slug, datei)):
            continue
        if ersetzt(slug, datei):
            status = "repariert"
        elif kat == "B" and slug in BELASSEN:
            status, befund = "belassen", f"{befund} -- {BELASSEN[slug]}"
        elif kat == "E":
            status = "erlaubt"
        else:
            status = "offen"
        # spaetere Zeilen der Befundliste ersetzen fruehere (erst "T?", nach naeherem Hinsehen "T")
        eintraege[(slug, art, r)] = {"slug": slug, "animation": art, "richtung": r, "kategorie": KAT[kat], "status": status,
                                     "befund": befund, "quelle": "sichtpruefung"}
        gesehen.add((slug, art, r))

eintraege = list(eintraege.values())
# Tode mit viel neuem Rot, die nicht als Verstoss gelistet sind: Blut im Tod ist erlaubt (Menschen, Elfen, Tiere ...).
for e in json.load(open(os.path.join(D, "scan-ergebnis.json"))):
    if not e["art"].startswith("tod") or (e["slug"], e["art"], e["richtung"]) in gesehen:
        continue
    if ersetzt(e["slug"], f"{e['art']}-{e['richtung']}.png"):
        continue
    if e["delta"] >= 150:
        eintraege.append({"slug": e["slug"], "animation": e["art"], "richtung": e["richtung"], "kategorie": "tod-blut-erlaubt",
                          "status": "erlaubt", "befund": f"viel neues Rot im Tod (+{e['delta']} px), Blut oder rote Effekte",
                          "quelle": "automatisch"})

eintraege.sort(key=lambda x: (x["slug"], x["animation"], x["richtung"]))
daten = {
    "_hinweis": "Eingebackenes Blut in PixelLab-Figurenanimationen (Blut-QS 07.12., docs/design/blut-qs-07-12.md). "
                "Erzeugt von docs/design/blut-qs-07-12/liste-schreiben.py, nicht von Hand pflegen. Das Blut-Effektsystem "
                "setzt keinen zusaetzlichen Blut-Effekt, solange ein Streifen hier mit status offen, belassen oder erlaubt steht.",
    "stand": "2026-12-07",
    "eintraege": eintraege,
}
os.makedirs(os.path.dirname(OUT), exist_ok=True)
json.dump(daten, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
from collections import Counter
print(len(eintraege), Counter((x["kategorie"], x["status"]) for x in eintraege))
