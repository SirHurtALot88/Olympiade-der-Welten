#!/usr/bin/env python3
"""Kontaktbogen der Animationen einer neuen Figur (aus public/sprites/figuren/<slug>/<art>-<richtung>.png):
Zeilen walk/angriff/treffer/tod je Sued/Ost/Nord, bei 17 Bildern jedes zweite, Darstellung x2.
Aufruf aus der Repo-Wurzel: python3 -I docs/design/figuren-nachbestellung-07-12/baue-animationsbogen.py <slug> [...]"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont

HIER = os.path.dirname(os.path.abspath(__file__))
WURZEL = os.path.abspath(os.path.join(HIER, "..", "..", ".."))
FONT = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 16)
F = 2


def bogen(slug):
    idx = json.load(open(os.path.join(WURZEL, "data", "generated", "figuren-sprites.json")))[slug]
    frames = {g["kind"]: g["frames"] for g in idx["animationen"]}
    zeilen = []
    for art in ("walk", "angriff", "treffer", "tod"):
        for r in ("south", "east", "north"):
            p = os.path.join(WURZEL, "public", "sprites", "figuren", slug, f"{art}-{r}.png")
            im = Image.open(p).convert("RGBA")
            n = frames[art]
            fw = im.width // n
            wahl = list(range(0, n, 2)) if n > 9 else list(range(n))
            bilder = [im.crop((i * fw, 0, (i + 1) * fw, im.height)) for i in wahl]
            zeilen.append((f"{art} {r} ({n} B., {fw}px)", bilder))
    zw = max(b[0].width for _, b in zeilen) * F
    zh = max(b[0].height for _, b in zeilen) * F
    spalten = max(len(b) for _, b in zeilen)
    out = Image.new("RGBA", (250 + spalten * (zw + 4), len(zeilen) * (zh + 6) + 10), (34, 36, 44, 255))
    d = ImageDraw.Draw(out)
    for z, (name, bilder) in enumerate(zeilen):
        y = 6 + z * (zh + 6)
        d.text((8, y + zh // 2 - 8), name, font=FONT, fill=(230, 230, 235))
        for s, b in enumerate(bilder):
            c = Image.new("RGBA", (b.width * F, b.height * F), (58, 60, 70, 255))
            c.alpha_composite(b.resize((b.width * F, b.height * F), Image.NEAREST))
            out.alpha_composite(c, (250 + s * (zw + 4), y))
    ziel = os.path.join(HIER, slug, "animationen-bogen.png")
    out.convert("RGB").save(ziel)
    print(ziel, out.size)


for s in sys.argv[1:]:
    bogen(s)
