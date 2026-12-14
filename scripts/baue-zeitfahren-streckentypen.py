#!/usr/bin/env python3
"""Zeitfahren-Streckentypen (14.12.): aus den PixelLab-Rohbildern (data/generated/zeitfahren-streckentypen-roh/) die Spielbilder unter
public/sprites/welten/hoellenschlund-iso/ bauen. Deterministisch, ohne Netz.

    python3 -I scripts/baue-zeitfahren-streckentypen.py

- Belag-Streifen (b_flach, b_bergig, b_kopfstein, b_dirt): die mittleren 96 Zeilen der Strasse, waagerecht gedreht, als 96 Zeilen hohe PNG
  (die Welt legt sie wie c_v1 als Streifen entlang der Strasse, gespiegelt nahtlos).
- Requisiten (p_startblock, p_startbogen, p_zielbogen): abgeloeste Truemmer am Rand entfernt, auf die sichtbare Flaeche zugeschnitten, Rand 1 Bildpunkt frei.
Zuschnitt je Bild steht in STREIFEN bzw. SPRITE_BOX, nach Ansicht der Rohbilder gesetzt.
"""
import json, os
import numpy as np
from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROH = os.path.join(WURZEL, "data", "generated", "zeitfahren-streckentypen-roh")
AUS = os.path.join(WURZEL, "public", "sprites", "welten", "hoellenschlund-iso")
# (Rohbild, drehen (Grad, 0 = schon waagerecht), Zuschnitt vor dem Drehen links/oben/rechts/unten)
STREIFEN = {
    "b_flach": ("b_flach", 0, (0, 80, 384, 176)),
    "b_bergig": ("b_bergig3", 0, (0, 77, 384, 173)),
    "b_kopfstein": ("b_kopfstein", 90, (147, 0, 243, 256)),
    "b_dirt": ("b_dirt", 90, (126, 0, 222, 256)),
}
SPRITES = {"p_startblock": None, "p_startbogen": None, "p_zielbogen": (0, 0, 96, 96)}


def lade(n):
    return Image.open(os.path.join(ROH, n + ".png")).convert("RGBA")


def bereinige(im, anteil=0.3, dilatiere=2):
    """Behaelt nur die grossen zusammenhaengenden Teile (Truemmer neben dem Objekt fliegen raus)."""
    a = np.array(im.getchannel("A")) > 8
    d = a.copy()
    for _ in range(dilatiere):
        d = d | np.roll(d, 1, 0) | np.roll(d, -1, 0) | np.roll(d, 1, 1) | np.roll(d, -1, 1)
    lab = np.zeros(a.shape, dtype=np.int32); n = 0; flaechen = {}
    for y, x in zip(*np.nonzero(d)):
        if lab[y, x]: continue
        n += 1; lab[y, x] = n; st = [(y, x)]; f = 0
        while st:
            cy, cx = st.pop(); f += int(a[cy, cx])
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    yy, xx = cy + dy, cx + dx
                    if 0 <= yy < a.shape[0] and 0 <= xx < a.shape[1] and d[yy, xx] and not lab[yy, xx]:
                        lab[yy, xx] = n; st.append((yy, xx))
        flaechen[n] = f
    if not flaechen: return im
    gross = max(flaechen.values())
    keep = np.isin(lab, [k for k, f in flaechen.items() if f >= gross * anteil])
    arr = np.array(im); arr[..., 3] = np.where(keep & a, arr[..., 3], 0)
    return Image.fromarray(arr, "RGBA")


def sprite(name):
    im = bereinige(lade(name), anteil=0.45)
    bb = im.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    return im.crop(bb) if bb else im


def main():
    os.makedirs(AUS, exist_ok=True)
    herkunft = {}
    for name, (roh, drehen, box) in STREIFEN.items():
        im = lade(roh).crop(box)
        if drehen: im = im.rotate(drehen, expand=True)
        im = im.convert("RGB")
        if name == "b_flach":
            # der Weg soll glatter Basalt mit Mittellinie sein, nicht Lava: Glutrisse ausserhalb der Mittellinie (Zeilen 42 bis 54) werden dunkle Fugen
            a = np.array(im).astype(int)
            lava = (a[..., 0] > 170) & (a[..., 1] > 50) & (a[..., 1] < 175) & (a[..., 2] < 90)
            lava[42:55, :] = False
            a[lava] = (38, 38, 44)
            im = Image.fromarray(a.astype("uint8"), "RGB")
        if im.height != 96: im = im.resize((im.width, 96), Image.NEAREST)
        im.save(os.path.join(AUS, name + ".png"), "PNG")
        herkunft[name] = {"roh": roh, "groesse": list(im.size)}
        print(name, im.size)
    for name in SPRITES:
        im = sprite(name)
        im.save(os.path.join(AUS, name + ".png"), "PNG")
        herkunft[name] = {"roh": name, "groesse": list(im.size)}
        print(name, im.size)
    # Herkunft (quellen.json im Ordner) um die neuen Eintraege ergaenzen
    qp = os.path.join(AUS, "quellen.json")
    q = json.load(open(qp)) if os.path.exists(qp) else {}
    q = q if isinstance(q, dict) else {"eintraege": q}
    q["streckentypen-14-12"] = {"quelle": "PixelLab create-image-pixen, Protokoll data/generated/zeitfahren-streckentypen-bestellung.json", "bilder": herkunft}
    json.dump(q, open(qp, "w"), indent=1, ensure_ascii=False)


if __name__ == "__main__":
    main()
