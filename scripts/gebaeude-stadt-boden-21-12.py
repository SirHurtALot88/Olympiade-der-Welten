#!/usr/bin/env python3
"""Gebaeude-Stadt (21.12.): gemalter Boden der Stadt, ein Bild, keine Kacheln. 0 Generationen (reine Rechnung, feste Saat).

    python3 -I scripts/gebaeude-stadt-boden-21-12.py

768x192 px, Seitenverhaeltnis 4:1, wird in der Seite gestreckt (pixelig). Wiese aus weichem Rauschen in fuenf Gruenstufen mit Bayer-Raster,
ein geschwungener Weg (zwei Fussgaenger breit) mit hellem Rand und Kieseln, ein Abzweig zum Stadion, einzelne Blumen und Grasbueschel.
Der Weg liegt im Bild bei y = 66 bis 78 % (zwischen hinterer und vorderer Gebaeudereihe, siehe GebaeudeStadt.tsx).
"""
import os, math
import numpy as np
from PIL import Image

W_, H_ = 768, 192
AUS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public", "sprites", "gebaeude-stadt", "boden.png")
rng = np.random.default_rng(2112)


def rauschen(skala):
    gw, gh = W_ // skala + 3, H_ // skala + 3
    g = rng.random((gh, gw))
    im = Image.fromarray((g * 255).astype(np.uint8)).resize((gw * skala, gh * skala), Image.BICUBIC)
    return np.asarray(im, dtype=float)[:H_, :W_] / 255.0


n = 0.5 * rauschen(48) + 0.3 * rauschen(16) + 0.2 * rauschen(5)
bayer = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.0
bay = np.tile(bayer, (H_ // 4 + 1, W_ // 4 + 1))[:H_, :W_]
gruen = [(38, 84, 46), (48, 102, 52), (60, 122, 60), (74, 140, 66), (92, 156, 74)]
stufe = np.clip(((n - 0.30) / 0.40) * 3.0 + 1.0 + (bay - 0.5) * 0.9, 0, 4.999).astype(int)
bild = np.zeros((H_, W_, 3), dtype=np.uint8)
for i, c in enumerate(gruen):
    bild[stufe == i] = c


def bezier(punkte, t):
    # Catmull-Rom durch die Punkte
    p = np.array(punkte, dtype=float)
    seg = len(p) - 1
    s = min(int(t * seg), seg - 1)
    u = t * seg - s
    p0, p1, p2, p3 = p[max(s - 1, 0)], p[s], p[s + 1], p[min(s + 2, len(p) - 1)]
    return 0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u ** 2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u ** 3)


def weg(punkte, breite, kern=(176, 144, 98), rand=(122, 96, 64), licht=(204, 176, 128)):
    yy, xx = np.mgrid[0:H_, 0:W_]
    dist = np.full((H_, W_), 1e9)
    for k in range(1200):
        x, y = bezier(punkte, k / 1199)
        dist = np.minimum(dist, np.hypot((xx - x) * 0.7, (yy - y) * 1.0 * 1.6))  # etwas flacher: Iso-Perspektive
    inn = dist < breite
    ran = dist < breite + 2.2
    bild[ran] = rand
    bild[inn] = kern
    f = (n * 0.6 + bay * 0.4)
    bild[inn & (f > 0.62)] = licht
    bild[inn & (f < 0.34)] = tuple(int(c * 0.88) for c in kern)


# Hauptweg schlaengelt sich durch die Mitte (zwischen hinterer und vorderer Reihe), Abzweig zum Stadiontor
weg([(-10, 146), (70, 124), (150, 144), (250, 120), (330, 144), (384, 128), (470, 122), (560, 146), (650, 122), (730, 142), (780, 128)], 9.0)
weg([(384, 128), (385, 114), (384, 98)], 6.0)
# Blumen, Grasbueschel, Kiesel
for _ in range(120):
    x, y = int(rng.integers(0, W_)), int(rng.integers(0, H_))
    if tuple(bild[y, x]) in [tuple(c) for c in gruen]:
        farbe = [(230, 210, 90), (230, 230, 230), (214, 110, 120)][int(rng.integers(0, 3))] if rng.random() < 0.3 else tuple(int(c * 0.7) for c in gruen[1])
        bild[y, x] = farbe
        if rng.random() < 0.5 and y > 0:
            bild[y - 1, x] = tuple(int(c * 0.8) for c in gruen[2])
os.makedirs(os.path.dirname(AUS), exist_ok=True)
Image.fromarray(bild).save(AUS)
print(AUS)
