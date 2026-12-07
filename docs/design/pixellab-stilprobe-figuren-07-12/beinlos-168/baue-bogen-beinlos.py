#!/usr/bin/env python3
"""Vergleichsbogen "168 ohne Beine" (Abyssalfin): links das Originalbild (Massstab laut Chris, 07.12.), daneben je Weg
die acht Richtungen in Originalgroesse (Kanon 80, v3 168 alt, A v3 Text, B Bild -> Sued -> v3-Referenz, PRO 168 Kanon-Weg), die vier
Sued-Kandidaten von Weg B, Arena-Spielgroesse in drei Massstaeben (naechster Nachbar wie der Spiel-Motor) und der
Filmstreifen der einen Animation. Dazu je Weg ein Lupenbogen 3x (lupe-<weg>.png) fuer die QS Richtung fuer Richtung.
Aufruf: /usr/bin/python3 baue-bogen-beinlos.py"""
import os, glob
from PIL import Image, ImageDraw, ImageFont

HIER = os.path.dirname(os.path.abspath(__file__))
WEGE = [("kanon", "Kanon 80 (create-character-pro 80 mit Originalbild, 31.10.)"),
        ("../monster/v3-168", "v3 168 alt (Monster-Probe, Text der Kanon-Figur; Fuß in Süd)"),
        ("a", "A: v3 168 Text, scharfe Körperbeschreibung (5,0 Gen.)"),
        ("b", "B: Originalbild → Süd 168 (generate-image-v2, 15,0) → v3 Referenzmodus (4,0)"),
        ("pro", "PRO 168: create-character-pro 168, create_from_concept mit Originalbild (25,0 Gen.)")]
WEGE = [(w, t) for w, t in WEGE if os.path.isdir(os.path.join(HIER, w))]
KURZ = {"kanon": "Kanon 80", "../monster/v3-168": "v3 168 alt", "a": "A v3 Text", "b": "B Bild→v3", "pro": "PRO 168"}
R8 = [("south", "Süd"), ("south-east", "Südost"), ("east", "Ost"), ("north-east", "Nordost"), ("north", "Nord"),
      ("north-west", "Nordwest"), ("west", "West"), ("south-west", "Südwest")]
HG = (24, 26, 32, 255)
HELL, GRAU = (240, 240, 245), (170, 175, 190)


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


