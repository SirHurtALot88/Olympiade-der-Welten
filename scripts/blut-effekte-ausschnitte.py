#!/usr/bin/env python3
"""Baut aus den App-Aufnahmen der Blut-Effekte (scripts/blut-effekte-app-aufnahmen-07-12.mjs) eine Matrix wie im Mockup
public/mockups/blut-effekte-07-12.html: Spalten = Stoffe, Zeilen = Treffer / Volltreffer / Tod, je ein Ausschnitt um den
Kaempfer, an dem die Sonde den Effekt ausgeloest hat. Je Fenstergroesse und Schalterstellung ein Bild.

    /usr/bin/python3 -I scripts/blut-effekte-ausschnitte.py docs/design/blut-effekte-bau-07-12
"""
import json
import os
import sys

from PIL import Image, ImageDraw, ImageFont

ORDNER = sys.argv[1]
zeilen = [json.loads(z) for z in open(os.path.join(ORDNER, "aufnahmen.jsonl")) if z.strip()]
# Mehrere Laeufe in einer Datei (BE_ANHAENGEN): je Bilddatei gilt der letzte Eintrag.
_je = {}
for _z in zeilen:
    _je[_z.get("datei") or id(_z)] = _z
zeilen = list(_je.values())
try:
    SCHRIFT = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 15)
except OSError:
    SCHRIFT = ImageFont.load_default()

STUFEN = [("wenig", "Treffer"), ("viel", "Volltreffer"), ("tod", "Tod")]
for praefix in ("sonde", "stoff", "aus"):
    for gr in sorted({(z["w"], z["h"]) for z in zeilen if "datei" in z}):
        auswahl = [z for z in zeilen if z.get("datei", "").startswith("blut-" + praefix + "-") and (z["w"], z["h"]) == gr]
        if not auswahl:
            continue
        stoffe = []
        for z in auswahl:
            if z["stoff"] not in stoffe:
                stoffe.append(z["stoff"])
        K = 300  # Ausschnitt in Bildschirmpunkten
        rand = 120
        mat = Image.new("RGB", (rand + K * len(stoffe), 30 + K * len(STUFEN)), (8, 10, 14))
        d = ImageDraw.Draw(mat)
        for si, st in enumerate(stoffe):
            kz = next(z for z in auswahl if z["stoff"] == st)
            d.text((rand + si * K + 8, 6), f"{st} · {kz['kaempfer']}", fill=(244, 230, 196), font=SCHRIFT)
        for ri, (stufe, titel) in enumerate(STUFEN):
            d.text((8, 30 + ri * K + K // 2 - 8), titel, fill=(244, 230, 196), font=SCHRIFT)
            for si, st in enumerate(stoffe):
                z = next((q for q in auswahl if q["stoff"] == st and q["stufe"] == stufe), None)
                if not z or not z.get("cv") or not z.get("W"):
                    continue
                cl, ct, cw, ch = z["cv"]
                f = cw / z["W"]
                sx, sy = cl + z["x"] * f, ct + z["y"] * f
                bild = Image.open(os.path.join(ORDNER, z["datei"])).convert("RGB")
                halb = int(95 * f)
                aus = bild.crop((int(sx - halb), int(sy - halb * 1.05), int(sx + halb), int(sy + halb * 0.95))).resize((K - 6, K - 6), Image.NEAREST)
                mat.paste(aus, (rand + si * K + 3, 30 + ri * K + 3))
        ziel = os.path.join(ORDNER, f"matrix-{praefix}-{gr[0]}x{gr[1]}.png")
        mat.save(ziel, optimize=True)
        print(ziel)
