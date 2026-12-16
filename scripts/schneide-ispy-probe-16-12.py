#!/usr/bin/env python3
"""Zuschnitt der I-Spy-Probe (16.12.): nimmt den Boden (Diorama) von den Rohbildern weg, 0 Generationen.
    python3 -I scripts/schneide-ispy-probe-16-12.py   -> data/generated/ispy-assets-roh/*_ausgeschnitten.png
"""
import os
from PIL import Image, ImageDraw
W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(W, "data", "generated", "ispy-assets-roh")
# Behalte-Polygone in Bildpixeln (alles ausserhalb wird durchsichtig)
POLY = {
 "p_gewoelbe": [[(0,0),(192,0),(192,104),(184,104),(96,74),(8,103),(0,103)]],
 "p_hinweiswand": [[(0,0),(192,0),(192,100),(168,118),(96,86),(20,124),(0,120)], [(118,80),(172,80),(172,134),(118,134)]],
 "p_torkammer": [[(0,0),(192,0),(192,138),(176,150),(168,152),(150,146),(136,150),(128,140),(124,126),(110,122),(62,106),(50,114),(24,118),(10,114),(0,110)]],
}
for n, polys in POLY.items():
    im = Image.open(os.path.join(D, n + ".png")).convert("RGBA")
    m = Image.new("L", im.size, 0); d = ImageDraw.Draw(m)
    for p in polys: d.polygon(p, fill=255)
    out = Image.new("RGBA", im.size, (0, 0, 0, 0)); out.paste(im, (0, 0), m)
    out = out.crop(out.getbbox()); out.save(os.path.join(D, n + "_ausgeschnitten.png"))
    print(n, out.size)