def lupe(weg, titel):
    f = schrift(16)
    bild = Image.new("RGBA", (4 * 504 + 50, 2 * (504 + 28) + 40), HG)
    d = ImageDraw.Draw(bild)
    d.text((10, 8), "Lupe 3× je Richtung – " + titel, font=f, fill=HELL)
    for i, (r, name) in enumerate(R8):
        im = lade(weg, r)
        fak = 504 // im.width
        g = im.resize((im.width * fak, im.height * fak), Image.NEAREST)
        x, y = 10 + (i % 4) * 514, 40 + (i // 4) * 532
        feld = karo(504, 504, k=12)
        feld.alpha_composite(g, ((504 - g.width) // 2, (504 - g.height) // 2))
        bild.paste(feld, (x, y))
        d.text((x + 4, y + 506), "%s (%d×)" % (name, fak), font=f, fill=GRAU)
    bild.convert("RGB").save(os.path.join(HIER, "lupe-%s.png" % os.path.basename(weg)))


def main():
    f, fk = schrift(15), schrift(12)
    px = 400  # Spalte Originalbild
    breite = 10 + px + 20 + 8 * 176 + 10
    zeile = 26 + 168 + 20
    kand = sorted(glob.glob(os.path.join(HIER, "b-sued", "kandidat-*.png")))
    filme = [(t, [Image.open(p).convert("RGBA") for p in sorted(glob.glob(os.path.join(HIER, n, "*.png")))]) for n, t in (
        ("pro-walk-south", "PRO 168"), ("b-walk-south", "Weg B (v3)"))]
    filme = [(t, fr) for t, fr in filme if fr]
    fw = (breite - 20) // 13
    y_kand = 10 + len(WEGE) * zeile
    y_arena = y_kand + zeile
    y_film = y_arena + 3 * 160
    bild = Image.new("RGBA", (breite, y_film + max(1, len(filme)) * (26 + fw + 8) + 10), HG)
    d = ImageDraw.Draw(bild)
    # Originalbild
    d.text((10, 10), "Originalbild (Vorlage, public/portraits/abyssalfin.jpg)", font=f, fill=HELL)
    bild.paste(Image.open(os.path.join(HIER, "portraet.jpg")).convert("RGB").resize((px, px), Image.LANCZOS), (10, 36))
    d.text((10, 36 + px + 6), "Maßstab der QS: Silhouette, Farben, Merkmale,\nKörperform ohne Beine (Schlangenleib).", font=fk, fill=GRAU)
    x0 = 10 + px + 20
    for zi, (weg, titel) in enumerate(WEGE):
        y = 10 + zi * zeile
        d.text((x0, y), titel + " – 8 Richtungen 1:1", font=f, fill=HELL)
        for i, (r, name) in enumerate(R8):
            im = lade(weg, r)
            feld = karo(168, 168)
            feld.alpha_composite(im, ((168 - im.width) // 2, 168 - im.height))
            bild.paste(feld, (x0 + i * 176, y + 24))
            d.text((x0 + i * 176 + 2, y + 24 + 170), "%s, Figur %d px" % (name, hoehe(im)), font=fk, fill=GRAU)
    d.text((x0, y_kand), "B Stufe 1: vier Süd-Kandidaten aus EINEM Auftrag (nur Originalbild als Vorlage), gewählt: 1", font=f, fill=HELL)
    for i, p in enumerate(kand):
        feld = karo(168, 168)
        feld.alpha_composite(Image.open(p).convert("RGBA"))
        bild.paste(feld, (x0 + i * 176, y_kand + 24))
        d.text((x0 + i * 176 + 2, y_kand + 24 + 170), "Kandidat %d" % (i + 1), font=fk, fill=GRAU)
    # Arena: zeichnePixelFigur normiert auf 52 px mal Massstab (Faktor 0,3 bis 1,8), ohne Glaettung
    for zi, (zielh, titel) in enumerate(((52, "Maßstab 1,0 (52 px)"), (78, "Maßstab 1,5 (78 px)"), (104, "Maßstab 2,0 (104 px)"))):
        y = y_arena + zi * 160
        d.text((10, y + 6), "Arena-Spielgröße, %s: auf gleiche Höhe normiert, nächster Nachbar wie der Spiel-Motor (Süd, Ost, Nord)" % titel, font=f, fill=HELL)
        bo = Image.new("RGBA", (breite - 20, 130), (22, 20, 30, 255))
        bd = ImageDraw.Draw(bo)
        for yy in range(130):
            t = yy / 130
            bd.line([(0, yy), (bo.width, yy)], fill=(int(60 + 30 * t), int(74 + 26 * t), int(58 + 14 * t), 255))
        x = 10
        for weg, name in WEGE:
            bd.text((x, 2), KURZ[weg], font=fk, fill=(235, 238, 245))
            fak = max(0.3, min(1.8, zielh / hoehe(lade(weg, "south"))))
            for r in ("south", "east", "north"):
                im = lade(weg, r)
                im = im.crop(im.getbbox())
                g = im.resize((max(1, round(im.width * fak)), max(1, round(im.height * fak))), Image.NEAREST)
                sch = Image.new("RGBA", bo.size, (0, 0, 0, 0))
                ImageDraw.Draw(sch).ellipse([x + g.width // 2 - 18, 118, x + g.width // 2 + 18, 128], fill=(0, 0, 0, 110))
                bo.alpha_composite(sch)
                bo.alpha_composite(g, (x, 124 - g.height))
                x += max(g.width, 50) + 8
            x += 14
        bild.paste(bo, (10, y + 30))
    y = y_film
    for t, film in filme:
        d.text((10, y + 6), "Filmstreifen %s, Süd, pixminimax „slithers forward on its tail“: %d Bilder (12 + Startbild), Canvas %d, 1,0 Gen. gemessen (auf Feldbreite verkleinert)" % (t, len(film), film[0].width), font=f, fill=HELL)
        for i, im in enumerate(film):
            feld = karo(fw, fw)
            feld.alpha_composite(im.resize((fw, fw), Image.LANCZOS))
            bild.paste(feld, (10 + i * fw, y + 26))
        y += 26 + fw + 8
    bild.convert("RGB").save(os.path.join(HIER, "vergleichsbogen-beinlos-168.png"))
    print("bogen", bild.size, [(t, len(fr), fr[0].size) for t, fr in filme])
    for weg, titel in WEGE:
        if weg != "kanon":
            lupe(weg, titel)
        for r, _ in R8:
            im = lade(weg, r)
            print(weg, r, im.size, im.getbbox(), "hoch", hoehe(im), "Farben", len(im.getcolors(9999999)))


main()
