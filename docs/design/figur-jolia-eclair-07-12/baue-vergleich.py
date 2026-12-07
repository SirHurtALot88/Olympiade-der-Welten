#!/usr/bin/env python3
"""Vergleichsblatt Jolia Noireclair: Originalbild, alte und neue Grundfigur (8 Richtungen, 4x),
dazu beide Figuren in Arena-Groesse (Inhaltshoehe auf HOEHEN_BEZUG=52 px normiert wie
zeichnePixelFigur() in arena-engine/11-01-figur-pixel.js, Breite hoechstens 60 px).

    python3.13 -I docs/design/figur-jolia-eclair-07-12/baue-vergleich.py <ordner>

<ordner> ist docs/design/figur-jolia-eclair-07-12 (darin alt-pixellab-8/ und neu/).
"""
import os, sys
from PIL import Image, ImageDraw, ImageFont

ORD = sys.argv[1]
WURZEL = os.path.abspath(os.path.join(ORD, "..", "..", ".."))
RICHT = ["south", "south-east", "east", "north-east", "north", "north-west", "west", "south-west"]
Z = 4
ZELLE = 80 * Z
RAND = 24
HG = (46, 44, 52, 255)
BODEN = (58, 62, 54, 255)
TXT = (235, 230, 220, 255)


def schrift(px):
    for p in ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
              "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"]:
        if os.path.exists(p):
            return ImageFont.truetype(p, px)
    return ImageFont.load_default()


F_TITEL, F_KLEIN = schrift(30), schrift(20)


def lade(ordner, r):
    return Image.open(os.path.join(ORD, ordner, r + ".png")).convert("RGBA")


def arena(im, faktor, grund):
    # Massstab wie zeichnePixelFigur(): aus der Sued-Grundpose (Inhaltshoehe 52, Breite <= 60),
    # dann fuer jede Richtung derselbe Faktor.
    gb = grund.getbbox()
    s = min(52 / (gb[3] - gb[1]), 60 / max(1, gb[2] - gb[0])) * faktor
    teil = im.crop(im.getbbox())
    b, h = teil.size
    return teil.resize((max(1, round(b * s)), max(1, round(h * s))), Image.NEAREST)


