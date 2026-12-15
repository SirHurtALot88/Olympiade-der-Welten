#!/usr/bin/env python3
"""TDM P9: Zustaende der Pappwand per Zuschnitt (keine neue PixelLab-Bestellung).

Grundlage: data/generated/takeshi-welle1-bau/t_pappwand_iso_zugeschnitten.png (Takeshi Welle 1, PR #2331).
Die Wand hat drei Pappen; jede Pappe wird ein Segment (links unten = Segment 0, im Boden die Richtung +y).
Je Segment drei Zustaende: heil, riss (Risse, Fetzen am Rand), truemmer (Stumpf mit Zackenrand und flachen Scherben).
Ausserdem Stachelfeld und Platten aus Welle 1/2 unveraendert (Kopie).

Aufruf: python3 scripts/baue-tdm-hindernis-p9.py   (schreibt public/sprites/arena/tdm/hindernis/ und info.json)
Deterministisch (feste Saat), nur PIL und numpy.
"""
import json, math, os, random, shutil
import numpy as np
from PIL import Image, ImageDraw

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
QUELLE = os.path.join(WURZEL, "data/generated/takeshi-welle1-bau/t_pappwand_iso_zugeschnitten.png")
DORNEN = os.path.join(WURZEL, "data/generated/takeshi-welle1-roh/t_dornen2.png")
PLATTEN = os.path.join(WURZEL, "data/generated/takeshi-welle1-bau/t_platten2_bereinigt.png")
ZIEL = os.path.join(WURZEL, "public/sprites/arena/tdm/hindernis")
RAND = 14  # Platz um das Segment fuer Scherben

def lade(p):
    return Image.open(p).convert("RGBA")

def spalten(a):
    """je Spalte oberste und unterste deckende Zeile"""
    H, W = a.shape
    top = np.full(W, -1); bot = np.full(W, -1)
    for x in range(W):
        ys = np.where(a[:, x] > 40)[0]
        if len(ys):
            top[x] = ys.min(); bot[x] = ys.max()
    return top, bot

def segment_schnitt(im, x0, x1):
    pad = Image.new("RGBA", (x1 - x0 + 2 * RAND, im.height + 2 * RAND), (0, 0, 0, 0))
    pad.paste(im.crop((x0, 0, x1, im.height)), (RAND, RAND))
    return pad

def fuss(top, bot, x0, x1):
    """Fusspunkt = Mitte der Unterkante des Streifens (in Bildpunkten des gepolsterten Segments)"""
    xs = [x for x in range(x0, x1) if bot[x] >= 0]
    xm = (x0 + x1) // 2
    return [xm - x0 + RAND, int(bot[xm]) + RAND]

def risse(seg, top_s, bot_s, saat):
    rnd = random.Random(saat)
    out = seg.copy(); px = out.load(); W, H = out.size
    a = np.array(out)[:, :, 3]
    d = ImageDraw.Draw(out)
    dunkel = (38, 24, 14, 255); hell = (236, 214, 168, 255)
    # ein grosser Riss von oben nach unten in der Mitte, zwei Abzweige
    xm = W // 2 + rnd.randint(-4, 4)
    ys = np.where(a[:, xm] > 40)[0]
    y0, y1 = (int(ys.min()) + 3, int(ys.max()) - 4) if len(ys) else (10, H - 10)
    pts = [(xm, y0)]
    x = xm
    for y in range(y0 + 4, y1, 4):
        x += rnd.choice([-2, -1, 0, 1, 2]); pts.append((x, y))
    d.line(pts, fill=dunkel, width=2)
    d.line([(px_ + 1, py_) for px_, py_ in pts], fill=hell, width=1)
    for k in range(2):
        i = rnd.randint(1, max(1, len(pts) - 3)); bx, by = pts[i]
        d.line([(bx, by), (bx + rnd.choice([-1, 1]) * rnd.randint(8, 13), by + rnd.randint(3, 8))], fill=dunkel, width=1)
    # Fetzen am oberen Rand: kleine Zacken wegnehmen
    for x in range(RAND, W - RAND):
        ys = np.where(a[:, x] > 40)[0]
        if not len(ys): continue
        if rnd.random() < 0.22:
            t = int(ys.min()); n = rnd.randint(2, 5)
            for yy in range(t, t + n):
                if 0 <= yy < H: px[x, yy] = (0, 0, 0, 0)
    # nur dort zeichnen, wo die Wand war (Risse ausserhalb der Pappe entfernen)
    arr = np.array(out); orig = np.array(seg)
    arr[:, :, 3] = np.where(orig[:, :, 3] > 40, arr[:, :, 3], 0)
    # Fetzen-Loecher bleiben: dort wo Alpha 0 gesetzt wurde, bleibt es 0
    for x in range(W):
        for y in range(H):
            if px[x, y][3] == 0: arr[y, x, 3] = 0
    return Image.fromarray(arr, "RGBA")

