#!/usr/bin/env python3
"""Setzt den Vergleichsbogen der Stilprobe zusammen (PIL). Aufruf: python3 baue-vergleichsbogen.py"""
import os
from PIL import Image, ImageDraw, ImageFont

HIER = os.path.dirname(os.path.abspath(__file__))
RICHT = ["south", "south-east", "east", "north-east", "north", "north-west", "west", "south-west"]
KURZ = ["Süd", "Südost", "Ost", "Nordost", "Nord", "Nordwest", "West", "Südwest"]
WEGE = [("kanon", "Kanon: create-character-pro (10 Gen.)"), ("v3", "create-character-v3 (2 Gen.)"), ("proflash", "Pro Flash (6 Gen.)")]
Z = 2    # Rotationsreihe in 2-facher Groesse
ZG = 3   # Lupe in 3-facher Groesse
LINKS, KOPF = 250, 34


def schrift(n):
    p = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
    return ImageFont.truetype(p, n) if os.path.exists(p) else ImageFont.load_default()


def lade(weg, r):
    return Image.open(os.path.join(HIER, weg, r + ".png")).convert("RGBA")


def karo(w, h, a=(58, 60, 68), b=(72, 74, 84), k=8):
    im = Image.new("RGBA", (w, h), a + (255,))
    d = ImageDraw.Draw(im)
    for y in range(0, h, k):
        for x in range(0, w, k):
            if (x // k + y // k) % 2:
                d.rectangle([x, y, x + k - 1, y + k - 1], fill=b + (255,))
    return im


def main():
    f, fk = schrift(15), schrift(12)
    groessen = {w: lade(w, "south").size for w, _ in WEGE}
    zmax = max(max(s) for s in groessen.values())
    cz = zmax * Z
    breite = LINKS + 8 * cz + 20
    h_rot = KOPF + len(WEGE) * (cz + 8)
    lz = zmax * ZG
    h_lupe = 30 + lz + 10
    h_arena = 30 + 150
    bild = Image.new("RGBA", (breite, h_rot + h_lupe + h_arena + 20), (24, 26, 32, 255))
    d = ImageDraw.Draw(bild)
    for i, k in enumerate(KURZ):
        d.text((LINKS + i * cz + cz // 2, 10), k, font=f, fill=(220, 220, 230), anchor="mt")
    for zi, (weg, titel) in enumerate(WEGE):
        y = KOPF + zi * (cz + 8)
        name, rest = (titel.split(": ") if ": " in titel else (titel.split(" (")[0], "(" + titel.split(" (")[1]))
        d.text((10, y + cz // 2 - 18), name, font=f, fill=(240, 240, 245))
        d.text((10, y + cz // 2 + 2), rest, font=fk, fill=(170, 175, 190))
        d.text((10, y + cz // 2 + 20), "Canvas %dx%d" % groessen[weg], font=fk, fill=(170, 175, 190))
        for i, r in enumerate(RICHT):
            im = lade(weg, r)
            feld = karo(cz, cz)
            g = im.resize((im.width * Z, im.height * Z), Image.NEAREST)
            feld.alpha_composite(g, ((cz - g.width) // 2, (cz - g.height) // 2))
            bild.paste(feld, (LINKS + i * cz, y))
            d.rectangle([LINKS + i * cz, y, LINKS + i * cz + cz - 1, y + cz - 1], outline=(20, 20, 24))
    # Lupe 3x: Sued und Ost je Weg
    y = h_rot
    d.text((10, y + 6), "Lupe 3×: Süd und Ost", font=f, fill=(240, 240, 245))
    x = 20
    for weg, titel in WEGE:
        for r in ("south", "east"):
            im = lade(weg, r)
            feld = Image.new("RGBA", (lz, lz), (46, 48, 56, 255))
            g = im.resize((im.width * ZG, im.height * ZG), Image.NEAREST)
            feld.alpha_composite(g, ((lz - g.width) // 2, (lz - g.height) // 2))
            bild.paste(feld, (x, y + 30))
            d.text((x + 4, y + 32), weg + " " + ("Süd" if r == "south" else "Ost"), font=fk, fill=(170, 175, 190))
            x += lz + 4
        x += 12
    # Spielgroesse 1:1 auf dunklem Arena-Boden, je Weg ein Streifen
    y = h_rot + h_lupe
    d.text((10, y + 6), "Spielgröße 1:1 auf dunklem Arena-Boden (alle 8 Richtungen, Füße auf einer Linie)", font=f, fill=(240, 240, 245))
    sb = (breite - 40) // 3
    for wi, (weg, titel) in enumerate(WEGE):
        boden = Image.new("RGBA", (sb, 150), (22, 20, 30, 255))
        bd = ImageDraw.Draw(boden)
        for yy in range(150):
            t = yy / 150
            bd.line([(0, yy), (sb, yy)], fill=(int(26 + 22 * t), int(24 + 16 * t), int(38 + 14 * t), 255))
        for xx in range(0, sb + 60, 64):
            bd.line([(xx, 60), (xx - 40, 150)], fill=(60, 52, 70, 255))
        bd.line([(0, 60), (sb, 60)], fill=(70, 60, 84, 255))
        bd.text((6, 6), titel.split(" (")[0], font=fk, fill=(190, 195, 210))
        x = 8
        for r in RICHT:
            im = lade(weg, r)
            bb = im.getbbox() or (0, 0, im.width, im.height)
            sch = Image.new("RGBA", boden.size, (0, 0, 0, 0))
            mx = x + (bb[0] + bb[2]) // 2 - 10
            ImageDraw.Draw(sch).ellipse([mx - 14, 128, mx + 14, 138], fill=(0, 0, 0, 110))
            boden.alpha_composite(sch)
            boden.alpha_composite(im, (x - 10, 134 - bb[3]))
            x += 60
        bild.paste(boden, (10 + wi * (sb + 10), y + 30))
    bild.convert("RGB").save(os.path.join(HIER, "vergleichsbogen.png"))
    for weg, _ in WEGE:
        for r in RICHT:
            im = lade(weg, r)
            print(weg, r, im.size, im.getbbox(), len(im.getcolors(999999) or []))


main()
