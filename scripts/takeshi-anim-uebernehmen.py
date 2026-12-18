#!/usr/bin/env python3
"""Takeshi-Iso Scheibe 2 (18.12.): uebernimmt die gebrauchten Bildfolgen aus /mnt/project-files/anim-assets/ nach
public/sprites/arena/takeshi-iso/anim/<name>/<name>-NN.png (gleich zugeschnitten, gemeinsamer Fusspunkt) und traegt sie in
public/sprites/arena/takeshi-iso/index.json unter "anim_<name>" ein. Keine PixelLab-Aufrufe. Aufruf: python3 scripts/takeshi-anim-uebernehmen.py
Quelle der Bilder: docs/design/animierte-assets-ispy-takeshi-16-12.md Abschnitt 6 bis 8 (PixelLab, 16.12.)."""
import json, os
from PIL import Image
import numpy as np

QUELLE = "/mnt/project-files/anim-assets"
ZIEL = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "sprites", "arena", "takeshi-iso")
# name: (Quellordner, Bildzahl (Fegearm: nur 0..15, Bild 16 ist die Wiederholung von 0), Zuschnitt (x0,y0,x1,y1) oder None, Fusspunkt im Zuschnitt, fps, Beschreibung)
FOLGEN = {
    "fegearm": ("fegearm", 16, None, (126, 142), 16 / 3.6, "Balken fegt einen vollen Kreis um die Saeule (Umlauf 3,6 s)"),
    "kanone": ("kanone-b", 11, (53, 6, 228, 154), (67, 128), 12, "Schuss: Muendungsfeuer und Rauch, Ruhe, Rohr zeigt nach oben rechts"),
    "bruecke": ("bruecke-b", 9, None, (56, 62), 10, "Seilbruecke federt, biegt sich durch und kehrt zurueck (Wackeln)"),
    "tuer": ("tuer", 8, None, (40, 100), 11, "Holztuer im Steinbogen schwingt auf, dunkler Eingang"),
    "schlamm": ("schlamm", 8, None, (96, 56), 6, "Schlammgrube: Blasen steigen, Wellenringe (Politur Scheibe 2: nur die Blasen und Ringe werden als Overlay entlang des Pfades benutzt)"),
}
index_pfad = os.path.join(ZIEL, "index.json")
index = json.load(open(index_pfad))
for name, (ordner, n, crop, fuss, fps, text) in FOLGEN.items():
    aus = os.path.join(ZIEL, "anim", name)
    os.makedirs(aus, exist_ok=True)
    for i in range(n):
        im = Image.open(f"{QUELLE}/{ordner}/{ordner}-{i:02d}.png").convert("RGBA")
        if crop: im = im.crop(crop)
        im.save(os.path.join(aus, f"{name}-{i:02d}.png"))
    w, h = im.size
    index["anim_" + name] = {"frames": n, "w": w, "h": h, "fussX": fuss[0], "fussY": fuss[1], "fps": round(fps, 2),
                             "ordner": f"anim/{name}", "quelle": f"anim-assets/{ordner}/ (Welle 1 bis 3, 16.12.): {text}"}
    print(name, n, "Bilder", w, "x", h, "Fuss", fuss)
json.dump(index, open(index_pfad, "w"), indent=1, ensure_ascii=False)
