#!/usr/bin/env python3
"""Zuschnitt Takeshi Welle 1 (ohne Generation): Pappwand aus dem Iso-Bild, Steinpfeiler und Steinsockel per Farbfilter entfernen, danach Loch-Zustand.

    python3 -I scripts/baue-takeshi-welle1.py pappwand
"""
import os, sys
from PIL import Image, ImageFilter

W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROH = os.path.join(W, "data", "generated", "takeshi-welle1-roh")
AUS = os.path.join(W, "data", "generated", "takeshi-welle1-bau")


def grau(p):
    r, g, b, a = p
    return a > 0 and abs(r - g) < 22 and abs(g - b) < 26 and max(r, g, b) < 170


def pappwand():
    os.makedirs(AUS, exist_ok=True)
    im = Image.open(os.path.join(ROH, "t_pappwand_iso.png")).convert("RGBA")
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            if grau(px[x, y]):
                px[x, y] = (0, 0, 0, 0)
    # kleine Reste (einzelne Pixel/Streifen) entfernen: Alpha-Maske oeffnen
    a = im.getchannel("A").filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))
    im.putalpha(Image.composite(im.getchannel("A"), Image.new("L", im.size, 0), a.point(lambda v: 255 if v > 0 else 0)))
    im = im.crop(im.getbbox())
    im.save(os.path.join(AUS, "t_pappwand_iso_zugeschnitten.png"))
    print("pappwand", im.size)


if __name__ == "__main__":
    {"pappwand": pappwand}[sys.argv[1]]()