def zeile(ordner):
    out = Image.new("RGBA", (ZELLE * 8, ZELLE + 30), HG)
    d = ImageDraw.Draw(out)
    for i, r in enumerate(RICHT):
        im = lade(ordner, r)
        if im.size != (80, 80):
            print(f"  Hinweis: {ordner}/{r}.png ist {im.size}")
        gross = im.resize((im.size[0] * Z, im.size[1] * Z), Image.NEAREST)
        out.alpha_composite(gross, (i * ZELLE + (ZELLE - gross.size[0]) // 2, 30 + (ZELLE - gross.size[1]) // 2))
        d.text((i * ZELLE + 8, 4), r, font=F_KLEIN, fill=TXT)
    return out


def main():
    portrait = Image.open(os.path.join(WURZEL, "public/portraits/jolia-noireclair.jpg")).convert("RGBA").resize((400, 400))
    alt, neu = zeile("alt-pixellab-8"), zeile("neu")
    # Neuer Angriff (Eclair-Wurf) aus dem Spiel-Export: Sued, Ost, Nord, jedes zweite Bild, 2x
    angr = None
    reihen = []
    for r in ("south", "east", "north"):
        streifen = os.path.join(WURZEL, "public/sprites/figuren/jolia-noireclair", f"angriff-{r}.png")
        if not os.path.exists(streifen):
            continue
        st = Image.open(streifen).convert("RGBA")
        n = 17
        b = st.size[0] // n
        bilder = [st.crop((i * b, 0, (i + 1) * b, st.size[1])) for i in range(0, n, 2)]
        reihen.append((r, [x.resize((x.size[0] * 2, x.size[1] * 2), Image.NEAREST) for x in bilder]))
    if reihen:
        zelle = max(x.size[0] for _, bs in reihen for x in bs)
        angr = Image.new("RGBA", (ZELLE * 8, len(reihen) * (zelle + 26)), HG)
        da = ImageDraw.Draw(angr)
        for j, (r, bs) in enumerate(reihen):
            da.text((0, j * (zelle + 26) + 2), r, font=F_KLEIN, fill=TXT)
            for i, x in enumerate(bs):
                angr.alpha_composite(x, (90 + i * (zelle + 6), j * (zelle + 26) + 24))

    # Arena-Probe: beide Figuren Sued und Ost in Arena-Groesse (1x und 2x) auf Boden
    probe = Image.new("RGBA", (ZELLE * 8, 220), BODEN)
    dp = ImageDraw.Draw(probe)
    x = 20
    for faktor in (1, 2):
        for ordner, name in (("alt-pixellab-8", "alt"), ("neu", "neu")):
            for r in ("south", "east", "west"):
                fig = arena(lade(ordner, r), faktor, lade(ordner, "south"))
                probe.alpha_composite(fig, (x, 200 - fig.size[1]))
                x += fig.size[0] + 14
            dp.text((x - 100, 4), f"{name} {faktor}x", font=F_KLEIN, fill=TXT)
            x += 40
        x += 60

    # Eclair-Lupe: Hueftbereich der neuen Figur, 12x
    lupe = Image.new("RGBA", (ZELLE * 8, 300), HG)
    dl = ImageDraw.Draw(lupe)
    x = 0
    for r, box in (("south", (16, 46, 40, 62)), ("east", (26, 46, 50, 62)), ("north", (30, 46, 54, 62)), ("north-east", (26, 46, 50, 62)), ("south-west", (36, 46, 60, 62))):
        teil = lade("neu", r).crop(box)
        teil = teil.resize((teil.size[0] * 12, teil.size[1] * 12), Image.NEAREST)
        lupe.alpha_composite(teil, (x, 30))
        dl.text((x + 4, 4), r + " (Huefte, 12x)", font=F_KLEIN, fill=TXT)
        x += teil.size[0] + 30

    breite = ZELLE * 8 + 2 * RAND
    hoehe = RAND + 400 + 20 + 40 + alt.size[1] + 40 + neu.size[1] + 40 + lupe.size[1] + 40 + probe.size[1] + RAND
    if angr is not None:
        hoehe += 40 + angr.size[1]
    blatt = Image.new("RGBA", (breite, hoehe), HG)
    d = ImageDraw.Draw(blatt)
    y = RAND
    blatt.alpha_composite(portrait, (RAND, y))
    d.text((RAND + 430, y + 10), "Jolia Noireclair: Originalbild (Vorlage) gegen alte und neue Grundfigur", font=F_TITEL, fill=TXT)
    d.text((RAND + 430, y + 60), "Zeile 1: alte Figur 77752f9f (31.10.), 8 Richtungen, 4x", font=F_KLEIN, fill=TXT)
    d.text((RAND + 430, y + 90), "Zeile 2: neue Figur mit Eclair (07.12.), 8 Richtungen, 4x", font=F_KLEIN, fill=TXT)
    d.text((RAND + 430, y + 120), "Unten: Arena-Groesse (Inhalt auf 52 px normiert wie in der Engine), 1x und 2x", font=F_KLEIN, fill=TXT)
    y += 420
    for titel, bild in (("ALT", alt), ("NEU (mit Eclair)", neu)):
        d.text((RAND, y + 6), titel, font=F_TITEL, fill=TXT)
        y += 40
        blatt.alpha_composite(bild, (RAND, y))
        y += bild.size[1]
    if angr is not None:
        d.text((RAND, y + 6), "Angriff neu: Eclair-Wurf, Splitter, Schwerthieb (jedes 2. Bild, 2x)", font=F_TITEL, fill=TXT)
        y += 40
        blatt.alpha_composite(angr, (RAND, y))
        y += angr.size[1]
    d.text((RAND, y + 6), "Eclair-Lupe (neu)", font=F_TITEL, fill=TXT)
    y += 40
    blatt.alpha_composite(lupe, (RAND, y))
    y += lupe.size[1]
    d.text((RAND, y + 6), "Arena-Groesse (Sued, Ost, West)", font=F_TITEL, fill=TXT)
    y += 40
    blatt.alpha_composite(probe, (RAND, y))
    blatt.convert("RGB").save(os.path.join(ORD, "vergleich.png"), optimize=True)
    print("geschrieben:", os.path.join(ORD, "vergleich.png"))


if __name__ == "__main__":
    main()
