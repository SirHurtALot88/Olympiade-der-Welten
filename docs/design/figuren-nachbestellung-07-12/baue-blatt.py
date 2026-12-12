#!/usr/bin/env python3
"""Vergleichsblatt je Figur in einer Datei: oben vergleich-<slug>.png (Originalbild, 8 Richtungen x4, Arena-Groesse),
darunter <slug>/animationen-bogen.png (walk/angriff/treffer/tod x Sued/Ost/Nord, jedes zweite Bild, x2).
Vorher baue-vergleich.py und baue-animationsbogen.py laufen lassen. Nur Pillow, keine API.
Aufruf aus der Repo-Wurzel: python3.12 -I docs/design/figuren-nachbestellung-07-12/baue-blatt.py <slug> [...]"""
import os, sys
from PIL import Image

HIER = os.path.dirname(os.path.abspath(__file__))
for slug in sys.argv[1:]:
    oben = Image.open(os.path.join(HIER, f"vergleich-{slug}.png")).convert("RGB")
    unten = Image.open(os.path.join(HIER, slug, "animationen-bogen.png")).convert("RGB")
    out = Image.new("RGB", (max(oben.width, unten.width), oben.height + unten.height + 20), (34, 36, 44))
    out.paste(oben, (0, 0))
    out.paste(unten, (0, oben.height + 20))
    ziel = os.path.join(HIER, f"blatt-{slug}.png")
    out.save(ziel, optimize=True)
    print(ziel, out.size)
