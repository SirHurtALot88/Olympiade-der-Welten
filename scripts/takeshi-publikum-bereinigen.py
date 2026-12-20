#!/usr/bin/env python3
"""Takeshi-Iso Politur Scheibe 2 (18.12.): public/sprites/arena/tdm/publikum_sitz_b.png ist ein voll deckendes Rechteck mit schwarzem Untergrund (das Bild des
TDM-Publikums steht dort auf dunkler Buehne). Auf dem Takeshi-Boden ergibt das die dunklen Baender hinter den Zuschauerreihen. Diese Fassung schneidet den
schwarzen Untergrund frei: alles Fast-Schwarze (Summe RGB < 45), das ueber 8 Nachbarn mit dem Bildrand zusammenhaengt, wird durchsichtig; schwarze Umrisse im
Inneren bleiben. Die Quelle wird nicht veraendert. Keine PixelLab-Aufrufe. Aufruf: python3 scripts/takeshi-publikum-bereinigen.py"""
import os
from collections import deque
import numpy as np
from PIL import Image

WURZEL = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
QUELLE = os.path.join(WURZEL, "public", "sprites", "arena", "tdm", "publikum_sitz_b.png")
ZIEL = os.path.join(WURZEL, "public", "sprites", "arena", "takeshi-iso", "publikum_sitz_b.png")
s = np.array(Image.open(QUELLE).convert("RGBA")).astype(int)
h, w = s.shape[:2]
dunkel = (s[..., 3] > 0) & (s[..., 0] + s[..., 1] + s[..., 2] < 45)
frei = dunkel | (s[..., 3] == 0)
gesehen = np.zeros((h, w), bool)
q = deque()
for y in range(h):
    for x in range(w):
        if (x in (0, w - 1) or y in (0, h - 1)) and frei[y, x]:
            gesehen[y, x] = True
            q.append((y, x))
while q:
    y, x = q.popleft()
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            yy, xx = y + dy, x + dx
            if 0 <= yy < h and 0 <= xx < w and not gesehen[yy, xx] and frei[yy, xx]:
                gesehen[yy, xx] = True
                q.append((yy, xx))
o = s.copy()
o[gesehen, 3] = 0
Image.fromarray(o.astype("uint8"), "RGBA").save(ZIEL)
print("durchsichtig gemacht:", int(gesehen.sum()), "von", h * w)
