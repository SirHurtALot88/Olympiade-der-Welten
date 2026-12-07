#!/usr/bin/env python3
"""Groessenvergleich v3 Textweg 128 / 168 / 256 (Abyssalfin) gegen Kanon 80: Hauptbild (Sued) und Ost/Nord in
Originalgroesse, darunter alles auf Kanon-Figurhoehe in Arena-Spielgroesse (auf gleiche Hoehe normiert, naechster
Nachbar wie der Spiel-Motor, drei Massstaebe), dazu der Walk-Filmstreifen der 256er-Figur. Aufruf: python3 baue-bogen-groessen.py"""
import os, glob
from PIL import Image, ImageDraw, ImageFont

HIER = os.path.dirname(os.path.abspath(__file__))
WEGE = [("kanon-abyssalfin", "Kanon 80"), ("v3-128", "v3 128"), ("v3-168", "v3 168"), ("v3-256", "v3 256")]
ANS = [("south", "Süd"), ("east", "Ost"), ("north", "Nord")]
HG = (24, 26, 32, 255)


def schrift(n):
    p = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
    return ImageFont.truetype(p, n) if os.path.exists(p) else ImageFont.load_default()


def karo(w, h, a=(58, 60, 68), b=(72, 74, 84), k=8):
    im = Image.new("RGBA", (w, h), a + (255,))
    d = ImageDraw.Draw(im)
    for y in range(0, h, k):
        for x in range(0, w, k):
            if (x // k + y // k) % 2:
                d.rectangle([x, y, x + k - 1, y + k - 1], fill=b + (255,))
    return im


def lade(weg, r):
    return Image.open(os.path.join(HIER, weg, r + ".png")).convert("RGBA")


def hoehe(im):
    bb = im.getbbox()
    return bb[3] - bb[1]


def main():
    f, fk = schrift(15), schrift(12)
    breite = 20 + 3 * (80 + 128 + 168 + 256 + 4 * 8) + 20
    h_orig = 30 + 256 + 40
    filme = [(n, t, [Image.open(p).convert("RGBA") for p in sorted(glob.glob(os.path.join(HIER, n, "*.png")))]) for n, t in (
        ("v3-128-walk-south", "v3 128, 16 Bilder + Startbild, 1,0 Gen. gemessen"),
        ("v3-168-walk-south", "v3 168, 12 Bilder + Startbild, 1,0 Gen. gemessen"),
        ("v3-256-walk-south", "v3 256, 16 Bilder + Startbild, 2,0 Gen. gemessen"))]
    fw = (breite - 20) // 17
    h_film = len(filme) * (26 + fw + 6)
    bild = Image.new("RGBA", (breite, h_orig + 3 * (30 + 130) + h_film + 20), HG)
    d = ImageDraw.Draw(bild)
    d.text((10, 6), "Originalgröße 1:1 (je Ansicht: Kanon 80, v3 128, v3 168, v3 256)", font=f, fill=(240, 240, 245))
    x = 20
    for r, kz in ANS:
        for weg, name in WEGE:
            im = lade(weg, r)
            feld = karo(im.width, im.height)
            feld.alpha_composite(im)
            bild.paste(feld, (x, 30 + 256 - im.height))
            d.text((x + 2, 30 + 256 + 4), "%s %s\nFigur %d px" % (name, kz, hoehe(im)), font=fk, fill=(170, 175, 190))
            x += im.width + 8
    # Wie die Arena zeichnet (arena-engine/11-01-figur-pixel.js, zeichnePixelFigur): jede Figur wird auf
    # PIXEL_HOEHE = 52 px mal Arena-Massstab normiert (Faktor auf 0,3 bis 1,8 begrenzt), imageSmoothingEnabled=false.
    for zi, (zielh, titel) in enumerate(((52, "Maßstab 1,0 (52 px)"), (78, "Maßstab 1,5 (78 px)"), (104, "Maßstab 2,0 (104 px)"))):
        y = h_orig + zi * 160
        d.text((10, y + 6), "Arena-Spielgröße, %s: alle Figuren auf dieselbe Höhe normiert, nächster Nachbar wie der Spiel-Motor" % titel, font=f, fill=(240, 240, 245))
        bo = Image.new("RGBA", (breite - 20, 130), (22, 20, 30, 255))
        bd = ImageDraw.Draw(bo)
        for yy in range(130):
            t = yy / 130
            bd.line([(0, yy), (bo.width, yy)], fill=(int(26 + 22 * t), int(24 + 16 * t), int(38 + 14 * t), 255))
        x = 10
        for weg, name in WEGE:
            bd.text((x, 2), name, font=fk, fill=(190, 195, 210))
            for r, _ in ANS:
                im = lade(weg, r)
                im = im.crop(im.getbbox())
                fak = max(0.3, min(1.8, zielh / hoehe(lade(weg, "south"))))
                g = im.resize((max(1, round(im.width * fak)), max(1, round(im.height * fak))), Image.NEAREST)
                sch = Image.new("RGBA", bo.size, (0, 0, 0, 0))
                ImageDraw.Draw(sch).ellipse([x + g.width // 2 - 18, 118, x + g.width // 2 + 18, 128], fill=(0, 0, 0, 110))
                bo.alpha_composite(sch)
                bo.alpha_composite(g, (x, 124 - g.height))
                x += max(g.width, 60) + 26
            x += 50
        bild.paste(bo, (10, y + 30))
    y = h_orig + 480
    for n, t, fr in filme:
        d.text((10, y + 6), "Filmstreifen Fortbewegung Süd: %s, Canvas %d (auf Feldbreite verkleinert)" % (t, fr[0].width), font=f, fill=(240, 240, 245))
        for i, im in enumerate(fr):
            feld = karo(fw, fw)
            feld.alpha_composite(im.resize((fw, fw), Image.LANCZOS))
            bild.paste(feld, (10 + i * fw, y + 26))
        y += 26 + fw + 6
    bild.convert("RGB").save(os.path.join(HIER, "vergleichsbogen-groessen.png"))
    print("bogen", bild.size, [(n, len(fr), fr[0].size) for n, _, fr in filme])
    for weg, _ in WEGE:
        for r in ["south", "south-east", "east", "north-east", "north", "north-west", "west", "south-west"]:
            im = lade(weg, r)
            print(weg, r, im.size, im.getbbox(), "hoch", hoehe(im), "Farben", len(im.getcolors(9999999)))


main()
