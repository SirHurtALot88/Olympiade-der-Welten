#!/usr/bin/env python3
"""Kontaktbogen der acht Richtungen (Stand) plus Diagonal-Animationen je Figur.

    python3 -I scripts/baue-diagonalen-kontaktbogen.py <ausgabeordner> <slug> [<slug> ...] [--je-bogen 5]

Zeile je Figur: S, SO, O, NO, N, NW, W, SW (Standbilder, alle von PixelLab). Darunter, soweit vorhanden, je
Animation Mittelbild in SO und NO sowie deren Spiegelung (= SW, NW im Spiel).
"""
import json, os, sys
from PIL import Image, ImageDraw, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FIG = os.path.join(ROOT, "public", "sprites", "figuren")
ORDER = ["south", "south-east", "east", "north-east", "north", "north-west", "west", "south-west"]
CELL = 128
BG = (58, 66, 74, 255)


def fit(im):
    w, h = im.size
    f = max(1, CELL // max(w, h)) if max(w, h) <= CELL else 0
    if f:
        im = im.resize((w * f, h * f), Image.NEAREST)
    else:
        im = im.resize((CELL, CELL), Image.BOX)
    c = Image.new("RGBA", (CELL, CELL), BG)
    c.alpha_composite(im, ((CELL - im.size[0]) // 2, (CELL - im.size[1]) // 2))
    return c


def frame(path, n=None):
    sh = Image.open(path).convert("RGBA")
    h = sh.size[1]
    k = sh.size[0] // h
    i = (k // 2) if n is None else n
    return sh.crop((i * h, 0, (i + 1) * h, h))


def main():
    a = [x for x in sys.argv[1:]]
    je = 5
    if "--je-bogen" in a:
        i = a.index("--je-bogen"); je = int(a[i + 1]); del a[i:i + 2]
    out, slugs = a[0], a[1:]
    os.makedirs(out, exist_ok=True)
    idx = json.load(open(os.path.join(ROOT, "data", "generated", "figuren-sprites.json")))
    for b in range(0, len(slugs), je):
        grp = slugs[b:b + je]
        rows = []
        for s in grp:
            d = os.path.join(FIG, s)
            cells = [fit(Image.open(os.path.join(d, f"{r}.png")).convert("RGBA")) for r in ORDER]
            rows.append((s, cells))
            for an in idx[s]["animationen"]:
                dd = an.get("diagonalDirs")
                if not dd:
                    continue
                c = [Image.new("RGBA", (CELL, CELL), BG)] * 8
                c = list(c)
                for r, pos, pos_m in (("south-east", 1, 7), ("north-east", 3, 5)):
                    p = os.path.join(d, f"{an['name']}-{r}.png")
                    if os.path.exists(p):
                        f = fit(frame(p)); c[pos] = f
                        c[pos_m] = fit(ImageOps.mirror(frame(p)))
                rows.append((f"{s} {an['name']}", c))
        W = 120 + 8 * CELL
        sheet = Image.new("RGBA", (W, len(rows) * CELL), (30, 34, 38, 255))
        dr = ImageDraw.Draw(sheet)
        for i, (lab, cells) in enumerate(rows):
            dr.text((4, i * CELL + 4), lab, fill=(240, 240, 240, 255))
            for j, c in enumerate(cells):
                sheet.alpha_composite(c, (120 + j * CELL, i * CELL))
        dr.text((120, 0), "S  SO  O  NO  N  NW  W  SW", fill=(255, 255, 0, 255))
        sheet.convert("RGB").save(os.path.join(out, f"bogen-{b // je + 1:02d}.png"), optimize=True)
        print("bogen", b // je + 1, grp)


main()