def truemmer(seg, saat):
    rnd = random.Random(saat)
    arr = np.array(seg); W, H = seg.size
    a = arr[:, :, 3]
    out = np.zeros_like(arr)
    # Stumpf: nur das untere Drittel je Spalte, Oberkante gezackt
    for x in range(W):
        ys = np.where(a[:, x] > 40)[0]
        if not len(ys): continue
        t, b = int(ys.min()), int(ys.max())
        h = b - t
        zack = int(h * (0.22 + 0.16 * rnd.random()))
        gr = b - zack
        for y in range(gr, b + 1):
            out[y, x] = arr[y, x]
    stumpf = Image.fromarray(out, "RGBA")
    res = Image.new("RGBA", (W, H), (0, 0, 0, 0)); res.alpha_composite(stumpf)
    # Scherben: kleine Vielecke aus dem oberen Teil der Pappe, flach gedrueckt und vor den Stumpf gelegt
    quelle = Image.fromarray(arr, "RGBA")
    zentrum_x = W // 2; boden_y = int(max(np.where(a[:, W // 2] > 40)[0]))
    for k in range(7):
        sx = rnd.randint(8, W - 20); ys = np.where(a[:, sx] > 40)[0]
        if not len(ys): continue
        sy = int(ys.min()) + rnd.randint(2, max(3, len(ys) // 2))
        w, h = rnd.randint(7, 13), rnd.randint(6, 11)
        stueck = quelle.crop((sx, sy, sx + w, sy + h))
        m = Image.new("L", stueck.size, 0)
        ImageDraw.Draw(m).polygon([(rnd.randint(0, w // 3), 0), (w - 1, rnd.randint(0, h // 3)), (w - 1 - rnd.randint(0, w // 3), h - 1), (0, h - 1 - rnd.randint(0, h // 3))], fill=255)
        al = np.minimum(np.array(stueck.getchannel("A")), np.array(m))
        stueck.putalpha(Image.fromarray(al))
        stueck = stueck.rotate(rnd.randint(0, 359), expand=True, resample=Image.NEAREST)
        stueck = stueck.resize((stueck.width, max(3, int(stueck.height * 0.55))), Image.NEAREST)
        px_ = zentrum_x + rnd.randint(-W // 2 + 8, W // 2 - 14); py_ = boden_y + rnd.randint(-2, RAND - 6)
        res.alpha_composite(stueck, (max(0, px_), max(0, min(H - stueck.height, py_))))
    return res

def main():
    os.makedirs(ZIEL, exist_ok=True)
    im = lade(QUELLE)
    a = np.array(im)[:, :, 3]
    top, bot = spalten(a)
    breite = im.width
    grenzen = [0, 45, 90, breite]
    info = {"quelle": os.path.relpath(QUELLE, WURZEL), "segmente": []}
    for j in range(3):
        x0, x1 = grenzen[j], grenzen[j + 1]
        seg = segment_schnitt(im, x0, x1)
        f = fuss(top, bot, x0, x1)
        top_s = top[x0:x1]; bot_s = bot[x0:x1]
        zustaende = {"heil": seg, "riss": risse(seg, top_s, bot_s, 900 + j), "truemmer": truemmer(seg, 700 + j)}
        for name, bild in zustaende.items():
            bild.save(os.path.join(ZIEL, f"pappwand_{j}_{name}.png"))
        info["segmente"].append({"x0": x0, "x1": x1, "breite": seg.width, "hoehe": seg.height, "fuss": f})
    shutil.copy(DORNEN, os.path.join(ZIEL, "stachelfeld.png"))
    shutil.copy(PLATTEN, os.path.join(ZIEL, "platten.png"))
    for n, p in (("stachelfeld", DORNEN), ("platten", PLATTEN)):
        b = lade(p); bb = b.getchannel("A").getbbox()
        info[n] = {"breite": b.width, "hoehe": b.height, "box": list(bb)}
    with open(os.path.join(ZIEL, "info.json"), "w") as fh:
        json.dump(info, fh, indent=1)
    print(json.dumps(info))

if __name__ == "__main__":
    main()
