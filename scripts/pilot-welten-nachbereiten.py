#!/usr/bin/env python3
"""Nachbereitung der Pilot-Welten-Rohbilder (12.12.): Alpha hart, auf Umriss zuschneiden, Fusspunkt, Ablage, quellen.json, index.json.

    python3.13 -I scripts/pilot-welten-nachbereiten.py

Liest data/generated/pilot-welten-roh/ und das Protokoll, schreibt public/sprites/welten/<welt>/<teil>.png,
public/sprites/welten/quellen.json und public/sprites/welten/index.json (Teil, Typ, Fusspunkt, Groesse in Kacheln).
Sockel: die Requisiten tragen eigene Sockel/Plinthen als Teil des Objekts (kein Gras-/Erdfleck wie in der Stilprobe); es wird nichts
abgeschnitten, ausser bei Teilen mit Eintrag in SOCKEL_WEG (Maske: Zeilen unterhalb der Figuren, die nicht Objekt sind).
Fusspunkt: Mitte der Standflaeche = (Breite/2, Hoehe - min(Breite,48)/4); Boden-Kacheln und Wegteile (48x48-Feld) behalten das Feld, Fuss (24,24).
"""
import json
import math
import os
import re

from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROH = os.path.join(WURZEL, "data", "generated", "pilot-welten-roh")
OUT = os.path.join(WURZEL, "public", "sprites", "welten")
P = json.load(open(os.path.join(WURZEL, "data", "generated", "pilot-welten-bestellung.json")))

BODEN_TYPEN = {
    "orbital": ["gitterdeck", "hullplatte", "magnetplatte", "leck"],
    "himmel": ["marmor", "wolke", "glas", None],  # Typ 4 (Abgrund) lieferte Schloss-Miniaturen, unbrauchbar, nicht abgelegt
    "hoelle": ["asche", "basalt", "aschedune", "lava"],
}
TYP = {
    "block": "hoehe", "klippenecke": "hoehe", "rampe": "hoehe",
    "trugwand_fest": "hindernis", "trugwand_trug": "hindernis", "sperrblock": "hindernis", "schmalsteg": "hindernis",
    "laserraster": "hindernis", "lichtschranke": "hindernis", "flammenduese": "hindernis",
    "zuschauer_a": "publikum", "zuschauer_b": "publikum",
}
LIGA = {"startrampe", "zeitmessbogen", "zwischenzeit_tafel", "drohne", "absperrung", "banner", "weltentor"}
STEG = {"schmalsteg", "absperrung"}  # liegen auf dem Boden, Fuss = Mitte


def hart(im):
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            px[x, y] = (r, g, b, 255) if a >= 128 else (0, 0, 0, 0)
    return im


def schreibe(welt, teil, im):
    d = os.path.join(OUT, welt)
    os.makedirs(d, exist_ok=True)
    im.save(os.path.join(d, teil + ".png"), "PNG", optimize=True)


index, quellen = [], {}


def quelle(key, datei):
    e = P[key]
    quellen[datei] = {
        "quelle": "PixelLab " + e["endpunkt"], "datum": e["datum"][:10], "saat": e["saat"], "prompt": e["prompt"],
        "parameter": e.get("body"), "generationen": e.get("generationen"), "zweck": e["zweck"], "protokoll": "data/generated/pilot-welten-bestellung.json#" + key,
    }


for key in sorted(P):
    if "@" in key or P[key].get("status") != "ok":
        continue
    welt, teil = key.split("_", 1)
    e = P[key]
    if e["endpunkt"].endswith("create-tiles-pro"):
        dateien = e["dateien"]
        if teil == "boden":
            for i, d in enumerate(dateien):
                name = BODEN_TYPEN[welt][i // 4]
                if name is None:
                    continue
                im = hart(Image.open(os.path.join(ROH, d)).convert("RGBA"))
                t = f"boden-{name}-{i % 4}"
                schreibe(welt, t, im)
                index.append(dict(id=f"{welt}/{t}", welt=welt, typ="boden", teil=name, variante=i % 4, datei=f"{welt}/{t}.png", groesse=list(im.size), fuss=[24, 24], kacheln=[1, 1]))
                quelle(key, f"{welt}/{t}.png")
        else:  # weg (Pfad-Autotiles)
            regeln = e["tile_rules"]["tiles"]
            for i, d in enumerate(dateien):
                im = hart(Image.open(os.path.join(ROH, d)).convert("RGBA"))
                maske = regeln.get(f"tile_{i}", {}).get("mask")
                t = f"weg-{i:02d}"
                top = im.getbbox()[1]  # oberste Zeile der Platte = obere Spitze der Deckelraute
                schreibe(welt, t, im)
                index.append(dict(id=f"{welt}/{t}", welt=welt, typ="weg", teil="weg", maske=maske, datei=f"{welt}/{t}.png", groesse=list(im.size),
                                  fuss=[24, top + 12], kacheln=[1, 1],
                                  hinweis="Maske Kantenbits N=1 O=2 S=4 W=8 (N = Kante oben rechts); maske null = Vollplatte/Platz"))
                quelle(key, f"{welt}/{t}.png")
        continue
    im = hart(Image.open(os.path.join(ROH, e["dateien"][0])).convert("RGBA"))
    bb = im.getbbox()
    im = im.crop(bb)
    w, h = im.size
    if teil in STEG:
        fuss = [w // 2, h // 2]
    else:
        fuss = [w // 2, h - int(min(w, 48) / 4)]
    typ = "liga" if welt == "liga" else TYP.get(teil, "deko")
    schreibe(welt, teil, im)
    index.append(dict(id=f"{welt}/{teil}", welt=welt, typ=typ, teil=teil, datei=f"{welt}/{teil}.png", groesse=[w, h], fuss=fuss, kacheln=[max(1, math.ceil(w / 48)), 1],
                      **({"hinweis": "Banner neutralgrau, in Teamfarbe umfaerben"} if teil == "banner" else {})))
    quelle(key, f"{welt}/{teil}.png")

os.makedirs(OUT, exist_ok=True)
json.dump(index, open(os.path.join(OUT, "index.json"), "w"), indent=1, ensure_ascii=False)
json.dump(quellen, open(os.path.join(OUT, "quellen.json"), "w"), indent=1, ensure_ascii=False)
print(len(index), "Teile abgelegt")
