#!/usr/bin/env python3
"""Vergleichsblaetter der Grundfiguren (D-P-Rest 07.12.) (nur Pillow, keine API).
  vergleich-<slug>.png: Originalbild, die 8 Richtungen x4 und die Sued-Ansicht in Arena-Groesse neben Kanon-Figuren.
  alle.png:             alle Sued-Ansichten x4.
Arena-Groesse wie der Motor (arena-engine/11-01-figur-pixel.js, zeichnePixelFigur): Faktor
s = min(52*G/Figurhoehe, 60*G/Figurbreite), begrenzt auf 0,3..1,8, nearest-neighbor; G = Arena-Massstab 1,0 und 1,5.
Aufruf aus der Repo-Wurzel: python3 -I docs/design/figuren-nachbestellung-07-12/baue-vergleich.py [<slug> ...]"""
import os, sys
from PIL import Image, ImageDraw, ImageFont

HIER = os.path.dirname(os.path.abspath(__file__))
WURZEL = os.path.abspath(os.path.join(HIER, "..", "..", ".."))
R = ["south", "south-east", "east", "north-east", "north", "north-west", "west", "south-west"]
SLUGS = ["calista", "blood-cook-brutta", "camille"]
KANON = {"calista": ["queen-loriana", "zyra", "emilia"], "blood-cook-brutta": ["zyra", "orkessa-glamcrusher", "kaelthra"], "camille": ["emilia", "zyra", "amarie"]}
HG, TXT = (34, 36, 44), (230, 230, 235)
FONT = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 22)
KLEIN = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 16)


def ordner(slug):
    return os.path.join(HIER, slug)


def lade(p):
    return Image.open(p).convert("RGBA")


def zelle(im, f, bg=(58, 60, 70)):
    c = Image.new("RGBA", (im.width * f, im.height * f), bg + (255,))
    c.alpha_composite(im.resize((im.width * f, im.height * f), Image.NEAREST))
    return c


def arena(im, g):
    bb = im.getbbox()
    fig = im.crop(bb)
    s = max(0.3, min(1.8, min(52 * g / fig.height, 60 * g / fig.width)))
    return fig.resize((max(1, round(fig.width * s)), max(1, round(fig.height * s))), Image.NEAREST)


def arena_streifen(figuren, g):
    """Figuren nebeneinander auf Arena-Boden, Fusslinie gemeinsam, dann x2 zum Ansehen."""
    teile = [(n, arena(im, g)) for n, im in figuren]
    h = max(t.height for _, t in teile) + 8
    w = sum(t.width for _, t in teile) + 14 * (len(teile) + 1)
    c = Image.new("RGBA", (w, h), (52, 74, 48, 255))
    x = 14
    for _, t in teile:
        c.alpha_composite(t, (x, h - 4 - t.height))
        x += t.width + 14
    return c.resize((c.width * 2, c.height * 2), Image.NEAREST), [n for n, _ in teile]


def blatt(slug):
    rot = {r: lade(os.path.join(ordner(slug), r + ".png")) for r in R}
    w = rot["south"].width
    f = 4
    zw = w * f
    port = Image.open(os.path.join(WURZEL, "public", "portraits", slug + ".jpg")).convert("RGBA").resize((2 * zw + 40, 2 * zw + 40), Image.LANCZOS)
    kanon = KANON.get(slug, ["zyra", "emilia", "conan"])
    fig = [(slug, rot["south"])] + [(k, lade(os.path.join(WURZEL, "public", "sprites", "figuren", k, "south.png"))) for k in kanon]
    a1, namen = arena_streifen(fig, 1.0)
    a15, _ = arena_streifen(fig, 1.5)
    B = 30 + port.width + 30 + 4 * (zw + 10) + 20
    H = 60 + port.height + 60 + a1.height + 50 + a15.height + 40
    out = Image.new("RGBA", (max(B, a1.width + 60, a15.width + 60), H), HG + (255,))
    d = ImageDraw.Draw(out)
    d.text((30, 18), f"{slug}: Originalbild | 8 Richtungen x{f} ({w}x{w}) | Arena-Groesse", font=FONT, fill=TXT)
    out.alpha_composite(port, (30, 60))
    x0 = 30 + port.width + 30
    for i, r in enumerate(R):
        x = x0 + (i % 4) * (zw + 10)
        y = 60 + (i // 4) * (zw + 40)
        out.alpha_composite(zelle(rot[r], f), (x, y))
        d.text((x + 4, y + zw + 4), r, font=KLEIN, fill=TXT)
    y = 60 + port.height + 30
    d.text((30, y), "Arena Massstab 1,0 (52 px Bezugshoehe), Darstellung x2: " + ", ".join(namen), font=KLEIN, fill=TXT)
    out.alpha_composite(a1, (30, y + 24))
    y += 24 + a1.height + 20
    d.text((30, y), "Arena Massstab 1,5, Darstellung x2", font=KLEIN, fill=TXT)
    out.alpha_composite(a15, (30, y + 24))
    out.convert("RGB").save(os.path.join(HIER, f"vergleich-{slug}.png"))


def alle(slugs):
    f = 4
    ims = [(s, lade(os.path.join(ordner(s), "south.png"))) for s in slugs]
    zw = max(i.width for _, i in ims) * f
    out = Image.new("RGBA", (20 + len(ims) * (zw + 20), zw + 70), HG + (255,))
    d = ImageDraw.Draw(out)
    for i, (s, im) in enumerate(ims):
        x = 20 + i * (zw + 20)
        out.alpha_composite(zelle(im, f), (x, 20))
        d.text((x + 4, zw + 30), s, font=FONT, fill=TXT)
    out.convert("RGB").save(os.path.join(HIER, "alle.png"))


if __name__ == "__main__":
    wahl = sys.argv[1:] or [s for s in SLUGS if os.path.exists(os.path.join(ordner(s), "south.png"))]
    for s in wahl:
        blatt(s)
        print("vergleich", s)
    alle([s for s in SLUGS if os.path.exists(os.path.join(ordner(s), "south.png"))])
    print("alle.png")
