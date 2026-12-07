"""Kontaktbogen: je Zeile Startbild + Bilder um den Blut-Hoechstwert.
python3.12 sheet.py <repo> <eintraege.json> <praefix> [zeilen_je_bogen] [bilder_je_zeile] [skala]"""
import sys, json, os
from PIL import Image, ImageDraw

ROOT, LISTE, PRE = sys.argv[1], sys.argv[2], sys.argv[3]
ROWS = int(sys.argv[4]) if len(sys.argv) > 4 else 14
NB = int(sys.argv[5]) if len(sys.argv) > 5 else 6
SK = int(sys.argv[6]) if len(sys.argv) > 6 else 2
FIG = os.path.join(ROOT, "public/sprites/figuren")
eintraege = json.load(open(LISTE))
CELL = 110 * SK
LAB = 150


def zeile(e):
    p = os.path.join(FIG, e["slug"], f"{e['art']}-{e['richtung']}.png")
    im = Image.open(p).convert("RGBA")
    h = im.height
    n = max(1, round(im.width / h))
    fw = im.width // n
    cnt = e.get("counts") or [0] * n
    if e.get("alle"):
        idx = list(range(n)) if n <= NB else [round(i * (n - 1) / (NB - 1)) for i in range(NB)]
    else:
        pk = max(range(n), key=lambda i: cnt[i])
        rest = [i for i in sorted(range(1, n), key=lambda i: (abs(i - pk), i))][: NB - 1]
        idx = [0] + sorted(rest)
    bilder = []
    for i in idx:
        fr = im.crop((i * fw, 0, (i + 1) * fw, h))
        bilder.append((i, fr.resize((fw * SK, h * SK), Image.NEAREST)))
    return bilder


for b in range(0, len(eintraege), ROWS):
    teil = eintraege[b:b + ROWS]
    W = LAB + NB * CELL
    H = len(teil) * (CELL + 4)
    bogen = Image.new("RGBA", (W, H), (150, 150, 150, 255))
    dr = ImageDraw.Draw(bogen)
    for r, e in enumerate(teil):
        y = r * (CELL + 4)
        dr.text((4, y + 4), f"{e['slug']}\n{e['art']}-{e['richtung']}\n{e.get('notiz','')}", fill=(0, 0, 0, 255))
        try:
            bilder = zeile(e)
        except Exception as ex:  # noqa
            dr.text((LAB, y + 20), str(ex), fill=(0, 0, 0, 255))
            continue
        for k, (i, fr) in enumerate(bilder):
            x = LAB + k * CELL
            dr.rectangle((x, y, x + CELL - 2, y + CELL - 2), fill=(170, 170, 170, 255) if k % 2 else (160, 160, 160, 255))
            bogen.alpha_composite(fr, (x + (CELL - fr.width) // 2, y + max(0, (CELL - fr.height) // 2)))
            dr.text((x + 2, y + 2), str(i), fill=(255, 255, 255, 255))
    out = f"{PRE}-{b // ROWS + 1:02d}.png"
    bogen.convert("RGB").save(out)
    print(out)
