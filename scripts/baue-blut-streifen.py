#!/usr/bin/env python3
"""Legt die PixelLab-Rohblaetter der Blut- und Treffer-Effekte (07.12.) als waagerechte, NEUTRALE Graustufen-Streifen
nach public/sprites/arena/fx_blut_<name>.png und druckt die Tabelle, die der Motor als BLUT_FX fuehrt.

    /usr/bin/python3 -I scripts/baue-blut-streifen.py            Streifen schreiben, Tabelle drucken
    /usr/bin/python3 -I scripts/baue-blut-streifen.py --quellen  zusaetzlich public/sprites/arena/quellen.json ergaenzen

Bestellt mit scripts/pixellab-vfx.py (Rohdaten data/generated/pixellab-vfx/roh/fx-blut-*, Prompts
data/generated/pixellab-vfx/prompts-blut/), Protokoll docs/design/blut-effekte-bau-07-12.md.

Eingefaerbt wird im Motor ueber DREI Stufen je Stoff (dunkel/mittel/hell, lib/battle/kreatur-stoff.ts): der Grauwert eines
Pixels waehlt die Stufe. Damit das bei jedem Streifen gleich wirkt, wird der Grauwert hier normiert (Rang-Abbildung, s. normiere()):
der Koerper eines Spritzers bekommt so die mittlere Stufe, die Kanten die dunkle, die Lichter die helle.

Je Streifen: n Bilder a w x h, Anker (ax, ay) aus der Bestellung, fps, und `boden` = unterste sichtbare Zeile ueber alle
Bilder (die Bodenlinie, auf der Tropfen und Splitter landen; der Motor legt sie auf die Fusslinie der Figur).
"""
import json
import math
import os
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROH = os.path.join(ROOT, "data", "generated", "pixellab-vfx", "roh")
ZIEL = os.path.join(ROOT, "public", "sprites", "arena")

# Motor-Schluessel -> Rohname der Bestellung
EFFEKTE = {
    "spritzer_klein": "fx-blut-spritzer-klein-lite",
    "spritzer_mittel": "fx-blut-spritzer-mittel-pro",
    "spritzer_gross": "fx-blut-spritzer-gross-pro",
    "fontaene": "fx-blut-fontaene-pro",
    "tropfen": "fx-blut-tropfen-lite",
    "lache": "fx-blut-lache-pro",
    "funken": "fx-blut-funken-lite",
    "splitter": "fx-blut-splitter-pro",
    "glanz": "fx-blut-glanz-lite",
    "blaetter": "fx-blut-blaetter-lite",
    "bausteine": "fx-blut-bausteine-lite",
    "truemmer": "fx-blut-truemmer-lite",
    "glut": "fx-blut-glut-lite",
    "eissplitter": "fx-blut-eissplitter-lite",
    "metallsplitter": "fx-blut-metallsplitter-lite",
}


def hell(p):
    return (p[0] * 0.3 + p[1] * 0.59 + p[2] * 0.11) / 255.0


def normiere(bilder):
    """Rang-Abbildung (Histogramm-Ausgleich): ein Grauwert wird auf den Anteil der sichtbaren Pixel abgebildet, die dunkler
    sind (plus die Haelfte der gleich hellen). Der haeufigste Ton -- der Koerper eines Spritzers, die Flaeche einer Lache --
    landet so in der Mitte (mittlere Farbstufe), Umrisse dunkel, Lichter hell; auch bei Blaettern, die fast nur einen Ton haben."""
    zaehl = {}
    for b in bilder:
        for p in b.getdata():
            if p[3] > 8:
                v = int(round(hell(p) * 255))
                zaehl[v] = zaehl.get(v, 0) + 1
    gesamt = sum(zaehl.values())
    if not gesamt:
        return bilder
    rang, unter = {}, 0
    for v in sorted(zaehl):
        rang[v] = (unter + zaehl[v] / 2) / gesamt
        unter += zaehl[v]
    aus = []
    for b in bilder:
        n = Image.new("RGBA", b.size, (0, 0, 0, 0))
        px = []
        for p in b.getdata():
            if p[3] == 0:
                px.append((0, 0, 0, 0))
                continue
            v = int(round(rang.get(int(round(hell(p) * 255)), 0.5) * 255))
            px.append((v, v, v, p[3]))
        n.putdata(px)
        aus.append(n)
    return aus


