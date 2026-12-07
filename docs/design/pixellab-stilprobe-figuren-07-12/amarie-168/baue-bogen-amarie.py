#!/usr/bin/env python3
"""Vergleichsblatt Amarie: Originalbild, Kanon 80 (4x) und Pro 168 (2x) in gleicher Anzeigegroesse, je acht Richtungen,
Arena-Spielgroesse (naechster Nachbar wie der Spiel-Motor) und Walk-Sued-Filmstreifen (Kanon 16+1 Bilder, Pro 12+1).
Aufruf: /usr/bin/python3 baue-bogen-amarie.py"""
import os, glob
from PIL import Image, ImageDraw, ImageFont

HIER = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HIER, "..", "..", "..", ".."))
WEGE = [("../kanon", "Kanon 80 (create-character-pro 80 mit Originalbild, 21.11., 10 Gen.) – Anzeige 4×", 4, "Kanon 80"),
        ("pro", "PRO 168 (create-character-pro 168, create_from_concept mit Originalbild, 25,0 Gen.) – Anzeige 2×", 2, "PRO 168")]
R8 = [("south", "Süd"), ("south-east", "Südost"), ("east", "Ost"), ("north-east", "Nordost"), ("north", "Nord"),
      ("north-west", "Nordwest"), ("west", "West"), ("south-west", "Südwest")]
HG, HELL, GRAU = (24, 26, 32, 255), (240, 240, 245), (170, 175, 190)
Z = 336


def schrift(n):
    p = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
    return ImageFont.truetype(p, n) if os.path.exists(p) else ImageFont.load_default()


def karo(w, h, a=(96, 98, 108), b=(112, 114, 126), k=12):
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
    f, fk = schrift(16), schrift(13)
    px = 400
    x0 = 10 + px + 20
    breite = x0 + 8 * (Z + 6) + 10
    zeile = 28 + Z + 24
    kanon_streifen = Image.open(os.path.join(REPO, "public", "sprites", "figuren", "amarie", "walk-south.png")).convert("RGBA")
    kh = kanon_streifen.height
    filme = [("Kanon 80: %d Bilder (16 + Startbild), Canvas %d, 2 Gen. am 21.11." % (kanon_streifen.width // kh, kh),
              [kanon_streifen.crop((i * kh, 0, (i + 1) * kh, kh)) for i in range(kanon_streifen.width // kh)])]
    pro = [Image.open(p).convert("RGBA") for p in sorted(glob.glob(os.path.join(HIER, "pro-walk-south", "*.png")))]
    if pro:
        filme.append(("PRO 168: %d Bilder (12 + Startbild), Canvas %d, 1,0 Gen. gemessen" % (len(pro), pro[0].width), pro))
    fw = (breite - 20) // 17
    y_arena = 10 + 2 * zeile
    y_film = y_arena + 3 * 160
    bild = Image.new("RGBA", (breite, y_film + len(filme) * (28 + fw + 8) + 10), HG)
    d = ImageDraw.Draw(bild)
    d.text((10, 10), "Originalbild (public/portraits/amarie.jpg)", font=f, fill=HELL)
    bild.paste(Image.open(os.path.join(HIER, "portraet.jpg")).convert("RGB").resize((px, px), Image.LANCZOS), (10, 38))
    for zi, (weg, titel, fak, _) in enumerate(WEGE):
        y = 10 + zi * zeile
        d.text((x0, y), titel, font=f, fill=HELL)
        for i, (r, name) in enumerate(R8):
            im = lade(weg, r)
            feld = karo(Z, Z)
            g = im.resize((im.width * fak, im.height * fak), Image.NEAREST)
            feld.alpha_composite(g, ((Z - g.width) // 2, (Z - g.height) // 2))
            bild.paste(feld, (x0 + i * (Z + 6), y + 26))
            d.text((x0 + i * (Z + 6) + 2, y + 26 + Z + 2), "%s, Figur %d px, %d Farben" % (name, hoehe(im), len(im.getcolors(999999)) - 1), font=fk, fill=GRAU)
    for zi, (zielh, titel) in enumerate(((52, "Maßstab 1,0 (52 px)"), (78, "Maßstab 1,5 (78 px)"), (104, "Maßstab 2,0 (104 px)"))):
        y = y_arena + zi * 160
        d.text((10, y + 6), "Arena-Spielgröße, %s: auf gleiche Höhe normiert, nächster Nachbar wie der Spiel-Motor (Süd, Ost, Nord, West)" % titel, font=f, fill=HELL)
        bo = Image.new("RGBA", (breite - 20, 130), (22, 20, 30, 255))
        bd = ImageDraw.Draw(bo)
        for yy in range(130):
            t = yy / 130
            bd.line([(0, yy), (bo.width, yy)], fill=(int(96 + 30 * t), int(110 + 26 * t), int(88 + 14 * t), 255))
        x = 10
        for weg, _, _, kurz in WEGE:
            bd.text((x, 2), kurz, font=fk, fill=(20, 20, 26))
            fak = max(0.3, min(1.8, zielh / hoehe(lade(weg, "south"))))
            for r in ("south", "east", "north", "west"):
                im = lade(weg, r)
                im = im.crop(im.getbbox())
                g = im.resize((max(1, round(im.width * fak)), max(1, round(im.height * fak))), Image.NEAREST)
                bo.alpha_composite(g, (x, 124 - g.height))
                x += g.width + 24
            x += 80
        bild.paste(bo, (10, y + 30))
    y = y_film
    for t, film in filme:
        d.text((10, y + 6), "Walk Süd, " + t + " (auf Feldbreite gebracht)", font=f, fill=HELL)
        for i, im in enumerate(film):
            feld = karo(fw, fw)
            k = fw // im.width
            g = im.resize((im.width * k, im.height * k), Image.NEAREST) if k >= 1 else im.resize((fw, fw), Image.LANCZOS)
            feld.alpha_composite(g, ((fw - g.width) // 2, (fw - g.height) // 2))
            bild.paste(feld, (10 + i * fw, y + 28))
        y += 28 + fw + 8
    bild.convert("RGB").save(os.path.join(HIER, "vergleichsblatt-amarie-168.png"))
    print("blatt", bild.size, "feld", fw, [(t[:8], len(fr), fr[0].size) for t, fr in filme])


main()
