#!/usr/bin/env python3
"""Tilgt das Wappen mit der Zahl auf dem Banner des Zieltors (Iso) in Startbild und Rohbildern.
Grund: erinnert an ein echtes Vereinswappen (PM-Sichtung 16.12.). Keine Generation noetig, danach
`pixellab-anim-assets-16-12.py bauen zieltor-iso`. Ersatz: glatte Bannerflaeche in der Bannerfarbe."""
import glob, os, sys
from PIL import Image

ROH = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "generated", "anim-assets-roh")
# Banner-Innenflaeche im Startbild (171x151); in den Folgebildern liegt es um (4, 4) versetzt
BOX = (82, 43, 95, 75)

def tilge(pfad, versatz):
    im = Image.open(pfad).convert("RGBA")
    px = im.load()
    x0, y0, x1, y1 = BOX[0] + versatz[0], BOX[1] + versatz[1], BOX[2] + versatz[0], BOX[3] + versatz[1]
    rot = []
    for y in range(y0, y1):
        for x in range(x0, x1):
            r, g, b, a = px[x, y]
            if a > 0 and r > 150 and g < 70 and b < 70:
                rot.append((r, g, b))
    if not rot:
        return 0
    rot.sort()
    basis = rot[len(rot) // 2]
    n = 0
    for y in range(y0, y1):
        for x in range(x0, x1):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            hell = max(r, g, b) > 70 and max(r, g, b) - min(r, g, b) < 60   # Grau/Weiss (Schild, Zahl)
            dunkelrot = r > 100 and g < 60 and b < 60 and r < basis[0] - 25   # Figur im Wappen
            if hell or dunkelrot:
                px[x, y] = basis + (255,)
                n += 1
    im.save(pfad)
    return n

if __name__ == "__main__":
    print(tilge(os.path.join(ROH, "start-zieltor-iso.png"), (0, 0)), "Pixel im Startbild")
    for f in sorted(glob.glob(os.path.join(ROH, "zieltor-iso-f*.png"))):
        print(os.path.basename(f), tilge(f, (4, 4)))
