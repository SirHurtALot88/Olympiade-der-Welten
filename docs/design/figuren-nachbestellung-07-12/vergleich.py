#!/usr/bin/env python3
"""Vorher/Nachher-Bogen der Blut-QS: je Streifen zwei Zeilen (alt, neu), alle Bilder bzw. jedes zweite.

    python3 -I docs/design/figuren-nachbestellung-07-12/vergleich.py <alt-ordner> <neu-ordner> <ausgabe.png> <slug>/<datei.png> ...

<alt-ordner>/<neu-ordner> enthalten <slug>/<datei.png> (z. B. docs/design/figuren-nachbestellung-07-12/alt und public/sprites/figuren).
"""
import os, sys

from PIL import Image, ImageDraw

alt_dir, neu_dir, out = sys.argv[1], sys.argv[2], sys.argv[3]
eintraege = sys.argv[4:]
MAXB = 9
LAB = 170


def bilder(pfad):
    im = Image.open(pfad).convert("RGBA")
    n = max(1, round(im.width / im.height))
    fw = im.width // n
    idx = list(range(n)) if n <= MAXB else [round(i * (n - 1) / (MAXB - 1)) for i in range(MAXB)]
    return [(i, im.crop((i * fw, 0, (i + 1) * fw, im.height))) for i in idx]


zeilen = []
for e in eintraege:
    for tag, d in (("vorher", alt_dir), ("nachher", neu_dir)):
        zeilen.append((f"{e}\n{tag}", bilder(os.path.join(d, e))))
cell = max(max(fr.height for _, fr in b) for _, b in zeilen) + 4
cell = max(cell, 84)
W = LAB + MAXB * cell
H = len(zeilen) * (cell + 2)
bogen = Image.new("RGBA", (W, H), (150, 150, 150, 255))
dr = ImageDraw.Draw(bogen)
for r, (label, b) in enumerate(zeilen):
    y = r * (cell + 2)
    if r % 2 == 0 and r:
        dr.line((0, y - 1, W, y - 1), fill=(60, 60, 60, 255), width=2)
    dr.text((4, y + 4), label, fill=(0, 0, 0, 255))
    for k, (i, fr) in enumerate(b):
        x = LAB + k * cell
        dr.rectangle((x, y, x + cell - 2, y + cell - 2), fill=(165, 165, 165, 255) if k % 2 else (158, 158, 158, 255))
        bogen.alpha_composite(fr, (x + (cell - fr.width) // 2, y + (cell - fr.height) // 2))
        dr.text((x + 2, y + 1), str(i), fill=(255, 255, 255, 255))
bogen.convert("RGB").save(out, optimize=True)
print(out)