def ohne_bodenlinie(b):
    """Einige lite-Bestellungen zeichnen eine durchgehende Bodenlinie mit (Bausteine, Eissplitter). Zeilen, die zu
    mindestens 80 % der Breite deckend sind, werden geleert -- die Arena hat ihren eigenen Boden."""
    w, h = b.size
    px = b.load()
    for y in range(h):
        if sum(1 for x in range(w) if px[x, y][3] > 8) >= 0.8 * w:
            for x in range(w):
                px[x, y] = (0, 0, 0, 0)
    return b


MIT_BODENLINIE = {"bausteine", "eissplitter"}
# Letztes genutztes Bild: die Spritzer der Bestellung enden als durchgehender Strich auf der Bodenlinie, der als Fleck
# wie ein Kratzer aussah -- sie werden vorher abgeschnitten (die Flecken kommen aus dem Tropfen-Streifen).
BIS = {"spritzer_mittel": 7, "spritzer_gross": 10}


def baue(schluessel, quelle):
    blatt = Image.open(os.path.join(ROH, quelle + ".png")).convert("RGBA")
    meta = json.load(open(os.path.join(ROH, quelle + ".json")))
    auftrag = json.load(open(os.path.join(ROH, quelle + ".auftrag.json")))
    fr = meta["frames"]
    if isinstance(fr, dict):
        fr = list(fr.values())
    w, h = auftrag["canvas"]["w"], auftrag["canvas"]["h"]
    bilder = []
    for f in fr:
        r = f["frame"]
        b = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        b.paste(blatt.crop((r["x"], r["y"], r["x"] + r["w"], r["y"] + r["h"])), (0, 0))
        bilder.append(ohne_bodenlinie(b) if schluessel in MIT_BODENLINIE else b)
    if schluessel in BIS:
        bilder = bilder[: BIS[schluessel] + 1]
    bilder = normiere(bilder)
    streifen = Image.new("RGBA", (w * len(bilder), h), (0, 0, 0, 0))
    boden = 0
    for i, b in enumerate(bilder):
        streifen.paste(b, (i * w, 0))
        bb = b.getbbox()
        if bb:
            boden = max(boden, bb[3] - 1)
    datei = "fx_blut_" + schluessel
    streifen.save(os.path.join(ZIEL, datei + ".png"), optimize=True)
    a = auftrag["anchor"]
    return datei, {"n": len(bilder), "w": w, "h": h, "ax": a["x"], "ay": a["y"], "fps": auftrag["fps"], "boden": boden}, auftrag


def main():
    tabelle = {}
    auftraege = {}
    for k, q in EFFEKTE.items():
        if not os.path.exists(os.path.join(ROH, q + ".png")):
            print("fehlt:", q, file=sys.stderr)
            continue
        datei, eintrag, auftrag = baue(k, q)
        tabelle[k] = {"datei": datei, **eintrag}
        auftraege[datei] = (q, auftrag, eintrag)
    print(json.dumps(tabelle, separators=(",", ":")))
    if "--quellen" in sys.argv:
        pfad = os.path.join(ZIEL, "quellen.json")
        q = json.load(open(pfad))
        for datei, (roh, a, e) in sorted(auftraege.items()):
            q[datei + ".png"] = {
                "paket": "PixelLab",
                "quelle": "api.pixellab.ai /v2/vfx (artist " + a["artist"] + ")",
                "auftrag": {
                    "prompt": a["prompt"],
                    "artist": a["artist"],
                    "job": a["job"],
                    "effect_id": a.get("effect_id"),
                    "generationen": (a.get("usage") or {}).get("generations", a.get("quoted")),
                    "canvas": [e["w"], e["h"]],
                    "bilder": e["n"],
                    "fps": e["fps"],
                    "anker": [e["ax"], e["ay"]],
                },
                "roh": "data/generated/pixellab-vfx/roh/" + roh + ".png",
                "bearbeitung": "scripts/baue-blut-streifen.py: Bilder als waagerechter Streifen, Grauwert normiert (Rang-Abbildung) fuer die Drei-Stufen-Toenung je Stoff",
                "zweck": "Blut- und Treffer-Effekte 07.12. (docs/design/blut-effekte-bau-07-12.md)",
                "toenung": "neutral grau, zur Laufzeit ueber drei Farbstufen je Stoff getoent (blutGetoent im Motor)",
                "lizenz": "PixelLab-Abonnement, eigene Erzeugung fuer dieses Projekt",
                "erzeugt": "2026-12-07",
            }
        json.dump(q, open(pfad, "w"), indent=2, ensure_ascii=False)
        open(pfad, "a").write("\n")


if __name__ == "__main__":
    main()
