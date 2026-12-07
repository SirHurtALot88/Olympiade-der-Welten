#!/usr/bin/env python3
"""Vergleichsbogen der 128er-Probe (Abyssalfin, Kreatur ohne Beine): Kanon 80x80 gegen v3 Textweg 128x128.
Zeigt die v3-Figur in Originalgroesse und auf 80x80 heruntergerechnet (wie sie im Spiel neben Kanon-Figuren
wirken wuerde), dazu den Walk-Filmstreifen. Aufruf: python3 baue-bogen-128.py"""
import os, glob
from PIL import Image, ImageDraw, ImageFont

HIER = os.path.dirname(os.path.abspath(__file__))
WURZEL = os.path.abspath(os.path.join(HIER, "..", "..", "..", ".."))
RICHT = ["south", "south-east", "east", "north-east", "north", "north-west", "west", "south-west"]
KURZ = ["Süd", "Südost", "Ost", "Nordost", "Nord", "Nordwest", "West", "Südwest"]
LINKS, KOPF, CZ = 250, 34, 160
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


def kanon(r):
    return Image.open(os.path.join(HIER, "kanon-abyssalfin", r + ".png")).convert("RGBA")


def v3(r):
    return Image.open(os.path.join(HIER, "v3-128", r + ".png")).convert("RGBA")


def v3_klein(r):
    """128 -> 80 (Faktor 0,625). Naechster Nachbar, damit harte Pixel bleiben; so wuerde der Motor skalieren."""
    return v3(r).resize((80, 80), Image.NEAREST)


def streifen(pfad, n):
    s = Image.open(pfad).convert("RGBA")
    w = s.width // n
    return [s.crop((i * w, 0, (i + 1) * w, s.height)) for i in range(n)]


def boden(b, titel, bilder, fk, schritt, x0=4):
    bo = Image.new("RGBA", (b, 170), (22, 20, 30, 255))
    bd = ImageDraw.Draw(bo)
    for yy in range(170):
        t = yy / 170
        bd.line([(0, yy), (b, yy)], fill=(int(26 + 22 * t), int(24 + 16 * t), int(38 + 14 * t), 255))
    for xx in range(0, b + 60, 64):
        bd.line([(xx, 60), (xx - 40, 170)], fill=(60, 52, 70, 255))
    bd.line([(0, 60), (b, 60)], fill=(70, 60, 84, 255))
    bd.text((6, 4), titel, font=fk, fill=(190, 195, 210))
    x = x0
    for im in bilder:
        bb = im.getbbox()
        sch = Image.new("RGBA", bo.size, (0, 0, 0, 0))
        mx = x + (bb[0] + bb[2]) // 2
        hb = max(10, (bb[2] - bb[0]) // 3)
        ImageDraw.Draw(sch).ellipse([mx - hb, 150, mx + hb, 162], fill=(0, 0, 0, 110))
        bo.alpha_composite(sch)
        bo.alpha_composite(im, (x, 158 - bb[3]))
        x += schritt
    return bo


def main():
    f, fk = schrift(15), schrift(12)
    breite = LINKS + 8 * CZ + 20
    zeilen = [("Abyssalfin: Kanon", "create-character-pro 80×80 (10 Gen.)", "2× vergrößert", lambda r: kanon(r).resize((160, 160), Image.NEAREST)),
              ("v3 Textweg 128×128", "Originalgröße 1:1 (3,0 Gen.)", "Figur 120 px hoch", v3),
              ("v3 128 → 80 gerechnet", "Spielgröße, 2× vergrößert", "Figur 75 px hoch", lambda r: v3_klein(r).resize((160, 160), Image.NEAREST))]
    h_rot = KOPF + len(zeilen) * (CZ + 8)
    walk_k = streifen(os.path.join(WURZEL, "public/sprites/figuren/abyssalfin/walk-south.png"), 17)
    walk_v = [Image.open(p).convert("RGBA") for p in sorted(glob.glob(os.path.join(HIER, "v3-128-walk-south", "*.png")))]
    fw = (breite - 20) // 17
    filme = [("Kanon walk Süd (Canvas %d, 2 Gen. hochgerechnet)" % walk_k[0].width, walk_k)]
    if walk_v:
        filme.append(("v3 128 Fortbewegung Süd (Canvas %d, 1,0 Gen. gemessen), auf Feldbreite verkleinert" % walk_v[0].width, walk_v))
    h_film = len(filme) * (26 + fw + 6)
    bild = Image.new("RGBA", (breite, h_rot + 30 + 170 + h_film + 20), HG)
    d = ImageDraw.Draw(bild)
    for i, k in enumerate(KURZ):
        d.text((LINKS + i * CZ + CZ // 2, 10), k, font=f, fill=(220, 220, 230), anchor="mt")
    for zi, (name, rest, rest2, hol) in enumerate(zeilen):
        y = KOPF + zi * (CZ + 8)
        d.text((10, y + CZ // 2 - 18), name, font=f, fill=(240, 240, 245))
        d.text((10, y + CZ // 2 + 2), rest, font=fk, fill=(170, 175, 190))
        d.text((10, y + CZ // 2 + 20), rest2, font=fk, fill=(170, 175, 190))
        for i, r in enumerate(RICHT):
            g = hol(r)
            feld = karo(CZ, CZ)
            feld.alpha_composite(g, ((CZ - g.width) // 2, (CZ - g.height) // 2))
            bild.paste(feld, (LINKS + i * CZ, y))
            d.rectangle([LINKS + i * CZ, y, LINKS + i * CZ + CZ - 1, y + CZ - 1], outline=(20, 20, 24))
    y = h_rot
    d.text((10, y + 6), "Spielgröße 1:1 auf dunklem Arena-Boden (alle 8 Richtungen, Füße auf einer Linie)", font=f, fill=(240, 240, 245))
    b1, b2 = 400, 400
    b3 = breite - 40 - b1 - b2
    bild.paste(boden(b1, "Kanon 80×80", [kanon(r) for r in RICHT], fk, 48), (10, y + 30))
    bild.paste(boden(b2, "v3 128 auf 80 gerechnet", [v3_klein(r) for r in RICHT], fk, 48), (20 + b1, y + 30))
    bild.paste(boden(b3, "v3 128 Originalgröße", [v3(r) for r in RICHT], fk, 86, -12), (30 + b1 + b2, y + 30))
    y = h_rot + 30 + 170
    for titel, fr in filme:
        d.text((10, y + 6), "Filmstreifen " + titel + ", %d Bilder" % len(fr), font=f, fill=(240, 240, 245))
        for i, im in enumerate(fr):
            feld = karo(fw, fw)
            if im.width > fw:
                im = im.resize((fw, fw), Image.NEAREST)
            feld.alpha_composite(im, ((fw - im.width) // 2, (fw - im.height) // 2))
            bild.paste(feld, (10 + i * fw, y + 26))
            d.text((10 + i * fw + 3, y + 28), str(i), font=fk, fill=(170, 175, 190))
        y += 26 + fw + 6
    bild.convert("RGB").save(os.path.join(HIER, "vergleichsbogen-128.png"))
    print("bogen", bild.size, "walk v3:", len(walk_v), walk_v[0].size if walk_v else None, [im.getbbox() for im in walk_v[:1]])
    for r in RICHT:
        k, v = kanon(r), v3(r)
        print(r, "kanon", k.getbbox(), len(k.getcolors(99999)), "v3", v.getbbox(), len(v.getcolors(99999)), "klein", v3_klein(r).getbbox())


main()
