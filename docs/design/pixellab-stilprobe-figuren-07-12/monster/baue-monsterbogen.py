#!/usr/bin/env python3
"""Vergleichsbogen der Monster-Probe (Leviathan): Kanon gegen v3-Referenzmodus, dazu die Walk-Animation
Sued als Filmstreifen. Aufruf: python3 baue-monsterbogen.py"""
import os, glob
from PIL import Image, ImageDraw, ImageFont, ImageChops

HIER = os.path.dirname(os.path.abspath(__file__))
WURZEL = os.path.abspath(os.path.join(HIER, "..", "..", "..", ".."))
RICHT = ["south", "south-east", "east", "north-east", "north", "north-west", "west", "south-west"]
KURZ = ["Süd", "Südost", "Ost", "Nordost", "Nord", "Nordwest", "West", "Südwest"]
WEGE = [("kanon", "Kanon", "create-character-pro (10 Gen.)"), ("v3", "v3 Referenzmodus", "Kanon-Süd als Vorlage (1 Gen.)"),
        ("v3-60", "v3 Textweg 60×60", "ohne Vorlage (2 Gen.), nur Beleg")]
Z, ZG, LINKS, KOPF = 2, 3, 250, 34
HG = (24, 26, 32, 255)


def schrift(n):
    p = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
    return ImageFont.truetype(p, n) if os.path.exists(p) else ImageFont.load_default()


