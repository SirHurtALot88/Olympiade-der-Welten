"""Blut-Kandidaten in angriff/treffer/tod-Streifen suchen. Aufruf: python3.12 -I scan.py <repo> <out.json>"""
import sys, os, json, re
from PIL import Image
import numpy as np

ROOT = sys.argv[1]
FIG = os.path.join(ROOT, "public/sprites/figuren")


def rgba(p):
    return np.asarray(Image.open(p).convert("RGBA")).astype(int)


def blutmaske(a):
    r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    # Blut: rot bis bordeaux, wenig Gruen, Blau hoechstens wenig ueber Gruen
    return (al > 128) & (r >= 70) & (g <= r * 0.38) & (b <= r * 0.55) & (r - g >= 55)


def komponenten(mask):
    # 8er-Nachbarschaft, einfache Flutfuellung
    h, w = mask.shape
    lab = np.zeros((h, w), int)
    n = 0
    sizes = [0]
    for y in range(h):
        for x in range(w):
            if mask[y, x] and not lab[y, x]:
                n += 1
                st = [(y, x)]
                lab[y, x] = n
                c = 0
                while st:
                    cy, cx = st.pop()
                    c += 1
                    for dy in (-1, 0, 1):
                        for dx in (-1, 0, 1):
                            yy, xx = cy + dy, cx + dx
                            if 0 <= yy < h and 0 <= xx < w and mask[yy, xx] and not lab[yy, xx]:
                                lab[yy, xx] = n
                                st.append((yy, xx))
                sizes.append(c)
    return lab, sizes


def frames(a):
    h, w = a.shape[:2]
    n = max(1, round(w / h))
    fw = w // n
    return [a[:, i * fw:(i + 1) * fw] for i in range(n)]


out = []
for slug in sorted(os.listdir(FIG)):
    d = os.path.join(FIG, slug)
    if not os.path.isdir(d):
        continue
    ref = {}
    for r in ("south", "east", "north"):
        p = os.path.join(d, r + ".png")
        if os.path.exists(p):
            ref[r] = int(blutmaske(rgba(p)).sum())
    for f in sorted(os.listdir(d)):
        m = re.match(r"(angriff\d*|treffer\d*|tod\d*)-(south|east|north)\.png$", f)
        if not m:
            continue
        a = rgba(os.path.join(d, f))
        fr = frames(a)
        counts, detached = [], []
        for x in fr:
            bm = blutmaske(x)
            counts.append(int(bm.sum()))
            alpha = x[..., 3] > 128
            lab, sizes = komponenten(alpha)
            if len(sizes) > 1:
                big = int(np.argmax(sizes))
                # Blutpixel in abgeloesten Teilen (Spritzer/Tropfen), nur Teile < 40 px
                small = [i for i, s in enumerate(sizes) if i and i != big and s < 40]
                det = int((bm & np.isin(lab, small)).sum()) if small else 0
            else:
                det = 0
            detached.append(det)
        c0 = counts[0]
        out.append({
            "slug": slug, "art": m.group(1), "richtung": m.group(2), "frames": len(fr),
            "ref": ref.get(m.group(2)), "c0": c0, "max": max(counts), "delta": max(counts) - c0,
            "deltaRef": max(counts) - (ref.get(m.group(2)) or 0), "det": max(detached), "detSum": sum(detached),
            "counts": counts,
        })
json.dump(out, open(sys.argv[2], "w"))
print(len(out))
