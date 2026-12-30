#!/usr/bin/env python3
"""Zustandsbilder der I-Spy-Raummoebel aus den Rohfolgen (30.12.): zu, Riss (Mitte), offen; gleicher Ausschnitt je Moebel.

    python3 scripts/baue-ispy-raeume-30-12.py
"""
import glob
import json
import os
from PIL import Image

W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROH = os.path.join(W, "data", "generated", "ispy-raeume-30-12-roh")
ZIEL = os.path.join(W, "public", "sprites", "arena", "ispy")
LOG = {e["name"]: e for e in json.load(open(os.path.join(W, "data", "generated", "ispy-raeume-30-12-bestellung.json")))}
# Ziel -> (Folge bzw. Standbild, Name offen)
MOEBEL = {}
# Folgen, deren letzte Bilder zerfallen: dieses Bild gilt als offen.
OFFEN_BILD = {"lostplace_truhe": 6, "ruinengarten_tor": 4}
for r in ("horror", "aztec", "museum", "lostplace", "ruinengarten"):
    MOEBEL[r + "_truhe"] = (r + "_truhe", "offen")
    MOEBEL[r + "_schreibtisch"] = (r + "_schreibtisch", "durchsucht")
    MOEBEL[r + "_schrank"] = (r + "_schrank", "auf")
    MOEBEL[r + "_stuhl"] = (r + "_stuhl", None)
    MOEBEL[r + "_tor"] = ("horror_tor_b" if r == "horror" else r + "_tor", "offen")

quellen = os.path.join(ZIEL, "quellen.json")
q = json.load(open(quellen))
for name, (folge, offen) in MOEBEL.items():
    dateien = sorted(glob.glob(os.path.join(ROH, folge + "-f*.png")))
    bilder = [Image.open(f).convert("RGBA") for f in dateien] or [Image.open(os.path.join(ROH, "start-" + folge + ".png")).convert("RGBA")]
    zust = {name: bilder[0]}
    if offen:
        zust[name + "_" + offen] = bilder[OFFEN_BILD.get(name, -1)]
    if name.endswith("_tor"):
        zust[name + "_riss"] = bilder[len(bilder) // 3]
    # Ausschnitt: waagerecht mittig zum geschlossenen Stueck, unten am tiefsten Punkt aller Zustaende
    a = bilder[0].getbbox()
    boxen = [b.getbbox() for b in zust.values()]
    mitte = (a[0] + a[2]) / 2
    halb = max(max(mitte - b[0], b[2] - mitte) for b in boxen)
    box = (int(mitte - halb), min(b[1] for b in boxen), int(mitte + halb + 0.5), max(b[3] for b in boxen))
    e = LOG.get(folge) or LOG["start-" + folge]
    start = LOG["start-" + folge]
    for zname, bild in zust.items():
        aus = bild.crop(box)
        aus.save(os.path.join(ZIEL, zname + ".png"), optimize=True)
        q[zname + ".png"] = {"paket": "PixelLab", "quelle": "api.pixellab.ai /v2/create-image-pixflux" + (" + animate-pixminimax" if folge in LOG else ""),
                             "auftrag": {"prompt": start["prompt"], "bewegung": e.get("description"), "saat": start["seed"]},
                             "datum": "2026-12-30", "lizenz": "PixelLab-Abonnement, eigene Erzeugung fuer dieses Projekt"}
    print(name, "hoehe zu", a[3] - a[1], "bild", box[2] - box[0], box[3] - box[1])
json.dump(q, open(quellen, "w"), indent=1, ensure_ascii=False)