def lade(weg, r):
    """Immer auf 80x80 gepolstert (unten buendig, mittig), nie skaliert."""
    im = Image.open(os.path.join(HIER, weg, r + ".png")).convert("RGBA")
    if im.size == (80, 80):
        return im
    feld = Image.new("RGBA", (80, 80), (0, 0, 0, 0))
    feld.alpha_composite(im, ((80 - im.width) // 2, 80 - im.height))
    return feld


def roh(weg, r):
    return Image.open(os.path.join(HIER, weg, r + ".png"))


def karo(w, h, a=(58, 60, 68), b=(72, 74, 84), k=8):
    im = Image.new("RGBA", (w, h), a + (255,))
    d = ImageDraw.Draw(im)
    for y in range(0, h, k):
        for x in range(0, w, k):
            if (x // k + y // k) % 2:
                d.rectangle([x, y, x + k - 1, y + k - 1], fill=b + (255,))
    return im


def walk_kanon():
    s = Image.open(os.path.join(WURZEL, "public/sprites/figuren/leviathan/walk-south.png")).convert("RGBA")
    n = 17
    w = s.width // n
    return [s.crop((i * w, 0, (i + 1) * w, s.height)) for i in range(n)]


def walk_v3():
    return [Image.open(p).convert("RGBA") for p in sorted(glob.glob(os.path.join(HIER, "v3-walk-south", "*.png")))]


def main():
    f, fk = schrift(15), schrift(12)
    cz = 80 * Z
    breite = LINKS + 8 * cz + 20
    h_rot = KOPF + len(WEGE) * (cz + 8)
    lz = 80 * ZG
    h_lupe = 30 + lz + 10
    h_arena = 30 + 150
    filme = [("Kanon walk Süd (2 Gen. hochgerechnet, Canvas %d)", walk_kanon()), ("v3 walk Süd (2,0 Gen. gemessen, Canvas %d)", walk_v3())]
    fw = (breite - 20) // 17
    h_film = sum(26 + fw + 6 for _ in filme)
    bild = Image.new("RGBA", (breite, h_rot + h_lupe + h_arena + h_film + 20), HG)
    d = ImageDraw.Draw(bild)
    for i, k in enumerate(KURZ):
        d.text((LINKS + i * cz + cz // 2, 10), k, font=f, fill=(220, 220, 230), anchor="mt")
    for zi, (weg, name, rest) in enumerate(WEGE):
        y = KOPF + zi * (cz + 8)
        d.text((10, y + cz // 2 - 18), "Leviathan: " + name, font=f, fill=(240, 240, 245))
        d.text((10, y + cz // 2 + 2), rest, font=fk, fill=(170, 175, 190))
        d.text((10, y + cz // 2 + 20), "Canvas %dx%d" % roh(weg, "south").size, font=fk, fill=(170, 175, 190))
        for i, r in enumerate(RICHT):
            im = lade(weg, r)
            feld = karo(cz, cz)
            g = im.resize((im.width * Z, im.height * Z), Image.NEAREST)
            feld.alpha_composite(g, ((cz - g.width) // 2, (cz - g.height) // 2))
            bild.paste(feld, (LINKS + i * cz, y))
            d.rectangle([LINKS + i * cz, y, LINKS + i * cz + cz - 1, y + cz - 1], outline=(20, 20, 24))
    y = h_rot
    d.text((10, y + 6), "Lupe 3×: Ost, Nord, West (Süd ist die Vorlage und in beiden Zeilen dasselbe Bild)", font=f, fill=(240, 240, 245))
    x = 20
    for r, kz in (("east", "Ost"), ("north", "Nord"), ("west", "West")):
        for weg, name, _ in WEGE[:2]:
            im = lade(weg, r)
            feld = Image.new("RGBA", (lz, lz), (46, 48, 56, 255))
            feld.alpha_composite(im.resize((im.width * ZG, im.height * ZG), Image.NEAREST))
            bild.paste(feld, (x, y + 30))
            d.text((x + 4, y + 32), weg + " " + kz, font=fk, fill=(170, 175, 190))
            x += lz + 4
        x += 12
    y = h_rot + h_lupe
    d.text((10, y + 6), "Spielgröße 1:1 auf dunklem Arena-Boden (alle 8 Richtungen, Füße auf einer Linie)", font=f, fill=(240, 240, 245))
    sb = (breite - 40) // 3
    for wi, (weg, name, _) in enumerate(WEGE):
        boden = Image.new("RGBA", (sb, 150), (22, 20, 30, 255))
        bd = ImageDraw.Draw(boden)
        for yy in range(150):
            t = yy / 150
            bd.line([(0, yy), (sb, yy)], fill=(int(26 + 22 * t), int(24 + 16 * t), int(38 + 14 * t), 255))
        for xx in range(0, sb + 60, 64):
            bd.line([(xx, 60), (xx - 40, 150)], fill=(60, 52, 70, 255))
        bd.line([(0, 60), (sb, 60)], fill=(70, 60, 84, 255))
        bd.text((6, 6), name, font=fk, fill=(190, 195, 210))
        x = 2
        for r in RICHT:
            im = lade(weg, r)
            bb = im.getbbox()
            sch = Image.new("RGBA", boden.size, (0, 0, 0, 0))
            mx = x + (bb[0] + bb[2]) // 2
            ImageDraw.Draw(sch).ellipse([mx - 22, 127, mx + 22, 139], fill=(0, 0, 0, 110))
            boden.alpha_composite(sch)
            boden.alpha_composite(im, (x, 136 - bb[3]))
            x += 61
        bild.paste(boden, (10 + wi * (sb + 10), y + 30))
    y = h_rot + h_lupe + h_arena
    for titel, fr in filme:
        d.text((10, y + 6), "Filmstreifen " + titel % fr[0].width + ", %d Bilder (Bild 0 = Grundpose)" % len(fr), font=f, fill=(240, 240, 245))
        for i, im in enumerate(fr):
            feld = karo(fw, fw)
            feld.alpha_composite(im, ((fw - im.width) // 2, (fw - im.height) // 2))
            bild.paste(feld, (10 + i * fw, y + 26))
            d.text((10 + i * fw + 3, y + 28), str(i), font=fk, fill=(170, 175, 190))
        y += 26 + fw + 6
    bild.convert("RGB").save(os.path.join(HIER, "vergleichsbogen-monster.png"))
    print("bogen", bild.size)
    for weg, _, _ in WEGE:
        for r in RICHT:
            im = roh(weg, r).convert("RGBA")
            bb = im.getbbox()
            print(weg, r, im.size, bb, "hoch", bb[3] - bb[1], "breit", bb[2] - bb[0], "Farben", len(im.getcolors(999999) or []))
    k, v = lade("kanon", "south"), lade("v3", "south")
    print("Sued identisch:", ImageChops.difference(k, v).getbbox() is None)
    for titel, fr in filme:
        print(titel[:14], len(fr), fr[0].size, [im.getbbox() for im in fr[:3]], "Farben", len(fr[8].getcolors(999999)))
    # Semitransparente Pixel (weiche Kanten) je Weg
    for weg, _, _ in WEGE:
        print(weg, "halbtransparent:", sum(sum(1 for a in lade(weg, r).getchannel("A").getdata() if 0 < a < 255) for r in RICHT))


main()
