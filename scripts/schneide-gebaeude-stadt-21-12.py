#!/usr/bin/env python3
"""Gebaeude-Stadt (21.12.): schneidet die Bodenplatte der PixelLab-Bilder weg (0 Generationen).

    python3 -I scripts/schneide-gebaeude-stadt-21-12.py alle | <name> [inset]

Die Bilder kommen als Diorama auf einer Iso-Platte zurueck. Die Platte ist eine Raute: Ecken links/rechts aus den Aussenpixeln der unteren Bildhaelfte,
Mittelpunkt dort, Halbhoehe = Halbbreite / 2. Unterhalb der Seitenecken wird alles ausserhalb einer um `inset` verkleinerten Raute geloescht
(das ist die Platte vor den Waenden), darueber bleibt das Gebaeude. Danach Zuschnitt auf die Deckung. Ergebnis nach public/sprites/gebaeude-stadt/
plus Ankerpunkt (Fusspunkt, bezogen auf die Bildmitte unten) in index.json.
"""
import json, os, sys
from PIL import Image

W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROH = os.path.join(W, "data", "generated", "gebaeude-stadt-roh")
AUS = os.path.join(W, "public", "sprites", "gebaeude-stadt")
GEBAEUDE = ["training_center", "recovery_center", "scouting_office", "analytics_room", "fan_shop", "academy", "specialist_wing", "marketing_center"]
# gewaehlte Fassungen (Nachbestellungen nach der Sichtung)
ERSATZ = {"training_center_3": "training_center_3b", "specialist_wing_3": "specialist_wing_3c", "fan_shop_4": "fan_shop_4b"}
# Feinabstimmung je Bild (Standard 0.10)
# Stadion: die Schale ist breiter als die Platte, der Rautenschnitt wuerde sie zerlegen -> nur Zuschnitt, kein Schnitt
NICHT_SCHNEIDEN = {"stadion"}
INSET = {"specialist_wing_4": 0.06, "specialist_wing_5": 0.2, "training_center_4": 0.22, "training_center_5": 0.22, "recovery_center_4": 0.2, "recovery_center_5": 0.22}


def entferne_flecken(im, kleiner=40):
    """Streupunkte (Reste der Platte) weg: zusammenhaengende Flaechen unter `kleiner` Pixeln (8er-Nachbarschaft)."""
    w, h = im.size
    px = im.load()
    gesehen = set()
    for y0 in range(h):
        for x0 in range(w):
            if px[x0, y0][3] <= 40 or (x0, y0) in gesehen:
                continue
            flaeche, stapel = [], [(x0, y0)]
            gesehen.add((x0, y0))
            while stapel:
                x, y = stapel.pop()
                flaeche.append((x, y))
                for dx in (-1, 0, 1):
                    for dy in (-1, 0, 1):
                        nx, ny = x + dx, y + dy
                        if 0 <= nx < w and 0 <= ny < h and (nx, ny) not in gesehen and px[nx, ny][3] > 40:
                            gesehen.add((nx, ny)); stapel.append((nx, ny))
            if len(flaeche) < kleiner:
                for x, y in flaeche:
                    px[x, y] = (0, 0, 0, 0)


def schneide(name, inset=None):
    quelle = ERSATZ.get(name, name)
    im = Image.open(os.path.join(ROH, quelle + ".png")).convert("RGBA")
    w, h = im.size
    px = im.load()
    bb = im.getchannel("A").point(lambda a: 255 if a > 40 else 0).getbbox()
    x0, y0, x1, y1 = bb
    unten = y1 - 0.30 * (y1 - y0)
    xs = [x for y in range(int(unten), y1) for x in range(w) if px[x, y][3] > 40]
    lx, rx = min(xs), max(xs)
    cx, hw = (lx + rx) / 2, (rx - lx) / 2
    # Seitenecken: mittlere Zeile der aeussersten Spalten
    lys = [y for y in range(h) if px[lx, y][3] > 40]
    rys = [y for y in range(h) if px[rx, y][3] > 40]
    cy = (sum(lys) / len(lys) + sum(rys) / len(rys)) / 2
    f = INSET.get(name, 0.30) if inset is None else inset
    hw2 = hw * (1 - f)
    for y in range(0 if name in NICHT_SCHNEIDEN else h):
        for x in range(w):
            if not px[x, y][3]:
                continue
            aus = abs(x - cx) / hw2 + abs(y - cy) / (hw2 / 2) > 1
            if y > cy and aus:
                px[x, y] = (0, 0, 0, 0)
            # Randstreifen der Plattenecken hinter dem Gebaeude: nur dicht an den Seitenecken, damit Dachkanten und Masten bleiben
            elif y <= cy and aus and cy - y < 0.24 * hw and abs(x - cx) > 0.62 * hw2:
                px[x, y] = (0, 0, 0, 0)
    entferne_flecken(im)
    bb2 = im.getchannel("A").point(lambda a: 255 if a > 40 else 0).getbbox()
    out = im.crop(bb2)
    os.makedirs(AUS, exist_ok=True)
    out.save(os.path.join(AUS, name + ".png"))
    fuss = ((cx - bb2[0]) / out.width, (min(bb2[3], cy + hw2 / 2) - bb2[1]) / out.height)
    return {"b": out.width, "h": out.height, "fussX": round(fuss[0], 3), "fussY": round(fuss[1], 3)}


if __name__ == "__main__":
    k = sys.argv[1] if len(sys.argv) > 1 else "alle"
    if k == "alle":
        idx = {}
        for g in GEBAEUDE:
            for s in range(1, 6):
                idx[f"{g}_{s}"] = schneide(f"{g}_{s}")
        idx["stadion"] = schneide("stadion")
        json.dump(idx, open(os.path.join(AUS, "index.json"), "w"), indent=1)
        # Groessen fuer die Seite (feste Breite je Bild, Hoehe folgt aus dem Seitenverhaeltnis)
        ts = os.path.join(W, "app", "foundation", "facilities-v2", "gebaeude-stadt-sprites.ts")
        zeilen = ",\n".join(f'  "{k}": {{ b: {v["b"]}, h: {v["h"]} }}' for k, v in idx.items())
        open(ts, "w").write("// Erzeugt von scripts/schneide-gebaeude-stadt-21-12.py (nicht von Hand aendern): Pixelgroesse je Stadt-Bild.\nexport const STADT_SPRITES: Record<string, { b: number; h: number }> = {\n" + zeilen + ",\n};\n")
        print(len(idx), "Bilder")
    else:
        print(schneide(k, float(sys.argv[2]) if len(sys.argv) > 2 else None))
