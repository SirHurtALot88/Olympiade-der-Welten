"""Vergleichsblaetter fuer Bluschel (07.12.).

    /usr/bin/python3 -I docs/design/figur-bluschel-07-12/baue-vergleichsblatt.py <repo-wurzel>

Schreibt nach docs/design/figur-bluschel-07-12/:
  vergleichsblatt.png       Originalbild, 8 Richtungen x4 (Endfassung v2), Walk-Streifen, Arena-Groesse neben Kanon-Figuren
  vergleich-v1-v2.png       erste (verworfen) und zweite Grundfigur nebeneinander, je 8 Richtungen x3
  animationen-bogen.png     walk/angriff/treffer/tod je Sued/Ost/Nord, jedes zweite Bild, x2
"""
import os
import sys

from PIL import Image, ImageDraw, ImageFont

WT = sys.argv[1]
D = os.path.join(WT, "docs/design/figur-bluschel-07-12")
SP = os.path.join(WT, "public/sprites/figuren")
F = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 18)
f = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 14)
ORDER = ["south", "south-east", "east", "north-east", "north", "north-west", "west", "south-west"]
NAMEN = ["Süd", "Südost", "Ost", "Nordost", "Nord", "Nordwest", "West", "Südwest"]
BG = (38, 40, 48, 255)
KACHEL = (78, 82, 100, 255)
BODEN = (52, 70, 44, 255)


def kachel(im, s):
    t = Image.new("RGBA", im.size, KACHEL)
    t.alpha_composite(im)
    return t.resize((im.width * s, im.height * s), Image.NEAREST)


def frames(pfad):
    im = Image.open(pfad).convert("RGBA")
    h = im.height
    return [im.crop((i * h, 0, (i + 1) * h, h)) for i in range(im.width // h)]


def vergleichsblatt():
    S, C, PAD = 4, 320, 16
    breite = max(PAD + 400 + PAD + 4 * (C + PAD), PAD + 9 * (112 * 2 + 4) + 80)
    out = Image.new("RGBA", (breite, 2200), BG)
    d = ImageDraw.Draw(out)
    d.text((PAD, 10), "Bluschel (player-2967-bluschel) – PixelLab-Figur 80×80, Endfassung (zweite Grundfigur 1ca21551), 07.12.", font=F, fill="white")
    y0 = 40
    out.alpha_composite(Image.open(os.path.join(WT, "public/portraits/bluschel.jpg")).convert("RGBA"), (PAD, y0))
    d.text((PAD, y0 + 404), "Originalbild public/portraits/bluschel.jpg", font=f, fill="white")
    x0 = PAD + 400 + PAD
    for i, k in enumerate(ORDER):
        im = Image.open(os.path.join(D, "grundfigur-v2", f"{k}.png")).convert("RGBA")
        kx, ky = x0 + (i % 4) * (C + PAD), y0 + (i // 4) * (C + 26 + PAD)
        out.paste(kachel(im, S), (kx, ky))
        d.rectangle([kx, ky, kx + C - 1, ky + C - 1], outline=(140, 140, 160))
        d.text((kx, ky + C + 4), f"{NAMEN[i]} ({k}) ×4", font=f, fill="white")
    # Walk-Streifen
    y = y0 + 2 * (C + 26 + PAD) + 10
    d.text((PAD, y), "Walk (17 Bilder, jedes zweite, ×2): Süd, Ost, Nord", font=F, fill="white")
    y += 28
    for r in ["south", "east", "north"]:
        fr = frames(os.path.join(SP, "bluschel", f"walk-{r}.png"))[::2]
        x = PAD
        for b in fr:
            t = kachel(b, 2)
            out.paste(t, (x, y))
            x += t.width + 4
        d.text((x + 8, y + 8), r, font=f, fill="white")
        y += fr[0].height * 2 + 6
    # Arena-Groesse
    y += 14
    d.text((PAD, y), "Arena-Größe: Süd und Ost neben Kanon-Figuren, oben 1:1, unten ×2", font=F, fill="white")
    y += 30
    kanon = [("bluschel", "Bluschel (neu)"), ("mushu", "Mushu (Drache, Vierbeiner)"), ("brightpaw", "Brightpaw (Wolf, Vierbeiner)"), ("barkwing", "Barkwing (Chibi-Drache)"), ("fyrn", "Fyrn (Chibi-Drache)")]
    for sk in (1, 2):
        d.rectangle([PAD, y, breite - PAD, y + 80 * sk], fill=BODEN)
        x = PAD
        for slug, lab in kanon:
            x_start = x
            for rich in ("south", "east"):
                im = Image.open(os.path.join(SP, slug, f"{rich}.png")).convert("RGBA").resize((80 * sk, 80 * sk), Image.NEAREST)
                out.alpha_composite(im, (x, y))
                x += 80 * sk + 4
            if sk == 2:
                d.text((x_start, y + 80 * sk + 4), lab, font=f, fill="white")
            x += 24
        y += 80 * sk + (30 if sk == 2 else 16)
    out.crop((0, 0, breite, y + 10)).convert("RGB").save(os.path.join(D, "vergleichsblatt.png"))


def vergleich_v1_v2():
    S, C, PAD = 3, 240, 12
    breite = PAD + 8 * (C + PAD)
    out = Image.new("RGBA", (breite, 2 * (C + 60) + 40), BG)
    d = ImageDraw.Draw(out)
    for r, (ordner, titel) in enumerate([("grundfigur-v1", "erste Grundfigur a7fb2d54 (verworfen: Mint statt Salbei, Flügel klein, Mähne kurz)"),
                                         ("grundfigur-v2", "zweite Grundfigur 1ca21551 (eingebunden)")]):
        y = 10 + r * (C + 60)
        d.text((PAD, y), titel, font=F, fill="white")
        for i, k in enumerate(ORDER):
            out.paste(kachel(Image.open(os.path.join(D, ordner, f"{k}.png")).convert("RGBA"), S), (PAD + i * (C + PAD), y + 28))
    out.convert("RGB").save(os.path.join(D, "vergleich-v1-v2.png"))


def animationen_bogen():
    zeilen = []
    for art in ("walk", "angriff", "treffer", "tod"):
        for r in ("south", "east", "north"):
            fr = frames(os.path.join(SP, "bluschel", f"{art}-{r}.png"))
            zeilen.append((f"{art} {r} ({len(fr)} Bilder)", fr[::2] if len(fr) > 9 else fr))
    zh = 112 * 2 + 24
    out = Image.new("RGBA", (16 + 9 * (112 * 2 + 4), 16 + len(zeilen) * zh), BG)
    d = ImageDraw.Draw(out)
    for i, (titel, fr) in enumerate(zeilen):
        y = 8 + i * zh
        d.text((16, y), titel, font=f, fill="white")
        x = 16
        for b in fr:
            t = kachel(b, 2)
            out.paste(t, (x, y + 18))
            x += 112 * 2 + 4
    out.convert("RGB").save(os.path.join(D, "animationen-bogen.png"))


vergleichsblatt()
vergleich_v1_v2()
animationen_bogen()
print("geschrieben:", [p for p in os.listdir(D) if p.endswith(".png")])
