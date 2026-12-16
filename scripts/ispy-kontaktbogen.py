#!/usr/bin/env python3
"""Kontaktbogen fuer I-Spy-Rohbilder: python3 -I scripts/ispy-kontaktbogen.py <ausgabe.png> <skala> <datei>...  (dunkler Grund, Name darunter)"""
import sys, os
from PIL import Image, ImageDraw
aus, S, dateien = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
ims = [Image.open(f).convert("RGBA") for f in dateien]
ims = [i.resize((i.width * S, i.height * S), Image.NEAREST) for i in ims]
spalten = min(len(ims), int(os.environ.get('SPALTEN', 4))); zeilen = (len(ims) + spalten - 1) // spalten
zw = max(i.width for i in ims) + 20; zh = max(i.height for i in ims) + 36
b = Image.new("RGBA", (zw * spalten + 20, zh * zeilen + 20), (24, 28, 40, 255)); d = ImageDraw.Draw(b)
for k, (f, i) in enumerate(zip(dateien, ims)):
    x = 20 + (k % spalten) * zw; y = 10 + (k // spalten) * zh
    b.alpha_composite(i, (x, y)); d.text((x, y + i.height + 6), f.split("/")[-1].replace(".png", ""), fill=(255, 220, 120, 255))
b.convert("RGB").save(aus)
